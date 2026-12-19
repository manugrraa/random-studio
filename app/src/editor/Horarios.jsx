import React from "react";
import { fileUrl } from "./Vista";
const { useState, useEffect, useRef } = React;

/* RandomEditor · HORARIOS (19-12, él: «en stickers, un apartado que sea horario, con variantes, como en contadores: que
   yo ponga la hora en España, las 10, y ya se pongan todos los países con sus banderas correspondientes»).
   Un horario es una IMAGEN que dibuja el clon (clon/horario.py, `redhorario`): se mete como un sticker más (se mueve, se
   escala, se anima y se exporta igual) y el clip guarda `horario = {hora, fecha, paises, estilo}` para volver a
   dibujarla cuando se cambia algo en Propiedades. Las horas salen de las zonas horarias EN ESA FECHA (el cambio de hora
   de España y el verano de Chile cuentan solos). Por defecto, sus 11 países de siempre (los de su plantilla). */

async function pedir(args) {
  const r = await window.studioFS.clonConsultar(["redhorario", ...args]);
  if (r.error) throw new Error(r.error);
  const h = (r.eventos || []).find(e => e.evento === "hecho");
  if (!h) throw new Error("no se pudo dibujar el horario");
  return h;
}
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
let CATALOGO = null;            // (países y estilos: se piden una vez)

export function PanelHorarios({ onMeter }) {
  const [hora, setHora] = useState(()=>{ try { return localStorage.getItem("red_horario_hora") || "10:00"; } catch(e){ return "10:00"; } });
  const [muestras, setMuestras] = useState(null);
  const [error, setError] = useState(null);
  useEffect(()=>{
    let vivo = true; setError(null);
    const t = setTimeout(()=>pedir([JSON.stringify({ hora, fecha: hoy() }), "--muestras"]).then(h=>{ if(!vivo) return;
      CATALOGO = { paises: h.paises, por_defecto: h.por_defecto, estilos: h.estilos }; setMuestras(h.muestras); }).catch(e=>vivo && setError(e.message)), 250);
    return ()=>{ vivo = false; clearTimeout(t); };
  }, [hora]);
  const cambiarHora = v => { setHora(v); try { localStorage.setItem("red_horario_hora", v); } catch(e){} };
  const comoSticker = m => ({ ruta: m.ruta, nombre: "Horario " + m.cfg.hora, sticker: true, horario: m.cfg });
  return <div style={{display:"flex",flexDirection:"column",gap:7}}>
    <label style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,fontSize:12}}>
      <span>Hora en España</span>
      <input type="time" value={hora} onChange={e=>e.target.value && cambiarHora(e.target.value)} className="rd-input" style={{width:96,padding:"3px 6px"}}/>
    </label>
    <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>Las demás horas salen solas, con el horario de hoy (el de invierno o el de verano). Clic para ponerlo en el cabezal (o arrástralo). La fecha, los países y el estilo, en Propiedades.</div>
    {error && <div style={{fontSize:11.5,color:"#e88"}}>{error}</div>}
    {!muestras && !error && <div style={{fontSize:12,color:"#888",padding:8}}>Dibujando los horarios…</div>}
    {(muestras || []).map(m=>(
      <div key={m.estilo} data-medio draggable onDragStart={ev=>{ ev.dataTransfer.setData("application/x-randomeditor", JSON.stringify(comoSticker(m))); ev.dataTransfer.effectAllowed = "copy"; }}
        onClick={()=>onMeter(comoSticker(m), "video")} className="rd-medio" title={m.nombre + " · clic: en el cabezal"}
        style={{flexDirection:"column",alignItems:"stretch",padding:8,gap:6,cursor:"pointer"}}>
        <div style={{height:m.estilo === "fila" ? 52 : 120,borderRadius:6,background:"repeating-linear-gradient(45deg,#1b1b1b 0 10px,#202020 10px 20px)",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",padding:4}}>
          <img src={fileUrl(m.ruta)} alt={m.nombre} draggable={false} style={{maxWidth:"100%",maxHeight:"100%",objectFit:"contain"}}/></div>
        <div style={{fontSize:12,fontWeight:650}}>{m.nombre}</div>
      </div>))}
  </div>;
}

// ---- en Propiedades: el horario elegido (cada cambio lo vuelve a dibujar)
export function InspectorHorario({ c, cambiarClip, toast }) {
  const k = c.horario || {};
  const [cat, setCat] = useState(CATALOGO);
  const [dibujando, setDibujando] = useState(false);
  const ultimo = useRef(0);
  useEffect(()=>{ if(!cat) pedir([JSON.stringify(k), "--muestras"]).then(h=>{ CATALOGO = { paises: h.paises, por_defecto: h.por_defecto, estilos: h.estilos }; setCat(CATALOGO); }).catch(()=>{}); }, []);
  const poner = patch => {
    const cfg = { ...k, ...patch }, n = ++ultimo.current;
    setDibujando(true);
    pedir([JSON.stringify(cfg)]).then(h=>{ if(n !== ultimo.current) return;
      cambiarClip({ ...c, horario: h.cfg, ruta: h.ruta, mini: h.ruta, nombre: "Horario " + h.cfg.hora }); })
      .catch(e=>toast && toast(e.message)).finally(()=>{ if(n === ultimo.current) setDibujando(false); });
  };
  const fila = { display:"flex", alignItems:"center", justifyContent:"space-between", gap:6, fontSize:12 };
  const kicker = t => <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4,marginTop:2}}>{t}</div>;
  const sel = new Set(k.paises || (cat && cat.por_defecto) || []);
  const alternar = id => { const s = new Set(sel); if(s.has(id)) s.delete(id); else s.add(id); if(!s.size) return;
    poner({ paises: (cat ? cat.paises.map(x=>x.id) : [...s]).filter(x=>s.has(x)) }); };
  return <div style={{display:"flex",flexDirection:"column",gap:8}}>
    {kicker("HORARIO" + (dibujando ? " · dibujando…" : ""))}
    <label style={fila}><span>Hora en España</span>
      <input type="time" value={k.hora || "10:00"} onChange={e=>e.target.value && poner({ hora: e.target.value })} className="rd-input" style={{width:96,padding:"3px 6px"}}/></label>
    <label style={fila}><span>Fecha (para el cambio de hora)</span>
      <input type="date" value={k.fecha || hoy()} onChange={e=>e.target.value && poner({ fecha: e.target.value })} className="rd-input" style={{width:130,padding:"3px 6px"}}/></label>
    {kicker("ESTILO")}
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:4}}>{((cat && cat.estilos) || [["clasico","Clásico"],["dorado","Dorado"],["lista","Lista"],["fila","Fila"],["emoji","Emoji"]]).map(([id, n])=>
      <button key={id} className={"rd-chip" + ((k.estilo || "clasico") === id ? " on" : "")} onClick={()=>poner({ estilo: id })}>{n}</button>)}</div>
    {kicker("PAÍSES · " + sel.size)}
    {cat ? <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"3px 8px"}}>{cat.paises.map(x=>
      <label key={x.id} style={{...fila,justifyContent:"flex-start",gap:5,cursor:"pointer",fontSize:11.5}} title={x.zona}>
        <input type="checkbox" checked={sel.has(x.id)} onChange={()=>alternar(x.id)}/>{x.nombre}</label>)}</div>
      : <div style={{fontSize:11.5,color:"#888"}}>Cargando los países…</div>}
    {cat && <button className="rd-btn" style={{justifyContent:"center",fontSize:11.5}} onClick={()=>poner({ paises: cat.por_defecto })}>Los 11 de siempre</button>}
    <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>Los países que comparten hora van juntos. Su tamaño y su sitio, en Transformar (o arrastrándolo en el visor).</div>
  </div>;
}
