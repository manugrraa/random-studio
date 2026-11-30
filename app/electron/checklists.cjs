/* 30-11 (4.22.0), Manu: «una checklist individual para cada apartado… visible en la app y en la web del móvil… que se
 * puedan añadir puntos desde una sesión de Claude». Las listas viven en la nube (MAIN-checklists, una para todos los
 * perfiles); aquí solo el BUZÓN de este equipo:
 *  - <RandomStudio>\checklists\checklist.py: el script para las sesiones de Claude (se pone al día al arrancar);
 *  - <RandomStudio>\checklists\entrada\*.json: lo que mandan; la ventana lo aplica en la nube y lo pasa a «procesadas»;
 *  - <RandomStudio>\checklists\estado.json: copia de lo último que vio la ventana (para «checklist.py ver»). */
const { app, ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");

const raiz = () => app.isPackaged ? path.dirname(path.dirname(app.getPath("exe"))) : path.resolve(__dirname, "..", "..", "..");
const dir = () => path.join(raiz(), "checklists");
const entrada = () => path.join(dir(), "entrada");

function ponerScript() {
  try {
    fs.mkdirSync(entrada(), { recursive: true });
    const src = fs.readFileSync(path.join(__dirname, "checklist.py"), "utf8");
    const dst = path.join(dir(), "checklist.py");
    if (!fs.existsSync(dst) || fs.readFileSync(dst, "utf8") !== src) fs.writeFileSync(dst, src);
  } catch (e) {}
}
app.whenReady().then(() => setTimeout(ponerScript, 5000));

/** Lo que hay en el buzón: [{ archivo, ops }] (los archivos rotos se apartan). */
ipcMain.handle("checklists-entrada", async () => {
  const out = [];
  try {
    for (const n of fs.readdirSync(entrada()).filter(x => x.endsWith(".json")).sort().slice(0, 50)) {
      const p = path.join(entrada(), n);
      try { const j = JSON.parse(fs.readFileSync(p, "utf8").replace(/^﻿/, "")); out.push({ archivo: n, ops: Array.isArray(j) ? j : [j] }); }
      catch (e) { try { fs.mkdirSync(path.join(dir(), "rotas"), { recursive: true }); fs.renameSync(p, path.join(dir(), "rotas", n)); } catch (x) {} }
    }
  } catch (e) {}
  return { ok: true, lotes: out, carpeta: dir() };
});
/** Ya aplicados en la nube: a «procesadas» (se guardan los últimos 200). */
ipcMain.handle("checklists-hechos", async (e, archivos) => {
  const pro = path.join(dir(), "procesadas");
  try { fs.mkdirSync(pro, { recursive: true }); } catch (x) {}
  for (const n of Array.isArray(archivos) ? archivos : []) { if (!/^[\w.-]+\.json$/.test(n)) continue; try { fs.renameSync(path.join(entrada(), n), path.join(pro, n)); } catch (x) {} }
  try { const v = fs.readdirSync(pro).sort(); for (const n of v.slice(0, Math.max(0, v.length - 200))) fs.unlinkSync(path.join(pro, n)); } catch (x) {}
  return { ok: true };
});
/** La copia para «checklist.py ver». */
ipcMain.handle("checklists-espejo", async (e, datos) => {
  try { fs.mkdirSync(dir(), { recursive: true }); fs.writeFileSync(path.join(dir(), "estado.json"), JSON.stringify({ ...(datos || {}), guardado: new Date().toISOString() }, null, 1)); } catch (x) {}
  return { ok: true };
});
