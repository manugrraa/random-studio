/* (3-12-2026, Manu: «se me olvida subirlos y tengo muchos acumulados») SUBIR Y PROGRAMAR LOS SHORTS DE RANDOMHISTORIAS
 * EN YOUTUBE desde la app. Nada se sube sin su OK: cada vídeo tiene su botón «Programar».
 *
 *  - Cada Short terminado sale como «propuesto» en el siguiente hueco libre del horario (Ajustes → YouTube; de partida
 *    17:10, 20:10 y 23:10). Se puede mover a otro hueco o a otra fecha y hora.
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
import { getSyncCode, ytAuthHeader, ytEnsureToken, ytGetChannelStats, ytGetTokens, ytIsConnected, ytListUploadsFull, ytSetThumbnail, ytUpdateSchedule, ytUpdateVideoMeta } from "./datos";
import { ponerYtTerminada, sincronizarTerminadas, terminadasEstado } from "./remoto";
import { avisar } from "./avisos";
import { HORAS_DEF, PLANTILLA_DEF, guardarHorasYt, guardarPlantillaYt, horasYt, plantillaYt } from "./yt_horario";

const SF = () => window.studioFS || {};
const anotar = (ambito, texto) => { try { const s = SF(); if (s.registro) s.registro(ambito, texto); } catch (e) {} };
export const esPerfilHistorias = () => /-randomhistorias$/.test(getSyncCode() || "");
const ms = (x) => (x ? Date.parse(x) || 0 : 0);
const pad = (n) => String(n).padStart(2, "0");
const isoDia = (d) => d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
const horaDe = (t) => { const d = new Date(t); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const enMinuto = (t) => Math.round(t / 60000);
const MARGEN = 45 * 60000;                // un hueco necesita al menos 45 min por delante (subida + proceso de YouTube)

export const ESTADOS = {
  propuesto: { txt: "Propuesto", color: "var(--text-3)" },
  pedido: { txt: "Esperando al portátil", color: "var(--gold)" },
  subiendo: { txt: "Subiendo", color: "var(--gold)" },
  programado: { txt: "Programado", color: "var(--green)" },
  publicado: { txt: "Publicado", color: "#60a5fa" },
  ya: { txt: "Subido a mano", color: "#60a5fa" },
  error: { txt: "Error", color: "var(--red)" },
  fuera: { txt: "Fuera del plan", color: "var(--text-3)" },
};
const FIJOS = new Set(["pedido", "subiendo", "programado", "publicado", "ya"]);

/** Los huecos del horario a partir de ahora (los primeros `dias` días). */
function huecos(horas, ahora, dias) {
  const out = [], base = new Date(ahora); base.setHours(0, 0, 0, 0);
  for (let d = 0; d < dias; d++) {
    const dia = new Date(base); dia.setDate(base.getDate() + d);
    for (const h of horas) {
      const [hh, mm] = h.split(":").map(Number);
      const t = new Date(dia); t.setHours(hh, mm, 0, 0);
      if (t.getTime() >= ahora + MARGEN) out.push(t.getTime());
    }
  }
  return out;
}

/** El plan: cada Short con su estado y su hora. Los que no tienen hora fija van, del más antiguo al más nuevo, al
 * siguiente hueco libre. Mismo resultado en todos los equipos con el mismo horario. */
export function planYt(filas, horas, ahora = Date.now()) {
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
  if (sinHora.length) {
    const libres = huecos(horas, ahora, Math.ceil(sinHora.length / Math.max(1, horas.length)) + 60).filter(t => !ocupado.has(enMinuto(t)));
    sinHora.forEach((i, k) => { if (libres[k]) { i.cuando = libres[k]; i.propuesto = true; } });
  }
  return items;
}
/** Huecos de las próximas `horasVista` horas sin nada programado de verdad (lo propuesto no cuenta). */
export function huecosLibres(items, horas, ahora = Date.now(), horasVista = 24) {
  const reales = new Set(items.filter(i => FIJOS.has(i.estado) && i.cuando).map(i => enMinuto(i.cuando)));
  return huecos(horas, ahora, 3).filter(t => t <= ahora + horasVista * 3600000 && !reales.has(enMinuto(t)));
}
const tituloDe = (i) => (i.yt.titulo || i.nombre).slice(0, 100);
const descripcionDe = (i, plantilla) => i.yt.descripcion != null ? i.yt.descripcion : (plantilla || PLANTILLA_DEF).split("{titulo}").join(tituloDe(i));
const fechaLarga = (t) => new Date(t).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }) + " a las " + horaDe(t);

/* ------------------------------------------------------------------ la subida (en un PC que tiene el vídeo) */
const _propias = {};                 // nombre → dataUrl de una miniatura elegida a mano en este equipo
const _enCurso = new Map();          // nombre → { pct, paso }
const avisarProgreso = () => { try { window.dispatchEvent(new Event("rs-yt-progreso")); } catch (e) {} };
export const progresoYt = (nombre) => _enCurso.get(nombre) || null;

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
  const cuando = Number(datos.cuando);
  if (!cuando || cuando < Date.now() + 15 * 60000) throw new Error("Elige una hora de al menos 15 minutos desde ahora");
  const arch = await sf.rhYtArchivos(nombre);
  if (!arch || !arch.aqui) throw new Error("El vídeo no está en este equipo");
  const titulo = String(datos.titulo || nombre).replace(/[<>]/g, "").trim().slice(0, 100) || nombre.slice(0, 100);
  const descripcion = String(datos.descripcion || "").replace(/[<>]/g, "").slice(0, 4900);
  _enCurso.set(nombre, { pct: 0, paso: "Subiendo" }); avisarProgreso();
  await ponerYtTerminada(nombre, { estado: "subiendo", cuando: new Date(cuando).toISOString(), titulo, descripcion, mini: datos.mini || null, error: null }).catch(() => {});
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
    await ponerYtTerminada(nombre, { estado: "error", error: msg.slice(0, 300) }).catch(() => {});
    avisar("No se pudo programar", "«" + titulo + "»: " + msg.slice(0, 160), "yt-" + nombre);
    throw new Error(msg);
  }
  if (off) off();
  await ponerYtTerminada(nombre, { estado: "programado", videoId, subido: new Date().toISOString(), error: null }).catch(() => {});
  avisar("Short programado", "«" + titulo + "» sale el " + fechaLarga(cuando), "yt-" + nombre);
  // la miniatura, cuando YouTube termine de procesarlo (de fondo: la subida ya está hecha)
  _enCurso.set(nombre, { pct: 100, paso: "Poniendo la miniatura" }); avisarProgreso();
  (async () => {
    let aviso = null;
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
    } catch (e) { aviso = "miniatura: " + (e.message || e); }
    _enCurso.delete(nombre); avisarProgreso();
    await ponerYtTerminada(nombre, { aviso }).catch(() => {});
    if (aviso) avisar("Programado, pero falta algo", "«" + titulo + "»: " + aviso, "yt-mini-" + nombre);
  })();
  return videoId;
}

/** Cambiar en YouTube la hora o el texto de un Short ya programado (desde un PC con el permiso). */
export async function cambiarProgramado(i, cambios) {
  if (!ytIsConnected() || !(await ytEnsureToken())) throw new Error("Conecta YouTube en este perfil para cambiarlo");
  if (cambios.cuando && enMinuto(cambios.cuando) !== enMinuto(i.cuando)) {
    if (cambios.cuando < Date.now() + 15 * 60000) throw new Error("Elige una hora de al menos 15 minutos desde ahora");
    await ytUpdateSchedule(i.yt.videoId, new Date(cambios.cuando).toISOString());
  }
  if ((cambios.titulo != null && cambios.titulo !== tituloDe(i)) || (cambios.descripcion != null && cambios.descripcion !== i.yt.descripcion))
    await ytUpdateVideoMeta(i.yt.videoId, { title: cambios.titulo, description: cambios.descripcion });
  await ponerYtTerminada(i.nombre, { cuando: new Date(cambios.cuando || i.cuando).toISOString(), titulo: cambios.titulo, descripcion: cambios.descripcion });
}

/* ------------------------------------------------------------------ de fondo (solo el portátil, perfil RandomHistorias) */
const K_FONDO = "rh_yt_fondo";
const leerFondo = () => { try { return JSON.parse(localStorage.getItem(K_FONDO) || "{}"); } catch (e) { return {}; } };
const guardarFondo = (x) => { try { localStorage.setItem(K_FONDO, JSON.stringify(x)); } catch (e) {} };
const normal = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "");
let _fondo = null, _origen = null, _origenCuando = 0, _vuelta = false;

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
    if (!_origen) return;                                  // los pedidos y las comprobaciones, solo en el portátil
    const est = terminadasEstado(), horas = horasYt(), ahora = Date.now();
    const items = planYt(est.filas, horas, ahora);
    const fondo = leerFondo();
    // 1) lo pedido desde el móvil u otro equipo: de uno en uno
    const pedido = items.find(i => i.estado === "pedido" && !_enCurso.has(i.nombre));
    if (pedido && ytIsConnected()) {
      const cuando = pedido.cuando && pedido.cuando > ahora + 15 * 60000 ? pedido.cuando : (huecosLibres(items, horas, ahora, 24 * 30)[0] || null);
      try { await subirYt(pedido.nombre, { cuando, titulo: tituloDe(pedido), descripcion: descripcionDe(pedido, plantillaYt()), mini: pedido.yt.mini }); }
      catch (e) { anotar("youtube", "no pude programar «" + pedido.nombre + "»: " + (e.message || e)); }
      return;
    }
    // 2) una subida que se cortó (la app se cerró a medias): vuelve a error para reintentarla
    for (const i of items) if (i.estado === "subiendo" && !_enCurso.has(i.nombre) && ahora - ms(i.yt.cambio) > 40 * 60000)
      await ponerYtTerminada(i.nombre, { estado: "error", error: "La subida se cortó: vuelve a programarlo" }).catch(() => {});
    if (!ytIsConnected()) return;
    // 3) cada hora: ¿ya se publicaron los programados que tocaban? (una llamada para hasta 50)
    if (ahora - (fondo.comprobado || 0) > 3600000) {
      fondo.comprobado = ahora; guardarFondo(fondo);
      const toca = items.filter(i => i.estado === "programado" && i.yt.videoId && i.cuando && i.cuando < ahora - 10 * 60000).slice(0, 50);
      if (toca.length && await ytEnsureToken()) {
        try {
          const r = await fetch("https://www.googleapis.com/youtube/v3/videos?part=status&id=" + toca.map(i => i.yt.videoId).join(","), { headers: ytAuthHeader() });
          if (r.ok) {
            const vs = (await r.json()).items || [];
            for (const i of toca) {
              const v = vs.find(x => x.id === i.yt.videoId), st = (v && v.status) || {};
              if (!v) await ponerYtTerminada(i.nombre, { estado: "error", error: "Ya no está en YouTube (¿lo borraste?)" });
              else if (st.privacyStatus === "public" || st.privacyStatus === "unlisted") await ponerYtTerminada(i.nombre, { estado: "publicado" });
              else if (st.uploadStatus === "rejected" || st.uploadStatus === "failed") await ponerYtTerminada(i.nombre, { estado: "error", error: "YouTube lo rechazó: " + (st.rejectionReason || st.failureReason || "sin motivo") });
              else if (i.cuando < ahora - 3 * 3600000)
                await ponerYtTerminada(i.nombre, { estado: "error", error: "Sigue en privado pasada su hora. Si pasa con todos, YouTube bloquea las subidas de la app hasta que apruebe la auditoría: súbelo a mano y mira Ajustes → YouTube." });
            }
          }
        } catch (e) {}
      }
    }
    // 4) una vez al día: los que ya subiste a mano (mismo título en el canal) no se proponen
    if (ahora - (fondo.canal || 0) > 20 * 3600000) {
      fondo.canal = ahora; guardarFondo(fondo);
      try {
        const subidos = await ytListUploadsFull(200);
        const por = new Map(subidos.map(v => [normal(v.title), v]));
        for (const i of items.filter(x => x.estado === "propuesto" || x.estado === "error")) {
          const v = por.get(normal(tituloDe(i))) || por.get(normal(i.nombre));
          if (!v) continue;
          const pub = v.privacyStatus === "public";
          await ponerYtTerminada(i.nombre, { estado: pub ? "publicado" : (v.publishAt ? "programado" : "ya"), videoId: v.id, cuando: v.publishAt || v.publishedAt || null, detectado: true, error: null });
        }
      } catch (e) { anotar("youtube", "no pude leer el canal: " + (e.message || e)); }
    }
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
const Chip = ({ estado, extra }) => { const e = ESTADOS[estado] || ESTADOS.propuesto; return <span style={{ fontSize: 11, fontWeight: 700, color: e.color, whiteSpace: "nowrap" }}>{e.txt}{extra ? " · " + extra : ""}</span>; };
const nombreDia = (t) => { const d = new Date(t), hoy = isoDia(new Date()), man = isoDia(new Date(Date.now() + 86400000)); const k = isoDia(d); const s = d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }); return k === hoy ? "Hoy, " + s : k === man ? "Mañana, " + s : s.charAt(0).toUpperCase() + s.slice(1); };

/** El horario y la plantilla que usa este dispositivo: en el PC los suyos; en el móvil, los que publica el portátil. */
function useHorario(equipos) {
  const [v, setV] = useState(0);
  useEffect(() => { const h = () => setV(x => x + 1); window.addEventListener("rs-yt-horario", h); return () => window.removeEventListener("rs-yt-horario", h); }, []);
  return useMemo(() => {
    if (SF().terminadasLocales) return { horas: horasYt(), plantilla: plantillaYt(), de: "este equipo" };
    const conYt = (equipos || []).filter(e => e.datos && e.datos.ytHistorias && Array.isArray(e.datos.ytHistorias.horas));
    const e = conYt.find(x => /port[aá]til/i.test(x.nombre || "")) || conYt[0];
    return e ? { horas: e.datos.ytHistorias.horas, plantilla: e.datos.ytHistorias.plantilla || PLANTILLA_DEF, de: e.nombre } : { horas: HORAS_DEF, plantilla: PLANTILLA_DEF, de: null };
  }, [equipos, v]);   // eslint-disable-line react-hooks/exhaustive-deps
}

export function ProgramarHistorias({ toast, equipos, cabecera }) {
  const [est, setEst] = useState(() => terminadasEstado());
  const [, setTic] = useState(0);
  const [vista, setVista] = useState("proximos");
  const [dias, setDias] = useState(7);
  const [abierta, setAbierta] = useState(null);
  const [arrastro, setArrastro] = useState(null);
  const [encima, setEncima] = useState(null);
  const [ajustes, setAjustes] = useState(false);
  const pc = !!SF().terminadasLocales;
  const { horas, plantilla, de } = useHorario(equipos);
  useEffect(() => {
    const f = () => setEst(terminadasEstado()), g = () => setTic(x => x + 1);
    window.addEventListener("rs-terminadas", f); window.addEventListener("rs-yt-progreso", g);
    sincronizarTerminadas().then(f).catch(() => {});
    const reloj = setInterval(g, 60000);
    return () => { window.removeEventListener("rs-terminadas", f); window.removeEventListener("rs-yt-progreso", g); clearInterval(reloj); };
  }, []);
  const ahora = Date.now();
  const items = useMemo(() => planYt(est.filas, horas, ahora), [est, horas, Math.floor(ahora / 60000)]);   // eslint-disable-line react-hooks/exhaustive-deps
  const libres = useMemo(() => huecos(horas, ahora, dias).filter(t => !items.some(i => i.cuando && enMinuto(i.cuando) === enMinuto(t) && i.estado !== "fuera" && i.estado !== "ya")), [items, horas, dias]);   // eslint-disable-line react-hooks/exhaustive-deps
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
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([k, l]) => [k, l.sort((a, b) => a.t - b.t)]);
  }, [vista, lista, libres]);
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
          <div style={{ fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={tituloDe(i)}>{tituloDe(i)}</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 2, flexWrap: "wrap" }}>
            <Chip estado={i.estado} extra={p ? p.paso + (p.pct < 100 ? " " + p.pct + "%" : "") : i.caducada ? "su hora ya pasó" : null} />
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
    <div className="fade-in" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {cabecera}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 10 }}>
        <div>
          <h2 style={{ fontSize: 19, fontWeight: 700 }}>Subir a YouTube</h2>
          <p style={{ fontSize: 12.5, color: "var(--text-2)", marginTop: 3 }}>
            {porProgramar ? (porProgramar === 1 ? "1 Short por programar" : porProgramar + " Shorts por programar") : "Todo programado"}
            {" · horario " + horas.join(", ")}{!pc && de ? " (del " + de + ")" : ""}
            {pc && <span className="hint-desktop"> · arrastra un Short a otro hueco para moverlo</span>}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <EstadoCanal pc={pc} />
          {pc && <button onClick={() => setAjustes(a => !a)} style={boton}>{ajustes ? "Cerrar ajustes" : "Ajustes de YouTube"}</button>}
        </div>
      </div>
      {ajustes && pc && <AjustesYoutube toast={toast} />}
      <div className="rs-seg rh-desliza" style={{ maxWidth: "100%", alignSelf: "flex-start" }}>
        {[["proximos", "Próximos"], ["errores", "Con error" + (errores.length ? " (" + errores.length + ")" : "")], ["publicados", "Publicados"], ["fuera", "Fuera del plan"]].map(([k, t]) =>
          <button key={k} onClick={() => setVista(k)} className={vista === k ? "on" : ""}>{t}</button>)}
      </div>
      {est.error && <div style={{ fontSize: 12.5, color: "var(--red)" }}>No se pudo leer la lista: {est.error}</div>}
      {grupos && grupos.map(([k, l]) => (
        <div key={k} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".05em", marginTop: 4 }}>{nombreDia(l[0].t)}</div>
          {l.map(x => x.libre
            ? <div key={"h" + x.t} onDragOver={e => { if (arrastro) { e.preventDefault(); setEncima(x.t); } }} onDragLeave={() => setEncima(y => y === x.t ? null : y)} onDrop={e => { e.preventDefault(); soltar(x.t); }}
                style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 8px", borderRadius: 10, border: "1px dashed " + (encima === x.t ? "var(--gold)" : "var(--border)"), background: encima === x.t ? "rgba(212,175,55,0.12)" : "transparent", color: "var(--text-3)", fontSize: 12.5 }}>
                <b style={{ width: 44 }}>{horaDe(x.t)}</b>Hueco libre</div>
            : fila(x.i, x.t))}
        </div>))}
      {grupos && !grupos.length && <div style={{ fontSize: 13, color: "var(--text-3)" }}>No hay nada en estos días.</div>}
      {vista === "proximos" && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button onClick={() => setDias(d => d + 7)} style={boton}>Ver 7 días más</button>
        {sinHueco > 0 && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{sinHueco} sin hueco todavía</span>}
        {items.some(i => i.estado === "propuesto" && i.cuando >= ahora + dias * 86400000) && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{items.filter(i => i.estado === "propuesto" && i.cuando >= ahora + dias * 86400000).length} propuestos más adelante</span>}
      </div>}
      {!grupos && lista.map(i => fila(i, i.cuando))}
      {!grupos && !lista.length && <div style={{ fontSize: 13, color: "var(--text-3)" }}>{vista === "errores" ? "Ningún error." : vista === "publicados" ? "Aún no hay ninguno publicado desde aquí." : "Ninguno fuera del plan."}</div>}
      {abiertaItem && <TarjetaYt i={abiertaItem} items={items} horas={horas} plantilla={plantilla} pc={pc} toast={toast} onCerrar={() => setAbierta(null)} />}
    </div>);
}

function EstadoCanal({ pc }) {
  const [canal, setCanal] = useState(null);
  useEffect(() => {
    if (!pc || !ytIsConnected()) return;
    try { const c = JSON.parse(sessionStorage.getItem("rh_yt_canal") || "null"); if (c) { setCanal(c); return; } } catch (e) {}
    ytGetChannelStats().then(c => { if (c) { setCanal(c); try { sessionStorage.setItem("rh_yt_canal", JSON.stringify(c)); } catch (e) {} } }).catch(() => setCanal({ error: true }));
  }, [pc]);
  if (!pc) return <span style={{ fontSize: 12, color: "var(--text-3)" }}>Lo sube el portátil</span>;
  if (!ytIsConnected()) return <span style={{ fontSize: 12, fontWeight: 700, color: "var(--red)" }}>YouTube sin conectar en este perfil</span>;
  if (!canal) return <span style={{ fontSize: 12, color: "var(--text-3)" }}>Mirando el canal…</span>;
  if (canal.error) return <span style={{ fontSize: 12, fontWeight: 700, color: "var(--red)" }}>El permiso de YouTube falla: vuelve a conectarlo</span>;
  return <span style={{ fontSize: 12, color: "var(--green)", fontWeight: 700 }}>Canal: {canal.title}</span>;
}

function TarjetaYt({ i, items, horas, plantilla, pc, toast, onCerrar }) {
  const [titulo, setTitulo] = useState(() => tituloDe(i));
  const [desc, setDesc] = useState(() => descripcionDe(i, plantilla));
  const [cuando, setCuando] = useState(() => i.cuando || huecos(horas, Date.now(), 30)[0]);
  const [mini, setMini] = useState(() => i.yt.mini || "entrega");
  const [arch, setArch] = useState(null);
  const [fotos, setFotos] = useState(null);
  const [ocupado, setOcupado] = useState("");
  const fijo = FIJOS.has(i.estado);
  const editaYt = i.estado === "programado" && i.yt.videoId;
  useEffect(() => { if (pc && SF().rhYtArchivos) SF().rhYtArchivos(i.nombre).then(setArch).catch(() => setArch({ aqui: false })); }, [i.nombre, pc]);
  const libres = useMemo(() => huecos(horas, Date.now(), 21).filter(t => !items.some(x => x !== i && x.cuando && enMinuto(x.cuando) === enMinuto(t) && FIJOS.has(x.estado))).slice(0, 12), [items, horas, i]);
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
    setOcupado("Mandándolo al portátil…");
    try {
      await ponerYtTerminada(i.nombre, { estado: "pedido", cuando: new Date(cuando).toISOString(), titulo: titulo.trim().slice(0, 100), descripcion: desc, mini: mini === "propia" ? "entrega" : mini, error: null });
      toast && toast("Hecho: el portátil lo sube en cuanto lo vea (te llega un aviso)");
      onCerrar();
    } catch (e) { toast && toast("No se pudo: " + e.message); setOcupado(""); }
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
    <div onClick={ocupado ? undefined : onCerrar} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
      <div onClick={e => e.stopPropagation()} style={{ width: 560, maxWidth: "100%", maxHeight: "94vh", overflowY: "auto", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 12, boxSizing: "border-box" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "baseline" }}>
          <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 16, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.nombre}</div>
          <Chip estado={i.estado} />
        </div>
        {i.estado === "error" && i.yt.error && <div style={{ fontSize: 12.5, color: "var(--red)" }}>{i.yt.error}</div>}
        {urlYt && <a href={urlYt} target="_blank" rel="noreferrer" style={{ fontSize: 12.5, color: "var(--gold)" }}>Abrir en YouTube Studio</a>}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <div style={{ flex: "none" }}>
            {aqui && arch.video ? <video src={arch.video} controls preload="metadata" style={{ width: "min(150px, 30vw)", aspectRatio: "9 / 16", height: "auto", borderRadius: 10, background: "#000", objectFit: "contain" }} />
              : i.fila.mini ? <img src={i.fila.mini} alt="" style={{ width: "min(150px, 30vw)", aspectRatio: "9 / 16", height: "auto", borderRadius: 10, objectFit: "cover" }} />
              : <div style={{ width: "min(150px, 30vw)", aspectRatio: "9 / 16", borderRadius: 10, background: "#111" }} />}
          </div>
          <div style={{ flex: 1, minWidth: 220, display: "flex", flexDirection: "column", gap: 8 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>Título <span style={{ fontSize: 11, color: "var(--text-3)" }}>{titulo.length}/100</span>
              <input value={titulo} onChange={e => setTitulo(e.target.value)} maxLength={100} style={campo} disabled={!!ocupado || (fijo && !editaYt)} /></label>
            <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5 }}>Descripción
              <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={5} maxLength={4900} style={{ ...campo, resize: "vertical" }} disabled={!!ocupado || (fijo && !editaYt)} /></label>
            <div style={{ display: "flex", gap: 8 }}>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, flex: 1 }}>Día
                <input type="date" value={fecha} min={isoDia(new Date())} onChange={e => ponerFecha(e.target.value, hora)} style={campo} disabled={!!ocupado || (fijo && !editaYt)} /></label>
              <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, flex: 1 }}>Hora
                <input type="time" value={hora} onChange={e => ponerFecha(fecha, e.target.value)} style={campo} disabled={!!ocupado || (fijo && !editaYt)} /></label>
            </div>
            {(!fijo || editaYt) && <select value="" onChange={e => e.target.value && setCuando(Number(e.target.value))} style={campo} disabled={!!ocupado}>
              <option value="">Llevarlo a un hueco libre…</option>
              {libres.map(t => <option key={t} value={t}>{nombreDia(t)} · {horaDe(t)}</option>)}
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
          {fijo ? (editaYt ? "Ya está en YouTube en privado y sale solo a su hora. Lo que cambies aquí se cambia también allí." : i.estado === "pedido" ? "El portátil lo subirá en cuanto lo vea." : "")
            : aqui ? "Se sube ahora en privado y YouTube lo publica solo a esa hora, aunque el PC esté apagado."
            : "Lo sube el portátil (tiene todos los Shorts) en cuanto lo vea. Te llega un aviso con el resultado."}
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", alignItems: "center", flexWrap: "wrap" }}>
          {ocupado && <span style={{ fontSize: 12, color: "var(--gold)", marginRight: "auto" }}>{ocupado}</span>}
          {!ocupado && (i.estado === "propuesto" || i.estado === "error") && <button onClick={() => marcar({ estado: "fuera", error: null }, "Fuera del plan: no se subirá")} style={{ ...boton, color: "var(--text-3)", marginRight: "auto" }}>No subir este</button>}
          {!ocupado && i.estado === "fuera" && <button onClick={() => marcar({ estado: null, cuando: null }, "De vuelta al plan")} style={{ ...boton, marginRight: "auto" }}>Volver al plan</button>}
          {!ocupado && i.estado === "pedido" && <button onClick={() => marcar({ estado: null }, "Cancelado: ya no se subirá solo")} style={{ ...boton, marginRight: "auto" }}>Cancelar el pedido</button>}
          {!ocupado && aqui && (i.estado === "propuesto" || i.estado === "error") && <button onClick={aMano} style={boton} title="Por si YouTube no deja subir desde la app">Subir a mano</button>}
          {!ocupado && (i.estado === "propuesto" || i.estado === "error") && <button onClick={() => marcar({ estado: "ya", cuando: new Date(cuando).toISOString(), error: null }, "Apuntado como subido a mano")} style={boton}>Ya lo subí</button>}
          <button onClick={onCerrar} disabled={!!ocupado} style={boton}>Cerrar</button>
          {(!fijo || editaYt) && <button onClick={guardar} disabled={!!ocupado} style={boton}>Guardar</button>}
          {!fijo && <button onClick={programar} disabled={!!ocupado || (pc && !arch)} className="grad-gold" style={{ fontSize: 13, fontWeight: 700, padding: "8px 16px", borderRadius: 9, color: "#000" }}>Programar</button>}
        </div>
      </div>
    </div>, document.body);
}

/** Ajustes → YouTube (en el PC): el horario, la plantilla y lo que le toca hacer a Manu una vez en Google. */
export function AjustesYoutube({ toast }) {
  const [horas, setHoras] = useState(() => horasYt());
  const [plant, setPlant] = useState(() => plantillaYt());
  const [nueva, setNueva] = useState("12:10");
  const cambiarHoras = (l) => { const v = guardarHorasYt(l); setHoras(v); try { window.dispatchEvent(new Event("rs-yt-horario")); } catch (e) {} toast && toast("Horario: " + v.join(", ")); };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 14, borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)" }}>
      <div style={{ fontWeight: 800, fontSize: 14 }}>YouTube</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ fontSize: 12.5 }}>Horario (hora de España): {horas.length === 1 ? "1 Short al día" : horas.length + " Shorts al día"}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
          {horas.map(h => <span key={h} style={{ display: "inline-flex", gap: 6, alignItems: "center", padding: "5px 8px", borderRadius: 8, background: "var(--card-2)", border: "1px solid var(--border)", fontSize: 13, fontWeight: 700 }}>
            {h}{horas.length > 1 && <button onClick={() => cambiarHoras(horas.filter(x => x !== h))} title="Quitar" style={{ color: "var(--text-3)", fontSize: 13, lineHeight: 1 }}>×</button>}</span>)}
          <input type="time" value={nueva} onChange={e => setNueva(e.target.value)} style={{ ...campo, width: 110 }} />
          <button onClick={() => cambiarHoras([...horas, nueva])} style={boton}>Añadir hora</button>
          {horas.join() !== HORAS_DEF.join() && <button onClick={() => cambiarHoras(HORAS_DEF)} style={{ ...boton, color: "var(--text-3)" }}>Volver a 17:10, 20:10 y 23:10</button>}
        </div>
        <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Lo propuesto se recoloca solo; lo ya programado no se mueve. El móvil usa el horario del portátil.</div>
      </div>
      <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5 }}>Descripción de plantilla <span style={{ fontSize: 11, color: "var(--text-3)" }}>{"{titulo}"} se cambia por el título del Short</span>
        <textarea value={plant} onChange={e => setPlant(e.target.value)} onBlur={() => { guardarPlantillaYt(plant); try { window.dispatchEvent(new Event("rs-yt-horario")); } catch (e) {} }} rows={4} style={{ ...campo, resize: "vertical" }} /></label>
      <details style={{ fontSize: 12.5, color: "var(--text-2)" }}>
        <summary style={{ cursor: "pointer", fontWeight: 700, color: "var(--text)" }}>Lo que hay que hacer una vez en Google (lo haces tú)</summary>
        <ol style={{ margin: "8px 0 0 18px", display: "flex", flexDirection: "column", gap: 6, lineHeight: 1.45 }}>
          <li>En este PC, con el perfil RandomHistorias: Configuración → Cuentas → conectar YouTube con la cuenta del canal RandomHistorias. Arriba tiene que salir «Canal: RandomHistorias».</li>
          <li>console.cloud.google.com, proyecto de RandomStudio → API y servicios → Biblioteca → «YouTube Data API v3» activada.</li>
          <li>API y servicios → Pantalla de consentimiento de OAuth (Audiencia) → «Publicar app» para pasarla de «Prueba» a «En producción». En prueba, el permiso caduca cada 7 días (también el de Drive). Con menos de 100 usuarios no hace falta la verificación de Google.</li>
          <li>Auditoría de YouTube: los vídeos que sube una app sin auditar se quedan bloqueados en privado y no llegan a publicarse. Pídela en support.google.com/youtube/contact/yt_api_form («YouTube API Services - Audit and Quota Extension»). Tarda semanas.</li>
          <li>Mientras no esté aprobada: usa «Subir a mano» en cada Short (abre la carpeta y YouTube Studio con el título y la descripción copiados) y luego «Ya lo subí». El calendario y los avisos funcionan igual.</li>
        </ol>
      </details>
    </div>);
}
