import React from "react";
import { fin, largo, valorEn, transformado } from "./modelo";
import { PanelTransformar, ponerProp } from "./Transformar";
import { I } from "./iconos";
const { useState, useEffect, useLayoutEffect, useRef, useMemo } = React;

/* RandomEditor · los TEXTOS (28/10, él: "un apartado de texto: texto normal y uno predefinido con la
   configuración de los títulos, que solo haga falta añadirlo y cambiar el texto; y si quiero, cambiarle
   la fuente, el tamaño, etc.").
   La previsualización usa LAS MISMAS fuentes (los mismos archivos) que la exportación (clon/textos.py),
   con el mismo contorno, la misma sombra y el mismo "encoger para caber en una línea". */

// ---- las fuentes: cada archivo se carga con su @font-face (nombre propio = el archivo exacto)
const cargadas = new Set();
let hoja = null;
const hash = s => { let h = 0; for(let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return "rf" + (h >>> 0).toString(36); };
import { urlMedio } from "./medios";
const urlDe = p => urlMedio(p);         // (4.48.0) en el móvil, la fuente bajada de Drive
export function familiaCss(archivo) {
  if(!archivo) return "'Segoe UI Black', 'Segoe UI', sans-serif";
  const f = hash(archivo);
  if(!cargadas.has(f)){
    cargadas.add(f);
    if(!hoja){ hoja = document.createElement("style"); document.head.appendChild(hoja); }
    hoja.appendChild(document.createTextNode(`@font-face{font-family:"${f}";src:url("${urlDe(archivo)}");font-display:block;}`));
  }
  return `"${f}", 'Segoe UI Black', sans-serif`;
}

// los emojis van con la fuente de emojis a color y SIN contorno (como en la exportación)
const esEmoji = ch => { const o = ch.codePointAt(0); return o >= 0x1F000 || (o >= 0x2600 && o <= 0x27BF) || (o >= 0x2B00 && o <= 0x2BFF) || o === 0x200D || o === 0xFE0F || o === 0x20E3 || (o >= 0x2190 && o <= 0x21FF) || (o >= 0x2300 && o <= 0x23FF) || (o >= 0x25A0 && o <= 0x25FF) || (o >= 0x2900 && o <= 0x297F); };
function trozos(linea) {
  const out = [];
  for(const ch of linea){ const e = esEmoji(ch); if(out.length && out[out.length-1][1] === e) out[out.length-1][0] += ch; else out.push([ch, e]); }
  return out;
}
// v3.40 (Carental): lo que va entre *asteriscos*, en el color de acento («148.000 *Km*»)
const tramosAcento = (l, con) => !con || !l.includes("*") ? [[l, false]] : l.split("*").map((t, k)=>[t, k % 2 === 1]).filter(x=>x[0]);
// las sombras difuminadas de CapCut (las mismas fórmulas que clon/textos.py: distancia ×0,975, núcleo de 2·feather·tam+1)
export const sombrasTexto = (e, esc) => !(e.sombras && e.sombras.length) ? undefined : e.sombras.map(s=>{
  const d = (s.distance || 0) * 0.975 * esc, a = (s.angle ?? -45) * Math.PI / 180, r = (s.feather || 0) * (e.tam || 72);
  const sig = r > 0.5 ? (0.3 * (r - 1) + 0.8) * esc : 0, h = (s.color || "#000000").replace("#", "");
  return `${(d * Math.cos(a)).toFixed(2)}px ${(-d * Math.sin(a)).toFixed(2)}px ${(2 * sig).toFixed(2)}px rgba(${[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)||0).join(",")},${s.alpha ?? 1})`; }).join(", ");
// (29-12) lo animado de un texto, para guardarlo con su predefinido y ponerlo al meterlo
export const animaDe = c => JSON.parse(JSON.stringify({ transform: c.transform, kf: c.kf, kfTodo: c.kfTodo }));
// la ENTRADA y la SALIDA (las de CapCut: llega desde 2,66 veces su ancho/alto con quadOut, opaco en 0,1 s)
export const ANIMS_TEXTO = [["", "Sin animación"], ["izquierda", "Desde la izquierda"], ["derecha", "Desde la derecha"], ["arriba", "Desde arriba"], ["abajo", "Desde abajo"], ["fundido", "Fundido"]];
function animEn(c, t, w, h) {
  const e = c.estilo || {}, ai = c.anim_in || e.anim_in || {}, ao = c.anim_out || e.anim_out || {};
  let dx = 0, dy = 0, op = 1;
  const r = t - c.en;
  if(ai.tipo){
    const d = Math.max(0.05, Math.min(largo(c), ai.dur ?? 0.3)), u = Math.min(1, Math.max(0, r / d)), q = 1 - (1 - u) * (1 - u);
    const ua = Math.min(1, Math.max(0, r / (ai.tipo === "fundido" ? d : Math.min(0.1, d))));   // (8/11: el «fundido» de entrada dura lo que dice)
    op = ai.tipo === "fundido" ? ua : 1 - (1 - ua) * (1 - ua);          // (29-12: el fundido, a ritmo constante, como sale al exportar)
    const off = 1 - q;
    if(ai.tipo === "izquierda") dx = -2.66 * w * off; else if(ai.tipo === "derecha") dx = 2.66 * w * off;
    else if(ai.tipo === "arriba") dy = -2.66 * h * off; else if(ai.tipo === "abajo") dy = 2.66 * h * off;
  }
  if(ao.tipo === "fundido"){ const d = Math.max(0.05, Math.min(largo(c), ao.dur ?? 0.3)); op *= Math.min(1, Math.max(0, (fin(c) - t) / d)); }
  return { dx, dy, op };
}
// cada Enter, una fila (29-12: «Siempre en una línea» se los comía; ya no existe esa opción)
const lineasDe = (c) => { const ls = String(c.texto || "").split("\n").map(l=>l.split(/\s+/).filter(Boolean).join(" ")); const v = ls.filter(Boolean); return v.length ? v : [""]; };
const INTERLINEA = 1.15;                 // (29-12) el paso entre filas, el mismo que en clon/textos.py
/* (29-12) lo que coloca el clon (sin la clave «plantilla») se exporta centrado por la altura de «Hg», no por la caja de la
   letra: el visor lo pintaba hasta 17 px más abajo de donde salía. Lo que falta, en em, medido con la propia fuente. */
const desvios = new Map();
const desvio = (el, fuente) => {
  if(desvios.has(fuente)) return desvios.get(fuente);
  const g = document.createElement("canvas").getContext("2d"); g.font = `200px ${getComputedStyle(el).fontFamily}`;
  const m = g.measureText("Hg"), d = ((m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) - (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent)) / 400;
  if(document.fonts.status === "loaded") desvios.set(fuente, d);
  return d;
};

// ---- la capa encima del vídeo: cada texto en su sitio, visible solo en su tramo, y se arrastra
export function CapaTextos({ proyecto, reloj, sel, onElegir, onGesto }) {
  const caja = useRef(null), els = useRef({}), guiaV = useRef(null), guiaH = useRef(null);
  const [esc, setEsc] = useState(0.3);
  const escRef = useRef(esc); escRef.current = esc;
  const W = proyecto.ancho || 1080, H = proyecto.alto || 1920;
  useEffect(()=>{ const el = caja.current; if(!el) return; const ro = new ResizeObserver(()=>setEsc(el.clientWidth / W)); ro.observe(el); setEsc(el.clientWidth / W); return ()=>ro.disconnect(); },[W]);
  // de arriba abajo en la línea de tiempo = de encima a debajo: se pintan al revés
  const textos = useMemo(()=>[...proyecto.pistas].reverse().filter(p=>p.tipo==="texto" && !p.muda).flatMap(p=>p.clips).filter(c=>c.tipo !== "contador"),[proyecto]);   // (18-12: los contadores, en su capa)
  /* (16/11, fase 4: fluidez) lo que cambia el TAMAÑO de los textos (su texto y su estilo): medir el ancho de cada texto obliga
     al navegador a recalcular la página, y se hacía con cualquier cambio del proyecto (p. ej. en cada fotograma al arrastrar
     un clip de audio). Ahora solo si cambia algo de esto. */
  const firmaTam = useMemo(()=>textos.map(c=>c.id + "|" + (c.texto || "") + "|" + JSON.stringify(c.estilo || {})).join("||"), [textos]);
  const tRef = useRef(textos); tRef.current = textos;
  // (8/11) y otra vez cuando acaba de cargar una fuente (si no, un texto medido con la de reserva se salía)
  const [fuentesListas, setFuentesListas] = useState(0);
  useEffect(()=>{ const f = document.fonts; if(!f) return; const h = ()=>setFuentesListas(x=>x + 1); f.addEventListener("loadingdone", h); return ()=>f.removeEventListener("loadingdone", h); },[]);
  const mostrar = t => tRef.current.forEach(c=>{ const el = els.current[c.id]; if(!el) return; const vis = t >= c.en && t < fin(c);
    el.style.visibility = vis ? "visible" : "hidden";
    const e = c.estilo || {};
    // (29-12, él: «que también se puedan animar los títulos») los mismos `transform` y `kf` que los clips de vídeo, alrededor de su sitio
    const tr = vis && transformado(c);
    if(vis && (tr || c.anim_in || c.anim_out || e.anim_in || e.anim_out)){ const a = animEn(c, t, el.offsetWidth, el.offsetHeight), v = p => valorEn(c, p, t - c.en), k = escRef.current;
      el.style.transform = `translate(-50%,-50%) translate(${a.dx + (tr ? v("x") * k : 0)}px,${a.dy + (tr ? v("y") * k : 0)}px)` + (tr ? ` rotate(${v("rot")}deg) scale(${v("escala")})` : "");
      el.style.opacity = a.op * (tr ? Math.max(0, Math.min(1, v("opacidad"))) : 1); }
    else if(el.style.opacity !== "" ){ el.style.transform = "translate(-50%,-50%)"; el.style.opacity = ""; } });
  useEffect(()=>reloj.oir(mostrar),[reloj]);
  useLayoutEffect(()=>{
    // encoger para caber (como clon/textos.py): si una línea pasa de su ancho, la letra baja
    textos.forEach(c=>{
      const el = els.current[c.id]; if(!el) return;
      const e = c.estilo || {}, base = (e.tam || 72) * esc;
      el.style.fontSize = base + "px";
      // (como en clon/textos.py: el ancho cuenta el contorno de los dos lados; dos pasadas afinan)
      const max = (e.max_ancho || W) * esc;
      for(let k = 0; k < 2; k++){
        const fs = parseFloat(el.style.fontSize), b2 = 2 * (e.borde || 0) * esc * fs / base;
        const ancho = el.scrollWidth + b2;
        if(ancho > max) el.style.fontSize = Math.max(12 * esc, fs * max / ancho) + "px"; else break;
      }
    });
    textos.forEach(c=>{ const el = els.current[c.id]; if(el) el.style.marginTop = "plantilla" in c ? "" : (desvio(el, (c.estilo || {}).fuente) * parseFloat(el.style.fontSize)) + "px"; });
    mostrar(reloj.t);
  },[firmaTam, esc, fuentesListas]);       // (8/11, fallo de fluidez: se medía cada texto en CADA fotograma de la reproducción)
  useLayoutEffect(()=>mostrar(reloj.t),[textos]);          // (29-12: al cambiar la animación en pausa se ve al momento)
  const pRef = useRef(proyecto); pRef.current = proyecto;
  const arrastrar = (e, c) => {
    if(e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    onElegir(c.id);
    // (29-12) lo que se arrastra es lo que se ve: con ◆ de posición, se cambia (o se pone) el del cabezal; sin ellos, su sitio
    const tRel = Math.max(0, Math.min(largo(c), reloj.t - c.en)), ox = valorEn(c, "x", tRel), oy = valorEn(c, "y", tRel);
    const conKf = ["x","y"].some(p=>((c.kf || {})[p] || []).length);
    const x0 = e.clientX, y0 = e.clientY, ex = c.estilo.x + ox, ey = c.estilo.y + oy;
    let movido = false;
    const mover = ev => {
      const dx = (ev.clientX - x0) / esc, dy = (ev.clientY - y0) / esc;
      if(!movido && Math.hypot(dx, dy) < 3 / esc) return;
      if(!movido){ movido = true; onGesto("inicio"); }
      let x = Math.round(ex + dx), y = Math.round(ey + dy);
      // imán al centro y a la línea cámara/juego de sus Shorts (738); Alt: sin imán
      const ix = !ev.altKey && Math.abs(x - W / 2) < 10 / esc, iy = ev.altKey ? undefined : [H / 2, 738].find(v=>Math.abs(y - v) < 10 / esc);
      if(ix) x = W / 2; if(iy != null) y = iy;
      if(guiaV.current) guiaV.current.style.display = ix ? "block" : "none";
      if(guiaH.current){ guiaH.current.style.display = iy != null ? "block" : "none"; if(iy != null) guiaH.current.style.top = (iy * esc) + "px"; }
      const p = pRef.current;
      onGesto("durante", {...p, pistas: p.pistas.map(pi=>pi.tipo!=="texto" ? pi : {...pi, clips: pi.clips.map(y2=>y2.id!==c.id ? y2 : conKf ? ponerProp(ponerProp(y2, "x", x - y2.estilo.x, tRel), "y", y - y2.estilo.y, tRel) : {...y2, estilo:{...y2.estilo, x: x - ox, y: y - oy}})})});
    };
    // (7-12, M2: con eventos de puntero, para que también se arrastre con el dedo en el editor del móvil)
    const soltar = () => { window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); window.removeEventListener("pointercancel", soltar);
      if(guiaV.current) guiaV.current.style.display = "none"; if(guiaH.current) guiaH.current.style.display = "none"; if(movido) onGesto("fin"); };
    window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar); window.addEventListener("pointercancel", soltar);
  };
  return (
    <div ref={caja} style={{position:"absolute",inset:0,pointerEvents:"none",overflow:"hidden"}}>
      <div ref={guiaV} style={{display:"none",position:"absolute",left:"50%",top:0,bottom:0,borderLeft:"1px solid #f472b6"}}/>
      <div ref={guiaH} style={{display:"none",position:"absolute",left:0,right:0,borderTop:"1px solid #f472b6"}}/>
      {textos.map(c=>{
        const e = c.estilo || {};
        const borde = (e.borde || 0) * esc, k = (e.tam || 72) / 96;
        return (
          <div key={c.id} ref={el=>{ els.current[c.id] = el; }} onPointerDown={ev=>arrastrar(ev, c)} onClick={ev=>ev.stopPropagation()} onDoubleClick={ev=>ev.stopPropagation()}
            title="Arrástralo para moverlo · se edita a la derecha"
            style={{position:"absolute",left:e.x * esc,top:e.y * esc,transform:"translate(-50%,-50%)",pointerEvents:"auto",cursor:"move",touchAction:"none",
              fontFamily:familiaCss(e.fuente),color:e.color || "#fff",whiteSpace:"pre",textAlign:"center",lineHeight:INTERLINEA,
              WebkitTextStroke: borde ? `${borde * 2}px ${e.color_borde || "#000"}` : undefined, paintOrder:"stroke fill",
              filter: e.sombra ? `drop-shadow(${4 * k * esc}px ${6 * k * esc}px 0 rgba(0,0,0,0.59))` : undefined, textShadow: sombrasTexto(e, esc),
              outline: sel.has(c.id) ? "1.5px dashed rgba(212,175,55,0.95)" : "none", outlineOffset: 4, visibility:"hidden"}}>
            {lineasDe(c).map((l, i)=><div key={i}>{tramosAcento(l, !!e.acento).map(([tr, ac], m)=>trozos(tr).map(([t, emo], j)=>emo
              ? <span key={m + "-" + j} style={{fontFamily:"'Segoe UI Emoji'",WebkitTextStroke:0,fontSize:"1.05em",lineHeight:0,letterSpacing:"0.06em"}}>{t}</span> : <span key={m + "-" + j} style={ac ? {color:e.acento} : undefined}>{t}</span>))}</div>)}
          </div>);
      })}
    </div>);
}

// una fuente de la lista: se pinta con su letra SOLO cuando se ve (no se cargan 200 fuentes de golpe)
function BotonFuente({ f, elegida, onElegir }) {
  const el = useRef(null);
  const [visto, setVisto] = useState(false);
  useEffect(()=>{
    const b = el.current; if(!b || visto) return;
    const io = new IntersectionObserver(es=>{ if(es.some(x=>x.isIntersecting)){ setVisto(true); io.disconnect(); } }, { root: b.parentElement, rootMargin: "60px" });
    io.observe(b); return ()=>io.disconnect();
  },[visto]);
  return <button ref={el} onClick={onElegir} className="rd-fuente" title={f.familia + (f.estilo !== "Regular" ? " · " + f.estilo : "")}
    style={{fontFamily: visto ? familiaCss(f.archivo) : "system-ui",background:elegida?"rgba(212,175,55,0.16)":"transparent",color:elegida?"var(--gold)":"#ddd"}}>
    {f.familia}{f.estilo !== "Regular" ? <span style={{fontFamily:"system-ui",fontSize:10.5,color:"#888"}}> · {f.estilo}</span> : null}</button>;
}

/* 29-12 (él: «quiero bajarle la opacidad, que se vaya quitando con el paso del tiempo, pero no puedo»). ANIMAR un texto: lo rápido
   (aparecer o irse poco a poco: un fundido tan largo como haga falta, atado al principio o al final del texto) y, debajo, lo
   mismo que los clips: opacidad, escala, posición y giro con fotogramas clave ◆ y sus curvas. */
const ORDEN_TEXTO = ["opacidad","escala","x","y","rot"];
export const irseDesde = (c, t) => ({ anim_out: { tipo:"fundido", dur: +Math.max(0.05, fin(c) - Math.max(c.en, t)).toFixed(3) } });
export const aparecerHasta = (c, t) => ({ anim_in: { tipo:"fundido", dur: +Math.max(0.05, Math.min(fin(c), t) - c.en).toFixed(3) } });
function AnimarTexto({ c, reloj, alGesto, cambiarEstilo, cambiarClip, ir }) {
  const e = c.estilo || {}, L = largo(c);
  const col = { display:"flex", flexDirection:"column", gap:3, fontSize:11.5, color:"#aaa" };
  const dentro = () => reloj.t > c.en + 0.04 && reloj.t < fin(c) - 0.04;
  const segundos = (campo, a) => <label style={col}>s<input type="number" step={0.05} min={0.05} max={+L.toFixed(2)} disabled={!a.tipo} value={a.dur ?? 0.3} className="rd-input"
    onChange={ev=>cambiarEstilo({[campo]: {...a, dur: Math.max(0.05, Math.min(L, Number(ev.target.value) || 0.05))}})}/></label>;
  const ai = e.anim_in || {}, ao = e.anim_out || {};
  return (
    <div style={{display:"flex",flexDirection:"column",gap:10}}>
      <div style={{display:"flex",flexDirection:"column",gap:5}}>
        <button className="rd-btn" style={{justifyContent:"center"}} onClick={()=>cambiarEstilo(irseDesde(c, dentro() ? reloj.t : c.en))}
          title="Baja la opacidad poco a poco desde el cabezal hasta el final del título (con el cabezal fuera, durante todo el título)">Irse poco a poco desde el cabezal</button>
        <button className="rd-btn" style={{justifyContent:"center"}} onClick={()=>cambiarEstilo(aparecerHasta(c, dentro() ? reloj.t : fin(c)))}
          title="Sube la opacidad poco a poco desde el principio del título hasta el cabezal (con el cabezal fuera, durante todo el título)">Aparecer poco a poco hasta el cabezal</button>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 64px",gap:6,alignItems:"end"}}>
        <label style={col}>Entrada
          <select className="rd-input" value={ai.tipo || ""} onChange={ev=>cambiarEstilo({anim_in: ev.target.value ? {tipo:ev.target.value, dur: ai.dur || (ev.target.value==="izquierda"||ev.target.value==="derecha" ? 0.3 : 0.2)} : null})}>
            {ANIMS_TEXTO.map(([v, n])=><option key={v} value={v}>{n}</option>)}</select></label>
        {segundos("anim_in", ai)}
        <label style={col}>Salida
          <select className="rd-input" value={ao.tipo || ""} onChange={ev=>cambiarEstilo({anim_out: ev.target.value ? {tipo:"fundido", dur: ao.dur || 0.3} : null})}>
            <option value="">Sin animación</option><option value="fundido">Fundido</option></select></label>
        {segundos("anim_out", ao)}
      </div>
      <PanelTransformar c={c} reloj={reloj} alGesto={alGesto} cambiarClip={cambiarClip} ir={ir} orden={ORDEN_TEXTO} sinEntrada/>
    </div>);
}

// ---- el inspector de un texto
export function InspectorTexto({ reloj, cambiarClip, ir, c, fuentes, presets, alGesto, cambiarEstilo, cambiarTexto, W = 1080, H = 1920, estilos = [], setEstilos, dictar }) {
  const e = c.estilo || {};
  const [busca, setBusca] = useState("");
  const [nomEst, setNomEst] = useState("");
  const [pest, setPest] = useState("estilo");
  const [conTexto, setConTexto] = useState(true);
  // (30-11, 4.23) un texto predefinido: su estilo, su texto (si se quiere), lo que dura y el lienzo en que se hizo
  const guardarPredef = () => { const n = nomEst.trim(); if(!n) return;
    const viejo = estilos.find(y=>y.nombre === n);
    setEstilos([...estilos.filter(y=>y.nombre !== n), { id: viejo ? viejo.id : Date.now().toString(36), nombre: n, estilo: {...e},
      ...(conTexto && String(c.texto || "").trim() ? { texto: c.texto } : {}), dur: +largo(c).toFixed(3), W, H, ...(transformado(c) ? { anima: animaDe(c) } : {}) }]);
    setNomEst(""); };
  const fam = useMemo(()=>{
    const q = busca.trim().toLowerCase();
    return (fuentes || []).filter(f=>!q || f.familia.toLowerCase().includes(q)).slice(0, 400);
  },[fuentes, busca]);
  const actual = (fuentes || []).find(f=>f.archivo === e.fuente);
  const fila = { display:"flex", alignItems:"center", justifyContent:"space-between", gap:8 };
  const deslizador = (n, campo, a, b, st, fmt) => (
    <label style={{display:"flex",flexDirection:"column",gap:4}}><span style={fila}>{n}<span style={{color:"#999"}}>{fmt(e[campo] ?? 0)}</span></span>
      <input type="range" min={a} max={b} step={st} value={e[campo] ?? 0} onPointerDown={()=>alGesto("inicio")} onPointerUp={()=>alGesto("fin")}
        onChange={ev=>cambiarEstilo({[campo]: Number(ev.target.value)}, true)}/></label>);
  return (
    <div style={{display:"flex",flexDirection:"column",gap:10}}>
      <textarea value={c.texto} rows={3} className="rd-input" style={{resize:"vertical",fontFamily:"inherit",lineHeight:1.4}}
        onFocus={()=>alGesto("inicio")} onBlur={()=>alGesto("fin")} onChange={ev=>cambiarTexto(ev.target.value)} placeholder="Escribe el texto… (Enter: otra fila)"/>
      {dictar}
      <div style={{display:"flex",gap:3}}>
        {[["estilo","Estilo"],["animar","Animar"]].map(([k, l])=><button key={k} onClick={()=>setPest(k)} className={"rd-tab"+(pest===k ? " on" : "")} style={{fontSize:11.5,padding:"5px 0"}}>{l}</button>)}
      </div>
      {pest === "animar" ? <AnimarTexto c={c} reloj={reloj} alGesto={alGesto} cambiarEstilo={cambiarEstilo} cambiarClip={cambiarClip} ir={ir}/> : <>
      {/* 8/11 (fase 3, CapCut «Mis estilos»): guardar el estilo de este texto y ponerlo en otros con un clic.
          30-11 (4.23): TEXTOS PREDEFINIDOS, en un archivo (no en la ventana); guardan también el texto y lo que dura, y salen en
          la Biblioteca › Texto para meterlos con un clic o arrastrándolos */}
      {setEstilos && <div style={{display:"flex",flexDirection:"column",gap:6,border:"1px solid #262626",borderRadius:7,padding:8}}>
        <span style={fila}><b style={{fontSize:12}}>Textos predefinidos</b><span style={{color:"#777",fontSize:10.5}}>clic = su estilo a lo elegido</span></span>
        {!!estilos.length && <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
          {estilos.map(x=><span key={x.id} style={{display:"inline-flex",alignItems:"center",gap:1}}>
            <button className="rd-chip" onClick={()=>cambiarEstilo({...x.estilo})} title="Ponerle este estilo a los textos elegidos (fuente, tamaño, color, contorno, sombras, sitio y animación)"
              style={{fontFamily:familiaCss(x.estilo.fuente),color:x.estilo.color || "#fff"}}>{x.nombre}</button>
            <button className="rd-ico" style={{width:18,height:20}} title="Quitar este predefinido" onClick={()=>{ if(window.confirm(`¿Quitar el texto predefinido «${x.nombre}»?`)) setEstilos(estilos.filter(y=>y.id!==x.id)); }}>{I.cerrar}</button></span>)}
        </div>}
        <div style={{display:"flex",gap:5}}>
          <input value={nomEst} onChange={ev=>setNomEst(ev.target.value)} placeholder="Nombre (p. ej. «Título RandomVerso»)" className="rd-input" style={{flex:1,minWidth:0,padding:"4px 7px"}}
            onKeyDown={ev=>{ if(ev.key==="Enter") guardarPredef(); }}/>
          <button className="rd-btn" style={{padding:"4px 8px"}} disabled={!nomEst.trim()} onClick={guardarPredef} title="Con el mismo nombre, se reemplaza">{I.guardar} Guardar</button>
        </div>
        <label style={{...fila,cursor:"pointer",fontSize:11.5,color:"#bbb"}}><span>Guardar también el texto («{String(c.texto || "").split("\n")[0].slice(0, 18)}»)</span>
          <input type="checkbox" checked={conTexto} onChange={ev=>setConTexto(ev.target.checked)}/></label>
        <div style={{fontSize:10.5,color:"#777",lineHeight:1.45}}>Se mete desde Biblioteca › Texto (clic en + o arrástralo a la línea de tiempo), con su estilo, su sitio y lo que dura.</div>
      </div>}
      <div style={{display:"flex",flexDirection:"column",gap:4}}>
        <span style={fila}>Fuente<span style={{color:"#999",fontSize:11}}>{actual ? `${actual.familia}${actual.estilo !== "Regular" ? " · " + actual.estilo : ""}` : ""}</span></span>
        <input value={busca} onChange={ev=>setBusca(ev.target.value)} placeholder="Buscar fuente…" className="rd-input"/>
        <div style={{maxHeight:150,overflowY:"auto",border:"1px solid #262626",borderRadius:7,background:"#101010"}}>
          {fam.map(f=><BotonFuente key={f.archivo} f={f} elegida={f.archivo===e.fuente} onElegir={()=>cambiarEstilo({fuente:f.archivo})}/>)}
          {!fuentes && <div style={{padding:8,color:"#888",fontSize:12}}>Cargando las fuentes…</div>}
        </div>
      </div>
      {deslizador("Tamaño", "tam", 12, 300, 1, v=>Math.round(v)+" px")}
      <div style={fila}><span>Color</span><input type="color" value={e.color || "#ffffff"} onChange={ev=>cambiarEstilo({color:ev.target.value})}/></div>
      {deslizador("Contorno", "borde", 0, 40, 1, v=>Math.round(v)+" px")}
      <div style={fila}><span>Color del contorno</span><input type="color" value={e.color_borde || "#000000"} onChange={ev=>cambiarEstilo({color_borde:ev.target.value})}/></div>
      <label style={{...fila,cursor:"pointer"}}><span>Sombra (la de los títulos)</span><input type="checkbox" checked={!!e.sombra} onChange={ev=>cambiarEstilo({sombra:ev.target.checked})}/></label>
      <label style={{...fila,cursor:"pointer"}} title="Lo que escribas entre *asteriscos* sale en este color (como «148.000 *Km*»)"><span>Color de acento (entre *asteriscos*)</span>
        <span style={{display:"flex",alignItems:"center",gap:6}}><input type="checkbox" checked={!!e.acento} onChange={ev=>cambiarEstilo({acento: ev.target.checked ? "#ff0000" : null})}/>
        {e.acento && <input type="color" value={e.acento} onChange={ev=>cambiarEstilo({acento:ev.target.value})}/>}</span></label>
      <label style={{...fila,cursor:"pointer"}} title="El halo suave de los textos de CapCut (el de las fichas de Carental)"><span>Sombra suave (halo)</span>
        <input type="checkbox" checked={!!(e.sombras && e.sombras.length)} onChange={ev=>cambiarEstilo({sombras: ev.target.checked ? [{alpha:0.4,angle:0,distance:0,feather:0.0333,color:"#000000"}] : null})}/></label>
      {deslizador("Ancho máximo (si no cabe, la letra encoge)", "max_ancho", 100, 1080, 10, v=>Math.round(v)+" px")}
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
        <label style={{display:"flex",flexDirection:"column",gap:3,fontSize:11.5,color:"#aaa"}}>X<input type="number" value={Math.round(e.x)} className="rd-input" onChange={ev=>cambiarEstilo({x:Number(ev.target.value)})}/></label>
        <label style={{display:"flex",flexDirection:"column",gap:3,fontSize:11.5,color:"#aaa"}}>Y<input type="number" value={Math.round(e.y)} className="rd-input" onChange={ev=>cambiarEstilo({y:Number(ev.target.value)})}/></label>
      </div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        <button onClick={()=>cambiarEstilo({x:W / 2})} className="rd-btn">Centrar</button>
        {H > W && <button onClick={()=>cambiarEstilo({x:W / 2, y:738})} className="rd-btn" title="La línea entre la cámara y el juego, donde van los títulos">A la línea del título</button>}
        {presets && <button onClick={()=>cambiarEstilo({...presets.titulo})} className="rd-btn" title="Fuente, tamaño, contorno, sombra y sitio de los títulos de los Shorts">Estilo de título</button>}
      </div>
      </>}
    </div>);
}
