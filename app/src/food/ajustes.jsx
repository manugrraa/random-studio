/* RandomFood (9-12-2026): Ajustes de la cuenta, seguir, enlaces del perfil y las normas. Él:
 *  «una pestaña de ajustes: público o privado, ocultar el número de me gusta (solo veo yo mis likes), desactivar los
 *  comentarios, bloquear a gente, activar y desactivar cada notificación, las normas… y lo que veas útil»
 *  «en el perfil, Seguir y al lado Avisarme cuando suba» · «descripción y enlaces (Instagram, YouTube, X, teléfono…)». */
import { HISTORIAL, VERSION_FOOD } from "./version";
import React from "react";
import { api } from "./api";
import { Avatar, Nombre } from "./avatar";
import { Boton, Campo, Entrada, Ic, LogoMarca, ROJO, Seg, Vacio, Ventana, estiloInput } from "./ui";
import { CONTACTO, LEGAL } from "./legal";
import { TarjetaPush } from "./avisos";
import { MisReportes } from "./reportes";
import { PantallaInicio, ConectarIcono } from "./instalar";
import { PaginaGuardados, PaginaMeGusta } from "./guardados";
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
  return <Ventana titulo="Normas de la comunidad" onCerrar={onCerrar} ancho={480}><TextoNormas /></Ventana>;
}
function TextoNormas() {
  return <>
    <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>RandomFood es para enseñar lo que comes y puntuarlo con tu gente. Para que siga siendo un sitio agradable:</span>
    {NORMAS.map(([t, x], i) => <div key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
      <b style={{ width: 26, height: 26, borderRadius: "50%", background: "rgba(255,77,61,.14)", color: ROJO, display: "flex", alignItems: "center", justifyContent: "center", flex: "none", fontSize: 13 }}>{i + 1}</b>
      <div style={{ fontSize: 14, lineHeight: 1.45 }}><b>{t}</b><div style={{ color: "var(--text-2)", fontSize: 13.5 }}>{x}</div></div></div>)}
  </>;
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
  const quitar = async (p) => { if (!window.confirm("¿Quitar a " + (p.nombre || "@" + p.usuario) + " de tus seguidores? No se le avisa.")) return; setError(""); try { await api("seguir_responder", { id: p.id, si: false }); cargar(); } catch (e) { setError("No se ha quitado. " + e.message); } };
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
      <button type="button" aria-label="Quitar" onClick={() => onCambio(valor.filter((_, k) => k !== i))} className="rfo-toque" style={{ color: "var(--text-3)", padding: 4 }}><Ic n="x" tam={15} /></button></div>)}
    {(valor || []).length < 6 && <>
      <select value={tipo} onChange={e => setTipo(e.target.value)} aria-label="Tipo de enlace" style={{ ...estiloInput, height: 44, padding: "0 34px 0 12px", WebkitAppearance: "none", appearance: "none", background: "var(--card) url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%239A9AA2' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\") no-repeat right 12px center" }}>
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
  return <button type="button" role="switch" aria-checked={!!on} disabled={disabled} onClick={() => onCambio(!on)} className="rfo-toque"
    style={{ width: 48, height: 28, borderRadius: 14, flex: "none", background: on ? "linear-gradient(180deg,#FF6250,#EE3B2D)" : "rgba(255,255,255,.14)", transition: "background .15s", opacity: disabled ? .5 : 1 }}>
    <span style={{ position: "absolute", top: 3, left: on ? 23 : 3, width: 22, height: 22, borderRadius: "50%", background: "#fff", transition: "left .15s", boxShadow: "0 1px 4px rgba(0,0,0,.4)" }} /></button>;
}
const Fila = ({ titulo, sub, children, onClick }) => <div onClick={onClick} role={onClick ? "button" : undefined} style={{ display: "flex", alignItems: "center", gap: 12, padding: "11px 2px", borderBottom: "1px solid var(--border)", cursor: onClick ? "pointer" : undefined }}>
  <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14.5, fontWeight: 700 }}>{titulo}</div>{sub && <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.4 }}>{sub}</div>}</div>{children}</div>;
const Apartado = ({ t }) => <b style={{ fontSize: 12, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: .6, marginTop: 10 }}>{t}</b>;

/* (4.72.0) Él: «los ajustes estarán dentro del perfil… arriba a la derecha una barra o un desplegable como Instagram…
 * cuenta, editar perfil… privacidad y base legal… y configuración, y dentro de configuración, privacidad y todas esas
 * cosas». El botón ≡ del perfil abre este menú; cada fila abre su página dentro de la misma ventana (con «atrás»). */
/** (4.75.1) Medidas de la pantalla, para arreglar la barra de abajo en cada móvil con una captura de aquí. */
function DatosPantalla() {
  const [t, setT] = useState("");
  useEffect(() => {
    const p = document.createElement("div");
    p.style.cssText = "position:fixed;left:0;top:0;width:0;visibility:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)";
    document.body.appendChild(p);
    const cs = getComputedStyle(p), app = document.querySelector(".rfo-app"), r = app ? app.getBoundingClientRect() : null, vv = window.visualViewport;
    setT(["ventana " + innerWidth + "×" + innerHeight, "pantalla " + screen.width + "×" + screen.height, vv ? "visible " + Math.round(vv.height) : "",
      "seguro " + parseFloat(cs.paddingTop) + "/" + parseFloat(cs.paddingBottom), r ? "app " + Math.round(r.top) + "-" + Math.round(r.bottom) : "",
      "doc " + document.documentElement.scrollHeight, (navigator.standalone || matchMedia("(display-mode: standalone)").matches) ? "icono" : "navegador"].filter(Boolean).join(" · "));
    p.remove();
  }, []);
  return <span style={{ fontSize: 11, color: "var(--text-3)", fontVariantNumeric: "tabular-nums", opacity: .7 }}>{t}</span>;
}
// (10-12) RandomFood lleva su propia versión (ver version.js); la del Studio sale aparte, en pequeño, en «Acerca de».
const VERSION = VERSION_FOOD, STUDIO = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "";
const TITULOS = { menu: "Ajustes y actividad", guardados: "Guardados", megusta: "Tus me gusta", config: "Configuración y privacidad", avisos: "Avisos", bloqueadas: "Cuentas bloqueadas", archivo: "Archivo",
  conectar: "Conectar la app del icono", clave: "Usuario y contraseña", reportes: "Reportar un problema", normas: "Normas de la comunidad", acerca: "Acerca de RandomFood", ...Object.fromEntries(Object.entries(LEGAL).map(([k, v]) => ["legal_" + k, v.titulo])) };
const PADRE = { guardados: "menu", megusta: "menu", conectar: "menu", clave: "menu", config: "menu", avisos: "config", bloqueadas: "config", archivo: "menu", reportes: "menu", normas: "menu", acerca: "menu", legal_privacidad: "menu", legal_terminos: "menu", legal_aviso: "menu" };
const FilaMenu = ({ ic, titulo, sub, onClick, valor, color }) => <button type="button" onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 2px", width: "100%", textAlign: "left", color: color || "var(--text)", borderBottom: "1px solid var(--border)" }}>
  {ic && <Ic n={ic} tam={22} color={color || "var(--text-2)"} />}
  <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>{titulo}</span>{sub && <span style={{ display: "block", fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.4 }}>{sub}</span>}</span>
  {valor != null && <span style={{ fontSize: 13.5, color: "var(--text-3)" }}>{valor}</span>}
  {!color && <Ic n="der" tam={16} color="var(--text-3)" />}</button>;

export function Ajustes({ yo, onCerrar, onYo, onSalir, onEditar, archivo, nArchivo = 0, empezar = "menu", puedeAdmin, modo, onModo, abrir }) {
  const [carpeta, setCarpeta] = useState(null);
  const [pag, setPag] = useState(empezar), [a, setA] = useState(null), [error, setError] = useState(""), [ok, setOk] = useState(""), [inicio, setInicio] = useState(false), [borrar, setBorrar] = useState(false);
  useEffect(() => { api("ajustes").then(setA).catch(e => setError(e.message)); }, []);
  const guardar = async (cambio) => {
    setError(""); const antes = a;
    setA(x => ({ ...x, ...(cambio.privado != null ? { privado: cambio.privado } : {}), ajustes: { ...x.ajustes, ...(cambio.ajustes || {}), avisos: { ...(x.ajustes.avisos || {}), ...((cambio.ajustes || {}).avisos || {}) } } }));
    try { const r = await api("ajustes_guardar", cambio); setOk("Guardado"); setTimeout(() => setOk(""), 1500); if (cambio.privado != null) onYo && onYo({ ...yo, privado: r.privado }); }
    catch (e) { setError(e.message); setA(antes); }
  };
  const desbloquear = async (p) => { setError(""); try { await api("bloquear", { id: p.id, si: false }); } catch (e) { return setError("No se ha desbloqueado. " + e.message); } setA(x => ({ ...x, bloqueados: x.bloqueados.filter(b => b.id !== p.id) })); };
  const aj = (a && a.ajustes) || {}, av = aj.avisos || {};
  const atras = PADRE[pag];
  const volver = () => { if (pag === "guardados" && carpeta) setCarpeta(null); else setPag(atras); };
  const titulo = <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
    {atras && <button type="button" aria-label="Atrás" onClick={volver} className="rfo-toque" style={{ padding: "2px 6px 2px 0", color: "var(--text)" }}><Ic n="izq" tam={22} /></button>}
    <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{pag === "guardados" && carpeta ? carpeta.nombre : TITULOS[pag] || "Ajustes"}</span></span>;
  const esperar = !a && ["config", "avisos", "bloqueadas"].includes(pag);
  const Legal = pag.startsWith("legal_") ? LEGAL[pag.slice(6)].C : null;
  return <Ventana titulo={titulo} onCerrar={onCerrar} ancho={520}>
    {esperar ? <span style={{ color: "var(--text-3)" }}>{error || "Cargando…"}</span>
    : pag === "menu" ? <>
      {/* (4.79.0) él: «los admins en ajustes y actividad tengan una opción, que será la primera, de modo admin». Solo la ven
          los administradores. */}
      {puedeAdmin && <div style={{ display: "flex", alignItems: "center", gap: 14, padding: "12px 12px", borderRadius: 14, background: modo ? "rgba(255,77,61,.1)" : "var(--card)", border: "1px solid " + (modo ? "rgba(255,77,61,.45)" : "var(--border)") }}>
        <Ic n="escudo" tam={24} color={modo ? ROJO : "var(--text-2)"} />
        <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 15, fontWeight: 800 }}>Modo admin</span>
          <span style={{ display: "block", fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.4 }}>{modo ? "Activado: puedes verlo, cambiarlo y borrarlo todo, y tienes la pestaña Admin." : "Desactivado: usas RandomFood como cualquier persona."}</span></span>
        <Interruptor on={!!modo} onCambio={(v) => onModo && onModo(v)} /></div>}
      <Apartado t="Tu actividad" />
      <FilaMenu ic="guardar" titulo="Guardados" sub="Lo que has guardado y tus carpetas" onClick={() => { setCarpeta(null); setPag("guardados"); }} />
      <FilaMenu ic="corazon" titulo="Tus me gusta" sub="Todo a lo que le has dado me gusta" onClick={() => setPag("megusta")} />
      <Apartado t="Tu cuenta" />
      <FilaMenu ic="lapiz" titulo="Editar perfil" sub="Nombre, usuario, avatar, descripción y enlaces" onClick={onEditar} />
      <FilaMenu ic="candado" titulo="Usuario y contraseña" sub="Para entrar sin Google y que el móvil la guarde" onClick={() => setPag("clave")} />
      <FilaMenu ic="archivo" titulo="Archivo" sub="Lo archivado, lo que espera aprobación y lo que está en revisión" valor={nArchivo || null} onClick={() => setPag("archivo")} />
      <Apartado t="Configuración" />
      <FilaMenu ic="ajustes" titulo="Configuración y privacidad" sub="Cuenta privada, comentarios, me gusta, bloqueos, avisos y tu cuenta" onClick={() => setPag("config")} />
      <FilaMenu ic="casa" titulo="Ponla en tu pantalla de inicio" sub="Como una app: a pantalla completa y con avisos" onClick={() => setInicio(true)} />
      <FilaMenu ic="enlace" titulo="Conectar la app del icono" sub="Un código para entrar en el icono o en otro móvil sin poner tu contraseña" onClick={() => setPag("conectar")} />
      <Apartado t="Ayuda" />
      <FilaMenu ic="escudo" titulo="Normas de la comunidad" onClick={() => setPag("normas")} />
      <FilaMenu ic="bandera" titulo="Reportar un problema o una idea" sub="Lo lee el administrador" onClick={() => setPag("reportes")} />
      <Apartado t="Base legal" />
      <FilaMenu ic="candado" titulo="Política de privacidad" onClick={() => setPag("legal_privacidad")} />
      <FilaMenu ic="libro" titulo="Términos de uso" onClick={() => setPag("legal_terminos")} />
      <FilaMenu ic="info" titulo="Aviso legal y cookies" onClick={() => setPag("legal_aviso")} />
      <FilaMenu ic="tenedor" titulo="Acerca de RandomFood" valor={VERSION ? "v" + VERSION : null} onClick={() => setPag("acerca")} />
      <div style={{ height: 6 }} />
      <FilaMenu ic="salir" titulo="Cerrar sesión" color="#F87171" onClick={onSalir} />
    </>
    : pag === "clave" ? <PonerClave />
    : pag === "config" ? <>
      <Apartado t="Privacidad de la cuenta" />
      <Fila titulo="Cuenta privada" sub={a.privado ? "Solo te ven quienes aceptes. Lo que subas a un grupo lo ve su gente, según el grupo." : "Cualquiera ve lo que subes y te puede seguir sin pedirlo."}>
        <Interruptor on={a.privado} onCambio={(v) => guardar({ privado: v })} /></Fila>
      <Apartado t="Interacciones" />
      <Fila titulo="Ocultar los me gusta" sub="Nadie más ve cuántos me gusta tienen tus fotos; tú sí.">
        <Interruptor on={!!aj.ocultar_likes} onCambio={(v) => guardar({ ajustes: { ocultar_likes: v } })} /></Fila>
      <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "11px 2px", borderBottom: "1px solid var(--border)" }}>
        <div><div style={{ fontSize: 14.5, fontWeight: 700 }}>Quién puede comentar</div><div style={{ fontSize: 12.5, color: "var(--text-3)" }}>En todo lo que subes (también se apaga foto a foto al subirla).</div></div>
        <Seg opciones={[{ id: "todos", nombre: "Todos" }, { id: "seguidores", nombre: "Seguidores" }, { id: "nadie", nombre: "Nadie" }]} valor={aj.comentarios || "todos"} onCambio={(v) => guardar({ ajustes: { comentarios: v } })} />
      </div>
      <FilaMenu ic="x" titulo="Cuentas bloqueadas" valor={a.bloqueados.length || null} onClick={() => setPag("bloqueadas")} />
      <Apartado t="Avisos" />
      <FilaMenu ic="campana" titulo="Avisos" sub="Qué te llega al móvil y a la campana" onClick={() => setPag("avisos")} />
      <Apartado t="Tu cuenta" />
      <FilaMenu ic="lapiz" titulo="Editar perfil" onClick={onEditar} />
      {!yo.dueno && yo.id !== "dueno" && (borrar ? <BorrarCuenta onCerrar={() => setBorrar(false)} onHecho={onSalir} />
        : <Fila titulo="Borrar mi cuenta" sub="Se borra todo lo tuyo y no se puede deshacer" onClick={() => setBorrar(true)}><Ic n="basura" color="#F87171" /></Fila>)}
    </>
    : pag === "bloqueadas" ? <>
      <span style={{ fontSize: 13, color: "var(--text-3)", lineHeight: 1.45 }}>No ven lo tuyo, no te siguen, no comentan ni te avisan. No se les avisa. Se bloquea desde el «···» de su perfil.</span>
      {!a.bloqueados.length && <Vacio icono="candado" texto="No has bloqueado a nadie." />}
      {a.bloqueados.map(p => <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 10 }}><Avatar u={p} tam={36} /><span style={{ flex: 1, minWidth: 0 }}><Nombre u={p} tam={14} conUsuario /></span><Boton peque onClick={() => desbloquear(p)}>Desbloquear</Boton></div>)}
    </>
    : pag === "avisos" ? <>
      <TarjetaPush />
      {AVISOS_TXT.map(([k, t, s]) => <Fila key={k} titulo={t} sub={s}><Interruptor on={av[k] !== false} onCambio={(v) => guardar({ ajustes: { avisos: { [k]: v } } })} /></Fila>)}
      <span style={{ fontSize: 12, color: "var(--text-3)" }}>Lo que apagues no te llega ni al móvil ni a la campana. Lo que espera tu respuesta (invitaciones, solicitudes) sale siempre.</span>
    </>
    : pag === "archivo" ? <>
      <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Solo lo ves tú: lo que has archivado, lo que espera que un administrador del grupo lo apruebe y lo que el filtro ha parado hasta que lo revise un administrador.</span>
      {nArchivo ? archivo : <Vacio icono="archivo" texto="No tienes nada en el archivo." />}
    </>
    : pag === "guardados" ? <PaginaGuardados abrir={abrir} carpeta={carpeta} onCarpeta={setCarpeta} />
    : pag === "megusta" ? <PaginaMeGusta abrir={abrir} />
    : pag === "conectar" ? <ConectarIcono />
    : pag === "reportes" ? <MisReportes />
    : pag === "normas" ? <TextoNormas />
    : pag === "acerca" ? <>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "10px 0" }}><LogoMarca tam={76} /><b style={{ fontSize: 22, fontWeight: 900, marginTop: 4 }}>RandomFood</b><span style={{ color: "var(--text-3)" }}>Versión {VERSION}</span></div>
      <span style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.55 }}>Hecha por Manu (RandomStudio). Contacto: <a href={"mailto:" + CONTACTO} style={{ color: ROJO, fontWeight: 700, overflowWrap: "anywhere" }}>{CONTACTO}</a></span>
      <span style={{ fontSize: 13, color: "var(--text-3)", lineHeight: 1.5 }}>Avatares: Open Peeps de Pablo Stanley (CC0). Mapas: © colaboradores de OpenStreetMap (ODbL).</span>
      <Apartado t="Novedades" />
      <div style={{ display: "flex", flexDirection: "column" }}>{HISTORIAL.map(h => <div key={h.v} style={{ display: "flex", gap: 10, padding: "8px 2px", borderBottom: "1px solid var(--border)" }}>
        <b style={{ fontSize: 13, fontVariantNumeric: "tabular-nums", minWidth: 50, color: h.v === VERSION ? ROJO : "var(--text)" }}>{h.v}</b>
        <span style={{ flex: 1, minWidth: 0, fontSize: 13, color: "var(--text-2)", lineHeight: 1.45 }}>{h.que} <span style={{ color: "var(--text-3)", fontSize: 12 }}>· {h.fecha}</span></span></div>)}</div>
      {STUDIO && <span style={{ fontSize: 11, color: "var(--text-3)", opacity: .7 }}>Publicada con RandomStudio {STUDIO}</span>}
      <DatosPantalla />
    </>
    : Legal ? <Legal /> : null}
    {(error || ok) && <div style={{ position: "sticky", bottom: 0, fontSize: 13, fontWeight: 700, color: error ? "#F87171" : "#4ADE80", padding: 6, textAlign: "center", background: "var(--bg, #09090B)" }}>{error || ok}</div>}
    {inicio && <PantallaInicio onCerrar={() => setInicio(false)} />}
  </Ventana>;
}

function BorrarCuenta({ onCerrar, onHecho }) {
  const [t, setT] = useState(""), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  // (Food 0.21.0) las fotos las borra el servidor: la app ya no podía (al borrar la cuenta, su sesión deja de valer)
  const borrar = async () => { setOcupado(true); setError(""); try { await api("borrar_cuenta", { confirmar: "BORRAR" }); onHecho(); } catch (e) { setError(e.message); setOcupado(false); } };
  return <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 12, border: "1px solid rgba(248,113,113,.4)" }}>
    <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>Se borra tu perfil, tus comidas, tus fotos y tus notas. No se puede deshacer. Escribe BORRAR:</span>
    <Entrada value={t} onChange={e => setT(e.target.value)} autoCapitalize="characters" />
    <div style={{ display: "flex", gap: 8 }}><Boton peque disabled={ocupado} onClick={onCerrar}>Cancelar</Boton><Boton peque tipo="peligro" disabled={t !== "BORRAR" || ocupado} onClick={borrar}>{ocupado ? "Borrando…" : "Borrar mi cuenta"}</Boton></div>
    {error && <span style={{ fontSize: 13, color: "#F87171" }}>{error}</span>}
  </div>;
}

/** (Food 0.17.0) ≡ › Usuario y contraseña. Él: «que se puedan registrar con… su nombre de usuario y… una contraseña sin usar
 *  Google… y esas credenciales se le podrán guardar en el móvil». Una cuenta de Google también se puede poner una y entrar
 *  de las dos maneras. Es un <form> con autocomplete para que el móvil ofrezca guardarla. */
function PonerClave() {
  const [yo, setYo] = useState(null), [actual, setActual] = useState(""), [clave, setClave] = useState(""), [clave2, setClave2] = useState("");
  const [ver, setVer] = useState(false), [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [hecho, setHecho] = useState(false);
  useEffect(() => { api("yo").then(setYo).catch(e => setError(e.message)); }, []);
  if (!yo) return <span style={{ color: error ? "#F87171" : "var(--text-3)" }}>{error || "Cargando…"}</span>;
  const usuario = (yo.usuario && yo.usuario.usuario) || "", tiene = !!yo.con_clave;
  const listo = clave.length >= 6 && clave === clave2 && (!tiene || actual.length > 0);
  const enviar = async (e) => {
    e.preventDefault(); if (!listo || ocupado) return;
    setOcupado(true); setError("");
    try {
      await api("clave_poner", { clave, actual: tiene ? actual : undefined });
      try { if (window.PasswordCredential && navigator.credentials) await navigator.credentials.store(new window.PasswordCredential({ id: usuario, password: clave, name: "@" + usuario })); } catch (x) {}
      setHecho(true); setYo({ ...yo, con_clave: true }); setActual(""); setClave(""); setClave2("");
    } catch (x) { setError(x.message || String(x)); }
    setOcupado(false);
  };
  return <form onSubmit={enviar} method="post" action="#" autoComplete="on" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <span style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.55 }}>
      {tiene ? <>Ya puedes entrar con <b style={{ color: "var(--text)" }}>@{usuario}</b> y tu contraseña. Aquí la puedes cambiar.</>
        : <>Ponte una contraseña y podrás entrar con <b style={{ color: "var(--text)" }}>@{usuario}</b> sin Google: en la pantalla de entrada, «Entrar». El móvil te ofrecerá guardarla.</>}</span>
    {hecho && <span style={{ fontSize: 13.5, color: "#4ADE80", fontWeight: 700 }}>Contraseña guardada.</span>}
    <Campo etiqueta="Nombre de usuario"><Entrada name="username" value={usuario} readOnly autoComplete="username" style={{ opacity: .7 }} /></Campo>
    {tiene && <Campo etiqueta="Contraseña de ahora"><Entrada name="current-password" type={ver ? "text" : "password"} value={actual} maxLength={200} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={e => setActual(e.target.value)} /></Campo>}
    <Campo etiqueta={tiene ? "Contraseña nueva" : "Contraseña"}><Entrada name="new-password" type={ver ? "text" : "password"} value={clave} maxLength={200} placeholder="Mínimo 6 caracteres" autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={e => setClave(e.target.value)} /></Campo>
    <Campo etiqueta="Repite la contraseña"><Entrada name="new-password-2" type={ver ? "text" : "password"} value={clave2} maxLength={200} autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={e => setClave2(e.target.value)} /></Campo>
    <button type="button" onClick={() => setVer(v => !v)} style={{ alignSelf: "flex-start", fontSize: 13, color: "var(--text-2)", textDecoration: "underline" }}>{ver ? "Ocultar las contraseñas" : "Ver las contraseñas"}</button>
    {clave2 && clave !== clave2 && <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Las dos contraseñas no son iguales.</span>}
    {error && <span style={{ fontSize: 13, color: "#F87171" }}>{error}</span>}
    <Boton type="submit" tipo="rojo" disabled={!listo || ocupado}>{ocupado ? "Guardando…" : tiene ? "Cambiar la contraseña" : "Poner la contraseña"}</Boton>
  </form>;
}
