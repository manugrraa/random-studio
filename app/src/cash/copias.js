/* RandomCash (22-12): copias de seguridad. La nube guarda UNA sola copia; si algún día se estropea, no había vuelta atrás.
 * Cada día que se abre se guarda aquí, en este dispositivo (IndexedDB), la copia buena de ese día: las 10 últimas. Van CIFRADAS
 * tal cual están en la nube (hace falta el PIN de entonces o el código). También se puede sacar una a un archivo. */
const MAX = 10;
const abrirBd = () => new Promise((si, no) => { try { const r = indexedDB.open("randomcash", 1); r.onupgradeneeded = () => r.result.createObjectStore("copias"); r.onsuccess = () => si(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(new Error("ocupada")); } catch (e) { no(e); } });
const op = async (modo, fn) => { const bd = await abrirBd(); try { return await new Promise((si, no) => { const t = bd.transaction("copias", modo), r = fn(t.objectStore("copias")); t.oncomplete = () => si(r && r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { bd.close(); } };
const dia = () => { const d = new Date(), p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };

/** Guarda la copia de hoy (la primera del día se queda) o una con motivo («antes-restaurar», «otra-caja», «danada»). */
export async function guardarCopia(doc, motivo) {
  if (typeof indexedDB === "undefined" || !doc || !doc.cabecera || !doc.datos) return false;
  try {
    const id = dia() + (motivo ? "·" + motivo : ""), claves = await op("readonly", s => s.getAllKeys());
    if (!motivo && claves.includes(id)) return true;
    await op("readwrite", s => s.put({ ...doc, guardada: new Date().toISOString() }, id));
    const diarias = claves.filter(k => !k.includes("·")).concat(motivo ? [] : [id]).sort(), raras = claves.filter(k => k.includes("·")).sort();
    for (const k of [...diarias.slice(0, -MAX), ...raras.slice(0, -4)]) await op("readwrite", s => s.delete(k));
    return true;
  } catch (e) { return false; }
}
export async function listarCopias() { try { return (await op("readonly", s => s.getAllKeys())).sort().reverse(); } catch (e) { return []; } }
export const leerCopia = (id) => op("readonly", s => s.get(id));
export async function borrarCopias() { try { await op("readwrite", s => s.clear()); } catch (e) {} }

/** El archivo: el mismo bloque cifrado de la nube, con una marca para reconocerlo. */
export function aArchivo(doc) { return JSON.stringify({ app: "RandomCash", v: 1, fecha: new Date().toISOString(), cabecera: doc.cabecera, datos: doc.datos, cambio: doc.cambio }); }
export function deArchivo(txt) {
  let d = null; try { d = JSON.parse(txt); } catch (e) {}
  if (!d || d.app !== "RandomCash" || !d.cabecera || !d.cabecera.pin || !d.datos || typeof d.datos.ct !== "string") throw new Error("Ese archivo no es una copia de RandomCash");
  return { cabecera: d.cabecera, datos: d.datos, cambio: d.cambio };
}
