/* (29-12, RDeRandom) LOS FONDOS YA USADOS. Él: «crear un sistema para borrar los fondos que se han usado en vídeos… mandar a la papelera
 * los que ya estén usados, porque no quiero que usemos dos veces el mismo fondo. Por eso hago muchos a la vez». Y para borrar hace
 * falta su permiso: al exportar se le PREGUNTA (lo eligió él el 29-12), nunca se borra solo.
 *  - Un fondo es un vídeo de una carpeta «Fondos» (o «Vídeos de fondo») dentro de la carpeta de brutos de RDeRandom.
 *  - exportado(): al acabar una exportación (main.cjs › clon-tarea y movil.cjs) apunta los que lleva ese proyecto.
 *  - «fondos-estado» y «fondos-decidir»: lo que pregunta el RandomEditor y lo que contesta él. A la Papelera de Windows, nunca borrado.
 *  - El apunte: <clon>/_trabajo/random_editor/fondos_usados.json = { usados: [...], siguiente: "Fondo 13" }. Guarda también los que
 *    ya no están, para no volver a dar su número a otro. Un archivo nuevo con el nombre de uno viejo NO cuenta como usado: se
 *    reconoce por su tamaño y su fecha, no por el nombre. */
const { ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");
const carpetas = require("./carpetas.cjs");
const { escribirJson, leerJson } = require("./disco.cjs");

const PERFIL = "rderandom";
const RED = () => path.join(process.env.RANDOMCLON_DIR || require("./clonkit.cjs").clonDir(), "_trabajo", "random_editor");
const ARCHIVO = () => path.join(RED(), "fondos_usados.json");
const raiz = () => { if (process.env.STUDIO_CAPTURA && process.env.STUDIO_FONDOS_RAIZ) return process.env.STUDIO_FONDOS_RAIZ;   // (solo en las pruebas)
  const c = carpetas.carpetasDe(PERFIL); return c.grabaciones || c.bruto || null; };
const CARPETA = /^(fondos?|v[ií]deos de fondo)$/i, VIDEO = /\.(mov|mp4|mkv|webm|m4v)$/i;

/** ¿Es un vídeo de una carpeta de fondos de RDeRandom? */
function esFondo(ruta) {
  const b = raiz(); if (!b || !ruta || !VIDEO.test(ruta)) return false;
  const rel = path.relative(path.resolve(b), path.resolve(String(ruta)));
  return !!rel && !rel.startsWith("..") && !path.isAbsolute(rel) && path.dirname(rel).split(path.sep).some(x => CARPETA.test(x));
}
const huella = (ruta) => { try { const s = fs.statSync(ruta); return s.isFile() ? { tam: s.size, mtime: Math.round(s.mtimeMs) } : null; } catch (e) { return null; } };
const misma = (u, ruta, h) => u.ruta.toLowerCase() === path.resolve(ruta).toLowerCase() && u.tam === h.tam && Math.abs(u.mtime - h.mtime) < 2000;
const esta = (u) => { const h = huella(u.ruta); return !!h && misma(u, u.ruta, h); };
/** Los fondos que lleva un proyecto en sus pistas de vídeo. */
const fondosDe = (p) => [...new Map((p && p.pistas || []).filter(x => x.tipo === "video").flatMap(x => x.clips || [])
  .filter(c => c.ruta && Number(c.hasta) > Number(c.desde) && esFondo(c.ruta)).map(c => [path.resolve(c.ruta).toLowerCase(), path.resolve(c.ruta)])).values()];

const leer = () => { const d = leerJson(ARCHIVO(), {}) || {}; return Array.isArray(d.usados) ? d.usados : []; };
const numero = (n) => { const m = /^fondo\s*0*(\d+)$/i.exec(path.basename(String(n)).replace(/\.[^.]+$/, "").trim()); return m ? Number(m[1]) : 0; };
/** El primer número libre: por encima de los que hay en las carpetas de fondos y de todos los que se han usado. */
function siguiente(usados) {
  const b = raiz(); let max = Math.max(0, ...usados.map(u => numero(u.nombre)));
  const mirar = (d, hondo, dentro) => { let l; try { l = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const f of l) { if (f.isDirectory()) { if (hondo < 4) mirar(path.join(d, f.name), hondo + 1, dentro || CARPETA.test(f.name)); } else if (dentro) max = Math.max(max, numero(f.name)); } };
  if (b) mirar(b, 0, false);
  return "Fondo " + String(max + 1).padStart(2, "0");
}
const guardar = (usados) => escribirJson(ARCHIVO(), { usados, siguiente: siguiente(usados) });

/** Se ha exportado un proyecto: sus fondos quedan usados y pendientes de que él diga. */
function exportado(proyectoRuta, salida) {
  if (!salida || !fs.existsSync(salida)) return 0;
  const p = leerJson(proyectoRuta, null), rutas = fondosDe(p);
  if (!rutas.length) return 0;
  const usados = leer(), proyecto = p.nombre || path.basename(proyectoRuta, ".json"), ahora = new Date().toISOString(); let n = 0;
  for (const r of rutas) {
    const h = huella(r); if (!h) continue;
    let u = usados.find(x => misma(x, r, h));
    if (!u) usados.push(u = { ruta: r, nombre: path.basename(r), ...h, usos: [] });
    u.usos = [...(u.usos || []).filter(x => x.video !== salida), { proyecto, video: salida, fecha: ahora }];
    u.estado = "pendiente"; n++;
  }
  if (n) guardar(usados);
  return n;
}
/** Otros proyectos SIN exportar con ese fondo que lo tienen puesto (para avisarle antes de quitarlo). */
function enOtros(lista) {
  const out = new Map(lista.map(u => [u, []])); if (!lista.length) return out;
  let l = []; try { l = fs.readdirSync(path.join(RED(), "proyectos")).filter(f => f.endsWith(".json")); } catch (e) {}
  for (const f of l) {
    let t; try { t = fs.readFileSync(path.join(RED(), "proyectos", f), "utf8"); } catch (e) { continue; }
    if (!lista.some(u => t.includes(u.nombre))) continue;
    let p; try { p = JSON.parse(t); } catch (e) { continue; }
    const suyos = fondosDe(p).map(r => r.toLowerCase()), n = p.nombre || f.slice(0, -5);
    for (const u of lista) if (suyos.includes(u.ruta.toLowerCase()) && !(u.usos || []).some(x => x.proyecto === n)) out.get(u).push(n);
  }
  return out;
}

ipcMain.handle("fondos-estado", async () => {
  if (carpetas.perfilActivo() !== PERFIL) return { pendientes: [], usados: [] };
  const vivos = leer().filter(esta), pend = vivos.filter(u => u.estado === "pendiente"), otros = enOtros(pend);
  const ver = (u) => ({ ruta: u.ruta, nombre: u.nombre.replace(/\.[^.]+$/, ""), usos: u.usos || [] });
  return { pendientes: pend.map(u => ({ ...ver(u), otros: otros.get(u) })), usados: vivos.map(ver) };
});
/** Lo que ha contestado: «papelera» o «dejar». Solo vale para los que se le han preguntado y siguen siendo el mismo archivo. */
ipcMain.handle("fondos-decidir", async (e, rutas, que) => {
  if (!["papelera", "dejar"].includes(que)) return { error: "Respuesta no válida" };
  const pedidos = new Set([].concat(rutas || []).map(r => path.resolve(String(r)).toLowerCase())), fallos = []; let n = 0;
  const hechos = [];
  for (const u of leer()) {
    if (u.estado !== "pendiente" || !pedidos.has(u.ruta.toLowerCase()) || !esFondo(u.ruta) || !esta(u)) continue;
    if (que === "papelera") { try { await require("electron").shell.trashItem(u.ruta); } catch (x) { fallos.push(u.nombre + ": " + x.message); continue; } }
    hechos.push(u); n++;
  }
  const usados = leer();            // (se vuelve a leer: mandar a la papelera tarda y puede haber acabado otra exportación)
  for (const u of usados) if (hechos.some(h => h.ruta === u.ruta && h.tam === u.tam && h.mtime === u.mtime)) { u.estado = que === "papelera" ? "papelera" : "dejado"; u.decidido = new Date().toISOString(); }
  if (n) guardar(usados);
  try { require("./registro.cjs").anotar("fondos", (que === "papelera" ? "a la papelera de Windows: " : "se quedan: ") + hechos.map(u => u.nombre).join(", ") + (fallos.length ? " · fallos: " + fallos.join("; ") : "")); } catch (x) {}
  return { ok: true, n, fallos };
});

module.exports = { exportado, esFondo, fondosDe, siguiente };
