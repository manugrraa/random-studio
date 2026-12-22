/* RandomFit (2-12): la comunidad privada. Él: «que haya un feed en el que salga el día de cada uno… aleatoriamente no:
 * sin algoritmo, simplemente por orden, para que no se priorice a unos que a otros… privado». Y: «para la foto de perfil,
 * personajes: maniquíes de diferentes colores» (de momento el busto del maniquí en su color; las poses, más adelante).
 *  - Feed: las tarjetas de todos por hora, la más nueva arriba (40 y «Ver más»). Se carga al abrir y con «Actualizar»:
 *    nada de sondeos cada pocos segundos (la base de datos gratis se satura).
 *  - Perfil de alguien: sus tarjetas.
 *  - Manu (admin): las solicitudes pendientes con Aprobar / Rechazar y la lista de gente. */
import React from "react";
import { api } from "./social";
import { Boton, Entrada, fechaCorta, Ic, miles, mmss, NARANJA, NARANJA_SUAVE, ROJO, Tarjeta, Vacio, Ventana, VERDE, tx, useMovil } from "./ui";
const { useState, useEffect, useCallback } = React;

import { Avatar, COLORES, Nombre } from "./avatar";
export { Avatar, COLORES };

const hace = (iso) => {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 3600) return "hace " + Math.max(1, Math.round(s / 60)) + " min";
  if (s < 86400) return "hace " + Math.round(s / 3600) + " h";
  return fechaCorta(String(iso).slice(0, 10));
};

/** Una tarjeta del feed: quién, la rutina, duración, volumen, los ejercicios y los récords. */
export function TarjetaFeed({ fila, usuario, onPerfil, yo, admin, toast, onBorrada }) {
  const t = fila.tarjeta || {}, u = usuario || {};
  const [todo, setTodo] = useState(false), [recsTodos, setRecsTodos] = useState(false), movil = useMovil();
  // (2-12) él: «que se pueda dar like y comentar»
  const [likes, setLikes] = useState(fila.likes || 0), [megusta, setMegusta] = useState(!!fila.megusta), [ncom, setNcom] = useState(fila.comentarios || 0), [verCom, setVerCom] = useState(false);
  const darLike = async () => {
    const si = !megusta; setMegusta(si); setLikes(n => Math.max(0, n + (si ? 1 : -1)));
    try { const j = await api("like", { id: fila.id, si }); setLikes(j.likes); setMegusta(j.megusta); }
    catch (e) { setMegusta(!si); setLikes(n => Math.max(0, n + (si ? -1 : 1))); toast && toast(e.message); }
  };
  const ejs = t.ejercicios || [];
  const [menu, setMenu] = useState(false);
  // (2-12) el administrador modera el feed: puede borrar cualquier publicación
  const borrarPub = async () => { setMenu(false); if (!confirm("¿Borrar esta publicación del feed? (El entreno sigue en el historial de esa persona.)")) return;
    try { await api("admin_borrar_publicacion", { id: fila.id }); toast && toast("Publicación borrada"); onBorrada && onBorrada(fila.id); } catch (e) { toast && toast(e.message); } };
  return (
    <Tarjeta pad={14}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
        <button onClick={() => onPerfil && onPerfil(fila.usuario_id)} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", background: "none", border: "none", color: "inherit", padding: 0, flex: 1, minWidth: 0 }}>
          <Avatar maniqui={u.maniqui} tam={42} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <Nombre u={u} estilo={{ fontWeight: 800, fontSize: tx(15) }} />
            <div style={{ fontSize: tx(12), color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.usuario ? "@" + u.usuario + " · " : ""}{hace(fila.creado)}</div>
          </div>
        </button>
        {admin && <button className="rf-toque" onClick={() => setMenu(!menu)} title="Opciones" style={{ background: "none", border: "none", color: "var(--text-3)", fontSize: 20, lineHeight: 1, padding: "2px 6px" }}>⋯</button>}
      </div>
      {menu && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Boton peque tipo="rojo" icono="basura" onClick={borrarPub}>Borrar publicación</Boton><Boton peque tipo="nada" onClick={() => setMenu(false)}>Cancelar</Boton></div>}
      <div style={{ fontWeight: 800, fontSize: 17, overflowWrap: "anywhere" }}>{t.nombre || "Entreno"}</div>
      <div style={{ display: "flex", gap: "6px 18px", fontSize: tx(13), color: "var(--text-2)", flexWrap: "wrap" }}>
        <span><b style={{ color: "var(--text)", fontSize: tx(15) }}>{t.min || 0}</b> min</span>
        <span><b style={{ color: "var(--text)", fontSize: tx(15) }}>{miles(t.vol || 0)}</b> kg</span>
        <span><b style={{ color: "var(--text)", fontSize: tx(15) }}>{t.series || 0}</b> {t.series === 1 ? "serie" : "series"}</span>
      </div>
      {(t.records || []).length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 3, fontSize: tx(13), color: VERDE }}>
        {(movil && !recsTodos && t.records.length > 3 ? t.records.slice(0, 2) : t.records).map((r, i) => <span key={i} style={{ display: "flex", gap: 6 }}><Ic n="trofeo" tam={14} /> <span><b>{r.nombre}</b>: {(r.que || []).join(", ")}</span></span>)}
        {/* (22-12) en el móvil, seis récords seguidos tapaban el entreno: los dos primeros y el resto a un toque */}
        {movil && t.records.length > 3 && <button className="rf-enlace" onClick={() => setRecsTodos(!recsTodos)} style={{ alignSelf: "flex-start", color: VERDE, fontWeight: 700 }}>{recsTodos ? "Ver menos" : "Ver los " + t.records.length + " récords"}</button>}</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
        {(todo ? ejs : ejs.slice(0, 4)).map((e, i) => (
          <div key={i} style={{ fontSize: tx(13.5), display: "flex", gap: 8, minWidth: 0 }}>
            <span style={{ flex: 1, minWidth: 0, color: "var(--text)", overflowWrap: "anywhere" }}>{e.nombre}</span>
            <span style={{ color: "var(--text-3)", whiteSpace: "nowrap" }}>{(e.series || []).filter(s => s.t !== "a").length} × {(() => { const ss = (e.series || []).filter(s => s.t !== "a"); const m = ss.reduce((a, s) => (s.kg || 0) > (a.kg || 0) ? s : a, ss[0] || {}); return e.tipo === "cardio" ? (m.min || 0) + " min" : e.tipo === "tiempo" ? (m.seg || 0) + " s" : (m.kg ? String(m.kg).replace(".", ",") + " kg × " : "") + (m.reps || 0); })()}</span>
          </div>))}
        {ejs.length > 4 && <button className="rf-enlace" onClick={() => setTodo(!todo)} style={{ alignSelf: "flex-start", fontSize: tx(12.5), color: NARANJA, fontWeight: 700, background: "none", border: "none", padding: 0 }}>{todo ? "Ver menos" : "Ver los " + ejs.length + " ejercicios"}</button>}
      </div>
      <div style={{ display: "flex", gap: 18, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
        <button className="rf-toque" aria-label="Me gusta" onClick={darLike} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", padding: 0, color: megusta ? "#EF4444" : "var(--text-2)", fontWeight: 700, fontSize: tx(14) }}>
          <Ic n="corazon" tam={21} relleno={megusta} color={megusta ? "#EF4444" : "currentColor"} />{likes || ""}</button>
        <button className="rf-toque" aria-label="Comentarios" onClick={() => setVerCom(true)} style={{ display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", padding: 0, color: "var(--text-2)", fontWeight: 700, fontSize: tx(14) }}>
          <Ic n="comentario" tam={21} />{ncom || ""}</button>
      </div>
      {verCom && <Comentarios fila={fila} titulo={t.nombre} yo={yo} admin={admin} toast={toast} onCerrar={() => setVerCom(false)} onCuenta={setNcom} />}
    </Tarjeta>);
}

/** Los comentarios de una tarjeta: leer, escribir, responder, dar like y borrar los tuyos (Manu, cualquiera).
 *  (2-12, él: «y responder a los comentarios y dar like a los comentarios») Las respuestas cuelgan del comentario de arriba
 *  (un solo nivel, como en Instagram) y empiezan con @usuario de a quien contestas. */
function Comentarios({ fila, titulo, yo, admin, toast, onCerrar, onCuenta }) {
  const [cs, setCs] = useState(null), [us, setUs] = useState({}), [txt, setTxt] = useState(""), [enviando, setEnviando] = useState(false), [error, setError] = useState("");
  const [resp, setResp] = useState(null);             // { id, nombre, usuario }: a quién contesta
  const entrada = React.useRef(null);
  const cargar = useCallback(() => api("comentarios", { id: fila.id }).then(j => { setCs(j.comentarios); setUs(j.usuarios); onCuenta(j.comentarios.length); }).catch(e => setError(e.message)), [fila.id]);
  useEffect(() => { cargar(); }, [cargar]);
  const enviar = async () => {
    const t = txt.trim(); if (!t || enviando) return;
    setEnviando(true);
    try { await api("comentar", { id: fila.id, texto: t, respuesta_a: resp ? resp.id : null }); setTxt(""); setResp(null); await cargar(); } catch (e) { toast && toast(e.message); }
    setEnviando(false);
  };
  const borrar = async (c) => { if (!confirm("¿Borrar este comentario?" + (c.respuesta_a ? "" : " Sus respuestas también se borran."))) return; try { await api("borrar_comentario", { cid: c.id }); cargar(); } catch (e) { toast && toast(e.message); } };
  const like = async (c) => {
    const si = !c.megusta;
    setCs(l => l.map(x => x.id === c.id ? { ...x, megusta: si, likes: Math.max(0, (x.likes || 0) + (si ? 1 : -1)) } : x));
    try { const j = await api("like_com", { cid: c.id, si }); setCs(l => l.map(x => x.id === c.id ? { ...x, likes: j.likes, megusta: j.megusta } : x)); }
    catch (e) { setCs(l => l.map(x => x.id === c.id ? { ...x, megusta: !si, likes: Math.max(0, (x.likes || 0) + (si ? -1 : 1)) } : x)); toast && toast(e.message); }
  };
  const responder = (c) => {
    const u = us[c.usuario_id] || {};
    setResp({ id: c.id, nombre: u.nombre || u.usuario || "alguien", usuario: u.usuario });
    if (u.usuario && !(yo && yo.id === c.usuario_id)) setTxt(t => t.startsWith("@" + u.usuario) ? t : "@" + u.usuario + " " + t);
    setTimeout(() => entrada.current && entrada.current.focus(), 50);
  };
  const principales = (cs || []).filter(c => !c.respuesta_a || !(cs || []).some(x => x.id === c.respuesta_a));
  const respuestasDe = (id) => (cs || []).filter(c => c.respuesta_a === id);
  const uno = (c, hijo) => { const u = us[c.usuario_id] || {}; const mio = yo && c.usuario_id === yo.id; return (
    <div key={c.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", marginLeft: hijo ? 44 : 0 }}>
      <Avatar maniqui={u.maniqui} tam={hijo ? 28 : 34} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: tx(13), display: "flex", alignItems: "center", gap: 4, minWidth: 0 }}><Nombre u={u} estilo={{ fontWeight: 700, fontSize: tx(13) }} /> <span style={{ color: "var(--text-3)", whiteSpace: "nowrap" }}>· {hace(c.creado)}</span></div>
        <div style={{ fontSize: tx(14.5), lineHeight: 1.45, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{String(c.texto).split(/(@[a-z0-9_.]+)/).map((p, i) => p.startsWith("@") ? <b key={i} style={{ color: NARANJA }}>{p}</b> : p)}</div>
        <div style={{ display: "flex", gap: 16, marginTop: 4, fontSize: tx(12.5), fontWeight: 700, color: "var(--text-3)" }}>
          <button className="rf-enlace" onClick={() => responder(c)} style={{ background: "none", border: "none", padding: 0, color: "inherit", fontWeight: 700 }}>Responder</button>
          {(mio || admin) && <button className="rf-enlace" onClick={() => borrar(c)} style={{ background: "none", border: "none", padding: 0, color: "inherit", fontWeight: 700 }}>Borrar</button>}
        </div>
      </div>
      <button className="rf-toque" onClick={() => like(c)} title={c.megusta ? "Quitar el me gusta" : "Me gusta"} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, background: "none", border: "none", padding: "2px 0 0", color: c.megusta ? "#EF4444" : "var(--text-3)", fontSize: tx(11), fontWeight: 700, minWidth: 24 }}>
        <Ic n="corazon" tam={16} relleno={!!c.megusta} color={c.megusta ? "#EF4444" : "currentColor"} />{c.likes || ""}</button>
    </div>); };
  return (
    <Ventana titulo={"Comentarios" + (titulo ? " · " + titulo : "")} onCerrar={onCerrar} ancho={520}
      pie={<div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
        {resp && <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: tx(12.5), color: "var(--text-2)" }}>
          <span style={{ flex: 1 }}>Respondiendo a <b>{resp.nombre}</b></span>
          <button onClick={() => { setResp(null); if (resp.usuario) setTxt(t => t.replace(new RegExp("^@" + resp.usuario.replace(/\./g, "\\.") + "\\s?"), "")); }} style={{ background: "none", border: "none", color: "var(--text-3)", padding: 2 }}><Ic n="x" tam={14} /></button>
        </div>}
        <div style={{ display: "flex", gap: 8 }}>
          <Entrada ref={entrada} value={txt} onChange={e => setTxt(e.target.value)} onKeyDown={e => { if (e.key === "Enter") enviar(); }} placeholder={resp ? "Tu respuesta…" : "Escribe un comentario…"} maxLength={500} />
          <Boton tipo="naranja" onClick={enviar} disabled={!txt.trim() || enviando}>{enviando ? "…" : "Enviar"}</Boton>
        </div>
      </div>}>
      {error && <div style={{ color: ROJO, fontSize: tx(13.5) }}>{error}</div>}
      {!cs && !error && <div style={{ color: "var(--text-3)", fontSize: tx(13.5) }}>Cargando…</div>}
      {cs && !cs.length && <div style={{ color: "var(--text-3)", fontSize: tx(14) }}>Nadie ha comentado todavía. Sé el primero.</div>}
      {principales.map(c => <div key={c.id} style={{ display: "flex", flexDirection: "column", gap: 10 }}>{uno(c, false)}{respuestasDe(c.id).map(r => uno(r, true))}</div>)}
    </Ventana>);
}

/** El perfil de alguien: su maniquí y sus entrenos publicados. */
function PerfilDe({ id, onCerrar, yo, admin, toast }) {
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
          <div style={{ minWidth: 0 }}><Nombre u={u} estilo={{ fontWeight: 800, fontSize: 19 }} /><div style={{ color: "var(--text-3)", fontSize: tx(13) }}>@{u.usuario}</div>
            <div style={{ color: "var(--text-2)", fontSize: tx(13), marginTop: 4 }}>{d.feed.length} {d.feed.length === 1 ? "entreno publicado" : "entrenos publicados"}</div></div>
        </div>
        {d.feed.map(f => <TarjetaFeed key={f.id} fila={f} usuario={u} yo={yo} admin={admin} toast={toast} onBorrada={(id) => setD(x => ({ ...x, feed: x.feed.filter(y => y.id !== id) }))} />)}
        {!d.feed.length && <Vacio icono="historial" texto="Todavía no ha publicado ningún entreno." />}
      </>}
    </Ventana>);
}

export function Comunidad({ yo, admin, toast, irAdmin }) {
  const [pendientes, setPendientes] = useState(0);
  useEffect(() => { if (admin) api("admin_resumen").then(j => setPendientes(j.resumen.pendientes)).catch(() => {}); }, [admin]);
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
      <div style={{ display: "flex", flexDirection: "column", gap: 12, gridColumn: "1 / -1", minWidth: 0, maxWidth: 680, width: "100%", margin: "0 auto" }}>
        {admin && pendientes > 0 && <button onClick={irAdmin} style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 12, border: "1px solid rgba(251,191,36,.4)", background: "rgba(251,191,36,.1)", color: "#FBBF24", fontWeight: 800, fontSize: tx(14), textAlign: "left" }}>
          <span style={{ flex: 1 }}>{pendientes} {pendientes === 1 ? "persona quiere entrar" : "personas quieren entrar"}</span><span>Abrir el panel</span></button>}
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <Avatar maniqui={yo && yo.maniqui} tam={36} />
          <div style={{ flex: 1, minWidth: 0, fontSize: tx(13.5), color: "var(--text-2)" }}>Al terminar un entreno se publica aquí solo. Por orden de llegada, sin algoritmo.</div>
          <Boton peque onClick={() => cargar(false)} disabled={cargando}>{cargando ? "…" : "Actualizar"}</Boton>
        </div>
        {error && <div style={{ color: ROJO, fontSize: tx(13.5) }}>{error}</div>}
        {feed && feed.map(f => <TarjetaFeed key={f.id} fila={f} usuario={us[f.usuario_id]} onPerfil={setPerfil} yo={yo} admin={admin} toast={toast} onBorrada={(id) => setFeed(l => l.filter(x => x.id !== id))} />)}
        {feed && !feed.length && <Vacio icono="entrenador" texto="Aún no hay entrenos publicados. Termina uno y saldrá el primero." />}
        {feed && feed.length > 0 && !fin && <Boton onClick={() => cargar(true)} disabled={cargando}>Ver más</Boton>}
      </div>
      {perfil && <PerfilDe id={perfil} onCerrar={() => setPerfil(null)} yo={yo} admin={admin} toast={toast} />}
    </div>);
}
