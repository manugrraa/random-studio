/* RandomFit (1-12): guardar y sincronizar. Igual que RandomCash (cash/nube.js) pero SIN cifrar: son rutinas y series, y él
 * lo usa en el gimnasio entre serie y serie (sin PIN). La nube del Studio (/api/datos) solo deja leer y escribir esta copia
 * (<MAIN>-fit) a sus equipos administradores (portátil, ordenador y móvil), desde cualquier perfil.
 * Copia en este dispositivo («rf_doc») para abrirlo sin conexión (el gimnasio puede no tener cobertura); lo pendiente se
 * sube al volver. Al guardar: si la nube cambió desde la última vez (otro equipo), se baja y se JUNTA antes de subir. */
import { cloudFecha as cfReal, cloudLoad as clReal, cloudSave as csReal, MAIN_SYNC_CODE } from "../datos";
import { juntar } from "./modelo";

// solo en desarrollo (vite): una nube falsa en memoria para probar sin tocar la de verdad
const falsa = () => import.meta.env.DEV && typeof window !== "undefined" && window.__rfNubeFalsa;
const cloudLoad = (c) => falsa() ? falsa().load(c) : clReal(c);
const cloudFecha = (c) => falsa() ? falsa().fecha(c) : cfReal(c);
const cloudSave = (c, d) => falsa() ? falsa().save(c, d) : csReal(c, d);

export const CODIGO = MAIN_SYNC_CODE + "-fit";
const K_DOC = "rf_doc", K_FECHA = "rf_fecha_nube", K_PEND = "rf_pendiente", K_CURSO = "rf_en_curso";
const leer = (k) => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } };
const escribir = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const num = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch (e) { return 0; } };
const ponNum = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
export const hayPendiente = () => num(K_PEND) > 0;

/** El estado: de la nube si se puede (juntando lo que aquí no se subió); si no, la copia de este dispositivo. */
export async function cargar() {
  const local = leer(K_DOC);
  try {
    const r = await cloudLoad(CODIGO);
    const nube = r && r.data && r.data.rutinas ? r.data : null;
    ponNum(K_FECHA, r && r.updated_at ? Date.parse(r.updated_at) : Date.now());
    if (nube && local && hayPendiente()) return { est: juntar(local, nube), subir: true };
    if (nube) { escribir(K_DOC, nube); return { est: nube }; }
    return { est: local, subir: !!local, nuevo: !local };
  } catch (e) {
    return { est: local, sinConexion: true, error: e.message, nuevo: !local };
  }
}

let _cola = Promise.resolve();
/** Guarda aquí al momento y en la nube (juntando antes si otro equipo cambió algo). Devuelve el estado final. */
export function guardar(est) { _cola = _cola.then(() => guardarYa(est)).catch(e => ({ est, ok: false, error: e.message })); return _cola; }
async function guardarYa(est) {
  escribir(K_DOC, est); ponNum(K_PEND, Date.now());
  try {
    let final = est;
    const f = await cloudFecha(CODIGO).catch(() => 0);
    if (f && f > num(K_FECHA)) {
      const r = await cloudLoad(CODIGO);
      if (r && r.data && r.data.rutinas) { final = juntar(est, r.data); escribir(K_DOC, final); }
    }
    await cloudSave(CODIGO, final);
    ponNum(K_FECHA, Date.now()); ponNum(K_PEND, 0);
    return { est: final, ok: true, juntado: final !== est };
  } catch (e) { return { est, ok: false, error: e.message }; }
}

export async function hayNuevoEnNube() { try { const f = await cloudFecha(CODIGO); return f && f > num(K_FECHA) + 1500 ? f : 0; } catch (e) { return 0; } }
export async function traerNube(est) {
  const r = await cloudLoad(CODIGO);
  if (!r || !r.data || !r.data.rutinas) return est;
  ponNum(K_FECHA, r.updated_at ? Date.parse(r.updated_at) : Date.now());
  const e = juntar(est, r.data); escribir(K_DOC, e); return e;
}

/** El entreno en marcha vive en ESTE dispositivo (se guarda en cada toque: si Safari recarga la página, sigue donde iba). */
export const leerEnCurso = () => leer(K_CURSO);
export const guardarEnCurso = (en) => escribir(K_CURSO, en);
