/* RandomFood (9-12-2026): Ajustes de la cuenta, seguir, enlaces del perfil y las normas. Él:
 *  «una pestaña de ajustes: público o privado, ocultar el número de me gusta (solo veo yo mis likes), desactivar los
 *  comentarios, bloquear a gente, activar y desactivar cada notificación, las normas… y lo que veas útil»
 *  «en el perfil, Seguir y al lado Avisarme cuando suba» · «descripción y enlaces (Instagram, YouTube, X, teléfono…)». */
import React from "react";
import { api, borrarFotos } from "./api";
import { Avatar, Nombre } from "./avatar";
import { Boton, Campo, Entrada, Ic, ROJO, Seg, Ventana } from "./ui";
import { TarjetaPush } from "./avisos";
import { MisReportes } from "./reportes";
import { PantallaInicio } from "./instalar";
const { useState, useEffect } = React;

/* ───── Las normas de la comunidad ───── */
export const NORMAS = [
  ["Fotos de comida", "Platos, bebidas, sitios, cocinas y mesas. Salir tú o tu gente comiendo o con el plato en la mano está bien."],
  ["Nada de desnudos ni sexo", "Ni fotos sexuales ni insinuantes. El filtro las para y las revisa un administrador."],
  ["Nada de violencia ni gore", "Ni sangre (salvo la de un filete), heridas, armas o animales maltratados."],
  ["Respeto", "Critica el plato, no a la persona. Nada de insultos, acoso, odio ni burlas por cómo es nadie."],
  ["Lo tuyo es tuyo", "Sube fotos tuyas o de tu gente. No subas fotos de otros sin su permiso ni datos personales de nadie."],
  ["Notas honestas", "Puntúa lo que de verdad te pareció. Nada de notas falsas para hundir o inflar un sitio."],
  ["Sin spam", "Nada de publicidad, cadenas ni enlaces raros. En el perfil, los enlaces pasan un filtro."],
  ["Si algo no va", "Repórtalo desde Ajustes › Reportar. Quien se salte las normas puede perder la cuenta."],
];
export function Normas({ onCerrar }) {
  return <Ventana titulo="Normas de la comunidad" onCerrar={onCerrar} ancho={480}>
    <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>RandomFood es para enseñar lo que comes y puntuarlo con tu gente. Para que siga siendo un sitio agradable:</span>
    {NORMAS.map(([t, x], i) => <div key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
      <b style={{ width: 26, height: 26, borderRadius: "50%", background: "rgba(255,77,61,.14)", color: ROJO, display: "flex", alignItems: "center", justifyContent: "center", flex: "none", fontSize: 13 }}>{i + 1}</b>
      <div style={{ fontSize: 14, lineHeight: 1.45 }}><b>{t}</b><div style={{ color: "var(--text-2)", fontSize: 13.5 }}>{x}</div></div></div>)}
  </Ventana>;
}

/* ───── Seguir ───── */
/** «Seguir» y, al lado, «Avisarme cuando suba». En una cuenta privada, la solicitud queda pendiente hasta que acepte. */
export function BotonesSeguir({ id, info, onCambio }) {
  const [estado, setEstado] = useState(info.estado || "no"), [avisar, setAvisar] = useState(!!info.avisos_activos), [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [dejar, setDejar] = useState(false);
  useEffect(() => { setEstado(info.estado || "no"); setAvisar(!!info.avisos_activos); }, [info.estado, info.avisos_activos]);
  const hacer = async (fn) => { setOcupado(true); setError(""); try { await fn(); onCambio && onCambio(); } catch (e) { setError(e.message); } setOcupado(false); setDejar(false); };
  const seguir = (si) => hacer(async () => { const r = await api("seguir", { id, si }); setEstado(r.estado); setAvisar(!!r.avisar); });
  const cambiarAvisar = () => hacer(async () => { const r = await api("seguir_avisar", { id, si: !avisar }); setAvisar(!!r.activos); if (r.estado) setEstado(r.estado); });
  return <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, width: "100%" }}>
    <div style={{ display: "flex", gap: 8, width: "100%", maxWidth: 380 }}>
      {estado === "no" && <Boton tipo="rojo" disabled={ocupado} onClick={() => seguir(true)} style={{ flex: 1 }}>{info.te_sigue ? "Seguir también" : "Seguir"}</Boton>}
      {estado === "pendiente" && <Boton disabled={ocupado} onClick={() => seguir(false)} style={{ flex: 1 }}>Solicitado · Cancelar</Boton>}
      {estado === "si" && (dejar ? <><Boton tipo="peligro" disabled={ocupado} onClick={() => seguir(false)} style={{ flex: 1 }}>Dejar de seguir</Boton><Boton onClick={() => setDejar(false)}>No</Boton></>
        : <Boton disabled={ocupado} onClick={() => setDejar(true)} style={{ flex: 1 }}><Ic n="check" tam={16} />Siguiendo</Boton>)}
      {!dejar && <Boton disabled={ocupado || estado === "pendiente" || (estado === "no" && info.perfil && info.perfil.privado)} tipo={avisar ? "rojo" : "normal"} onClick={cambiarAvisar} style={{ flex: 1 }} title="Avisarme cuando suba">
        <Ic n="campana" tam={16} relleno={avisar} />{avisar ? "Te aviso" : "Avisarme"}</Boton>}
    </div>
    {info.te_sigue && <span style={{ fontSize: 12, color: "var(--text-3)" }}>Te sigue</span>}
    {error && <span style={{ fontSize: 12.5, color: "#F87171" }}>{error}</span>}
  </div>;
}
/** La lista de seguidores o de a quién sigue. */
export function ListaSeguidores({ id, lista, propio, onCerrar, onPerfil }) {
  const [gente, setGente] = useState(null), [error, setError] = useState("");
  const cargar = () => api("seguidores", { id, lista }).then(r => setGente(r.gente)).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, [id, lista]);
  const quitar = async (p) => { if (!window.confirm("¿Quitar a " + (p.nombre || "@" + p.usuario) + " de tus seguidores? No se le avisa.")) return; await api("seguir_responder", { id: p.id, si: false }).catch(() => {}); cargar(); };
  return <Ventana titulo={lista === "siguiendo" ? "Siguiendo" : "Seguidores"} onCerrar={onCerrar} ancho={440}>
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    {gente && !gente.length && <span style={{ fontSize: 13.5, color: "var(--text-3)" }}>{lista === "siguiendo" ? "Aún no sigue a nadie." : "Aún no tiene seguidores."}</span>}
    {!gente && !error && <span style={{ fontSize: 13.5, color: "var(--text-3)" }}>Cargando…</span>}
    {(gente || []).map(p => <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <Avatar u={p} tam={40} onClick={() => onPerfil(p.id)} />
      <div role="button" onClick={() => onPerfil(p.id)} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", cursor: "pointer" }}><Nombre u={p} tam={14} />{p.usuario && <span style={{ fontSize: 12, color: "var(--text-3)" }}>@{p.usuario}</span>}</div>
      {propio && lista === "seguidores" && <Boton peque tipo="nada" onClick={() => quitar(p)}>Quitar</Boton>}
    </div>)}
  </Ventana>;
}

/* ───── Enlaces del perfil ───── */
export const REDES = [
  { id: "instagram", nombre: "Instagram", url: (v) => "https://instagram.com/" + v, pista: "tu usuario" },
  { id: "tiktok", nombre: "TikTok", url: (v) => "https://www.tiktok.com/@" + v, pista: "tu usuario" },
  { id: "youtube", nombre: "YouTube", url: (v) => "https://www.youtube.com/@" + v, pista: "tu @canal" },
  { id: "x", nombre: "X (Twitter)", url: (v) => "https://x.com/" + v, pista: "tu usuario" },
  { id: "web", nombre: "Web", url: (v) => v, pista: "https://…" },
  { id: "telefono", nombre: "Teléfono", url: (v) => "tel:" + v, pista: "+34 600 000 000" },
];
const ICONO_RED = { instagram: "M7 3h10a4 4 0 0 1 4 4v10a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V7a4 4 0 0 1 4-4zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17.5 6.5h.01",
  tiktok: "M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.5 2.5 2.5 4.5 5 4.8", youtube: "M3 8.5C3 6.5 4.5 5 6.5 5h11C19.5 5 21 6.5 21 8.5v7c0 2-1.5 3.5-3.5 3.5h-11C4.5 19 3 17.5 3 15.5zM10 9l5 3-5 3z",
  x: "M4 4l16 16M20 4 4 20", web: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.5 5.5 3.5 9s-1 6.5-3.5 9c-2.5-2.5-3.5-5.5-3.5-9s1-6.5 3.5-9z",
  telefono: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" };
export function IconoRed({ tipo, tam = 16 }) {
  return <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}><path d={ICONO_RED[tipo] || ICONO_RED.web} /></svg>;
}
/** Los enlaces que se ven en el perfil. */
export function EnlacesPerfil({ enlaces }) {
  if (!enlaces || !enlaces.length) return null;
  return <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
    {enlaces.map((e, i) => { const r = REDES.find(x => x.id === e.tipo) || REDES[4];
      const txt = e.tipo === "web" ? e.valor.replace(/^https:\/\//, "").replace(/\/$/, "") : e.tipo === "telefono" ? e.valor : "@" + e.valor;
      return <a key={i} href={r.url(e.valor)} target={e.tipo === "telefono" ? undefined : "_blank"} rel="noopener noreferrer nofollow"
        style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 11px", borderRadius: 999, background: "var(--card)", border: "1px solid var(--border)", color: "var(--text)", textDecoration: "none", fontSize: 12.5, fontWeight: 700, maxWidth: 220 }}>
        <IconoRed tipo={e.tipo} tam={14} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{txt}</span></a>; })}
  </div>;
}
/** Editor de los enlaces (en «Editar perfil»). El servidor los comprueba (filtro de enlaces). */
export function EditorEnlaces({ valor, onCambio }) {
  const [tipo, setTipo] = useState("instagram"), [v, setV] = useState("");
  const r = REDES.find(x => x.id === tipo);
  const poner = () => { if (!v.trim()) return; onCambio([...(valor || []).filter(e => e.tipo !== tipo || tipo === "web"), { tipo, valor: v.trim() }].slice(0, 6)); setV(""); };
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    {(valor || []).map((e, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 10px", borderRadius: 10, background: "var(--card)", border: "1px solid var(--border)" }}>
      <IconoRed tipo={e.tipo} /><span style={{ flex: 1, minWidth: 0, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(REDES.find(x => x.id === e.tipo) || {}).nombre}: {e.valor}</span>
      <button type="button" aria-label="Quitar" onClick={() => onCambio(valor.filter((_, k) => k !== i))} style={{ color: "var(--text-3)", padding: 4 }}><Ic n="x" tam={15} /></button></div>)}
    {(valor || []).length < 6 && <>
      <select value={tipo} onChange={e => setTipo(e.target.value)} style={{ height: 42, borderRadius: 11, border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", padding: "0 10px", fontSize: 15 }}>
        {REDES.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select>
      <div style={{ display: "flex", gap: 8 }}><Entrada value={v} placeholder={r.pista} autoCapitalize="none" inputMode={tipo === "telefono" ? "tel" : tipo === "web" ? "url" : "text"} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === "Enter") poner(); }} />
        <Boton peque disabled={!v.trim()} onClick={poner}>Añadir</Boton></div>
      <span style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.45 }}>{tipo === "telefono" ? "Lo verá cualquiera que pueda ver tu perfil." : tipo === "web" ? "Las webs pasan un filtro de seguridad (nada de contenido adulto, malware ni acortadores)." : "Solo el usuario: el enlace lo pone la app."}</span>
    </>}
  </div>;
}

/* ───── Ajustes ───── */
const AVISOS_TXT = [
  ["likes", "Me gusta", "Cuando a alguien le gusta lo que subes"],
  ["comentarios", "Comentarios", "Comentarios y respuestas a los tuyos"],
  ["seguidores", "Seguidores", "Quién te sigue, deja de seguirte o te lo pide"],
  ["subidas", "Gente que sigues", "Cuando sube algo alguien con «Avisarme» activado"],
  ["notas", "Notas del grupo", "Cuando suben algo a tu grupo o te falta tu nota"],
  ["grupos", "Grupos", "Invitaciones, solicitudes, aprobaciones y quién entra"],
  ["etiquetas", "Etiquetas «hecho por»", "Cuando dicen que un plato lo hiciste tú"],
];
function Interruptor({ on, onCambio, disabled }) {
  return <button type="button" role="switch" aria-checked={!!on} disabled={disabled} onClick={() => onCambio(!on)}
    style={{ width: 48, height: 28, borderRadius: 14, flex: "none", position: "relative", background: on ? ROJO : "rgba(255,255,255,.14)", transition: "background .15s", opacity: disabled ? .5 : 1 }}>
    <span style={{ position: "absolute", top: 3, left: on ? 23 : 3, width: 22, height: 22, borderRadius: "50%", background: "#fff", transition: "left .15s", boxShadow: "0 1px 4px rgba(0,0,0,.4)" }} /></button>;
}
const Fila = ({ titulo, sub, children, onClick }) => <div onClick={onClick} role={onClick ? "button" : undefined} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 2px", borderBottom: "1px solid var(--border)", cursor: onClick ? "pointer" : undefined }}>
  <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14.5, fontWeight: 700 }}>{titulo}</div>{sub && <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.4 }}>{sub}</div>}</div>{children}</div>;
const Apartado = ({ t }) => <b style={{ fontSize: 12, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: .6, marginTop: 10 }}>{t}</b>;

export function Ajustes({ yo, onCerrar, onYo, onSalir, onPerfil }) {
  const [a, setA] = useState(null), [error, setError] = useState(""), [ok, setOk] = useState(""), [normas, setNormas] = useState(false), [inicio, setInicio] = useState(false), [reportes, setReportes] = useState(false), [borrar, setBorrar] = useState(false);
  useEffect(() => { api("ajustes").then(setA).catch(e => setError(e.message)); }, []);
  const guardar = async (cambio) => {
    setError(""); const antes = a;
    setA(x => ({ ...x, ...(cambio.privado != null ? { privado: cambio.privado } : {}), ajustes: { ...x.ajustes, ...(cambio.ajustes || {}), avisos: { ...(x.ajustes.avisos || {}), ...((cambio.ajustes || {}).avisos || {}) } } }));
    try { const r = await api("ajustes_guardar", cambio); setOk("Guardado"); setTimeout(() => setOk(""), 1500); if (cambio.privado != null) onYo && onYo({ ...yo, privado: r.privado }); }
    catch (e) { setError(e.message); setA(antes); }
  };
  const desbloquear = async (p) => { await api("bloquear", { id: p.id, si: false }).catch(() => {}); setA(x => ({ ...x, bloqueados: x.bloqueados.filter(b => b.id !== p.id) })); };
  const aj = (a && a.ajustes) || {}, av = aj.avisos || {};
  return <Ventana titulo="Ajustes" onCerrar={onCerrar} ancho={520}>
    {!a ? <span style={{ color: "var(--text-3)" }}>{error || "Cargando…"}</span> : <>
      <Apartado t="Privacidad" />
      <Fila titulo="Cuenta privada" sub={a.privado ? "Solo te ven quienes aceptes. Lo que subas a un grupo lo decide el grupo." : "Cualquiera ve lo que subes y te puede seguir sin pedirlo."}>
        <Interruptor on={a.privado} onCambio={(v) => guardar({ privado: v })} /></Fila>
      <Fila titulo="Ocultar los me gusta" sub="Nadie más ve cuántos me gusta tienen tus fotos; tú sí.">
        <Interruptor on={!!aj.ocultar_likes} onCambio={(v) => guardar({ ajustes: { ocultar_likes: v } })} /></Fila>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "11px 2px", borderBottom: "1px solid var(--border)" }}>
        <div><div style={{ fontSize: 14.5, fontWeight: 700 }}>Quién puede comentar</div><div style={{ fontSize: 12.5, color: "var(--text-3)" }}>En todo lo que subes (también se apaga foto a foto al subirla).</div></div>
        <Seg opciones={[{ id: "todos", nombre: "Todos" }, { id: "seguidores", nombre: "Seguidores" }, { id: "nadie", nombre: "Nadie" }]} valor={aj.comentarios || "todos"} onCambio={(v) => guardar({ ajustes: { comentarios: v } })} />
      </div>
      <Fila titulo={"Cuentas bloqueadas" + (a.bloqueados.length ? " (" + a.bloqueados.length + ")" : "")} sub="No ven lo tuyo, no te siguen, no comentan ni te avisan. Se bloquea desde su perfil." />
      {a.bloqueados.map(p => <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 10, paddingLeft: 4 }}><Avatar u={p} tam={30} /><span style={{ flex: 1, minWidth: 0 }}><Nombre u={p} tam={13.5} conUsuario /></span><Boton peque tipo="nada" onClick={() => desbloquear(p)}>Desbloquear</Boton></div>)}

      <Apartado t="Avisos" />
      <TarjetaPush />
      {AVISOS_TXT.map(([k, t, s]) => <Fila key={k} titulo={t} sub={s}><Interruptor on={av[k] !== false} onCambio={(v) => guardar({ ajustes: { avisos: { [k]: v } } })} /></Fila>)}
      <span style={{ fontSize: 12, color: "var(--text-3)" }}>Lo que apagues no te llega ni al móvil ni a la campana. Lo que espera tu respuesta (invitaciones, solicitudes) sale siempre.</span>

      <Apartado t="La app" />
      <Fila titulo="Ponla en tu pantalla de inicio" sub="Como una app: a pantalla completa y con avisos" onClick={() => setInicio(true)}><Ic n="der" /></Fila>
      <Fila titulo="Normas de la comunidad" onClick={() => setNormas(true)}><Ic n="der" /></Fila>
      <Fila titulo="Reportar un problema o una idea" sub="Lo lee el administrador" onClick={() => setReportes(!reportes)}><Ic n={reportes ? "abajo" : "der"} /></Fila>
      {reportes && <MisReportes />}

      <Apartado t="Cuenta" />
      <Fila titulo="Cerrar sesión" onClick={onSalir}><Ic n="salir" /></Fila>
      {!yo.dueno && yo.id !== "dueno" && (borrar ? <BorrarCuenta onCerrar={() => setBorrar(false)} onHecho={onSalir} />
        : <Fila titulo="Borrar mi cuenta" sub="Se borra todo lo tuyo y no se puede deshacer" onClick={() => setBorrar(true)}><Ic n="basura" color="#F87171" /></Fila>)}
      {(error || ok) && <div style={{ position: "sticky", bottom: 0, fontSize: 13, fontWeight: 700, color: error ? "#F87171" : "#4ADE80", padding: 6, textAlign: "center", background: "var(--bg, #09090B)" }}>{error || ok}</div>}
    </>}
    {normas && <Normas onCerrar={() => setNormas(false)} />}
    {inicio && <PantallaInicio onCerrar={() => setInicio(false)} />}
  </Ventana>;
}
function BorrarCuenta({ onCerrar, onHecho }) {
  const [t, setT] = useState(""), [error, setError] = useState("");
  const borrar = async () => { try { const r = await api("borrar_cuenta", { confirmar: "BORRAR" }); await borrarFotos(r.fotos); onHecho(); } catch (e) { setError(e.message); } };
  return <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 12, border: "1px solid rgba(248,113,113,.4)" }}>
    <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>Se borra tu perfil, tus comidas, tus fotos y tus notas. No se puede deshacer. Escribe BORRAR:</span>
    <Entrada value={t} onChange={e => setT(e.target.value)} autoCapitalize="characters" />
    <div style={{ display: "flex", gap: 8 }}><Boton peque onClick={onCerrar}>Cancelar</Boton><Boton peque tipo="peligro" disabled={t !== "BORRAR"} onClick={borrar}>Borrar mi cuenta</Boton></div>
    {error && <span style={{ fontSize: 13, color: "#F87171" }}>{error}</span>}
  </div>;
}
