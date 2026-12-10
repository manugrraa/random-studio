/* (10-12, él: «los perfiles… se deben poder reorganizar como tú quieras… entrar en modo edición y arrastrarlos para poner uno
 * delante de otro») Reordenar arrastrando, con el ratón y con el dedo (pointer events, sin librerías).
 *   const a = useArrastre(ids => guardar(ids));
 *   a.empezar(idsEnSuOrden)  → modo edición;  a.terminar()  → fuera
 *   a.orden                  → los ids en el orden de ahora (null si no se edita)
 *   <div {...a.props(id)} className={"..." + a.clase(id)}>   → en cada tarjeta (fuera del modo edición no añade nada)
 * Al soltar una tarjeta que ha cambiado de sitio se llama a alSoltar(ids). */
import { useRef, useState } from "react";

export function useArrastre(alSoltar) {
  const [orden, setOrdenS] = useState(null);
  const [cogido, setCogidoS] = useState(null);
  const ord = useRef(null), cog = useRef(null), inicio = useRef(null);
  const setOrden = (o) => { ord.current = o; setOrdenS(o); };
  const setCogido = (id) => { cog.current = id; setCogidoS(id); };

  const mover = (id, x, y) => {
    const el = document.elementFromPoint(x, y);
    const sobre = el && el.closest && el.closest("[data-arrastre]");
    const otro = sobre && sobre.getAttribute("data-arrastre");
    const o = ord.current;
    if (!o || !otro || otro === id || !o.includes(otro)) return;
    const hacia = o.indexOf(otro) > o.indexOf(id);   // hacia delante: detrás del otro; hacia atrás: delante
    const a = o.filter(x => x !== id);
    a.splice(a.indexOf(otro) + (hacia ? 1 : 0), 0, id);
    setOrden(a);
  };
  const soltar = () => {
    if (!cog.current) return;
    setCogido(null);
    const o = ord.current, antes = inicio.current;
    if (o && antes && o.join("|") !== antes.join("|")) { inicio.current = [...o]; try { alSoltar && alSoltar([...o]); } catch (e) {} }
  };

  const props = (id) => !orden ? {} : {
    "data-arrastre": id,
    onPointerDown: (e) => {
      if (e.button > 0) return;
      e.preventDefault(); e.stopPropagation();
      setCogido(id);
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {}
    },
    onPointerMove: (e) => { if (cog.current === id) mover(id, e.clientX, e.clientY); },
    onPointerUp: soltar, onPointerCancel: soltar, onLostPointerCapture: soltar,
    onClickCapture: (e) => { e.preventDefault(); e.stopPropagation(); },   // en edición, tocar no abre el perfil
  };

  return {
    orden, editando: !!orden, cogido, props,
    clase: (id) => !orden ? "" : " arr-tarjeta" + (cogido === id ? " arr-cogida" : ""),   // se suma al className de la tarjeta
    empezar: (ids) => { inicio.current = [...ids]; setOrden([...ids]); },
    terminar: () => { setCogido(null); setOrden(null); },
  };
}

/** Las tarjetas tiemblan un poco en edición (como en el móvil) y la cogida se levanta. */
export const CSS_ARRASTRE = `
@keyframes arr-tiembla { 0%,100% { rotate: -1.2deg; } 50% { rotate: 1.2deg; } }
.arr-tarjeta { touch-action: none; cursor: grab; user-select: none; -webkit-user-select: none; animation: arr-tiembla .32s ease-in-out infinite !important; }
.arr-tarjeta:nth-child(2n) { animation-delay: -.16s !important; }
.arr-tarjeta * { pointer-events: none; }
.arr-cogida { cursor: grabbing; animation: none !important; scale: 1.06; z-index: 20; filter: drop-shadow(0 14px 30px rgba(0,0,0,.6)); }
`;
