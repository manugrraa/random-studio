/* RandomFood (9-12-2026): ponerla en la pantalla de inicio, bien hecho en Android y en el iPhone.
 * Él: «el tutorial está regulín… no es añadir a pantalla de inicio, te pone crear acceso directo… en Android el acceso
 * directo se lo crea a RandomStudio… en iPhone, cuando creas el acceso directo, tienes que iniciar sesión otra vez y
 * escribir tu correo a mano».
 *  - ANDROID (Chrome, Samsung, Edge…): con manifiesto propio (food.webmanifest, `id` propio) Chrome ofrece INSTALAR la app
 *    (no un acceso directo). Si el navegador lanza `beforeinstallprompt`, el botón «Instalar RandomFood» abre su ventana
 *    de instalar sin buscar menús. La app instalada comparte la sesión con Chrome: no hay que volver a entrar.
 *    Lo de RandomStudio pasaba porque Google vuelve a la raíz (index.html, con el manifiesto del Studio): al volver de
 *    Google, entrada.jsx recarga food.html de verdad (window.__rfoHtml lo marca la food.html publicada).
 *  - IPHONE: la app del icono guarda sus cosas aparte de Safari (eso no lo cambia nadie). Para no repetir el login, al
 *    abrir estos pasos se pide al servidor una LLAVE de un solo uso (24 h) y se pone en la dirección (food.html?llave=…).
 *    food.html no lleva manifiesto en el iPhone, así que «Añadir a pantalla de inicio» guarda esa dirección; la primera vez
 *    que se abre el icono, la app cambia la llave por la sesión (usarLlave). */
import React from "react";
import { api, cuenta, enJson, falsa, pedir, yoGuardar } from "./api";
import { Boton, Ic, ROJO, Ventana } from "./ui";
const { useState, useEffect } = React;

const ua = () => (typeof navigator !== "undefined" ? navigator.userAgent : "");
export const esIOS = () => /iPhone|iPad|iPod/.test(ua()) || (typeof navigator !== "undefined" && navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const esAndroid = () => /Android/i.test(ua());
export const instalada = () => { try { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; } catch (e) { return false; } };
const navegador = () => {
  const u = ua();
  if (esIOS()) return /CriOS/.test(u) ? "chrome-ios" : /FxiOS|EdgiOS|OPiOS/.test(u) ? "otro-ios" : /Instagram|FBAN|FBAV|WhatsApp/.test(u) ? "app-ios" : "safari";
  if (esAndroid()) return /SamsungBrowser/.test(u) ? "samsung" : /Instagram|FBAN|FBAV|; wv\)/.test(u) ? "app-android" : /Firefox/.test(u) ? "firefox" : "chrome";
  return "pc";
};

// Chrome avisa (una vez por página) de que se puede instalar: se guarda el aviso para el botón «Instalar RandomFood»
let aviso = null;
const oyentes = new Set();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); aviso = e; oyentes.forEach(f => f()); });
  window.addEventListener("appinstalled", () => { aviso = null; oyentes.forEach(f => f()); });
}
function usePuedeInstalar() {
  const [, set] = useState(0);
  useEffect(() => { const f = () => set(n => n + 1); oyentes.add(f); return () => oyentes.delete(f); }, []);
  return !!aviso;
}

// (Food 0.17.0) la sesión que da una llave o un código: la de Google (refresh_token) o la de usuario y contraseña (rfs_…)
const sesionGuardable = (x) => x.refresh_token ? { access_token: null, refresh_token: x.refresh_token, expires_at: 0 } : { access_token: x.access_token };
/** Al arrancar: si la dirección trae ?llave=…, se cambia por la sesión (la primera vez que se abre el icono del iPhone).
 *  Devuelve true si ha entrado con ella. La llave se quita de la dirección siempre.
 *  (Food 0.21.0) Sin conexión, la llave se perdía y salía la pantalla de entrar: ahora se guarda para «Reintentar» y
 *  devuelve "red". Con la sesión ya abierta (también la de usuario y contraseña) no se gasta. */
let llavePendiente = null;
export async function usarLlave() {
  const q = new URLSearchParams(location.search), llave = q.get("llave") || llavePendiente;
  if (!llave) return false;
  llavePendiente = null;
  if (q.has("llave")) { q.delete("llave"); try { history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); } catch (e) {} }
  if (falsa() || cuenta()) return false;
  try {
    const { YT_BACKEND } = await import("../datos");
    const r = await pedir(YT_BACKEND + "/api/food", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: "llave_canjear", llave }) }, 20000);
    if (r.status >= 500) { llavePendiente = llave; return "red"; }
    const j = await enJson(r);
    if (!r.ok || !j.sesion || !(j.sesion.refresh_token || j.sesion.access_token)) return false;
    yoGuardar(null); localStorage.setItem("rfo_cuenta", JSON.stringify(sesionGuardable(j.sesion)));
    return true;
  } catch (e) { if (!e.red) return false; llavePendiente = llave; return "red"; }
}

/** En Safari: pone la llave en la dirección para que el icono entre solo. */
let llaveViva = null, llaveHora = 0;
async function prepararLlave() {
  const c = cuenta();
  if (!c || !(c.refresh_token || String(c.access_token || "").startsWith("rfs_")) || falsa()) return false;
  const r = await api("llave_crear", { sesion: c.refresh_token ? { refresh_token: c.refresh_token } : {}, anterior: llaveViva });
  llaveViva = r.llave; llaveHora = Date.now();
  const q = new URLSearchParams(location.search); q.set("llave", r.llave);
  history.replaceState(null, "", location.pathname.replace(/[^/]*$/, "food.html") + "?" + q + location.hash);
  return true;
}

/* (4.73.0) Él: «añadí el marcador a la pantalla de inicio y no salen mis cuentas de Google; tengo que meter el correo y la
 * contraseña». La llave solo se ponía al abrir «Ponla en tu pantalla de inicio»; si se añadía directamente desde el
 * menú del navegador, el icono no traía nada. Ahora, en cualquier navegador del iPhone (Safari, Chrome…) con la sesión
 * abierta, la dirección lleva SIEMPRE una llave fresca (se renueva cada 10 min mientras miras; la vieja se borra).
 * El servidor solo la acepta desde la misma conexión. Devuelve la función para pararlo. */
export function llaveAutomatica() {
  if (typeof document === "undefined" || !esIOS() || instalada() || falsa()) return () => {};
  const toca = () => { if (document.visibilityState === "visible" && Date.now() - llaveHora > 10 * 60000) prepararLlave().catch(() => {}); };
  toca();
  document.addEventListener("visibilitychange", toca);
  const t = setInterval(toca, 60000);
  return () => { clearInterval(t); document.removeEventListener("visibilitychange", toca); };
}

/** (4.73.0) Entrar con el código de 8 letras que se ve en otro sitio con la sesión abierta (≡ › Conectar la app del icono). */
export async function usarCodigo(codigo) {
  const { YT_BACKEND } = await import("../datos");
  const r = await pedir(YT_BACKEND + "/api/food", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accion: "codigo_canjear", codigo }) }, 20000);
  const j = await enJson(r);
  if (!r.ok || !j.sesion || !(j.sesion.refresh_token || j.sesion.access_token)) throw new Error(j.error || "No se pudo entrar con ese código");
  yoGuardar(null); localStorage.setItem("rfo_cuenta", JSON.stringify(sesionGuardable(j.sesion)));
}

/** (4.73.0) ≡ › Conectar la app del icono: el código para entrar sin contraseña en el icono o en otro dispositivo. */
export function ConectarIcono() {
  const [cod, setCod] = useState(null), [error, setError] = useState(""), [hasta, setHasta] = useState(0), [, tic] = useState(0);
  const sacar = async () => {
    setError(""); setCod(null);
    try {
      if (falsa()) { setCod("PRUEBA23"); setHasta(Date.now() + 15 * 60000); return; }
      const c = cuenta();
      const propia = c && String(c.access_token || "").startsWith("rfs_");
      if (!c || !(c.refresh_token || propia)) throw new Error("Esta sesión no se puede pasar: cierra sesión y vuelve a entrar aquí.");
      const r = await api("codigo_crear", { sesion: c.refresh_token ? { refresh_token: c.refresh_token } : {} });
      setCod(r.codigo); setHasta(Date.now() + (r.caduca_min || 15) * 60000);
    } catch (e) { setError(e.message); }
  };
  useEffect(() => { sacar(); const t = setInterval(() => tic(n => n + 1), 1000); return () => clearInterval(t); }, []);
  const queda = Math.max(0, hasta - Date.now()), mm = Math.floor(queda / 60000), ss = Math.floor(queda / 1000) % 60;
  return <>
    <span style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.55 }}>Si el icono de la pantalla de inicio (u otro móvil) te pide entrar con Google, toca allí <b>«Entrar con un código»</b> y escribe este:</span>
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "18px 10px", borderRadius: 16, background: "var(--card)", border: "1px solid var(--border)" }}>
      <b style={{ fontSize: 34, fontWeight: 900, letterSpacing: 4, fontVariantNumeric: "tabular-nums", fontFamily: "ui-monospace, Menlo, monospace" }}>{cod ? cod.slice(0, 4) + " " + cod.slice(4) : "· · · ·"}</b>
      {cod && <span style={{ fontSize: 12.5, color: queda ? "var(--text-3)" : "#F87171" }}>{queda ? "Caduca en " + mm + ":" + String(ss).padStart(2, "0") + " · sirve una vez" : "Ha caducado"}</span>}
    </div>
    <Boton onClick={sacar}>Sacar otro código</Boton>
    <Nota>No se lo des a nadie: con él se entra en tu cuenta. Si lo ve alguien, saca otro (el anterior sigue valiendo hasta que caduque o se use).</Nota>
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </>;
}

const Paso = ({ n, children }) => <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
  <b style={{ width: 28, height: 28, borderRadius: "50%", background: ROJO, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flex: "none", fontSize: 14 }}>{n}</b>
  <span style={{ fontSize: 14.5, lineHeight: 1.5, paddingTop: 3 }}>{children}</span></div>;
const Tecla = ({ icono, children }) => <b style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "1px 8px", borderRadius: 7, background: "var(--card-2, #1c1c20)", border: "1px solid var(--border)", whiteSpace: "nowrap", fontSize: 13.5 }}>{icono && <Ic n={icono} tam={14} />}{children}</b>;
const Nota = ({ children, color }) => <div style={{ fontSize: 12.5, color: color || "var(--text-3)", lineHeight: 1.5, padding: "10px 12px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)" }}>{children}</div>;

/** «Ponla en tu pantalla de inicio»: el instalador y los pasos de cada móvil. */
export function PantallaInicio({ onCerrar }) {
  const nav = navegador(), puede = usePuedeInstalar();
  const [llave, setLlave] = useState(esIOS() && !instalada() ? "preparando" : ""), [hecho, setHecho] = useState("");
  useEffect(() => { if (esIOS() && !instalada()) prepararLlave().then(ok => setLlave(ok ? "lista" : "no")).catch(() => setLlave("no")); }, []);
  const instalar = async () => { if (!aviso) return; aviso.prompt(); const r = await aviso.userChoice.catch(() => null); if (r && r.outcome === "accepted") setHecho("android"); aviso = null; };
  const copiar = () => { try { navigator.clipboard.writeText("https://manugrraa.github.io/random-studio/food.html"); setHecho("Enlace copiado: pégalo en " + (esIOS() ? "Safari" : "Chrome") + "."); } catch (e) {} };
  let cuerpo;
  if (instalada()) cuerpo = <Nota color="#4ADE80">Ya la estás usando desde tu pantalla de inicio.</Nota>;
  else if (nav === "safari") cuerpo = <>
    <Paso n={1}>Toca <Tecla icono="compartir">Compartir</Tecla> en la barra de Safari (en los iPhone nuevos, primero los <Tecla>···</Tecla> de abajo).</Paso>
    <Paso n={2}>Baja y toca <Tecla icono="mas">Añadir a pantalla de inicio</Tecla>. Si sale «Abrir como app web», déjalo activado.</Paso>
    <Paso n={3}>Toca <Tecla>Añadir</Tecla>. Ya tienes el icono de RandomFood.</Paso>
    <Nota color={llave === "lista" ? "#4ADE80" : undefined}>{llave === "preparando" ? "Preparando tu sesión para el icono…"
      : llave === "lista" ? "Listo: al abrir el icono entrarás sin volver a poner tu cuenta. Hazlo ahora (la llave dura 24 horas y sirve una vez). No compartas este enlace de Safari mientras tanto."
      : "Al abrir el icono la primera vez tendrás que entrar con Google otra vez."}</Nota></>;
  else if (nav === "chrome-ios" || nav === "otro-ios" || nav === "app-ios") cuerpo = <>
    <Nota>En el iPhone, la app se instala desde <b>Safari</b>{nav === "chrome-ios" ? " (Chrome también deja, pero entonces tendrás que volver a entrar con Google)" : ""}.</Nota>
    <Paso n={1}>Copia el enlace y ábrelo en Safari.</Paso>
    <Boton icono="enlace" onClick={copiar}>Copiar el enlace</Boton>
    <Paso n={2}>Entra con tu Google y vuelve aquí (Perfil › Ajustes › Ponla en tu pantalla de inicio).</Paso></>;
  else if (nav === "app-android") cuerpo = <>
    <Nota>Estás dentro de otra app (Instagram, WhatsApp…). Para instalarla, ábrela en <b>Chrome</b>.</Nota>
    <Paso n={1}>Toca los <Tecla>⋮</Tecla> y «Abrir en Chrome», o copia el enlace y pégalo en Chrome.</Paso>
    <Boton icono="enlace" onClick={copiar}>Copiar el enlace</Boton></>;
  else if (nav === "pc") cuerpo = <Nota>Ábrela en tu móvil: <b>manugrraa.github.io/random-studio/food.html</b></Nota>;
  else cuerpo = <>
    {puede && <Boton tipo="rojo" icono="mas" onClick={instalar} style={{ minHeight: 50, fontSize: 15.5 }}>Instalar RandomFood</Boton>}
    {puede && <span style={{ fontSize: 12.5, color: "var(--text-3)", textAlign: "center" }}>O a mano:</span>}
    {nav === "samsung" ? <>
      <Paso n={1}>Toca <Tecla>☰</Tecla> abajo a la derecha.</Paso>
      <Paso n={2}>Toca <Tecla icono="mas">Añadir página a</Tecla> y luego <Tecla>Pantalla de inicio</Tecla>.</Paso></>
      : nav === "firefox" ? <>
      <Paso n={1}>Toca los <Tecla>⋮</Tecla> de arriba a la derecha.</Paso>
      <Paso n={2}>Toca <Tecla>Instalar</Tecla> (o «Añadir a pantalla de inicio»).</Paso></>
      : <>
      <Paso n={1}>Toca los <Tecla>⋮</Tecla> de arriba a la derecha de Chrome.</Paso>
      <Paso n={2}>Toca <Tecla icono="mas">Instalar aplicación</Tecla>. Si en tu Chrome pone <Tecla>Añadir a pantalla de inicio</Tecla>, tócalo y elige <b>Instalar</b>.</Paso>
      <Paso n={3}>Confirma con <Tecla>Instalar</Tecla>. Sale el icono rojo de RandomFood y se abre como una app (si no lo ves en la pantalla de inicio, búscalo entre todas tus apps).</Paso>
      <Nota>Si solo te ofrece «Crear acceso directo», es que Chrome aún no ha leído la app: recarga la página, espera unos segundos y vuelve a abrir el menú.</Nota></>}
    <Nota>Ya estás dentro: la app instalada usa la misma sesión que {nav === "samsung" ? "Samsung Internet" : "Chrome"}, no tendrás que volver a entrar.</Nota></>;
  return <Ventana titulo="En tu pantalla de inicio" onCerrar={onCerrar} ancho={440}>
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      <img src="food-web-192.png" alt="" width={56} height={56} style={{ flex: "none" }} onError={e => { e.currentTarget.style.display = "none"; }} />
      <span style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.45 }}>Con el icono se abre a pantalla completa, como una app, y te llegan los avisos.</span></div>
    {cuerpo}
    {/* (Food 0.17.2) Él: «en Android… al darle a instalar, luego no aparece en el móvil». Android tarda unos segundos en
        crear la app y, según la marca, la deja solo entre las apps (no en la pantalla de inicio) o necesita un permiso. */}
    {hecho === "android" ? <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "12px 14px", borderRadius: 14, background: "rgba(74,222,128,.08)", border: "1px solid rgba(74,222,128,.35)", fontSize: 13.5, lineHeight: 1.5 }}>
      <b style={{ color: "#4ADE80" }}>Instalando RandomFood…</b>
      <span>Android tarda unos segundos (a veces hasta un minuto). Cuando acabe, sale un aviso arriba y el icono rojo.</span>
      <span>Si no lo ves en la pantalla de inicio, desliza hacia arriba para ver todas tus apps y busca «RandomFood»; mantenlo pulsado y arrástralo a donde quieras.</span>
      <span style={{ color: "var(--text-3)" }}>En Xiaomi, Redmi o POCO: Ajustes › Aplicaciones › Chrome › Otros permisos › activa «Accesos directos en pantalla de inicio» y vuelve a instalarla.</span>
    </div>
    : hecho && <div style={{ fontSize: 13.5, color: "#4ADE80", fontWeight: 700 }}>{hecho}</div>}
  </Ventana>;
}

/** (9-12) Él: «el mensaje de enviar el enlace… más bonito… una invitación bonita y directa, que explique en una frase de qué
 *  va… el enlace solo, que se diferencie, con su emoji». La imagen de la vista previa (food-og.png) la pone food.html. */
export const ENLACE_FOOD = "https://manugrraa.github.io/random-studio/food.html";
export const TEXTO_INVITACION = "🍽️ Te invito a RandomFood\n\nHaz foto a lo que comes, puntúalo con tu gente y guarda lo que merece repetirse. 📸⭐\n\n👉 Entra aquí:\n" + ENLACE_FOOD;
export async function invitar() {
  try {
    if (navigator.share) { await navigator.share({ title: "RandomFood", text: TEXTO_INVITACION }); return "compartido"; }
  } catch (e) { if (e && e.name === "AbortError") return ""; }
  try { await navigator.clipboard.writeText(TEXTO_INVITACION); alert("Invitación copiada: pégala en WhatsApp o donde quieras."); return "copiado"; } catch (e) { return ""; }
}
