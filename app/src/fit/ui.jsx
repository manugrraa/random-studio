/* RandomFit (1-12): piezas comunes de la interfaz. Sin emojis (DISEÑO.md): iconos en SVG. Color de RandomFit: naranja. */
import React from "react";
import { createPortal } from "react-dom";
const { useState, useEffect, useRef, useCallback, useLayoutEffect } = React;

export const NARANJA = "#FF7A1A", NARANJA_SUAVE = "rgba(255,122,26,0.13)", VERDE = "#22C55E", VERDE_SUAVE = "rgba(34,197,94,0.13)", ROJO = "#F87171", AZUL = "#60A5FA", AMARILLO = "#FBBF24";

/* (22-12) Él: «que diseñes también todo para móvil… mucho más fácil de usar». La letra pequeña crece un poco SOLO en el móvil:
 * --rf-letra la pone FitApp por debajo de 820 px; en el PC (y en RandomFood y MDM, que usan estas piezas) vale 1. */
export const tx = (n) => "calc(" + n + "px * var(--rf-letra, 1))";
const MOVIL = "(max-width: 820px)";
/** ¿Es un móvil? (cambia solo si se gira o se estrecha la ventana) */
export function useMovil() {
  const [m, setM] = useState(() => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(MOVIL).matches);
  useEffect(() => { const q = window.matchMedia(MOVIL), f = () => setM(q.matches); f(); q.addEventListener("change", f); return () => q.removeEventListener("change", f); }, []);
  return m;
}

const P = {
  hoy: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  rutinas: "M4 6h16M4 12h16M4 18h10",
  historial: "M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z",
  progreso: "M3 20h18M6 16l4-5 4 3 5-7",
  ejercicios: "M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11",
  entrenador: "M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21a8 8 0 0 1 16 0",
  ajustes: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  play: "M7 4v16l13-8z",
  campana: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0",
  mas: "M12 5v14M5 12h14",
  check: "M5 12.5 10 17l9-10",
  x: "M6 6l12 12M18 6 6 18",
  reloj: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  arriba: "M6 15l6-6 6 6", abajo: "M6 9l6 6 6-6", izq: "M15 6l-6 6 6 6", der: "M9 6l6 6-6 6",
  basura: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  lapiz: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  trofeo: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 21h6M10 17h4",
  fuego: "M12 3s5 4 5 9a5 5 0 0 1-10 0c0-2 1-3 1-3s0 2 2 3c0-4 2-9 2-9z",
  peso: "M4 8h16v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM9 8V6a3 3 0 0 1 6 0v2",
  nube: "M7 18h10a4 4 0 0 0 .5-8 6 6 0 0 0-11.6 1.5A3.5 3.5 0 0 0 7 18z",
  minimizar: "M6 9l6 6 6-6",
  menos: "M5 12h14",
  deshacer: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  info: "M12 16v-5M12 8h.01M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  copiar: "M9 9h10v10H9zM5 15V5h10",
  carpeta: "M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  buscar: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  chispa: "M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6",
  llave: "M7 15.5a3.5 3.5 0 1 1 3.4-4.5H21v3h-2v2.5h-3V14h-5.6A3.5 3.5 0 0 1 7 15.5z",
  nota: "M5 4h10l4 4v12H5zM15 4v4h4M8 12h8M8 16h6",
  pausa: "M8 5v14M16 5v14",
  escudo: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4",
  gente: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 13.6a6.5 6.5 0 0 1 3.5 6.4",
  compartir: "M12 15V3M8 7l4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8",
  puntos: "M12 5h.01M12 12h.01M12 19h.01",
  enlace: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  movil: "M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2",
  corazon: "M12 20s-7-4.4-9.3-8.6C1 8 3 4.5 6.6 4.5c2.1 0 3.5 1.2 4.4 2.6 1-1.4 2.4-2.6 4.4-2.6C19 4.5 21 8 19.3 11.4 17 15.6 12 20 12 20z",
  comentario: "M4 5h16v11H9l-5 4z",
};
export function Ic({ n, tam = 18, color = "currentColor", grueso = 2, relleno }) {
  return <svg width={tam} height={tam} viewBox="0 0 24 24" fill={relleno ? color : "none"} stroke={color} strokeWidth={grueso} strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", display: "block" }}><path d={P[n] || ""} /></svg>;
}

export function Logo({ tam = 22 }) {
  return <span style={{ fontFamily: "Sora, Inter, sans-serif", fontWeight: 800, fontSize: tam, letterSpacing: -0.5, whiteSpace: "nowrap" }}>
    <span style={{ color: "#fff" }}>Random</span><span style={{ color: NARANJA }}>Fit</span></span>;
}

export function Tarjeta({ titulo, accion, children, style, pad = 16, onClick }) {
  return (
    <section onClick={onClick} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: pad, display: "flex", flexDirection: "column", gap: 12, minWidth: 0, cursor: onClick ? "pointer" : undefined, ...style }}>
      {(titulo || accion) && <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 20 }}>
        <h3 style={{ margin: 0, fontSize: tx(13), fontWeight: 700, color: "var(--text-2)", flex: 1, textTransform: "uppercase", letterSpacing: ".04em" }}>{titulo}</h3>{accion}</div>}
      {children}
    </section>);
}

export function Boton({ children, onClick, tipo = "normal", disabled, style, title, peque, type = "button", icono }) {
  const t = { naranja: { background: NARANJA, color: "#1a0b00", border: "1px solid " + NARANJA }, verde: { background: VERDE, color: "#04150a", border: "1px solid " + VERDE },
    rojo: { background: "rgba(248,113,113,.12)", color: ROJO, border: "1px solid rgba(248,113,113,.35)" },
    normal: { background: "var(--card-2)", color: "var(--text)", border: "1px solid var(--border)" }, nada: { background: "transparent", color: "var(--text-2)", border: "1px solid transparent" } }[tipo];
  return <button type={type} onClick={onClick} disabled={disabled} title={title} className={peque ? "rf-peque" : "rf-boton"}
    style={{ ...t, borderRadius: 10, padding: peque ? "6px 10px" : "11px 16px", fontSize: peque ? tx(12.5) : tx(14), fontWeight: 700, cursor: disabled ? "default" : "pointer", opacity: disabled ? .5 : 1, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, ...style }}>
    {icono && <Ic n={icono} tam={peque ? 14 : 16} />}{children}</button>;
}

/** Una ventana que sube desde abajo (en el móvil) o centrada (en pantallas anchas).
 *  (2-12, él: «los comentarios responsive para todo tipo de móviles… no todos serán de iPhone»)
 *  - Se dibuja en el body (portal): en el iPhone, el contenido que se desplaza crea su propia capa y la ventana quedaba
 *    DEBAJO de la barra de abajo, con la caja de escribir tapada.
 *  - Con el teclado abierto se coloca encima de él (visualViewport): iPhone, Android y tablets.
 *  - Nunca más alta que lo que se ve; el contenido se desplaza dentro y el pie (la caja de escribir) siempre a la vista. */
export function Ventana({ titulo, onCerrar, children, ancho = 480, pie, arrastrable, cierraFuera = true }) {
  // (MDM 0.8.9) clicar fuera solo cierra si el clic EMPEZÓ fuera: al seleccionar texto y soltar fuera no se pierde nada.
  // Con cierraFuera={false} (MDM) solo se cierra con la X.
  const pulsoFuera = useRef(false);
  useEffect(() => { const h = (e) => { if (e.key === "Escape") onCerrar(); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onCerrar]);
  const [vista, setVista] = useState(() => ({ teclado: 0, alto: typeof window !== "undefined" ? window.innerHeight : 800 }));
  useEffect(() => {
    const vv = window.visualViewport;
    const medir = () => { const alto = vv ? vv.height : window.innerHeight; setVista({ alto, teclado: vv ? Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)) : 0 }); };
    medir();
    if (vv) { vv.addEventListener("resize", medir); vv.addEventListener("scroll", medir); }
    window.addEventListener("resize", medir);
    return () => { if (vv) { vv.removeEventListener("resize", medir); vv.removeEventListener("scroll", medir); } window.removeEventListener("resize", medir); };
  }, []);
  // que no se mueva la página de detrás mientras está abierta
  useEffect(() => { const b = document.body, antes = b.style.overflow; b.style.overflow = "hidden"; return () => { b.style.overflow = antes; }; }, []);
  const conTeclado = vista.teclado > 40;
  // (4.80.0, RandomFood) Él: «el aviso se va a poder tirar para arriba para verlo completo… cuando se pulse la X, que se
  // quite». Con `arrastrable`: la cabecera (con su barrita) se arrastra. Hacia arriba → pantalla completa; hacia abajo
  // → vuelve a su tamaño, y si ya lo tenía, se cierra. Tocar la barrita también alterna. La X cierra siempre.
  const [lleno, setLleno] = useState(false), [tiro, setTiro] = useState(null), caja = useRef(null), toque = useRef(null);
  const altoLleno = Math.round(vista.alto);
  const empezar = (e) => {
    if (!arrastrable || e.button > 0 || (e.target.closest && e.target.closest("button:not([data-barrita])"))) return;
    toque.current = { y: e.clientY, h: caja.current ? caja.current.offsetHeight : 0, movido: false };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (_) {}
  };
  const mover = (e) => { const t = toque.current; if (!t) return; const dy = e.clientY - t.y; if (Math.abs(dy) > 6) t.movido = true; setTiro({ dy, h: t.h }); };
  const soltar = (e) => {
    const t = toque.current; toque.current = null; setTiro(null); if (!t) return;
    const dy = e.clientY - t.y;
    if (!t.movido) { if (e.target.closest && e.target.closest("[data-barrita]")) setLleno(v => !v); return; }
    if (dy < -40) setLleno(true);
    else if (dy > 70) { if (lleno) setLleno(false); else onCerrar(); }
  };
  const tam = tiro ? (tiro.dy < 0 ? { height: Math.min(altoLleno, tiro.h - tiro.dy) + "px", maxHeight: altoLleno + "px" } : { height: tiro.h + "px", transform: "translateY(" + tiro.dy + "px)" })
    : lleno ? { height: altoLleno + "px", maxHeight: altoLleno + "px", borderRadius: 0, paddingTop: "env(safe-area-inset-top, 0px)" } : null;
  const cuerpo = (
    <div onPointerDown={e => { pulsoFuera.current = e.target === e.currentTarget; }} onClick={e => { if (cierraFuera && pulsoFuera.current && e.target === e.currentTarget) onCerrar(); pulsoFuera.current = false; }} className="rf-fondo-ventana" style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "flex-end", justifyContent: "center", paddingBottom: vista.teclado, boxSizing: "border-box", fontFamily: "Inter, system-ui, sans-serif", color: "var(--text)" }}>
      <div ref={caja} onClick={e => e.stopPropagation()} className="rf-ventana" role="dialog" aria-label={typeof titulo === "string" ? titulo : undefined}
        style={{ width: "min(" + ancho + "px, 100%)", maxHeight: Math.round((conTeclado ? vista.alto - 12 : vista.alto * 0.92)) + "px", display: "flex", flexDirection: "column", background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: conTeclado ? "18px 18px 0 0" : "18px 18px 0 0", boxSizing: "border-box", minHeight: 0,
          transition: tiro ? "none" : "height .22s ease, max-height .22s ease, transform .22s ease, border-radius .22s ease", ...(tam || {}) }}>
        {arrastrable && <button type="button" data-barrita="1" aria-label={lleno ? "Hacer más pequeña" : "Ver a pantalla completa"} onPointerDown={empezar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
          style={{ display: "flex", justifyContent: "center", padding: "8px 0 0", flex: "none", touchAction: "none", cursor: "grab", width: "100%" }}>
          <span style={{ width: 38, height: 5, borderRadius: 3, background: "var(--text-3)", opacity: .55 }} /></button>}
        <div onPointerDown={empezar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
          style={{ display: "flex", alignItems: "center", gap: 8, padding: arrastrable ? "8px 16px 8px" : "16px 16px 8px", flex: "none", touchAction: arrastrable ? "none" : undefined }}>
          <b style={{ fontSize: 17, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{titulo}</b>
          <button onClick={onCerrar} style={{ color: "var(--text-3)", padding: 6 }} title="Cerrar" aria-label="Cerrar"><Ic n="x" /></button>
        </div>
        <div style={{ overflowY: "auto", WebkitOverflowScrolling: "touch", overscrollBehavior: "contain", padding: "6px 16px 18px", display: "flex", flexDirection: "column", gap: 14, minHeight: 0, flex: "1 1 auto" }}>{children}</div>
        {pie && <div style={{ padding: conTeclado ? "10px 12px" : "12px 16px max(14px, env(safe-area-inset-bottom, 0px))", borderTop: "1px solid var(--border)", display: "flex", flexWrap: "wrap", gap: 8, flex: "none", alignItems: "center" }}>{pie}</div>}
      </div>
    </div>);
  return typeof document !== "undefined" ? createPortal(cuerpo, document.body) : cuerpo;
}

/** (2-12) pedir un texto o un número en una ventana propia: window.prompt no existe en la app de escritorio (Electron). */
export function Pregunta({ titulo, texto, inicial = "", placeholder, numerico, aceptar = "Guardar", onAceptar, onCerrar, extra }) {
  const [v, setV] = useState(inicial == null ? "" : String(inicial));
  return (
    <Ventana titulo={titulo} onCerrar={onCerrar} ancho={420} pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton>
      <Boton tipo="naranja" style={{ flex: 1 }} onClick={() => onAceptar(v.trim())}>{aceptar}</Boton></>}>
      {texto && <div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.5 }}>{texto}</div>}
      <Entrada autoFocus value={v} inputMode={numerico ? "numeric" : undefined} placeholder={placeholder} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === "Enter") onAceptar(v.trim()); }} />
      {extra}
    </Ventana>);
}

export function Campo({ etiqueta, children, ayuda }) {
  return <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: tx(12.5), fontWeight: 600, color: "var(--text-2)", minWidth: 0 }}>
    {etiqueta}{children}{ayuda && <span style={{ fontWeight: 400, color: "var(--text-3)", fontSize: tx(12) }}>{ayuda}</span>}</label>;
}
export const estiloInput = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, width: "100%", boxSizing: "border-box", fontFamily: "inherit", minWidth: 0 };
export const Entrada = React.forwardRef((p, ref) => <input ref={ref} {...p} style={{ ...estiloInput, ...(p.style || {}) }} onKeyDown={e => { e.stopPropagation(); p.onKeyDown && p.onKeyDown(e); }} />);

/* (22-12) Las casillas de kilos y repeticiones. Antes, al escribir «10,05» se quedaba en «105» (el «10,0» se convertía en 10
 * a mitad) y valían «-5», «1e5» o cinco cifras. Mientras se escribe se respeta el texto; lo que no puede ser ni entra. */
const VALE = { kg: /^\d{0,3}(\.\d{0,2})?$/, km: /^\d{0,3}(\.\d{0,2})?$/, min: /^\d{0,3}(\.\d?)?$/, reps: /^\d{0,3}$/, seg: /^\d{0,4}$/, entero: /^\d{0,4}$/ };
export function EntradaNum({ valor, tipo = "kg", onCambio, className = "rf-num", ...p }) {
  const [txt, setTxt] = useState(null);                 // lo que se está escribiendo (null = no se está escribiendo)
  const decimal = tipo === "kg" || tipo === "km" || tipo === "min";
  return <input {...p} className={className} inputMode={decimal ? "decimal" : "numeric"} value={txt != null ? txt : valor == null ? "" : String(valor).replace(".", ",")}
    onChange={ev => { const v = ev.target.value.trim().replace(",", "."); if (!VALE[tipo].test(v)) return; setTxt(v.replace(".", ",")); onCambio(v === "" || v === "." ? null : Number(v)); }}
    onBlur={() => setTxt(null)} onKeyDown={ev => ev.stopPropagation()} />;
}
/** (22-12) Un número de Ajustes: solo se guarda cuando es posible (antes, borrar la casilla o escribir una letra dejaba el
 *  objetivo en 0 o «NaN» y rompía la racha). Al salir de la casilla vuelve a lo que esté guardado. */
export function EntradaRango({ valor, min, max, onCambio, ...p }) {
  const [txt, setTxt] = useState(null);
  return <Entrada {...p} inputMode="numeric" value={txt != null ? txt : valor || ""} onBlur={() => setTxt(null)}
    onChange={ev => { const v = ev.target.value.replace(/\D/g, "").slice(0, 4); setTxt(v); if (v && +v >= min && +v <= max && +v !== valor) onCambio(+v); }} />;
}
export const Selector = ({ children, ...p }) => <select {...p} style={{ ...estiloInput, ...(p.style || {}) }}>{children}</select>;

/** envolver: en vez de desplazarse de lado, las opciones bajan de línea (para 4 o más opciones largas en el móvil). */
export function Seg({ opciones, valor, onCambio, envolver }) {
  // (4.134.2) flexShrink 0: con overflowX, dentro de una columna con scroll (la Ventana) se encogía hasta no verse
  return <div className="rf-seg" style={{ display: "flex", gap: 4, background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: 3, flexShrink: 0, ...(envolver ? { flexWrap: "wrap" } : { overflowX: "auto" }) }}>
    {opciones.map(o => { const on = o.id === valor; return <button key={o.id} type="button" onClick={() => onCambio(o.id)}
      style={{ flex: envolver ? "1 1 auto" : 1, borderRadius: 8, padding: opciones.length > 4 ? "7px 4px" : "7px 10px", fontSize: tx(13), fontWeight: 700, whiteSpace: "nowrap", background: on ? NARANJA_SUAVE : "transparent", color: on ? NARANJA : "var(--text-2)" }}>{o.nombre}</button>; })}
  </div>;
}

export function Vacio({ texto, children, icono = "chispa" }) {
  return <div style={{ textAlign: "center", padding: "26px 12px", color: "var(--text-3)", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
    <Ic n={icono} tam={30} grueso={1.6} /><span style={{ fontSize: tx(14), maxWidth: 360, lineHeight: 1.5 }}>{texto}</span>{children}</div>;
}

export function Cifra({ etiqueta, valor, color, nota, peque }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
    <span style={{ fontSize: tx(11.5), color: "var(--text-3)", fontWeight: 600, textTransform: "uppercase", letterSpacing: ".04em" }}>{etiqueta}</span>
    <span style={{ fontSize: peque ? 17 : 22, fontWeight: 800, color: color || "var(--text)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{valor}</span>
    {nota && <span style={{ fontSize: tx(11.5), color: "var(--text-3)" }}>{nota}</span>}
  </div>;
}

/** Mide el ancho real del hueco (y cada vez que cambia). */
function useAncho() {
  const [el, setEl] = useState(null), [ancho, setAncho] = useState(0);
  const ref = useCallback((r) => setEl(r), []);
  useLayoutEffect(() => {
    if (!el) return;
    const medir = () => { const w = Math.round(el.getBoundingClientRect().width); if (w > 0) setAncho(w); };
    medir(); const ro = new ResizeObserver(medir); ro.observe(el); return () => ro.disconnect();
  }, [el]);
  return [ref, ancho];
}

/** Línea con puntos (evolución de un ejercicio o del peso corporal). puntos: [{x: etiqueta, y: número, info}] */
export function Linea({ puntos, alto = 170, color = NARANJA, unidad = "kg", vacio = "Aún no hay datos." }) {
  const [ref, W] = useAncho(); const [sobre, setSobre] = useState(null);
  if (!puntos || puntos.length < 2) return <div ref={ref} style={{ height: alto, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)", fontSize: tx(13), textAlign: "center", padding: 8 }}>{puntos && puntos.length === 1 ? "Una marca: " + puntos[0].y.toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " " + unidad + ". Con la siguiente sale la gráfica." : vacio}</div>;
  const ys = puntos.map(p => p.y); let mn = Math.min(...ys), mx = Math.max(...ys); if (mx - mn < 1) { mx += 1; mn -= 1; } const m = (mx - mn) * 0.12; mn -= m; mx += m;
  const izq = 34, der = 8, arr = 10, ab = 22, H = alto;
  const x = (i) => izq + i / (puntos.length - 1) * (W - izq - der), y = (v) => arr + (1 - (v - mn) / (mx - mn)) * (H - arr - ab);
  const d = puntos.map((p, i) => (i ? "L" : "M") + x(i).toFixed(1) + " " + y(p.y).toFixed(1)).join(" ");
  const mover = (e) => { const r = e.currentTarget.getBoundingClientRect(), cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left; const i = Math.max(0, Math.min(puntos.length - 1, Math.round((cx - izq) / (W - izq - der) * (puntos.length - 1)))); setSobre(i); };
  return (
    <div ref={ref} style={{ position: "relative", width: "100%", minHeight: alto }} onMouseMove={mover} onTouchMove={mover} onMouseLeave={() => setSobre(null)} onTouchEnd={() => setSobre(null)}>
      {W > 0 && <svg width={W} height={H} style={{ display: "block" }}>
        {[mn + m, (mn + mx) / 2, mx - m].map((v, i) => <g key={i}><line x1={izq} x2={W - der} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeDasharray="3 4" /><text x={izq - 6} y={y(v) + 3.5} fontSize="10" fill="var(--text-3)" textAnchor="end">{Math.round(v)}</text></g>)}
        <path d={d} fill="none" stroke={color} strokeWidth="2.2" strokeLinejoin="round" />
        {puntos.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.y)} r={sobre === i ? 5 : 3} fill={color} />)}
        <text x={izq} y={H - 6} fontSize="10.5" fill="var(--text-3)">{puntos[0].x}</text>
        <text x={W - der} y={H - 6} fontSize="10.5" fill="var(--text-3)" textAnchor="end">{puntos[puntos.length - 1].x}</text>
      </svg>}
      {sobre != null && <div style={{ position: "absolute", top: 0, left: Math.min(Math.max(x(sobre) - 70, 0), Math.max(0, W - 150)), background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 8, padding: "4px 8px", fontSize: tx(12), pointerEvents: "none", whiteSpace: "nowrap" }}>
        <b>{puntos[sobre].y.toLocaleString("es-ES", { maximumFractionDigits: 1 })} {unidad}</b> · {puntos[sobre].x}{puntos[sobre].info && <div style={{ color: "var(--text-3)" }}>{puntos[sobre].info}</div>}</div>}
    </div>);
}

/** Barras verticales simples (entrenos por semana, volumen…). datos: [{etiqueta, valor, nota}] */
export function Barras({ datos, alto = 130, color = NARANJA, marca }) {
  const mx = Math.max(1, marca || 0, ...datos.map(d => d.valor));
  return (
    <div style={{ position: "relative", display: "grid", gridTemplateColumns: "repeat(" + datos.length + ", 1fr)", gap: 6, alignItems: "end", height: alto }}>
      {marca ? <div style={{ position: "absolute", left: 0, right: 0, bottom: 18 + marca / mx * (alto - 24), borderTop: "1px dashed var(--text-3)", opacity: .6 }} /> : null}
      {datos.map((d, i) => (
        <div key={i} title={d.nota || ""} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }}>
          <span style={{ fontSize: tx(10.5), color: "var(--text-3)", fontWeight: 700 }}>{d.valor ? (d.texto != null ? d.texto : d.valor) : ""}</span>
          <span style={{ width: "62%", maxWidth: 26, height: Math.max(2, d.valor / mx * (alto - 40)), background: d.valor ? (d.color || color) : "var(--border)", borderRadius: "5px 5px 2px 2px" }} />
          <span style={{ fontSize: tx(10.5), color: "var(--text-3)", whiteSpace: "nowrap" }}>{d.etiqueta}</span>
        </div>))}
    </div>);
}

/** Barra horizontal con zona objetivo (series por músculo a la semana: 10-20). */
export function BarraObjetivo({ etiqueta, valor, min = 10, max = 20, tope = 24 }) {
  const pct = (v) => Math.min(100, v / tope * 100);
  const col = valor >= min && valor <= max ? VERDE : valor > max ? AMARILLO : valor >= min / 2 ? NARANJA : ROJO;
  return <div style={{ display: "grid", gridTemplateColumns: "92px 1fr 34px", alignItems: "center", gap: 8, fontSize: tx(13) }}>
    <span style={{ color: "var(--text-2)", fontWeight: 600 }}>{etiqueta}</span>
    <div style={{ position: "relative", height: 10, background: "var(--card-2)", borderRadius: 99 }}>
      <div style={{ position: "absolute", left: pct(min) + "%", width: (pct(max) - pct(min)) + "%", top: 0, bottom: 0, background: "rgba(34,197,94,.14)", borderRadius: 99 }} />
      <div style={{ position: "absolute", left: 0, width: pct(valor) + "%", top: 0, bottom: 0, background: col, borderRadius: 99 }} />
    </div>
    <b style={{ textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{Math.round(valor * 10) / 10}</b>
  </div>;
}

export const mmss = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
export const fechaLarga = (iso) => { if (!iso) return ""; const [y, m, d] = iso.split("-").map(Number); const t = new Date(y, m - 1, d).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }); return t.charAt(0).toUpperCase() + t.slice(1); };
export const fechaCorta = (iso) => { if (!iso) return ""; const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("es-ES", { day: "numeric", month: "short" }); };
export const miles = (n) => Math.round(n).toLocaleString("es-ES");

/** (22-12) Menú que sube desde abajo, para el móvil: filas altas con icono, nombre y una nota. opciones: [{ ic, nombre, nota, rojo, hacer }] */
export function HojaMenu({ titulo, opciones, onCerrar }) {
  return <Ventana titulo={titulo} onCerrar={onCerrar} arrastrable>
    <div style={{ display: "flex", flexDirection: "column" }}>
      {opciones.filter(Boolean).map((o, i) => <button key={o.nombre} type="button" onClick={() => { onCerrar(); o.hacer(); }}
        style={{ display: "flex", alignItems: "center", gap: 14, minHeight: 54, padding: "6px 2px", textAlign: "left", borderTop: i ? "1px solid var(--border)" : "none", color: o.rojo ? ROJO : "var(--text)" }}>
        <Ic n={o.ic} tam={21} color={o.rojo ? ROJO : "var(--text-2)"} /><span style={{ flex: 1, minWidth: 0, fontSize: 16, fontWeight: 700 }}>{o.nombre}</span>
        {o.nota && <span style={{ fontSize: tx(14), color: "var(--text-3)" }}>{o.nota}</span>}</button>)}
    </div></Ventana>;
}
