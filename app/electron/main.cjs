/* RandomStudio — proceso principal de Electron.
   Guarda los datos en un archivo local (con copia diaria) y gestiona el
   login de Google en una ventana propia, sin depender de la web. */
const { app, BrowserWindow, ipcMain, shell, dialog, nativeTheme, Menu } = require("electron");
require("./vigia.cjs");
require("./perfil_ventana.cjs");   // (4-12, 4.44.0) el perfil de cada ventana (doble ventana): antes de registrar peticiones
require("./drive_ver.cjs");
const IG = require("./instagram_sesion.cjs");   // (12-12, 4.113.0) la sesión de Instagram del convertidor de redes (él entra; nunca la contraseña)   // (30-11, 4.18.0) ver vídeos de Drive en streaming sin descargarlos (rsdrive://v/<id>)   // (29/11) vigía de tirones: mide qué peticiones bloquean el proceso principal (vigia_tirones.json)
const fs = require("fs");
const path = require("path");
// el icono de las ventanas (y de la barra de tareas); va dentro del paquete (build.files)
const ICONO = path.join(__dirname, "..", "build", "icon.png");
const https = require("https");

app.setAppUserModelId("com.rderandom.studio");
// v3.11 (26/10): la app se llama RandomStudio, pero sus datos (datos.json, sesión de Google, ajustes)
// siguen en la carpeta de siempre: cambiar el nombre los habría dejado atrás
app.setName("RandomStudio");
if (!process.env.STUDIO_CAPTURA) app.setPath("userData", path.join(app.getPath("appData"), "RDeRandom Studio"));

// v3.14.1, él (28/10): "si funciona con los componentes de mi PC, permíteme subirle el consumo: tengo buen
// procesador, buena gráfica y buena RAM". Modo MÁXIMO (por defecto): la gráfica dedicada (en su portátil
// Electron cogía la Intel integrada), rasterizado y vídeo por GPU y más memoria para la página.
// EQUILIBRADO: lo de Chromium de serie. Se lee ANTES de arrancar (cambiarlo pide reiniciar).
const RENDIMIENTO_FILE = path.join(app.getPath("appData"), "RDeRandom Studio", "rendimiento.json");
// 28/10, él: "no lo voy a poner en Máximo, se me gastaría la RAM y la gráfica; algo más que Equilibrado
// pero no tan basto": ALTO (por defecto) = solo la gráfica dedicada y el dibujo por GPU, sin forzar nada.
let rendimiento = { modo: "alto" };
try { rendimiento = { ...rendimiento, ...JSON.parse(fs.readFileSync(RENDIMIENTO_FILE, "utf8")) }; } catch (e) {}
if (rendimiento.modo === "alto" || rendimiento.modo === "maximo") {
  app.commandLine.appendSwitch("force_high_performance_gpu");
  app.commandLine.appendSwitch("enable-gpu-rasterization");
}
if (rendimiento.modo === "maximo") {
  app.commandLine.appendSwitch("ignore-gpu-blocklist");
  app.commandLine.appendSwitch("enable-zero-copy");
  app.commandLine.appendSwitch("enable-features", "CanvasOopRasterization,PlatformHEVCDecoderSupport");
  app.commandLine.appendSwitch("js-flags", "--max-old-space-size=8192");
}
ipcMain.handle("rendimiento-leer", async () => {
  let gpu = "";
  try {
    const g = await app.getGPUInfo("basic");
    const d = (g.gpuDevice || []).find(x => x.active) || (g.gpuDevice || [])[0] || {};
    gpu = d.deviceString || d.driverVendor || (d.vendorId === 4318 ? "NVIDIA" : d.vendorId === 32902 ? "Intel" : "");
    if (!gpu && d.vendorId) gpu = d.vendorId === 4318 ? "NVIDIA" : d.vendorId === 32902 ? "Intel (integrada)" : "id " + d.vendorId;
  } catch (e) {}
  return { modo: rendimiento.modo, gpu, nucleos: require("os").cpus().length, ram: Math.round(require("os").totalmem() / 2 ** 30) };
});
ipcMain.handle("rendimiento-poner", async (e, modo) => {
  try {
    fs.mkdirSync(path.dirname(RENDIMIENTO_FILE), { recursive: true });
    fs.writeFileSync(RENDIMIENTO_FILE, JSON.stringify({ ...rendimiento, modo: ["equilibrado", "alto", "maximo"].includes(modo) ? modo : "alto" }));
    return { ok: true };
  } catch (x) { return { error: x.message }; }
});
ipcMain.handle("app-reiniciar", async () => { app.relaunch(); app.quit(); return true; });

// Con STUDIO_DEBUG=1, los mensajes de consola de la app salen por la terminal
if (process.env.STUDIO_DEBUG) {
  app.on("web-contents-created", (e, wc) => {
    wc.on("console-message", (ev, level, message) => console.log("[app]", typeof ev === "object" && ev.message !== undefined ? ev.message : message));
    wc.on("did-fail-load", (ev, code, desc, url) => console.log("[fallo-carga]", code, desc, url));
  });
}

// En modo captura (pruebas) se usa una carpeta de datos aparte: nunca toca sus
// datos ni choca con su Studio abierto
if (process.env.STUDIO_CAPTURA) app.setPath("userData", path.join(process.env.STUDIO_CAPTURA, "_datos_prueba"));
const gotLock = process.env.STUDIO_CAPTURA ? true : app.requestSingleInstanceLock();
if (!gotLock) app.quit();

let mainWindow = null;

const dataDir = () => app.getPath("userData");
// v3.26: los datos (datos.json, copias y errores.log) van por perfil; las ventanas siguen siendo globales
const datosDir = () => require("./carpetas.cjs").dirDatos();
const dataFile = () => path.join(datosDir(), "datos.json");

// Primera escritura de cada día → copia en /copias (se conservan las últimas 30)
function copiaDiaria(txt) {
  try {
    const dia = new Date().toISOString().slice(0, 10);
    const dir = path.join(datosDir(), "copias");
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, "datos-" + dia + ".json");
    if (!fs.existsSync(f)) fs.writeFileSync(f, txt);
    const files = fs.readdirSync(dir).filter(x => x.startsWith("datos-")).sort();
    while (files.length > 30) fs.unlinkSync(path.join(dir, files.shift()));
  } catch (e) {}
}

// (22-12, 4.177.0) con el perfil de la VENTANA que lo pide. Estas tres no son «handle» y usaban siempre el de la principal: la
// segunda ventana (Carental, Telepizza Jaén) cargaba el calendario de RandomHistorias, lo juntaba con el suyo y lo subía
const { perfilDeVentana, conPerfil } = require("./perfil_ventana.cjs");
const deSuVentana = (e, fn) => { const p = perfilDeVentana(e.sender); return p ? conPerfil(p, fn) : fn(); };
ipcMain.on("studio-load", (e) => deSuVentana(e, () => {
  try { e.returnValue = fs.readFileSync(dataFile(), "utf8"); }
  catch (err) { e.returnValue = null; }
}));

// Los fallos de guardado se apuntan aquí en vez de tragárselos (v3: datos.json
// llevaba sin actualizarse desde el 23/8 mientras las copias diarias sí se hacían)
function apuntarError(donde, err) {
  try { require("./registro.cjs").anotar("error", donde + ": " + (err && (err.stack || err.message) || err)); } catch (e) {}
  try {
    fs.mkdirSync(datosDir(), { recursive: true });
    fs.appendFileSync(path.join(datosDir(), "errores.log"),
      new Date().toISOString() + " " + donde + ": " + (err && (err.code || err.message) || err) + "\n");
  } catch (e) {}
}

ipcMain.on("studio-save", (e, txt) => deSuVentana(e, () => {
  if (typeof txt !== "string") return;
  try { require("./disco.cjs").escribirTexto(dataFile(), txt); } catch (err) { apuntarError("guardar", err); }
  copiaDiaria(txt);
}));

ipcMain.on("studio-clear", (e) => deSuVentana(e, () => {
  try { fs.unlinkSync(dataFile()); } catch (err) {}
}));

// OAuth de Google: abre la pantalla de login en una ventana propia e intercepta
// la vuelta (redirect) para capturar el token sin llegar a cargar la web.
// En modo silencioso (prompt=none) la ventana ni se muestra.
ipcMain.handle("studio-oauth", (ev, url, redirect, opts) => new Promise((resolve) => {
  const silent = !!(opts && opts.silent);
  // (4.98.0, 10-12) él: «MDM en el ordenador, al darle a entrar con Google, no se abre nada». Colgaba siempre de la ventana
  // principal del Studio; si esa estaba minimizada o en la bandeja, Windows escondía también la de Google. Ahora cuelga
  // de la ventana que la pide (MDM Studio, RandomFood, Cash, Fit…) y sale delante.
  let padre = null; try { padre = BrowserWindow.fromWebContents(ev.sender); } catch (e) {}
  if (!padre || padre.isDestroyed() || !padre.isVisible() || padre.isMinimized()) padre = null;
  let win = new BrowserWindow({
    width: 540, height: 680, icon: ICONO,
    show: false,
    parent: padre || undefined,
    autoHideMenuBar: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true }
  });
  let done = false;
  const finish = (hash) => {
    if (done) return; done = true;
    try { win.destroy(); } catch (e) {}
    win = null;
    resolve(hash || "");
  };
  const check = (u) => {
    if (u && typeof u === "string" && u.startsWith(redirect)) {
      // Devolver el fragmento (#access_token, flujo antiguo) o la query (?code, flujo nuevo)
      const h = u.indexOf("#");
      if (h >= 0) { finish(u.slice(h)); return true; }
      const q = u.indexOf("?");
      finish(q >= 0 ? u.slice(q) : "");
      return true;
    }
    return false;
  };
  win.webContents.on("will-redirect", (e, u) => { if (check(u)) e.preventDefault(); });
  win.webContents.on("will-navigate", (e, u) => { if (check(u)) e.preventDefault(); });
  win.webContents.on("did-navigate", (e, u) => { check(u); });
  win.on("closed", () => finish(""));
  if (silent) setTimeout(() => finish(""), 12000);
  else win.once("ready-to-show", () => { try { win.show(); win.focus(); } catch (e) {} });
  win.loadURL(url).catch(() => finish(""));
}));

/* ——— Carpeta local de vídeos y subida directa a YouTube ——— */
ipcMain.handle("studio-pick-folder", async () => {
  const r = await dialog.showOpenDialog(mainWindow || undefined, { properties: ["openDirectory"], title: "Elige tu carpeta de vídeos" });
  return (r.canceled || !r.filePaths.length) ? null : r.filePaths[0];
});

ipcMain.handle("studio-pick-video", async () => {
  const r = await dialog.showOpenDialog(mainWindow || undefined, {
    properties: ["openFile"], title: "Elige el vídeo a subir",
    filters: [{ name: "Vídeos", extensions: ["mp4", "mov", "mkv", "webm", "avi", "m4v"] }]
  });
  return (r.canceled || !r.filePaths.length) ? null : r.filePaths[0];
});

const EXT_VIDEO = new Set([".mp4", ".mov", ".mkv", ".webm", ".avi", ".m4v"]);
ipcMain.handle("studio-scan-videos", async (e, dir) => {
  const out = [];
  const walk = (d, depth) => {
    if (depth > 3 || out.length >= 800) return;
    let entries = [];
    try { entries = fs.readdirSync(d, { withFileTypes: true }); } catch (err) { return; }
    for (const ent of entries) {
      if (out.length >= 800) return;
      const p = path.join(d, ent.name);
      if (ent.isDirectory()) walk(p, depth + 1);
      else if (EXT_VIDEO.has(path.extname(ent.name).toLowerCase())) {
        try { const st = fs.statSync(p); out.push({ path: p, name: ent.name, size: st.size, mtime: st.mtimeMs }); } catch (err) {}
      }
    }
  };
  if (dir && fs.existsSync(dir)) walk(dir, 0);
  return out;
});

// Subida directa a YouTube (sesión reanudable) con progreso hacia la app
ipcMain.handle("studio-yt-upload", async (e, args) => {
  const { filePath, token, meta } = args || {};
  const wc = e.sender;
  if (!filePath || !fs.existsSync(filePath)) throw new Error("El archivo no existe");
  const size = fs.statSync(filePath).size;
  // (22-12) si la red se cae sin cerrar la conexión, no llegaba ningún error y la subida se quedaba parada para siempre
  const sinColgarse = (req) => req.setTimeout(120000, () => req.destroy(new Error("YouTube no responde")));
  const acabarTrabajo = hijos.trabajo("la subida a YouTube");      // (una actualización espera a que acabe)
  try {

  // 1. Abrir la sesión de subida
  const sesion = await new Promise((resolve, reject) => {
    const req = https.request("https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + token,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(size),
        "X-Upload-Content-Type": "video/*"
      }
    }, res => {
      let body = ""; res.on("data", c => body += c);
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300 && res.headers.location) resolve(res.headers.location);
        else {
          let msg = ""; try { msg = JSON.parse(body)?.error?.message || body.slice(0, 200); } catch (x) { msg = body.slice(0, 200); }
          reject(new Error("YouTube rechazó la subida (" + res.statusCode + "): " + msg));
        }
      });
    });
    req.on("error", reject);
    sinColgarse(req);
    req.end(JSON.stringify(meta));
  });

  // 2. Enviar el archivo con progreso. (4-12) Si la conexión se corta (una recopilación pesa más de 2 GB), se pregunta a
  // YouTube cuánto le llegó y se sigue desde ahí, hasta 8 veces; antes había que empezar de cero.
  let enviado = 0, ultimoPct = -1;
  const progreso = () => { const pct = Math.round(enviado / size * 100); if (pct !== ultimoPct) { ultimoPct = pct; try { wc.send("studio-upload-progress", { pct, enviado, total: size }); } catch (err) {} } };
  const leerFin = (res, cb) => { let body = ""; res.on("data", c => body += c); res.on("end", () => cb(body)); };
  const acabado = (code, body) => {
    const data = (() => { try { return JSON.parse(body || "{}"); } catch (x) { return {}; } })();
    if (code >= 200 && code < 300 && data.id) return { videoId: data.id };
    throw Object.assign(new Error(data?.error?.message || ("Error al subir (" + code + ")")), { definitivo: code >= 400 && code < 500 });
  };
  // cuánto tiene YouTube: 308 con Range «bytes=0-N» → seguir desde N+1; 200/201 → ya estaba entero
  const preguntar = () => new Promise((resolve, reject) => {
    const req = https.request(sesion, { method: "PUT", headers: { "Content-Length": "0", "Content-Range": "bytes */" + size } }, res => leerFin(res, body => {
      if (res.statusCode === 308) { const m = /bytes=0-(\d+)/.exec(res.headers.range || ""); resolve({ desde: m ? Number(m[1]) + 1 : 0 }); }
      else { try { resolve({ hecho: acabado(res.statusCode, body) }); } catch (e) { reject(e); } }
    }));
    req.on("error", reject); sinColgarse(req); req.end();
  });
  const enviar = (desde) => new Promise((resolve, reject) => {
    const cab = { "Content-Length": String(size - desde), "Content-Type": "video/*" };
    if (desde > 0) cab["Content-Range"] = "bytes " + desde + "-" + (size - 1) + "/" + size;
    const req = https.request(sesion, { method: "PUT", headers: cab }, res => leerFin(res, body => {
      if (res.statusCode === 308) return reject(new Error("incompleto"));
      try { resolve(acabado(res.statusCode, body)); } catch (e) { reject(e); }
    }));
    enviado = desde;
    const stream = fs.createReadStream(filePath, { start: desde, highWaterMark: 1024 * 1024 });
    req.on("error", x => { stream.destroy(); reject(x); });
    sinColgarse(req);
    stream.on("data", chunk => { enviado += chunk.length; progreso(); });
    stream.on("error", err => { try { req.destroy(err); } catch (x) {} reject(err); });
    stream.pipe(req);
  });
  let desde = 0, ultimoError = null;
  for (let intento = 0; intento < 9; intento++) {
    try { return await enviar(desde); }
    catch (err) {
      if (err.definitivo) throw err;
      ultimoError = err;
      await new Promise(r => setTimeout(r, Math.min(60000, 5000 * (intento + 1))));
      try { const q = await preguntar(); if (q.hecho) return q.hecho; desde = q.desde; }
      catch (e2) { if (e2.definitivo) throw e2; }
    }
  }
  throw new Error("La subida se cortó varias veces: " + ((ultimoError && ultimoError.message) || "sin conexión"));
  } finally { acabarTrabajo(); }
});

// ——— RANKING DE SHORTS (v3) ———
// Lo calcula ranking_studio.py en la carpeta del clon: mide cada Short de
// "Shorts Listos" y Claude Opus 5.5 (su Claude Code del PC) pone la parte
// editorial. Aquí solo se lanza y se lee.
const hijos = require("./hijos.cjs");              // (22-12) si Python no arranca, la tarea acaba con su error; y se cierran todos al salir
const { spawn } = hijos;
// (22-12) la misma carpeta que usan el móvil y la cola (clonkit.clonDir): en un equipo sin disco E: (el Ordenador) el editor buscaba
// los proyectos en otra y «red-abrir» no encontraba lo que se acababa de traer
const CLON_DIR = process.env.RANDOMCLON_DIR || require("./clonkit.cjs").clonDir();
// v3.27 (1/11): los procesos del clon, el ranking y el convertidor usan las CARPETAS DEL PERFIL activo
// (RS_CARPETAS = su carpetas.json; lo lee RandomClon/perfil_carpetas.py)
const perfilC = () => require("./carpetas.cjs");
// (29-11) con la cuenta de Claude del perfil (la del perfil abierto, o la del que se pida: la cola de montaje de ReachIt
// monta un negocio aunque el Studio esté en otro perfil)
const envPerfil = (perfil) => require("./claude.cjs").entornoClaude({ PYTHONIOENCODING: "utf-8", RS_CARPETAS: perfilC().archivoCarpetas(perfil || undefined) }, undefined, perfil || undefined);
// rutas que se pueden abrir: las del clon y las de cualquier carpeta del perfil
const dePerfil = r => !!r && (r.startsWith(CLON_DIR) || Object.values(perfilC().carpetasDe()).some(c => c && r.toLowerCase().startsWith(String(c).toLowerCase())));
const RANKING_PY = () => path.join(CLON_DIR, "ranking_studio.py");
let rankingProc = null;

function correrPython(args) {
  return new Promise((resolve, reject) => {
    const p = spawn("python", [RANKING_PY(), ...args], { cwd: CLON_DIR, env: envPerfil(), windowsHide: true });
    let out = "", err = "";
    const tope = setTimeout(() => { err += "\ntardaba más de 20 min: se ha parado"; hijos.matar(p); }, 20 * 60000);   // (22-12)
    p.on("close", () => clearTimeout(tope));
    p.stdout.on("data", d => out += d); p.stderr.on("data", d => err += d);
    p.on("error", reject);
    p.on("close", code => code === 0 ? resolve(out) : reject(new Error((err || out).slice(-400) || ("código " + code))));
  });
}

ipcMain.handle("ranking-datos", async () => {
  if (!fs.existsSync(RANKING_PY())) return { error: "No encuentro " + RANKING_PY() };
  try {
    // v3.2: lista y ranking en UNA llamada (antes dos procesos de Python cada vez)
    const d = JSON.parse(await correrPython(["datos"]));
    return { lista: d.lista, ranking: d.ranking, eliminados: d.eliminados || [], calibracion: d.calibracion || null, analizando: !!rankingProc };
  } catch (e) { return { error: e.message }; }
});

// v3.2: los Shorts ya subidos, reconocidos por su miniatura en YouTube (o a mano)
ipcMain.handle("ranking-verificar", async () => {
  try {
    const out = await correrPython(["verificar", "150"]);
    const ev = out.split("\n").map(l => { try { return JSON.parse(l); } catch (x) { return null; } }).filter(Boolean);
    const fin = ev.find(x => x.evento === "fin"), err = ev.find(x => x.evento === "error");
    return err ? { error: err.error } : fin || { ok: true };
  } catch (e) { return { error: e.message }; }
});

// v3.9 (26/10): el ranking aprende del canal: rendimiento real de los Shorts subidos -> pesos de
// cada tema y de la duración, y vuelve a poner la nota a todos (sin gastar Claude)
ipcMain.handle("ranking-calibrar", async () => {
  try {
    const out = await correrPython(["calibrar", "200"]);
    const ev = out.split("\n").map(l => { try { return JSON.parse(l); } catch (x) { return null; } }).filter(Boolean);
    const fin = ev.find(x => x.evento === "fin"), err = ev.find(x => x.evento === "error");
    return err ? { error: err.error } : fin || { ok: true };
  } catch (e) { return { error: e.message }; }
});

// v3.4: eliminar un Short del ranking = a Shorts Listos/_Eliminados (se puede recuperar)
ipcMain.handle("ranking-eliminar", async (e, n, recuperar) => {
  if (!Number.isInteger(n)) return { error: "número no válido" };
  try { await correrPython([recuperar ? "recuperar" : "eliminar", String(n)]); return { ok: true }; }
  catch (x) {
    const m = String(x.message || x).match(/"error":\s*"([^"]+)"/);
    return { error: m ? m[1] : x.message };
  }
});

ipcMain.handle("ranking-subido", async (e, n, si) => {
  if (!Number.isInteger(n)) return { error: "número no válido" };
  try { await correrPython(["subido", String(n), si ? "si" : "no"]); return { ok: true }; }
  catch (x) { return { error: x.message }; }
});

ipcMain.handle("ranking-analizar", async (e, opts) => {
  if (rankingProc) return { error: "Ya hay un análisis en marcha" };
  const o = opts || {};
  const args = ["analizar", ...((o.numeros || []).map(String)), "--paralelo", String(o.paralelo || 3)];
  if (o.todo) args.push("--todo");
  if (/^claude-(opus|sonnet)-5-[56]$/.test(String(o.modelo || ""))) args.push("--modelo", o.modelo);
  const wc = e.sender;
  rankingProc = spawn("python", [RANKING_PY(), ...args], { cwd: CLON_DIR, env: envPerfil(), windowsHide: true });
  let resto = "";
  rankingProc.stdout.on("data", d => {
    resto += d; const lineas = resto.split("\n"); resto = lineas.pop();
    for (const l of lineas) { try { wc.send("ranking-progreso", JSON.parse(l)); } catch (x) {} }
  });
  let err = "";
  rankingProc.stderr.on("data", d => err += d);
  rankingProc.on("close", code => {
    rankingProc = null;
    try { wc.send("ranking-progreso", { evento: "cerrado", codigo: code, error: code ? err.slice(-400) : "" }); } catch (x) {}
  });
  return { ok: true };
});

ipcMain.handle("ranking-cancelar", async () => {
  if (rankingProc) { try { rankingProc.kill(); } catch (x) {} }
  return { ok: true };
});

ipcMain.handle("ranking-abrir", async (e, carpeta) => {
  if (dePerfil(carpeta) && fs.existsSync(carpeta)) await shell.openPath(carpeta);
  return { ok: true };
});

// ——— EL CLON DENTRO DE STUDIO (v3.1) ———
// clon.py es la entrada única de la inteligencia del clon: directos, clips y
// montaje sin CapCut. Las consultas rápidas devuelven sus eventos; las tareas
// largas (preparar, clipear, montar) van de una en una y mandan su progreso.
const CLON_PY = () => path.join(CLON_DIR, "clon.py");
const CONSULTAS = new Set(["redsalida", "redversiones", "redrastreo", "estado", "brutos", "vods", "clips", "cribar", "renombrar", "nota", "excluir", "edit", "voces", "titulo", "orden", "anadir", "tira", "aire", "editar", "original", "nuevarecop", "redmedios", "redinfo", "redbiblio", "redonda", "redabrirclip", "redaire", "redtira", "redproxy", "redfuentes", "redrecop", "redsubsplant", "redsonoridad", "redefectos", "redefecto", "pesoclips", "borrarclips", "borrardescartados", "borrarshorts", "oficializar", "mover", "redvoces", "redtts", "redvozproc", "redsubsguardar", "redsubsborrar", "retencion", "aprender", "reddictar", "redstickers", "redhorario"]);
const TAREAS = new Set(["brutosmontar", "preparar", "clipear", "montar", "rehacer", "mejorar", "criba", "revoz", "retitular", "exportar", "guardarclip", "redsubs"]);
let tarea = null;          // { proc, args, eventos: [] }

function leerEventos(texto) {
  const out = [];
  for (const l of String(texto).split("\n")) { const s = l.trim(); if (s.startsWith("{")) { try { out.push(JSON.parse(s)); } catch (x) {} } }
  return out;
}

ipcMain.handle("clon-consultar", async (e, args) => {
  if (!Array.isArray(args) || !CONSULTAS.has(args[0]) || !args.every(a => typeof a === "string")) return { error: "Orden no válida" };
  if (!fs.existsSync(CLON_PY())) return { error: "No encuentro " + CLON_PY() };
  return await new Promise(resolve => {
    const p = spawn("python", [CLON_PY(), ...args], { cwd: CLON_DIR, env: envPerfil(), windowsHide: true });
    let out = "", err = "";
    const tope = setTimeout(() => { err += "\ntardaba más de 30 min: se ha parado"; hijos.matar(p); }, 30 * 60000);   // (22-12)
    p.on("close", () => clearTimeout(tope));
    p.stdout.setEncoding("utf8"); p.stderr.setEncoding("utf8");   // (22-12) una tilde partida entre dos trozos rompía la ruta
    p.stdout.on("data", d => out += d); p.stderr.on("data", d => err += d);
    p.on("error", x => resolve({ error: x.message }));
    p.on("close", code => {
      const eventos = leerEventos(out);
      const fallo = eventos.find(x => x.evento === "error");
      resolve(code === 0 && !fallo ? { eventos } : { eventos, error: (fallo && fallo.mensaje) || err.slice(-400) || ("código " + code) });
    });
  });
});

ipcMain.handle("clon-tarea", async (e, args) => {
  if (tarea) return { error: "Ya hay una tarea del clon en marcha: " + tarea.args.slice(0, 2).join(" ") };
  if (!Array.isArray(args) || !TAREAS.has(args[0]) || !args.every(a => typeof a === "string")) return { error: "Tarea no válida" };
  const proc = spawn("python", [CLON_PY(), ...args], { cwd: CLON_DIR, env: envPerfil(), windowsHide: true });
  tarea = { proc, args, eventos: [], inicio: Date.now() };
  const perfilTarea = perfilC().perfilActivo();
  const enviar = ev => { tarea && (tarea.eventos.push(ev), tarea.eventos.length > 400 && tarea.eventos.shift()); BrowserWindow.getAllWindows().forEach(w => { try { w.webContents.send("clon-progreso", ev); } catch (x) {} }); };
  let resto = "", err = "";
  proc.stdout.setEncoding("utf8"); proc.stderr.setEncoding("utf8");
  proc.stdout.on("data", d => { resto += d; const ls = resto.split("\n"); resto = ls.pop(); leerEventos(ls.join("\n")).forEach(enviar); });
  proc.stderr.on("data", d => { err += d; if (err.length > 20000) err = err.slice(-10000); });
  proc.on("close", code => {
    leerEventos(resto).forEach(enviar);
    // (22-12) exportado = montado: su carpeta de Brutos lo dice sola
    if (code === 0 && args[0] === "exportar" && args[2] !== "clip") {
      try {
        const fin = (tarea ? tarea.eventos : []).filter(x => x.evento === "fin").pop();
        const c = fin && fin.salida && conPerfil(perfilTarea, () => require("./brutos.cjs").exportado(args[1], fin.salida, fin.miniatura));
        if (c) BrowserWindow.getAllWindows().forEach(w => { try { w.webContents.send("brutos-exportado", { ...c, perfil: perfilTarea }); } catch (x) {} });
      } catch (x) { apuntarError("marcar montado", x); }
      // (29-12) los fondos de RDeRandom que lleva quedan usados: el editor le pregunta si van a la papelera
      try { const fin = (tarea ? tarea.eventos : []).filter(x => x.evento === "fin").pop(); if (fin) require("./fondos.cjs").exportado(args[1], fin.salida); } catch (x) { apuntarError("fondos usados", x); }
    }
    enviar({ evento: "cerrado", codigo: code, error: code ? err.slice(-500) : "", tarea: args[0] });
    tarea = null;
  });
  return { ok: true };
});

ipcMain.handle("clon-tarea-estado", async () => tarea ? { activa: true, args: tarea.args, eventos: tarea.eventos, inicio: tarea.inicio } : { activa: false });

ipcMain.handle("clon-cancelar", async () => {
  // el clon lanza ffmpeg, Whisper y Claude: se mata el árbol entero
  if (tarea && tarea.proc) { try { spawn("taskkill", ["/PID", String(tarea.proc.pid), "/T", "/F"], { windowsHide: true }); } catch (x) {} }
  return { ok: true };
});

ipcMain.handle("clon-abrir", async (e, ruta) => {
  if (dePerfil(ruta) && fs.existsSync(ruta)) await shell.openPath(ruta);
  return { ok: true };
});

// ——— CONVERTIDOR YT (v3.4) ———
// El mismo motor de su "Convertidor YT" (convertidor.py --cli): 8 conexiones,
// enlaces frescos si YouTube corta, yt-dlp que se actualiza solo.
const CONVERTIDOR_DIR = process.env.CONVERTIDOR_DIR || "E:\\A RdeRandom\\Convertidor YT";
const RAIZ_RDR = "E:\\A RdeRandom";
let ytProc = null;

ipcMain.handle("yt-destinos", async () => { const c = perfilC().carpetasDe(); return [
  ["Descargas del convertidor", c.descargas || path.join(CONVERTIDOR_DIR, "Descargas")],
  ["Música de la biblioteca", path.join(c.biblioteca || path.join(CLON_DIR, "Biblioteca"), "Música")],
  ["SFX de la biblioteca", path.join(c.biblioteca || path.join(CLON_DIR, "Biblioteca"), "SFX")],
  ["VODs (para clipear)", c.vods || path.join(CLON_DIR, "VODs")],
]; });

ipcMain.handle("yt-descargar", async (e, o) => {
  if (ytProc) return { error: "Ya hay una descarga en marcha" };
  const url = String((o && o.url) || "").trim();
  if (!/^https?:\/\/(www\.|m\.|music\.)?(youtube\.com|youtu\.be)\//i.test(url)) return { error: "Eso no es un enlace de YouTube" };
  const formato = o.formato === "mp3" ? "mp3" : "mp4";
  const args = [path.join(CONVERTIDOR_DIR, "convertidor.py"), "--cli", url, formato,
    "--altura", String(parseInt(o.altura) || 1080), "--kbps", String(parseInt(o.kbps) || 192)];
  if (o.destino && String(o.destino).startsWith(RAIZ_RDR)) args.push("--destino", o.destino);
  else if (perfilC().carpetasDe().descargas) { fs.mkdirSync(perfilC().carpetasDe().descargas, { recursive: true }); args.push("--destino", perfilC().carpetasDe().descargas); }
  const wc = e.sender;
  ytProc = spawn("python", args, { cwd: CONVERTIDOR_DIR, env: envPerfil(), windowsHide: true });
  let resto = "";
  ytProc.stdout.on("data", d => { resto += d; const ls = resto.split("\n"); resto = ls.pop();
    leerEventos(ls.join("\n")).forEach(ev => { try { wc.send("yt-progreso", ev); } catch (x) {} }); });
  let err = ""; ytProc.stderr.on("data", d => { err += d; if (err.length > 8000) err = err.slice(-4000); });
  ytProc.on("close", code => { leerEventos(resto).forEach(ev => { try { wc.send("yt-progreso", ev); } catch (x) {} });
    try { wc.send("yt-progreso", { evento: "cerrado", codigo: code, error: code ? err.slice(-300) : "" }); } catch (x) {}
    ytProc = null; });
  return { ok: true };
});

ipcMain.handle("yt-cancelar", async () => {
  if (ytProc) { try { spawn("taskkill", ["/PID", String(ytProc.pid), "/T", "/F"], { windowsHide: true }); } catch (x) {} }
  return { ok: true };
});

ipcMain.handle("yt-abrir", async (e, ruta) => {
  if (ruta && ruta.startsWith(RAIZ_RDR) && fs.existsSync(ruta)) {
    if (fs.statSync(ruta).isDirectory()) await shell.openPath(ruta); else shell.showItemInFolder(ruta);
  }
  return { ok: true };
});

ipcMain.handle("yt-elegir-carpeta", async () => {
  const r = await dialog.showOpenDialog(mainWindow || undefined, { properties: ["openDirectory"], title: "Dónde guardar las descargas", defaultPath: RAIZ_RDR });
  return (r.canceled || !r.filePaths.length) ? null : r.filePaths[0];
});

// ——— CONVERTIDOR DE REDES (8-12, 4.58.0, MDM › Telepizza Jaén) ———
// YouTube, Instagram y TikTok a MP4 o MP3 (electron/redes_dl.py; YouTube va por el motor rápido de convertidor.py si
// está). SOLO para el perfil de Telepizza Jaén (él: «el convertidor este va a ser exclusivo para el perfil del negocio»).
const PERFILES_REDES = new Set(["reachit-telepizzajaen"]);
let redesProc = null;
const redesPermitido = () => PERFILES_REDES.has(perfilC().perfilActivo());
// el .py va dentro del asar: Python no puede leerlo ahí, así que se copia a userData en cada uso
function redesScript() {
  const dst = path.join(dataDir(), "redes", "redes_dl.py");
  const src = fs.readFileSync(path.join(__dirname, "redes_dl.py"), "utf8");
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  let actual = null; try { actual = fs.readFileSync(dst, "utf8"); } catch (x) {}
  if (actual !== src) fs.writeFileSync(dst, src, "utf8");
  return dst;
}
// (4.65.1) también las Descargas y los Brutos del perfil del convertidor estén donde estén: en el Ordenador viven en
// C:\RandomStudio\Datos\Perfiles\… (fuera de E:\A RdeRandom) y la subida a Drive del móvil daba «No existe» con el
// archivo bajado de verdad (y sin miniatura).
function redesRaices() {
  const r = [RAIZ_RDR, path.join(app.getPath("home"), "Downloads")];
  for (const id of [perfilC().perfilActivo(), ...PERFILES_REDES]) {
    try { const c = perfilC().carpetasDe(id); if (c.descargas) r.push(c.descargas); if (c.bruto) r.push(c.bruto); } catch (x) {}
  }
  return r.map(x => path.resolve(String(x)).toLowerCase());
}
const redesDestinoValido = (d) => {
  if (!d) return false;
  const f = path.resolve(String(d)).toLowerCase();
  return redesRaices().some(r => f === r || f.startsWith(r.endsWith(path.sep) ? r : r + path.sep));
};
ipcMain.handle("redes-destinos", async () => {
  const c = perfilC().carpetasDe();
  return [["Descargas de " + (perfilC().perfilActivo() === "reachit-telepizzajaen" ? "Telepizza Jaén" : "este perfil"), c.descargas],
    ["Brutos de este perfil", c.bruto], ["Descargas de Windows", path.join(app.getPath("home"), "Downloads")]].filter(x => x[1]);
});
function redesLanzar(e, args, canal) {
  const wc = e.sender;
  const p = spawn("python", [redesScript(), ...args], { cwd: path.dirname(redesScript()), env: envPerfil(), windowsHide: true });
  let resto = "", err = "";
  p.stdout.on("data", d => { resto += d; const ls = resto.split("\n"); resto = ls.pop();
    leerEventos(ls.join("\n")).forEach(ev => { try { wc.send(canal, ev); } catch (x) {} }); });
  p.stderr.on("data", d => { err += d; if (err.length > 8000) err = err.slice(-4000); });
  p.on("close", code => { leerEventos(resto).forEach(ev => { try { wc.send(canal, ev); } catch (x) {} });
    try { wc.send(canal, { evento: "cerrado", codigo: code, error: code ? err.slice(-300) : "" }); } catch (x) {}
    if (redesProc === p) redesProc = null; });
  return p;
}
ipcMain.handle("redes-descargar", async (e, o) => {
  if (!redesPermitido()) return { error: "Este convertidor es solo del perfil Telepizza Jaén" };
  if (redesProc) return { error: "Ya hay una descarga en marcha" };
  const url = String((o && o.url) || "").trim();
  if (!/^https?:\/\//i.test(url)) return { error: "Eso no es un enlace" };
  const red = ["auto", "youtube", "instagram", "tiktok"].includes(o.red) ? o.red : "auto";
  const as = await redesAsegurar(); if (as.error) return as;     // (4.60.0) yt-dlp instalado y al día
  let destino = o.destino && redesDestinoValido(o.destino) ? o.destino : perfilC().carpetasDe().descargas;
  fs.mkdirSync(destino, { recursive: true });
  const args = ["bajar", url, "--red", red, "--formato", o.formato === "mp3" ? "mp3" : "mp4", "--altura", String(parseInt(o.altura) || 0),
    "--kbps", String(parseInt(o.kbps) || 192), "--destino", destino, "--h264", o.h264 === false ? "0" : "1", "--texto", o.texto === false ? "0" : "1"];
  const motor = path.join(CONVERTIDOR_DIR, "convertidor.py");
  if (fs.existsSync(motor)) args.push("--yt-motor", motor);
  // (4.113.0) Instagram con la sesión del Studio si la hay (y su pausa entre descargas)
  let ck = null;
  if (red === "instagram" || (red === "auto" && /instagram\.com|instagr\.am/i.test(url))) {
    try { e.sender.send("redes-progreso", { evento: "estado", texto: "Con tu sesión de Instagram (unos segundos entre descarga y descarga)…" }); } catch (x) {}
    ck = await IG.cookiesParaBajar().catch(() => null);
    if (ck) args.push("--cookies", ck);
    if (redesProc) { IG.soltarCookies(ck); return { error: "Ya hay una descarga en marcha" }; }
  }
  redesProc = redesLanzar(e, args, "redes-progreso");
  redesProc.on("close", () => IG.soltarCookies(ck));
  return { ok: true };
});
ipcMain.handle("redes-listar", async (e, o) => {
  if (!redesPermitido()) return { error: "Este convertidor es solo del perfil Telepizza Jaén" };
  const url = String((o && o.url) || "").trim();
  if (!/^https?:\/\//i.test(url)) return { error: "Eso no es un enlace" };
  if (IG.esCuentaInstagram(url) && /instagram\.com|instagr\.am/i.test(url)) {   // (4.113.0) con la sesión del Studio
    try { return { ok: true, ...(await IG.listarInstagram(url, { mas: !!o.mas })) }; } catch (x) { return { error: x.message, instagramSesion: true }; }
  }
  { const as = await redesAsegurar(); if (as.error) return as; }
  return await new Promise(res => {
    const p = spawn("python", [redesScript(), "listar", url, "--red", o.red || "auto", "--max", String(Math.min(60, parseInt(o.max) || 30))],
      { env: envPerfil(), windowsHide: true });
    let out = "", err = "";
    const tope = setTimeout(() => { try { p.kill(); } catch (x) {} }, 120000);
    p.stdout.on("data", d => { out += d; });
    p.stderr.on("data", d => { err += d; });
    p.on("close", () => { clearTimeout(tope); const evs = leerEventos(out);
      const l = evs.find(x => x.evento === "lista"), f = evs.find(x => x.evento === "error");
      res(l ? { ok: true, ...l } : { error: (f && f.mensaje) || "No se pudo leer la cuenta" + (err ? ": " + err.slice(-200) : "") }); });
  });
});
ipcMain.handle("redes-cancelar", async () => {
  if (redesProc) { try { spawn("taskkill", ["/PID", String(redesProc.pid), "/T", "/F"], { windowsHide: true }); } catch (x) {} }
  return { ok: true };
});
ipcMain.handle("redes-abrir", async (e, ruta) => {
  if (ruta && redesDestinoValido(ruta) && fs.existsSync(ruta)) {
    if (fs.statSync(ruta).isDirectory()) await shell.openPath(ruta); else shell.showItemInFolder(ruta);
  }
  return { ok: true };
});

// ——— (8-12, 4.60.0) CONVERTIR DESDE EL MÓVIL ———
// Él: «la mayoría de enlaces me los descargue desde el móvil… utilizar el ordenador como fuente de exportación».
// El móvil deja el pedido en la nube (src/convertir_nube.js); la ventana principal del PC (src/convertir_pc.js) lo baja
// aquí con el mismo motor, lo guarda en las Descargas de Telepizza Jaén y sube una copia a Drive para el móvil (se borra
// a los 30 días; la del disco se queda). Va aparte de lo que se baja a mano en el convertidor (otro proceso).
let redesRemotoProc = null, redesListo = null, redesListoT = 0;
/** yt-dlp (con curl_cffi para TikTok) en el Python de este equipo: se instala si falta y se pone al día cada semana
 *  (Instagram y TikTok cambian a menudo y un yt-dlp viejo deja de bajar). */
function redesAsegurar() {
  if (redesListo && Date.now() - redesListoT < 24 * 3600000) return redesListo;
  redesListoT = Date.now();
  redesListo = new Promise(res => {
    const marca = path.join(dataDir(), "redes", "ytdlp_al_dia.txt");
    let ult = 0; try { ult = Number(fs.readFileSync(marca, "utf8")) || 0; } catch (x) {}
    const prueba = spawn("python", ["-c", "import yt_dlp, curl_cffi"], { windowsHide: true, env: envPerfil() });
    prueba.on("error", () => res({ error: "Falta Python en este equipo" }));
    prueba.on("close", code => {
      if (code === 0 && Date.now() - ult < 7 * 86400000) return res({ ok: true });
      const p = spawn("python", ["-m", "pip", "install", "-U", "--quiet", "--disable-pip-version-check", "yt-dlp[default,curl-cffi]"], { windowsHide: true, env: envPerfil() });
      const tope = setTimeout(() => hijos.matar(p), 5 * 60000);   // (22-12) atascado, bloqueaba todas las descargas un día entero
      p.on("close", () => clearTimeout(tope));
      p.on("error", () => res(code === 0 ? { ok: true } : { error: "No se pudo instalar yt-dlp" }));
      p.on("close", c2 => {
        if (c2 === 0) { try { fs.mkdirSync(path.dirname(marca), { recursive: true }); fs.writeFileSync(marca, String(Date.now())); } catch (x) {} }
        res(c2 === 0 || code === 0 ? { ok: true } : { error: "No se pudo instalar yt-dlp en este equipo (pip)" });
      });
    });
  });
  redesListo.then(r => { if (!r.ok) redesListo = null; });
  return redesListo;
}
/** La miniatura (un fotograma a 360 px) y el texto de la publicación (el .txt) de lo bajado, para el móvil. */
async function redesExtra(archivos) {
  const out = { mini: null, texto: "", cuenta: "", mb: 0 };
  const ok = (archivos || []).filter(a => a && redesDestinoValido(a) && fs.existsSync(a));
  // (4.61.0) una publicación de fotos trae varias: la miniatura sale de la primera y los MB son de todas
  const medios = ok.filter(a => /\.(mp4|mp3|m4a|webm|jpe?g|png|webp)$/i.test(a)), med = medios[0], txt = ok.find(a => /\.txt$/i.test(a));
  if (medios.length) out.mb = Math.round(medios.reduce((t, a) => t + fs.statSync(a).size, 0) / 1048576 * 10) / 10;
  if (txt) {
    const t = fs.readFileSync(txt, "utf8");
    // (el texto de la publicación, tal cual, para «Copiar texto» en el móvil; la cuenta, la fecha y la música aparte)
    const cuerpo = t.split(/^Texto de la publicación:\s*$/m)[1];
    out.texto = cuerpo != null ? cuerpo.split(/^Música:/m)[0].trim().slice(0, 2200) : "";
    const m = t.match(/^Cuenta:\s*(.+)$/m); if (m) out.cuenta = m[1].trim().slice(0, 120);
    const pu = t.match(/^Publicado:\s*(.+)$/m); if (pu && pu[1].trim() !== "?") out.publicado = pu[1].trim();
    const mu = t.match(/^Música:\s*(.+)$/m); if (mu) out.musica = mu[1].trim().slice(0, 160);
  }
  if (med && /\.(mp4|webm|jpe?g|png|webp)$/i.test(med)) {
    const foto = /\.(jpe?g|png|webp)$/i.test(med);
    const d = path.join(dataDir(), "redes", "minis");
    fs.mkdirSync(d, { recursive: true });
    const f = path.join(d, path.basename(med).replace(/\.[^.]+$/, "") + ".jpg");
    await new Promise(r => {
      const p = spawn("ffmpeg", ["-y", "-hide_banner", "-loglevel", "error", ...(foto ? [] : ["-ss", "1"]), "-i", med, "-frames:v", "1", "-vf", "scale=360:-2", "-q:v", "5", f], { windowsHide: true });
      p.on("close", () => r()); p.on("error", () => r());
    });
    if (fs.existsSync(f)) out.mini = f;
  }
  return out;
}
ipcMain.handle("redes-extra", async (e, archivos) => { try { return await redesExtra(archivos); } catch (x) { return { error: x.message }; } });
ipcMain.handle("redes-remoto", async (e, perfil, o) => {
  if (!PERFILES_REDES.has(perfil)) return { error: "El convertidor es solo del perfil Telepizza Jaén" };
  if (redesRemotoProc) return { error: "Ya hay una descarga del móvil en marcha" };
  const url = String((o && o.url) || "").trim();
  if (!/^https?:\/\//i.test(url)) return { error: "Eso no es un enlace" };
  const as = await redesAsegurar(); if (as.error) return as;
  const destino = perfilC().carpetasDe(perfil).descargas;
  if (!destino) return { error: "Este equipo no tiene carpeta de descargas para ese perfil" };
  fs.mkdirSync(destino, { recursive: true });
  const red = ["auto", "youtube", "instagram", "tiktok"].includes(o.red) ? o.red : "auto";
  const args = ["bajar", url, "--red", red, "--formato", o.formato === "mp3" ? "mp3" : "mp4", "--altura", String(parseInt(o.altura) || 0),
    "--kbps", String(parseInt(o.kbps) || 192), "--destino", destino, "--h264", "1", "--texto", "1"];
  const motor = path.join(CONVERTIDOR_DIR, "convertidor.py");
  if (fs.existsSync(motor)) args.push("--yt-motor", motor);
  const wc = e.sender, evs = [];
  let ck = null;   // (4.113.0) Instagram con la sesión del Studio si la hay
  if (red === "instagram" || (red === "auto" && /instagram\.com|instagr\.am/i.test(url))) { ck = await IG.cookiesParaBajar().catch(() => null); if (ck) args.push("--cookies", ck); }
  const r = await new Promise(res => {
    const p = spawn("python", [redesScript(), ...args], { cwd: path.dirname(redesScript()), env: envPerfil(), windowsHide: true });
    redesRemotoProc = p;
    let resto = "", err = "";
    const leer = (txt) => leerEventos(txt).forEach(ev => { evs.push(ev); if (ev.evento === "progreso" || ev.evento === "estado") { try { wc.send("redes-remoto-progreso", ev); } catch (x) {} } });
    p.stdout.on("data", d => { resto += d; const ls = resto.split("\n"); resto = ls.pop(); leer(ls.join("\n")); });
    p.stderr.on("data", d => { err += d; if (err.length > 8000) err = err.slice(-4000); });
    p.on("error", x => { redesRemotoProc = null; IG.soltarCookies(ck); res({ codigo: -1, err: x.message }); });
    p.on("close", code => { leer(resto); redesRemotoProc = null; IG.soltarCookies(ck); res({ codigo: code, err }); });
  });
  const fin = evs.find(x => x.evento === "fin"), fe = evs.find(x => x.evento === "error");
  if (!fin || !(fin.archivos || []).length) return { error: (fe && fe.mensaje) || (r.err ? String(r.err).trim().split("\n").pop().slice(0, 200) : "No se pudo bajar") };
  const avisos = evs.filter(x => x.evento === "aviso").map(x => x.texto).filter(Boolean);
  const cal = evs.filter(x => x.evento === "calidad").map(x => x.texto).pop() || null;
  return { ok: true, archivos: fin.archivos, titulo: fin.titulo, red: fin.red, fotos: fin.fotos || 0, aviso: avisos.join(" · ") || null, calidad: cal, ...(await redesExtra(fin.archivos)) };
});
ipcMain.handle("redes-remoto-listar", async (e, perfil, o) => {
  if (!PERFILES_REDES.has(perfil)) return { error: "El convertidor es solo del perfil Telepizza Jaén" };
  const url = String((o && o.url) || "").trim();
  if (!/^https?:\/\//i.test(url)) return { error: "Eso no es un enlace" };
  if (IG.esCuentaInstagram(url) && /instagram\.com|instagr\.am/i.test(url)) {   // (4.113.0) desde el móvil: 2 páginas (24), con la sesión de este PC
    try {
      if (!(await IG.estadoInstagram()).dentro) return { error: "El PC que lo lee («" + require("os").hostname() + "») no tiene la sesión de Instagram: en ESE PC, entra en RandomStudio › Telepizza Jaén › Convertidor › «Entrar en Instagram»." };
      const a = await IG.listarInstagram(url, { movil: true });
      const b = a.hayMas ? await IG.listarInstagram(url, { mas: true, movil: true }).catch(() => null) : null;
      return { ok: true, ...a, entradas: [...a.entradas, ...((b && b.entradas) || [])] };
    } catch (x) { return { error: x.message }; }
  }
  const as = await redesAsegurar(); if (as.error) return as;
  return await new Promise(res => {
    const p = spawn("python", [redesScript(), "listar", url, "--red", o.red || "auto", "--max", String(Math.min(60, parseInt(o.max) || 30))], { env: envPerfil(), windowsHide: true });
    let out = "", err = "";
    const tope = setTimeout(() => { try { p.kill(); } catch (x) {} }, 120000);
    p.stdout.on("data", d => { out += d; });
    p.stderr.on("data", d => { err += d; });
    p.on("error", x => { clearTimeout(tope); res({ error: x.message }); });
    p.on("close", () => { clearTimeout(tope); const evs = leerEventos(out);
      const l = evs.find(x => x.evento === "lista"), f = evs.find(x => x.evento === "error");
      res(l ? { ok: true, ...l } : { error: (f && f.mensaje) || "No se pudo leer la cuenta" }); });
  });
});
const redesDriveCarpeta = (nombre) => ["RandomStudio", String(nombre || "Telepizza Jaén").replace(/[\\/]/g, " ") + " - Convertidos"];
ipcMain.handle("redes-drive-subir", async (e, token, ruta, nombrePerfil) => {
  try {
    const minis = path.join(dataDir(), "redes", "minis");
    if (!ruta || !(redesDestinoValido(ruta) || String(ruta).startsWith(minis)) || !fs.existsSync(ruta)) return { error: "No existe " + ruta };
    const r = await require("./drive.cjs").subir(token, ruta, redesDriveCarpeta(nombrePerfil));
    return { ok: true, id: r.id, tam: r.tam };
  } catch (x) { return { error: x.message || String(x) }; }
});
// (4.111.0, MDM Studio 0.8.13) él: «lo quitaré de MDM Studio y automáticamente se tiene que borrar tanto del convertidor como de
// mi ordenador… sin posibilidad de recuperarlo». Borra (sin papelera) lo que bajó el convertidor: solo archivos con su forma de
// nombre («… [id].mp4», «… [id] 01.jpg», «… [id].txt») dentro de las carpetas del convertidor, y su miniatura.
const REDES_NOMBRE = /\[[\w-]{5,40}\](?: \d{2})?\.(mp4|mp3|m4a|webm|jpe?g|png|webp|txt)$/i;
ipcMain.handle("redes-borrar-local", async (e, perfil, o) => {
  if (!PERFILES_REDES.has(perfil)) return { error: "El convertidor es solo del perfil Telepizza Jaén" };
  const rutas = new Set((o && Array.isArray(o.rutas) ? o.rutas : []).slice(0, 40).map(String));
  const marca = String((o && o.marca) || "").replace(/[^\w-]/g, "");
  if (marca.length >= 5) {   // (lo bajado antes de 4.111.0 no guardaba sus rutas: se busca por su [id] en las Descargas del perfil)
    try { const d = perfilC().carpetasDe(perfil).descargas; for (const n of fs.readdirSync(d)) if (n.includes("[" + marca + "]")) rutas.add(path.join(d, n)); } catch (x) {}
  }
  const minis = path.join(dataDir(), "redes", "minis"), borrados = [], fallos = [];
  for (const r of rutas) {
    if (!REDES_NOMBRE.test(path.basename(r)) || !redesDestinoValido(r)) { fallos.push(path.basename(r) + ": fuera del convertidor"); continue; }
    try { if (fs.existsSync(r)) { fs.unlinkSync(r); borrados.push(path.basename(r)); } } catch (x) { fallos.push(path.basename(r) + ": " + x.message); continue; }
    try { const m = path.join(minis, path.basename(r).replace(/\.[^.]+$/, "") + ".jpg"); if (fs.existsSync(m)) fs.unlinkSync(m); } catch (x) {}
  }
  return fallos.length ? { error: "No se pudo borrar: " + fallos.join("; "), borrados } : { ok: true, borrados };
});
ipcMain.handle("redes-drive-borrar", async (e, token, id) => {
  try { await require("./drive.cjs").borrar(token, String(id)); return { ok: true }; }
  catch (x) { return /404/.test(x.message || "") ? { ok: true } : { error: x.message || String(x) }; }
});

// v3.11: RandomEditor. Los proyectos son JSON en el clon (_trabajo/random_editor/proyectos)
const RED_DIR = () => path.join(CLON_DIR, "_trabajo", "random_editor", "proyectos");
const redNombre = n => String(n || "").replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
// 4.3.11 (Manu 7-11: «haz un log en el Editor») registro de cambios de cada proyecto, para aprender de sus retoques:
// registro/<proyecto>.original.json = la primera versión (la que montó la IA); registro/<proyecto>/<fecha>.json = cada
// guardado distinto; registro/<proyecto>.jsonl = qué clips se añadieron, quitaron o cambiaron en cada guardado.
const RED_REG = () => path.join(CLON_DIR, "_trabajo", "random_editor", "registro");
function redRegistrar(n, f, nuevo) {
  if (!fs.existsSync(f)) return;
  const antes = JSON.parse(fs.readFileSync(f, "utf8"));
  const limpio = o => JSON.stringify({ ...o, guardado: 0 });
  if (limpio(antes) === limpio(nuevo)) return;
  const d = RED_REG(); fs.mkdirSync(path.join(d, n), { recursive: true });
  const orig = path.join(d, n + ".original.json");
  if (!fs.existsSync(orig)) fs.writeFileSync(orig, JSON.stringify(antes, null, 1), "utf8");
  const sello = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  fs.writeFileSync(path.join(d, n, sello + ".json"), JSON.stringify(nuevo), "utf8");
  const clips = p => { const m = {}; (p.pistas || []).forEach(t => (t.clips || []).forEach(c => { m[c.id] = { pista: t.nombre || t.id, c }; })); return m; };
  const a = clips(antes), b = clips(nuevo), cambios = [];
  const nom = c => String(c.texto || c.nombre || path.basename(c.ruta || "") || c.id).slice(0, 60);
  for (const id in b) {
    if (!a[id]) { cambios.push({ que: "añadido", pista: b[id].pista, clip: nom(b[id].c), en: b[id].c.en }); continue; }
    const campos = Object.keys({ ...a[id].c, ...b[id].c }).filter(k => JSON.stringify(a[id].c[k]) !== JSON.stringify(b[id].c[k]));
    if (campos.length) cambios.push({ que: "cambiado", pista: b[id].pista, clip: nom(b[id].c), campos });
  }
  for (const id in a) if (!b[id]) cambios.push({ que: "quitado", pista: a[id].pista, clip: nom(a[id].c), en: a[id].c.en });
  fs.appendFileSync(path.join(d, n + ".jsonl"), JSON.stringify({ fecha: new Date().toISOString(), copia: sello + ".json", cambios }) + "\n", "utf8");
}
ipcMain.handle("red-guardar", async (e, proyecto) => {
  try {
    const n = redNombre(proyecto && proyecto.nombre);
    if (!n) return { error: "Ponle un nombre al proyecto" };
    fs.mkdirSync(RED_DIR(), { recursive: true });
    const p = { ...proyecto, nombre: n, guardado: new Date().toISOString() };
    const f = path.join(RED_DIR(), n + ".json");
    // (22-12) el identificador del móvil lo pone movil.cjs en el archivo; el editor abierto no lo sabe y al guardar lo borraba: el
    // proyecto salía repetido en el móvil y lo editado sobre la primera copia se quedaba suelto
    try { const a = JSON.parse(fs.readFileSync(f, "utf8")); for (const k of ["id_movil", "perfil"]) if (p[k] == null && a[k] != null) p[k] = a[k]; } catch (x) {}
    try { redRegistrar(n, f, p); } catch (x) {}   // el registro nunca impide guardar
    require("./disco.cjs").escribirJson(f, p);
    try { movil.guardadoEnPC(n); } catch (x) {}      // (4.48.0) la ventana principal lo manda al móvil (si toca)
    return { ok: true, ruta: f, nombre: n };
  } catch (x) { return { error: x.message }; }
});
ipcMain.handle("red-abrir", async (e, nombre) => {
  try { return { proyecto: JSON.parse(fs.readFileSync(path.join(RED_DIR(), redNombre(nombre) + ".json"), "utf8")) }; }
  catch (x) { return { error: x.message }; }
});
// el proyecto de un clip, a un temporal para «Guardar cambios» (no entra en la lista de proyectos)
// 17-12 (RandomEditor › Dictar): lo que él dicta al micro, a un archivo para que el clon lo pase por Whisper (y lo borre)
ipcMain.handle("red-dictado", async (e, bytes) => {
  try {
    const d = path.join(CLON_DIR, "_trabajo", "random_editor", "tmp");
    fs.mkdirSync(d, { recursive: true });
    const f = path.join(d, "dictado_" + Date.now() + ".webm");
    fs.writeFileSync(f, Buffer.from(bytes));
    return { ruta: f };
  } catch (x) { return { error: x.message }; }
});
/* (18-12) DICTADO RÁPIDO: él, «que se dicte y lo escriba más rápido». Un servidor de Python (clon/dictado_rapido.py)
   con Whisper CARGADO; la ventana le manda cada frase al hacer una pausa y el texto sale mientras habla. Se arranca al
   abrir algo dictable, lo comparten las dos ventanas del Studio (mismo puerto) y se apaga solo tras 15 min sin uso. */
const DICTADO_PUERTO = 47815, DICTADO_URL = "http://127.0.0.1:" + DICTADO_PUERTO;
let dictadoProc = null;
const dictadoEstado = async () => {
  try { const r = await fetch(DICTADO_URL + "/estado", { signal: AbortSignal.timeout(1500) }); return r.ok ? await r.json() : null; } catch (x) { return null; }
};
const dictadoDir = () => {
  const ds = [CLON_DIR]; try { ds.push(require("./clonkit.cjs").clonDir()); } catch (x) {}
  return ds.find(d => d && fs.existsSync(path.join(d, "clon", "dictado_rapido.py"))) || null;
};
ipcMain.handle("dictado-preparar", async () => {
  const ya = await dictadoEstado();
  if (ya) return ya;
  const d = dictadoDir();
  if (!d) return { error: "En este equipo no está el dictado (falta el clon)" };
  if (!dictadoProc || dictadoProc.exitCode != null) {
    dictadoProc = spawn("python", ["-X", "utf8", "-m", "clon.dictado_rapido", "--puerto", String(DICTADO_PUERTO)], { cwd: d, env: envPerfil(), windowsHide: true, stdio: "ignore" });
    dictadoProc.on("exit", () => { dictadoProc = null; });
  }
  for (let i = 0; i < 20; i++) { await new Promise(r => setTimeout(r, 250)); const e = await dictadoEstado(); if (e) return e; }
  return { listo: false, cargando: true };
});
ipcMain.handle("dictado-trozo", async (e, bytes) => {
  try {
    const r = await fetch(DICTADO_URL + "/trozo", { method: "POST", body: Buffer.from(bytes), headers: { "Content-Type": "application/octet-stream" }, signal: AbortSignal.timeout(120000) });
    return await r.json();
  } catch (x) { return { error: "El dictado no responde: " + x.message }; }
});
app.on("will-quit", () => { if (dictadoProc) { try { spawn("taskkill", ["/PID", String(dictadoProc.pid), "/T", "/F"], { windowsHide: true }); } catch (x) {} } });
ipcMain.handle("red-guardar-tmp", async (e, proyecto) => {
  try {
    const d = path.join(CLON_DIR, "_trabajo", "random_editor", "tmp");
    fs.mkdirSync(d, { recursive: true });
    const f = path.join(d, "clip_" + Date.now() + ".json");
    fs.writeFileSync(f, JSON.stringify(proyecto), "utf8");
    return { ruta: f };
  } catch (x) { return { error: x.message }; }
});
ipcMain.handle("red-lista", async () => {
  try {
    if (!fs.existsSync(RED_DIR())) return { lista: [] };
    const l = fs.readdirSync(RED_DIR()).filter(f => f.endsWith(".json")).map(f => {
      const st = fs.statSync(path.join(RED_DIR(), f)); return { nombre: f.slice(0, -5), fecha: st.mtimeMs };
    }).sort((a, b) => b.fecha - a.fecha);
    return { lista: l };
  } catch (x) { return { error: x.message }; }
});
// 30-11 (4.23, él: «guardar una máscara como predefinida y en otros vídeos aplicarla con un clic»): las PREDEFINIDAS
// del RandomEditor (máscaras, textos…), para cualquier proyecto. Un JSON por equipo: { mascaras:[…], textos:[…] }
const RED_PREDEF = () => path.join(CLON_DIR, "_trabajo", "random_editor", "predefinidos.json");
function redPredefLeer() {
  const f = RED_PREDEF();
  if (!fs.existsSync(f)) return {};
  try { return JSON.parse(fs.readFileSync(f, "utf8")) || {}; }
  catch (x) { try { fs.renameSync(f, f.replace(/\.json$/, ".roto-" + Date.now() + ".json")); } catch (y) {} return {}; }   // (roto: se aparta, nunca se pisa a ciegas)
}
ipcMain.handle("red-predef-leer", async () => { try { return { datos: redPredefLeer() }; } catch (x) { return { error: x.message, datos: {} }; } });
ipcMain.handle("red-predef-guardar", async (e, tipo, lista) => {
  try {
    const k = String(tipo || "").replace(/[^a-z_]/gi, "");
    if (!k) return { error: "Tipo de predefinida vacío" };
    const d = redPredefLeer(); d[k] = Array.isArray(lista) ? lista : [];
    const f = RED_PREDEF(); fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f + ".tmp", JSON.stringify(d, null, 1), "utf8"); fs.renameSync(f + ".tmp", f);
    return { datos: d };
  } catch (x) { return { error: x.message }; }
});
// 28/10, él: "en el editor añade la opción de poder exportar como vídeo": a donde él elija
ipcMain.handle("red-elegir-destino", async (e, nombre) => {
  // (4/11) por defecto, en la carpeta de salida del perfil (Editados\<perfil>)
  const def = path.join(perfilC().carpetasDe().listos || path.join(CLON_DIR, "Shorts Listos"), String(nombre || "Sin título").replace(/[<>:"/\\|?*]/g, "").trim() + ".mp4");
  const r = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender) || undefined, { title: "Exportar vídeo", defaultPath: def,
    filters: [{ name: "Vídeo MP4", extensions: ["mp4"] }] });
  return r.canceled || !r.filePath ? null : r.filePath;
});
ipcMain.handle("red-elegir-archivos", async (e) => {
  const r = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender) || undefined, { properties: ["openFile", "multiSelections"], title: "Meter archivos en el RandomEditor",
    filters: [{ name: "Vídeo y audio", extensions: ["mp4", "mov", "mkv", "webm", "mp3", "wav", "m4a", "ogg", "flac", "aac"] }] });
  return (r.canceled || !r.filePaths.length) ? [] : r.filePaths;
});

ipcMain.handle("clon-elegir-carpeta", async () => {
  const r = await dialog.showOpenDialog(mainWindow || undefined, { properties: ["openDirectory"], title: "Carpeta de los VODs",
    defaultPath: perfilC().carpetasDe().vods || path.join(CLON_DIR, "VODs") });
  return (r.canceled || !r.filePaths.length) ? null : r.filePaths[0];
});

// ——— v3.14: EL RANDOMEDITOR EN SU PROPIA VENTANA ———
// Él (28/10): "un apartado aparte para el Editor, individual del Studio, pero anexado: una ventana que
// salga del Studio cuando se requiera, que funcione fluido". Es la misma página (dist/index.html#editor)
// en otro proceso de render: lo que haga el Studio no le quita fluidez, y al revés. Se cierra con el Studio.
let editorWin = null, editorListo = false, editorPendiente = null, editorSucio = false;
const ventanaEditorFile = () => path.join(dataDir(), "ventana_editor.json");
function abrirEditor(req) {
  const conClip = req && (req.carpeta || req.recopilacion || req.proyecto || (Array.isArray(req.archivos) && req.archivos.length)) ? req : null;   // (4.23.2) o los clips de una carpeta de Brutos, sin IA    // un clip, una recopilación entera o (v3.40) un proyecto guardado
  if (editorWin && !editorWin.isDestroyed()) {
    if (editorWin.isMinimized()) editorWin.restore();
    if (process.env.STUDIO_CAPTURA) editorWin.showInactive(); else { editorWin.show(); editorWin.focus(); }
    if (conClip) { if (editorListo) editorWin.webContents.send("editor-peticion", conClip); else editorPendiente = conClip; }
    return editorWin;
  }
  let v = {}; try { v = JSON.parse(fs.readFileSync(ventanaEditorFile(), "utf8")); } catch (x) {}
  editorListo = false; editorPendiente = conClip; editorSucio = false;
  editorWin = new BrowserWindow({
    width: v.width || 1600, height: v.height || 960, x: v.x, y: v.y, minWidth: 1100, minHeight: 680,
    backgroundColor: "#0e0e0e", title: "RandomEditor", show: false, autoHideMenuBar: true, icon: path.join(__dirname, "..", "build", "editor.png"),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false,
      backgroundThrottling: !process.env.STUDIO_CAPTURA }
  });
  if (process.platform === "win32" && app.isPackaged) try { editorWin.setAppDetails({ appId: EDITOR_PC.id, appIconPath: iconoApp("editor"), appIconIndex: 0,
    relaunchCommand: '"' + process.execPath + '" --app=editor', relaunchDisplayName: EDITOR_PC.titulo }); } catch (e) {}
  if (v.max && !process.env.STUDIO_CAPTURA) editorWin.maximize();
  editorWin.once("ready-to-show", () => { try { if (process.env.STUDIO_CAPTURA) { aPortatil(editorWin); editorWin.showInactive(); } else editorWin.show(); } catch (x) {} });
  editorWin.loadFile(path.join(__dirname, "..", "dist", "index.html"), { hash: "editor" });
  editorWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: "deny" }; });
  editorWin.webContents.on("will-navigate", (e, u) => { if (!u.startsWith("file:")) e.preventDefault(); });
  editorWin.on("close", e => {
    /* 17-12 (él: «antes de actualizarlo, que se guarde automáticamente el proyecto, porque antes casi me lo vuela»): con
       cambios sin guardar, primero se le pide al editor que GUARDE (como el autoguardado) y se cierra solo al acabar; el
       aviso de «cerrar sin guardar» queda solo si no puede (proyecto sin nombre o un clip abierto) o no contesta en 5 s */
    if (editorSucio && !process.env.STUDIO_CAPTURA && !editorGuardandoAlCerrar && !editorPreguntar) {
      e.preventDefault(); editorGuardandoAlCerrar = true;
      const w = editorWin;
      const seguir = ok => { if (!editorGuardandoAlCerrar) return; editorGuardandoAlCerrar = false; clearTimeout(t);
        if (ok) { editorSucio = false; if (saliendoApp) app.quit(); else if (w && !w.isDestroyed()) w.close(); }
        else if (w && !w.isDestroyed()) { editorPreguntar = true; w.close(); } };
      const t = setTimeout(() => seguir(false), 5000);
      editorRespuestaGuardado = seguir;
      try { w.webContents.send("editor-guardar-ya"); } catch (x) { seguir(false); }
      return;
    }
    if (editorGuardandoAlCerrar) { e.preventDefault(); return; }
    if (editorSucio && !process.env.STUDIO_CAPTURA) {
      editorPreguntar = false;
      const r = dialog.showMessageBoxSync(editorWin, { type: "question", buttons: ["Cerrar sin guardar", "Cancelar"], defaultId: 1, cancelId: 1,
        title: "RandomEditor", message: "Hay cambios sin guardar en el RandomEditor.", detail: "¿Cerrarlo igualmente?" });
      if (r !== 0) {
        // (22-12) «Cancelar»: se deshace el cierre entero. Antes el Studio se quedaba en «Guardando todo y reiniciando…», «Actualizar»
        // ya no hacía nada y al cerrar después solo el editor se cerraba todo
        e.preventDefault(); saliendoApp = false; cerrandoTodo = false; cerrarPrincipal = false;
        try { require("./actualizar.cjs").cancelado(); } catch (x) {}
        return;
      }
    }
    try { if (!process.env.STUDIO_CAPTURA) fs.writeFileSync(ventanaEditorFile(), JSON.stringify({ ...editorWin.getNormalBounds(), max: editorWin.isMaximized() })); } catch (x) {}
  });
  editorWin.on("closed", () => { editorWin = null; editorListo = false;
    if (cerrarPrincipal && mainWindow && !mainWindow.isDestroyed()) { cerrarPrincipal = false; setImmediate(() => { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.close(); }); return; }   // (22-12) la X del Studio esperaba al editor
    if ((!mainWindow || mainWindow.isDestroyed()) && !Object.keys(appWins).length && !process.env.STUDIO_CAPTURA) app.quit(); });   // (4.95.0) abierto solo con --app=editor
  return editorWin;
}
// (21-12) si el RandomEditor está abierto: los clips bajados de Drive no se borran mientras se puede estar editando
ipcMain.handle("editor-abierto", async () => !!(editorWin && !editorWin.isDestroyed()));
ipcMain.handle("editor-abrir", async (e, req) => {
  const w = abrirEditor(req);
  // (4.44.0) el RandomEditor trabaja con el perfil de la ventana que lo abre (la principal o la segunda)
  try { const pv = require("./perfil_ventana.cjs"); pv.ponerPerfilVentana(w.webContents, pv.perfilDeVentana(e.sender)); } catch (x) {}
  return true;
});

/* (4-12, 4.44.0, él: «una opción de doble ventana para poder poner 2 perfiles… solo para portátiles, PCs y torres») LA
 * SEGUNDA VENTANA: otro Studio entero con otro perfil (perfil_ventana.cjs). Una sola; se cierra con la principal. */
let segundaWin = null;
const ventanaSegundaFile = () => path.join(dataDir(), "ventana_segunda.json");
/* (5-12, 4.47.3, él: «cuando se actualice el RandomStudio, que se reabra con la doble ventana que estaba abierta… si no
 * estuviese en mi casa no podría acceder a Carental») «abierta» en ventana_segunda.json: true mientras está abierta y si se
 * cierra con el Studio entero (actualización, reinicio, cerrar la principal); false solo si él cierra la 2.ª ventana a mano.
 * Al arrancar, si estaba abierta, se reabre sola (y entra sola en su perfil guardado: main.jsx → perfilSegundaGuardado). */
let cerrandoTodo = false;
app.on("before-quit", () => { cerrandoTodo = true; });
function guardarSegunda(abierta) {
  try { if (!segundaWin || segundaWin.isDestroyed()) return;
    fs.writeFileSync(ventanaSegundaFile(), JSON.stringify({ ...segundaWin.getNormalBounds(), max: segundaWin.isMaximized(), abierta: !!abierta })); } catch (x) {}
}
function reabrirSegundaSiEstaba() {
  let v = {}; try { v = JSON.parse(fs.readFileSync(ventanaSegundaFile(), "utf8")); } catch (x) {}
  // el primer arranque con 4.47.3 (el archivo aún sin «abierta», lo escribió una versión vieja): si este equipo ya usó la
  // 2.ª ventana, se abre (la actualización a esta versión la cerró sin apuntarlo; él puede estar fuera de casa)
  const transicion = v.abierta === undefined && Object.keys(v).length > 0;
  if (!v.abierta && !transicion) return;
  try { require("./registro.cjs").anotar("version", "se reabre la 2.ª ventana (" + (transicion ? "primer arranque de 4.47.3" : "estaba abierta al cerrarse el Studio") + ")"); } catch (x) {}
  abrirSegunda();
}
function abrirSegunda() {
  if (segundaWin && !segundaWin.isDestroyed()) { if (segundaWin.isMinimized()) segundaWin.restore(); segundaWin.show(); segundaWin.focus(); return segundaWin; }
  let v = {}; try { v = JSON.parse(fs.readFileSync(ventanaSegundaFile(), "utf8")); } catch (x) {}
  segundaWin = new BrowserWindow({
    width: v.width || 1280, height: v.height || 860, x: v.x, y: v.y, minWidth: 900, minHeight: 600,
    backgroundColor: "#000000", icon: ICONO, title: "RandomStudio · 2.ª ventana", show: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, backgroundThrottling: true }
  });
  if (v.max) segundaWin.maximize();
  segundaWin.once("ready-to-show", () => { try { segundaWin.show(); } catch (x) {} guardarSegunda(true); });
  const principal = require("./carpetas.cjs").perfilPrincipal();
  segundaWin.loadFile(path.join(__dirname, "..", "dist", "index.html"), { search: "segunda=1&principal=" + encodeURIComponent(principal) });
  segundaWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: "deny" }; });
  segundaWin.webContents.on("will-navigate", (e, u) => { if (!u.startsWith("file:")) e.preventDefault(); });
  segundaWin.on("close", () => { guardarSegunda(cerrandoTodo); });
  segundaWin.on("closed", () => { segundaWin = null; });
  return segundaWin;
}
ipcMain.handle("segunda-abrir", async () => { abrirSegunda(); return { ok: true }; });
ipcMain.handle("segunda-estado", async () => ({ ok: true, abierta: !!(segundaWin && !segundaWin.isDestroyed()),
  principal: require("./carpetas.cjs").perfilPrincipal(), suya: segundaWin && !segundaWin.isDestroyed() ? require("./perfil_ventana.cjs").perfilDeVentana(segundaWin.webContents) : null }));
// (1-12, 4.32.0) RandomCash y RandomFit, APARTE del Studio también en el PC. Él: «vamos a ponerle una entrada en el PC,
// fuera de los perfiles… lo pondré en el escritorio con acceso rápido, y en la barra de tareas». Cada una tiene su acceso
// directo (RandomStudio.exe --app=cash / --app=fit, en el escritorio y en el menú Inicio) que abre SOLO su ventana, sin la
// pantalla de perfiles (entra con la cuenta guardada: src/entrada_app.jsx), con su icono y su propio grupo en la barra de
// tareas (su AppUserModelID). Si el Studio ya está abierto, la ventana sale de él; si no, se abre sola, sin el Studio.
const APPS_PC = {
  cash: { titulo: "RandomCash", ancho: 1240, id: "com.rderandom.cash", desc: "Tus cuentas" },
  fit: { titulo: "RandomFit", ancho: 1200, id: "com.rderandom.fit", desc: "Tu gimnasio" },
  food: { titulo: "RandomFood", ancho: 1100, id: "com.rderandom.food", desc: "Comida con Claudia" },   // (10-12) en el PC como las demás
  mdm: { titulo: "MDM Studio", ancho: 1280, id: "com.rderandom.mdm", desc: "Ideas, grabaciones y vídeos de MDM" },   // (10-12, él: «hacerle .exe… que se puedan manejar desde el ordenador»)
};
// (4.95.0, 10-12, él: «haz también .exe para RandomEditor») el editor también se abre solo, con --app=editor: su ventana de
// siempre (abrirEditor), pero con su logo y su propio grupo en la barra de tareas
const EDITOR_PC = { titulo: "RandomEditor", id: "com.rderandom.editor" };
const appDeArgs = (argv) => { const a = (argv || []).find(x => /^--app=/i.test(String(x))); const t = a && String(a).slice(6).toLowerCase(); return APPS_PC[t] || t === "editor" ? t : null; };
const abrirPorArgs = (t) => t === "editor" ? abrirEditor(null) : abrirAppPC(t);
const appWins = {};
/** El .ico de la app FUERA del asar (los accesos directos y la barra de tareas no leen dentro).
 * (4.32.6) Con su huella en el nombre (cash-1a2b3c4d.ico): si el nombre no cambia, Windows sigue enseñando el icono
 * viejo de su caché aunque el archivo sea nuevo (le pasó con los logos nuevos del 1-12). */
// (4.94.0) junto al .exe (App\versiones\iconos), no en la carpeta de datos: la misma que usa tools/instalar.mjs al instalar,
// y así un Studio abierto dentro de la burbuja de Claude no deja los iconos donde Windows no los ve
const dirIconos = () => app.isPackaged ? path.join(path.dirname(process.execPath), "versiones", "iconos") : path.join(app.getPath("userData"), "iconos");
function iconoApp(t) {
  const dir = dirIconos();
  try {
    const orig = fs.readFileSync(path.join(__dirname, "..", "build", t + ".ico"));
    // (2-12, «-r»: un nombre que Windows no haya visto: con el Studio abierto dentro de la burbuja de Claude, Windows buscó el
    // icono en la carpeta de verdad, no lo encontró y se quedó con la hoja en blanco para ese nombre)
    const dest = path.join(dir, t + "-" + require("crypto").createHash("sha1").update(orig).digest("hex").slice(0, 8) + "-r.ico");
    if (!fs.existsSync(dest)) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(dest, orig); }
    return dest;
  } catch (e) { return path.join(dir, t + ".ico"); }
}
/** (4.32.6) Al abrir: los accesos directos de RandomStudio y de cada app (escritorio, menú Inicio y anclados a la barra de
 * tareas) se ponen al icono de esta versión. No se crea ni se borra ninguno.
 * (4.96.0, 10-12, él: «tengo el logo del Random Studio nuevo. Si clico en él… se abre el Random Studio, pero con el logo
 * anterior… siempre pasa lo mismo con los logos y los .exe») Dos causas:
 *  1. El acceso anclado no llevaba el identificador (AppUserModelID) de la ventana (com.rderandom.studio.ventana,
 *     com.rderandom.mdm…): Windows la trataba como OTRA app y le ponía otro botón con el icono que tenía guardado para ese
 *     identificador (el viejo). Ahora cada acceso lleva el mismo identificador que su ventana, y la ventana se abre DENTRO
 *     del botón anclado, con su icono.
 *  2. Lo anclado desde los .exe de RandomStudio\Apps (lanzadores que se cierran al momento) nunca podía agrupar la ventana:
 *     se cambia por el acceso de verdad (RandomStudio.exe --app=…), con el mismo icono y el mismo nombre. */
const ID_STUDIO = "com.rderandom.studio.ventana";
const idDeApp = (t) => t === "icon" ? ID_STUDIO : t === "editor" ? EDITOR_PC.id : APPS_PC[t].id;
// (11-12) RandomStudio también como «app» del PC: su acceso en el escritorio y su .exe en Apps
const STUDIO_PC = { titulo: "RandomStudio", id: ID_STUDIO, desc: "Gestor de contenido" };
const datosApp = (t) => t === "icon" ? STUDIO_PC : t === "editor" ? { ...EDITOR_PC, desc: "Editor de vídeo" } : APPS_PC[t];
const argsApp = (t) => t === "icon" ? "" : "--app=" + t;
function iconosAlDia() {
  if (process.platform !== "win32" || !app.isPackaged || process.env.STUDIO_CAPTURA) return;
  const exe = process.execPath.toLowerCase(), carpeta = path.dirname(path.dirname(process.execPath));
  // los lanzadores de RandomStudio\Apps (RandomCash.exe…) → su app
  const lanzadores = {};
  for (const t of ["icon", "editor", ...Object.keys(APPS_PC)]) lanzadores[path.join(carpeta, "Apps", datosApp(t).titulo + ".exe").toLowerCase()] = t;
  const dirs = [app.getPath("desktop"), path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs"),
    path.join(app.getPath("appData"), "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar"), carpeta];
  let cambio = false;
  for (const dir of dirs) {
    let lista = []; try { lista = fs.readdirSync(dir).filter(f => /\.lnk$/i.test(f)); } catch (e) { continue; }
    for (const f of lista) {
      const lnk = path.join(dir, f);
      try {
        const d = shell.readShortcutLink(lnk), destino = (d.target || "").toLowerCase();
        const deLanzador = lanzadores[destino];
        if (destino !== exe && !deLanzador) continue;
        const m = /--app=(\w+)/.exec(d.args || "");
        const t = deLanzador || (m && (APPS_PC[m[1]] || m[1] === "editor") ? m[1] : "icon");
        const ico = iconoApp(t), id = idDeApp(t);
        if (deLanzador) {
          const c = datosApp(t);
          shell.writeShortcutLink(lnk, "replace", { target: process.execPath, args: argsApp(t), cwd: path.dirname(process.execPath),
            icon: ico, iconIndex: 0, appUserModelId: id, description: c.titulo });
          cambio = true; continue;
        }
        if ((d.icon || "").toLowerCase() === ico.toLowerCase() && d.appUserModelId === id) continue;
        shell.writeShortcutLink(lnk, "update", { icon: ico, iconIndex: 0, appUserModelId: id });
        cambio = true;
      } catch (e) {}
    }
  }
  // los .ico de antes (sin huella o de otra versión) sobran. (4.96.0) Solo si TODOS los de esta versión están: si a esta le
  // falta alguno dentro (le pasó a la 4.94-4.95 con MDM Studio, RandomFood y RandomEditor), borraba los buenos del instalador
  try {
    const dir = dirIconos(), tipos = ["icon", "editor", ...Object.keys(APPS_PC)];
    if (tipos.every(t => fs.existsSync(path.join(__dirname, "..", "build", t + ".ico")))) {
      const vivos = new Set(tipos.map(t => path.basename(iconoApp(t))));
      for (const f of fs.readdirSync(dir)) if (!vivos.has(f)) try { fs.unlinkSync(path.join(dir, f)); } catch (e) {}
    }
  } catch (e) {}
  if (cambio) { try { require("child_process").spawn("ie4uinit.exe", ["-show"], { detached: true, stdio: "ignore", windowsHide: true }).unref(); } catch (e) {}
    try { require("./registro.cjs").anotar("apps", "iconos e identificadores de los accesos directos al día"); } catch (x) {} }
  // (11-12) los .exe de <RandomStudio>\Apps, en cada equipo: se rehacen si faltan o si cambió su logo (electron/lanzadores.cjs)
  try {
    require("./lanzadores.cjs").hacerLanzadores({ carpeta, exe: process.execPath, version: require("../package.json").version, ico: (t) => iconoApp(t) })
      .then((r) => { if (r.length) { try { require("child_process").spawn("ie4uinit.exe", ["-show"], { detached: true, stdio: "ignore", windowsHide: true }).unref(); } catch (e) {}
        try { require("./registro.cjs").anotar("apps", "lanzadores .exe rehechos: " + r.join(", ")); } catch (x) {} } }).catch(() => {});
  } catch (e) {}
}
function abrirAppPC(t) {
  const w0 = appWins[t];
  if (w0 && !w0.isDestroyed()) { if (w0.isMinimized()) w0.restore(); w0.show(); w0.focus(); return w0; }
  const c = APPS_PC[t];
  const win = new BrowserWindow({ width: c.ancho, height: 860, minWidth: 380, minHeight: 600, backgroundColor: "#09090B", title: c.titulo, show: false,
    autoHideMenuBar: true, icon: path.join(__dirname, "..", "build", t + ".png"),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false } });
  // su propio grupo en la barra de tareas: «Anclar a la barra de tareas» la vuelve a abrir con --app=
  if (process.platform === "win32" && app.isPackaged) try { win.setAppDetails({ appId: c.id, appIconPath: iconoApp(t), appIconIndex: 0,
    relaunchCommand: '"' + process.execPath + '" --app=' + t, relaunchDisplayName: c.titulo }); } catch (e) {}
  win.once("ready-to-show", () => { try { win.show(); } catch (x) {} });
  win.loadFile(path.join(__dirname, "..", "dist", "index.html"), { hash: t });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (ev, u) => { if (!u.startsWith("file:")) ev.preventDefault(); });
  win.on("closed", () => { delete appWins[t]; if ((!mainWindow || mainWindow.isDestroyed()) && !Object.keys(appWins).length && !process.env.STUDIO_CAPTURA) app.quit(); });
  appWins[t] = win;
  return win;
}
ipcMain.handle("cash-abrir", async () => { abrirAppPC("cash"); return true; });
ipcMain.handle("fit-abrir", async () => { abrirAppPC("fit"); return true; });
ipcMain.handle("mdm-abrir", async () => { abrirAppPC("mdm"); return true; });   // (10-12) MDM Studio en su ventana
ipcMain.handle("food-abrir", async () => { abrirAppPC("food"); return true; });
/** Los accesos directos de cada app (escritorio y menú Inicio), una sola vez por equipo: si él los borra o los mueve, no se
 *  vuelven a crear solos. (11-12) También RandomStudio y RandomEditor (él: «el Random Studio ha desaparecido»). */
function crearAccesosApps() {
  if (process.platform !== "win32" || !app.isPackaged || process.env.STUDIO_CAPTURA) return;
  const marca = path.join(app.getPath("userData"), "accesos_apps.json");
  let hechos = {}; try { hechos = JSON.parse(fs.readFileSync(marca, "utf8")); } catch (e) {}
  const inicio = path.join(app.getPath("appData"), "Microsoft", "Windows", "Start Menu", "Programs");
  let cambio = false;
  for (const t of ["icon", "editor", ...Object.keys(APPS_PC)]) {
    const c = datosApp(t);
    if (c.sinAcceso) continue;
    for (const [donde, dir] of [["escritorio", app.getPath("desktop")], ["inicio", inicio]]) {
      const k = t + ":" + donde, lnk = path.join(dir, c.titulo + ".lnk");
      const esta = fs.existsSync(lnk);
      if (hechos[k] === process.execPath && esta) continue;
      // (14-12, él: «vuelven a aparecer aunque los borre») antes solo se respetaba el borrado si el .exe era el mismo, y cada
      // actualización (otra carpeta en versiones/) los volvía a crear. Ahora: en el ESCRITORIO nunca se crea ninguno (solo se
      // pone al día el que ya hay) y en el menú Inicio se crea una sola vez por equipo; si lo borra, no vuelve.
      if (!esta && (donde === "escritorio" || hechos[k])) { if (!hechos[k]) { hechos[k] = "no"; cambio = true; } continue; }
      try {
        shell.writeShortcutLink(lnk, fs.existsSync(lnk) ? "replace" : "create", { target: process.execPath, args: argsApp(t), cwd: path.dirname(process.execPath),
          icon: iconoApp(t), iconIndex: 0, appUserModelId: c.id, description: c.titulo + " · " + c.desc });
        hechos[k] = process.execPath; cambio = true;
        try { require("./registro.cjs").anotar("apps", "acceso directo de " + c.titulo + " en " + donde); } catch (x) {}
      } catch (e) {}
    }
  }
  if (cambio) try { fs.writeFileSync(marca, JSON.stringify(hechos, null, 1)); } catch (e) {}
}
// 8/11 (fase 3): «Programar en redes» desde el editor: la ventana principal va al programador con ese vídeo resaltado
ipcMain.handle("editor-programar", async (e, ruta) => {
  if (!mainWindow) return false;
  try { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.show(); mainWindow.focus(); } catch (x) {}
  mainWindow.webContents.send("ir-a-programar", String(ruta || ""));
  return true;
});
ipcMain.handle("editor-listo", async () => {
  editorListo = true;
  if (editorPendiente && editorWin) { editorWin.webContents.send("editor-peticion", editorPendiente); editorPendiente = null; }
  return true;
});
ipcMain.on("editor-sucio", (e, si) => { editorSucio = !!si; });
// 17-12: guardar al cerrar (ver editorWin.on("close"))
let editorGuardandoAlCerrar = false, editorPreguntar = false, editorRespuestaGuardado = null, saliendoApp = false, cerrarPrincipal = false;
app.on("before-quit", () => { saliendoApp = true; });
ipcMain.on("editor-guardado-ya", (e, ok) => { const f = editorRespuestaGuardado; editorRespuestaGuardado = null; if (f) f(!!ok); });

// v3.11: la ventana recuerda su tamaño y si estaba maximizada
const ventanaFile = () => path.join(dataDir(), "ventana.json");
function leerVentana() { try { return JSON.parse(fs.readFileSync(ventanaFile(), "utf8")); } catch (e) { return {}; } }
function guardarVentana() {
  if (!mainWindow || process.env.STUDIO_CAPTURA) return;
  try { fs.writeFileSync(ventanaFile(), JSON.stringify({ ...mainWindow.getNormalBounds(), max: mainWindow.isMaximized() })); } catch (e) {}
}

// v3.11, él: "que cuando está en modo oscuro la ventana se ponga oscura también, no que se quede
// blanco el borde": la barra de título de Windows sigue al tema de la app
ipcMain.handle("tema-ventana", (e, tema) => {
  nativeTheme.themeSource = tema === "light" ? "light" : "dark";
  if (mainWindow) mainWindow.setBackgroundColor(tema === "light" ? "#f6f5f2" : "#000000");
  return true;
});

// 31/10, él: "prueba todo en la pantalla del portátil siempre, que la principal la estoy usando": en el
// modo de pruebas (STUDIO_CAPTURA) las ventanas van a la pantalla que NO es la principal y sin quitar el foco
function aPortatil(win) {
  // (el portátil va a otra escala que la principal: Windows recoloca mal la ventana la primera vez, así que
  // se vuelve a ajustar a su área justo después de mostrarse)
  const ajustar = () => {
    try {
      const { screen } = require("electron");
      const pri = screen.getPrimaryDisplay(), d = screen.getAllDisplays().find(x => x.id !== pri.id) || pri;
      if (!win.isDestroyed()) win.setBounds({ x: d.workArea.x, y: d.workArea.y, width: d.workArea.width, height: d.workArea.height });
    } catch (e) {}
  };
  ajustar();
  [150, 600, 1500].forEach(ms => setTimeout(ajustar, ms));
}

const caidas = [];
function createWindow() {
  nativeTheme.themeSource = "dark";   // hasta que la app diga su tema (por defecto oscuro): sin destello blanco
  const v = leerVentana();
  mainWindow = new BrowserWindow({
    width: v.width || 1440, height: v.height || 900, x: v.x, y: v.y,
    minWidth: 900, minHeight: 600,
    backgroundColor: "#000000", icon: ICONO,
    title: "RandomStudio",
    show: !process.env.STUDIO_CAPTURA,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      // sin freno: minimizada o con la pantalla bloqueada sigue recogiendo pedidos y órdenes al momento
      // (con él, Chromium la dejaba en una vuelta por minuto); y en las capturas de prueba se repinta aunque esté detrás
      backgroundThrottling: false
    }
  });
  // (4.32.5) al anclarla a la barra de tareas, Windows cogía el icono de DENTRO del .exe, que solo cambia al reinstalar
  // con la app cerrada (las actualizaciones con «Actualizar ahora» cambian solo el código): salía el logo viejo.
  // Con esto el anclado usa el .ico de esta versión, como RandomCash y RandomFit.
  // (2-12) identificador nuevo para el grupo de la barra de tareas: con el de antes, Windows se quedó con la hoja en blanco que
  // vio cuando el Studio se abrió dentro de la burbuja de la app de Claude (y ya no la soltaba aunque el icono existiera)
  if (process.platform === "win32" && app.isPackaged) try { mainWindow.setAppDetails({ appId: ID_STUDIO, appIconPath: iconoApp("icon"), appIconIndex: 0,
    relaunchCommand: '"' + process.execPath + '"', relaunchDisplayName: "RandomStudio" }); } catch (e) {}
  if (process.env.STUDIO_CAPTURA) { aPortatil(mainWindow); mainWindow.showInactive(); }
  else if (v.max) mainWindow.maximize();
  mainWindow.on("close", e => { guardarVentana(); if (chatWin && !chatWin.isDestroyed()) chatWin.close(); if (editorWin && !editorWin.isDestroyed()) { cerrarPrincipal = true; editorWin.close(); if (editorWin && !editorWin.isDestroyed()) e.preventDefault(); else cerrarPrincipal = false; } });
  // (22-12) si la página se cae (sin memoria, un fallo de la gráfica), se vuelve a cargar sola: el Ordenador se quedaba en blanco y
  // sin trabajar (ni cola, ni móvil) hasta que alguien lo tocaba. Como mucho 4 veces en 10 min
  mainWindow.webContents.on("render-process-gone", (e, d) => {
    if (!d || d.reason === "clean-exit") return;
    const ahora = Date.now(); caidas.push(ahora); while (caidas.length && ahora - caidas[0] > 600000) caidas.shift();
    try { require("./registro.cjs").anotar("error", "la ventana se ha caído (" + d.reason + "): " + (caidas.length <= 4 ? "se vuelve a cargar" : "ya van " + caidas.length + ", no se insiste")); } catch (x) {}
    if (caidas.length <= 4) setTimeout(() => { try { if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.reload(); } catch (x) {} }, 1500 * caidas.length);
  });
  mainWindow.webContents.once("did-finish-load", () => { global.RS_PAGINA_LISTA = true; });   // (actualizar.cjs: la versión nueva solo se da por buena si la página carga)
  mainWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  // (4.47.3) la 2.ª ventana vuelve si estaba abierta cuando se cerró el Studio (p. ej. al actualizarse)
  if (!process.env.STUDIO_CAPTURA) mainWindow.webContents.once("did-finish-load", () => setTimeout(() => { if (mainWindow && !mainWindow.isDestroyed()) reabrirSegundaSiEstaba(); }, 2500));
  // Los enlaces externos (YouTube Studio, etc.) se abren en el navegador normal
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (e, u) => {
    // La app es de una sola página: cualquier navegación fuera se bloquea
    if (!u.startsWith("file:")) { e.preventDefault(); if (/^https?:/i.test(u)) shell.openExternal(u); }
  });
  // (17/11, él: "no me deja abrir el RandomStudio"): cerrar la ventana principal CIERRA el Studio entero. Antes la ventana
  // invisible del contador de suscriptores (contador.cjs, mientras el RandomChat está encendido) lo mantenía vivo sin ninguna
  // ventana, y al volver a abrirlo el nuevo cedía el sitio a ese Studio sin pantalla: no se veía nada.
  mainWindow.on("closed", () => { mainWindow = null; cerrandoTodo = true; try { if (segundaWin && !segundaWin.isDestroyed()) segundaWin.close(); } catch (x) {} if (!process.env.STUDIO_CAPTURA && !Object.keys(appWins).length) app.quit(); });   // (1-12) si RandomCash o RandomFit siguen abiertos, siguen
  // STUDIO_CAPTURA=carpeta: abre cada pestaña de STUDIO_PESTANAS ("Clips,Directos"),
  // guarda una captura de cada una y se cierra (pruebas del clon sin tocar la pantalla)
  if (process.env.STUDIO_CAPTURA) {
    const dir = process.env.STUDIO_CAPTURA;
    const pestanas = (process.env.STUDIO_PESTANAS || "Directos,Clips").split(process.env.STUDIO_SEP || ",");
    const esperar = ms => new Promise(r => setTimeout(r, ms));
    mainWindow.webContents.once("did-finish-load", async () => {
      await esperar(5000);
      let mainWindow0 = BrowserWindow.getAllWindows()[0];   // (aquí «mainWindow» aún no se puede nombrar)
      if (process.env.STUDIO_EDITOR) {
        const [carpeta, archivo] = (process.env.STUDIO_EDITOR_CLIP || "").split("|");
        mainWindow0 = abrirEditor(process.env.STUDIO_EDITOR_RECOP ? { recopilacion: process.env.STUDIO_EDITOR_RECOP } : carpeta ? { carpeta, archivo } : null);
        await new Promise(r => mainWindow0.webContents.once("did-finish-load", r));
        await esperar(Number(process.env.STUDIO_ESPERA_EDITOR || 8000));
      }
      if (process.env.STUDIO_CHAT) {        // (pruebas de la ventana del RandomChat)
        mainWindow0 = abrirChat();
        await new Promise(r => mainWindow0.webContents.once("did-finish-load", r));
        await esperar(Number(process.env.STUDIO_ESPERA_EDITOR || 4000));
      }
      const mainWindow = mainWindow0;
      for (const p of pestanas) {
        // "$código" = ejecuta JavaScript en la página (pruebas de arrastre, del imán…); lo que devuelva sale en la terminal
        if (p.startsWith("$")) {
          const r = await mainWindow.webContents.executeJavaScript(p.slice(1)).catch(x => "ERROR " + x.message);
          console.log("[captura-js]", JSON.stringify(r));
          await esperar(Number(process.env.STUDIO_ESPERA_JS || 700));
          continue;
        }
        // "!Tecla+mod*N" = pulsa una tecla (p. ej. "!B+control", "!Right+shift*10"): prueba atajos
        if (p.startsWith("!")) {
          const [cuerpo, veces] = p.slice(1).split("*");
          const [tecla, ...mods] = cuerpo.split("+");
          for (let k = 0; k < Number(veces || 1); k++) {
            mainWindow.webContents.sendInputEvent({ type: "keyDown", keyCode: tecla, modifiers: mods });
            if (tecla.length === 1 && !mods.length) mainWindow.webContents.sendInputEvent({ type: "char", keyCode: tecla });
            mainWindow.webContents.sendInputEvent({ type: "keyUp", keyCode: tecla, modifiers: mods });
            await esperar(60);
          }
          await esperar(Number(process.env.STUDIO_ESPERA_TECLA || 1200));
          console.log("[captura]", p);
          continue;
        }
        // "~texto" = el primer botón que CONTIENE ese texto (una tarjeta de clip)
        // "#selector" = el primer elemento que case con ese selector CSS (el botón del menú)
        const contiene = p.startsWith("~"), css = p.startsWith("#"), txt = (contiene || css) ? p.slice(1) : p;
        await mainWindow.webContents.executeJavaScript(`(()=>{const t=${JSON.stringify(txt)};const b=${css}?document.querySelector(t):[...document.querySelectorAll("button")].find(x=>${contiene}?x.textContent.includes(t):x.textContent.trim()===t);b&&b.click();b&&setTimeout(()=>b.scrollIntoView({block:"start"}),300);return !!b;})()`);
        await esperar(Number(process.env.STUDIO_ESPERA || 9000));
        const v = await mainWindow.webContents.executeJavaScript(`(()=>{const v=document.querySelector("video");return v?{listo:v.readyState,dur:v.duration,err:v.error&&v.error.code}:null;})()`);
        if (v) console.log("[captura] video", JSON.stringify(v));
        const txt0 = await Promise.race([mainWindow.webContents.executeJavaScript(`document.body.innerText.length+" | "+(document.querySelector("h2")||{}).textContent`),
          esperar(5000).then(() => "LA PÁGINA NO RESPONDE")]);
        console.log("[captura]", p, "->", txt0);
        if (process.env.STUDIO_BUSCAR) console.log("[captura-busca]", JSON.stringify(await mainWindow.webContents.executeJavaScript(`${JSON.stringify(process.env.STUDIO_BUSCAR.split("|"))}.map(t=>[t, document.body.innerText.includes(t)])`)));
        if (process.env.STUDIO_DEBUG) console.log("[captura-dom]", await mainWindow.webContents.executeJavaScript(`(()=>{const W=document.documentElement.clientWidth;const out=[];document.querySelectorAll("body *").forEach(el=>{const r=el.getBoundingClientRect();if(r.right>W+2&&r.width>0){let p=el.parentElement,d=0,anc="";while(p){const o=getComputedStyle(p).overflowX;if(o!=="visible"){anc=p.tagName+"."+(p.className||"")+":"+o;break;}p=p.parentElement;d++;}out.push([Math.round(r.width),el.tagName+"."+(String(el.className||"")).slice(0,20)+" anc="+anc]);}});out.sort((a,b)=>b[0]-a[0]);return JSON.stringify({scrollW:document.documentElement.scrollWidth,W,fuera:out.filter(x=>x[1].includes("anc=BODY")||x[1].includes("anc=HTML")||x[1].endsWith("anc=")).slice(0,12)});})()`));
        mainWindow.webContents.invalidate(); await esperar(400);
        const img = await mainWindow.webContents.capturePage();
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, "studio_" + txt.replace(/[^\w]+/g, "_") + ".png"), img.toPNG());
      }
      app.quit();
    });
  }
}

app.on("second-instance", (ev, argv) => {
  // (1-12) el acceso directo de RandomCash / RandomFit con el Studio ya abierto: solo su ventana
  const t = appDeArgs(argv); if (t) { abrirPorArgs(t); return; }
  // (17/11) si por lo que sea no queda ventana principal, se vuelve a crear (antes no pasaba nada y parecía que no abría)
  if (!mainWindow || mainWindow.isDestroyed()) { mainWindow = null; createWindow(); return; }
  if (!mainWindow.isVisible()) mainWindow.show();
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

// v3.14, él: "al pulsar Alt se baja un menú de la ventana del Studio... no quiero que exista"
app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  // (2-12) ¿abierto desde una terminal de Claude (dentro de su burbuja)? Entonces avisa y no toca accesos ni iconos. Si no,
  // trae a la carpeta de verdad los permisos de Claude y las claves que se guardaron dentro de la burbuja (electron/burbuja.cjs)
  const burbuja = require("./burbuja.cjs");
  const dentro = burbuja.enBurbuja();
  if (!dentro) burbuja.rescatar().then(h => { if (h.length) { try { require("./claude.cjs").olvidar(); } catch (e) {} } }).catch(() => {});
  // (1-12) abierto desde el acceso directo de RandomCash / RandomFit: solo esa ventana, sin el Studio
  const t = appDeArgs(process.argv);
  if (t) abrirPorArgs(t); else createWindow();
  if (dentro) setTimeout(() => { try { require("electron").dialog.showMessageBox({ type: "warning", title: "RandomStudio",
    message: "RandomStudio se ha abierto desde la app de Claude",
    detail: "Así no ve tus permisos de Claude, tu sesión ni tus claves (los guarda aparte). Ciérralo y ábrelo con su icono." }); } catch (e) {} }, 3000);
  else setTimeout(() => { crearAccesosApps(); iconosAlDia(); }, 8000);
});
// 3-11: el registro de todo lo que hace la app (electron/registro.cjs); lo primero, el arranque con su versión
app.whenReady().then(() => {
  try {
    const registro = require("./registro.cjs");
    registro.iniciar({ proyecto: () => { try { return require("./carpetas.cjs").carpetasHistorias().historias; } catch (e) { return null; } } });
    // (28-12) app.getVersion() es la del programa instalado, no la de versiones/: el registro decía 4.191.1 con la 4.193.0 en marcha
    registro.anotar("arranque", "RandomStudio " + require("../package.json").version + " (Electron " + process.versions.electron + ", " + process.platform + ")", { empaquetada: app.isPackaged, equipo: require("os").hostname() });
  } catch (e) {}
});
// v3.45.5: en el ordenador (el equipo sin el RandomChat de origen), mientras Studio esté abierto la pantalla no se apaga
// ni se bloquea por inactividad, y el equipo no se suspende (él: "que el ordenador no se bloquee la pantalla cuando esté
// abierto el RandomStudio"). Se suelta solo al cerrar la app. En el portátil, Windows sigue como siempre.
// 29/11 (él: "al tener Roblox Studio delante, cuando acaba una historia… se suspende"): además se pide «no suspender» aparte,
// se comprueba cada 5 min que los dos bloqueos siguen puestos (si no, se vuelven a poner) y cada suspensión y vuelta queda
// en el registro de Studio, con lo que había abierto, para ver qué la provoca.
app.whenReady().then(() => {
  if (!require("./chatlocal.cjs").espejo || process.env.STUDIO_CAPTURA) return;
  const { powerSaveBlocker, powerMonitor } = require("electron");
  const ids = {};
  const poner = () => { for (const t of ["prevent-display-sleep", "prevent-app-suspension"]) if (ids[t] == null || !powerSaveBlocker.isStarted(ids[t])) ids[t] = powerSaveBlocker.start(t); };
  poner();
  setInterval(poner, 5 * 60000);
  const anotar = (tipo, txt) => { try { require("./registro.cjs").anotar(tipo, txt, { bloqueos: Object.values(ids).map(i => powerSaveBlocker.isStarted(i)), inactivo_s: powerMonitor.getSystemIdleTime() }); } catch (e) {} };
  powerMonitor.on("suspend", () => anotar("energia", "el equipo se va a suspender"));
  powerMonitor.on("resume", () => { anotar("energia", "el equipo ha vuelto de la suspensión"); poner(); });
});
app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
app.on("window-all-closed", () => app.quit());
// v3.41.9: al salir no se deja nada huérfano. (22-12) Todos los programas lanzados con hijos.cjs, y al salir DE VERDAD: en
// «before-quit» se mataban aunque él cancelara el cierre
app.on("will-quit", () => hijos.matarTodos());
// (22-12) ¿hay algo que una actualización cortaría? (exportar, montar, descargar, subir a YouTube…)
ipcMain.handle("app-ocupada", async () => hijos.ocupado().map(x => x.que));
require("./copia_nube.cjs");

// ——— RANDOMCHAT DENTRO DE STUDIO (v3.6) ———
// Él: "implementar el RandomChat dentro de RandomStudio, encender y apagar el servidor desde un apartado".
// RandomChat (E:\A RdeRandom\RandomChat) es su chat + alertas para OBS: un servidor Node en 127.0.0.1:7470.
// Lo arrancan Studio y su lanzador de OBS con el MISMO arranque (RandomChat\arrancar.cmd, sin ventana y con
// registro en logs\servidor.log). Studio le habla por sus rutas /studio/* con la clave de RandomChat\studio.key
// (la crea el chat): da igual quién lo encendiera, Studio siempre lo controla.
// No se apaga al cerrar Studio: se apaga con el botón o solo, 3 min después de terminar el directo en OBS.
// La sesión de YouTube de Studio (refresh token) se le pasa en memoria por 127.0.0.1: nunca se escribe en
// disco ni sale en el registro.
const http = require("http");
// 2/11: en el portátil, E:\A RdeRandom\RandomChat; en los demás equipos, la copia que viaja con Studio (modo espejo)
const chatLocal = require("./chatlocal.cjs");
const CHAT_DIR = chatLocal.chatDir();
const CHAT_PORT = Number(process.env.RANDOMCHAT_PORT) || 7470;     // (otro puerto solo en las pruebas)
const CHAT_LOG = () => path.join(CHAT_DIR, "logs", "servidor.log");

function chatKey() {
  try { return fs.readFileSync(path.join(CHAT_DIR, "studio.key"), "utf8").trim(); } catch (e) { return ""; }
}

// Petición al servidor del chat con la clave de Studio. { status, data } o { apagado: true }
function chatPeticion(method, ruta, body, espera = 3000) {
  return new Promise(resolve => {
    const txt = body ? JSON.stringify(body) : null;
    const req = http.request({ host: "127.0.0.1", port: CHAT_PORT, path: ruta, method, timeout: espera,
      headers: { "x-studio-key": chatKey(), ...(txt ? { "content-type": "application/json", "content-length": Buffer.byteLength(txt) } : {}) } }, res => {
      let d = ""; res.on("data", c => d += c);
      res.on("end", () => { let data = null; try { data = JSON.parse(d); } catch (e) {} resolve({ status: res.statusCode, data }); });
    });
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", e => resolve(e.code === "ECONNREFUSED" ? { apagado: true } : { error: e.message }));
    if (txt) req.write(txt);
    req.end();
  });
}

// 2/11: el chat va con el perfil de los directos (por defecto RDeRandom), no con el perfil abierto en Studio
const { chatPerfil, ponerChatPerfil, perfilesConCanal } = require("./chatperfil.cjs");
ipcMain.handle("chat-perfil", async (e, id) => {
  if (id && !ponerChatPerfil(id)) return { error: "Ese perfil no tiene canal de YouTube" };
  return { perfil: chatPerfil(), lista: perfilesConCanal() };
});
async function chatEstado() {
  const r = await chatPeticion("GET", "/studio/estado");
  if (r.apagado) return { encendido: false };
  if (r.status === 200 && r.data) {
    const quiere = String((chatLocal.espejo ? chatLocal.datosEspejo(chatPerfil()) : perfilC().carpetasDe(chatPerfil()).chat) || CHAT_DIR).toLowerCase().replace(/[\\/]+$/, "");
    const tiene = String(r.data.datos || CHAT_DIR).toLowerCase().replace(/[\\/]+$/, "");
    return { encendido: true, nuestro: true, ...r.data, otroPerfil: quiere !== tiene, perfilChat: chatPerfil() };
  }
  // Responde pero sin aceptar la clave: una versión antigua del chat (sin rutas /studio)
  return { encendido: true, nuestro: false, error: r.error };
}
const esperar = ms => new Promise(r => setTimeout(r, ms));

ipcMain.handle("chat-estado", async () => {
  if (chatLocal.espejo && !fs.existsSync(path.join(CHAT_DIR, "src", "server.js"))) chatLocal.instalar();
  if (!fs.existsSync(path.join(CHAT_DIR, "src", "server.js"))) return { encendido: false, falta: CHAT_DIR };
  return await chatEstado();
});

// El espejo (otros equipos): con el Node de la propia app, sin ventana, y su registro en logs/servidor.log
async function encenderEspejo() {
  const ins = chatLocal.instalar();
  if (!ins.ok) return { error: ins.error };
  fs.mkdirSync(path.dirname(CHAT_LOG()), { recursive: true });
  try { if (fs.existsSync(CHAT_LOG())) fs.renameSync(CHAT_LOG(), CHAT_LOG().replace(/\.log$/, ".anterior.log")); } catch (e) {}
  const log = fs.openSync(CHAT_LOG(), "w");
  const datos = chatLocal.datosEspejo(chatPerfil());
  fs.mkdirSync(datos, { recursive: true });
  const p = spawn(process.execPath, [path.join(CHAT_DIR, "src", "server.js")], { cwd: CHAT_DIR, detached: true, windowsHide: true, stdio: ["ignore", log, log],
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", RANDOMCHAT_ESPEJO: "1", RANDOMCHAT_DATOS: datos, RANDOMCHAT_CANAL: perfilC().canalDe(chatPerfil()) } });
  let fallo = null;
  p.on("error", e => { fallo = e; });
  p.unref();
  try { fs.closeSync(log); } catch (e) {}
  for (let i = 0; i < 50; i++) {
    await esperar(300);
    if (fallo) return { error: fallo.message };
    if ((await chatEstado()).encendido) return { ok: true };
  }
  return { error: "No arranca: mira el registro del servidor" };
}
ipcMain.handle("chat-encender", async () => {
  try { require("./registro.cjs").anotar("chat", "encender el RandomChat" + (chatLocal.espejo ? " (espejo)" : "")); } catch (e) {}
  if ((await chatEstado()).encendido) return { ok: true };
  if (chatLocal.espejo) { try { return await encenderEspejo(); } catch (e) { return { error: e.message }; } }
  const cmd = path.join(CHAT_DIR, "arrancar.cmd");
  if (!fs.existsSync(cmd)) return { error: "No encuentro " + cmd };
  try {
    // El mismo arranque que el lanzador de OBS; desacoplado de Studio (sigue si se cierra Studio).
    // 24/10, él: "integra u oculta la consola del RandomChat, molesta tener la pestaña abierta".
    // Con `detached: true` Node IGNORA windowsHide en Windows y la consola acababa como pestaña de
    // Terminal: ahora lo lanza un PowerShell oculto con Start-Process -WindowStyle Hidden (sin
    // ventana ni pestaña, y fuera del árbol de Studio, así que sigue vivo al cerrarlo)
    const ps = `Start-Process -FilePath 'cmd.exe' -ArgumentList '/d','/c','.\\arrancar.cmd' -WorkingDirectory '${CHAT_DIR.replace(/'/g, "''")}' -WindowStyle Hidden`;
    const p = spawn("powershell", ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-Command", ps], { windowsHide: true, stdio: "ignore",
      env: { ...process.env, RANDOMCHAT_DATOS: perfilC().carpetasDe(chatPerfil()).chat || CHAT_DIR, RANDOMCHAT_CANAL: perfilC().canalDe(chatPerfil()) } });
    let fallo = null;
    p.on("error", e => { fallo = e; });
    p.unref();
    for (let i = 0; i < 40; i++) {
      await esperar(300);
      if (fallo) return { error: fallo.message };
      if ((await chatEstado()).encendido) return { ok: true };
    }
    return { error: "No arranca: mira el registro del servidor" };
  } catch (e) { return { error: e.message }; }
});

// Apaga el servidor: se lo pide por /studio/apagar (cierra también su "node --watch"); si no responde,
// mata el proceso que escucha en el puerto 7470, solo si es el server.js del chat.
function matarArbol(pid) { return new Promise(r => { const k = spawn("taskkill", ["/PID", String(pid), "/T", "/F"], { windowsHide: true }); k.on("close", r); k.on("error", r); }); }
function powershell(cmd) {
  return new Promise(resolve => {
    const p = spawn("powershell", ["-NoProfile", "-NonInteractive", "-Command", cmd], { windowsHide: true });
    let out = ""; p.stdout.on("data", d => out += d); p.on("close", () => resolve(out.trim())); p.on("error", () => resolve(""));
  });
}
async function chatApagar() {
  const e = await chatEstado();
  if (!e.encendido) return { ok: true };
  if (e.nuestro) {
    await chatPeticion("POST", "/studio/apagar");
    for (let i = 0; i < 20; i++) { await esperar(250); if (!(await chatEstado()).encendido) return { ok: true }; }
  }
  if ((await chatEstado()).encendido) {
    const info = await powershell(`$c = Get-NetTCPConnection -LocalPort ${CHAT_PORT} -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1; if ($c) { $p = Get-CimInstance Win32_Process -Filter "ProcessId=$($c.OwningProcess)"; $q = Get-CimInstance Win32_Process -Filter "ProcessId=$($p.ParentProcessId)"; ConvertTo-Json -Compress @{ pid = $p.ProcessId; cmd = $p.CommandLine; padre = $q.ProcessId; cmdPadre = $q.CommandLine } }`);
    let x = null; try { x = JSON.parse(info); } catch (er) {}
    if (!x || !/server\.js/.test(x.cmd || "")) return { error: "No sé qué programa está usando el puerto " + CHAT_PORT };
    await matarArbol(/server\.js/.test(x.cmdPadre || "") ? x.padre : x.pid);
  }
  for (let i = 0; i < 20; i++) { if (!(await chatEstado()).encendido) break; await esperar(250); }
  return (await chatEstado()).encendido ? { error: "No se ha podido apagar" } : { ok: true };
}
ipcMain.handle("chat-apagar", async () => { try { return await chatApagar(); } catch (e) { return { error: e.message }; } });

// Sesión de YouTube de Studio → al chat (en memoria). Solo a 127.0.0.1 y solo al backend de Studio.
ipcMain.handle("chat-sesion", async (e, refreshToken, backend) => {
  if (typeof refreshToken !== "string" || refreshToken.length < 10) return { error: "Sin sesión de YouTube" };
  if (!/^https:\/\/[\w.-]+$/.test(String(backend || ""))) return { error: "Backend no válido" };
  const r = await chatPeticion("POST", "/studio/youtube", { refreshToken, backend });
  return r.status === 200 ? { ok: true } : { error: (r.data && r.data.error) || r.error || "El chat no ha aceptado la sesión" };
});
ipcMain.handle("chat-olvidar", async () => { await chatPeticion("POST", "/studio/olvidar"); return { ok: true }; });

ipcMain.handle("chat-registro", async () => {
  try {
    const st = fs.statSync(CHAT_LOG());
    const desde = Math.max(0, st.size - 40000);
    const fd = fs.openSync(CHAT_LOG(), "r"); const b = Buffer.alloc(st.size - desde);
    fs.readSync(fd, b, 0, b.length, desde); fs.closeSync(fd);
    return { texto: b.toString("utf8").split(/\r?\n/).slice(-250).join("\n") };
  } catch (e) { return { texto: "" }; }
});

ipcMain.handle("chat-abrir", async (e, que) => {
  if (que === "panel") await shell.openExternal(`http://localhost:${CHAT_PORT}/panel`);
  else if (que === "carpeta" && fs.existsSync(CHAT_DIR)) await shell.openPath(CHAT_DIR);
  return { ok: true };
});

// El espejo solo tiene sentido con Studio abierto: se apaga al cerrarlo. Y si esta versión trae otro RandomChat, se
// instala al arrancar y el espejo encendido se reinicia con él.
if (chatLocal.espejo) {
  let espejoApagado = false;
  app.on("before-quit", e => {
    if (espejoApagado) return;
    e.preventDefault(); espejoApagado = true;
    chatPeticion("POST", "/studio/apagar", null, 1500).then(() => app.quit());
  });
  app.whenReady().then(() => setTimeout(async () => {
    const r = chatLocal.instalar();
    if (r.instalado && (await chatEstado()).encendido) { await chatApagar(); await encenderEspejo().catch(() => {}); }
  }, 4000));
}

// 2/11, él: "que el apartado de RandomChat se haga ventana como RandomEditor y poder ponerme el chat en directo en la
// parte que yo quiera de la pantalla", y "borrar mensajes, silenciar y banear desde el apartado". La ventana recuerda
// su sitio, su tamaño, si va siempre encima y su opacidad. La moderación pasa por aquí (con la clave de Studio).
let chatWin = null;
const ventanaChatFile = () => path.join(dataDir(), "ventana_chat.json");
function leerVentanaChat() { try { return JSON.parse(fs.readFileSync(ventanaChatFile(), "utf8")); } catch (e) { return {}; } }
function guardarVentanaChat(patch) {
  try { fs.writeFileSync(ventanaChatFile(), JSON.stringify({ ...leerVentanaChat(), ...patch })); } catch (e) {}
}
function abrirChat() {
  if (chatWin && !chatWin.isDestroyed()) {
    if (chatWin.isMinimized()) chatWin.restore();
    if (process.env.STUDIO_CAPTURA) chatWin.showInactive(); else { chatWin.show(); chatWin.focus(); }
    return chatWin;
  }
  const v = leerVentanaChat();
  chatWin = new BrowserWindow({
    width: v.width || 1100, height: v.height || 860, x: v.x, y: v.y, minWidth: 300, minHeight: 260,
    backgroundColor: "#0e0e0e", title: "RandomChat", show: false, autoHideMenuBar: true, icon: ICONO,
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false }
  });
  if (v.encima) chatWin.setAlwaysOnTop(true, "screen-saver");
  if (v.opacidad && v.opacidad < 1) chatWin.setOpacity(Math.max(0.3, v.opacidad));
  if (v.max && !process.env.STUDIO_CAPTURA) chatWin.maximize();
  chatWin.once("ready-to-show", () => { try { if (process.env.STUDIO_CAPTURA) { aPortatil(chatWin); chatWin.showInactive(); } else chatWin.show(); } catch (x) {} });
  let perfil = "rderandom"; try { perfil = chatPerfil(); } catch (x) {}     // (su sesión de YouTube: la del perfil del chat)
  chatWin.loadFile(path.join(__dirname, "..", "dist", "index.html"), { hash: "randomchat", search: "perfil=" + encodeURIComponent(perfil) + "&puerto=" + CHAT_PORT });
  chatWin.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/i.test(url)) shell.openExternal(url); return { action: "deny" }; });
  chatWin.webContents.on("will-navigate", (e, u) => { if (!u.startsWith("file:")) e.preventDefault(); });
  chatWin.on("close", () => { try { if (!process.env.STUDIO_CAPTURA) guardarVentanaChat({ ...chatWin.getNormalBounds(), max: chatWin.isMaximized() }); } catch (x) {} });
  chatWin.on("closed", () => { chatWin = null; });
  return chatWin;
}
ipcMain.handle("chatwin-abrir", async () => { abrirChat(); return true; });
ipcMain.handle("chatwin-estado", async () => { const v = leerVentanaChat(); return { encima: !!v.encima, opacidad: v.opacidad || 1 }; });
ipcMain.handle("chatwin-ajustes", async (e, op) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  if (!w || w !== chatWin) return { error: "No es la ventana del chat" };
  const patch = {};
  if (typeof op.encima === "boolean") { w.setAlwaysOnTop(op.encima, "screen-saver"); patch.encima = op.encima; }
  if (Number.isFinite(op.opacidad)) { patch.opacidad = Math.min(1, Math.max(0.3, op.opacidad)); w.setOpacity(patch.opacidad); }
  guardarVentanaChat(patch);
  return { ok: true, ...patch };
});
ipcMain.handle("chat-moderacion", async () => {
  const r = await chatPeticion("GET", "/studio/moderacion");
  return r.apagado ? { error: "El chat está apagado" } : (r.data || { error: r.error || "Sin respuesta" });
});
ipcMain.handle("chat-moderar", async (e, op) => {
  if (!op || typeof op !== "object") return { error: "Petición no válida" };
  const r = await chatPeticion("POST", "/studio/moderar", { accion: op.accion, id: op.id, autor: op.autor, platform: op.platform, segundos: op.segundos, banId: op.banId, texto: typeof op.texto === "string" ? op.texto.slice(0, 200) : undefined }, 60000);
  return r.apagado ? { error: "El chat está apagado" } : (r.data || { error: r.error || "Sin respuesta" });
});

// RandomHistorias dentro de Studio (v3.21): sus llamadas viven en historias.cjs
require("./historias.cjs");
// Perfiles y carpetas (v3.26): perfil activo, carpetas de cada perfil y datos por perfil
require("./carpetas.cjs");
// el contador de suscriptores de YouTube Studio para OBS (v3.23)
require("./contador.cjs");
// v3.40 (Carental): perfiles locales (sin Google) y brutos para montar con el clon
require("./brutos.cjs");
require("./banner.cjs");              // (29-12) el banner de RDeRandom con la barra de suscriptores
require("./fondos.cjs");              // (29-12) los fondos de RDeRandom ya usados: preguntar y a la papelera
require("./checklists.cjs");
require("./maggi_enlace.cjs");   // (27-12, 4.193.0) la app Maggi: le pasa la cuenta, la voz y cómo van los ordenadores
require("./mdm_ideas.cjs");   // (10-12) el buzón de las ideas de MDM Studio (mandar_ideas.py desde las sesiones de Claude)
require("./agenda.cjs");   // (10-12) el buzón de la agenda del perfil Manu (agenda.py desde las sesiones de Claude)   // (30-11, 4.22.0) el buzón de las checklists (checklist.py desde las sesiones de Claude)
require("./audio.cjs");
// (16/11) solo en el modo de pruebas: perfil de CPU de una ventana (para medir la fluidez del editor sin adivinar)
if (process.env.STUDIO_CAPTURA) ipcMain.handle("prueba-perfil", async (e, accion) => {
  const d = e.sender.debugger;
  if (accion === "metricas") { if (!d.isAttached()) d.attach("1.3"); await d.sendCommand("Performance.enable"); const { metrics } = await d.sendCommand("Performance.getMetrics"); return Object.fromEntries(metrics.filter(m => /Duration$|^LayoutCount$|^RecalcStyleCount$|^Nodes$/.test(m.name)).map(m => [m.name, m.value])); }
  if (accion === "iniciar") { if (!d.isAttached()) d.attach("1.3"); await d.sendCommand("Profiler.enable"); await d.sendCommand("Profiler.setSamplingInterval", { interval: 200 }); await d.sendCommand("Profiler.start"); return true; }
  const { profile } = await d.sendCommand("Profiler.stop");
  const porId = new Map(profile.nodes.map(n => [n.id, n])); const propio = new Map();
  const dts = profile.timeDeltas || []; (profile.samples || []).forEach((id, i) => { const n = porId.get(id); const k = (n.callFrame.functionName || "(anónima)") + " " + (n.callFrame.url || "").split("/").pop() + ":" + n.callFrame.lineNumber; propio.set(k, (propio.get(k) || 0) + (dts[i] || 0) / 1000); });
  return [...propio.entries()].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, ms]) => [k, Math.round(ms)]);
});          // (16/11) RandomEditor: el sonido del visor en trozos para el reloj de Web Audio
require("./cola.cjs");           // (29-11) ReachIt: el montador de la cola de los negocios
require("./proyecto_viaje.cjs");  // (6-12, 4.47.7) el proyecto montado viaja por Drive al equipo que lo edita
const movil = require("./movil.cjs");  // (6-12, 4.48.0) el RandomEditor en el móvil (copias ligeras, aplicar, exportar)
require("./redes.cjs");          // (5/11) Instagram y TikTok: preparar y subir la copia del vídeo
require("./vigilante.cjs");      // (5/11) vigilante de seguridad: Defender, TeamViewer, Tailscale y escritorio remoto
require("./recopilaciones.cjs"); // (5/11) recopilaciones de 12 historias: grupo, ideas, intro/outro, miniatura y montaje
