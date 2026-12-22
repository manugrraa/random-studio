import React from "react";
const { useState, useEffect, useRef } = React;
import { guardarFotoManu } from "./manu/nube";
import { logoSvg } from "./marca_apps";
import { AVATAR_HISTORIAS, AVATAR_RDR } from "./perfiles_img";
import { YT_BACKEND, googleElegirCuenta, ytCanjear } from "./datos";
import { fijarPerfilEnUso, fijarTiposPerfil } from "./perfil_estado";
import { accesoApi, olvidarEquipo } from "./seguridad";
import { useArrastre, CSS_ARRASTRE } from "./arrastre";

/* ============================ PERFILES (v3.21; v3.30 cuentas con permiso) ============================
 * Pantalla de inicio. Cada perfil es una cuenta de Google con canal de YouTube (su foto es la del canal).
 * No hay perfiles predeterminados: el servidor dice qué cuentas puede abrir ESTE equipo (/api/acceso).
 *  - Aprobada: se entra.
 *  - Pendiente: sale con candado hasta que el portátil (o un administrador) da permiso; se comprueba sola cada 4 s.
 *  - «+»: inicia sesión con Google y pide permiso para esa cuenta en este equipo (v3.40: o crea un perfil local)
 *  - Si la conexión está bloqueada, solo se ve la pantalla de acceso bloqueado.
 * «Entrar siempre con este perfil» la salta en los siguientes arranques, pero solo si el servidor sigue dando permiso.
 */

const RESPALDO = { rderandom: AVATAR_RDR, randomhistorias: AVATAR_HISTORIAS };
const LEMAS = { rderandom: "Canal principal", randomhistorias: "Historias animadas", reachit: "MDMarketing" };   // (30-11: ReachIt pasa a llamarse MDM · MDMarketing; el id sigue siendo «reachit»)

/** Las cuentas que conoce este equipo (se rellena desde el servidor; los demás módulos la leen tal cual). */
export const PERFILES = [];
/* v3.40 (Carental), él: "me debes dejar crear perfiles locales, que no dependan de una cuenta de Google; se administrarán
 * dentro del equipo en el que se hayan creado". Viven en este equipo (electron/brutos.cjs) y van detrás de las cuentas.
 * El candado se respeta: solo se ven y se abren si este equipo tiene permiso (alguna cuenta aprobada). */
let LOCALES = [];
export const esLocal = (id) => /^local-/.test(String(id || ""));
async function cargarLocales() {
  // (4.27.1) dos intentos: si el primero falla o llega sin respuesta, no se queda la lista sin los locales
  for (let i = 0; i < 2; i++) {
    try {
      if (!(window.studioFS && window.studioFS.localesLeer)) return;
      const r = await window.studioFS.localesLeer();
      if (r && Array.isArray(r.perfiles)) { LOCALES = r.perfiles; return; }
    } catch (e) {}
    await new Promise(ok => setTimeout(ok, 400));
  }
}
/* (11-12, él: «el personal ponlo para que también le pueda dar acceso») el perfil Manu es un permiso más de cada equipo
 * (perfiles.id "manu", tipo "personal", Administración › Equipos › «Manu · personal»; solo lo da el portátil). No es una
 * cuenta: no entra en PERFILES; solo dice si en este equipo sale su tarjeta. */
let _manu = false;
export const manuPermitido = () => _manu;
function ponerPerfiles(lista0) {
  _manu = (lista0 || []).some(p => p.tipo === "personal" && p.permiso === "aprobado");
  const lista = (lista0 || []).filter(p => p.tipo !== "personal");
  fijarTiposPerfil(lista);
  // 29-11: la cuenta de Claude de cada perfil, al proceso principal (la usa al lanzar Claude y el clon)
  try { if (window.studioFS && window.studioFS.claudePorPerfil) window.studioFS.claudePorPerfil(Object.fromEntries(lista.filter(p => p.ia).map(p => [p.id, p.ia]))); } catch (e) {}
  const nNeg = (id) => lista.filter(x => x.padre === id).length;
  const cuentas = lista.map(p => ({ ...p, lema: p.tipo === "empresa" ? `${LEMAS[p.id] || "Empresa"} · ${nNeg(p.id)} ${nNeg(p.id) === 1 ? "negocio" : "negocios"}`
    : p.tipo === "negocio" ? "Negocio" : (LEMAS[p.id] || "Canal de YouTube"),
    avatar: RESPALDO[p.id] || inicial(p.nombre), activo: p.permiso === "aprobado" }));
  const conPermiso = cuentas.some(p => p.activo);
  PERFILES.splice(0, PERFILES.length, ...cuentas, ...(conPermiso ? LOCALES.map(p => ({ ...p, local: true, lema: "Perfil local · este equipo",
    avatar: inicial(p.nombre), activo: true })) : []));
  guardar(K_CUENTAS, JSON.stringify(lista0 || []));   // (con el permiso personal: sin conexión también sale su tarjeta)
}

const K_PERFIL = "rs_perfil", K_SIEMPRE = "rs_perfil_siempre", K_CUENTAS = "rs_perfil_cuentas";
/* (10-12, él: «se deben poder reorganizar… arrastrarlos para poner uno delante de otro») El orden de las cuentas y de los
 * negocios va en la nube (perfiles.orden, accion «orden»): el mismo en todos los equipos. Los perfiles locales y la tarjeta
 * Manu solo existen aquí: su sitio se guarda en este equipo (rs_orden_perfiles, la lista entera tal como se dejó). */
const K_ORDEN = "rs_orden_perfiles";
const soloAqui = (id) => id === "manu" || esLocal(id);
function conOrdenLocal(items) {
  let g = []; try { g = JSON.parse(localStorage.getItem(K_ORDEN) || "[]"); } catch (e) {}
  if (!Array.isArray(g) || !g.length) return items;
  const res = items.filter(x => !soloAqui(x.id));
  items.filter(x => soloAqui(x.id)).map(x => ({ x, i: g.indexOf(x.id) })).sort((a, b) => (a.i < 0 ? 1e9 : a.i) - (b.i < 0 ? 1e9 : b.i))
    .forEach(({ x, i }) => { if (i < 0) res.push(x); else res.splice(Math.min(i, res.length), 0, x); });
  return res;
}
let _sesion = null;                       // perfil elegido en esta ejecución

export function perfilActual() { return _sesion; }

/* v3.26: cada perfil es una cuenta con las mismas opciones. Sus datos guardados (vídeos, tareas, sesión de
 * Google, código de sincronización, ajustes de cada apartado...) van aparte: en cualquier perfil que no sea
 * RDeRandom, las claves de localStorage llevan delante «perfil:<id>:». RDeRandom usa las de siempre (no se
 * mueve nada). Son comunes a todos los perfiles: el propio perfil, la llave del equipo, el tema, la barra
 * plegada y las preferencias del RandomEditor (módulo aparte). */
const GLOBALES = /^(rs_perfil|rs_disp_id|rds_theme|rds_barra_plegada|red_)/;
const clavePerfil = (id, key) => id === "rderandom" ? key : "perfil:" + id + ":" + key;
let _almacen = false;
// v3.40.1: los originales, guardados antes de separar el almacén, para leer lo de OTRO perfil (las historias usan siempre
// la sesión de RandomHistorias, estés en el perfil que estés)
const _proto = typeof Storage !== "undefined" ? Storage.prototype : null;
const _crudo = _proto ? { get: _proto.getItem, set: _proto.setItem } : null;
export function almacenDe(id) {
  return {
    get: (key) => { try { return _crudo.get.call(window.localStorage, clavePerfil(id, key)); } catch (e) { return null; } },
    set: (key, v) => { try { _crudo.set.call(window.localStorage, clavePerfil(id, key), v); } catch (e) {} },
  };
}
function separarAlmacen(id) {
  if (_almacen || id === "rderandom") return;
  _almacen = true;
  const ls = window.localStorage, proto = Object.getPrototypeOf(ls);
  const get = proto.getItem, set = proto.setItem, quitar = proto.removeItem;
  const k = (s, key) => (s === ls && !GLOBALES.test(String(key))) ? clavePerfil(id, key) : key;
  proto.getItem = function (key) { return get.call(this, k(this, key)); };
  proto.setItem = function (key, v) { return set.call(this, k(this, key), v); };
  proto.removeItem = function (key) { return quitar.call(this, k(this, key)); };
}

/** 2/11: las ventanas de Studio que no son la principal (la del RandomChat) usan el perfil que ya está puesto,
 *  sin volver a ponerlo: solo su almacén (sesión de Google, ajustes). */
export function usarPerfilPuesto(id) {
  if (!id) return;
  _sesion = id;
  fijarPerfilEnUso(id);
  separarAlmacen(id);
}

/* (4-12, 4.44.0, él: «una opción de doble ventana para poder poner 2 perfiles», solo en el PC) LA SEGUNDA VENTANA: otra
 * ventana del Studio con otro perfil. Se abre con ?segunda=1&principal=<perfil de la principal> y lo recuerda en su
 * sessionStorage (sobrevive a recargar). Su perfil solo vale para ella: el proceso principal lo apunta para ESA ventana
 * (perfil-poner con soloVentana) y el de la principal no cambia. No arranca nada de fondo (eso ya lo hace la principal). */
const K_SEGUNDA = "rs_perfil_segunda";       // el último perfil de la segunda ventana (empieza por rs_perfil: es de este equipo)
const _qs = (() => { try { return new URLSearchParams(location.search); } catch (e) { return new URLSearchParams(""); } })();
const _segunda = (() => {
  try {
    if (_qs.get("segunda") === "1") { sessionStorage.setItem("rs_segunda", _qs.get("principal") || ""); return true; }
    return sessionStorage.getItem("rs_segunda") !== null;
  } catch (e) { return _qs.get("segunda") === "1"; }
})();
export const esSegundaVentana = () => _segunda;
/** El perfil de la ventana principal (el que esta no puede abrir). */
export function perfilPrincipal() { try { return sessionStorage.getItem("rs_segunda") || _qs.get("principal") || ""; } catch (e) { return _qs.get("principal") || ""; } }
export const perfilSegundaGuardado = () => leer(K_SEGUNDA);
export const olvidarPerfilSegunda = () => { try { localStorage.removeItem(K_SEGUNDA); } catch (e) {} };

/** Prepara el perfil ANTES de montar la app: almacén aparte y, en el escritorio, datos y carpetas del perfil. */
export async function entrarEnPerfil(id) {
  // 29-11 (ReachIt): un negocio usa la sesión de Google de su empresa (es la misma cuenta)
  const pp = PERFILES.find(x => x.id === id);
  // (12-12) y si la de la empresa es más nueva, también: antes solo si el negocio no tenía ninguna, y una sesión vieja o de
  // otra cuenta se quedaba en el negocio para siempre («Nube sin conectar»)
  if (pp && pp.tipo === "negocio" && pp.padre) {
    const t = leer(clavePerfil(pp.padre, "rds_yt_tokens")), mia = leer(clavePerfil(id, "rds_yt_tokens"));
    const caduca = (x) => { try { return (JSON.parse(x) || {}).expires_at || 0; } catch (e) { return 0; } };
    if (t && (!mia || caduca(t) > caduca(mia))) guardar(clavePerfil(id, "rds_yt_tokens"), t);
  }
  _sesion = id;
  fijarPerfilEnUso(id);
  separarAlmacen(id);
  const p = PERFILES.find(x => x.id === id);
  const info = p ? (p.local ? { nombre: p.nombre, local: true } : p.tipo === "negocio" || p.tipo === "empresa" ? { nombre: p.nombre } : { nombre: p.nombre, canal: p.canal_id }) : null;
  // (4.44.0) en la segunda ventana, solo para ella
  if (_segunda) { try { localStorage.setItem(K_SEGUNDA, id); } catch (e) {} }
  try { if (window.studioFS && window.studioFS.perfilPoner) await window.studioFS.perfilPoner(id, _segunda ? { ...(info || {}), soloVentana: true } : info); } catch (e) {}
}

// ------------------------------------------------------------------ fotos de perfil
const kFoto = (id) => "rs_perfil_foto_" + id;          // la que subiste tú (data URL)
const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const guardar = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };

function inicial(nombre) {
  const l = String(nombre || "?").trim().charAt(0).toUpperCase();
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD700"/><stop offset="1" stop-color="#B8860B"/></linearGradient></defs><rect width="100" height="100" fill="#141414"/><text x="50" y="66" font-family="Arial" font-weight="800" font-size="52" text-anchor="middle" fill="url(#g)">${l}</text></svg>`);
}
export function fotoPerfil(p) { return leer(kFoto(p.id)) || p.foto || p.avatar; }

function recortar(file) {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => {
      const lado = Math.min(img.width, img.height), c = document.createElement("canvas");
      c.width = c.height = 400;
      c.getContext("2d").drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 400, 400);
      URL.revokeObjectURL(img.src);
      ok(c.toDataURL("image/jpeg", 0.88));
    };
    img.onerror = () => ko(new Error("No es una imagen válida"));
    img.src = URL.createObjectURL(file);
  });
}

/**
 * Al arrancar: pregunta al servidor qué cuentas puede abrir este equipo.
 * Devuelve { bloqueado, ip } | { auto: id } (entrar directo) | { lista }.
 */
/** (8-12, él: «no se reparten bien las historias y se quedan pilladas en un solo equipo») la cuenta de Claude de cada
 * perfil solo se leía al arrancar: el Ordenador, abierto desde la víspera, siguió gastando de «claudie» en RandomHistorias
 * después de pasarlo a «maggi», se quedó sin límite y paró 11 historias hasta la tarde. El trabajador la vuelve a leer
 * cada 10 min (una consulta pequeña) y se la pasa al proceso principal. */
export async function refrescarIaPerfiles() {
  if (!(window.studioFS && window.studioFS.claudePorPerfil)) return;
  const j = await accesoApi(YT_BACKEND, "estado");
  if (!j || j.baneado || !Array.isArray(j.perfiles) || !j.perfiles.length) return;
  for (const p of j.perfiles) { const x = PERFILES.find(y => y.id === p.id); if (x) x.ia = p.ia || null; }
  await window.studioFS.claudePorPerfil(Object.fromEntries(j.perfiles.filter(p => p.ia).map(p => [p.id, p.ia])));
}
export async function comprobarAcceso() {
  let j;
  const segunda = esSegundaVentana();
  await cargarLocales();
  try { j = await accesoApi(YT_BACKEND, "estado"); }
  catch (e) {
    // sin conexión: las que ya estaban aprobadas en este equipo (los datos de la nube siguen protegidos en el servidor)
    let cache = [];
    try { cache = JSON.parse(leer(K_CUENTAS) || "[]"); } catch (x) {}
    ponerPerfiles(cache);
    return { lista: PERFILES, sinConexion: true };
  }
  if (j.baneado) return { bloqueado: true, ip: j.ip };
  ponerPerfiles(j.perfiles || []);
  // (4.44.0) la segunda ventana no toca «volver» ni «siempre» (son de la principal): solo necesita la lista
  if (segunda) return { lista: PERFILES, dispositivo: j.dispositivo };
  // v3.37.4: tras reiniciarse para actualizar, vuelve sola al perfil en el que estaba (si no, el equipo dejaba de trabajar)
  const volver = leer("rs_perfil_volver");
  if (volver) try { localStorage.removeItem("rs_perfil_volver"); } catch (e) {}
  const auto = (leer(K_SIEMPRE) === "1" || (volver && volver === leer(K_PERFIL))) && PERFILES.find(p => p.id === leer(K_PERFIL) && p.activo);
  return auto ? { auto: auto.id } : { lista: PERFILES, dispositivo: j.dispositivo };
}

/** (29-11, Fase 4) pasar directamente a otro perfil (el selector de la barra lateral), sin la pantalla de perfiles. */
export function irAPerfil(id) {
  if (esSegundaVentana()) {
    if (id === perfilPrincipal()) { alert("Ese perfil ya está abierto en la ventana principal. Elige otro para esta ventana."); return; }
    try { localStorage.setItem(K_SEGUNDA, id); } catch (e) {}
    location.reload();
    return;
  }
  try { localStorage.setItem(K_PERFIL, id); localStorage.setItem("rs_perfil_volver", id); } catch (e) {}
  location.reload();
}

export function cambiarPerfil() {
  if (esSegundaVentana()) { try { localStorage.removeItem(K_SEGUNDA); } catch (e) {} location.reload(); return; }
  try { localStorage.removeItem(K_SIEMPRE); } catch (e) {}
  location.reload();
}

const CSS = `
@keyframes rsp-entra { from { opacity: 0; transform: translateY(18px) scale(.97) } to { opacity: 1; transform: none } }
@keyframes rsp-brillo { 0%,100% { opacity: .55; transform: translate(-50%,-50%) scale(1) } 50% { opacity: .85; transform: translate(-50%,-50%) scale(1.08) } }
@keyframes rsp-flota { 0% { transform: translateY(0); opacity: 0 } 15% { opacity: .9 } 100% { transform: translateY(-110vh); opacity: 0 } }
@keyframes rsp-sale { to { opacity: 0; transform: scale(1.04); filter: blur(6px) } }
@keyframes rsp-late { 0%,100% { transform: scale(1); opacity: .9 } 50% { transform: scale(1.08); opacity: 1 } }
@keyframes rsp-abre { 0% { transform: scale(1) rotate(0) } 40% { transform: scale(1.25) rotate(-12deg) } 100% { transform: scale(0) rotate(20deg); opacity: 0 } }
@keyframes rsp-gira { to { transform: rotate(360deg) } }
.rsp-carta { transition: transform .22s cubic-bezier(.2,.8,.2,1), filter .22s; }
.rsp-avatar { transition: transform .22s cubic-bezier(.2,.8,.2,1), box-shadow .22s; }
.rsp-lapiz { opacity: 0; transition: opacity .18s, transform .18s; }
.rsp-carta:focus-visible .rsp-avatar { transform: translateY(-8px) scale(1.04); box-shadow: 0 0 0 3px #D4AF37, 0 18px 60px -10px rgba(212,175,55,.55); }
.rsp-carta:focus-visible .rsp-nombre { color: #FFD700; }
.rsp-lapiz:focus-visible { opacity: 1; }
.rsp-op { text-align: left; font-size: 13px; font-weight: 600; color: #F5F5F5; padding: 9px 12px; border-radius: 8px; background: none; border: none; cursor: pointer; }
/* (12-12) el «levantar» de las tarjetas, solo con ratón: en el móvil el último toque las dejaba levantadas y descolocadas */
@media (hover: hover) {
  .rsp-carta:hover .rsp-avatar { transform: translateY(-8px) scale(1.04); box-shadow: 0 0 0 3px #D4AF37, 0 18px 60px -10px rgba(212,175,55,.55); }
  .rsp-carta:hover .rsp-nombre { color: #FFD700; }
  .rsp-carta.bloq:hover .rsp-avatar { transform: none; box-shadow: 0 0 0 1px #2a2a2a; }
  .rsp-carta.bloq:hover .rsp-nombre { color: #8a8a8a; }
  .rsp-carta:hover .rsp-lapiz { opacity: 1; }
  .rsp-lapiz:hover { transform: scale(1.1); }
  .rsp-op:hover:not(:disabled) { background: rgba(212,175,55,.12); color: #FFD700; }
  .rsp-nueva:hover .rsp-avatar { border-color: #D4AF37 !important; color: #FFD700 !important; transform: translateY(-8px); }
}
@media (hover: none) { .rsp-lapiz { opacity: 1; } }
`;

const Candado = ({ s = 12 }) => (
  <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>);

function Particulas({ color = "#D4AF37" }) {
  const ps = Array.from({ length: 22 }, (_, i) => ({
    left: (i * 37) % 100, delay: (i * 1.7) % 12, dur: 10 + (i * 3) % 9, size: 2 + (i % 3),
  }));
  return ps.map((p, i) => (
    <span key={i} style={{ position: "absolute", bottom: -10, left: p.left + "%", width: p.size, height: p.size, borderRadius: 9,
      background: color, boxShadow: "0 0 8px " + color, animation: `rsp-flota ${p.dur}s linear ${p.delay}s infinite`, opacity: 0 }} />));
}

/* (12-12, él: «en móvil hay un poco de colapso… con la usabilidad»): el logo y el pie iban FIJOS y el bloque centrado con
 * justify-content: cuando no cabía (móvil), el título se iba debajo de la hora, el logo tapaba el subtítulo y el pie tapaba
 * «Añadir cuenta». Ahora logo y pie van en el flujo y el bloque se centra con margin auto (si no cabe, se hace scroll). */
function Fondo({ children, saliendo, rojo, pie }) {
  const c = rojo ? "220,38,38" : "212,175,55";
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#000", color: "#F5F5F5", overflow: "auto",
      display: "flex", flexDirection: "column", alignItems: "center",
      // iPhone: la isla de la cámara y la barra de abajo (viewport-fit=cover) no tapan nada
      padding: "calc(env(safe-area-inset-top, 0px) + 20px) 16px calc(env(safe-area-inset-bottom, 0px) + 14px)",
      animation: saliendo ? "rsp-sale .42s ease forwards" : "none" }}>
      <style>{CSS + CSS_ARRASTRE}</style>
      <div style={{ position: "fixed", left: "50%", top: "38%", width: "90vmax", height: "90vmax", borderRadius: "50%",
        background: `radial-gradient(circle, rgba(${c},.20) 0%, rgba(${c},.06) 35%, transparent 65%)`, animation: "rsp-brillo 7s ease-in-out infinite", pointerEvents: "none" }} />
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none" }}><Particulas color={rojo ? "#DC2626" : "#D4AF37"} /></div>
      <div style={{ position: "relative", flex: "none", display: "flex", justifyContent: "center", alignItems: "center", gap: 10, marginBottom: 28 }}>
        <div className="gold-glow" style={{ width: 34, height: 34, borderRadius: 8, flex: "none" }} dangerouslySetInnerHTML={{ __html: logoSvg("studio", 34) }} />
        <div style={{ fontFamily: "'Sora'", fontWeight: 700, fontSize: 17, letterSpacing: "-.01em" }}>Random<span className="gold-text">Studio</span></div>
      </div>
      <div style={{ position: "relative", margin: "auto 0", width: "100%", display: "flex", flexDirection: "column", alignItems: "center", flex: "none" }}>{children}</div>
      {pie && <div style={{ position: "relative", flex: "none", marginTop: 28, textAlign: "center", fontSize: 11.5, color: "#555", padding: "0 8px", lineHeight: 1.5 }}>{pie}</div>}
    </div>);
}

/** Conexión bloqueada: no se puede hacer nada hasta que el portátil lo revise. */
export function PantallaBloqueo({ ip }) {
  return (
    <Fondo rojo>
      <div style={{ position: "relative", textAlign: "center", maxWidth: 440, animation: "rsp-entra .6s ease both" }}>
        <div style={{ width: 92, height: 92, margin: "0 auto 22px", borderRadius: 26, display: "flex", alignItems: "center", justifyContent: "center",
          background: "rgba(220,38,38,.12)", border: "1px solid rgba(220,38,38,.5)", color: "#F87171", animation: "rsp-late 2.4s ease-in-out infinite" }}>
          <Candado s={40} />
        </div>
        <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: "clamp(24px,4vw,34px)", letterSpacing: "-.02em" }}>Acceso bloqueado</div>
        <div style={{ fontSize: 14, color: "#A3A3A3", marginTop: 10, lineHeight: 1.6 }}>
          Esta conexión no tiene permiso para entrar en RandomStudio. El administrador revisará el bloqueo.
        </div>
        {ip && <div style={{ marginTop: 18, fontSize: 12, color: "#6B6B6B", fontFamily: "ui-monospace,Consolas,monospace" }}>IP {ip}</div>}
      </div>
    </Fondo>);
}

export function PantallaPerfiles({ onElegir, codigo, inicial: ini, onManu }) {
  const [lista, setLista] = useState(() => [...PERFILES]);
  const [disp, setDisp] = useState(ini && ini.dispositivo || null);
  const [bloqueo, setBloqueo] = useState(null);
  const [siempre, setSiempre] = useState(false);
  const [saliendo, setSaliendo] = useState(null);
  const [abriendo, setAbriendo] = useState(null);      // perfil que acaba de recibir permiso (animación del candado)
  const [ocupado, setOcupado] = useState(codigo ? "Comprobando tu cuenta de Google…" : "");
  const [error, setError] = useState(ini && ini.sinConexion ? "Sin conexión con el servidor: solo puedes entrar en las cuentas ya aprobadas." : "");
  const [, refrescar] = useState(0);
  const [menu, setMenu] = useState(null);
  const [creando, setCreando] = useState(null);        // v3.40: el perfil local que se está creando { nombre, brutos }
  const [empresaAbierta, setEmpresaAbierta] = useState(null);   // 29-11 (ReachIt): la empresa cuyos negocios se ven
  const [creandoEmpresa, setCreandoEmpresa] = useState(null);   // nombre de la empresa nueva
  const [cred, setCred] = useState(null);                       // (5-12) entrar en una empresa con usuario y contraseña { usuario, clave }
  const subir = useRef(null);
  const antes = useRef(new Set(PERFILES.filter(p => p.activo).map(p => p.id)));
  const arr = useArrastre((ids) => guardarOrden(ids));
  useEffect(() => { arr.terminar(); }, [empresaAbierta]);   // al entrar o salir de una empresa se deja de ordenar
  const size = Math.min(160, Math.max(108, Math.round(window.innerWidth / 7.5)));
  const conTeclado = !(window.matchMedia && window.matchMedia("(hover: none)").matches);   // en el móvil no hay «Intro»

  const actualizar = async () => {
    try {
      await cargarLocales();
      const j = await accesoApi(YT_BACKEND, "estado");
      if (j.baneado) { setBloqueo(j.ip || ""); return; }
      ponerPerfiles(j.perfiles || []);
      const nuevos = PERFILES.filter(p => p.activo && !antes.current.has(p.id));
      nuevos.forEach(p => antes.current.add(p.id));
      if (nuevos.length) { setAbriendo(nuevos[0].id); setTimeout(() => setAbriendo(null), 1400); }
      setLista([...PERFILES]); setDisp(j.dispositivo || null); setError("");
    } catch (e) { setError("Sin conexión con el servidor"); }
  };

  // (30-11, 4.27.1, él: «¿por qué el RandomVerso ya no está?») tras un reinicio para actualizar, la pantalla salió sin los
  // perfiles locales aunque perfiles_locales.json estaba entero: se vuelve a mirar al poco de abrirla (locales y cuentas)
  useEffect(() => { const t = setTimeout(actualizar, 1500); return () => clearTimeout(t); }, []);

  // con alguna cuenta esperando permiso, se comprueba sola cada 4 s
  const hayPendientes = lista.some(p => !p.activo);
  useEffect(() => {
    if (!hayPendientes) return;
    // (22-12) a la vista: cada 4 s los 2 primeros minutos (él está aprobando en el otro equipo) y luego cada 30 s; oculta, nada
    const t0 = Date.now(); let ultima = 0;
    const t = setInterval(() => { if (document.visibilityState !== "visible" || (Date.now() - t0 > 120000 && Date.now() - ultima < 30000)) return; ultima = Date.now(); actualizar(); }, 4000);
    return () => clearInterval(t);
  }, [hayPendientes]);

  // vuelta de Google en la web (?code=...&state=rs_entrar)
  useEffect(() => { if (codigo) conCodigo(codigo); }, []);

  async function conCodigo(code) {
    setOcupado("Comprobando tu cuenta de Google…"); setError("");
    try {
      const t = await ytCanjear(code);
      if (t && t.baneado) { setBloqueo(""); return; }
      if (!t || !t.access_token) throw new Error("No se pudo completar el inicio de sesión con Google");
      let empresa = null; try { empresa = localStorage.getItem("rs_empresa_pendiente"); localStorage.removeItem("rs_empresa_pendiente"); } catch (e) {}
      const j = await accesoApi(YT_BACKEND, "solicitar", t.access_token, empresa ? { tipo: "empresa", empresa } : null);
      if (j.baneado) { setBloqueo(j.ip || ""); return; }
      // la sesión de Google se queda guardada en ESE perfil
      guardar(clavePerfil(j.perfil.id, "rds_yt_tokens"), JSON.stringify(t));
      await actualizar();
    } catch (e) { setError(e.message || String(e)); }
    setOcupado("");
  }

  const nuevaEmpresa = async () => {
    const nombre = (creandoEmpresa || "").trim();
    if (nombre.length < 2) { setError("Ponle un nombre a la empresa"); return; }
    try { localStorage.setItem("rs_empresa_pendiente", nombre); } catch (e) {}
    setCreandoEmpresa(null);
    await nuevaCuenta(true);
  };
  const nuevaCuenta = async (deEmpresa) => {
    if (ocupado) return;
    setError("");
    // (22-12) si no se viene de «empresa», fuera la marca de un intento anterior cancelado: «Cuenta de Google» pedía los permisos de
    // empresa y daba de alta el canal como si lo fuera
    if (deEmpresa !== true) { try { localStorage.removeItem("rs_empresa_pendiente"); } catch (e) {} }
    try {
      const code = await googleElegirCuenta();     // en la web se va a Google y vuelve
      if (code) await conCodigo(code);
      else if (window.studioFS) { try { localStorage.removeItem("rs_empresa_pendiente"); } catch (e) {} }   // (30-11) cancelado: sin marca de empresa
    } catch (e) { setError(e.message || String(e)); }
  };

  /* (5-12, él: «en añadir cuenta va a poder añadir cuenta con credenciales… automáticamente te saldrá el perfil de MDM con
   * todos los negocios dentro») el servidor comprueba usuario y contraseña, aprueba este equipo SOLO para esa empresa y
   * devuelve su sesión de Google, que se queda guardada en el perfil de la empresa (como si hubieras entrado con Google). */
  const entrarConCredenciales = async () => {
    const usuario = (cred && cred.usuario || "").trim(), clave = cred && cred.clave || "";
    if (!usuario || !clave) { setError("Escribe el usuario y la contraseña"); return; }
    if (ocupado) return;
    setOcupado("Comprobando el usuario…"); setError("");
    try {
      if (disp && disp.estado === "revocado") await olvidarEquipo();
      let j;
      try { j = await accesoApi(YT_BACKEND, "credenciales_entrar", null, { usuario, clave }); }
      catch (e) {
        if (!(e.datos && e.datos.olvidar)) throw e;
        await olvidarEquipo();                     // (este equipo estaba borrado o rechazado: entra como equipo nuevo)
        j = await accesoApi(YT_BACKEND, "credenciales_entrar", null, { usuario, clave });
      }
      if (j.baneado) { setBloqueo(j.ip || ""); return; }
      const g = j.google || {};
      guardar(clavePerfil(j.perfil.id, "rds_yt_tokens"), JSON.stringify({ access_token: g.access_token, refresh_token: g.refresh_token || null, expires_at: Date.now() + (g.expires_in || 3600) * 1000 }));
      setCred(null);
      await actualizar();
      setEmpresaAbierta(j.perfil.id);
    } catch (e) { setError(e.message || String(e)); }
    setOcupado("");
  };

  const volverAPedir = async () => {
    await olvidarEquipo();
    setDisp(null); ponerPerfiles([]); setLista([]);
    nuevaCuenta();
  };

  const elegir = (p, entrar) => {
    if (!p || !p.activo || saliendo) return;
    // 29-11: la primera vez (sin la sesión de Google de la empresa en este equipo) se inicia sesión y el servidor la enlaza
    const pe = p.tipo === "empresa" ? p : p.tipo === "negocio" ? lista.find(x => x.id === p.padre) : null;
    if (pe && !leer(clavePerfil(pe.id, "rds_yt_tokens"))) {
      try { localStorage.setItem("rs_empresa_pendiente", pe.nombre); } catch (e) {}
      nuevaCuenta(true); return;
    }
    if (p.tipo === "empresa" && !entrar && empresaAbierta !== p.id) { setEmpresaAbierta(p.id); setMenu(null); return; }
    try { localStorage.setItem(K_PERFIL, p.id); localStorage.setItem(K_SIEMPRE, siempre ? "1" : "0"); } catch (e) {}
    setSaliendo(p.id);
    setTimeout(() => entrarEnPerfil(p.id).then(() => onElegir(p.id)), 420);
  };

  useEffect(() => {
    const cerrar = () => setMenu(null);
    window.addEventListener("click", cerrar);
    return () => window.removeEventListener("click", cerrar);
  }, []);
  useEffect(() => {
    const f = (e) => { if (e.key === "Escape" && empresaAbierta) setEmpresaAbierta(null); if (e.key === "Enter" && !menu) elegir(lista.find(p => p.activo)); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  });

  const puedeLocal = !!(window.studioFS && window.studioFS.localesCrear) && lista.some(p => p.activo && !p.local);
  const crearLocal = async () => {
    const nombre = (creando && creando.nombre || "").trim();
    if (!nombre) { setError("Ponle un nombre al perfil"); return; }
    if (creando.renombrar) {
      const r = await window.studioFS.localesRenombrar(creando.renombrar.id, nombre);
      if (r && r.error) { setError(r.error); return; }
      setCreando(null); setError(""); await actualizar(); return;
    }
    const r = await window.studioFS.localesCrear(nombre, (creando.brutos || "").trim() || null);
    if (!r || r.error) { setError((r && r.error) || "No se pudo crear el perfil"); return; }
    // de entrada, solo los apartados que tienen sentido sin canal de YouTube (se pueden encender en Configuración)
    try { localStorage.setItem("perfil:" + r.perfil.id + ":rds_modulos_off", JSON.stringify(["scheduled", "stats", "directos", "clips", "ranking", "historias", "randomchat"])); } catch (e) {}
    setCreando(null); setError("");
    await actualizar();
  };
  // v3.43.3: con el mismo formulario (window.prompt no existe en la app de escritorio: devolvía null y no hacía nada)
  const renombrarLocal = (p) => { setMenu(null); setError(""); setCreando({ nombre: p.nombre, brutos: "", renombrar: p }); };
  const quitarLocal = async (p) => {
    setMenu(null);
    if (!window.confirm(`¿Quitar el perfil «${p.nombre}» de este equipo?

No se borra nada: sus vídeos, sus brutos y sus carpetas se quedan donde están.`)) return;
    await window.studioFS.localesQuitar(p.id);
    await actualizar();
  };

  // 30-11: meter un perfil local dentro de un negocio de una empresa (Carental → ReachIt › Carental). Si la empresa aún no
  // tiene ese negocio, se crea antes dentro de la empresa (⚙ Ajustes → Negocios) y luego se mete aquí.
  const negociosDestino = lista.filter(x => x.tipo === "negocio" && x.activo);
  const meterEnNegocio = async (p, n) => {
    setMenu(null);
    const emp = lista.find(x => x.id === n.padre);
    if (!window.confirm(`¿Meter «${p.nombre}» dentro de ${emp ? emp.nombre : "la empresa"} › ${n.nombre}?

«${n.nombre}» pasa a ser este perfil: sus carpetas, sus datos y su conexión con Drive sustituyen a lo que tenía «${n.nombre}» en este equipo (eso se guarda aparte, no se borra), y deja de salir suelto en la pantalla de perfiles.`)) return;
    try {
      // lo guardado en este equipo (ajustes de cada apartado, Drive para subir…): manda lo del perfil local
      const de = "perfil:" + p.id + ":", a = "perfil:" + n.id + ":";
      for (const k of Object.keys(window.localStorage)) {
        if (!k.startsWith(de)) continue;
        const resto = k.slice(de.length);
        if (/^rds_yt_tokens$|^rds_modulos_off$/.test(resto)) continue;   // (la sesión y los apartados del negocio son los de la empresa)
        _crudo.set.call(window.localStorage, a + resto, _crudo.get.call(window.localStorage, k));
      }
      if (leer(kFoto(p.id))) guardar(kFoto(n.id), leer(kFoto(p.id)));
      try { if (localStorage.getItem(K_PERFIL) === p.id) localStorage.setItem(K_PERFIL, n.id); } catch (e) {}
      const r = await window.studioFS.localesMover(p.id, n.id);
      if (!r || r.error) throw new Error((r && r.error) || "No se pudo mover");
      await actualizar();
      if (emp) setEmpresaAbierta(emp.id);
    } catch (e) { setError(e.message || String(e)); }
  };

  const elegirFoto = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f || !menu) return;
    try {
      const foto = await recortar(f);
      guardar(kFoto(menu), foto); refrescar(n => n + 1);
      await fotoDeSerie(menu, foto);
    } catch (x) { alert(x.message); }
    setMenu(null);
  };
  // (10-12, él: «que a cada perfil le pueda cambiar la foto predeterminada») en un equipo administrador la foto nueva pasa
  // a ser la de serie del perfil en TODOS sus equipos (la del perfil Manu va con su agenda: MAIN-manufoto)
  const esAdminDisp = !!(disp && disp.estado === "aprobado" && (disp.rol === "dueno" || disp.rol === "admin"));
  const fotoDeSerie = async (id, foto) => {
    if (id === "manu") { try { await guardarFotoManu(foto); } catch (e) {} return; }
    if (!esAdminDisp) return;
    const p = lista.find(x => x.id === id);
    if (!p || p.local) return;
    try {
      await accesoApi(YT_BACKEND, "foto", null, { perfil: id, foto });
      const q = PERFILES.find(x => x.id === id); if (q) q.foto = foto || q.foto;
    } catch (e) { alert("La foto se queda en este equipo, pero no se pudo poner de serie: " + e.message); }
  };

  const guardarOrden = async (ids) => {
    if (!empresaAbierta) try { localStorage.setItem(K_ORDEN, JSON.stringify(ids)); } catch (e) {}
    const nube = ids.filter(id => !soloAqui(id)), pos = new Map(nube.map((id, i) => [id, i]));
    // la lista de este equipo, ya en el orden nuevo (los huecos de los que se mueven se rellenan en su orden)
    const huecos = PERFILES.map((p, i) => pos.has(p.id) ? i : -1).filter(i => i >= 0);
    const movidos = huecos.map(i => PERFILES[i]).sort((a, b) => pos.get(a.id) - pos.get(b.id));
    huecos.forEach((h, k) => { PERFILES[h] = movidos[k]; });
    setLista([...PERFILES]);
    if (nube.length < 2) return;
    try { await accesoApi(YT_BACKEND, "orden", null, { ids: nube }); }
    catch (e) { setError("El orden se queda en este equipo: no se pudo guardar en la nube (" + e.message + ")"); }
  };

  if (bloqueo !== null) return <PantallaBloqueo ip={bloqueo} />;

  const rechazado = disp && disp.estado === "revocado";
  const empresaVista = empresaAbierta && lista.find(p => p.id === empresaAbierta);
  const vistos = empresaVista ? lista.filter(p => p.padre === empresaVista.id) : lista.filter(p => p.tipo !== "negocio");
  const primera = lista.find(p => p.activo);
  const conManu = !empresaVista && manuPermitido() && onManu && primera;
  const items = [...vistos.map(p => ({ id: p.id, p })), ...(conManu ? [{ id: "manu" }] : [])];
  const ordenados = arr.orden ? arr.orden.map(id => items.find(x => x.id === id)).filter(Boolean) : empresaVista ? items : conOrdenLocal(items);
  const puedeOrdenar = esAdminDisp && items.length > 1 && !rechazado;

  /* (10-12) el perfil personal «Manu»: solo en sus equipos administradores; se abre con su PIN (src/manu) */
  const cartaManu = (i) => (
          <div key="manu" {...arr.props("manu")} role="button" tabIndex={0} onClick={() => { if (!ocupado && !arr.editando) onManu(primera.id); }} className={"rsp-carta" + arr.clase("manu")} title="Tu perfil personal: el calendario de todo, tu agenda y tus checklists"
            style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, cursor: "pointer", position: "relative", width: size + 30, outline: "none",
              animation: `rsp-entra .6s ease ${0.12 + i * 0.1}s both` }}>
            <div className="rsp-avatar" style={{ position: "relative", borderRadius: size * 0.2, boxShadow: "0 0 0 1px #2a2a2a" }}>
              <img src={leer(kFoto("manu")) || inicial("Manu")} alt="" style={{ width: size, height: size, borderRadius: size * 0.2, display: "block", objectFit: "cover" }} />
              {!arr.editando && <button className="rsp-lapiz" title="Cambiar la foto" onClick={(e) => { e.stopPropagation(); setMenu(m => m === "manu" ? null : "manu"); }}
                style={{ position: "absolute", right: -6, bottom: -6, width: 32, height: 32, borderRadius: 99, display: "flex", alignItems: "center",
                  justifyContent: "center", background: "#141414", border: "1px solid #3a3119", color: "#D4AF37", boxShadow: "0 4px 14px rgba(0,0,0,.6)", zIndex: 2 }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
              </button>}
              {menu === "manu" && (
                <div onClick={(e) => e.stopPropagation()} style={{ position: "absolute", top: "calc(100% + 12px)", left: "50%", transform: "translateX(-50%)", zIndex: 5,
                  minWidth: 200, whiteSpace: "nowrap", background: "#141414", border: "1px solid #3a3119", borderRadius: 12, padding: 6, boxShadow: "0 18px 50px rgba(0,0,0,.7)",
                  display: "flex", flexDirection: "column", gap: 2 }}>
                  <button onClick={() => subir.current && subir.current.click()} className="rsp-op">Subir una foto…</button>
                  <button disabled={!leer(kFoto("manu"))} onClick={() => { guardar(kFoto("manu"), null); refrescar(n => n + 1); setMenu(null); fotoDeSerie("manu", null); }}
                    className="rsp-op" style={{ opacity: leer(kFoto("manu")) ? 1 : 0.4 }}>Quitar la foto</button>
                </div>)}
              <div style={{ position: "absolute", left: -6, top: -6, width: 26, height: 26, borderRadius: 99, background: "#141414", border: "1px solid #3a3119",
                display: "flex", alignItems: "center", justifyContent: "center", color: "#D4AF37" }}><Candado s={13} /></div>
            </div>
            <div style={{ textAlign: "center" }}>
              <div className="rsp-nombre" style={{ fontFamily: "'Sora'", fontWeight: 700, fontSize: 17 }}>Manu</div>
              <div style={{ fontSize: 12, color: "#A3A3A3", marginTop: 3, fontWeight: 600 }}>Personal · solo tú</div>
            </div>
          </div>  );

  return (
    <Fondo saliendo={saliendo} pie={<>
        {disp ? <>Este equipo: <b style={{ color: "#8a8a8a" }}>{disp.nombre}</b>{disp.rol === "dueno" ? " · manda en todo" : disp.rol === "admin" ? " · administrador" : ""}</> : "Equipo sin registrar"}
        {primera && conTeclado ? " · Pulsa Intro para entrar con " + primera.nombre : ""}</>}>
      <div style={{ position: "relative", textAlign: "center", animation: "rsp-entra .6s ease both" }}>
        <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: "clamp(26px,4vw,40px)", letterSpacing: "-.03em" }}>
          {empresaVista ? empresaVista.nombre : lista.length ? "¿Con qué cuenta entras?" : "Bienvenido a RandomStudio"}</div>
        <div style={{ fontSize: 14, color: "#A3A3A3", marginTop: 8, maxWidth: 520, lineHeight: 1.5 }}>
          {empresaVista ? <>Elige el negocio · <button className="rsp-op" style={{ display: "inline", color: "#FFD700" }} onClick={() => setEmpresaAbierta(null)}>← Volver</button>
            {" · "}<button className="rsp-op" style={{ display: "inline", color: "#FFD700" }} onClick={() => elegir(empresaVista, true)} title="Los apartados de todos sus negocios y crear negocios nuevos">⚙ Ajustes de {empresaVista.nombre}</button></>
            : lista.length ? (lista.some(p => p.local) ? "Cada perfil es una cuenta de Google o un perfil local de este equipo" : "Cada perfil es una cuenta de Google con su canal de YouTube")
            : "Inicia sesión con tu cuenta de Google (el portátil tendrá que darte permiso) o con el usuario y la contraseña de una empresa."}</div>
      </div>

      {puedeOrdenar && (
        <div style={{ position: "relative", marginTop: 14, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", justifyContent: "center", fontSize: 13 }}>
          {arr.editando && <span style={{ color: "#A3A3A3" }}>Arrastra {empresaVista ? "los negocios" : "los perfiles"} para cambiarlos de sitio</span>}
          <button className="rsp-op" style={{ color: "#FFD700", border: "1px solid #3a3119", padding: "7px 14px" }}
            onClick={(e) => { e.stopPropagation(); setMenu(null); arr.editando ? arr.terminar() : arr.empezar(ordenados.map(x => x.id)); }}>
            {arr.editando ? "Hecho" : empresaVista ? "Ordenar negocios" : "Ordenar perfiles"}</button>
        </div>)}

      {rechazado && (
        <div style={{ position: "relative", marginTop: 26, display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", justifyContent: "center",
          background: "rgba(220,38,38,.08)", border: "1px solid rgba(220,38,38,.4)", borderRadius: 12, padding: "10px 14px", fontSize: 13 }}>
          <span style={{ color: "#F87171", fontWeight: 700 }}>El portátil rechazó este equipo.</span>
          <button onClick={volverAPedir} className="rsp-op" style={{ color: "#FFD700", border: "1px solid #3a3119" }}>Volver a pedir permiso</button>
        </div>)}

      <div style={{ position: "relative", display: "flex", gap: "clamp(22px,5vw,52px)", marginTop: 40, flexWrap: "wrap", justifyContent: "center" }}>
        {empresaVista && !vistos.length && <div style={{ fontSize: 13, color: "#A3A3A3", maxWidth: 360, textAlign: "center" }}>
          Todavía no tiene negocios: entra en «⚙ Ajustes de {empresaVista.nombre}» y créalos en Configuración.</div>}
        {ordenados.map((it, i) => {
          if (!it.p) return cartaManu(i);
          const p = it.p, bloq = !p.activo;
          return (
            <div key={p.id} {...arr.props(p.id)} role="button" tabIndex={bloq ? -1 : 0} onClick={() => { if (!arr.editando) elegir(p); }} className={"rsp-carta" + (bloq ? " bloq" : "") + arr.clase(p.id)}
              title={bloq ? "Esperando permiso del portátil" : p.tipo === "empresa" ? "Ver los negocios de " + p.nombre : "Entrar como " + p.nombre}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, cursor: bloq ? "default" : "pointer", position: "relative",
                animation: `rsp-entra .6s ease ${0.12 + i * 0.1}s both`, outline: "none", width: size + 30 }}>
              <div className="rsp-avatar" style={{ position: "relative", borderRadius: size * 0.2, boxShadow: abriendo === p.id ? "0 0 0 3px #22C55E, 0 0 60px rgba(34,197,94,.5)" : "0 0 0 1px #2a2a2a",
                transform: saliendo === p.id ? "scale(1.08)" : undefined }}>
                <img src={fotoPerfil(p)} alt="" referrerPolicy="no-referrer"
                  onError={(e) => { if (e.currentTarget.src !== p.avatar) e.currentTarget.src = p.avatar; }}
                  style={{ width: size, height: size, borderRadius: size * 0.2, display: "block", objectFit: "cover",
                    filter: bloq ? "grayscale(.85) brightness(.4)" : "none", transition: "filter .6s" }} />
                {!bloq && !arr.editando && (
                  <button className="rsp-lapiz" title="Cambiar la foto" onClick={(e) => { e.stopPropagation(); setMenu(m => m === p.id ? null : p.id); }}
                    style={{ position: "absolute", right: -6, bottom: -6, width: 32, height: 32, borderRadius: 99, display: "flex", alignItems: "center",
                      justifyContent: "center", background: "#141414", border: "1px solid #3a3119", color: "#D4AF37", boxShadow: "0 4px 14px rgba(0,0,0,.6)", zIndex: 2 }}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
                  </button>)}
                {menu === p.id && (
                  <div onClick={(e) => e.stopPropagation()} style={{ position: "absolute", top: "calc(100% + 12px)", left: "50%", transform: "translateX(-50%)", zIndex: 5,
                    minWidth: 236, whiteSpace: "nowrap", background: "#141414", border: "1px solid #3a3119", borderRadius: 12, padding: 6, boxShadow: "0 18px 50px rgba(0,0,0,.7)",
                    display: "flex", flexDirection: "column", gap: 2, animation: "rsp-entra .18s ease both" }}>
                    <button onClick={() => subir.current && subir.current.click()} className="rsp-op">Subir una foto…</button>
                    <button disabled={!leer(kFoto(p.id))} onClick={() => { guardar(kFoto(p.id), null); refrescar(n => n + 1); setMenu(null); if (!p.local) fotoDeSerie(p.id, null); }}
                      className="rsp-op" style={{ opacity: leer(kFoto(p.id)) ? 1 : 0.4 }}>{p.local ? "Quitar la foto" : "Usar la del canal de YouTube"}</button>
                    {p.local && <button onClick={() => renombrarLocal(p)} className="rsp-op">Cambiar el nombre…</button>}
                    {p.local && window.studioFS && window.studioFS.localesMover && negociosDestino.map(n => (
                      <button key={n.id} onClick={() => meterEnNegocio(p, n)} className="rsp-op">
                        Meter en {(lista.find(x => x.id === n.padre) || {}).nombre || "empresa"} › {n.nombre}</button>))}
                    {p.local && <button onClick={() => quitarLocal(p)} className="rsp-op" style={{ color: "#F87171" }}>Quitar de este equipo…</button>}
                  </div>)}
                {(bloq || abriendo === p.id) && (
                  <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <div style={{ width: 54, height: 54, borderRadius: 99, display: "flex", alignItems: "center", justifyContent: "center",
                      background: "rgba(0,0,0,.75)", border: "1px solid " + (abriendo === p.id ? "#22C55E" : "#3a3119"), color: abriendo === p.id ? "#22C55E" : "#FFD700",
                      backdropFilter: "blur(4px)", animation: abriendo === p.id ? "rsp-abre 1.2s ease forwards" : "rsp-late 2s ease-in-out infinite" }}>
                      <Candado s={24} />
                    </div>
                  </div>)}
              </div>
              <div style={{ textAlign: "center" }}>
                <div className="rsp-nombre" style={{ fontFamily: "'Sora'", fontWeight: 700, fontSize: 17, color: bloq ? "#8a8a8a" : "#F5F5F5", transition: "color .2s" }}>{p.nombre}</div>
                <div style={{ fontSize: 12, color: bloq ? "#D4AF37" : "#A3A3A3", marginTop: 3, fontWeight: 600, display: "flex", alignItems: "center", gap: 5, justifyContent: "center" }}>
                  {bloq ? <><span style={{ width: 10, height: 10, border: "2px solid #D4AF37", borderTopColor: "transparent", borderRadius: 99, animation: "rsp-gira 1s linear infinite" }} />Esperando permiso del portátil</> : p.lema}
                </div>
              </div>
            </div>);
        })}

        {/* añadir un perfil: con una cuenta de Google o (v3.40, solo si este equipo ya tiene permiso) uno LOCAL sin Google.
            Él: "haz que el + para crear otro perfil te dé la opción de crear un perfil con una cuenta de Google o local" */}
        {!empresaVista && !arr.editando && <div role="button" tabIndex={0} onClick={(e) => { if (ocupado) return; e.stopPropagation(); setMenu(m => m === "+" ? null : "+"); }}
          className="rsp-carta rsp-nueva" title={puedeLocal ? "Añadir un perfil: con una cuenta de Google, con usuario y contraseña o local" : "Iniciar sesión con Google o con el usuario y la contraseña de una empresa"}
          style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, cursor: ocupado ? "wait" : "pointer", width: size + 30, position: "relative",
            animation: `rsp-entra .6s ease ${0.12 + lista.length * 0.1}s both`, outline: "none" }}>
          <div className="rsp-avatar" style={{ width: size, height: size, borderRadius: size * 0.2, border: "2px dashed #3a3a3a", color: "#8a8a8a",
            display: "flex", alignItems: "center", justifyContent: "center", transition: "all .22s" }}>
            {ocupado
              ? <span style={{ width: 34, height: 34, border: "3px solid #D4AF37", borderTopColor: "transparent", borderRadius: 99, animation: "rsp-gira .9s linear infinite" }} />
              : <svg width={size * 0.3} height={size * 0.3} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg>}
          </div>
          <div style={{ textAlign: "center" }}>
            <div className="rsp-nombre" style={{ fontFamily: "'Sora'", fontWeight: 700, fontSize: 17, transition: "color .2s" }}>{!lista.length ? "Iniciar sesión" : puedeLocal ? "Añadir perfil" : "Añadir cuenta"}</div>
            <div style={{ fontSize: 12, color: "#A3A3A3", marginTop: 3, fontWeight: 600 }}>{ocupado || (puedeLocal ? "Google, contraseña o local" : "Google o contraseña")}</div>
          </div>
          {menu === "+" && (
            <div onClick={(e) => e.stopPropagation()} style={{ position: "absolute", top: size + 12, left: "50%", marginLeft: -140, zIndex: 5,   // (sin transform: la animación de entrada lo pisa)
              width: 280, boxSizing: "border-box", background: "#141414", border: "1px solid #3a3119", borderRadius: 12, padding: 6, boxShadow: "0 18px 50px rgba(0,0,0,.7)",
              display: "flex", flexDirection: "column", gap: 2, animation: "rsp-entra .18s ease both", textAlign: "left" }}>
              <button className="rsp-op" onClick={() => { setMenu(null); nuevaCuenta(); }}>
                Cuenta de Google<div style={{ fontSize: 11.5, color: "#8a8a8a", fontWeight: 500, marginTop: 2 }}>Con su canal de YouTube</div></button>
              <button className="rsp-op" onClick={() => { setMenu(null); setCreando(null); setCreandoEmpresa(null); setCred(c => c || { usuario: "", clave: "" }); }}>
                Empresa con usuario y contraseña<div style={{ fontSize: 11.5, color: "#8a8a8a", fontWeight: 500, marginTop: 2 }}>Sin Google · entra con todos sus negocios</div></button>
              {puedeLocal && <button className="rsp-op" onClick={() => { setMenu(null); setCreando(c => c || { nombre: "", brutos: "" }); }}>
                Perfil local<div style={{ fontSize: 11.5, color: "#8a8a8a", fontWeight: 500, marginTop: 2 }}>Sin Google · solo en este equipo</div></button>}
              {puedeLocal && <button className="rsp-op" onClick={() => { setMenu(null); setCreandoEmpresa(""); }}>
                Empresa nueva<div style={{ fontSize: 11.5, color: "#8a8a8a", fontWeight: 500, marginTop: 2 }}>Una cuenta de Google con varios negocios · en la nube</div></button>}
            </div>)}
        </div>}
      </div>
      <input ref={subir} type="file" accept="image/*" style={{ display: "none" }} onChange={elegirFoto} />

      {creando && (
        <div onClick={(e) => e.stopPropagation()} style={{ position: "relative", marginTop: 30, width: "min(460px, 100%)", background: "#141414", border: "1px solid #3a3119",
          borderRadius: 14, padding: 18, display: "flex", flexDirection: "column", gap: 12, animation: "rsp-entra .25s ease both", textAlign: "left" }}>
          <div style={{ fontFamily: "'Sora'", fontWeight: 700, fontSize: 16 }}>{creando.renombrar ? "Cambiar el nombre del perfil" : "Nuevo perfil local"}</div>
          {!creando.renombrar && <div style={{ fontSize: 12.5, color: "#A3A3A3", lineHeight: 1.5 }}>Solo existe en este equipo y no necesita cuenta de Google. {"Sus vídeos se guardan en «Vídeos RDR\\Editados\\<nombre>» y, si conectas Drive dentro del perfil, se suben allí."}</div>}
          <input autoFocus value={creando.nombre} onChange={(e) => setCreando({ ...creando, nombre: e.target.value })} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") crearLocal(); }}
            placeholder="Nombre (p. ej. Carental)" style={{ background: "#0b0b0b", border: "1px solid #2a2a2a", borderRadius: 9, padding: "10px 12px", color: "#F5F5F5", fontSize: 14 }} />
          {!creando.renombrar && <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <input value={creando.brutos} onChange={(e) => setCreando({ ...creando, brutos: e.target.value })} onKeyDown={(e) => e.stopPropagation()}
              placeholder="Carpeta de los brutos (opcional)" style={{ flex: 1, minWidth: 0, background: "#0b0b0b", border: "1px solid #2a2a2a", borderRadius: 9, padding: "10px 12px", color: "#F5F5F5", fontSize: 12.5 }} />
            <button className="rsp-op" style={{ border: "1px solid #3a3119", color: "#FFD700" }}
              onClick={async () => { const r = await window.studioFS.carpetasElegir(creando.brutos || null); if (r) setCreando(c => ({ ...c, brutos: r })); }}>Elegir…</button>
          </div>}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button className="rsp-op" onClick={() => { setCreando(null); setError(""); }}>Cancelar</button>
            <button className="rsp-op" onClick={crearLocal} style={{ background: "linear-gradient(135deg,#FFD700,#D4AF37)", color: "#000" }}>{creando.renombrar ? "Guardar" : "Crear perfil"}</button>
          </div>
        </div>)}

      {creandoEmpresa !== null && (
        <div onClick={(e) => e.stopPropagation()} style={{ position: "relative", marginTop: 30, width: "min(460px, 100%)", background: "#141414", border: "1px solid #3a3119",
          borderRadius: 14, padding: 18, display: "flex", flexDirection: "column", gap: 12, animation: "rsp-entra .25s ease both", textAlign: "left" }}>
          <div style={{ fontFamily: "'Sora'", fontWeight: 700, fontSize: 16 }}>Nueva empresa</div>
          <div style={{ fontSize: 12.5, color: "#A3A3A3", lineHeight: 1.5 }}>Se entra con la cuenta de Google de su Drive. Vive en la nube: se abre desde el portátil, el ordenador y el móvil, y dentro tendrá sus negocios.</div>
          <input autoFocus value={creandoEmpresa} onChange={(e) => setCreandoEmpresa(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Enter") nuevaEmpresa(); }}
            placeholder="Nombre (p. ej. MDM)" style={{ background: "#0b0b0b", border: "1px solid #2a2a2a", borderRadius: 9, padding: "10px 12px", color: "#F5F5F5", fontSize: 14 }} />
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button className="rsp-op" onClick={() => { setCreandoEmpresa(null); setError(""); }}>Cancelar</button>
            <button className="rsp-op" onClick={nuevaEmpresa} style={{ background: "linear-gradient(135deg,#FFD700,#D4AF37)", color: "#000" }}>Iniciar sesión con Google</button>
          </div>
        </div>)}

      {cred && (
        <form onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); entrarConCredenciales(); }}
          style={{ position: "relative", marginTop: 30, width: "min(460px, 100%)", background: "#141414", border: "1px solid #3a3119",
          borderRadius: 14, padding: 18, display: "flex", flexDirection: "column", gap: 12, animation: "rsp-entra .25s ease both", textAlign: "left" }}>
          <div style={{ fontFamily: "'Sora'", fontWeight: 700, fontSize: 16 }}>Entrar en una empresa</div>
          <div style={{ fontSize: 12.5, color: "#A3A3A3", lineHeight: 1.5 }}>Con el usuario y la contraseña que se crean dentro de la empresa (Configuración → Negocios). Este equipo queda con permiso solo para esa empresa y sus negocios.</div>
          <input autoFocus name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={cred.usuario}
            onChange={(e) => setCred({ ...cred, usuario: e.target.value })} onKeyDown={(e) => e.stopPropagation()}
            placeholder="Usuario" style={{ background: "#0b0b0b", border: "1px solid #2a2a2a", borderRadius: 9, padding: "10px 12px", color: "#F5F5F5", fontSize: 14 }} />
          <input type="password" name="password" autoComplete="current-password" value={cred.clave}
            onChange={(e) => setCred({ ...cred, clave: e.target.value })} onKeyDown={(e) => e.stopPropagation()}
            placeholder="Contraseña" style={{ background: "#0b0b0b", border: "1px solid #2a2a2a", borderRadius: 9, padding: "10px 12px", color: "#F5F5F5", fontSize: 14 }} />
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
            <button type="button" className="rsp-op" onClick={() => { setCred(null); setError(""); }}>Cancelar</button>
            <button type="submit" className="rsp-op" disabled={!!ocupado} style={{ background: "linear-gradient(135deg,#FFD700,#D4AF37)", color: "#000", opacity: ocupado ? .6 : 1 }}>{ocupado ? "Comprobando…" : "Entrar"}</button>
          </div>
        </form>)}

      {error && <div style={{ position: "relative", marginTop: 26, fontSize: 13, color: "#F87171", textAlign: "center", maxWidth: 480 }}>{error}</div>}

      {primera && (
        <label style={{ position: "relative", marginTop: 40, display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "#A3A3A3", cursor: "pointer",
          animation: "rsp-entra .6s ease .35s both" }}>
          <span onClick={() => setSiempre(s => !s)} style={{ width: 38, height: 22, borderRadius: 99, padding: 3, display: "flex",
            background: siempre ? "linear-gradient(135deg,#FFD700,#D4AF37)" : "#262626", transition: "background .2s" }}>
            <span style={{ width: 16, height: 16, borderRadius: 99, background: siempre ? "#000" : "#6B6B6B", transform: siempre ? "translateX(16px)" : "none", transition: "transform .2s" }} />
          </span>
          <span onClick={() => setSiempre(s => !s)}>Entrar siempre con este perfil</span>
        </label>)}
    </Fondo>);
}
