/* (10-12-2026) El perfil «Manu»: la nube. Todo lo de su agenda viaja y se guarda CIFRADO con su PIN (como RandomCash:
 * misma caja, src/cash/cripto.js). El servidor solo deja tocar estos documentos a sus equipos administradores.
 *   - MAIN-manu        la agenda: { cabecera, datos: { z, iv, ct }, cambio }
 *   - MAIN-manubuzon   lo nuevo que dejan los PCs (agenda.py → electron/agenda.cjs → buzon_pc.js), cifrado con la clave
 *                      PÚBLICA de la agenda: { items: [{ id, creado, k, iv, ct }] }. Al abrir, la app lo junta y lo quita.
 *   - MAIN-manufoto    la foto de su tarjeta: { foto }
 * Y para el calendario de todo, LEE (?manu=1) las copias de todos sus perfiles; nunca las escribe. */
import { cloudFecha, cloudLoad, cloudSave, cloudToken, MAIN_SYNC_CODE, YT_BACKEND } from "../datos";
import { cabecerasEquipo } from "../seguridad";
import { abrirDelServidor, cifrarDatos, descifrarDatos } from "../cash/cripto";
import { juntar, meterLote } from "./modelo";

// solo en desarrollo (vite): una nube falsa en memoria (window.__rmNubeFalsa) para probar sin tocar la de verdad
const falsa = () => import.meta.env.DEV && typeof window !== "undefined" && window.__rmNubeFalsa;
const cLoad = (c) => falsa() ? falsa().load(c) : cloudLoad(c);
const cFecha = (c) => falsa() ? falsa().fecha(c) : cloudFecha(c);
const cSave = (c, d, base) => falsa() ? falsa().save(c, d, base) : cloudSave(c, d, base);

export const CODIGO = MAIN_SYNC_CODE + "-manu";
export const BUZON = MAIN_SYNC_CODE + "-manubuzon";
export const FOTO = MAIN_SYNC_CODE + "-manufoto";
const K_DOC = "rm_doc", K_FECHA = "rm_fecha_nube", K_PEND = "rm_pendiente";
const leerLocal = () => { try { return JSON.parse(localStorage.getItem(K_DOC) || "null"); } catch (e) { return null; } };
const guardarLocal = (doc) => { try { localStorage.setItem(K_DOC, JSON.stringify(doc)); } catch (e) {} };
const num = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch (e) { return 0; } };
const ponNum = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
export const hayPendiente = () => num(K_PEND) > 0;

/* (22-12) Lo mismo que RandomCash (src/cash/nube.js): «lo último que vi de la nube» es la hora del SERVIDOR, nunca la de este
 * equipo (con el reloj adelantado no se veía lo que guardaba el otro y se pisaba); se sube con «base» (si alguien guardó entre
 * medias, el servidor no pisa: se junta y se reintenta); y si la copia de la nube no se puede leer, no se toca. */
const aMs = (x) => (x ? Date.parse(x) || 0 : 0);
const mismaCaja = (a, b) => !!(a && b && a.pub && b.pub && a.pub.n === b.pub.n);
const cabeceraNueva = (a, b) => mismaCaja(a, b) && (Number(b.pinCambio) || 0) > (Number(a.pinCambio) || 0) ? b : a;

/** Lo que hay para abrir: { doc (la cabecera más nueva), local, nube }. Al abrir se juntan SIEMPRE las dos copias (abrirDatos). */
export async function cargarDoc() {
  const local = leerLocal();
  try {
    const r = await cLoad(CODIGO), nube = r && r.data && r.data.cabecera ? r.data : null;
    if (!nube) return { doc: local, local, nube: null };
    ponNum(K_FECHA, aMs(r.updated_at));
    // la de aquí es de otra caja (se creó de nuevo): manda la de la nube
    if (!local || !local.cabecera || !mismaCaja(local.cabecera, nube.cabecera)) { guardarLocal(nube); ponNum(K_PEND, 0); return { doc: nube, local: null, nube }; }
    return { doc: { ...nube, cabecera: cabeceraNueva(local.cabecera, nube.cabecera) }, local, nube };
  } catch (e) {
    return { doc: local, local, nube: null, sinConexion: true, error: e.message };
  }
}
/** Con la caja abierta: junta la copia de aquí y la de la nube. { estado, subir (a la nube le falta algo de aquí) }. */
export async function abrirDatos(clave, { local, nube }) {
  const abre = async (d) => { if (!d || !d.datos) return null; try { return await descifrarDatos(clave, d.datos); } catch (e) { return undefined; } };
  const de = await abre(nube), aqui = de && local && local.cambio === nube.cambio ? null : await abre(local);
  if (!de && !aqui) { if (de === undefined || aqui === undefined) throw new Error("La copia está dañada y no se puede leer. No la toco."); return { estado: null, subir: false }; }
  const subir = !!aqui && (!de || hayPendiente() || (Number(local.cambio) || 0) > (Number(nube.cambio) || 0));
  if (!subir && nube) guardarLocal(nube);
  return { estado: juntar(aqui || null, de || null), subir };
}

let _cola = Promise.resolve();
/** Guarda cifrado: aquí al momento y en la nube, juntando antes lo que haya guardado otro equipo. { ok, estado, cabecera, juntado }. */
export function guardar(cabecera, clave, estado) {
  _cola = _cola.then(() => guardarYa(cabecera, clave, estado)).catch(e => ({ ok: false, estado, cabecera, juntado: false, error: e.message }));
  return _cola;
}
async function guardarYa(cabecera, clave, estado) {
  let final = estado, cab = cabecera, doc = { cabecera, datos: await cifrarDatos(clave, estado), cambio: Date.now() };
  guardarLocal(doc); ponNum(K_PEND, Date.now());
  try {
    const f = await cFecha(CODIGO);           // si esto falla no se sube a ciegas
    let r = f && f !== num(K_FECHA) ? await cLoad(CODIGO) : null, base = num(K_FECHA) ? new Date(num(K_FECHA)).toISOString() : "";
    for (let vez = 0; ; vez++) {
      if (r && r.data && r.data.cabecera) {
        if (!mismaCaja(cab, r.data.cabecera)) throw new Error("En la nube hay otra agenda: no la piso");
        if (r.data.datos) final = juntar(final, await descifrarDatos(clave, r.data.datos));     // (si no se puede leer, no se pisa)
        cab = cabeceraNueva(cab, r.data.cabecera);
        doc = { cabecera: cab, datos: await cifrarDatos(clave, final), cambio: Date.now() };
        guardarLocal(doc); base = r.updated_at; ponNum(K_FECHA, aMs(r.updated_at));
      }
      try { const hora = await cSave(CODIGO, doc, base); ponNum(K_FECHA, aMs(hora) || await cFecha(CODIGO)); break; }
      catch (e) { if (!e.conflicto || vez >= 3) throw e; r = e.conflicto; }
    }
    ponNum(K_PEND, 0);
    return { ok: true, estado: final, cabecera: cab, juntado: final !== estado };
  } catch (e) { return { ok: false, estado: final, cabecera: cab, juntado: final !== estado, error: e.message }; }
}

export async function hayNuevoEnNube() {
  try { const f = await cFecha(CODIGO); return !!f && f !== num(K_FECHA); } catch (e) { return false; }
}
/** Lo de otro equipo: { estado, cabecera } o null. Quien llama lo junta con lo que tenga EN ESE MOMENTO. */
export async function traerNube(clave, cabecera) {
  const r = await cLoad(CODIGO);
  if (!r || !r.data || !r.data.datos || !mismaCaja(cabecera, r.data.cabecera)) return null;
  const estado = await descifrarDatos(clave, r.data.datos);
  ponNum(K_FECHA, aMs(r.updated_at));
  return { estado, cabecera: cabeceraNueva(cabecera, r.data.cabecera) };
}

/** Lo que dejaron los PCs en el buzón: lo abre con la clave privada de la caja, lo junta y lo quita del buzón.
 *  Devuelve { estado, n } (n = cuántos lotes nuevos). */
export async function vaciarBuzon(cabecera, clave, estado) {
  let r;
  try { r = await cLoad(BUZON); } catch (e) { return { estado, n: 0 }; }
  const items = (r && r.data && Array.isArray(r.data.items)) ? r.data.items : [];
  if (!items.length) return { estado, n: 0 };
  let est = estado, n = 0;
  const hechos = new Set();
  for (const it of items) {
    if (est.buzonVisto && est.buzonVisto[it.id]) { hechos.add(it.id); continue; }
    try { est = meterLote(est, await abrirDelServidor(cabecera, clave, it), it.id); n++; hechos.add(it.id); }
    catch (e) { /* de otra caja (un PIN creado de nuevo): se queda, no se puede abrir */ }
  }
  // (22-12) el buzón se vacía DESPUÉS de guardar la agenda con lo nuevo (quien llama usa «quitar»). Antes se borraba primero: si se
  // cerraba antes de guardar, ese lote desaparecía de los dos sitios
  const quitar = async () => {
    if (!hechos.size) return;
    try {                                                    // sobre lo que haya AHORA (un PC pudo dejar algo mientras)
      const r2 = await cLoad(BUZON);
      const quedan = ((r2 && r2.data && r2.data.items) || []).filter(x => !hechos.has(x.id));
      await cSave(BUZON, { items: quedan });
    } catch (e) {}
  };
  return { estado: est, n, quitar, yaVistos: hechos.size - n };
}

/** La foto de su tarjeta (para todos sus equipos). */
export async function guardarFotoManu(foto) { await cSave(FOTO, { foto: foto || null }); }
export async function leerFotoManu() { const r = await cLoad(FOTO); return r && r.data ? r.data.foto || null : undefined; }

/** El calendario de todo: la copia de un perfil (solo lectura). */
export const codigoDePerfil = (id) => id === "rderandom" ? MAIN_SYNC_CODE : MAIN_SYNC_CODE + "-" + id;
export async function leerPerfil(id, pedirToken = cloudToken) {       // (28-12) pedirToken: el de trabajo, para leer sin ningún perfil abierto
  const code = codigoDePerfil(id);
  if (falsa()) return falsa().perfil ? falsa().perfil(id) : null;
  const token = await pedirToken();
  const r = await fetch(YT_BACKEND + "/api/datos?manu=1&code=" + encodeURIComponent(code),
    { headers: { Authorization: "Bearer " + token, ...(await cabecerasEquipo("GET", "/api/datos")) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j.data || null;
}
/** (28-12) Solo cuándo cambió la copia de un perfil (ms): para no bajarla entera si es la misma. */
export async function fechaPerfil(id, pedirToken = cloudToken) {
  if (falsa()) return 0;
  const token = await pedirToken();
  const r = await fetch(YT_BACKEND + "/api/datos?manu=1&solo=fecha&code=" + encodeURIComponent(codigoDePerfil(id)),
    { headers: { Authorization: "Bearer " + token, ...(await cabecerasEquipo("GET", "/api/datos")) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return aMs(j.updated_at);
}
const cambioMdm = () => { try { window.dispatchEvent(new Event("rs-mdm-videos")); } catch (e) {} };       // (lo escucha maggi_videos.js)
/** (15-12) Cambiar UN vídeo de otro perfil desde el calendario de «Manu» (día, hora, estado, título). El servidor lee la
 * copia, toca solo ese vídeo con updatedAt nuevo y la guarda (api/datos.js › cambioDesdeManu). */
export async function cambiarVideo(perfilId, id, campos) {
  if (falsa()) return { ...campos, id };
  const token = await cloudToken();
  const cuerpo = JSON.stringify({ code: codigoDePerfil(perfilId), manuCambio: { id, ...campos } });
  const r = await fetch(YT_BACKEND + "/api/datos", { method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(await cabecerasEquipo("POST", "/api/datos")) }, body: cuerpo });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j.video;
}
/* (15-12) Lo de MDM Studio en el calendario de «Manu» (Carental, Telepizza…): con la firma de este equipo y la sesión de
 * Google de MDM (la misma que usan Brutos y su cola). api/mdm.js › studio_calendario y studio_video_cambiar (MDM 0.9). */
async function pedirMdm(accion, extra) {
  const { tokenDeEmpresa } = await import("../cola_reachit");
  const token = await tokenDeEmpresa("reachit");
  if (!token) throw new Error("Falta la sesión de Google de MDM en este equipo");
  const r = await fetch(YT_BACKEND + "/api/mdm", { method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(await cabecerasEquipo("POST", "/api/mdm")) },
    body: JSON.stringify({ accion, ...extra }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.success) throw new Error(d.error || "MDM Studio no responde (" + r.status + ")");
  return d;
}
export async function leerMdm(desde, hasta, sinDia) {
  if (falsa()) return falsa().mdm ? falsa().mdm(desde, hasta) : { videos: [], negocios: [] };
  return await pedirMdm("studio_calendario", { desde, hasta, ...(sinDia ? { sin_dia: true } : {}) });
}
export async function cambiarMdm(id, negocio, campos) {
  if (falsa()) { (window.__llamadasMdm || []).push({ id, negocio, ...campos }); return { id, ...campos }; }
  const v = (await pedirMdm("studio_video_cambiar", { id, negocio, ...campos })).video; cambioMdm(); return v;
}
/** (22-12) Un vídeo del Studio al que se le ha puesto día: entra en MDM Studio. «nuevo» = su clave, para no repetirlo. */
export async function ponerMdm(negocio, campos) {
  if (falsa()) (window.__llamadasMdm || []).push({ negocio, ...campos });
  if (falsa()) return { id: "v" + campos.nuevo, titulo: campos.titulo, fase: campos.fase, fecha_subida: campos.fecha, hora: campos.hora, tipo: "video" };
  const v = (await pedirMdm("studio_video_poner", { negocio, ...campos })).video; cambioMdm(); return v;
}
/** (29-12) Para la app Maggi (src/maggi_prospectos.js): la clave de Google Maps de MDM y apuntar un negocio en Captación. */
export const claveMapsMdm = async () => (await pedirMdm("studio_maps_clave", {})).clave || "";
export const guardarProspectoMdm = (p, avisar) => pedirMdm("studio_prospecto_guardar", { ...p, ...(avisar ? { avisar: true } : {}) });
/** (15-12) El gestor de ideas de RDeRandom (las de MDM Studio del nicho «rivals»). */
export async function leerIdeasMdm(negocio) {
  if (falsa()) return falsa().ideas ? falsa().ideas(negocio) : { ideas: [], nicho: "rivals" };
  return await pedirMdm("studio_ideas", { negocio });
}
export async function guardarIdeaMdm(idea) {
  if (falsa()) return { ...idea, id: idea.id || "i" + Date.now() };
  return (await pedirMdm("studio_idea_guardar", idea)).idea;
}
export async function borrarIdeaMdm(id) {
  if (falsa()) return true;
  await pedirMdm("studio_idea_borrar", { id }); return true;
}

/** Las checklists (una copia para todos los perfiles). */
export const CHECKLISTS = MAIN_SYNC_CODE + "-checklists";
export async function leerChecklists() { const r = await cLoad(CHECKLISTS); return r && r.data ? r.data : null; }
export async function guardarChecklists(d) { await cSave(CHECKLISTS, d); }
export const olvidarAqui = () => { try { [K_DOC, K_FECHA, K_PEND].forEach(k => localStorage.removeItem(k)); } catch (e) {} };
