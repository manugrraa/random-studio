/* Actualizaciones de RandomStudio (v3.35, rehecho).
 *
 * Una versión nueva es, casi siempre, solo el código (un .asar de ~13 MB). Antes se sobrescribía app.asar con un script
 * externo que cerraba la app a la fuerza: a veces no llegaba a hacerlo y, peor, el cierre a la fuerza no dejaba guardar
 * las sesiones (Chromium guarda el almacenamiento local al cerrarse de forma normal; app.exit() se lo salta).
 * Ahora (ver electron/arranque.cjs):
 *  - la versión nueva se guarda aparte en <carpeta del programa>/versiones/ (comprobada con SHA-256),
 *  - versiones/actual.json dice cuál cargar,
 *  - y la app se reinicia de forma NORMAL: guarda todo en disco, app.relaunch() + app.quit().
 * El portátil publica su versión (la que está ejecutando) para los demás equipos; los demás la bajan desde aquí.
 *
 * Se registra solo con require("./actualizar.cjs") (desde historias.cjs).
 */
const { app, BrowserWindow, ipcMain, session } = require("electron");
const crypto = require("crypto");
const ofs = require("original-fs");          // los .asar se leen y escriben como archivos (el fs de Electron los abre como carpetas)
const path = require("path");

const VERSION = require("../package.json").version;              // la del código que se está ejecutando
const miAsar = () => global.RS_ASAR || path.resolve(__dirname, "..");
const dirVersiones = () => global.RS_VERSIONES || path.join(path.dirname(process.execPath), "versiones");
const sha256 = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const num = (v) => String(v || "0.0.0").split(".").map(Number).reduce((a, n) => a * 1000 + (n || 0), 0);
const leerJson = (f) => { try { return JSON.parse(ofs.readFileSync(f, "utf8")); } catch (e) { return null; } };
const escribirJson = (f, v) => { ofs.mkdirSync(path.dirname(f), { recursive: true }); ofs.writeFileSync(f + ".tmp", JSON.stringify(v, null, 1)); ofs.renameSync(f + ".tmp", f); };

ipcMain.handle("act-info", async () => {
  const a = miAsar();
  if (!app.isPackaged || !/\.asar$/i.test(a)) return { ok: false, version: VERSION, electron: process.versions.electron, empaquetada: false };
  try {
    const b = ofs.readFileSync(a);
    return { ok: true, version: VERSION, electron: process.versions.electron, sha256: sha256(b), tam: b.length, empaquetada: true };
  } catch (e) { return { ok: false, error: e.message, version: VERSION, electron: process.versions.electron }; }
});

// el portátil sube su código al enlace firmado que le da el servidor
// v3.40.3: con cual = "pendiente" sube la versión preparada por `npm run instalar` (aún sin aplicar en el portátil)
ipcMain.handle("act-subir", async (e, url, cual) => {
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/upload\/sign\//.test(String(url))) throw new Error("Enlace de subida no válido");
  let archivo = miAsar();
  if (cual === "pendiente") { const p = pendiente(); if (!p.ok) throw new Error("No hay versión preparada: " + p.motivo); archivo = path.join(dirVersiones(), p.archivo); }
  const b = ofs.readFileSync(archivo);
  const r = await fetch(url, { method: "PUT", headers: { "Content-Type": "application/octet-stream", "x-upsert": "true" }, body: b });
  if (!r.ok) throw new Error("No se pudo subir: " + r.status + " " + (await r.text()).slice(0, 200));
  return { ok: true };
});

/** Reinicio NORMAL: guarda el almacenamiento y las cookies en disco y se cierra como siempre; Electron la reabre. */
let reiniciando = false, avisos = [];
/** (22-12) él ha dicho «Cancelar» al cerrar el editor: ni reinicio ni cierre a la fuerza; se puede volver a intentar. */
function cancelado() {
  if (!reiniciando) return;
  reiniciando = false; avisos.forEach(clearTimeout); avisos = [];
  try { require("./registro.cjs").anotar("version", "reinicio cancelado: había cambios sin guardar en el RandomEditor"); } catch (e) {}
  for (const w of BrowserWindow.getAllWindows()) { try { w.webContents.send("act-cancelado"); } catch (e) {} }
}
// (22-12) se reabre solo si de verdad se cierra (apuntarlo antes hacía que, tras cancelar, el siguiente cierre normal lo reabriera)
app.on("will-quit", () => { if (reiniciando) app.relaunch(); });
async function reiniciar() {
  if (reiniciando) return;
  reiniciando = true;
  try { require("./registro.cjs").anotar("version", "la app se reinicia para aplicar la versión preparada"); } catch (e) {}
  try { session.defaultSession.flushStorageData(); } catch (e) {}
  try { await session.defaultSession.cookies.flushStore(); } catch (e) {}
  avisos.push(setTimeout(() => app.quit(), 400));
  // (17/11, él: "no se abre el RandomStudio"): el cierre se quedó a medias (sin ninguna ventana, el reinicio esperando para
  // siempre). Si a los 10 s sigue vivo y NO queda ninguna ventana a la vista, se cierra del todo (ya está todo guardado);
  // si hay una ventana preguntando algo (p. ej. cambios sin guardar del editor), no se fuerza: se espera su respuesta.
  avisos.push(setTimeout(() => {
    try {
      const { BrowserWindow } = require("electron");
      const visibles = BrowserWindow.getAllWindows().filter(w => !w.isDestroyed() && w.isVisible());
      if (!visibles.length) { require("./registro.cjs").anotar("version", "el cierre para reiniciar se había quedado a medias: se fuerza"); app.relaunch(); app.exit(0); }
    } catch (e) {}
  }, 10000));
  // (29-11, él: «pone guardando todo y reiniciando y no se actualiza»): la ventana principal seguía a la vista con ese
  // mensaje, así que lo de arriba no actuaba y el Studio nuevo esperaba para siempre. A los 25 s, si ninguna ventana del
  // RandomEditor está a la vista (la única que puede estar preguntando por cambios sin guardar), se cierra del todo.
  avisos.push(setTimeout(() => {
    try {
      const { BrowserWindow } = require("electron");
      const editor = BrowserWindow.getAllWindows().some(w => !w.isDestroyed() && w.isVisible() && /#editor/.test(w.webContents.getURL() || ""));
      require("./registro.cjs").anotar("version", editor ? "reinicio esperando: el RandomEditor está abierto" : "el reinicio seguía sin cerrar a los 25 s: se fuerza");
      if (!editor) { app.relaunch(); app.exit(0); }
    } catch (e) { app.relaunch(); app.exit(0); }
  }, 25000));
}

function dejarLista(version, archivo, sha) {
  escribirJson(path.join(dirVersiones(), "actual.json"), { version, archivo, sha256: sha, fecha: new Date().toISOString(), intentos: 0, ok: false });
  // se quedan solo la nueva y la anterior
  try {
    const actual = path.join(dirVersiones(), archivo), anterior = miAsar();
    for (const f of ofs.readdirSync(dirVersiones())) {
      const p = path.join(dirVersiones(), f);
      if (/\.asar$/i.test(f) && p !== actual && p !== anterior) ofs.unlinkSync(p);
    }
  } catch (e) {}
}

// los demás equipos: bajar, comprobar, dejarla lista y reiniciar
ipcMain.handle("act-instalar", async (e, url, esperado, version) => {
  if (!app.isPackaged) throw new Error("Solo en la app instalada");
  if (!/^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/sign\//.test(String(url))) throw new Error("Enlace de descarga no válido");
  if (!/^\d+\.\d+\.\d+$/.test(String(version || ""))) throw new Error("Versión no válida");
  const r = await fetch(url);
  if (!r.ok) throw new Error("No se pudo bajar la versión nueva (" + r.status + ")");
  const b = Buffer.from(await r.arrayBuffer());
  if (sha256(b) !== String(esperado || "").toLowerCase()) throw new Error("La descarga no coincide con la versión publicada: no se instala");
  const archivo = "RandomStudio-" + version + ".asar";
  ofs.mkdirSync(dirVersiones(), { recursive: true });
  ofs.writeFileSync(path.join(dirVersiones(), archivo), b);
  dejarLista(version, archivo, esperado);
  try { require("./registro.cjs").anotar("version", "bajada y comprobada la versión " + version + " (" + Math.round(b.length / 1e6) + " MB): se instala al reiniciar"); } catch (e) {}
  await reiniciar();
  return { ok: true };
});

// el portátil: versión preparada al lado por `npm run instalar` con la app abierta (versiones/pendiente.json)
function pendiente() {
  const f = path.join(dirVersiones(), "pendiente.json");
  let p = null, err = "";
  try { p = JSON.parse(ofs.readFileSync(f, "utf8").replace(/^﻿/, "")); } catch (e) { err = e.message; }
  if (!p || !p.version) return { ok: false, motivo: "sin pendiente.json (" + (err || "vacío") + ")", carpeta: dirVersiones() };
  const a = path.join(dirVersiones(), path.basename(p.archivo || ""));
  if (!ofs.existsSync(a)) return { ok: false, motivo: "no está el archivo " + a };
  if (num(p.version) <= num(VERSION)) return { ok: false, motivo: "no es más nueva (" + p.version + " ≤ " + VERSION + ")" };
  return { ok: true, version: p.version, archivo: path.basename(p.archivo), sha256: p.sha256 || null, f };
}
// v3.40.3: la versión preparada se publica para los demás equipos NADA MÁS INSTALARLA (sin esperar a «Actualizar ahora»
// en el portátil): él quiere que cada versión llegue siempre a todos los equipos
ipcMain.handle("act-info-pendiente", async () => {
  const p = pendiente();
  if (!p.ok || !app.isPackaged) return { ok: false, motivo: p.motivo };
  try {
    const b = ofs.readFileSync(path.join(dirVersiones(), p.archivo));
    return { ok: true, version: p.version, electron: process.versions.electron, sha256: sha256(b), tam: b.length, empaquetada: true, pendiente: true };
  } catch (e) { return { ok: false, error: e.message }; }
});
ipcMain.handle("act-local", async () => { const p = pendiente(); return p.ok ? { ok: true, version: p.version } : p; });
ipcMain.handle("act-local-aplicar", async () => {
  const p = pendiente();
  if (!p.ok) throw new Error("No hay ninguna versión preparada: " + p.motivo);
  // (22-12) la preparada también se comprueba (a medio copiar no arrancaría)
  if (p.sha256 && sha256(ofs.readFileSync(path.join(dirVersiones(), p.archivo))) !== String(p.sha256).toLowerCase()) throw new Error("La versión preparada está incompleta: vuelve a ejecutar npm run instalar");
  dejarLista(p.version, p.archivo, p.sha256);
  try { ofs.unlinkSync(p.f); } catch (e) {}
  await reiniciar();
  return { ok: true };
});

// aviso al momento: si aparece una versión preparada en versiones/, se avisa a las ventanas (no hay que esperar al repaso)
app.whenReady().then(() => {
  try {
    ofs.mkdirSync(dirVersiones(), { recursive: true });
    let t = null;
    require("fs").watch(dirVersiones(), () => {
      clearTimeout(t);
      t = setTimeout(() => { for (const w of BrowserWindow.getAllWindows()) { try { w.webContents.send("act-cambio"); } catch (e) {} } }, 800);
    });
  } catch (e) {}
});

// si esta versión viene de versiones/ y ha arrancado bien un rato, queda confirmada (si no, arranque.cjs vuelve a la instalada)
app.whenReady().then(() => setTimeout(() => {
  if (BrowserWindow.getAllWindows().length && !global.RS_PAGINA_LISTA && !process.argv.some(x => /^--app=/.test(x))) return;   // (22-12) la página no ha llegado a cargar: no se da por buena
  const f = path.join(dirVersiones(), "actual.json"), a = leerJson(f);
  if (a && !a.ok && path.join(dirVersiones(), path.basename(a.archivo || "")) === miAsar()) { a.ok = true; a.intentos = 0; escribirJson(f, a); }
}, 20000));

module.exports = { VERSION, cancelado };
