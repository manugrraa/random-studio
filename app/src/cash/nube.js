/* RandomCash (30-11): guardar y sincronizar. La nube (la misma del Studio, /api/datos) solo recibe el bloque CIFRADO:
 *   { cabecera (sales, claves envueltas, clave pública), datos: { z, iv, ct }, cambio }
 * Código: <MAIN>-cash. El servidor solo lo deja leer/escribir a los equipos administradores (portátil, ordenador, móvil).
 * Copia en este dispositivo (localStorage «rc_doc», también cifrada) para abrirlo sin conexión; lo pendiente se sube al volver.
 * Al guardar: si la nube cambió desde la última vez (otro equipo), se baja, se descifra y se JUNTA antes de subir. */
import { cloudFecha as cfReal, cloudLoad as clReal, cloudSave as csReal, cloudToken, MAIN_SYNC_CODE, YT_BACKEND } from "../datos";
import { cabecerasEquipo } from "../seguridad";

// solo en desarrollo (vite): una nube falsa en memoria para probar sin tocar la de verdad (no existe en la versión publicada)
const falsa = () => import.meta.env.DEV && typeof window !== "undefined" && window.__rcNubeFalsa;
const cloudLoad = (c) => falsa() ? falsa().load(c) : clReal(c);
const cloudFecha = (c) => falsa() ? falsa().fecha(c) : cfReal(c);
const cloudSave = (c, d) => falsa() ? falsa().save(c, d) : csReal(c, d);
import { cifrarDatos, descifrarDatos } from "./cripto";
import { juntar } from "./modelo";

export const CODIGO = MAIN_SYNC_CODE + "-cash";
const K_DOC = "rc_doc", K_FECHA = "rc_fecha_nube", K_PEND = "rc_pendiente";
const leerLocal = () => { try { return JSON.parse(localStorage.getItem(K_DOC) || "null"); } catch (e) { return null; } };
const guardarLocal = (doc) => { try { localStorage.setItem(K_DOC, JSON.stringify(doc)); } catch (e) {} };
const num = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch (e) { return 0; } };
const ponNum = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
export const hayPendiente = () => num(K_PEND) > 0;

/** El documento cifrado: de la nube si se puede (y se queda copia aquí); si no, la copia de este dispositivo. */
export async function cargarDoc() {
  const local = leerLocal();
  try {
    const r = await cloudLoad(CODIGO);
    if (r && r.data && r.data.cabecera) {
      ponNum(K_FECHA, r.updated_at ? Date.parse(r.updated_at) : Date.now());
      // si aquí había cambios sin subir, el local manda hasta juntarlos al abrir
      if (local && hayPendiente()) return { doc: local, nube: r.data, sinConexion: false };
      guardarLocal(r.data);
      return { doc: r.data, nube: r.data, sinConexion: false };
    }
    return { doc: local, nube: null, sinConexion: false };
  } catch (e) {
    return { doc: local, nube: null, sinConexion: true, error: e.message };
  }
}

/** Junta lo de este dispositivo con lo de la nube (ya descifrado con la misma clave). */
export async function juntarConNube(clave, estado, docNube) {
  if (!docNube || !docNube.datos) return estado;
  try { return juntar(estado, await descifrarDatos(clave, docNube.datos)); } catch (e) { return estado; }
}

let _cola = Promise.resolve();
/** Cifra y guarda: aquí al momento y en la nube (juntando antes si otro equipo cambió algo). Devuelve el estado final. */
export function guardar(cabecera, clave, estado) {
  _cola = _cola.then(() => guardarYa(cabecera, clave, estado)).catch(e => ({ estado, ok: false, error: e.message }));
  return _cola;
}
async function guardarYa(cabecera, clave, estado) {
  const doc = { cabecera, datos: await cifrarDatos(clave, estado), cambio: Date.now() };
  guardarLocal(doc); ponNum(K_PEND, Date.now());
  try {
    let final = estado, docFinal = doc;
    const f = await cloudFecha(CODIGO).catch(() => 0);
    if (f && f > num(K_FECHA)) {           // otro equipo guardó después de lo último que bajamos: juntar
      const r = await cloudLoad(CODIGO);
      if (r && r.data && r.data.datos) {
        final = await juntarConNube(clave, estado, r.data);
        // la cabecera (el PIN) que gane es la del último cambio de PIN, venga de donde venga
        const rc = r.data.cabecera;
        const cab = rc && rc.creada === cabecera.creada && (rc.pinCambio || 0) > (cabecera.pinCambio || 0) ? rc : cabecera;
        docFinal = { cabecera: cab, datos: await cifrarDatos(clave, final), cambio: Date.now() };
        guardarLocal(docFinal);
      }
    }
    await cloudSave(CODIGO, docFinal);
    ponNum(K_FECHA, Date.now()); ponNum(K_PEND, 0);
    return { estado: final, ok: true, juntado: final !== estado };
  } catch (e) {
    return { estado, ok: false, error: e.message };
  }
}

/** ¿Cambió algo en la nube desde lo último? (para traer lo de otro equipo mientras está abierto) */
export async function hayNuevoEnNube() {
  try { const f = await cloudFecha(CODIGO); return f && f > num(K_FECHA) + 1500 ? f : 0; } catch (e) { return 0; }
}
export async function traerNube(clave, estado) {
  const r = await cloudLoad(CODIGO);
  if (!r || !r.data) return estado;
  ponNum(K_FECHA, r.updated_at ? Date.parse(r.updated_at) : Date.now());
  const e = await juntarConNube(clave, estado, r.data);
  guardarLocal({ ...r.data });
  return e;
}
/** Olvidar RandomCash en ESTE dispositivo (la nube no se toca). */
export function olvidarAqui() { try { [K_DOC, K_FECHA, K_PEND].forEach(k => localStorage.removeItem(k)); } catch (e) {} }

/* (fase 2) El BBVA por el servidor (/api/cash). Lo que trae son «paquetes» cifrados con la clave pública de RandomCash. */
export async function bancoApi(cuerpo) {
  if (falsa() && falsa().banco) return falsa().banco(cuerpo);
  const token = await cloudToken();
  const r = await fetch(YT_BACKEND + "/api/cash", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(await cabecerasEquipo("POST", "/api/cash")) },
    body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(60000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j;
}
