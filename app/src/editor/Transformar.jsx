import React from "react";
import { valorEn, TRANS0, CURVAS, largo, vel } from "./modelo";
const { useState, useEffect, useRef } = React;

/* RandomEditor · TRANSFORMAR y animar (31/10, él: "que se puedan aumentar y reducir los clips y todo lo
   visual, moverlos en X e Y con líneas que ayuden, como en CapCut o Photoshop: si pasa por el centro o por
   las esquinas, un imán que lo acomoda perfecto"; "curvas en los cambios: aceleración, desaceleración o las
   dos, desde propiedades"; "aumentar o reducir la velocidad, con flujo óptico a cámara lenta").
   Unidades: x, y en píxeles del lienzo desde el centro; escala 1 = encajado (como al meterlo); rot en grados. */

export const PROPS = [["escala","Escala",0.05,5,0.01,v=>Math.round(v*100)+" %"],["x","Posición X",-2000,2000,1,v=>Math.round(v)+" px"],
  ["y","Posición Y",-3000,3000,1,v=>Math.round(v)+" px"],["rot","Giro",-180,180,0.5,v=>v.toFixed(1)+"°"],["opacidad","Opacidad",0,1,0.01,v=>Math.round(v*100)+" %"]];
export const NOMBRE_CURVA = { lineal:"Lineal (progresivo)", entrada:"Aceleración", salida:"Desaceleración", ambas:"Acelera y frena", suave:"Suave",
  fuerte:"Muy marcada", pasarse:"Se pasa y vuelve", rebote:"Rebote", elastico:"Elástico (muelle)", golpe:"De golpe" };
// las de Transformar (las que van juntas en el ◆ general)
export const PROPS_T = ["escala","x","y","rot","opacidad"];

// el CSS del vídeo en ese instante (k = píxeles de pantalla por píxel del lienzo)
export const transformCss = (c, tRel, k) =>
  `translate(${valorEn(c,"x",tRel) * k}px, ${valorEn(c,"y",tRel) * k}px) rotate(${valorEn(c,"rot",tRel)}deg) scale(${valorEn(c,"escala",tRel)})`;

// poner una propiedad: con fotogramas clave, se cambia (o se añade) el del cabezal; sin ellos, el valor fijo
export function ponerProp(c, prop, v, tRel) {
  // (17-12) con el ◆ general puesto, cambiar algo en otro instante pone ◆ a TODO Transformar ahí (no solo a lo que cambias)
  if(c.kfTodo && PROPS_T.includes(prop) && !kfEn(c, prop, tRel)) c = kfTodoEn(c, tRel);
  const kf = (c.kf || {})[prop];
  if(kf && kf.length){
    const i = kf.findIndex(x=>Math.abs(x[0] - tRel) < 0.02);
    const n = i >= 0 ? kf.map((x, j)=>j === i ? [x[0], v, x[2]] : x) : [...kf, [+tRel.toFixed(4), v, "lineal"]].sort((a,b)=>a[0]-b[0]);
    return {...c, kf:{...c.kf, [prop]:n}};
  }
  return {...c, transform:{...(c.transform || {}), [prop]:v}};
}
export const kfEn = (c, prop, tRel) => ((c.kf || {})[prop] || []).find(x=>Math.abs(x[0] - tRel) < 0.02);
export function alternarKf(c, prop, tRel) {
  const kf = (c.kf || {})[prop] || [];
  const ya = kfEn(c, prop, tRel);
  const n = ya ? kf.filter(x=>x !== ya) : [...kf, [+tRel.toFixed(4), valorEn(c, prop, tRel), "lineal"]].sort((a,b)=>a[0]-b[0]);
  // (al quitar el último, el valor que tenía se queda fijo)
  return {...c, kf:{...(c.kf || {}), [prop]:n}, ...(n.length ? {} : {transform:{...(c.transform || {}), [prop]:valorEn(c, prop, tRel)}})};
}
export const curvaKf = (c, prop, tRel, curva) => ({...c, kf:{...c.kf, [prop]:(c.kf[prop] || []).map(x=>Math.abs(x[0] - tRel) < 0.02 ? [x[0], x[1], curva] : x)}});
/* 17-12 (él: «un fotograma clave general en Transformar que lo coja todo, y en otro punto cambiarlo totalmente distinto»).
   ◆ en todas las propiedades de Transformar a la vez, con el valor que tienen ahí; el tramo que parte se queda con su curva. */
export function kfTodoEn(c, tRel) {
  const kf = {...(c.kf || {})}, t = +tRel.toFixed(4);
  PROPS_T.forEach(p=>{
    if(kfEn(c, p, tRel)) return;
    const l = (kf[p] || []).slice().sort((a,b)=>a[0]-b[0]), sig = l.find(x=>x[0] > t);
    kf[p] = [...l, [t, valorEn(c, p, tRel), (sig && sig[2]) || "lineal"]].sort((a,b)=>a[0]-b[0]);
  });
  return {...c, kf};
}
export const kfTodoAqui = (c, tRel) => PROPS_T.every(p=>kfEn(c, p, tRel));
export function alternarKfTodo(c, tRel) {
  if(!kfTodoAqui(c, tRel)) return {...kfTodoEn(c, tRel), kfTodo: true};
  let n = c; PROPS_T.forEach(p=>{ n = alternarKf(n, p, tRel); });
  const queda = PROPS_T.some(p=>((n.kf || {})[p] || []).length);
  if(!queda){ const { kfTodo, ...r } = n; return r; }
  return n;
}
// la curva de un ◆: con el general puesto, la de todas las propiedades que tienen ◆ en ese instante
export const curvaKfTodo = (c, tRel, curva) => { let n = c; PROPS_T.forEach(p=>{ if(kfEn(n, p, tRel)) n = curvaKf(n, p, tRel, curva); }); return n; };

// ---- en la previsualización: el recuadro del clip elegido (mover, escalar, girar) con guías e imán
export function Transformador({ c, tRel, W, H, k, natural, onGesto, cambiarClip }) {
  const guiaV = useRef(null), guiaH = useRef(null);
  if(!c || !natural || !natural[0]) return null;
  const s0 = Math.min(W / natural[0], H / natural[1]);
  const fw = natural[0] * s0, fh = natural[1] * s0;                      // encajado (escala 1)
  const esc = valorEn(c, "escala", tRel), x = valorEn(c, "x", tRel), y = valorEn(c, "y", tRel), rot = valorEn(c, "rot", tRel);
  const w = fw * esc, h = fh * esc, cx = W / 2 + x, cy = H / 2 + y;
  const llenar = Math.max(W / fw, H / fh);
  const umbral = 8 / k;                                                  // 8 px de pantalla
  const guias = (vs, hs) => {
    if(guiaV.current){ guiaV.current.style.display = vs.length ? "block" : "none"; if(vs.length) guiaV.current.style.left = vs[0] * k + "px"; }
    if(guiaH.current){ guiaH.current.style.display = hs.length ? "block" : "none"; if(hs.length) guiaH.current.style.top = hs[0] * k + "px"; }
  };
  const arrastrar = (e, modo) => {
    if(e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX, y0 = e.clientY, caja = e.currentTarget.closest("[data-lienzo]").getBoundingClientRect();
    const centroPant = [caja.left + cx * k, caja.top + cy * k];
    const d0 = Math.hypot(x0 - centroPant[0], y0 - centroPant[1]), a0 = Math.atan2(y0 - centroPant[1], x0 - centroPant[0]);
    let movido = false;
    const mover = ev => {
      if(!movido){ movido = true; onGesto("inicio"); }
      let n = c;
      if(modo === "mover"){
        let nx = x + (ev.clientX - x0) / k, ny = y + (ev.clientY - y0) / k;
        const vs = [], hs = [];
        // imán (Alt: sin imán): el centro al centro, y los bordes a los bordes y al centro del lienzo
        if(!ev.altKey){
          for(const [cand, ref] of [[W/2 + nx, W/2], [W/2 + nx - w/2, 0], [W/2 + nx + w/2, W], [W/2 + nx - w/2, W/2], [W/2 + nx + w/2, W/2]])
            if(Math.abs(cand - ref) < umbral){ nx += ref - cand; vs.push(ref); break; }
          for(const [cand, ref] of [[H/2 + ny, H/2], [H/2 + ny - h/2, 0], [H/2 + ny + h/2, H], [H/2 + ny - h/2, H/2], [H/2 + ny + h/2, H/2]])
            if(Math.abs(cand - ref) < umbral){ ny += ref - cand; hs.push(ref); break; }
        }
        guias(vs, hs);
        n = ponerProp(ponerProp(c, "x", Math.round(nx), tRel), "y", Math.round(ny), tRel);
      } else if(modo === "escala"){
        let ne = esc * Math.hypot(ev.clientX - centroPant[0], ev.clientY - centroPant[1]) / Math.max(1, d0);
        if(!ev.altKey) for(const ref of [1, llenar]) if(Math.abs(ne - ref) * Math.max(fw, fh) * k < 8) ne = ref;    // encajado y llenar
        n = ponerProp(c, "escala", +Math.max(0.05, ne).toFixed(4), tRel);
      } else {
        let nr = rot + (Math.atan2(ev.clientY - centroPant[1], ev.clientX - centroPant[0]) - a0) * 180 / Math.PI;
        nr = ((nr + 540) % 360) - 180;
        if(!ev.altKey) for(const ref of [-180, -90, 0, 90, 180]) if(Math.abs(nr - ref) < 4) nr = ref;
        n = ponerProp(c, "rot", +nr.toFixed(2), tRel);
      }
      cambiarClip(n, true);
    };
    const soltar = () => { window.removeEventListener("mousemove", mover); window.removeEventListener("mouseup", soltar); guias([], []); if(movido) onGesto("fin"); };
    window.addEventListener("mousemove", mover); window.addEventListener("mouseup", soltar);
  };
  const asa = (cur, st) => <div onMouseDown={e=>arrastrar(e, "escala")} style={{position:"absolute",width:12,height:12,background:"#fff",border:"1.5px solid #D4AF37",borderRadius:2,cursor:cur,...st}}/>;
  return <>
    <div ref={guiaV} style={{display:"none",position:"absolute",top:0,bottom:0,borderLeft:"1px solid #f472b6",pointerEvents:"none",zIndex:6}}/>
    <div ref={guiaH} style={{display:"none",position:"absolute",left:0,right:0,borderTop:"1px solid #f472b6",pointerEvents:"none",zIndex:6}}/>
    <div onMouseDown={e=>arrastrar(e, "mover")} onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}
      title="Arrástralo para moverlo (se pega al centro y a los bordes; Alt: sin imán) · las esquinas lo escalan · el punto de arriba lo gira"
      style={{position:"absolute",left:(cx - w/2) * k,top:(cy - h/2) * k,width:w * k,height:h * k,transform:`rotate(${rot}deg)`,
        border:"1.5px solid rgba(212,175,55,0.95)",boxSizing:"border-box",cursor:"move",zIndex:5}}>
      {asa("nwse-resize",{left:-7,top:-7})}{asa("nesw-resize",{right:-7,top:-7})}{asa("nesw-resize",{left:-7,bottom:-7})}{asa("nwse-resize",{right:-7,bottom:-7})}
      <div onMouseDown={e=>arrastrar(e, "girar")} title="Girar" style={{position:"absolute",left:"50%",top:-28,width:12,height:12,marginLeft:-6,borderRadius:"50%",background:"#D4AF37",cursor:"grab"}}/>
    </div>
  </>;
}

/* 17-12 (él: «que pueda meter a mano la escala, la posición, el giro y la opacidad, con una flechita al lado y una ruedita
   como en DaVinci para moverlo con más precisión»). El valor se escribe (Intro o al salir), ▲▼ suben y bajan un paso
   (Mayús: ×10, Alt: ×0,1), la rueda del ratón encima también, y la RUEDITA se arrastra a los lados: un paso cada 6 px. */
const UNIDAD = { escala:[100,"%",0,1], x:[1,"px",0,1], y:[1,"px",0,1], rot:[1,"°",1,0.5], opacidad:[100,"%",0,1] };
export function CampoNum({ pr, v, a, b, alGesto, poner }) {
  const [mult, ud, dec, paso] = UNIDAD[pr] || [1, "", 2, 0.01];
  const [txt, setTxt] = useState(null);
  const vis = +(v * mult).toFixed(dec);
  const fijar = x => { const n = Math.max(a, Math.min(b, x / mult)); poner(+n.toFixed(6)); };
  const factor = e => e.shiftKey ? 10 : e.altKey ? 0.1 : 1;
  const confirmar = () => { if(txt == null) return; const n = parseFloat(String(txt).replace(",", ".")); setTxt(null); if(isFinite(n)) fijar(n); };
  const rueda = useRef(null);
  const arrastrarRueda = e => {
    if(e.button !== 0) return;
    e.preventDefault();
    const x0 = e.clientX, base = vis, el = rueda.current;
    alGesto("inicio");
    const mover = ev => { const d = ev.clientX - x0, k = ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1;
      if(el) el.style.backgroundPosition = d + "px 0";
      fijar(+(base + Math.round(d / 6) * paso * k).toFixed(dec + 1)); };
    const soltar = () => { window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); if(el) el.style.backgroundPosition = "0 0"; alGesto("fin"); };
    window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar);
  };
  const flecha = (dir, e) => fijar(+(vis + dir * paso * factor(e)).toFixed(dec + 1));
  return (
    <span style={{display:"flex",alignItems:"center",gap:3}}>
      <span ref={rueda} onPointerDown={arrastrarRueda} title="Arrastra a los lados para afinar (Mayús: más rápido, Alt: más fino)"
        style={{width:34,height:16,borderRadius:4,cursor:"ew-resize",border:"1px solid #333",touchAction:"none",
          background:"repeating-linear-gradient(90deg, #555 0 1px, #1a1a1a 1px 5px)"}}/>
      <input value={txt != null ? txt : String(vis).replace(".", ",")} onChange={e=>setTxt(e.target.value)} onFocus={e=>{ setTxt(String(vis).replace(".", ",")); e.target.select(); }}
        onBlur={confirmar} onKeyDown={e=>{ e.stopPropagation(); if(e.key==="Enter"){ confirmar(); e.target.blur(); } else if(e.key==="Escape"){ setTxt(null); e.target.blur(); }
          else if(e.key==="ArrowUp" || e.key==="ArrowDown"){ e.preventDefault(); setTxt(null); flecha(e.key==="ArrowUp" ? 1 : -1, e); } }}
        onWheel={e=>{ if(document.activeElement !== e.currentTarget) return; e.preventDefault(); flecha(e.deltaY < 0 ? 1 : -1, e); }}
        className="rd-input" style={{width:52,padding:"1px 4px",fontSize:11.5,textAlign:"right"}} title="Escríbelo y pulsa Intro (↑↓ para subir y bajar)"/>
      <span style={{fontSize:10.5,color:"#888",width:14}}>{ud}</span>
      <span style={{display:"flex",flexDirection:"column"}}>
        <button onClick={e=>flecha(1, e)} className="rd-ico" style={{width:16,height:9,fontSize:7,lineHeight:1}} title="Subir (Mayús: ×10, Alt: ×0,1)">▲</button>
        <button onClick={e=>flecha(-1, e)} className="rd-ico" style={{width:16,height:9,fontSize:7,lineHeight:1}} title="Bajar (Mayús: ×10, Alt: ×0,1)">▼</button>
      </span>
    </span>);
}

// ---- en propiedades: transformar (con fotogramas clave y curvas) y la velocidad
export function PanelTransformar({ c, reloj, alGesto, cambiarClip, ir, onRastrear, rastreando, onCara, haciendoCara, orden, sinEntrada }) {
  const [t, setT] = useState(reloj.t);
  // (8/11, fallo: tras moverse rápido, el ◆ se ponía en el instante de antes) + el último instante siempre llega
  useEffect(()=>{ let ult = 0, tm = 0; const q = reloj.oir(x=>{ const a = performance.now(); clearTimeout(tm); if(a - ult > 90){ ult = a; setT(x); } else tm = setTimeout(()=>setT(reloj.t), 100); }); return ()=>{ clearTimeout(tm); q && q(); }; },[reloj]);
  const tRel = Math.max(0, Math.min(largo(c), t - c.en));
  const dentro = t >= c.en && t <= c.en + largo(c);
  const fila = { display:"flex", alignItems:"center", justifyContent:"space-between", gap:6 };
  const kfs = Object.entries(c.kf || {}).flatMap(([pr, l])=>(l || []).map(x=>x[0])).sort((a,b)=>a-b);
  const saltoKf = dir => { const xs = [...new Set(kfs.map(x=>+x.toFixed(3)))]; const d = dir > 0 ? xs.find(x=>x > tRel + 0.01) : [...xs].reverse().find(x=>x < tRel - 0.01); if(d != null) ir(c.en + d); };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:9}}>
      <div style={{...fila,fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}>
        <span style={{display:"flex",alignItems:"center",gap:6}}>
          <button onClick={()=>cambiarClip(alternarKfTodo(c, tRel))} disabled={!dentro} className="rd-ico"
            style={{width:20,height:20,fontSize:13,color:kfTodoAqui(c, tRel) ? "var(--gold)" : c.kfTodo ? "#bbb" : "#555"}}
            title={kfTodoAqui(c, tRel) ? "Quitar el fotograma clave de todo Transformar en el cabezal"
              : "Fotograma clave de TODO Transformar en el cabezal (escala, posición, giro y opacidad). Luego mueve el cabezal y cambia lo que quieras: se pone otro ◆ de todo ahí"}>{kfTodoAqui(c, tRel) ? "◆" : "◇"}</button>
          TRANSFORMAR{!dentro ? " · pon el cabezal sobre el clip" : ""}</span>
        <span style={{display:"flex",gap:4}}>
          <button onClick={()=>saltoKf(-1)} className="rd-ico" style={{width:22,height:20}} title="Fotograma clave anterior">‹◆</button>
          <button onClick={()=>saltoKf(1)} className="rd-ico" style={{width:22,height:20}} title="Fotograma clave siguiente">◆›</button>
        </span>
      </div>
      {(()=>{ const k0 = kfTodoAqui(c, tRel) && (c.kf.escala || []).slice().sort((a,b)=>a[0]-b[0]).findIndex(x=>Math.abs(x[0] - tRel) < 0.02) > 0 && kfEn(c, "escala", tRel);
        return k0 ? <label style={{...fila,fontSize:11.5,color:"#ddd",background:"#141414",border:"1px solid #2a2a2a",borderRadius:5,padding:"4px 6px"}}>Animación hasta este ◆ (todo)
          <select value={k0[2] || "lineal"} onChange={e=>cambiarClip(curvaKfTodo(c, tRel, e.target.value))} className="rd-input" style={{padding:"2px 6px",fontSize:11}}>
            {Object.keys(CURVAS).map(x=><option key={x} value={x}>{NOMBRE_CURVA[x]}</option>)}</select></label> : null; })()}
      {(orden ? orden.map(k=>PROPS.find(x=>x[0]===k)) : PROPS).map(([pr, n, a, b, st, fmt])=>{
        const v = valorEn(c, pr, tRel), k = kfEn(c, pr, tRel), hay = ((c.kf || {})[pr] || []).length > 0;
        return (
          <div key={pr} style={{display:"flex",flexDirection:"column",gap:3}}>
            <span style={{...fila,fontSize:12}}>
              <span style={{display:"flex",alignItems:"center",gap:6}}>
                <button onClick={()=>cambiarClip(alternarKf(c, pr, tRel))} disabled={!dentro} className="rd-ico" style={{width:20,height:20,color:k ? "var(--gold)" : hay ? "#bbb" : "#555",fontSize:13}}
                  title={k ? "Quitar el fotograma clave del cabezal" : "Fotograma clave en el cabezal (luego mueve el cabezal y cambia el valor: se anima)"}>{k ? "◆" : "◇"}</button>
                {n}
              </span>
              <CampoNum pr={pr} v={v} a={a} b={b} alGesto={alGesto} poner={x=>cambiarClip(ponerProp(c, pr, x, tRel))}/>
            </span>
            <input type="range" min={a} max={b} step={st} value={v} onPointerDown={()=>alGesto("inicio")} onPointerUp={()=>alGesto("fin")}
              onChange={e=>cambiarClip(ponerProp(c, pr, Number(e.target.value), tRel), true)} onDoubleClick={()=>cambiarClip(ponerProp(c, pr, TRANS0[pr], tRel))}/>
            {k && !c.kfTodo && (c.kf[pr] || []).indexOf(k) > 0 && <label style={{...fila,fontSize:11,color:"#aaa"}}>Curva hasta aquí
              <select value={k[2] || "lineal"} onChange={e=>cambiarClip(c.kfTodo ? curvaKfTodo(c, tRel, e.target.value) : curvaKf(c, pr, tRel, e.target.value))} className="rd-input" style={{padding:"2px 6px",fontSize:11}}>
                {Object.keys(CURVAS).map(x=><option key={x} value={x}>{NOMBRE_CURVA[x]}</option>)}</select></label>}
          </div>);
      })}
      <Curvas c={c} tRel={tRel} alGesto={alGesto} cambiarClip={cambiarClip}/>
      {!sinEntrada && <EntradaClip c={c} cambiarClip={cambiarClip}/>}
      {onCara && <SeguirCara onCara={onCara} haciendo={haciendoCara}/>}
      {onRastrear && <button onClick={onRastrear} disabled={rastreando} className="rd-btn" style={{justifyContent:"center"}}
        title="Pon el centro de este clip encima de lo que quieres seguir (al principio del clip) y pulsa: se moverá con ello">{rastreando ? "Siguiendo…" : "Seguir lo de debajo (rastreo)"}</button>}
      <div style={{display:"flex",gap:6}}>
        <button onClick={()=>cambiarClip({...c, transform:{...TRANS0}, kf:{}})} className="rd-btn" style={{flex:1,justifyContent:"center"}}>Restablecer</button>
      </div>
    </div>);
}

/* 8/11 (él, al corregir «Viernes Ventas»: «añadir una opción para seguir la cara y colocarla siempre en el punto que
   el usuario elija»). Se elige DÓNDE quedan los ojos (en % del lienzo; por defecto, a un tercio: así los subtítulos
   centrados se ven perfectos), si la cara se SIGUE (fotogramas clave de posición) o se deja un encuadre FIJO, y la
   ampliación (la justa para que no asome borde, o la que él diga). Lo calcula RandomEditor.seguirCara. */
/* 15/11 (él, con «Paciencia»: «no entiendo por qué da un efecto de desenfoque y no sé cómo quitarlo; me gustaría que
   los efectos también se pudieran modificar dentro de las propiedades»). El efecto con que ENTRA el clip (lo pone el
   montaje de Carental: el «golpe» con estela vertical) se ve y se cambia aquí; el salto de zoom que lo acompaña son
   fotogramas clave de escala e Y (en las curvas), y también se pueden quitar de una vez. */
const ENTRADAS = [["", "Ninguno"], ["golpe", "Golpe con estela"], ["desenfoque", "Desenfoque"]];
function EntradaClip({ c, cambiarClip }) {
  const e = c.entrada || {}, tipo = e.tipo || "";
  const salto = ((c.kf || {}).escala || []).length > 1;
  const poner = n => { const x = {...c}; if(n.tipo === "") delete x.entrada; else x.entrada = {...e, dur:e.dur || 0.12, ...n}; cambiarClip(x); };
  const quitarSalto = () => { const kf = {...(c.kf || {})}; delete kf.escala; delete kf.y; cambiarClip({...c, kf}); };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:6,border:"1px solid #2a2a2a",borderRadius:7,padding:7}}>
      <b style={{fontSize:11,color:"#bbb"}}>EFECTO DE ENTRADA</b>
      <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
        {ENTRADAS.map(([k, n])=><button key={k} className={"rd-chip" + (tipo === k ? " on" : "")} onClick={()=>poner({tipo:k})}>{n}</button>)}
      </div>
      {tipo && <label style={{display:"flex",alignItems:"center",gap:6,fontSize:11.5,color:"#aaa"}}>Dura
        <input type="range" min={0.04} max={0.6} step={0.01} value={e.dur || 0.12} onChange={ev=>poner({dur:+ev.target.value})} style={{flex:1}}/>
        {Math.round((e.dur || 0.12) * 1000)} ms</label>}
      {salto && <button onClick={quitarSalto} className="rd-btn" style={{justifyContent:"center"}} title="Los fotogramas clave de escala e Y del principio (el «golpe» de zoom)">Quitar también el salto de zoom</button>}
      {!tipo && !salto && <span style={{fontSize:10.5,color:"#777"}}>Este clip entra sin efecto.</span>}
    </div>);
}

const lsLeer = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch(e){ return d; } };
const lsPoner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
const PUNTOS_CARA = [["Ojos a un tercio", 50, 31], ["Centro", 50, 50], ["Más arriba", 50, 24]];
function SeguirCara({ onCara, haciendo }) {
  const [o, setO] = useState(()=>lsLeer("red_cara", { x:50, y:31, modo:"seguir", auto:true, escala:120 }));
  const poner = n => { const v = {...o, ...n}; setO(v); lsPoner("red_cara", v); };
  const num = { width:46, background:"#111", border:"1px solid #333", borderRadius:5, color:"#eee", padding:"2px 4px", fontSize:11.5 };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:6,border:"1px solid #2a2a2a",borderRadius:7,padding:7}}>
      <b style={{fontSize:11,color:"#bbb"}}>LA CARA</b>
      <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
        {PUNTOS_CARA.map(([n, x, y])=><button key={n} className={"rd-chip" + (o.x === x && o.y === y ? " on" : "")} onClick={()=>poner({x, y})}>{n}</button>)}
      </div>
      <div style={{display:"flex",gap:8,alignItems:"center",fontSize:11.5,color:"#aaa"}}>
        <span title="Dónde quedan los ojos: % del ancho desde la izquierda">X <input type="number" min={0} max={100} value={o.x} onChange={e=>poner({x:Math.max(0, Math.min(100, +e.target.value || 0))})} onKeyDown={e=>e.stopPropagation()} style={num}/> %</span>
        <span title="Dónde quedan los ojos: % del alto desde arriba">Y <input type="number" min={0} max={100} value={o.y} onChange={e=>poner({y:Math.max(0, Math.min(100, +e.target.value || 0))})} onKeyDown={e=>e.stopPropagation()} style={num}/> %</span>
      </div>
      <div style={{display:"flex",gap:4}}>
        <button className={"rd-chip" + (o.modo === "seguir" ? " on" : "")} onClick={()=>poner({modo:"seguir"})} title="La cara se queda en su sitio aunque se mueva (fotogramas clave de posición)">Seguirla</button>
        <button className={"rd-chip" + (o.modo === "fijo" ? " on" : "")} onClick={()=>poner({modo:"fijo"})} title="Un solo encuadre para todo el clip (como haces tú en Carental)">Encuadre fijo</button>
      </div>
      <label style={{display:"flex",alignItems:"center",gap:6,fontSize:11.5,color:"#aaa"}}>
        <input type="checkbox" checked={o.auto} onChange={e=>poner({auto:e.target.checked})}/> Ampliación justa (sin bordes)
        {!o.auto && <><input type="number" min={100} max={300} value={o.escala} onChange={e=>poner({escala:Math.max(100, Math.min(300, +e.target.value || 100))})} onKeyDown={e=>e.stopPropagation()} style={num}/> %</>}
      </label>
      <button onClick={()=>onCara({ px:o.x / 100, py:o.y / 100, modo:o.modo, escala:o.auto ? null : o.escala / 100 })} disabled={haciendo} className="rd-btn primario" style={{justifyContent:"center"}}>
        {haciendo ? "Buscando la cara…" : o.modo === "seguir" ? "Seguir la cara" : "Encuadrar la cara"}</button>
    </div>);
}

/* 8/11 (fase 3, el editor de gráficas de After Effects/DaVinci): la CURVA de cada propiedad animada a lo largo del clip.
   Cada ◆ se arrastra: a los lados cambia CUÁNDO, arriba y abajo cambia el VALOR; doble clic lo quita. La forma de cada
   tramo (lineal, acelera, frena, las dos) se elige debajo de su deslizador. */
function Curvas({ c, tRel, alGesto, cambiarClip }) {
  const animadas = PROPS.filter(([pr])=>((c.kf || {})[pr] || []).length > 1);
  const [prSel, setPrSel] = useState(null);
  const caja = useRef(null);
  if(!animadas.length) return null;
  const fila = animadas.find(x=>x[0]===prSel) || animadas[0], [pr, n, a0, b0, , fmt] = fila;
  const lista = (c.kf[pr] || []).slice().sort((x, y)=>x[0]-y[0]), L = Math.max(0.05, largo(c));
  const vals = lista.map(x=>x[1]), lo = Math.min(a0, ...vals), hi = Math.max(b0, ...vals);
  const W = 220, H = 110, P = 8;
  const X = t => P + t / L * (W - 2 * P), Y = v => H - P - (v - lo) / Math.max(1e-6, hi - lo) * (H - 2 * P);
  const puntos = Array.from({length:81}, (_, i)=>{ const t = i / 80 * L; return `${X(t).toFixed(1)},${Y(valorEn(c, pr, t)).toFixed(1)}`; }).join(" ");
  const arrastrar = (e, i) => {
    e.preventDefault(); e.stopPropagation();
    const r = caja.current.getBoundingClientRect(), k = W / r.width;
    alGesto("inicio");
    const mover = ev => {
      const x = (ev.clientX - r.left) * k, y = (ev.clientY - r.top) * k;
      const tMin = i > 0 ? lista[i - 1][0] + 0.01 : 0, tMax = i < lista.length - 1 ? lista[i + 1][0] - 0.01 : L;
      const t = +Math.max(tMin, Math.min(tMax, (x - P) / (W - 2 * P) * L)).toFixed(4);
      const v = +Math.max(lo, Math.min(hi, lo + (H - P - y) / (H - 2 * P) * (hi - lo))).toFixed(4);
      const nl = lista.map((q, j)=>j === i ? [t, v, q[2]] : q);
      cambiarClip({...c, kf:{...c.kf, [pr]: nl}}, true);
    };
    const soltar = () => { window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); alGesto("fin"); };
    window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar);
  };
  return <div style={{display:"flex",flexDirection:"column",gap:5,borderTop:"1px solid #222",paddingTop:8}}>
    <span style={{display:"flex",justifyContent:"space-between",alignItems:"center",fontSize:12}}><b>Curva</b>
      <span style={{display:"flex",gap:3}}>{animadas.map(([p2, n2])=><button key={p2} className={"rd-chip"+(p2===pr ? " on" : "")} onClick={()=>setPrSel(p2)}>{n2}</button>)}</span></span>
    <svg ref={caja} viewBox={`0 0 ${W} ${H}`} style={{width:"100%",background:"#0b0b0b",border:"1px solid #222",borderRadius:5,touchAction:"none"}}>
      <line x1={X(Math.min(L, tRel))} x2={X(Math.min(L, tRel))} y1={0} y2={H} stroke="rgba(255,255,255,0.35)"/>
      <polyline points={puntos} fill="none" stroke="#D4AF37" strokeWidth="1.6"/>
      {lista.map((q, i)=><g key={i}>
        <circle cx={X(q[0])} cy={Y(q[1])} r="5" fill="#111" stroke="#D4AF37" strokeWidth="2" style={{cursor:"move"}}
          onPointerDown={e=>arrastrar(e, i)} onDoubleClick={()=>lista.length > 1 && cambiarClip({...c, kf:{...c.kf, [pr]: lista.filter((x, j)=>j !== i)}})}>
          <title>{`${q[0].toFixed(2)} s · ${fmt(q[1])} (arrastra; doble clic: quitar)`}</title></circle></g>)}
    </svg>
    <span style={{fontSize:10.5,color:"#888"}}>{n}: arrastra los ◆ (a los lados = cuándo; arriba/abajo = valor)</span>
    {/* 17-12: el tipo de animación de cada tramo, aquí mismo (con el ◆ general, para todo Transformar a la vez) */}
    {lista.slice(1).map((q, j)=>{ const ahi = tRel >= lista[j][0] - 1e-6 && tRel <= q[0] + 1e-6;
      return <label key={j} style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,fontSize:11,color:ahi ? "#eee" : "#999"}}>
        <span>Tramo {j + 1} <span style={{color:"#666"}}>{lista[j][0].toFixed(2)}→{q[0].toFixed(2)} s</span></span>
        <select value={q[2] || "lineal"} className="rd-input" style={{padding:"2px 6px",fontSize:11,borderColor:ahi ? "var(--gold)" : undefined}}
          onChange={e=>cambiarClip(c.kfTodo ? curvaKfTodo(c, q[0], e.target.value) : curvaKf(c, pr, q[0], e.target.value))}>
          {Object.keys(CURVAS).map(x=><option key={x} value={x}>{NOMBRE_CURVA[x]}</option>)}</select></label>; })}
  </div>;
}

export function PanelVelocidad({ c, alGesto, cambiarClip }) {
  const v = vel(c), fila = { display:"flex", alignItems:"center", justifyContent:"space-between", gap:6 };
  // deslizador logarítmico: 0,1x … 1x … 10x
  const aPos = x => Math.log10(x), dePos = p => +Math.pow(10, p).toFixed(2);
  return (
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}>VELOCIDAD</div>
      <span style={{...fila,fontSize:12}}>Velocidad<span style={{color:"#999"}}>{v.toFixed(2)}x · dura {largo(c).toFixed(2)} s</span></span>
      <input type="range" min={-1} max={1} step={0.005} value={aPos(v)} onPointerDown={()=>alGesto("inicio")} onPointerUp={()=>alGesto("fin")}
        onChange={e=>{ let x = dePos(Number(e.target.value)); if(Math.abs(x - 1) < 0.04) x = 1; cambiarClip({...c, velocidad:x}, true); }} onDoubleClick={()=>cambiarClip({...c, velocidad:1})}/>
      <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
        {[0.25, 0.5, 1, 1.5, 2, 3].map(x=><button key={x} onClick={()=>cambiarClip({...c, velocidad:x})} className={"rd-chip"+(Math.abs(v - x) < 0.01 ? " on" : "")}>{x}x</button>)}
      </div>
      <label style={{...fila,fontSize:12,cursor:"pointer"}}><span>Cambiar el tono con la velocidad<div style={{fontSize:10.5,color:"#888"}}>Como en CapCut: más rápido, más agudo</div></span>
        <input type="checkbox" checked={!!c.tono} onChange={e=>cambiarClip({...c, tono:e.target.checked})}/></label>
      <label style={{...fila,fontSize:12,cursor:"pointer",opacity:v < 1 ? 1 : 0.45}}><span>Flujo óptico (cámara lenta suave)<div style={{fontSize:10.5,color:"#888"}}>Inventa los fotogramas que faltan al exportar (tarda más)</div></span>
        <input type="checkbox" checked={!!c.flujo} disabled={v >= 1} onChange={e=>cambiarClip({...c, flujo:e.target.checked})}/></label>
    </div>);
}
