/* MDM Studio 0.26.0 (22-12-2026): lo que se guarda en el dispositivo (IndexedDB), para que la app valga sin cobertura.
 *  - «cache»: lo último que se cargó (ideas, vídeos, grabaciones, tareas…), por usuario. La app abre al momento con ello y, si
 *    no hay red (un sótano, una nave), se sigue viendo la hoja de rodaje. Se borra al cerrar sesión.
 *  - «subidas»: los reportes, audios y fotos que aún no han llegado al servidor. Se mandan solos al volver la red (vivo.js).
 * Si el navegador no deja usar IndexedDB (modo privado), todo sigue funcionando solo en memoria. */
let _bd = null, _nombre = "rmdm";
export const usarBd = (n) => { if (n !== _nombre) { _nombre = n; _bd = null; } };
function abrir() {
  if (_bd) return _bd;
  _bd = new Promise((ok, mal) => {
    const r = indexedDB.open(_nombre, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore("cache"); r.result.createObjectStore("subidas", { keyPath: "id" }); };
    r.onsuccess = () => { const d = r.result; d.onversionchange = () => { d.close(); _bd = null; }; d.onclose = () => { _bd = null; }; ok(d); };
    r.onerror = () => mal(r.error || new Error("sin base de datos local"));
  });
  _bd.catch(() => { _bd = null; });
  return _bd;
}
async function hacer(almacen, modo, fn, otra = true) {
  try {
    const d = await abrir();
    return await new Promise((ok, mal) => { const t = d.transaction(almacen, modo), q = fn(t.objectStore(almacen));
      t.oncomplete = () => ok(q ? q.result : undefined); t.onerror = t.onabort = () => mal(t.error || new Error("no se pudo guardar en el dispositivo")); });
  } catch (e) {   // el iPhone cierra la base de datos al dejar la app en segundo plano: se abre otra vez
    if (!otra) throw e; _bd = null; return hacer(almacen, modo, fn, false);
  }
}
export const cacheLee = (k) => hacer("cache", "readonly", s => s.get(k)).catch(() => null);
export const cachePon = (k, v) => hacer("cache", "readwrite", s => s.put({ fecha: Date.now(), datos: v }, k)).catch(() => {});
export const cacheVacia = () => hacer("cache", "readwrite", s => s.clear()).catch(() => {});

const _mem = new Map();   // lo que no se pudo guardar en el dispositivo: al menos mientras la app siga abierta
export async function subidasTodas() {
  const xs = await hacer("subidas", "readonly", s => s.getAll()).catch(() => []);
  return [...(xs || []).filter(x => !_mem.has(x.id)), ..._mem.values()].sort((a, b) => a.fecha - b.fecha);
}
export async function subidaPon(x) {
  try { await hacer("subidas", "readwrite", s => s.put(x)); _mem.delete(x.id); return true; } catch (e) { _mem.set(x.id, x); return false; }
}
export async function subidaQuita(id) { _mem.delete(id); await hacer("subidas", "readwrite", s => s.delete(id)).catch(() => {}); }
