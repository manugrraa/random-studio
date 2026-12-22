/* RandomCash (30-11): piezas comunes de la interfaz (tarjetas, botones, ventanas, gráficas en SVG). */
import React from "react";
import { aFecha, euros, eurosCorto } from "./modelo";
const { useState, useEffect, useRef, useCallback, useLayoutEffect } = React;

/** ¿Pantalla de móvil? (el mismo corte que los estilos: 820 px). Cambia solo al girar o al estrechar la ventana. */
export function useMovil() {
  const [si, setSi] = useState(() => !!window.matchMedia && window.matchMedia("(max-width: 820px)").matches);
  useEffect(() => { const q = window.matchMedia("(max-width: 820px)"), h = () => setSi(q.matches); h(); q.addEventListener("change", h); return () => q.removeEventListener("change", h); }, []);
  return si;
}
/** Lo que tapa el teclado del móvil (px). En el iPhone el teclado va ENCIMA de la página: sin esto, «Guardar» quedaba debajo. */
export function useTeclado() {
  const [px, setPx] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport; if (!vv) return;
    const h = () => { const n = Math.round(window.innerHeight - vv.height - vv.offsetTop); setPx(n > 90 && vv.scale < 1.05 ? n : 0); };
    vv.addEventListener("resize", h); vv.addEventListener("scroll", h); return () => { vv.removeEventListener("resize", h); vv.removeEventListener("scroll", h); };
  }, []);
  return px;
}
const TACTIL = typeof window !== "undefined" && !!window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
/** Guarda un archivo: en el móvil, la hoja de compartir (en el iPhone la descarga de un blob no va bien); en el PC, descarga. */
export async function guardarArchivo(f) {
  if (!window.studioFS && TACTIL && navigator.canShare && navigator.canShare({ files: [f] })) return navigator.share({ files: [f], title: f.name });
  const a = document.createElement("a"), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}
export const VERDE = "#22C55E", VERDE_SUAVE = "rgba(34,197,94,0.12)", ROJO = "#F87171", ROJO_SUAVE = "rgba(248,113,113,0.12)";
export const colorImporte = (n) => n > 0 ? VERDE : n < 0 ? ROJO : "var(--text-2)";
export const conSigno = (n, oculto) => oculto ? "•••• €" : Math.abs(n) < 0.005 ? euros(0) : (n > 0 ? "+" : n < 0 ? "−" : "") + euros(Math.abs(n));

export function Logo({ tam = 22 }) {
  return <span style={{ fontFamily: "Sora, Inter, sans-serif", fontWeight: 800, fontSize: tam, letterSpacing: -0.5, whiteSpace: "nowrap" }}>
    <span style={{ color: "#fff" }}>Random</span><span style={{ color: VERDE }}>Cash</span></span>;
}

export function Tarjeta({ titulo, accion, children, style, pad = 16 }) {
  return (
    <section style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: pad, display: "flex", flexDirection: "column", gap: 12, minWidth: 0, ...style }}>
      {(titulo || accion) && <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 700, color: "var(--text-2)", flex: 1 }}>{titulo}</h3>{accion}</div>}
      {children}
    </section>);
}

export function Boton({ children, onClick, tipo = "normal", disabled, style, title, peque, type = "button" }) {
  const t = { verde: { background: VERDE, color: "#04150a", border: "1px solid " + VERDE }, rojo: { background: ROJO_SUAVE, color: ROJO, border: "1px solid rgba(248,113,113,.35)" },
    normal: { background: "var(--card-2)", color: "var(--text)", border: "1px solid var(--border)" }, nada: { background: "transparent", color: "var(--text-2)", border: "1px solid transparent" } }[tipo];
  return <button type={type} onClick={onClick} disabled={disabled} title={title}
    style={{ ...t, borderRadius: 11, padding: peque ? "6px 10px" : "10px 14px", fontSize: peque ? 12.5 : 14, fontWeight: 700, cursor: disabled ? "default" : "pointer", opacity: disabled ? .5 : 1, whiteSpace: "nowrap", ...style }}>{children}</button>;
}

/** Los botones de una ventana: pegados abajo, siempre a la vista (también con el teclado abierto). */
export function Pie({ children }) {
  return <div className="rc-pie" style={{ position: "sticky", bottom: "calc(-18px - env(safe-area-inset-bottom, 0px))", zIndex: 3, margin: "0 -18px calc(-18px - env(safe-area-inset-bottom, 0px))", padding: "10px 18px calc(14px + env(safe-area-inset-bottom, 0px))", background: "var(--bg-2)", display: "flex", gap: 8, alignItems: "center" }}>{children}</div>;
}
export function Ventana({ titulo, nombre, onCerrar, children, ancho = 480 }) {
  const teclado = useTeclado();
  useEffect(() => { const a = document.activeElement; if (teclado && a && a.closest && a.closest(".rc-ventana")) a.scrollIntoView({ block: "center" }); }, [teclado]);
  useEffect(() => { const h = (e) => { if (e.key === "Escape") onCerrar(); }; window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h); }, [onCerrar]);
  // (22-12) Norma suya: una ventana de edición NO se cierra al pulsar fuera (se perdía lo escrito). Solo con la ✕, «Cancelar» o Escape;
  // por eso la cabecera se queda siempre a la vista, aunque el formulario sea largo. La usa también el perfil Manu
  return (
    <div style={{ position: "fixed", inset: "0 0 " + teclado + "px 0", zIndex: 100, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "flex-end", justifyContent: "center" }} className="rc-fondo-ventana">
      <div role="dialog" aria-modal="true" aria-label={nombre || (typeof titulo === "string" ? titulo : undefined)} className="rc-ventana"
        style={{ width: "min(" + ancho + "px, 100%)", maxHeight: teclado ? "calc(100% - 8px)" : "92dvh", boxSizing: "border-box", overflow: "auto", background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: "20px 20px 0 0",
          padding: "18px 18px calc(18px + env(safe-area-inset-bottom, 0px))", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ display: "flex", alignItems: "center", position: "sticky", top: -18, zIndex: 3, margin: "-18px -18px -4px", padding: "10px 8px 6px 18px", background: "var(--bg-2)" }}>
          <b style={{ fontSize: 17, flex: 1, minWidth: 0 }}>{titulo}</b>
          <button type="button" onClick={onCerrar} style={{ fontSize: 18, color: "var(--text-3)", padding: 0, width: 44, height: 44, flex: "none" }} title="Cerrar" aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>);
}

export function Campo({ etiqueta, children, ayuda }) {
  return <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, fontWeight: 600, color: "var(--text-2)" }}>
    {etiqueta}{children}{ayuda && <span style={{ fontWeight: 400, color: "var(--text-3)", fontSize: 12 }}>{ayuda}</span>}</label>;
}
export const estiloInput = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: TACTIL ? 16 : 15, width: "100%", boxSizing: "border-box", fontFamily: "inherit", minWidth: 0 };
export const Entrada = (p) => <input {...p} style={{ ...estiloInput, ...(p.style || {}) }} onKeyDown={e => { e.stopPropagation(); p.onKeyDown && p.onKeyDown(e); }} />;
export const Selector = ({ children, ...p }) => <select {...p} style={{ ...estiloInput, ...(p.style || {}) }}>{children}</select>;

export function Chips({ opciones, valor, onCambio }) {
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
    {opciones.map(o => { const on = o.id === valor; return <button key={o.id} onClick={() => onCambio(o.id)} type="button"
      style={{ borderRadius: 99, padding: "6px 11px", fontSize: 13, fontWeight: 600, border: "1px solid " + (on ? VERDE : "var(--border)"), background: on ? VERDE_SUAVE : "var(--card)", color: on ? VERDE : "var(--text)" }}>
      {o.emoji ? o.emoji + " " : ""}{o.nombre}</button>; })}
  </div>;
}

export function Vacio({ emoji, texto, children }) {
  return <div style={{ textAlign: "center", padding: "26px 12px", color: "var(--text-3)", display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
    <span style={{ fontSize: 34 }}>{emoji}</span><span style={{ fontSize: 14, maxWidth: 340, lineHeight: 1.5 }}>{texto}</span>{children}</div>;
}

/** La evolución del dinero: línea con área, verde si sube en el tramo y roja si baja. */
export function GraficaSaldo({ puntos, oculto, alto = 170 }) {
  // (1-12) se mide el hueco de verdad (y cada vez que cambia el elemento): antes, si al montarse medía 0, se quedaba en 600 px
  // y en el móvil solo se veía la mitad izquierda de la gráfica
  const ref = useRef(null), [el, setEl] = useState(null);
  const ponRef = useCallback((r) => { ref.current = r; setEl(r); }, []);
  const [ancho, setAncho] = useState(0);
  const [sobre, setSobre] = useState(null);
  useLayoutEffect(() => {
    if (!el) return;
    const medir = () => { const w = Math.round(el.getBoundingClientRect().width); if (w > 0) setAncho(w); };
    medir(); const ro = new ResizeObserver(medir); ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  if (!puntos || puntos.length < 2) return <div ref={ponRef} style={{ height: alto, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)", fontSize: 13 }}>Cuando haya movimientos, aquí verás cómo crece tu dinero.</div>;
  const t0 = aFecha(puntos[0].fecha).getTime(), t1 = Math.max(aFecha(puntos[puntos.length - 1].fecha).getTime(), t0 + 86400000);
  const vs = puntos.map(p => p.saldo); let mn = Math.min(...vs), mx = Math.max(...vs); if (mx - mn < 1) { mx += 1; mn -= 1; }
  const m = (mx - mn) * 0.1; mn -= m; mx += m;
  const izq = 4, der = 4, arr = 8, ab = 22, W = ancho, H = alto;
  const x = (f) => izq + (aFecha(f).getTime() - t0) / (t1 - t0) * (W - izq - der);
  const y = (v) => arr + (1 - (v - mn) / (mx - mn)) * (H - arr - ab);
  let d = ""; puntos.forEach((p, i) => { const px = x(p.fecha), py = y(p.saldo); d += i ? " H" + px.toFixed(1) + " V" + py.toFixed(1) : "M" + px.toFixed(1) + " " + py.toFixed(1); });
  const sube = puntos[puntos.length - 1].saldo >= puntos[0].saldo, col = sube ? VERDE : ROJO;
  const area = d + " V" + (H - ab) + " H" + x(puntos[0].fecha).toFixed(1) + " Z";
  const etis = [0, 0.5, 1].map(k => new Date(t0 + (t1 - t0) * k));
  const mover = (e) => {
    const r = ref.current.getBoundingClientRect(), cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
    const t = t0 + (cx - izq) / (W - izq - der) * (t1 - t0); let mej = puntos[0];
    let antes = null;
    for (const p of puntos) if (aFecha(p.fecha).getTime() <= t) { if (p.fecha !== mej.fecha) antes = mej; mej = p; }
    // (1-12) varios puntos el mismo día: el último es como acabó; el máximo del día (contando cómo empezó) es el pico
    const delDia = puntos.filter(p => p.fecha === mej.fecha).map(p => p.saldo);
    // solo es «pico» si subió por encima de como empezó el día y acabó por debajo (un día de solo gastos no tiene pico)
    const pico = Math.max(...delDia), empezo = antes && antes.fecha !== mej.fecha ? antes.saldo : -Infinity;
    setSobre({ ...mej, pico: pico > mej.saldo + 0.005 && pico > empezo + 0.005 ? pico : null });
  };
  return (
    <div ref={ponRef} style={{ position: "relative", width: "100%", minHeight: alto }} onMouseMove={mover} onTouchMove={mover} onMouseLeave={() => setSobre(null)} onTouchEnd={() => setSobre(null)}>
      <svg width={W} height={H} style={{ display: "block" }}>
        <defs><linearGradient id="rcArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={col} stopOpacity=".28" /><stop offset="1" stopColor={col} stopOpacity="0" /></linearGradient></defs>
        {mn < 0 && mx > 0 && <line x1={izq} x2={W - der} y1={y(0)} y2={y(0)} stroke="var(--border-2)" strokeDasharray="3 4" />}
        <path d={area} fill="url(#rcArea)" />
        <path d={d} fill="none" stroke={col} strokeWidth="2.2" strokeLinejoin="round" />
        {sobre && <><line x1={x(sobre.fecha)} x2={x(sobre.fecha)} y1={arr} y2={H - ab} stroke="var(--text-3)" strokeDasharray="2 3" /><circle cx={x(sobre.fecha)} cy={y(sobre.saldo)} r="4" fill={col} /></>}
        {etis.map((e, i) => <text key={i} x={i === 0 ? izq : i === 2 ? W - der : W / 2} y={H - 6} fontSize="10.5" fill="var(--text-3)" textAnchor={i === 0 ? "start" : i === 2 ? "end" : "middle"}>
          {e.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: (t1 - t0) > 300 * 86400000 ? "2-digit" : undefined })}</text>)}
      </svg>
      {sobre && <div style={{ position: "absolute", top: 0, left: Math.min(Math.max(x(sobre.fecha) - 60, 0), W - 130), background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 8, padding: "4px 8px", fontSize: 12, pointerEvents: "none", whiteSpace: "nowrap" }}>
        <b>{euros(sobre.saldo, oculto)}</b> · {aFecha(sobre.fecha).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" })}
        {sobre.pico != null && <div style={{ color: "var(--text-3)" }}>pico del día: <b style={{ color: "var(--text)" }}>{euros(sobre.pico, oculto)}</b></div>}</div>}
    </div>);
}

/** Barras de cada mes: lo que entró (verde) y lo que salió (rojo). */
export function BarrasMeses({ datos, oculto, alto = 150, onElegir, elegido }) {
  const mx = Math.max(1, ...datos.flatMap(d => [d.entra, d.sale]));
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(" + datos.length + ", 1fr)", gap: 6, alignItems: "end", height: alto }}>
      {datos.map(d => (
        <button key={d.mes} onClick={() => onElegir && onElegir(d.mes)} title={d.etiqueta + "\nEntró " + euros(d.entra, oculto) + "\nSalió " + euros(d.sale, oculto)}
          style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end", padding: 0, borderRadius: 8, background: elegido === d.mes ? "var(--card-2)" : "transparent" }}>
          <div style={{ display: "flex", gap: 2, alignItems: "flex-end", height: alto - 22, width: "100%", justifyContent: "center" }}>
            <span style={{ width: "34%", maxWidth: 16, height: Math.max(2, d.entra / mx * (alto - 26)), background: VERDE, borderRadius: "4px 4px 1px 1px" }} />
            <span style={{ width: "34%", maxWidth: 16, height: Math.max(2, d.sale / mx * (alto - 26)), background: ROJO, borderRadius: "4px 4px 1px 1px" }} />
          </div>
          <span style={{ fontSize: 10.5, color: elegido === d.mes ? "var(--text)" : "var(--text-3)", textTransform: "capitalize" }}>{d.etiqueta}</span>
        </button>))}
    </div>);
}

/** Quesito (dona) de los gastos por categoría. */
export function Dona({ partes, oculto, tam = 150, centro }) {
  const total = partes.reduce((a, p) => a + p.valor, 0);
  const R = tam / 2, r = R * 0.62; let ang = -Math.PI / 2;
  const arco = (a0, a1) => {
    const g = a1 - a0 >= Math.PI ? 1 : 0, p = (a, rr) => [R + rr * Math.cos(a), R + rr * Math.sin(a)];
    const [x0, y0] = p(a0, R), [x1, y1] = p(a1, R), [x2, y2] = p(a1, r), [x3, y3] = p(a0, r);
    return `M${x0} ${y0} A${R} ${R} 0 ${g} 1 ${x1} ${y1} L${x2} ${y2} A${r} ${r} 0 ${g} 0 ${x3} ${y3} Z`;
  };
  return (
    <svg width={tam} height={tam} style={{ flex: "none" }}>
      {total <= 0 ? <circle cx={R} cy={R} r={(R + r) / 2} fill="none" stroke="var(--border)" strokeWidth={R - r} />
        : partes.map((p, i) => { const a0 = ang, a1 = ang + p.valor / total * Math.PI * 2 - (partes.length > 1 ? 0.015 : 0); ang += p.valor / total * Math.PI * 2;
          return partes.length === 1 ? <circle key={i} cx={R} cy={R} r={(R + r) / 2} fill="none" stroke={p.color} strokeWidth={R - r} /> : <path key={i} d={arco(a0, Math.max(a0 + 0.001, a1))} fill={p.color} />; })}
      <text x={R} y={R - 2} textAnchor="middle" fontSize="15" fontWeight="800" fill="var(--text)">{oculto ? "•••" : eurosCorto(total)}</text>
      <text x={R} y={R + 15} textAnchor="middle" fontSize="10.5" fill="var(--text-3)">{centro || "gastado"}</text>
    </svg>);
}

/** Una cifra grande con su rótulo. */
export function Cifra({ etiqueta, valor, color, peque, nota }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0 }}>
    <span style={{ fontSize: 12, color: "var(--text-3)", fontWeight: 600 }}>{etiqueta}</span>
    <span style={{ fontSize: peque ? 17 : 22, fontWeight: 800, color: color || "var(--text)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{valor}</span>
    {nota && <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{nota}</span>}
  </div>;
}
