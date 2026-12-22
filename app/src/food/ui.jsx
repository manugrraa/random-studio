/* RandomFood (8-12-2026): piezas comunes de la interfaz. Color: ROJO tomate. Sin emojis (DISEÑO.md): iconos en SVG.
 * Las piezas que no llevan color (Ventana, Campo, Entrada, Vacio…) se toman de RandomFit. */
import React from "react";
import { colorNota, esTop, fmtNota, fraseNota } from "./criterios";
import { urlFoto } from "./api";
import { LOGO_SVG } from "./logo";
export { Ventana, Campo, Entrada, estiloInput, Selector } from "../fit/ui";
const { useState, useEffect, useRef } = React;

export const ROJO = "#FF4D3D", ROJO_SUAVE = "rgba(255,77,61,0.14)", DORADO = "#FACC15", VERDE = "#22C55E", AZUL = "#60A5FA";

const P = {
  inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  registro: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  mas: "M12 5v14M5 12h14",
  grupos: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 13.6a6.5 6.5 0 0 1 3.5 6.4",
  perfil: "M12 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM4 21a8 8 0 0 1 16 0",
  escudo: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM9 12l2 2 4-4",
  x: "M6 6l12 12M18 6 6 18", check: "M5 12.5 10 17l9-10",
  camara: "M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  gps: "M12 2v3M12 19v3M2 12h3M19 12h3M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  buscar: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  filtro: "M4 5h16l-6 8v5l-4 2v-7z",
  corazon: "M12 20s-7-4.4-9.3-8.6C1 8 3 4.5 6.6 4.5c2.1 0 3.5 1.2 4.4 2.6 1-1.4 2.4-2.6 4.4-2.6C19 4.5 21 8 19.3 11.4 17 15.6 12 20 12 20z",
  comentario: "M4 5h16v11H9l-5 4z",
  lapiz: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  basura: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  casa: "M3 10.5 12 3l9 7.5M5 9v11h14V9",
  bar: "M7 3h10l-1 8a4 4 0 0 1-8 0zM12 15v6M8 21h8",
  super: "M3 4h2.2l2.3 11h10.8L20.5 7.5H6.3M9.5 20.2a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4zM17 20.2a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4z",
  calle: "M3 9l2-5h14l2 5M3 9a3 3 0 0 0 6 0a3 3 0 0 0 6 0a3 3 0 0 0 6 0M5 12v8h14v-8M10 20v-5h4v5",
  ojo: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  candado: "M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11",
  mundo: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z",
  der: "M9 6l6 6-6 6", izq: "M15 6l-6 6 6 6", abajo: "M6 9l6 6 6-6", arriba: "M6 15l6-6 6 6", chincheta: "M12 17v5M9 10.8a2 2 0 0 1-1.1 1.8l-1.8.9A2 2 0 0 0 5 15.2V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.8a2 2 0 0 0-1.1-1.8l-1.8-.9A2 2 0 0 1 15 10.8V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z", agarrar: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01", ordenar: "M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3",
  responder: "M10 8 5 12.5 10 17M5.5 12.5H14a5 5 0 0 1 5 5V19", bandera: "M5 21V4M5 4h11l-2 4 2 4H5", refrescar: "M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7",
  salir: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  dado: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01",
  trofeo: "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 21h6M10 17h4",
  rayo: "M13 2 4 14h7l-1 8 9-12h-7z",
  reloj: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  compartir: "M12 15V3M8 7l4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8",
  euro: "M17 6.5A6 6 0 0 0 7.5 9M17 17.5A6 6 0 0 1 7.5 15M5 10h8M5 14h8",
  tenedor: "M7 3v7a2 2 0 0 0 4 0V3M9 10v11M16 3c-1.7 0-3 2-3 5s1 4 3 4v9",
  idea: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z",
  enlace: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  campana: "M6 8.4a6 6 0 0 1 12 0c0 6 2.5 8 2.5 8h-17S6 14.4 6 8.4zM10 19.9a2.2 2.2 0 0 0 4 0", invitar: "M15 20a6 6 0 0 0-12 0M9 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM19 8v6M16 11h6",
  olla: "M4 10h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM2 10h20M9 6c0-1 1-1 1-2M13 6c0-1 1-1 1-2M17 6c0-1 1-1 1-2",
  ajustes: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  corona: "M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z",
  // (4.72.0) el menú del perfil
  menu: "M4 7h16M4 12h16M4 17h16", guardar: "M6 3.5h12v17l-6-4.5-6 4.5z", enviar: "M21 3 10 14M21 3l-6.5 18-4.5-7-7-4.5z", carpeta: "M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2h8.5A1.5 1.5 0 0 1 21 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z", archivo: "M3 5h18v4H3zM5 9v10h14V9M10 13h4", libro: "M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4zM5 16a4 4 0 0 1 4-4h10",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5", rejilla: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z", interaccion: "M4 5h16v11H9l-5 4z",
};
export function Ic({ n, tam = 18, color = "currentColor", grueso = 2, relleno }) {
  return <svg width={tam} height={tam} viewBox="0 0 24 24" fill={relleno ? color : "none"} stroke={color} strokeWidth={grueso} strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", display: "block" }}><path d={P[n] || ""} /></svg>;
}
/** (4.79.0) El logo (la R con cubiertos) en su cuadrado redondeado. */
export function LogoMarca({ tam = 96, redondo = true, style }) {
  return <svg width={tam} height={tam} viewBox="0 0 512 512" style={{ display: "block", flex: "none", ...style }} aria-label="RandomFood" dangerouslySetInnerHTML={{ __html: LOGO_SVG(redondo) }} />;
}
/** (4.79.0) La pantalla de carga. Él: «cuando te metas en RandomFood… que salga… el logo de RandomFood… en medio… y te
 *  salga la pantalla de inicio». */
export function PantallaCarga() {
  return <div style={{ position: "fixed", inset: 0, zIndex: 500, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, background: "#09090B" }}>
    <style>{"@keyframes rfo-carga-latido{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}"}</style>
    <div style={{ animation: "rfo-carga-latido 1.6s ease-in-out infinite", filter: "drop-shadow(0 10px 30px rgba(255,77,61,.28))" }}><LogoMarca tam={112} /></div>
    <Logo tam={26} />
  </div>;
}
export function Logo({ tam = 22 }) {
  return <span style={{ fontFamily: "Sora, Inter, sans-serif", fontWeight: 800, fontSize: tam, letterSpacing: -0.5, whiteSpace: "nowrap" }}>
    <span style={{ color: "#fff" }}>Random</span><span style={{ color: ROJO }}>Food</span></span>;
}
export function Boton({ children, onClick, tipo = "normal", disabled, style, title, peque, icono, type = "button" }) {
  // (Food 0.14.0, «Mezcla») botones en pastilla; el rojo con un degradado suave y un filo de luz arriba, sin halo.
  const t = { rojo: { background: "linear-gradient(180deg,#FF6250,#EE3B2D)", color: "#fff", border: "1px solid transparent", boxShadow: "inset 0 1px 0 rgba(255,255,255,.22), 0 4px 12px rgba(0,0,0,.3)" },
    peligro: { background: "rgba(248,113,113,.12)", color: "#F87171", border: "1px solid rgba(248,113,113,.35)" },
    normal: { background: "rgba(255,255,255,.07)", color: "var(--text)", border: "1px solid rgba(255,255,255,.1)", boxShadow: "inset 0 .5px 0 rgba(255,255,255,.08)" }, nada: { background: "transparent", color: "var(--text-2)", border: "1px solid transparent" } }[tipo];
  return <button type={type} onClick={onClick} disabled={disabled} title={title}
    style={{ ...t, borderRadius: 999, padding: peque ? "7px 13px" : "12px 18px", minHeight: peque ? 36 : 44, fontSize: peque ? 13 : 14.5, fontWeight: 700, cursor: disabled ? "default" : "pointer", opacity: disabled ? .5 : 1, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, ...style }}>
    {icono && <Ic n={icono} tam={peque ? 15 : 17} />}{children}</button>;
}
/** (Food 0.21.0) El pie de un formulario con su error ENCIMA de los botones: al final del formulario quedaba fuera de la
 *  pantalla, y al darle a «Subir» sin foto (o sin conexión) parecía que no pasaba nada. */
export function Pie({ error, children }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%", minWidth: 0 }}>
    {error && <div role="alert" style={{ fontSize: 13.5, color: "#F87171", fontWeight: 600, lineHeight: 1.4, textAlign: "center" }}>{error}</div>}
    <div style={{ display: "flex", gap: 8 }}>{children}</div></div>;
}
/** (Food 0.21.0) Si algo falla al pintarse, solo falla esa parte: una publicación rara no deja la app entera en negro.
 *  modo: «tarjeta» (una del Inicio), «pantalla» (una pestaña) o «app» (todo). */
export class SiFalla extends React.Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(e) { try { console.error("RandomFood:", e); } catch (x) {} }
  render() {
    const e = this.state.error, { modo, children } = this.props;
    if (!e) return children;
    if (modo === "tarjeta") return <div style={{ padding: "14px 16px", borderRadius: 18, background: "var(--card)", border: "1px solid var(--border)", fontSize: 13.5, color: "var(--text-3)" }}>Esta publicación no se puede enseñar ahora.</div>;
    return <div role="alert" style={{ minHeight: modo === "app" ? "100dvh" : 260, boxSizing: "border-box", padding: 24, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, textAlign: "center", color: "var(--text)" }}>
      <LogoMarca tam={56} />
      <b style={{ fontSize: 17 }}>Esta pantalla ha fallado</b>
      <span style={{ fontSize: 14, color: "var(--text-2)", maxWidth: 320, lineHeight: 1.5 }}>Lo que ya habías subido está a salvo. Si se repite, avisa con esta frase:</span>
      <span style={{ fontSize: 12.5, color: "var(--text-3)", maxWidth: 320, overflowWrap: "anywhere" }}>{String(e.message || e).slice(0, 160)}</span>
      <Boton tipo="rojo" onClick={() => location.reload()}>Volver a abrir</Boton></div>;
  }
}
/** (Food 0.22.0) ¿Pantalla de móvil? Para las pantallas que en el móvil son otras, no la misma encogida. */
const MOVIL = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(max-width: 619px)") : null;
export function useMovil() {
  const [si, setSi] = useState(!!(MOVIL && MOVIL.matches));
  useEffect(() => { if (!MOVIL || !MOVIL.addEventListener) return; const h = () => setSi(MOVIL.matches); MOVIL.addEventListener("change", h); return () => MOVIL.removeEventListener("change", h); }, []);
  return si;
}
/** Botones de una sola elección. */
export function Seg({ opciones, valor, onCambio, envolver }) {
  return <div role="group" style={{ display: "flex", gap: 4, background: "rgba(255,255,255,.05)", border: "1px solid rgba(255,255,255,.07)", borderRadius: envolver ? 18 : 999, padding: 4, ...(envolver ? { flexWrap: "wrap" } : { overflowX: "auto", scrollbarWidth: "none", minHeight: 48, boxSizing: "border-box" }) }}>
    {opciones.map(o => { const on = o.id === valor; return <button key={o.id} type="button" aria-pressed={on} onClick={() => onCambio(o.id)}
      style={{ flex: "1 1 0", minWidth: "max-content", minHeight: 38, borderRadius: 999, padding: "7px 8px", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        background: on ? "rgba(255,255,255,.11)" : "transparent", color: on ? "var(--text)" : "var(--text-2)", boxShadow: on ? "inset 0 .5px 0 rgba(255,255,255,.16)" : "none" }}>{o.icono && <Ic n={o.icono} tam={15} />}<span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{o.nombre}</span></button>; })}
  </div>;
}
/** Una etiqueta que se enciende al tocarla. */
export function Chip({ on, children, onClick, color = ROJO, icono }) {
  return <button type="button" aria-pressed={onClick && on != null ? !!on : undefined} onClick={onClick} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700, whiteSpace: "nowrap", flex: "none",
    border: "1px solid " + (on ? color + "73" : "rgba(255,255,255,.1)"), background: on ? color + "24" : "rgba(255,255,255,.05)", color: on ? color : "var(--text-2)" }}>{icono && <Ic n={icono} tam={14} />}{children}</button>;
}
export function Vacio({ texto, children, icono = "tenedor" }) {
  return <div style={{ textAlign: "center", padding: "30px 14px", color: "var(--text-3)", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
    <Ic n={icono} tam={34} grueso={1.6} /><span style={{ fontSize: 14.5, maxWidth: 360, lineHeight: 1.5 }}>{texto}</span>{children}</div>;
}

/** La nota en una bola de color (en las fotos). TOP desde el 9, en dorado. */
export function BolaNota({ nota, tam = 46, oculta, sombra = true }) {
  if (oculta) return <span title="Pon tu nota para verla" style={{ width: tam, height: tam, borderRadius: "50%", display: "inline-flex", alignItems: "center", justifyContent: "center", background: "rgba(10,10,12,.78)", border: "2px dashed rgba(255,255,255,.45)", color: "#fff", flex: "none", boxShadow: sombra ? "0 2px 10px rgba(0,0,0,.4)" : undefined }}>
    <Ic n="ojo" tam={tam * 0.42} /></span>;
  const c = colorNota(nota), top = esTop(nota);
  return <span style={{ width: tam, height: tam, borderRadius: "50%", display: "inline-flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: "none", lineHeight: 1,
    background: top ? "linear-gradient(140deg,#FDE68A,#FACC15 45%,#D97706)" : "rgba(10,10,12,.82)", border: "2.5px solid " + c, color: top ? "#2a1a00" : c,
    boxShadow: sombra ? (top ? "0 0 14px rgba(250,204,21,.55)" : "0 2px 10px rgba(0,0,0,.4)") : undefined }}>
    <b style={{ fontSize: tam * 0.36, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{fmtNota(nota)}</b>
    {top && tam >= 40 && <span style={{ fontSize: tam * 0.17, fontWeight: 900, letterSpacing: .5, marginTop: 1 }}>TOP</span>}
  </span>;
}
/** La nota grande (en la ficha de la comida): número, anillo y frase. */
export function NotaGrande({ nota, sub, tam = 120 }) {
  const c = colorNota(nota), r = tam / 2 - 7, L = 2 * Math.PI * r, f = nota == null ? 0 : Math.max(0, Math.min(1, nota / 10));
  return <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
    <div style={{ position: "relative", width: tam, height: tam }}>
      <svg width={tam} height={tam} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke="rgba(255,255,255,.08)" strokeWidth={10} />
        <circle cx={tam / 2} cy={tam / 2} r={r} fill="none" stroke={c} strokeWidth={10} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - f)} style={{ transition: "stroke-dashoffset .6s" }} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <b style={{ fontSize: tam * 0.3, fontWeight: 900, color: c, fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>{fmtNota(nota)}</b>
        {esTop(nota) && <span style={{ fontSize: 11, fontWeight: 900, color: DORADO, letterSpacing: 1, marginTop: 3 }}>TOP</span>}
      </div>
    </div>
    <span style={{ fontSize: 13.5, fontWeight: 800, color: c }}>{fraseNota(nota)}</span>
    {sub && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{sub}</span>}
  </div>;
}
/** Una foto de comida (la pequeña mientras carga la grande, si hace falta). */
export function Foto({ foto, peque, style, onClick, alt = "" }) {
  /* (Food 0.21.0) con mala cobertura, una foto que fallaba se quedaba gris hasta cerrar la app. Ahora lo intenta 2 veces más
   * (a los 2 y a los 6 s), al volver la conexión, y si cambia la foto o su firma. */
  const [mal, setMal] = useState(false), [vez, setVez] = useState(0), t = useRef(null);
  const src = foto ? foto.vista || urlFoto(foto, peque) : "";
  useEffect(() => { setMal(false); setVez(0); return () => clearTimeout(t.current); }, [src]);
  useEffect(() => { if (!mal) return; const f = () => { setVez(v => v + 1); setMal(false); }; window.addEventListener("online", f); return () => window.removeEventListener("online", f); }, [mal]);
  const fallo = () => { setMal(true); clearTimeout(t.current); if (vez < 2) t.current = setTimeout(() => { setVez(v => v + 1); setMal(false); }, vez ? 6000 : 2000); };
  if (!foto || mal) return <div onClick={onClick} style={{ background: "linear-gradient(135deg,#27272a,#18181b)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)", ...style }}><Ic n="camara" tam={26} grueso={1.6} /></div>;
  return <img key={vez} src={src} alt={alt} loading="lazy" decoding="async" onError={fallo} onClick={onClick}
    style={{ objectFit: "cover", display: "block", background: "#18181b", ...style }} />;
}
// (9-12) con hora (comentarios, reportes) se mira el día EN ESPAÑA, no el de UTC (a las 00:30 salía «Ayer»)
const diaLocal = (iso) => { const t = String(iso); if (t.length <= 10) return t; const x = new Date(t); return isNaN(x) ? t.slice(0, 10) : x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
export const fechaCorta = (iso) => { if (!iso) return ""; const [y, m, d] = diaLocal(iso).split("-").map(Number); const f = new Date(y, m - 1, d), hoy = new Date();
  const dias = Math.round((new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()) - f) / 86400000);
  if (dias === 0) return "Hoy"; if (dias === 1) return "Ayer"; if (dias > 1 && dias < 7) return "Hace " + dias + " días";
  return f.toLocaleDateString("es-ES", { day: "numeric", month: "short", ...(y !== hoy.getFullYear() ? { year: "numeric" } : {}) }); };
export const hoyISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
export const euros = (n) => n == null ? "" : Number(n).toLocaleString("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: Number(n) % 1 ? 2 : 0 });

/** (9-12) Él: «no deja seleccionar la ubicación… al pulsar a veces se pilla». Con el teclado abierto, al tocar una opción
 *  se cierra el teclado, la ventana se recoloca y el «click» se pierde. Esto elige al LEVANTAR el dedo si apenas se
 *  movió (el pointerup va a la misma opción aunque se mueva debajo), y deja el click para el teclado y el ratón. */
export function toque(fn) {
  // (el estado va en el propio botón: la ventana se vuelve a pintar entre bajar y levantar el dedo)
  const st = (el) => el.__toque || (el.__toque = { x: 0, y: 0, id: null, hecho: false });
  return {
    onPointerDown: (e) => { const r = st(e.currentTarget); r.x = e.clientX; r.y = e.clientY; r.id = e.pointerId; r.hecho = false; if (e.pointerType === "mouse") e.preventDefault();
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch (x) {} },
    onPointerUp: (e) => { const r = st(e.currentTarget); if (e.pointerId !== r.id) return; r.id = null;
      if (Math.abs(e.clientX - r.x) < 12 && Math.abs(e.clientY - r.y) < 12) { r.hecho = true; e.preventDefault(); fn(); } },
    onPointerCancel: (e) => { st(e.currentTarget).id = null; },
    onClick: (e) => { const r = st(e.currentTarget); if (r.hecho) { r.hecho = false; return; } fn(); },
  };
}

/** (9-12) Él: «si arrastras para arriba estando en el tope, se tiene que actualizar». Tirar hacia abajo con la página
 *  arriba del todo (y sin ventanas abiertas ni el mapa debajo del dedo) recarga todo. */
export function TirarParaActualizar({ onActualizar }) {
  const [tirado, setTirado] = useState(0), [girando, setGirando] = useState(false);
  const ref = useRef({ y0: null, activo: false, girando: false, tirado: 0 });
  useEffect(() => {
    const r = ref.current, UMBRAL = 70;
    const arriba = () => { const s = document.querySelector("[data-scroll-app]"); return s ? s.scrollTop : window.scrollY; };
    const bloqueado = (t) => document.querySelector(".rf-fondo-ventana") || (t && t.closest && t.closest(".leaflet-container, input, textarea, [data-sin-tirar]"));
    const ini = (e) => { if (r.girando || arriba() > 0 || e.touches.length !== 1 || bloqueado(e.target)) { r.y0 = null; return; } r.y0 = e.touches[0].clientY; r.activo = false; };
    const mover = (e) => {
      if (r.y0 == null) return;
      const d = e.touches[0].clientY - r.y0;
      if (d <= 0 || arriba() > 0) { if (r.activo) { r.activo = false; r.tirado = 0; setTirado(0); } return; }
      r.activo = true; r.tirado = Math.min(120, d * 0.5); setTirado(r.tirado);
      if (e.cancelable) e.preventDefault();
    };
    const fin = async () => {
      if (r.y0 == null) return;
      r.y0 = null;
      const listo = r.activo && r.tirado >= UMBRAL * 0.5 * 1.6;
      r.activo = false; r.tirado = 0; setTirado(0);
      if (!listo) return;
      r.girando = true; setGirando(true);
      try { await onActualizar(); } catch (x) {}
      r.girando = false; setGirando(false);
    };
    window.addEventListener("touchstart", ini, { passive: true });
    window.addEventListener("touchmove", mover, { passive: false });
    window.addEventListener("touchend", fin); window.addEventListener("touchcancel", fin);
    return () => { window.removeEventListener("touchstart", ini); window.removeEventListener("touchmove", mover); window.removeEventListener("touchend", fin); window.removeEventListener("touchcancel", fin); };
  }, [onActualizar]);
  const alto = girando ? 48 : tirado;
  if (!alto) return null;
  const listo = tirado >= 56;
  return <div aria-live="polite" style={{ height: alto, display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", transition: girando || !tirado ? "height .2s" : "none", flex: "none", margin: "-14px 0 0" }}>
    <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--card)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", color: listo || girando ? ROJO : "var(--text-3)",
      transform: girando ? undefined : "rotate(" + Math.round(tirado * 3) + "deg)", animation: girando ? "rfo-girar .8s linear infinite" : "none" }}>
      <Ic n="refrescar" tam={18} grueso={2.4} /></span>
    {!girando && <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)", marginLeft: 8 }}>{listo ? "Suelta para actualizar" : "Tira para actualizar"}</span>}
  </div>;
}
