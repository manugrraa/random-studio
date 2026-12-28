/* (16-12, 4.141.0) LOS VÍDEOS MONTADOS VAN SOLOS AL CALENDARIO.
 * Él: «cuando yo terminé de montar un vídeo, tanto en Carental como en RandomStudio, como en RDeRandom, como en
 * RandomHistorias, o en cualquier perfil, en el calendario, en Sin asignar, se tiene que poner el vídeo que está
 * editado… para que lo pueda poner en el día que yo quiera. Y tienes que detectar si está programado para YouTube ya,
 * porque este ya lo he programado desde YouTube Studio».
 *
 * - Cada vídeo nuevo de la carpeta de salida del perfil (Editados\<perfil>, la misma que «Terminados») crea una tarjeta
 *   «Editados» sin fecha (Sin asignar), con su archivo apuntado (archivoLocal): el cuadro Programar ya lo trae elegido.
 * - Si ya está en YouTube (subido o programado desde YouTube Studio), se casa por la DURACIÓN (±1,5 s; el título de
 *   YouTube suele ser otro que el del archivo) entre las subidas de los últimos días: la tarjeta lleva su enlace, su
 *   estado y su día/hora de YouTube. Si el calendario ya tenía esa subida importada, el archivo se pega a esa tarjeta.
 * - Las que siguen sin YouTube se vuelven a mirar cada hora (por si lo programa después en YouTube Studio).
 * - La primera vez en cada perfil solo entran los de los últimos 3 días (no se llena con el historial).
 * (28-12, 4.194.3) La duración SOLA cruzaba vídeos: en RandomHistorias casi todos duran 80-90 s y 40 fichas acabaron con
 * el archivo de otro. Ahora RandomHistorias se casa por su registro de subidas (Terminadas: nombre → vídeo de YouTube) o
 * por el título exacto, nunca por la duración, y las fichas cruzadas se corrigen solas (corregirCruces). En los demás
 * perfiles la duración vale si el título tiene palabras del archivo, o si no hay ninguna duda: una sola subida y un solo
 * montado con esa duración. Ante la duda, se queda en «Sin asignar».
 * Cuota de YouTube: sin «search» (100 unidades); 3 llamadas de 1 unidad por pasada. */
import { makeVideo } from "./base";
import { ytAuthHeader, ytEnsureToken, ytIsConnected, ytParseDuration, ytTokenValid } from "./datos";

const K_VISTOS = (p) => "rds_terminados_cal_" + (p || "principal");
const K_UPLOADS = (p) => "rds_uploads_pl_" + (p || "principal");
const DIA = 86400000;

export const nombreLimpio = (nombre, perfilNombre) => {
  let s = String(nombre || "").replace(/\s*\(\d+\)\s*$/, "").trim();
  const pre = (perfilNombre || "") + " - ";
  if (perfilNombre && s.toLowerCase().startsWith(pre.toLowerCase())) s = s.slice(pre.length).trim();
  return s || String(nombre || "");
};
const fechaHora = (iso) => {
  const d = new Date(iso), p = (n) => String(n).padStart(2, "0");
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` };
};
const ytCampos = (u) => {
  const pub = u.privacyStatus === "public" || u.privacyStatus === "unlisted";
  const cuando = u.publishAt || (pub ? u.publishedAt : null);
  return {
    youtubeId: u.id, youtubeUrl: "https://youtu.be/" + u.id,
    youtubeStatus: pub ? "published" : (u.publishAt ? "scheduled" : "uploaded"),
    status: pub ? "publicado" : (u.publishAt ? "programado" : "edicion"),
    ...(cuando ? fechaHora(cuando) : {}),
  };
};

/* Las últimas subidas del canal, ligeras: playlist de subidas (25) + detalles. */
async function subidasRecientes(perfil) {
  await ytEnsureToken();
  let pl = null; try { pl = localStorage.getItem(K_UPLOADS(perfil)); } catch (e) {}
  if (!pl) {
    const r = await fetch("https://www.googleapis.com/youtube/v3/channels?" + new URLSearchParams({ part: "contentDetails", mine: "true" }), { headers: ytAuthHeader() });
    if (!r.ok) throw new Error("canal " + r.status);
    pl = (((await r.json()).items || [])[0] || {}).contentDetails?.relatedPlaylists?.uploads;
    if (!pl) return [];
    try { localStorage.setItem(K_UPLOADS(perfil), pl); } catch (e) {}
  }
  const r2 = await fetch("https://www.googleapis.com/youtube/v3/playlistItems?" + new URLSearchParams({ part: "contentDetails", playlistId: pl, maxResults: "25" }), { headers: ytAuthHeader() });
  if (!r2.ok) { if (r2.status === 404) try { localStorage.removeItem(K_UPLOADS(perfil)); } catch (e) {} throw new Error("subidas " + r2.status); }
  const ids = ((await r2.json()).items || []).map((it) => it.contentDetails && it.contentDetails.videoId).filter(Boolean);
  if (!ids.length) return [];
  const r3 = await fetch("https://www.googleapis.com/youtube/v3/videos?" + new URLSearchParams({ part: "snippet,contentDetails,status", id: ids.join(",") }), { headers: ytAuthHeader() });
  if (!r3.ok) throw new Error("detalles " + r3.status);
  return ((await r3.json()).items || []).map((it) => ({
    id: it.id, title: (it.snippet && it.snippet.title) || "", publishedAt: (it.snippet && it.snippet.publishedAt) || null,
    publishAt: (it.status && it.status.publishAt) || null, privacyStatus: (it.status && it.status.privacyStatus) || "private",
    durationSec: ytParseDuration(it.contentDetails && it.contentDetails.duration),
  }));
}

const texto = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Un nombre sin tildes, emojis, signos ni «_sin_interfaz», para comparar archivos con títulos. */
export const claveNombre = (x) => texto(x).replace(/\s*\(\d+\)\s*$/, "").replace(/_sin_interfaz$/, "").replace(/[^a-z0-9]+/g, "");
const palabras = (x) => new Set(texto(x).split(/[^a-z0-9]+/).filter((p) => p.length > 3));
const enComun = (a, b) => { const B = palabras(b); let n = 0; palabras(a).forEach((p) => { if (B.has(p)) n++; }); return n; };
const nombreArchivo = (ruta) => String(ruta || "").split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
const cerca = (a, b) => a > 0 && b > 0 && Math.abs(a - b) <= 1.5;
const enSuFecha = (u, t) => !u.publishedAt || (Date.parse(u.publishedAt) >= t.fecha - 7 * DIA && Date.parse(u.publishedAt) <= t.fecha + 14 * DIA);

/** RandomHistorias: lo que dice su registro de subidas. t = { nombre }. Sin registro o sin subida apuntada, solo el título exacto. */
export function casarConRegistro(t, subidas, usados, registro, ahora = Date.now()) {
  const k = claveNombre(t.nombre); if (!k) return null;
  const f = (registro || []).find((x) => claveNombre(x.nombre) === k), yt = (f && f.yt) || {};
  if (yt.videoId) {
    if (usados.has(yt.videoId)) return null;
    const u = subidas.find((x) => x.id === yt.videoId); if (u) return u;
    if (!["programado", "publicado", "ya"].includes(yt.estado)) return null;
    const publico = yt.estado !== "programado" || !(Date.parse(yt.cuando || 0) > ahora);
    return { id: yt.videoId, title: yt.titulo || f.nombre, privacyStatus: publico ? "public" : "private", publishedAt: yt.subido || null, publishAt: yt.cuando || null };
  }
  const de = new Set((registro || []).map((x) => x.yt && x.yt.videoId).filter(Boolean));   // (la subida apuntada a otro Short no es la suya)
  const c = subidas.filter((u) => !usados.has(u.id) && !de.has(u.id) && claveNombre(u.title) === k && enSuFecha(u, t));
  return c.length === 1 ? c[0] : null;
}

/** La subida de YouTube que es este vídeo montado: misma duración (±1,5 s) y subida entre 7 días antes y 14 después del
 * archivo. Entre varias, la que comparte palabras del título; por la duración sola, únicamente si no hay otra candidata ni
 * otro montado sin subir que dure lo mismo (rivales). */
export function casarConYoutube(t, subidas, usados, rivales = []) {
  if (!(t.dur > 0)) return null;
  const c = subidas.filter((u) => !usados.has(u.id) && cerca(u.durationSec, t.dur) && enSuFecha(u, t))
    .map((u) => ({ u, n: enComun(t.nombre, u.title) })).sort((a, b) => b.n - a.n);
  if (!c.length) return null;
  const otros = rivales.filter((r) => cerca(r.dur, t.dur));
  if (c[0].n > 0) return (c.length === 1 || c[1].n < c[0].n) && !otros.some((r) => enComun(r.nombre, c[0].u.title) >= c[0].n) ? c[0].u : null;
  return c.length === 1 && !otros.length ? c[0].u : null;
}

/** RandomHistorias: fichas con vídeo de YouTube cuyo archivo es de otro Short → { id: cambios }. El archivo bueno, si está en
 * este equipo; si no, ninguno (mejor sin archivo que con el de otro). */
export function corregirCruces(videos, registro, lista, clave) {
  const porYt = new Map((registro || []).filter((f) => f.yt && f.yt.videoId).map((f) => [f.yt.videoId, f])), out = {};
  for (const v of videos) {
    const f = v.archivoLocal && v.youtubeId && porYt.get(v.youtubeId);
    if (!f || claveNombre(nombreArchivo(v.archivoLocal)) === claveNombre(f.nombre)) continue;
    const t = lista.find((x) => claveNombre(x.nombre) === claveNombre(f.nombre));
    out[v.id] = t ? { archivoLocal: t.video, miniaturaLocal: t.miniatura || null, terminado: clave(t), ...(t.dur ? { durationSec: Math.round(t.dur) } : {}) }
      : { archivoLocal: null, miniaturaLocal: null, terminado: null };
  }
  return out;
}

let enMarcha = false, ultimaYt = 0;
/**
 * Una pasada: mete en el calendario los vídeos montados nuevos y casa con YouTube los que aún no lo están.
 * registro (solo RandomHistorias) = las filas de Terminadas, con su subida a YouTube en yt.
 * quitarFicha(id) = a la papelera (con su lápida: sin ella, la ficha volvía desde el otro equipo; 28-12).
 * leer() → { videos }; setVideos(fn); perfil = id del perfil; perfilNombre para limpiar «Carental - …».
 * Devuelve { nuevos, casados }.
 */
export async function recogerTerminados({ leer, setVideos, formats, perfil, perfilNombre, forzarYt = false, registro = null, quitarFicha = null }) {
  const fs = typeof window !== "undefined" && window.studioFS;
  if (enMarcha || !fs || !fs.terminadosLista) return { nuevos: 0, casados: 0 };
  enMarcha = true;
  try {
    const r = await fs.terminadosLista();
    // (22-12) ni los que se están exportando ni la copia «_sin_interfaz» de las historias: salían como si fueran otro vídeo
    const lista = ((r && r.ok && r.lista) || []).filter((t) => !/\.exportando$|_sin_interfaz$/i.test(t.nombre));
    let vistos = null; try { vistos = JSON.parse(localStorage.getItem(K_VISTOS(perfil)) || "null"); } catch (e) {}
    if (!vistos || typeof vistos !== "object") {   // primera vez en este perfil: solo los de los últimos 3 días
      vistos = {};
      for (const t of lista) if (t.fecha < Date.now() - 3 * DIA) vistos[t.id] = 1;
    }
    let videos = (leer().videos || []);
    const clave = (t) => nombreLimpio(t.nombre, perfilNombre).toLowerCase() + "|" + Math.round(t.dur || 0);
    const cruces = registro ? corregirCruces(videos, registro, lista, clave) : {};
    if (Object.keys(cruces).length) {
      const poner = (vs) => vs.map((x) => cruces[x.id] ? { ...x, ...cruces[x.id], updatedAt: Date.now() } : x);
      videos = poner(videos); setVideos(poner);
    }
    const yaEsta = (t) => videos.some((v) => v.archivoLocal === t.video || (v.terminado && v.terminado === clave(t)));
    const nuevosT = lista.filter((t) => !vistos[t.id] && !yaEsta(t));
    lista.filter((t) => !vistos[t.id] && yaEsta(t)).forEach((t) => { vistos[t.id] = 1; });

    // las tarjetas montadas que aún no tienen YouTube (últimos 30 días)
    const sinYt = videos.filter((v) => v.archivoLocal && !v.youtubeId && v.status !== "publicado" && (v.createdAt || 0) > Date.now() - 30 * DIA);
    const tocaYt = ytIsConnected() && ytTokenValid() && (nuevosT.length > 0 || (sinYt.length > 0 && (forzarYt || Date.now() - ultimaYt > 60 * 60000)));
    let subidas = [];
    if (tocaYt) { try { subidas = await subidasRecientes(perfil); ultimaYt = Date.now(); } catch (e) { subidas = []; } }
    const usados = new Set(videos.map((v) => v.youtubeId).filter(Boolean).filter((id) => {
      const v = videos.find((x) => x.youtubeId === id); return v && v.archivoLocal; }));   // (las importadas sin archivo se pueden casar)

    const nombreDe = (v) => nombreArchivo(v.archivoLocal);
    const pendientes = [...nuevosT.map((t) => ({ id: t.id, nombre: t.nombre, dur: t.dur })), ...sinYt.map((v) => ({ id: v.id, nombre: nombreDe(v), dur: v.durationSec }))];
    const casar = (t, id) => registro ? casarConRegistro(t, subidas, usados, registro)
      : subidas.length ? casarConYoutube(t, subidas, usados, pendientes.filter((p) => p.id !== id && claveNombre(p.nombre) !== claveNombre(t.nombre))) : null;
    const altas = [], pegar = {}, quitar = new Set();
    let casados = 0;
    for (const t of nuevosT) {
      const u = casar(t, t.id);
      const archivo = { archivoLocal: t.video, miniaturaLocal: t.miniatura || null, terminado: clave(t), durationSec: t.dur ? Math.round(t.dur) : 0 };
      if (u) {
        usados.add(u.id); casados++;
        const ya = videos.find((v) => v.youtubeId === u.id);
        if (ya) { pegar[ya.id] = archivo; vistos[t.id] = ya.id; continue; }
        const base = makeVideo({ title: u.title || nombreLimpio(t.nombre, perfilNombre) }, formats);
        altas.push({ ...base, type: t.dur && t.dur > 183 ? "video" : "short", ...archivo, ...ytCampos(u),
          checklist: base.checklist.map((c) => ({ ...c, done: true })) });
      } else {
        const base = makeVideo({ title: nombreLimpio(t.nombre, perfilNombre), status: "edicion" }, formats);
        altas.push({ ...base, date: null, type: t.dur && t.dur > 183 ? "video" : "short", ...archivo,
          checklist: base.checklist.map((c) => ({ ...c, done: ["guion", "grabacion", "edicion"].includes(c.id) })) });
      }
      vistos[t.id] = altas[altas.length - 1].id;
    }
    // las que ya estaban montadas y ahora aparecen en YouTube
    const cambios = {};
    if (subidas.length || registro) for (const v of sinYt) {
      // su vídeo ya tiene su ficha, con este mismo archivo: la suelta (sin día) sobra
      const f = registro && registro.find((x) => claveNombre(x.nombre) === claveNombre(nombreDe(v))), yt = f && f.yt && f.yt.videoId;
      if (yt && !v.date && videos.some((x) => x.id !== v.id && x.youtubeId === yt && x.archivoLocal && claveNombre(nombreDe(x)) === claveNombre(f.nombre))) { quitar.add(v.id); continue; }
      const u = casar({ nombre: nombreDe(v), dur: v.durationSec, fecha: v.createdAt || Date.now() }, v.id);
      if (!u) continue;
      usados.add(u.id); casados++;
      const ya = videos.find((x) => x.youtubeId === u.id);
      if (ya) {   // el calendario ya tenía esa subida (importada): el archivo pasa a esa tarjeta y la suelta se quita
        pegar[ya.id] = { archivoLocal: v.archivoLocal, miniaturaLocal: v.miniaturaLocal || null, terminado: v.terminado || null, ...(v.durationSec ? { durationSec: v.durationSec } : {}) };
        if (!v.date) quitar.add(v.id); else cambios[v.id] = { archivoLocal: null };
      } else cambios[v.id] = { ...ytCampos(u), ...(v.title && v.terminado && v.terminado.startsWith(String(v.title).toLowerCase() + "|") && u.title ? { title: u.title } : {}) };
    }
    if (altas.length || Object.keys(pegar).length || Object.keys(cambios).length || quitar.size) {
      setVideos((vs) => [...vs.filter((x) => quitarFicha || !quitar.has(x.id)).map((x) => pegar[x.id] ? { ...x, ...pegar[x.id], updatedAt: Date.now() }
        : cambios[x.id] ? { ...x, ...cambios[x.id], updatedAt: Date.now() } : x), ...altas]);
      if (quitarFicha) quitar.forEach((id) => quitarFicha(id));
    }
    try { localStorage.setItem(K_VISTOS(perfil), JSON.stringify(vistos)); } catch (e) {}
    return { nuevos: altas.length, casados, altas };
  } catch (e) { console.warn("terminados → calendario:", e.message); return { nuevos: 0, casados: 0 }; }
  finally { enMarcha = false; }
}
