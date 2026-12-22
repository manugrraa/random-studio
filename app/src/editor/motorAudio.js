/* RandomEditor · MOTOR DE AUDIO (16/11/2026, fase 1 del motor nuevo).
   Él: "es imposible saber si los audios y los efectos de sonido van bien sincronizados porque sigue dando una falsa imagen
   y un falso audio con respecto a por donde va la vara… cuando intento parar la vara pulsando el espacio, se para con
   retraso".
   Como en los editores de verdad, el RELOJ lo lleva el sonido: todo lo que suena (la voz de la principal, las capas de
   vídeo, la música y los efectos) se programa en un único AudioContext al milisegundo, y la vara se calcula con ese mismo
   reloj (el instante que de verdad está saliendo por los altavoces). Parar corta todo en el acto.
   El sonido llega en trozos de 30 s del archivo (electron/audio.cjs, con caché en disco): así un directo de horas no se
   carga entero, solo los trozos que usa el proyecto. */
import { fin, largo, local, vel, volumenEn, IMAGEN } from "./modelo";

const L = 30;                       // segundos por trozo
/* 22-12 (repaso, vídeos largos): cada trozo descodificado son ~11 MB y se guardaban TODOS para siempre: una hora de montaje
   se comía 1,4 GB, y abrir otro proyecto sumaba. Ahora se guardan los últimos que se usan, se programa solo el minuto y pico
   que viene (y se va reponiendo mientras suena) y el resto del proyecto se deja preparado en el disco, no en memoria. */
const TOPE_TROZOS = 36, HORIZONTE = 75;
// medio segundo de silencio (WAV 8 kHz mono): el <audio> que pone el iPhone en modo «reproducción»
const SILENCIO = (() => { try { const n = 4000, b = new ArrayBuffer(44 + n), d = new DataView(b), w = (o, t) => { for(let i = 0; i < t.length; i++) d.setUint8(o + i, t.charCodeAt(i)); };
  w(0, "RIFF"); d.setUint32(4, 36 + n, true); w(8, "WAVE"); w(12, "fmt "); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true);
  d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, "data"); d.setUint32(40, n, true);
  for(let i = 0; i < n; i++) d.setUint8(44 + i, 128);
  let s = ""; const u = new Uint8Array(b); for(let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return "data:audio/wav;base64," + btoa(s); } catch(e){ return ""; } })();
let mudoIOS = null;

/* (6-12, 4.48.0, el editor en el MÓVIL) `op.trozo(ctx, ruta, k, L)` da el trozo ya descodificado ({ buf } o { sin: true })
   cuando no hay PC que lo saque con ffmpeg (el móvil lo corta del sonido bajado de Drive); `op.sinTempo`: la velocidad
   se aplica acelerando el sonido (sin conservar el tono: solo es para previsualizar). */
export function crearMotorAudio(op = {}) {
  const fs = typeof window !== "undefined" && window.studioFS;
  const propio = typeof op.trozo === "function";
  const disponible = !!((propio || (fs && fs.redAudioTrozo)) && typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext));
  let ac = null, salida = null, mezcla = null, med = null;
  const trozos = new Map();          // clave → { estado: "cargando"|"listo"|"sin"|"error", buf, prom }
  let sesion = null;                 // la reproducción en marcha: { t0, vel, inicio, fuentes:[], id }
  let nSesion = 0;
  let volGeneral = 1;

  const ctx = () => {
    if(!ac){
      // (4.49.1) en el móvil, la frecuencia del propio aparato: forzar 48 kHz en un iPhone a 44,1 da cortes o silencio
      ac = new (window.AudioContext || window.webkitAudioContext)(propio ? { latencyHint: "interactive" } : { latencyHint: "interactive", sampleRate: 48000 });
      salida = ac.createGain(); salida.gain.value = volGeneral; salida.connect(ac.destination);
      /* (18-12, él: «la barra de sonido, más realista, para saber de verdad si el sonido está bien; me suena bajito, pero a
         lo mejor está perfecto») todo suena por `mezcla` (antes del volumen de escucha) y de ahí sale lo que se MIDE: los
         picos de cada canal y la sonoridad con el filtro K de la norma EBU R128 (la de los LUFS de YouTube y TikTok) */
      mezcla = ac.createGain(); mezcla.channelCount = 2; mezcla.channelCountMode = "explicit"; mezcla.channelInterpretation = "speakers";
      mezcla.connect(salida);
      try {
        const an = () => { const a = ac.createAnalyser(); a.fftSize = 2048; a.smoothingTimeConstant = 0; return a; };
        const sp = ac.createChannelSplitter(2), aL = an(), aR = an(); mezcla.connect(sp); sp.connect(aL, 0); sp.connect(aR, 1);
        const hs = ac.createBiquadFilter(); hs.type = "highshelf"; hs.frequency.value = 1681; hs.gain.value = 4;
        const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 38; hp.Q.value = 0.5;
        const spK = ac.createChannelSplitter(2), kL = an(), kR = an();
        mezcla.connect(hs); hs.connect(hp); hp.connect(spK); spK.connect(kL, 0); spK.connect(kR, 1);
        med = { aL, aR, kL, kR, buf: new Float32Array(2048) };
      } catch(e){ med = null; }
      if(propio && typeof document !== "undefined"){
        // iOS suspende (o «interrumpe») el sonido al bloquear, al llamar o al cambiar de app: se reanuda al volver
        const reanudar = () => { if(ac && ac.state !== "running" && document.visibilityState === "visible") ac.resume().catch(()=>{}); };
        document.addEventListener("visibilitychange", reanudar);
        try { ac.addEventListener("statechange", () => { if(ac.state === "interrupted" && sesion) ac.resume().catch(()=>{}); }); } catch(e){}
      }
    }
    return ac;
  };
  const clave = (ruta, k, tempo) => ruta + "|" + k + "|" + tempo.toFixed(4);

  // (lo que está sonando conserva su sonido aunque salga de aquí: solo habría que volver a leerlo si se repite)
  const tope = op.maxTrozos || TOPE_TROZOS;
  let nUso = 0;
  function soltarViejos() {
    const l = [...trozos.entries()].filter(([, t]) => t.buf);
    if(l.length > tope) l.sort((a, b) => a[1].uso - b[1].uso).slice(0, l.length - tope).forEach(([k]) => trozos.delete(k));
  }

  function trozo(ruta, k, tempo) {
    const kk = clave(ruta, k, tempo);
    let t = trozos.get(kk);
    // (22-12, fallo: un clip que aún se estaba bajando de Drive daba error UNA vez y se quedaba mudo hasta reiniciar) se reintenta
    if(t && t.estado === "error" && performance.now() - t.fallo > 4000){ trozos.delete(kk); t = null; }
    if(t){ t.uso = ++nUso; return t; }
    t = { estado: "cargando", buf: null, uso: ++nUso };
    t.prom = (async () => {
      try {
        if(propio){
          const r = await op.trozo(ctx(), ruta, k, L);
          if(!r || r.sin){ t.estado = "sin"; return t; }
          t.buf = r.buf; t.estado = "listo"; soltarViejos(); return t;
        }
        const r = await fs.redAudioTrozo(ruta, k, L, tempo);
        if(r && r.sin){ t.estado = "sin"; return t; }
        if(!r || !r.ok) throw new Error((r && r.error) || "sin respuesta");
        const bytes = r.datos instanceof Uint8Array ? r.datos : new Uint8Array(r.datos);
        t.buf = await ctx().decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
        t.estado = "listo"; soltarViejos();
      } catch(e){ t.estado = "error"; t.error = e.message; t.fallo = performance.now(); }
      return t;
    })();
    trozos.set(kk, t);
    return t;
  }

  /* Lo que SUENA del proyecto: [{ c, ruta, pista, ducking, muda }] (las mismas reglas que la exportación):
     - la principal (v1): su voz mejorada/aislada si la tiene, si no el audio del propio vídeo;
     - las capas de vídeo (no imágenes): igual;
     - las pistas de audio: su archivo (o su voz limpia). */
  function sonidos(pr) {
    const out = [];
    (pr.pistas || []).forEach(pi => {
      if(pi.muda || !(pi.tipo === "video" || pi.tipo === "audio")) return;
      pi.clips.forEach(c => {
        if(!c.ruta || c.silencio) return;
        if(pi.tipo === "video" && IMAGEN.test(c.ruta)) return;
        out.push({ c, ruta: (c.voz && c.voz.ruta) || c.ruta, ducking: !!pi.ducking, principal: pi.id === "v1" });
      });
    });
    return out;
  }
  // con el tono conservado y otra velocidad, el trozo viene ya estirado por ffmpeg (atempo); si no, se acelera al sonar
  const tempoDe = c => (vel(c) !== 1 && !c.tono && !op.sinTempo) ? vel(c) : 1;

  /* «bajar al hablar» (como el sidechain de la exportación): ¿se habla en la principal en el instante t? */
  function hablaEn(pr, ondas, t) {
    const vp = (pr.pistas || []).find(x => x.id === "v1");
    const cv = vp && !vp.muda ? vp.clips.find(x => !x.silencio && t >= x.en && t < fin(x)) : null;
    if(!cv) return false;
    const o = (ondas || {})[cv.ruta], od = o && (Array.isArray(o) ? o : o.p);
    if(!od || !od.length) return true;
    const dt = (!Array.isArray(o) && o.dt) || (cv.dur_src || 1) / od.length, s0 = local(cv, t) - ((!Array.isArray(o) && o.inicio) || 0);
    let m = 0;
    for(let i = Math.max(0, Math.floor((s0 - 0.35) / dt)); i <= Math.min(od.length - 1, Math.ceil((s0 + 0.03) / dt)); i++) m = Math.max(m, od[i]);
    return m * (cv.vol ?? 1) > 0.06;
  }

  /* precarga: pide (sin esperar) los trozos de alrededor del cabezal, para que al darle a reproducir ya estén; los demás del
     proyecto, de uno en uno y solo hasta el disco (sin descodificar) */
  const enDisco = new Set();
  let calentando = 0;
  function precargar(pr, tCab = 0) {
    if(!disponible) return;
    const pide = new Map();
    for(const s of sonidos(pr)){
      const c = s.c, tp = tempoDe(c);
      const k0 = Math.floor(Math.max(0, c.desde) / L), k1 = Math.floor(Math.max(c.desde, c.hasta - 1e-3) / L);
      for(let k = k0; k <= k1; k++){
        const a = c.en + (Math.max(c.desde, k * L) - c.desde) / vel(c), b = c.en + (Math.min(c.hasta, (k + 1) * L) - c.desde) / vel(c);
        const lejos = tCab > b ? (tCab - b) * 3 : Math.max(0, a - tCab);          // (lo de detrás importa menos que lo de delante)
        const kk = clave(s.ruta, k, tp), ya = pide.get(kk);
        if(!ya || lejos < ya.lejos) pide.set(kk, { ruta: s.ruta, k, tp, lejos });
      }
    }
    const l = [...pide.values()].sort((a, b) => a.lejos - b.lejos), cerca = Math.max(8, tope - 8);
    l.slice(0, cerca).forEach(x => trozo(x.ruta, x.k, x.tp));
    if(propio) return;
    const yo = ++calentando;
    (async () => { for(const x of l.slice(cerca)){ const kk = clave(x.ruta, x.k, x.tp); if(enDisco.has(kk)) continue; if(yo !== calentando) return;
      try { const r = await fs.redAudioTrozo(x.ruta, x.k, L, x.tp, true); if(r && (r.ok || r.sin)) enDisco.add(kk); } catch(e){} } })();
  }

  // programa UN clip desde el instante t de la línea, en la sesión `ses`
  function programarClip(ses, pr, ondas, s, tDesde) {
    const c = s.c, v = vel(c), tp = tempoDe(c), velR = ses.vel;
    const tIni = Math.max(tDesde, c.en), tFin = fin(c);
    if(tFin - tIni < 1e-3) return;
    const ac_ = ctx();
    // el volumen de este clip en el tiempo (fundidos, puntos clave y «bajar al hablar"), muestreado cada 20 ms
    const g = ac_.createGain(); g.connect(mezcla || salida);
    const cuando = t => ses.inicio + (t - ses.t0) / velR;
    const paso = 0.02, n = Math.max(2, Math.ceil((tFin - tIni) / paso) + 1);
    const curva = new Float32Array(n);
    let cambia = false;
    for(let i = 0; i < n; i++){
      const t = Math.min(tFin, tIni + i * paso);
      let vol = volumenEn(c, t, false);
      if(s.ducking && hablaEn(pr, ondas, t)) vol *= 0.32;
      curva[i] = vol;
      if(i && Math.abs(curva[i] - curva[0]) > 1e-4) cambia = true;
    }
    const t0g = Math.max(ac_.currentTime, cuando(tIni));
    if(cambia){
      try { g.gain.setValueAtTime(curva[0], t0g); g.gain.setValueCurveAtTime(curva, t0g, Math.max(0.01, (tFin - tIni) / velR)); }
      catch(e){ g.gain.value = curva[0]; }
    } else g.gain.value = curva[0];
    ses.ganancias.push(g);
    // sus trozos, uno detrás de otro en el instante exacto
    const s0 = local(c, tIni), s1 = c.hasta;
    for(let k = Math.floor(s0 / L); k * L < s1 - 1e-4; k++){
      const a = Math.max(s0, k * L), b = Math.min(s1, (k + 1) * L);
      if(b - a < 1e-4) continue;
      const tA = c.en + (a - c.desde) / v;                       // dónde cae en la línea
      let tr = null;
      const lanzar = () => {
        if(sesion !== ses || tr.estado !== "listo") return;
        const ahora = ac_.currentTime;
        let when = cuando(tA), off = (a - k * L) / tp, dur = (b - a) / tp;
        if(when < ahora){                                        // llegó tarde (trozo aún cargando): entra a mitad
          const tarde = (ahora - when) * velR * v / tp;
          off += tarde; dur -= tarde; when = ahora;
          if(dur <= 0.005) return;
        }
        if(off >= tr.buf.duration) return;
        const src = ac_.createBufferSource();
        src.buffer = tr.buf;
        src.playbackRate.value = (tp === 1 ? v : 1) * velR;
        src.connect(g);
        src.start(when, off, Math.min(dur, tr.buf.duration - off));
        ses.fuentes.push(src);
      };
      const pedir = () => { tr = trozo(s.ruta, k, tp); if(tr.estado === "listo") lanzar(); else if(tr.estado === "cargando") tr.prom.then(lanzar); };
      if(tA < tDesde + HORIZONTE * velR) pedir(); else ses.pend.push({ t: tA, f: pedir });
    }
  }

  /* REPRODUCIR desde t0 a la velocidad `velR` (1 normal, 2/4 rápido; hacia atrás no suena) */
  function reproducir(pr, t0, velR, ondas) {
    parar();
    if(!disponible || !(velR > 0)) { sesion = { t0, vel: velR, inicio: null, fuentes: [], ganancias: [], id: ++nSesion, mudo: true, desde: performance.now() }; return; }
    const ac_ = ctx();
    if(ac_.state === "suspended") ac_.resume().catch(()=>{});
    const ses = { t0, vel: velR, inicio: ac_.currentTime + 0.04, fuentes: [], ganancias: [], pend: [], id: ++nSesion };
    sesion = ses;
    for(const s of sonidos(pr)) if(fin(s.c) > t0){
      if(s.c.en < t0 + HORIZONTE * velR) programarClip(ses, pr, ondas, s, t0); else ses.pend.push({ t: s.c.en, f: () => programarClip(ses, pr, ondas, s, s.c.en) }); }
    // (22-12) lo que viene se va programando según avanza, siempre con más de un minuto de margen
    if(ses.pend.length) ses.reloj = setInterval(() => {
      if(sesion !== ses){ clearInterval(ses.reloj); return; }
      const hasta = tiempo() + HORIZONTE * velR, ya = ses.pend.filter(x => x.t < hasta);
      if(ya.length){ ses.pend = ses.pend.filter(x => x.t >= hasta); ya.forEach(x => x.f()); }
      if(!ses.pend.length) clearInterval(ses.reloj);
    }, 5000);
  }

  /* el instante de la línea que está SONANDO ahora (lo que sale por los altavoces): la vara va con él */
  function tiempo() {
    if(!sesion) return null;
    if(sesion.mudo) return sesion.t0 + (performance.now() - sesion.desde) / 1000 * sesion.vel;
    const ac_ = ctx();
    let ahora = ac_.currentTime;
    try {
      const ts = ac_.getOutputTimestamp && ac_.getOutputTimestamp();
      if(ts && ts.contextTime > 0 && ts.performanceTime > 0) ahora = ts.contextTime + (performance.now() - ts.performanceTime) / 1000;
      else ahora -= (ac_.outputLatency || ac_.baseLatency || 0);
    } catch(e){}
    return sesion.t0 + Math.max(0, ahora - sesion.inicio) * sesion.vel;
  }

  /* PARAR en el acto. Devuelve el instante que estaba sonando (null si no había nada) */
  function parar() {
    const t = sesion ? tiempo() : null;
    if(sesion){
      clearInterval(sesion.reloj);
      sesion.fuentes.forEach(f => { try { f.stop(); f.disconnect(); } catch(e){} });
      sesion.ganancias.forEach(g => { try { g.disconnect(); } catch(e){} });
    }
    sesion = null;
    return t;
  }
  const pararMudo = () => { try { if(mudoIOS) mudoIOS.pause(); } catch(e){} };

  /* el proyecto cambió mientras suena: se vuelve a programar desde donde va, sin cortar la vara */
  function reprogramar(pr, ondas) {
    if(!sesion || sesion.mudo) return;
    const t = tiempo(), v = sesion.vel;
    reproducir(pr, t, v, ondas);
  }

  /* (4.48.0) el iPhone solo deja sonar el audio que se arranca DENTRO del toque: se llama desde el botón de reproducir */
  function desbloquear() {
    if(!disponible) return;
    // (4.49.1) Él: «el sonido no se escucha» en el móvil. El iPhone trata el sonido de una web como «ambiente»: con el
    // interruptor de silencio puesto, NO suena. Se pide el modo «reproducción» (como un vídeo); en los iOS que no lo
    // tienen, un <audio> mudo en bucle arrancado en el mismo toque hace el mismo efecto.
    try { if(navigator.audioSession && navigator.audioSession.type !== "playback") navigator.audioSession.type = "playback"; } catch(e){}
    if(propio) try {
      if(!mudoIOS){
        mudoIOS = document.createElement("audio");
        mudoIOS.setAttribute("x-webkit-airplay", "deny"); mudoIOS.preload = "auto"; mudoIOS.loop = true; mudoIOS.playsInline = true;
        mudoIOS.src = SILENCIO;
      }
      const pr = mudoIOS.play(); if(pr && pr.catch) pr.catch(()=>{});
    } catch(e){}
    try {
      const ac_ = ctx();
      if(ac_.state !== "running") ac_.resume().catch(()=>{});
      const b = ac_.createBuffer(1, 1, ac_.sampleRate), s = ac_.createBufferSource();
      s.buffer = b; s.connect(ac_.destination); s.start(0);
    } catch(e){}
  }

  return {
    disponible, precargar, reproducir, parar, tiempo, reprogramar, desbloquear,
    sonando: () => !!sesion,
    // (18-12) lo que suena AHORA (los últimos ~43 ms): pico y media cuadrática de cada canal, y la media cuadrática con
    // el filtro K (para los LUFS). null si no hay sonido programado.
    medidas() {
      if(!med || !sesion) return null;
      const b = med.buf, uno = a => { a.getFloatTimeDomainData(b); let p = 0, s = 0; for(let i = 0; i < b.length; i++){ const x = b[i], y = x < 0 ? -x : x; if(y > p) p = y; s += x * x; } return [p, s / b.length]; };
      const [pL, mL] = uno(med.aL), [pR, mR] = uno(med.aR), [, kL] = uno(med.kL), [, kR] = uno(med.kR);
      return { pL, pR, mL, mR, k: kL + kR };
    },
    volumen(v) { volGeneral = v; if(salida) salida.gain.value = v; },
    estado: () => { let listos = 0, cargando = 0, errores = 0, error = null; trozos.forEach(t => { if(t.estado === "listo") listos++; else if(t.estado === "cargando") cargando++; else if(t.estado === "error"){ errores++; error = t.error; } }); return { listos, cargando, errores, error, contexto: ac ? ac.state : null }; },
    olvidar() { parar(); calentando++; trozos.clear(); enDisco.clear(); pararMudo(); },
  };
}
