/* RandomFit (2-12): la comunidad privada. Él: «que haya un feed en el que salga el día de cada uno… aleatoriamente no:
 * sin algoritmo, simplemente por orden, para que no se priorice a unos que a otros… privado». Y: «para la foto de perfil,
 * personajes: maniquíes de diferentes colores» (de momento el busto del maniquí en su color; las poses, más adelante).
 *  - Feed: las tarjetas de todos por hora, la más nueva arriba (40 y «Ver más»). Se carga al abrir y con «Actualizar»:
 *    nada de sondeos cada pocos segundos (la base de datos gratis se satura).
 *  - Perfil de alguien: sus tarjetas.
 *  - Manu (admin): las solicitudes pendientes con Aprobar / Rechazar y la lista de gente. */
import React from "react";
import { api } from "./social";
import { Boton, fechaCorta, Ic, miles, mmss, NARANJA, NARANJA_SUAVE, ROJO, Tarjeta, Vacio, Ventana, VERDE } from "./ui";
const { useState, useEffect, useCallback } = React;

export const COLORES = ["#FF7A1A", "#22C55E", "#3B82F6", "#A855F7", "#EF4444", "#EAB308", "#14B8A6", "#EC4899", "#E5E5E5", "#64748B"];

/** La foto de perfil: el busto del maniquí en su color (con pelo si es mujer). */
export function Avatar({ maniqui, tam = 40 }) {
  const m = maniqui || {}, col = m.color || "#64748B", mujer = m.sexo === "mujer";
  return (
    <svg width={tam} height={tam} viewBox="0 0 100 100" style={{ flex: "none", display: "block", borderRadius: "50%", background: "#1c1c21" }}>
      <defs><clipPath id={"av" + tam}><circle cx="50" cy="50" r="50" /></clipPath></defs>
      <g clipPath={"url(#av" + tam + ")"}>
        {mujer && <path d="M30 40 Q28 12 50 12 Q72 12 70 40 Q74 60 66 72 L34 72 Q26 60 30 40 Z" fill="#0f0f12" />}
        <path d={mujer ? "M18 104 Q20 78 38 72 Q50 68 62 72 Q80 78 82 104 Z" : "M10 104 Q12 76 34 70 Q50 66 66 70 Q88 76 90 104 Z"} fill={col} />
        <rect x="43" y="56" width="14" height="16" rx="5" fill={col} />
        <ellipse cx="50" cy="40" rx={mujer ? 15 : 16} ry="19" fill={col} />
        <path d={mujer ? "M18 104 Q20 78 38 72 Q50 68 62 72 Q80 78 82 104" : "M10 104 Q12 76 34 70 Q50 66 66 70 Q88 76 90 104"} fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="2" />
        <path d="M50 74 L50 100" stroke="rgba(0,0,0,.22)" strokeWidth="1.6" />
        {!mujer && <path d="M36 82 Q50 88 64 82" fill="none" stroke="rgba(0,0,0,.22)" strokeWidth="1.6" />}
        {mujer && <path d="M36 84 Q42 90 48 86 M52 86 Q58 90 64 84" fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="1.6" />}
      </g>
    </svg>);
}

const hace = (iso) => {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 3600) return "hace " + Math.max(1, Math.round(s / 60)) + " min";
  if (s < 86400) return "hace " + Math.round(s / 3600) + " h";
  return fechaCorta(String(iso).slice(0, 10));
};

/** Una tarjeta del feed: quién, la rutina, duración, volumen, los ejercicios y los récords. */
export function TarjetaFeed({ fila, usuario, onPerfil }) {
  const t = fila.tarjeta || {}, u = usuario || {};
  const [todo, setTodo] = useState(false);
  const ejs = t.ejercicios || [];
  return (
    <Tarjeta pad={14}>
      <button onClick={() => onPerfil && onPerfil(fila.usuario_id)} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", background: "none", border: "none", color: "inherit", padding: 0 }}>
        <Avatar maniqui={u.maniqui} tam={42} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>{u.nombre || u.usuario || "Alguien"}</div>
          <div style={{ fontSize: 12, color: "var(--text-3)" }}>{u.usuario ? "@" + u.usuario + " · " : ""}{hace(fila.creado)}</div>
        </div>
      </button>
      <div style={{ fontWeight: 800, fontSize: 17 }}>{t.nombre || "Entreno"}</div>
      <div style={{ display: "flex", gap: 18, fontSize: 13, color: "var(--text-2)" }}>
        <span><b style={{ color: "var(--text)", fontSize: 15 }}>{t.min || 0}</b> min</span>
        <span><b style={{ color: "var(--text)", fontSize: 15 }}>{miles(t.vol || 0)}</b> kg</span>
        <span><b style={{ color: "var(--text)", fontSize: 15 }}>{t.series || 0}</b> {t.series === 1 ? "serie" : "series"}</span>
      </div>
      {(t.records || []).length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: 13, color: VERDE }}>
        {t.records.map((r, i) => <span key={i} style={{ display: "flex", gap: 6 }}><Ic n="trofeo" tam={14} /> <span><b>{r.nombre}</b>: {(r.que || []).join(", ")}</span></span>)}</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        {(todo ? ejs : ejs.slice(0, 4)).map((e, i) => (
          <div key={i} style={{ fontSize: 13.5, display: "flex", gap: 8 }}>
            <span style={{ flex: 1, minWidth: 0, color: "var(--text)" }}>{e.nombre}</span>
            <span style={{ color: "var(--text-3)", whiteSpace: "nowrap" }}>{(e.series || []).filter(s => s.t !== "a").length} × {(() => { const ss = (e.series || []).filter(s => s.t !== "a"); const m = ss.reduce((a, s) => (s.kg || 0) > (a.kg || 0) ? s : a, ss[0] || {}); return e.tipo === "cardio" ? (m.min || 0) + " min" : e.tipo === "tiempo" ? (m.seg || 0) + " s" : (m.kg ? String(m.kg).replace(".", ",") + " kg × " : "") + (m.reps || 0); })()}</span>
          </div>))}
        {ejs.length > 4 && <button onClick={() => setTodo(!todo)} style={{ alignSelf: "flex-start", fontSize: 12.5, color: NARANJA, fontWeight: 700, background: "none", border: "none", padding: 0 }}>{todo ? "Ver menos" : "Ver los " + ejs.length + " ejercicios"}</button>}
      </div>
    </Tarjeta>);
}

/** El perfil de alguien: su maniquí y sus entrenos publicados. */
function PerfilDe({ id, onCerrar }) {
  const [d, setD] = useState(null), [error, setError] = useState("");
  useEffect(() => { api("perfil_de", { id }).then(setD).catch(e => setError(e.message)); }, [id]);
  const u = d && d.usuario;
  return (
    <Ventana titulo={u ? (u.nombre || u.usuario) : "Perfil"} onCerrar={onCerrar} ancho={560}>
      {error && <div style={{ color: ROJO }}>{error}</div>}
      {!d && !error && <div style={{ color: "var(--text-3)" }}>Cargando…</div>}
      {u && <>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <Avatar maniqui={u.maniqui} tam={72} />
          <div><div style={{ fontWeight: 800, fontSize: 19 }}>{u.nombre}</div><div style={{ color: "var(--text-3)", fontSize: 13 }}>@{u.usuario}</div>
            <div style={{ color: "var(--text-2)", fontSize: 13, marginTop: 4 }}>{d.feed.length} {d.feed.length === 1 ? "entreno publicado" : "entrenos publicados"}</div></div>
        </div>
        {d.feed.map(f => <TarjetaFeed key={f.id} fila={f} usuario={u} />)}
        {!d.feed.length && <Vacio icono="historial" texto="Todavía no ha publicado ningún entreno." />}
      </>}
    </Ventana>);
}

/** Manu: quién pide entrar y quién está dentro. */
function Gente({ toast }) {
  const [lista, setLista] = useState(null), [error, setError] = useState("");
  const cargar = useCallback(() => api("admin_lista").then(j => setLista(j.usuarios)).catch(e => setError(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);
  const poner = async (u, estado) => { try { await api("admin_estado", { id: u.id, estado }); toast(estado === "aprobado" ? (u.nombre || u.email) + " ya puede entrar" : "Rechazada"); cargar(); } catch (e) { toast(e.message); } };
  if (error) return <Tarjeta titulo="Gente"><div style={{ color: ROJO, fontSize: 13.5 }}>{error}</div></Tarjeta>;
  if (!lista) return null;
  const pend = lista.filter(u => u.estado === "pendiente"), dentro = lista.filter(u => u.estado === "aprobado" && u.id !== "dueno"), fuera = lista.filter(u => u.estado === "rechazado");
  const fila = (u, botones) => (
    <div key={u.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0", borderTop: "1px solid var(--border)" }}>
      <Avatar maniqui={u.maniqui} tam={38} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 14 }}>{u.nombre || u.nombre_google || "Sin nombre"}{u.usuario ? <span style={{ color: "var(--text-3)", fontWeight: 500 }}> · @{u.usuario}</span> : null}</div>
        <div style={{ fontSize: 12, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email || ""}</div>
      </div>
      {botones}
    </div>);
  return (
    <Tarjeta titulo={"Gente" + (pend.length ? " · " + pend.length + " " + (pend.length === 1 ? "solicitud" : "solicitudes") : "")} accion={<button onClick={cargar} style={{ color: "var(--text-3)", background: "none", border: "none" }}><Ic n="reloj" tam={15} /></button>}>
      {pend.map(u => fila(u, <div style={{ display: "flex", gap: 6 }}><Boton peque tipo="verde" onClick={() => poner(u, "aprobado")}>Aprobar</Boton><Boton peque tipo="rojo" onClick={() => poner(u, "rechazado")}>Rechazar</Boton></div>))}
      {!pend.length && <div style={{ fontSize: 13, color: "var(--text-3)" }}>Nadie esperando. Cuando alguien entre con su Google en fit.html, saldrá aquí para que lo apruebes.</div>}
      {dentro.length > 0 && <><div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", marginTop: 4 }}>Dentro ({dentro.length})</div>
        {dentro.map(u => fila(u, <Boton peque tipo="nada" onClick={() => { if (confirm("¿Quitar a " + (u.nombre || u.email) + "? Se borran sus publicaciones del feed.")) poner(u, "rechazado"); }}>Quitar</Boton>))}</>}
      {fuera.length > 0 && <><div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", marginTop: 4 }}>Rechazados ({fuera.length})</div>
        {fuera.map(u => fila(u, <Boton peque onClick={() => poner(u, "aprobado")}>Aprobar</Boton>))}</>}
    </Tarjeta>);
}

export function Comunidad({ yo, admin, toast }) {
  const [feed, setFeed] = useState(null), [us, setUs] = useState({}), [error, setError] = useState(""), [cargando, setCargando] = useState(false), [fin, setFin] = useState(false), [perfil, setPerfil] = useState(null);
  const cargar = useCallback(async (mas) => {
    setCargando(true); setError("");
    try {
      const antes = mas && feed && feed.length ? feed[feed.length - 1].creado : null;
      const j = await api("feed", antes ? { antes } : {});
      setUs(u => ({ ...u, ...j.usuarios })); setFeed(f => mas && f ? [...f, ...j.feed] : j.feed); setFin(j.feed.length < 40);
    } catch (e) { setError(e.message); }
    setCargando(false);
  }, [feed]);
  useEffect(() => { cargar(false); }, []);   // eslint-disable-line
  return (
    <div className="rf-rejilla">
      <div style={{ display: "flex", flexDirection: "column", gap: 12, gridColumn: admin ? "auto" : "1 / -1", minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Avatar maniqui={yo && yo.maniqui} tam={36} />
          <div style={{ flex: 1, fontSize: 13.5, color: "var(--text-2)" }}>Al terminar un entreno se publica aquí solo. Por orden de llegada, sin algoritmo.</div>
          <Boton peque onClick={() => cargar(false)} disabled={cargando}>{cargando ? "…" : "Actualizar"}</Boton>
        </div>
        {error && <div style={{ color: ROJO, fontSize: 13.5 }}>{error}</div>}
        {feed && feed.map(f => <TarjetaFeed key={f.id} fila={f} usuario={us[f.usuario_id]} onPerfil={setPerfil} />)}
        {feed && !feed.length && <Vacio icono="entrenador" texto="Aún no hay entrenos publicados. Termina uno y saldrá el primero." />}
        {feed && feed.length > 0 && !fin && <Boton onClick={() => cargar(true)} disabled={cargando}>Ver más</Boton>}
      </div>
      {admin && <Gente toast={toast} />}
      {perfil && <PerfilDe id={perfil} onCerrar={() => setPerfil(null)} />}
    </div>);
}
