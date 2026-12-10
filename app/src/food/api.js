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

export const cuenta = () => falsa() ? falsa().cuenta() : leer(K_CUENTA);
export function salir() {
  // (Food 0.17.0) la sesión de usuario y contraseña también se borra en el servidor (sin esperar)
  const t = leer(K_CUENTA);
  if (t && String(t.access_token || "").startsWith("rfs_")) fetch(YT_BACKEND + "/api/food", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + t.access_token },
    body: JSON.stringify({ accion: "sesion_cerrar" }), keepalive: true }).catch(() => {});
  if (falsa()) { try { localStorage.removeItem("rfo_falsa_dentro"); localStorage.removeItem("rfo_falsa_yo"); } catch (e) {} }
  escribir(K_CUENTA, null); try { localStorage.removeItem("rfo_cache"); } catch (e) {}
}
/** (Food 0.17.0) Entrar o registrarse con usuario y contraseña. La sesión que da el servidor no caduca («rfs_…»). */
export async function entrarConClave({ usuario, clave, nuevo }) {
  if (falsa()) return falsa().entrarClave({ usuario, clave, nuevo });
  const r = await fetch(YT_BACKEND + "/api/food", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accion: nuevo ? "registro" : "entrar", usuario, clave }), signal: AbortSignal.timeout(25000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success || !j.sesion || !j.sesion.access_token) throw Object.assign(new Error(j.error || "No se pudo entrar (error " + r.status + ")"), { codigo: r.status });
  escribir(K_CUENTA, { access_token: j.sesion.access_token });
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
  escribir(K_CUENTA, t);
  return t;
}
export async function token() {
  const t = leer(K_CUENTA);
  if (!t) return null;
  if (t.expires_at && t.expires_at - Date.now() > 60000) return t.access_token;
  if (!t.refresh_token) return t.access_token;
  const r = await fetch(YT_BACKEND + "/api/auth/refresh", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: t.refresh_token }), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { if (r.status === 401) { salir(); throw Object.assign(new Error("La sesión de Google caducó: vuelve a entrar"), { sesion: true }); } return t.access_token; }
  const n = { ...t, access_token: j.access_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 };
  escribir(K_CUENTA, n);
  return n.access_token;
}

/** Una petición a /api/food. */
/** (4.79.0) ¿Está puesto el modo admin? (el interruptor de Ajustes; sin él, un admin es una cuenta normal) */
export const modoAdmin = () => { try { return localStorage.getItem("rfo_modo_admin") === "1"; } catch (e) { return false; } };
export async function api(accion, datos = {}) {
  if (modoAdmin()) datos = { ...datos, modo_admin: true };
  if (falsa()) return falsa().api(accion, datos);
  const tk = await token();
  const r = await fetch(YT_BACKEND + "/api/food", { method: "POST", headers: { "Content-Type": "application/json", ...(tk ? { Authorization: "Bearer " + tk } : {}) },
    body: JSON.stringify({ accion, ...datos }), signal: AbortSignal.timeout(25000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw Object.assign(new Error(j.error || ("Error " + r.status)), { codigo: r.status, sesion: !!j.sesion });
  return j;
}

export const urlFoto = (id, peque) => falsa() ? falsa().urlFoto(id, peque) : YT_BACKEND + "/api/food/foto/" + id + (peque ? "_p" : "") + ".jpg";

const idNuevo = () => Array.from(crypto.getRandomValues(new Uint8Array(20)), b => (b % 36).toString(36)).join("");
function cargarImagen(archivo) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo), img = new Image();
    img.onload = () => ok({ img, fin: () => URL.revokeObjectURL(url) });
    img.onerror = () => { URL.revokeObjectURL(url); mal(new Error("Esa imagen no se puede abrir (prueba con otra o hazle una captura)")); };
    img.src = url;
  });
}
function aJpeg(img, lado, calidad) {
  const w0 = img.naturalWidth, h0 = img.naturalHeight, k = Math.min(1, lado / Math.max(w0, h0));
  const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const x = c.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, w, h);
  return new Promise((ok, mal) => c.toBlob(b => b ? ok({ blob: b, w, h }) : mal(new Error("No se pudo preparar la foto")), "image/jpeg", calidad));
}
/** Comprime la foto (la grande y la pequeña). Devuelve { id, w, h, grande, peque, vista } sin subir nada. */
export async function prepararFoto(archivo) {
  const { img, fin } = await cargarImagen(archivo);
  try {
    const g = await aJpeg(img, 1600, 0.82), p = await aJpeg(img, 480, 0.78);
    return { id: idNuevo(), w: g.w, h: g.h, grande: g.blob, peque: p.blob, vista: URL.createObjectURL(p.blob) };
  } finally { fin(); }
}
/** Sube una foto preparada (las dos versiones). */
export async function subirFoto(f) {
  if (falsa()) return falsa().subirFoto(f);
  const tk = await token();
  for (const [sufijo, blob] of [["", f.grande], ["_p", f.peque]]) {
    const r = await fetch(YT_BACKEND + "/api/food/foto/" + f.id + sufijo + ".jpg", { method: "PUT", headers: { "Content-Type": "image/jpeg", Authorization: "Bearer " + tk }, body: blob, signal: AbortSignal.timeout(60000) });
    // (Food 0.19.0) 409 = ya estaba subida (un reintento tras un corte): el servidor ya no deja pisar una foto
    if (!r.ok && r.status !== 409) throw new Error(r.status === 503 ? "Las fotos aún no están activadas en el servidor (falta R2)" : "No se pudo subir la foto (" + r.status + ")");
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
