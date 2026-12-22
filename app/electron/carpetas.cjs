/* Perfiles y carpetas de RandomStudio (v3.26).
 *
 * Cada perfil es una cuenta (canal) con las MISMAS opciones; cambian sus datos, su sesión de Google y sus carpetas.
 * - perfilActivo(): lo fija la app al elegir perfil (llamada «perfil-poner»); por defecto «rderandom».
 * - dirDatos(perfil): datos.json, copias y errores.log del perfil (rderandom: userData de siempre;
 *   otros: userData/perfiles/<id>).
 * - carpetasDe(perfil): {clave: ruta} con TODAS las carpetas resueltas (lo elegido o el valor por defecto).
 * - archivoCarpetas(perfil): ruta de perfiles/<id>/carpetas.json, que se mantiene siempre completo; los procesos
 *   del clon, el convertidor y el RandomChat lo reciben en RS_CARPETAS.
 * El RandomEditor no tiene carpetas aquí: es un módulo aparte.
 */
const { app, ipcMain, dialog, shell, BrowserWindow } = require("electron");
const fs = require("fs");
const path = require("path");

// v3.30: en el ordenador de sobremesa la base la pone su instalador (RANDOMSTUDIO_BASE); en el portátil, la de siempre
const BASE = process.env.RANDOMSTUDIO_BASE || "E:\\A RdeRandom";
const PERFILES = {
  rderandom: { nombre: "RDeRandom", canal: "UCF-3SarqM5bvy3sBT_avssQ" },
  randomhistorias: { nombre: "RandomHistorias", canal: "UCt7hr6bzAxETC8y961WmH4g" },
};

// grupo, clave, nombre, para qué, valor por defecto de RDeRandom; el resto de perfiles: E:\A RdeRandom\Perfiles\<id>\<Nombre>
const DEFS = [
  { grupo: "Directos, Clips y Ranking", clave: "vods", nombre: "Directos (VODs)", ayuda: "Los directos de los que se sacan clips", def: path.join(BASE, "RandomClon", "VODs"), otro: "VODs" },
  { grupo: "Directos, Clips y Ranking", clave: "clips", nombre: "Clips recortados", ayuda: "Los clips cortados (dentro van _Descartados y _Terminados)", def: path.join(BASE, "RandomClon", "Clips Recortados"), otro: "Clips Recortados" },
  // v3.40.5 (pedido del 1-11): «todas las salidas de Shorts listos a su carpeta de Vídeos RDR\Editados» (la de cada perfil)
  { grupo: "Directos, Clips y Ranking", clave: "listos", nombre: "Shorts listos", ayuda: "Los Shorts montados y exportados (los que ve el Ranking)", def: path.join(BASE, "Vídeos RDR", "Editados", "RDeRandom"), otro: (id) => path.join(BASE, "Vídeos RDR", "Editados", nombreSeguro((PERFILES[id] || {}).nombre || id)) },
  { grupo: "Directos, Clips y Ranking", clave: "resultados", nombre: "Resultados del clon", ayuda: "Transcripciones, guiones y timelines del montaje", def: path.join(BASE, "RandomClon", "Resultados"), otro: "Resultados" },
  { grupo: "Directos, Clips y Ranking", clave: "bruto", nombre: "Vídeos en bruto", ayuda: "Grabaciones sin editar", def: path.join(BASE, "RandomClon", "Vídeos en bruto"), otro: "Vídeos en bruto" },
  // (15-12) Brutos de RDeRandom: sus grabaciones de siempre («Vídeos RDR\Sin Editar», con sus subcarpetas por temática).
  // En los demás perfiles es la misma que «Vídeos en bruto» (ver resolver), así que Carental y compañía no cambian.
  { grupo: "Vídeos editados", clave: "grabaciones", nombre: "Brutos (grabaciones)", ayuda: "Las grabaciones que ves, borras y mandas a montar desde Brutos", def: path.join(BASE, "Vídeos RDR", "Sin Editar"), otro: null },
  { grupo: "Directos, Clips y Ranking", clave: "biblioteca", nombre: "Biblioteca", ayuda: "Música, SFX y VFX del montaje (por defecto, la misma en todos los perfiles)", def: path.join(BASE, "RandomClon", "Biblioteca"), otro: null },
  { grupo: "Directos, Clips y Ranking", clave: "trabajo", nombre: "Temporales", ayuda: "Caché: proxies, voces, efectos y proyectos del editor", def: path.join(BASE, "RandomClon", "_trabajo"), otro: "_trabajo" },
  { grupo: "Convertidor", clave: "descargas", nombre: "Descargas", ayuda: "Destino por defecto de lo que descargas", def: path.join(BASE, "Convertidor YT", "Descargas"), otro: "Descargas" },
  { grupo: "RandomChat", clave: "chat", nombre: "Datos del chat", ayuda: "Configuración, registro y apodos del chat de este canal", def: path.join(BASE, "RandomChat"), otro: (id) => path.join(BASE, "RandomChat", "perfiles", id) },
  { grupo: "Historias", clave: "historias", nombre: "Proyecto de historias", ayuda: "La carpeta de RandomHistorias (guiones, planos, render)", def: path.join(BASE, "RandomHistorias"), otro: null },
  // v3.40 (Carental): TODO lo que se edita va a Vídeos RDR\Editados\<perfil> (él: "para que se guarden absolutamente todos los Shorts y vídeos ahí")
  { grupo: "Vídeos editados", clave: "editados", nombre: "Vídeos editados", ayuda: "Donde se guarda lo que se monta desde Brutos (una carpeta por mes) y se sube a Drive", def: path.join(BASE, "Vídeos RDR", "Editados", "RDeRandom"), otro: (id) => path.join(BASE, "Vídeos RDR", "Editados", nombreSeguro((PERFILES[id] || {}).nombre || id)) },
  { grupo: "Historias", clave: "entregas", nombre: "Shorts entregados", ayuda: "Donde se deja cada Short terminado con su miniatura", def: path.join(BASE, "Vídeos RDR", "Editados", "RandomHistorias"), otro: null },
];

const userData = () => app.getPath("userData");
const nombreSeguro = (n) => String(n || "").replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, " ").trim().slice(0, 60) || "Perfil";
// v3.30: las cuentas las decide el servidor; aquí se apuntan las que se van abriendo (nombre y canal)
try { Object.assign(PERFILES, JSON.parse(fs.readFileSync(path.join(userData(), "perfiles.json"), "utf8"))); } catch (e) {}
const valido = (id) => /^[a-z0-9][a-z0-9-]{1,39}$/.test(String(id));
const dirPerfil = (id) => path.join(userData(), "perfiles", id);

let activo = "rderandom";
try { const j = JSON.parse(fs.readFileSync(path.join(userData(), "perfil.json"), "utf8")); if (valido(j.perfil)) activo = j.perfil; } catch (e) {}

// (4-12, 4.44.0) el de la ventana que hace la petición (doble ventana) o el pedido a propósito; si no, el de la principal
function perfilActivo() { try { const p = require("./perfil_ventana.cjs").perfilDePeticion(); if (p) return p; } catch (e) {} return activo; }
/** (4.44.0) el de la ventana principal, se pregunte desde donde se pregunte */
function perfilPrincipal() { return activo; }
function canalDe(id) { return (PERFILES[id] || PERFILES.rderandom).canal; }
function dirDatos(id = perfilActivo()) { return id === "rderandom" ? userData() : dirPerfil(id); }

function defecto(d, id) {
  if (id === "rderandom" || d.otro === null) return d.def;
  if (typeof d.otro === "function") return d.otro(id);
  return path.join(BASE, "Perfiles", id, d.otro);
}

// (30-11, 4.22.2, él: «le doy a que este PC monte la cola, pero no se monta»): el carpetas.json de Carental se quedó con
// las rutas del perfil viejo (local-carental) y solo se escribía si no existía. La app dejaba la carpeta en
// Perfiles\reachit-carental\_trabajo y el clon la buscaba en Perfiles\local-carental\_trabajo: «no existe la carpeta».
// Ahora el archivo se pone al día SIEMPRE con lo que resuelve la app; y si traía una ruta propia que existe en disco (lo
// que el clon venía usando), pasa a ser elegida, para no perder lo que ya había en ella.
function archivoCarpetas(id = perfilActivo()) {
  const f = path.join(dirPerfil(id), "carpetas.json");
  let viejo = null; try { viejo = JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) {}
  const elegidas = elegidasDe(id);
  let heredadas = false;
  if (viejo) for (const d of DEFS) {
    const v = viejo[d.clave];
    if (!elegidas[d.clave] && v && String(v).trim() && v !== defecto(d, id)) {
      try { if (fs.existsSync(v)) { elegidas[d.clave] = v; heredadas = true; } } catch (e) {}
    }
  }
  const todo = resolver(id, elegidas);
  if (!viejo || heredadas || JSON.stringify(viejo) !== JSON.stringify(todo)) { try { escribir(id, elegidas); } catch (e) {} }
  return f;
}
function resolver(id, elegidas) {
  const out = {};
  for (const d of DEFS) out[d.clave] = (elegidas[d.clave] && String(elegidas[d.clave]).trim()) || defecto(d, id);
  if (id !== "rderandom" && !(elegidas.grabaciones && String(elegidas.grabaciones).trim())) out.grabaciones = out.bruto;
  return out;
}
function escribir(id, elegidas) {
  fs.mkdirSync(dirPerfil(id), { recursive: true });
  // el archivo va siempre COMPLETO (lo leen procesos de Python que no conocen los valores por defecto)
  const todo = resolver(id, elegidas);
  require("./disco.cjs").escribirJson(path.join(dirPerfil(id), "carpetas.json"), todo);
  // y aparte, qué eligió él (para saber qué es «por defecto» y poder restablecer)
  require("./disco.cjs").escribirJson(path.join(dirPerfil(id), "carpetas_elegidas.json"), elegidas);
  return todo;
}
function elegidasDe(id) {
  try { return JSON.parse(fs.readFileSync(path.join(dirPerfil(id), "carpetas_elegidas.json"), "utf8")) || {}; } catch (e) { return {}; }
}
function carpetasDe(id = perfilActivo()) { return resolver(id, elegidasDe(id)); }
/** v3.40.1: las historias son las mismas en todos los perfiles: su proyecto y sus entregas salen de lo elegido en
 * RandomHistorias (o en RDeRandom), no del perfil abierto, para que cambiar de perfil no las cambie de carpeta. */
function carpetasHistorias() {
  const c = carpetasDe(activo);
  for (const k of ["historias", "entregas"]) {
    const id = ["randomhistorias", "rderandom"].find(p => elegidasDe(p)[k]);
    c[k] = id ? carpetasDe(id)[k] : resolver("rderandom", {})[k];
  }
  return c;
}

// ------------------------------------------------------------------ llamadas
ipcMain.handle("perfil-poner", async (e, id, info) => {
  if (!valido(id)) throw new Error("perfil no válido");
  if (info && info.local) registrarLocal(id, info.nombre);       // v3.40: perfil local (sin Google)
  else if (info && info.canal && (!PERFILES[id] || PERFILES[id].canal !== info.canal)) {
    PERFILES[id] = { nombre: String(info.nombre || id).slice(0, 80), canal: String(info.canal).slice(0, 40) };
    try { fs.writeFileSync(path.join(userData(), "perfiles.json"), JSON.stringify(PERFILES, null, 1)); } catch (x) {}
  }
  // (30-11) un negocio de una empresa (solo nombre): sin esto sus carpetas por defecto salían con el id («Editados/reachit-carental»)
  else if (info && info.nombre && !info.canal && (!PERFILES[id] || PERFILES[id].nombre !== String(info.nombre).slice(0, 80))) {
    PERFILES[id] = { nombre: String(info.nombre).slice(0, 80), negocio: true, canal: (PERFILES.rderandom || {}).canal };
    try { fs.writeFileSync(path.join(userData(), "perfiles.json"), JSON.stringify(PERFILES, null, 1)); } catch (x) {}
  }
  // (4-12, 4.44.0) la SEGUNDA ventana pone su perfil solo para ella: el de la principal (y perfil.json) no cambian
  if (info && info.soloVentana) {
    require("./perfil_ventana.cjs").ponerPerfilVentana(e.sender, id);
    archivoCarpetas(id);
    return { ok: true, perfil: id, canal: canalDe(id), soloVentana: true };
  }
  activo = id;
  try { fs.writeFileSync(path.join(userData(), "perfil.json"), JSON.stringify({ perfil: id })); } catch (x) {}
  archivoCarpetas(id);
  // (4.44.0) la segunda ventana se entera del perfil nuevo de la principal (y si es el suyo, vuelve a elegir otro)
  try { require("./perfil_ventana.cjs").avisarPrincipal(id, e.sender); } catch (x) {}
  return { ok: true, perfil: id, canal: canalDe(id) };
});

/** v3.40: un perfil LOCAL (sin Google) se apunta con su nombre (de él salen sus carpetas por defecto). */
function registrarLocal(id, nombre) {
  if (!valido(id)) return;
  PERFILES[id] = { nombre: String(nombre || id).slice(0, 80), local: true };
  try { fs.writeFileSync(path.join(userData(), "perfiles.json"), JSON.stringify(PERFILES, null, 1)); } catch (x) {}
  archivoCarpetas(id);
}
/** v3.40: elegir una carpeta desde el propio Studio (al crear un perfil local con su carpeta de brutos). */
function elegir(id, clave, ruta) {
  const elegidas = elegidasDe(id);
  elegidas[clave] = ruta;
  escribir(id, elegidas);
}

ipcMain.handle("carpetas-leer", async (e, id) => {
  id = valido(id) ? id : perfilActivo();
  const elegidas = elegidasDe(id);
  return { ok: true, perfil: id, archivo: archivoCarpetas(id),
    carpetas: DEFS.map(d => ({ grupo: d.grupo, clave: d.clave, nombre: d.nombre, ayuda: d.ayuda, defecto: defecto(d, id),
      valor: (elegidas[d.clave] || "") || defecto(d, id), propia: !!elegidas[d.clave],
      existe: fs.existsSync((elegidas[d.clave] || "") || defecto(d, id)) })) };
});

ipcMain.handle("carpetas-guardar", async (e, id, clave, ruta) => {
  if (!valido(id)) throw new Error("perfil no válido");
  if (!DEFS.some(d => d.clave === clave)) throw new Error("carpeta no válida");
  const elegidas = elegidasDe(id);
  if (ruta && String(ruta).trim()) {
    if (!path.isAbsolute(String(ruta))) throw new Error("la ruta tiene que ser completa");
    elegidas[clave] = String(ruta).trim();
  } else delete elegidas[clave];                 // vacía = volver a la de por defecto
  escribir(id, elegidas);
  return { ok: true };
});

ipcMain.handle("carpetas-elegir", async (e, actual) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(w, { properties: ["openDirectory", "createDirectory"], defaultPath: actual || BASE });
  return r.canceled ? null : r.filePaths[0];
});

ipcMain.handle("carpetas-abrir", async (e, ruta) => {
  if (!ruta) return { ok: false };
  // (22-12) solo carpetas: «abrir» un .exe o un .bat lo ejecuta
  try { fs.mkdirSync(ruta, { recursive: true }); } catch (x) {}
  try { if (!fs.statSync(ruta).isDirectory()) return { ok: false, error: "Eso no es una carpeta" }; } catch (x) { return { ok: false, error: "No existe esa carpeta" }; }
  const err = await shell.openPath(ruta);
  return { ok: !err, error: err || null };
});

/* v3.40.5: lo que ya estaba hecho se muda a las salidas nuevas (al arrancar; si ya está mudado no hace nada): lo de
 * RandomClon\Shorts Listos y RandomHistorias\.historiaslistas pasa a Vídeos RDR\Editados\<perfil>, y en el sitio viejo
 * queda un enlace a la carpeta nueva (las rutas guardadas en el Ranking y los scripts antiguos siguen funcionando).
 * Solo si esa salida no se cambió a mano; lo que esté en uso o ya exista en el destino se queda donde estaba. */
function mudarSalidas() {
  const pares = [["listos", path.join(BASE, "RandomClon", "Shorts Listos")], ["entregas", path.join(BASE, "RandomHistorias", ".historiaslistas")]];
  for (const [clave, viejo] of pares) {
    try {
      if (["rderandom", "randomhistorias"].some(id => elegidasDe(id)[clave])) continue;
      if (!fs.existsSync(viejo) || fs.lstatSync(viejo).isSymbolicLink()) continue;
      const nuevo = DEFS.find(d => d.clave === clave).def;
      fs.mkdirSync(nuevo, { recursive: true });
      for (const n of fs.readdirSync(viejo)) {
        const a = path.join(viejo, n), b = path.join(nuevo, n);
        if (!fs.existsSync(b)) try { fs.renameSync(a, b); } catch (x) {}
      }
      if (!fs.readdirSync(viejo).length) { fs.rmdirSync(viejo); fs.symlinkSync(nuevo, viejo, "junction"); }
    } catch (e) {}
  }
}
mudarSalidas();

module.exports = { PERFILES, perfilActivo, perfilPrincipal, canalDe, dirDatos, carpetasDe, carpetasHistorias, archivoCarpetas, registrarLocal, elegir };
