/* (3-12-2026, Manu: «se me olvida subirlos y tengo muchos acumulados») SUBIR Y PROGRAMAR LOS SHORTS DE RANDOMHISTORIAS
 * EN YOUTUBE desde la app. Nada se sube sin su OK: cada vídeo tiene su botón «Programar».
 *
 *  - Cada Short terminado sale como «propuesto» en el siguiente hueco libre del horario (Ajustes → YouTube; de partida
 *    20:10 y 23:10; desde el 1-1-2027, solo 20:10). Se puede mover a otro hueco o a otra fecha y hora.
 *  - El estado de cada Short (yt) vive en la lista compartida de Terminadas (tabla `terminadas`, columna `yt`): lo ven y
 *    lo cambian el portátil, el ordenador y el móvil, y gana el cambio más nuevo. Los «propuestos» no se guardan: cada
 *    equipo los calcula igual con el mismo horario (el móvil lo lee del estado que publican los PC).
 *  - «Programar» en un equipo que tiene el vídeo lo sube ahí (videos.insert en privado con publishAt; al acabar de
 *    procesarse, thumbnails.set). En el móvil, o en un PC sin el vídeo, queda «pedido» y lo sube el portátil solo.
 *  - Avisos al móvil: el resultado de cada subida y un recordatorio si hay Shorts sin programar y huecos libres en las
 *    próximas 24 h. Sin sondeos nuevos: todo va con la sincronización de Terminadas que ya existía.
 * El permiso de YouTube es el del perfil RandomHistorias de cada PC (se queda en el equipo, nunca en Supabase). */
import React from "react";
import ReactDOM from "react-dom";
const { useState, useEffect, useMemo, useRef } = React;
import { Icons } from "./base";
import { getSyncCode, ytAuthHeader, ytEnsureToken, ytGetChannelStats, ytGetTokens, ytIsConnected, ytRetirar, ytSetThumbnail, ytStartAuth, ytUpdateSchedule, ytUpdateVideoMeta } from "./datos";
import { bajarTerminada, ponerYtTerminada, sincronizarTerminadas, terminadasEstado } from "./remoto";
import { avisar } from "./avisos";
import { AUTO_ANTES, AVISO_ANTES, INICIO_SERIE, PLANTILLA_DEF, RECOP_DEF, autoYt, esHuecoRecop, guardarAutoYt, guardarHorasYt, guardarPlantillaYt, guardarRecopYt, horasDef, horasDelDia, horasYt, lecturaCanalYt, plantillaYt, recopYt } from "./yt_horario";
import { CATS_YT, categoriaShort, refrescarCategoriasYt, repartirPorCategoria } from "./yt_categorias";
import { EstiloMovil } from "./historias_movil";

const SF = () => window.studioFS || {};
const anotar = (ambito, texto) => { try { const s = SF(); if (s.registro) s.registro(ambito, texto); } catch (e) {} };
export const esPerfilHistorias = () => /-randomhistorias$/.test(getSyncCode() || "");
const ms = (x) => (x ? Date.parse(x) || 0 : 0);
const pad = (n) => String(n).padStart(2, "0");
const isoDia = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const horaDe = (t) => { const d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const enMinuto = (t) => Math.round(t / 60000);
// (7-12) 20 min (antes 45): el anti-olvidos programa solo a los 30 min del hueco, así que el hueco tiene que seguir siendo
// suyo hasta entonces. Una subida de un Short tarda 1-3 min y publishAt solo necesita ser futuro.
const MARGEN = 20 * 60000;

export const ESTADOS = {
  propuesto: { txt: "Propuesto", color: "var(--text-3)" },
  pedido: { txt: "Esperando a un PC", color: "var(--gold)" },
  subiendo: { txt: "Subiendo", color: "var(--gold)" },
  programado: { txt: "Programado", color: "var(--green)" },
  publicado: { txt: "Publicado", color: "#60a5fa" },
  ya: { txt: "Subido a mano", color: "#60a5fa" },
  error: { txt: "Error", color: "var(--red)" },
  fuera: { txt: "Fuera del plan", color: "var(--text-3)" },
};
const FIJOS = new Set(["pedido", "subiendo", "programado", "publicado", "ya"]);

/** Los huecos del horario a partir de ahora (los primeros `dias` días), sin el de la recopilación (4-12). */
function huecos(horas, ahora, dias, recop = recopYt()) {
  const out = [], base = new Date(ahora); base.setHours(0, 0, 0, 0);
  for (let d = 0; d < dias; d++) {
    const dia = new Date(base); dia.setDate(base.getDate() + d);
    for (const h of horasDelDia(horas, dia, ahora)) {
      const [hh, mm] = h.split(":").map(Number);
      const t = new Date(dia); t.setHours(hh, mm, 0, 0);
      if (t.getTime() >= ahora + MARGEN && !esHuecoRecop(t.getTime(), recop)) out.push(t.getTime());
    }
  }
  return out;
}
/** (4-12) los huecos de la recopilación (uno por semana) a partir de ahora, en los primeros `dias` días */
function huecosRecop(recop, ahora, dias) {
  if (!recop) return [];
  const out = [], base = new Date(ahora); base.setHours(0, 0, 0, 0);
  const [hh, mm] = recop.hora.split(":").map(Number);
  for (let d = 0; d < dias; d++) {
    const t = new Date(base); t.setDate(base.getDate() + d);
    if (t.getDay() !== recop.dia) continue;
    t.setHours(hh, mm, 0, 0);
    if (t.getTime() >= ahora) out.push(t.getTime());
  }
  return out;
}

/** El plan: cada Short con su estado y su hora. Los que no tienen hora fija van, del más antiguo al más nuevo, al
 * siguiente hueco libre. Mismo resultado en todos los equipos con el mismo horario. */
export function planYt(filas, horas, ahora = Date.now(), recop = recopYt()) {
  const items = (filas || []).filter(f => !f.borrada).map(f => {
    const yt = f.yt || {};
    return { nombre: f.nombre, fila: f, yt, estado: yt.estado || "propuesto", cuando: ms(yt.cuando) || null, propuesto: false };
  });
  const ocupado = new Set();
  for (const i of items) {
    if (i.estado === "fuera" || i.estado === "ya" || !i.cuando) continue;
    // un propuesto con hora fija que ya pasó vuelve a buscar hueco
    if ((i.estado === "propuesto" || i.estado === "error") && i.cuando < ahora + MARGEN) { i.caducada = i.estado === "propuesto"; if (i.caducada) i.cuando = null; continue; }
    ocupado.add(enMinuto(i.cuando));
  }
  const sinHora = items.filter(i => i.estado === "propuesto" && !i.cuando).sort((a, b) => ms(a.fila.fecha) - ms(b.fila.fecha) || a.nombre.localeCompare(b.nombre));
  for (const i of items) i.cat = categoriaShort(i.fila);
  if (sinHora.length) {
    const libres = huecos(horas, ahora, Math.ceil(sinHora.length / Math.max(1, horas.length)) + 60, recop).filter(t => !ocupado.has(enMinuto(t)));
    // (5-12) ya no del más antiguo al más nuevo sin más: repartidos por categoría, sin repetir en el mismo día si se puede
    const fijos = items.filter(i => i.cuando && i.estado !== "fuera");
    for (const [i, t] of repartirPorCategoria(sinHora, libres, fijos, (t) => isoDia(new Date(t)), (i) => i.cat)) { i.cuando = t; i.propuesto = true; }
  }
  return items;
}
/** Huecos de las próximas `horasVista` horas sin nada programado de verdad (lo propuesto no cuenta). */
export function huecosLibres(items, horas, ahora = Date.now(), horasVista = 24) {
  const reales = new Set(items.filter(i => FIJOS.has(i.estado) && i.cuando).map(i => enMinuto(i.cuando)));
  // (22-12) tantos días como se pidan: con 3 fijos y esos 3 llenos, un pedido con la hora pasada se quedaba sin hueco para siempre
  return huecos(horas, ahora, Math.ceil(horasVista / 24) + 2).filter(t => t <= ahora + horasVista * 3600000 && !reales.has(enMinuto(t)));
}
const tituloDe = (i) => (i.yt.titulo || i.nombre).slice(0, 100);
// (4-12, Manu: «los Shorts no llevan descripción») solo la que se escriba a mano en su tarjeta
const descripcionDe = (i) => i.yt.descripcion != null && !/#shorts #historias #anime\s*$/.test(i.yt.descripcion) ? i.yt.descripcion : "";
const fechaLarga = (t) => new Date(t).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }) + " a las " + horaDe(t);

/* ------------------------------------------------------------------ la subida (en un PC que tiene el vídeo) */
const _propias = {};                 // nombre → dataUrl de una miniatura elegida a mano en este equipo
const _enCurso = new Map();          // nombre → { pct, paso }
const avisarProgreso = () => { try { window.dispatchEvent(new Event("rs-yt-progreso")); } catch (e) {} };
export const progresoYt = (nombre) => _enCurso.get(nombre) || null;

/* (22-12) LO QUE NO LLEGÓ A LA LISTA COMPARTIDA. ponerYtTerminada lo apunta en este equipo y luego lo manda; si justo ahí
 * se iba internet (con el vídeo ya en YouTube), los demás equipos y el móvil lo veían «Subiendo» para siempre. Se apunta
 * cuál falta y la vuelta de fondo lo reenvía, salvo que mientras tanto haya entrado un cambio más nuevo. */
const K_PEND = "rh_yt_pendientes";
const leerPend = () => { try { return JSON.parse(localStorage.getItem(K_PEND) || "{}") || {}; } catch (e) { return {}; } };
const guardarPend = (p) => { try { if (Object.keys(p).length) localStorage.setItem(K_PEND, JSON.stringify(p)); else localStorage.removeItem(K_PEND); } catch (e) {} };
const filaDe = (nombre) => terminadasEstado().filas.find(x => x.nombre === nombre) || null;
async function apuntarYt(nombre, cambios) {
  try {
    const r = await ponerYtTerminada(nombre, cambios);
    const p = leerPend(); if (p[nombre]) { delete p[nombre]; guardarPend(p); }
    return r;
  } catch (e) {
    const f = filaDe(nombre);
    if (f && f.yt && f.yt.cambio) { const p = leerPend(); p[nombre] = f.yt.cambio; guardarPend(p); }
    throw e;
  }
}
async function reenviarPendientes() {
  if (!Object.keys(leerPend()).length) return;
  await sincronizarTerminadas(true).catch(() => {});       // (primero lo nuevo de los demás: no pisar un cambio posterior)
  for (const [nombre, cambio] of Object.entries(leerPend())) {
    const f = filaDe(nombre);
    if (f && f.yt && f.yt.cambio === cambio) { try { await apuntarYt(nombre, {}); anotar("youtube", "«" + nombre + "»: su estado no había llegado a los demás equipos; enviado"); } catch (e) { return; } }
    else { const p = leerPend(); delete p[nombre]; guardarPend(p); }
  }
}
/** (22-12) Cómo está un vídeo en YouTube ahora mismo: su status, o null si ya no existe. Lanza si no se puede saber. */
async function estadoVideo(videoId) {
  const r = await fetch("https://www.googleapis.com/youtube/v3/videos?part=status&id=" + encodeURIComponent(videoId), { headers: ytAuthHeader() });
  if (!r.ok) throw new Error("YouTube no responde (" + r.status + "): inténtalo en un rato");
  const v = ((await r.json()).items || [])[0];
  return v ? v.status || {} : null;
}
const esPublico = (st) => !!st && (st.privacyStatus === "public" || st.privacyStatus === "unlisted");

async function esperarProcesado(videoId) {
  for (let k = 0; k < 40; k++) {                  // hasta ~10 min
    await new Promise(r => setTimeout(r, 15000));
    try {
      await ytEnsureToken();
      const r = await fetch("https://www.googleapis.com/youtube/v3/videos?part=processingDetails,status&id=" + encodeURIComponent(videoId), { headers: ytAuthHeader() });
      const it = r.ok ? ((await r.json()).items || [])[0] : null;
      const st = it && it.processingDetails && it.processingDetails.processingStatus;
      if (st === "succeeded") return true;
      if (st === "failed" || st === "terminated" || (it && it.status && it.status.uploadStatus === "rejected")) return false;
    } catch (e) {}
  }
  return null;                                     // no se sabe: se intenta igualmente
}
async function imagenMiniatura(nombre, arch, mini) {
  const sf = SF();
  if (mini === "propia" && _propias[nombre]) return sf.redesPortada({ dataUrl: _propias[nombre] });
  if (mini && typeof mini === "object" && mini.seg != null) return sf.redesPortada({ video: arch.sinInterfaz || arch.mp4, segundo: mini.seg });
  if (arch.png) return sf.redesPortada({ ruta: arch.png });
  return null;
}

/** Sube y programa un Short que está en este equipo. Lanza el error con un texto claro. */
export async function subirYt(nombre, datos) {
  const sf = SF();
  if (_enCurso.has(nombre)) throw new Error("Ya se está subiendo");
  if (!sf.ytUpload || !sf.rhYtArchivos) throw new Error("Esto solo se puede subir desde un PC");
  if (!ytIsConnected() || !(await ytEnsureToken())) throw new Error("Conecta YouTube (el canal de RandomHistorias) en este perfil: Configuración → Cuentas");
  // (4-12) nunca al canal equivocado: la conexión de este perfil tiene que ser la del canal RandomHistorias
  const canal = await ytGetChannelStats().catch(() => null);
  if (canal && canal.id && canal.id !== CANAL_HISTORIAS) throw new Error("Este perfil está conectado a «" + canal.title + "», no a RandomHistorias: vuelve a conectar YouTube y elige RandomHistorias");
  const cuando = Number(datos.cuando);
  // (22-12) si este Short ya tiene su vídeo en YouTube (salió «error» pero sigue allí), no se sube otro: se le pone la hora
  const fila = filaDe(nombre), previo = (fila && fila.yt) || {};
  // (27-12) «Subir la versión corregida»: se sube el vídeo nuevo a la misma hora y el anterior se queda en privado y sin hora (no se borra)
  const viejo = datos.sustituye && previo.videoId === datos.sustituye ? previo.videoId : null;
  if (datos.sustituye && !viejo) throw new Error("El vídeo programado ha cambiado mientras tanto: vuelve a abrirlo");
  if (viejo && esPublico(await estadoVideo(viejo))) { await apuntarYt(nombre, { estado: "publicado", error: null }); throw new Error("Ya está publicado en YouTube: no se puede cambiar el vídeo"); }
  if (previo.videoId && !viejo) {
    const st = await estadoVideo(previo.videoId);
    if (esPublico(st)) { await apuntarYt(nombre, { estado: "publicado", error: null }); return previo.videoId; }
    if (st && st.uploadStatus !== "rejected" && st.uploadStatus !== "failed") {
      if (!cuando || cuando < Date.now() + 15 * 60000) throw new Error("Elige una hora de al menos 15 minutos desde ahora");
      await ytUpdateSchedule(previo.videoId, new Date(cuando).toISOString());
      await apuntarYt(nombre, { estado: "programado", cuando: new Date(cuando).toISOString(), error: null, auto: datos.auto ? true : null }).catch(() => {});
      avisar("Short programado", "Ya estaba en YouTube: «" + (previo.titulo || nombre) + "» sale el " + fechaLarga(cuando), "yt-" + nombre);
      return previo.videoId;
    }
  }
  // (4-12) nunca dos veces: si ya está en el canal, no se sube. (22-12) mirando el canal AHORA (3-4 unidades de cuota): la
  // última lectura podía ser de ayer y no traer lo que acababa de subir otro equipo o una subida cortada
  { let videos = videosCanalYt();
    try { const l = await subidasCanalApi(); if (l.length) { videos = l; guardarVideosCanal(l); } } catch (e) {}
    if (viejo) videos = videos.filter(v => v.id !== viejo);
    // (planYt da por «subiendo» una subida cortada: aquí cuenta como sin subir)
    const it = fila && planYt([{ ...fila, yt: { ...previo, videoId: null, estado: previo.estado === "subiendo" ? "pedido" : previo.estado } }], horasYt());
    const ya = it && casarConCanal(it, videos).find(x => x.nivel !== "claves");
    if (ya && ya.nivel === "igual" && ya.video.privacyStatus === "private" && ya.video.publishAt) {
      // es la nuestra, de una subida que llegó pero no se pudo apuntar
      await apuntarYt(nombre, { estado: "programado", videoId: ya.video.id, cuando: ya.video.publishAt, error: null }).catch(() => {});
      return ya.video.id;
    }
    if (ya) throw new Error("Ya está en el canal como «" + ya.video.title + "»: márcalo con «Ya está subido»"); }
  if (!cuando || cuando < Date.now() + 15 * 60000) throw new Error("Elige una hora de al menos 15 minutos desde ahora");
  const arch = await sf.rhYtArchivos(nombre);
  if (!arch || !arch.aqui) throw new Error("El vídeo no está en este equipo");
  const titulo = String(datos.titulo || nombre).replace(/[<>]/g, "").trim().slice(0, 100) || nombre.slice(0, 100);
  const descripcion = String(datos.descripcion || "").replace(/[<>]/g, "").slice(0, 4900);
  // si la versión corregida no llega a subirse, la de antes sigue programada como estaba
  const devolver = { estado: previo.estado || null, cuando: previo.cuando || null, titulo: previo.titulo, descripcion: previo.descripcion, mini: previo.mini || null, error: null };
  _enCurso.set(nombre, { pct: 0, paso: "Subiendo" }); avisarProgreso();
  // (22-12) «Subiendo» es el aviso de que otro equipo no lo suba también: si no se puede dar, no se sube
  try { await ponerYtTerminada(nombre, { estado: "subiendo", cuando: new Date(cuando).toISOString(), titulo, descripcion, mini: datos.mini || null, error: null, auto: datos.auto ? true : null }); }
  catch (e) {
    _enCurso.delete(nombre); avisarProgreso();
    await apuntarYt(nombre, viejo ? devolver : { estado: previo.estado || null }).catch(() => {});
    throw new Error("No hay conexión con la lista compartida (" + String(e.message || e).slice(0, 80) + "): no lo subo para no duplicarlo");
  }
  const off = sf.onUploadProgress && sf.onUploadProgress(d => { _enCurso.set(nombre, { pct: d.pct, paso: "Subiendo" }); avisarProgreso(); });
  let videoId;
  try {
    const tok = ytGetTokens();
    const r = await sf.ytUpload({ filePath: arch.mp4, token: tok.access_token, meta: {
      snippet: { title: titulo, description: descripcion, categoryId: (() => { try { return localStorage.getItem("rds_yt_categoria") || "20"; } catch (e) { return "20"; } })() },
      status: { privacyStatus: "private", publishAt: new Date(cuando).toISOString(), selfDeclaredMadeForKids: false } } });
    if (!r || r.error || !r.videoId) throw new Error((r && r.error) || "YouTube no devolvió el vídeo");
    videoId = r.videoId;
  } catch (e) {
    if (off) off(); _enCurso.delete(nombre); avisarProgreso();
    const msg = String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
    await apuntarYt(nombre, viejo ? { ...devolver, aviso: "La versión corregida no se subió: " + msg.slice(0, 200) } : { estado: "error", error: msg.slice(0, 300) }).catch(() => {});
    avisar(viejo ? "No se pudo cambiar el vídeo (sigue el anterior)" : "No se pudo programar", "«" + titulo + "»: " + msg.slice(0, 160), "yt-" + nombre);
    throw new Error(msg);
  }
  if (off) off();
  await apuntarYt(nombre, { estado: "programado", videoId, subido: new Date().toISOString(), error: null }).catch(() => {});
  let avisoViejo = null;
  if (viejo) {
    try { await ytRetirar(viejo).catch(async () => { await new Promise(r => setTimeout(r, 20000)); await ytRetirar(viejo); }); await apuntarYt(nombre, { anteriores: [...(previo.anteriores || []), viejo] }).catch(() => {}); }
    catch (e) { avisoViejo = "la versión anterior sigue programada: quítale la hora en YouTube Studio (" + viejo + ")"; avisar("Hay dos versiones programadas", "«" + titulo + "»: " + avisoViejo, "yt-doble-" + nombre); }
    if (!avisoViejo) await ytUpdateVideoMeta(viejo, { title: ("[VERSIÓN ANTERIOR] " + titulo).slice(0, 100) }).catch(() => {});
  }
  // (7-12) el anti-olvidos lo dice distinto: así se sabe que se programó solo
  if (datos.auto) avisar("Programado solo (anti-olvidos)", "No se había programado: «" + titulo + "» sale el " + fechaLarga(cuando), "yt-" + nombre);
  else avisar("Short programado", "«" + titulo + "» sale el " + fechaLarga(cuando), "yt-" + nombre);
  // la miniatura, cuando YouTube termine de procesarlo (de fondo: la subida ya está hecha)
  _enCurso.set(nombre, { pct: 100, paso: "Poniendo la miniatura" }); avisarProgreso();
  (async () => {
    let aviso = avisoViejo;
    try {
      const img = await imagenMiniatura(nombre, arch, datos.mini);
      if (img && img.vista) {
        const proc = await esperarProcesado(videoId);
        if (proc === false) aviso = "YouTube no pudo procesar el vídeo";
        else {
          const blob = await (await fetch(img.vista)).blob();
          try { await ytSetThumbnail(videoId, blob); }
          catch (e) { await new Promise(r => setTimeout(r, 60000)); await ytSetThumbnail(videoId, blob); }
        }
      }
    } catch (e) { aviso = (avisoViejo ? avisoViejo + " · " : "") + "miniatura: " + (e.message || e); }
    _enCurso.delete(nombre); avisarProgreso();
    await apuntarYt(nombre, { aviso }).catch(() => {});
    if (aviso) avisar("Programado, pero falta algo", "«" + titulo + "»: " + aviso, "yt-mini-" + nombre);
  })();
  return videoId;
}

/** Cambiar en YouTube la hora o el texto de un Short ya programado (desde un PC con el permiso). */
export async function cambiarProgramado(i, cambios) {
  if (!ytIsConnected() || !(await ytEnsureToken())) throw new Error("Conecta YouTube en este perfil para cambiarlo");
  if (cambios.cuando && enMinuto(cambios.cuando) !== enMinuto(i.cuando)) {
    if (cambios.cuando < Date.now() + 15 * 60000) throw new Error("Elige una hora de al menos 15 minutos desde ahora");
    // (22-12) cambiar la hora lo pone en privado: si ya salió (aquí aún decía «Programado»), se apunta y no se toca
    if (esPublico(await estadoVideo(i.yt.videoId))) { await apuntarYt(i.nombre, { estado: "publicado", error: null }).catch(() => {}); throw new Error("Ya está publicado en YouTube: no se le cambia la hora"); }
    await ytUpdateSchedule(i.yt.videoId, new Date(cambios.cuando).toISOString());
  }
  if ((cambios.titulo != null && cambios.titulo !== tituloDe(i)) || (cambios.descripcion != null && cambios.descripcion !== i.yt.descripcion))
    await ytUpdateVideoMeta(i.yt.videoId, { title: cambios.titulo, description: cambios.descripcion });
  await ponerYtTerminada(i.nombre, { cuando: new Date(cambios.cuando || i.cuando).toISOString(), titulo: cambios.titulo, descripcion: cambios.descripcion });
}

/* ------------------------------------------------------------------ (4-12) la recopilación del domingo
 * Manu: «me debe dejar seleccionar las recopilaciones que ya están hechas … copiar literalmente los datos de la
 * recopilación anteriormente subida y modificar la descripción, el título y la miniatura». Título: el de la anterior con
 * el número de esta (la 04 → «#4»). Descripción: la de la recopilación (descripcion.txt, la que se hace al montarla).
 * Miniatura: la suya. Lo demás se copia de la última del canal: categoría, etiquetas, idiomas, audiencia, licencia,
 * insertar, estadísticas, contenido alterado y las listas de reproducción en las que esté. */
const K_RECOPS = "rh_yt_recops";
const TITULO_RECOP = "Me mudé a ESTOS PUEBLOS con REGLAS IMPOSIBLES 😱 | Historias Animadas de Roblox";
const esRecopCanal = (t) => /historias animadas de roblox/i.test(String(t || ""));
export const tituloRecop = (n, anterior) => ((esRecopCanal(anterior) ? String(anterior).replace(/\s*#\d+\s*$/, "") : TITULO_RECOP) + " #" + n).slice(0, 100);
const urlLargo = (id) => "https://www.youtube.com/watch?v=" + id;
function guardarRecops(lista) {
  try { localStorage.setItem(K_RECOPS, JSON.stringify((lista || []).filter(r => (r.hecho && r.hecho.montaje) || r.youtube).map(r => ({ nn: r.numero, montada: !!(r.hecho && r.hecho.montaje), yt: r.youtube || null })))); } catch (e) {}
}
/** las recopilaciones que hay en el canal (de la última lectura; si no hay ninguna, se lee), la más nueva primero */
async function recopsCanal() {
  let vs = videosCanalYt();
  if (!vs.some(v => esRecopCanal(v.title)) && ytIsConnected()) vs = await subidasCanalApi().catch(() => vs);
  return vs.filter(v => esRecopCanal(v.title)).sort((a, b) => ms(b.publishAt || b.publishedAt) - ms(a.publishAt || a.publishedAt));
}
const tituloAnteriorCache = () => { const l = videosCanalYt().filter(v => esRecopCanal(v.title)).sort((a, b) => ms(b.publishAt || b.publishedAt) - ms(a.publishAt || a.publishedAt)); return l[0] ? l[0].title : null; };
async function listasDe(videoId) {
  const out = []; let page = "";
  for (let k = 0; k < 6; k++) {
    const q = new URLSearchParams({ part: "id,snippet", mine: "true", maxResults: "50" }); if (page) q.set("pageToken", page);
    const r = await fetch("https://www.googleapis.com/youtube/v3/playlists?" + q, { headers: ytAuthHeader() });
    if (!r.ok) throw new Error("listas " + r.status);
    const d = await r.json();
    for (const pl of d.items || []) {
      const r2 = await fetch("https://www.googleapis.com/youtube/v3/playlistItems?" + new URLSearchParams({ part: "id", playlistId: pl.id, videoId, maxResults: "1" }), { headers: ytAuthHeader() });
      if (r2.ok && ((await r2.json()).items || []).length) out.push({ id: pl.id, title: (pl.snippet && pl.snippet.title) || pl.id });
    }
    page = d.nextPageToken || ""; if (!page) break;
  }
  return out;
}
export async function subirRecopYt(nn, datos) {
  const sf = SF(), clave = "recop:" + nn;
  if (_enCurso.has(clave)) throw new Error("Ya se está subiendo");
  if (!sf.ytUpload || !sf.recopSubida) throw new Error("La recopilación se sube desde el PC que la tiene");
  if (!ytIsConnected() || !(await ytEnsureToken())) throw new Error("Conecta YouTube (el canal de RandomHistorias) en este perfil");
  const canal = await ytGetChannelStats().catch(() => null);
  if (canal && canal.id && canal.id !== CANAL_HISTORIAS) throw new Error("Este perfil está conectado a «" + canal.title + "», no a RandomHistorias: vuelve a conectar YouTube y elige RandomHistorias");
  const cuando = Number(datos.cuando);
  if (!cuando || cuando < Date.now() + MARGEN) throw new Error("Elige una hora de al menos " + MARGEN / 60000 + " minutos desde ahora (la subida es larga)");
  const s = await sf.recopSubida(nn);
  if (!s || !s.ok) throw new Error((s && s.error) || "No encuentro la recopilación");
  if (s.youtube && s.youtube.videoId) throw new Error("Esta recopilación ya está programada en YouTube");
  const enCanal = await recopsCanal();
  const repe = enCanal.find(v => new RegExp("#" + s.numero + "\\s*$").test(v.title));
  if (repe) throw new Error("Ya hay en el canal una recopilación #" + s.numero + ": «" + repe.title + "»");
  // la anterior, con todos sus datos
  let prev = null;
  if (enCanal[0]) {
    const r = await fetch("https://www.googleapis.com/youtube/v3/videos?part=snippet,status&id=" + enCanal[0].id, { headers: ytAuthHeader() });
    if (r.ok) prev = ((await r.json()).items || [])[0] || null;
  }
  const ps = (prev && prev.snippet) || {}, pst = (prev && prev.status) || {};
  const titulo = String(datos.titulo || tituloRecop(s.numero, ps.title)).replace(/[<>]/g, "").trim().slice(0, 100);
  const descripcion = String(datos.descripcion != null ? datos.descripcion : s.descripcion).replace(/[<>]/g, "").slice(0, 4900);
  const snippet = { title: titulo, description: descripcion, categoryId: ps.categoryId || "20" };
  if (ps.tags && ps.tags.length) snippet.tags = ps.tags;
  if (ps.defaultLanguage) snippet.defaultLanguage = ps.defaultLanguage;
  if (ps.defaultAudioLanguage) snippet.defaultAudioLanguage = ps.defaultAudioLanguage;
  const status = { privacyStatus: "private", publishAt: new Date(cuando).toISOString(), selfDeclaredMadeForKids: !!(pst.selfDeclaredMadeForKids != null ? pst.selfDeclaredMadeForKids : pst.madeForKids) };
  for (const k of ["license", "embeddable", "publicStatsViewable", "containsSyntheticMedia"]) if (pst[k] != null) status[k] = pst[k];
  _enCurso.set(clave, { pct: 0, paso: "Subiendo" }); avisarProgreso();
  const off = sf.onUploadProgress && sf.onUploadProgress(d => { _enCurso.set(clave, { pct: d.pct, paso: "Subiendo" }); avisarProgreso(); });
  let videoId;
  try {
    const r = await sf.ytUpload({ filePath: s.video, token: ytGetTokens().access_token, meta: { snippet, status } });
    if (!r || r.error || !r.videoId) throw new Error((r && r.error) || "YouTube no devolvió el vídeo");
    videoId = r.videoId;
  } catch (e) {
    if (off) off(); _enCurso.delete(clave); avisarProgreso();
    const msg = String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
    avisar("No se pudo programar la recopilación", "Recopilación " + nn + ": " + msg.slice(0, 160), "yt-recop-" + nn);
    throw new Error(msg);
  }
  if (off) off();
  await sf.recopYt(nn, { videoId, cuando: new Date(cuando).toISOString(), titulo, estado: "programada", copiadaDe: prev ? prev.id : null, subida: new Date().toISOString() }).catch(() => {});
  try { window.dispatchEvent(new Event("rs-recops")); } catch (e) {}
  avisar("Recopilación programada", "«" + titulo + "» sale el " + fechaLarga(cuando), "yt-recop-" + nn);
  // de fondo: la miniatura y las listas de la anterior
  _enCurso.set(clave, { pct: 100, paso: "Miniatura y listas" }); avisarProgreso();
  (async () => {
    const faltas = [];
    const mini = datos.miniatura || s.miniatura;
    if (mini) {
      try {
        const blob = await (await fetch(mini)).blob();
        try { await ytSetThumbnail(videoId, blob); }
        catch (e) { const pr = await esperarProcesado(videoId); if (pr === false) throw new Error("YouTube no pudo procesar el vídeo"); await ytSetThumbnail(videoId, blob); }
      } catch (e) { faltas.push("miniatura: " + (e.message || e)); }
    } else faltas.push("no hay miniatura en la carpeta");
    if (prev) {
      try {
        for (const l of await listasDe(prev.id)) {
          const r = await fetch("https://www.googleapis.com/youtube/v3/playlistItems?part=snippet", { method: "POST", headers: { ...ytAuthHeader(), "Content-Type": "application/json" },
            body: JSON.stringify({ snippet: { playlistId: l.id, resourceId: { kind: "youtube#video", videoId } } }) });
          if (!r.ok) faltas.push("lista «" + l.title + "»");
        }
      } catch (e) { faltas.push("listas: " + (e.message || e)); }
    }
    _enCurso.delete(clave); avisarProgreso();
    await sf.recopYt(nn, { aviso: faltas.length ? faltas.join("; ").slice(0, 300) : null }).catch(() => {});
    try { window.dispatchEvent(new Event("rs-recops")); } catch (e) {}
    if (faltas.length) avisar("Recopilación programada, pero falta algo", faltas.join("; ").slice(0, 160), "yt-recop-mini-" + nn);
  })();
  return videoId;
}
/** las recopilaciones para el calendario: en el PC que las tiene, las suyas (con miniatura); si no, las que publica ese PC */
function useRecops(equipos) {
  const [lista, setLista] = useState(null);
  useEffect(() => {
    const sf = SF();
    if (!sf.recopLista) return;
    let vivo = true;
    const cargar = () => sf.recopLista().then(r => { if (vivo && r && r.ok) { setLista(r.recopilaciones || []); guardarRecops(r.recopilaciones); } }).catch(() => {});
    cargar(); window.addEventListener("rs-recops", cargar);
    return () => { vivo = false; window.removeEventListener("rs-recops", cargar); };
  }, []);
  return useMemo(() => {
    const propias = (lista || []).filter(r => (r.hecho && r.hecho.montaje) || r.youtube);
    if (propias.length) return { aqui: true, lista: propias.map(r => ({ nn: r.numero, montada: !!(r.hecho && r.hecho.montaje), yt: r.youtube || null, miniatura: r.miniatura || null, total: r.total || 0, n: (r.historias || []).length })) };
    const de = (equipos || []).map(e => e.datos && e.datos.ytHistorias && e.datos.ytHistorias.recops).filter(x => Array.isArray(x) && x.length).sort((a, b) => b.length - a.length)[0] || [];
    return { aqui: false, lista: de.map(r => ({ nn: r.nn, montada: !!r.montada, yt: r.yt || null, miniatura: null, total: 0, n: 0 })) };
  }, [lista, equipos]);
}
const recopCuando = (r) => (r.yt && r.yt.cuando ? ms(r.yt.cuando) : 0);
const recopSalio = (r) => recopCuando(r) && recopCuando(r) <= Date.now();
const libresRecop = (recops) => recops.lista.filter(r => r.montada && !(r.yt && r.yt.videoId)).sort((a, b) => a.nn.localeCompare(b.nn));

/* ------------------------------------------------------------------ reconocer los Shorts que ya están en YouTube
 * (4-12, Manu: «que se vea cuáles están ya subidos y que no me los vuelva a proponer»). Se cotejan TODOS los vídeos del
 * canal (con el permiso de YouTube: la lista de subidas entera, 1 unidad por cada 50) o, sin permiso, el RSS público
 * (los 15 últimos, para el día a día). El título se compara normalizado (sin emojis, signos, mayúsculas ni acentos) y,
 * si no es igual, por su «núcleo» sin «AQUÍ» / «EN ESTE PUEBLO» (él retitula: «EN ESTE PUEBLO TODOS…» → «AQUÍ TODOS…»)
 * o por palabras en común; si hay varios candidatos, gana el subido más cerca después de hacerse el Short. */
const textoNormal = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
const nucleo = (t) => textoNormal(t).replace(/^(en este pueblo|en esta ciudad|en este lugar|en este mundo|aqui|aca)\s+/, "");
/* (4-12, 2.ª vuelta) las palabras que cuentan: sin «AQUÍ», «EN ESTE PUEBLO», «NADIE PUEDE», «SI», «CADA VEZ QUE»…
 * («AQUÍ CADA VEZ QUE TE RÍES CUMPLES UN AÑO» y «AQUÍ SI TE RÍES CUMPLES UN AÑO» se quedan en «ries cumples ano») */
const VACIAS = new Set("aqui aca en este esta estos estas ese esa pueblo ciudad lugar mundo nadie puede pueden puedes si cada vez veces que te tu tus de del la las el los lo le les un una unos unas al a y o u se con por para su sus todos todo toda todas hay es son mi me mis nos muy mas ya".split(" "));
const claves = (t) => new Set(textoNormal(t).split(" ").filter(w => w && !VACIAS.has(w)));
const parecido = (a, b) => { const A = claves(a), B = claves(b); let c = 0; A.forEach(x => B.has(x) && c++); return { j: c / Math.max(1, new Set([...A, ...B]).size), dentro: c === Math.min(A.size, B.size) && Math.min(A.size, B.size) >= 2 }; };
export const urlVideo = (id) => "https://www.youtube.com/shorts/" + id;
export const miniVideo = (id) => "https://i.ytimg.com/vi/" + id + "/mqdefault.jpg";
export const subidoYt = (yt) => !!(yt && yt.videoId && (yt.estado === "publicado" || yt.estado === "ya" || yt.estado === "programado"));
const casa = (nivel, t, v) => nivel === "igual" ? textoNormal(t) === textoNormal(v.title) : nivel === "nucleo" ? nucleo(t) === nucleo(v.title)
  : (() => { const p = parecido(t, v.title); return p.j >= 0.75 || (p.dentro && p.j >= 0.5); })();
/** Empareja Shorts sin vídeo con vídeos del canal. Devuelve [{ item, video, nivel }]. Un vídeo subido ANTES de hacerse el
 * Short (más de un día) no vale; entre varios, el subido más cerca después. */
export function casarConCanal(items, videos) {
  const usados = new Set(items.map(i => i.yt.videoId).filter(Boolean));
  const libres = (videos || []).filter(v => v.id && !usados.has(v.id));
  const pend = items.filter(i => !i.yt.videoId && (i.estado === "propuesto" || i.estado === "error" || i.estado === "fuera" || i.estado === "ya" || i.estado === "pedido"));
  const out = [];
  for (const nivel of ["igual", "nucleo", "claves"]) {
    for (const i of pend) {
      if (out.some(x => x.item === i)) continue;
      const f = ms(i.fila.fecha), ts = [tituloDe(i), i.nombre];
      const cands = libres.filter(v => !out.some(x => x.video === v) && ts.some(t => casa(nivel, t, v))
        && (!f || !ms(v.publishAt || v.publishedAt) || ms(v.publishAt || v.publishedAt) >= f - 86400000));
      if (!cands.length) continue;
      cands.sort((a, b) => Math.abs((ms(a.publishAt || a.publishedAt) || f) - f) - Math.abs((ms(b.publishAt || b.publishedAt) || f) - f));
      out.push({ item: i, video: cands[0], nivel });
    }
  }
  return out;
}
/* La lista del canal que se leyó la última vez (en este PC): para «Ya está subido → elegir vídeo» y para no subir dos veces */
const K_VIDEOS = "rh_yt_canal_videos";
export const videosCanalYt = () => { try { const l = JSON.parse(localStorage.getItem(K_VIDEOS) || "[]"); return Array.isArray(l) ? l : []; } catch (e) { return []; } };
/** Todos los vídeos de la lista de subidas de RandomHistorias (UU…), paginada. Vale con el permiso de cualquier canal: los
 * públicos se ven siempre; los privados y programados, solo si el permiso es del propio canal. */
async function subidasCanalApi() {
  const lista = "UU" + CANAL_HISTORIAS.slice(2), out = [];
  let page = "";
  for (let k = 0; k < 40; k++) {
    const q = new URLSearchParams({ part: "snippet,contentDetails,status", playlistId: lista, maxResults: "50" });
    if (page) q.set("pageToken", page);
    const r = await fetch("https://www.googleapis.com/youtube/v3/playlistItems?" + q, { headers: ytAuthHeader() });
    if (!r.ok) throw new Error("lista de subidas " + r.status);
    const d = await r.json();
    for (const it of d.items || []) {
      const id = it.contentDetails && it.contentDetails.videoId;
      if (id) out.push({ id, title: (it.snippet && it.snippet.title) || "", publishedAt: (it.contentDetails && it.contentDetails.videoPublishedAt) || null, privacyStatus: (it.status && it.status.privacyStatus) || "public" });
    }
    page = d.nextPageToken || "";
    if (!page) break;
  }
  // los programados (privados con hora): su hora de salida
  const priv = out.filter(v => v.privacyStatus === "private").map(v => v.id);
  for (let k = 0; k < priv.length; k += 50) {
    try {
      const r = await fetch("https://www.googleapis.com/youtube/v3/videos?part=status&id=" + priv.slice(k, k + 50).join(","), { headers: ytAuthHeader() });
      if (r.ok) for (const v of (await r.json()).items || []) { const x = out.find(y => y.id === v.id); if (x && v.status && v.status.publishAt) x.publishAt = v.status.publishAt; }
    } catch (e) {}
  }
  return out;
}
const guardarVideosCanal = (videos) => { try { localStorage.setItem(K_VIDEOS, JSON.stringify(videos.map(v => ({ id: v.id, title: String(v.title || "").slice(0, 120), publishedAt: v.publishAt || v.publishedAt || null })))); } catch (e) {} };
let _detectando = null;
/** Mira el canal y apunta como subidos los que encuentre. forzar = al abrir RandomHistorias (como mucho cada hora);
 * si no, una vez al día. Solo en un PC (el móvil lo ve en la lista compartida).
 * Fuentes, de mejor a peor: la API con el permiso de YouTube (todo, con fechas) → la lista pública de la web (todos los
 * públicos, sin fechas) → el RSS (los 15 últimos). Con solo el RSS la lectura queda «sin comprobar» (lectura.completo false). */
export function detectarSubidos(forzar) {
  if (_detectando) return _detectando;
  const sf = SF();
  if (!sf.terminadasLocales || !esPerfilHistorias() || !navigator.onLine) return Promise.resolve(0);
  const fondo = leerFondo(), espera = forzar === "ya" ? 0 : forzar ? 3600000 : 20 * 3600000;
  if (Date.now() - (fondo.canal || 0) < espera) return Promise.resolve(0);
  _detectando = (async () => {
    fondo.canal = Date.now(); guardarFondo(fondo);
    await sincronizarTerminadas().catch(() => {});
    let videos = [], fuente = "", completo = false, conectado = null, fallo = "";
    if (ytIsConnected() && await ytEnsureToken().catch(() => false)) {
      try { const c = await ytGetChannelStats(); if (c) conectado = { id: c.id || null, title: c.title || "" }; } catch (e) {}
      try { videos = await subidasCanalApi(); fuente = "api"; completo = true; } catch (e) { fallo = e.message || String(e); }
    }
    if (sf.rhYtCanalPublico) {
      const r = await sf.rhYtCanalPublico(CANAL_HISTORIAS).catch(() => null);
      if (r && r.ok && r.videos.length) {
        if (!videos.length) { videos = r.videos.map(v => ({ ...v, privacyStatus: "public" })); fuente = "web"; completo = !!r.completo; }
        else for (const v of r.videos) if (!videos.some(x => x.id === v.id)) videos.push({ ...v, privacyStatus: "public" });   // (por si la API se deja alguno)
      } else if (r && !r.ok) fallo = fallo || r.error;
    }
    if (sf.rhYtRss) {
      const r = await sf.rhYtRss(CANAL_HISTORIAS).catch(() => null);
      if (r && r.ok) for (const v of r.videos) {
        const x = videos.find(y => y.id === v.id);
        if (x) { if (!x.publishedAt) x.publishedAt = v.publishedAt; }
        else { videos.push({ ...v, privacyStatus: "public" }); if (!fuente) fuente = "rss"; }
      }
    }
    const lectura = { fuente: fuente || "nada", completo, n: videos.length, cuando: new Date().toISOString(), conectado, fallo: fallo ? String(fallo).slice(0, 160) : null };
    const f2 = leerFondo(); f2.lectura = lectura; guardarFondo(f2);
    try { window.dispatchEvent(new Event("rs-yt-horario")); } catch (e) {}
    if (!videos.length) { anotar("youtube", "no pude leer el canal" + (fallo ? ": " + fallo : "")); return 0; }
    guardarVideosCanal(videos);
    const items = planYt(terminadasEstado().filas, horasYt());
    let n = 0;
    for (const { item, video, nivel } of casarConCanal(items, videos)) {
      const pub = video.privacyStatus === "public" || video.privacyStatus === "unlisted";
      try {
        await ponerYtTerminada(item.nombre, { estado: pub ? "publicado" : (video.publishAt ? "programado" : "ya"), videoId: video.id, cuando: video.publishAt || video.publishedAt || item.yt.cuando || null,
          tituloYt: String(video.title || "").slice(0, 120), detectado: true, casado: nivel, error: null });
        n++;
      } catch (e) {}
    }
    // (22-12) los programados que ya se ven en el canal pasan a «Publicado» (también sin permiso de YouTube)
    const publicos = new Set(videos.filter(v => esPublico(v)).map(v => v.id));
    for (const i of items) if (i.estado === "programado" && publicos.has(i.yt.videoId)) await apuntarYt(i.nombre, { estado: "publicado", error: null }).catch(() => {});
    anotar("youtube", "canal leído (" + lectura.fuente + (completo ? ", entero" : ", incompleto") + ", " + videos.length + " vídeos" + (conectado ? ", permiso de «" + conectado.title + "»" : ", sin permiso") + "): " + n + " Shorts reconocidos");
    return n;
  })().finally(() => { _detectando = null; });
  return _detectando;
}
export const CANAL_HISTORIAS = "UCt7hr6bzAxETC8y961WmH4g";
/** Ya público en YouTube (lo que puede entrar en una recopilación): publicado, marcado a mano o programado cuya hora pasó. */
export const publicadoYt = (yt, ahora = Date.now()) => !!(yt && yt.videoId && (yt.estado === "publicado" || yt.estado === "ya" || (yt.estado === "programado" && ms(yt.cuando) && ms(yt.cuando) <= ahora)));
/** Las historias libres de recopilación (recop-lista → disponibles, en orden de creación) con su estado en YouTube. */
export function conEstadoYt(disponibles, filas) {
  const por = new Map();
  Object.values(filas || {}).forEach(f => { if (f && !f.borrada) por.set(textoNormal(f.nombre), f); });
  return (disponibles || []).map(h => { const f = por.get(textoNormal(h.titulo)) || null, yt = (f && f.yt) || null; return { ...h, yt, subido: publicadoYt(yt) }; });
}
/** (4-12) aviso cuando ya hay bastantes Shorts subidos y libres para la siguiente recopilación (uno por número). */
async function avisoRecopilacion(fondo) {
  const sf = SF();
  if (!sf.recopLista || Date.now() - (fondo.recopMirada || 0) < 6 * 3600000) return;
  fondo.recopMirada = Date.now(); guardarFondo(fondo);
  const r = await sf.recopLista();
  if (!r || !r.ok) return;
  const listos = conEstadoYt(r.disponibles, terminadasEstado().filas).filter(h => h.subido).length, por = r.porGrupo || 15;
  if (listos < por) return;
  const hechas = (r.recopilaciones || []).map(x => parseInt(x.numero, 10)).filter(n => n > 0);
  const nn = String((hechas.length ? Math.max(...hechas) : 0) + 1).padStart(2, "0");
  if (fondo.recopAvisada === nn) return;
  fondo.recopAvisada = nn; guardarFondo(fondo);
  avisar("Recopilación " + nn + " lista", "Ya hay " + listos + " Shorts subidos sin recopilación: crea la " + nn + " y móntala", "recop-lista-" + nn);
}

/* ------------------------------------------------------------------ de fondo (en los PC con el perfil RandomHistorias) */
const K_FONDO = "rh_yt_fondo";
const leerFondo = () => { try { return JSON.parse(localStorage.getItem(K_FONDO) || "{}"); } catch (e) { return {}; } };
const guardarFondo = (x) => { try { localStorage.setItem(K_FONDO, JSON.stringify(x)); } catch (e) {} };
const normal = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");
let _fondo = null, _origen = null, _origenCuando = 0, _vuelta = false;

/* (7-12, Manu: «que me avisen una hora antes y, si media hora antes no está programado, que se autoprograme solo… como el
 * ordenador siempre va a estar encendido, que lo haga desde ahí») ANTI-OLVIDOS. Lo hace cualquier PC con el perfil
 * RandomHistorias abierto:
 *  - 60 min antes de su hueco, un Short propuesto (sin programar) avisa al móvil. Cada PC lo avisa una vez, y todos con
 *    la misma etiqueta, así que en el móvil sale un solo aviso.
 *  - 30 min antes, si sigue sin programar, se programa solo para esa hora con su título y su miniatura. Primero lo
 *    intenta el portátil (el que tiene los vídeos); los demás esperan 4 min, miran la lista otra vez y, si sigue
 *    propuesto, lo bajan de Drive si no lo tienen y lo suben ellos.
 *  - A menos de 20 min (MARGEN), planYt lo pasa al siguiente hueco libre: así se recolocan solos en otros días los que
 *    no se pudieron programar.
 * Un intento cada 4 min como mucho por Short y hueco. Si la subida falla, queda en «error» con su aviso y no se
 * reintenta solo. */
const OTROS_ESPERAN = 4 * 60000;
const _deOtro = new Map();   // (22-12) pedidos cuyo vídeo está en otro equipo: hasta cuándo no se vuelven a mirar aquí
async function antiOlvidos(items, ahora, fondo) {
  if (!autoYt()) return false;
  const marcas = fondo.auto && typeof fondo.auto === "object" ? fondo.auto : {};
  for (const k of Object.keys(marcas)) if (!marcas[k] || !(marcas[k].cuando > ahora)) delete marcas[k];
  fondo.auto = marcas;
  const sinProgramar = items.filter(i => i.estado === "propuesto" && i.cuando && i.cuando - ahora > MARGEN && !_enCurso.has(i.nombre)).sort((a, b) => a.cuando - b.cuando);
  // 1) el aviso de una hora antes
  for (const i of sinProgramar) {
    if (i.cuando - ahora > AVISO_ANTES || i.cuando - ahora <= AUTO_ANTES) continue;
    const m = marcas[i.nombre] || {};
    if (m.avisado === i.cuando) continue;
    marcas[i.nombre] = { ...m, cuando: i.cuando, avisado: i.cuando }; guardarFondo(fondo);
    avisar("Short sin programar", "«" + tituloDe(i) + "» sale a las " + horaDe(i.cuando) + " y no está programado. Si no lo programas, se programa solo a las " + horaDe(i.cuando - AUTO_ANTES) + ".", "yt-olvido-" + i.nombre);
  }
  // 2) media hora antes: se programa solo
  const espera = _origen ? 0 : OTROS_ESPERAN;
  let i = sinProgramar.find(x => x.cuando - ahora <= AUTO_ANTES - espera && !((marcas[x.nombre] || {}).cuando === x.cuando && ahora - ((marcas[x.nombre] || {}).t || 0) < 4 * 60000));
  if (!i) return false;
  marcas[i.nombre] = { ...(marcas[i.nombre] || {}), cuando: i.cuando, t: ahora }; guardarFondo(fondo);
  if (!_origen) {
    // ¿lo programó ya el portátil (o él, desde el móvil)? se mira la lista al momento
    await sincronizarTerminadas(true).catch(() => {});
    const otra = planYt(terminadasEstado().filas, horasYt(), Date.now()).find(x => x.nombre === i.nombre);
    if (!otra || otra.estado !== "propuesto" || otra.cuando !== i.cuando) return false;
    i = otra;
  }
  const quien = _origen ? "el portátil" : "este equipo";
  const fallo = (msg) => {
    anotar("youtube", "anti-olvidos: no pude programar «" + i.nombre + "»: " + msg);
    if ((marcas[i.nombre] || {}).fallo !== i.cuando) { marcas[i.nombre] = { ...(marcas[i.nombre] || {}), fallo: i.cuando }; guardarFondo(fondo); avisar("No se pudo programar solo", "«" + tituloDe(i) + "» (" + horaDe(i.cuando) + "): " + msg + ". Prográmalo tú o pasará al siguiente hueco.", "yt-olvido-" + i.nombre); }
  };
  if (!ytIsConnected()) { fallo("YouTube no está conectado en " + quien + " (perfil RandomHistorias → Configuración → Cuentas)"); return false; }
  anotar("youtube", "anti-olvidos: «" + i.nombre + "» no estaba programado y sale a las " + horaDe(i.cuando) + "; lo programo solo");
  try {
    const arch = await SF().rhYtArchivos(i.nombre).catch(() => null);
    if (!arch || !arch.aqui) {
      const b = await bajarTerminada(i.nombre).catch(e => ({ ok: false, error: e.message || String(e) }));
      if (!b || !b.ok) { fallo("el vídeo no está en " + quien + " y no se pudo bajar de Drive (" + ((b && b.error) || "?") + ")"); return true; }
    }
    await subirYt(i.nombre, { cuando: i.cuando, titulo: tituloDe(i), descripcion: descripcionDe(i), mini: i.yt.mini, auto: true });
  } catch (e) {
    fallo(String(e.message || e));
    // (22-12) si ya está en el canal, fuera de los propuestos: ocupaba un hueco tras otro sin subirse nunca
    if (/ya está en el canal/i.test(e.message || "")) await apuntarYt(i.nombre, { estado: "error", error: String(e.message).slice(0, 300) }).catch(() => {});
  }
  return true;
}

async function vueltaFondo() {
  if (_vuelta || !esPerfilHistorias() || !navigator.onLine) return;
  const sf = SF();
  if (!sf.terminadasLocales || !sf.rhYtArchivos) return;
  _vuelta = true;
  try {
    if (_origen === null || Date.now() - _origenCuando > 3600000) {
      const l = await sf.terminadasLocales().catch(() => null);
      _origen = !!(l && l.origen); _origenCuando = Date.now();
    }
    await reenviarPendientes();
    const est = terminadasEstado(), horas = horasYt(), ahora = Date.now();
    const items = planYt(est.filas, horas, ahora);
    const fondo = leerFondo();
    // 0) (7-12) ANTI-OLVIDOS, en CUALQUIER PC con el perfil (él: «el ordenador siempre va a estar encendido»)
    if (await antiOlvidos(items, ahora, fondo)) return;
    // (22-12) los pedidos del móvil, las subidas cortadas y «¿ya salió?» los hace cualquier PC con el perfil (primero el
    // portátil): solo los miraba el portátil y, sin ese perfil abierto en él, nadie: del 18 al 21-12 había 9 Shorts ya
    // públicos que seguían «Programado», y un «Programar» desde el móvil no se habría subido nunca
    // 1) lo pedido desde el móvil u otro equipo: de uno en uno. Uno que no se puede subir pasa a «Error» con su motivo:
    // antes se quedaba el primero, se repetía cada 90 s y no dejaba pasar a los demás ni a lo de abajo
    let pedido = items.find(i => i.estado === "pedido" && !_enCurso.has(i.nombre) && !(_deOtro.get(i.nombre) > ahora) && (_origen || ahora - ms(i.yt.cambio) > OTROS_ESPERAN));
    if (pedido && ytIsConnected()) {
      if (!_origen) {
        await sincronizarTerminadas(true).catch(() => {});
        pedido = planYt(terminadasEstado().filas, horas, Date.now()).find(x => x.nombre === pedido.nombre && x.estado === "pedido");
        if (!pedido) return;
      }
      const cuando = pedido.cuando && pedido.cuando > ahora + 15 * 60000 ? pedido.cuando : (huecosLibres(items, horas, ahora, 24 * 30)[0] || null);
      try {
        const arch = await sf.rhYtArchivos(pedido.nombre).catch(() => null);
        if (!arch || !arch.aqui) {
          // (22-12) ni aquí ni en Drive: es de otro equipo. Se le deja (antes el Ordenador lo daba por fallido a los 4 min y el
          // portátil, que tenía el vídeo, ya no lo subía); si faltan menos de 3 h y sigue así, entonces sí sale el error
          const fila = filaDe(pedido.nombre);
          if (!(fila && fila.drive) && cuando && cuando - ahora > 3 * 3600000) { _deOtro.set(pedido.nombre, ahora + 15 * 60000); return; }
          const b = await bajarTerminada(pedido.nombre).catch(e => ({ ok: false, error: e.message || String(e) }));
          if (!b || !b.ok) throw new Error("El vídeo no está en este equipo y no se pudo bajar de Drive (" + ((b && b.error) || "?") + ")");
        }
        await subirYt(pedido.nombre, { cuando, titulo: tituloDe(pedido), descripcion: descripcionDe(pedido), mini: pedido.yt.mini });
      } catch (e) {
        const msg = String(e.message || e);
        anotar("youtube", "no pude programar «" + pedido.nombre + "»: " + msg);
        // (si falló la propia subida, subirYt ya lo dejó en «Error» y avisó; sin conexión, sigue pedido y se reintenta)
        const f = filaDe(pedido.nombre);
        if (f && f.yt && f.yt.estado === "pedido" && navigator.onLine && !/no hay conexión|no responde|failed to fetch/i.test(msg)) {
          await apuntarYt(pedido.nombre, { estado: "error", error: msg.slice(0, 300) }).catch(() => {});
          avisar("No se pudo programar", "«" + tituloDe(pedido) + "»: " + msg.slice(0, 160), "yt-" + pedido.nombre);
        }
      }
      return;
    }
    // 2) una subida que se cortó (la app se cerró a medias): vuelve a error para reintentarla (al hacerlo se mira antes el
    // canal, por si llegó a subirse)
    for (const i of items) if (i.estado === "subiendo" && !_enCurso.has(i.nombre) && ahora - ms(i.yt.cambio) > 40 * 60000)
      await apuntarYt(i.nombre, { estado: "error", error: "La subida se cortó: vuelve a programarlo" }).catch(() => {});
    // 3) cada hora: ¿ya se publicaron los programados que tocaban? (una llamada para hasta 50)
    if (ytIsConnected() && ahora - (fondo.comprobado || 0) > 3600000) {
      fondo.comprobado = ahora; guardarFondo(fondo);
      const toca = items.filter(i => i.estado === "programado" && i.yt.videoId && i.cuando && i.cuando < ahora - 10 * 60000).slice(0, 50);
      if (toca.length && await ytEnsureToken()) {
        try {
          const r = await fetch("https://www.googleapis.com/youtube/v3/videos?part=status&id=" + toca.map(i => i.yt.videoId).join(","), { headers: ytAuthHeader() });
          if (r.ok) {
            const vs = (await r.json()).items || [];
            // (22-12) con el permiso de otro canal, los privados no se ven: que falte uno no quiere decir que se borrara
            let mio = true;
            if (toca.some(i => !vs.some(x => x.id === i.yt.videoId))) { const c = await ytGetChannelStats().catch(() => null); mio = !!(c && c.id === CANAL_HISTORIAS); }
            for (const i of toca) {
              const v = vs.find(x => x.id === i.yt.videoId), st = (v && v.status) || {};
              if (!v && !mio) continue;
              if (!v) await ponerYtTerminada(i.nombre, { estado: "error", error: "Ya no está en YouTube (¿lo borraste?)" });
              else if (st.privacyStatus === "public" || st.privacyStatus === "unlisted") await ponerYtTerminada(i.nombre, { estado: "publicado" });
              else if (st.uploadStatus === "rejected" || st.uploadStatus === "failed") await ponerYtTerminada(i.nombre, { estado: "error", error: "YouTube lo rechazó: " + (st.rejectionReason || st.failureReason || "sin motivo") });
              else if (i.cuando < ahora - 3 * 3600000)
                await ponerYtTerminada(i.nombre, { estado: "error", error: "Sigue en privado pasada su hora. Míralo en YouTube Studio; si pasa con todos, comprueba en Google Cloud que la app es la misma de RDeRandom (Ajustes → YouTube)." });
            }
          }
        } catch (e) {}
      }
    }
    // 4) una vez al día: los que ya están en el canal (subidos a mano o desde aquí) se marcan y no se proponen
    await detectarSubidos(false).catch(() => {});
    Object.assign(fondo, leerFondo());                    // (detectarSubidos guarda su propia marca: no pisarla)
    if (!_origen) return;                                  // los recordatorios, solo del portátil (uno, no uno por equipo)
    // 4b) aviso cuando hay 15 Shorts subidos sin recopilación (una vez por cada número)
    await avisoRecopilacion(fondo).catch(() => {});
    // 5) el recordatorio al móvil (como mucho cada 12 h)
    if (ahora - (fondo.recordado || 0) > 12 * 3600000) {
      const items2 = planYt(terminadasEstado().filas, horas, ahora);
      const esperan = items2.filter(i => i.estado === "propuesto" || i.estado === "error").length;
      const libres = huecosLibres(items2, horas, ahora, 24).length;
      if (esperan && libres) {
        fondo.recordado = ahora; guardarFondo(fondo);
        avisar("Shorts sin programar", (esperan === 1 ? "1 Short esperando" : esperan + " Shorts esperando") + "; en las próximas 24 h hay " + (libres === 1 ? "1 hueco libre" : libres + " huecos libres"), "yt-recordatorio");
      }
    }
  } finally { _vuelta = false; }
}
/** Desde main.jsx: cada 90 s, y al cambiar la lista de Terminadas (por ejemplo, un «Programar» desde el móvil). */
export function iniciarYtFondo() {
  if (_fondo || !SF().terminadasLocales) return;
  let espera = null;
  const pronto = () => { clearTimeout(espera); espera = setTimeout(() => vueltaFondo().catch(() => {}), 4000); };
  window.addEventListener("rs-terminadas", pronto);
  _fondo = setInterval(() => vueltaFondo().catch(() => {}), 90000);
  setTimeout(() => vueltaFondo().catch(() => {}), 30000);
}

/* ------------------------------------------------------------------ la pantalla */
const boton = { fontSize: 12.5, fontWeight: 600, color: "var(--text)", border: "1px solid var(--border)", borderRadius: 10, padding: "8px 12px", background: "var(--card-2)" };
const campo = { fontSize: 13, padding: "8px 10px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)", width: "100%", boxSizing: "border-box" };
/** (5-12) la categoría del Short: «Viral · Anime», «Miedo»… (nada si no tiene) */
const textoCat = (c) => c && c.p ? CATS_YT[c.p].txt + (c.p === "viral" && c.t ? " · " + CATS_YT[c.t].txt : "") : "";
const CatYt = ({ c, chico }) => c && c.p ? <span style={{ fontSize: chico ? 10 : 11, fontWeight: 800, color: CATS_YT[c.p].color, whiteSpace: "nowrap" }}>{textoCat(c)}</span> : null;
const Chip = ({ estado, extra }) => { const e = ESTADOS[estado] || ESTADOS.propuesto; return <span style={{ fontSize: 11, fontWeight: 700, color: e.color, whiteSpace: "nowrap" }}>{e.txt}{extra ? " · " + extra : ""}</span>; };
const nombreDia = (t) => { const d = new Date(t), hoy = isoDia(new Date()), man = isoDia(new Date(Date.now() + 86400000)); const k = isoDia(d); const s = d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }); return k === hoy ? "Hoy, " + s : k === man ? "Mañana, " + s : s.charAt(0).toUpperCase() + s.slice(1); };

/** El horario y la plantilla que usa este dispositivo: en el PC los suyos; en el móvil, los que publica el portátil. */
function useHorario(equipos) {
  const [v, setV] = useState(0);
  useEffect(() => { const h = () => setV(x => x + 1); window.addEventListener("rs-yt-horario", h); return () => window.removeEventListener("rs-yt-horario", h); }, []);
  return useMemo(() => {
    if (SF().terminadasLocales) return { horas: horasYt(), plantilla: plantillaYt(), de: "este equipo", lectura: lecturaCanalYt(), recop: recopYt(), auto: autoYt() };
    const conYt = (equipos || []).filter(e => e.datos && e.datos.ytHistorias && Array.isArray(e.datos.ytHistorias.horas));
    const e = conYt.find(x => /port[aá]til/i.test(x.nombre || "")) || conYt[0];
    const yh = e && e.datos.ytHistorias;
    return e ? { horas: yh.horas, plantilla: yh.plantilla || PLANTILLA_DEF, de: e.nombre, lectura: yh.lectura || null, recop: "recop" in yh ? yh.recop : RECOP_DEF, auto: yh.auto !== false } : { horas: horasDef(), plantilla: PLANTILLA_DEF, de: null, lectura: null, recop: RECOP_DEF, auto: true };
  }, [equipos, v]);   // eslint-disable-line react-hooks/exhaustive-deps
}

export function ProgramarHistorias({ toast, equipos, cabecera, vistaInicial }) {
  const [est, setEst] = useState(() => terminadasEstado());
  const [, setTic] = useState(0);
  const [vista, setVista] = useState(vistaInicial || "proximos");
  useEffect(() => { if (vistaInicial) setVista(vistaInicial); }, [vistaInicial]);
  const esCal = vista === "semana" || vista === "mes";
  const [dias, setDias] = useState(7);
  const [abierta, setAbierta] = useState(null);
  const [arrastro, setArrastro] = useState(null);
  const [encima, setEncima] = useState(null);
  const [ajustes, setAjustes] = useState(false);
  const estrecho = useEstrechoYt();
  const [explica, setExplica] = useState(false);
  const pc = !!SF().terminadasLocales;
  const { horas, plantilla, de, lectura, recop, auto } = useHorario(equipos);
  const recops = useRecops(equipos);
  const [recopAbierta, setRecopAbierta] = useState(null);   // { t } (un hueco del domingo) o { nn } (una ya programada)
  useEffect(() => {
    const f = () => setEst(terminadasEstado()), g = () => setTic(x => x + 1);
    // (5-12) las categorías de los Shorts (para repartir los propuestos): al abrir y, si cambian las ideas, otra vez
    const c = () => setCats(x => x + 1), ideas = () => refrescarCategoriasYt(true);
    window.addEventListener("rs-terminadas", f); window.addEventListener("rs-yt-progreso", g); window.addEventListener("rs-yt-cats", c); window.addEventListener("rs-ideas", ideas);
    sincronizarTerminadas().then(f).catch(() => {});
    refrescarCategoriasYt(false);
    detectarSubidos(true).then(n => { if (n) { f(); toast && toast(n === 1 ? "1 Short reconocido en el canal" : n + " Shorts reconocidos en el canal"); } }).catch(() => {});
    const reloj = setInterval(() => { g(); if (document.visibilityState === "visible") refrescarCategoriasYt(false); }, 60000);
    return () => { window.removeEventListener("rs-terminadas", f); window.removeEventListener("rs-yt-progreso", g); window.removeEventListener("rs-yt-cats", c); window.removeEventListener("rs-ideas", ideas); clearInterval(reloj); };
  }, []);
  const [cats, setCats] = useState(0);
  const [reorganizando, setReorganizando] = useState(false);
  const ahora = Date.now();
  const items = useMemo(() => planYt(est.filas, horas, ahora, recop), [est, horas, cats, recop && recop.dia, recop && recop.hora, Math.floor(ahora / 60000)]);   // eslint-disable-line react-hooks/exhaustive-deps
  /* (5-12, Manu: «un botón de actualizar en el calendario: los vídeos que no le he dado a programar, que se reagrupen») los
   * propuestos ya se recolocan solos cada vez que entra un Short nuevo; el botón además trae las categorías al momento y
   * suelta los que se movieron a mano sin programar, para que entren también en el reparto. Lo programado no se toca. */
  /* (22-12, Manu: «páralos») los 30 sin programar se sacaron del plan a la vez (yt.pausa): de vuelta también a la vez */
  const enPausa = items.filter(i => i.estado === "fuera" && i.yt.pausa);
  const volverTodos = async () => {
    if (!window.confirm("Los " + enPausa.length + " Shorts parados vuelven al plan y saldrán en los próximos huecos. ¿Seguimos?")) return;
    setReorganizando(true); let n = 0;
    for (const i of enPausa) { try { await ponerYtTerminada(i.nombre, { estado: null, cuando: null, pausa: null, antes: null }); n++; } catch (e) {} }
    setReorganizando(false);
    toast && toast(n === enPausa.length ? n + " Shorts de vuelta al plan" : "Han vuelto " + n + " de " + enPausa.length + ": repítelo con los que faltan");
  };
  const reorganizar = async () => {
    const amano = items.filter(i => i.estado === "propuesto" && !i.propuesto && i.cuando && i.yt.cuando);
    if (amano.length && !window.confirm((amano.length === 1 ? "1 Short que moviste a mano sin programar vuelve" : amano.length + " Shorts que moviste a mano sin programar vuelven") + " al reparto por categorías. Lo programado no se toca. ¿Seguimos?")) return;
    setReorganizando(true);
    try {
      await refrescarCategoriasYt(true);
      for (const i of amano) await ponerYtTerminada(i.nombre, { cuando: null });
      setCats(x => x + 1);
      const n = items.filter(i => i.estado === "propuesto").length;
      toast && toast(n ? "Reorganizado: " + (n === 1 ? "1 Short sin programar repartido" : n + " Shorts sin programar repartidos") + " por categorías" : "No hay Shorts sin programar");
    } catch (e) { toast && toast("No se pudo reorganizar: " + (e.message || e)); }
    setReorganizando(false);
  };
  const libres = useMemo(() => huecos(horas, ahora, dias, recop).filter(t => !items.some(i => i.cuando && enMinuto(i.cuando) === enMinuto(t) && i.estado !== "fuera" && i.estado !== "ya")), [items, horas, dias, recop]);   // eslint-disable-line react-hooks/exhaustive-deps
  // (4-12) el hueco de la recopilación de cada domingo (si un Short ocupa esa hora, manda el Short)
  const recopsCal = useMemo(() => recops.lista.filter(r => recopCuando(r)).map(r => ({ t: recopCuando(r), r })), [recops]);
  const reservas = useMemo(() => huecosRecop(recop, ahora, dias).filter(t => !items.some(i => i.cuando && enMinuto(i.cuando) === enMinuto(t) && i.estado !== "fuera" && i.estado !== "ya")
    && !recopsCal.some(x => isoDia(new Date(x.t)) === isoDia(new Date(t)))), [items, recop, dias, recopsCal]);   // eslint-disable-line react-hooks/exhaustive-deps
  const porProgramar = items.filter(i => i.estado === "propuesto" || i.estado === "error").length;
  const errores = items.filter(i => i.estado === "error");
  const lista = vista === "proximos" ? items.filter(i => i.cuando && i.cuando >= new Date(new Date().setHours(0, 0, 0, 0)).getTime() && i.cuando < ahora + dias * 86400000 && i.estado !== "fuera" && i.estado !== "ya")
    : vista === "errores" ? errores
    : vista === "publicados" ? items.filter(i => i.estado === "publicado" || i.estado === "ya").sort((a, b) => (b.cuando || 0) - (a.cuando || 0)).slice(0, 60)
    : items.filter(i => i.estado === "fuera");
  const sinHueco = items.filter(i => i.estado === "propuesto" && !i.cuando).length;
  // los días con sus filas (y los huecos libres que quedan, para soltar ahí)
  const grupos = useMemo(() => {
    if (vista !== "proximos") return null;
    const m = new Map();
    for (const i of lista) { const k = isoDia(new Date(i.cuando)); if (!m.has(k)) m.set(k, []); m.get(k).push({ t: i.cuando, i }); }
    for (const t of libres) { const k = isoDia(new Date(t)); if (!m.has(k)) m.set(k, []); m.get(k).push({ t, libre: true }); }
    for (const t of reservas) { const k = isoDia(new Date(t)); if (!m.has(k)) m.set(k, []); m.get(k).push({ t, libre: true, recop: true }); }
    const hoy0 = new Date(new Date().setHours(0, 0, 0, 0)).getTime();
    for (const x of recopsCal) if (x.t >= hoy0 && x.t < ahora + dias * 86400000) { const k = isoDia(new Date(x.t)); if (!m.has(k)) m.set(k, []); m.get(k).push({ t: x.t, rec: x.r }); }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, l]) => [k, l.sort((a, b) => a.t - b.t)]);
  }, [vista, lista, libres, reservas, recopsCal]);
  const soltar = async (t) => {
    setEncima(null);
    const i = arrastro; setArrastro(null);
    if (!i || enMinuto(i.cuando) === enMinuto(t)) return;
    try {
      if (i.estado === "programado" && i.yt.videoId) { await cambiarProgramado(i, { cuando: t }); toast && toast("Cambiado en YouTube: «" + tituloDe(i) + "» a las " + horaDe(t)); }
      else { await ponerYtTerminada(i.nombre, { cuando: new Date(t).toISOString(), ...(i.estado === "error" ? { estado: null, error: null } : {}) }); }
    } catch (e) { toast && toast("No se pudo mover: " + e.message); }
  };
  const movible = (i) => pc && (i.estado === "propuesto" || i.estado === "error" || (i.estado === "programado" && i.yt.videoId));
  const fila = (i, t) => {
    const p = progresoYt(i.nombre);
    return (
      <div key={i.nombre} draggable={movible(i)} onDragStart={() => setArrastro(i)} onDragEnd={() => { setArrastro(null); setEncima(null); }} onClick={() => setAbierta(i.nombre)}
        style={{ display: "flex", gap: 10, alignItems: "center", padding: 8, borderRadius: 10, background: "var(--card)", border: "1px solid " + (i.estado === "error" ? "var(--red)" : "var(--border)"), cursor: "pointer", opacity: i.propuesto ? 0.92 : 1 }}>
        <b style={{ width: 44, fontSize: 13, flex: "none", color: i.propuesto ? "var(--text-2)" : "var(--text)" }}>{t ? horaDe(t) : "—"}</b>
        {i.fila.mini ? <img src={i.fila.mini} alt="" style={{ width: 30, height: 53, objectFit: "cover", borderRadius: 5, flex: "none" }} /> : <span style={{ width: 30, height: 53, borderRadius: 5, background: "#111", flex: "none" }} />}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, overflow: "hidden", ...(estrecho ? { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", lineHeight: 1.3 } : { textOverflow: "ellipsis", whiteSpace: "nowrap" }) }} title={tituloDe(i)}>{tituloDe(i)}</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 2, flexWrap: "wrap" }}>
            <Chip estado={i.estado} extra={p ? p.paso + (p.pct < 100 ? " " + p.pct + "%" : "") : i.caducada ? "su hora ya pasó" : null} />
            <CatYt c={i.cat} />
            {vista !== "proximos" && i.cuando && <span style={{ fontSize: 11, color: "var(--text-3)" }}>{fechaLarga(i.cuando)}</span>}
            {i.estado === "error" && i.yt.error && <span style={{ fontSize: 11, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 380 }}>{i.yt.error}</span>}
            {i.yt.aviso && i.estado === "programado" && <span style={{ fontSize: 11, color: "var(--gold)" }}>{i.yt.aviso}</span>}
          </div>
        </div>
        {i.estado === "propuesto" && <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--gold)", flex: "none" }}>Programar</span>}
      </div>);
  };
  const abiertaItem = abierta ? items.find(i => i.nombre === abierta) : null;
  return (
    <div className="fade-in rh-app" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <EstiloMovil />
      {cabecera}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 19, fontWeight: 700 }}>Subir a YouTube</h2>
          <p style={{ fontSize: 12.5, color: "var(--text-2)", marginTop: 3 }}>
            {porProgramar ? (porProgramar === 1 ? "1 Short por programar" : porProgramar + " Shorts por programar") : "Todo programado"}
            {" · horario " + horas.join(", ")}
            {(!estrecho || explica) && <>{recop ? " · recopilación los " + DIAS_LARGOS[recop.dia] + " a las " + recop.hora : ""}{!pc && de ? " (del " + de + ")" : ""}
            {porProgramar ? " · los sin programar se reparten por categorías" : ""}
            {porProgramar && auto ? " · anti-olvidos: aviso una hora antes y, si no los programas, se programan solos media hora antes" : ""}</>}
            {pc && <span className="hint-desktop"> · arrastra un Short a otro hueco para moverlo</span>}
          </p>
          <LecturaCanal l={lectura} />
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <EstadoCanal pc={pc} />
          <button disabled={reorganizando} onClick={reorganizar} style={boton} title="Reparte los Shorts sin programar por categorías (viral, anime, miedo, aleatoria) para que no coincidan el mismo día. Lo programado no se toca.">{reorganizando ? "Reorganizando…" : "Reorganizar"}</button>
          {estrecho && <button onClick={() => setExplica(x => !x)} aria-expanded={explica} style={boton}>{explica ? "Ocultar cómo va" : "Cómo va"}</button>}
          {pc && <button onClick={() => { toast && toast("Leyendo el canal…"); detectarSubidos("ya").then(n => toast && toast(n ? (n === 1 ? "1 Short reconocido" : n + " Shorts reconocidos") : "Canal leído: nada nuevo")).catch(e => toast && toast("No se pudo leer: " + e.message)); }} style={boton}>Leer el canal</button>}
          {pc && <button onClick={() => setAjustes(a => !a)} style={boton}>{ajustes ? "Cerrar ajustes" : "Ajustes de YouTube"}</button>}
        </div>
      </div>
      {ajustes && pc && <AjustesYoutube toast={toast} />}
      <div className="rs-seg rh-desliza" style={{ maxWidth: "100%", alignSelf: "flex-start" }}>
        {[["semana", "Semana"], ["mes", "Mes"], ["proximos", "Próximos"], ["errores", "Con error" + (errores.length ? " (" + errores.length + ")" : "")], ["publicados", "Publicados"], ["fuera", "Fuera del plan"]].map(([k, t]) =>
          <button key={k} onClick={() => setVista(k)} className={vista === k ? "on" : ""}>{t}</button>)}
      </div>
      {est.error && <div style={{ fontSize: 12.5, color: "var(--red)" }}>No se pudo leer la lista: {est.error}</div>}
      {grupos && grupos.map(([k, l]) => (
        <div key={k} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".05em", marginTop: 4 }}>{nombreDia(l[0].t)}</div>
          {/* (22-12) en el móvil no se arrastra: los huecos libres del día, en una línea */}
          {(estrecho ? l.filter(x => !x.libre || x.recop) : l).map(x => x.rec ? <FichaRecop key={"r" + x.rec.nn} x={x} abrir={() => setRecopAbierta({ nn: x.rec.nn })} />
            : x.libre
            ? <div key={"h" + x.t} onClick={x.recop ? () => setRecopAbierta({ t: x.t }) : undefined} onDragOver={e => { if (arrastro) { e.preventDefault(); setEncima(x.t); } }} onDragLeave={() => setEncima(y => y === x.t ? null : y)} onDrop={e => { e.preventDefault(); soltar(x.t); }}
                style={{ display: "flex", gap: 10, alignItems: "center", minHeight: estrecho ? 48 : undefined, boxSizing: "border-box", padding: "8px 8px", borderRadius: 10, border: "1px dashed " + (encima === x.t ? "var(--gold)" : x.recop ? COLOR_RECOP : "var(--border)"), background: encima === x.t ? "rgba(212,175,55,0.12)" : "transparent", color: x.recop ? COLOR_RECOP : "var(--text-3)", fontSize: 12.5 }}>
                <b style={{ width: 44 }}>{horaDe(x.t)}</b>{x.recop ? <span style={{ cursor: "pointer" }}><b>Recopilación</b> <span style={{ color: "var(--text-3)" }}>· {libresRecop(recops).length ? "toca para elegir cuál (" + libresRecop(recops).map(r => r.nn).join(", ") + ")" : (window.studioFS ? "ninguna terminada: si no hay, arrastra aquí un Short" : "ninguna terminada todavía")}</span></span> : "Hueco libre"}</div>
            : fila(x.i, x.t))}
          {estrecho && <HuecosLinea l={l} />}
        </div>))}
      {grupos && !grupos.length && <div style={{ fontSize: 13, color: "var(--text-3)" }}>No hay nada en estos días.</div>}
      {vista === "proximos" && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={() => setDias(d => d + 7)} style={boton}>Ver 7 días más</button>
        {sinHueco > 0 && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{sinHueco} sin hueco todavía</span>}
        {items.some(i => i.estado === "propuesto" && i.cuando >= ahora + dias * 86400000) && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{items.filter(i => i.estado === "propuesto" && i.cuando >= ahora + dias * 86400000).length} propuestos más adelante</span>}
      </div>}
      {esCal && <CalendarioYt modo={vista} setModo={setVista} items={items} horas={horas} recop={recop} recopsCal={recopsCal} abrirRecop={setRecopAbierta} pc={pc} arrastro={arrastro} setArrastro={setArrastro} encima={encima} setEncima={setEncima} soltar={soltar} movible={movible} abrir={setAbierta} />}
      {vista === "fuera" && enPausa.length > 1 && <button onClick={volverTodos} disabled={reorganizando} style={{ ...boton, alignSelf: "flex-start", padding: "10px 14px" }}>{reorganizando ? "Devolviendo…" : "Devolver al plan los " + enPausa.length + " parados"}</button>}
      {!grupos && !esCal && lista.map(i => fila(i, i.cuando))}
      {!grupos && !esCal && !lista.length && <div style={{ fontSize: 13, color: "var(--text-3)" }}>{vista === "errores" ? "Ningún error." : vista === "publicados" ? "Aún no hay ninguno publicado desde aquí." : "Ninguno fuera del plan."}</div>}
      {recopAbierta && <TarjetaRecop abierta={recopAbierta} recops={recops} recop={recop} pc={pc} toast={toast} onCerrar={() => setRecopAbierta(null)} />}
      {abiertaItem && <TarjetaYt i={abiertaItem} items={items} horas={horas} recop={recop} plantilla={plantilla} pc={pc} toast={toast} onCerrar={() => setAbierta(null)} />}
    </div>);
}

/* ------------------------------------------------------------------ el calendario (4-12, Manu: «que se vean TODOS: los
 * publicados con su fecha real, los programados y los huecos propuestos; vista semana y mes; que funcione en el móvil») */
/** (22-12) los huecos libres de un día en una línea (móvil) */
function HuecosLinea({ l }) {
  const h = l.filter(x => x.libre && !x.recop);
  return h.length ? <div style={{ fontSize: 12.5, color: "var(--text-3)", padding: "2px 4px" }}>{h.length === 1 ? "Hueco libre" : h.length + " huecos libres"}: {h.map(x => horaDe(x.t)).join(", ")}</div> : null;
}
const DIAS_SEM = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const DIAS_LARGOS = ["domingos", "lunes", "martes", "miércoles", "jueves", "viernes", "sábados"];   // por getDay()
const COLOR_RECOP = "#C084FC";
const lunesDe = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
const miniDe = (i) => (i.yt.videoId && (i.estado === "publicado" || i.estado === "ya" || i.estado === "programado") ? miniVideo(i.yt.videoId) : i.fila.mini) || null;
function useEstrechoYt(px = 760) {
  const q = "(max-width: " + px + "px)";
  const [e, setE] = useState(() => !!(window.matchMedia && window.matchMedia(q).matches));
  useEffect(() => {
    if (!window.matchMedia) return;
    const m = window.matchMedia(q), h = () => setE(m.matches);
    h(); m.addEventListener("change", h);
    return () => m.removeEventListener("change", h);
  }, [q]);
  return e;
}
function CalendarioYt({ modo, setModo, items, horas, recop, recopsCal, abrirRecop, pc, arrastro, setArrastro, encima, setEncima, soltar, movible, abrir }) {
  const [ancla, setAncla] = useState(() => Date.now());
  const estrecho = useEstrechoYt();
  const ahora = Date.now();
  const hoy = isoDia(new Date());
  // el rango que se ve: la semana (lunes a domingo) o el mes entero en semanas completas
  const { dias, etiqueta } = useMemo(() => {
    if (modo === "semana") {
      const l = lunesDe(ancla), out = [];
      for (let k = 0; k < 7; k++) { const d = new Date(l); d.setDate(l.getDate() + k); out.push(d); }
      const f = (d) => d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
      return { dias: out, etiqueta: "Semana del " + f(out[0]) + " al " + f(out[6]) };
    }
    const a = new Date(ancla), primero = new Date(a.getFullYear(), a.getMonth(), 1), l = lunesDe(primero.getTime()), out = [];
    const ultimo = new Date(a.getFullYear(), a.getMonth() + 1, 0);
    for (let d = new Date(l); d <= ultimo || out.length % 7; d.setDate(d.getDate() + 1)) out.push(new Date(d));
    const e = primero.toLocaleDateString("es-ES", { month: "long", year: "numeric" });
    return { dias: out, etiqueta: e.charAt(0).toUpperCase() + e.slice(1), mes: a.getMonth() };
  }, [modo, ancla]);
  const mesVisto = new Date(ancla).getMonth();
  // lo de cada día: los Shorts con hora (menos los «fuera del plan») y, desde ahora, los huecos del horario que siguen libres
  const porDia = useMemo(() => {
    const m = new Map();
    const meter = (k, x) => { if (!m.has(k)) m.set(k, []); m.get(k).push(x); };
    for (const i of items) if (i.cuando && i.estado !== "fuera") meter(isoDia(new Date(i.cuando)), { t: i.cuando, i });
    const fin = dias[dias.length - 1].getTime() + 86400000;
    if (fin > ahora) {
      const ocup = new Set(items.filter(i => i.cuando && i.estado !== "fuera").map(i => enMinuto(i.cuando)));
      const n = Math.ceil((fin - ahora) / 86400000) + 1;
      for (const t of huecos(horas, ahora, n, recop)) if (t >= dias[0].getTime() && t < fin && !ocup.has(enMinuto(t))) meter(isoDia(new Date(t)), { t, libre: true });
      for (const t of huecosRecop(recop, ahora, n)) if (t >= dias[0].getTime() && t < fin && !ocup.has(enMinuto(t)) && !recopsCal.some(x => isoDia(new Date(x.t)) === isoDia(new Date(t)))) meter(isoDia(new Date(t)), { t, libre: true, recop: true });
    }
    for (const x of recopsCal) if (x.t >= dias[0].getTime() && x.t < fin) meter(isoDia(new Date(x.t)), { t: x.t, rec: x.r });
    m.forEach(l => l.sort((a, b) => a.t - b.t));
    return m;
  }, [items, horas, recop, recopsCal, dias, Math.floor(ahora / 60000)]);   // eslint-disable-line react-hooks/exhaustive-deps
  const mover = (d) => setAncla(a => { const x = new Date(a); if (modo === "semana") x.setDate(x.getDate() + 7 * d); else { x.setDate(1); x.setMonth(x.getMonth() + d); } return x.getTime(); });
  const enRango = dias.reduce((n, d) => n + ((porDia.get(isoDia(d)) || []).filter(x => !x.libre).length), 0);
  const color = (i) => (ESTADOS[i.estado] || ESTADOS.propuesto).color;
  const hueco = (x, compacto) => (
    <div key={"h" + x.t} onClick={x.recop ? (e) => { e.stopPropagation(); abrirRecop({ t: x.t }); } : undefined} onDragOver={e => { if (arrastro) { e.preventDefault(); setEncima(x.t); } }} onDragLeave={() => setEncima(y => y === x.t ? null : y)} onDrop={e => { e.preventDefault(); soltar(x.t); }}
      title={x.recop ? "Hueco de la recopilación. Si este domingo no hay, arrastra aquí un Short." : undefined}
      style={{ cursor: x.recop ? "pointer" : undefined, fontSize: compacto ? 10.5 : 11.5, color: x.recop ? COLOR_RECOP : "var(--text-3)", border: "1px dashed " + (encima === x.t ? "var(--gold)" : x.recop ? COLOR_RECOP : "var(--border)"), background: encima === x.t ? "rgba(212,175,55,0.12)" : "transparent", borderRadius: 7, padding: compacto ? "2px 5px" : "5px 7px" }}>
      <b>{horaDe(x.t)}</b> {x.recop ? "Recopilación" : "libre"}</div>);
  const ficha = (x, compacto) => {
    if (x.rec) return <FichaRecop key={"r" + x.rec.nn} x={x} compacto={compacto} abrir={(e) => { if (e) e.stopPropagation(); abrirRecop({ nn: x.rec.nn }); }} />;
    const i = x.i, mini = miniDe(i);
    return (
      <div key={i.nombre} draggable={movible(i)} onDragStart={() => setArrastro(i)} onDragEnd={() => { setArrastro(null); setEncima(null); }} onClick={() => abrir(i.nombre)}
        title={tituloDe(i) + " · " + (ESTADOS[i.estado] || ESTADOS.propuesto).txt + (textoCat(i.cat) ? " · " + textoCat(i.cat) : "")}
        style={{ display: "flex", gap: 6, alignItems: compacto ? "center" : "flex-start", padding: compacto ? "2px 4px" : 5, borderRadius: 7, cursor: "pointer", minWidth: 0,
          background: "var(--card)", border: "1px solid var(--border)", borderLeft: "3px solid " + color(i), opacity: i.propuesto ? 0.85 : 1 }}>
        {!compacto && (mini ? <img src={mini} alt="" loading="lazy" style={{ width: 30, height: 40, objectFit: "cover", borderRadius: 4, flex: "none" }} /> : <span style={{ width: 30, height: 40, borderRadius: 4, background: "#111", flex: "none" }} />)}
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: compacto ? 10.5 : 11, fontWeight: 800, color: color(i), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {horaDe(x.t)}{compacto ? <span style={{ color: "var(--text)", fontWeight: 600 }}> {tituloDe(i)}</span> : " · " + (ESTADOS[i.estado] || ESTADOS.propuesto).txt}</div>
          {!compacto && <div style={{ fontSize: 11.5, fontWeight: 600, lineHeight: 1.25, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{tituloDe(i)}</div>}
          {!compacto && <CatYt c={i.cat} chico />}
        </div>
      </div>);
  };
  const cabeceraDia = (d) => { const k = isoDia(d); return <span style={{ color: k === hoy ? "var(--gold)" : "var(--text-3)", fontWeight: 800 }}>{DIAS_SEM[(d.getDay() + 6) % 7]} {d.getDate()}</span>; };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <b style={{ fontSize: 15, flex: 1, minWidth: 160 }}>{etiqueta}<span style={{ fontSize: 12, fontWeight: 500, color: "var(--text-3)" }}> · {enRango === 1 ? "1 Short" : enRango + " Shorts"}</span></b>
        <button onClick={() => mover(-1)} style={{ ...boton, padding: "6px 10px" }} title="Anterior">←</button>
        <button onClick={() => setAncla(Date.now())} style={{ ...boton, padding: "6px 10px" }}>Hoy</button>
        <button onClick={() => mover(1)} style={{ ...boton, padding: "6px 10px" }} title="Siguiente">→</button>
      </div>
      {!(estrecho && modo === "semana") && <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11, color: "var(--text-3)" }}>
        {["publicado", "programado", "pedido", "propuesto", "error"].map(k => <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 3, background: ESTADOS[k].color }} />{ESTADOS[k].txt}</span>)}
        {recop && <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 9, height: 9, borderRadius: 3, border: "1px dashed " + COLOR_RECOP }} />Recopilación ({DIAS_LARGOS[recop.dia]} {recop.hora})</span>}
      </div>}
      {modo === "semana" && (estrecho
        ? dias.map(d => { const l = porDia.get(isoDia(d)) || []; return (
            <div key={isoDia(d)} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
              <div style={{ fontSize: 12, textTransform: "uppercase", letterSpacing: ".05em" }}>{cabeceraDia(d)}</div>
              {l.length ? <>{l.filter(x => !x.libre || x.recop).map(x => x.libre ? hueco(x) : ficha(x))}<HuecosLinea l={l} /></> : <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Nada</div>}
            </div>); })
        : <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 6 }}>
            {dias.map(d => { const l = porDia.get(isoDia(d)) || []; return (
              <div key={isoDia(d)} style={{ display: "flex", flexDirection: "column", gap: 5, minWidth: 0, minHeight: 160, padding: 5, borderRadius: 10, background: isoDia(d) === hoy ? "rgba(212,175,55,0.06)" : "var(--card-2)", border: "1px solid " + (isoDia(d) === hoy ? "var(--border-gold, var(--gold))" : "var(--border)") }}>
                <div style={{ fontSize: 11.5, textTransform: "uppercase", letterSpacing: ".04em", padding: "0 2px" }}>{cabeceraDia(d)}</div>
                {l.map(x => x.libre ? hueco(x, false) : ficha(x, false))}
              </div>); })}
          </div>)}
      {modo === "mes" && <>
        <div className="rh-mes" style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: estrecho ? 3 : 6 }}>
          {DIAS_SEM.map(n => <div key={n} style={{ fontSize: 10.5, fontWeight: 800, color: "var(--text-3)", textAlign: "center", textTransform: "uppercase" }}>{estrecho ? n.charAt(0) : n}</div>)}
          {dias.map(d => {
            const k = isoDia(d), l = porDia.get(k) || [], shorts = l.filter(x => !x.libre), rec = l.find(x => x.recop), libresDia = l.filter(x => x.libre && !x.recop).length, fuera = d.getMonth() !== mesVisto;
            return (
              <div key={k} onClick={() => { setAncla(d.getTime()); setModo("semana"); }} title="Ver esa semana"
                style={{ minWidth: 0, minHeight: estrecho ? 54 : 112, padding: estrecho ? 3 : 5, borderRadius: 8, cursor: "pointer", display: "flex", flexDirection: "column", gap: 3, opacity: fuera ? 0.45 : 1,
                  background: k === hoy ? "rgba(212,175,55,0.06)" : "var(--card-2)", border: "1px solid " + (k === hoy ? "var(--gold)" : "var(--border)") }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: k === hoy ? "var(--gold)" : "var(--text-2)" }}>{d.getDate()}</div>
                {estrecho
                  ? <div style={{ display: "flex", flexWrap: "wrap", gap: 2 }}>{shorts.filter(x => x.rec).map(x => <span key={"r" + x.rec.nn} style={{ width: 7, height: 7, borderRadius: 2, background: COLOR_RECOP }} />)}{rec && <span style={{ width: 7, height: 7, borderRadius: 2, border: "1px dashed " + COLOR_RECOP, boxSizing: "border-box" }} />}{shorts.filter(x => x.i).slice(0, 6).map(x => <span key={x.i.nombre} style={{ width: 7, height: 7, borderRadius: 2, background: color(x.i) }} />)}
                      {shorts.length > 6 && <span style={{ fontSize: 9, color: "var(--text-3)" }}>+{shorts.length - 6}</span>}</div>
                  : <>{rec && hueco(rec, true)}{shorts.slice(0, 3).map(x => x.rec ? ficha(x, true) : <div key={x.i.nombre} onClick={e => { e.stopPropagation(); abrir(x.i.nombre); }}>{ficha(x, true)}</div>)}
                      {shorts.length > 3 && <div style={{ fontSize: 10.5, color: "var(--text-3)" }}>+{shorts.length - 3} más</div>}
                      {libresDia > 0 && !shorts.length && <div style={{ fontSize: 10.5, color: "var(--text-3)" }}>{libresDia === 1 ? "1 hueco libre" : libresDia + " huecos libres"}</div>}</>}
              </div>);
          })}
        </div>
        {estrecho && <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Toca un día para ver su semana.</div>}
      </>}
    </div>);
}

/** (4-12) una recopilación en el calendario */
function FichaRecop({ x, compacto, abrir }) {
  const r = x.rec, salio = recopSalio(r), id = r.yt && r.yt.videoId;
  return (
    <div onClick={abrir} title={"Recopilación " + r.nn + (r.yt && r.yt.titulo ? " · " + r.yt.titulo : "")}
      style={{ display: "flex", gap: 6, alignItems: "center", padding: compacto ? "2px 4px" : 5, borderRadius: 7, cursor: "pointer", minWidth: 0, background: "var(--card)", border: "1px solid var(--border)", borderLeft: "3px solid " + COLOR_RECOP }}>
      {!compacto && (id ? <img src={miniVideo(id)} alt="" loading="lazy" style={{ width: 54, height: 30, objectFit: "cover", borderRadius: 4, flex: "none" }} /> : <span style={{ width: 54, height: 30, borderRadius: 4, background: "#111", flex: "none" }} />)}
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: compacto ? 10.5 : 11, fontWeight: 800, color: COLOR_RECOP, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{horaDe(x.t)} · {salio ? "Publicada" : "Programada"}</div>
        <div style={{ fontSize: compacto ? 10.5 : 11.5, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Recopilación {r.nn}</div>
      </div>
    </div>);
}
const minutos = (s) => (s ? Math.round(s / 60) + " min" : "");
/** (4-12) el hueco del domingo: elegir una recopilación terminada y programarla; o ver la que ya está */
function TarjetaRecop({ abierta, recops, recop, pc, toast, onCerrar }) {
  const ya = abierta.nn ? recops.lista.find(r => r.nn === abierta.nn) : null;
  const libres = libresRecop(recops);
  const [nn, setNn] = useState(() => (ya ? null : libres.length === 1 ? libres[0].nn : null));
  const [sub, setSub] = useState(null);           // lo de recopSubida
  const [titulo, setTitulo] = useState("");
  const [desc, setDesc] = useState("");
  const [cuando, setCuando] = useState(() => abierta.t || huecosRecop(recop, Date.now() + MARGEN, 14)[0] || null);
  const [ocupado, setOcupado] = useState("");
  const [, setTic] = useState(0);
  const sePuede = recops.aqui && !!SF().recopSubida;
  useEffect(() => { const g = () => setTic(x => x + 1); window.addEventListener("rs-yt-progreso", g); return () => window.removeEventListener("rs-yt-progreso", g); }, []);
  useEffect(() => {
    if (!nn || !sePuede) { setSub(null); return; }
    let vivo = true; setSub({ cargando: true });
    SF().recopSubida(nn).then(s => { if (!vivo) return; setSub(s); if (s && s.ok) { setTitulo(tituloRecop(s.numero, tituloAnteriorCache())); setDesc(s.descripcion || ""); } }).catch(e => vivo && setSub({ ok: false, error: e.message }));
    return () => { vivo = false; };
  }, [nn, sePuede]);
  const prog = progresoYt("recop:" + (nn || (ya && ya.nn)));
  const fecha = cuando ? isoDia(new Date(cuando)) : "", hora = cuando ? horaDe(cuando) : "";
  const ponerFecha = (d, h) => { if (!d || !h) return; const t = new Date(d + "T" + h + ":00").getTime(); if (t) setCuando(t); };
  const programar = async () => {
    setOcupado("Empezando la subida…");
    try {
      const p = subirRecopYt(nn, { cuando, titulo, descripcion: desc });
      toast && toast("Subiendo la recopilación " + nn + ": puedes cerrar esto, sigue sola (avisa al acabar)");
      await p; toast && toast("Recopilación " + nn + " programada para el " + fechaLarga(cuando)); onCerrar();
    } catch (e) { toast && toast("No se pudo: " + e.message); setOcupado(""); }
  };
  const caja = { width: 620, maxWidth: "100%", maxHeight: "94vh", overflowY: "auto", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box" };
  let cuerpo;
  if (ya) {
    const id = ya.yt && ya.yt.videoId;
    cuerpo = <>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-start" }}>
        {id ? <img src={miniVideo(id)} alt="" style={{ width: 200, maxWidth: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10 }} /> : ya.miniatura && <img src={ya.miniatura} alt="" style={{ width: 200, maxWidth: "100%", borderRadius: 10 }} />}
        <div style={{ flex: 1, minWidth: 200, display: "flex", flexDirection: "column", gap: 6, fontSize: 13 }}>
          <b>{(ya.yt && ya.yt.titulo) || "Recopilación " + ya.nn}</b>
          <span style={{ color: "var(--text-2)" }}>{recopSalio(ya) ? "Salió el " : "Sale el "}{fechaLarga(recopCuando(ya))}</span>
          {ya.yt && ya.yt.aviso && <span style={{ color: "var(--gold)", fontSize: 12 }}>Falta: {ya.yt.aviso}</span>}
          {prog && <span style={{ color: "var(--gold)", fontSize: 12 }}>{prog.paso}{prog.pct < 100 ? " " + prog.pct + "%" : "…"}</span>}
          {id && <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12.5 }}>
            <a href={urlLargo(id)} target="_blank" rel="noreferrer" style={{ color: "#60a5fa", fontWeight: 700 }}>Ver en YouTube</a>
            <a href={"https://studio.youtube.com/video/" + id + "/edit"} target="_blank" rel="noreferrer" style={{ color: "var(--gold)" }}>Abrir en YouTube Studio</a></div>}
          <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>Para cambiar la hora, el título o la miniatura, hazlo en YouTube Studio.</span>
        </div>
      </div></>;
  } else if (!libres.length) {
    cuerpo = <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.5 }}>No hay ninguna recopilación terminada sin subir. Cuando montes la siguiente, saldrá aquí. {pc ? "Si este domingo no hay, arrastra un Short a este hueco." : "Si este domingo no hay, abre un Short y ponle esta hora."}</div>;
  } else {
    cuerpo = <>
      <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Elige cuál sale{libres.length === 1 ? " (solo hay una terminada)" : ""}:</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {libres.map(r => <button key={r.nn} onClick={() => setNn(r.nn)} disabled={!!ocupado}
          style={{ display: "flex", gap: 10, alignItems: "center", textAlign: "left", padding: 6, borderRadius: 10, background: "var(--card-2)", border: "2px solid " + (nn === r.nn ? COLOR_RECOP : "var(--border)") }}>
          {r.miniatura ? <img src={r.miniatura} alt="" style={{ width: 96, aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 6, flex: "none" }} /> : <span style={{ width: 96, aspectRatio: "16 / 9", borderRadius: 6, background: "#111", flex: "none" }} />}
          <span style={{ minWidth: 0 }}><b style={{ fontSize: 13.5 }}>Recopilación {r.nn}</b>
            <span style={{ display: "block", fontSize: 11.5, color: "var(--text-3)" }}>{[r.n ? r.n + " historias" : "", minutos(r.total), "sale como «#" + parseInt(r.nn, 10) + "»"].filter(Boolean).join(" · ")}</span></span>
        </button>)}
      </div>
      {!sePuede && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Se programa desde el PC que tiene las recopilaciones.</div>}
      {sePuede && nn && sub && sub.cargando && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Leyendo la recopilación {nn}…</div>}
      {sePuede && nn && sub && sub.ok === false && <div style={{ fontSize: 12.5, color: "var(--red)" }}>{sub.error}</div>}
      {sePuede && nn && sub && sub.ok && <>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>Título <span style={{ fontSize: 11, color: "var(--text-3)" }}>{titulo.length}/100</span>
          <input value={titulo} onChange={e => setTitulo(e.target.value)} maxLength={100} style={campo} disabled={!!ocupado} /></label>
        <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>Descripción
          <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={9} maxLength={4900} style={{ ...campo, resize: "vertical", fontSize: 12 }} disabled={!!ocupado} /></label>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <div style={{ fontSize: 12.5, display: "flex", flexDirection: "column", gap: 4 }}>Miniatura
            {sub.miniatura ? <img src={sub.miniatura} alt="" style={{ width: 200, aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 8 }} /> : <span style={{ color: "var(--red)" }}>No hay miniatura en la carpeta</span>}</div>
          <div className="rh-dia-hora" style={{ display: "flex", gap: 8, flex: 1, minWidth: 220 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, flex: 1 }}>Día
              <input type="date" value={fecha} min={isoDia(new Date())} onChange={e => ponerFecha(e.target.value, hora)} style={campo} disabled={!!ocupado} /></label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, flex: 1 }}>Hora
              <input type="time" value={hora} onChange={e => ponerFecha(fecha, e.target.value)} style={campo} disabled={!!ocupado} /></label>
          </div>
        </div>
        <div style={{ fontSize: 11.5, color: "var(--text-3)", lineHeight: 1.45 }}>
          Lo demás se copia de la última recopilación del canal{tituloAnteriorCache() ? " («" + tituloAnteriorCache() + "»)" : ""}: categoría, etiquetas, idioma, audiencia, licencia y las listas de reproducción en las que esté.
          Se sube ahora en privado ({(sub.tamano / 1073741824).toFixed(1)} GB) y YouTube la publica sola a esa hora.
        </div>
      </>}
    </>;
  }
  return ReactDOM.createPortal(
    <div className="rh-app rh-velo" onClick={ocupado ? undefined : onCerrar} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
      <div className="rh-hoja" onClick={e => e.stopPropagation()} style={caja}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
          <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 16 }}>{ya ? "Recopilación " + ya.nn : "Recopilación del " + (cuando ? nombreDia(cuando).toLowerCase() + " · " + horaDe(cuando) : "domingo")}</div>
          <span style={{ fontSize: 11, fontWeight: 700, color: COLOR_RECOP }}>{ya ? (recopSalio(ya) ? "Publicada" : "Programada") : "Hueco reservado"}</span>
        </div>
        {cuerpo}
        {prog && !ya && <div style={{ fontSize: 12.5, color: "var(--gold)" }}>{prog.paso}{prog.pct < 100 ? " " + prog.pct + "%" : "…"}</div>}
        <div className="rh-pie" style={{ display: "flex", gap: 8, justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap" }}>
          {ocupado && <span style={{ fontSize: 12, color: "var(--gold)", marginRight: "auto" }}>{ocupado}</span>}
          <button onClick={onCerrar} style={boton}>{ocupado ? "Seguir de fondo" : "Cerrar"}</button>
          {!ya && sePuede && nn && sub && sub.ok && !prog && <button onClick={programar} disabled={!!ocupado || !cuando} className="grad-gold" style={{ fontSize: 13, fontWeight: 700, padding: "8px 16px", borderRadius: 9, color: "#000" }}>Programar</button>}
        </div>
      </div>
    </div>, document.body);
}

/** (4-12) cómo se leyó el canal: si no fue entero, lo que sale «sin subir» está SIN COMPROBAR */
const haceTxt = (x) => { const m = Math.round((Date.now() - ms(x)) / 60000); return m < 2 ? "ahora" : m < 60 ? "hace " + m + " min" : m < 48 * 60 ? "hace " + Math.round(m / 60) + " h" : "hace " + Math.round(m / 1440) + " días"; };
export function LecturaCanal({ l }) {
  if (!l) return <div style={{ fontSize: 12, color: "var(--gold)", marginTop: 3 }}>El canal aún no se ha leído: lo que sale sin subir está sin comprobar.</div>;
  const otro = l.conectado && l.conectado.id && l.conectado.id !== CANAL_HISTORIAS;
  return (
    <div style={{ fontSize: 12, marginTop: 3, color: l.completo && !otro ? "var(--text-3)" : "var(--gold)" }}>
      {l.completo ? "Canal comprobado entero (" + l.n + " vídeos, " + haceTxt(l.cuando) + ")" : "Canal leído a medias (" + l.n + " vídeos, " + haceTxt(l.cuando) + "): lo que sale sin subir está sin comprobar"}
      {otro && <b style={{ color: "var(--red)" }}> · el permiso de YouTube es de «{l.conectado.title}», no de RandomHistorias</b>}
    </div>);
}
/** (4-12) La barra de cifras del Calendario en el perfil RandomHistorias: los Shorts de verdad (no las fichas del planificador) */
export function CifrasHistorias() {
  const [est, setEst] = useState(() => terminadasEstado());
  useEffect(() => { const f = () => setEst(terminadasEstado()); window.addEventListener("rs-terminadas", f); return () => window.removeEventListener("rs-terminadas", f); }, []);
  const items = planYt(est.filas, horasYt());
  const n = (fn) => items.filter(fn).length;
  const datos = [
    ["Shorts", items.length, "var(--text-2)"],
    ["publicados", n(i => i.estado === "publicado" || i.estado === "ya" || (i.estado === "programado" && i.cuando && i.cuando <= Date.now())), ESTADOS.publicado.color],
    ["programados", n(i => i.estado === "programado" && (!i.cuando || i.cuando > Date.now())), ESTADOS.programado.color],
    ["esperando a un PC", n(i => i.estado === "pedido" || i.estado === "subiendo"), ESTADOS.pedido.color],
    ["sin subir", n(i => i.estado === "propuesto" || i.estado === "error"), ESTADOS.propuesto.color],
  ];
  return (
    <div className="rs-kpis" style={{ marginBottom: 18 }}>
      {datos.map(([t, v, c]) => <span key={t} className="kpi"><span className="punto" style={{ background: c }} /><b>{v}</b>{t}</span>)}
    </div>);
}
function EstadoCanal({ pc }) {
  const [canal, setCanal] = useState(null);
  useEffect(() => {
    if (!pc || !ytIsConnected()) return;
    try { const c = JSON.parse(sessionStorage.getItem("rh_yt_canal") || "null"); if (c) { setCanal(c); return; } } catch (e) {}
    ytGetChannelStats().then(c => { if (c) { setCanal(c); try { sessionStorage.setItem("rh_yt_canal", JSON.stringify(c)); } catch (e) {} } }).catch(() => setCanal({ error: true }));
  }, [pc]);
  if (!pc) return <span style={{ fontSize: 12, color: "var(--text-3)" }}>Lo sube un PC</span>;
  const conectar = <button onClick={() => { try { sessionStorage.removeItem("rh_yt_canal"); } catch (e) {} ytStartAuth(); }} style={{ ...boton, padding: "5px 10px" }}>Conectar el canal</button>;
  if (!ytIsConnected()) return <span style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700, color: "var(--red)" }}>YouTube sin conectar en este perfil {conectar}</span>;
  if (!canal) return <span style={{ fontSize: 12, color: "var(--text-3)" }}>Mirando el canal…</span>;
  if (canal.error) return <span style={{ display: "inline-flex", gap: 8, alignItems: "center", fontSize: 12, fontWeight: 700, color: "var(--red)" }}>El permiso de YouTube falla {conectar}</span>;
  if (canal.id && canal.id !== CANAL_HISTORIAS) return <span style={{ display: "inline-flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 12, fontWeight: 700, color: "var(--red)" }}>Conectado a «{canal.title}», no a RandomHistorias: elige RandomHistorias en Google {conectar}</span>;
  return <span style={{ fontSize: 12, color: "var(--green)", fontWeight: 700 }}>Canal: {canal.title}</span>;
}

function TarjetaYt({ i, items, horas, recop, plantilla, pc, toast, onCerrar }) {
  const [titulo, setTitulo] = useState(() => tituloDe(i));
  const [desc, setDesc] = useState(() => descripcionDe(i, plantilla));
  const [cuando, setCuando] = useState(() => i.cuando || huecos(horas, Date.now(), 30, recop)[0]);
  const [mini, setMini] = useState(() => i.yt.mini || "entrega");
  const [arch, setArch] = useState(null);
  const [fotos, setFotos] = useState(null);
  const [ocupado, setOcupado] = useState("");
  const [elegirVideo, setElegirVideo] = useState(false);
  const [cambiaVideo, setCambiaVideo] = useState(false);
  const fijo = FIJOS.has(i.estado);
  const editaYt = i.estado === "programado" && i.yt.videoId;
  useEffect(() => { if (pc && SF().rhYtArchivos) SF().rhYtArchivos(i.nombre).then(setArch).catch(() => setArch({ aqui: false })); }, [i.nombre, pc]);
  // (4-12) también el hueco de la recopilación, marcado: si un domingo no hay recopilación, va un Short
  const libres = useMemo(() => [...huecos(horas, Date.now(), 21, recop), ...huecosRecop(recop, Date.now() + MARGEN, 21)].sort((a, b) => a - b)
    .filter(t => !items.some(x => x !== i && x.cuando && enMinuto(x.cuando) === enMinuto(t) && FIJOS.has(x.estado))).slice(0, 12), [items, horas, recop, i]);
  const aqui = !!(arch && arch.aqui);
  const fecha = cuando ? isoDia(new Date(cuando)) : "", hora = cuando ? horaDe(cuando) : "";
  const ponerFecha = (d, h) => { if (!d || !h) return; const t = new Date(d + "T" + h + ":00").getTime(); if (t) setCuando(t); };
  const sacarFotos = async () => {
    setOcupado("Sacando fotogramas…");
    try { const r = await SF().rhYtFotogramas(i.nombre); if (!r || !r.ok) throw new Error((r && r.error) || "No se pudo"); setFotos(r); }
    catch (e) { toast && toast("No se pudieron sacar fotogramas: " + e.message); } finally { setOcupado(""); }
  };
  const propia = (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = "";
    if (!f) return;
    if (f.size > 8 * 1024 * 1024) { toast && toast("Esa imagen es muy grande (máximo 8 MB)"); return; }
    const rd = new FileReader(); rd.onload = () => { _propias[i.nombre] = rd.result; setMini("propia"); }; rd.readAsDataURL(f);
  };
  const datos = () => ({ cuando, titulo: titulo.trim().slice(0, 100), descripcion: desc, mini });
  const guardar = async () => {
    setOcupado("Guardando…");
    try {
      if (editaYt) { if (!pc) throw new Error("Para cambiar uno ya programado, hazlo desde el PC"); await cambiarProgramado(i, datos()); toast && toast("Cambiado también en YouTube"); }
      else await ponerYtTerminada(i.nombre, { cuando: new Date(cuando).toISOString(), titulo: titulo.trim().slice(0, 100), descripcion: desc, mini: mini === "propia" ? "entrega" : mini, ...(i.estado === "error" ? { estado: null, error: null } : {}) });
      onCerrar();
    } catch (e) { toast && toast("No se pudo guardar: " + e.message); setOcupado(""); }
  };
  const programar = async () => {
    if (!titulo.trim()) { toast && toast("Ponle un título"); return; }
    if (!cuando || cuando < Date.now() + 15 * 60000) { toast && toast("Elige una hora de al menos 15 minutos desde ahora"); return; }
    if (aqui) {
      onCerrar();
      toast && toast("Subiendo «" + titulo.trim() + "» a YouTube…");
      subirYt(i.nombre, datos()).then(() => toast && toast("Programado: «" + titulo.trim() + "» sale el " + fechaLarga(cuando))).catch(e => toast && toast("No se pudo programar: " + e.message));
      return;
    }
    setOcupado("Mandándolo a un PC…");
    try {
      await ponerYtTerminada(i.nombre, { estado: "pedido", cuando: new Date(cuando).toISOString(), titulo: titulo.trim().slice(0, 100), descripcion: desc, mini: mini === "propia" ? "entrega" : mini, error: null });
      toast && toast("Hecho: lo sube el portátil o, si no está, el Ordenador (te llega un aviso)");
      onCerrar();
    } catch (e) { toast && toast("No se pudo: " + e.message); setOcupado(""); }
  };
  const corregida = () => {
    onCerrar();
    toast && toast("Subiendo la versión corregida de «" + tituloDe(i) + "»…");
    subirYt(i.nombre, { cuando: i.cuando, titulo: tituloDe(i), descripcion: descripcionDe(i), mini: i.yt.mini || "entrega", sustituye: i.yt.videoId })
      .then(() => toast && toast("Cambiado: la versión corregida sale el " + fechaLarga(i.cuando))).catch(e => toast && toast("No se pudo cambiar el vídeo: " + e.message));
  };
  const aMano = async () => {
    try { await navigator.clipboard.writeText(titulo.trim() + "\n\n" + desc); } catch (e) {}
    if (arch && arch.mp4 && SF().ytAbrir) SF().ytAbrir(arch.mp4);
    window.open("https://studio.youtube.com/", "_blank");
    toast && toast("Título y descripción copiados. Arrastra el vídeo de la carpeta a YouTube Studio y pon la miniatura");
  };
  const marcar = async (cambios, txt) => {
    setOcupado("Guardando…");
    try { await ponerYtTerminada(i.nombre, cambios); toast && toast(txt); onCerrar(); } catch (e) { toast && toast("No se pudo: " + e.message); setOcupado(""); }
  };
  const opcionMini = (clave, vista, texto) => {
    const on = clave === "propia" ? mini === "propia" : clave === "entrega" ? mini === "entrega" : mini && mini.seg === clave;
    return (
      <button key={String(clave)} onClick={() => setMini(clave === "propia" || clave === "entrega" ? clave : { seg: clave })} title={texto}
        style={{ padding: 0, borderRadius: 8, border: "2px solid " + (on ? "var(--gold)" : "transparent"), background: "none", flex: "none" }}>
        {vista ? <img src={vista} alt="" style={{ width: 58, height: 103, objectFit: "cover", borderRadius: 6, display: "block" }} /> : <span style={{ width: 58, height: 103, borderRadius: 6, background: "#111", display: "block" }} />}
      </button>);
  };
  const urlYt = i.yt.videoId ? "https://studio.youtube.com/video/" + i.yt.videoId + "/edit" : null;
  // en un portal: dentro de la vista (con su animación) el «fixed» se colocaba mal
  return ReactDOM.createPortal(
    <div className="rh-app rh-velo" onClick={ocupado ? undefined : onCerrar} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
      <div className="rh-hoja" onClick={e => e.stopPropagation()} style={{ width: 560, maxWidth: "100%", maxHeight: "94vh", overflowY: "auto", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
          <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 16, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.nombre}</div>
          <Chip estado={i.estado} />
        </div>
        {i.estado === "error" && i.yt.error && <div style={{ fontSize: 12.5, color: "var(--red)" }}>{i.yt.error}</div>}
        {(urlYt || i.yt.detectado) && <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12.5 }}>
          {i.yt.videoId && (i.estado === "publicado" || i.estado === "ya" || i.estado === "programado") && <a href={urlVideo(i.yt.videoId)} target="_blank" rel="noreferrer" style={{ color: "#60a5fa", fontWeight: 700 }}>Ver en YouTube</a>}
          {urlYt && <a href={urlYt} target="_blank" rel="noreferrer" style={{ color: "var(--gold)" }}>Abrir en YouTube Studio</a>}
          {i.cuando && (i.estado === "publicado" || i.estado === "ya") && <span style={{ color: "var(--text-3)" }}>Salió el {fechaLarga(i.cuando)}</span>}
          {i.yt.detectado && <span style={{ color: "var(--text-3)" }}>Reconocido en el canal{i.yt.tituloYt && textoNormal(i.yt.tituloYt) !== textoNormal(tituloDe(i)) ? " como «" + i.yt.tituloYt + "»" : ""}</span>}
        </div>}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <div className="rh-previa" style={{ flex: "none" }}>
            {aqui && arch.video ? <video src={arch.video} controls preload="metadata" style={{ width: "min(150px, 30vw)", aspectRatio: "9 / 16", height: "auto", borderRadius: 10, background: "#000", objectFit: "contain" }} />
              : miniDe(i) ? <img src={miniDe(i)} alt="" style={{ width: "min(150px, 30vw)", aspectRatio: "9 / 16", height: "auto", borderRadius: 10, objectFit: "cover" }} />
              : <div style={{ width: "min(150px, 30vw)", aspectRatio: "9 / 16", borderRadius: 10, background: "#111" }} />}
          </div>
          <div style={{ flex: 1, minWidth: 220, display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>Título <span style={{ fontSize: 11, color: "var(--text-3)" }}>{titulo.length}/100</span>
              <input value={titulo} onChange={e => setTitulo(e.target.value)} maxLength={100} style={campo} disabled={!!ocupado || (fijo && !editaYt)} /></label>
            {desc ? <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>Descripción <span style={{ fontSize: 11, color: "var(--text-3)" }}>los Shorts van sin descripción: bórrala si no la quieres</span>
              <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={3} maxLength={4900} style={{ ...campo, resize: "vertical" }} disabled={!!ocupado || (fijo && !editaYt)} /></label>
              : <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Sin descripción (los Shorts no llevan)</div>}
            <div className="rh-dia-hora" style={{ display: "flex", gap: 8 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, flex: 1 }}>Día
                <input type="date" value={fecha} min={isoDia(new Date())} onChange={e => ponerFecha(e.target.value, hora)} style={campo} disabled={!!ocupado || (fijo && !editaYt)} /></label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, flex: 1 }}>Hora
                <input type="time" value={hora} onChange={e => ponerFecha(fecha, e.target.value)} style={campo} disabled={!!ocupado || (fijo && !editaYt)} /></label>
            </div>
            {(!fijo || editaYt) && <select value="" onChange={e => e.target.value && setCuando(Number(e.target.value))} style={campo} disabled={!!ocupado}>
              <option value="">Llevarlo a un hueco libre…</option>
              {libres.map(t => <option key={t} value={t}>{nombreDia(t)} · {horaDe(t)}{esHuecoRecop(t, recop) ? " (hueco de la recopilación)" : ""}</option>)}
            </select>}
          </div>
        </div>
        {!fijo && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 12.5 }}>Miniatura <span style={{ color: "var(--text-3)", fontSize: 11.5 }}>
            {mini === "entrega" ? "· la de la entrega" : mini === "propia" ? "· imagen elegida" : mini && mini.seg != null ? "· fotograma del segundo " + Number(mini.seg).toFixed(1) : ""}</span></div>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
            {opcionMini("entrega", i.fila.mini, "La miniatura de la entrega")}
            {(fotos ? fotos.fotogramas : []).map(f => opcionMini(f.seg, f.vista, "Segundo " + f.seg))}
            {mini === "propia" && opcionMini("propia", _propias[i.nombre], "Imagen elegida")}
          </div>
          {aqui ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {!fotos && <button onClick={sacarFotos} disabled={!!ocupado} style={boton}>Ver fotogramas del vídeo</button>}
            <label style={{ ...boton, cursor: "pointer" }}>Subir una imagen…<input type="file" accept="image/png,image/jpeg" onChange={propia} style={{ display: "none" }} /></label>
          </div> : <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{pc ? (arch ? "Este Short no está en este equipo: para elegir un fotograma, ábrelo en el portátil." : "Buscando el vídeo…") : "Para elegir un fotograma o subir una imagen, hazlo desde el PC."}</div>}
          {fotos && !fotos.sinInterfaz && <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>No está la versión sin interfaz: los fotogramas salen del Short tal cual.</div>}
        </div>}
        <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>
          {fijo ? (editaYt ? "Ya está en YouTube en privado y sale solo a su hora. Lo que cambies aquí se cambia también allí." : i.estado === "pedido" ? "Lo subirá el portátil o, si no está, el Ordenador." : "")
            : aqui ? "Se sube ahora en privado y YouTube lo publica solo a esa hora, aunque el PC esté apagado."
            : "Lo sube el portátil o, si no está, el Ordenador (con el perfil RandomHistorias abierto). Te llega un aviso con el resultado."}
        </div>
        {cambiaVideo && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 12.5, border: "1px solid var(--border)", borderRadius: 10, padding: 10 }}>
          <span style={{ flex: 1, minWidth: 220 }}>Se sube el vídeo que hay ahora en la carpeta de entrega, a la misma hora y con el mismo título. El anterior se queda en YouTube en privado y sin hora.</span>
          <button onClick={() => setCambiaVideo(false)} style={boton}>No</button>
          <button onClick={corregida} className="grad-gold" style={{ fontSize: 13, fontWeight: 700, padding: "8px 16px", borderRadius: 9, color: "#000" }}>Sí, cambiar el vídeo</button>
        </div>}
        {elegirVideo && <ElegirVideo i={i} items={items} onCerrar={() => setElegirVideo(false)}
          onElegido={(v) => v ? marcar({ estado: "publicado", videoId: v.id, cuando: v.publishedAt || null, tituloYt: String(v.title || "").slice(0, 120), detectado: false, casado: "a mano", error: null }, "Apuntado: ya está en YouTube")
            : marcar({ estado: "ya", cuando: new Date(cuando).toISOString(), error: null }, "Apuntado como subido (sin enlace)")} />}
        <div className="rh-pie" style={{ display: "flex", gap: 8, justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap" }}>
          {ocupado && <span style={{ fontSize: 12, color: "var(--gold)", marginRight: "auto" }}>{ocupado}</span>}
          {!ocupado && (i.estado === "propuesto" || i.estado === "error") && <button onClick={() => marcar({ estado: "fuera", error: null }, "Fuera del plan: no se subirá")} style={{ ...boton, color: "var(--text-3)", marginRight: "auto" }}>No subir este</button>}
          {!ocupado && i.estado === "fuera" && <button onClick={() => marcar({ estado: null, cuando: null }, "De vuelta al plan")} style={{ ...boton, marginRight: "auto" }}>Volver al plan</button>}
          {!ocupado && i.estado === "pedido" && <button onClick={() => marcar({ estado: null }, "Cancelado: ya no se subirá solo")} style={{ ...boton, marginRight: "auto" }}>Cancelar el pedido</button>}
          {!ocupado && aqui && (i.estado === "propuesto" || i.estado === "error") && <button onClick={aMano} style={boton} title="Por si YouTube no deja subir desde la app">Subir a mano</button>}
          {!ocupado && !i.yt.videoId && i.estado !== "pedido" && i.estado !== "subiendo" && <button onClick={() => setElegirVideo(true)} style={boton}>Ya está subido</button>}
          {!ocupado && editaYt && aqui && !cambiaVideo && <button onClick={() => setCambiaVideo(true)} title="Sube el vídeo que hay ahora en la carpeta de entrega y deja el anterior en privado" style={{ ...boton, marginRight: "auto" }}>Subir la versión corregida</button>}
          <button onClick={onCerrar} disabled={!!ocupado} style={boton}>Cerrar</button>
          {(!fijo || editaYt) && <button onClick={guardar} disabled={!!ocupado} style={boton}>Guardar</button>}
          {!fijo && <button onClick={programar} disabled={!!ocupado || (pc && !arch)} className="grad-gold" style={{ fontSize: 13, fontWeight: 700, padding: "8px 16px", borderRadius: 9, color: "#000" }}>Programar</button>}
        </div>
      </div>
    </div>, document.body);
}

/** (4-12) «Ya está subido → elegir vídeo»: los vídeos del canal sin Short (de la última lectura, los más parecidos antes) o un enlace */
const idDeEnlace = (t) => { const x = String(t || "").trim(), m = x.match(/(?:shorts\/|[?&]v=|youtu\.be\/|live\/)([\w-]{11})/); return m ? m[1] : /^[\w-]{11}$/.test(x) ? x : null; };
function ElegirVideo({ i, items, onElegido, onCerrar }) {
  const [enlace, setEnlace] = useState("");
  const lista = useMemo(() => {
    const usados = new Set(items.map(x => x.yt.videoId).filter(Boolean));
    return videosCanalYt().filter(v => !usados.has(v.id)).map(v => ({ ...v, p: Math.max(parecido(tituloDe(i), v.title).j, parecido(i.nombre, v.title).j) }))
      .sort((a, b) => b.p - a.p || ms(b.publishedAt) - ms(a.publishedAt));
  }, [i, items]);
  const id = idDeEnlace(enlace);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 10, borderRadius: 10, background: "var(--card-2)", border: "1px solid var(--border)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline" }}>
        <b style={{ fontSize: 13 }}>¿Cuál es en el canal?</b>
        <button onClick={onCerrar} style={{ ...boton, padding: "4px 8px" }}>Cancelar</button>
      </div>
      {lista.length ? <div style={{ display: "flex", flexDirection: "column", gap: 4, maxHeight: 260, overflowY: "auto" }}>
        {lista.map(v => <button key={v.id} onClick={() => onElegido(v)} style={{ display: "flex", gap: 8, alignItems: "center", textAlign: "left", padding: 5, borderRadius: 8, border: "1px solid var(--border)", background: "var(--card)" }}>
          <img src={miniVideo(v.id)} alt="" loading="lazy" style={{ width: 36, height: 48, objectFit: "cover", borderRadius: 4, flex: "none" }} />
          <span style={{ minWidth: 0, flex: 1 }}><span style={{ display: "block", fontSize: 12.5, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.title}</span>
            <span style={{ fontSize: 11, color: "var(--text-3)" }}>{v.publishedAt ? fechaLarga(ms(v.publishedAt)) : "sin fecha"}</span></span>
        </button>)}
      </div> : <div style={{ fontSize: 12, color: "var(--text-3)" }}>Aquí no está la lista del canal (se lee en el PC). Pega el enlace del Short:</div>}
      <div style={{ display: "flex", gap: 6 }}>
        <input value={enlace} onChange={e => setEnlace(e.target.value)} placeholder="Enlace del Short en YouTube" style={campo} />
        <button disabled={!id} onClick={() => onElegido({ id, title: "", publishedAt: null })} style={{ ...boton, opacity: id ? 1 : 0.5 }}>Este</button>
      </div>
      <button onClick={() => onElegido(null)} style={{ ...boton, alignSelf: "flex-start", color: "var(--text-3)" }}>No tengo el enlace: apuntarlo como subido</button>
    </div>);
}

/** Ajustes → YouTube (en el PC): el horario, la plantilla y lo que le toca hacer a Manu una vez en Google. */
export function AjustesYoutube({ toast }) {
  const [horas, setHoras] = useState(() => horasYt());
  const [nueva, setNueva] = useState("12:10");
  const [recop, setRecop] = useState(() => recopYt());
  const [auto, setAuto] = useState(() => autoYt());
  const cambiarAuto = (v) => { const x = guardarAutoYt(v); setAuto(x); try { window.dispatchEvent(new Event("rs-yt-horario")); } catch (e) {} toast && toast(x ? "Anti-olvidos encendido" : "Anti-olvidos apagado"); };
  const cambiarRecop = (r) => { const v = guardarRecopYt(r); setRecop(v); try { window.dispatchEvent(new Event("rs-yt-horario")); } catch (e) {} toast && toast(v ? "Recopilación: los " + DIAS_LARGOS[v.dia] + " a las " + v.hora : "Sin hueco para la recopilación"); };
  const cambiarHoras = (l) => { const v = guardarHorasYt(l); setHoras(v); try { window.dispatchEvent(new Event("rs-yt-horario")); } catch (e) {} toast && toast("Horario: " + v.join(", ")); };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 14, borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)" }}>
      <div style={{ fontWeight: 800, fontSize: 14 }}>YouTube</div>
      <div><EstadoCanal pc /><LecturaCanal l={lecturaCanalYt()} /></div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ fontSize: 12.5 }}>Horario (hora de España): {horas.length === 1 ? "1 Short al día" : horas.length + " Shorts al día"}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {horas.map(h => <span key={h} style={{ display: "inline-flex", gap: 6, alignItems: "center", padding: "5px 8px", borderRadius: 8, background: "var(--card-2)", border: "1px solid var(--border)", fontSize: 13, fontWeight: 700 }}>
            {h}{horas.length > 1 && <button onClick={() => cambiarHoras(horas.filter(x => x !== h))} title="Quitar" style={{ color: "var(--text-3)", fontSize: 13, lineHeight: 1 }}>×</button>}</span>)}
          <input type="time" value={nueva} onChange={e => setNueva(e.target.value)} style={{ ...campo, width: 110 }} />
          <button onClick={() => cambiarHoras([...horas, nueva])} style={boton}>Añadir hora</button>
          {horas.join() !== horasDef().join() && <button onClick={() => cambiarHoras(horasDef())} style={{ ...boton, color: "var(--text-3)" }}>Volver a {horasDef().join(" y ")}</button>}
        </div>
        <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{Date.now() < INICIO_SERIE && horas.join() === horasDef().join() ? "Desde el 1 de enero, 1 capítulo al día (20:10). " : ""}Lo propuesto se recoloca solo; lo ya programado no se mueve. El móvil usa el horario del portátil.</div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ fontSize: 12.5 }}>Hueco de la recopilación (uno por semana: ahí no se propone ningún Short)</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          <select value={recop ? recop.dia : ""} onChange={e => cambiarRecop(e.target.value === "" ? null : { dia: +e.target.value, hora: (recop && recop.hora) || RECOP_DEF.hora })} style={{ ...campo, width: 150 }}>
            <option value="">Sin hueco</option>
            {[1, 2, 3, 4, 5, 6, 0].map(d => <option key={d} value={d}>{DIAS_LARGOS[d].charAt(0).toUpperCase() + DIAS_LARGOS[d].slice(1)}</option>)}
          </select>
          {recop && <select value={recop.hora} onChange={e => cambiarRecop({ dia: recop.dia, hora: e.target.value })} style={{ ...campo, width: 110 }}>
            {[...new Set([...horas, recop.hora])].sort().map(h => <option key={h} value={h}>{h}</option>)}
          </select>}
        </div>
        <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Si esa semana no hay recopilación, arrastra un Short a su hueco en el calendario.</div>
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 12.5, cursor: "pointer" }}>
        <input type="checkbox" checked={auto} onChange={e => cambiarAuto(e.target.checked)} style={{ marginTop: 2 }} />
        <span><b>Anti-olvidos:</b> una hora antes de su hueco, si un Short propuesto no está programado, te llega un aviso al móvil. Si media hora antes sigue sin programar, lo programa solo el equipo que esté encendido (primero el portátil; si no, el ordenador, que lo baja de Drive), con su título y su miniatura. Ese equipo necesita YouTube conectado al canal RandomHistorias. Si ninguno puede, el Short pasa al siguiente hueco libre. Se activa o desactiva en cada equipo.</span>
      </label>
      <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Los Shorts se suben solo con su título y su miniatura, sin descripción. La descripción solo la llevan las recopilaciones (la que se hace al montarlas).</div>
      <details style={{ fontSize: 12.5, color: "var(--text-2)" }}>
        <summary style={{ cursor: "pointer", fontWeight: 700, color: "var(--text)" }}>Lo que hay que hacer una vez en Google (lo haces tú)</summary>
        <ol style={{ margin: "8px 0 0 18px", display: "flex", flexDirection: "column", gap: 6, lineHeight: 1.45 }}>
          <li>En este PC, con el perfil RandomHistorias, conecta YouTube y, en el selector de Google, elige el canal RandomHistorias (no RDeRandom). Arriba tiene que salir «Canal: RandomHistorias». La conexión de RDeRandom no se toca: cada perfil guarda la suya.</li>
          <li>console.cloud.google.com, proyecto de RandomStudio → API y servicios → Biblioteca → «YouTube Data API v3» activada.</li>
          <li>Solo si la conexión caduca cada semana: API y servicios → Pantalla de consentimiento de OAuth (Audiencia) → «Publicar app», para pasarla de «Prueba» a «En producción».</li>
          <li>Si un vídeo sigue en privado pasada su hora: en Google Cloud, comprueba que la app (el ID de cliente de OAuth) es la misma que usa RDeRandom. Es la misma conexión y el mismo proyecto, así que no hace falta pedir nada más.</li>
          <li>Mientras tanto, «Subir a mano» en cada Short abre la carpeta y YouTube Studio con el título y la descripción copiados; luego «Ya lo subí».</li>
        </ol>
      </details>
    </div>);
}
