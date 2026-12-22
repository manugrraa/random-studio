/* RandomFood (8-12-2026): quién eres y cómo se habla con el servidor.
 *  - Todo el mundo entra con «Entrar con Google» SOLO con nombre y correo (openid email profile). Manu, con su Google
 *    (rderandom22@gmail.com), es el dueño. La sesión se queda en este dispositivo («rfo_cuenta») y se renueva sola.
 *  - /api/food (JSON) y /api/food/foto/<id>.jpg (las fotos, en Cloudflare R2).
 *  - Las fotos se comprimen AQUÍ antes de subir: la grande (1600 px, ~200-350 KB) y la pequeña (480 px, «_p»), en JPEG.
 * En `vite` dev, window.__foodApiFalsa sustituye al servidor (pruebas a 393×852 sin cuenta). */
import { googleElegirCuenta, ytCanjear, YT_BACKEND } from "../datos";

const K_CUENTA = "rfo_cuenta";
export const SCOPE = "openid email profile";
export const ENLACE = "https://manugrraa.github.io/random-studio/food.html";
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const escribir = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
export const falsa = () => import.meta.env.DEV && typeof window !== "undefined" && window.__foodApiFalsa;

/* (Food 0.21.0) MALA COBERTURA. Los fallos de red salían en inglés («Failed to fetch», «Load failed», «signal timed out»).
 * pedir() es el fetch de RandomFood: con tiempo máximo y con el error en cristiano (e.red = true: se puede reintentar). */
const errorRed = (e) => {
  const tarde = e && (e.name === "TimeoutError" || e.name === "AbortError");
  return Object.assign(new Error(tarde ? "La conexión va muy lenta y no ha dado tiempo. Prueba otra vez." : "No hay conexión. Comprueba el wifi o los datos y prueba otra vez."), { red: true });
};
export async function pedir(url, opciones, ms) {
  try { return await fetch(url, { ...opciones, signal: AbortSignal.timeout(ms) }); } catch (e) { throw errorRed(e); }
}
/** La respuesta en JSON. Si llegó bien pero se cortó a medias, es un fallo de red (no «Error 200»). */
export async function enJson(r) { try { return await r.json(); } catch (e) { if (r.ok) throw errorRed(e); return {}; } }

export const cuenta = () => falsa() ? falsa().cuenta() : leer(K_CUENTA);
/** (Food 0.21.0) Quién soy, de la última vez: la app se abre al momento (y sin conexión) mientras el servidor lo confirma. */
export const yoLeer = () => falsa() ? null : leer("rfo_yo");
export const yoGuardar = (y) => { if (!falsa()) escribir("rfo_yo", y); };
export function salir() {
  // (Food 0.17.0) la sesión de usuario y contraseña también se borra en el servidor (sin esperar)
  const t = leer(K_CUENTA);
  if (t && String(t.access_token || "").startsWith("rfs_")) fetch(YT_BACKEND + "/api/food", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + t.access_token },
    body: JSON.stringify({ accion: "sesion_cerrar" }), keepalive: true }).catch(() => {});
  if (falsa()) { try { localStorage.removeItem("rfo_falsa_dentro"); localStorage.removeItem("rfo_falsa_yo"); } catch (e) {} }
  escribir(K_CUENTA, null); yoGuardar(null); try { localStorage.removeItem("rfo_cache"); } catch (e) {}
}
/** (Food 0.17.0) Entrar o registrarse con usuario y contraseña. La sesión que da el servidor no caduca («rfs_…»). */
export async function entrarConClave({ usuario, clave, nuevo }) {
  if (falsa()) return falsa().entrarClave({ usuario, clave, nuevo });
  const r = await pedir(YT_BACKEND + "/api/food", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accion: nuevo ? "registro" : "entrar", usuario, clave }) }, 25000);
  const j = await enJson(r);
  if (!r.ok || !j.success || !j.sesion || !j.sesion.access_token) throw Object.assign(new Error(j.error || "No se pudo entrar (error " + r.status + ")"), { codigo: r.status });
  yoGuardar(null); escribir(K_CUENTA, { access_token: j.sesion.access_token });
  return j.sesion;
}

/** Entrar con Google. En el PC vuelve con el código; en la web la página se va a Google y vuelve a la raíz. */
export async function entrarGoogle() {
  if (falsa()) return falsa().entrar();
  try { sessionStorage.setItem("rfo_social", "1"); } catch (e) {}
  const code = await googleElegirCuenta(SCOPE);
  if (code) return canjear(code);
  return null;
}
export async function canjear(code) {
  try { sessionStorage.removeItem("rfo_social"); } catch (e) {}
  const t = await ytCanjear(code);
  if (!t || !t.access_token) throw new Error("No se pudo completar el inicio de sesión con Google");
  if (t.baneado) throw new Error("Acceso bloqueado");
  yoGuardar(null); escribir(K_CUENTA, t);
  return t;
}
let renovando = null;   // (Food 0.21.0) al abrir salen varias peticiones a la vez: la sesión se renueva UNA vez para todas
export async function token() {
  const t = leer(K_CUENTA);
  if (!t) return null;
  if (t.expires_at && t.expires_at - Date.now() > 60000) return t.access_token;
  if (!t.refresh_token) return t.access_token;
  if (!renovando) renovando = renovar(t).finally(() => { renovando = null; });
  return renovando;
}
async function renovar(t) {
  const r = await pedir(YT_BACKEND + "/api/auth/refresh", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: t.refresh_token }) }, 20000);
  const j = await enJson(r);
  if (!r.ok || !j.access_token) { if (r.status === 401) { salir(); throw Object.assign(new Error("La sesión de Google caducó: vuelve a entrar"), { sesion: true }); } return t.access_token; }
  const n = { ...t, access_token: j.access_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 };
  // si mientras tanto se ha salido (o entrado con otra cuenta), no se pisa
  const ahora = leer(K_CUENTA);
  if (ahora && ahora.refresh_token === t.refresh_token) escribir(K_CUENTA, n);
  return n.access_token;
}

/** Una petición a /api/food. */
/** (4.79.0) ¿Está puesto el modo admin? (el interruptor de Ajustes; sin él, un admin es una cuenta normal) */
export const modoAdmin = () => { try { return localStorage.getItem("rfo_modo_admin") === "1"; } catch (e) { return false; } };
// (Food 0.21.0) lo que pasa por el filtro de fotos puede tardar ~25 s en el servidor: cortar a los 25 s daba error con la
// publicación ya subida (y al repetir, salía dos veces)
const LENTAS = new Set(["comida_guardar", "idea_guardar", "perfil_guardar", "borrar_cuenta", "admin_borrar_cuenta"]);
export async function api(accion, datos = {}) {
  if (modoAdmin()) datos = { ...datos, modo_admin: true };
  if (falsa()) return falsa().api(accion, datos);
  const tk = await token();
  const r = await pedir(YT_BACKEND + "/api/food", { method: "POST", headers: { "Content-Type": "application/json", ...(tk ? { Authorization: "Bearer " + tk } : {}) },
    body: JSON.stringify({ accion, ...datos }) }, LENTAS.has(accion) ? 90000 : 25000);
  const j = await enJson(r);
  if (!r.ok || !j.success) throw Object.assign(new Error(j.error || ("Error " + r.status)), { codigo: r.status, sesion: !!j.sesion });
  return j;
}

/** (Food 0.21.0) La dirección de una foto, con la firma que manda el servidor en f.s: caduca a las 1-2 semanas y sin ella no
 *  vale adivinar ni reenviar el enlace. Las listas llegan ya con la firma al día. */
export const urlFoto = (f, peque) => falsa() ? falsa().urlFoto(f.id, peque) : YT_BACKEND + "/api/food/foto/" + f.id + (peque ? "_p" : "") + ".jpg" + (f.s ? "?s=" + f.s : "");

const alAzar = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => (b % 36).toString(36)).join("");
const idNuevo = () => alAzar(20);
/** (Food 0.21.0) El id de una publicación nueva lo pone la app al abrir el formulario: si se corta y se repite, el servidor
 *  ve que es la misma y no la publica dos veces. */
export const idPublicacion = () => alAzar(12);
const esHeic = (a) => /hei[cf]/i.test(a.type || "") || /\.hei[cf]$/i.test(a.name || "");
function cargarImagen(archivo) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo), img = new Image();
    img.onload = () => ok({ img, fin: () => URL.revokeObjectURL(url) });
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error(esHeic(archivo) ? "Esa foto está en HEIC (el formato del iPhone) y este navegador no lo abre. Hazle una captura y sube la captura, o súbela desde el iPhone."
      : /^video\//.test(archivo.type || "") ? "Eso es un vídeo: aquí solo van fotos." : "Esa imagen no se puede abrir (prueba con otra o hazle una captura)")); };
    img.src = url;
  });
}
function aJpeg(img, lado, calidad) {
  const w0 = img.naturalWidth, h0 = img.naturalHeight, k = Math.min(1, lado / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d");
  x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);   // un PNG transparente salía con el fondo negro
  x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, w, h);
  // el lienzo se vacía al acabar: el iPhone tiene un tope de memoria y con varias fotos grandes las siguientes salían en negro
  return new Promise((ok, mal) => c.toBlob(b => { c.width = c.height = 0; b ? ok({ blob: b, w, h }) : mal(new Error("No se pudo preparar la foto")); }, "image/jpeg", calidad));
}
/** Comprime la foto (la grande y la pequeña). Devuelve { id, w, h, grande, peque, vista } sin subir nada. */
export async function prepararFoto(archivo) {
  const { img, fin } = await cargarImagen(archivo);
  try {
    const g = await aJpeg(img, 1600, 0.82), p = await aJpeg(img, 480, 0.78);
    return { id: idNuevo(), w: g.w, h: g.h, grande: g.blob, peque: p.blob, vista: URL.createObjectURL(p.blob) };
  } finally { fin(); }
}
const ESPERAS = [1500, 4000, 9000];
/** Espera antes de reintentar. Si el móvil dice que no hay conexión, hasta que vuelva (30 s como mucho). */
const esperaRed = (ms) => new Promise(ok => setTimeout(() => {
  if (navigator.onLine !== false) return ok();
  const fin = () => { clearTimeout(t); window.removeEventListener("online", fin); ok(); };
  const t = setTimeout(fin, 30000); window.addEventListener("online", fin);
}, ms));
/** Sube una foto preparada (las dos versiones). (Food 0.21.0) Con mala cobertura lo intenta 4 veces por versión y no
 *  repite lo que ya está subido (f.hechas), tampoco si se le vuelve a dar a «Subir». onReintento(n) avisa a la pantalla. */
export async function subirFoto(f, onReintento) {
  if (falsa()) return falsa().subirFoto(f);
  f.hechas = f.hechas || {};
  for (const [sufijo, blob] of [["", f.grande], ["_p", f.peque]]) {
    for (let n = 0; !f.hechas[sufijo]; n++) {
      let r = null, fallo;
      try {
        const tk = await token();
        r = await pedir(YT_BACKEND + "/api/food/foto/" + f.id + sufijo + ".jpg", { method: "PUT", headers: { "Content-Type": "image/jpeg", Authorization: "Bearer " + tk }, body: blob }, 60000);
      } catch (e) { if (!e.red) throw e; fallo = e; }
      // (Food 0.19.0) 409 = ya estaba subida (un reintento tras un corte): el servidor ya no deja pisar una foto
      if (r && (r.ok || r.status === 409)) { f.hechas[sufijo] = true; break; }
      if (r) fallo = new Error(r.status === 503 ? "Las fotos aún no están activadas en el servidor (falta R2)" : r.status === 401 ? "La sesión ha caducado: sal y vuelve a entrar" : r.status === 429 ? "Has subido muchas fotos seguidas. Espera un poco y dale otra vez." : "No se pudo subir la foto (" + r.status + ")");
      if (n >= ESPERAS.length || (r && r.status < 500)) throw fallo;
      if (onReintento) onReintento(n + 1);
      await esperaRed(ESPERAS[n]);
    }
  }
  return { id: f.id, w: f.w, h: f.h };
}
export async function borrarFotos(ids) {
  if (falsa() || !ids || !ids.length) return;
  const tk = await token().catch(() => null);
  if (!tk) return;
  await Promise.all(ids.map(id => fetch(YT_BACKEND + "/api/food/foto/" + id, { method: "DELETE", headers: { Authorization: "Bearer " + tk } }).catch(() => {})));
}

/** Lo último que se cargó (para abrir al momento sin esperar a la red). */
export const cacheLeer = () => leer("rfo_cache");
export const cacheGuardar = (d) => { try { localStorage.setItem("rfo_cache", JSON.stringify(d)); } catch (e) {} };

/* Sitios: OpenStreetMap, gratis y sin clave.
 *  - buscarSitios(texto, cerca): Nominatim (como mucho 1 petición por segundo: la caja espera a que dejes de escribir).
 *  - sitiosCerca(lat, lon): bares, restaurantes y cafeterías a 150 m (Overpass), para «Estoy aquí». */
export async function buscarSitios(texto, cerca) {
  const p = new URLSearchParams({ format: "jsonv2", q: texto, limit: "8", "accept-language": "es", addressdetails: "1" });
  if (cerca) p.set("viewbox", [cerca.lon - 0.3, cerca.lat + 0.3, cerca.lon + 0.3, cerca.lat - 0.3].join(","));
  const r = await fetch("https://nominatim.openstreetmap.org/search?" + p, { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error("El buscador de sitios no responde");
  const j = await r.json();
  return (j || []).map(x => {
    const a = x.address || {};
    const nombre = x.name || (x.display_name || "").split(",")[0];
    return { nombre, direccion: [a.road && (a.road + (a.house_number ? " " + a.house_number : "")), a.suburb].filter(Boolean).join(", ") || (x.display_name || "").split(",").slice(1, 3).join(",").trim(),
      ciudad: a.city || a.town || a.village || a.municipality || "", lat: +x.lat, lon: +x.lon, osm: (x.osm_type || "").charAt(0) + x.osm_id };
  }).filter(x => x.nombre);
}
export async function sitiosCerca(lat, lon) {
  const q = `[out:json][timeout:15];nwr(around:150,${lat},${lon})[amenity~"^(restaurant|bar|cafe|fast_food|pub|ice_cream|food_court)$"][name];out center 25;`;
  const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error("No se pudieron buscar sitios cerca");
  const j = await r.json();
  const d = (a, b) => Math.hypot(a.lat - lat, (a.lon - lon) * Math.cos(lat * Math.PI / 180));
  return (j.elements || []).map(e => { const t = e.tags || {}, la = e.lat || (e.center && e.center.lat), lo = e.lon || (e.center && e.center.lon);
    return { nombre: t.name, direccion: [t["addr:street"] && (t["addr:street"] + (t["addr:housenumber"] ? " " + t["addr:housenumber"] : ""))].filter(Boolean).join(""), ciudad: t["addr:city"] || "", lat: la, lon: lo, osm: e.type.charAt(0) + e.id }; })
    .filter(x => x.nombre && x.lat).sort((a, b) => d(a) - d(b));
}
/** Abrir el sitio en Google Maps (con su nombre y su ciudad; si no hay ciudad, por coordenadas). */
export const enlaceMapa = (s) => !s ? null : s.ciudad || s.direccion ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([s.nombre, s.direccion, s.ciudad].filter(Boolean).join(", "))
  : s.lat != null ? "https://www.google.com/maps/search/?api=1&query=" + s.lat + "," + s.lon : null;

/* (9-12) Avisos en el móvil (push): el mismo service worker del Studio (sw.js, junto a food.html). En iPhone solo con
 * RandomFood añadido a la pantalla de inicio y abierto desde ahí. */
export const esIphone = () => /iPhone|iPad/i.test(navigator.userAgent);
export const enPantallaInicio = () => !!(window.matchMedia && (window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true));
export const pushPosible = () => location.protocol === "https:" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export async function estadoPush() {
  if (!pushPosible()) return { posible: false };
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription().catch(() => null);
  return { posible: true, permiso: Notification.permission, activos: !!sub && Notification.permission === "granted" };
}
const b64aBytes = (b64) => { const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
export async function activarPush() {
  if (!pushPosible()) throw new Error(esIphone() && !enPantallaInicio() ? "En iPhone, primero pon RandomFood en tu pantalla de inicio y ábrela desde ahí" : "Este navegador no admite avisos");
  const permiso = await Notification.requestPermission();
  if (permiso !== "granted") throw new Error("No has dado permiso para los avisos. Puedes darlo en los ajustes del móvil");
  await navigator.serviceWorker.register("sw.js").catch(() => null);
  const reg = await navigator.serviceWorker.ready;
  const { clave } = await api("push_clave");
  if (!clave) throw new Error("El servidor aún no tiene los avisos preparados");
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aBytes(clave) });
  await api("push_suscribir", { sub: sub.toJSON() });
  return true;
}
export async function quitarPush() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  if (sub) { await api("push_quitar", { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
}
