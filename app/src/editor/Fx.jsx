import React from "react";
import { FX0 } from "./color";
import { Num } from "./Mascara";

/* RandomEditor · la pestaña EFECTOS de un clip (15-12, él: «quiero ponerle un filtro de borroso, de desenfoque, a un par de
   clips… que crees los filtros»). Efectos que se quedan en el clip todo el rato (no como los de la Biblioteca, que son
   animaciones encima): desenfoque, nitidez, viñeta, grano y voltear. Se ven en el visor y salen igual al exportar
   (clon/random_editor.py › _fx). Se copian a otros con «Copiar atributos» (apartado «Efectos»). */
const DESLIZ = [
  ["desenfoque", "Desenfoque", 0, 60, 0.5, "px", "Borroso: cuánto se difumina (en píxeles del vídeo)"],
  ["nitidez", "Nitidez", 0, 100, 1, "%", "Más detalle en los bordes"],
  ["vineta", "Viñeta", 0, 100, 1, "%", "Oscurece las esquinas"],
  ["grano", "Grano", 0, 100, 1, "%", "Ruido de película"],
];
const RAPIDOS = [["Desenfoque suave", { desenfoque: 6 }], ["Desenfoque fuerte", { desenfoque: 20 }], ["Muy borroso", { desenfoque: 45 }]];

export function PanelFx({ c, alGesto, cambiarClip }) {
  const f = {...FX0, ...(c.fx || {})};
  const poner = (patch, gesto) => { const n = {...f, ...patch};
    const limpio = Object.fromEntries(Object.entries(n).filter(([k, v])=>v && v !== FX0[k]));
    const x = {...c}; if(Object.keys(limpio).length) x.fx = limpio; else delete x.fx;
    cambiarClip(x, gesto); };
  const fila = { display:"flex", alignItems:"center", justifyContent:"space-between", gap:6 };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:9}}>
      <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}>EFECTOS DEL CLIP</div>
      <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>Se quedan en el clip entero. Para ponerlos en varios: «Copiar atributos» y pegar el apartado «Efectos».</div>
      <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
        {RAPIDOS.map(([n, p])=><button key={n} className={"rd-chip" + (f.desenfoque === p.desenfoque ? " on" : "")} onClick={()=>poner(p)}>{n}</button>)}
      </div>
      {DESLIZ.map(([k, n, a, b, st, ud, ayuda])=>(
        <div key={k} style={{display:"flex",flexDirection:"column",gap:3}} title={ayuda}>
          <span style={{...fila,fontSize:12}}>{n}
            <span style={{display:"inline-flex",alignItems:"center",gap:4}}><Num v={f[k]} dec={k === "desenfoque" ? 1 : 0} paso={st} min={a} max={b * 4} ancho={58} onCambiar={v=>poner({[k]: v})}/>
              <span style={{color:"#777",fontSize:10.5,width:16}}>{ud}</span></span></span>
          <input type="range" min={a} max={b} step={st} value={Math.min(b, f[k])} onPointerDown={()=>alGesto("inicio")} onPointerUp={()=>alGesto("fin")}
            onChange={ev=>poner({[k]: Number(ev.target.value)}, true)} onDoubleClick={()=>poner({[k]: 0})}/>
        </div>))}
      <div style={{display:"flex",gap:6}}>
        <button className={"rd-btn" + (f.voltear_h ? " on" : "")} style={{flex:1,justifyContent:"center"}} onClick={()=>poner({voltear_h: !f.voltear_h})} title="Como en un espejo (izquierda ↔ derecha)">Voltear horizontal</button>
        <button className={"rd-btn" + (f.voltear_v ? " on" : "")} style={{flex:1,justifyContent:"center"}} onClick={()=>poner({voltear_v: !f.voltear_v})} title="Boca abajo">Voltear vertical</button>
      </div>
      <button className="rd-btn" style={{justifyContent:"center"}} onClick={()=>poner({...FX0})}>Quitar los efectos</button>
    </div>);
}
