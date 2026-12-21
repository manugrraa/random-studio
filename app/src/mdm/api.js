/* MDM Studio (10-12-2026): quién eres y cómo se habla con el servidor (/api/mdm).
 *  - Manu entra con su Google (solo nombre y correo). Los demás, con el usuario y la contraseña que les pone Manu.
 *  - La sesión se queda en este dispositivo («rmdm_cuenta»). La de Google se renueva sola; la de usuario y contraseña
 *    («mdms_…») no caduca hasta «Cerrar sesión».
 * En `vite` dev, ?mdmfalsa=1 pone un servidor de mentira (mdm/falsa.js) para probar a 393×852 sin cuenta. */
import { googleElegirCuenta, ytCanjear, YT_BACKEND } from "../datos";

const K_CUENTA = "rmdm_cuenta";
export const SCOPE = "openid email profile";
export const ENLACE = "https://manugrraa.github.io/random-studio/mdm.html";
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const escribir = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
export const falsa = () => import.meta.env.DEV && typeof window !== "undefined" && window.__mdmApiFalsa;

export const cuenta = () => falsa() ? falsa().cuenta() : leer(K_CUENTA);
export function salir() {
  const t = leer(K_CUENTA);
  if (falsa()) falsa().salir();
  else if (t && String(t.access_token || "").startsWith("mdms_")) fetch(YT_BACKEND + "/api/mdm", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + t.access_token },
    body: JSON.stringify({ accion: "sesion_cerrar" }), keepalive: true }).catch(() => {});
  escribir(K_CUENTA, null);
  try { localStorage.removeItem("rmdm_cache"); } catch (e) {}
}
export async function entrarConClave({ usuario, clave }) {
  if (falsa()) return falsa().entrarClave({ usuario, clave });
  const r = await fetch(YT_BACKEND + "/api/mdm", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ accion: "entrar", usuario, clave }), signal: AbortSignal.timeout(25000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success || !j.sesion || !j.sesion.access_token) throw Object.assign(new Error(j.error || "No se pudo entrar (error " + r.status + ")"), { codigo: r.status });
  escribir(K_CUENTA, { access_token: j.sesion.access_token });
  return j.sesion;
}
/** Entrar con Google. En el PC vuelve con el código; en la web la página se va a Google y vuelve a la raíz. */
export async function entrarGoogle() {
  if (falsa()) return falsa().entrarGoogle();
  try { sessionStorage.setItem("rmdm_social", "1"); } catch (e) {}
  const code = await googleElegirCuenta(SCOPE);
  return code ? canjear(code) : null;
}
export async function canjear(code) {
  try { sessionStorage.removeItem("rmdm_social"); } catch (e) {}
  const t = await ytCanjear(code);
  if (!t || !t.access_token) throw new Error("No se pudo completar el inicio de sesión con Google");
  if (t.baneado) throw new Error("Acceso bloqueado");
  escribir(K_CUENTA, t);
  return t;
}
async function token() {
  const t = leer(K_CUENTA);
  if (!t) return null;
  if (!t.expires_at || t.expires_at - Date.now() > 60000 || !t.refresh_token) return t.access_token;
  const r = await fetch(YT_BACKEND + "/api/auth/refresh", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: t.refresh_token }), signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) { if (r.status === 401) { salir(); throw Object.assign(new Error("La sesión de Google caducó: vuelve a entrar"), { sesion: true }); } return t.access_token; }
  const n = { ...t, access_token: j.access_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 };
  escribir(K_CUENTA, n);
  return n.access_token;
}
/** Una petición a /api/mdm. */
export async function api(accion, datos = {}) {
  if (falsa()) return falsa().api(accion, datos);
  const tk = await token();
  const r = await fetch(YT_BACKEND + "/api/mdm", { method: "POST", headers: { "Content-Type": "application/json", ...(tk ? { Authorization: "Bearer " + tk } : {}) },
    body: JSON.stringify({ accion, ...datos }), signal: AbortSignal.timeout(25000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw Object.assign(new Error(j.error || ("Error " + r.status)), { codigo: r.status, sesion: !!j.sesion });
  return j;
}
/** Lo último que se cargó, para abrir al momento sin esperar a la red. */
export const cacheLeer = () => leer("rmdm_cache");
export const cacheGuardar = (d) => escribir("rmdm_cache", d);

/** (0.7) El audio de un reporte: se sube tal cual (sin JSON) y el servidor lo transcribe. Devuelve el reporte ya transcrito. */
export async function subirAudio(id, blob, seg) {
  if (falsa()) return falsa().subirAudio(id, blob, seg);
  const tk = await token();
  const r = await fetch(YT_BACKEND + "/api/mdm/audio?id=" + encodeURIComponent(id) + "&seg=" + Math.round(seg || 0), { method: "POST",
    headers: { "Content-Type": (blob.type || "audio/webm").split(";")[0], ...(tk ? { Authorization: "Bearer " + tk } : {}) }, body: blob, signal: AbortSignal.timeout(180000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j.reporte;
}
/** (0.8.3) Volver a pasar a texto un audio que ya está subido (si Whisper falló). */
export async function retranscribir(id) {
  if (falsa()) return falsa().retranscribir(id);
  const tk = await token();
  const r = await fetch(YT_BACKEND + "/api/mdm/audio?otra=1&id=" + encodeURIComponent(id), { method: "POST", headers: tk ? { Authorization: "Bearer " + tk } : {}, signal: AbortSignal.timeout(180000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j.reporte;
}
/** (0.10) Un PDF de ideas: se sube tal cual y el servidor lo lee y lo separa por ideas. No guarda nada: devuelve
 * { ideas: [{ titulo, gancho, guion, formato, a_camara, notas, original }], como, avisos } para revisarlas. */
export async function leerPdf(archivo) {
  if (falsa()) return falsa().leerPdf(archivo);
  const tk = await token();
  const r = await fetch(YT_BACKEND + "/api/mdm/pdf?nombre=" + encodeURIComponent(archivo.name || "ideas.pdf"), { method: "POST",
    headers: { "Content-Type": "application/pdf", ...(tk ? { Authorization: "Bearer " + tk } : {}) }, body: archivo, signal: AbortSignal.timeout(180000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j;
}
/** (0.17.0) Las fotos de un reporte: van a R2. Antes de subir, se pasan a JPEG de 2000 px como mucho (un móvil saca
 * fotos de 5-10 MB); si el navegador no sabe leerla (HEIC en un PC), se sube tal cual. Devuelve el reporte. */
export async function comprimirFoto(file) {
  try {
    const img = await createImageBitmap(file);
    const lado = 2000, esc = Math.min(1, lado / Math.max(img.width, img.height));
    const c = document.createElement("canvas"); c.width = Math.round(img.width * esc); c.height = Math.round(img.height * esc);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    const b = await new Promise(res => c.toBlob(res, "image/jpeg", 0.85));
    return b && b.size < file.size ? b : file;
  } catch (e) { return file; }
}
async function fotoFetch(metodo, id, k, cuerpo) {
  const tk = await token();
  const r = await fetch(YT_BACKEND + "/api/mdm/foto?id=" + encodeURIComponent(id) + (k ? "&k=" + encodeURIComponent(k) : ""), { method: metodo,
    headers: { ...(cuerpo ? { "Content-Type": cuerpo.type || "image/jpeg" } : {}), ...(tk ? { Authorization: "Bearer " + tk } : {}) }, body: cuerpo || undefined, signal: AbortSignal.timeout(120000) });
  return r;
}
export async function subirFoto(id, blob) {
  if (falsa()) return falsa().subirFoto(id, blob);
  const r = await fotoFetch("POST", id, null, blob);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j.reporte;
}
export async function borrarFoto(id, k) {
  if (falsa()) return falsa().borrarFoto(id, k);
  const r = await fotoFetch("DELETE", id, k);
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j.reporte;
}
const _fotos = {};   // id:k → enlace local (no se baja dos veces)
export async function urlFoto(id, k) {
  if (falsa()) return falsa().urlFoto(id, k);
  if (_fotos[id + ":" + k]) return _fotos[id + ":" + k];
  const r = await fotoFetch("GET", id, k);
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || ("Error " + r.status)); }
  return (_fotos[id + ":" + k] = URL.createObjectURL(await r.blob()));
}

/** (0.7) Para escucharlo: el audio como enlace local (el servidor pide la sesión, que un <audio> no sabe mandar). */
export async function urlAudio(id) {
  if (falsa()) return falsa().urlAudio(id);
  const tk = await token();
  const r = await fetch(YT_BACKEND + "/api/mdm/audio?id=" + encodeURIComponent(id), { headers: tk ? { Authorization: "Bearer " + tk } : {}, signal: AbortSignal.timeout(60000) });
  if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || ("Error " + r.status)); }
  return URL.createObjectURL(await r.blob());
}

/* (0.8.12) Avisos en el móvil: «¿Has publicado?» a la hora de cada publicación. El mismo service worker del Studio (sw.js,
 * junto a mdm.html). En iPhone solo con MDM Studio en la pantalla de inicio y abierto desde ahí. */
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
  if (!pushPosible()) throw new Error(esIphone() && !enPantallaInicio() ? "En iPhone, primero pon MDM Studio en tu pantalla de inicio (Compartir › Añadir a pantalla de inicio) y ábrela desde ahí" : "Este navegador no admite avisos");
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
