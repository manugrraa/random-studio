/* Perfiles LOCALES y BRUTOS (v3.40, Carental).
 *
 * Él: "me debes dejar crear perfiles locales, que no dependan de una cuenta de Google. Estos se administrarán dentro
 * del equipo en el que se hayan creado y también podrán tener sus carpetas en el Drive".
 *  - perfiles_locales.json (userData): [{ id: "local-…", nombre, creado }]. Solo en ESTE equipo; para usarlos el
 *    equipo tiene que tener permiso (la pantalla de perfiles solo los enseña con alguna cuenta aprobada).
 *  - Brutos: el cribado y las carpetas de cada vídeo van en <trabajo del perfil>/brutos/estado.json (el mismo que
 *    lee RandomClon/clon/brutos.py). Sus brutos NUNCA se mueven ni se tocan.
 *  - Drive: el vídeo terminado (y su miniatura) a RandomStudio/<perfil>/<carpeta del mes>/, con la sesión de Drive
 *    del perfil (solo «drive.file»: la app solo ve lo que sube).
 *
 * Se registra solo con require("./brutos.cjs") al final de main.cjs.
 */
const { app, ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");
const carpetas = require("./carpetas.cjs");
const brutosDe = (c) => (c && (c.grabaciones || c.bruto)) || null;   // (15-12) la carpeta de Brutos (en RDeRandom, «Vídeos RDR\\Sin Editar»)
const drive = require("./drive.cjs");

const ARCHIVO = () => path.join(app.getPath("userData"), "perfiles_locales.json");
const leerJson = (f, def) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return def; } };
function escribirJson(f, datos) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(datos, null, 1));
  fs.renameSync(tmp, f);
}
const locales = () => (leerJson(ARCHIVO(), []) || []).filter(p => p && /^local-[a-z0-9-]{1,30}$/.test(p.id));

function idNuevo(nombre) {
  const base = "local-" + (String(nombre).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24) || "perfil");
  const ya = new Set(locales().map(p => p.id));
  let id = base, k = 2;
  while (ya.has(id)) id = base + "-" + k++;
  return id;
}

ipcMain.handle("locales-leer", async () => ({ ok: true, perfiles: locales() }));

ipcMain.handle("locales-crear", async (e, nombre, brutos) => {
  nombre = String(nombre || "").replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!nombre) return { error: "Ponle un nombre al perfil" };
  if (locales().some(p => p.nombre.toLowerCase() === nombre.toLowerCase())) return { error: "Ya hay un perfil con ese nombre en este equipo" };
  const p = { id: idNuevo(nombre), nombre, creado: new Date().toISOString() };
  escribirJson(ARCHIVO(), [...locales(), p]);
  carpetas.registrarLocal(p.id, p.nombre);
  if (brutos && path.isAbsolute(String(brutos))) carpetas.elegir(p.id, "bruto", String(brutos));
  return { ok: true, perfil: p };
});

ipcMain.handle("locales-renombrar", async (e, id, nombre) => {
  nombre = String(nombre || "").replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!nombre) return { error: "Ponle un nombre al perfil" };
  const lista = locales();
  const p = lista.find(x => x.id === id);
  if (!p) return { error: "No existe ese perfil" };
  p.nombre = nombre;
  escribirJson(ARCHIVO(), lista);
  carpetas.registrarLocal(id, nombre);
  return { ok: true };
});

// quitarlo de la lista de este equipo: sus datos y sus carpetas se quedan donde están (no se borra nada)
ipcMain.handle("locales-quitar", async (e, id) => {
  escribirJson(ARCHIVO(), locales().filter(p => p.id !== id));
  return { ok: true };
});

/* (30-11, él: «que se puedan meter perfiles ya creados dentro de los perfiles carpeta… para meter Carental dentro de
 * ReachIt»): un perfil local pasa a ser un negocio de una empresa. Sus datos de este equipo (carpetas elegidas, datos,
 * vídeos subidos a Drive, copias) se copian a los del negocio: lo que el negocio no tenga, se copia; sus carpetas
 * elegidas mandan las del perfil local (son las de verdad). Luego sale de la lista de locales. No se borra nada. */
// (30-11, él: «borra el Carental que hay dentro de ReachIt y mete el del perfil local»): el perfil local REEMPLAZA al
// negocio en este equipo. Lo que tenía el negocio no se borra: se aparta a «perfiles/<negocio>.antes-<fecha>».
function copiarTodo(de, a) {
  fs.mkdirSync(a, { recursive: true });
  let n = 0;
  for (const f of fs.readdirSync(de, { withFileTypes: true })) {
    const o = path.join(de, f.name), d = path.join(a, f.name);
    if (f.isDirectory()) n += copiarTodo(o, d); else { fs.copyFileSync(o, d); n++; }
  }
  return n;
}
ipcMain.handle("locales-mover", async (e, id, destino) => {
  if (!locales().some(p => p.id === id)) return { error: "No existe ese perfil local" };
  if (!/^[a-z0-9][a-z0-9-]{1,60}$/.test(String(destino || "")) || /^local-/.test(destino)) return { error: "Negocio no válido" };
  const base = path.join(app.getPath("userData"), "perfiles");
  let n = 0;
  try {
    const dest = path.join(base, destino);
    if (fs.existsSync(dest)) fs.renameSync(dest, dest + ".antes-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-"));
    if (fs.existsSync(path.join(base, id))) n = copiarTodo(path.join(base, id), dest);
  }
  catch (x) { return { error: "No se pudieron copiar sus datos: " + x.message }; }
  escribirJson(ARCHIVO(), locales().filter(p => p.id !== id));
  try { require("./registro.cjs").anotar("perfiles", "el perfil local " + id + " pasa al negocio " + destino + " (" + n + " archivos copiados)"); } catch (x) {}
  return { ok: true, copiados: n };
});

// ------------------------------------------------------------------ brutos
const estadoArchivo = () => path.join(carpetas.carpetasDe().trabajo, "brutos", "estado.json");
const estadoVacio = () => ({ descartados: [], carpetas: [], nombres: {} });

/* (22-12, 4.177.0) Él: «cuando yo exporto un vídeo, automáticamente tiene que salir como montado… sale la carpeta y sale montar, o no sale
 * nada». Solo lo ponía el montaje con IA; lo montado a mano en el RandomEditor se quedaba en «Sin montar» para siempre.
 *  - exportado(): al acabar cada exportación (main.cjs › clon-tarea). La carpeta es la del proyecto (c.editor o el de su montaje) o,
 *    si le cambió el nombre, la que tiene la mayoría de los clips que usa.
 *  - ponerMontadas(): al abrir Brutos, lo que ya estaba exportado de antes: hay un vídeo con el nombre de la carpeta o del
 *    proyecto, más nuevo que la carpeta. */
const mismoNombre = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const sinPrefijo = (s) => { const p = (carpetas.PERFILES[carpetas.perfilActivo()] || {}).nombre || ""; return p && String(s).toLowerCase().startsWith(p.toLowerCase() + " - ") ? String(s).slice(p.length + 3) : String(s || ""); };
const cuandoTxt = (ms) => new Date(ms).toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const resultadoDe = (c, x) => ({ ...(c.resultado || {}), mp4: x.mp4, miniatura: x.miniatura || (c.resultado || {}).miniatura || null, titulo: path.basename(x.mp4).replace(/\.[^.]+$/, ""),
  proyecto: x.proyecto || c.editor || (c.resultado || {}).proyecto || null, dur: x.dur || (c.resultado || {}).dur || 0, fecha: cuandoTxt(x.cuando || Date.now()), ...(c.resultado ? {} : { a_mano: true }) });
function exportado(proyectoRuta, salida, miniatura) {
  const f = estadoArchivo(), est = { ...estadoVacio(), ...leerJson(f, {}) }, p = leerJson(proyectoRuta, null);
  if (!p || !est.carpetas.length || !salida || !fs.existsSync(salida)) return null;
  const nombre = mismoNombre(p.nombre || path.basename(proyectoRuta, ".json"));
  let c = est.carpetas.find(x => [x.editor, (x.resultado || {}).proyecto].some(n => n && mismoNombre(n) === nombre));
  if (!c) {
    const base = path.resolve(brutosDe(carpetas.carpetasDe()) || "x"), usa = new Set();
    for (const pi of p.pistas || []) if (pi.tipo === "video") for (const k of pi.clips || []) if (k.ruta) usa.add(path.resolve(k.ruta).toLowerCase());
    const cuantos = (x) => (x.clips || []).filter(r => usa.has(path.resolve(base, r).toLowerCase())).length;
    const mejor = est.carpetas.map(x => [cuantos(x), x]).sort((a, b) => b[0] - a[0])[0];
    if (mejor && mejor[0] > 0 && mejor[0] >= Math.ceil((mejor[1].clips || []).length / 2) && mejor[0] >= usa.size / 2) c = mejor[1];
  }
  if (!c) return null;
  c.estado = "montado"; c.error = null; c.editor = c.editor || p.nombre || null;
  c.resultado = resultadoDe(c, { mp4: salida, miniatura, proyecto: p.nombre });
  escribirJson(f, est);
  return { id: c.id, nombre: c.nombre };
}
async function ponerMontadas() {
  const f = estadoArchivo(), est = { ...estadoVacio(), ...leerJson(f, {}) };
  if (!est.carpetas.some(c => c.editor && !c.resultado && ["nuevo", "error", undefined].includes(c.estado))) return;
  const { lista } = await terminadosLista();
  const e2 = { ...estadoVacio(), ...leerJson(f, {}) }; let algo = false;
  for (const c of e2.carpetas) {
    if (!c.editor || c.resultado || !["nuevo", "error", undefined].includes(c.estado)) continue;
    const nombres = new Set([c.titulo, c.nombre, sinPrefijo(c.editor)].filter(Boolean).map(mismoNombre).filter(Boolean));
    const t = lista.find(x => nombres.has(mismoNombre(x.nombre)) && x.fecha >= (Date.parse(c.creada || 0) || 0));
    if (t) { c.estado = "montado"; c.error = null; c.resultado = resultadoDe(c, { mp4: t.video, miniatura: t.miniatura, dur: t.dur, cuando: t.fecha }); algo = true; }
  }
  if (algo) escribirJson(f, e2);
}

ipcMain.handle("brutos-estado", async () => {
  try { await ponerMontadas(); } catch (x) {}
  const c = carpetas.carpetasDe();
  return { ok: true, estado: { ...estadoVacio(), ...leerJson(estadoArchivo(), {}) }, raiz: brutosDe(c), editados: c.editados };
});

// cambios por partes (el clon también escribe en él mientras monta): se aplica sobre lo que haya en el disco
ipcMain.handle("brutos-cambiar", async (e, cambio) => {
  const f = estadoArchivo();
  const est = { ...estadoVacio(), ...leerJson(f, {}) };
  const k = cambio && cambio.tipo;
  if (k === "descartar") est.descartados = [...new Set([...est.descartados, ...(cambio.rels || [])])];
  else if (k === "restaurar") { const s = new Set(cambio.rels || []); est.descartados = est.descartados.filter(r => !s.has(r)); }
  else if (k === "carpeta") {
    const c = cambio.carpeta || {};
    const i = est.carpetas.findIndex(x => x.id === c.id);
    if (i >= 0) est.carpetas[i] = { ...est.carpetas[i], ...c };
    else est.carpetas.unshift({ estado: "nuevo", creada: new Date().toISOString(), clips: [], nota: "", titulo_modo: "ninguno", ...c });   // (7/11) el título lo pone él
  } else if (k === "quitar-carpeta") est.carpetas = est.carpetas.filter(x => x.id !== cambio.id);
  // (16/11, él: «que se puedan renombrar los clips desde Brutos») un nombre suyo para el bruto, SOLO en el Studio:
  // el archivo no se toca (CapCut y los montajes apuntan a él)
  else if (k === "nombre" && cambio.rel) {
    est.nombres = { ...(est.nombres || {}) };
    const n = String(cambio.nombre || "").trim().slice(0, 80);
    if (n) est.nombres[cambio.rel] = n; else delete est.nombres[cambio.rel];
  }
  else return { error: "cambio no válido" };
  escribirJson(f, est);
  return { ok: true, estado: est };
});

/* (15-12, RDeRandom) Él: «yo desde el Random Studio voy a poder eliminar brutos… habrá muchas carpetas que haya que
 * borrar porque no tengan sentido que sigan ahí». Brutos EN LOCAL: a la Papelera de Windows (se recupera desde ella),
 * nunca un borrado definitivo, y solo dentro de la carpeta de brutos del perfil. */
ipcMain.handle("brutos-local-papelera", async (e, rels) => {
  const { shell } = require("electron");
  const raiz = brutosDe(carpetas.carpetasDe());
  if (!raiz || !fs.existsSync(raiz)) return { error: "No encuentro la carpeta de brutos" };
  const base = path.resolve(raiz);
  let n = 0; const fallos = [];
  for (const rel of [].concat(rels || [])) {
    const r = path.resolve(base, String(rel || ""));
    if (!rel || r === base || !r.startsWith(base + path.sep)) { fallos.push(String(rel) + ": fuera de la carpeta de brutos"); continue; }
    if (!fs.existsSync(r)) continue;
    try { await shell.trashItem(r); n++; } catch (x) { fallos.push(path.basename(r) + ": " + x.message); }
  }
  try { require("./registro.cjs").anotar("brutos", "a la papelera de Windows: " + n + " (" + [].concat(rels || []).slice(0, 5).join(", ") + ")"); } catch (x) {}
  return { ok: true, n, fallos };
});

ipcMain.handle("brutos-drive-subir", async (e, id, token, perfilNombre) => {
  const sender = e.sender;
  try {
    const f = estadoArchivo();
    const est = { ...estadoVacio(), ...leerJson(f, {}) };
    const c = est.carpetas.find(x => x.id === id);
    if (!c || !c.resultado || !c.resultado.mp4 || !fs.existsSync(c.resultado.mp4)) return { error: "Todavía no hay vídeo que subir" };
    const archivos = [c.resultado.mp4, c.resultado.miniatura].filter(x => x && fs.existsSync(x));
    // (5/11) al mismo sitio que los demás terminados: RandomStudio/<perfil> - .Terminados/<nombre del vídeo>/
    const partes = ["RandomStudio", (perfilNombre || "Perfil") + " - .Terminados", path.basename(c.resultado.mp4).replace(/\.(mp4|mov)$/i, "")];
    const hechos = [];
    for (let i = 0; i < archivos.length; i++) {
      hechos.push(await drive.subir(token, archivos[i], partes, fr => { try { sender.send("brutos-progreso", { id, fraccion: (i + fr) / archivos.length }); } catch (x) {} }));
    }
    // se apunta en su carpeta (releyendo: el clon pudo escribir mientras subía)
    const est2 = { ...estadoVacio(), ...leerJson(f, {}) };
    const c2 = est2.carpetas.find(x => x.id === id);
    if (c2) { c2.drive = { fecha: new Date().toISOString(), carpeta: "https://drive.google.com/drive/folders/" + hechos[0].carpeta, ver: hechos[0].ver, verificado: hechos.every(h => h.verificado), mp4: c.resultado.mp4 }; escribirJson(f, est2); }
    // y en la lista de Terminados queda como subido (no se vuelve a subir)
    try { const base = (carpetas.carpetasDe() || {}).listos, rel = base && path.relative(base, c.resultado.mp4);
      if (rel && !rel.startsWith("..")) { const reg = leerJson(terminadosRegistro(), {}) || {}; reg[rel] = { fecha: new Date().toISOString(), tam: fs.statSync(c.resultado.mp4).size, carpeta: "https://drive.google.com/drive/folders/" + hechos[0].carpeta, ver: hechos[0].ver }; escribirJson(terminadosRegistro(), reg); } } catch (x) {}
    return { ok: true, drive: c2 && c2.drive };
  } catch (x) { return { error: x.message || String(x) }; }
});

/* (5/11, él: "un apartado que detecte los vídeos exportados en el perfil de Carental, para poder subirlos al Drive más
 * fácilmente… en mi Drive, dentro de RandomStudio, una carpeta «Carental - .Terminados» y ahí todos los exportados con
 * sus carpetas y sus miniaturas; la carpeta, simplemente con el nombre del vídeo").
 * Los TERMINADOS son los vídeos de la carpeta de salida del perfil (Configuración → Carpetas → «Shorts listos», p. ej.
 * Vídeos RDR\Editados\Carental), sueltos o en su carpeta con su «… - Miniatura.jpg». Se suben a
 * RandomStudio/<perfil> - .Terminados/<nombre del vídeo>/ y se apunta cuál está subido (si cambia, vuelve a «sin subir»). */
const terminadosRegistro = () => path.join(carpetas.dirDatos(), "terminados_drive.json");
async function terminadosLista() {
  const base = (carpetas.carpetasDe() || {}).listos;
  if (!base || !fs.existsSync(base)) return { base, lista: [] };
  const reg = leerJson(terminadosRegistro(), {}) || {};
  const lista = [];
  const ver = (d, nivel) => {
    let ns = []; try { ns = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const n of ns) {
      if (n.name.startsWith("_") || n.name.startsWith(".")) continue;
      const x = path.join(d, n.name);
      if (n.isDirectory()) { if (nivel < 2) ver(x, nivel + 1); continue; }
      if (!/\.(mp4|mov)$/i.test(n.name) || /_proxy|\.tmp\.|\.exportando\./i.test(n.name)) continue;
      const st = fs.statSync(x), nombre = n.name.replace(/\.(mp4|mov)$/i, "");
      const mini = (() => { try { return fs.readdirSync(d).filter(f => /miniatura\.(jpe?g|png)$/i.test(f)).sort((a, b) => (b.startsWith(nombre) ? 1 : 0) - (a.startsWith(nombre) ? 1 : 0)).map(f => path.join(d, f))[0] || null; } catch (e) { return null; } })();
      const rel = path.relative(base, x), r = reg[rel];
      lista.push({ id: rel, nombre, video: x, miniatura: mini && path.dirname(mini) === d && (mini.includes(nombre) || nivel > 0) ? mini : null, tam: st.size, fecha: st.mtimeMs,
        drive: r && r.tam === st.size ? r : null });
    }
  };
  ver(base, 0);
  lista.sort((a, b) => b.fecha - a.fecha);
  // (16-12) la duración de los de los últimos 30 días (para casarlos en el calendario con lo programado en YouTube);
  // ffprobe una vez por archivo (se guarda por ruta+tamaño+fecha)
  const cacheF = path.join(carpetas.dirDatos(), "terminados_duracion.json");
  const cache = leerJson(cacheF, {}) || {};
  let cambio = false;
  for (const t of lista) {
    if (t.fecha < Date.now() - 30 * 86400000) continue;
    const k = t.video + "|" + t.tam + "|" + Math.round(t.fecha);
    if (cache[k] == null) {
      // (22-12) sin bloquear la app y apuntando también el que falla (0): un vídeo roto o a medio exportar se volvía a mirar cada minuto
      // en cada negocio, con todo el Studio parado mientras
      const r = await require("./hijos.cjs").correr("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", t.video], { tope: 20000 });
      const d = parseFloat(String(r.out || "").trim());
      cache[k] = d > 0 ? Math.round(d * 10) / 10 : 0; cambio = true;
    }
    if (cache[k]) t.dur = cache[k];
  }
  if (cambio) try { escribirJson(cacheF, cache); } catch (e) {}
  return { base, lista };
}
ipcMain.handle("terminados-lista", async () => { try { return { ok: true, ...(await terminadosLista()) }; } catch (x) { return { error: x.message }; } });
// (30-11) destino = { id, nombre }: la carpeta de Drive que él eligió para los terminados. Él: «que cada vídeo se suba con
// su carpeta, y dentro de esa carpeta el vídeo y la miniatura» → <destino>/<nombre del vídeo>/. Sin destino, como siempre,
// a RandomStudio/<perfil> - .Terminados/<vídeo>/
const sinPerfil = (nombre, perfilNombre) => { const pre = (perfilNombre || "") + " - "; return perfilNombre && nombre.toLowerCase().startsWith(pre.toLowerCase()) ? nombre.slice(pre.length).trim() : nombre; };
const normal = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\.[a-z0-9]{2,4}$/, "").replace(/[^a-z0-9]+/g, " ").trim();
// (30-11) el mismo vídeo nunca se sube dos veces a la vez (botón, «Subir los nuevos» y la subida de fondo podían cruzarse)
const subiendoTerminados = new Map();
ipcMain.handle("terminados-subir", (e, id, ...resto) => {
  const k = carpetas.perfilActivo() + "|" + id;   // (22-12) por perfil: dos negocios con un vídeo del mismo nombre se tomaban por el mismo
  if (subiendoTerminados.has(k)) return subiendoTerminados.get(k);
  const p = subirTerminado(e, id, ...resto).finally(() => subiendoTerminados.delete(k));
  subiendoTerminados.set(k, p);
  return p;
});
async function subirTerminado(e, id, token, perfilNombre, destino) {
  const sender = e.sender;
  try {
    const { lista } = await terminadosLista();
    const t = lista.find(x => x.id === id);
    if (!t) return { error: "Ese vídeo ya no está" };
    const archivos = [t.video, t.miniatura].filter(Boolean);
    // (la carpeta, solo con el nombre del vídeo: sin el «Carental - » de delante si lo tiene)
    const limpio = sinPerfil(t.nombre, perfilNombre);
    const partes = destino && /^[\w-]{10,}$/.test(String(destino.id || "")) ? [{ id: destino.id }, limpio || t.nombre]
      : ["RandomStudio", (perfilNombre || "Perfil") + " - .Terminados", limpio || t.nombre];
    const hechos = [];
    for (let i = 0; i < archivos.length; i++)
      hechos.push(await drive.subir(token, archivos[i], partes, fr => { try { sender.send("terminados-progreso", { id, fraccion: (i + fr) / archivos.length }); } catch (x) {} }));
    const reg = leerJson(terminadosRegistro(), {}) || {};
    reg[id] = { fecha: new Date().toISOString(), tam: t.tam, carpeta: "https://drive.google.com/drive/folders/" + hechos[0].carpeta, ver: hechos[0].ver, verificado: hechos.every(h => h.verificado), destino: destino ? String(destino.nombre || "") : null };
    escribirJson(terminadosRegistro(), reg);
    return { ok: true, drive: reg[id] };
  } catch (x) {
    try { sender.send("terminados-progreso", { id, fraccion: -1, error: x.message || String(x) }); } catch (y) {}   // (30-11) la barra se quita
    return { error: x.message || String(x) };
  }
}
/* (30-11, él: «que detecte si ya hay archivos con esos nombres subidos y los dé por subidos… y si no está subido, que pueda
 * subir los que no están»). Mira la carpeta de Drive elegida:
 *  - un vídeo está subido si hay dentro una carpeta con su nombre o un archivo que se llame como él (también dentro de las
 *    subcarpetas). Se apunta como subido (no se vuelve a subir).
 *  - lo que la 4.17.0 dejó suelto en la carpeta (el vídeo o la miniatura sin su carpeta): se mete en su carpeta; si su carpeta
 *    ya lo tenía, el suelto es un repetido y va a la papelera de Drive (se recupera durante 30 días). */
ipcMain.handle("terminados-detectar", async (e, token, perfilNombre, destino) => {
  try {
    if (!destino || !/^[\w-]{10,}$/.test(String(destino.id || ""))) return { error: "Elige primero la carpeta de Drive" };
    const { lista } = await terminadosLista();
    const reg = leerJson(terminadosRegistro(), {}) || {};
    const raiz = await drive.hijos(token, destino.id);
    const carpetas = raiz.filter(f => f.carpeta), sueltos = raiz.filter(f => !f.carpeta);
    const dentro = new Map();                 // id de carpeta -> sus archivos
    for (const c of carpetas) dentro.set(c.id, await drive.hijos(token, c.id));
    let detectados = 0, ordenados = 0, repetidos = 0;
    for (const t of lista) {
      const limpio = sinPerfil(t.nombre, perfilNombre);
      const nombresCarpeta = new Set([normal(limpio), normal(t.nombre), normal(path.basename(path.dirname(t.video)))]);
      // (la miniatura solo si su nombre lleva el del vídeo: una «miniatura.jpg» suelta podría ser de otro)
      const archivos = [path.basename(t.video), ...(t.miniatura && normal(path.basename(t.miniatura)).includes(normal(t.nombre)) ? [path.basename(t.miniatura)] : [])];
      let suya = carpetas.find(c => nombresCarpeta.has(normal(c.name)));
      // los sueltos de este vídeo: a su carpeta (o a la papelera si su carpeta ya los tiene)
      for (const f of sueltos.filter(f => archivos.includes(f.name) && !f.hecho)) {
        f.hecho = true;
        if (!suya) { const cid = await drive.crearCarpeta(token, limpio || t.nombre, destino.id); suya = { id: cid, name: limpio || t.nombre, carpeta: true }; carpetas.push(suya); dentro.set(cid, []); }
        const ya = (dentro.get(suya.id) || []).some(x => x.name === f.name);
        if (ya) { await drive.papelera(token, f.id); repetidos++; }
        else { await drive.mover(token, f.id, suya.id, destino.id); dentro.get(suya.id).push(f); ordenados++; }
      }
      // (13-12, 4.114.0, él: «no permite subir al Drive los vídeos») antes bastaba con que hubiera una carpeta o un archivo
      // con su NOMBRE: un vídeo retocado y vuelto a exportar, o uno nuevo que se llama como otro viejo («Black Friday»), se
      // daba por subido y no llegaba nunca. Ahora solo si en Drive está ESE archivo con el MISMO tamaño.
      const igual = (x) => x.name === path.basename(t.video) && Number(x.size) === Number(t.tam);
      const enAlguna = [...dentro.values()].some(fs => fs.some(igual)) || sueltos.some(igual);
      if (reg[t.id] && reg[t.id].detectado && !enAlguna) { delete reg[t.id]; continue; }   // (lo que se dio por subido solo por el nombre)
      if (enAlguna && !(reg[t.id] && reg[t.id].tam === t.tam)) {
        reg[t.id] = { fecha: new Date().toISOString(), tam: t.tam, carpeta: "https://drive.google.com/drive/folders/" + (suya ? suya.id : destino.id), detectado: true, destino: String(destino.nombre || "") };
        detectados++;
      }
    }
    escribirJson(terminadosRegistro(), reg);
    return { ok: true, detectados, ordenados, repetidos };
  } catch (x) { return { error: x.message || String(x) }; }
});
/* (13-12, 4.114.0, él: «no sé qué vídeos están hechos y cuáles faltan… qué está subido y qué falta por subir») LOS VÍDEOS
 * MONTADOS DE UN NEGOCIO, EN DRIVE. Cada carpeta de montaje montada lleva su vídeo a Drive (src/montajes_drive.js):
 *  - sin revisar, a «RandomStudio/<negocio> - .Por revisar/<carpeta>/» (para verlo y revisarlo desde el móvil);
 *  - con «Revisado», se MUEVE (sin volver a subir) a la carpeta de los terminados que eligió: «<salida>/<carpeta>/». Eso es «Subido».
 * accion:
 *  - "subir" { video (id de terminados-lista), partes, anterior? {id, mini, carpeta} } → { id, mini, carpeta, tam, mtime }
 *  - "buscar" { destino, nombres[], archivo, tam } → el que ya estaba en los terminados (subido antes de la 4.114.0) o null
 *  - "mover" { de {id, mini, carpeta}, partes } → { carpeta } */
ipcMain.handle("montajes-drive", async (e, accion, token, o) => {
  try {
    o = o || {};
    if (accion === "subir") {
      const t = (await terminadosLista()).lista.find(x => x.id === o.video);
      if (!t) return { error: "Ese vídeo ya no está en este equipo" };
      const v = await drive.subir(token, t.video, o.partes);
      const m = t.miniatura ? await drive.subir(token, t.miniatura, o.partes).catch(() => null) : null;
      const a = o.anterior;
      if (a && a.carpeta && a.carpeta !== v.carpeta) {        // la copia de antes estaba en otra carpeta (la de revisar): a la papelera
        for (const id of [a.id, a.mini]) if (id && /^[\w-]{10,}$/.test(id)) await drive.papelera(token, id).catch(() => {});
        try { if (!(await drive.hijos(token, a.carpeta)).length) await drive.papelera(token, a.carpeta); } catch (x) {}
      }
      return { ok: true, id: v.id, mini: m ? m.id : null, carpeta: v.carpeta, tam: t.tam, mtime: t.fecha, archivo: path.basename(t.video) };
    }
    if (accion === "buscar") {
      // (13-12) es «el suyo» si, en una carpeta con su nombre, está su archivo con el MISMO tamaño que el de este equipo o, sin
      // tenerlo aquí (lo montó el portátil y está apagado), subido DESPUÉS de su montaje (o.desde). Así el «Black Friday» del
      // 29-11 no cuenta como «Coches Black Friday» (montado el 6-12), que exporta un «Black Friday.mp4».
      if (!/^[\w-]{10,}$/.test(String(o.destino || ""))) return { ok: true, video: null };
      const quiero = new Set((o.nombres || []).map(normal).filter(Boolean));
      const desde = Number(o.desde) || 0;
      let mejor = null;
      for (const c of (await drive.hijos(token, o.destino)).filter(f => f.carpeta && quiero.has(normal(f.name)))) {
        const fs2 = await drive.hijos(token, c.id);
        for (const v of fs2.filter(x => !x.carpeta && x.name === o.archivo)) {
          const igual = o.tam != null && Number(v.size) === Number(o.tam), despues = desde > 0 && Date.parse(v.modifiedTime || 0) >= desde - 60000;
          if (!igual && !despues) continue;
          const m = fs2.find(x => !x.carpeta && /\.(jpe?g|png)$/i.test(x.name));
          const cand = { id: v.id, mini: m ? m.id : null, carpeta: c.id, tam: Number(v.size) || null, modificado: v.modifiedTime || null, igual };
          if (!mejor || (igual && !mejor.igual) || (igual === mejor.igual && Date.parse(cand.modificado || 0) > Date.parse(mejor.modificado || 0))) mejor = cand;
        }
      }
      return { ok: true, video: mejor };
    }
    if (accion === "mover") {
      const de = o.de || {};
      const a = await drive.rutaCarpetas(token, o.partes);
      if (de.carpeta && de.carpeta !== a) {
        for (const id of [de.id, de.mini]) if (id && /^[\w-]{10,}$/.test(id)) await drive.mover(token, id, a, de.carpeta);
        try { if (!(await drive.hijos(token, de.carpeta)).length) await drive.papelera(token, de.carpeta); } catch (x) {}
      }
      return { ok: true, carpeta: a };
    }
    return { error: "acción desconocida" };
  } catch (x) { return { error: x.message || String(x) }; }
});
ipcMain.handle("terminados-carpeta", async (e, token, perfilNombre) => {
  try { return { ok: true, url: "https://drive.google.com/drive/folders/" + (await drive.rutaCarpetas(token, ["RandomStudio", (perfilNombre || "Perfil") + " - .Terminados"])) }; }
  catch (x) { return { error: x.message || String(x) }; }
});

// v3.40.2: la carpeta del perfil en Drive (RandomStudio/<perfil>), para abrirla y compartirla con los compañeros
ipcMain.handle("brutos-drive-carpeta", async (e, token, perfilNombre) => {
  try { return { ok: true, url: "https://drive.google.com/drive/folders/" + (await drive.rutaCarpetas(token, ["RandomStudio", perfilNombre || "Perfil"])) }; }
  catch (x) { return { error: x.message || String(x) }; }
});

/* 29-11 (ReachIt, Fase 2): antes de montar una carpeta de un negocio que trabaja desde Drive, se bajan SOLO sus clips a la
 * carpeta de brutos del perfil, con la misma ruta relativa (subcarpeta/archivo) con la que el clon los busca. Si ya está y
 * pesa lo mismo, no se vuelve a bajar. items: [{ id, rel, bytes }]. Progreso por «brutos-progreso» { id: "bajando", fraccion }. */
ipcMain.handle("brutos-drive-bajar", async (e, token, items) => {
  const sender = e.sender;
  const raiz = brutosDe(carpetas.carpetasDe());
  if (!raiz) return { error: "Este perfil no tiene carpeta de brutos (Configuración → Carpetas)" };
  const lista = (Array.isArray(items) ? items : []).filter(x => x && /^[\w-]{10,}$/.test(String(x.id)) && typeof x.rel === "string");
  const total = lista.reduce((a, x) => a + (Number(x.bytes) || 0), 0) || 1;
  let hecho = 0, bajados = 0;
  try {
    for (const it of lista) {
      const destino = path.resolve(raiz, it.rel);
      if (!destino.startsWith(path.resolve(raiz) + path.sep)) throw new Error("Ruta no válida: " + it.rel);
      try { if (fs.statSync(destino).size === Number(it.bytes)) { hecho += Number(it.bytes) || 0; continue; } } catch (x) {}
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      const r = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(it.id) + "?alt=media&supportsAllDrives=true", { headers: { Authorization: "Bearer " + token } });
      if (!r.ok || !r.body) throw new Error("Drive " + r.status + " al bajar " + it.rel);
      const tmp = destino + ".bajando";
      let ultimo = 0;
      await drive.aDisco(r, tmp, (n) => {
        hecho += n;
        if (Date.now() - ultimo > 250) { ultimo = Date.now(); try { sender.send("brutos-progreso", { id: "bajando", fraccion: Math.min(1, hecho / total), rel: it.rel }); } catch (x) {} }
      });
      fs.renameSync(tmp, destino);
      try { require("./cola.cjs").apuntarBajado(carpetas.perfilActivo(), destino); } catch (x) {}   // (4.23.1) se borra con el visto bueno
      bajados++;
    }
    try { sender.send("brutos-progreso", null); } catch (x) {}
    return { ok: true, bajados, total: lista.length };
  } catch (x) { try { sender.send("brutos-progreso", null); } catch (y) {} return { error: x.message || String(x) }; }
});

module.exports = { locales, exportado };
