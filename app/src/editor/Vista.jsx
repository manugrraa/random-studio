import React from "react";
import { fin, volumenEn, local, vel, valorEn, temblorEn } from "./modelo";
import { Transformador, transformCss } from "./Transformar";
import { svgFiltro, conColor, svgFx, conFxSvg, fxSvgAnimado, FX_ANIMABLES } from "./color";
import { mascaraCss, EditorMascara, espejoMascara } from "./Mascara";
import { CapaRedes } from "./VistaRedes";
import { CapaContadores } from "./Contadores";
import { animEnClip, animCss } from "./Animacion";
import { IMAGEN } from "./modelo";
import { CapaTextos } from "./Textos";
import { CapaSubtitulos } from "./Subtitulos";
const { useEffect, useRef, useState, forwardRef, useImperativeHandle } = React;

/* RandomEditor · la previsualización. Dos reproductores de vídeo que se pasan el relevo: mientras
   suena un clip, el siguiente ya está cargado en el otro y en su fotograma, así el corte no da tirón
   (antes, en cada corte había que cargar el vídeo de cero). Los audios, uno por pista. */
// (6-12, 4.48.0) la url de cada archivo la da medios.js: el disco en el PC, la copia bajada de Drive en el móvil
import { fileUrl, urlMedio } from "./medios";
export { fileUrl };

/* 8/11 (fase 3): el visor también suena por encima del 100 % (hasta +6 dB, como al exportar). Un reproductor solo pasa
   por el amplificador (WebAudio) la primera vez que hace falta; desde entonces su volumen lo lleva la ganancia. */
let CTX_AUDIO = null;
function ponerVolumen(el, v) {
  v = Math.max(0, Math.min(2, v || 0));
  if(!el._gain){
    if(v <= 1){ if(Math.abs(el.volume - v) > 1e-3) el.volume = v; return; }
    try { CTX_AUDIO = CTX_AUDIO || new AudioContext(); const s = CTX_AUDIO.createMediaElementSource(el), g = CTX_AUDIO.createGain(); s.connect(g); g.connect(CTX_AUDIO.destination); el._gain = g; el.volume = 1; }
    catch(e){ el.volume = Math.min(1, v); return; }
  }
  if(CTX_AUDIO.state === "suspended") CTX_AUDIO.resume().catch(()=>{});
  if(Math.abs(el._gain.gain.value - v) > 1e-3) el._gain.gain.value = v;
}

// (8/11, optimización) memo: con el zoom o la selección de la línea de tiempo el visor no se recalcula entero
export const Vista = React.memo(forwardRef(function Vista({ redes, sinAudio, proyecto, guias, proxies, reloj, sel, onElegirTexto, onGesto, subs, cambiarClip, editarMascara, ondas, maxPool }, ref) {
  const ondasRef = useRef(ondas); ondasRef.current = ondas;
  /* (16/11, motor nuevo) con el motor de audio (sinAudio) el sonido no sale de aquí: los vídeos van MUDOS y siguen al reloj
     del sonido; las desviaciones pequeñas se corrigen variando un poco su velocidad (sin saltos) y solo saltan si se van
     más de 0,25 s. */
  const sinARef = useRef(sinAudio); sinARef.current = !!sinAudio;
  const seguir = (v, objetivo, base, adelante) => {
    const d = v.currentTime - objetivo;
    if(!adelante || !sinARef.current){ return false; }
    // (16/11, fase 3) al entrar en un corte el vídeo nuevo arranca con retraso: si se va más de 0,12 s salta un poco por
    // delante (lo que tarda en buscar un proxy), y lo pequeño se corrige deprisa (hasta ±25 % de velocidad; va mudo)
    if(Math.abs(d) > 0.12){ saltar(v, objetivo + (v.paused ? 0 : 0.04 * base)); v.playbackRate = base; return true; }
    const corr = Math.abs(d) > 0.008 ? Math.max(-0.25, Math.min(0.25, -d * 4)) : 0;
    v.playbackRate = Math.max(0.0625, Math.min(16, base * (1 + corr)));
    return true;
  };
  // 31/10 (v3.18): escala de la pantalla (px de pantalla por px del lienzo), para mover/escalar el vídeo
  const lienzo = useRef(null), kRef = useRef(0.3);
  const [k, setK] = useState(0.3);
  useEffect(()=>{ const el = lienzo.current; if(!el) return; const ro = new ResizeObserver(()=>{ kRef.current = el.clientWidth / (pRef.current.ancho || 1080); setK(kRef.current); }); ro.observe(el); return ()=>ro.disconnect(); },[]);
  // el instante (para el recuadro del clip elegido, que se anima con sus fotogramas clave)
  const [tv, setTv] = useState(0);
  // (8/11, fluidez) solo hace falta con un clip de vídeo elegido (su recuadro); si no, el visor no se repinta en cada fotograma
  const selRef = useRef(sel); selRef.current = sel;
  useEffect(()=>reloj ? reloj.oir(t=>{ if(selRef.current && selRef.current.size) setTv(x=>Math.abs(x - t) > 1/120 ? t : x); }) : undefined,[reloj]);
  useEffect(()=>{ if(reloj) setTv(reloj.t); },[sel]);
  const [natural, setNatural] = useState(null);
  // 31/10: las capas de las pistas de vídeo superpuestas (un reproductor o imagen por pista)
  const capas = useRef({});
  /* (17-12, él: «el emoji en el V3 no se ve»): una pista con imágenes Y vídeos (el sticker y el efecto «Reluciente») tenía
     un solo reproductor <video>, que no pinta un PNG. Ahora cada pista tiene los dos y se usa el que pide su clip */
  const capasImg = useRef({});
  const capaDe = (id, c) => c && IMAGEN.test(c.ruta) ? capasImg.current[id] : capas.current[id];
  const aplicar = (el, c, t) => {
    const fx = c.fx || {};
    // (15-12) voltear: el clip se da la vuelta; su máscara NO (se le da la vuelta antes para que, volteada, quede igual)
    // (16-12) + su animación de entrada/salida (deslizar desde fuera del lienzo, rebote, zoom, fundido)
    const nat = (el.videoWidth || el.naturalWidth) ? [el.videoWidth || el.naturalWidth, el.videoHeight || el.naturalHeight] : null;
    const an = c.anim ? animEnClip(c, t - c.en, pRef.current.ancho, pRef.current.alto, nat) : null;
    // (17-12) + el temblor (efecto animable): se corre en el lienzo y crece un poco para no enseñar bordes
    const tb = temblorEn(c, t - c.en, pRef.current.ancho, pRef.current.alto);
    el.style.transform = (tb ? `translate(${(tb.dx * kRef.current).toFixed(2)}px, ${(tb.dy * kRef.current).toFixed(2)}px) ` : "")
      + animCss(an, pRef.current.ancho, pRef.current.alto, kRef.current) + transformCss(c, t - c.en, kRef.current) + (tb ? ` scale(${tb.s.toFixed(4)})` : "") + (fx.voltear_h ? " scaleX(-1)" : "") + (fx.voltear_v ? " scaleY(-1)" : "");
    el.style.opacity = valorEn(c, "opacidad", t - c.en) * (an ? an.op : 1);
    // (7/11) + la entrada con desenfoque de Carental (su «Movimiento 1»): empieza borroso y queda nítido en `dur`
    // (8/11) como al exportar: solo en la principal, y también el «golpe» (su desenfoque de movimiento, aproximado)
    const e = c.entrada, v1p = pRef.current.pistas.find(x=>x.id==="v1"), enV1 = !!(v1p && v1p.clips.some(x=>x.id===c.id));
    const u = enV1 && e && (e.tipo === "desenfoque" || e.tipo === "golpe") ? (t - c.en) / (e.dur || 0.3) : 1;
    // (16-12) los efectos con puntos (fotogramas clave) toman su valor en este instante
    const kfx = c.kf || {}, fxv = k => (kfx["fx_" + k] || []).length ? valorEn(c, "fx_" + k, t - c.en) : (fx[k] || 0);
    const desen = fxv("desenfoque");
    if(fxSvgAnimado(c)){ const fe = document.getElementById("rfx_" + c.id);
      if(fe){ const html = svgFx("rfx_" + c.id, {...c, fx:{...fx, ...Object.fromEntries(FX_ANIMABLES.map(k=>[k, fxv(k)]))}}, pRef.current.ancho, pRef.current.alto);
        if(fe._html !== html){ fe._html = html; const d = document.createElement("div"); d.innerHTML = `<svg>${html}</svg>`; const nf = d.querySelector("filter"); if(nf) fe.innerHTML = nf.innerHTML; } } }
    const fs = [conColor(c) ? `url(#rfc_${c.id})` : "", desen > 0 ? `blur(${(desen * kRef.current).toFixed(2)}px)` : "", conFxSvg(c) ? `url(#rfx_${c.id})` : "",
      u >= 0 && u < 1 ? `blur(${((e.tipo === "golpe" ? 7 : 14) * (1 - u)).toFixed(1)}px)` : ""].filter(Boolean);
    el.style.filter = fs.length ? fs.join(" ") : "none";
    const W0 = pRef.current.ancho, H0 = pRef.current.alto, mm = c.mascara;
    const m = mascaraCss(mm && (fx.voltear_h || fx.voltear_v) ? {...c, mascara: espejoMascara(mm, !!fx.voltear_h, !!fx.voltear_v)} : c, W0, H0);
    el.style.webkitMaskImage = el.style.maskImage = m || "none";
    el.style.webkitMaskSize = el.style.maskSize = "100% 100%";       // (la máscara, del tamaño del lienzo del clip)
    el.style.webkitMaskRepeat = el.style.maskRepeat = "no-repeat";
    el.style.maskMode = "luminance";        // (blanco = se ve, como la imagen de la exportación; no la transparencia)
  };

  const auds = useRef({});
  const pRef = useRef(proyecto); pRef.current = proyecto;
  const xRef = useRef(proxies); xRef.current = proxies || {};
  const clipEn = (cs, t) => cs.find(x=>t >= x.en && t < fin(x));
  // v3.14.1: se previsualiza con el PROXY si ya está (mismo tiempo, saltos inmediatos); si no, el original
  const fuente = c => xRef.current[c.ruta] || c.ruta;
  const cargar = (v, c, t) => {
    const f = fuente(c);
    if(v.dataset.src !== f){ v.src = urlMedio(f); v.dataset.src = f; v.dataset.ruta = c.ruta; v._pend = null; }
    v.dataset.clip = c.id;
    return local(c, t);
  };
  /* (16/11, fase 3 del motor nuevo) un GRUPO de reproductores, uno por archivo (y dos por archivo, por los cortes
     seguidos del mismo), que se quedan cargados: volver a un clip ya visto solo busca su fotograma (los proxies son todo
     fotogramas completos: instantáneo) en vez de cargar el vídeo de cero (~0,3-1 s con 2 reproductores). Hasta 10;
     se suelta el que lleve más tiempo sin usarse. */
  const contV = useRef(null), pool = useRef(new Map()), visible = useRef(null);
  const MAX_POOL = maxPool || 10;          // (4.48.0) en el móvil, menos (la memoria del iPhone)
  const vigilar = v => {            // el instante exacto de cada fotograma que se pinta (requestVideoFrameCallback)
    if(!v.requestVideoFrameCallback || v._rvfc) return;
    const cb = (ahora, md) => { v._visto = { t: md.mediaTime, at: performance.now(), clip: v.dataset.clip }; v._rvfc = v.requestVideoFrameCallback(cb); };
    v._rvfc = v.requestVideoFrameCallback(cb);
  };
  const reproductor = (f, ranura) => {
    const key = f + "#" + ranura;
    let v = pool.current.get(key);
    if(v){ pool.current.delete(key); pool.current.set(key, v); return v; }
    v = document.createElement("video");
    v.playsInline = true; v.preload = "auto"; v.muted = true;
    Object.assign(v.style, {position:"absolute",inset:"0",width:"100%",height:"100%",objectFit:"contain",opacity:"0",transition:"none"});
    v.addEventListener("seeked", alBuscar);
    v.addEventListener("loadedmetadata", () => { if(visible.current === v || !visible.current) setNatural([v.videoWidth, v.videoHeight]); });
    v.addEventListener("loadeddata", () => { v._rvfc = null; vigilar(v); });
    v.src = urlMedio(f); v.dataset.src = f;
    if(contV.current) contV.current.appendChild(v);
    vigilar(v);
    pool.current.set(key, v);
    while(pool.current.size > MAX_POOL){
      const [k0, v0] = pool.current.entries().next().value;
      if(v0 === visible.current){ pool.current.delete(k0); pool.current.set(k0, v0); continue; }
      pool.current.delete(k0);
      try { v0.pause(); v0.removeAttribute("src"); v0.load(); v0.remove(); } catch(e){}
    }
    return v;
  };
  // la ranura de cada clip de la principal: su posición par/impar (dos cortes seguidos del mismo archivo no comparten)
  const ranuraDe = (cs, c) => cs.findIndex(x=>x.id === c.id) % 2;
  // saltar sin encolar: si el vídeo aún está buscando el anterior, se apunta solo el último destino
  // (arrastrando la vara se pedían decenas de saltos seguidos y se quedaba atrás)
  // (+1 ms: con el tiempo justo del fotograma, Chromium a veces enseña el anterior por redondeo)
  const saltar = (v, t) => {
    t += 0.001;
    if(v.seeking){ v._pend = t; return; }
    try { v.currentTime = t; } catch(e){}
  };
  /* 28/10, él: "la vara no se para precisa cuando le doy al espacio". El reloj iba por su cuenta y el
     vídeo, a su ritmo: al pausar, la vara (y la imagen) saltaban hasta 200 ms. Ahora cada reproductor
     apunta el instante EXACTO del fotograma que acaba de pintar en pantalla, y la vara va con él. */
  // (16/11) el grupo de reproductores se suelta entero al cerrar el visor
  useEffect(()=>()=>{ pool.current.forEach(v=>{ try { v.pause(); v.removeAttribute("src"); v.load(); v.remove(); } catch(e){} }); pool.current.clear(); },[]);
  // el tiempo (de la línea) del fotograma que se está viendo, o null si no se sabe
  const mostrado = () => {
    const v = visible.current; if(!v || !v._visto) return null;
    const pr = pRef.current, v1 = pr.pistas.find(x=>x.id==="v1");
    const c = v1 && v1.clips.find(x=>x.id === v._visto.clip); if(!c) return null;
    return c.en + (v._visto.t - c.desde) / vel(c);
  };
  const alBuscar = e => { const v = e.target; if(v._pend != null){ const t = v._pend; v._pend = null; try { v.currentTime = t; } catch(x){} } };
  const sincronizar = (t, vel) => {
    const pr = pRef.current, adelante = vel > 0;
    const v1 = pr.pistas.find(x=>x.id==="v1"), cs = v1 ? v1.clips : [];
    const c = clipEn(cs, t);
    let medido = null;
    if(!contV.current) return null;
    if(!c){ pool.current.forEach(v=>{ if(!v.paused) v.pause(); v.style.opacity = 0; }); }
    else {
      // (16/11) su reproductor del grupo (ya cargado si se vio antes): solo hay que buscar su fotograma
      const v = reproductor(fuente(c), ranuraDe(cs, c));
      v.dataset.clip = c.id; v.dataset.ruta = c.ruta;
      if(visible.current !== v){ const o0 = visible.current; visible.current = v; if(o0){ o0.style.opacity = 0; if(!o0.paused) o0.pause(); } setNatural(n => v.videoWidth && (!n || n[0] !== v.videoWidth || n[1] !== v.videoHeight) ? [v.videoWidth, v.videoHeight] : n); }
      const local = c.desde + (t - c.en) * (c.velocidad || 1);
      const base = Math.max(0.0625, Math.min(16, (adelante ? vel : 1) * (c.velocidad || 1)));
      if(!seguir(v, local, base, adelante)){
        if(Math.abs(v.currentTime - local) > (adelante ? 0.2 : 0.005) || (!adelante && v._pend != null)) saltar(v, local);
        v.playbackRate = base;
      }
      v.preservesPitch = !c.tono;
      if(sinARef.current){ v.muted = true; } else { v.muted = false; ponerVolumen(v, c.voz && c.voz.ruta ? 0 : volumenEn(c, t, v1.muda)); }
      // (mover, escalar, girar y opacidad, con sus fotogramas clave)
      v.style.transform = transformCss(c, t - c.en, kRef.current);
      aplicar(v, c, t);
      if(adelante && v.paused) v.play().catch(()=>{});
      if(!adelante && !v.paused) v.pause();
      // reproduciendo, la vara la marca el fotograma que se ve (como en los editores de verdad)
      if(adelante && vel === 1 && !v.paused && v.readyState >= 2){
        const vi = v._visto;
        medido = vi && vi.clip === c.id && performance.now() - vi.at < 150 ? c.en + (vi.t - c.desde) / (c.velocidad || 1) : c.en + (v.currentTime - c.desde) / (c.velocidad || 1);
      }
      // el siguiente, preparado en SU reproductor del grupo (en pausa y en su primer fotograma)
      const sig = cs.find(x=>x.en >= fin(c) - 1e-3 && x.id !== c.id);
      if(sig){ const o = reproductor(fuente(sig), ranuraDe(cs, sig));
        // (16/11, fase 3) a 0,1 s del corte, el siguiente ya ARRANCA escondido (mudo) para llegar al corte en marcha y
        // en su fotograma: sin el retraso de arranque que se notaba en los primeros fotogramas de cada clip
        const falta = (fin(c) - t) / Math.max(0.0625, vel);
        if(o !== v && adelante && sinARef.current && falta < 0.1){
          if(o.dataset.clip !== sig.id){ o.dataset.clip = sig.id; o.dataset.ruta = sig.ruta; }
          o._arranca = true;
          const objetivo = sig.desde - falta * vel * (sig.velocidad || 1);
          if(o.paused){ saltar(o, Math.max(0, objetivo)); o.playbackRate = Math.max(0.0625, Math.min(16, vel * (sig.velocidad || 1))); o.play().catch(()=>{}); }
        } else if(o !== v && (o.dataset.clip !== sig.id || (!o._arranca && Math.abs(o.currentTime - sig.desde) > 0.02))){ o._arranca = false; o.dataset.clip = sig.id; o.dataset.ruta = sig.ruta; if(!o.paused) o.pause(); saltar(o, sig.desde); o.style.transform = transformCss(sig, 0, kRef.current); }
        if(o !== v) o.style.transform = transformCss(sig, 0, kRef.current);
        // los demás del grupo, quietos y escondidos (menos el siguiente, si ya está arrancando)
        pool.current.forEach(x=>{ if(x !== v && !(x === o && o._arranca && adelante)){ if(x.style.opacity !== "0") x.style.opacity = 0; if(!x.paused) x.pause(); x._arranca = false; } });
        if(o !== v && o.style.opacity !== "0") o.style.opacity = 0;
      } else pool.current.forEach(x=>{ if(x !== v){ if(x.style.opacity !== "0") x.style.opacity = 0; if(!x.paused) x.pause(); x._arranca = false; } });
      v._arranca = false;
    }
    // las superpuestas: su clip del instante, en su capa (con su sonido)
    pr.pistas.filter(pi=>pi.tipo==="video" && pi.id!=="v1").forEach(pi=>{
      const c2 = pi.muda ? null : clipEn(pi.clips, t);
      const el = capaDe(pi.id, c2), otro = el === capas.current[pi.id] ? capasImg.current[pi.id] : capas.current[pi.id];
      if(otro && otro.style.visibility !== "hidden"){ otro.style.visibility = "hidden"; if(otro.pause && !otro.paused) otro.pause(); }
      if(!el) return;
      if(!c2){ el.style.visibility = "hidden"; if(el.pause && !el.paused) el.pause(); return; }
      const f = IMAGEN.test(c2.ruta) ? c2.ruta : fuente(c2);
      if(el.dataset.src !== f){ el.src = urlMedio(f); el.dataset.src = f; }
      el.style.visibility = "visible";
      aplicar(el, c2, t);
      if(el.tagName === "VIDEO"){
        const lc = local(c2, t);
        const base2 = Math.max(0.0625, Math.min(16, (adelante ? vel : 1) * (c2.velocidad || 1)));
        if(!seguir(el, lc, base2, adelante)){
          if(Math.abs(el.currentTime - lc) > (adelante ? 0.2 : 0.01)) { try { el.currentTime = lc + 0.001; } catch(e){} }
          el.playbackRate = base2;
        }
        el.preservesPitch = !c2.tono;
        if(sinARef.current) el.muted = true; else { el.muted = false; ponerVolumen(el, c2.voz && c2.voz.ruta ? 0 : volumenEn(c2, t, false)); }
        if(adelante && el.paused) el.play().catch(()=>{});
        if(!adelante && !el.paused) el.pause();
      }
    });
    // (31/10: «Mejorar voz» / «Aislar voz»: en las pistas de vídeo suena su audio limpio, que dura lo mismo que el vídeo)
    // (8/11) «bajar al hablar»: mientras suena la principal, esas pistas bajan (al exportar, con la voz de verdad)
    // (8/11, fase 2) con la onda de la voz: solo baja cuando de verdad se habla (como el sidechain al exportar)
    const vp = pr.pistas.find(x=>x.id==="v1"), cv = vp && !vp.muda ? vp.clips.find(x=>!x.silencio && t >= x.en && t < fin(x)) : null;
    let habla = !!cv;
    if(cv){ const o = (ondasRef.current || {})[cv.ruta], od = o && (Array.isArray(o) ? o : o.p);
      if(od && od.length){ const dt = (!Array.isArray(o) && o.dt) || (cv.dur_src || 1) / od.length, s0 = local(cv, t) - ((!Array.isArray(o) && o.inicio) || 0);
        let m = 0; for(let i = Math.max(0, Math.floor((s0 - 0.35) / dt)); i <= Math.min(od.length - 1, Math.ceil((s0 + 0.03) / dt)); i++) m = Math.max(m, od[i]);
        habla = m * (cv.vol ?? 1) > 0.06; } }
    const vistos = new Set();
    // (16/11) con el motor de audio, aquí no suena nada (lo programa el motor al milisegundo)
    if(sinARef.current){ Object.values(auds.current).forEach(a=>{ if(!a.paused) a.pause(); }); return medido; }
    pr.pistas.filter(pi=>pi.tipo==="audio" || pi.tipo==="video").forEach(pi=>{
      const esV = pi.tipo === "video", id = esV ? "voz_" + pi.id : pi.id;
      vistos.add(id);
      let a = auds.current[id]; if(!a){ a = new Audio(); auds.current[id] = a; }
      let c2 = clipEn(pi.clips, t);
      if(esV && c2 && !(c2.voz && c2.voz.ruta)) c2 = null;
      if(!c2 || pi.muda){ if(!a.paused) a.pause(); return; }
      const ruta = esV ? c2.voz.ruta : ((c2.voz && c2.voz.ruta) || c2.ruta);
      if(a.dataset.ruta !== ruta){ a.dataset.ruta = ruta; a.src = urlMedio(ruta); }
      const lc = local(c2, t);
      if(Math.abs(a.currentTime - lc) > (adelante ? 0.25 : 0.03)) { try { a.currentTime = lc; } catch(e){} }
      a.playbackRate = Math.max(0.0625, Math.min(16, (adelante ? vel : 1) * (c2.velocidad || 1)));
      a.preservesPitch = !c2.tono;
      ponerVolumen(a, volumenEn(c2, t, false) * (pi.ducking && habla ? 0.32 : 1));
      if(adelante && a.paused) a.play().catch(()=>{});
      if(!adelante && !a.paused) a.pause();
    });
    // (8/11, fallo: la música de una pista quitada, o de otro proyecto, seguía sonando) los que ya no tienen pista, callados
    Object.entries(auds.current).forEach(([id, a])=>{ if(!vistos.has(id) && !a.paused) a.pause(); });
    return medido;
  };
  const soltar = async () => {
    // (16/11) suelta TODO el grupo de reproductores (y los audios), para que Windows deje reemplazar los archivos
    pool.current.forEach(v=>{ try { v.pause(); v.removeAttribute("src"); v.load(); v.remove(); } catch(x){} }); pool.current.clear(); visible.current = null;
    Object.values(auds.current).forEach(v=>{ try { if(v){ v.pause(); v.removeAttribute("src"); v.dataset.ruta = ""; v.dataset.src = ""; v.dataset.clip = ""; v.load && v.load(); } } catch(x){} });
    await new Promise(r=>setTimeout(r, 400));     // Windows no deja reemplazar un vídeo abierto
  };
  // el reproductor que se ve (para contar sus fotogramas: el contador de FPS)
  const activoV = () => visible.current;
  // 31/10: al cambiar el clip (moverlo, escalarlo...) con la reproducción parada, su vídeo se coloca YA
  useEffect(()=>{
    if(!reloj) return;
    const t = reloj.t, v1 = proyecto.pistas.find(x=>x.id==="v1"), c = v1 && v1.clips.find(x=>t >= x.en && t < fin(x));
    const v = visible.current;
    if(c && v && v.dataset.clip === c.id) aplicar(v, c, t);
    proyecto.pistas.filter(pi=>pi.tipo==="video" && pi.id!=="v1").forEach(pi=>{ const c2 = clipEn(pi.clips, t), el = capaDe(pi.id, c2); if(el && c2 && el.dataset.src){
      // (19-12) una imagen que cambia de archivo (el horario, al cambiarle la hora) se vuelve a cargar con la reproducción parada
      if(IMAGEN.test(c2.ruta) && el.dataset.src !== c2.ruta){ el.src = urlMedio(c2.ruta); el.dataset.src = c2.ruta; }
      aplicar(el, c2, t); } });
  },[proyecto, k]);
  useImperativeHandle(ref, ()=>({ sincronizar, soltar, activoV, mostrado }));
  useEffect(()=>()=>{ Object.values(auds.current).forEach(a=>{ try { a.pause(); a.src=""; } catch(e){} }); },[]);
  const [W, H] = [proyecto.ancho, proyecto.alto];
  // (16/11, fase 4) los filtros de color, solo cuando cambian las pistas (no en cada fotograma de la vara)
  const filtrosHtml = React.useMemo(()=>{ const cs = proyecto.pistas.filter(x=>x.tipo==="video").flatMap(x=>x.clips);
    return cs.filter(conColor).map(c=>svgFiltro("rfc_" + c.id, c)).join("") + cs.filter(conFxSvg).map(c=>svgFx("rfx_" + c.id, c, proyecto.ancho, proyecto.alto)).join(""); }, [proyecto.pistas, proyecto.ancho, proyecto.alto]);
  const estiloV = {position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"contain",opacity:0,transition:"none"};
  // la altura de cada pista de vídeo: la de más abajo en la línea de tiempo, al fondo
  const vids = proyecto.pistas.filter(x=>x.tipo==="video"), zDe = id => 1 + vids.length - vids.findIndex(x=>x.id===id);
  return (
    /* 30-11 (4.24, él: «que todo el reproductor sea un lienzo, pero que el vídeo salga solo en el medio»): el lienzo ya no
       recorta; lo de dentro (vídeos, subtítulos, textos) va en su caja recortada y las asas de la máscara y del recuadro de
       transformar se ven y se cogen también fuera, en todo el visor */
    <div ref={lienzo} data-lienzo style={{position:"relative",height:"100%",aspectRatio:`${W}/${H}`,maxWidth:"100%",maxHeight:"100%",background:"#000",boxShadow:"0 0 0 1px rgba(255,255,255,0.06)"}}>
      {/* 31/10: el color de cada clip (filtro SVG: lo pinta la gráfica, mismas fórmulas que al exportar) */}
      <svg width="0" height="0" style={{position:"absolute"}} dangerouslySetInnerHTML={{__html: filtrosHtml}}/>
      <div style={{position:"absolute",inset:0,overflow:"hidden"}}>
      {/* 30-11 (4.24, él: «el V más alto es el que se ve por encima»): las capas de vídeo en el ORDEN DE LA LÍNEA DE TIEMPO,
          también la principal (antes iba siempre al fondo y una pista puesta debajo de ella la tapaba) */}
      <div style={{position:"absolute",inset:0,isolation:"isolate"}}>
      {/* (16/11) aquí van los reproductores del grupo (se crean y se sueltan desde el código, uno por archivo) */}
      <div ref={contV} style={{position:"absolute",inset:0,zIndex:zDe("v1")}}/>
      {/* las pistas superpuestas (la primera de la lista es la de más arriba) */}
      {[...proyecto.pistas].reverse().filter(pi=>pi.tipo==="video" && pi.id!=="v1").map(pi=>{
        const est = {...estiloV, visibility:"hidden", opacity:1, zIndex:zDe(pi.id)};
        return <React.Fragment key={pi.id}>
          {pi.clips.some(c=>IMAGEN.test(c.ruta)) && <img ref={el=>{ capasImg.current[pi.id] = el; }} alt="" style={est}/>}
          {pi.clips.some(c=>!IMAGEN.test(c.ruta)) && <video ref={el=>{ capas.current[pi.id] = el; }} playsInline preload="auto" style={est}/>}
        </React.Fragment>;
      })}
      </div>
      {reloj && <CapaSubtitulos proyecto={proyecto} reloj={reloj} info={subs} sel={sel} onElegir={onElegirTexto} onGesto={onGesto}/>}
      {reloj && <CapaTextos proyecto={proyecto} reloj={reloj} sel={sel} onElegir={onElegirTexto} onGesto={onGesto}/>}
      {reloj && <CapaContadores proyecto={proyecto} reloj={reloj} sel={sel} onElegir={onElegirTexto} onGesto={onGesto}/>}
      </div>
      {reloj && cambiarClip && (()=>{
        // el clip ELEGIDO de la principal que se ve ahora: su recuadro para moverlo/escalarlo/girarlo
        const pv = proyecto.pistas.filter(x=>x.tipo==="video"), pc = pv.find(pi=>pi.clips.some(x=>sel && sel.has(x.id) && tv >= x.en && tv < fin(x)));
        const c = pc && pc.clips.find(x=>sel.has(x.id) && tv >= x.en && tv < fin(x));
        const va = pc && pc.id !== "v1" ? capaDe(pc.id, pc.clips.find(x=>sel.has(x.id) && tv >= x.en && tv < fin(x))) : visible.current;
        const nat = va && (va.videoWidth || va.naturalWidth) ? [va.videoWidth || va.naturalWidth, va.videoHeight || va.naturalHeight] : natural;
        if(c && editarMascara && c.mascara) return <EditorMascara c={c} tRel={tv - c.en} W={W} H={H} k={k} natural={nat} onGesto={onGesto} cambiarClip={cambiarClip}/>;
        return c ? <Transformador c={c} tRel={tv - c.en} W={W} H={H} k={k} natural={nat} onGesto={onGesto} cambiarClip={cambiarClip}/> : null;
      })()}
      {/* (18-12) la vista previa de redes (me gusta, comentarios, nombre…) con opacidad media */}
      {redes && <CapaRedes red={redes.red} opacidad={redes.op ?? 0.55} nombre={redes.nombre} desc={redes.desc} vertical={proyecto.alto > proyecto.ancho}/>}
      {guias && <div style={{position:"absolute",inset:0,pointerEvents:"none",overflow:"hidden"}}>
        {/* el centro y lo que tapa la interfaz de YouTube Shorts (título abajo, botones a la derecha) */}
        <div style={{position:"absolute",left:"50%",top:0,bottom:0,borderLeft:"1px dashed rgba(255,255,255,0.35)"}}/>
        <div style={{position:"absolute",top:"50%",left:0,right:0,borderTop:"1px dashed rgba(255,255,255,0.35)"}}/>
        {proyecto.formato==="vertical" && <>
          <div style={{position:"absolute",left:0,right:0,bottom:0,height:"22%",background:"rgba(248,113,113,0.16)",borderTop:"1px solid rgba(248,113,113,0.6)"}}/>
          <div style={{position:"absolute",right:0,top:"38%",bottom:"22%",width:"14%",background:"rgba(248,113,113,0.16)",borderLeft:"1px solid rgba(248,113,113,0.6)"}}/>
          <div style={{position:"absolute",left:0,right:0,top:0,height:"8%",background:"rgba(248,113,113,0.12)"}}/>
        </>}
      </div>}
    </div>);
}));
