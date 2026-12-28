/* 29/11 (él: "tarda mucho en cargar todo… va a medio tirones"). VIGÍA DE TIRONES del proceso principal.
 * Toda la app (las dos ventanas) espera al proceso principal en cada petición: si una petición lee el disco o lanza un
 * programa de forma síncrona, TODO se congela mientras tanto. Este vigía:
 *   · mide cuánto tarda cada petición (ipcMain.handle) y cuántas veces se llama;
 *   · cada 100 ms mira si el proceso se ha quedado parado (retraso del reloj) y apunta qué peticiones estaban en marcha;
 *   · cada minuto guarda el resumen en <datos de Studio>/vigia_tirones.json (para arreglarlo con datos, no a ciegas).
 * Se carga lo primero en main.cjs (antes de que se registren las peticiones). No cambia nada de lo que hace la app. */
const { app, ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");

const stats = new Map();          // canal -> { n, total, max, lentas }
const enMarcha = new Map();       // id -> canal
const tirones = [];               // { at, ms, canales }
let sig = 0;

const original = ipcMain.handle.bind(ipcMain);
ipcMain.handle = (canal, fn) => original(canal, async (...args) => {
  const id = ++sig, t0 = performance.now();
  enMarcha.set(id, canal);
  try { return await fn(...args); }
  finally {
    enMarcha.delete(id);
    const ms = performance.now() - t0;
    const s = stats.get(canal) || { n: 0, total: 0, max: 0, lentas: 0 };
    s.n++; s.total += ms; if (ms > s.max) s.max = ms; if (ms > 300) s.lentas++;
    stats.set(canal, s);
  }
});

let antes = performance.now();
setInterval(() => {
  const ahora = performance.now(), retraso = ahora - antes - 100;
  antes = ahora;
  if (retraso > 150) {
    tirones.push({ at: new Date().toISOString(), ms: Math.round(retraso), canales: [...new Set(enMarcha.values())].slice(0, 6) });
    if (tirones.length > 200) tirones.shift();
  }
}, 100).unref();

// las tareas largas de las ventanas (>100 ms con la página congelada), con el apartado en que se estaba
const largas = [];
ipcMain.on("vigia-largas", (e, lista) => { if (Array.isArray(lista)) for (const x of lista.slice(0, 50)) { largas.push(x); if (largas.length > 300) largas.shift(); } });

const archivo = () => path.join(app.getPath("userData"), "vigia_tirones.json");   // (¡no «rendimiento.json»: ahí va el modo del RandomEditor!)
function guardar() {
  try {
    const peticiones = [...stats.entries()].map(([canal, s]) => ({ canal, veces: s.n, media_ms: Math.round(s.total / s.n), max_ms: Math.round(s.max), lentas: s.lentas, total_s: Math.round(s.total / 100) / 10 }))
      .sort((a, b) => b.total_s - a.total_s).slice(0, 60);
    fs.writeFileSync(archivo(), JSON.stringify({ version: require("../package.json").version, desde: inicio, guardado: new Date().toISOString(),
      tirones_total: tirones.length, tirones: tirones.slice(-80), peticiones,
      ventana_largas: largas.length, ventana: largas.slice(-120) }, null, 1));
  } catch (e) {}
}
const inicio = new Date().toISOString();
setInterval(guardar, 60000).unref();
app.on("before-quit", guardar);
module.exports = { guardar };
