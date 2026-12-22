/* (6-12, 4.48.0) El RandomEditor en el móvil — LOS ARCHIVOS. El PC sube a Drive copias ligeras de todo lo que usa un
 * proyecto (vídeo 720 sin sonido, sonido mono, tira de fotogramas, imágenes, fuentes); aquí se bajan una vez y se guardan
 * en el propio móvil (Cache API): volver a abrir el proyecto no baja nada. El visor del editor pide cada archivo por su
 * nombre «m:<id>» y aquí se le da la copia (blob:), con el mismo visor que en el PC (editor/medios.js). */
import { cloudToken, driveToken, driveConectado } from "../datos";
import { fijarResolutor } from "../editor/medios";

const CACHE = "rs-editor-movil-v1";
const K_USO = "rs_movil_cache_uso";                 // nombre de archivo → última vez que se usó (para limpiar lo viejo)
const urls = new Map();                             // nombre de archivo → blob: (para toda la vida de la página)

/* (solo para las pruebas en desarrollo: los archivos salen de una carpeta servida en local, no de Drive) */
let LOCAL = null;
export const fijarLocal = (base) => { LOCAL = base || null; };

/* ---------------- Drive ---------------- */
async function tokens() {
  const out = [];
  try { const t = await cloudToken(); if (t) out.push(t); } catch (e) {}
  try { if (driveConectado()) { const t = await driveToken(); if (t && !out.includes(t)) out.push(t); } } catch (e) {}
  return out;
}
let _tk = null, _tkCuando = 0;
async function tokensVivos() { if (!_tk || Date.now() - _tkCuando > 20 * 60000) { _tk = await tokens(); _tkCuando = Date.now(); } return _tk; }

const tipoDe = (n) => /\.mp4$/i.test(n) ? "video/mp4" : /\.m4a$/i.test(n) ? "audio/mp4" : /\.png$/i.test(n) ? "image/png" : /\.jpe?g$/i.test(n) ? "image/jpeg"
  : /\.otf$/i.test(n) ? "font/otf" : /\.ttf$/i.test(n) ? "font/ttf" : "application/octet-stream";

async function deDrive(id, nombre, alProg) {
  if (LOCAL) { const r = await fetch(LOCAL + encodeURIComponent(id)); if (!r.ok) throw new Error("local " + r.status); const b = await r.blob(); alProg && alProg(b.size, b.size); return new Blob([b], { type: tipoDe(nombre) }); }
  let ultimo = "Este móvil no tiene sesión de Google";
  for (const tk of await tokensVivos()) {
    let r;
    try { r = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(id) + "?alt=media", { headers: { Authorization: "Bearer " + tk } }); }
    catch (e) { ultimo = "Sin conexión"; continue; }
    if (!r.ok) { ultimo = r.status === 404 || r.status === 403 ? "Esta cuenta de Google no ve las copias que subió el PC (Drive " + r.status + ")" : "Drive " + r.status; continue; }
    const total = Number(r.headers.get("content-length") || 0);
    if (!r.body || !r.body.getReader) { const b = await r.blob(); alProg && alProg(b.size, b.size); return new Blob([b], { type: tipoDe(nombre) }); }
    const lector = r.body.getReader(), trozos = [];
    let n = 0;
    for (;;) { const { done, value } = await lector.read(); if (done) break; trozos.push(value); n += value.length; alProg && alProg(n, total); }
    return new Blob(trozos, { type: tipoDe(nombre) });
  }
  _tk = null;
  throw new Error(ultimo);
}

/** (4.60.0) Bajar un archivo de Drive sin guardarlo en la caché (los vídeos del convertidor). */
export const bajarDeDrive = (id, nombre, alProg) => deDrive(id, nombre, alProg);

/* ---------------- la caché del móvil ---------------- */
const claveCache = (nombre) => "https://rs-movil.local/" + encodeURIComponent(nombre);
async function deCache(nombre) {
  try { if (!window.caches) return null; const c = await caches.open(CACHE); const r = await c.match(claveCache(nombre)); return r ? await r.blob() : null; } catch (e) { return null; }
}
async function aCache(nombre, blob) {
  try { if (!window.caches) return; const c = await caches.open(CACHE); await c.put(claveCache(nombre), new Response(blob, { headers: { "Content-Type": blob.type } })); } catch (e) {}
}
function usado(nombres) {
  let u = {}; try { u = JSON.parse(localStorage.getItem(K_USO) || "{}") || {}; } catch (e) {}
  const ahora = Date.now(); for (const n of nombres) u[n] = ahora;
  try { localStorage.setItem(K_USO, JSON.stringify(u)); } catch (e) {}
}
/** Borra del móvil las copias que no se usan desde hace más de 10 días (al abrir la lista). */
export async function limpiarCache() {
  try {
    if (!window.caches) return;
    let u = {}; try { u = JSON.parse(localStorage.getItem(K_USO) || "{}") || {}; } catch (e) {}
    const c = await caches.open(CACHE), viejo = Date.now() - 10 * 86400000;
    for (const req of await c.keys()) {
      const n = decodeURIComponent(req.url.split("/").pop());
      if (!u[n] || u[n] < viejo) { await c.delete(req); delete u[n]; }
    }
    try { localStorage.setItem(K_USO, JSON.stringify(u)); } catch (e) {}
  } catch (e) {}
}

/** Un archivo (por su id de Drive y su nombre): de la caché del móvil o de Drive. Devuelve el Blob. */
export async function archivo(id, nombre, alProg) {
  const c = await deCache(nombre);
  // (22-12: solo se apuntaba el uso de los del proyecto; las miniaturas de la lista se borraban y se volvían a bajar cada vez)
  if (c && c.size) { usado([nombre]); alProg && alProg(c.size, c.size); return c; }
  if (!id) throw new Error("Falta en Drive: " + nombre);
  const b = await deDrive(id, nombre, alProg);
  await aCache(nombre, b); usado([nombre]);
  return b;
}
/** Lo mismo, como dirección para un <img>/<video> (se reutiliza mientras la página esté abierta). */
export async function urlDe(id, nombre, alProg) {
  if (urls.has(nombre)) return urls.get(nombre);
  const u = URL.createObjectURL(await archivo(id, nombre, alProg));
  urls.set(nombre, u);
  return u;
}

/* ---------------- un proyecto entero ---------------- */
/** Baja todo lo que usa el paquete. alProgreso({ hechos, total, mb }) — los de sonido se guardan como Blob (se
 *  descodifican al sonar), lo demás como blob:. Devuelve { porId, audio, ondas, faltan } */
export async function prepararMedios(paquete, alProgreso) {
  const medios = (paquete && paquete.medios) || {};
  const tareas = [];
  for (const [id, m] of Object.entries(medios)) {
    for (const [k, nombre] of Object.entries(m.archivos || {})) tareas.push({ id, k, nombre, drive: (m.drive || {})[k] });
  }
  const porId = {}, audio = {}, faltan = [];
  let hechos = 0, bytes = 0;
  const avisar = () => alProgreso && alProgreso({ hechos, total: tareas.length, mb: Math.round(bytes / 1e5) / 10 });
  avisar();
  const una = async (t) => {
    let antes = 0;
    try {
      if (t.k === "audio") audio[t.id] = await archivo(t.drive, t.nombre, (n) => { bytes += n - antes; antes = n; avisar(); });
      else (porId[t.id] = porId[t.id] || {})[t.k] = await urlDe(t.drive, t.nombre, (n) => { bytes += n - antes; antes = n; avisar(); });
    } catch (e) { faltan.push({ ...t, error: e.message }); }
    hechos++; avisar();
  };
  // de 3 en 3 (Drive y el móvil van mejor así que de golpe)
  const cola = [...tareas];
  await Promise.all([0, 1, 2].map(async () => { while (cola.length) await una(cola.shift()); }));
  usado(tareas.map(t => t.nombre));
  // la forma de onda de cada sonido («m:<id>» → { p, dt, inicio }, como las del PC)
  const ondas = {};
  for (const [id, m] of Object.entries(medios)) {
    if (!m.onda || !m.onda.b64) continue;
    try { const s = atob(m.onda.b64), p = new Float32Array(s.length); for (let i = 0; i < s.length; i++) p[i] = s.charCodeAt(i) / 255; ondas["m:" + id] = { p, dt: m.onda.dt || 0.05, inicio: 0 }; } catch (e) {}
  }
  return { porId, audio, ondas, faltan };
}

/** El visor pide «m:<id>»: el vídeo (o la imagen, o la fuente) bajado. */
export function ponerResolutor(porId) {
  fijarResolutor((ruta) => {
    const m = /^m:([a-z0-9]+)/.exec(String(ruta || ""));
    if (!m) return "";
    const x = porId[m[1]] || {};
    return x.video || x.img || x.fuente || "";
  });
}
export const quitarResolutor = () => fijarResolutor(null);

/* ---------------- el sonido ---------------- */
/** El proveedor de trozos para el motor de audio del editor: descodifica el sonido de cada copia la primera vez que suena
 *  (mono, 32 kHz) y guarda como mucho ~12 minutos descodificados (lo que menos se haya usado se suelta). */
export function proveedorAudio(audio) {
  const buf = new Map();                       // id → { prom, b, uso }
  const TOPE = 32000 * 60 * 12;                // muestras descodificadas a la vez
  const soltar = () => {
    let total = 0; for (const x of buf.values()) if (x.b) total += x.b.length;
    if (total <= TOPE) return;
    const l = [...buf.entries()].filter(([, x]) => x.b).sort((a, b) => a[1].uso - b[1].uso);
    for (const [id, x] of l) { if (total <= TOPE) break; total -= x.b.length; buf.delete(id); }
  };
  const descodificar = (id, ctx) => {
    let x = buf.get(id);
    if (x) { x.uso = Date.now(); return x.prom; }
    x = { uso: Date.now(), b: null };
    x.prom = (async () => {
      const bl = audio[id];
      if (!bl) return null;
      const ab = await bl.arrayBuffer();
      const dec = (c, datos) => new Promise((ok, mal) => { const r = c.decodeAudioData(datos, ok, mal); if (r && r.then) r.then(ok, mal); });
      let b;
      try {
        const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
        b = await dec(new OAC(1, 32000, 32000), ab.slice(0));
      } catch (e) {
        // (4.49.1) si este móvil no descodifica a 32 kHz, con el contexto de verdad (a su frecuencia)
        if (!ctx) throw e;
        b = await dec(ctx, ab);
      }
      x.b = b; soltar();
      return b;
    })().catch((e) => { try { const l = JSON.parse(localStorage.getItem("rs_movil_audio") || "[]"); l.unshift({ id, error: String((e && e.message) || e).slice(0, 200), fecha: new Date().toISOString() }); localStorage.setItem("rs_movil_audio", JSON.stringify(l.slice(0, 20))); } catch (x2) {} return null; });
    buf.set(id, x);
    return x.prom;
  };
  return async (ctx, ruta, k, L) => {
    const m = /^m:([a-z0-9]+)/.exec(String(ruta || ""));
    if (!m || !audio[m[1]]) return { sin: true };
    const b = await descodificar(m[1], ctx);
    if (!b) return { sin: true };
    const sr = b.sampleRate, a = Math.floor(k * L * sr), n = Math.min(Math.floor(L * sr), b.length - a);
    if (n <= 0) return { sin: true };
    const out = ctx.createBuffer(1, n, sr);
    const src = b.getChannelData(0).subarray(a, a + n);
    if (out.copyToChannel) out.copyToChannel(src, 0); else out.getChannelData(0).set(src);
    return { buf: out };
  };
}

/** Guardar el vídeo exportado en el móvil (la hoja de compartir: «Guardar vídeo» en el iPhone). */
export async function guardarEnMovil(blob, nombre) {
  const f = new File([blob], nombre.replace(/[\\/:*?"<>|]/g, "_") + ".mp4", { type: "video/mp4" });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: nombre }); return "compartido"; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.remove();
  return "descargado";
}
