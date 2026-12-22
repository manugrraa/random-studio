/* (22-12, 4.177.0) LA COPIA DE SEGURIDAD de la base de datos. El plan gratuito de Supabase no guarda ninguna: si un día se dañara, se
 * perdían el calendario, la agenda, MDM, RandomFood y RandomFit. La ventana la pide al servidor una vez al día (/api/copia, solo
 * equipos administradores: src/copia_nube.js) y aquí se guarda comprimida en <Copias de seguridad>\Nube\AAAA-MM-DD.json.gz.
 * Se quedan las de los últimos 30 días y la primera de cada mes. Para mirar una: 7-Zip, o `python -m gzip -d`. */
const { app, ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const dir = () => {
  const base = process.env.RANDOMSTUDIO_BASE || "E:\\A RdeRandom";
  return path.join(fs.existsSync(base) ? base : path.dirname(app.getPath("userData")), "Copias de seguridad", "Nube");
};
const dia = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
const lista = () => { try { return fs.readdirSync(dir()).filter(f => /^\d{4}-\d{2}-\d{2}\.json\.gz$/.test(f)).sort(); } catch (e) { return []; } };
ipcMain.handle("copia-nube-estado", async () => { const l = lista(), u = l[l.length - 1]; return { hoy: u === dia() + ".json.gz", ultima: u ? u.slice(0, 10) : null, cuantas: l.length, carpeta: dir() }; });
ipcMain.handle("copia-nube-guardar", async (e, bytes) => {
  try {
    const b = Buffer.from(bytes);
    const j = JSON.parse(b.toString("utf8"));                    // entera y con lo importante, o no se guarda
    if (!j || !j.tablas || !Array.isArray(j.tablas.rivals_data) || !j.tablas.rivals_data.length) return { error: "La copia vino vacía" };
    fs.mkdirSync(dir(), { recursive: true });
    const f = path.join(dir(), dia() + ".json.gz"), gz = await new Promise((ok, mal) => zlib.gzip(b, { level: 9 }, (x, r) => x ? mal(x) : ok(r)));
    fs.writeFileSync(f + ".tmp", gz); fs.renameSync(f + ".tmp", f);
    const l = lista(), primeras = new Set(); l.forEach(x => { const m = x.slice(0, 7); if (![...primeras].some(y => y.slice(0, 7) === m)) primeras.add(x); });
    for (const x of l.slice(0, -30)) if (!primeras.has(x)) { try { fs.unlinkSync(path.join(dir(), x)); } catch (y) {} }
    try { require("./registro.cjs").anotar("copia", "copia de seguridad de la nube: " + Object.keys(j.tablas).length + " tablas, " + Math.round(gz.length / 1024) + " KB"); } catch (x) {}
    return { ok: true, ruta: f, kb: Math.round(gz.length / 1024), tablas: Object.keys(j.tablas).length };
  } catch (x) { return { error: x.message }; }
});
