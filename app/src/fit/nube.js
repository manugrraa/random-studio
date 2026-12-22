/* RandomFit (1-12): guardar y sincronizar. SIN cifrar: son rutinas y series, y se usa en el gimnasio entre serie y serie.
 * Copia en este dispositivo («rf_doc») para abrirlo sin conexión; lo pendiente se sube al volver.
 *
 * (22-12, repaso completo) Las reglas para no perder nunca nada:
 *  1. Cada cambio se escribe en este dispositivo EN EL MOMENTO (guardarLocal), no 0,8 s después ni tras la nube.
 *  2. La nube nunca sustituye: siempre se JUNTA (modelo.juntar) con lo que haya en ese instante, no con lo de antes de pedirlo.
 *  3. La fecha de la nube es la del servidor (updated_at), no la del reloj del móvil: con el reloj adelantado, los cambios de
 *     otro equipo no se veían y el siguiente guardado los pisaba.
 *  4. Se guarda diciendo sobre qué versión («base»): si otro equipo guardó entre medias, el servidor contesta «conflicto», se
 *     baja, se junta y se repite.
 *  5. Si no se puede comprobar la nube, no se sube a ciegas: se queda pendiente. */
import { cloudFecha as cfReal, cloudLoad as clReal, cloudSave as csReal, MAIN_SYNC_CODE } from "../datos";
import { firma, juntar } from "./modelo";
import { api, modo } from "./social";

export const CODIGO = MAIN_SYNC_CODE + "-fit";
// solo en desarrollo (vite): una nube falsa en memoria para probar sin tocar la de verdad
const falsa = () => import.meta.env.DEV && typeof window !== "undefined" && window.__rfNubeFalsa;
const aMs = (f) => (f ? (typeof f === "number" ? f : Date.parse(f) || 0) : 0);
/* Todos por /api/fit: la gente guarda en fit_datos y Manu (con su Google o con un equipo firmado) en su copia de siempre. Si a
 * un equipo de Manu /api/fit no le reconoce la firma, se va por el camino de antes (/api/datos con la sesión del Studio). */
const por = async (nueva, vieja) => { try { return await nueva(); } catch (e) { if (modo() !== "social" && (e.codigo === 401 || e.codigo === 403)) return vieja(); throw e; } };
const nubeLeer = () => falsa() ? falsa().load(CODIGO) : por(() => api("datos_leer"), () => clReal(CODIGO));
const nubeFecha = async () => falsa() ? aMs(await falsa().fecha(CODIGO)) : por(async () => aMs((await api("datos_fecha")).updated_at), () => cfReal(CODIGO));
const nubeGuardar = async (d, base) => {
  if (falsa()) return (await falsa().save(CODIGO, d, base)) || {};
  try { return await por(() => api("datos_guardar", { data: d, base }), () => csReal(CODIGO, d)) || {}; }
  catch (e) { if (e.conflicto) return { conflicto: true }; throw e; }
};

// (2-12) la copia de este dispositivo va aparte para la cuenta compartida («_s»): si en el mismo móvil entran Manu y otra
// persona, no se mezclan sus rutinas (las de Manu siguen en las claves de siempre)
const sufijo = () => (modo() === "social" ? "_s" : "");
const K = { get DOC() { return "rf_doc" + sufijo(); }, get FECHA() { return "rf_fecha_nube" + sufijo(); }, get PEND() { return "rf_pendiente" + sufijo(); }, get CURSO() { return "rf_en_curso" + sufijo(); } };
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
/** Devuelve false si el dispositivo no ha podido escribir (sin sitio): quien llama avisa. */
const escribir = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
const num = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch (e) { return 0; } };
const ponNum = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
export const hayPendiente = () => num(K.PEND) > 0;
const marcarPendiente = () => ponNum(K.PEND, Math.max(Date.now(), num(K.PEND) + 1));   // cada cambio, una marca distinta

/** La copia de este dispositivo (o null). */
export function leerLocal() { const d = leer(K.DOC); return d && Array.isArray(d.rutinas) && Array.isArray(d.entrenos) ? d : null; }
/** Al momento, en este dispositivo, y queda pendiente de subir. false = no cabía. */
export function guardarLocal(est) { const ok = escribir(K.DOC, est); marcarPendiente(); return ok; }

/** Baja la nube y la junta con lo que haya AHORA (leerEst se llama después de la espera). */
async function traer(leerEst, poner) {
  const r = await nubeLeer();
  const nube = r && r.data && Array.isArray(r.data.rutinas) ? r.data : null, aqui = leerEst();
  if (nube) {
    const final = aqui ? juntar(aqui, nube) : nube;
    escribir(K.DOC, final);
    if (firma(final) !== firma(nube)) marcarPendiente();       // aquí hay algo que en la nube falta: se sube
    if (!aqui || firma(final) !== firma(aqui)) poner(final);
  } else if (aqui) marcarPendiente();
  ponNum(K.FECHA, aMs(r && r.updated_at));
}

let _cola = Promise.resolve();
/** Pone de acuerdo este dispositivo y la nube: baja si hay algo nuevo y sube si hay algo pendiente. leerEst() da el estado de
 *  ahora mismo; poner(est) lo cambia (solo se llama si la nube traía algo). -> { ok, error, sesion } */
export function sincronizar(leerEst, poner) {
  _cola = _cola.then(() => ya(leerEst, poner)).catch(e => ({ ok: false, error: e.message, sesion: !!e.sesion }));
  return _cola;
}
async function ya(leerEst, poner) {
  for (let i = 0; i < 4; i++) {
    const f = await nubeFecha();
    if (f !== num(K.FECHA) || !leerEst()) await traer(leerEst, poner);
    const marca = num(K.PEND), est = leerEst();
    if (!marca || !est) return { ok: true };
    const r = await nubeGuardar(est, num(K.FECHA));
    if (r.conflicto) { ponNum(K.FECHA, -1); continue; }        // otro equipo guardó entre medias: bajar, juntar y otra vez
    ponNum(K.FECHA, r.updated_at ? aMs(r.updated_at) : await nubeFecha());
    if (num(K.PEND) === marca) ponNum(K.PEND, 0);              // lo cambiado mientras subía sigue pendiente
    return { ok: true };
  }
  return { ok: false, error: "Otro dispositivo está guardando a la vez: se reintenta" };
}

/** El entreno en marcha vive en ESTE dispositivo (se guarda en cada toque: si Safari recarga la página, sigue donde iba). */
export const leerEnCurso = () => { const en = leer(K.CURSO); return en && en.id && Array.isArray(en.ejercicios) ? en : null; };
export const guardarEnCurso = (en) => escribir(K.CURSO, en);

/** (2-12) al cerrar la sesión de RandomFit compartido: se olvida la copia de este dispositivo (la nube no se toca). */
export function olvidarAqui() { try { [K.DOC, K.FECHA, K.PEND, K.CURSO].forEach(k => localStorage.removeItem(k)); } catch (e) {} }

/** (22-12) En este móvil estaba «antes» y ahora entra «ahora» (otra cuenta): lo que no se subió o el entreno a medias de la
 *  primera se guarda aparte con su nombre, y vuelve si vuelve a entrar. Nunca se mezclan dos personas. */
export function cambioDeCuenta(antes, ahora) {
  if (!antes || !ahora || antes === ahora) return;
  try {
    const claves = [K.DOC, K.FECHA, K.PEND, K.CURSO], guardar = hayPendiente() || leerEnCurso();
    for (const k of claves) {
      const v = localStorage.getItem(k); localStorage.removeItem(k);
      if (guardar && v != null) localStorage.setItem(k + "@" + antes, v);
      const suyo = localStorage.getItem(k + "@" + ahora);
      if (suyo != null) { localStorage.setItem(k, suyo); localStorage.removeItem(k + "@" + ahora); }
    }
  } catch (e) {}
}
