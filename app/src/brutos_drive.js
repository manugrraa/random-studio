/* 29-11 (ReachIt, Fase 2): los brutos de un NEGOCIO desde su carpeta de Drive y su estado en la nube.
 * Él: "que los detecte, y cuando haya que usarlos, si es necesario, se descargan… una vista previa para descartarlos
 * desde el móvil o desde el dispositivo que quiera".
 *  - La lista sale de Drive (cada subcarpeta = una grabación) con miniatura y duración: no se baja nada.
 *  - El estado (descartes, carpetas de montaje, nombres y la carpeta de Drive) vive en la nube, igual en todos los equipos.
 *    En el PC además se escribe en estado.json, que es donde el clon apunta el montaje (estado y resultado de cada carpeta).
 *  - Al montar, el PC baja SOLO los clips de esa carpeta a su carpeta de brutos (los que ya estén con el mismo tamaño, no). */
import { cloudLoad, cloudSave, cloudToken, getSyncCode } from "./datos";

const API = "https://www.googleapis.com/drive/v3/files";
const CAMPOS_VIDEO = "id,name,size,mimeType,thumbnailLink,createdTime,modifiedTime,videoMediaMetadata(durationMillis,width,height)";

async function pedir(url, token) {
  const r = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("Drive: " + ((j.error && j.error.message) || r.status));
  return j;
}
async function todos(q, campos, token) {
  const out = [];
  let pagina = "";
  do {
    const j = await pedir(API + "?pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&q=" + encodeURIComponent(q)
      + "&fields=" + encodeURIComponent("nextPageToken,files(" + campos + ")") + (pagina ? "&pageToken=" + pagina : ""), token);
    out.push(...(j.files || []));
    pagina = j.nextPageToken || "";
  } while (pagina);
  return out;
}

/** Las carpetas dentro de una carpeta de Drive («root» = Mi unidad), para elegir la de un negocio. */
export async function driveCarpetas(padre = "root") {
  const token = await cloudToken();
  const fs = await todos(`'${padre}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`, "id,name", token);
  return fs.sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
}
export async function driveNombre(id) {
  const token = await cloudToken();
  return (await pedir(API + "/" + encodeURIComponent(id) + "?supportsAllDrives=true&fields=id,name", token)).name;
}

const esVideo = (f) => /^video\//.test(f.mimeType || "") || /\.(mp4|mov|m4v|avi|mkv|mts)$/i.test(f.name || "");
const brutoDe = (f, carpeta) => ({
  rel: (carpeta ? carpeta + "/" : "") + f.name, nombre: f.name.replace(/\.[^.]+$/, ""), driveId: f.id,
  mb: Math.round(Number(f.size || 0) / 1048576), bytes: Number(f.size || 0),
  dur: f.videoMediaMetadata && f.videoMediaMetadata.durationMillis ? Number(f.videoMediaMetadata.durationMillis) / 1000 : 0,
  mini: f.thumbnailLink ? f.thumbnailLink.replace(/=s\d+$/, "=s400") : null, fecha: f.createdTime,
});
/** Los brutos de la carpeta de un negocio, agrupados por subcarpeta (cada grabación), como los del disco. */
export async function driveBrutos(raiz, tokenDado) {
  const token = tokenDado || await cloudToken();
  const subs = await todos(`'${raiz}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`, "id,name,createdTime", token);
  const sueltos = (await todos(`'${raiz}' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'`, CAMPOS_VIDEO, token)).filter(esVideo);
  const dias = await Promise.all(subs.map(async s => {
    const vs = (await todos(`'${s.id}' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'`, CAMPOS_VIDEO, token)).filter(esVideo);
    return { rel: s.name, nombre: s.name, fecha: s.createdTime, brutos: vs.map(f => brutoDe(f, s.name)).sort((a, b) => a.rel.localeCompare(b.rel, "es", { numeric: true })) };
  }));
  const out = dias.filter(d => d.brutos.length).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  if (sueltos.length) out.push({ rel: "", nombre: "Sueltos (en la carpeta principal)", brutos: sueltos.map(f => brutoDe(f, "")) });
  return out;
}

// ------------------------------------------------------------------ el estado en la nube
const codigo = () => getSyncCode() + "-brutos";
export const estadoVacio = () => ({ descartados: [], carpetas: [], nombres: {}, drive: null });
export async function nubeLeer() { const r = await cloudLoad(codigo()); return r && r.data ? { ...estadoVacio(), ...r.data } : null; }
export async function nubeGuardar(est) { await cloudSave(codigo(), { ...est, guardado: new Date().toISOString() }); }

/** El mismo cambio que hace electron/brutos.cjs en estado.json, aplicado al estado de la nube. */
export function aplicarCambio(est0, cambio) {
  const est = { ...estadoVacio(), ...est0, carpetas: [...(est0.carpetas || [])] };
  const k = cambio && cambio.tipo;
  if (k === "descartar") est.descartados = [...new Set([...(est.descartados || []), ...(cambio.rels || [])])];
  else if (k === "restaurar") { const s = new Set(cambio.rels || []); est.descartados = (est.descartados || []).filter(r => !s.has(r)); }
  else if (k === "carpeta") {
    const c = cambio.carpeta || {};
    const i = est.carpetas.findIndex(x => x.id === c.id);
    if (i >= 0) est.carpetas[i] = { ...est.carpetas[i], ...c };
    else est.carpetas.unshift({ estado: "nuevo", creada: new Date().toISOString(), clips: [], nota: "", titulo_modo: "ninguno", ...c });
  } else if (k === "quitar-carpeta") est.carpetas = est.carpetas.filter(x => x.id !== cambio.id);
  else if (k === "nombre" && cambio.rel) {
    est.nombres = { ...(est.nombres || {}) };
    const n = String(cambio.nombre || "").trim().slice(0, 80);
    if (n) est.nombres[cambio.rel] = n; else delete est.nombres[cambio.rel];
  } else if (k === "drive") est.drive = cambio.drive || null;
  return est;
}
/** Junta la nube (manda en lo que él decide) con lo del disco del PC (manda en cómo va cada montaje). */
export function juntar(nube, local) {
  if (!nube) return local ? { ...estadoVacio(), ...local } : estadoVacio();
  if (!local) return nube;
  const porId = Object.fromEntries((local.carpetas || []).map(c => [c.id, c]));
  return { ...nube, carpetas: nube.carpetas.map(c => { const l = porId[c.id]; return l ? { ...c, estado: l.estado || c.estado, resultado: l.resultado || c.resultado, error: l.error ?? c.error, drive: l.drive || c.drive } : c; }) };
}
