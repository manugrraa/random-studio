/* 10-12 (Manu: «una agenda… ver diariamente todas las cosas que hacemos… por puntos y por categoría»). La agenda vive
 * CIFRADA en la nube (perfil «Manu», MAIN-manu): este equipo no puede leerla. Aquí solo el BUZÓN de lo nuevo:
 *  - <RandomStudio>\agenda\agenda.py: el script para las sesiones de Claude (se pone al día al arrancar);
 *  - <RandomStudio>\agenda\entrada\*.json: lo que mandan; la ventana lo cifra con la clave pública de la agenda, lo deja
 *    en el buzón de la nube (MAIN-manubuzon) y lo pasa a «enviadas». Mientras él no haya creado su PIN, espera aquí. */
const { app, ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");

const raiz = () => app.isPackaged ? path.dirname(path.dirname(app.getPath("exe"))) : path.resolve(__dirname, "..", "..", "..");
const dir = () => path.join(raiz(), "agenda");
const entrada = () => path.join(dir(), "entrada");

function ponerScript() {
  try {
    fs.mkdirSync(entrada(), { recursive: true });
    const src = fs.readFileSync(path.join(__dirname, "agenda.py"), "utf8");
    const dst = path.join(dir(), "agenda.py");
    if (!fs.existsSync(dst) || fs.readFileSync(dst, "utf8") !== src) fs.writeFileSync(dst, src);
  } catch (e) {}
}
app.whenReady().then(() => setTimeout(ponerScript, 5000));

/** Lo que hay en el buzón: [{ archivo, datos }] (los rotos se apartan). Como mucho 40 por vuelta. */
ipcMain.handle("agenda-entrada", async () => {
  const out = [];
  try {
    for (const n of fs.readdirSync(entrada()).filter(x => x.endsWith(".json") || x.endsWith(".pjson")).sort().slice(0, 40)) {
      const p = path.join(entrada(), n);
      try { out.push({ archivo: n, datos: JSON.parse(fs.readFileSync(p, "utf8").replace(/^﻿/, "")) }); }
      catch (e) { try { fs.mkdirSync(path.join(dir(), "rotas"), { recursive: true }); fs.renameSync(p, path.join(dir(), "rotas", n)); } catch (x) {} }
    }
  } catch (e) {}
  return { ok: true, lotes: out, carpeta: dir() };
});
/** Ya en la nube: a «enviadas» (se guardan las últimas 300). */
ipcMain.handle("agenda-hechos", async (e, archivos) => {
  const env = path.join(dir(), "enviadas");
  try { fs.mkdirSync(env, { recursive: true }); } catch (x) {}
  for (const n of Array.isArray(archivos) ? archivos : []) { if (!/^[\w.-]+\.p?json$/.test(n)) continue; try { fs.renameSync(path.join(entrada(), n), path.join(env, n)); } catch (x) {} }
  try { const v = fs.readdirSync(env).sort(); for (const n of v.slice(0, Math.max(0, v.length - 300))) fs.unlinkSync(path.join(env, n)); } catch (x) {}
  return { ok: true };
});
