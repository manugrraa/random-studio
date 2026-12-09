/* RandomFood (9-12-2026): avisos, invitaciones y grupos para descubrir. Él: «que haya notificaciones… cuando alguien del
 * grupo sube una foto… cuando haya que puntuar nota… activar las notificaciones para cuando Claudia suba fotos… no puedas
 * meter a la gente en un grupo sin permiso: solicitud de unión y te la tienen que aceptar, o del revés… grupos públicos o
 * privados… permitir solicitudes o no».
 *  - PanelAvisos: la campana de arriba. Lo último que te ha pasado (60), con «Aceptar / Rechazar» en invitaciones y
 *    solicitudes que siguen pendientes. Al abrirla, todo queda leído.
 *  - TarjetaPush: activar los avisos en este móvil (push), probarlos y quitarlos.
 *  - Invitaciones: en Grupos, las que te han hecho y lo que has pedido tú.
 *  - DescubrirGrupos: los grupos públicos (entras sin esperar) y los privados que admiten solicitudes.
 *  - EtiquetasPendientes (9-12): en Inicio, los platos en los que te han puesto como «Hecho por» y aún no has
 *    aceptado. Él: «Claudia tiene que aceptar aparecer en esa publicación… primero tiene que aceptarse y luego ya sale». */
import React from "react";
import { api, estadoPush, activarPush, quitarPush, esIphone, enPantallaInicio } from "./api";
import { Avatar } from "./avatar";
import { Boton, Entrada, Foto, Ic, ROJO, Vacio, Ventana } from "./ui";
const { useState, useEffect } = React;

export function hace(ts) {
  const s = Math.max(0, (Date.now() - Date.parse(ts)) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return Math.floor(s / 60) + " min";
  if (s < 86400) return Math.floor(s / 3600) + " h";
  if (s < 7 * 86400) return Math.floor(s / 86400) + " d";
  return new Date(ts).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}
const nom = (u) => (u && (u.nombre || (u.usuario ? "@" + u.usuario : ""))) || "Alguien";

/** Lo que dice cada aviso. */
function frase(a, us, comidas, grupos) {
  const b = (t) => <b style={{ color: "var(--text)" }}>{t}</b>;
  const quien = b(nom(us[a.de_id])), plato = (comidas[a.comida_id] && comidas[a.comida_id].plato) || a.texto || "una comida";
  const g = b((grupos[a.grupo_id] && grupos[a.grupo_id].nombre) || a.texto || "un grupo");
  switch (a.tipo) {
    case "comida_grupo": return <>{quien} ha subido «{plato}» en {g}. <span style={{ color: ROJO, fontWeight: 700 }}>Ponle tu nota.</span></>;
    case "comida_seguido": return <>{quien} ha subido «{plato}».</>;
    case "recordatorio": return <><span style={{ color: ROJO, fontWeight: 700 }}>Te falta tu nota</span> en «{plato}».</>;
    case "invitacion": return <>{quien} te invita al grupo {g}.</>;
    case "solicitud": return <>{quien} quiere entrar en {g}.</>;
    case "unido": return <>{quien} ha entrado en {g}.</>;
    case "aceptado": return <>{quien} te ha aceptado en {g}. Ya estás dentro.</>;
    case "comentario": return <>{quien} ha comentado «{plato}»: {a.texto}</>;
    case "respuesta": return <>{quien} te ha respondido: {a.texto}</>;
    case "hecho_por": return <>{quien} dice que <b style={{ color: "#FACC15" }}>«{plato}» lo hiciste tú</b>. Si aceptas, sales en la foto.</>;
    case "hecho_por_si": return <>{quien} ha aceptado salir como quien hizo «{plato}».</>;
    case "hecho_por_no": return <>{quien} no ha querido salir en «{plato}». Se ha quitado la etiqueta.</>;
    default: return <>{a.texto || "Aviso"}</>;
  }
}

export function PanelAvisos({ onCerrar, onComida, onGrupo, onPerfil, onCambio }) {
  const [d, setD] = useState(null), [error, setError] = useState(""), [ocupado, setOcupado] = useState("");
  const cargar = () => api("avisos").then(r => { setD(r); return r; }).catch(e => setError(e.message));
  useEffect(() => { cargar().then(r => { if (r && r.avisos.some(a => !a.leido)) api("avisos_leidos").then(onCambio).catch(() => {}); }); }, []);
  const responder = async (sid, si) => {
    setOcupado(sid); setError("");
    try { await api("solicitud_responder", { sid, si }); await cargar(); onCambio(); } catch (e) { setError(e.message); }
    setOcupado("");
  };
  const pendiente = (sid) => d && d.solicitudes.find(s => s.id === sid);
  const etiqueta = async (cid, si) => {
    setOcupado(cid); setError("");
    try { await api("hecho_por_responder", { id: cid, si }); await cargar(); onCambio(); } catch (e) { setError(e.message); }
    setOcupado("");
  };
  const ir = (a) => {
    if (a.comida_id && d.comidas[a.comida_id]) return onComida(a.comida_id);
    if (a.grupo_id && ["unido", "aceptado", "solicitud"].includes(a.tipo)) return onGrupo(a.grupo_id);
    if (a.de_id) return onPerfil(a.de_id);
  };
  return <Ventana titulo="Avisos" onCerrar={onCerrar} ancho={560}>
    <TarjetaPush />
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    {!d ? <span style={{ fontSize: 13, color: "var(--text-3)" }}>Cargando…</span>
      : !d.avisos.length ? <Vacio icono="campana" texto="Aún no tienes avisos. Aquí saldrá cuando alguien de tus grupos suba algo, te toque poner nota, te inviten a un grupo o te comenten." />
      : <div style={{ display: "flex", flexDirection: "column" }}>
        {d.avisos.map(a => { const s = a.solicitud_id && pendiente(a.solicitud_id), c = a.comida_id && d.comidas[a.comida_id];
          return <div key={a.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 4px", borderBottom: "1px solid var(--border)", background: a.leido ? "transparent" : "rgba(255,77,61,.06)" }}>
            <Avatar u={d.usuarios[a.de_id]} tam={38} onClick={() => a.de_id && onPerfil(a.de_id)} />
            <div onClick={() => ir(a)} style={{ flex: 1, minWidth: 0, cursor: "pointer", display: "flex", flexDirection: "column", gap: 6 }}>
              <span style={{ fontSize: 13.5, lineHeight: 1.45, color: "var(--text-2)", overflowWrap: "anywhere" }}>{frase(a, d.usuarios, d.comidas, d.grupos_info)} <span style={{ color: "var(--text-3)", fontSize: 12 }}>· {hace(a.creado)}</span></span>
              {s && <div style={{ display: "flex", gap: 8 }} onClick={e => e.stopPropagation()}>
                <Boton peque tipo="rojo" disabled={ocupado === s.id} onClick={() => responder(s.id, true)}>Aceptar</Boton>
                <Boton peque disabled={ocupado === s.id} onClick={() => responder(s.id, false)}>Rechazar</Boton></div>}
              {!s && (a.tipo === "invitacion" || a.tipo === "solicitud") && <span style={{ fontSize: 12, color: "var(--text-3)" }}>Ya respondida</span>}
              {a.tipo === "hecho_por" && c && c.etiqueta_pendiente && <div style={{ display: "flex", gap: 8 }} onClick={e => e.stopPropagation()}>
                <Boton peque tipo="rojo" disabled={ocupado === a.comida_id} onClick={() => etiqueta(a.comida_id, true)}>Aceptar</Boton>
                <Boton peque disabled={ocupado === a.comida_id} onClick={() => etiqueta(a.comida_id, false)}>No salir</Boton></div>}
            </div>
            {c && c.foto && <Foto foto={c.foto} peque style={{ width: 44, height: 44, borderRadius: 8, flex: "none" }} />}
          </div>; })}
      </div>}
  </Ventana>;
}

/** Activar los avisos en este móvil. */
export function TarjetaPush() {
  const [e, setE] = useState(null), [ocupado, setOcupado] = useState(false), [msg, setMsg] = useState("");
  const mirar = () => estadoPush().then(setE).catch(() => setE({ posible: false }));
  useEffect(() => { mirar(); }, []);
  if (!e) return null;
  const hacer = async (fn, ok) => { setOcupado(true); setMsg(""); try { await fn(); setMsg(ok); } catch (x) { setMsg(x.message); } setOcupado(false); mirar(); };
  const caja = { display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" };
  const cab = (t, sub) => <div style={{ display: "flex", gap: 10, alignItems: "center" }}><Ic n="campana" tam={22} color={e.activos ? "#4ADE80" : ROJO} />
    <div style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14 }}>{t}</b><div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.4 }}>{sub}</div></div></div>;
  if (!e.posible) return <div style={caja}>{cab("Avisos en el móvil", esIphone() && !enPantallaInicio()
    ? "Para que te lleguen en el iPhone, pon RandomFood en tu pantalla de inicio (Perfil › «Ponla en tu pantalla de inicio») y ábrela desde ahí."
    : "Este navegador no admite avisos. Ábrela en el móvil desde la pantalla de inicio.")}</div>;
  return <div style={caja}>
    {e.activos ? cab("Avisos activados en este móvil", "Te llegan aunque tengas la app cerrada.")
      : cab("Activa los avisos en este móvil", e.permiso === "denied" ? "Los bloqueaste: actívalos en los ajustes del móvil (Notificaciones › RandomFood)." : "Te llegarán aunque tengas la app cerrada: cuando suban algo a tu grupo, te toque poner nota o te inviten.")}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {e.activos ? <><Boton peque disabled={ocupado} onClick={() => hacer(() => api("push_probar"), "Te acabamos de mandar uno de prueba")}>Probar</Boton>
        <Boton peque tipo="nada" disabled={ocupado} onClick={() => hacer(quitarPush, "Avisos quitados en este móvil")}>Quitar</Boton></>
        : e.permiso !== "denied" && <Boton peque tipo="rojo" icono="campana" disabled={ocupado} onClick={() => hacer(activarPush, "Listo: te llegarán los avisos")}>{ocupado ? "Activando…" : "Activar avisos"}</Boton>}
    </div>
    {msg && <span style={{ fontSize: 12.5, color: "var(--text-2)" }}>{msg}</span>}
  </div>;
}

/** En Grupos: las invitaciones que te han hecho y las solicitudes que has mandado tú. */
export function Invitaciones({ solicitudes, usuarios, yoId, onCambio, onPerfil }) {
  const [ocupado, setOcupado] = useState(""), [error, setError] = useState("");
  const mias = solicitudes.filter(s => s.usuario_id === yoId);
  if (!mias.length) return null;
  const responder = async (s, si) => { setOcupado(s.id); setError(""); try { await api("solicitud_responder", { sid: s.id, si }); onCambio(); } catch (e) { setError(e.message); } setOcupado(""); };
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    {mias.map(s => { const g = s.grupo || {};
      return <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, background: s.tipo === "invitacion" ? "rgba(255,77,61,.08)" : "var(--card)", border: "1px solid " + (s.tipo === "invitacion" ? "rgba(255,77,61,.4)" : "var(--border)"), borderLeft: "5px solid " + (g.color || ROJO) }}>
        {s.tipo === "invitacion" && <Avatar u={usuarios[s.de_id]} tam={34} onClick={() => onPerfil(s.de_id)} />}
        <div style={{ flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: 1.4, color: "var(--text-2)" }}>
          {s.tipo === "invitacion" ? <><b style={{ color: "var(--text)" }}>{nom(usuarios[s.de_id])}</b> te invita a <b style={{ color: "var(--text)" }}>{g.nombre || "un grupo"}</b></>
            : <>Has pedido entrar en <b style={{ color: "var(--text)" }}>{g.nombre || "un grupo"}</b>. Falta que alguien de dentro te acepte.</>}
        </div>
        {s.tipo === "invitacion" ? <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <Boton peque tipo="rojo" disabled={ocupado === s.id} onClick={() => responder(s, true)}>Aceptar</Boton>
          <Boton peque disabled={ocupado === s.id} onClick={() => responder(s, false)}>Rechazar</Boton></div>
          : <Boton peque tipo="nada" disabled={ocupado === s.id} onClick={() => responder(s, false)}>Cancelar</Boton>}
      </div>; })}
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </div>;
}

/** Descubrir grupos: públicos (entras sin esperar) y privados que admiten solicitudes (las acepta alguien de dentro). */
export function DescubrirGrupos({ onCambio }) {
  const [q, setQ] = useState(""), [r, setR] = useState(null), [ocupado, setOcupado] = useState(""), [error, setError] = useState(""), [n, setN] = useState(0);
  useEffect(() => { const t = setTimeout(() => api("grupos_buscar", { q }).then(setR).catch(e => setError(e.message)), q ? 350 : 0); return () => clearTimeout(t); }, [q, n]);
  const pedir = async (g) => { setOcupado(g.id); setError(""); try { await api("grupo_pedir", { id: g.id }); setN(x => x + 1); onCambio(); } catch (e) { setError(e.message); } setOcupado(""); };
  const cancelar = async (g) => { setOcupado(g.id); setError(""); try { await api("solicitud_responder", { sid: g.sid, si: false }); setN(x => x + 1); onCambio(); } catch (e) { setError(e.message); } setOcupado(""); };
  const gs = r ? r.grupos : [];
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <b style={{ fontSize: 17, marginTop: 6 }}>Descubrir grupos</b>
    <div style={{ position: "relative" }}><span style={{ position: "absolute", left: 11, top: 13, color: "var(--text-3)" }}><Ic n="buscar" tam={18} /></span>
      <Entrada value={q} placeholder="Buscar un grupo" onChange={e => setQ(e.target.value)} style={{ paddingLeft: 38 }} /></div>
    {r && !gs.length && <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{q ? "Ningún grupo con ese nombre." : "No hay más grupos abiertos por ahora."}</span>}
    {gs.map(g => <div key={g.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", borderLeft: "5px solid " + (g.color || ROJO) }}>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        <b style={{ fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.nombre}</b>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ display: "flex" }}>{g.miembros.slice(0, 5).map((id, i) => <Avatar key={id} u={r.usuarios[id]} tam={24} style={{ marginLeft: i ? -7 : 0, border: "2px solid var(--card)" }} />)}</span>
          <span style={{ fontSize: 12, color: "var(--text-3)", display: "inline-flex", alignItems: "center", gap: 4 }}><Ic n={g.publico ? "mundo" : "candado"} tam={12} />{g.publico ? "Público" : "Privado"} · {g.miembros.length} {g.miembros.length === 1 ? "persona" : "personas"}</span>
        </div>
      </div>
      {g.invitado ? <Boton peque tipo="rojo" disabled={ocupado === g.id} onClick={() => pedir(g)}>Aceptar invitación</Boton>
        : g.pedida ? <Boton peque tipo="nada" disabled={ocupado === g.id} onClick={() => cancelar(g)}>Pedida · Cancelar</Boton>
        : <Boton peque tipo={g.publico ? "rojo" : "normal"} disabled={ocupado === g.id} onClick={() => pedir(g)}>{g.publico ? "Unirme" : "Pedir entrar"}</Boton>}
    </div>)}
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </div>;
}

/** (9-12) En Inicio: «¿Lo hiciste tú?». Hasta que aceptas, la etiqueta no la ve nadie más que tú y quien subió el plato. */
export function EtiquetasPendientes({ comidas, usuarios, yoId, onCambio, onAbrir }) {
  const [ocupado, setOcupado] = useState(""), [error, setError] = useState("");
  const mias = comidas.filter(c => c.hecho_por_id === yoId && !c.hecho_por_ok && c.usuario_id !== yoId);
  if (!mias.length) return null;
  const responder = async (c, si) => { setOcupado(c.id); setError(""); try { await api("hecho_por_responder", { id: c.id, si }); onCambio(); } catch (e) { setError(e.message); } setOcupado(""); };
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    {mias.map(c => <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: 10, borderRadius: 14, background: "rgba(250,204,21,.07)", border: "1px solid rgba(250,204,21,.35)" }}>
      <button type="button" onClick={() => onAbrir(c)} style={{ padding: 0, flex: "none", borderRadius: 10, overflow: "hidden", width: 52, height: 52 }}><Foto foto={c.fotos[0]} peque style={{ width: 52, height: 52 }} /></button>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        <span style={{ fontSize: 13.5, lineHeight: 1.4, color: "var(--text-2)" }}><b style={{ color: "var(--text)" }}>{nom(usuarios[c.usuario_id])}</b> dice que <b style={{ color: "#FACC15" }}>«{c.plato}»</b> lo hiciste tú. ¿Sales en la foto?</span>
        <div style={{ display: "flex", gap: 8 }}>
          <Boton peque tipo="rojo" disabled={ocupado === c.id} onClick={() => responder(c, true)}>Aceptar</Boton>
          <Boton peque disabled={ocupado === c.id} onClick={() => responder(c, false)}>No salir</Boton></div>
      </div>
    </div>)}
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </div>;
}
