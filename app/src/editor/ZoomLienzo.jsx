import React from "react";
import { I } from "./iconos";
const { useEffect, useRef, useSyncExternalStore } = React;

/* RandomEditor · zoom del LIENZO (29-12, él: «en el canvas, donde ves el vídeo editándose, me gustaría poder hacer zoom y
   moverlo para poner el título perfecto… y un botón para restablecer el tamaño normal»). Solo cambia cómo se ve en el
   editor: ni el proyecto ni la exportación.
   El lienzo crece DE VERDAD (su caja mide z veces más), no se estira con CSS: así Vista recalcula su escala sola (`k`,
   `esc`), los textos y las asas salen nítidos, y arrastrar y el imán van más finos cuanto más cerca.
   El estado vive fuera de React para no repintar el editor entero en cada paso de la rueda. */
const NORMAL = { z:1, x:0, y:0 }, MIN = 0.25, MAX = 8;
let estado = NORMAL;
const oyentes = new Set();
const poner = n => { estado = n; oyentes.forEach(f=>f()); };
const oir = f => { oyentes.add(f); return ()=>oyentes.delete(f); };
export const useZoomLienzo = () => useSyncExternalStore(oir, ()=>estado);
export const restablecerLienzo = () => poner(NORMAL);

let zonaEl = null;                 // el hueco del visor (el que recorta)
// el centro del visor cae siempre dentro del lienzo: no se puede perder de vista
const sujetar = (n, zAhora) => {
  const li = zonaEl && zonaEl.querySelector("[data-lienzo]"); if(!li) return n;
  const f = n.z / zAhora / 2, mx = li.clientWidth * f, my = li.clientHeight * f;
  return { z:n.z, x:Math.round(Math.max(-mx, Math.min(mx, n.x))), y:Math.round(Math.max(-my, Math.min(my, n.y))) };
};
// acercar/alejar dejando quieto el punto (px, py), medido desde el centro del visor
const acercar = (factor, px = 0, py = 0) => {
  const a = estado; let z = Math.max(MIN, Math.min(MAX, a.z * factor));
  if(Math.abs(z - 1) < 0.04) z = 1;
  if(z === a.z) return;
  if(z <= 1){ poner({ z, x:0, y:0 }); return; }        // al tamaño normal o menos, centrado
  const r = z / a.z;
  poner(sujetar({ z, x: px - (px - a.x) * r, y: py - (py - a.y) * r }, a.z));
};
const mover = (x, y) => poner(sujetar({ z:estado.z, x, y }, estado.z));

export function ZonaLienzo({ children, onClick, onDoubleClick }) {
  const zona = useRef(null), arrastrado = useRef(false), s = useZoomLienzo();
  useEffect(()=>{
    const el = zona.current; zonaEl = el;
    const rueda = e => {
      if(e.ctrlKey || e.metaKey || e.altKey){
        e.preventDefault();
        const r = el.getBoundingClientRect(), d = e.deltaY * (e.deltaMode ? 33 : 1);
        // (un paso de la rueda, ×1,2; el pellizco del panel táctil llega en pasos pequeños)
        acercar(Math.exp(-d * (Math.abs(d) < 40 ? 0.01 : 0.0018)), e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
      } else if(estado.z > 1){
        e.preventDefault();
        const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX, dy = e.shiftKey && !e.deltaX ? 0 : e.deltaY;
        mover(estado.x - dx * 0.6, estado.y - dy * 0.6);
      }
    };
    el.addEventListener("wheel", rueda, { passive:false });
    return ()=>{ el.removeEventListener("wheel", rueda); if(zonaEl === el) zonaEl = null; };
  },[]);
  const coger = e => {
    const x0 = e.clientX, y0 = e.clientY, a = estado;
    arrastrado.current = false;
    const mv = ev => {
      if(!arrastrado.current && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 4) return;
      arrastrado.current = true; el.style.cursor = "grabbing";
      mover(a.x + ev.clientX - x0, a.y + ev.clientY - y0);
    };
    const el = zona.current;
    const fin = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", fin); el.style.cursor = estado.z > 1 ? "grab" : "pointer"; };
    window.addEventListener("mousemove", mv); window.addEventListener("mouseup", fin);
  };
  return (
    <div ref={zona} data-zona-lienzo
      // (contains: a pantalla completa el vídeo va en un portal y sus clics también llegan aquí; ahí no hay zoom)
      // la rueda pulsada mueve siempre, también encima de un texto o de un clip elegido
      onMouseDownCapture={e=>{ arrastrado.current = false; if(e.button === 1 && zona.current.contains(e.target)){ e.preventDefault(); e.stopPropagation(); coger(e); } }}
      // el botón normal, solo ampliado y donde no hay nada que arrastrar (los textos y las asas paran el evento)
      onMouseDown={e=>{ if(e.button === 0 && estado.z > 1 && zona.current.contains(e.target)) coger(e); }}
      onClick={e=>{ if(arrastrado.current){ arrastrado.current = false; return; } onClick(e); }} onDoubleClick={onDoubleClick}
      title={s.z > 1 ? "Arrastra para moverte · Ctrl+rueda: acercar / alejar · Ctrl+0: tamaño normal" : "Clic: reproducir / pausar · doble clic: pantalla completa · Ctrl+rueda: acercar"}
      style={{flex:1,minWidth:0,position:"relative",overflow:"clip",overflowClipMargin:"10px",cursor:s.z > 1 ? "grab" : "pointer"}}>
      <div style={{position:"absolute",width:s.z * 100 + "%",height:s.z * 100 + "%",left:`calc(${(1 - s.z) * 50}% + ${s.x}px)`,top:`calc(${(1 - s.z) * 50}% + ${s.y}px)`,
        display:"flex",alignItems:"center",justifyContent:"center"}}>{children}</div>
    </div>);
}

export function BotonesZoomLienzo() {
  const s = useZoomLienzo(), normal = s === NORMAL || (s.z === 1 && !s.x && !s.y);
  return <>
    <button onClick={()=>acercar(1 / 1.25)} disabled={s.z <= MIN} className="rd-ico" title="Alejar el lienzo (Ctrl+rueda encima del vídeo)">{I.menos}</button>
    <span title="Tamaño del lienzo en el editor (no cambia el vídeo)" style={{minWidth:38,textAlign:"center",fontSize:12,fontVariantNumeric:"tabular-nums",color:normal ? "#777" : "var(--gold)"}}>{Math.round(s.z * 100)}%</span>
    <button onClick={()=>acercar(1.25)} disabled={s.z >= MAX} className="rd-ico" title="Acercar el lienzo (Ctrl+rueda encima del vídeo)">{I.mas}</button>
    <button onClick={restablecerLienzo} disabled={normal} className={"rd-ico"+(normal ? "" : " on")} title="Restablecer el tamaño normal del lienzo (Ctrl+0)">{I.restablecer}</button>
  </>;
}
