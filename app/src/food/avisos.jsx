/* RandomFood (9-12-2026): avisos, invitaciones y grupos para descubrir. Él: «que haya notificaciones… cuando alguien del
 * grupo sube una foto… cuando haya que puntuar nota… activar las notificaciones para cuando Claudia suba fotos… no puedas
 * meter a la gente en un grupo sin permiso: solicitud de unión y te la tienen que aceptar, o del revés… grupos públicos o
 * privados… permitir solicitudes o no».
 *  - PanelAvisos: la campana de arriba, con dos pestañas: «Por responder» (todo lo que espera respuesta, por apartados)
 *    y «Avisos» (el registro, por días). Al abrirla, todo queda leído.
 *  - TarjetaPush: activar los avisos en este móvil (push), probarlos y quitarlos.
 *  - DescubrirGrupos: los grupos públicos (entras sin esperar) y los privados que admiten solicitudes.
 *  Las etiquetas «hecho por» también se aceptan aquí. Él: «Claudia tiene que aceptar aparecer en esa publicación… primero
 *  tiene que aceptarse y luego ya sale». Y: «que los avisos y solicitudes salgan en un registro… algo más ordenado». */
import React from "react";
import { api, estadoPush, activarPush, quitarPush, esIphone, enPantallaInicio } from "./api";
import { Avatar } from "./avatar";
import { Boton, Entrada, Foto, Ic, ROJO, Seg, Vacio, Ventana } from "./ui";
import { IconoGrupo } from "./icono";
import { cuantos } from "./criterios";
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
    case "like": return <>A {quien} le gusta tu «{plato}».</>;
    case "seguidor": return <>{quien} ha empezado a seguirte.</>;
    case "deja_seguir": return <>{quien} ha dejado de seguirte.</>;
    case "solicitud_seguir": return <>{quien} quiere seguirte.</>;
    case "seguir_aceptado": return <>{quien} ha aceptado tu solicitud. Ya ves lo que sube.</>;
    case "por_aprobar": return <>{quien} quiere publicar «{plato}» en {g}. <span style={{ color: ROJO, fontWeight: 700 }}>Apruébala o recházala.</span></>;
    case "aprobada": return <>Han publicado tu «{plato}» en {g}.</>;
    case "no_aprobada": return <>No han publicado «{plato}» en {g}. La tienes en tu perfil, archivada.</>;
    case "grupo_seguir_pide": return <>{quien} quiere seguir {g}. <span style={{ color: ROJO, fontWeight: 700 }}>Acéptalo o recházalo en «Por responder».</span></>;
    case "grupo_seguir_ok": return <>{quien} te ha aceptado: ya ves lo que se sube a {g}.</>;
    case "admin_grupo": return <>{quien} te ha hecho administrador de {g}.</>;
    case "moderacion": return <>La foto de «{plato}» de {quien} está en revisión. <span style={{ color: ROJO, fontWeight: 700 }}>Revísala en Admin.</span></>;
    case "apelacion": return <>{quien} ha apelado «{plato}»: dice que cumple las normas. <span style={{ color: ROJO, fontWeight: 700 }}>Revísala en Admin.</span></>;
    case "moderacion_parada": return <>«{plato}» no cumple las normas de la comunidad: la hemos archivado y solo la ves tú. Si es un error, apela.</>;
    case "moderacion_ok": return <>Hemos revisado «{plato}»: cumple las normas y ya está a la vista.</>;
    case "denuncia": return <>{quien} ha denunciado «{plato}». <span style={{ color: ROJO, fontWeight: 700 }}>Míralo en Admin › Reportes.</span></>;
    case "denuncia_perfil": return <>{quien} ha denunciado un perfil. <span style={{ color: ROJO, fontWeight: 700 }}>Míralo en Admin › Reportes.</span></>;
    case "reporte": return <><b>Maggi</b> ha contestado a tu reporte: {a.texto}</>;   // (0.23.0)
    case "moderacion_borrada": return <>Hemos quitado «{plato}»: no cumple las normas de la comunidad.</>;
    default: return <>{a.texto || "Aviso"}</>;
  }
}

/** (9-12) Él: «que los avisos y solicitudes salgan en un registro… algo más ordenado», no amontonados en Inicio.
 *  La campana tiene dos pestañas:
 *  - Por responder: lo que espera una respuesta, por apartados (te han etiquetado · te invitan a grupos · quieren
 *    entrar en tus grupos) y, al final, lo que has mandado tú y aún no han contestado (con «Cancelar»).
 *  - Avisos: el registro de lo que ha pasado, del más nuevo al más viejo, por días; con los avisos del móvil. */
export function PanelAvisos({ onCerrar, onComida, onGrupo, onPerfil, onCambio, yoId, grupos, onAdmin }) {
  const [d, setD] = useState(null), [error, setError] = useState(""), [ocupado, setOcupado] = useState(""), [pest, setPest] = useState(null);
  const cargar = () => api("avisos").then(r => { setD(r); return r; }).catch(e => setError(e.message));
  useEffect(() => { cargar().then(r => {
    if (!r) return;
    setPest(p => p || (porResponderDe(r, yoId, grupos).total ? "responder" : "avisos"));
    if (r.avisos.some(a => !a.leido)) api("avisos_leidos").then(onCambio).catch(() => {});
  }); }, []);
  const hacer = async (clave, fn) => {
    setOcupado(clave); setError("");
    try { await fn(); await cargar(); onCambio(); } catch (e) { setError(e.message); }
    setOcupado("");
  };
  const solicitud = (sid, si) => hacer(sid, () => api("solicitud_responder", { sid, si }));
  const etiqueta = (cid, si) => hacer(cid, () => api("hecho_por_responder", { id: cid, si }));
  const seguidor = (id, si) => hacer("s" + id, () => api("seguir_responder", { id, si }));
  const aprobar = (cid, si) => hacer("a" + cid, () => api("grupo_aprobar", { id: cid, si }));
  // (Food 0.20.0) Apelar desde el propio aviso de «no cumple las normas» (comida o idea)
  const [apeladas, setApeladas] = useState({});
  const apelar = (a) => hacer("ap" + a.id, async () => { await api("apelar", { id: a.comida_id || a.idea_id, idea: !a.comida_id }); setApeladas(x => ({ ...x, [a.comida_id || a.idea_id]: true })); });
  const seguidorGrupo = (x, si) => hacer("g" + x.grupo_id + x.usuario_id, () => api("grupo_seguidor_responder", { id: x.grupo_id, usuario_id: x.usuario_id, si }));
  const ir = (a) => {
    if (a.tipo === "reporte") return window.dispatchEvent(new Event("rfo-reportes"));
    if ((a.tipo === "moderacion" || a.tipo === "apelacion" || a.tipo === "denuncia" || a.tipo === "denuncia_perfil") && onAdmin) return onAdmin();
    if (["seguidor", "deja_seguir", "solicitud_seguir", "seguir_aceptado"].includes(a.tipo) && a.de_id) return onPerfil(a.de_id);
    if (a.comida_id && d.comidas[a.comida_id]) return onComida(a.comida_id);
    if (a.grupo_id && ["unido", "aceptado", "solicitud", "invitacion", "grupo_seguir_pide", "grupo_seguir_ok"].includes(a.tipo)) return onGrupo(a.grupo_id);
    if (a.de_id) return onPerfil(a.de_id);
  };
  const p = d ? porResponderDe(d, yoId, grupos) : null;
  const gi = (d && d.grupos_info) || {}, us = (d && d.usuarios) || {};
  const nombreGrupo = (s) => (s.grupo && s.grupo.nombre) || (gi[s.grupo_id] && gi[s.grupo_id].nombre) || "un grupo";
  const colorGrupo = (s) => (s.grupo && s.grupo.color) || (gi[s.grupo_id] && gi[s.grupo_id].color) || ROJO;
  return <Ventana titulo="Avisos" onCerrar={onCerrar} ancho={560} arrastrable>
    <Seg opciones={[{ id: "responder", nombre: "Por responder" + (p && p.total ? " · " + p.total : ""), icono: "invitar" }, { id: "avisos", nombre: "Avisos", icono: "campana" }]} valor={pest || "avisos"} onCambio={setPest} />
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    {!d ? <span style={{ fontSize: 13, color: "var(--text-3)" }}>Cargando…</span>
      : pest === "responder" ? <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {!p.total && !p.enviadas && <Vacio icono="invitar" texto="No tienes nada por responder. Aquí saldrán las invitaciones a grupos, quien quiera entrar en los tuyos y los platos en los que te pongan como «Hecho por»." />}
        {p.seguir.length > 0 && <Apartado titulo="Quieren seguirte" ayuda="Tu cuenta es privada: si aceptas, verán lo que subes.">
          {p.seguir.map(x => <Fila key={x.id} izq={<Avatar u={us[x.id]} tam={36} onClick={() => onPerfil(x.id)} />}
            texto={<><b style={{ color: "var(--text)" }}>{nom(us[x.id])}</b>{us[x.id] && us[x.id].usuario ? " (@" + us[x.id].usuario + ")" : ""} quiere seguirte.</>}
            botones={<><Boton peque tipo="rojo" disabled={ocupado === "s" + x.id} onClick={() => seguidor(x.id, true)}>Aceptar</Boton><Boton peque disabled={ocupado === "s" + x.id} onClick={() => seguidor(x.id, false)}>Rechazar</Boton></>} />)}
        </Apartado>}
        {p.seguirGrupo.length > 0 && <Apartado titulo="Quieren seguir tus grupos" ayuda="El grupo es privado: si aceptas, verán sus fotos y quién está dentro, pero no podrán subir ni puntuar.">
          {p.seguirGrupo.map(x => { const k = "g" + x.grupo_id + x.usuario_id; return <Fila key={k} color={(gi[x.grupo_id] || {}).color} izq={<Avatar u={us[x.usuario_id]} tam={36} onClick={() => onPerfil(x.usuario_id)} />}
            texto={<><b style={{ color: "var(--text)" }}>{nom(us[x.usuario_id])}</b>{us[x.usuario_id] && us[x.usuario_id].usuario ? " (@" + us[x.usuario_id].usuario + ")" : ""} quiere seguir <b style={{ color: "var(--text)" }}>{(gi[x.grupo_id] || {}).nombre || "tu grupo"}</b>.</>}
            botones={<><Boton peque tipo="rojo" disabled={ocupado === k} onClick={() => seguidorGrupo(x, true)}>Aceptar</Boton><Boton peque disabled={ocupado === k} onClick={() => seguidorGrupo(x, false)}>Rechazar</Boton></>} />; })}
        </Apartado>}
        {p.porAprobar.length > 0 && <Apartado titulo="Por aprobar en tus grupos" ayuda="Eres administrador: decide si se publica. Si no, vuelve a quien la subió, archivada.">
          {p.porAprobar.map(c => <Fila key={c.id} color={(gi[c.grupo_id] || {}).color} izq={<FotoPlato c={c} onClick={() => onComida(c.id)} />}
            texto={<><b style={{ color: "var(--text)" }}>{nom(us[c.usuario_id])}</b> quiere publicar <b style={{ color: "var(--text)" }}>«{c.plato}»</b> en <b style={{ color: "var(--text)" }}>{(gi[c.grupo_id] || {}).nombre || "tu grupo"}</b>.</>}
            botones={<><Boton peque tipo="rojo" disabled={ocupado === "a" + c.id} onClick={() => aprobar(c.id, true)}>Publicar</Boton><Boton peque disabled={ocupado === "a" + c.id} onClick={() => aprobar(c.id, false)}>No publicar</Boton></>} />)}
        </Apartado>}
        {p.etiquetas.length > 0 && <Apartado titulo="Dicen que lo hiciste tú" ayuda="Si aceptas, sales en la foto como «Hecho por» y en tu perfil. Si no, se quita.">
          {p.etiquetas.map(c => <Fila key={c.id} izq={<FotoPlato c={c} onClick={() => onComida(c.id)} />}
            texto={<><b style={{ color: "var(--text)" }}>{nom(us[c.usuario_id])}</b> dice que <b style={{ color: "#FACC15" }}>«{c.plato}»</b> lo hiciste tú.</>}
            botones={<><Boton peque tipo="rojo" disabled={ocupado === c.id} onClick={() => etiqueta(c.id, true)}>Aceptar</Boton><Boton peque disabled={ocupado === c.id} onClick={() => etiqueta(c.id, false)}>No salir</Boton></>} />)}
        </Apartado>}
        {p.invitaciones.length > 0 && <Apartado titulo="Te invitan a un grupo">
          {p.invitaciones.map(s => <Fila key={s.id} color={colorGrupo(s)} izq={<Avatar u={us[s.de_id]} tam={36} onClick={() => onPerfil(s.de_id)} />}
            texto={<><b style={{ color: "var(--text)" }}>{nom(us[s.de_id])}</b> te invita a <b style={{ color: "var(--text)" }}>{nombreGrupo(s)}</b>.</>}
            botones={<><Boton peque tipo="rojo" disabled={ocupado === s.id} onClick={() => solicitud(s.id, true)}>Aceptar</Boton><Boton peque disabled={ocupado === s.id} onClick={() => solicitud(s.id, false)}>Rechazar</Boton></>} />)}
        </Apartado>}
        {p.quieren.length > 0 && <Apartado titulo="Quieren entrar en tus grupos" ayuda="Los aceptan los administradores del grupo (o todos, si el grupo lo permite).">
          {p.quieren.map(s => <Fila key={s.id} color={colorGrupo(s)} izq={<Avatar u={us[s.usuario_id]} tam={36} onClick={() => onPerfil(s.usuario_id)} />}
            texto={<><b style={{ color: "var(--text)" }}>{nom(us[s.usuario_id])}</b> quiere entrar en <b style={{ color: "var(--text)" }}>{nombreGrupo(s)}</b>.</>}
            botones={<><Boton peque tipo="rojo" disabled={ocupado === s.id} onClick={() => solicitud(s.id, true)}>Aceptar</Boton><Boton peque disabled={ocupado === s.id} onClick={() => solicitud(s.id, false)}>No</Boton></>} />)}
        </Apartado>}
        {p.enviadas > 0 && <Apartado titulo="Lo que has mandado tú" ayuda="Esperando a que contesten.">
          {p.pedidas.map(s => <Fila key={s.id} color={colorGrupo(s)} izq={<Ic n="grupos" tam={22} color="var(--text-3)" />}
            texto={<>Has pedido entrar en <b style={{ color: "var(--text)" }}>{nombreGrupo(s)}</b>.</>}
            botones={<Boton peque tipo="nada" disabled={ocupado === s.id} onClick={() => solicitud(s.id, false)}>Cancelar</Boton>} />)}
          {p.invitados.map(s => <Fila key={s.id} color={colorGrupo(s)} izq={<Avatar u={us[s.usuario_id]} tam={36} onClick={() => onPerfil(s.usuario_id)} />}
            texto={<>Invitación a <b style={{ color: "var(--text)" }}>{nom(us[s.usuario_id])}</b> para <b style={{ color: "var(--text)" }}>{nombreGrupo(s)}</b>.</>}
            botones={<Boton peque tipo="nada" disabled={ocupado === s.id} onClick={() => solicitud(s.id, false)}>Cancelar</Boton>} />)}
          {p.etiquetadas.map(c => <Fila key={c.id} izq={<FotoPlato c={c} onClick={() => onComida(c.id)} />}
            texto={<>«{c.plato}»: falta que <b style={{ color: "var(--text)" }}>{nom(us[c.hecho_por_id])}</b> acepte salir como quien lo hizo.</>} />)}
        </Apartado>}
      </div>
      : <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <TarjetaPush />
        {!d.avisos.length ? <Vacio icono="campana" texto="Aún no tienes avisos. Aquí saldrá cuando alguien de tus grupos suba algo, te toque poner nota, te inviten a un grupo o te comenten." />
          : porDias(d.avisos).map(([dia, lista]) => <div key={dia} style={{ display: "flex", flexDirection: "column" }}>
            <b style={{ fontSize: 12, fontWeight: 800, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".04em", padding: "4px 4px 2px" }}>{dia}</b>
            {lista.map(a => { const c = (a.comida_id && d.comidas[a.comida_id]) || (a.idea_id && (d.ideas_info || {})[a.idea_id]);
              const mod = a.tipo === "moderacion_parada" && c ? (apeladas[a.comida_id || a.idea_id] ? "apelada" : c.moderacion) : null;
              const espera = (a.solicitud_id && d.solicitudes.some(s => s.id === a.solicitud_id)) || (a.tipo === "hecho_por" && c && c.etiqueta_pendiente);
              return <div key={a.id} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 4px", borderBottom: "1px solid var(--border)", background: a.leido ? "transparent" : "rgba(255,77,61,.06)" }}>
                {a.de_id ? <Avatar u={us[a.de_id]} tam={36} onClick={() => onPerfil(a.de_id)} />
                  : <span style={{ width: 36, height: 36, flex: "none", borderRadius: "50%", background: "rgba(255,77,61,.12)", display: "flex", alignItems: "center", justifyContent: "center" }}><Ic n="escudo" tam={18} color={ROJO} /></span>}
                <div onClick={() => ir(a)} style={{ flex: 1, minWidth: 0, cursor: "pointer", display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontSize: 13.5, lineHeight: 1.45, color: "var(--text-2)", overflowWrap: "anywhere" }}>{frase(a, us, d.comidas, gi)} <span style={{ color: "var(--text-3)", fontSize: 12 }}>· {hace(a.creado)}</span></span>
                  {espera && <button type="button" onClick={e => { e.stopPropagation(); setPest("responder"); }} style={{ alignSelf: "flex-start", fontSize: 12.5, fontWeight: 800, color: ROJO, padding: "2px 0" }}>Responder en «Por responder»</button>}
                  {mod === "parada" && <span onClick={e => e.stopPropagation()} style={{ alignSelf: "flex-start" }}><Boton peque tipo="rojo" disabled={ocupado === "ap" + a.id} onClick={() => apelar(a)}>{ocupado === "ap" + a.id ? "Enviando…" : "Apelar"}</Boton></span>}
                  {mod === "apelada" && <span style={{ fontSize: 12.5, fontWeight: 700, color: "#FBBF24" }}>Apelación enviada: la revisa un administrador</span>}
                </div>
                {c && c.foto && <Foto foto={c.foto} peque style={{ width: 44, height: 44, borderRadius: 8, flex: "none" }} />}
              </div>; })}
          </div>)}
      </div>}
  </Ventana>;
}

/** (Food 0.20.0) Lo que el filtro de fotos ha parado, visto por quien lo subió: qué pasa y el botón Apelar.
 *  Él: «se archiva automáticamente y te da la opción de apelar… y nos llega a los administradores». */
export function CajaModeracion({ x, idea, onCambio }) {
  const [estado, setEstado] = useState(x.moderacion || "ok"), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  useEffect(() => { setEstado(x.moderacion || "ok"); }, [x.moderacion]);
  if (estado === "ok") return null;
  const apelar = async () => {
    setOcupado(true); setError("");
    try { const r = await api("apelar", { id: x.id, idea: !!idea }); setEstado(r.moderacion || "apelada"); onCambio && onCambio(); } catch (e) { setError(e.message || String(e)); }
    setOcupado(false);
  };
  const que = idea ? "esta idea" : "esta publicación";
  const t = estado === "parada" ? ["No cumple las normas de la comunidad", "El filtro automático de fotos cree que " + que + " no cumple las normas, así que la hemos archivado: solo la ves tú. Si se ha equivocado, apela y la revisará un administrador."]
    : estado === "apelada" ? ["Apelación enviada", "Un administrador la está revisando. Si cumple las normas, se publicará y te avisaremos."]
    : ["En revisión", "Un administrador la está revisando. Mientras, solo la ves tú."];
  const rojo = estado === "parada";
  return <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 12, background: rojo ? "rgba(248,113,113,.08)" : "rgba(251,191,36,.08)", border: "1px solid " + (rojo ? "rgba(248,113,113,.35)" : "rgba(251,191,36,.35)") }}>
    <b style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, color: rojo ? "#F87171" : "#FBBF24" }}><Ic n={rojo ? "escudo" : "reloj"} tam={16} />{t[0]}</b>
    <span style={{ fontSize: 13, lineHeight: 1.5, color: "var(--text-2)" }}>{t[1]}</span>
    {rojo && <Boton peque tipo="rojo" disabled={ocupado} onClick={apelar} style={{ alignSelf: "flex-start" }}>{ocupado ? "Enviando…" : "Apelar"}</Boton>}
    {error && <span style={{ fontSize: 12.5, color: "#F87171" }}>{error}</span>}
  </div>;
}
/** El nombre corto de cada estado del filtro (etiquetas de las fotos). */
export const nombreModeracion = (m) => m === "parada" ? "No cumple las normas" : m === "apelada" ? "Apelada" : "En revisión";

/** Lo que espera respuesta (el mismo cálculo para el número de la campana). */
export function porResponderDe(d, yoId, grupos) {
  const ss = d.solicitudes || [];
  const invitaciones = ss.filter(s => s.tipo === "invitacion" && s.usuario_id === yoId);
  // (9-12) las solicitudes de entrar, solo a quien puede aceptarlas (admins, o todos si el grupo lo permite)
  const puedeAceptar = (gid) => { const g = (grupos || d.grupos || []).find(x => x.id === gid); return !g || !g.permisos || g.permisos.aceptar === "todos" || g.creado_por === yoId || (g.admins || []).includes(yoId); };
  const quieren = ss.filter(s => s.tipo === "solicitud" && s.usuario_id !== yoId && puedeAceptar(s.grupo_id));
  const seguir = d.seguir || [], seguirGrupo = d.seguir_grupo || [], porAprobar = d.por_aprobar && Array.isArray(d.por_aprobar) ? d.por_aprobar : [];
  const extra = Array.isArray(d.seguir) ? seguir.length + seguirGrupo.length + porAprobar.length : (d.seguir_pendientes || 0) + (typeof d.por_aprobar === "number" ? d.por_aprobar : 0);
  const pedidas = ss.filter(s => s.tipo === "solicitud" && s.usuario_id === yoId);
  const invitados = ss.filter(s => s.tipo === "invitacion" && s.usuario_id !== yoId && s.de_id === yoId);
  const etiquetas = d.etiquetas || [], etiquetadas = d.etiquetas_enviadas || [];
  return { invitaciones, quieren, pedidas, invitados, etiquetas, etiquetadas, seguir, seguirGrupo, porAprobar,
    total: invitaciones.length + quieren.length + etiquetas.length + extra, enviadas: pedidas.length + invitados.length + etiquetadas.length };
}
function Apartado({ titulo, ayuda, children }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <div><b style={{ fontSize: 14.5 }}>{titulo}</b>{ayuda && <div style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.4 }}>{ayuda}</div>}</div>
    {children}
  </div>;
}
function Fila({ izq, texto, botones, color }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 10, padding: 10, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", ...(color ? { borderLeft: "5px solid " + color } : {}) }}>
    {izq}
    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
      <span style={{ fontSize: 13.5, lineHeight: 1.4, color: "var(--text-2)", overflowWrap: "anywhere" }}>{texto}</span>
      {botones && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{botones}</div>}
    </div>
  </div>;
}
function FotoPlato({ c, onClick }) {
  return <button type="button" onClick={onClick} aria-label={c.plato} style={{ padding: 0, flex: "none", width: 48, height: 48, borderRadius: 10, overflow: "hidden" }}>
    {c.foto ? <Foto foto={c.foto} peque style={{ width: 48, height: 48 }} /> : <Ic n="olla" tam={22} color="#FACC15" />}</button>;
}
/** Los avisos agrupados por día: Hoy, Ayer, y luego la fecha. */
function porDias(avisos) {
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const grupos = [];
  for (const a of [...avisos].sort((x, y) => Date.parse(y.creado) - Date.parse(x.creado))) {
    const f = new Date(a.creado); f.setHours(0, 0, 0, 0);
    const dias = Math.round((hoy - f) / 86400000);
    const dia = dias <= 0 ? "Hoy" : dias === 1 ? "Ayer" : dias < 7 ? f.toLocaleDateString("es-ES", { weekday: "long" }) : f.toLocaleDateString("es-ES", { day: "numeric", month: "long" });
    const g = grupos.find(x => x[0] === dia);
    if (g) g[1].push(a); else grupos.push([dia, [a]]);
  }
  return grupos;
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

/** Grupos para descubrir: todos. (Food 0.18.0) De los privados solo se ve el número de miembros y se puede pedir seguirlos. */
export function DescubrirGrupos({ onCambio, onVer }) {
  const [q, setQ] = useState(""), [r, setR] = useState(null), [ocupado, setOcupado] = useState(""), [error, setError] = useState(""), [n, setN] = useState(0);
  // (Food 0.21.0) si una búsqueda vieja contesta después que la nueva, no la pisa
  useEffect(() => { let vale = true; const t = setTimeout(() => api("grupos_buscar", { q }).then(x => vale && setR(x)).catch(e => vale && setError(e.message)), q ? 350 : 0); return () => { vale = false; clearTimeout(t); }; }, [q, n]);
  const pedir = async (g) => { setOcupado(g.id); setError(""); try { await api("grupo_pedir", { id: g.id }); setN(x => x + 1); onCambio(); } catch (e) { setError(e.message); } setOcupado(""); };
  const cancelar = async (g) => { setOcupado(g.id); setError(""); try { await api("solicitud_responder", { sid: g.sid, si: false }); setN(x => x + 1); onCambio(); } catch (e) { setError(e.message); } setOcupado(""); };
  // (Food 0.16.0) seguir un grupo público: sus fotos salen en «Siguiendo»
  const seguir = async (g) => { setOcupado(g.id); setError(""); try { await api("grupo_seguir", { id: g.id, si: !(g.sigo || g.seguir_pedido) }); setN(x => x + 1); onCambio(); } catch (e) { setError(e.message); } setOcupado(""); };
  const gs = r ? r.grupos : [];
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <b style={{ fontSize: 17, marginTop: 6 }}>Descubrir grupos</b>
    <div style={{ position: "relative" }}><span style={{ position: "absolute", left: 11, top: 13, color: "var(--text-3)" }}><Ic n="buscar" tam={18} /></span>
      <Entrada value={q} placeholder="Buscar un grupo" onChange={e => setQ(e.target.value)} style={{ paddingLeft: 38 }} /></div>
    {r && !gs.length && <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{q ? "Ningún grupo con ese nombre." : "No hay más grupos por ahora."}</span>}
    {gs.map(g => <div key={g.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
      <IconoGrupo g={g} usuarios={r.usuarios} tam={44} onClick={onVer ? () => onVer(g.id) : undefined} />
      <div onClick={onVer ? () => onVer(g.id) : undefined} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6, cursor: onVer ? "pointer" : undefined }}>
        <b style={{ fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.nombre}</b>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span style={{ display: "flex" }}>{g.miembros.slice(0, 5).map((id, i) => <Avatar key={id} u={r.usuarios[id]} tam={24} style={{ marginLeft: i ? -7 : 0, border: "2px solid var(--card)" }} />)}</span>
          <span style={{ fontSize: 12, color: "var(--text-3)", display: "inline-flex", alignItems: "center", gap: 4 }}><Ic n={g.visible === "publico" ? "mundo" : "candado"} tam={12} />{g.visible === "publico" ? "Público" : "Privado"} · {g.acceso === "abierto" ? "Abierto" : g.acceso === "invitacion" ? "Solo invitación" : "Con solicitud"} </span>
        </div>
        <span style={{ fontSize: 12, color: "var(--text-2)", fontWeight: 700 }}>{cuantos(g.n_miembros != null ? g.n_miembros : g.miembros.length, g.seguidores || 0)}</span>
      </div>
      {/* (Food 0.16.0) dos botones: unirse (o pedirlo) y, en los públicos, seguir */}
      <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "stretch", flex: "none" }}>
        {g.invitado ? <Boton peque tipo="rojo" disabled={ocupado === g.id} onClick={() => pedir(g)}>Aceptar invitación</Boton>
          : g.pedida ? <Boton peque tipo="nada" disabled={ocupado === g.id} onClick={() => cancelar(g)}>Pedida · Cancelar</Boton>
          : g.acceso === "invitacion" ? <span style={{ fontSize: 12, color: "var(--text-3)", textAlign: "center", maxWidth: 96 }}>Solo por invitación</span>
          : <Boton peque tipo="rojo" disabled={ocupado === g.id} onClick={() => pedir(g)}>{g.acceso === "abierto" ? "Unirme" : "Pedir unirme"}</Boton>}
        <Boton peque icono={g.sigo ? "check" : g.seguir_pedido ? "reloj" : "mas"} disabled={ocupado === g.id} onClick={() => seguir(g)}>{g.sigo ? "Siguiendo" : g.seguir_pedido ? "Pedido" : g.visible === "publico" ? "Seguir" : "Pedir seguir"}</Boton>
      </div>
    </div>)}
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </div>;
}
