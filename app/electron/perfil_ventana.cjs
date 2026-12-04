/* (4-12, 4.44.0) EL PERFIL DE CADA VENTANA. Él: «una opción de doble ventana para poder poner 2 perfiles… y que el ordenador
 * trabaje para los dos». Hasta ahora el proceso principal tenía UN perfil (carpetas.perfilActivo(), el de la ventana
 * principal) y todas las peticiones lo usaban. Ahora:
 *  - cada petición (ipcMain.handle) corre con el perfil de la ventana que la hace (AsyncLocalStorage): la segunda ventana
 *    usa sus carpetas, sus datos y su cuenta de Claude sin tocar las de la principal;
 *  - una petición puede llevar como ÚLTIMO argumento { __perfil: "<id>" } para hacerla con otro perfil (p. ej. la subida a
 *    Drive de fondo de un negocio mientras la ventana está en RandomHistorias);
 *  - lo que no viene de una petición (temporizadores del arranque) sigue con el perfil de la ventana principal.
 * Se carga lo primero en main.cjs, antes de que nadie registre peticiones. No toca rutas de Electron (setPath). */
const { ipcMain } = require("electron");
const { AsyncLocalStorage } = require("async_hooks");

const als = new AsyncLocalStorage();
const porVentana = new Map();        // webContents.id → id del perfil (solo las ventanas que no usan el de la principal)
const valido = (id) => /^[a-z0-9][a-z0-9-]{1,39}$/.test(String(id || ""));

/** El perfil de esta petición (o null: el de la ventana principal). */
function perfilDePeticion() { const s = als.getStore(); return (s && s.perfil) || null; }
/** Que una ventana use su propio perfil (null: vuelve a usar el de la principal). */
function ponerPerfilVentana(wc, id) {
  if (!wc) return;
  if (!id) { porVentana.delete(wc.id); return; }
  if (!valido(id)) throw new Error("perfil no válido");
  const nueva = !porVentana.has(wc.id);
  porVentana.set(wc.id, id);
  if (nueva) { try { wc.once("destroyed", () => porVentana.delete(wc.id)); } catch (e) {} }
}
const perfilDeVentana = (wc) => (wc && porVentana.get(wc.id)) || null;
/** Hacer fn con un perfil concreto (lo que llame dentro a carpetas.perfilActivo() verá ese). */
const conPerfil = (id, fn) => valido(id) ? als.run({ perfil: id }, fn) : fn();

const previo = ipcMain.handle.bind(ipcMain);
ipcMain.handle = (canal, fn) => previo(canal, (e, ...args) => {
  let perfil = perfilDeVentana(e && e.sender);
  const ult = args[args.length - 1];
  if (ult && typeof ult === "object" && !Array.isArray(ult) && Object.keys(ult).length === 1 && valido(ult.__perfil)) { args.pop(); perfil = ult.__perfil; }
  return perfil ? als.run({ perfil }, () => fn(e, ...args)) : fn(e, ...args);
});

/** La principal cambió de perfil: a las ventanas con perfil propio se les dice cuál es (si es el mismo que el suyo, lo
 * dejan: dos ventanas con el mismo perfil se pisarían los datos). */
function avisarPrincipal(id, desde) {
  let webContents; try { ({ webContents } = require("electron")); } catch (e) { return; }
  for (const [wid, suyo] of porVentana) {
    if (desde && desde.id === wid) continue;
    const wc = webContents.fromId(wid);
    if (!wc || wc.isDestroyed()) { porVentana.delete(wid); continue; }
    try { wc.send("perfil-principal", { principal: id, ocupado: suyo === id }); } catch (e) {}
  }
}

module.exports = { perfilDePeticion, ponerPerfilVentana, perfilDeVentana, conPerfil, avisarPrincipal };
