/* (29-11, Fase 5, Manu: «un análisis semanal de lo que ya han hecho los canales parecidos, para no hacer lo mismo»;
 * decidido: semanal, Gelo y Custerk). Lee sus últimos vídeos con la sesión de YouTube de RandomHistorias (2-3 unidades de
 * cuota por canal) y los guarda en el estudio (electron/historias.cjs → competencia.json), que los pasa a Claude al
 * generar ideas. Se hace solo al abrir Ideas si el último tiene más de 7 días, o con el botón. */
import { tokenTrabajo } from "./sesion_historias";

export const CANALES = [{ handle: "Gelo2MC", nombre: "Gelo" }, { handle: "CusterkBloxy", nombre: "Custerk" }];
const SEMANA = 7 * 24 * 3600 * 1000;
const API = "https://www.googleapis.com/youtube/v3/";

async function pedir(ruta, token) {
  const r = await fetch(API + ruta, { headers: { Authorization: "Bearer " + token } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("YouTube: " + ((j.error && j.error.message) || r.status));
  return j;
}
async function videosDe(handle, token, cuantos = 100) {
  const c = await pedir("channels?part=contentDetails,snippet&forHandle=" + encodeURIComponent("@" + handle), token);
  const canal = (c.items || [])[0];
  if (!canal) throw new Error("No encuentro el canal @" + handle);
  const lista = canal.contentDetails.relatedPlaylists.uploads;
  const out = [];
  let pagina = "";
  do {
    const j = await pedir("playlistItems?part=snippet&maxResults=50&playlistId=" + lista + (pagina ? "&pageToken=" + pagina : ""), token);
    for (const it of j.items || []) out.push({ titulo: it.snippet.title, fecha: it.snippet.publishedAt, id: (it.snippet.resourceId || {}).videoId });
    pagina = j.nextPageToken || "";
  } while (pagina && out.length < cuantos);
  return { nombre: canal.snippet.title, videos: out.slice(0, cuantos) };
}

/** El último análisis guardado ({ fecha, canales }) o null. */
export async function leerCompetencia() {
  try { return ((await window.studioFS.estudioCompetencia()) || {}).competencia || null; } catch (e) { return null; }
}
/** Lo rehace si tiene más de una semana (o siempre, con forzar). Devuelve el análisis vigente. */
export async function analizarCompetencia(forzar) {
  if (!window.studioFS || !window.studioFS.estudioCompetenciaGuardar) return null;
  const antes = await leerCompetencia();
  if (!forzar && antes && Date.now() - new Date(antes.fecha).getTime() < SEMANA) return antes;
  const token = await tokenTrabajo();
  if (!token) throw new Error("Sin la sesión de YouTube de RandomHistorias en este equipo");
  const canales = [];
  for (const c of CANALES) { const v = await videosDe(c.handle, token); canales.push({ handle: c.handle, nombre: c.nombre || v.nombre, videos: v.videos }); }
  const r = await window.studioFS.estudioCompetenciaGuardar({ canales });
  return (r && r.competencia) || null;
}
