/* RandomFit (1-12): guardar y sincronizar. Igual que RandomCash (cash/nube.js) pero SIN cifrar: son rutinas y series, y él
 * lo usa en el gimnasio entre serie y serie (sin PIN). La nube del Studio (/api/datos) solo deja leer y escribir esta copia
 * (<MAIN>-fit) a sus equipos administradores (portátil, ordenador y móvil), desde cualquier perfil.
 * Copia en este dispositivo («rf_doc») para abrirlo sin conexión (el gimnasio puede no tener cobertura); lo pendiente se
 * sube al volver. Al guardar: si la nube cambió desde la última vez (otro equipo), se baja y se JUNTA antes de subir. */
import { cloudFecha as cfReal, cloudLoad as clReal, cloudSave as csReal, MAIN_SYNC_CODE } from "../datos";
import { juntar } from "./modelo";
import { api, modo } from "./social";

// solo en desarrollo (vite): una nube falsa en memoria para probar sin tocar la de verdad
const falsa = () => import.meta.env.DEV && typeof window !== "undefined" && window.__rfNubeFalsa;
// (2-12) RandomFit compartido: la gente que entra con su Google guarda en el servidor (/api/fit, fit_datos); Manu, en su copia
const enSocial = () => modo() === "social";
const cloudLoad = (c) => falsa() ? falsa().load(c) : enSocial() ? api("datos_leer").then(j => ({ data: j.data, updated_at: j.updated_at })) : clReal(c);
const cloudFecha = (c) => falsa() ? falsa().fecha(c) : enSocial() ? api("datos_fecha").then(j => j.updated_at ? Date.parse(j.updated_at) : 0) : cfReal(c);
const cloudSave = (c, d) => falsa() ? falsa().save(c, d) : enSocial() ? api("datos_guardar", { data: d }) : csReal(c, d);

export const CODIGO = MAIN_SYNC_CODE + "-fit";
// (2-12) la copia de este dispositivo va aparte para la cuenta compartida («_s»): si en el mismo móvil entran Manu y otra
// persona, no se mezclan sus rutinas (las de Manu siguen en las claves de siempre)
const sufijo = () => (modo() === "social" ? "_s" : "");
const K = { get DOC() { return "rf_doc" + sufijo(); }, get FECHA() { return "rf_fecha_nube" + sufijo(); }, get PEND() { return "rf_pendiente" + sufijo(); }, get CURSO() { return "rf_en_curso" + sufijo(); } };
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const escribir = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const num = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch (e) { return 0; } };
const ponNum = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
export const hayPendiente = () => num(K.PEND) > 0;

/** El estado: de la nube si se puede (juntando lo que aquí no se subió); si no, la copia de este dispositivo. */
export async function cargar() {
  const local = leer(K.DOC);
  try {
    const r = await cloudLoad(CODIGO);
    const nube = r && r.data && r.data.rutinas ? r.data : null;
    ponNum(K.FECHA, r && r.updated_at ? Date.parse(r.updated_at) : Date.now());
    if (nube && local && hayPendiente()) return { est: juntar(local, nube), subir: true };
    if (nube) { escribir(K.DOC, nube); return { est: nube }; }
    return { est: local, subir: !!local, nuevo: !local };
  } catch (e) {
    return { est: local, sinConexion: true, error: e.message, nuevo: !local };
  }
}

let _cola = Promise.resolve();
/** Guarda aquí al momento y en la nube (juntando antes si otro equipo cambió algo). Devuelve el estado final. */
export function guardar(est) { _cola = _cola.then(() => guardarYa(est)).catch(e => ({ est, ok: false, error: e.message })); return _cola; }
async function guardarYa(est) {
  escribir(K.DOC, est); ponNum(K.PEND, Date.now());
  try {
    let final = est;
    const f = await cloudFecha(CODIGO).catch(() => 0);
    if (f && f > num(K.FECHA)) {
      const r = await cloudLoad(CODIGO);
      if (r && r.data && r.data.rutinas) { final = juntar(est, r.data); escribir(K.DOC, final); }
    }
    await cloudSave(CODIGO, final);
    ponNum(K.FECHA, Date.now()); ponNum(K.PEND, 0);
    return { est: final, ok: true, juntado: final !== est };
  } catch (e) { return { est, ok: false, error: e.message }; }
}

export async function hayNuevoEnNube() { try { const f = await cloudFecha(CODIGO); return f && f > num(K.FECHA) + 1500 ? f : 0; } catch (e) { return 0; } }
export async function traerNube(est) {
  const r = await cloudLoad(CODIGO);
  if (!r || !r.data || !r.data.rutinas) return est;
  ponNum(K.FECHA, r.updated_at ? Date.parse(r.updated_at) : Date.now());
  const e = juntar(est, r.data); escribir(K.DOC, e); return e;
}

/** El entreno en marcha vive en ESTE dispositivo (se guarda en cada toque: si Safari recarga la página, sigue donde iba). */
export const leerEnCurso = () => leer(K.CURSO);
export const guardarEnCurso = (en) => escribir(K.CURSO, en);

/** (2-12) al cerrar la sesión de RandomFit compartido: se olvida la copia de este dispositivo (la nube no se toca). */
export function olvidarAqui() { try { [K.DOC, K.FECHA, K.PEND, K.CURSO].forEach(k => localStorage.removeItem(k)); } catch (e) {} }
