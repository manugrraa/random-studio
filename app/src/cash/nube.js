/* RandomCash (30-11): guardar y sincronizar. La nube (la misma del Studio, /api/datos) solo recibe el bloque CIFRADO:
 *   { cabecera (sales, claves envueltas, clave pública), datos: { z, iv, ct }, cambio }
 * Código: <MAIN>-cash. El servidor solo lo deja leer/escribir a los equipos administradores (portátil, ordenador, móvil).
 * Copia en este dispositivo (localStorage «rc_doc», también cifrada) para abrirlo sin conexión; lo pendiente se sube al volver.
 * Al guardar: si la nube cambió desde la última vez (otro equipo), se baja, se descifra y se JUNTA antes de subir.
 * (22-12) «Desde la última vez» se sabe por la hora del SERVIDOR (rc_fecha_nube), nunca por la de este dispositivo. Al abrir se
 * juntan siempre las dos copias, y si a la nube le falta algo de aquí se vuelve a subir: aunque dos equipos guarden en el mismo
 * segundo, no se pierde nada. Una caja que no es la nuestra no se pisa NUNCA. */
import { cloudFecha as cfReal, cloudLoad as clReal, cloudToken, MAIN_SYNC_CODE, YT_BACKEND } from "../datos";
import { cabecerasEquipo } from "../seguridad";

// solo en desarrollo (vite): una nube falsa en memoria para probar sin tocar la de verdad (no existe en la versión publicada)
const falsa = () => import.meta.env.DEV && typeof window !== "undefined" && window.__rcNubeFalsa;
const cloudLoad = (c) => falsa() ? falsa().load(c) : clReal(c);
const cloudFecha = (c) => falsa() ? falsa().fecha(c) : cfReal(c);
import { cifrarDatos, descifrarDatos } from "./cripto";
import { firma, juntar } from "./modelo";
import { borrarCopias, guardarCopia } from "./copias";
/** Sube la copia cifrada y devuelve la hora que le ha puesto el servidor (ms). Con «base» (la versión que ya teníamos) el servidor
 *  solo la guarda si nadie ha guardado entre medias; si no, 409 con lo que hay (e.hay). Un servidor sin esto la guarda como siempre. */
async function cloudSave(code, data, base) {
  if (falsa()) { const r = await falsa().save(code, data, base); return (r && r.updated_at && Date.parse(r.updated_at)) || cloudFecha(code); }
  const token = await cloudToken();
  const r = await fetch(YT_BACKEND + "/api/datos", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(await cabecerasEquipo("POST", "/api/datos")) },
    body: JSON.stringify({ code, data, ...(base ? { base } : {}) }), signal: AbortSignal.timeout(25000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw Object.assign(new Error(j.error || ("Error " + r.status)), j.conflicto ? { hay: { data: j.data, updated_at: j.updated_at } } : {});
  return Date.parse(j.updated_at) || 0;
}

export const CODIGO = MAIN_SYNC_CODE + "-cash";
const K_DOC = "rc_doc", K_FECHA = "rc_fecha_nube", K_PEND = "rc_pendiente";
const leerLocal = () => { try { return JSON.parse(localStorage.getItem(K_DOC) || "null"); } catch (e) { return null; } };
const guardarLocal = (doc) => { try { localStorage.setItem(K_DOC, JSON.stringify(doc)); return true; } catch (e) { return false; } };
const num = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch (e) { return 0; } };
const ponNum = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
export const hayPendiente = () => num(K_PEND) > 0;

const mismaCaja = (a, b) => !!(a && b && a.creada === b.creada && a.pub && b.pub && a.pub.n === b.pub.n);
/** De dos cabeceras de la misma caja, la del último cambio de PIN (o de código de recuperación). */
export const cabeceraNueva = (a, b) => mismaCaja(a, b) && (b.pinCambio || 0) > (a.pinCambio || 0) ? b : a;

/** Lo que hay para abrir: { doc (la cabecera más nueva), local, nube, sinConexion, error }. */
export async function cargarDoc() {
  const local = leerLocal();
  try {
    const r = await cloudLoad(CODIGO), nube = r && r.data && r.data.cabecera ? r.data : null;
    if (!nube) return { doc: local, local, nube: null, sinConexion: false };
    ponNum(K_FECHA, r.updated_at ? Date.parse(r.updated_at) : 0);
    if (!local || !local.cabecera) { guardarLocal(nube); return { doc: nube, local: null, nube, sinConexion: false }; }
    // la de aquí es de otra caja (se creó de nuevo): manda la de la nube y la de aquí se guarda aparte
    if (!mismaCaja(local.cabecera, nube.cabecera)) { await guardarCopia(local, "otra-caja"); guardarLocal(nube); ponNum(K_PEND, 0); return { doc: nube, local: null, nube, sinConexion: false }; }
    return { doc: { ...nube, cabecera: cabeceraNueva(local.cabecera, nube.cabecera) }, local, nube, sinConexion: false };
  } catch (e) {
    return { doc: local, local, nube: null, sinConexion: true, error: e.message };
  }
}
/** Con la caja abierta: descifra y junta la copia de aquí y la de la nube. { estado, subir (a la nube le falta algo) }. */
export async function abrirDatos(clave, { local, nube, doc }) {
  const abre = async (d) => { if (!d || !d.datos) return null; try { return await descifrarDatos(clave, d.datos); } catch (e) { return undefined; } };
  const de = await abre(nube), aqui = de && local && local.cambio === nube.cambio ? null : await abre(local);
  if (!de && !aqui) { if (de === undefined || aqui === undefined) throw new Error("La copia está dañada y no se puede leer. No la toco: recupera una copia anterior."); return { estado: null, subir: false }; }
  const estado = juntar(aqui || null, de || null);
  if (de) guardarCopia(nube);       // la buena de hoy, guardada en este dispositivo
  const subir = !de || firma(estado) !== firma(de) || hayPendiente() || doc.cabecera !== nube.cabecera && (doc.cabecera.pinCambio || 0) > (nube.cabecera.pinCambio || 0);
  if (!subir) guardarLocal(nube);
  return { estado, subir };
}

let _cola = Promise.resolve();
/** Cifra y guarda: aquí al momento y en la nube (juntando antes si otro equipo cambió algo). Devuelve { estado, cabecera, ok, aqui }. */
export function guardar(cabecera, clave, estado) {
  _cola = _cola.then(() => guardarYa(cabecera, clave, estado)).catch(e => ({ estado, cabecera, ok: false, aqui: false, error: e.message }));
  return _cola;
}
async function guardarYa(cabecera, clave, estado) {
  const doc = { cabecera, datos: await cifrarDatos(clave, estado), cambio: Date.now() };
  ponNum(K_PEND, Date.now()); let aqui = guardarLocal(doc), final = estado, cab = cabecera;
  try {
    let docFinal = doc, subida = 0;
    const f = await cloudFecha(CODIGO);     // si esto falla no se sube a ciegas: podría pisar lo de otro equipo
    let r = f && f !== num(K_FECHA) ? await cloudLoad(CODIGO) : null;       // la nube no es la última que vimos: juntar
    let base = num(K_FECHA) ? new Date(num(K_FECHA)).toISOString() : "";
    for (let vez = 0; !subida; vez++) {
      if (r && r.data && r.data.cabecera) {
        if (!mismaCaja(cabecera, r.data.cabecera)) return { estado, cabecera, ok: false, aqui, otraCaja: true, error: "En la nube hay otra caja de RandomCash: no la piso" };
        const de = r.data.datos ? await descifrarDatos(clave, r.data.datos).catch(() => null) : null;
        if (de) final = juntar(final, de); else await guardarCopia(r.data, "danada");
        cab = cabeceraNueva(cab, r.data.cabecera);
        docFinal = { cabecera: cab, datos: await cifrarDatos(clave, final), cambio: Date.now() };
        aqui = guardarLocal(docFinal); ponNum(K_FECHA, Date.parse(r.updated_at) || 0); base = r.updated_at;
      }
      try { subida = await cloudSave(CODIGO, docFinal, base); }
      catch (e) { if (!e.hay || vez >= 3) throw e; r = e.hay; }       // otro equipo guardó justo ahora: se junta y se reintenta
    }
    ponNum(K_FECHA, subida); ponNum(K_PEND, 0);
    return { estado: final, cabecera: cab, ok: true, aqui, juntado: final !== estado };
  } catch (e) {
    return { estado: final, cabecera: cab, ok: false, aqui, juntado: final !== estado, error: e.message };
  }
}

/** ¿Cambió algo en la nube desde lo último? (para traer lo de otro equipo mientras está abierto) */
export async function hayNuevoEnNube() {
  try { const f = await cloudFecha(CODIGO); return f && f !== num(K_FECHA) ? f : 0; } catch (e) { return 0; }
}
/** Trae lo de otro equipo: { estado (el de la nube, descifrado), cabecera } o null. Quien llama lo junta con lo que tenga EN ESE MOMENTO. */
export async function traerNube(clave, cabecera) {
  const r = await cloudLoad(CODIGO);
  if (!r || !r.data || !mismaCaja(cabecera, r.data.cabecera)) return null;
  const estado = await descifrarDatos(clave, r.data.datos);
  ponNum(K_FECHA, r.updated_at ? Date.parse(r.updated_at) : 0);
  return { estado, cabecera: cabeceraNueva(cabecera, r.data.cabecera) };
}
/** Olvidar RandomCash en ESTE dispositivo (la nube no se toca). */
export function olvidarAqui() { try { [K_DOC, K_FECHA, K_PEND, "rc_rec_huella", "rc_fallos"].forEach(k => localStorage.removeItem(k)); } catch (e) {} borrarCopias(); }

/* (fase 2) El BBVA por el servidor (/api/cash). Lo que trae son «paquetes» cifrados con la clave pública de RandomCash.
 * (22-12) De una en una: el servidor guarda la fila entera, y si «estado» estaba leyendo el banco (varios segundos) y llegaban
 * los avisos de cobros, al acabar los pisaba y ese aviso no salía nunca. */
let _colaBanco = Promise.resolve();
export function bancoApi(cuerpo) { const p = _colaBanco.then(() => pedirBanco(cuerpo)); _colaBanco = p.catch(() => {}); return p; }
async function pedirBanco(cuerpo) {
  if (falsa() && falsa().banco) return falsa().banco(cuerpo);
  const token = await cloudToken();
  const r = await fetch(YT_BACKEND + "/api/cash", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(await cabecerasEquipo("POST", "/api/cash")) },
    body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(60000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j;
}
