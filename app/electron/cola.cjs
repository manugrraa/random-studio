/* 29-11 (ReachIt, Fase 3): el MONTADOR DE LA COLA. Él: "desde el móvil… mandar a la cola para que se vayan haciendo los
 * vídeos… cuando llegue a casa ya están montados y solo tengo que revisarlos". Decidido: monta un PC siempre encendido
 * (el Ordenador; más adelante un mini-servidor).
 * La parte de la nube (leer la cola de cada negocio, reservar la carpeta, apuntar el resultado) la hace la ventana
 * (src/cola.js, con la sesión de Google de la empresa). Aquí, para UNA carpeta de un negocio aunque el Studio esté en otro
 * perfil: 1) baja de Drive solo sus clips a la carpeta de brutos de ESE perfil, 2) la apunta en su estado.json (es lo que
 * lee el clon), 3) lanza `clon.py brutosmontar` con las carpetas y la cuenta de Claude de ese perfil, 4) devuelve cómo quedó.
 * Uno cada vez, y nunca mientras haya una historia en marcha (el Ordenador hace las historias). */
const { ipcMain, app } = require("electron");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const carpetas = require("./carpetas.cjs");

const CLON_DIR = "E:\\A RdeRandom\\RandomClon";
let enMarcha = null;           // { perfil, id, inicio, paso }
// (30-11) el python del montaje: sin tope ni limpieza se quedaba colgado para siempre (o huérfano al cerrar la app)
let procMontar = null;
const TOPE_MONTAR = 2 * 3600000;
const matarArbol = (p, sincrono) => { try { if (p && p.pid) require("child_process")[sincrono ? "spawnSync" : "spawn"]("taskkill", ["/PID", String(p.pid), "/T", "/F"], { windowsHide: true, ...(sincrono ? { timeout: 8000 } : {}) }); } catch (e) {} };
app.on("before-quit", () => { if (procMontar) matarArbol(procMontar, true); });

const leerJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } };
const escribirJson = (f, j) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(j, null, 1)); };
const estadoArchivo = (perfil) => path.join(carpetas.carpetasDe(perfil).trabajo, "brutos", "estado.json");

async function bajar(perfil, token, items, alPaso) {
  const raiz = carpetas.carpetasDe(perfil).bruto;
  if (!raiz) throw new Error("El perfil no tiene carpeta de brutos");
  let n = 0;
  for (const it of items) {
    if (!/^[\w-]{10,}$/.test(String(it.id)) || typeof it.rel !== "string") continue;
    const destino = path.resolve(raiz, it.rel);
    if (!destino.startsWith(path.resolve(raiz) + path.sep)) throw new Error("Ruta no válida: " + it.rel);
    n++;
    try { if (fs.statSync(destino).size === Number(it.bytes)) continue; } catch (x) {}
    alPaso("bajando de Drive " + n + "/" + items.length + ": " + it.rel);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    const r = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(it.id) + "?alt=media&supportsAllDrives=true", { headers: { Authorization: "Bearer " + token } });
    if (!r.ok || !r.body) throw new Error("Drive " + r.status + " al bajar " + it.rel);
    const tmp = destino + ".bajando", out = fs.createWriteStream(tmp), lector = r.body.getReader();
    for (;;) { const { done, value } = await lector.read(); if (done) break; if (!out.write(Buffer.from(value))) await new Promise(ok => out.once("drain", ok)); }
    await new Promise((ok, mal) => out.end(err => err ? mal(err) : ok()));
    fs.renameSync(tmp, destino);
  }
}

ipcMain.handle("cola-ocupada", async () => {
  let historias = false;
  try { historias = require("./historias.cjs").ocupadaHistorias(); } catch (e) {}
  return { montando: enMarcha, historias };
});

ipcMain.handle("cola-montar", async (e, perfil, perfilNombre, carpeta, token, items, modelo) => {
  if (enMarcha) return { error: "Ya se está montando otra carpeta de la cola" };
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(String(perfil)) || !carpeta || !carpeta.id) return { error: "Pedido no válido" };
  try { if (require("./historias.cjs").ocupadaHistorias()) return { error: "Hay una historia en marcha: se monta en cuanto acabe", esperar: true }; } catch (x) {}
  enMarcha = { perfil, id: carpeta.id, nombre: carpeta.nombre, inicio: Date.now(), paso: "empezando" };
  const paso = (t) => { enMarcha && (enMarcha.paso = t); };
  try {
    await bajar(perfil, token, items || [], paso);
    // la carpeta, tal cual viene de la nube, en el estado.json de ese perfil (el clon la lee de ahí y apunta el resultado)
    const f = estadoArchivo(perfil);
    const est = { descartados: [], carpetas: [], nombres: {}, ...leerJson(f, {}) };
    const i = est.carpetas.findIndex(x => x.id === carpeta.id);
    const c = { ...(i >= 0 ? est.carpetas[i] : {}), ...carpeta, estado: "montando", error: null };
    if (i >= 0) est.carpetas[i] = c; else est.carpetas.unshift(c);
    escribirJson(f, est);
    paso("montando con el clon");
    const env = require("./claude.cjs").entornoClaude({ PYTHONIOENCODING: "utf-8", RS_CARPETAS: carpetas.archivoCarpetas(perfil) }, undefined, perfil);
    const args = [path.join(CLON_DIR, "clon.py"), "brutosmontar", carpeta.id, "--perfil", String(perfilNombre || "Carental"), ...(modelo ? ["--modelo", String(modelo)] : [])];
    const codigo = await new Promise((ok) => {
      const p = spawn("python", args, { cwd: CLON_DIR, env, windowsHide: true });
      procMontar = p;
      const tope = setTimeout(() => { paso("cortado: más de 2 h montando"); matarArbol(p); }, TOPE_MONTAR);
      p.on("close", () => { clearTimeout(tope); if (procMontar === p) procMontar = null; });
      p.on("error", () => { clearTimeout(tope); if (procMontar === p) procMontar = null; });
      p.stdout.on("data", d => { const l = String(d).trim().split(/\r?\n/).pop(); if (l) { try { const j = JSON.parse(l); if (j.detalle || j.paso) paso(String(j.detalle || j.paso).slice(0, 140)); } catch (x) {} } });
      p.stderr.on("data", () => {});
      p.on("close", ok);
      p.on("error", () => ok(-1));
    });
    const final = ((leerJson(f, {}).carpetas) || []).find(x => x.id === carpeta.id) || null;
    return { ok: codigo === 0 && final && final.estado === "montado", codigo, carpeta: final };
  } catch (x) {
    return { error: x.message || String(x) };
  } finally { enMarcha = null; }
});

module.exports = {};
