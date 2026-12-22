/* (22-12-2026, 4.177.0) PIEZAS DEL MÓVIL. Él: «que diseñes también todo para móvil, concretamente… a veces lo que está diseñado por
 * ordenador no queda tan bien, aunque sea responsive». Las pantallas del móvil son suyas (src/movil/*.jsx), con estas piezas:
 *  - useMovil(): ¿estamos en un teléfono? (el mismo corte de 760 px que el resto del Studio);
 *  - Hoja: lo que en el PC es una ventana, aquí sube desde abajo, al alcance del pulgar. Con «edita» no se cierra al tocar fuera;
 *  - FilaVideo: un vídeo en una línea cómoda de tocar (52 px o más), con su color, hora, título en dos líneas y estado;
 *  - MenuVideo: lo que en el PC se hace arrastrando (cambiar de día o de estado), con botones. */
import React from "react";
import ReactDOM from "react-dom";
import { Icons, STATUSES } from "../base";
const { useState, useEffect, useRef } = React;

const MQ = "(max-width: 760px)";
export function useMovil() {
  const [si, setSi] = useState(() => !!(window.matchMedia && window.matchMedia(MQ).matches));
  useEffect(() => { if (!window.matchMedia) return; const m = window.matchMedia(MQ), h = () => setSi(m.matches); m.addEventListener("change", h); return () => m.removeEventListener("change", h); }, []);
  return si;
}

const p2 = (n) => String(n).padStart(2, "0");
export const claveDia = (d) => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
export const deClave = (k) => { const [y, m, d] = String(k).split("-").map(Number); return new Date(y, m - 1, d); };
export const masDias = (k, n) => { const d = typeof k === "string" ? deClave(k) : new Date(k); return claveDia(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)); };
export const diaTxt = (k, largo) => { const hoy = claveDia(new Date()); if (k === hoy) return "Hoy"; if (k === masDias(hoy, 1)) return "Mañana"; if (k === masDias(hoy, -1)) return "Ayer";
  const t = deClave(k).toLocaleDateString("es-ES", largo ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short" }); return t.charAt(0).toUpperCase() + t.slice(1); };

export function Hoja({ titulo, sub, onCerrar, children, pie, edita, alto }) {
  const caja = useRef(null), y0 = useRef(null), [baja, setBaja] = useState(0);
  // con la hoja abierta, lo de detrás no se mueve
  useEffect(() => { const b = document.body.style.overflow; document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = b; }; }, []);
  useEffect(() => { const h = (e) => { if (e.key === "Escape") { e.stopPropagation(); onCerrar(); } }; window.addEventListener("keydown", h, true); return () => window.removeEventListener("keydown", h, true); }, [onCerrar]);
  const tirador = {
    onTouchStart: (e) => { y0.current = e.touches[0].clientY; },
    onTouchMove: (e) => { if (y0.current != null) setBaja(Math.max(0, e.touches[0].clientY - y0.current)); },
    onTouchEnd: () => { const b = baja; y0.current = null; setBaja(0); if (b > 110) onCerrar(); },
  };
  return ReactDOM.createPortal(
    <div className="mv-fondo" onClick={edita ? undefined : onCerrar}>
      <div ref={caja} role="dialog" aria-modal="true" aria-label={titulo} className="mv-hoja" onClick={(e) => e.stopPropagation()} style={{ transform: baja ? `translateY(${baja}px)` : undefined, transition: baja ? "none" : undefined, ...(alto ? { height: alto } : {}) }}>
        <div className="mv-hoja-cab" {...tirador}>
          <span className="mv-tirador" />
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="mv-hoja-titulo">{titulo}</div>
              {sub && <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: 2 }}>{sub}</div>}
            </div>
            <button onClick={onCerrar} aria-label="Cerrar" className="mv-ico">{Icons.x}</button>
          </div>
        </div>
        <div className="mv-hoja-dentro">{children}</div>
        {pie && <div className="mv-hoja-pie">{pie}</div>}
      </div>
    </div>, document.body);
}

export function Estado({ v }) { const s = STATUSES[v.status] || STATUSES.idea; return <span className="mv-estado" style={{ color: s.color, background: s.color + "1f" }}>{s.label}</span>; }

export function FilaVideo({ v, formats, onOpen, onMenu, conDia, sinEstado }) {
  const f = (formats || {})[v.format], lista = v.checklist || [], hechas = lista.filter((c) => c.done).length;
  return (
    <div className="mv-fila" style={{ "--c": f ? f.color : "var(--border-2)" }}>
      <button className="mv-fila-cuerpo" onClick={() => onOpen(v)}>
        <span className="mv-fila-titulo">{v.title || "Sin título"}</span>
        <span className="mv-fila-datos">
          {conDia && v.date && <b>{diaTxt(v.date)}</b>}
          {v.date && v.time && <span>{v.time}</span>}
          {f && <span style={{ color: f.color }}>{f.label}</span>}
          {v.type === "directo" ? <span>Directo</span> : v.type === "video" || v.type === "largo" ? <span>Largo</span> : null}
          {lista.length > 0 && hechas > 0 && hechas < lista.length && <span>{hechas}/{lista.length}</span>}
          {!sinEstado && <Estado v={v} />}
        </span>
      </button>
      <button className="mv-ico" onClick={() => onMenu(v)} aria-label={"Opciones de " + v.title}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg></button>
    </div>);
}

export function MenuVideo({ v, onCerrar, onOpen, moverADia, quitarDia, moverAEstado }) {
  const hoy = claveDia(new Date()), hacer = (f) => { f(); onCerrar(); };
  const lunes = masDias(hoy, 7 - ((deClave(hoy).getDay() + 6) % 7));
  return (
    <Hoja titulo={v.title || "Sin título"} sub={v.date ? diaTxt(v.date, true) + (v.time ? ", " + v.time : "") : "Sin día"} onCerrar={onCerrar}>
      <div className="mv-rotulo">Cambiar de día</div>
      <div className="mv-rejilla">
        {[["Hoy", hoy], ["Mañana", masDias(hoy, 1)], ["Lunes", lunes], ...(v.date ? [["Un día más", masDias(v.date, 1)], ["Una semana más", masDias(v.date, 7)]] : [])].filter(([, k]) => k !== v.date).map(([t, k]) =>
          <button key={t} className="mv-op" onClick={() => hacer(() => moverADia(v.id, k))}>{t}</button>)}
        <label className="mv-op" style={{ position: "relative" }}>Otro día…
          <input type="date" value={v.date || ""} onChange={(e) => e.target.value && hacer(() => moverADia(v.id, e.target.value))} style={{ position: "absolute", inset: 0, opacity: 0, width: "100%", height: "100%" }} aria-label="Elegir otro día" /></label>
        {v.date && <button className="mv-op" onClick={() => hacer(() => quitarDia(v.id))}>Quitar el día</button>}
      </div>
      <div className="mv-rotulo">En qué punto está</div>
      <div className="mv-rejilla">
        {Object.entries(STATUSES).map(([k, s]) => <button key={k} className={"mv-op" + (v.status === k ? " on" : "")} aria-pressed={v.status === k} onClick={() => v.status === k ? onCerrar() : hacer(() => moverAEstado(v.id, k))}>
          <span style={{ width: 9, height: 9, borderRadius: 5, background: s.color, flex: "none" }} />{s.label}</button>)}
      </div>
      <button className="mv-boton" style={{ marginTop: 16 }} onClick={() => { onCerrar(); onOpen(v); }}>Abrir la ficha</button>
    </Hoja>);
}
