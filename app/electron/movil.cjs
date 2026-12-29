/* (6-12, 4.48.0) El RandomEditor en el MÓVIL — la parte del PC.
 * Él: «quiero que adaptemos todo lo que haya del Random Editor para poder hacerlo en móvil… sobre todo para revisar lo que
 * montas de Carental y meter 2 cortes desde el móvil». Decidido (encuesta 6-12): EXPORTA UN PC DE CASA (el móvil no tiene
 * los originales ni el motor), se editan los proyectos de la cola, los del PC y nuevos desde Brutos, y va por fases.
 *
 * El móvil no puede leer el disco del PC. Por cada proyecto este equipo prepara un PAQUETE:
 *  - una copia ligera de cada vídeo que usa (720 px, H.264, un fotograma clave cada 15: saltar es inmediato en el iPhone),
 *    su sonido aparte (.m4a, el móvil lo descodifica entero para su motor de audio), una tira de fotogramas para la línea de
 *    tiempo, y las imágenes y fuentes de los textos;
 *  - de un directo de horas solo el trozo que usa (±30 s para poder alargar el corte), nunca el archivo entero;
 *  - el proyecto con cada ruta cambiada por «m:<id>» y los tiempos de ese trozo (el móvil nunca ve rutas del PC).
 * La ventana (src/movil_pc.js) sube lo nuevo a Drive (RandomStudio/<perfil> - .Movil/medios) y lo apunta en la nube.
 * De vuelta: lo editado en el móvil se deshace al revés (rutas y tiempos de este equipo) y se guarda como proyecto suyo; y
 * «Exportar» desde el móvil exporta aquí con el clon de siempre (python clon.py exportar). */
const { ipcMain, app, BrowserWindow } = require("electron");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn } = require("./hijos.cjs");
const clonkit = require("./clonkit.cjs");
// (22-12) en las pruebas, el clon de mentira (RANDOMCLON_DIR), como main.cjs: si no, una prueba escribía en los proyectos de verdad
const clonDir = () => process.env.RANDOMCLON_DIR || clonkit.clonDir();
const carpetas = require("./carpetas.cjs");
const brutosDe = (c) => (c && (c.grabaciones || c.bruto)) || null;   // (15-12) la carpeta de Brutos (en RDeRandom, «Vídeos RDR\\Sin Editar»)
const drive = require("./drive.cjs");

const RED = () => path.join(clonDir(), "_trabajo", "random_editor");
const proyectosDir = () => path.join(RED(), "proyectos");
const cacheDir = () => path.join(RED(), "movil");
const nombreSeguro = n => String(n || "").replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
const leerJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } };
const escribirJson = (f, j, bonito) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + ".tmp", JSON.stringify(j, null, bonito ? 1 : 0), "utf8"); fs.renameSync(f + ".tmp", f); };
const existe = f => { try { return !!f && fs.existsSync(f); } catch (e) { return false; } };
const IMAGEN = /\.(png|jpe?g|webp|gif|bmp)$/i;
const FUENTE = /\.(ttf|otf|ttc)$/i;
const LADO = 720;                 // lado mayor de la copia ligera
const MARGEN = 30;                // segundos de más a cada lado del trozo usado (para alargar un corte en el móvil)
const ENTERO = 600;               // un archivo de hasta 10 min va entero
const sha = s => crypto.createHash("sha1").update(String(s)).digest("hex");
function huella(ruta) { const st = fs.statSync(ruta); return sha(ruta.toLowerCase() + "|" + st.size + "|" + Math.round(st.mtimeMs)).slice(0, 16); }

function avisar(e, datos) { try { e.sender.send("movil-progreso", datos); } catch (x) {} }

/* ---------------- ffmpeg / ffprobe ---------------- */
function correr(exe, args, tope = 30 * 60000) {
  return new Promise(ok => {
    const p = spawn(exe, args, { windowsHide: true });
    let out = "", err = "";
    const t = setTimeout(() => { try { spawn("taskkill", ["/PID", String(p.pid), "/T", "/F"], { windowsHide: true }); } catch (x) {} }, tope);
    p.stdout.on("data", d => { out += d; if (out.length > 4e6) out = out.slice(-2e6); });
    p.stderr.on("data", d => { err += d; if (err.length > 20000) err = err.slice(-10000); });
    p.on("close", code => { clearTimeout(t); ok({ code, out, err }); });
    p.on("error", x => { clearTimeout(t); ok({ code: -1, out, err: x.message }); });
  });
}
const _info = new Map();
async function info(ruta) {
  const k = ruta + "|" + (() => { try { const s = fs.statSync(ruta); return s.size + ":" + s.mtimeMs; } catch (e) { return "?"; } })();
  if (_info.has(k)) return _info.get(k);
  const r = await correr("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate:stream_tags=rotate:stream_side_data=rotation:format=duration", "-of", "json", ruta], 60000);
  let j = {}; try { j = JSON.parse(r.out); } catch (e) {}
  const ss = j.streams || [], v = ss.find(s => s.codec_type === "video"), a = ss.find(s => s.codec_type === "audio");
  let ancho = v ? v.width : 0, alto = v ? v.height : 0;
  const rot = v ? Math.abs(Number((v.tags || {}).rotate || ((v.side_data_list || []).find(x => x.rotation != null) || {}).rotation || 0)) : 0;
  if (rot % 180 === 90) [ancho, alto] = [alto, ancho];
  const [fn, fd] = String(v && v.r_frame_rate || "30/1").split("/").map(Number);
  const res = { dur: Number((j.format || {}).duration) || 0, video: !!v && !IMAGEN.test(ruta), audio: !!a, ancho, alto, fps: fd ? Math.round(fn / fd * 1000) / 1000 : 30 };
  _info.set(k, res);
  return res;
}

/* ---------------- qué usa el proyecto ---------------- */
// todas las fuentes (archivos .ttf/.otf) que aparecen en cualquier sitio del objeto
function fuentesDe(o, out) {
  if (Array.isArray(o)) o.forEach(x => fuentesDe(x, out));
  else if (o && typeof o === "object") for (const k in o) { const v = o[k]; if (typeof v === "string" && FUENTE.test(v) && /^[A-Za-z]:[\\/]/.test(v)) out.add(v); else fuentesDe(v, out); }
  return out;
}
/* Cada archivo con lo que hace falta de él: { ruta, tipo: video|audio|imagen|fuente, rangos: [[a, b]] (segundos del archivo) } */
function recolectar(p, subsInfo) {
  const m = new Map();
  const poner = (ruta, tipo, a, b) => {
    if (!ruta || typeof ruta !== "string") return;
    const x = m.get(ruta) || { ruta, tipo, rangos: [] };
    if (tipo === "video") x.tipo = "video";                  // (un vídeo también en una pista de audio: con la imagen basta una copia)
    if (a != null && b != null && b > a) x.rangos.push([a, b]);
    m.set(ruta, x);
  };
  for (const pi of p.pistas || []) for (const c of pi.clips || []) {
    const tomas = [c, ...(Array.isArray(c.tomas) ? c.tomas : [])];
    for (const t of tomas) {
      if (!t.ruta) continue;
      if (IMAGEN.test(t.ruta)) { poner(t.ruta, "imagen"); continue; }
      const L = (t.dur_src && t.dur_src < 1e8) ? t.dur_src : null;
      poner(t.ruta, pi.tipo === "video" ? "video" : "audio", Math.max(0, t.desde || 0), Math.min(L || 1e9, t.hasta || 0));
    }
    if (c.voz && c.voz.ruta) poner(c.voz.ruta, "voz", Math.max(0, c.desde || 0), c.hasta || 0);
  }
  for (const f of fuentesDe([p, subsInfo || {}], new Set())) poner(f, "fuente");
  return [...m.values()];
}
// los tramos del archivo que se copian: lo usado ±MARGEN, juntando lo que queda cerca; un archivo corto, entero
function tramos(rangos, dur) {
  if (!(dur > 0)) return [[0, 0]];
  if (dur <= ENTERO || !rangos.length) return [[0, dur]];
  const rs = rangos.map(([a, b]) => [Math.max(0, a - MARGEN), Math.min(dur, b + MARGEN)]).sort((x, y) => x[0] - y[0]);
  const out = [];
  for (const r of rs) { const u = out[out.length - 1]; if (u && r[0] <= u[1] + 120) u[1] = Math.max(u[1], r[1]); else out.push([...r]); }
  return out.map(([a, b]) => [Math.floor(a * 10) / 10, Math.ceil(b * 10) / 10]);
}

/* ---------------- las copias ligeras (en caché: se hacen una vez por archivo y tramo) ---------------- */
async function hacerVideo(ruta, a, b, dest) {
  if (existe(dest)) return true;
  const tmp = dest + ".tmp.mp4";
  const escala = `scale='if(gt(iw,ih),${LADO},-2)':'if(gt(iw,ih),-2,${LADO})'`;
  const r = await correr("ffmpeg", ["-v", "error", "-y", ...(a > 0 ? ["-ss", String(a)] : []), "-t", String(Math.max(0.1, b - a)), "-i", ruta,
    "-map", "0:v:0", "-vf", escala, "-c:v", "libx264", "-preset", "veryfast", "-crf", "30", "-g", "15", "-keyint_min", "15", "-sc_threshold", "0", "-bf", "0",
    "-pix_fmt", "yuv420p", "-an", "-movflags", "+faststart", tmp]);
  if (r.code !== 0 || !existe(tmp)) { try { fs.unlinkSync(tmp); } catch (x) {} throw new Error("ffmpeg (vídeo): " + r.err.slice(-200)); }
  fs.renameSync(tmp, dest);
  return true;
}
async function hacerAudio(ruta, a, b, dest) {
  if (existe(dest)) return true;
  if (existe(dest + ".sin")) return false;
  const tmp = dest + ".tmp.m4a";
  const r = await correr("ffmpeg", ["-v", "error", "-y", ...(a > 0 ? ["-ss", String(a)] : []), "-t", String(Math.max(0.1, b - a)), "-i", ruta,
    "-map", "0:a:0?", "-vn", "-ac", "1", "-ar", "32000", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", tmp]);
  if (r.code !== 0 || !existe(tmp) || fs.statSync(tmp).size < 2000) {
    try { fs.unlinkSync(tmp); } catch (x) {}
    if (r.code === 0 || /matches no streams|does not contain any stream|Output file is empty|Output file #0 does not contain/i.test(r.err)) { fs.writeFileSync(dest + ".sin", ""); return false; }
    throw new Error("ffmpeg (sonido): " + r.err.slice(-200));
  }
  fs.renameSync(tmp, dest);
  return true;
}
/* la forma de onda del sonido (para la línea de tiempo del móvil y el «bajar al hablar»): el pico de cada 50 ms, de 0 a 255,
   en base64 (10 min ≈ 16 KB). El sonido del móvil va en mono a 32 kHz: un móvil no aguanta minutos de sonido estéreo
   descodificado en memoria, y para revisar cortes sobra. */
const ONDA_DT = 0.05;
function hacerOnda(m4a, dest) {
  if (existe(dest)) return Promise.resolve(fs.readFileSync(dest, "utf8"));
  return new Promise(ok => {
    const p = spawn("ffmpeg", ["-v", "error", "-i", m4a, "-ac", "1", "-ar", "2000", "-f", "s16le", "pipe:1"], { windowsHide: true });
    const trozos = [];
    p.stdout.on("data", d => trozos.push(d));
    p.on("error", () => ok(null));
    p.on("close", code => {
      if (code !== 0) return ok(null);
      const b = Buffer.concat(trozos), n = Math.floor(b.length / 2), por = Math.round(2000 * ONDA_DT);
      const out = Buffer.alloc(Math.ceil(n / por));
      for (let i = 0; i < out.length; i++) {
        let m = 0;
        for (let j = i * por; j < Math.min(n, (i + 1) * por); j++) { const v = Math.abs(b.readInt16LE(j * 2)); if (v > m) m = v; }
        out[i] = Math.min(255, Math.round(m / 32768 * 255));
      }
      const t = out.toString("base64");
      try { fs.writeFileSync(dest, t, "utf8"); } catch (x) {}
      ok(t);
    });
  });
}
// la tira de fotogramas de la línea de tiempo (de la copia ligera: un momento), 1 por segundo, como mucho 100; cada
// fotograma con su forma (vertical u horizontal): el móvil la parte en `n` trozos iguales
async function hacerTira(video, dur, dest) {
  const n = Math.max(4, Math.min(100, Math.round(dur)));
  if (existe(dest)) return n;
  const tmp = dest + ".tmp.jpg";
  const r = await correr("ffmpeg", ["-v", "error", "-y", "-i", video, "-vf", `fps=${(n / Math.max(0.1, dur)).toFixed(6)},scale=-2:72,tile=${n}x1`,
    "-frames:v", "1", "-q:v", "6", tmp]);
  if (r.code !== 0 || !existe(tmp)) { try { fs.unlinkSync(tmp); } catch (x) {} return 0; }
  fs.renameSync(tmp, dest);
  return n;
}
async function hacerImagen(ruta, dest) {
  if (existe(dest)) return true;
  if (fs.statSync(ruta).size < 1.5e6) { fs.copyFileSync(ruta, dest); return true; }
  const tmp = dest + ".tmp" + path.extname(dest);
  const r = await correr("ffmpeg", ["-v", "error", "-y", "-i", ruta, "-vf", "scale='min(1080,iw)':-2", "-frames:v", "1", tmp]);
  if (r.code !== 0 || !existe(tmp)) { fs.copyFileSync(ruta, dest); return true; }
  fs.renameSync(tmp, dest);
  return true;
}

/* las plantillas de subtítulos de ESTE equipo (el móvil las necesita para pintarlos igual): python clon.py redsubsplant */
let _subs = null;
async function subsPlantillas() {
  if (_subs && Date.now() - _subs.t < 10 * 60000) return _subs.v;
  const CLON = clonDir();
  if (!existe(path.join(CLON, "clon.py"))) return null;
  const r = await new Promise(ok => {
    const p = spawn("python", [path.join(CLON, "clon.py"), "redsubsplant"], { cwd: CLON, env: { ...process.env, PYTHONIOENCODING: "utf-8" }, windowsHide: true });
    let out = ""; p.stdout.on("data", d => out += d); p.on("close", () => ok(out)); p.on("error", () => ok(""));
  });
  let v = null;
  for (const l of String(r).split(/\r?\n/)) { try { const j = JSON.parse(l.trim()); if (j.evento === "hecho") { const { evento, ...resto } = j; v = resto; } } catch (x) {} }
  _subs = { t: Date.now(), v };
  return v;
}

/* (7-12, fase M2) los TEXTOS para el móvil: los estilos de título y normal (los de clon/textos.py TITULO y NORMAL) y sus
   textos predefinidos (predefinidos.json). Van dentro de subsInfo.textos: así sus fuentes se copian y se suben igual.
   (M3) Y las máscaras predefinidas («Tus máscaras»), en subsInfo.textos.mascaras. */
const SEGOE_BLACK = path.join(process.env.WINDIR || "C:\\Windows", "Fonts", "seguibl.ttf");
const TEXTO_TITULO = { fuente: SEGOE_BLACK, tam: 96, color: "#ffffff", borde: 10, color_borde: "#000000", sombra: true, x: 540, y: 738, max_ancho: 880, una_linea: true };
const TEXTO_NORMAL = { fuente: SEGOE_BLACK, tam: 72, color: "#ffffff", borde: 8, color_borde: "#000000", sombra: false, x: 540, y: 960, max_ancho: 960, una_linea: false };
function textosInfo() {
  let estilos = [], mascaras = [];
  try { const d = leerJson(path.join(clonDir(), "_trabajo", "random_editor", "predefinidos.json"), {}) || {};
    if (Array.isArray(d.textos)) estilos = d.textos.slice(0, 60);
    if (Array.isArray(d.mascaras)) mascaras = d.mascaras.slice(0, 60); } catch (x) {}
  return { titulo: TEXTO_TITULO, normal: TEXTO_NORMAL, estilos, mascaras };
}

/* ---------------- el proyecto, para el móvil y de vuelta ---------------- */
const idMedio = (h, a, b) => "m" + sha(h + "|" + a + "|" + b).slice(0, 12);
// el medio de un clip: el tramo de ese archivo que cubre lo que usa
// «m:<id>.<ext>»: el nombre de cada archivo en el móvil (con su extensión, para que el editor sepa si es imagen, vídeo o fuente)
const extDe = (r) => { const e = path.extname(String(r || "")).toLowerCase(); return /^[.][a-z0-9]{1,5}$/.test(e) ? e : ""; };
const rutaM = (id, original) => "m:" + id + extDe(original);
const idDeM = (v) => { const m = /^m:([a-z0-9]+)/.exec(String(v || "")); return m ? m[1] : null; };
const medioDe = (porRuta, ruta, desde, hasta) => {
  const l = porRuta.get(ruta); if (!l || !l.length) return null;
  return l.find(x => desde >= x.a - 1e-3 && hasta <= x.b + 1e-3) || l.find(x => desde >= x.a - 1e-3 && desde < x.b) || l[0];
};
function aMovil(p, porRuta, fuentes) {
  const q = JSON.parse(JSON.stringify(p));
  const clip = (t) => {
    if (!t || !t.ruta) return;
    const m = medioDe(porRuta, t.ruta, t.desde || 0, t.hasta || 0);
    if (!m) return;
    t.ruta = rutaM(m.id, m.ruta);
    if (!IMAGEN.test(m.ruta) && m.tipo !== "imagen") {
      if (m.a) { t.desde = +((t.desde || 0) - m.a).toFixed(6); t.hasta = +((t.hasta || 0) - m.a).toFixed(6); }
      // (dur_src − a, la inversa exacta al volver; el móvil no deja pasar del final de la copia: medios[id].dur)
      if (m.a && t.dur_src && t.dur_src < 1e8) t.dur_src = +(t.dur_src - m.a).toFixed(6);
    }
    delete t.mini;
  };
  for (const pi of q.pistas || []) for (const c of pi.clips || []) {
    const voz = c.voz && c.voz.ruta ? medioDe(porRuta, c.voz.ruta, c.desde || 0, c.hasta || 0) : null;
    clip(c);
    if (Array.isArray(c.tomas)) c.tomas.forEach(clip);
    if (voz) c.voz = { ...c.voz, ruta: rutaM(voz.id, voz.ruta) };
    else if (c.voz && c.voz.ruta) c.voz = { ...c.voz, ruta: null };
  }
  return cambiarFuentes(q, f => fuentes.get(f) ? rutaM(fuentes.get(f), f) : f);
}
function cambiarFuentes(o, f) {
  if (Array.isArray(o)) return o.map(x => cambiarFuentes(x, f));
  if (o && typeof o === "object") { const r = {}; for (const k in o) { const v = o[k]; r[k] = typeof v === "string" && (FUENTE.test(v) || /^m:/.test(v)) && k !== "ruta" ? f(v) : cambiarFuentes(v, f); } return r; }
  return o;
}
/** De vuelta del móvil: cada «m:<id>» a su archivo de este equipo y los tiempos del archivo entero. */
function deMovil(q, medios) {
  const p = JSON.parse(JSON.stringify(q));
  const malos = new Set();
  const clip = (t) => {
    if (!t || typeof t.ruta !== "string" || !t.ruta.startsWith("m:")) return;
    const m = medios[idDeM(t.ruta)];
    if (!m) { malos.add(t.ruta); return; }
    t.ruta = m.ruta;
    if (m.tipo !== "imagen" && m.a) { t.desde = +((t.desde || 0) + m.a).toFixed(6); t.hasta = +((t.hasta || 0) + m.a).toFixed(6); }
    if (m.tipo !== "imagen" && m.a && t.dur_src && t.dur_src < 1e8) t.dur_src = +(t.dur_src + m.a).toFixed(6);
  };
  for (const pi of p.pistas || []) for (const c of pi.clips || []) {
    const vz = c.voz && typeof c.voz.ruta === "string" && c.voz.ruta.startsWith("m:") ? medios[idDeM(c.voz.ruta)] : null;
    clip(c);
    if (Array.isArray(c.tomas)) c.tomas.forEach(clip);
    if (vz) c.voz = { ...c.voz, ruta: vz.ruta };
  }
  const r = cambiarFuentes(p, v => v.startsWith("m:") && medios[idDeM(v)] ? medios[idDeM(v)].ruta : v);
  return { proyecto: r, malos: [...malos] };
}

/* ---------------- registro local: qué se mandó al móvil de cada proyecto ---------------- */
const regArchivo = () => path.join(app.getPath("userData"), "movil", "proyectos.json");
const leerReg = () => leerJson(regArchivo(), {}) || {};
function ponerReg(nombre, datos) { const r = leerReg(); r[nombre] = { ...(r[nombre] || {}), ...datos }; escribirJson(regArchivo(), r, true); return r[nombre]; }
const md5Txt = s => crypto.createHash("md5").update(s).digest("hex");

/* ---------------- IPC ---------------- */
/** Prepara el paquete de un proyecto (las copias, en la caché de este equipo). */
ipcMain.handle("movil-preparar", async (e, nombre, subsDados) => {
  try {
    const subsInfo = { ...((subsDados || await subsPlantillas()) || {}), textos: textosInfo() };
    const n = nombreSeguro(nombre);
    const f = path.join(proyectosDir(), n + ".json");
    // (22-12) la fecha del proyecto que se LEE: preparar tarda minutos y se apuntaba la del final. Si lo guardabas mientras tanto, lo
    // editado luego en el móvil sobre la copia vieja pisaba tu guardado del PC sin avisar
    let leido = 0; try { leido = fs.statSync(f).mtimeMs; } catch (x) {}
    const p = leerJson(f, null);
    if (!p) return { error: "No está el proyecto «" + nombre + "» en este equipo", noEsta: true };
    // un id fijo para el móvil (se guarda en el propio proyecto la primera vez)
    if (!p.id_movil || !/^[a-z0-9]{8,24}$/.test(p.id_movil)) {
      p.id_movil = sha(n + Date.now() + Math.random()).slice(0, 12).replace(/^[0-9]/, "p");
      const st = fs.statSync(f);
      escribirJson(f, p, true);
      try { fs.utimesSync(f, st.atime, st.mtime); } catch (x) {}           // (no cuenta como un cambio suyo)
      try { leido = fs.statSync(f).mtimeMs; } catch (x) {}
    }
    fs.mkdirSync(cacheDir(), { recursive: true });
    const lista = recolectar(p, subsInfo);
    const medios = {}, porRuta = new Map(), fuentes = new Map(), archivos = [], faltan = [];
    let hechos = 0;
    for (const x of lista) {
      hechos++;
      avisar(e, { nombre: n, paso: "Preparando " + path.basename(x.ruta), frac: hechos / (lista.length + 1) });
      if (!existe(x.ruta)) { faltan.push(x.ruta); continue; }
      const h = huella(x.ruta);
      if (x.tipo === "fuente") {
        const id = idMedio(h, 0, 0), dest = path.join(cacheDir(), id + path.extname(x.ruta).toLowerCase());
        if (!existe(dest)) fs.copyFileSync(x.ruta, dest);
        medios[id] = { tipo: "fuente", ruta: x.ruta, nombre: path.basename(x.ruta), archivos: { fuente: path.basename(dest) } };
        archivos.push({ nombre: path.basename(dest), ruta: dest });
        fuentes.set(x.ruta, id);
        continue;
      }
      if (x.tipo === "imagen") {
        const id = idMedio(h, 0, 0), dest = path.join(cacheDir(), id + (/\.png$/i.test(x.ruta) ? ".png" : ".jpg"));
        await hacerImagen(x.ruta, dest);
        medios[id] = { tipo: "imagen", ruta: x.ruta, nombre: path.basename(x.ruta), archivos: { img: path.basename(dest) } };
        archivos.push({ nombre: path.basename(dest), ruta: dest });
        porRuta.set(x.ruta, [{ id, ...medios[id], a: 0, b: 0 }]);
        continue;
      }
      const inf = await info(x.ruta);
      const ts = tramos(x.rangos, inf.dur);
      const l = [];
      for (const [a, b] of ts) {
        const id = idMedio(h, a, b), base = path.join(cacheDir(), id);
        const m = { tipo: x.tipo === "video" && inf.video ? "video" : "audio", ruta: x.ruta, nombre: path.basename(x.ruta), a, b, durArchivo: inf.dur,
          ancho: inf.ancho, alto: inf.alto, fps: inf.fps, archivos: {} };
        if (m.tipo === "video") {
          await hacerVideo(x.ruta, a, b, base + ".mp4");
          m.archivos.video = id + ".mp4"; archivos.push({ nombre: id + ".mp4", ruta: base + ".mp4" });
          const nT = await hacerTira(base + ".mp4", b - a, base + ".jpg");
          if (nT) { m.archivos.tira = id + ".jpg"; m.tiraN = nT; archivos.push({ nombre: id + ".jpg", ruta: base + ".jpg" }); }
        }
        if (inf.audio && await hacerAudio(x.ruta, a, b, base + ".mono.m4a")) {
          m.archivos.audio = id + ".mono.m4a"; archivos.push({ nombre: id + ".mono.m4a", ruta: base + ".mono.m4a" });
          const o = await hacerOnda(base + ".mono.m4a", base + ".onda.txt");
          if (o) m.onda = { dt: ONDA_DT, b64: o };
        }
        medios[id] = m; l.push({ id, ...m });
      }
      porRuta.set(x.ruta, l);
    }
    // la portada para la lista del móvil: el fotograma de la portada (o el del segundo 1) de la principal
    const v1 = (p.pistas || []).find(x => x.id === "v1");
    const cs = v1 ? [...v1.clips].sort((a, b) => a.en - b.en) : [];
    const t0 = p.portada != null ? p.portada : Math.min(1, cs.length ? (cs[0].hasta - cs[0].desde) / 2 : 0);
    const cp = cs.find(c => t0 >= c.en && t0 < c.en + (c.hasta - c.desde) / (c.velocidad || 1)) || cs[0];
    let mini = null;
    if (cp && cp.ruta && existe(cp.ruta) && !IMAGEN.test(cp.ruta)) {
      const seg = cp.desde + (t0 - cp.en) * (cp.velocidad || 1);
      const dest = path.join(cacheDir(), "mini_" + sha(cp.ruta + "|" + seg.toFixed(2)).slice(0, 12) + ".jpg");
      if (!existe(dest)) await correr("ffmpeg", ["-v", "error", "-y", "-ss", String(Math.max(0, seg)), "-i", cp.ruta, "-frames:v", "1", "-vf", "scale='if(gt(iw,ih),480,-2)':'if(gt(iw,ih),-2,480)'", "-q:v", "5", dest], 120000);
      if (existe(dest)) { mini = path.basename(dest); archivos.push({ nombre: mini, ruta: dest }); }
    }
    const movil = aMovil(p, porRuta, fuentes);
    const subsMovil = subsInfo ? cambiarFuentes(subsInfo, v => fuentes.get(v) ? rutaM(fuentes.get(v), v) : v) : null;
    const total = (() => { let t = 0; for (const pi of p.pistas || []) for (const c of pi.clips || []) t = Math.max(t, c.en + (c.hasta - c.desde) / (c.velocidad || 1)); return t; })();
    const st = fs.statSync(f);
    avisar(e, { nombre: n, paso: "Copias listas", frac: 1 });
    // (los medios, sin las rutas de este equipo: el móvil solo necesita sus archivos y medidas)
    const paraMovil = Object.fromEntries(Object.entries(medios).map(([id, m]) => [id, { tipo: m.tipo, nombre: m.nombre, dur: m.b != null ? +(m.b - m.a).toFixed(3) : null,
      ancho: m.ancho, alto: m.alto, fps: m.fps, archivos: m.archivos, tiraN: m.tiraN, onda: m.onda || null }]));
    // (se juntan con los de antes: una edición del móvil hecha sobre el paquete anterior aún los nombra)
    const viejos = (leerReg()[n] || {}).medios || {};
    ponerReg(n, { medios: { ...viejos, ...medios }, preparado: new Date().toISOString(), mtime: leido || st.mtimeMs, id: p.id_movil });
    return { ok: true, id: p.id_movil, nombre: n, perfil: p.perfil || null, proyecto: movil, medios: paraMovil, subsInfo: subsMovil, mini, archivos,
      faltan, dur: Math.round(total * 10) / 10, formato: p.formato || "vertical", mtime: leido || st.mtimeMs, md5: md5Txt(JSON.stringify(p)) };
  } catch (x) { return { error: x.message || String(x) }; }
});

/** Sube a Drive lo que aún no está (registro por perfil: un archivo se sube una vez). Devuelve nombre → id de Drive. */
const subidosArchivo = () => path.join(app.getPath("userData"), "movil", "subidos.json");
ipcMain.handle("movil-subir", async (e, token, carpetaDrive, archivos, perfil) => {
  try {
    const reg = leerJson(subidosArchivo(), {}) || {};
    const k = String(perfil || "?"), mio = reg[k] || (reg[k] = {});
    const ids = {};
    let i = 0;
    for (const a of archivos || []) {
      i++;
      if (!a || !existe(a.ruta) || !/^[\w.-]{3,80}$/.test(String(a.nombre))) continue;
      const tam = fs.statSync(a.ruta).size, ya = mio[a.nombre];
      if (ya && ya.tam === tam && ya.id) { ids[a.nombre] = ya.id; continue; }
      avisar(e, { paso: "Subiendo a Drive " + i + "/" + archivos.length, frac: i / archivos.length });
      const r = await drive.subir(token, a.ruta, ["RandomStudio", String(carpetaDrive || "RandomStudio") + " - .Movil", "medios"]);
      mio[a.nombre] = { id: r.id, tam, fecha: new Date().toISOString() };
      ids[a.nombre] = r.id;
      escribirJson(subidosArchivo(), reg);
    }
    return { ok: true, ids };
  } catch (x) {
    // (la carpeta de Drive se borró: se olvida el registro de ese perfil para volver a subirlo todo la próxima vez)
    if (/Drive 404/.test(x.message || "")) { try { const reg = leerJson(subidosArchivo(), {}) || {}; delete reg[String(perfil || "?")]; escribirJson(subidosArchivo(), reg); } catch (y) {} }
    return { error: x.message || String(x) };
  }
});

/** Lo editado en el móvil, a este equipo. Si el proyecto de aquí cambió desde que se mandó (lo editaste también en el
 *  PC), no se pisa: se guarda aparte como «<nombre> (móvil)». */
ipcMain.handle("movil-aplicar", async (e, nombre, proyectoMovil, fechaMovil, forzarCopia) => {
  try {
    const n = nombreSeguro(nombre);
    const reg = leerReg()[n];
    if (!reg || !reg.medios) return { error: "Este equipo no mandó «" + nombre + "» al móvil" };
    const { proyecto, malos } = deMovil(proyectoMovil, reg.medios);
    const f = path.join(proyectosDir(), n + ".json");
    let destino = n, copia = !!forzarCopia && existe(f);
    if (copia) destino = nombreSeguro(n + " (móvil)");
    else if (existe(f)) {
      const st = fs.statSync(f);
      const tocado = reg.mtime && Math.abs(st.mtimeMs - reg.mtime) > 2000 && !(reg.aplicado && Math.abs(st.mtimeMs - reg.aplicado) < 2000);
      if (tocado) { destino = nombreSeguro(n + " (móvil)"); copia = true; }
    }
    const fd = path.join(proyectosDir(), destino + ".json");
    const final = { ...proyecto, nombre: destino, guardado: new Date().toISOString(), editado_movil: fechaMovil || new Date().toISOString() };
    if (copia) delete final.id_movil;
    escribirJson(fd, final, true);
    if (!copia) ponerReg(n, { aplicado: fs.statSync(fd).mtimeMs, mtime: fs.statSync(fd).mtimeMs, fechaMovil });
    try { require("./registro.cjs").anotar("editor", "cambios del móvil en «" + destino + "»" + (malos.length ? " (" + malos.length + " archivos que no conozco)" : "")); } catch (x) {}
    // el editor del PC, si tiene ese proyecto abierto, se entera
    BrowserWindow.getAllWindows().forEach(w => { try { w.webContents.send("editor-movil-cambio", { nombre: destino, copia }); } catch (x) {} });
    return { ok: true, nombre: destino, copia, malos };
  } catch (x) { return { error: x.message || String(x) }; }
});

/** Exportar aquí lo pedido desde el móvil (el clon de siempre: python clon.py exportar). Uno cada vez. */
let exportando = null;
ipcMain.handle("movil-exportar", async (e, perfil, nombre) => {
  if (exportando) return { error: "Ya se está exportando «" + exportando + "»" };
  const n = nombreSeguro(nombre);
  const f = path.join(proyectosDir(), n + ".json");
  const p = leerJson(f, null);
  if (!p) return { error: "No está el proyecto «" + nombre + "» en este equipo" };
  exportando = n;
  try {
    const CLON = clonDir();
    if (!existe(path.join(CLON, "clon.py"))) return { error: "Este equipo no tiene el programa de montaje" };
    const per = /^[a-z0-9][a-z0-9-]{1,39}$/.test(String(perfil || "")) ? String(perfil) : null;
    const env = { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONDONTWRITEBYTECODE: "1" };
    if (per) { try { carpetas.archivoCarpetas(per); env.RS_CARPETAS = clonkit.carpetasParaMontar(per, carpetas.archivoCarpetas(per)); } catch (x) {} }
    const como = p.destino && existe(path.dirname(p.destino)) ? "destino" : "listos";
    const args = [path.join(CLON, "clon.py"), "exportar", f, como, "--reemplazar"];
    let fin = null, err = "";
    const codigo = await new Promise(ok => {
      const pr = spawn("python", args, { cwd: CLON, env, windowsHide: true });
      const tope = setTimeout(() => { try { spawn("taskkill", ["/PID", String(pr.pid), "/T", "/F"], { windowsHide: true }); } catch (x) {} }, 90 * 60000);
      let resto = "";
      pr.stdout.setEncoding("utf8");          // (22-12: una «ó» partida entre dos avisos rompía el nombre del archivo)
      pr.stdout.on("data", d => {
        resto += d; const ls = resto.split("\n"); resto = ls.pop();
        for (const l of ls) { try { const j = JSON.parse(l.trim());
          if (j.evento === "fin") fin = j;
          if (j.evento === "progreso" && Number(j.total) > 0) avisar(e, { nombre: n, exportar: true, frac: Math.min(0.99, (Number(j.hechos) || 0) / Number(j.total)), paso: "Exportando" });
          if (j.evento === "error" && j.mensaje) err = String(j.mensaje).slice(0, 300);
        } catch (x) {} }
      });
      pr.stderr.on("data", d => { err = (err + String(d)).slice(-1500); });
      pr.on("close", c => { clearTimeout(tope); try { const j = JSON.parse(resto.trim()); if (j.evento === "fin") fin = j; } catch (x) {} ok(c); });
      pr.on("error", () => { clearTimeout(tope); ok(-1); });
    });
    if (codigo !== 0 || !fin || !fin.salida || !existe(fin.salida)) {
      try { require("./registro.cjs").anotar("editor", "exportar desde el móvil «" + n + "» falló: " + err.split(/\r?\n/).filter(Boolean).pop()); } catch (x) {}
      return { error: (err.split(/\r?\n/).filter(Boolean).pop() || ("el clon acabó con el código " + codigo)).slice(0, 300) };
    }
    const mini = fin.miniatura && existe(fin.miniatura) ? fin.miniatura : (() => { const m = fin.salida.replace(/\.mp4$/i, " - Miniatura.jpg"); return existe(m) ? m : null; })();
    // una copia ligera del exportado para verlo en el móvil (el original puede pesar cientos de MB)
    const ligero = path.join(cacheDir(), "exp_" + sha(fin.salida + fs.statSync(fin.salida).mtimeMs).slice(0, 12) + ".mp4");
    if (!existe(ligero)) {
      const r = await correr("ffmpeg", ["-v", "error", "-y", "-i", fin.salida, "-vf", "scale='if(gt(iw,ih),1280,-2)':'if(gt(iw,ih),-2,1280)'", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24",
        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", ligero + ".tmp.mp4"]);
      if (r.code === 0 && existe(ligero + ".tmp.mp4")) fs.renameSync(ligero + ".tmp.mp4", ligero);
    }
    try { const c = require("./perfil_ventana.cjs").conPerfil(per || carpetas.perfilActivo(), () => require("./brutos.cjs").exportado(f, fin.salida, mini));   // (22-12) exportado = montado
      if (c) BrowserWindow.getAllWindows().forEach(w => { try { w.webContents.send("brutos-exportado", { ...c, perfil: per }); } catch (x) {} }); } catch (x) {}
    try { require("./fondos.cjs").exportado(f, fin.salida); } catch (x) {}      // (29-12) se le pregunta al abrir el editor en el PC
    try { require("./registro.cjs").anotar("editor", "exportado desde el móvil: " + fin.salida); } catch (x) {}
    return { ok: true, salida: fin.salida, mini, ligero: existe(ligero) ? ligero : null, mb: Math.round(fs.statSync(fin.salida).size / 1e5) / 10 };
  } finally { exportando = null; }
});
ipcMain.handle("movil-exportando", async () => exportando);

/** Sube un archivo cualquiera (el vídeo exportado y su miniatura) a la carpeta del móvil de ese perfil. */
ipcMain.handle("movil-subir-uno", async (e, token, carpetaDrive, ruta, sub) => {
  try {
    if (!existe(ruta)) return { error: "No existe " + ruta };
    const r = await drive.subir(token, ruta, ["RandomStudio", String(carpetaDrive || "RandomStudio") + " - .Movil", String(sub || "exportados")], fr => avisar(e, { paso: "Subiendo el vídeo", frac: fr, subida: true }));
    return { ok: true, id: r.id, tam: r.tam };
  } catch (x) { return { error: x.message || String(x) }; }
});

/** Baja de Drive los clips de un «nuevo desde Brutos» (los mismos pasos que la cola) y devuelve sus rutas aquí. */
ipcMain.handle("movil-bajar", async (e, perfil, token, items) => {
  try {
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(String(perfil))) return { error: "Perfil no válido" };
    const raiz = brutosDe(carpetas.carpetasDe(perfil));
    if (!raiz) return { error: "Ese perfil no tiene carpeta de brutos en este equipo" };
    await require("./cola.cjs").bajar(perfil, token, items || [], (t, h, tot) => avisar(e, { paso: t, frac: tot ? h / tot : 0, bajando: true }));
    return { ok: true, rutas: (items || []).map(it => path.resolve(raiz, String(it.rel || ""))).filter(existe) };
  } catch (x) { return { error: x.message || String(x) }; }
});

/** Un proyecto nuevo con unos archivos seguidos en la principal (lo pedido desde Brutos en el móvil). */
ipcMain.handle("movil-nuevo", async (e, nombre, rutas, perfil) => {
  try {
    let n = nombreSeguro(nombre) || "Desde el móvil";
    const base = n; let k = 2;
    while (existe(path.join(proyectosDir(), n + ".json"))) n = nombreSeguro(base + " (" + (k++) + ")");
    const v1 = { id: "v1", tipo: "video", nombre: "Principal", clips: [] };
    // (22-12) a 60, como los que crea él en el PC: con los fps del primer vídeo, uno del iPhone dejaba el proyecto a 46 o 120
    let en = 0; const fps = 60;
    const uid = () => Math.random().toString(36).slice(2, 10);
    for (const r of rutas || []) {
      if (!existe(r)) continue;
      const inf = await info(r);
      if (!(inf.dur > 0)) continue;
      v1.clips.push({ id: uid(), ruta: r, nombre: path.basename(r), desde: 0, hasta: inf.dur, dur_src: inf.dur, en, vol: 1, silencio: false });
      en += inf.dur;
    }
    if (!v1.clips.length) return { error: "Ninguno de esos clips está en este equipo" };
    const p = { nombre: n, formato: "vertical", ancho: 1080, alto: 1920, fps, resolucion: 1080, magnetica: true, marcadores: [], perfil: perfil || null,
      pistas: [v1, { id: "a1", tipo: "audio", nombre: "Audio 1", clips: [] }], guardado: new Date().toISOString(), creado_movil: true };
    escribirJson(path.join(proyectosDir(), n + ".json"), p, true);
    return { ok: true, nombre: n };
  } catch (x) { return { error: x.message || String(x) }; }
});

/** Qué hay de un proyecto en este equipo (para no mandar dos veces lo mismo). */
ipcMain.handle("movil-info", async (e, nombre) => {
  const n = nombreSeguro(nombre), f = path.join(proyectosDir(), n + ".json");
  if (!existe(f)) return { existe: false };
  const p = leerJson(f, {}) || {};
  return { existe: true, mtime: fs.statSync(f).mtimeMs, id: p.id_movil || null, perfil: p.perfil || null, reg: leerReg()[n] || null };
});
/** El perfil de un proyecto (lo pone el editor la primera vez que se guarda desde un perfil). */
ipcMain.handle("movil-poner-perfil", async (e, nombre, perfil) => {
  try {
    const f = path.join(proyectosDir(), nombreSeguro(nombre) + ".json"), p = leerJson(f, null);
    if (!p || p.perfil || !/^[a-z0-9][a-z0-9-]{1,39}$/.test(String(perfil || ""))) return { ok: true, perfil: p && p.perfil };
    p.perfil = perfil; const st = fs.statSync(f); escribirJson(f, p, true); try { fs.utimesSync(f, st.atime, st.mtime); } catch (x) {}
    return { ok: true, perfil };
  } catch (x) { return { error: x.message }; }
});

/* ---------------- (7-12, fase M4) LO QUE SOLO HACE EL PC, PEDIDO DESDE EL MÓVIL ----------------
   La ventana (src/movil_pc.js) aplica lo editado en el móvil, lee el proyecto de aquí, lanza el clon (subtítulos, aire,
   voces, mejorar voz, cara, biblioteca, efectos), cambia el proyecto con la misma lógica del editor del PC y lo escribe;
   luego lo vuelve a publicar. Estas son sus tres piezas. */
const leidos = new Map();                     // (22-12) nombre → fecha del archivo cuando se leyó para una tarea del móvil
ipcMain.handle("movil-leer", async (e, nombre) => {
  const f = path.join(proyectosDir(), nombreSeguro(nombre) + ".json"), p = leerJson(f, null);
  try { leidos.set(nombreSeguro(nombre), fs.statSync(f).mtimeMs); } catch (x) {}
  return p ? { ok: true, proyecto: p } : { error: "No está el proyecto «" + nombre + "» en este equipo" };
});
ipcMain.handle("movil-escribir", async (e, nombre, proyecto) => {
  try {
    const n = nombreSeguro(nombre), f = path.join(proyectosDir(), n + ".json");
    if (!existe(f) || !proyecto || !Array.isArray(proyecto.pistas)) return { error: "Proyecto no válido" };
    // (22-12, fallo: una tarea del móvil tarda minutos; si entretanto él lo guardaba en el editor del PC, se perdía lo del PC)
    const visto = leidos.get(n); leidos.delete(n);
    if (visto && Math.abs(fs.statSync(f).mtimeMs - visto) > 5) return { error: "Mientras se hacía, este proyecto se ha cambiado en el PC: no se ha tocado. Vuelve a pedirlo" };
    escribirJson(f, { ...proyecto, nombre: n, guardado: new Date().toISOString() }, true);
    // (lo escribe el móvil a través del PC: no cuenta como «tocado en el PC» al aplicar lo siguiente)
    const mt = fs.statSync(f).mtimeMs;
    if (leerReg()[n]) ponerReg(n, { aplicado: mt, mtime: mt });
    BrowserWindow.getAllWindows().forEach(w => { try { w.webContents.send("editor-movil-cambio", { nombre: n, copia: false }); } catch (x) {} });
    return { ok: true };
  } catch (x) { return { error: x.message || String(x) }; }
});
const CLON_MOVIL = new Set(["redsubs", "redaire", "redtts", "redvozproc", "redcara", "redbiblio", "redvoces", "redefectos", "redefecto", "redsubsplant"]);
/** El clon con unos argumentos (solo los de esa lista); «@proyecto» se cambia por el archivo del proyecto. Devuelve sus eventos. */
ipcMain.handle("movil-clon", async (e, perfil, args, nombre) => {
  if (!Array.isArray(args) || !CLON_MOVIL.has(args[0]) || !args.every(a => typeof a === "string")) return { error: "Orden no válida" };
  const CLON = clonDir();
  if (!existe(path.join(CLON, "clon.py"))) return { error: "Este equipo no tiene el programa de montaje" };
  const a = args.map(x => x === "@proyecto" ? path.join(proyectosDir(), nombreSeguro(nombre) + ".json") : x);
  const per = /^[a-z0-9][a-z0-9-]{1,39}$/.test(String(perfil || "")) ? String(perfil) : undefined;
  let env;
  try { env = require("./claude.cjs").entornoClaude({ PYTHONIOENCODING: "utf-8", PYTHONDONTWRITEBYTECODE: "1", RS_CARPETAS: carpetas.archivoCarpetas(per) }, undefined, per); }
  catch (x) { env = { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONDONTWRITEBYTECODE: "1" }; }
  return await new Promise(ok => {
    const pr = spawn("python", [path.join(CLON, "clon.py"), ...a], { cwd: CLON, env, windowsHide: true });
    const tope = setTimeout(() => { try { spawn("taskkill", ["/PID", String(pr.pid), "/T", "/F"], { windowsHide: true }); } catch (x) {} }, 60 * 60000);
    const eventos = []; let resto = "", err = "";
    const leer = (ls) => { for (const l of ls) { const s = l.trim(); if (!s.startsWith("{")) continue; try { const j = JSON.parse(s); eventos.push(j);
      if (j.evento === "progreso") avisar(e, { tarea: true, frac: Number(j.total) > 0 ? Math.min(0.99, (Number(j.hechos) || 0) / Number(j.total)) : null, paso: j.paso || j.mensaje || null }); } catch (x) {} } };
    pr.stdout.setEncoding("utf8");
    pr.stdout.on("data", d => { resto += d; const ls = resto.split("\n"); resto = ls.pop(); leer(ls); });
    pr.stderr.on("data", d => { err = (err + String(d)).slice(-1500); });
    pr.on("error", x => { clearTimeout(tope); ok({ error: x.message }); });
    pr.on("close", code => {
      clearTimeout(tope); leer([resto]);
      const fallo = eventos.find(x => x.evento === "error");
      ok(code === 0 && !fallo ? { ok: true, eventos } : { eventos, error: ((fallo && (fallo.mensaje || fallo.error)) || err.split(/\r?\n/).filter(Boolean).pop() || ("código " + code)).slice(0, 300) });
    });
  });
});

/** (para main.cjs) el editor del PC acaba de guardar un proyecto: la ventana principal decide si lo manda al móvil */
function guardadoEnPC(nombre) {
  BrowserWindow.getAllWindows().forEach(w => { try { w.webContents.send("movil-guardado", { nombre }); } catch (x) {} });
}

module.exports = { guardadoEnPC, recolectar, tramos, aMovil, deMovil, _info: info };
