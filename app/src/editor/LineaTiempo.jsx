import React from "react";
import { mt, fin, largo, tc, corto, puntosDeCorte, cuantiza, solapa, vel, nuevaPistaAudio, nuevaPistaVideo, nuevaPistaTexto, kfTramo } from "./modelo";
import { I } from "./iconos";
const { useEffect, useLayoutEffect, useRef, useState, useMemo, memo, useCallback } = React;

/* RandomEditor · la línea de tiempo, al estilo de CapCut de PC.
   - cada pista es un LIENZO que pinta solo lo que se ve: el fotograma real de cada punto del clip
     (no una miniatura repetida) y la onda del sonido de abajo hacia arriba
   - encima, los clips como cajas (borde, nombre, asas para recortar); solo los visibles
   - el cabezal y la línea del ratón se mueven solos (el reloj), sin repintar el resto
   - imán: el cabezal, los recortes y los movimientos se pegan a los cortes y marcadores (línea amarilla)
   - v3.14.1, él: "necesito poder navegar por el timeline horizontalmente, con atajos o con una barra":
     barra de abajo (arrastrar = desplazar; sus bordes = acercar/alejar, como Premiere), rueda,
     Re Pág / Av Pág, botón central del ratón arrastrando, y el cabezal nunca se queda fuera de la vista */
export const PAD = 16, ALTO_REGLA = 30;
export const ALTO = { video: 100, audio: 58, texto: 34, subtitulos: 34 };
const ALTO_FOTO = 58, CABECERA = 122, ALTO_BARRA = 16;
const COL = { video:"#1d3557", audio:"#183a2b", texto:"#4c1d95", subtitulos:"#115e59", sel:"#D4AF37", borde:"rgba(255,255,255,0.16)" };
const ZMIN = 0.5, ZMAX = 2000;
/* 8/11 (optimización, prueba real: el zoom con la rueda iba a 45 FPS): la onda se guarda en PIRÁMIDE (cada nivel, el
   máximo de cada dos del anterior) y cada píxel mira como mucho 3-4 valores en vez de cientos al alejarse */
const PIRAMIDES = new WeakMap();
function piramide(od) {
  let p = PIRAMIDES.get(od); if(p) return p;
  p = [od];
  while(p[p.length - 1].length > 64){ const a = p[p.length - 1], b = new Float32Array(Math.ceil(a.length / 2)); for(let i = 0; i < b.length; i++) b[i] = Math.max(a[2 * i], a[2 * i + 1] || 0); p.push(b); }
  PIRAMIDES.set(od, p); return p;
}
function maxEntre(p, i0, i1) {
  const n = p[0].length; i0 = Math.max(0, i0); i1 = Math.min(n, i1); if(i1 <= i0) return 0;
  let k = Math.max(0, Math.min(p.length - 1, Math.floor(Math.log2(i1 - i0)) - 1)), a = p[k], m = 0;
  for(let i = i0 >> k, j = Math.ceil(i1 / (1 << k)); i < j && i < a.length; i++) if(a[i] > m) m = a[i];
  return m;
}
// 8/11 (los «roles» de Final Cut): cada pista de audio con el color de lo que lleva, para encontrarlo de un vistazo
const ROL = [[/m[uú]sica/i, "#1e3a5f", "rgba(96,165,250,0.95)"], [/sfx|efecto|sonido/i, "#4a2a12", "rgba(251,146,60,0.95)"], [/voz|locuci/i, "#183a2b", "rgba(74,222,128,0.95)"]];
const rolDe = pi => pi.tipo === "audio" ? (ROL.find(r=>r[0].test(pi.nombre || "")) || null) : null;

function pasoRegla(zoom, fps) {
  const opciones = [1/fps, 2/fps, 5/fps, 10/fps, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];
  return opciones.find(s => s * zoom >= 80) || 600;
}

/* 17-12 (él: «que se vieran los fotogramas clave en los clips, con un botón abajo a la derecha para verlos u ocultarlos, y
   que el cabezal se pegue a ellos»): los instantes con ◆ del clip (de cualquier propiedad), relativos a su principio */
export const kfsDe = c => [...new Set(Object.values(c.kf || {}).flatMap(l=>(l || []).map(x=>+(+x[0]).toFixed(3))))].filter(t=>t >= 0 && t <= largo(c) + 1e-6).sort((a, b)=>a - b);
const Clip = memo(function Clip({ c, pista, zoom, elegido, cuchilla, onDown, onMenu, onDoble, alto, af, referencia, eligiendo, onVerKf, onIr }) {
  const w = Math.max(3, largo(c) * zoom), h = alto;
  const kfs = kfsDe(c), verKf = c.verKf === true;      // (17-12, él: «que no salga pulsado solo: que lo pulse yo»)
  return (
    <div onMouseDown={e=>onDown(e, c, pista, "mover")} onContextMenu={e=>onMenu(e, c, pista)} onDoubleClick={e=>onDoble && onDoble(e, c, pista)}
      style={{position:"absolute",left:PAD + c.en*zoom,top:0,width:w,height:h,borderRadius:5,boxSizing:"border-box",
        border:`2px solid ${elegido ? COL.sel : COL.borde}`, boxShadow: elegido ? "0 0 0 1px rgba(212,175,55,0.35), 0 0 12px rgba(212,175,55,0.25)" : "none",
        cursor: cuchilla || eligiendo ? "crosshair" : "grab", outline: referencia ? "2px dashed #4ade80" : "none", outlineOffset: 1}}>
      {/* (16-12) el clip de referencia de «Igualar el volumen» */}
      {referencia && <div style={{position:"absolute",left:4,bottom:3,fontSize:9,fontWeight:800,padding:"1px 5px",borderRadius:4,background:"#4ade80",color:"#000",zIndex:3,pointerEvents:"none"}}>REFERENCIA</div>}
      {w > 30 && <div style={{position:"absolute",left:5,top:pista.tipo==="texto"||pista.tipo==="subtitulos"?Math.max(1, (h - 13) / 2):3,right:5,fontSize:10.5,fontWeight:700,color:"#fff",textShadow:"0 1px 3px #000",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",pointerEvents:"none"}}>
        {c.silencio && c.ruta && !c.efecto && !c.imagen && <span style={{display:"inline-block",verticalAlign:"-1px",marginRight:3}}>{I.mudoChico}</span>}{c.tipo === "texto" || c.tipo === "sub" ? (c.tipo === "texto" ? "T  " : "") + (c.texto || "").split("\n").join(" ") : (c.efecto ? "✦ " : c.imagen ? "▣ " : "") + c.nombre}</div>}
      {/* (17-12) enlazado con otro clip: una cadenita abajo a la izquierda */}
      {c.enlace && w > 22 && <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"
        style={{position:"absolute",left:5,bottom:3,filter:"drop-shadow(0 1px 2px #000)",pointerEvents:"none",opacity:0.9}}><title>Enlazado</title>
        <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>}
      {w > 60 && pista.tipo==="video" && <div style={{position:"absolute",right:6,top:af-15,fontSize:9.5,fontWeight:700,color:"#eee",textShadow:"0 1px 3px #000",pointerEvents:"none"}}>{corto(largo(c))}</div>}
      {/* (17-12) sus fotogramas clave: rombos (clic = el cabezal va ahí) y el botón para verlos u ocultarlos */}
      {kfs.length > 0 && verKf && kfs.map(t=><div key={t} onMouseDown={e=>{ e.stopPropagation(); e.preventDefault(); onIr && onIr(c.en + t); }}
        title={`Fotograma clave · ${t.toFixed(2)} s del clip (clic: ir)`}
        style={{position:"absolute",left:Math.min(w - 5, Math.max(-1, t * zoom - 4.5)),bottom:Math.max(2, h * 0.18),width:9,height:9,transform:"rotate(45deg)",
          background:"var(--gold)",border:"1px solid #000",boxShadow:"0 0 3px rgba(0,0,0,0.9)",cursor:"pointer",zIndex:2}}/>)}
      {kfs.length > 0 && w > 26 && <div onMouseDown={e=>{ e.stopPropagation(); e.preventDefault(); onVerKf && onVerKf(c); }}
        title={verKf ? "Ocultar los fotogramas clave (y que el cabezal no se pegue a ellos)" : `Ver los ${kfs.length} fotogramas clave`}
        style={{position:"absolute",right:12,bottom:3,width:14,height:14,borderRadius:3,display:"flex",alignItems:"center",justifyContent:"center",cursor:"pointer",zIndex:2,
          background:verKf ? "rgba(212,175,55,0.9)" : "rgba(0,0,0,0.65)",color:verKf ? "#000" : "#ccc",fontSize:9,border:"1px solid rgba(0,0,0,0.6)"}}>◆</div>}
      {/* 8/11 (Vegas/CapCut): los fundidos se arrastran desde las bolitas de arriba del clip */}
      {!cuchilla && (pista.tipo==="audio" || pista.tipo==="video") && pista.id !== "v1" && w > 44 && <>
        <div onMouseDown={e=>onDown(e, c, pista, "fi")} title={"Arrastra: fundido de entrada (" + (c.fade_in || 0).toFixed(2) + " s)"}
          style={{position:"absolute",left:Math.min(w / 2 - 6, (c.fade_in || 0) * zoom) + 2,top:2,width:9,height:9,borderRadius:"50%",background:"#fff",opacity:elegido ? 0.95 : 0.45,cursor:"ew-resize",zIndex:2,boxShadow:"0 0 3px #000"}}/>
        <div onMouseDown={e=>onDown(e, c, pista, "fo")} title={"Arrastra: fundido de salida (" + (c.fade_out || 0).toFixed(2) + " s)"}
          style={{position:"absolute",right:Math.min(w / 2 - 6, (c.fade_out || 0) * zoom) + 2,top:2,width:9,height:9,borderRadius:"50%",background:"#fff",opacity:elegido ? 0.95 : 0.45,cursor:"ew-resize",zIndex:2,boxShadow:"0 0 3px #000"}}/>
      </>}
      {!cuchilla && <>
        <div onMouseDown={e=>onDown(e, c, pista, "izq")} title="Recortar el principio"
          style={{position:"absolute",left:-2,top:-2,bottom:-2,width:9,cursor:"ew-resize",borderRadius:"5px 0 0 5px",background:elegido?COL.sel:"transparent"}}/>
        <div onMouseDown={e=>onDown(e, c, pista, "der")} title="Recortar el final"
          style={{position:"absolute",right:-2,top:-2,bottom:-2,width:9,cursor:"ew-resize",borderRadius:"0 5px 5px 0",background:elegido?COL.sel:"transparent"}}/>
      </>}
    </div>);
});

/* la barra de desplazamiento: toda la línea de tiempo en pequeño; el tramo claro es lo que se ve.
   Arrastrarlo desplaza; arrastrar sus bordes acerca o aleja; clic fuera centra la vista ahí. */
function Barra({ ancho, zoom, scroll, dur, marcadores, puntos, reloj, onVista }) {
  const pista = useRef(null), cab = useRef(null);
  const [W0, setW0] = useState(ancho);
  useEffect(()=>{ const el = pista.current; if(!el) return; const ro = new ResizeObserver(()=>setW0(el.clientWidth)); ro.observe(el); setW0(el.clientWidth); return ()=>ro.disconnect(); },[]);
  const S = Math.max(dur + 20, 1);                                   // segundos que representa la barra
  const W = Math.max(1, W0);
  const t0 = Math.max(0, (scroll - PAD) / zoom), vis = ancho / zoom;
  const L = Math.min(W - 24, t0 / S * W), R = Math.max(L + 24, Math.min(W, (t0 + vis) / S * W));
  const zRef = useRef({zoom, t0, vis, S, W}); zRef.current = {zoom, t0, vis, S, W};
  useEffect(()=>reloj.oir(t=>{ if(cab.current) cab.current.style.transform = `translateX(${t / zRef.current.S * zRef.current.W}px)`; }),[reloj]);
  useEffect(()=>{ if(cab.current) cab.current.style.transform = `translateX(${reloj.t / S * W}px)`; },[S, W]);
  const arrastrar = (e, modo) => {
    if(e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX, a = zRef.current;
    const tL = a.t0, tR = a.t0 + a.vis;
    const mover = ev => {
      const dts = (ev.clientX - x0) / a.W * a.S;
      if(modo === "mover") onVista(null, Math.max(0, tL + dts));
      else if(modo === "izq"){ const n = Math.max(0, Math.min(tR - 0.05, tL + dts)); onVista(ancho / (tR - n), n); }
      else { const n = Math.max(tL + 0.05, tR + dts); onVista(ancho / (n - tL), tL); }
    };
    const soltar = () => { window.removeEventListener("mousemove", mover); window.removeEventListener("mouseup", soltar); };
    window.addEventListener("mousemove", mover); window.addEventListener("mouseup", soltar);
  };
  const clicFuera = e => {
    if(e.button !== 0) return;
    const r = pista.current.getBoundingClientRect(), t = (e.clientX - r.left) / W * S;
    onVista(null, Math.max(0, t - vis / 2));
    arrastrar(e, "mover");
  };
  return (
    <div style={{display:"flex",height:ALTO_BARRA + 8,alignItems:"center",borderTop:"1px solid #222",background:"#121212",flexShrink:0}}>
      <div style={{width:CABECERA,flexShrink:0}}/>
      <div ref={pista} onMouseDown={clicFuera} title="Arrastra para moverte · sus bordes, para acercar o alejar"
        style={{position:"relative",flex:1,minWidth:0,marginRight:6,height:ALTO_BARRA,background:"#1a1a1a",borderRadius:4,cursor:"pointer",overflow:"hidden"}}>
        {puntos.map((q, k)=><div key={"p"+k} style={{position:"absolute",left:q / S * W,top:4,bottom:4,width:1,background:"rgba(255,255,255,0.13)"}}/>)}
        {(marcadores||[]).map((m, k)=><div key={"m"+k} style={{position:"absolute",left:mt(m) / S * W - 1,top:0,bottom:0,width:2,background:(m && m.color) || "#60a5fa"}}/>)}
        <div onMouseDown={e=>arrastrar(e, "mover")} style={{position:"absolute",left:L,width:R - L,top:1,bottom:1,borderRadius:4,
          background:"rgba(255,255,255,0.16)",border:"1px solid rgba(255,255,255,0.28)",boxSizing:"border-box",cursor:"grab"}}>
          <div onMouseDown={e=>arrastrar(e, "izq")} title="Acercar / alejar" style={{position:"absolute",left:-1,top:-1,bottom:-1,width:7,cursor:"ew-resize",background:"rgba(212,175,55,0.75)",borderRadius:"4px 0 0 4px"}}/>
          <div onMouseDown={e=>arrastrar(e, "der")} title="Acercar / alejar" style={{position:"absolute",right:-1,top:-1,bottom:-1,width:7,cursor:"ew-resize",background:"rgba(212,175,55,0.75)",borderRadius:"0 4px 4px 0"}}/>
        </div>
        <div ref={cab} style={{position:"absolute",left:0,top:0,bottom:0,width:2,background:"#fff",pointerEvents:"none"}}/>
      </div>
    </div>);
}

export function LineaTiempo({ proyecto, zoom, setZoom, sel, setSel, herramienta, iman, reloj, jugando, tiras, ondas,
                              onIr, onGesto, onDividirEn, onSoltarMedio, onMenu, onPista, onDoble, escalaAlto = 1, skim, onSkim, elegirClip, refId, onVerKf, zoomCabezal }) {
  // 8/11 (DaVinci/Premiere: alto de pista ajustable): «compactas» para ver muchas pistas a la vez
  const kAlto = Math.max(0.3, Math.min(1.2, escalaAlto || 1));
  const AL = useMemo(()=>({ video: Math.round(ALTO.video * kAlto), audio: Math.max(16, Math.round(ALTO.audio * kAlto)), texto: Math.max(16, Math.round(ALTO.texto * kAlto)), subtitulos: Math.max(16, Math.round(ALTO.subtitulos * kAlto)) }),[kAlto]);
  const AF = Math.round(ALTO_FOTO * kAlto);
  const reglaFija = useRef(null), reglaHueco = useRef(null), cabezaFija = useRef(null);
  const caja = useRef(null), vertical = useRef(null), regla = useRef(null), cabezal = useRef(null), hover = useRef(null), hoverTxt = useRef(null), aviso = useRef(null), guia = useRef(null);
  const lienzos = useRef({});
  const [scroll, setScroll] = useState(0);
  const [ancho, setAncho] = useState(1000);
  const fps = proyecto.fps || 30;
  const mag = !!proyecto.magnetica;
  const dur = useMemo(()=>Math.max(0, ...proyecto.pistas.flatMap(pi=>pi.clips.map(fin))),[proyecto]);
  // (17-12) + los fotogramas clave que se ven en los clips: el cabezal también se pega a ellos
  const puntos = useMemo(()=>{ const ps = puntosDeCorte(proyecto);
    const ks = proyecto.pistas.flatMap(pi=>pi.clips.filter(c=>c.kf && c.verKf === true).flatMap(c=>kfsDe(c).map(t=>+(c.en + t).toFixed(4))));
    return ks.length ? [...new Set([...ps, ...ks])].sort((a, b)=>a - b) : ps; },[proyecto]);
  const anchoTotal = Math.max(ancho, (dur + 20) * zoom + PAD * 2);
  const pRef = useRef(proyecto); pRef.current = proyecto;
  const zRef = useRef(zoom); zRef.current = zoom;
  const durRef = useRef(dur); durRef.current = dur;

  // el tamaño visible
  useEffect(()=>{
    const el = caja.current; if(!el) return;
    const ro = new ResizeObserver(()=>setAncho(el.clientWidth)); ro.observe(el); setAncho(el.clientWidth);
    return ()=>ro.disconnect();
  },[]);
  // desplazar (un solo repintado por fotograma, aunque lleguen muchos eventos)
  const pend = useRef(false);
  const alDesplazar = () => { if(pend.current) return; pend.current = true; requestAnimationFrame(()=>{ pend.current = false; if(caja.current) setScroll(caja.current.scrollLeft); }); };
  const desplazarA = x => { const el = caja.current; if(!el) return; el.scrollLeft = Math.max(0, x); alDesplazar(); };
  // poner la vista: zoom (o null = el mismo) y el segundo que queda en el borde izquierdo
  // (con zoom nuevo, el desplazamiento se aplica cuando el contenido ya tiene su ancho nuevo)
  const objetivo = useRef(null);
  const ponerVista = (z, tIzq) => {
    const nz = z == null ? zRef.current : Math.max(ZMIN, Math.min(ZMAX, z));
    if(nz !== zRef.current){ zRef.current = nz; objetivo.current = tIzq * nz + PAD; setZoom(nz); }
    else desplazarA(tIzq * nz + PAD);
  };
  // el zoom que llega de fuera (botones, Ctrl++ / Ctrl+-, la barra de zoom) acerca alrededor del cabezal
  const zAnt = useRef(zoom);
  useLayoutEffect(()=>{
    const oz = zAnt.current; zAnt.current = zoom;
    if(objetivo.current != null){ const x = objetivo.current; objetivo.current = null; desplazarA(x); return; }
    const el = caja.current; if(!el || oz === zoom) return;
    const enPantalla = reloj.t * oz + PAD - el.scrollLeft;
    desplazarA(reloj.t * zoom + PAD - (enPantalla >= 0 && enPantalla <= el.clientWidth ? enPantalla : el.clientWidth * 0.35));
  },[zoom]);

  // el cabezal sigue al reloj (sin pasar por React) y nunca se queda fuera de la vista
  useEffect(()=>reloj.oir(t=>{
    const x = PAD + t * zRef.current;
    if(cabezal.current) cabezal.current.style.transform = `translateX(${x}px)`;
    const el = caja.current; if(!el || arrastrando.current) return;
    if(jugando.current){ if(x > el.scrollLeft + el.clientWidth - 80 || x < el.scrollLeft) desplazarA(x - 120); }
    else if(x < el.scrollLeft + 4 || x > el.scrollLeft + el.clientWidth - 4) desplazarA(x - el.clientWidth * 0.35);
  }),[reloj]);
  useEffect(()=>{ if(cabezal.current) cabezal.current.style.transform = `translateX(${PAD + reloj.t * zoom}px)`; },[zoom]);

  // ---- pintar: la regla y cada pista (solo lo visible)
  const tam = (cv, w, h) => { const dpr = window.devicePixelRatio || 1; if(cv.width !== Math.round(w*dpr) || cv.height !== Math.round(h*dpr)){ cv.width = Math.round(w*dpr); cv.height = Math.round(h*dpr); } const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h); return g; };
  useEffect(()=>{
    const cv = regla.current; if(!cv) return;
    const g = tam(cv, ancho, ALTO_REGLA);
    const paso = pasoRegla(zoom, fps), sub = paso / 5;
    const t0 = Math.max(0, (scroll - PAD) / zoom), t1 = (scroll + ancho) / zoom;
    g.fillStyle = "rgba(255,255,255,0.18)";
    for(let t = Math.floor(t0 / sub) * sub; t <= t1; t += sub){ const x = PAD + t*zoom - scroll; g.fillRect(Math.round(x), ALTO_REGLA-6, 1, 6); }
    g.fillStyle = "rgba(255,255,255,0.55)"; g.font = "10px system-ui, sans-serif";
    for(let t = Math.floor(t0 / paso) * paso; t <= t1; t += paso){
      const x = PAD + t*zoom - scroll; g.fillRect(Math.round(x), ALTO_REGLA-13, 1, 13);
      g.fillText(paso < 1 ? tc(t, fps) : corto(t), x + 4, 12);
    }
    if(proyecto.portada != null){ const x = PAD + proyecto.portada*zoom - scroll; g.fillStyle = "#D4AF37";      // la portada, un rombo dorado
      g.beginPath(); g.moveTo(x, 15); g.lineTo(x+6, 22); g.lineTo(x, 29); g.lineTo(x-6, 22); g.closePath(); g.fill(); }
    // (8/11, fase 2: marcadores con nombre y color, como Premiere/DaVinci)
    (proyecto.marcadores||[]).forEach(m=>{ const x = PAD + mt(m)*zoom - scroll; g.fillStyle = (m && m.color) || "#60a5fa";
      g.beginPath(); g.moveTo(x-5, 16); g.lineTo(x+5, 16); g.lineTo(x+5, 24); g.lineTo(x, 29); g.lineTo(x-5, 24); g.closePath(); g.fill();
      if(m && m.nombre){ g.font = "bold 10px system-ui, sans-serif"; g.fillText(m.nombre.slice(0, 24), x + 8, 26); g.font = "10px system-ui, sans-serif"; g.fillStyle = "rgba(255,255,255,0.55)"; } });
  },[zoom, scroll, ancho, proyecto.marcadores, proyecto.portada, fps]);

  // (8/11, optimización: arrastrando un clip se repintaban TODAS las pistas en cada movimiento) cada pista solo se repinta
  // si cambió ella o la vista
  const pintado = useRef({});
  useEffect(()=>{
    const t0 = Math.max(0, (scroll - PAD) / zoom) - 1, t1 = (scroll + ancho) / zoom + 1;
    proyecto.pistas.forEach(pi=>{
      const cv = lienzos.current[pi.id]; if(!cv) return;
      const ya = pintado.current[pi.id];
      if(ya && ya.pi === pi && ya.zoom === zoom && ya.scroll === scroll && ya.ancho === ancho && ya.tiras === tiras && ya.ondas === ondas && ya.AL === AL && ya.cv === cv) return;
      pintado.current[pi.id] = { pi, zoom, scroll, ancho, tiras, ondas, AL, cv };
      const H = AL[pi.tipo];
      const g = tam(cv, ancho, H);
      pi.clips.forEach(c=>{
        if(fin(c) < t0 || c.en > t1) return;
        const x0 = PAD + c.en*zoom - scroll, x1 = PAD + fin(c)*zoom - scroll;
        const a = Math.max(0, x0), b = Math.min(ancho, x1);
        if(b <= a) return;
        g.save(); g.beginPath(); g.rect(a, 0, b - a, H); g.clip();
        g.fillStyle = (rolDe(pi) || [])[1] || COL[pi.tipo] || COL.audio; g.fillRect(a, 0, b - a, H);
        if(pi.tipo === "texto" || pi.tipo === "subtitulos"){ g.restore(); return; }
        const gris = c.silencio || pi.muda;
        const tsrc = x => c.desde + ((x + scroll - PAD) / zoom - c.en) * vel(c);       // el segundo del archivo en esa x
        if(pi.tipo==="video"){
          const tr = tiras[c.ruta];
          if(tr && tr.img && tr.img.complete && tr.img.naturalWidth){
            const tw = tr.fw * AF / tr.fh;
            let x = x0 + Math.floor((a - x0) / tw) * tw;
            for(; x < b; x += tw){
              const i = Math.max(0, Math.min(tr.n - 1, Math.floor(tsrc(x + tw/2) / tr.dur * tr.n)));
              g.drawImage(tr.img, i * tr.fw, 0, tr.fw, tr.fh, x, 0, tw, AF);
            }
          }
          g.fillStyle = "rgba(5,10,18,0.92)"; g.fillRect(a, AF, b - a, H - AF);
        }
        // la onda: de abajo hacia arriba, un pico por píxel
        // (5/11) cada pico dura «dt» segundos exactos desde «inicio» (antes se estiraban sobre la duración del vídeo)
        const ond = ondas[c.ruta], od = ond && (Array.isArray(ond) ? ond : ond.p);
        if(od && od.length){
          const ytop = pi.tipo==="video" ? AF + 3 : 16, hW = H - ytop - 3, base = H - 3, n = od.length;
          const dt = (ond && ond.dt) || ((c.dur_src || 1) / n), ini = (ond && ond.inicio) || 0;
          g.fillStyle = gris ? "rgba(150,150,150,0.55)" : (pi.tipo==="video" ? "rgba(96,165,250,0.95)" : (rolDe(pi) || [])[2] || "rgba(74,222,128,0.95)");
          const vf = Math.min(1.25, c.vol ?? 1), pir = piramide(od);
          // (la onda como UN polígono: su contorno de arriba y la base; lo más barato de pintar)
          g.beginPath(); g.moveTo(Math.floor(a), base);
          for(let x = Math.floor(a); x < b; x++){
            const s0 = tsrc(x) - ini, s1 = tsrc(x + 1) - ini;
            const i0 = Math.floor(s0 / dt), i1 = Math.max(i0 + 1, Math.ceil(s1 / dt));
            const hh = Math.max(1, maxEntre(pir, i0, i1) * vf * hW);
            g.lineTo(x, base - hh); g.lineTo(x + 1, base - hh);
          }
          g.lineTo(Math.ceil(b), base); g.closePath(); g.fill();
        }
        // los fundidos, como una cuña oscura
        const fi = (c.fade_in||0) * zoom, fo = (c.fade_out||0) * zoom;
        g.fillStyle = "rgba(0,0,0,0.45)";
        if(fi > 0){ g.beginPath(); g.moveTo(x0, 0); g.lineTo(x0 + fi, 0); g.lineTo(x0, H); g.closePath(); g.fill(); }
        if(fo > 0){ g.beginPath(); g.moveTo(x1, 0); g.lineTo(x1 - fo, 0); g.lineTo(x1, H); g.closePath(); g.fill(); }
        g.restore();
      });
    });
  },[proyecto, zoom, scroll, ancho, tiras, ondas, AL]);

  // ---- encajar (imán), con la línea amarilla donde engancha
  const encajado = useRef(null);
  // (ignorar: el id de un clip, o un Set con los de un grupo que se mueve junto)
  const encaje = (t, ignorar) => {
    if(!iman) return t;
    const u = 9 / zRef.current;
    const fuera = ignorar instanceof Set ? ignorar : new Set([ignorar]);
    const ps = [reloj.t, ...(pRef.current.marcadores||[]).map(mt), ...pRef.current.pistas.flatMap(pi=>pi.clips.filter(c=>!fuera.has(c.id)).flatMap(c=>[c.en, fin(c)]))];
    let mejor = t, d = u;
    ps.forEach(q=>{ if(Math.abs(q - t) < d){ d = Math.abs(q - t); mejor = q; } });
    if(mejor !== t) encajado.current = mejor;
    return mejor;
  };
  const mostrarGuia = t => { const el = guia.current; if(!el) return; if(t == null){ el.style.display = "none"; return; } el.style.display = "block"; el.style.transform = `translateX(${PAD + t * zRef.current}px)`; };
  const tDeX = clientX => { const r = caja.current.getBoundingClientRect(); return Math.max(0, (clientX - r.left + caja.current.scrollLeft - PAD) / zRef.current); };
  const avisar = (txt, clientX) => {
    const el = aviso.current; if(!el) return;
    if(!txt){ el.style.display = "none"; return; }
    const r = el.parentElement.getBoundingClientRect();
    el.style.display = "block"; el.textContent = txt; el.style.left = (clientX - r.left + 12) + "px";
  };

  // ---- arrastrar cerca del borde: la vista se desplaza sola (y lo arrastrado sigue al ratón)
  const arrastrando = useRef(false);
  const auto = useRef({ raf:0, ev:null, mover:null });
  const autoDesplazar = (ev, mover) => {
    const a = auto.current; a.ev = ev; a.mover = mover;
    const el = caja.current; if(!el) return;
    const r = el.getBoundingClientRect(), borde = 48;
    const v = ev.clientX > r.right - borde ? (ev.clientX - (r.right - borde)) : ev.clientX < r.left + borde ? -((r.left + borde) - ev.clientX) : 0;
    if(!v){ cancelAnimationFrame(a.raf); a.raf = 0; return; }
    if(a.raf) return;
    const paso = () => {
      const r2 = el.getBoundingClientRect(), e2 = a.ev;
      const v2 = e2.clientX > r2.right - borde ? (e2.clientX - (r2.right - borde)) : e2.clientX < r2.left + borde ? -((r2.left + borde) - e2.clientX) : 0;
      if(!v2){ a.raf = 0; return; }
      el.scrollLeft = Math.max(0, el.scrollLeft + Math.sign(v2) * Math.min(40, 4 + Math.abs(v2) * 0.6)); alDesplazar();
      a.mover(e2, true);
      a.raf = requestAnimationFrame(paso);
    };
    a.raf = requestAnimationFrame(paso);
  };
  const pararAuto = () => { cancelAnimationFrame(auto.current.raf); auto.current.raf = 0; };

  // ---- el cabezal (arrastrar en la regla o en un hueco): se pega a los bordes de los trozos
  const soltarFoco = () => { const a = document.activeElement; if(a && a !== document.body && a.blur) a.blur(); };
  const arrastrarCabezal = e => {
    if(e.button !== 0) return;
    e.preventDefault(); soltarFoco();
    if(!e.shiftKey) setSel(new Set());
    arrastrando.current = true;
    const mover = (ev, desdeAuto) => {
      let t = tDeX(ev.clientX), q = null;
      if(iman && !ev.altKey){ const u = 9 / zRef.current; q = puntos.find(p=>Math.abs(p - t) < u); if(q != null) t = q; }
      mostrarGuia(q);
      onIr(cuantiza(Math.min(t, durRef.current), fps));
      if(!desdeAuto) autoDesplazar(ev, mover);
    };
    mover(e, true);
    const soltar = () => { arrastrando.current = false; pararAuto(); mostrarGuia(null); window.removeEventListener("mousemove", mover); window.removeEventListener("mouseup", soltar); };
    window.addEventListener("mousemove", mover); window.addEventListener("mouseup", soltar);
  };

  // ---- arrastrar en un hueco de las pistas = recuadro de selección (como el escritorio de Windows);
  //      un clic sin arrastrar mueve el cabezal ahí (Shift/Ctrl: se suma a lo elegido)
  const marco = useRef(null);
  const seleccionCaja = e => {
    if(e.button !== 0) return;
    e.preventDefault(); soltarFoco();
    const x0 = e.clientX, y0 = e.clientY, suma = e.shiftKey || e.ctrlKey, base = suma ? new Set(sel) : new Set();
    const fuera = marco.current.parentElement.getBoundingClientRect();
    let activo = false;
    const mover = ev => {
      if(!activo && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 5) return;
      activo = true;
      const l = Math.min(x0, ev.clientX), r = Math.max(x0, ev.clientX), t = Math.min(y0, ev.clientY), b = Math.max(y0, ev.clientY);
      Object.assign(marco.current.style, { display:"block", left:(l - fuera.left)+"px", top:(t - fuera.top)+"px", width:(r - l)+"px", height:(b - t)+"px" });
      const cr = caja.current.getBoundingClientRect(), sc = caja.current.scrollLeft;
      const n = new Set(base);
      pRef.current.pistas.forEach(pi=>{
        const fr = filas.current[pi.id]; if(!fr || pi.bloqueada) return;
        const rr = fr.getBoundingClientRect(); if(rr.bottom < t || rr.top > b) return;
        pi.clips.forEach(c=>{ const cl = cr.left + PAD + c.en * zRef.current - sc, crr = cl + largo(c) * zRef.current; if(crr >= l && cl <= r) n.add(c.id); });
      });
      setSel(n);
    };
    const soltar = ev => {
      window.removeEventListener("mousemove", mover); window.removeEventListener("mouseup", soltar);
      marco.current.style.display = "none";
      if(!activo){ if(!suma) setSel(new Set()); onIr(cuantiza(Math.min(tDeX(ev.clientX), durRef.current), fps)); }
    };
    window.addEventListener("mousemove", mover); window.addEventListener("mouseup", soltar);
  };

  // ---- los clips: elegir, mover, recortar, o cortar con la cuchilla
  const filas = useRef({});
  const pistaBajo = clientY => Object.entries(filas.current).find(([id, el])=>{ if(!el) return false; const r = el.getBoundingClientRect(); return clientY >= r.top && clientY <= r.bottom; });
  const onDown = (e, c, pista, modo) => {
    if(e.button !== 0) return;
    e.stopPropagation(); e.preventDefault(); soltarFoco();
    // (16-12) eligiendo el clip de referencia (Igualar el volumen): el clic lo elige y no toca la selección
    if(elegirClip){ elegirClip(c, pista); return; }
    if(pista.bloqueada) return;
    if(herramienta === "cuchilla"){ onDividirEn(c.id, cuantiza(encaje(tDeX(e.clientX), null), fps)); return; }
    if(e.shiftKey || e.ctrlKey){ setSel(s=>{ const n = new Set(s); n.has(c.id) ? n.delete(c.id) : n.add(c.id); return n; }); return; }
    if(!sel.has(c.id)) setSel(new Set([c.id]));
    const x0 = e.clientX, y0 = e.clientY, s0 = caja.current.scrollLeft, inicial = pRef.current;
    // 28/10, él: "que los elementos seleccionados se muevan todos juntos cuando mueva uno": cogiendo uno
    // de los elegidos (sin las pistas bloqueadas), se mueve el grupo entero, cada uno en su pista
    const grupo = modo === "mover" && sel.has(c.id) && sel.size > 1
      ? new Set(inicial.pistas.filter(pi=>!pi.bloqueada).flatMap(pi=>pi.clips.filter(y=>sel.has(y.id)).map(y=>y.id))) : null;
    let movido = false, nueva = null;       // (5/11) la pista nueva que se crea al soltar fuera de las pistas
    const vert = { d: 0 };                  // (4.24) cuántas pistas sube o baja el grupo
    arrastrando.current = true;
    onGesto("inicio");
    const mover = (ev, desdeAuto) => {
      if(!movido && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 3 && modo === "mover") return;      // (4.24: también solo en vertical)
      movido = true;
      if(!desdeAuto) autoDesplazar(ev, mover);
      encajado.current = null;
      const dt = (ev.clientX - x0 + caja.current.scrollLeft - s0) / zRef.current;
      // 8/11 (fase 3, Premiere/Avid) DESLIZAR (Y): el clip se queda en su sitio y con su largo; cambia QUÉ trozo del
      // archivo enseña (arrastrar a la derecha = antes en el archivo)
      if(herramienta === "deslizar" && modo === "mover" && c.dur_src && c.dur_src < 1e8){
        const vy = vel(c), L = c.hasta - c.desde;
        const desde = cuantiza(Math.max(0, Math.min(c.dur_src - L, c.desde - dt * vy)), fps);
        onGesto("durante", {...inicial, pistas: inicial.pistas.map(pi=>pi.id!==pista.id ? pi : {...pi, clips: pi.clips.map(x=>x.id!==c.id ? x : {...x, desde, hasta: +(desde + L).toFixed(4)})})});
        avisar(`Contenido ${desde - c.desde >= 0 ? "+" : "−"}${tc(Math.abs(desde - c.desde), fps)}  ·  empieza en ${tc(desde, fps)} del archivo`, ev.clientX);
        return;
      }
      // RODILLO (R): el corte entre dos clips seguidos se mueve, uno se alarga y el otro se acorta (el total no cambia)
      if(herramienta === "rodillo" && (modo === "izq" || modo === "der")){
        const cs = inicial.pistas.find(x=>x.id===pista.id).clips;
        const A = modo === "der" ? c : cs.find(x=>x.id!==c.id && Math.abs(fin(x) - c.en) < 0.02);
        const B = modo === "der" ? cs.find(x=>x.id!==c.id && Math.abs(x.en - fin(c)) < 0.02) : c;
        if(A && B){
          const va = vel(A), vb = vel(B), f = 1 / fps;
          let d = Math.max((A.desde + f - A.hasta) / va, -B.desde / vb, Math.min(dt, ((A.dur_src ?? 1e9) - A.hasta) / va, (B.hasta - f - B.desde) / vb));
          d = cuantiza(fin(A) + d, fps) - fin(A);
          onGesto("durante", {...inicial, pistas: inicial.pistas.map(pi=>pi.id!==pista.id ? pi : {...pi, clips: pi.clips.map(x=>
            x.id===A.id ? {...x, hasta: +(A.hasta + d * va).toFixed(4)} : x.id===B.id ? {...x, desde: +(B.desde + d * vb).toFixed(4), en: +(B.en + d).toFixed(4)} : x)})});
          avisar(`Corte ${d >= 0 ? "+" : "−"}${tc(Math.abs(d), fps)}  ·  en ${tc(fin(A) + d, fps)}`, ev.clientX);
          return;
        }
      }
      if(grupo && grupo.size > 1){ moverGrupo(inicial, grupo, dt, ev.clientX, ev.altKey, ev.clientY, pista, vert); return; }
      let destino = pista.id, base = inicial.pistas;
      // 5/11, él: "que se puedan crear nuevos canales, tanto visual como de audio, simplemente moviendo el clip a la
      // ranura donde se crearía el nuevo canal": encima de la primera pista o debajo de la última, una pista nueva
      if(modo === "mover" && pista.tipo !== "subtitulos"){
        const f = pistaBajo(ev.clientY);
        if(f){ const pd = inicial.pistas.find(x=>x.id===f[0]); if(pd && pd.tipo===pista.tipo && !pd.bloqueada) destino = pd.id; }
        else {
          const rs = Object.values(filas.current).filter(Boolean).map(el=>el.getBoundingClientRect());
          const arriba = rs.length && ev.clientY < Math.min(...rs.map(r=>r.top)), abajo = rs.length && ev.clientY > Math.max(...rs.map(r=>r.bottom));
          if(arriba || abajo){
            if(!nueva || nueva.arriba !== !!arriba){
              const hacer = pista.tipo === "audio" ? nuevaPistaAudio : pista.tipo === "texto" ? nuevaPistaTexto : nuevaPistaVideo;
              nueva = { pi: hacer(inicial.pistas), arriba: !!arriba };
            }
            const ps0 = inicial.pistas, mismos = ps0.map((x, i)=>x.tipo === pista.tipo ? i : -1).filter(i=>i >= 0);
            const i = nueva.arriba ? (mismos.length ? mismos[0] : 0) : (mismos.length ? mismos[mismos.length - 1] + 1 : ps0.length);
            base = [...ps0.slice(0, i), nueva.pi, ...ps0.slice(i)];
            destino = nueva.pi.id;
          }
        }
      }
      let txt = destino !== pista.id && nueva && destino === nueva.pi.id ? "＋ Pista nueva" : "", choca = false;
      const ps = base.map(pi=>{
        if(pi.id !== pista.id && pi.id !== destino) return pi;
        let clips = pi.clips;
        if(pi.id === pista.id) clips = clips.filter(y=>!(y.id===c.id && destino!==pista.id));
        if(pi.id === pista.id && destino === pista.id) clips = clips.map(y=>{
          if(y.id !== c.id) return y;
          if(modo === "fi" || modo === "fo"){
            const k = modo === "fi" ? "fade_in" : "fade_out";
            const v = Math.max(0, Math.min(largo(y) / 2, (c[k] || 0) + (modo === "fi" ? dt : -dt)));
            txt = (modo === "fi" ? "Fundido de entrada " : "Fundido de salida ") + v.toFixed(2) + " s";
            return {...y, [k]: +v.toFixed(3)};
          }
          if(modo === "izq"){
            const vy = vel(y);
            // (5/11, él: "que haya un límite al principio del timeline"): el clip no puede empezar antes del 0
            const minDesde = pi.id==="v1" && mag ? 0 : Math.max(0, y.desde - y.en * vy);
            let desde = Math.max(minDesde, Math.min(y.hasta - 1/fps, y.desde + dt * vy));
            const g = encaje(y.en + (desde - y.desde) / vy, y.id); desde = Math.max(minDesde, Math.min(y.hasta - 1/fps, y.desde + (g - y.en) * vy));
            desde = cuantiza(desde, fps);
            // (8/11, fallo: recortando se montaba encima del de al lado) el principio no pasa del final del anterior
            if(!(pi.id==="v1" && mag)){ const ant = Math.max(0, ...pi.clips.filter(x=>x.id!==y.id && fin(x) <= y.en + 1e-6).map(fin)); desde = Math.max(desde, y.desde - (y.en - ant) * vy); }
            txt = `${desde - y.desde >= 0 ? "−" : "+"}${tc(Math.abs(desde - y.desde) / vy, fps)}  ·  dura ${tc((y.hasta - desde) / vy, fps)}`;
            const corte = (desde - y.desde) / vy, n = {...y, desde, en: pi.id==="v1" && mag ? y.en : y.en + corte};
            // (29-12: como con Q y en el móvil) lo animado se queda en su instante: los ◆ no se corren con el borde
            if(y.kf && Math.abs(corte) > 1e-6) n.kf = corte > 0 ? kfTramo(y, corte, 1e9) : Object.fromEntries(Object.entries(y.kf).map(([pr, l])=>[pr, (l || []).map(x=>[+(x[0] - corte).toFixed(4), ...x.slice(1)])]));
            return !(pi.id==="v1" && mag) && solapa(pi, n.en, largo(n), n.id) ? y : n;
          }
          if(modo === "der"){
            const vy = vel(y);
            let hasta = Math.max(y.desde + 1/fps, Math.min(y.dur_src ?? 1e9, y.hasta + dt * vy));
            const f2 = encaje(y.en + (hasta - y.desde) / vy, y.id); hasta = Math.max(y.desde + 1/fps, Math.min(y.dur_src ?? 1e9, y.desde + (f2 - y.en) * vy));
            hasta = cuantiza(hasta, fps);
            if(!(pi.id==="v1" && mag)){ const sig = Math.min(1e9, ...pi.clips.filter(x=>x.id!==y.id && x.en >= fin(y) - 1e-6).map(x=>x.en)); hasta = Math.min(hasta, y.desde + (sig - y.en) * vy); }
            txt = `${hasta - y.hasta >= 0 ? "+" : "−"}${tc(Math.abs(hasta - y.hasta) / vy, fps)}  ·  dura ${tc((hasta - y.desde) / vy, fps)}`;
            return {...y, hasta};
          }
          if(pi.id === "v1" && mag){ txt = ""; return {...y, en: y.en + dt + (dt > 0 ? 0.0005 : -0.0005)}; }
          let en = Math.max(0, encaje(y.en + dt, y.id));
          const f2 = encaje(en + largo(y), y.id); if(f2 !== en + largo(y)) en = Math.max(0, f2 - largo(y));
          en = cuantiza(en, fps);                                            // (8/11: en un fotograma exacto, como los recortes)
          txt = tc(en, fps);
          // (8/11, fallo: los SFX y textos se podían soltar encima de otro de su pista) en NINGUNA pista se monta un clip
          // encima de otro: se queda en el último sitio libre
          if(solapa(pi, en, largo(y), y.id)){ choca = true; return y; }
          return {...y, en};
        });
        if(pi.id === destino && destino !== pista.id){
          const en = cuantiza(Math.max(0, encaje(c.en + dt, c.id)), fps);
          if(!solapa(pi, en, largo(c), c.id)) clips = [...clips, {...c, en}];
          else return pi;
          if(!txt) txt = tc(en, fps);
        }
        return {...pi, clips};
      });
      if(destino !== pista.id && !ps.find(x=>x.id===destino).clips.some(y=>y.id===c.id)) return;
      if(choca){ avisar("Ocupado: suéltalo en un hueco o en otra pista", ev.clientX); return; }
      mostrarGuia(encajado.current);
      onGesto("durante", {...inicial, pistas: ps});
      avisar(txt, ev.clientX);
    };
    // (8/11, optimización: el ratón manda más movimientos que fotogramas) se procesa el último, uno por fotograma
    let ultimo = null, rafMov = 0;
    const moverRaf = ev => { ultimo = ev; if(!rafMov) rafMov = requestAnimationFrame(()=>{ rafMov = 0; if(ultimo) mover(ultimo); }); };
    const soltar = () => {
      if(rafMov){ cancelAnimationFrame(rafMov); rafMov = 0; if(ultimo) mover(ultimo); }
      arrastrando.current = false; pararAuto(); mostrarGuia(null); window.removeEventListener("mousemove", moverRaf); window.removeEventListener("mouseup", soltar); avisar(null); onGesto("fin");
      if(grupo && !movido) setSel(new Set([c.id]));      // un clic sin arrastrar en uno del grupo: se queda solo ese (como CapCut)
    };
    window.addEventListener("mousemove", moverRaf); window.addEventListener("mouseup", soltar);
  };
  // el grupo elegido, todos a la vez la misma distancia: el imán pega el borde (de cualquiera) que caiga más
  // cerca de algo; nadie pasa de 0, y en la principal libre ninguno se monta encima de otro que no se mueve
  /* 30-11 (4.24, él: «si tengo 10 elementos seleccionados no puedo moverlos para arriba y para abajo a mi gusto»): el grupo
     también cambia de PISTA. Los del mismo tipo que el clip que se coge suben o bajan las mismas pistas que el ratón (los de
     otro tipo solo se mueven en el tiempo); si alguno se saldría de las pistas que hay o caería en una bloqueada, el grupo
     se queda en la última altura que valía. */
  const moverGrupo = (inicial, grupo, dt, clientX, sinIman, clientY, pistaAgarre, vert) => {
    const elegidos = inicial.pistas.flatMap(pi=>pi.clips.filter(y=>grupo.has(y.id)));
    let delta = Math.max(dt, -Math.min(...elegidos.map(y=>y.en)));
    let pegado = null;
    if(iman && !sinIman){         // (Alt al arrastrar: sin imán)
      let mejor = Infinity;
      for(const y of elegidos) for(const borde of [y.en + delta, fin(y) + delta]){
        const g = encaje(borde, grupo);
        if(g !== borde && Math.abs(g - borde) < Math.abs(mejor)){ mejor = g - borde; pegado = g; }
      }
      if(pegado != null) delta = Math.max(delta + mejor, -Math.min(...elegidos.map(y=>y.en)));
    }
    delta = Math.max(cuantiza(delta, fps), -Math.min(...elegidos.map(y=>y.en)));
    // la altura: cuántas pistas (del tipo del clip cogido) se ha movido el ratón
    const tipo = pistaAgarre && pistaAgarre.tipo, destinoDe = {};
    if(vert && tipo && tipo !== "subtitulos" && clientY != null){
      const lista = inicial.pistas.filter(x=>x.tipo===tipo), ip = lista.findIndex(x=>x.id===pistaAgarre.id);
      const f = pistaBajo(clientY), j = f ? lista.findIndex(x=>x.id===f[0]) : -1;
      let d = j >= 0 ? j - ip : vert.d;
      const usadas = lista.map((x, i)=>x.clips.some(y=>grupo.has(y.id)) ? i : -1).filter(i=>i >= 0);
      d = Math.max(-Math.min(...usadas), Math.min(lista.length - 1 - Math.max(...usadas), d));
      if(usadas.some(i=>lista[i + d].bloqueada)) d = vert.d;
      vert.d = d;
      if(d) usadas.forEach(i=>lista[i].clips.forEach(y=>{ if(grupo.has(y.id)) destinoDe[y.id] = lista[i + d].id; }));
    }
    const corrido = (y, pi) => ({...y, en: Math.max(0, y.en + delta + (pi.id==="v1" && mag ? (delta > 0 ? 0.0005 : -0.0005) : 0))});
    let ps = inicial.pistas.map(pi=>!pi.clips.some(y=>grupo.has(y.id)) ? pi : {...pi, clips: pi.clips
      .filter(y=>!(destinoDe[y.id] && destinoDe[y.id] !== pi.id)).map(y=>!grupo.has(y.id) ? y : corrido(y, pi))});
    if(Object.keys(destinoDe).length){
      const llegan = {};
      inicial.pistas.forEach(pi=>pi.clips.forEach(y=>{ const dd = destinoDe[y.id]; if(dd && dd !== pi.id) (llegan[dd] = llegan[dd] || []).push(y); }));
      ps = ps.map(pi=>!llegan[pi.id] ? pi : {...pi, clips: [...pi.clips, ...llegan[pi.id].map(y=>corrido(y, pi))]});
    }
    // (8/11) ningún elegido se monta encima de otro, en ninguna pista (salvo la principal magnética)
    if(ps.some(pi=>!(pi.id==="v1" && mag) && pi.clips.some(y=>grupo.has(y.id) && solapa({clips: pi.clips.filter(x=>x.id!==y.id)}, y.en, largo(y))))){
      avisar("Ocupado: ahí se montarían encima de otros clips", clientX); return; }
    encajado.current = pegado;
    mostrarGuia(pegado);
    onGesto("durante", {...inicial, pistas: ps});
    avisar(`${elegidos.length} elementos · ${delta >= 0 ? "+" : "−"}${tc(Math.abs(delta), fps)}${vert && vert.d ? ` · ${vert.d < 0 ? "↑" : "↓"} ${Math.abs(vert.d)} pista${Math.abs(vert.d) > 1 ? "s" : ""}` : ""}`, clientX);
  };
  // los clips no se repintan al desplazar ni al reproducir: sus manejadores no cambian de identidad
  const downRef = useRef(onDown); downRef.current = onDown;
  const menuRef = useRef(onMenu); menuRef.current = onMenu;
  const verKfRef = useRef(null); verKfRef.current = onVerKf; const irRef = useRef(null); irRef.current = onIr;
  const onVerKfFijo = useCallback(c=>verKfRef.current && verKfRef.current(c),[]);
  const onIrFijo = useCallback(t=>irRef.current && irRef.current(t),[]);
  const onDownFijo = useCallback((...a)=>downRef.current(...a),[]);
  const onMenuFijo = useCallback((...a)=>menuRef.current(...a),[]);
  const dobleRef = useRef(onDoble); dobleRef.current = onDoble;
  const onDobleFijo = useCallback((...a)=>dobleRef.current && dobleRef.current(...a),[]);

  // ---- ratón por encima: una línea fina y su tiempo exacto (para cortar justo donde se quiere)
  const alMover = e => {
    const el = hover.current; if(!el || !caja.current) return;
    let t = tDeX(e.clientX);
    if(herramienta === "cuchilla") t = cuantiza(encaje(t, null), fps);
    el.style.display = "block"; el.style.transform = `translateX(${PAD + t * zRef.current}px)`;
    if(hoverTxt.current) hoverTxt.current.textContent = tc(t, fps);
    // 8/11 (Final Cut «skimming», tecla S): con el ratón por encima, el visor enseña ese fotograma sin mover el cabezal
    if(skim && onSkim && !jugando.current && !arrastrando.current) onSkim(Math.min(t, durRef.current));
    el.style.background = herramienta === "cuchilla" ? "rgba(248,113,113,0.95)" : "rgba(255,255,255,0.35)";
  };
  // botón central del ratón (la rueda pulsada) arrastrando: mover la vista en las dos direcciones
  const mano = e => {
    if(e.button !== 1) return;
    e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, s0 = caja.current.scrollLeft, v0 = vertical.current.scrollTop;
    document.body.style.cursor = "grabbing";
    const mover = ev => { desplazarA(s0 - (ev.clientX - x0)); vertical.current.scrollTop = v0 - (ev.clientY - y0); };
    const soltar = () => { document.body.style.cursor = ""; window.removeEventListener("mousemove", mover); window.removeEventListener("mouseup", soltar); };
    window.addEventListener("mousemove", mover); window.addEventListener("mouseup", soltar);
  };
  // rueda: desplaza en horizontal · Shift: las pistas en vertical · Ctrl o Alt: acercar/alejar donde está el ratón
  const zoomRueda = useRef({ f: 1, mx: 0, raf: 0 });
  const zoomCabezalRef = useRef(false); zoomCabezalRef.current = !!zoomCabezal;
  const rueda = e => {
    const el = caja.current; if(!el) return;
    e.preventDefault();
    if(e.ctrlKey || e.altKey){
      // (8/11, optimización) los pasos de la rueda se juntan y se aplican una vez por fotograma
      const r = el.getBoundingClientRect(), mx = e.clientX - r.left, d = e.deltaY || e.deltaX;
      const zr = zoomRueda.current; zr.f *= d < 0 ? 1.18 : 1/1.18; zr.mx = mx;
      if(!zr.raf) zr.raf = requestAnimationFrame(()=>{ zr.raf = 0; const f = zr.f; zr.f = 1; const ee = caja.current; if(!ee) return;
        const nz = Math.max(ZMIN, Math.min(ZMAX, zRef.current * f));
        // (17-12) con «zoom al cabezal», el que no se mueve es el cabezal (si estaba fuera de la vista, queda en el centro)
        if(zoomCabezalRef.current){ const xc = PAD + reloj.t * zRef.current - ee.scrollLeft, w = ee.clientWidth;
          const mxc = xc >= 0 && xc <= w ? xc : w / 2; ponerVista(nz, reloj.t - mxc / nz); return; }
        const t = (zr.mx + ee.scrollLeft - PAD) / zRef.current;
        ponerVista(nz, t - zr.mx / nz); });    // el punto bajo el ratón no se mueve
    } else if(e.shiftKey){
      vertical.current.scrollTop += e.deltaY || e.deltaX;
    } else {
      desplazarA(el.scrollLeft + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY));
    }
  };
  useEffect(()=>{ const el = vertical.current; if(!el) return; el.addEventListener("wheel", rueda, {passive:false}); return ()=>el.removeEventListener("wheel", rueda); });
  // Re Pág / Av Pág: una pantalla a la izquierda / derecha (sin mover el cabezal)
  useEffect(()=>{
    const h = e => {
      const ae = document.activeElement;
      if(ae && (ae.tagName==="TEXTAREA" || (ae.tagName==="INPUT" && ae.type==="text"))) return;
      if(e.key==="PageDown" || e.key==="PageUp"){ e.preventDefault(); const el = caja.current; if(el) desplazarA(el.scrollLeft + (e.key==="PageDown" ? 1 : -1) * el.clientWidth * 0.85); }
    };
    window.addEventListener("keydown", h); return ()=>window.removeEventListener("keydown", h);
  },[]);

  const t0v = Math.max(0, (scroll - PAD) / zoom) - 2, t1v = (scroll + ancho) / zoom + 2;
  const cuchilla = herramienta === "cuchilla";
  return (
    <div style={{position:"relative",display:"flex",flexDirection:"column",minHeight:0,minWidth:0,flex:1,userSelect:"none"}} onDragStart={e=>{ if(!e.target.closest || !e.target.closest("[data-medio]")) e.preventDefault(); }}>
      {/* (17-12, él: «la línea de los segundos, que siempre aparezca: me desplazo clicando en ella y si se va para arriba
          tengo que subir todo el rato») al bajar por las pistas, la regla (y la cabeza del cabezal) se quedan arriba */}
      <div ref={vertical} onMouseDown={mano} onScroll={e=>{ const y = e.currentTarget.scrollTop, tr = `translateY(${y}px)`;
          [reglaFija.current, reglaHueco.current, cabezaFija.current].forEach(el=>{ if(el) el.style.transform = tr; }); }}
        style={{display:"flex",flex:1,minHeight:0,overflowY:"auto",overflowX:"hidden"}}>
        {/* cabeceras de pista */}
        <div style={{width:CABECERA,flexShrink:0,borderRight:"1px solid #2a2a2a",background:"#141414",height:"fit-content",minHeight:"100%"}}>
          <div ref={reglaHueco} style={{height:ALTO_REGLA,borderBottom:"1px solid #2a2a2a",position:"relative",zIndex:3,background:"#141414"}}/>
          {proyecto.pistas.map(pi=>(
            <div key={pi.id} style={{height:AL[pi.tipo],marginTop:6,display:"flex",alignItems:"center",gap:4,padding:"0 6px"}}>
              {/* (4.27) la principal, en dorado; las demás de vídeo, con su botón para hacerla principal */}
              <span title={pi.id==="v1" ? "Pista principal" : undefined} style={{fontSize:10.5,fontWeight:800,color:pi.id==="v1"?"var(--gold)":pi.tipo==="texto"?"#a78bfa":pi.tipo==="subtitulos"?"#5eead4":"#888",width:22}}>{pi.tipo==="video" ? "V" + (proyecto.pistas.filter(x=>x.tipo==="video").length - proyecto.pistas.filter(x=>x.tipo==="video").indexOf(pi)) : pi.tipo==="subtitulos" ? "SUB" : pi.tipo==="texto" ? "T"+(proyecto.pistas.filter(x=>x.tipo==="texto").indexOf(pi)+1) : "A"+(proyecto.pistas.filter(x=>x.tipo==="audio").indexOf(pi)+1)}</span>
              <button onClick={()=>onPista("muda", pi.id)} title={pi.muda ? "Pista silenciada" : "Silenciar la pista"} className={"rd-ico"+(pi.muda?" on":"")} style={{width:24,height:24}}>{pi.muda ? I.mudo : I.sonido}</button>
              {pi.tipo==="audio" && <button onClick={()=>onPista("ducking", pi.id)} title={pi.ducking ? "Baja sola cuando se habla (auto ducking): pulsa para quitarlo" : "Bajar sola cuando se habla (auto ducking, para la música)"}
                className={"rd-ico"+(pi.ducking?" on":"")} style={{width:24,height:24,fontSize:10.5,fontWeight:800}}>↘</button>}
              {pi.tipo==="video" && <button onClick={()=>pi.id!=="v1" && onPista("principal", pi.id)} className={"rd-ico"+(pi.id==="v1"?" on":"")} style={{width:22,height:24}}
                title={pi.id==="v1" ? "Es la pista principal (la base al exportar y la que escuchan los subtítulos)" : "Hacer principal: la base al exportar, la que escuchan los subtítulos y a la que se pegan los clips conectados"}>{I.principal}</button>}
              <button onClick={()=>onPista("bloqueada", pi.id)} title={pi.bloqueada ? "Pista bloqueada" : "Bloquear la pista"} className={"rd-ico"+(pi.bloqueada?" on":"")} style={{width:24,height:24}}>{pi.bloqueada ? I.candado : I.candadoAbierto}</button>
              {/* (4.26) también las de vídeo vacías (menos la principal) */}
              {!pi.clips.length && pi.id!=="v1" && (pi.tipo!=="audio" || proyecto.pistas.filter(x=>x.tipo==="audio").length>1) &&
                <button onClick={()=>onPista("quitar", pi.id)} title="Quitar la pista vacía" className="rd-ico" style={{width:20,height:24}}>×</button>}
            </div>))}
        </div>
        <div ref={caja} onScroll={alDesplazar} onMouseMove={alMover} onMouseLeave={()=>{ if(hover.current) hover.current.style.display = "none"; if(skim && onSkim) onSkim(null); }}
          style={{position:"relative",overflow:"hidden",flex:1,minWidth:0,background:"#101010",height:"fit-content",minHeight:"100%",paddingBottom:10}}>
          <div style={{position:"relative",width:anchoTotal,minHeight:"100%"}}>
            {/* regla */}
            <div ref={reglaFija} onMouseDown={arrastrarCabezal} style={{position:"relative",height:ALTO_REGLA,borderBottom:"1px solid #2a2a2a",cursor:"pointer",background:"#151515",zIndex:3}}>
              <canvas ref={regla} style={{position:"sticky",left:0,display:"block",width:ancho,height:ALTO_REGLA}}/>
            </div>
            {/* pistas */}
            {proyecto.pistas.map(pi=>(
              <div key={pi.id} ref={el=>{ filas.current[pi.id] = el; }} onMouseDown={seleccionCaja}
                onDragOver={e=>{ e.preventDefault(); e.dataTransfer.dropEffect = "copy"; }}
                onDrop={e=>{ e.preventDefault(); try { onSoltarMedio(JSON.parse(e.dataTransfer.getData("application/x-randomeditor")), pi, cuantiza(encaje(tDeX(e.clientX), null), fps)); } catch(x){} }}
                style={{position:"relative",height:AL[pi.tipo],marginTop:6,background:pi.bloqueada?"repeating-linear-gradient(135deg,#151515 0 8px,#1a1a1a 8px 16px)":"#161616",opacity:pi.muda?0.6:1}}>
                <canvas ref={el=>{ lienzos.current[pi.id] = el; }} style={{position:"sticky",left:0,display:"block",width:ancho,height:AL[pi.tipo],pointerEvents:"none"}}/>
                <div style={{position:"absolute",inset:0}}>
                  {pi.clips.filter(c=>fin(c) >= t0v && c.en <= t1v).map(c=>
                    <Clip key={c.id} c={c} pista={pi} zoom={zoom} elegido={sel.has(c.id)} cuchilla={cuchilla} onDown={onDownFijo} onMenu={onMenuFijo} onDoble={onDobleFijo} alto={AL[pi.tipo]} af={AF}
                      onVerKf={onVerKfFijo} onIr={onIrFijo}
                      referencia={refId === c.id} eligiendo={!!elegirClip}/>)}
                </div>
                {pi.id==="v1" && !pi.clips.length && <div style={{position:"absolute",left:PAD+8,top:38,fontSize:12,color:"#777",pointerEvents:"none"}}>Arrastra aquí clips de la biblioteca (o pulsa ＋)</div>}
              </div>))}
            {/* el imán, el ratón y el cabezal */}
            <div ref={guia} style={{position:"absolute",left:0,top:0,bottom:0,width:0,borderLeft:"1px dashed #facc15",display:"none",pointerEvents:"none",zIndex:3}}/>
            <div ref={hover} style={{position:"absolute",left:0,top:0,bottom:0,width:1,display:"none",pointerEvents:"none",zIndex:3}}>
              <span ref={hoverTxt} style={{position:"absolute",top:2,left:5,fontSize:10,fontWeight:700,color:"#fff",background:"rgba(0,0,0,0.75)",padding:"1px 4px",borderRadius:3,whiteSpace:"nowrap"}}/>
            </div>
            <div ref={cabezal} style={{position:"absolute",left:0,top:0,bottom:0,width:0,pointerEvents:"none",zIndex:4,transform:`translateX(${PAD}px)`}}>
              <div style={{position:"absolute",left:-1,top:0,bottom:0,width:2,background:"#fff",boxShadow:"0 0 4px rgba(0,0,0,0.8)"}}/>
              <div ref={cabezaFija} style={{position:"absolute",left:-7,top:0,width:14,height:16,background:"#fff",clipPath:"polygon(0 0,100% 0,100% 60%,50% 100%,0 60%)"}}/>
            </div>
          </div>
        </div>
      </div>
      <div ref={marco} style={{display:"none",position:"absolute",zIndex:6,pointerEvents:"none",border:"1px solid rgba(212,175,55,0.9)",background:"rgba(212,175,55,0.12)",borderRadius:2}}/>
      <Barra ancho={ancho} zoom={zoom} scroll={scroll} dur={dur} marcadores={proyecto.marcadores} puntos={puntos} reloj={reloj} onVista={ponerVista}/>
      <div ref={aviso} style={{position:"absolute",top:ALTO_REGLA+4,display:"none",fontSize:11,fontWeight:700,color:"#000",background:"var(--gold)",padding:"3px 7px",borderRadius:5,pointerEvents:"none",zIndex:5,whiteSpace:"nowrap"}}/>
    </div>);
}
