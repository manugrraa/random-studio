/* MDM Studio 0.7.1 (10-12-2026, Manu: «las ideas de Claude no se van a poder pedir dentro de MDM Studio. Se hacen desde
 * aquí… como las de RandomHistorias… y se mandan a MDM Studio»). El BUZÓN de las ideas:
 *  - <RandomStudio>\MDM\ideas\mandar_ideas.py: el script para las sesiones de Claude (se pone al día al arrancar);
 *  - <RandomStudio>\MDM\ideas\entrada\*.json: lo que mandan; la ventana lo sube a MDM Studio (studio_ideas_subir, con la firma
 *    de este equipo y la sesión de Google de MDM) y lo pasa a «enviadas». Si el Studio está cerrado, espera aquí. */
const { app, ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");

const raiz = () => app.isPackaged ? path.dirname(path.dirname(app.getPath("exe"))) : path.resolve(__dirname, "..", "..", "..");
const dir = () => path.join(raiz(), "MDM", "ideas");
const entrada = () => path.join(dir(), "entrada");

function ponerScript() {
  try {
    fs.mkdirSync(entrada(), { recursive: true });
    const src = fs.readFileSync(path.join(__dirname, "mandar_ideas.py"), "utf8");
    const dst = path.join(dir(), "mandar_ideas.py");
    if (!fs.existsSync(dst) || fs.readFileSync(dst, "utf8") !== src) fs.writeFileSync(dst, src);
  } catch (e) {}
}
app.whenReady().then(() => setTimeout(ponerScript, 6000));

/** Lo que hay en el buzón: [{ archivo, ideas }] (los rotos se apartan a «rotas»). Como mucho 10 archivos por vuelta. */
ipcMain.handle("mdm-ideas-entrada", async () => {
  const out = [];
  try {
    for (const n of fs.readdirSync(entrada()).filter(x => x.endsWith(".json")).sort().slice(0, 10)) {
      const p = path.join(entrada(), n);
      try {
        const d = JSON.parse(fs.readFileSync(p, "utf8").replace(/^﻿/, ""));
        const ideas = Array.isArray(d) ? d : (d && Array.isArray(d.ideas) ? d.ideas : null);
        if (!ideas) throw new Error("sin lista");
        out.push({ archivo: n, ideas });
      } catch (e) { try { fs.mkdirSync(path.join(dir(), "rotas"), { recursive: true }); fs.renameSync(p, path.join(dir(), "rotas", n)); } catch (x) {} }
    }
  } catch (e) {}
  return { ok: true, lotes: out, carpeta: dir() };
});
/** Ya en MDM Studio: a «enviadas» (con lo que pasó, en <archivo>.resultado.txt). */
ipcMain.handle("mdm-ideas-hechas", async (e, archivo, resultado) => {
  if (!/^[\w.-]+\.json$/.test(String(archivo || ""))) return { ok: false };
  const env = path.join(dir(), "enviadas");
  try { fs.mkdirSync(env, { recursive: true }); fs.renameSync(path.join(entrada(), archivo), path.join(env, archivo)); } catch (x) {}
  try { fs.writeFileSync(path.join(env, archivo.replace(/\.json$/, ".resultado.txt")), String(resultado || "").slice(0, 2000)); } catch (x) {}
  return { ok: true };
});
