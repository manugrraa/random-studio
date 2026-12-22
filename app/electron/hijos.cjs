/* (22-12, 4.177.0) Los programas que lanza el Studio (Python, ffmpeg, Claude…), en un solo sitio. Se usa igual que child_process.spawn:
 *   const { spawn } = require("./hijos.cjs");
 *  - Si el programa NO arranca (Python fuera del PATH, la carpeta no existe), llega «close» con código -1 y el motivo por
 *    stderr. Antes no llegaba nada y la tarea se quedaba «en marcha» hasta reiniciar («Ya hay una tarea…» para siempre).
 *  - Se apuntan todos: al cerrar el Studio se cierran con lo que hayan abierto (antes seguían exportaciones, descargas y
 *    ffmpeg sueltos y el Studio nuevo podía lanzar otro igual encima).
 *  - ocupado(): qué hay en marcha, para que una actualización no corte una exportación ni una subida. */
const cp = require("child_process");
const vivos = new Map();                 // proceso → { que, desde, fondo }
const trabajos = new Map();              // lo que no es un proceso (subidas): clave → { que, desde }

function spawn(exe, args, op = {}) {
  const { que, fondo, ...opciones } = op;
  let p;
  try { p = cp.spawn(exe, args, opciones); }
  catch (e) {                            // (argumentos imposibles: spawn lanza en el acto)
    const { PassThrough } = require("stream"), EventEmitter = require("events");
    p = new EventEmitter(); p.stdout = new PassThrough(); p.stderr = new PassThrough(); p.stdin = new PassThrough(); p.kill = () => false; p.exitCode = -1;
    setImmediate(() => { avisarFallo(p, exe, e); });
    return p;
  }
  let cerrado = false;
  p.on("close", () => { cerrado = true; vivos.delete(p); });
  p.on("error", e => { if (!cerrado && !p.pid) avisarFallo(p, exe, e); });
  if (p.pid && !opciones.detached) vivos.set(p, { que: que || nombre(exe, args), desde: Date.now(), fondo: !!fondo });
  return p;
}
function avisarFallo(p, exe, e) {
  try { if (p.stderr) p.stderr.emit("data", Buffer.from("No se pudo abrir «" + exe + "»: " + (e.code === "ENOENT" ? "no está instalado o falta su carpeta" : e.message))); } catch (x) {}
  setImmediate(() => { try { p.emit("close", -1, null); } catch (x) {} });
}
const nombre = (exe, args) => {
  const base = String(exe).split(/[\\/]/).pop().replace(/\.(exe|cmd)$/i, "");
  const orden = (args || []).map(String).find(a => /^[a-z_-]{4,24}$/i.test(a) && !a.startsWith("-"));
  return base === "python" && orden ? orden : base;
};
/** Apuntar un trabajo que no es un proceso (una subida): devuelve la función para quitarlo. */
function trabajo(que) { const k = Symbol(que); trabajos.set(k, { que, desde: Date.now() }); return () => trabajos.delete(k); }
/** Lo que está en marcha de verdad (más de 3 s: las consultas cortas no cuentan). */
function ocupado() {
  const ahora = Date.now();
  return [...[...vivos.values()].filter(x => !x.fondo && ahora - x.desde > 3000), ...trabajos.values()].map(x => ({ que: x.que, desde: x.desde }));
}
function matar(p) { if (p && p.pid && p.exitCode == null) { try { cp.spawn("taskkill", ["/PID", String(p.pid), "/T", "/F"], { windowsHide: true }); } catch (e) {} } }
/** Al salir: todos de una vez, con sus hijos. */
function matarTodos() {
  const ids = [...vivos.keys()].filter(p => p.pid && p.exitCode == null).flatMap(p => ["/PID", String(p.pid)]);
  if (ids.length) { try { cp.spawnSync("taskkill", [...ids, "/T", "/F"], { windowsHide: true, timeout: 8000 }); } catch (e) {} }
}
/** Un programa corto, sin bloquear la app y con tope de tiempo. → { code, out, err } */
function correr(exe, args, { tope = 60000, ...op } = {}) {
  return new Promise(ok => {
    const p = spawn(exe, args, { windowsHide: true, ...op });
    let out = "", err = "";
    const t = setTimeout(() => { err += "\ntardaba más de " + Math.round(tope / 1000) + " s: se ha parado"; matar(p); }, tope);
    p.stdout.on("data", d => { out += d; if (out.length > 4e6) out = out.slice(-2e6); });
    p.stderr.on("data", d => { err += d; if (err.length > 20000) err = err.slice(-10000); });
    p.on("close", code => { clearTimeout(t); ok({ code, out, err }); });
  });
}
module.exports = { spawn, correr, trabajo, ocupado, matar, matarTodos };
