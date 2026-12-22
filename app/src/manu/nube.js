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
const cSave = (c, d) => falsa() ? falsa().save(c, d) : cloudSave(c, d);

export const CODIGO = MAIN_SYNC_CODE + "-manu";
export const BUZON = MAIN_SYNC_CODE + "-manubuzon";
export const FOTO = MAIN_SYNC_CODE + "-manufoto";
const K_DOC = "rm_doc", K_FECHA = "rm_fecha_nube", K_PEND = "rm_pendiente";
const leerLocal = () => { try { return JSON.parse(localStorage.getItem(K_DOC) || "null"); } catch (e) { return null; } };
const guardarLocal = (doc) => { try { localStorage.setItem(K_DOC, JSON.stringify(doc)); } catch (e) {} };
const num = (k) => { try { return Number(localStorage.getItem(k)) || 0; } catch (e) { return 0; } };
const ponNum = (k, v) => { try { localStorage.setItem(k, String(v)); } catch (e) {} };
export const hayPendiente = () => num(K_PEND) > 0;

/** El documento cifrado: de la nube si se puede (y se queda copia aquí); si no, la copia de este dispositivo. */
export async function cargarDoc() {
  const local = leerLocal();
  try {
    const r = await cLoad(CODIGO);
    if (r && r.data && r.data.cabecera) {
      if (!hayPendiente()) guardarLocal(r.data);
      ponNum(K_FECHA, Date.parse(r.updated_at) || Date.now());
      return { doc: hayPendiente() && local ? local : r.data, nube: r.data };
    }
    return { doc: local, nube: null };
  } catch (e) {
    return { doc: local, nube: null, sinConexion: true, error: e.message };
  }
}

export async function juntarConNube(clave, estado, docNube) {
  if (!docNube || !docNube.datos) return estado;
  try { return juntar(estado, await descifrarDatos(clave, docNube.datos)); } catch (e) { return estado; }
}

let _guardando = null;
/** Guarda cifrado; si otro equipo guardó desde la última vez, lo baja y lo junta antes. Devuelve { ok, estado, juntado }. */
export function guardar(cabecera, clave, estado) {
  const vuelta = (async () => {
    if (_guardando) { try { await _guardando; } catch (e) {} }
    let est = estado, juntado = false;
    try {
      const f = await cFecha(CODIGO);
      if (f && f > num(K_FECHA)) {
        const r = await cLoad(CODIGO);
        if (r && r.data && r.data.datos && r.data.cabecera) {
          // si cambió el PIN en otro equipo, gana la cabecera del último cambio (la clave de datos es la misma)
          if ((Number(r.data.cabecera.pinCambio) || 0) > (Number(cabecera.pinCambio) || 0)) cabecera = r.data.cabecera;
          est = await juntarConNube(clave, est, r.data); juntado = true;
        }
      }
      const doc = { cabecera, datos: await cifrarDatos(clave, est), cambio: Date.now() };
      guardarLocal(doc); ponNum(K_PEND, 1);
      await cSave(CODIGO, doc);
      ponNum(K_PEND, 0); ponNum(K_FECHA, Date.now() + 1500);
      return { ok: true, estado: est, juntado, cabecera };
    } catch (e) {
      try { guardarLocal({ cabecera, datos: await cifrarDatos(clave, est), cambio: Date.now() }); ponNum(K_PEND, 1); } catch (x) {}
      return { ok: false, estado: est, juntado, error: e.message };
    }
  })();
  _guardando = vuelta;
  return vuelta;
}

export async function hayNuevoEnNube() {
  try { return (await cFecha(CODIGO)) > num(K_FECHA); } catch (e) { return false; }
}
export async function traerNube(clave, estado) {
  const r = await cLoad(CODIGO);
  if (!r || !r.data) return estado;
  ponNum(K_FECHA, Date.parse(r.updated_at) || Date.now());
  return juntarConNube(clave, estado, r.data);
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
export async function leerPerfil(id) {
  const code = codigoDePerfil(id);
  if (falsa()) return falsa().perfil ? falsa().perfil(id) : null;
  const token = await cloudToken();
  const r = await fetch(YT_BACKEND + "/api/datos?manu=1&code=" + encodeURIComponent(code),
    { headers: { Authorization: "Bearer " + token, ...(await cabecerasEquipo("GET", "/api/datos")) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j.data || null;
}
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
export async function leerMdm(desde, hasta) {
  if (falsa()) return falsa().mdm ? falsa().mdm(desde, hasta) : { videos: [], negocios: [] };
  return await pedirMdm("studio_calendario", { desde, hasta });
}
export async function cambiarMdm(id, negocio, campos) {
  if (falsa()) return { id, ...campos };
  return (await pedirMdm("studio_video_cambiar", { id, negocio, ...campos })).video;
}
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
