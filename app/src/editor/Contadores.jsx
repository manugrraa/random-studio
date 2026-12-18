import React from "react";
import { fin, largo, TEXTO0, uid } from "./modelo";
import { familiaCss } from "./Textos";
import { Num } from "./Mascara";
const { useState, useEffect, useRef, useMemo } = React;

/* RandomEditor · CONTADORES (18-12, él: «en Stickers, una opción de contadores: temporizadores, cronómetros, reloj, con
   diferentes estilos, uno dorado como mi canal; poder elegir si se ven las horas, los minutos, los segundos y hasta dónde
   los milisegundos (décimas, centésimas, milésimas); y la duración, configurable desde el timeline»).
   Un contador es un clip `tipo:"contador"` en una pista de texto: `contador = {estilo, modo, inicio, h, m, s, dec, tam, x, y}`.
     modo: "sube" (cronómetro), "baja" (temporizador: de `inicio` a 0) o "hora" (reloj que avanza desde `inicio`).
   Lo que se ve se calcula del tiempo que lleva el clip (si se parte, el trozo de detrás sigue contando). La exportación
   (clon/cronos.py) lo dibuja fotograma a fotograma con los mismos estilos y formato. */

export const ESTILOS_CONT = {
  dorado:  { nombre: "Dorado", fuente: "C:\\Windows\\Fonts\\seguibl.ttf" },
  digital: { nombre: "Digital", fuente: "C:\\Windows\\Fonts\\consolab.ttf" },
  limpio:  { nombre: "Limpio", fuente: "C:\\Windows\\Fonts\\seguibl.ttf" },
  neon:    { nombre: "Neón", fuente: "C:\\Windows\\Fonts\\bahnschrift.ttf" },
  rojo:    { nombre: "Cuenta atrás", fuente: "C:\\Windows\\Fonts\\impact.ttf" },
};
export const MODOS_CONT = [["sube", "Cronómetro"], ["baja", "Temporizador"], ["hora", "Reloj"]];
const DECS = [[0, "Sin decimales"], [1, "Décimas"], [2, "Centésimas"], [3, "Milésimas"]];

// el valor (segundos) que enseña en el instante t
export function valorCont(c, t) {
  const k = c.contador || {};
  const e = Math.max(0, Math.min(largo(c), t - c.en)) + Math.max(0, (c.desde || TEXTO0) - TEXTO0);
  if(k.modo === "baja") return Math.max(0, (k.inicio ?? largo(c)) - e);
  return (k.inicio || 0) + e;
}
// el texto: la unidad más grande lleva todo lo que haya por encima (p. ej. 75 min si no se enseñan las horas)
export function textoCont(k, v) {
  const dec = Math.max(0, Math.min(3, k.dec ?? 0)), q = Math.pow(10, dec);
  let n = k.modo === "baja" ? Math.ceil(v * q - 1e-6) : Math.floor(v * q + 1e-6);      // (la cuenta atrás redondea hacia arriba: 3, 2, 1…)
  if(k.modo === "hora") n = n % (86400 * q);
  const ent = Math.floor(n / q), frac = n % q;
  let h = k.h, m = k.m, s = k.s;
  if(!h && !m && !s) s = true;
  const partes = [];
  let resto = ent;
  if(h){ partes.push(Math.floor(resto / 3600)); resto %= 3600; }
  if(m){ partes.push(h ? Math.floor(resto / 60) : Math.floor(resto / 60)); resto %= 60; }
  if(s) partes.push(h || m ? resto : resto);
  if(!s && m && !h) {}                                  // (solo minutos: lo de dentro del minuto no se ve)
  const solo = partes.length === 1;
  let txt = partes.map((x, i)=>i === 0 && solo ? String(x) : String(x).padStart(2, "0")).join(":");
  if(dec && s) txt += "." + String(frac).padStart(dec, "0");
  return txt;
}

export const nuevoContador = (modo, estilo, en, W, H) => {
  const dur = modo === "baja" ? 10 : 10;
  const k = { estilo, modo, inicio: modo === "baja" ? 10 : modo === "hora" ? 23 * 3600 + 59 * 60 + 50 : 0,
    h: modo === "hora", m: true, s: true, dec: modo === "sube" ? 2 : 0, tam: 110, x: W / 2, y: Math.round(H * 0.18) };
  return { id: uid(), tipo: "contador", nombre: (MODOS_CONT.find(x=>x[0] === modo) || [, "Contador"])[1], contador: k,
    desde: TEXTO0, hasta: TEXTO0 + dur, dur_src: 1e9, en, vol: 1, silencio: false };
};

// el aspecto de cada estilo en el visor (en la exportación, lo mismo dibujado en clon/cronos.py)
function estiloCss(est, px) {
  const f = familiaCss((ESTILOS_CONT[est] || ESTILOS_CONT.dorado).fuente);
  const base = { fontFamily: f, fontSize: px, lineHeight: 1.1, fontVariantNumeric: "tabular-nums", whiteSpace: "pre", fontWeight: 900 };
  if(est === "digital") return { ...base, color: "#ff3b3b", background: "rgba(10,10,10,0.88)", border: `${px * 0.05}px solid #333`, borderRadius: px * 0.16,
    padding: `${px * 0.12}px ${px * 0.32}px`, textShadow: `0 0 ${px * 0.12}px rgba(255,59,59,0.85)` };
  if(est === "limpio") return { ...base, color: "#fff", WebkitTextStroke: `${px * 0.07}px #000`, paintOrder: "stroke fill", textShadow: `${px * 0.04}px ${px * 0.06}px 0 rgba(0,0,0,0.6)` };
  if(est === "neon") return { ...base, color: "#9ff9ff", textShadow: `0 0 ${px * 0.08}px #7df9ff, 0 0 ${px * 0.2}px #00e5ff, 0 0 ${px * 0.4}px #00b3ff` };
  if(est === "rojo") return { ...base, fontWeight: 400, color: "#fff", background: "#e01e37", borderRadius: px * 0.2, padding: `${px * 0.06}px ${px * 0.34}px`,
    boxShadow: `0 ${px * 0.06}px 0 rgba(0,0,0,0.45)` };
  return { ...base, color: "#e9c75a", background: "rgba(8,8,8,0.82)", border: `${px * 0.06}px solid #d4af37`, borderRadius: px * 0.36,
    padding: `${px * 0.1}px ${px * 0.42}px`, textShadow: `0 ${px * 0.03}px 0 #7a5a12` };       // dorado (el del canal)
}

// ---- la capa encima del vídeo (un elemento por contador; el texto cambia fotograma a fotograma sin pasar por React)
export function CapaContadores({ proyecto, reloj, sel, onElegir, onGesto }) {
  const caja = useRef(null), els = useRef({});
  const [esc, setEsc] = useState(0.3);
  const W = proyecto.ancho || 1080;
  useEffect(()=>{ const el = caja.current; if(!el) return; const ro = new ResizeObserver(()=>setEsc(el.clientWidth / W)); ro.observe(el); setEsc(el.clientWidth / W); return ()=>ro.disconnect(); },[W]);
  const lista = useMemo(()=>proyecto.pistas.filter(p=>p.tipo === "texto" && !p.muda).flatMap(p=>p.clips).filter(c=>c.tipo === "contador"), [proyecto]);
  const lRef = useRef(lista); lRef.current = lista;
  const pintar = t => lRef.current.forEach(c=>{ const el = els.current[c.id]; if(!el) return; const vis = t >= c.en && t < fin(c);
    el.style.visibility = vis ? "visible" : "hidden"; if(vis){ const x = textoCont(c.contador || {}, valorCont(c, t)); if(el.textContent !== x) el.textContent = x; } });
  useEffect(()=>reloj.oir(pintar),[reloj]);
  useEffect(()=>pintar(reloj.t));
  const pRef = useRef(proyecto); pRef.current = proyecto;
  const arrastrar = (e, c) => {
    if(e.button !== 0) return;
    e.preventDefault(); e.stopPropagation(); onElegir(c.id);
    const x0 = e.clientX, y0 = e.clientY, k0 = c.contador || {};
    let movido = false;
    const mover = ev => { const dx = (ev.clientX - x0) / esc, dy = (ev.clientY - y0) / esc;
      if(!movido && Math.hypot(dx, dy) < 3 / esc) return; if(!movido){ movido = true; onGesto("inicio"); }
      let x = Math.round(k0.x + dx), y = Math.round(k0.y + dy); if(Math.abs(x - W / 2) < 10 / esc) x = W / 2;
      const p = pRef.current;
      onGesto("durante", {...p, pistas: p.pistas.map(pi=>pi.tipo !== "texto" ? pi : {...pi, clips: pi.clips.map(y2=>y2.id !== c.id ? y2 : {...y2, contador: {...y2.contador, x, y}})})}); };
    const soltar = () => { window.removeEventListener("mousemove", mover); window.removeEventListener("mouseup", soltar); if(movido) onGesto("fin"); };
    window.addEventListener("mousemove", mover); window.addEventListener("mouseup", soltar);
  };
  return <div ref={caja} style={{position:"absolute",inset:0,pointerEvents:"none",overflow:"hidden"}}>
    {lista.map(c=>{ const k = c.contador || {}, px = (k.tam || 110) * esc;
      return <div key={c.id} ref={el=>{ els.current[c.id] = el; }} onMouseDown={ev=>arrastrar(ev, c)} onClick={ev=>ev.stopPropagation()} onDoubleClick={ev=>ev.stopPropagation()}
        title="Arrástralo para moverlo · se cambia a la derecha"
        style={{position:"absolute",left:(k.x ?? 540) * esc,top:(k.y ?? 300) * esc,transform:"translate(-50%,-50%)",pointerEvents:"auto",cursor:"move",visibility:"hidden",
          outline: sel && sel.has(c.id) ? "1.5px dashed rgba(212,175,55,0.95)" : "none", outlineOffset: 4, ...estiloCss(k.estilo, px)}}/>; })}
  </div>;
}

// ---- en la pestaña Stickers: los contadores para meter
export function PanelContadores({ onMeter }) {
  const [modo, setModo] = useState("sube");
  const muestra = modo === "baja" ? "00:10" : modo === "hora" ? "23:59:50" : "00:03.25";
  return <div style={{display:"flex",flexDirection:"column",gap:7}}>
    <div style={{display:"flex",gap:4}}>{MODOS_CONT.map(([k, n])=><button key={k} className={"rd-chip" + (modo === k ? " on" : "")} style={{flex:1}} onClick={()=>setModo(k)}>{n}</button>)}</div>
    <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>Clic para ponerlo en el cabezal (o arrástralo). Su duración, las unidades y los decimales, en Propiedades.</div>
    {Object.entries(ESTILOS_CONT).map(([id, e])=>(
      <div key={id} data-medio draggable onDragStart={ev=>{ ev.dataTransfer.setData("application/x-randomeditor", JSON.stringify({contador:{modo, estilo:id}, nombre:e.nombre})); ev.dataTransfer.effectAllowed = "copy"; }}
        onClick={()=>onMeter(modo, id)} className="rd-medio" title={e.nombre + " · clic: en el cabezal"}
        style={{flexDirection:"column",alignItems:"stretch",padding:8,gap:6,cursor:"pointer"}}>
        <div style={{height:62,borderRadius:6,background:"repeating-linear-gradient(45deg,#1b1b1b 0 10px,#202020 10px 20px)",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}>
          <span style={estiloCss(id, 30)}>{muestra}</span></div>
        <div style={{fontSize:12,fontWeight:650}}>{e.nombre}</div>
      </div>))}
  </div>;
}

// ---- en Propiedades: el contador elegido
export function InspectorContador({ c, cambiarClip, onDuracion, W = 1080 }) {
  const k = c.contador || {};
  const poner = patch => cambiarClip({...c, contador: {...k, ...patch}});
  const fila = { display:"flex", alignItems:"center", justifyContent:"space-between", gap:6, fontSize:12 };
  const kicker = t => <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4,marginTop:2}}>{t}</div>;
  const dur = largo(c);
  const hms = v => { v = Math.max(0, v || 0); return [Math.floor(v / 3600), Math.floor(v % 3600 / 60), +(v % 60).toFixed(3)]; };
  const [ih, im, is] = hms(k.inicio);
  return <div style={{display:"flex",flexDirection:"column",gap:8}}>
    {kicker("CONTADOR")}
    <div style={{display:"flex",gap:4}}>{MODOS_CONT.map(([m, n])=><button key={m} className={"rd-chip" + (k.modo === m ? " on" : "")} style={{flex:1}}
      onClick={()=>poner({ modo: m, ...(m === "baja" && k.modo !== "baja" ? { inicio: +dur.toFixed(3) } : {}), ...(m === "hora" ? { h: true } : {}) })}>{n}</button>)}</div>
    <label style={fila}><span>Duración (en la línea de tiempo)</span><span style={{display:"inline-flex",alignItems:"center",gap:4}}>
      <Num v={dur} dec={2} paso={0.5} min={0.1} max={36000} ancho={70} onCambiar={d=>onDuracion(d)}/><span style={{color:"#777",fontSize:10.5}}>s</span></span></label>
    <div style={fila}><span>{k.modo === "baja" ? "Empieza en" : k.modo === "hora" ? "Hora al empezar" : "Empieza en"}</span>
      <span style={{display:"inline-flex",alignItems:"center",gap:3}}>
        <Num v={ih} ancho={38} min={0} max={99} onCambiar={x=>poner({ inicio: x * 3600 + im * 60 + is })} title="Horas"/>:
        <Num v={im} ancho={38} min={0} max={59} onCambiar={x=>poner({ inicio: ih * 3600 + x * 60 + is })} title="Minutos"/>:
        <Num v={is} dec={2} ancho={52} min={0} max={59.999} onCambiar={x=>poner({ inicio: ih * 3600 + im * 60 + x })} title="Segundos"/></span></div>
    {k.modo === "baja" && Math.abs((k.inicio ?? dur) - dur) > 0.01 && <button className="rd-btn" style={{justifyContent:"center",fontSize:11.5}} onClick={()=>poner({ inicio: +dur.toFixed(3) })}>Que llegue a 0 justo al acabar</button>}
    {kicker("QUÉ SE VE")}
    <div style={{display:"flex",gap:10}}>{[["h", "Horas"], ["m", "Minutos"], ["s", "Segundos"]].map(([u, n])=><label key={u} style={{...fila,justifyContent:"flex-start",gap:5,cursor:"pointer"}}>
      <input type="checkbox" checked={!!k[u]} onChange={e=>poner({ [u]: e.target.checked })}/>{n}</label>)}</div>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:4}}>{DECS.map(([d, n])=><button key={d} className={"rd-chip" + ((k.dec ?? 0) === d ? " on" : "")} disabled={!k.s && d > 0} onClick={()=>poner({ dec: d })}>{n}</button>)}</div>
    <div style={{fontSize:11,color:"#999"}}>Así: <b style={{color:"#eee",fontFamily:"ui-monospace, Consolas, monospace"}}>{textoCont(k, k.modo === "baja" ? (k.inicio ?? dur) : (k.inicio || 0) + 3.257)}</b></div>
    {kicker("ESTILO")}
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:4}}>{Object.entries(ESTILOS_CONT).map(([id, e])=><button key={id} className={"rd-chip" + ((k.estilo || "dorado") === id ? " on" : "")} onClick={()=>poner({ estilo: id })}>{e.nombre}</button>)}</div>
    <label style={fila}><span>Tamaño</span><span style={{display:"inline-flex",alignItems:"center",gap:4}}><Num v={k.tam || 110} min={20} max={600} ancho={58} onCambiar={x=>poner({ tam: x })}/><span style={{color:"#777",fontSize:10.5}}>px</span></span></label>
    <input type="range" min={30} max={400} step={1} value={k.tam || 110} onChange={e=>poner({ tam: Number(e.target.value) })}/>
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
      <label style={{...fila,flexDirection:"column",alignItems:"stretch",gap:3,color:"#aaa"}}>X<Num v={k.x ?? 540} ancho={"100%"} onCambiar={x=>poner({ x })}/></label>
      <label style={{...fila,flexDirection:"column",alignItems:"stretch",gap:3,color:"#aaa"}}>Y<Num v={k.y ?? 300} ancho={"100%"} onCambiar={y=>poner({ y })}/></label>
    </div>
    <button className="rd-btn" style={{justifyContent:"center"}} onClick={()=>poner({ x: W / 2 })}>Centrar</button>
    <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>También puedes arrastrarlo en el visor. Si lo partes, el trozo de detrás sigue contando.</div>
  </div>;
}
