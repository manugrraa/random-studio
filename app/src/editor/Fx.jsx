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
/* 17-12 (él: «los efectos también hay que poder animarlos: más ruido, menos ruido, más velocidad… un temblor de pantalla
   que vaya de menos a más, y el color también, para el típico efecto de Triggered»): TEMBLOR y COLOR, todos con ◆ */
const GRUPOS = [
  ["TEMBLOR", [["temblor", "Intensidad", 0, 100, 1, "%", "Cuánto tiembla (100 = un 5 % de la pantalla)"],
               ["temblor_vel", "Velocidad", 1, 40, 0.5, "Hz", "Cuántas sacudidas por segundo"]]],
  ["COLOR", [["brillo", "Brillo", -100, 100, 1, "", "Más claro o más oscuro"], ["contraste", "Contraste", -100, 100, 1, "", "Más o menos contraste"],
             ["saturacion", "Saturación", -100, 200, 1, "", "−100 = blanco y negro"], ["tinte", "Tinte", 0, 100, 1, "%", "Tiñe la imagen de un color (100 = todo de ese color)"]]],
  ["IMAGEN", DESLIZ],
];
const RAPIDOS = [["Desenfoque suave", { desenfoque: 6 }], ["Desenfoque fuerte", { desenfoque: 20 }], ["Muy borroso", { desenfoque: 45 }]];
/* los EFECTOS HECHOS: (L = lo que dura el clip, t = el cabezal dentro del clip) → { fx, kf } que se ponen encima de lo que
   hubiera de esas mismas cosas (lo demás no se toca). «En el cabezal» = empiezan donde está el cabezal. */
const golpe = (t, L, v, dur) => { const f = 1 / 60, pts = t > 2 * f ? [[0, 0], [+(t - f).toFixed(4), 0], [+t.toFixed(4), v, "golpe"]] : [[0, v]];
  return [...pts, [+Math.min(L, t + dur).toFixed(4), 0, "salida"]]; };
const HECHOS = [
  ["Triggered", "Cada vez más rojo y temblando más (de normal a todo)", (L)=>({ fx:{ temblor_vel:18, tinte_color:"#ff1e1e" },
    kf:{ fx_temblor:[[0, 8], [L, 80, "entrada"]], fx_tinte:[[0, 0], [L, 75]], fx_contraste:[[0, 0], [L, 35]], fx_saturacion:[[0, 0], [L, 60]] } })],
  ["Impacto", "Sacudida fuerte en el cabezal que se calma en 0,4 s", (L, t)=>({ fx:{ temblor_vel:24 }, kf:{ fx_temblor: golpe(t, L, 90, 0.4) } })],
  ["Temblor suave", "Tiembla un poco todo el clip", ()=>({ fx:{ temblor:14, temblor_vel:7 }, kf:{ fx_temblor:null } })],
  ["Terremoto", "De nada a temblar al máximo en 0,6 s", (L)=>({ fx:{ temblor_vel:22 }, kf:{ fx_temblor:[[0, 0], [Math.min(L, 0.6), 100, "salida"], [L, 100]] } })],
  ["Flash", "Destello blanco en el cabezal", (L, t)=>({ kf:{ fx_brillo: golpe(t, L, 90, 0.35) } })],
  ["Rabia roja", "Se va tiñendo de rojo", (L)=>({ fx:{ tinte_color:"#ff1e1e" }, kf:{ fx_tinte:[[0, 0], [L, 65]] } })],
  ["A blanco y negro", "Pierde el color poco a poco", (L)=>({ kf:{ fx_saturacion:[[0, 0], [L, -100]] } })],
  ["Pelea", "Contraste y saturación a tope con temblor", ()=>({ fx:{ contraste:30, saturacion:50, temblor:20, temblor_vel:14 }, kf:{ fx_temblor:null, fx_contraste:null, fx_saturacion:null } })],
];

export function PanelFx({ c, alGesto, cambiarClip, reloj }) {
  const [t, setT] = useState(reloj ? reloj.t : 0);
  useEffect(()=>{ if(!reloj) return; let ult = 0, tm = 0; const q = reloj.oir(x=>{ const a = performance.now(); clearTimeout(tm); if(a - ult > 90){ ult = a; setT(x); } else tm = setTimeout(()=>setT(reloj.t), 100); }); return ()=>{ clearTimeout(tm); q && q(); }; },[reloj]);
  const L = largo(c), tRel = Math.max(0, Math.min(L, t - c.en)), dentro = t >= c.en && t <= c.en + L;
  const f = {...FX0, ...(c.fx || {})};
  const kfDe = k => ((c.kf || {})["fx_" + k] || []);
  const valor = k => kfDe(k).length ? valorEn(c, "fx_" + k, tRel) : (f[k] ?? 0);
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
  const hecho = fn => { const r = fn(L, tRel), x = {...c, kf: {...(c.kf || {})}, fx: {...(c.fx || {}), ...(r.fx || {})}};
    for(const [k, v] of Object.entries(r.kf || {})){ if(v) x.kf[k] = v.map(p=>[+p[0].toFixed(4), p[1], p[2] || "lineal"]); else delete x.kf[k]; }
    // (lo que ahora va con puntos deja de tener valor fijo)
    for(const k of Object.keys(r.kf || {})) if(r.kf[k] && !(r.fx || {})[k.slice(3)]) delete x.fx[k.slice(3)];
    const limpio = Object.fromEntries(Object.entries(x.fx).filter(([k, v])=>v && v !== FX0[k]));
    if(Object.keys(limpio).length) x.fx = limpio; else delete x.fx;
    cambiarClip(x); };
  const quitarTodo = () => { const kf = {...(c.kf || {})}; Object.keys(kf).forEach(k=>k.startsWith("fx_") && delete kf[k]); const x = {...c, kf}; delete x.fx; cambiarClip(x); };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:9}}>
      <div style={{...fila,fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}><span>EFECTOS DEL CLIP{!dentro ? " · pon el cabezal sobre el clip" : ""}</span></div>
      <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>Se quedan en el clip entero. Para animarlos, ◆ pone un punto en el cabezal: mueve el cabezal, cambia el valor y se anima entre los puntos. Para ponerlos en varios: «Copiar atributos» › «Efectos».</div>
      {c.enlace && <div style={{fontSize:10.5,color:"#9a8a4a"}}>Va también en su clip enlazado (para que tiemble toda la pantalla, cámara incluida).</div>}
      <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4,marginTop:2}}>EFECTOS HECHOS</div>
      <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
        {HECHOS.map(([n, ayuda, fn])=><button key={n} className="rd-chip" title={ayuda} onClick={()=>hecho(fn)} disabled={!dentro && /cabezal/.test(ayuda)}>{n}</button>)}
        {RAPIDOS.map(([n, p])=><button key={n} className={"rd-chip" + (valor("desenfoque") === p.desenfoque ? " on" : "")} onClick={()=>poner(p)}>{n}</button>)}
      </div>
      {GRUPOS.map(([g, lista])=><React.Fragment key={g}>
      <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4,marginTop:4,borderTop:"1px solid #222",paddingTop:7}}>{g}</div>
      {lista.map(([k, n, a, b, st, ud, ayuda])=>{ const v = valor(k), p = enPunto(k), hay = kfDe(k).length > 0;
        return <div key={k} style={{display:"flex",flexDirection:"column",gap:3}} title={ayuda}>
          <span style={{...fila,fontSize:12}}>
            <span style={{display:"flex",alignItems:"center",gap:6}}>
              <button onClick={()=>alternar(k)} disabled={!dentro} className="rd-ico" style={{width:20,height:20,color:p ? "var(--gold)" : hay ? "#bbb" : "#555",fontSize:13}}
                title={p ? "Quitar el punto del cabezal" : "Punto en el cabezal: luego mueve el cabezal y cambia el valor, y se anima"}>{p ? "◆" : "◇"}</button>{n}
              {k === "tinte" && <input type="color" value={f.tinte_color || FX0.tinte_color} onChange={e=>poner({tinte_color: e.target.value})} title="El color del tinte"
                style={{width:22,height:18,padding:0,border:"1px solid #333",borderRadius:3,background:"none",cursor:"pointer"}}/>}</span>
            <span style={{display:"inline-flex",alignItems:"center",gap:4}}><Num v={v} dec={k === "desenfoque" || k === "temblor_vel" ? 1 : 0} paso={st} min={a} max={b * 4} ancho={58} onCambiar={x=>poner({[k]: x})}/>
              <span style={{color:"#777",fontSize:10.5,width:16}}>{ud}</span></span></span>
          <input type="range" min={a} max={b} step={st} value={Math.min(b, v)} onPointerDown={()=>alGesto("inicio")} onPointerUp={()=>alGesto("fin")}
            onChange={ev=>poner({[k]: Number(ev.target.value)}, true)} onDoubleClick={()=>poner({[k]: FX0[k] || 0})}/>
          {p && kfDe(k).indexOf(p) > 0 && <label style={{...fila,fontSize:11,color:"#aaa"}}>Curva hasta aquí
            <select value={p[2] || "lineal"} onChange={e=>curva(k, e.target.value)} className="rd-input" style={{padding:"2px 6px",fontSize:11}}>
              {Object.keys(CURVAS).map(x=><option key={x} value={x}>{NOMBRE_CURVA[x]}</option>)}</select></label>}
          {hay && <span style={{fontSize:10.5,color:"#9a8a4a"}}>◆ {kfDe(k).length} punto{kfDe(k).length > 1 ? "s" : ""}: la barra cambia el valor en el cabezal</span>}
        </div>; })}
      </React.Fragment>)}
      <div style={{display:"flex",gap:6}}>
        <button className={"rd-btn" + (f.voltear_h ? " on" : "")} style={{flex:1,justifyContent:"center"}} onClick={()=>poner({voltear_h: !f.voltear_h})} title="Como en un espejo (izquierda ↔ derecha)">Voltear horizontal</button>
        <button className={"rd-btn" + (f.voltear_v ? " on" : "")} style={{flex:1,justifyContent:"center"}} onClick={()=>poner({voltear_v: !f.voltear_v})} title="Boca abajo">Voltear vertical</button>
      </div>
      <button className="rd-btn" style={{justifyContent:"center"}} onClick={quitarTodo}>Quitar los efectos</button>
    </div>);
}
