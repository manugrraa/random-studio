import React from "react";
import { FX0 } from "./color";
import { Num } from "./Mascara";
import { valorEn, largo, CURVAS } from "./modelo";
import { NOMBRE_CURVA } from "./Transformar";
const { useState, useEffect } = React;

/* RandomEditor · la pestaña EFECTOS de un clip (15-12, él: «quiero ponerle un filtro de borroso, de desenfoque, a un par de
   clips… que crees los filtros»). Efectos que se quedan en el clip todo el rato (no como los de la Biblioteca, que son
   animaciones encima): desenfoque, nitidez, viñeta, grano y voltear. Se ven en el visor y salen igual al exportar
   (clon/random_editor.py › _fx). Se copian a otros con «Copiar atributos» (apartado «Efectos»).
   16-12 (él: «que los efectos se puedan animar, con sus puntos: un fotograma con 0 de desenfoque y otro con 60»): cada uno
   tiene su ◆ como en Transformar (`c.kf.fx_desenfoque`, …): con puntos, la barra cambia el valor del cabezal. */
const DESLIZ = [
  ["desenfoque", "Desenfoque", 0, 60, 0.5, "px", "Borroso: cuánto se difumina (en píxeles del vídeo)"],
  ["nitidez", "Nitidez", 0, 100, 1, "%", "Más detalle en los bordes"],
  ["vineta", "Viñeta", 0, 100, 1, "%", "Oscurece las esquinas"],
  ["grano", "Grano", 0, 100, 1, "%", "Ruido de película"],
];
const RAPIDOS = [["Desenfoque suave", { desenfoque: 6 }], ["Desenfoque fuerte", { desenfoque: 20 }], ["Muy borroso", { desenfoque: 45 }]];

export function PanelFx({ c, alGesto, cambiarClip, reloj }) {
  const [t, setT] = useState(reloj ? reloj.t : 0);
  useEffect(()=>{ if(!reloj) return; let ult = 0, tm = 0; const q = reloj.oir(x=>{ const a = performance.now(); clearTimeout(tm); if(a - ult > 90){ ult = a; setT(x); } else tm = setTimeout(()=>setT(reloj.t), 100); }); return ()=>{ clearTimeout(tm); q && q(); }; },[reloj]);
  const L = largo(c), tRel = Math.max(0, Math.min(L, t - c.en)), dentro = t >= c.en && t <= c.en + L;
  const f = {...FX0, ...(c.fx || {})};
  const kfDe = k => ((c.kf || {})["fx_" + k] || []);
  const valor = k => kfDe(k).length ? valorEn(c, "fx_" + k, tRel) : f[k];
  const enPunto = k => kfDe(k).find(x=>Math.abs(x[0] - tRel) < 0.02);
  // el valor fijo (sin puntos) o el del cabezal (con puntos: lo cambia o pone uno ahí)
  const poner = (patch, gesto) => {
    let x = {...c}, fx = {...f};
    for(const [k, v] of Object.entries(patch)){
      const kf = kfDe(k);
      if(kf.length && k in FX0 && typeof FX0[k] === "number"){
        const i = kf.findIndex(p=>Math.abs(p[0] - tRel) < 0.02);
        const n = i >= 0 ? kf.map((p, j)=>j === i ? [p[0], v, p[2]] : p) : [...kf, [+tRel.toFixed(4), v, "lineal"]].sort((a, b)=>a[0] - b[0]);
        x.kf = {...(x.kf || {}), ["fx_" + k]: n};
      } else fx[k] = v;
    }
    const limpio = Object.fromEntries(Object.entries(fx).filter(([k, v])=>v && v !== FX0[k]));
    if(Object.keys(limpio).length) x.fx = limpio; else delete x.fx;
    cambiarClip(x, gesto);
  };
  const alternar = k => {
    const kf = kfDe(k), ya = enPunto(k), v = valor(k);
    const n = ya ? kf.filter(p=>p !== ya) : [...kf, [+tRel.toFixed(4), v, "lineal"]].sort((a, b)=>a[0] - b[0]);
    const x = {...c, kf: {...(c.kf || {}), ["fx_" + k]: n}};
    if(!n.length){ delete x.kf["fx_" + k]; x.fx = {...(c.fx || {}), [k]: v}; }       // (al quitar el último, su valor se queda fijo)
    cambiarClip(x);
  };
  const curva = (k, cu) => cambiarClip({...c, kf: {...c.kf, ["fx_" + k]: kfDe(k).map(p=>Math.abs(p[0] - tRel) < 0.02 ? [p[0], p[1], cu] : p)}});
  const fila = { display:"flex", alignItems:"center", justifyContent:"space-between", gap:6 };
  const quitarTodo = () => { const kf = {...(c.kf || {})}; Object.keys(kf).forEach(k=>k.startsWith("fx_") && delete kf[k]); const x = {...c, kf}; delete x.fx; cambiarClip(x); };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:9}}>
      <div style={{...fila,fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}><span>EFECTOS DEL CLIP{!dentro ? " · pon el cabezal sobre el clip" : ""}</span></div>
      <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>Se quedan en el clip entero. Para animarlos, ◆ pone un punto en el cabezal: mueve el cabezal, cambia el valor y se anima entre los puntos. Para ponerlos en varios: «Copiar atributos» › «Efectos».</div>
      <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
        {RAPIDOS.map(([n, p])=><button key={n} className={"rd-chip" + (valor("desenfoque") === p.desenfoque ? " on" : "")} onClick={()=>poner(p)}>{n}</button>)}
      </div>
      {DESLIZ.map(([k, n, a, b, st, ud, ayuda])=>{ const v = valor(k), p = enPunto(k), hay = kfDe(k).length > 0;
        return <div key={k} style={{display:"flex",flexDirection:"column",gap:3}} title={ayuda}>
          <span style={{...fila,fontSize:12}}>
            <span style={{display:"flex",alignItems:"center",gap:6}}>
              <button onClick={()=>alternar(k)} disabled={!dentro} className="rd-ico" style={{width:20,height:20,color:p ? "var(--gold)" : hay ? "#bbb" : "#555",fontSize:13}}
                title={p ? "Quitar el punto del cabezal" : "Punto en el cabezal: luego mueve el cabezal y cambia el valor, y se anima"}>{p ? "◆" : "◇"}</button>{n}</span>
            <span style={{display:"inline-flex",alignItems:"center",gap:4}}><Num v={v} dec={k === "desenfoque" ? 1 : 0} paso={st} min={a} max={b * 4} ancho={58} onCambiar={x=>poner({[k]: x})}/>
              <span style={{color:"#777",fontSize:10.5,width:16}}>{ud}</span></span></span>
          <input type="range" min={a} max={b} step={st} value={Math.min(b, v)} onPointerDown={()=>alGesto("inicio")} onPointerUp={()=>alGesto("fin")}
            onChange={ev=>poner({[k]: Number(ev.target.value)}, true)} onDoubleClick={()=>poner({[k]: 0})}/>
          {p && kfDe(k).indexOf(p) > 0 && <label style={{...fila,fontSize:11,color:"#aaa"}}>Curva hasta aquí
            <select value={p[2] || "lineal"} onChange={e=>curva(k, e.target.value)} className="rd-input" style={{padding:"2px 6px",fontSize:11}}>
              {Object.keys(CURVAS).map(x=><option key={x} value={x}>{NOMBRE_CURVA[x]}</option>)}</select></label>}
          {hay && <span style={{fontSize:10.5,color:"#9a8a4a"}}>◆ {kfDe(k).length} punto{kfDe(k).length > 1 ? "s" : ""}: la barra cambia el valor en el cabezal</span>}
        </div>; })}
      <div style={{display:"flex",gap:6}}>
        <button className={"rd-btn" + (f.voltear_h ? " on" : "")} style={{flex:1,justifyContent:"center"}} onClick={()=>poner({voltear_h: !f.voltear_h})} title="Como en un espejo (izquierda ↔ derecha)">Voltear horizontal</button>
        <button className={"rd-btn" + (f.voltear_v ? " on" : "")} style={{flex:1,justifyContent:"center"}} onClick={()=>poner({voltear_v: !f.voltear_v})} title="Boca abajo">Voltear vertical</button>
      </div>
      <button className="rd-btn" style={{justifyContent:"center"}} onClick={quitarTodo}>Quitar los efectos</button>
    </div>);
}
