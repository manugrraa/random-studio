import React from "react";
import { TRANS0, transformado } from "./modelo";
import { copia } from "./predefinidos";
import { I } from "./iconos";

/* RandomEditor · COPIAR Y PEGAR ATRIBUTOS EN MASA (30-11, 4.23, él: «ahora se copian apartado por apartado y clip por
   clip, y es un auténtico coñazo»). Se copia UN clip entero (Ctrl+Alt+C) y se pega de una vez en todos los elegidos
   (Ctrl+Alt+V) o en toda su pista, eligiendo qué apartados van (posición y tamaño, máscara, color, audio…).
   Tres clases: clips (vídeo, imagen, audio), textos (su estilo) y tarjetas de subtítulo (su sitio propio). */

export const APARTADOS = {
  clip: [
    { id:"transformar", nombre:"Posición, tamaño y giro", campos:["transform"], kf:["escala","x","y","rot","opacidad"] },
    { id:"mascara", nombre:"Máscara", campos:["mascara"] },
    { id:"color", nombre:"Color y filtro", campos:["color","filtro"] },
    { id:"fx", nombre:"Efectos (desenfoque, nitidez, viñeta, grano, voltear)", campos:["fx"], kf:["fx_desenfoque","fx_nitidez","fx_vineta","fx_grano"] },
    { id:"anim", nombre:"Animaciones de entrada y salida", campos:["anim"] },
    { id:"entrada", nombre:"Efecto de entrada", campos:["entrada"] },
    { id:"audio", nombre:"Volumen, fundidos y silencio", campos:["vol","fade_in","fade_out","silencio"], kf:["vol"] },
    { id:"voz", nombre:"Mejora de voz", campos:["voz"] },
    { id:"velocidad", nombre:"Velocidad (cambia lo que dura)", campos:["velocidad","tono","flujo"] },
  ],
  texto: [
    { id:"sitio", nombre:"Sitio y tamaño", claves:["x","y","tam","max_ancho"] },
    { id:"aspecto", nombre:"Fuente, color, contorno y sombras", claves:null },
    { id:"anim", nombre:"Animación (entrada, salida, opacidad, movimiento…)", claves:["anim_in","anim_out"] },
  ],
  sub: [ { id:"pos", nombre:"Sitio y tamaño propios" } ],
};
const NO_ASPECTO = new Set(["x","y","tam","max_ancho","anim_in","anim_out"]);

export const claseDe = c => !c ? null : c.tipo === "sub" ? "sub" : c.tipo === "texto" ? "texto" : c.ruta ? "clip" : null;

// ¿ese apartado del clip tiene algo distinto de lo normal?
function tiene(c, ap, clase) {
  if(clase === "sub") return !!(c.pos && Object.keys(c.pos).length);
  if(clase === "texto"){ const e = c.estilo || {}; if(ap.id === "anim") return !!(e.anim_in || e.anim_out || c.anim_in || c.anim_out || transformado(c));
    return Object.keys(e).some(k=>ap.claves ? ap.claves.includes(k) : !NO_ASPECTO.has(k)); }
  const kf = c.kf || {}, conKf = (ap.kf || []).some(k=>(kf[k] || []).length);
  switch(ap.id){
    case "transformar": return conKf || Object.entries(c.transform || {}).some(([k, v])=>v !== TRANS0[k]);
    case "mascara": return !!(c.mascara && c.mascara.forma);
    case "color": return !!(c.filtro || (c.color && Object.values(c.color).some(v=>v)));
    case "entrada": return !!(c.entrada && c.entrada.tipo);
    case "fx": return conKf || !!(c.fx && Object.values(c.fx).some(v=>v));
    case "anim": return !!(c.anim && ((c.anim.entrada || {}).tipo || (c.anim.salida || {}).tipo));
    case "audio": return conKf || (c.vol != null && Math.abs(c.vol - 1) > 0.001 && !c.imagen && !c.efecto) || (c.fade_in || 0) > 0 || (c.fade_out || 0) > 0 || !!c.silencio;
    case "voz": return !!c.voz;
    case "velocidad": return (c.velocidad && Math.abs(c.velocidad - 1) > 0.001) || !!c.tono || !!c.flujo;
    default: return false;
  }
}

// lo que se guarda al copiar: el clip entero (copiado) y qué apartados tienen algo
export function copiarDe(c) {
  const clase = claseDe(c); if(!clase) return null;
  const de = clase === "sub" ? String(c.texto || "el subtítulo") : clase === "texto" ? String(c.texto || "el texto").split("\n")[0] : (c.nombre || "el clip");
  const datos = copia(c); delete datos.pista;
  const con = APARTADOS[clase].filter(ap=>tiene(c, ap, clase)).map(ap=>ap.id);
  return { de: de.slice(0, 30), clase, id: c.id, datos, con };
}

// pegar los apartados `ids` de la copia `pa` en el clip `c` (null si no es de la misma clase)
export function pegarEn(c, pa, ids) {
  if(claseDe(c) !== pa.clase) return null;
  const src = pa.datos;
  if(pa.clase === "sub"){ if(!ids.includes("pos")) return c; const { pos, ...r } = c; return src.pos && Object.keys(src.pos).length ? {...r, pos: copia(src.pos)} : r; }
  if(pa.clase === "texto"){
    const es = src.estilo || {}, e = {...(c.estilo || {})}, x = {...c};
    for(const ap of APARTADOS.texto.filter(a=>ids.includes(a.id))){
      const ks = ap.claves || [...new Set([...Object.keys(e), ...Object.keys(es)])].filter(k=>!NO_ASPECTO.has(k));
      for(const k of ks){ if(es[k] === undefined) delete e[k]; else e[k] = copia(es[k]); }
      if(ap.id === "anim") for(const k of ["anim_in","anim_out","transform","kf","kfTodo"]){ if(src[k] === undefined) delete x[k]; else x[k] = copia(src[k]); }
    }
    return {...x, estilo: e};
  }
  const x = {...c}, kf = {...(c.kf || {})};
  for(const ap of APARTADOS.clip.filter(a=>ids.includes(a.id))){
    for(const k of ap.campos){ if(src[k] === undefined) delete x[k]; else x[k] = copia(src[k]); }
    for(const k of ap.kf || []){ const l = (src.kf || {})[k]; if(l && l.length) kf[k] = copia(l); else delete kf[k]; }
  }
  if(Object.keys(kf).length || c.kf) x.kf = kf;
  return x;
}

// ---- en propiedades: lo copiado, con los apartados a elegir y «Pegar»
export function PanelAtributos({ pa, marcados, setMarcados, nElegidos, nPista, onPegar, onCerrar }) {
  const aps = APARTADOS[pa.clase];
  const fila = { display:"flex", alignItems:"center", gap:7, fontSize:12, cursor:"pointer", padding:"2px 0" };
  const alguno = marcados.length > 0;
  return (
    <div style={{display:"flex",flexDirection:"column",gap:6,border:"1px solid rgba(212,175,55,0.35)",borderRadius:8,padding:8,background:"rgba(212,175,55,0.05)"}}>
      <div style={{display:"flex",alignItems:"center",gap:6}}>
        <span style={{color:"var(--gold)",display:"inline-flex"}}>{I.copiar}</span>
        <b style={{fontSize:12,flex:1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>Atributos de «{pa.de}»</b>
        <button className="rd-ico" style={{width:22,height:22}} title="Olvidar lo copiado" onClick={onCerrar}>{I.cerrar || "×"}</button>
      </div>
      {aps.length > 1 && <div style={{display:"flex",gap:8,fontSize:11}}>
        <button className="rd-chip" onClick={()=>setMarcados(aps.map(a=>a.id))}>Todos</button>
        <button className="rd-chip" onClick={()=>setMarcados(pa.con)}>Solo los cambiados</button>
        <button className="rd-chip" onClick={()=>setMarcados([])}>Ninguno</button>
      </div>}
      <div style={{display:"flex",flexDirection:"column"}}>
        {aps.map(ap=>{ const con = pa.con.includes(ap.id), on = marcados.includes(ap.id);
          return <label key={ap.id} style={fila} title={con ? "" : "En el clip copiado está como de serie: pegarlo lo deja así (sirve para quitarlo)"}>
            <input type="checkbox" checked={on} onChange={ev=>setMarcados(ev.target.checked ? [...marcados, ap.id] : marcados.filter(x=>x !== ap.id))}/>
            <span style={{flex:1,color: con ? "#e5e5e5" : "#888"}}>{ap.nombre}</span>
            {!con && <span style={{fontSize:10.5,color:"#666"}}>de serie</span>}
          </label>; })}
      </div>
      <div style={{display:"flex",gap:6}}>
        <button className="rd-btn primario" style={{flex:1,justifyContent:"center"}} disabled={!alguno || !nElegidos} onClick={()=>onPegar(false)}
          title="Ctrl+Alt+V">Pegar en {nElegidos} elegido{nElegidos !== 1 ? "s" : ""}</button>
        <button className="rd-btn" style={{flex:1,justifyContent:"center"}} disabled={!alguno || !nPista} onClick={()=>onPegar(true)}
          title="En todos los de la pista (o pistas) de lo elegido">Toda su pista ({nPista})</button>
      </div>
    </div>);
}
