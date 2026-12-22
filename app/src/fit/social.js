/* RandomFit (2-12): RandomFit compartido. Quién eres y cómo se habla con /api/fit.
 *  - «dueno» (Manu): sus equipos administradores firman cada petición (la misma llave del Studio). Sus rutinas y entrenos
 *    siguen en su copia de siempre (<MAIN>-fit); el servidor solo guarda su perfil del feed y sus publicaciones.
 *  - Los demás: «Entrar con Google» SOLO con nombre y correo (openid email profile, nada de YouTube). La sesión se queda en
 *    este dispositivo («rf_cuenta») y se renueva sola. Sus rutinas y entrenos van en el servidor (fit_datos).
 * En `vite` dev, window.__rfApiFalsa sustituye al servidor (pruebas). */
import { googleElegirCuenta, ytCanjear, YT_BACKEND } from "../datos";
import { cabecerasEquipo } from "../seguridad";
import { cambioDeCuenta } from "./nube";

const K_CUENTA = "rf_cuenta", K_MODO = "rf_modo";
export const SCOPE_SOCIAL = "openid email profile";
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const escribir = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const falsa = () => import.meta.env.DEV && typeof window !== "undefined" && window.__rfApiFalsa;

let _modo = null;                         // "dueno" | "social"
export const modo = () => _modo || leer(K_MODO);
export function ponerModo(m) { _modo = m; escribir(K_MODO, m); }
export const cuentaSocial = () => leer(K_CUENTA);
export function salirSocial() { escribir(K_CUENTA, null); escribir(K_MODO, null); _modo = null; }

/** Entrar con Google (solo nombre y correo). En el PC vuelve con el código; en la web se va a Google y vuelve aquí. */
export async function entrarGoogle() {
  try { sessionStorage.setItem("rf_social", "1"); } catch (e) {}
  const code = await googleElegirCuenta(SCOPE_SOCIAL);
  if (code) return canjear(code);
  return null;                            // en la web: la página se va a Google
}
export async function canjear(code) {
  try { sessionStorage.removeItem("rf_social"); } catch (e) {}
  const t = await ytCanjear(code);
  if (t && t.baneado) throw new Error("Acceso bloqueado");
  if (!t || !t.access_token) throw new Error("No se pudo completar el inicio de sesión con Google");
  // (22-12) ¿es la misma persona que ya estaba en este móvil? Se mira ANTES de guardar la sesión nueva: si es otra, sus copias
  // se separan (nube.js › cambioDeCuenta) y nunca acaba el entreno de una en la cuenta de la otra
  const antes = leer("rf_yo_s");
  if (antes && antes.id) {
    const ahora = await quienEs(t.access_token);
    if (ahora.id !== antes.id) { ponerModo("social"); cambioDeCuenta(antes.id, ahora.id); }
    escribir("rf_yo_s", ahora);
  }
  escribir(K_CUENTA, t); ponerModo("social");
  return t;
}
async function quienEs(token) {
  if (falsa()) return (await falsa().api("yo", {}, "social")).usuario;
  const r = await fetch(YT_BACKEND + "/api/fit", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token }, body: JSON.stringify({ accion: "yo" }), signal: AbortSignal.timeout(20000) }).catch(e => { throw errorRed(e); });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.usuario) throw new Error(j.error || "No se pudo comprobar tu cuenta: prueba otra vez");
  return j.usuario;
}

/* (22-12) La sesión caducada ya NO cierra RandomFit. Antes, si Google decía que la sesión no valía, se borraba el modo de
 * este dispositivo y la página se recargaba: el entreno en marcha y lo que faltaba por subir se quedaban en claves que la app
 * ya no miraba (parecía que se había perdido todo). Ahora se apunta, se sigue entrenando con la copia de este dispositivo y
 * FitApp enseña «Entrar de nuevo». */
export const sesionCaducada = () => { const t = cuentaSocial(); return !!(t && t.caducada); };
const errorSesion = () => Object.assign(new Error("Tu sesión de Google ha caducado: vuelve a entrar"), { sesion: true, codigo: 401 });
const errorRed = (e) => Object.assign(new Error("Sin conexión con el servidor"), { red: true, causa: e && e.message });
let _renovando = null;                    // una renovación a la vez (varias peticiones seguidas pedían cada una la suya)
async function renovar(t) {
  let r;
  try { r = await fetch(YT_BACKEND + "/api/auth/refresh", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: t.refresh_token }), signal: AbortSignal.timeout(20000) }); }
  catch (e) { throw errorRed(e); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401) { escribir(K_CUENTA, { ...t, caducada: true }); throw errorSesion(); }
  if (!r.ok || !j.access_token) throw errorRed(new Error(j.error || "Error " + r.status));
  const n = { ...t, access_token: j.access_token, expires_at: Date.now() + (j.expires_in || 3600) * 1000 };
  escribir(K_CUENTA, n);
  return n.access_token;
}
async function tokenSocial(forzar) {
  const t = cuentaSocial();
  if (!t || t.caducada) throw errorSesion();
  if (!forzar && t.expires_at && t.expires_at - Date.now() > 60000) return t.access_token;
  if (!t.refresh_token) { if (forzar) throw errorSesion(); return t.access_token; }
  if (!_renovando) _renovando = renovar(t).finally(() => { _renovando = null; });
  return _renovando;
}

/** Una petición a /api/fit. Los errores llevan .red (sin conexión), .sesion (hay que volver a entrar) y .codigo. */
export async function api(accion, datos = {}, reintento) {
  if (falsa()) return falsa().api(accion, datos, modo());
  const h = { "Content-Type": "application/json" }, social = modo() !== "dueno";
  if (!social) Object.assign(h, await cabecerasEquipo("POST", "/api/fit"));
  else h.Authorization = "Bearer " + await tokenSocial(reintento);
  let r;
  try { r = await fetch(YT_BACKEND + "/api/fit", { method: "POST", headers: h, body: JSON.stringify({ accion, ...datos }), signal: AbortSignal.timeout(25000) }); }
  catch (e) { throw errorRed(e); }
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && social && !reintento) return api(accion, datos, true);   // un token que Google ya no quiere: se renueva una vez
  if (!r.ok || !j.success) throw Object.assign(new Error(j.error || ("Error " + r.status)), { codigo: r.status, sesion: !!j.sesion, conflicto: !!j.conflicto });
  return j;
}

/** La tarjeta del feed de un entreno (nada de peso corporal, notas ni taquilla). */
export function tarjetaDe(M, est, en, records) {
  return {
    nombre: en.nombre, fecha: en.fecha, inicio: en.inicio, min: M.duracionMin(en), vol: Math.round(M.volumenEntreno(est, en)), series: M.seriesEntreno(en),
    ejercicios: (en.ejercicios || []).map(x => { const e = M.ejercicio(est, x.ej); return { nombre: e.nombre, tipo: e.tipo,
      series: (x.series || []).filter(s => s.hecha).map(s => ({ t: s.t || "n", kg: s.kg != null && s.kg !== "" ? +s.kg : null, reps: s.reps != null ? +s.reps : null, seg: s.seg != null ? +s.seg : null, min: s.min != null ? +s.min : null, km: s.km != null ? +s.km : null })) }; })
      .filter(x => x.series.length),
    records: (records || []).map(r => ({ nombre: r.nombre, que: r.que })),
  };
}
