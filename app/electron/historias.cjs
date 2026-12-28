/* RandomHistorias dentro de RandomStudio (v3.21): el mismo proceso de siempre (tools/cadena.py), pero visto y
 * lanzado desde aquí: estado de cada historia, progreso del render plano a plano con el tiempo que falta, y elegir
 * la miniatura entre las fotos de los planos. Los archivos se leen siempre del portátil (Ajustes → Carpetas).
 *
 * Se registra solo con require("./historias.cjs") desde main.cjs.
 */
const { app, ipcMain, nativeImage, shell, safeStorage } = require("electron");
const claude = require("./claude.cjs");   // v3.30: la IA del Studio (Claude Code)
const drive = require("./drive.cjs");     // v3.30: Google Drive como almacén (sin perder calidad)
const registro = require("./registro.cjs"); // 3-11: registro de todo lo que pasa (ver registro.cjs)
const kitc = require("./kitcompartido.cjs"); // 3-11: el kit compartido entre equipos al momento (ver kitcompartido.cjs)
require("./actualizar.cjs");
require("./almacen.cjs");                 // v3.34: almacenamiento: medir, archivar en Drive, recuperar y borrar               // v3.32: actualizar los demás equipos desde el portátil
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

// v3.26: el proyecto y la carpeta de entregas salen de Ajustes → Carpetas del perfil (carpetas.cjs)
const carpetas = () => require("./carpetas.cjs").carpetasHistorias();
const raiz = () => process.env.RANDOMHISTORIAS_DIR || carpetas().historias;
const histDir = () => path.join(raiz(), "historias");
const listasDir = () => carpetas().entregas;
const PASOS = ["sincronizar", "revisar", "fotos", "mezclar", "subtitulos", "animatic", "render", "montar", "miniatura", "entregar"];

/* (28-12, 4.193.1) la lista de historias leía 330 veces los mismos estudio.json en cada vuelta (6 por historia, unas 7 vueltas por
 * minuto): 0,6 s de disco y tirones de 150-340 ms. El texto de los archivos pequeños se recuerda mientras no cambien su tamaño ni
 * su fecha. Uno tocado hace menos de 2 s se lee siempre (dos guardados en el mismo instante pueden dejar la misma fecha). */
const _textos = new Map();             // ruta -> { k, t }
const leer = (p, def) => {
  try {
    const st = fs.statSync(p), k = st.size + ":" + st.mtimeMs, ya = _textos.get(p);
    if (ya && ya.k === k) return ya.t;
    const t = fs.readFileSync(p, "utf-8");
    if (st.size < 262144 && Date.now() - st.mtimeMs > 2000) { if (_textos.size > 1500) _textos.clear(); _textos.set(p, { k, t }); }
    else _textos.delete(p);
    return t;
  } catch (e) { return def; }
};
const leerJson = (p, def) => { try { return JSON.parse(leer(p, "").replace(/^\uFEFF/, "")); } catch (e) { return def; } };
const existe = (p) => { try { return fs.existsSync(p); } catch (e) { return false; } };
// (7-12) las historias pasan de la 99: el número es lo que va antes del primer «_» (2 o 3 cifras), no los 2 primeros
// caracteres. Con «100_crecer», slice(0, 2) daba «10» (el guion y el vídeo de la historia 10) y el id ni se aceptaba.
const numDe = (id) => (String(id || "").match(/^\d+/) || [""])[0];
const restoDe = (id) => String(id || "").replace(/^\d+/, "");
const porNumero = (a, b) => (parseInt(a, 10) - parseInt(b, 10)) || (a < b ? -1 : a > b ? 1 : 0);

function carpetaDe(id) {
  if (!/^\d{2,3}_[\w-]+$/.test(String(id))) throw new Error("historia no válida");
  const c = path.join(histDir(), id);
  if (!existe(c)) throw new Error("no existe la historia " + id);
  return c;
}

// el nombre con el que se entrega (como tools/cadena.py: un solo «!» al final)
function titulo(c) {
  return leer(path.join(c, "titulo.txt"), "").trim();
}
function tituloArchivo(t) { return t.replace(/!+$/, "!"); }
/* (5-11) la carpeta de un Short entregado: en las entregas o, si ya está en una recopilación, en .Recopilaciones/NN/ */
function dirEntrega(t) {
  const n = tituloArchivo(String(t || "")), d = path.join(listasDir(), n);
  if (existe(d)) return d;
  try { for (const nn of fs.readdirSync(path.join(listasDir(), ".Recopilaciones"))) { const q = path.join(listasDir(), ".Recopilaciones", nn, n); if (n && existe(q)) return q; } } catch (e) {}
  return d;
}

/* (22-12, 4.182.0) ¿ESTÁ ACABADA? Todas las pruebas, en progreso_historias.cjs. La lista compartida la deja aquí la ventana cada vez que
 * la lee (terminadas-conocidas) y se guarda en el equipo, así vale también sin conexión. Vista una vez, queda apuntada en estudio.json. */
const progreso = require("./progreso_historias.cjs");
const conocidasArchivo = () => path.join(app.getPath("userData"), "terminadas_conocidas.json");
let _conocidas = null;
const conocidas = () => _conocidas || (_conocidas = progreso.indice(leerJson(conocidasArchivo(), [])));
const msArchivo = (f) => { try { return fs.statSync(f).mtimeMs; } catch (e) { return 0; } };
function acabada(id, c) {
  const est = leerJson(path.join(c, "estudio.json"), {}), t = titulo(c), n = numDe(id);
  const entregaMs = t ? msArchivo(path.join(dirEntrega(t), tituloArchivo(t) + ".mp4")) : 0;
  const finalMs = (() => { const f = path.join(c, `historia${n}_final.mp4`); try { const s = fs.statSync(f); return s.size > 200000 ? s.mtimeMs : 0; } catch (e) { return 0; } })();
  const porque = progreso.acabada({ id, titulo: t, creado: est.creado, apuntada: !!est.entregada, entregaMs, drive: !!est.drive, finalMs,
    cadenaEntrego: !!((leerJson(path.join(c, "cadena_estado.json"), {}).entregar || {}).fin) }, conocidas());
  if (porque && !est.entregada) {
    try { escribirJson(path.join(c, "estudio.json"), { ...est, entregada: { fecha: new Date().toISOString(), por: porque } }); registro.anotar("historias", id + ": acabada (" + porque + "), apuntado para siempre"); } catch (e) {}
  }
  return { acabada: !!porque, aqui: !!entregaMs };
}
ipcMain.handle("terminadas-conocidas", async (e, filas) => {
  if (!Array.isArray(filas) || !filas.length) return { ok: false };
  const l = filas.slice(0, 5000).map(f => ({ historia_id: f && f.historia_id || null, nombre: String(f && f.nombre || "").slice(0, 160), fecha: f && f.fecha || null }));
  const txt = JSON.stringify(l);
  if (txt !== leer(conocidasArchivo(), "")) { fs.writeFileSync(conocidasArchivo(), txt); _conocidas = null; }
  return { ok: true };
});

/* (1-12, él: «va fatal, se queda pillado, las ventanas tardan en abrirse») el vigía de tirones apuntó 200 tirones en
 * 20 min: la lista y el detalle de las historias reducían CADA VEZ las miniaturas (PNG de 1080×1920) y las ~50 fotos de
 * planos (~30 ms cada una, todo seguido): 1,5-2 s con el proceso principal parado, cada pocos segundos. Ahora cada
 * miniatura reducida se guarda en memoria por ruta, tamaño de archivo y fecha: solo se rehace si el archivo cambia. */
const _miniCache = new Map();          // clave -> data URL (orden de uso: la más vieja sale primero)
const MAX_MINIS = 700;              // (~30 KB cada una: ~20 MB como mucho)
function miniDataUrl(p, ancho) {
  try {
    const st = fs.statSync(p);
    const k = p + "|" + ancho + "|" + st.size + "|" + Math.round(st.mtimeMs);
    const ya = _miniCache.get(k);
    if (ya !== undefined) { _miniCache.delete(k); _miniCache.set(k, ya); return ya; }
    const img = nativeImage.createFromPath(p);
    const url = img.isEmpty() ? null : img.resize({ width: ancho, quality: "good" }).toDataURL();
    _miniCache.set(k, url);
    if (_miniCache.size > MAX_MINIS) _miniCache.delete(_miniCache.keys().next().value);
    return url;
  } catch (e) { return null; }
}

function planos(c) {
  // planos.py: ("s01", "texto", "set"), ... (sin ejecutar Python: se lee con una expresión regular)
  const src = leer(path.join(c, "planos.py"), "");
  const out = [];
  const re = /\(\s*"(s\d+)"\s*,\s*"((?:[^"\\]|\\.)*)"\s*,\s*"([^"]*)"\s*\)/g;
  let m;
  while ((m = re.exec(src))) out.push({ id: m[1], texto: m[2], set: m[3] });
  return out;
}

function resumen(id) {
  const c = carpetaDe(id);
  const estado = leerJson(path.join(c, "cadena_estado.json"), {});
  // los pasos que se hicieron a mano (fuera de la cadena) cuentan como hechos si existe lo que crean
  const fecha = (p) => { try { return new Date(fs.statSync(p).mtimeMs).toISOString().slice(0, 16).replace("T", " "); } catch (e) { return null; } };
  const hechoA = { sincronizar: "duraciones.json", revisar: "eventos.json", fotos: path.join("planos_fotos", "s01.png") };
  for (const [p, f] of Object.entries(hechoA))
    if (!estado[p] && existe(path.join(c, f))) estado[p] = { fin: fecha(path.join(c, f)), aMano: true };
  const t = titulo(c);
  const entrega = dirEntrega(t);
  const hechos = PASOS.filter(p => estado[p]), fin = acabada(id, c);
  const mini = existe(path.join(c, "miniatura.png")) ? path.join(c, "miniatura.png") : null;
  return {
    // v3.37.5: mientras se escribe el guion aún no hay titulo.txt: se enseña el de la idea (solo para verlo; la entrega usa el real)
    id, titulo: t || (() => { try { return ((estudioDe(c).idea || {}).titulo || "").trim(); } catch (e) { return ""; } })(), provisional: !t, carpeta: c, pasos: PASOS.map(p => ({ paso: p, hecho: !!estado[p], fin: estado[p] && estado[p].fin, s: estado[p] && estado[p].s })),
    hechos: hechos.length, entregada: fin.acabada, entregaAqui: fin.aqui, carpetaEntrega: entrega,
    final: existe(path.join(c, `historia${numDe(id)}_final.mp4`)) ? path.join(c, `historia${numDe(id)}_final.mp4`) : null,
    miniatura: mini ? miniDataUrl(mini, 220) : null,
    nPlanos: planos(c).length,
    modificada: (() => { try { return fs.statSync(c).mtimeMs; } catch (e) { return 0; } })(),
  };
}

// ------------------------------------------------------------------ tarea en marcha (una a la vez)
let tarea = null;     // { proc, id, args, inicio, lineas[], paso, planos{hechos,total,quedan,eta}, sender }
/* v3.48 (3-11-2026, Manu: «que se tarde menos»): RENDER DE FONDO. El render solo usa Roblox Studio (~20-45 min) y Claude
 * está parado mientras: se pone en este segundo hueco y el principal queda libre para el guion y las voces de otra
 * historia. Lo que usa Studio (escena, animatic con sus pistas y otro render) espera a que acabe; montaje, guion, voces e
 * ideas no. El kit no se cambia con ninguno de los dos en marcha. Se apaga en Ajustes (solapar: false). */
let fondo = null;
let kitEsperando = false;      // (v3.49.1) hay kit de otro equipo sin instalar: Claude no repara hasta tenerlo (editaría archivos viejos)
const USAN_STUDIO = ["escena", "animatic", "render"];
/* v3.50 (4-11-2026, Manu: «escribir varias escenas a la vez para que se queden preparadas y se vayan haciendo en el Roblox
 * Studio cuando esté disponible»): TAREAS LIGERAS. Lo que hace Claude SIN Roblox Studio (guion, voces y escribir la escena)
 * va en su propio hueco, todas las que haya a la vez (una por historia, sin límite: Manu, «no pongas límite»); lo que usa
 * Studio (comprobar la escena, animatic, render) sigue por turnos en el hueco principal y en el de fondo, como antes. */
const LIGERAS = ["guion", "voces", "escribir"];
const ligeras = new Map();     // id → tarea
const todasTareas = () => [tarea, fondo, ...ligeras.values()].filter(Boolean);
const solapar = () => ajustes().solapar !== false;
const ocupado = () => !!(tarea || fondo);
// (30-11) el render de fondo NO arranca mientras la tarea principal usa Roblox Studio (escena, animatic, render o una
// recopilación): antes podían grabar dos procesos a la vez en el mismo Studio
const tareaUsaStudio = () => !!(tarea && (USAN_STUDIO.includes(tarea.etapa) || tarea.etapa === "recopilacion"));
const puedeFondo = () => solapar() && !fondo && !tareaUsaStudio();
const enMarcha = (id) => (tarea && tarea.id === id ? tarea : null) || (fondo && fondo.id === id ? fondo : null) || ligeras.get(id) || null;

function emitir(ev, t = tarea) {
  if (!t) return;
  const d = { ...ev, id: t.id, ...(t.ligera ? { ligera: true, etapa: ev.etapa || t.etapa } : {}) };
  try { if (t.sender && !t.sender.isDestroyed()) t.sender.send("historias-progreso", d); } catch (e) {}
}

function analizarLinea(l, t = tarea) {
  if (!t) return;
  t.actividad = Date.now();
  t.lineas.push(l);
  if (t.lineas.length > 400) t.lineas.shift();
  let m = l.match(/== PASO (\d+)\/(\d+): (\w+) ==/);
  if (m) { t.paso = { n: +m[1], de: +m[2], nombre: m[3], inicio: Date.now() }; t.render = null; emitir({ tipo: "paso", paso: t.paso }, t); return; }
  // render / fotos: "[s58] 107 fotogramas en 178.7s, ... — quedan 2 (~1 min) — texto"
  m = l.match(/\[(s\d+)\][^\n]*?quedan (\d+) \(~(\d+) min\)/);
  if (m) {
    const total = t.nPlanos || 0;
    t.render = { plano: m[1], quedan: +m[2], minutos: +m[3], total, hechos: total ? total - +m[2] : null, en: Date.now() };
    emitir({ tipo: "plano", render: t.render }, t);
    return;
  }
  m = l.match(/ok en ([\d.]+) s/);
  if (m) { emitir({ tipo: "pasoOk", segundos: +m[1], paso: t.paso }, t); return; }
  emitir({ tipo: "linea", linea: l }, t);
}

/* v3.45.6 REPARAR EL RENDER: si el render falla porque un plano no se puede montar (un error de Python: un módulo del kit
 * rescatado sin sus últimos cambios, una función que falta…), Claude lo arregla en este equipo sin cambiar la escena y el
 * render se repite (solo los planos que faltan). Como mucho 2 veces por historia. Igual en el portátil y en el ordenador. */
function erroresDelRender(log) {
  const ls = log.split(/\r?\n/), grupos = new Map();
  for (let i = 0; i < ls.length; i++) {
    const m = ls[i].match(/^\s*\[(s\d+)\] ERROR/);
    if (!m) continue;
    const bloque = [ls[i]];
    for (let j = i + 1; j < ls.length && j < i + 40 && !/^\s*\[s\d+\]/.test(ls[j]); j++) bloque.push(ls[j]);
    const ultima = bloque.filter(x => x.trim()).pop() || "";
    const g = grupos.get(ultima) || { planos: [], bloque: bloque.join("\n") };
    g.planos.push(m[1]); grupos.set(ultima, g);
  }
  if (!grupos.size) return ls.slice(-45).join("\n");          // (falló antes de ningún plano: p. ej. un import)
  return [...grupos.values()].slice(0, 8).map(g => "Planos " + g.planos.join(", ") + ":\n" + g.bloque).join("\n\n").slice(0, 9000);
}
/* v3.49 (3-11-2026, Manu: «que los fallos se reporten automáticamente y tú los soluciones»): REPARACIÓN AUTOMÁTICA de
 * cualquier etapa de la cadena (animatic, render y montaje; antes solo el render) cuando falla por un error de CÓDIGO.
 * Claude busca la causa de raíz (en la historia o en el kit, para que no le pase a ninguna otra), lo arregla con el cambio
 * mínimo, lo comprueba (pruebas_kit + el paso que falló) y deja un informe en estudio/_reparaciones; la etapa se repite
 * sola. Como mucho 2 veces por historia y etapa (vuelve a 0 cuando sale bien). No salta con lo que no es código: el
 * límite de Claude, Roblox Studio sin abrir o una cancelación. */
const ETAPAS_REPARABLES = ["animatic", "render", "montaje"];
function logDelFallo(t, c) {
  const m = (t.lineas || []).join("\n").match(/log completo: (.+\.log)/);
  const paso = (t.paso && t.paso.nombre) || "";
  const f = m ? m[1].trim() : path.join(c, "cadena_log", paso + ".log");
  return { paso, log: leer(f, "") || (t.lineas || []).slice(-60).join("\n") };
}
function repararEtapa(t, id) {
  try {
    if (!t || !ETAPAS_REPARABLES.includes(t.etapa)) return false;
    if (tarea && tarea !== t) return false;            // con otra tarea delante (render de fondo): falla y se reintenta
    if (kitEsperando) { registro.anotar("historias", "no se repara " + t.etapa + " de " + id + " todavía: primero hay que instalar el kit nuevo (se reintenta)"); return false; }
    const c = carpetaDe(id);
    const { paso, log } = logDelFallo(t, c);
    const texto = log + "\n" + (t.lineas || []).slice(-20).join("\n");
    if (!/Traceback|Error|No such file|can't open file|no se cre[óo]/i.test(texto)) return false;
    if (/Roblox Studio no est[áa] listo|session limit|5-hour limit|usage limit/i.test(texto)) return false;
    const est = estudioDe(c);
    const clave = "reparaciones_" + t.etapa;
    if ((est[clave] || 0) >= 2) { registro.anotar("historias", "FALLO sin reparar (ya van 2 intentos) en " + t.etapa + " de " + id, { paso }); return false; }
    est[clave] = (est[clave] || 0) + 1; guardarEstudio(c, est);
    const rel = path.relative(raiz(), c).replace(/\\/g, "/");
    const sello = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
    const informe = `estudio/_reparaciones/${sello}_${id}_${t.etapa}.md`;
    const comprobar = esSerie(c) ? `cd ${path.relative(raiz(), serie.dirCap(raiz(), serie.capDe(est.idea))).replace(/\\/g, "/")} && python -X utf8 planos.py` : t.etapa === "render"
      ? `cd ${rel} && python rodar.py fotos <los planos que fallaban, separados por comas> (NO ruedes el vídeo final)`
      : `python tools/cadena.py ${rel} --solo ${paso || (t.etapa === "animatic" ? "animatic" : "montar")}`;
    const errores = t.etapa === "render" && !esSerie(c) ? erroresDelRender(log) : log.split(/\r?\n/).slice(-70).join("\n");
    const prompt = instrucciones("reglas") + `\n\n---\nREPARAR UN FALLO de la historia ${rel}: la etapa «${t.etapa}» (paso «${paso || "?"}») ha fallado por un
error de código. Intento ${est[clave]} de 2. Lo que ya está aprobado (guion, voces, escena) NO se cambia.

QUÉ HACER
1. Lee el error de abajo y busca la CAUSA DE RAÍZ: el código que falla (de la historia o del kit: tools/, tools/roblox/,
   roblox/pueblo/). Si es un fallo del kit, arréglalo en el kit, para que no le pase a ninguna otra historia.
2. Arréglalo con el cambio MÍNIMO. No cambies encuadres, personajes, textos ni la historia. Nunca borres archivos.
3. Comprueba: python tools/pruebas_kit.py ${numDe(id)}   y   ${comprobar}
   Repite hasta que no salga ningún error.
4. Escribe el informe en ${informe}: qué falló, la causa, el arreglo y los archivos que has tocado (corto y claro, en
   español, para Manu).
5. No relances la etapa entera: en cuanto termines, RandomStudio la repite sola.

ERROR (de la etapa ${t.etapa}):
${errores}
`;
    if (tarea === t) tarea = null;
    if (fondo === t) fondo = null;
    try {
      emitir2(t, { tipo: "linea", linea: "🔧 Fallo de código en " + t.etapa + ": Claude lo arregla y se repite" });
      registro.anotar("historias", "REPARAR " + t.etapa + " de " + id + " (intento " + est[clave] + " de 2): Claude busca la causa y lo arregla", { paso, error: errores.split("\n").filter(Boolean).slice(-2).join(" | ").slice(0, 300), informe });
      lanzarAgente(t.sender, id, t.etapa, prompt, (ok, snd) => {
        registro.anotar("historias", (ok ? "reparado " : "NO se pudo reparar ") + t.etapa + " de " + id + (ok ? ": se repite la etapa" : ""), { informe });
        if (ok) { try { lanzar(snd, id, t.args, t.etapa, t.alTerminar); } catch (e) {} } else if (t.alTerminar) t.alTerminar(false, snd);
      });
      return true;
    } catch (e) { return false; }
  } catch (e) { return false; }
}
// (emitir de una tarea que ya no es la actual)
function emitir2(t, ev) { try { if (t.sender && !t.sender.isDestroyed()) t.sender.send("historias-progreso", { ...ev, id: t.id }); } catch (e) {} }

function lanzar(sender, id, args, etapa, alTerminar) {
  const deFondo = etapa === "render" && puedeFondo() && !(tarea && tarea.id === id);
  if (tarea && !deFondo) throw new Error("Ya hay una tarea en marcha (" + tarea.id + ")");
  if (fondo && (USAN_STUDIO.includes(etapa) || fondo.id === id)) throw new Error("Roblox Studio está grabando " + fondo.id);
  const c = carpetaDe(id);
  const orden = esSerie(c) ? ["-X", "utf8", path.join(raiz(), "tools", "serie", "etapa.py"), path.relative(raiz(), c), etapa || ""] : [path.join(raiz(), "tools", "cadena.py"), path.relative(raiz(), c), ...args];
  const proc = spawn("python", orden, {
    cwd: raiz(), env: { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONUNBUFFERED: "1", RH_ENTREGAS: listasDir() }, windowsHide: true,
  });
  const t = { proc, id, args, tipo: "cadena", etapa: etapa || null, inicio: Date.now(), lineas: [], paso: null, render: null, sender, nPlanos: planos(c).length, alTerminar, fondo: deFondo };
  if (deFondo) fondo = t; else tarea = t;
  registro.anotar("historias", "empieza " + (etapa || "cadena") + " de " + id + (deFondo ? " (de fondo: el equipo sigue con guiones y voces)" : ""), { args: argsSeguros(args) });
  let resto = "";
  const trozo = (b) => {
    resto += b.toString("utf-8");
    const partes = resto.split(/\r?\n/);
    resto = partes.pop();
    partes.forEach(p => p.trim() && analizarLinea(p.trimEnd(), t));
  };
  proc.stdout.on("data", trozo);
  proc.stderr.on("data", trozo);
  // (30-11) si el proceso ni arranca (ENOENT…), «close» puede no llegar y el hueco quedaba ocupado para siempre
  let cerrado = false;
  const alCerrar = (code) => {
    if (cerrado) return; cerrado = true;
    if (resto.trim()) analizarLinea(resto.trim(), t);
    const mins = t ? Math.round((Date.now() - t.inicio) / 6000) / 10 : 0;
    registro.anotar("historias", (code === 0 ? "termina " : (t && t.cancelada ? "cancelada " : "FALLA ")) + (t && t.etapa || "cadena") + " de " + id + " (" + mins + " min)" + (code !== 0 && t ? ": " + t.lineas.slice(-3).join(" | ").slice(0, 400) : ""), { codigo: code });
    // (3-11) un render que termina bien deja a cero el contador de reparaciones: así una historia reparada hace meses
    // puede volver a repararse si hace falta
    if (code === 0 && t && t.etapa) { try { const c2 = carpetaDe(id), e2 = estudioDe(c2), k = "reparaciones_" + t.etapa; if (e2[k] || e2.reparaciones) { delete e2[k]; delete e2.reparaciones; guardarEstudio(c2, e2); } } catch (e) {} }
    if (code !== 0 && t && !t.cancelada && repararEtapa(t, id)) return;
    // v3.45.2: el final de la salida va en el informe, así «Equipos» dice POR QUÉ falló (el render del ordenador fallaba sin texto)
    const informe = code === 0 || !t ? "" : t.lineas.slice(-30).join("\n").slice(-1500);
    emitir({ tipo: "fin", ok: code === 0, codigo: code, etapa: t && t.etapa, cancelada: !!(t && t.cancelada), ...(informe ? { informe } : {}) }, t);
    if (tarea === t) tarea = null;
    if (fondo === t) fondo = null;
    trasEtapa(t, id, code === 0, t && t.etapa);
  };
  proc.on("close", alCerrar);
  proc.on("error", (e) => { t.lineas.push("!! No se pudo lanzar: " + e.message); setTimeout(() => alCerrar(-1), 2000); });
  return { ok: true };
}

const OK_ARGS = new Set(["--desde", "--solo", "--hasta", "--sin-parar"]);
function argsSeguros(a) {
  const out = [];
  for (let i = 0; i < (a || []).length; i++) {
    const x = String(a[i]);
    if (!OK_ARGS.has(x)) throw new Error("argumento no permitido: " + x);
    out.push(x);
    if (x !== "--sin-parar") {
      const p = String(a[++i] || "");
      if (!PASOS.includes(p)) throw new Error("paso no válido: " + p);
      out.push(p);
    }
  }
  return out;
}

// ------------------------------------------------------------------ llamadas
// v3.43.3: cuándo cambió lo que se ve desde fuera (voz y animatic): si es más nuevo que la copia de Drive, se vuelve a subir
const revMs = (c) => {
  const ms = (f) => { try { return Math.round(fs.statSync(f).mtimeMs); } catch (e) { return 0; } };
  return { voces: ms(path.join(c, "audio", "mezcla.wav")), animatic: ms(path.join(c, "animatic.mp4")) };
};
// 29/11 (vigía de tirones: tardaba 1,7 s y congelaba TODA la app mientras leía cada historia): la lista se lee
// cediendo el turno entre historia e historia (las demás peticiones no esperan) y dos peticiones a la vez comparten
// la misma lectura en vez de hacerla dos veces.
let _listaEnCurso = null;
const ceder = () => new Promise(r => setImmediate(r));
async function leerLista() {
  if (!existe(histDir())) return { ok: false, error: "No encuentro " + histDir() + " (Ajustes → Carpetas)" };
  const ids = fs.readdirSync(histDir()).filter(n => /^\d{2,3}_[\w-]+$/.test(n)).sort(porNumero).reverse();
  const historias = [];
  for (const id of ids) {
    try {
      const est = estudioDe(carpetaDe(id));
      historias.push({ ...resumen(id), etapas: etapasDe(id).map(x => ({ id: x.id, estado: x.estado })), legado: !est.creado, ...(serie.esIdea(est.idea) ? { serie: serie.capDe(est.idea), minis: serie.MINIS(carpetaDe(id)).length } : {}),
        drive: est.drive || null, driveRevision: est.driveRevision || {}, revMs: revMs(carpetaDe(id)) });
    } catch (e) { historias.push({ id, error: e.message }); }
    await ceder();
  }
  return { ok: true, raiz: raiz(), historias };
}
ipcMain.handle("historias-lista", () => {
  if (!_listaEnCurso) _listaEnCurso = leerLista().finally(() => { _listaEnCurso = null; });
  return _listaEnCurso;
});

ipcMain.handle("historias-detalle", async (e, id) => {
  const c = carpetaDe(id);
  const fotos = path.join(c, "planos_fotos");
  // (1-12) cediendo el turno cada pocas fotos: la primera vez que se abre una historia ya no congela la app 2 s
  const ps = [];
  for (const [i, p] of planos(c).entries()) {
    const f = path.join(fotos, p.id + ".png");
    ps.push({ ...p, foto: existe(f) ? miniDataUrl(f, 150) : null });
    if (i % 4 === 3) await ceder();
  }
  return { ok: true, ...resumen(id), planos: ps };
});

ipcMain.handle("historias-tarea", async (e, id, args) => lanzar(e.sender, id, argsSeguros(args)));

ipcMain.handle("historias-tarea-estado", async (e) => {
  const f = fondo ? { id: fondo.id, etapa: fondo.etapa, inicio: fondo.inicio, paso: fondo.paso, render: fondo.render, lineas: fondo.lineas.slice(-20) } : null;
  if (fondo && (!fondo.sender || fondo.sender.isDestroyed())) fondo.sender = e.sender;
  const lg = [...ligeras.values()].map(t => ({ id: t.id, etapa: t.etapa, inicio: t.inicio, accion: t.accion }));
  for (const t of ligeras.values()) if (!t.sender || t.sender.isDestroyed()) t.sender = e.sender;
  if (!tarea && empaquetando) return { activa: true, id: empaquetando, tipo: "relevo", etapa: "copia de relevo", inicio: Date.now(), accion: "Guardando la copia de relevo", acciones: [], lineas: [], fondo: f, ligeras: lg };
  if (!tarea) return { activa: false, fondo: f, ligeras: lg };
  if (!tarea.sender || tarea.sender.isDestroyed()) tarea.sender = e.sender;   // (v3.41.9) sin robarle el progreso a la ventana principal
  return { activa: true, id: tarea.id, args: tarea.args, tipo: tarea.tipo, etapa: tarea.etapa, inicio: tarea.inicio, paso: tarea.paso,
    render: tarea.render, accion: tarea.accion, acciones: (tarea.acciones || []).slice(-30), lineas: tarea.lineas.slice(-60), fondo: f, ligeras: lg };
});

// (27-12) al parar un capítulo de «SIN GUION», también lo que Claude dejó corriendo suelto (ver barrer en serie.cjs)
const barrerSerie = (t, sincrono) => { try { if (!t || t.tipo !== "agente" || !esSerie(carpetaDe(t.id))) return; if (sincrono) serie.barrer(t.inicio, true); else setTimeout(() => serie.barrer(t.inicio).then(n => { if (n) registro.anotar("historias", "cerrados " + n + " programas que seguían sueltos de " + t.etapa + " de " + t.id); }), 1500); } catch (e) {} };
ipcMain.handle("historias-cancelar", async (e, soloId) => {
  // soloId: cancelar solo si lo que está en marcha es esa historia (lo pide la cola compartida); y sacarla de la cola local
  if (soloId) { const i = cola.indexOf(soloId); if (i >= 0) cola.splice(i, 1); }
  for (const t of todasTareas()) {
    if (!t || (soloId && t.id !== soloId)) continue;
    t.alTerminar = null; t.cancelada = true;   // cancelar también para el avance automático (y no se reintenta)
    if (t.proc) { try { spawn("taskkill", ["/PID", String(t.proc.pid), "/T", "/F"], { windowsHide: true }); } catch (x) {} }
    barrerSerie(t);
  }
  return { ok: true };
});

// v3.41.9: al cerrar la app (o reiniciarla para actualizar) se mata el árbol de la tarea en marcha: antes Blender o Claude
// seguían huérfanos y la app nueva, al no verlos, lanzaba otra tarea sobre la misma historia
app.on("before-quit", () => {
  const tareas = [...todasTareas()].filter(Boolean);
  for (const t of tareas) if (t && t.proc) { try { require("child_process").spawnSync("taskkill", ["/PID", String(t.proc.pid), "/T", "/F"], { windowsHide: true, timeout: 8000 }); } catch (e) {} }
  for (const t of tareas) barrerSerie(t, true);
});

// v3.38.2: PARAR TODO (p. ej. antes de apagar el equipo): vacía la cola local y para lo que esté en marcha.
// Lo hecho se queda guardado; al volver a estar disponible, la historia sigue sola por donde iba.
ipcMain.handle("historias-parar-todo", async () => {
  const habia = (tarea ? 1 : 0) + ligeras.size + cola.length;
  cola.length = 0;
  for (const t of todasTareas()) {
    if (!t) continue;
    t.alTerminar = null; t.cancelada = true;
    if (t.proc) { try { spawn("taskkill", ["/PID", String(t.proc.pid), "/T", "/F"], { windowsHide: true }); } catch (x) {} }
    barrerSerie(t);
  }
  return { ok: true, parados: habia };
});

// Elegir la miniatura: plano + momento (0..1) -> tools/miniatura.py y vuelve a entregar
ipcMain.handle("historias-miniatura", async (e, id, plano, t) => {
  const c = carpetaDe(id);
  if (!/^s\d+$/.test(String(plano))) throw new Error("plano no válido");
  const tt = Math.max(0.05, Math.min(0.95, Number(t) || 0.8));
  const correr = (args) => new Promise((ok, ko) => {
    const p = spawn("python", args, { cwd: raiz(), env: { ...process.env, PYTHONIOENCODING: "utf-8", RH_ENTREGAS: listasDir() }, windowsHide: true });
    let out = "";
    p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
    p.on("close", code => code === 0 ? ok(out) : ko(new Error(out.split("\n").filter(Boolean).slice(-3).join(" | ") || ("código " + code))));
  });
  const final = path.join(c, `historia${numDe(id)}_final.mp4`);
  // (17-11, Manu: «he seleccionado esa miniatura y no me deja ponerla») si el vídeo final no está en la carpeta de la
  // historia (lo montó el otro equipo), el momento del plano se saca del Short entregado, con los tiempos de la historia
  const ent = !existe(final) ? shortEntregado(c) : null;
  if (ent && ent.mp4) {
    let seg = null;
    try { const [a0, b0] = leerJson(path.join(c, "tiempos.json"), {}).shots[plano]; seg = a0 + tt * (b0 - a0); } catch (x) {}
    if (seg != null) return fotogramaAMiniatura(id, c, ent, seg);
  }
  await correr([path.join(raiz(), "tools", "miniatura.py"), path.relative(raiz(), c), "--plano", plano, "--t", String(tt)]);
  if (existe(final))
    await correr([path.join(raiz(), "tools", "cadena.py"), path.relative(raiz(), c), "--solo", "entregar"]);
  else if (ent && ent.dir) fs.copyFileSync(path.join(c, "miniatura.png"), ent.png || path.join(ent.dir, path.basename(ent.dir) + " - miniatura.png"));
  return { ok: true, miniatura: miniDataUrl(path.join(c, "miniatura.png"), 360) };
});

/* (17-11) el Short entregado de una historia de este equipo (en Editados\RandomHistorias o ya en una recopilación) */
function shortEntregado(c) {
  const t = titulo(c);
  if (!t) return null;
  const dir = dirEntrega(t), a = archivosEntrega(dir);
  return a.mp4 ? { dir, mp4: a.mp4, png: a.png } : null;
}
const ffFotograma = (video, seg, destino) => new Promise((ok, ko) => {
  const p = spawn("ffmpeg", ["-v", "error", "-y", "-ss", Math.max(0, seg).toFixed(3), "-i", video, "-frames:v", "1", "-vf", "scale=1080:1920:flags=lanczos", destino], { windowsHide: true });
  let err = ""; p.stderr.on("data", d => err += d);
  p.on("close", code => code === 0 && existe(destino) ? ok() : ko(new Error(err.split("\n").filter(Boolean).slice(-1)[0] || ("ffmpeg " + code))));
});
/** fotograma del Short ENTREGADO → su miniatura (en la carpeta del Short y en la de la historia) */
async function fotogramaAMiniatura(id, c, ent, seg) {
  const destino = ent.png || path.join(ent.dir, path.basename(ent.dir) + " - miniatura.png");
  await ffFotograma(ent.mp4, seg, destino);
  fs.copyFileSync(destino, path.join(c, "miniatura.png"));
  registro.anotar("historias", "miniatura elegida en el Short entregado de " + id, { segundo: seg });
  return { ok: true, miniatura: miniDataUrl(destino, 360) };
}

/* (17-11, Manu: «no me deja seleccionar la miniatura que yo quiera») el fotograma EXACTO del Short (paras el vídeo
 * donde quieras), no solo un plano y un porcentaje a ciegas. Del vídeo final si está aquí (y se vuelve a entregar); si
 * no (lo montó el otro equipo), del Short entregado */
ipcMain.handle("historias-miniatura-final", async (e, id, segundos) => {
  const c = carpetaDe(id), final = path.join(c, `historia${numDe(id)}_final.mp4`);
  const tt = Math.max(0, Number(segundos) || 0);
  if (!existe(final)) {
    const ent = shortEntregado(c);
    if (!ent) throw new Error("Todavía no hay vídeo de este Short en este equipo");
    return fotogramaAMiniatura(id, c, ent, tt);
  }
  const destino = path.join(c, "miniatura.png");
  await ffFotograma(final, tt, destino);
  await new Promise((ok, ko) => {
    const p = spawn("python", [path.join(raiz(), "tools", "cadena.py"), path.relative(raiz(), c), "--solo", "entregar"], { cwd: raiz(), env: { ...process.env, PYTHONIOENCODING: "utf-8", RH_ENTREGAS: listasDir() }, windowsHide: true });
    let out = ""; p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
    p.on("close", code => code === 0 ? ok() : ko(new Error(out.split("\n").filter(Boolean).slice(-3).join(" | ") || ("código " + code))));
  });
  registro.anotar("historias", "miniatura elegida en el Short final de " + id, { segundo: tt });
  return { ok: true, miniatura: miniDataUrl(destino, 360) };
});
ipcMain.handle("historias-final-video", async (e, id) => {
  const c = carpetaDe(id), final = path.join(c, `historia${numDe(id)}_final.mp4`);
  if (existe(final)) return { ok: true, video: urlArchivo(final) };
  const ent = shortEntregado(c);
  return { ok: true, video: ent ? urlArchivo(ent.mp4) : null };
});

/* (5-11, Manu: «que el portátil pueda escoger la miniatura de cualquier historia, hasta las hechas por el ordenador»)
 * Sin fotos de los planos (las tiene el equipo que la hizo, y el de paso las borra), la miniatura se elige directamente
 * en el Short entregado, que el portátil baja de Drive a Vídeos RDR\Editados\RandomHistorias\<TÍTULO>\: un fotograma
 * del vídeo final, con su subtítulo, como las de Gelo. Se guarda como «<TÍTULO> - miniatura.png» en esa carpeta. */
const carpetaEntregaDe = (nombre) => {
  const n = path.basename(String(nombre || ""));
  if (!n || n.startsWith(".")) throw new Error("carpeta no válida");
  return dirEntrega(n);
};
const archivosEntrega = (dir) => {
  let ls = [];
  try { ls = fs.readdirSync(dir); } catch (e) { return { mp4: null, png: null }; }
  const mp4 = ls.find(n => /\.mp4$/i.test(n) && !/_sin_/i.test(n));
  const png = ls.find(n => / - miniatura\.png$/i.test(n)) || ls.find(n => /miniatura\.png$/i.test(n));
  return { mp4: mp4 ? path.join(dir, mp4) : null, png: png ? path.join(dir, png) : null };
};
ipcMain.handle("historias-entrega-video", async (e, nombre) => {
  const dir = carpetaEntregaDe(nombre), a = archivosEntrega(dir);
  return { ok: true, video: a.mp4 ? urlArchivo(a.mp4) : null, ruta: a.mp4 || null, miniatura: a.png ? miniDataUrl(a.png, 360) : null };
});
/* (3-12-2026) SUBIR LOS SHORTS A YOUTUBE desde RandomHistorias (src/programar_historias.js).
 * rh-yt-archivos: dónde está en ESTE equipo el Short (también si ya está en una recopilación) y su versión sin interfaz.
 * rh-yt-fotogramas: 6 fotogramas pequeños de la versión sin interfaz para elegir la miniatura (de fondo: nunca bloquea). */
function entregaPorNombre(nombre) {
  nombre = path.basename(String(nombre || ""));
  if (!nombre || nombre.startsWith(".")) return null;
  const s = shortsDeAqui().find(x => x.nombre === nombre);
  if (!s) return null;
  let ls = []; try { ls = fs.readdirSync(s.dir); } catch (e) {}
  const sin = ls.find(n => /_sin_interfaz\.mp4$/i.test(n));
  return { dir: s.dir, mp4: s.a.mp4, png: s.a.png, sinInterfaz: sin ? path.join(s.dir, sin) : null };
}
const duracionDe = (v) => new Promise((ok) => {
  const p = spawn("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", v], { windowsHide: true });
  let o = ""; p.stdout.on("data", d => o += d); p.on("close", () => ok(parseFloat(o) || 0)); p.on("error", () => ok(0));
});
/* (4-12) sin permiso de YouTube, el RSS público del canal (los 15 últimos) para reconocer los Shorts ya subidos */
ipcMain.handle("rh-yt-rss", async (e, canal) => {
  try {
    if (!/^UC[\w-]{22}$/.test(String(canal || ""))) throw new Error("canal no válido");
    const r = await fetch("https://www.youtube.com/feeds/videos.xml?channel_id=" + canal, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error("RSS " + r.status);
    const xml = await r.text(), des = (t) => String(t || "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
    const videos = [];
    for (const m of xml.split("<entry>").slice(1)) {
      const id = (m.match(/<yt:videoId>([^<]+)</) || [])[1], title = (m.match(/<title>([^<]*)</) || [])[1], pub = (m.match(/<published>([^<]+)</) || [])[1];
      if (id) videos.push({ id, title: des(title), publishedAt: pub || null });
    }
    return { ok: true, videos };
  } catch (x) { return { ok: false, error: x.message }; }
});
/* (4-12, 2.ª vuelta) sin permiso de YouTube, la lista PÚBLICA de Shorts del canal entera (la página de la lista UUSH…, la
 * misma que se ve en el canal): el RSS solo da los 15 últimos y dejaba Shorts viejos como «sin subir» */
ipcMain.handle("rh-yt-canal-publico", async (e, canal) => {
  try {
    if (!/^UC[\w-]{22}$/.test(String(canal || ""))) throw new Error("canal no válido");
    const r = await fetch("https://www.youtube.com/playlist?list=UUSH" + canal.slice(2), { signal: AbortSignal.timeout(30000), headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
      "Accept-Language": "es-ES,es;q=0.9", "Cookie": "CONSENT=YES+1; SOCS=CAI" } });
    if (!r.ok) throw new Error("canal " + r.status);
    const h = await r.text(), m = h.match(/var ytInitialData = (\{.*?\});<\/script>/s);
    if (!m) throw new Error("la página del canal no trae la lista");
    const d = JSON.parse(m[1]), videos = [], vistos = new Set();
    const meter = (id, title) => { if (id && !vistos.has(id)) { vistos.add(id); videos.push({ id, title: String(title || ""), publishedAt: null }); } };
    const andar = (x) => {
      if (Array.isArray(x)) { x.forEach(andar); return; }
      if (!x || typeof x !== "object") return;
      if (x.shortsLockupViewModel) {
        const v = x.shortsLockupViewModel, id = (((v.onTap || {}).innertubeCommand || {}).reelWatchEndpoint || {}).videoId;
        meter(id, ((v.overlayMetadata || {}).primaryText || {}).content || String(v.accessibilityText || "").split(", ")[0]);
      } else if (x.playlistVideoRenderer) {
        const v = x.playlistVideoRenderer, t = v.title || {};
        meter(v.videoId, t.simpleText || (t.runs || []).map(q => q.text).join(""));
      }
      for (const k in x) andar(x[k]);
    };
    andar(d.contents || d);
    // (22-12) la página da 100 como mucho y ya no avisa de que hay más: con 100 no se puede decir que esté entera
    return { ok: true, videos, completo: videos.length < 100 && !/"continuationCommand"/.test(JSON.stringify(d.contents || {})) };
  } catch (x) { return { ok: false, error: x.message }; }
});
ipcMain.handle("rh-yt-archivos", async (e, nombre) => {
  const x = entregaPorNombre(nombre);
  if (!x) return { ok: true, aqui: false };
  return { ok: true, aqui: true, ...x, video: urlArchivo(x.mp4), duracion: await duracionDe(x.mp4) };
});
ipcMain.handle("rh-yt-fotogramas", async (e, nombre) => {
  const x = entregaPorNombre(nombre);
  if (!x) return { ok: false, error: "Este Short no está en este equipo" };
  const v = x.sinInterfaz || x.mp4, dur = await duracionDe(v);
  if (!dur) return { ok: false, error: "No pude leer el vídeo" };
  const tmp = path.join(require("os").tmpdir(), "rh_yt_" + Date.now().toString(36));
  fs.mkdirSync(tmp, { recursive: true });
  const out = [];
  for (const fr of [0.08, 0.22, 0.36, 0.5, 0.64, 0.8]) {
    const seg = +(dur * fr).toFixed(2), f = path.join(tmp, out.length + ".jpg");
    const ok = await new Promise((r) => {
      const p = spawn("ffmpeg", ["-v", "error", "-y", "-ss", String(seg), "-i", v, "-frames:v", "1", "-vf", "scale=270:-2", "-q:v", "4", f], { windowsHide: true });
      p.on("close", c => r(c === 0)); p.on("error", () => r(false));
    });
    if (ok) { try { out.push({ seg, vista: "data:image/jpeg;base64," + fs.readFileSync(f).toString("base64") }); } catch (er) {} }
  }
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (er) {}
  return { ok: true, sinInterfaz: !!x.sinInterfaz, fuente: v, fotogramas: out };
});

/* (10-11, Manu: «seleccionar las miniaturas de las historias hechas del ordenador en mi portátil») los Shorts entregados
 * que están en este equipo pero cuya historia no (los hizo otro equipo y se bajaron de Drive) */
ipcMain.handle("historias-entregas-otras", async () => {
  const propias = new Set();
  try { for (const n of fs.readdirSync(histDir())) if (/^\d{2,3}_/.test(n)) { const t = titulo(path.join(histDir(), n)); if (t) propias.add(tituloArchivo(t)); } } catch (x) {}
  const out = [], vistos = new Set();
  // (17-11, Manu: «no me salen las historias creadas por el ordenador») también las que ya se metieron en una
  // recopilación: se mueven a .Recopilaciones\NN\<TÍTULO>\ y antes solo se miraba la carpeta principal
  const carpetas = [listasDir()];
  try { for (const nn of fs.readdirSync(path.join(listasDir(), ".Recopilaciones"))) if (/^\d+$/.test(nn)) carpetas.push(path.join(listasDir(), ".Recopilaciones", nn)); } catch (x) {}
  for (const base of carpetas) {
    let ls = []; try { ls = fs.readdirSync(base, { withFileTypes: true }); } catch (x) { continue; }
    const recop = base === listasDir() ? null : path.basename(base);
    for (const d of ls) {
      if (!d.isDirectory() || /^[._]/.test(d.name) || propias.has(d.name) || vistos.has(d.name)) continue;
      const a = archivosEntrega(path.join(base, d.name));
      if (!a.mp4) continue;
      vistos.add(d.name);
      let fecha = 0; try { fecha = fs.statSync(a.mp4).mtimeMs; } catch (x) {}
      out.push({ nombre: d.name, fecha, recop, miniatura: a.png ? miniDataUrl(a.png, 60) : null });
    }
  }
  out.sort((x, y) => y.fecha - x.fecha);
  return { ok: true, lista: out };
});

/* (20-11-2026, Manu: «todos los equipos, la misma base de datos de historias terminadas») LISTA COMPARTIDA DE TERMINADAS.
 * Aquí está lo de ESTE equipo: sus Shorts (en las entregas o dentro de una recopilación) y sus historias entregadas con
 * copia en Drive aunque el Short ya no esté (el ordenador, equipo de paso, lo borra al subirlo). remoto.js lo junta con
 * la lista del servidor (/api/pedidos «terminadas»), baja de Drive lo que haga falta y borra lo que se borró en otro. */
const _md5s = new Map(), _minis = new Map();
function md5De(f) {
  const st = fs.statSync(f), k = st.mtimeMs + ":" + st.size, c = _md5s.get(f);
  if (c && c.k === k) return c.md5;
  const md5 = require("crypto").createHash("md5").update(fs.readFileSync(f)).digest("hex");
  _md5s.set(f, { k, md5 });
  return md5;
}
// la miniatura en pequeño (jpeg de 120 px, unos 6 KB) para la lista: se calcula una vez por versión del png
function miniPequena(f, md5) {
  if (_minis.has(md5)) return _minis.get(md5);
  let d = null;
  try { const im = nativeImage.createFromPath(f); if (!im.isEmpty()) d = "data:image/jpeg;base64," + im.resize({ width: 120, quality: "good" }).toJPEG(70).toString("base64"); } catch (e) {}
  _minis.set(md5, d);
  return d;
}
const recopsDir = () => path.join(listasDir(), ".Recopilaciones");
function estadoRecop(nn) {
  const c = path.join(recopsDir(), nn), j = leerJson(path.join(c, "recopilacion.json"), {}) || {};
  if (j.estado === "publicada") return "publicada";
  return existe(path.join(c, ".Recopilación " + nn, "Recopilación " + nn + ".mp4")) ? "montada" : "sin montar";
}
function shortsDeAqui() {
  const out = [], vistos = new Set(), bases = [[listasDir(), null]];
  try { for (const nn of fs.readdirSync(recopsDir())) if (/^\d{2}$/.test(nn)) bases.push([path.join(recopsDir(), nn), nn]); } catch (x) {}
  for (const [base, nn] of bases) {
    let ls = []; try { ls = fs.readdirSync(base, { withFileTypes: true }); } catch (x) { continue; }
    for (const d of ls) {
      if (!d.isDirectory() || /^[._]/.test(d.name) || vistos.has(d.name)) continue;
      const dir = path.join(base, d.name), a = archivosEntrega(dir);
      if (!a.mp4) continue;
      vistos.add(d.name); out.push({ nombre: d.name, dir, a, nn });
    }
  }
  return out;
}
const isoDe = (ms) => (ms ? new Date(ms).toISOString() : null);
const driveLimpio = (d, nombre) => ({ fecha: d.fecha || null, carpeta: d.carpeta || null, nombreCarpeta: d.nombreCarpeta || nombre,
  archivos: (d.archivos || []).map(a => ({ id: a.id || idDeDrive(a.ver), md5: a.md5 || null, nombre: a.nombre, tam: a.tam || 0 })).filter(a => a.id && a.nombre) });
ipcMain.handle("terminadas-locales", async () => {
  const filas = new Map(), estados = {};
  const conRecop = existe(recopsDir());
  for (const s of shortsDeAqui()) {
    let fecha = 0; try { fecha = fs.statSync(s.a.mp4).mtimeMs; } catch (x) {}
    const f = { nombre: s.nombre, fecha: isoDe(fecha), local: true, carpeta: s.dir };
    if (s.a.png) { try { f.mini_md5 = md5De(s.a.png); f.mini_fecha = isoDe(fs.statSync(s.a.png).mtimeMs); f.mini = miniPequena(s.a.png, f.mini_md5); } catch (x) {} }
    // la recopilación solo la dice el equipo que tiene las recopilaciones (el portátil)
    if (conRecop) f.recop = s.nn ? { nn: s.nn, estado: estados[s.nn] || (estados[s.nn] = estadoRecop(s.nn)) } : null;
    filas.set(s.nombre, f);
  }
  try {
    for (const n of fs.readdirSync(histDir())) {
      if (!/^\d{2,3}_[\w-]+$/.test(n)) continue;
      const c = path.join(histDir(), n), t = titulo(c);
      if (!t) continue;
      const nombre = tituloArchivo(t), est = estudioDe(c), f = filas.get(nombre);
      const drive = est.drive && (est.drive.archivos || []).length ? driveLimpio(est.drive, nombre) : null;
      if (!f && !drive) continue;
      const x = f || { nombre, fecha: drive.fecha, local: false };
      x.historia_id = n;
      if (drive && drive.archivos.length) x.drive = drive;
      const mp = path.join(c, "miniatura.png");
      if (!x.mini_md5 && existe(mp)) { try { x.mini_md5 = md5De(mp); x.mini_fecha = isoDe(fs.statSync(mp).mtimeMs); x.mini = miniPequena(mp, x.mini_md5); } catch (e) {} }
      filas.set(nombre, x);
    }
  } catch (x) {}
  return { ok: true, filas: [...filas.values()], recopAqui: conRecop, origen: esOrigen() };
});

/* Bajar de Drive un Short de la lista (al abrirlo en un equipo que no lo tiene) o solo su miniatura (la cambiaron en otro
 * equipo). La miniatura bajada se queda con la fecha de la lista: así este equipo no cree que la suya es la nueva. */
const bajandoTerminada = new Set();
ipcMain.handle("terminada-bajar", async (e, token, fila, soloMini) => {
  const nombre = path.basename(String((fila && fila.nombre) || ""));
  if (!nombre || nombre.startsWith(".")) return { ok: false, error: "Short no válido" };
  const d = fila.drive ? driveLimpio(fila.drive, nombre) : null;
  if (!d || !d.archivos.length) return { ok: false, error: "Ese Short no está en Drive" };
  if (bajandoTerminada.has(nombre)) return { ok: false, error: "Ya se está bajando" };
  bajandoTerminada.add(nombre);
  try {
    const dir = dirEntrega(nombre);
    const png = d.archivos.find(a => /miniatura\.png$/i.test(a.nombre));
    const fechaMini = Date.parse(fila.mini_fecha || "") || Date.parse(d.fecha || "") || Date.now();
    if (soloMini) {
      if (!png) return { ok: false, error: "Sin miniatura en Drive" };
      const a = archivosEntrega(dir), destino = a.png || path.join(dir, path.basename(png.nombre));
      await drive.bajar(token, png.id, destino, fila.mini_md5 || null);
      try { fs.utimesSync(destino, new Date(), new Date(fechaMini)); } catch (x) {}
      // y en la carpeta de la historia, si está en este equipo
      try { const id = fs.readdirSync(histDir()).find(n => /^\d{2,3}_/.test(n) && tituloArchivo(titulo(path.join(histDir(), n)) || "") === nombre); if (id) fs.copyFileSync(destino, path.join(histDir(), id, "miniatura.png")); } catch (x) {}
      registro.anotar("terminadas", "miniatura de «" + nombre + "» bajada de Drive (la cambiaron en otro equipo)");
      return { ok: true };
    }
    for (const a of d.archivos) {
      const f = path.join(dir, path.basename(a.nombre));
      if (existe(f)) continue;
      // (la miniatura, con la versión que diga la lista, que puede ser más nueva que la del Short subido)
      const esPng = png && a.id === png.id;
      await drive.bajar(token, a.id, f, esPng ? null : (a.md5 || null));
      if (esPng) { try { fs.utimesSync(f, new Date(), new Date(md5De(f) === fila.mini_md5 ? fechaMini : (Date.parse(d.fecha || "") || fechaMini))); } catch (x) {} }
    }
    try { const reg = path.join(estudioDir(), "entregas_bajadas.json"), hechas = leerJson(reg, {}), mp4 = d.archivos.find(a => /\.mp4$/i.test(a.nombre)); if (mp4) { hechas[mp4.id] = { carpeta: nombre, fecha: new Date().toISOString() }; escribirJson(reg, hechas); } } catch (x) {}
    registro.anotar("terminadas", "«" + nombre + "» bajado de Drive para verlo en este equipo");
    return { ok: true, carpeta: dir };
  } catch (x) { return { ok: false, error: x.message }; }
  finally { bajandoTerminada.delete(nombre); }
});

/** La miniatura de un Short de este equipo, a su carpeta de Drive (la sustituye): la cambiaste aquí y los demás la bajan. */
ipcMain.handle("terminada-mini-subir", async (e, token, perfilNombre, nombre) => {
  try {
    const n = path.basename(String(nombre || "")), a = archivosEntrega(dirEntrega(n));
    if (!n || n.startsWith(".") || !a.png) return { ok: false, error: "Sin miniatura en este equipo" };
    const r = await drive.subir(token, a.png, ["RandomStudio", String(perfilNombre || "RandomHistorias"), "Historias", n]);
    registro.anotar("terminadas", "miniatura de «" + n + "» subida a Drive para los demás equipos");
    return { ok: true, id: r.id, md5: r.md5, nombre: r.nombre, tam: r.tam };
  } catch (x) { return { ok: false, error: x.message }; }
});

/* Borrar una terminada EN ESTE EQUIPO (se borró desde cualquier equipo): su carpeta de trabajo, si está aquí, y su Short
 * (en las entregas o dentro de su recopilación). La copia de Drive se queda. Nada si está trabajando. */
ipcMain.handle("terminada-borrar-local", async (e, nombre) => {
  const n = path.basename(String(nombre || ""));
  if (!n || n.startsWith(".") || n.startsWith("_")) return { ok: false, error: "Short no válido" };
  let liberado = 0;
  try {
    const ids = fs.readdirSync(histDir()).filter(x => /^\d{2,3}_[\w-]+$/.test(x) && tituloArchivo(titulo(path.join(histDir(), x)) || "") === n);
    for (const id of ids) {
      if (enMarcha(id)) return { ok: false, error: "La historia " + id + " está trabajando: no se borra" };
      liberado += borrarCarpetaTerminada(id);
    }
    const dir = dirEntrega(n);
    if (existe(dir) && path.basename(dir) === n) { liberado += tamCarpeta(dir); fs.rmSync(dir, { recursive: true, force: true }); }
    registro.anotar("terminadas", "borrada «" + n + "» en este equipo (" + Math.round(liberado / 1e6) + " MB; la copia de Drive se queda)");
    return { ok: true, liberado };
  } catch (x) { return { ok: false, error: x.message }; }
});
ipcMain.handle("historias-miniatura-entrega", async (e, nombre, t) => {
  const dir = carpetaEntregaDe(nombre), a = archivosEntrega(dir);
  if (!a.mp4) throw new Error("El Short todavía no está en este equipo (se baja de Drive solo)");
  const destino = a.png || path.join(dir, path.basename(a.mp4).replace(/\.mp4$/i, "") + " - miniatura.png");
  const tt = Math.max(0, Number(t) || 0);
  await new Promise((ok, ko) => {
    const p = spawn("ffmpeg", ["-v", "error", "-y", "-ss", tt.toFixed(3), "-i", a.mp4, "-frames:v", "1", "-vf", "scale=1080:1920:flags=lanczos", destino], { windowsHide: true });
    let err = ""; p.stderr.on("data", d => err += d);
    p.on("close", code => code === 0 ? ok() : ko(new Error(err.split("\n").filter(Boolean).slice(-1)[0] || ("ffmpeg " + code))));
  });
  // y en la carpeta de la historia, si está en este equipo (la que usa la entrega y la subida a Drive)
  try {
    const t0 = path.basename(dir);
    const id = fs.readdirSync(histDir()).find(n => /^\d{2,3}_/.test(n) && tituloArchivo(titulo(path.join(histDir(), n)) || "") === t0);
    if (id) fs.copyFileSync(destino, path.join(histDir(), id, "miniatura.png"));
  } catch (x) {}
  registro.anotar("historias", "miniatura elegida en el Short entregado: " + path.basename(dir), { segundo: tt });
  return { ok: true, miniatura: miniDataUrl(destino, 360) };
});

ipcMain.handle("historias-abrir", async (e, id, que) => {
  const r = resumen(id);
  const ruta = que === "entrega" ? r.carpetaEntrega : que === "video" ? r.final : r.carpeta;
  if (!ruta || !existe(ruta)) return { ok: false, error: "Todavía no existe" };
  const err = await shell.openPath(ruta);
  return { ok: !err, error: err || null };
});

/* ============================ ESTUDIO (v3.30) ============================
 * Todo el proceso dentro del Studio, una «carpeta» por historia:
 *   Idea → Guion → Voces y efectos → Escena 3D → Animatic → Render → Montaje y entrega (+ miniatura y nota final).
 * Guion, voces y escena los hace Claude Code (claude -p en RandomHistorias, con la memoria del proyecto y las instrucciones
 * de tools/estudio/*.md); el resto, tools/cadena.py. Revisión manual opcional (guion, voces, animatic) con nota de cambios.
 * Los datos van en el disco del portátil: estudio/ajustes.json, estudio/ideas.json, estudio/notas_mejora.md y
 * historias/NN/estudio.json (revisiones y nota final).
 */
const estudioDir = () => path.join(raiz(), "estudio");
// (v3.51) hasta: la última etapa que se trabaja ("" = todas). Manu, 4-11: «para los días que solo quiera hacer hasta las voces»
const AJ_DEF = { revisar: { guion: true, voces: true, animatic: true }, avanzarSolo: true, driveAuto: true, equipoDePaso: false, hasta: "" };
const { escribirJson } = require("./json_seguro.cjs");   // (22-12) de golpe: un corte de luz no lo deja a medias
function ajustes() {
  const a = leerJson(path.join(estudioDir(), "ajustes.json"), {});
  return { ...AJ_DEF, ...a, revisar: { ...AJ_DEF.revisar, ...(a.revisar || {}) } };
}
const estudioDe = (c) => leerJson(path.join(c, "estudio.json"), {});
const guardarEstudio = (c, e) => escribirJson(path.join(c, "estudio.json"), e);
const urlArchivo = (p) => { try { return "file:///" + encodeURI(p.replace(/\\/g, "/")) + "?t=" + Math.round(fs.statSync(p).mtimeMs); } catch (e) { return null; } };

/* v3.47.0 (3-11-2026, Manu: «solo quiero que usemos Roblox Studio»): Blender ya no se usa. La escena, las fotos y el render
 * se hacen en Roblox Studio (rodar.py de la historia + tools/roblox/historia.py), así que lo que cuenta es si este equipo
 * tiene Studio y su conector (mcp.bat). La capacidad se sigue llamando «blender» hacia fuera (servidor y reparto de
 * etapas la usan con ese nombre): significa «puede rodar». */
function studioExe() {
  const la = process.env.LOCALAPPDATA || path.join(require("os").homedir(), "AppData", "Local");
  if (!existe(path.join(la, "Roblox", "mcp.bat"))) return null;
  try {
    const v = path.join(la, "Roblox", "Versions");
    for (const d of fs.readdirSync(v)) if (existe(path.join(v, d, "RobloxStudioBeta.exe"))) return path.join(v, d, "RobloxStudioBeta.exe");
  } catch (e) {}
  return null;
}
/** Una historia empezada con Blender (escena.py / rodar.py que importan bpy o el kit de Blender) vuelve a empezar la
 * escena en Roblox: lo de Blender se aparta a _blender_viejo/ (no se borra). */
function apartarBlender(c) {
  const viejo = path.join(c, "_blender_viejo"), movidos = [];
  const deBlender = (f) => /^\s*(import bpy|from kit\b|import kit\b)/m.test(leer(path.join(c, f), ""));
  if (!deBlender("rodar.py") && !deBlender("escena.py")) return movidos;
  const mover = ["escena.py", "rodar.py", "planos_fotos", "planos_final", "_pruebas", "cadena_estado.json"];
  if (existe(path.join(c, "montar.py")) && !/rodar\.py/.test(leer(path.join(c, "montar.py"), ""))) mover.push("montar.py");
  for (const n of mover) {
    if (!existe(path.join(c, n))) continue;
    try { fs.mkdirSync(viejo, { recursive: true }); fs.renameSync(path.join(c, n), path.join(viejo, n + (existe(path.join(viejo, n)) ? "_" + Date.now() : ""))); movidos.push(n); } catch (e) {}
  }
  if (movidos.length) registro.anotar("historias", "escena de Blender apartada a _blender_viejo (se rehace en Roblox): " + path.basename(c), { movidos });
  return movidos;
}

// ------------------------------------------------------------------ clave de ElevenLabs (cifrada en este equipo)
const claveArchivo = () => path.join(app.getPath("userData"), "elevenlabs.key");
function claveEleven() {
  // (sin espacios ni saltos: al pegarla se colaban y ElevenLabs la rechazaba, como pasó con el permiso de Claude)
  try { const b = fs.readFileSync(claveArchivo()); return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(b).replace(/\s+/g, "") : ""; } catch (e) { return ""; }
}
/* v3.41.5: ¿la clave de ElevenLabs funciona DE VERDAD? Se prueba exactamente lo que hace la etapa de voces (la voz de
 * Random, el modelo flash) con un texto de 2 letras (~1 crédito), al arrancar y al guardar la clave. Si falla, se ve el
 * motivo en «Equipos» y la etapa de voces no empieza (antes Claude se ponía a buscar la clave por el disco). */
let elevenPrueba = { ok: null, error: "", cuando: 0 };
async function probarEleven(forzar) {
  if (!forzar && elevenPrueba.cuando && Date.now() - elevenPrueba.cuando < 6 * 3600000) return elevenPrueba;
  const k = claveEleven();
  if (!k) {
    // (1-12) la clave está guardada pero Windows ya no la puede descifrar en este equipo
    let ileg = false; try { const b = fs.readFileSync(claveArchivo()); if (b.length) { safeStorage.decryptString(b); } } catch (e) { ileg = e.code !== "ENOENT"; }
    return (elevenPrueba = { ok: false, error: ileg ? "La clave de ElevenLabs guardada en este equipo no se puede leer (Windows cambió la llave con que se guardó): vuelve a pegarla" : "Falta la clave de ElevenLabs", cuando: Date.now() });
  }
  let voz = "kIyh6OkdYnM02DNUILKo";
  try { const m = leer(path.join(raiz(), "historias", "_plantilla", "planos.py"), "").match(/"random"\s*:\s*"([A-Za-z0-9]+)"/); if (m) voz = m[1]; } catch (e) {}
  try {
    const r = await fetch("https://api.elevenlabs.io/v1/text-to-speech/" + voz + "?output_format=mp3_22050_32", { method: "POST",
      headers: { "xi-api-key": k, "Content-Type": "application/json", Accept: "audio/mpeg" },
      body: JSON.stringify({ text: "ok", model_id: "eleven_flash_v2_5", language_code: "es" }) });
    if (r.ok) { await r.arrayBuffer(); return (elevenPrueba = { ok: true, error: "", cuando: Date.now() }); }
    let det = ""; try { const j = await r.json(); det = (j.detail && (j.detail.message || j.detail.status)) || JSON.stringify(j).slice(0, 200); } catch (x) {}
    const error = r.status === 401 ? "ElevenLabs rechaza la clave (" + det + "): vuelve a pegarla en Ajustes, y que tenga permiso de «Text to Speech»"
      : r.status === 404 ? "Esta cuenta de ElevenLabs no tiene la voz de Random (" + det + "): añádela a «My Voices» o usa la clave de la cuenta del portátil"
      : /quota|credit/i.test(det) ? "Sin créditos en ElevenLabs (" + det + ")"
      : "ElevenLabs " + r.status + ": " + det;
    return (elevenPrueba = { ok: false, error, cuando: Date.now() });
  } catch (e) {
    // (6-11) un corte de red (p. ej. justo al reiniciar para actualizar) no es un problema de la clave: no se bloquean las
    // voces 6 horas por eso; se vuelve a probar en la próxima
    return (elevenPrueba = { ok: null, error: "No se pudo conectar con ElevenLabs: " + e.message, cuando: 0 });
  }
}
app.whenReady().then(() => setTimeout(() => probarEleven(false), 12000));
// v3.43.4: clave de fish.audio (voz del narrador «esqueleto», tools/voz_fish.py), cifrada igual que la de ElevenLabs
const claveFishArchivo = () => path.join(app.getPath("userData"), "fishaudio.key");
/** (1-12) "" si la clave de fish.audio se lee; si no, por qué (falta o está guardada pero no se puede descifrar aquí). */
function errorFish() {
  if (claveFish()) return "";
  try { const b = fs.readFileSync(claveFishArchivo()); if (b.length) safeStorage.decryptString(b); } catch (e) { if (e.code !== "ENOENT") return "La clave de fish.audio guardada en este equipo no se puede leer (Windows cambió la llave con que se guardó): vuelve a pegarla"; }
  return "Falta la clave de fish.audio (la voz del narrador, «Esqueleto»)";
}
function claveFish() {
  try { const b = fs.readFileSync(claveFishArchivo()); return safeStorage.isEncryptionAvailable() ? safeStorage.decryptString(b).replace(/\s+/g, "") : ""; } catch (e) { return ""; }
}

// ------------------------------------------------------------------ etapas
/** El guion de la historia pide cifras sobre la cabeza y no hay contadores.py. */
function faltanCifras(c) {
  if (existe(path.join(c, "contadores.py"))) return false;
  try {
    const nn = numDe(path.basename(c));
    const g = fs.readdirSync(path.join(raiz(), "guiones")).find(n => n.startsWith("historia-" + nn + "-") && n.endsWith(".md"));
    const txt = g ? leer(path.join(raiz(), "guiones", g), "") : "";
    // (22-12, Claudie, la 106) un guion que dice «Contador: NO… (nada de cifras sobre la cabeza)» no las lleva: se repetía
    // la etapa Escribir pidiendo un contadores.py que no hacía falta
    if (/contador(es)?\**\s*:\s*\**\s*no\b/i.test(txt)) return false;
    return /contadores\.py|cifras? sobre la cabeza/i.test(txt);
  } catch (e) { return false; }
}
const todasFotos = (c) => { const ps = planos(c); return ps.length > 0 && ps.every(p => existe(path.join(c, "planos_fotos", p.id + ".png"))); };
// (v3.49) con contenido: un vídeo a medias (261 bytes) hizo pasar al montaje un render roto (la 18)
const conContenido = (f) => { try { return fs.statSync(f).size >= 20000; } catch (e) { return false; } };
const todosFinal = (c) => { const ps = planos(c); return ps.length > 0 && ps.every(p => conContenido(path.join(c, "planos_final", p.id + ".mp4"))); };
const ETAPAS = [
  { id: "guion", nombre: "Guion", tipo: "agente", hecho: c => ["titulo.txt", "narracion.txt", "planos.py"].every(f => existe(path.join(c, f))) },
  { id: "voces", nombre: "Voces y efectos", tipo: "agente", hecho: c => ["duraciones.json", "audio/voz_final.wav", "audio/mezcla.wav"].every(f => existe(path.join(c, f))) },
  // (v3.48.2) y si el guion lleva cifras, con su contadores.py (la 21 se entregó sin ellas: la escena lo olvidó)
  // (v3.50) escribir la escena (rodar.py, objetos nuevos y cifras) SIN Studio, en paralelo con lo demás; la marca la pone la
  // app al acabar bien (o vale una escena ya fotografiada, de antes de esta etapa)
  { id: "escribir", nombre: "Escribir escena", tipo: "agente", hecho: c => existe(path.join(c, "rodar.py")) && !/^\s*import bpy/m.test(leer(path.join(c, "rodar.py"), "")) && (existe(path.join(c, ".escena_escrita")) || todasFotos(c)) && !faltanCifras(c) },
  // (v3.51) y con la marca de comprobada: la de la 24 se cortó a media ronda y pasó al animatic porque ya tenía todas las fotos
  { id: "escena", nombre: "Escena (Roblox)", tipo: "agente", hecho: c => existe(path.join(c, "rodar.py")) && !/^\s*import bpy/m.test(leer(path.join(c, "rodar.py"), "")) && todasFotos(c) && !faltanCifras(c)
      && (existe(path.join(c, ".escena_comprobada")) || !existe(path.join(c, ".escena_escrita")) || existe(path.join(c, "animatic.mp4"))) },
  { id: "animatic", nombre: "Animatic", tipo: "cadena", args: ["--desde", "subtitulos", "--hasta", "animatic"], hecho: c => existe(path.join(c, "animatic.mp4")) },
  { id: "render", nombre: "Render", tipo: "cadena", args: ["--solo", "render"], hecho: todosFinal },
  { id: "montaje", nombre: "Montaje y entrega", tipo: "cadena", args: ["--desde", "montar", "--sin-parar"],
    // (v3.41.9) o ya subido a Drive: el equipo de paso borra la entrega local y la historia volvía a «montaje pendiente»
    hecho: c => { const t = titulo(c); return (!!t && existe(path.join(dirEntrega(t), tituloArchivo(t) + ".mp4"))) || !!estudioDe(c).drive; } },
];
const REVISABLES = ["guion", "voces", "animatic"];
// (26-12) los capítulos de «SIN GUION» tienen sus propias etapas (electron/serie.cjs)
const serie = require("./serie.cjs");
const esSerie = (c) => serie.esIdea(estudioDe(c).idea);
const etapasDef = (c) => esSerie(c) ? serie.etapas(raiz(), ETAPAS[ETAPAS.length - 1].hecho) : ETAPAS;

function etapasDe(id) {
  const c = carpetaDe(id), est = estudioDe(c), aj = ajustes();
  let antesHecho = true;
  // (5-11, Manu) con el Short ya entregado, todas sus etapas están hechas: las de Blender no tienen el rodar.py de Roblox
  // y al equipo de paso se le borran los planos al subir a Drive, y salían «a medias» aunque estuvieran terminadas
  // (22-12) y con todas las pruebas, no solo si el vídeo sigue en este equipo: al limpiar los viejos volvían a salir «a medias»
  const entregada = acabada(id, c).acabada;
  const deSerie = esSerie(c);
  return etapasDef(c).map(e => {
    const hecho = entregada || e.hecho(c), rev = (est.revisiones || {})[e.id] || null;
    // las historias hechas antes del estudio (sin estudio.json) ya se revisaron en el chat
    const pideRevision = (deSerie ? e.id === "animatic" : REVISABLES.includes(e.id) && aj.revisar[e.id]) && !!est.creado && !entregada;   // (de un capítulo, Manu aprueba siempre el vídeo; el guion ya lo aceptó al montarlo)
    let estado = hecho ? "hecho" : "pendiente";
    if (hecho && pideRevision && !(rev && rev.estado === "aprobado")) estado = "revisar";
    const tm = enMarcha(id);
    if (tm && (tm.etapa === e.id || (e.id === "animatic" && tm.etapa === "escena" && hecho && !deSerie))) estado = "trabajando";
    const r = { id: e.id, nombre: e.nombre, estado, revision: rev, pideRevision, bloqueada: !antesHecho };
    antesHecho = antesHecho && hecho && estado !== "revisar";
    return r;
  });
}

/** La siguiente etapa que toca, o la que espera revisión. */
function fueraDeHasta(etapaId) {
  const h = ajustes().hasta;
  if (!h) return false;
  const ih = ETAPAS.findIndex(x => x.id === h), ie = ETAPAS.findIndex(x => x.id === etapaId);
  return ih >= 0 && ie > ih;
}
function siguiente(id) {
  for (const e of etapasDe(id)) {
    if (e.estado === "revisar") return { espera: e };
    if (e.estado !== "hecho") return { etapa: e };
  }
  return { terminado: true };
}

// ------------------------------------------------------------------ Claude trabajando (stream-json)
function describir(nombre, input) {
  const f = (k) => path.basename(String((input || {})[k] || ""));
  if (nombre === "Write") return "Escribiendo " + f("file_path");
  if (nombre === "Edit" || nombre === "MultiEdit") return "Corrigiendo " + f("file_path");
  if (nombre === "Read") return "Leyendo " + f("file_path");
  if (nombre === "Glob" || nombre === "Grep") return "Buscando en el proyecto";
  if (nombre === "TodoWrite") return "Organizando el trabajo";
  if (nombre === "Bash" || nombre === "PowerShell") {
    const cmd = String((input || {}).command || "");
    if (/rodar\.py.*fotos/.test(cmd)) return "Roblox: fotos de los planos (escena)";
    if (/rodar\.py.*revisar/.test(cmd)) return "Roblox: revisando choques y tapados";
    if (/rodar\.py.*final/.test(cmd)) return "Roblox: rodando la historia";
    if (/tools[\\/]roblox[\\/](medir|choques|hoja|construir)/.test(cmd)) return "Roblox: comprobando el pueblo";
    if (/voz_eleven/.test(cmd)) return "ElevenLabs: generando las voces";
    if (/transcribir/.test(cmd)) return "Whisper: comprobando la voz";
    if (/insertar_voces/.test(cmd)) return "Metiendo las voces de los personajes";
    if (/sincronizar/.test(cmd)) return "Sincronizando la voz con los planos";
    if (/mezclar/.test(cmd)) return "Mezclando efectos y ambiente";
    return "Ejecutando: " + cmd.slice(0, 90);
  }
  return nombre;
}

function lanzarAgente(sender, id, etapa, prompt, alTerminar) {
  const ligera = LIGERAS.includes(etapa);
  if (ligera ? enMarcha(id) : tarea) throw new Error("Ya hay una tarea en marcha (" + (ligera ? id : tarea.id) + ")");
  // (30-11) lo que usa Studio (escena, o los cambios del animatic) no empieza con un render de fondo grabando
  if (fondo && USAN_STUDIO.includes(etapa)) throw new Error("Roblox Studio está grabando " + fondo.id);
  const exe = claude.exeClaude();
  if (!exe) throw new Error("No encuentro Claude Code en este equipo");
  const args = ["-p", "--model", claude.MODELO, "--output-format", "stream-json", "--verbose", "--permission-mode", "acceptEdits",
    "--allowedTools", "Bash", "PowerShell", "Read", "Write", "Edit", "MultiEdit", "Glob", "Grep", "TodoWrite"];
  // v3.41: en un equipo sin Git Bash, Claude solo tiene PowerShell; sin estas pautas fallaban muchos comandos (&&, rutas
  // sin comillas...) y los repetía, y por eso el ordenador tardaba tanto. v3.41.3: con Git Bash, PowerShell se quita
  // (Claude lo elegía igual y las instrucciones están escritas para Bash): trabaja exactamente como en el portátil
  if (!claude.rutaBash()) args.push("--append-system-prompt", claude.GUIA_POWERSHELL);
  else { args.splice(args.indexOf("PowerShell"), 1); args.push("--disallowedTools", "PowerShell"); }
  // (v3.50) escribir la escena no usa Studio: rodar.py se niega a fotos/revisar/final (RH_SIN_STUDIO) para no pisar al
  // que está en Studio; lo comprueba la etapa «escena» cuando Studio quede libre
  const env = claude.entornoClaude({ PYTHONIOENCODING: "utf-8", RH_ENTREGAS: listasDir(), ELEVENLABS_API_KEY: claveEleven(), FISH_API_KEY: claveFish(),
    ...(etapa === "escribir" ? { RH_SIN_STUDIO: "1" } : {}), ...(etapa === "escena" ? { RH_ETAPA_ESCENA: "1" } : {}) }, undefined, "randomhistorias");   // (29-11) la cuenta de Claude de RandomHistorias
  // (v3.51) cada vez que empieza la escena, sus rondas de fotos vuelven a 0 (historia.py las limita: 2 libres, 2 cortas)
  if (etapa === "escena") { try { fs.unlinkSync(path.join(carpetaDe(id), "planos_fotos", "_rondas.json")); } catch (x) {} }
  const proc = spawn(exe, args, { cwd: raiz(), env, windowsHide: true });
  const yo = { proc, id, tipo: "agente", etapa, inicio: Date.now(), lineas: [], acciones: [], accion: "Pensando…", sender, alTerminar, nPlanos: 0, ligera };
  if (ligera) ligeras.set(id, yo); else tarea = yo;
  registro.anotar("claude", "empieza " + etapa + " de " + id + " (Claude" + (ligera ? ", en paralelo" : "") + ", cuenta «" + (env.RS_CLAUDE_CUENTA || "sesión de Claude Code") + "»)", { bash: !!claude.rutaBash(), cuenta: env.RS_CLAUDE_CUENTA || "" });
  let resto = "", final = "", fallo = false;
  const linea = (l) => {
    yo.actividad = Date.now();          // (v3.41.8) para el vigilante: Claude sigue dando señales
    let j; try { j = JSON.parse(l); } catch (e) { return; }
    if (j.type === "assistant" && j.message && Array.isArray(j.message.content)) {
      for (const c of j.message.content) {
        if (c.type === "tool_use") {
          const a = describir(c.name, c.input);
          yo.accion = a; yo.acciones.push({ t: Date.now(), a });
          if (yo.acciones.length > 200) yo.acciones.shift();
          emitir({ tipo: "agente", accion: a }, yo);
        } else if (c.type === "text" && c.text.trim()) {
          yo.lineas.push(c.text.trim()); if (yo.lineas.length > 200) yo.lineas.shift();
          emitir({ tipo: "agenteTexto", texto: c.text.trim().slice(0, 600) }, yo);
        }
      }
    } else if (j.type === "result") { final = String(j.result || ""); fallo = !!j.is_error; }
  };
  proc.stdout.on("data", (b) => { resto += b.toString("utf-8"); const ps = resto.split(/\r?\n/); resto = ps.pop(); ps.forEach(p => p.trim() && linea(p)); });
  let err = "";
  proc.stderr.on("data", d => err += d);
  let cerrado = false;
  const alCerrar = (code) => {
    if (cerrado) return; cerrado = true;
    if (resto.trim()) linea(resto.trim());
    const t = yo;
    let ok = code === 0 && !fallo, parar = false;
    // (v3.50) terminó «bien» pero sin dejar la etapa hecha (las voces de la 22 se relanzaron 4 veces así, ~1 min cada
    // una): se apunta qué falta y lo que respondió; la siguiente vez se le dice en el prompt, y a la segunda se para
    if (ok && /^\s*\**ERROR:/.test(final)) ok = false;
    if (ok && etapa === "escena") { try { fs.writeFileSync(path.join(carpetaDe(id), ".escena_comprobada"), new Date().toISOString()); } catch (x) {} }
    if (ok && t && !t.cancelada) {
      const k = id + ":" + etapa, fal = faltanDe(etapa, carpetaDe(id));
      if (fal.length) {
        // (30-11) la cuenta ya NO se borra al darla por fallida: volvía a 1, el «ok» siguiente ponía los fallos a 0 y la
        // etapa (p. ej. voces sin mezcla.wav) se repetía sin fin gastando Opus. Solo se borra cuando sale hecha; a la 3.ª, se para
        const n = ((sinHacer[k] || {}).n || 0) + 1;
        sinHacer[k] = { n, faltan: fal, final: final.slice(-800) };
        registro.anotar("claude", "AVISO: " + etapa + " de " + id + " terminó sin estar hecha (vez " + n + "), falta: " + fal.join(", "), { respuesta: final.slice(-500) });
        if (n >= 2) { ok = false; parar = n >= 3; final = "Terminó " + n + " veces sin dejar hecha la etapa (falta: " + fal.join(", ") + ")" + (parar ? ": se para hasta que la mires" : "") + ". Última respuesta: " + final; }
      } else delete sinHacer[k];
    }
    try {
      const c = carpetaDe(id), est = estudioDe(c);
      est.informes = { ...(est.informes || {}), [etapa]: { fecha: new Date().toISOString(), ok, texto: (final || err).slice(0, 4000) } };
      guardarEstudio(c, est);
    } catch (e) {}
    // v3.40.4: si se paró por el límite de Claude, se dice a qué hora reintentar (la app la retoma sola entonces)
    const limite = ok ? 0 : claude.limiteDe(final + "\n" + err, env.RS_CLAUDE_CUENTA, "randomhistorias");   // (4.11.0) con otra cuenta con margen: 1 min (30-11: la del perfil)
    if (t && t.atascada) final = "Se quedó atascada " + t.atascada + " min sin avanzar (" + (t.accion || "") + "): se cortó y se reintenta sola. " + final;
    registro.anotar("claude", (ok ? "termina " : (t && t.cancelada ? "cancelada " : "FALLA ")) + etapa + " de " + id + " (" + (t ? Math.round((Date.now() - t.inicio) / 6000) / 10 : 0) + " min, " + (t ? t.acciones.length : 0) + " acciones)" + (ok ? "" : ": " + (final || err).slice(-400)), { codigo: code, limite: limite || 0 });
    // (v3.50) escena escrita: la marca que dice que solo falta comprobarla en Studio
    if (ok && etapa === "escribir") { try { fs.writeFileSync(path.join(carpetaDe(id), ".escena_escrita"), new Date().toISOString()); fs.rmSync(path.join(carpetaDe(id), ".escena_comprobada"), { force: true }); } catch (x) {} }
    emitir({ tipo: "fin", ok, codigo: code, etapa, informe: (final || err).slice(0, 1500), cancelada: !!(t && t.cancelada), ...(limite ? { limite } : {}), ...(parar ? { parar: true } : {}) }, yo);
    if (ligera) { if (ligeras.get(id) === yo) ligeras.delete(id); } else if (tarea === yo) tarea = null;
    trasEtapa(t, id, ok, etapa);
  };
  proc.on("close", alCerrar);
  // (30-11) si Claude ni arranca, se cierra la tarea limpiamente (antes el hueco quedaba ocupado y el stdin podía tumbar la app)
  proc.on("error", (e) => { err += "\n" + e.message; setTimeout(() => alCerrar(-1), 2000); });
  proc.stdin.on("error", () => {});
  proc.stdin.end(prompt);
  return { ok: true };
}

// (v3.50) etapas de Claude que acabaron sin estar hechas: id:etapa → { n, faltan, final }
const sinHacer = {};
function faltanDe(etapa, c) {
  try {
    if (esSerie(c)) return etapasDef(c).find(x => x.id === etapa).hecho(c) ? [] : ["dejar hecha la etapa «" + etapa + "» (con su marca .serie_" + etapa + (etapa === "animatic" ? ", animatic.mp4 y miniaturas/1.jpg…" : "") + ")"];
    if (etapa === "guion") return ["titulo.txt", "narracion.txt", "planos.py"].filter(f => !existe(path.join(c, f)));
    if (etapa === "voces") return ["duraciones.json", "audio/voz_final.wav", "audio/mezcla.wav"].filter(f => !existe(path.join(c, f)));
    if (etapa === "escribir") {
      const f = [];
      if (!existe(path.join(c, "rodar.py"))) f.push("rodar.py");
      if (faltanCifras(c)) f.push("contadores.py (el guion lleva cifras)");
      return f;
    }
    if (etapa === "escena") {
      const f = [];
      if (!existe(path.join(c, "rodar.py"))) f.push("rodar.py");
      else if (!todasFotos(c)) f.push("fotos de todos los planos (python rodar.py fotos all)");
      if (faltanCifras(c)) f.push("contadores.py (el guion lleva cifras)");
      return f;
    }
  } catch (e) {}
  return [];
}

function instrucciones(n) { return leer(path.join(raiz(), "tools", "estudio", n + ".md"), ""); }

function promptEtapa(id, etapa, nota) {
  const c = carpetaDe(id), est = estudioDe(c);
  const rel = path.relative(raiz(), c).replace(/\\/g, "/");
  if (serie.esIdea(est.idea)) {
    const pv = sinHacer[id + ":" + etapa];
    return serie.prompt({ raiz: raiz(), c, cap: serie.capDe(est.idea), etapa, nota, reglas: instrucciones("reglas"), serie: instrucciones("serie"), previo: pv ? pv.final : "" });
  }
  const base = etapa === "animatic" ? "escena" : etapa;   // los cambios del animatic se hacen en la escena
  if (base === "escena") apartarBlender(c);                // v3.47.0: lo empezado en Blender se rehace en Roblox
  // (v3.48.2) escena hecha salvo las cifras: solo se pide eso, sin rehacer nada
  const soloCifras = (etapa === "escena" || etapa === "escribir") && !nota && existe(path.join(c, "rodar.py")) && todasFotos(c) && faltanCifras(c);
  // v3.41.1: las REGLAS (todo lo que el usuario ha pedido) van delante de cada etapa, también en el ordenador, sin memoria
  let p = instrucciones("reglas") + "\n\n---\n\n" + instrucciones(base) + `\n\n---\nHISTORIA: ${rel} (número ${numDe(id)}).\n`;
  if (est.idea) p += "IDEA ELEGIDA:\n" + JSON.stringify(est.idea, null, 1) + "\n";
  if (nota) p += `\nNOTA DEL USUARIO (aplícala por encima de todo):\n${nota}\n`;
  // (v3.51) el esqueleto de rodar.py lo escribe la app (estructura, sitios, luces, actos y un encuadre por plano): en la 24
  // Claude tardó 8 min solo en teclearlo; ahora rellena los «# TODO»
  let esqueleto = false;
  if (etapa === "escribir" && !nota && !existe(path.join(c, "rodar.py")) && existe(path.join(c, "planos.py")) && existe(path.join(c, "duraciones.json"))) {
    try {
      const r = require("child_process").spawnSync("python", [path.join(raiz(), "tools", "roblox", "esqueleto.py"), c],
        { cwd: raiz(), env: { ...process.env, PYTHONIOENCODING: "utf-8" }, windowsHide: true, timeout: 60000, encoding: "utf8" });
      esqueleto = r.status === 0 && existe(path.join(c, "rodar.py"));
      registro.anotar("historias", (esqueleto ? "esqueleto de rodar.py escrito para " : "no se pudo escribir el esqueleto de rodar.py de ") + id, { salida: String((r.stdout || "") + (r.stderr || "")).slice(-300) });
    } catch (x) {}
  }
  // (v3.50) la escena en dos etapas: escribir (sin Studio, en paralelo) y comprobar en Studio (por turnos)
  if (etapa === "escribir" && !soloCifras) p += `\nESTA ETAPA ES «ESCRIBIR ESCENA», SIN ROBLOX STUDIO (otras historias pueden estar usándolo ahora mismo).
Haz los pasos 1-5b: rodar.py, los módulos de objetos NUEVOS de la historia (roblox/pueblo/<Nombre>.luau) y contadores.py si
el guion lleva cifras. NO ejecutes rodar.py (fotos, revisar ni final), choques.py ni medir.py: se niegan en esta etapa. Las
fotos y los arreglos los hace la etapa siguiente («Escena») en cuanto Studio quede libre. Para comprobar lo que escribes, solo:
python -c "import ast; ast.parse(open('${rel}/rodar.py', encoding='utf-8').read())" y, si hay cifras,
python tools/contadores.py ${rel}. NO edites archivos comunes del kit (tools/, roblox/pueblo/ que no sean tuyos, construir.py):
solo los de esta historia y su módulo nuevo. Si rodar.py ya existe (una escritura anterior a medias), complétalo sin
empezar de cero. Al terminar, di los objetos nuevos, los sitios y los planos más delicados (para quien lo compruebe).\n`;
  if (esqueleto) p += `\nrodar.py YA TIENE EL ESQUELETO (lo ha escrito la app desde planos.py, duraciones.json y sitios.md): cabecera, actos,
un sitio y una luz de partida por set, el reparto mínimo y cada plano con Random colocado y un encuadre de partida variado.
NO lo reescribas entero: rellena los «# TODO» con EDICIONES (quién sale en cada plano, qué hace, objetos y decorado, los
sitios que no son la plaza y los ajustes de cámara que pida la acción). Mantén la variedad de encuadres que ya trae.\n`;
  if (etapa === "escena" && !nota && !soloCifras && existe(path.join(c, ".escena_escrita"))) p += `\nrodar.py YA ESTÁ ESCRITO (etapa «Escribir escena»): NO lo
reescribas ni explores el pueblo. Lee rodar.py, empieza directamente por el paso 6 (python rodar.py fotos all) y sigue con
el 7, con las rondas de TIEMPO. Corrige solo lo que salga mal.\n`;
  if (etapa === "escena") p += `\nLÍMITE DE RONDAS (lo aplica el motor): las rondas 1 y 2 de fotos son libres; la 3 y la 4, como mucho 8 planos y solo
con fallos GRAVES; desde la 5, rodar.py se niega y la escena se da por buena. En choques, lo marcado como «roce» no se
arregla. Cuando termines, termina: no busques la perfección en detalles que no se ven en el Short.\n`;
  const prev = sinHacer[id + ":" + etapa];
  if (prev) p += `
OJO, INTENTO ANTERIOR: terminaste sin dejar hecha esta etapa. Falta: ${prev.faltan.join(", ")}.
Lo que respondiste entonces: «${prev.final}». Hazla ENTERA ahora. Si algo de verdad te lo impide (una clave, un servicio
caído), no termines «bien»: explica el problema en tu respuesta final empezando por «ERROR:».
`;
  if (soloCifras) p += `\nESTA ESCENA YA ESTÁ HECHA (rodar.py y todas las fotos): SOLO FALTA contadores.py, que el guion pide. Escríbelo
según el guion (una función por plano con cifras; los nombres de los personajes los dice python tools/contadores.py ${rel}),
comprueba dos o tres planos con python tools/contadores.py ${rel} sXX y no rehagas ni cambies nada más.\n`;
  return p;
}

/** Ejecuta una etapa (y, con «avanzar solo», las siguientes hasta una revisión o el final). */
function correrEtapa(sender, id, etapaId, nota, encadenar) {
  const c0 = carpetaDe(id), deSerie = esSerie(c0), e = etapasDef(c0).find(x => x.id === etapaId);
  if (!e) throw new Error("etapa no válida");
  const seguir = encadenar ? (ok, snd) => { if (ok) avanzar(snd, id, true); } : null;
  if (deSerie) {
    if (!serie.puede(raiz())) return { ok: false, error: "Los capítulos de «SIN GUION» se hacen en el equipo que tiene su mundo de Roblox (el Portátil)" };
    if (nota) serie.borrarMarcas(c0, etapaId);
  }
  if (etapaId === "animatic" && nota && !deSerie) {
    // cambios del animatic: Claude corrige la escena y rehace las fotos; después se vuelve a montar el animatic
    return lanzarAgente(sender, id, "escena", promptEtapa(id, "animatic", nota), (ok, snd) => { if (ok) lanzar(snd, id, e.args, "animatic", seguir); });
  }
  // (1-12, él: «las voces ya no las hacemos con ElevenLabs: las hacemos con la voz de esqueleto de Fish Audio») la etapa de
  // voces necesita la clave de fish.audio (el narrador). ElevenLabs ya no la frena: solo hace frases de personajes, efectos
  // nuevos y de plan B si fish.audio falla (tools/estudio/voces.md); si le falta, Claude lo dice en su informe.
  if (etapaId === "voces" && errorFish()) {
    const err = errorFish();
    try { sender.send("historias-progreso", { id, tipo: "fin", ok: false, bloqueada: true, etapa: "voces", informe: err + ": ponla en RandomHistorias → Ajustes y pulsa «Seguir»." }); } catch (x) {}
    return { ok: false, error: err };
  }
  if (e.tipo === "agente") return lanzarAgente(sender, id, etapaId, promptEtapa(id, etapaId, nota), seguir);
  return lanzar(sender, id, e.args, etapaId, seguir);
}

// historias que esperan a que termine lo que está en marcha (un solo trabajo pesado a la vez en cada equipo)
const cola = [];
function sacarDeCola(sender) {
  if (!cola.length || !sender || sender.isDestroyed()) return;
  // (v3.48) la primera que pueda empezar ya: con el render de fondo, las que usan Studio esperan y pasan las demás
  for (let i = 0; i < cola.length; i++) {
    const id = cola[i];
    let s = null; try { s = siguiente(id); } catch (e) {}
    const et = s && s.etapa && s.etapa.id;
    if (enMarcha(id)) continue;
    if (fondo && USAN_STUDIO.includes(et)) continue;
    if (tarea && !LIGERAS.includes(et) && !(et === "render" && puedeFondo())) continue;
    cola.splice(i, 1);
    avanzar(sender, id, true);
    return;
  }
}

function avanzar(sender, id, auto) {
  const s = siguiente(id);
  const et = s.etapa && s.etapa.id;
  // (v3.48) el render puede ir de fondo aunque haya otra tarea; lo que usa Studio espera al render de fondo
  const libre = !enMarcha(id) && !(fondo && USAN_STUDIO.includes(et)) && (!tarea || LIGERAS.includes(et) || (et === "render" && puedeFondo()));
  if (!libre && !s.terminado && !s.espera) {
    if (!cola.includes(id) && !enMarcha(id)) cola.push(id);
    return { ok: true, cola: true, mensaje: fondo && USAN_STUDIO.includes(et) ? "En cola: Roblox Studio está grabando otra historia" : "En cola: empezará cuando termine lo que está en marcha" };
  }
  if (s.terminado || s.espera) { try { sender.send("historias-progreso", { id, tipo: s.terminado ? "terminado" : "espera", etapa: s.espera && s.espera.id }); } catch (e) {} return { ok: true, ...s }; }
  if (auto && !ajustes().avanzarSolo) return { ok: true };
  // (v3.51) «trabajar hasta»: lo que va después de esa etapa espera (sin fallo) hasta que se cambie el ajuste
  if (auto && fueraDeHasta(s.etapa.id)) return { ok: true, hasta: ajustes().hasta };
  if (auto && !esOrigen() && s.etapa.id === "escena")
    return { ok: true, espera: "preparada: decide el reparto" };
  correrEtapa(sender, id, s.etapa.id, null, true);
  return { ok: true, etapa: s.etapa.id };
}

// ------------------------------------------------------------------ relevo (v3.41)
/* Al terminar bien una etapa (guion, voces, escena o animatic), copia de la historia en estudio/_relevo/<id>.tgz, sin lo
 * que se puede volver a generar (render final, cachés); la app la sube a Drive y, si este equipo se apaga, otro equipo
 * la baja y sigue desde ahí. Mientras se prepara, la tarea cuenta como activa (nadie coge otro trabajo a medias). */
const RELEVABLES = ["guion", "voces", "escribir", "escena", "animatic"];
const relevoDir = () => path.join(estudioDir(), "_relevo");
const tarExe = () => path.join(process.env.SystemRoot || "C:\\Windows", "System32", "tar.exe");
let empaquetando = null;
function tar(args) {
  return new Promise((ok) => {
    const p = spawn(tarExe(), args, { windowsHide: true });
    let err = "";
    p.stderr.on("data", d => err += d);
    p.on("error", (e) => ok({ ok: false, error: e.message }));
    p.on("close", (code) => ok(code === 0 ? { ok: true } : { ok: false, error: err.trim().slice(0, 300) || "tar terminó con " + code }));
  });
}
/* v3.45.3: los módulos del kit que usa la historia y que NO vienen del portátil (los creó Claude aquí, p. ej. kit/pasos.py):
 * viajan con el relevo, si no el otro equipo no puede rodarla (la 11 se quedó parada en el portátil por eso). */
function kitPropioDe(id) {
  try {
    const rk = require("./rescatekit.cjs");
    const man = leerJson(path.join(__dirname, "..", "proyecto", "manifiesto.json"), {}) || {};
    const delPortatil = new Set(Object.keys(man.archivos || {}));
    if (esOrigen() || !delPortatil.size) return [];
    const c = path.join(histDir(), id), usados = new Set(), pend = [];
    for (const f of fs.readdirSync(c)) if (f.endsWith(".py")) pend.push(...rk.importados(leer(path.join(c, f), "")));
    while (pend.length) { const n = pend.pop(); if (usados.has(n)) continue; usados.add(n); const k = path.join(raiz(), "kit", n + ".py"); if (existe(k)) pend.push(...rk.importados(leer(k, ""))); }
    return [...usados].map(n => "kit/" + n + ".py").filter(r => !delPortatil.has(r) && existe(path.join(raiz(), r)));
  } catch (e) { return []; }
}
async function instantanea(sender, id, etapa, conRender) {
  try {
    if (!existe(path.join(histDir(), id))) return { ok: false, error: "no existe la historia" };
    fs.mkdirSync(relevoDir(), { recursive: true });
    const out = path.join(relevoDir(), id + ".tgz");
    let guion = null; try { guion = fs.readdirSync(path.join(raiz(), "guiones")).find(n => n.startsWith("historia-" + numDe(id) + "-")); } catch (x) {}
    // (3/11) al pasar una historia a mano («Seguir en…») viajan también los planos ya renderizados: el otro equipo sigue
    // desde el que falta en vez de empezar el render de cero
    const fuera = ["__pycache__", ...(conRender ? [] : ["planos_final"]), "planos_revisar", "_animatic", "historia*_final*.mp4"].flatMap(x => ["--exclude", "*/" + x]);
    empaquetando = id;
    const r = await tar(["-czf", out + ".tmp", ...fuera, "-C", raiz(), "historias/" + id, ...(guion ? ["guiones/" + guion] : []), ...kitPropioDe(id)]);
    if (!r.ok) { try { fs.unlinkSync(out + ".tmp"); } catch (x) {} return { ok: false, error: "tar: " + r.error }; }
    fs.renameSync(out + ".tmp", out);
    registro.anotar("relevo", "copia de " + id + " preparada tras " + etapa + (conRender ? " (con los planos renderizados)" : ""), { kit: kitPropioDe(id) });
    try { if (sender && !sender.isDestroyed()) sender.send("historias-progreso", { id, tipo: "relevo", etapa }); } catch (x) {}
    return { ok: true };
  } catch (e) { return { ok: false, error: e.message }; } finally { if (empaquetando === id) empaquetando = null; }
}
/** Tras una etapa: la copia de relevo (si toca) y luego lo de siempre (la siguiente etapa y la cola). */
/* v3.41.8 VIGILANTE: una etapa de Claude que pasa mucho rato sin dar ninguna señal (p. ej. esperando en un bucle a un
 * archivo que no llega) se corta y se reintenta sola a los 2 min, como cualquier fallo. Lo de Roblox puede tardar
 * de verdad (fotos de 60 planos), así que con Roblox se le dan 45 min; con lo demás, 30. */
function huellaCarpeta(id) {
  // (v3.41.9) algo cambia en la carpeta de la historia = la herramienta sigue trabajando aunque Claude no escriba nada
  try {
    const c = path.join(histDir(), id);
    let m = fs.statSync(c).mtimeMs;
    for (const n of fs.readdirSync(c)) { try { m = Math.max(m, fs.statSync(path.join(c, n)).mtimeMs); } catch (e) {} }
    return m;
  } catch (e) { return 0; }
}
// v3.45.9: un render que pasa 30 min sin dar NINGUNA señal (cada plano escribe al empezar y al terminar; uno normal tarda
// 1-5 min) se ha colgado: se corta y se reintenta solo a los 2 min, y los planos ya hechos se guardan
// (30-11) y cualquier otra etapa de la cadena (un animatic colgado ocupaba el hueco para siempre): 20 min quieta, contando
// como señal también los archivos que cambian en su carpeta (el montaje con ffmpeg escribe sin decir nada)
setInterval(() => {
  for (const t of [tarea, fondo]) {
    if (!t || t.tipo !== "cadena" || !t.proc || t.atascada) continue;
    const render = t.etapa === "render";
    if (!render) { const h = huellaCarpeta(t.id); if (h !== t.huellaCarpeta) { t.huellaCarpeta = h; t.actividad = Date.now(); } }
    const quieto = Date.now() - (t.actividad || t.inicio);
    if (quieto < (render ? 30 : 20) * 60000) continue;
    t.atascada = Math.round(quieto / 60000);
    t.lineas.push("!! Colgado: " + t.atascada + " min sin avanzar en " + (render ? "el render (último plano: " + ((t.render || {}).plano || "ninguno") + ")" : (t.etapa || "la cadena")) + ". Se corta y se reintenta.");
    try { spawn("taskkill", ["/PID", String(t.proc.pid), "/T", "/F"], { windowsHide: true }); } catch (e) {}
  }
}, 60000);
setInterval(() => {
  for (const t of [tarea, ...ligeras.values()]) {
    if (!t || t.tipo !== "agente" || !t.proc || t.atascada) continue;
    const h = huellaCarpeta(t.id);
    if (h !== t.huellaCarpeta) { t.huellaCarpeta = h; t.actividad = Date.now(); }
    const quieto = Date.now() - (t.actividad || t.inicio);
    if (quieto < (/^Roblox/.test(t.accion || "") ? 45 : 30) * 60000) continue;
    t.atascada = Math.round(quieto / 60000);
    try { spawn("taskkill", ["/PID", String(t.proc.pid), "/T", "/F"], { windowsHide: true }); } catch (e) {}
    barrerSerie(t);
  }
}, 60000);

// v3.41.4: con una actualización esperando, al terminar la etapa en marcha no se encadena la siguiente (la app se
// actualiza y, al volver, la historia sigue sola por donde iba)
let sinEncadenar = false;
ipcMain.handle("historias-pausar-encadenado", async (e, v) => { sinEncadenar = !!v; return { ok: true }; });
function trasEtapa(t, id, ok, etapa) {
  const seguir = () => {
    if (sinEncadenar) return;
    if (t && t.alTerminar) setTimeout(() => t.alTerminar(ok, t.sender), 200);
    setTimeout(() => sacarDeCola(t && t.sender), 1500);
  };
  let hecha = false;
  try { const c = carpetaDe(id), e = etapasDef(c).find(x => x.id === etapa); hecha = !!(e && e.hecho(c)) && !esSerie(c); } catch (x) {}   // (un capítulo no pasa a otro equipo: solo el Portátil tiene su mundo)
  if (ok && hecha && RELEVABLES.includes(etapa)) instantanea(t && t.sender, id, etapa).finally(seguir);
  else seguir();
}
/** Aparta la copia local de una historia que siguió otro equipo (no se borra: historias/_relevadas). */
function apartar(id) {
  const c = path.join(histDir(), id);
  if (!existe(c)) return { ok: true };
  const dest = path.join(histDir(), "_relevadas", id + "-" + Date.now());
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.renameSync(c, dest);
  return { ok: true, a: dest };
}
// v3.41.2: copia al momento (al pasar una historia preparada al portátil, con las revisiones ya aprobadas)
/* v3.45.10: ¿ha cambiado algo de la historia desde «fecha» (la de su copia en Drive)? Lo que no viaja en la copia o se
 * rehace solo (planos renderizados, registros, estado de la cadena, informes) no cuenta. */
ipcMain.handle("estudio-cambiado-desde", async (e, id, fecha) => {
  try {
    const c = carpetaDe(id), desde = Date.parse(fecha);
    if (!desde) return { ok: false };
    const fuera = /^(planos_final|planos_revisar|_animatic|__pycache__|cadena_log)$|^(cadena_estado|estudio)\.json$|^historia\d*_final/;
    let ultimo = 0, quien = "";
    const ver = (d, nivel) => { for (const n of fs.readdirSync(d)) { if (nivel === 0 && fuera.test(n)) continue; if (n === "__pycache__") continue;
      const x = path.join(d, n), st = fs.statSync(x);
      if (st.isDirectory()) ver(x, nivel + 1); else if (st.mtimeMs > ultimo) { ultimo = st.mtimeMs; quien = path.relative(c, x); } } };
    ver(c, 0);
    // (un minuto de margen: la copia se hace justo al acabar la etapa)
    return { ok: true, cambiado: ultimo > desde + 60000, ultimo: new Date(ultimo).toISOString(), archivo: quien };
  } catch (x) { return { ok: false, error: x.message }; }
});
ipcMain.handle("estudio-relevo-preparar", async (e, id, conRender) => {
  if (!/^\d{2,3}_[\w-]+$/.test(String(id))) return { ok: false, error: "historia no válida" };
  // v3.41.8: se puede con otra historia en marcha (la copia es solo leer y comprimir); con esta misma, no
  if (enMarcha(id) || empaquetando) return { ok: false, error: enMarcha(id) ? "Esa historia está en marcha" : "Ya se está empaquetando otra copia (" + empaquetando + ")" };
  const r = await instantanea(null, id, "voces", !!conRender);
  // (30-11) solo vale la copia que se acaba de hacer: con un .tgz viejo en la carpeta se daba por buena y se subía la vieja
  return r && r.ok && existe(path.join(relevoDir(), id + ".tgz")) ? { ok: true } : { ok: false, error: "No se pudo preparar la copia" + (r && r.error ? ": " + r.error : "") };
});
ipcMain.handle("estudio-relevo-subir", async (e, id, token) => {
  const f = path.join(relevoDir(), String(id) + ".tgz");
  if (!/^\d{2,3}_[\w-]+$/.test(String(id)) || !existe(f)) return { ok: false, error: "No hay copia de relevo" };
  try { const r = await drive.subir(token, f, ["RandomStudio", "RandomHistorias", "_Relevo"]); return { ok: true, archivo: r.id, md5: r.md5, tam: r.tam }; }
  catch (x) { return { ok: false, error: x.message }; }
});
ipcMain.handle("estudio-relevo-recibir", async (e, id, token, archivo, md5) => {
  if (!/^\d{2,3}_[\w-]+$/.test(String(id)) || !archivo) return { ok: false, error: "Relevo no válido" };
  // (v3.51) se puede recibir una historia aunque el equipo esté con OTRA (son carpetas distintas): la 25 se perdió porque
  // el ordenador estaba con la escena de la 24 y el pase se dio por fallido
  if (empaquetando || enMarcha(id)) return { ok: false, error: enMarcha(id) ? "Esa historia está en marcha aquí" : "Se está empaquetando otra copia" };
  const f = path.join(relevoDir(), "recibido-" + id + ".tgz");
  try {
    fs.mkdirSync(relevoDir(), { recursive: true });
    try { await drive.bajar(token, archivo, f, md5 || null); }
    catch (x) {
      // (22-12, la 84 y la 86) la copia se había vuelto a subir (otra etapa) y el pedido llevaba aún la huella de la anterior:
      // se daba por mala y la historia se quedaba «fallida». Vale la que hay ahora en Drive, comprobada con SU huella
      if (!/no es id[ée]ntica/i.test(x.message || "")) throw x;
      const r = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(archivo) + "?fields=md5Checksum&supportsAllDrives=true", { headers: { Authorization: "Bearer " + token } });
      const ahora = r.ok ? (await r.json()).md5Checksum : null;
      if (!ahora || ahora === md5) throw x;
      await drive.bajar(token, archivo, f, ahora);
      registro.anotar("relevo", "la copia de " + id + " era más nueva que la apuntada en el pedido: se usa la nueva");
    }
    // (v3.42) se abre en un temporal y solo si va bien se aparta la copia local y se mueve la nueva a su sitio
    const tmp = path.join(relevoDir(), "tmp-" + id);
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    const r = await tar(["-xzf", f, "-C", tmp]);
    try { fs.unlinkSync(f); } catch (x) {}
    // (30-11) una copia hecha antes de renumerar (56_x → 55_x) trae historias/56_x: vale la del mismo nombre tras el número
    let dentro = path.join(tmp, "historias", id), deNum = null;
    if (r.ok && !existe(dentro)) { try { const otra = fs.readdirSync(path.join(tmp, "historias")).find(n => /^\d{2,3}_/.test(n) && restoDe(n) === restoDe(id)); if (otra) { dentro = path.join(tmp, "historias", otra); deNum = numDe(otra); } } catch (x) {} }
    if (!r.ok || !existe(dentro)) { fs.rmSync(tmp, { recursive: true, force: true }); registro.anotar("relevo", "no se pudo abrir la copia de " + id + ": " + (r.error || "vacía")); return { ok: false, error: "No se pudo abrir la copia: " + (r.error || "vacía") }; }
    apartar(id);
    fs.renameSync(dentro, path.join(histDir(), id));
    if (deNum) registro.anotar("relevo", "la copia de " + id + " venía con el número de antes (" + deNum + "): se pone con el de ahora");
    registro.anotar("relevo", "recibida la copia de " + id + " de otro equipo (la local, si la había, queda en _relevadas)");
    // (v3.47.3) los módulos kit/*.py de Blender que traiga el relevo de una historia antigua ya no se ponen
    if (false) try { for (const k of fs.readdirSync(path.join(tmp, "kit"))) { const d = path.join(raiz(), "kit", k); if (k.endsWith(".py") && !existe(d)) fs.renameSync(path.join(tmp, "kit", k), d); } } catch (x) {}
    try { for (const g of fs.readdirSync(path.join(tmp, "guiones"))) { fs.mkdirSync(path.join(raiz(), "guiones"), { recursive: true });
      const g2 = deNum && g.startsWith("historia-" + deNum + "-") ? "historia-" + numDe(id) + "-" + g.slice(("historia-" + deNum + "-").length) : g;
      fs.renameSync(path.join(tmp, "guiones", g), path.join(raiz(), "guiones", g2)); } } catch (x) {}
    fs.rmSync(tmp, { recursive: true, force: true });
    return { ok: true };
  } catch (x) { return { ok: false, error: x.message }; }
});
ipcMain.handle("estudio-relevo-borrar", async (e, id, token, archivo) => {
  try { fs.unlinkSync(path.join(relevoDir(), String(id).replace(/[^\w-]/g, "") + ".tgz")); } catch (x) {}
  if (!archivo) return { ok: true };
  try { await drive.borrar(token, String(archivo)); return { ok: true }; } catch (x) { return { ok: false, error: x.message }; }
});
ipcMain.handle("estudio-relevada", async (e, id) => {
  if (!/^\d{2,3}_[\w-]+$/.test(String(id))) return { ok: false, error: "historia no válida" };
  if (enMarcha(id)) return { ok: false, error: "Está en marcha aquí" };
  const i = cola.indexOf(id); if (i >= 0) cola.splice(i, 1);
  try { return apartar(id); } catch (x) { return { ok: false, error: x.message }; }
});
/* v3.41.3 BASE: los recursos del proyecto que no son código (efectos, música, fuentes, texturas, biblioteca 3D; ~45 MB).
 * El portátil (origen) los sube a Drive cuando cambian y publica su huella; los demás equipos los bajan si la suya es otra.
 * Sin ellos, el ordenador no podía mezclar el sonido ni montar, y Claude improvisaba (y se quedaba en bucle). */
/* v3.42 (tanda 2 de la revisión): DOS paquetes, para que un retoque del kit no vuelva a subir 50 MB:
 *  - «base»: los recursos fijos (efectos, música, fuentes, texturas, biblioteca 3D; ~45 MB). Cambia casi nunca.
 *  - «kit»: el KIT VIVO (kit, herramientas, plantilla, guías; ~1 MB): lo que Claude mejora en el portátil llega al ordenador
 *    en minutos sin esperar a otra versión de RandomStudio.
 * La huella es por CONTENIDO (no por fecha), así que tocar y deshacer no sube nada. */
const PARTES = {
  // (v3.47.0) sin texturas ni biblioteca de Blender: ya no se usa (archivadas en E:/A RdeRandom/_archivo_blender)
  base: ["assets/fuentes", "assets/roblox", "assets/musica", "assets/sfx", "historias/01_bostezo/fuentes"],
  // roblox: el pueblo por código (Luau) y el sombrero, para grabar en Roblox Studio desde cualquier equipo
  // (v3.47.1) sin kit/ de Blender: con él en la lista, un equipo con la 3.46 lo devolvía al otro (cada equipo lo archiva al arrancar)
  kit: ["tools", "roblox", "historias/_plantilla", "guiones/prompt-produccion.md", "guiones/canal_nuevo.md"],
};
const baseDir = () => path.join(estudioDir(), "_base");
// (1-12) recorría y leía toda la base y el kit DE GOLPE: 1,8 s con la app congelada cada vez que se miraba (vigía de
// tirones). Ahora cede el turno cada 25 archivos.
async function huellaDe(cual) {
  const crypto = require("crypto"), h = crypto.createHash("sha1");
  let n = 0;
  const archivo = async (f, rel) => { const st = fs.statSync(f);
    // el kit por contenido (es pequeño); la base por tamaño (son archivos grandes que no se editan)
    h.update(rel + "|" + (cual === "kit" ? crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex") : st.size) + "\n");
    if (++n % 25 === 0) await ceder(); };
  const ver = async (d) => { let ns = []; try { ns = fs.readdirSync(d).sort(); } catch (e) { return; }
    for (const nm of ns) { if (nm === "__pycache__" || nm.endsWith(".pyc")) continue; const f = path.join(d, nm); if (fs.statSync(f).isDirectory()) await ver(f); else await archivo(f, path.relative(raiz(), f).replace(/\\/g, "/")); } };
  for (const p of PARTES[cual]) { const f = path.join(raiz(), p); if (!existe(f)) continue; if (fs.statSync(f).isFile()) await archivo(f, p); else await ver(f); }
  return h.digest("hex").slice(0, 16);
}
const esOrigen = () => existe(path.join(raiz(), ".origen_kit"));
const prefijo = (cual) => (cual === "kit" ? "kit_" : cual === "clon" ? "clon_" : "");
const jsonDe = (cual, que) => leerJson(path.join(baseDir(), prefijo(cual) + que + ".json"), null);
// (5-12, 4.47.1) tercer paquete, «clon»: el montaje de los brutos de los negocios (ver clonkit.cjs). Lo sube el portátil
const clonkit = require("./clonkit.cjs");
// (5-12, 4.47.2) el origen del «clon» es SOLO el portátil (el de la marca .origen_kit del kit): en 4.47.1 el Ordenador, al
// instalar el paquete en su E:\A RdeRandom\RandomClon, pasó a «tener el clon» y lo resubió a Drive incompleto (45 MB)
const origenClon = () => esOrigen() && clonkit.esOrigenClon();
let clonInstalando = false;
ipcMain.handle("base-estado", async () => {
  try {
    const o = esOrigen(), oc = origenClon();
    return { ok: true, origen: o,
      huella: o ? await huellaDe("base") : null, subida: jsonDe("base", "subida"), instalada: jsonDe("base", "instalada"),
      huellaKit: o ? await huellaDe("kit") : null, subidaKit: jsonDe("kit", "subida"), instaladaKit: jsonDe("kit", "instalada"),
      origenClon: oc, huellaClon: oc ? await clonkit.huella() : null, subidaClon: jsonDe("clon", "subida"),
      instaladaClon: jsonDe("clon", "instalada"), puedeMontar: clonkit.puedeMontar() };
  } catch (e) { return { ok: false, error: e.message }; }
});
async function subirClon(token) {
  if (!origenClon()) return { ok: false, error: "Solo lo sube el portátil" };
  try {
    fs.mkdirSync(baseDir(), { recursive: true });
    const tmp = path.join(baseDir(), "clon_paquete"), f = path.join(baseDir(), "clon.tgz"), huella = await clonkit.huella();
    clonkit.preparar(tmp);
    const r = await tar(["-czf", f, "-C", tmp, "."]);
    fs.rmSync(tmp, { recursive: true, force: true });
    if (!r.ok) return r;
    const up = await drive.subir(token, f, ["RandomStudio", "RandomHistorias", "_Base"]);
    const info = { archivo: up.id, md5: up.md5, tam: up.tam, huella, fecha: new Date().toISOString() };
    escribirJson(path.join(baseDir(), "clon_subida.json"), info);
    try { fs.unlinkSync(f); } catch (x) {}
    registro.anotar("kit", "subido a Drive el paquete «clon» del montaje (" + Math.round(up.tam / 1048576) + " MB)", { huella });
    return { ok: true, ...info };
  } catch (x) { return { ok: false, error: x.message }; }
}
async function instalarClon(token, info) {
  if (origenClon()) return { ok: false, error: "El portátil es el origen" };
  let montando = false; try { const m = await require("./cola.cjs").ocupadaCola(); montando = !!m; } catch (x) {}
  if (montando || clonInstalando) return { ok: false, error: "Se está montando un vídeo: se instala al acabar" };
  clonInstalando = true;
  try {
    const dir = clonkit.clonDir(), f = path.join(baseDir(), "clon.tgz");
    fs.mkdirSync(baseDir(), { recursive: true }); fs.mkdirSync(dir, { recursive: true });
    await drive.bajar(token, String(info.archivo), f, info.md5 || null);
    const r = await tar(["-xzf", f, "-C", dir]);
    try { fs.unlinkSync(f); } catch (x) {}
    registro.anotar("kit", (r.ok ? "instalado" : "NO se pudo instalar") + " el paquete «clon» (el montaje de los brutos) en " + dir + (r.ok ? "" : ": " + r.error), { huella: info.huella });
    if (!r.ok) return r;
    escribirJson(path.join(baseDir(), "clon_instalada.json"), { huella: info.huella, fecha: new Date().toISOString(), origen: info.fecha });
    return { ok: true };
  } catch (x) { return { ok: false, error: x.message }; } finally { clonInstalando = false; }
}
ipcMain.handle("base-subir", async (e, token, cual) => {
  if (cual === "clon") return subirClon(token);
  cual = cual === "kit" ? "kit" : "base";
  if (!esOrigen()) return { ok: false, error: "Solo la sube el portátil" };
  try {
    fs.mkdirSync(baseDir(), { recursive: true });
    const f = path.join(baseDir(), cual + ".tgz"), huella = await huellaDe(cual);
    const r = await tar(["-czf", f, "--exclude", "*/__pycache__", "--exclude", "*.pyc", "-C", raiz(), ...PARTES[cual].filter(p => existe(path.join(raiz(), p)))]);
    if (!r.ok) return r;
    const up = await drive.subir(token, f, ["RandomStudio", "RandomHistorias", "_Base"]);
    const info = { archivo: up.id, md5: up.md5, tam: up.tam, huella, fecha: new Date().toISOString() };
    escribirJson(path.join(baseDir(), (cual === "kit" ? "kit_" : "") + "subida.json"), info);
    try { fs.unlinkSync(f); } catch (x) {}
    if (cual === "kit") kitc.trasSubirKitVivo(raiz(), PARTES.kit);     // (3-11) lo que acaba de salir ya es común
    registro.anotar("kit", "subido a Drive el paquete «" + cual + "» (" + Math.round(up.tam / 1024) + " KB)", { huella });
    return { ok: true, ...info };
  } catch (x) { return { ok: false, error: x.message }; }
});
ipcMain.handle("base-instalar", async (e, token, info, cual) => {
  if (cual === "clon") return info && info.archivo ? instalarClon(token, info) : { ok: false, error: "Sin paquete" };
  cual = cual === "kit" ? "kit" : "base";
  if (esOrigen()) return { ok: false, error: "El portátil es el origen" };
  if (!info || !info.archivo) return { ok: false, error: "Sin paquete" };
  // (v3.49.1) también con un render de fondo (cada acto carga el kit al empezar); nunca con Claude u otra cadena en marcha:
  // si no, el Claude de un equipo ocupado editaba archivos VIEJOS del kit y al mandarlos pisaba los nuevos (3-11)
  // (30-11) ni con tareas ligeras de Claude (guion, voces, escribir): también editan archivos del kit
  if (tarea || empaquetando || ligeras.size) { kitEsperando = true; return { ok: false, error: "Hay una tarea en marcha" }; }
  try {
    fs.mkdirSync(baseDir(), { recursive: true });
    const f = path.join(baseDir(), cual + ".tgz");
    await drive.bajar(token, String(info.archivo), f, info.md5 || null);
    const listaAntes = cual === "kit" ? kitLista() : null;     // (3-11) la de antes de instalar: con la nueva no se apartaba nada
    const r = cual === "kit" ? await instalarKitVivo(f) : await tar(["-xzf", f, "-C", raiz()]);
    if (r.ok && cual === "kit") { limpiarRestos(f, listaAntes); kitc.trasKitVivo(raiz()); rescatarKit(); }
    try { fs.unlinkSync(f); } catch (x) {}
    if (r.ok && cual === "kit") kitEsperando = false;
    registro.anotar("kit", (r.ok ? "instalado" : "NO se pudo instalar") + " el paquete «" + cual + "» del portátil" + (r.ok && cual === "kit" && r.guardados && r.guardados.length ? " (se quedan los cambiados aquí: " + r.guardados.join(", ") + ")" : "") + (r.ok ? "" : ": " + r.error), { huella: info.huella });
    if (!r.ok) return r;
    escribirJson(path.join(baseDir(), (cual === "kit" ? "kit_" : "") + "instalada.json"), { huella: info.huella, fecha: new Date().toISOString(), origen: info.fecha });
    return { ok: true };
  } catch (x) { return { ok: false, error: x.message }; }
});
// v3.42.3: al instalar el kit vivo se borran los archivos del kit que ya no existen en el portátil (un módulo renombrado o
// una herramienta quitada se quedaban aquí para siempre y Claude podía seguir usándolos). Solo dentro de las carpetas del kit.
// v3.45.3: borraba TAMBIÉN lo que Claude había creado en este equipo (kit/escuela.py de la historia 13) y el ordenador ya
// no podía renderizar. Ahora solo se quita lo que vino de un kit anterior del portátil y ya no está en el nuevo, y no se
// borra: se aparta a _kit_local/<fecha>/ (de ahí lo recupera el rescate si una historia lo usa).
/* v3.45.7: lo que se instaló del kit vivo del portátil, con la huella de cada archivo: { "kit/x.py": sha256 } (antes era una
 * lista de nombres, sin huella: esos cuentan como «sin tocar aquí»). */
const kitListaF = () => path.join(baseDir(), "kit_lista.json");
function kitLista() { const l = leerJson(kitListaF(), {}) || {}; return Array.isArray(l) ? Object.fromEntries(l.map(n => [n, null])) : l; }
const shaArchivo = (p) => { try { return require("crypto").createHash("sha256").update(fs.readFileSync(p)).digest("hex"); } catch (e) { return null; } };
/* v3.45.7: el kit vivo, archivo a archivo. Si un archivo se cambió AQUÍ desde la última vez (p. ej. Claude arregló
 * kit/escuela.py para un render), no se pisa: se queda el de aquí, que viaja al portátil como kit propio y vuelve después
 * dentro del kit vivo. Antes «tar -x» lo sobrescribía todo y deshacía el arreglo. */
async function instalarKitVivo(tgz) {
  const tmp = path.join(baseDir(), "kit_vivo_tmp");
  try {
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    const r = await tar(["-xzf", tgz, "-C", tmp]);
    if (!r.ok) return r;
    const lista = kitLista(), nueva = {}, guardados = [];
    const ver = (d) => { for (const n of fs.readdirSync(d)) { const x = path.join(d, n); if (fs.statSync(x).isDirectory()) { ver(x); continue; }
      const rel = path.relative(tmp, x).split(path.sep).join("/"), dst = path.join(raiz(), rel);
      const nuevo = shaArchivo(x), local = existe(dst) ? shaArchivo(dst) : null;
      nueva[rel] = nuevo;
      const cambiadoAqui = local && local !== nuevo && lista[rel] && local !== lista[rel];
      if (cambiadoAqui) { guardados.push(rel); continue; }
      if (local !== nuevo) { fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(x, dst); } } };
    ver(tmp);
    escribirJson(kitListaF(), nueva);
    if (guardados.length) console.log("kit vivo: se quedan los cambiados aquí:", guardados);
    return { ok: true, guardados };
  } catch (x) { return { ok: false, error: x.message }; }
  finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (x) {} }
}
function limpiarRestos(tgz, listaAntes) {
  try {
    const dentro = new Set(require("child_process").execFileSync(tarExe(), ["-tzf", tgz], { encoding: "utf8", windowsHide: true, maxBuffer: 64 << 20 })
      .split(/\r?\n/).map(x => x.replace(/^\.\//, "").replace(/\/$/, "")).filter(Boolean));
    const antes = new Set(Object.keys(listaAntes || kitLista()));
    const apartados = [];
    const sello = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const ver = (d) => { let ns = []; try { ns = fs.readdirSync(d); } catch (e) { return; }
      for (const n of ns) { if (n === "__pycache__" || n.endsWith(".pyc")) continue; const f = path.join(d, n);
        const rel = path.relative(raiz(), f).split(path.sep).join("/");
        if (fs.statSync(f).isDirectory()) { ver(f); continue; }
        if (!dentro.has(rel) && antes.has(rel)) {
          try { const bk = path.join(raiz(), "_kit_local", sello, rel); fs.mkdirSync(path.dirname(bk), { recursive: true }); fs.renameSync(f, bk); apartados.push(rel); } catch (e) {}
        } } };
    for (const p of PARTES.kit) { const f = path.join(raiz(), p); if (existe(f) && fs.statSync(f).isDirectory()) ver(f); }
    if (apartados.length) registro.anotar("kit", "apartados a _kit_local/" + sello + " los archivos que el portátil ya no tiene: " + apartados.join(", "));
  } catch (e) {}
}
// v3.42: la fuente de los subtítulos (Lilita One) instalada para este usuario (sin administrador), por si el equipo no la
// tiene: los subtítulos la buscan en las fuentes de Windows y sin ella la etapa Animatic fallaba
function asegurarFuentes() {
  try {
    const src = path.join(raiz(), "assets", "fuentes");
    if (!existe(src)) return;
    const dest = path.join(process.env.LOCALAPPDATA || "", "Microsoft", "Windows", "Fonts");
    fs.mkdirSync(dest, { recursive: true });
    for (const n of fs.readdirSync(src).filter(x => /\.(ttf|otf)$/i.test(x))) {
      if (existe(path.join(process.env.SystemRoot || "C:\\Windows", "Fonts", n)) || existe(path.join(dest, n))) continue;
      fs.copyFileSync(path.join(src, n), path.join(dest, n));
      const nombre = n.replace(/\.(ttf|otf)$/i, "").replace(/-Regular$/, "").replace(/([a-z])([A-Z])/g, "$1 $2") + " (TrueType)";
      spawn("reg", ["add", "HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Fonts", "/v", nombre, "/t", "REG_SZ", "/d", path.join(dest, n), "/f"], { windowsHide: true });
    }
  } catch (e) {}
}
app.whenReady().then(() => setTimeout(asegurarFuentes, 10000));

// v3.41.7: la gráfica de este equipo (NVIDIA), para saber si Whisper puede ir por ella
let _gpu;
function gpuNombre() {
  if (_gpu !== undefined) return _gpu;
  try { _gpu = require("child_process").execFileSync("nvidia-smi", ["--query-gpu=name,memory.total", "--format=csv,noheader"], { encoding: "utf8", windowsHide: true, timeout: 5000 }).trim().split(/\r?\n/)[0] || null; }
  catch (e) { _gpu = null; }
  return _gpu;
}
// v3.41.7: las librerías de CUDA para que Whisper use la gráfica NVIDIA (pip, solo para este usuario; ~1 GB)
let instalandoCuda = false;
ipcMain.handle("instalar-cuda", async () => instalandoCuda ? { ok: false, error: "Ya se están instalando" } : new Promise((ok0) => {
  instalandoCuda = true;
  const ok = (r) => { instalandoCuda = false; ok0(r); };
  const p = spawn("python", ["-m", "pip", "install", "--user", "nvidia-cublas-cu12", "nvidia-cudnn-cu12==9.*"], { windowsHide: true });
  let out = "";
  p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
  p.on("error", (e) => ok({ ok: false, error: "No encuentro Python: " + e.message }));
  p.on("close", async (code) => {
    if (code !== 0) return ok({ ok: false, error: out.trim().split(/\r?\n/).slice(-2).join(" ").slice(0, 300) });
    const g = await probarGpu();          // (v3.45.6) instaladas no basta: se prueba la gráfica de verdad
    ok(g.ok ? { ok: true, gpu: true } : { ok: false, error: "Librerías instaladas, pero Whisper no puede usar la gráfica: " + g.error });
  });
}));
/* v3.45.6: ¿Whisper puede usar la gráfica DE VERDAD? (tools/transcribir.py --probar-gpu: carga el modelo en CUDA y
 * transcribe un segundo de silencio; deja el resultado en estudio/_whisper.json, que es lo que se ve en «Equipos»).
 * Al instalar CUDA y al arrancar, si este equipo tiene una NVIDIA y Whisper iba por el procesador. */
function probarGpu() {
  return new Promise((fin) => {
    let out = "";
    const p = spawn("python", [path.join(raiz(), "tools", "transcribir.py"), "--probar-gpu"], { cwd: raiz(), env: { ...process.env, PYTHONIOENCODING: "utf-8" }, windowsHide: true });
    const t = setTimeout(() => { try { p.kill(); } catch (e) {} }, 10 * 60000);
    p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
    p.on("error", (e) => { clearTimeout(t); fin({ ok: false, error: e.message }); });
    p.on("close", (code) => { clearTimeout(t); fin(code === 0 ? { ok: true } : { ok: false, error: out.trim().split(/\r?\n/).slice(-1)[0].slice(0, 300) }); });
  });
}
app.whenReady().then(() => setTimeout(() => {
  try {
    const w = leerJson(path.join(estudioDir(), "_whisper.json"), null);
    if (ocupado() || !/nvidia/i.test(gpuNombre() || "") || (w && w.dispositivo === "cuda") || !existe(path.join(raiz(), "tools", "transcribir.py"))) return;
    probarGpu().then(r => console.log("prueba de la gráfica:", r));
  } catch (e) {}
}, 45000));

function discoLibre() {
  try { const st = fs.statfsSync(raiz()); return Math.round(st.bavail * st.bsize / 1e9 * 10) / 10; } catch (e) { return null; }
}

// ------------------------------------------------------------------ ideas
const ideasArchivo = () => path.join(estudioDir(), "ideas.json");
// (30-11) las ideas borradas dejan aquí su marca (id → cuándo): si no, estudio-ideas-juntar las volvía a traer de la nube
const borradasArchivo = () => path.join(estudioDir(), "ideas_borradas.json");
const leerIdeas = () => leerJson(ideasArchivo(), []);
let ideasProc = null;

function extraerJson(txt) {
  // (v3.41.9) el primer «[…]» que sea un array válido (antes, otro «[» en el texto rompía todo el pedido)
  const s = String(txt);
  let intentos = 0;
  for (let i = s.indexOf("["); i >= 0 && intentos < 40; i = s.indexOf("[", i + 1)) {
    for (let k = s.lastIndexOf("]"); k > i && intentos < 40; k = s.lastIndexOf("]", k - 1)) {
      intentos++;
      try { const v = JSON.parse(s.slice(i, k + 1)); if (Array.isArray(v) && v.length) return v; } catch (e) {}
    }
  }
  throw new Error("Claude no devolvió ideas en el formato esperado");
}

// (29-11, Fase 5) el registro de usadas: títulos de las ideas creadas, en la cola o descartadas y de las historias que existen
function registroUsadas() {
  const out = [];
  for (const i of leerIdeas()) if (["usada", "en_cola", "descartada"].includes(i.estado) && i.titulo) out.push(i.titulo + (i.resumen ? " — " + String(i.resumen).slice(0, 90) : ""));
  try { for (const id of fs.readdirSync(histDir()).filter(n => /^\d{2,3}_/.test(n))) { const t = titulo(path.join(histDir(), id)); if (t) out.push(t); } } catch (e) {}
  return [...new Set(out)];
}
const palabras = (t) => new Set(String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(w => w.length > 3));
/** ¿Se parece demasiado a algo del registro? (más de la mitad de sus palabras con chicha en común) */
function repetida(tit, registro) {
  const a = palabras(tit);
  if (!a.size) return false;
  return registro.some(r => { const b = palabras(String(r).split(" — ")[0]); if (!b.size) return false; let c = 0; for (const w of a) if (b.has(w)) c++; return c / Math.min(a.size, b.size) > 0.6; });
}
/* (22-12, Manu: «nada de "en este pueblo"… un cambio total») la fórmula de antes no entra aunque Claude la proponga: ni el pueblo
 * con regla ni el título que prohíbe. Y lo que él mismo puntúa por debajo de 8 tampoco se enseña (tools/estudio/ideas.md § 6). */
const FORMULA_VIEJA = /^(en est[ea] (pueblo|ciudad|lugar)|aqu[ií] |no |nunca |cuidado |que no te |si (oyes|alguien|escriben|comes|pierdes|presumes) )/i;
const formulaVieja = (t) => FORMULA_VIEJA.test(String(t || "").replace(/^[^\p{L}]+/u, ""));
const NOTA_MINIMA = 8;
/** De lo que devuelve Claude, lo que se enseña: { buenas, fuera: [{ titulo, por }] } */
function cribarIdeas(todas, listas) {
  const buenas = [], fuera = [];
  for (const x of todas) {
    const por = !x || !x.titulo ? "sin título" : formulaVieja(x.titulo) ? "fórmula vieja" : Number.isFinite(Number(x.puntos)) && x.puntos !== "" && x.puntos != null && Number(x.puntos) < NOTA_MINIMA ? "se pone un " + x.puntos
      : listas.some(l => repetida(x.titulo, l)) || repetida(x.titulo, buenas.map(b => b.titulo)) ? "repetida" : "";
    if (por) fuera.push({ titulo: String((x && x.titulo) || "?").slice(0, 80), por }); else buenas.push(x);
  }
  return { buenas, fuera };
}
/** Los virales de las 2 últimas semanas, con su cifra: lo que está enganchando AHORA (los manda Maggi lunes y jueves). */
function viralesFrescos() {
  const desde = new Date(Date.now() - 15 * 86400000).toISOString().slice(0, 10);
  return leerVirales().filter(v => v.titulo && String(v.fecha || "") >= desde).slice(0, 25);
}
function registroAnotar(t) { try { require("./registro.cjs").anotar("ideas", t); } catch (e) {} }

/* (29-11, Fase 5, Manu: «un análisis semanal de lo que ya han hecho los canales parecidos, para no hacer lo mismo»):
 * la ventana lee cada semana los últimos vídeos de Gelo (@Gelo2MC) y Custerk (@CusterkBloxy) con la sesión de YouTube de
 * RandomHistorias y los guarda aquí; al generar ideas, Claude los recibe como «ya lo han hecho otros» y se filtran igual. */
const competenciaArchivo = () => path.join(estudioDir(), "competencia.json");
const leerCompetencia = () => { try { return JSON.parse(fs.readFileSync(competenciaArchivo(), "utf8")); } catch (e) { return null; } };
ipcMain.handle("estudio-competencia", async () => ({ ok: true, competencia: leerCompetencia() }));
ipcMain.handle("estudio-competencia-guardar", async (e, datos) => {
  if (!datos || !Array.isArray(datos.canales)) return { ok: false, error: "datos no válidos" };
  const limpio = { fecha: new Date().toISOString(), canales: datos.canales.slice(0, 10).map(c => ({ handle: String(c.handle || "").slice(0, 60), nombre: String(c.nombre || "").slice(0, 80),
    videos: (Array.isArray(c.videos) ? c.videos : []).slice(0, 200).map(v => ({ titulo: String(v.titulo || "").slice(0, 200), fecha: String(v.fecha || "").slice(0, 30), id: String(v.id || "").slice(0, 20) })) })) };
  escribirJson(competenciaArchivo(), limpio);
  registroAnotar("ideas: análisis de la competencia guardado (" + limpio.canales.map(c => c.nombre + " " + c.videos.length).join(", ") + ")");
  return { ok: true, competencia: limpio };
});
function titulosCompetencia() {
  const c = leerCompetencia();
  return c ? c.canales.flatMap(k => k.videos.map(v => v.titulo + " (" + k.nombre + ")")) : [];
}

ipcMain.handle("estudio-ideas", async () => ({ ok: true, ideas: leerIdeas(), generando: !!ideasProc || ideasCola.length > 0, ...colaIdeasEstado() }));
ipcMain.handle("estudio-ideas-cola", async () => ({ ok: true, ...colaIdeasEstado() }));
// (4-12) quitar una tanda que aún espera en la cola (la que se está pensando no se corta)
ipcMain.handle("estudio-ideas-cola-quitar", async (e, id) => {
  const i = ideasCola.findIndex(x => x.id === id);
  if (i < 0) return { ok: false, error: "Esa tanda ya no está en la cola" };
  const [x] = ideasCola.splice(i, 1);
  if (x.pedido) avisarIdeas({ ok: false, error: "Quitada de la cola", pedido: x.pedido, quitada: true });
  avisarColaIdeas();
  return { ok: true, ...colaIdeasEstado() };
});
/* (30-11, él: «en el ordenador no se sincroniza»): las ideas vivían solo en el disco de cada equipo. Ahora la ventana trae
 * la copia de la nube y se juntan aquí: por id, gana la versión con el «cambio» más reciente (las viejas, por su fecha).
 * Devuelve la lista junta (ya guardada en este equipo) para que la ventana la suba si ha cambiado. */
const marcaIdea = (i) => Number(i && i.cambio) || Date.parse(i && i.fecha) || 0;
ipcMain.handle("estudio-ideas-juntar", async (e, deNube) => {
  const locales = leerIdeas(), porId = new Map(locales.map(i => [i.id, i])), borradas = leerJson(borradasArchivo(), {}) || {};
  let cambiado = false;
  for (const n of Array.isArray(deNube) ? deNube : []) {
    if (!n || typeof n.id !== "string" || !n.titulo) continue;
    if (borradas[n.id] && !(marcaIdea(n) > borradas[n.id])) continue;      // (30-11) borrada aquí: no vuelve
    const l = porId.get(n.id);
    if (!l || marcaIdea(n) > marcaIdea(l)) { porId.set(n.id, n); cambiado = true; }
  }
  const juntas = [...porId.values()].sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || "")));
  if (cambiado) escribirJson(ideasArchivo(), juntas);
  return { ok: true, ideas: juntas, cambiado };
});

// (30-11, Manu: «elegir el tipo y que cada pulsación pida SOLO 2 ideas de ese tipo, para gastar menos») opciones.tipo =
// anime | miedo | aleatoria (sin él, el reparto de siempre); opciones.viral = un viral de la lista «Virales»: UNA idea sobre él
/* (4-12, Manu: «que se pueda mandar ideas y se pongan en cola… 2 de anime, 2 de miedo, 2 aleatorias o virales, y que se
 * vayan haciendo, así estoy más tiempo sin mirarlo») Antes, con unas ideas pensándose, el resto se rechazaba («Ya está
 * generando ideas»). Ahora cada pedido entra en esta cola y se piensan de una en una, en orden. Si Claude llega al límite,
 * la cola se para hasta su hora (la tanda que falló vuelve la primera; la de un pedido la reintenta remoto.js) y sigue sola. */
const ideasCola = [];          // { id, n, pista, comentarios, opciones, titulo, pedido }
let ideasActual = null, ideasEspera = 0, ideasTimer = null;
function tituloTandaIdeas(n, comentarios, op) {
  if (op.viral && op.viral.titulo) return "Idea del viral «" + String(op.viral.titulo).slice(0, 70) + "»";
  if (Array.isArray(comentarios) && comentarios.length) return "Ideas de los comentarios";
  const t = op.tipo === "aleatoria" ? "aleatorias" : op.tipo === "miedo" ? "de miedo" : op.tipo === "anime" ? "de anime" : "";
  return n + (n === 1 ? " idea" : " ideas") + (t ? " " + t : "");
}
function colaIdeasEstado() {
  return { actual: ideasActual ? { id: ideasActual.id, titulo: ideasActual.titulo, desde: ideasActual.desde } : null,
    cola: ideasCola.map(x => ({ id: x.id, titulo: x.titulo })), espera: ideasEspera > Date.now() ? ideasEspera : 0 };
}
const todasVentanas = () => { try { return require("electron").BrowserWindow.getAllWindows(); } catch (e) { return []; } };
function avisarIdeas(datos) { for (const w of todasVentanas()) { try { w.webContents.send("estudio-ideas-listas", datos); } catch (e) {} } }
function avisarColaIdeas() { const d = colaIdeasEstado(); for (const w of todasVentanas()) { try { w.webContents.send("estudio-ideas-cola", d); } catch (e) {} } }
function siguienteIdeas() {
  if (ideasProc || !ideasCola.length) return;
  if (ideasEspera > Date.now()) {
    clearTimeout(ideasTimer); ideasTimer = setTimeout(siguienteIdeas, ideasEspera - Date.now() + 5000);
    return;
  }
  ideasEspera = 0;
  const x = ideasCola.shift();
  ideasActual = { ...x, desde: Date.now() };
  avisarColaIdeas();
  ideasProc = Promise.resolve().then(() => pensarIdeas(x))      // (un fallo al preparar el texto tampoco atasca la cola)
    .then(nuevas => avisarIdeas({ ok: true, n: nuevas, pedido: x.pedido || null, titulo: x.titulo, quedan: ideasCola.length }))
    .catch(err => {
      const limite = claude.limiteDe(err.message, err.cuenta, "randomhistorias");
      if (limite) {
        ideasEspera = Number(limite) || Date.now() + 30 * 60000;
        if (!x.pedido) ideasCola.unshift(x);      // la de un pedido la vuelve a pedir remoto.js a su hora
      }
      avisarIdeas({ ok: false, error: err.message, pedido: x.pedido || null, titulo: x.titulo, quedan: ideasCola.length, ...(limite ? { limite } : {}) });
    })
    .finally(() => { ideasProc = null; ideasActual = null; avisarColaIdeas(); setTimeout(siguienteIdeas, 500); });
}

ipcMain.handle("estudio-ideas-generar", async (e, cuantas, pista, comentarios, opciones) => {
  const n = Math.max(1, Math.min(10, Number(cuantas) || 5));
  const op = opciones && typeof opciones === "object" ? opciones : {};
  const pedido = op.pedido != null ? String(op.pedido) : null;
  // el mismo pedido dos veces (p. ej. el límite y un reinicio a la vez) no entra repetido
  if (pedido && ((ideasActual && ideasActual.pedido === pedido) || ideasCola.some(x => x.pedido === pedido))) return { ok: true, enCola: ideasCola.length, repetido: true };
  const x = { id: "t" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), n, pista: String(pista || ""), comentarios, opciones: op, pedido,
    titulo: tituloTandaIdeas(n, comentarios, op) };
  ideasCola.push(x);
  const delante = ideasCola.length - 1 + (ideasProc ? 1 : 0);
  avisarColaIdeas();
  siguienteIdeas();
  return { ok: true, id: x.id, enCola: delante, titulo: x.titulo };
});

/** Piensa UNA tanda de ideas con Claude y las guarda. Devuelve cuántas nuevas quedaron. */
function pensarIdeas({ n, pista, comentarios, opciones }) {
  const op = opciones || {};
  if (op.rehacer) return rehacerCapitulo(op);
  const tipo = ["anime", "miedo", "aleatoria"].includes(op.tipo) ? op.tipo : "";
  const viral = op.viral && typeof op.viral === "object" && op.viral.titulo ? op.viral : null;
  if (viral && !viral.fuente) { const v = leerVirales().find(x => x.id === viral.id); if (v) viral.fuente = v.fuente; }   // (del móvil llega sin el enlace)
  const deTipo = tipo ? `\n\nTIPO DE ESTA TANDA: las ${n} ideas son TODAS de tipo "${tipo}", pero con formatos distintos entre sí.` : "";
  const deViral = viral ? `\n\nPUNTO DE PARTIDA OBLIGATORIO: ESTE VIRAL. Averigua por qué engancha (la pregunta que abre, la sorpresa, la emoción) y construye con ese mecanismo una historia propia de Random y Gino. No lo copies ni lo conviertas en «un pueblo donde…»; ponlo en "comparable"; nada de política ni temas sensibles:
- Viral: ${String(viral.titulo).slice(0, 200)}
- Qué es: ${String(viral.resumen || "").slice(0, 600)}
- Por qué está de moda: ${String(viral.por_que || "").slice(0, 400)}
- Dónde: ${String(viral.plataforma || "").slice(0, 60)} ${String(viral.fuente || "").slice(0, 200)}` : "";
  // (5/11, él: "añadir ideas de gente que sugiera temas en los comentarios"): los comentarios recientes del canal
  const coms = Array.isArray(comentarios) ? comentarios.filter(c => c && c.texto).slice(0, 60) : [];
  const deComentarios = coms.length ? `\n\nIDEAS DE LOS ESPECTADORES. Estos son comentarios recientes del canal. Busca los que sugieren un tema, un
juego, un personaje o una situación, y convierte los mejores en ideas con el rumbo nuevo (si ninguno sirve, dilo
y propón menos). En cada idea que salga de un comentario añade el campo "de" con el nombre de quien la sugirió y el campo
"comentario" con su frase tal cual:\n` + coms.map(c => "- @" + String(c.autor || "alguien").slice(0, 40) + ": " + String(c.texto).replace(/\s+/g, " ").slice(0, 220)).join("\n") : "";
  const registro = registroUsadas(), competencia = titulosCompetencia();
  const porMirar = leerIdeas().filter(i => ["nueva", "guardada"].includes(i.estado || "nueva") && i.titulo).slice(0, 120).map(i => i.titulo);
  const frescos = viral ? [] : viralesFrescos();
  const prompt = instrucciones("reglas") + "\n\n---\n\n" + instrucciones("ideas") + `\n\nPropón ${n} ${n === 1 ? "idea" : "ideas"} (piensa al menos ${Math.max(4, n * 2)}, puntúalas y enseña solo las mejores; menos si no llegan a 8).` + (pista ? `\nPista del usuario: ${String(pista).slice(0, 500)}` : "")
    + deComentarios + deTipo + deViral
    + (frescos.length ? `\n\nVIRALES DE ESTOS DÍAS (busca el mecanismo, no el tema):\n` + frescos.map(v => "- " + v.titulo + " · " + String(v.por_que || "").replace(/\s+/g, " ").slice(0, 220) + (v.fuente ? " · " + String(v.fuente).slice(0, 160) : "")).join("\n") : "") + `\nFecha de hoy: ${new Date().toISOString().slice(0, 10)}.`
    // (29-11, Fase 5, Manu: «un registro de ideas usadas para no repetir… no quiero que se repita la misma idea dos veces»):
    // Claude recibe el REGISTRO (ideas creadas, en la cola o descartadas y los títulos de las historias que existen) y, al
    // volver, se quitan las que se parezcan demasiado a algo del registro. Cada idea de anime lleva el nombre de su anime.
    + `\n\nCada idea lleva "tipo" ("anime", "miedo" o "aleatoria") y, si es de anime, "anime" con el nombre del anime tal cual se conoce (p. ej. "Dragon Ball", "Attack on Titan", "Demon Slayer"). El tipo solo es una etiqueta para ordenar la lista.`
    + (registro.length ? `\n\nREGISTRO DE IDEAS USADAS (NO repitas ninguna ni hagas una muy parecida: misma premisa, mismo giro o el mismo personaje haciendo lo mismo):\n` + registro.slice(0, 250).map(x => "- " + x).join("\n") : "")
    + (porMirar.length ? `\n\nIDEAS QUE YA ESTÁN PROPUESTAS Y ESPERAN (tampoco las repitas):\n` + porMirar.map(x => "- " + x).join("\n") : "")
    + (competencia.length ? `\n\nYA LO HAN HECHO OTROS CANALES (análisis semanal de la competencia: NO hagas la misma historia que ellos; busca otro ángulo):\n` + competencia.slice(0, 150).map(x => "- " + x).join("\n") : "");
  return claude.generar(prompt, { cwd: raiz(), herramientas: "lectura", segundos: 900, perfil: "randomhistorias" })   // (30-11) de la cuenta de RandomHistorias
    .then(txt => {
      const todas = extraerJson(txt).map((x, i) => ({ id: "i" + Date.now().toString(36) + i, fecha: new Date().toISOString(), estado: "nueva", ...x,
        ...(tipo && !x.tipo ? { tipo } : {}), ...(viral ? { viral: String(viral.titulo).slice(0, 200), viralId: viral.id || null } : {}), cambio: Date.now() }));
      // (4-12) con la cola, varias tandas seguidas: tampoco se repite una idea que ya está por mirar
      const pendientes = leerIdeas().filter(i => ["nueva", "guardada"].includes(i.estado || "nueva")).map(i => i.titulo).filter(Boolean);
      const { buenas: nuevas, fuera } = cribarIdeas(todas, [registro, competencia, pendientes]);
      if (fuera.length) registroAnotar("ideas: no se enseñan " + fuera.length + ": " + fuera.map(f => "«" + f.titulo + "» (" + f.por + ")").join(", "));
      if (!nuevas.length) throw new Error("Ninguna de las ideas pensadas llegaba al nivel (" + fuera.map(f => f.por).join(", ") + "). Prueba con una pista");
      escribirJson(ideasArchivo(), [...nuevas, ...leerIdeas()]);
      return nuevas.length;
    });
}

ipcMain.handle("estudio-idea-poner", async (e, ideaId, cambios) => {
  const ideas = leerIdeas(), i = ideas.findIndex(x => x.id === ideaId);
  if (i < 0) throw new Error("idea no encontrada");
  const permitido = {};
  if (["nueva", "guardada", "descartada", "en_cola"].includes(cambios && cambios.estado)) permitido.estado = cambios.estado;
  if (cambios && typeof cambios.nota === "string") permitido.nota = cambios.nota.slice(0, 2000);
  ideas[i] = { ...ideas[i], ...permitido, cambio: Date.now() };
  escribirJson(ideasArchivo(), ideas);
  return { ok: true };
});
ipcMain.handle("estudio-idea-borrar", async (e, ideaId) => {
  escribirJson(ideasArchivo(), leerIdeas().filter(x => x.id !== ideaId));
  try { const b = leerJson(borradasArchivo(), {}) || {}; b[String(ideaId)] = Date.now(); escribirJson(borradasArchivo(), Object.fromEntries(Object.entries(b).sort((x, y) => y[1] - x[1]).slice(0, 1000))); } catch (x) {}
  return { ok: true };
});

/* (30-11, Manu/Maggi: «lunes y jueves Maggi analiza lo viral sano de todas las plataformas… una lista Virales: título,
 * al desplegar un resumen, fecha, plataforma y fuente; botón Crear idea y botón descartar»). Viven en estudio/virales.json
 * (las manda tools/estudio/mandar_viral.py desde una sesión de Claude) y se juntan con la nube como las ideas.
 * estado: nuevo | usado (ya tiene idea) | descartado. */
const viralesArchivo = () => path.join(estudioDir(), "virales.json");
const leerVirales = () => { const v = leerJson(viralesArchivo(), []); return Array.isArray(v) ? v : []; };
ipcMain.handle("estudio-virales", async () => ({ ok: true, virales: leerVirales() }));
ipcMain.handle("estudio-viral-poner", async (e, id, cambios) => {
  const vs = leerVirales(), i = vs.findIndex(x => x.id === id);
  if (i < 0) return { ok: false, error: "viral no encontrado" };
  const c = cambios || {}, ok = {};
  if (["nuevo", "usado", "descartado"].includes(c.estado)) ok.estado = c.estado;
  if (typeof c.ideaId === "string") ok.ideaId = c.ideaId.slice(0, 40);
  vs[i] = { ...vs[i], ...ok, cambio: Date.now() };
  escribirJson(viralesArchivo(), vs);
  return { ok: true, virales: vs };
});
ipcMain.handle("estudio-virales-juntar", async (e, deNube) => {
  const porId = new Map(leerVirales().map(v => [v.id, v]));
  let cambiado = false;
  for (const n of Array.isArray(deNube) ? deNube : []) {
    if (!n || typeof n.id !== "string" || !n.titulo) continue;
    const l = porId.get(n.id);
    if (!l || (Number(n.cambio) || 0) > (Number(l.cambio) || 0)) { porId.set(n.id, n); cambiado = true; }
  }
  const juntos = [...porId.values()].sort((a, b) => String(b.fecha || "").localeCompare(String(a.fecha || ""))).slice(0, 300);
  if (cambiado) escribirJson(viralesArchivo(), juntos);
  return { ok: true, virales: juntos, cambiado };
});

function slugDe(t) {
  const fuera = new Set(["en", "este", "esta", "pueblo", "aqui", "todos", "todas", "nadie", "puede", "se", "la", "el", "los", "las", "de",
    "a", "que", "tu", "tus", "su", "sus", "un", "una", "con", "por", "y", "es", "son", "al", "del", "lo", "no"]);
  const w = String(t).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(x => x && !fuera.has(x));
  return (w.slice(-2).join("_") || "historia").slice(0, 30);
}

// opts.nn: número que toca contando las historias de TODOS los equipos (trabajo dual); opts.idea: la idea si viene de otro equipo
ipcMain.handle("estudio-crear", (e, ideaId, opts) => crearHistoria(e, ideaId, opts));
async function crearHistoria(e, ideaId, opts) {
  // (30-11) nunca lanza: si falla DESPUÉS de crear la carpeta, devuelve su id (quien llama la apunta y no crea otra repetida)
  let creada = null;
  try {
  // (v3.50) el guion va en el hueco ligero: se puede empezar una historia nueva aunque Studio esté ocupado
  fs.mkdirSync(histDir(), { recursive: true });
  const ideas = leerIdeas();
  let idea = ideas.find(x => x.id === ideaId);
  // (4-12) un pedido de la cola («p123») viene de una idea que este equipo ya tiene (llega por la nube): se marca ESA como
  // creada. Antes se hacía una copia «p123» y la de verdad se quedaba «En la cola» para siempre, mezclada con las nuevas.
  if (!idea && opts && opts.ideaId) idea = ideas.find(x => x.id === opts.ideaId);
  if (!idea && opts && opts.idea && opts.idea.titulo) idea = ideas.find(x => x.estado === "en_cola" && x.titulo === opts.idea.titulo);
  if (!idea && opts && opts.idea && opts.idea.titulo) { idea = { ...opts.idea, id: ideaId }; ideas.unshift(idea); }
  if (!idea) throw new Error("idea no encontrada");
  // (26-12) un capítulo de «SIN GUION»: Montar = aceptar el guion que ya trae
  const cap = serie.esIdea(idea) ? serie.capDe(idea) : "", guionCap = cap ? serie.archivoGuion(raiz(), cap) : null;
  if (cap && !serie.puede(raiz())) throw new Error("Los capítulos de «SIN GUION» se hacen en el equipo que tiene su mundo de Roblox (el Portátil)");
  if (cap && !guionCap && !idea.guion) throw new Error("El capítulo " + Number(cap) + " aún no tiene guion escrito");
  const nums = fs.readdirSync(histDir()).map(n => parseInt(n, 10)).filter(n => n > 0 && n < 900);   // (27-12) del 900 en adelante no cuentan: 9NN son los capítulos de «SIN GUION» (cap. 8 = 908) y 9999 una carpeta de pruebas, que dejó la 10000 como «historia no válida»
  const pedido = opts && Number.isInteger(opts.nn) ? opts.nn : 0;
  const nn = cap ? "9" + cap : String(Math.max(pedido, (nums.length ? Math.max(...nums) : 0) + 1)).padStart(2, "0");
  const id = nn + "_" + slugDe(idea.titulo);
  const c = path.join(histDir(), id);
  fs.mkdirSync(c, { recursive: true });
  creada = id;
  const { id: _i, estado: _e, guion: _g, ...datosIdea } = idea;
  guardarEstudio(c, { creado: new Date().toISOString(), idea: datosIdea, revisiones: cap ? { guion: { estado: "aprobado", nota: "", fecha: new Date().toISOString() } } : {} });
  if (cap) {
    fs.writeFileSync(path.join(c, "guion.md"), guionCap ? leer(guionCap, "") : String(idea.guion), "utf-8");
    fs.writeFileSync(path.join(c, "titulo.txt"), String(idea.titulo).trim() + "\n", "utf-8");
  }
  idea.estado = "usada"; idea.historia = id; idea.cambio = Date.now();
  escribirJson(ideasArchivo(), ideas);
  if (cap) avanzar(e.sender, id, false); else correrEtapa(e.sender, id, "guion", idea.nota || null, true);
  return { ok: true, id };
  } catch (x) {
    registro.anotar("historias", "no se pudo crear la historia" + (creada ? " (la carpeta " + creada + " ya está creada)" : "") + ": " + x.message);
    return { ok: false, id: creada, error: x.message };
  }
}

/* (26-12) la idea de un capítulo: «montar» (acepta su guion y empieza) o «rehacer» (Claude reescribe idea y guion con el
 * comentario de Manu; se piensa en la misma cola que las ideas). «puede»: si este equipo tiene el mundo de la serie. */
ipcMain.handle("estudio-serie", async (e, ideaId, accion, nota) => {
  if (accion === "puede") return { ok: true, puede: serie.puede(raiz()) };
  if (!serie.puede(raiz())) return { ok: false, error: "Los capítulos de «SIN GUION» se hacen en el Portátil" };
  const idea = leerIdeas().find(x => x.id === ideaId);
  if (!idea || !serie.esIdea(idea)) return { ok: false, error: "No encuentro ese capítulo" };
  if (idea.estado === "usada") return { ok: false, error: "Ese capítulo ya se está haciendo" };
  if (accion === "montar") return crearHistoria(e, ideaId, {});
  const texto = String(nota || "").trim().slice(0, 4000);
  if (accion !== "rehacer" || !texto) return { ok: false, error: "Escribe qué quieres cambiar" };
  if ((ideasActual && ideasActual.opciones.rehacer === ideaId) || ideasCola.some(x => x.opciones.rehacer === ideaId)) return { ok: false, error: "Ya se está rehaciendo" };
  const x = { id: "t" + Date.now().toString(36), n: 1, pista: "", comentarios: null, opciones: { rehacer: ideaId, nota: texto }, pedido: null, titulo: "Rehacer «" + String(idea.titulo).slice(0, 60) + "»" };
  ideasCola.push(x); avisarColaIdeas(); siguienteIdeas();
  return { ok: true, titulo: x.titulo };
});
function rehacerCapitulo({ rehacer, nota }) {
  const idea = leerIdeas().find(x => x.id === rehacer);
  if (!idea) return Promise.reject(new Error("No encuentro ese capítulo"));
  const f = serie.archivoGuion(raiz(), serie.capDe(idea)), guion = f ? leer(f, "") : String(idea.guion || "");
  return claude.generar(serie.promptRehacer({ idea, guion, nota, reglas: instrucciones("reglas"), ideas: instrucciones("ideas"), serie: instrucciones("serie") }), { cwd: raiz(), herramientas: "lectura", segundos: 900, perfil: "randomhistorias" })
    .then(txt => {
      const n = extraerJson(txt)[0];
      if (!n || !n.titulo || String(n.guion || "").length < 400) throw new Error("Claude no devolvió el guion entero: vuelve a pedirlo");
      if (f) { const cop = path.join(estudioDir(), "_guiones_antes"); fs.mkdirSync(cop, { recursive: true }); fs.copyFileSync(f, path.join(cop, path.basename(f, ".md") + "_" + Date.now() + ".md")); }
      const destino = f || path.join(raiz(), "guiones", "serie-" + serie.capDe(idea) + "-" + slugDe(n.titulo).replace(/_/g, "-") + ".md");
      fs.writeFileSync(destino, String(n.guion).trim() + "\n", "utf-8");
      const ideas = leerIdeas(), i = ideas.findIndex(x => x.id === rehacer);
      if (i < 0) throw new Error("La idea se borró mientras tanto");
      ideas[i] = { ...ideas[i], ...n, id: rehacer, fecha: ideas[i].fecha, temporada: ideas[i].temporada, historia: ideas[i].historia, estado: "nueva", rehecha: { nota, fecha: new Date().toISOString() }, cambio: Date.now() };
      escribirJson(ideasArchivo(), ideas);
      return 1;
    });
}

// ------------------------------------------------------------------ etapas, revisiones y notas
ipcMain.handle("estudio-etapas", async (e, id) => ({ ok: true, etapas: etapasDe(id), ajustes: ajustes() }));

ipcMain.handle("estudio-avanzar", async (e, id) => avanzar(e.sender, id, false));

ipcMain.handle("estudio-rehacer", async (e, id, etapaId, nota) => {
  if (LIGERAS.includes(etapaId) ? enMarcha(id) : ocupado()) return { ok: false, error: "Ya hay una tarea en marcha" };
  if (!etapasDef(carpetaDe(id)).some(x => x.id === etapaId)) return { ok: false, error: "Esa etapa no existe: " + etapaId };
  const c = carpetaDe(id), est = estudioDe(c);
  delete sinHacer[id + ":" + etapaId];     // (30-11) rehacer a mano vuelve a contar desde cero
  est.revisiones = { ...(est.revisiones || {}) };
  if (est.revisiones[etapaId]) est.revisiones[etapaId] = { estado: "cambios", nota: nota || "", fecha: new Date().toISOString() };
  guardarEstudio(c, est);
  correrEtapa(e.sender, id, etapaId, nota ? String(nota).slice(0, 4000) : null, false);
  return { ok: true };
});

ipcMain.handle("estudio-revisar", async (e, id, etapaId, aprobado, nota) => {
  if (!REVISABLES.includes(etapaId)) throw new Error("esa etapa no se revisa");
  if (!aprobado && (LIGERAS.includes(etapaId) ? enMarcha(id) : tarea)) return { ok: false, error: "Ya hay una tarea en marcha" };
  const c = carpetaDe(id), est = estudioDe(c);
  est.revisiones = { ...(est.revisiones || {}), [etapaId]: { estado: aprobado ? "aprobado" : "cambios", nota: nota || "", fecha: new Date().toISOString() } };
  guardarEstudio(c, est);
  if (aprobado) return avanzar(e.sender, id, true);
  correrEtapa(e.sender, id, etapaId, String(nota || "").slice(0, 4000) || "Revísalo y mejóralo.", false);
  return { ok: true };
});

ipcMain.handle("estudio-nota-final", async (e, id, texto) => {
  const c = carpetaDe(id), est = estudioDe(c);
  const t = String(texto || "").trim().slice(0, 4000);
  est.nota_final = t ? { texto: t, fecha: new Date().toISOString() } : null;
  guardarEstudio(c, est);
  if (t) {
    fs.mkdirSync(estudioDir(), { recursive: true });
    fs.appendFileSync(path.join(estudioDir(), "notas_mejora.md"), `\n## Historia ${numDe(id)} — ${titulo(c)} (${new Date().toISOString().slice(0, 10)})\n${t}\n`);
  }
  return { ok: true };
});

ipcMain.handle("estudio-ajustes", async (e, nuevos) => {
  if (nuevos) {
    const a = ajustes();
    if (nuevos.revisar) for (const k of REVISABLES) if (typeof nuevos.revisar[k] === "boolean") a.revisar[k] = nuevos.revisar[k];
    if (typeof nuevos.avanzarSolo === "boolean") a.avanzarSolo = nuevos.avanzarSolo;
    if (typeof nuevos.driveAuto === "boolean") a.driveAuto = nuevos.driveAuto;
    if (typeof nuevos.equipoDePaso === "boolean") a.equipoDePaso = nuevos.equipoDePaso;
    // (4.11.0) la cuenta de Claude elegida desde un panel de administrador (va en la orden «ajustes», que ya conoce el servidor)
    if (nuevos.claudeCuenta && typeof nuevos.claudeCuenta === "object") { try { claude.elegir(nuevos.claudeCuenta.cuenta, nuevos.claudeCuenta.cuando, nuevos.claudeCuenta.paso); } catch (x) {} }
    if (typeof nuevos.hasta === "string" && (nuevos.hasta === "" || ETAPAS.some(x => x.id === nuevos.hasta))) {
      if (a.hasta !== nuevos.hasta) registro.anotar("equipo", "TRABAJAR HASTA: " + (nuevos.hasta || "el final (todas las etapas)"));
      a.hasta = nuevos.hasta;
    }
    escribirJson(path.join(estudioDir(), "ajustes.json"), a);
  }
  const cl = claude.estadoClaude();
  return { ok: true, ajustes: ajustes(), eleven: !!claveEleven(), fish: !!claveFish(), claude: !!claude.exeClaude() && cl.ok !== false, claudeInstalado: !!claude.exeClaude(),
    claudeOk: cl.ok, claudeError: cl.error, claudeCuentas: claude.resumenCuentas(), claudeLibre: (() => { try { return claude.cuentaLibrePara(require("./carpetas.cjs").perfilActivo()); } catch (e) { return null; } })(), blender: !!studioExe(), roblox: !!studioExe(), proyecto: existe(histDir()),
    elevenError: elevenPrueba.ok === false ? elevenPrueba.error : "", fishError: errorFish(), origen: esOrigen(),
    gpu: gpuNombre(), whisper: leerJson(path.join(estudioDir(), "_whisper.json"), null),
    // v3.41: la salud del equipo (Git Bash, espacio libre en el disco del proyecto y fecha del kit)
    rescateKit, bash: !!claude.rutaBash(), disco: discoLibre(), kit: (leerJson(path.join(__dirname, "..", "proyecto", "manifiesto.json"), {}) || {}).fecha || null,
    kitCompartido: (() => { try { const c = kitc.cambios(raiz(), PARTES.kit); return { origen: kitc.esOrigen(raiz()), pendientes: c.cambiados.length + c.borrados.length, ultimaSubida: kitSubida && kitSubida.fecha || null }; } catch (e) { return null; } })() };
});

ipcMain.handle("estudio-clave-eleven", async (e, clave) => {
  const k = String(clave || "").replace(/\s+/g, "");
  if (!k) { try { fs.unlinkSync(claveArchivo()); } catch (x) {} return { ok: true, eleven: false }; }
  if (!safeStorage.isEncryptionAvailable()) throw new Error("Windows no deja cifrar la clave en este equipo");
  fs.writeFileSync(claveArchivo(), safeStorage.encryptString(k));
  const p = await probarEleven(true);
  return { ok: true, eleven: true, probada: p.ok, error: p.error };
});

ipcMain.handle("estudio-clave-fish", async (e, clave) => {
  const k = String(clave || "").replace(/\s+/g, "");
  if (!k) { try { fs.unlinkSync(claveFishArchivo()); } catch (x) {} return { ok: true, fish: false }; }
  if (!safeStorage.isEncryptionAvailable()) throw new Error("Windows no deja cifrar la clave en este equipo");
  fs.writeFileSync(claveFishArchivo(), safeStorage.encryptString(k));
  return { ok: true, fish: true };
});

/* Prueba del narrador de fish.audio: el primer párrafo de la última historia a x1,0 / x1,2 / x1,4
 * -> historias/<última>/audio_eleven/prueba_fish_x*.mp3 (la clave no sale de la app: va en el entorno de voz_fish.py). */
ipcMain.handle("estudio-prueba-fish", async () => {
  const k = claveFish();
  if (!k) throw new Error("Falta la clave de fish.audio");
  const ultima = fs.readdirSync(histDir()).filter(n => /^\d+_/.test(n) && existe(path.join(histDir(), n, "narracion.txt"))).sort(porNumero).pop();
  if (!ultima) throw new Error("No hay ninguna historia con narración");
  const correr = (v) => new Promise((ok, ko) => {
    const p = spawn("python", [path.join(raiz(), "tools", "voz_fish.py"), path.join("historias", ultima), "--prueba", "--velocidad=" + v],
      { cwd: raiz(), env: { ...process.env, PYTHONIOENCODING: "utf-8", FISH_API_KEY: k }, windowsHide: true });
    let out = "";
    p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
    p.on("close", code => code === 0 ? ok(out) : ko(new Error(out.split("\n").filter(Boolean).slice(-2).join(" | ") || ("código " + code))));
  });
  for (const v of ["1.0", "1.2", "1.4"]) await correr(v);
  return { ok: true, historia: ultima };
});

/** Lo que se revisa/ve de cada etapa: el texto del guion, el audio, el animatic y el Short final. */
ipcMain.handle("estudio-material", async (e, id) => {
  const c = carpetaDe(id), est = estudioDe(c);
  const guion = (() => { try { return fs.readdirSync(path.join(raiz(), "guiones")).find(n => n.startsWith("historia-" + numDe(id) + "-")); } catch (x) { return null; } })();
  const final = path.join(c, `historia${numDe(id)}_final.mp4`);
  return {
    ok: true, serie: serie.esIdea(est.idea) ? serie.capDe(est.idea) : null, miniaturas: serie.esIdea(est.idea) ? serie.MINIS(c).map(n => ({ n: n[0], img: miniDataUrl(path.join(c, "miniaturas", n), 360) })) : [],
    legado: !est.creado, drive: est.drive || null, driveRevision: est.driveRevision || {}, idea: est.idea || null, revisiones: est.revisiones || {}, informes: est.informes || {}, nota_final: est.nota_final || null,
    titulo: titulo(c), narracion: leer(path.join(c, "narracion.txt"), ""),
    guion: serie.esIdea(est.idea) ? leer(path.join(c, "guion.md"), "") : guion ? leer(path.join(raiz(), "guiones", guion), "") : "",
    audio: existe(path.join(c, "audio", "mezcla.wav")) ? urlArchivo(path.join(c, "audio", "mezcla.wav")) : null,
    animatic: existe(path.join(c, "animatic.mp4")) ? urlArchivo(path.join(c, "animatic.mp4")) : null,
    video: existe(final) ? urlArchivo(final) : null,
    sugerida: existe(path.join(c, "miniatura.png")) ? miniDataUrl(path.join(c, "miniatura.png"), 360) : null,
  };
});

// ------------------------------------------------------------------ Drive: el Short entregado y lo que hay que revisar
const subiendo = new Set();
ipcMain.handle("estudio-drive-subir", async (e, id, token, perfilNombre, que) => {
  const c = carpetaDe(id), t = titulo(c), sender = e.sender, clave = id + ":" + que;
  if (subiendo.has(clave)) return { ok: false, error: "Ya se está subiendo" };
  // (22-12) sin título, la «carpeta del Short» sería la de TODAS las entregas: ni se sube ni (equipo de paso) se borra
  if (que === "short" && !tituloArchivo(t).trim()) return { ok: false, error: "La historia no tiene título todavía" };
  const base = ["RandomStudio", String(perfilNombre || "RandomHistorias"), "Historias"];
  let archivos, partes;
  if (que === "short") {
    const dir = dirEntrega(t);
    if (!existe(dir)) return { ok: false, error: "Todavía no está entregado" };
    archivos = fs.readdirSync(dir).map(n => path.join(dir, n)).filter(f => fs.statSync(f).isFile());
    partes = [...base, tituloArchivo(t)];
  } else if (que === "voces" || que === "animatic") {
    const f = que === "voces" ? path.join(c, "audio", "mezcla.wav") : path.join(c, "animatic.mp4");
    if (!existe(f)) return { ok: false, error: "Aún no existe" };
    // (27-12) las miniaturas de un capítulo de «SIN GUION» suben con su vídeo: en el móvil se elige viéndolas
    archivos = [f, ...(que === "animatic" && serie.esIdea(estudioDe(c).idea) ? serie.MINIS(c).map(n => path.join(c, "miniaturas", n)) : [])];
    partes = [...base, "_Para revisar", id];
  } else return { ok: false, error: "No sé qué subir" };
  subiendo.add(clave);
  try {
    const hechos = [];
    for (let i = 0; i < archivos.length; i++) {
      const r = await drive.subir(token, archivos[i], partes, (f) => {
        try { sender.send("historias-progreso", { id, tipo: "drive", que, archivo: path.basename(archivos[i]), fraccion: (i + f) / archivos.length }); } catch (x) {}
      });
      hechos.push(r);
    }
    const est = estudioDe(c), carpetaUrl = "https://drive.google.com/drive/folders/" + hechos[0].carpeta;
    // (v3.43.3) con el id y el md5 de cada archivo: la app reproduce el animatic desde Drive y el portátil baja los Shorts
    if (que === "short") est.drive = { fecha: new Date().toISOString(), carpeta: carpetaUrl, nombreCarpeta: tituloArchivo(t), archivos: hechos.map(h => ({ id: h.id, md5: h.md5, nombre: h.nombre, tam: h.tam, ver: h.ver, bajar: h.bajar, verificado: h.verificado })) };
    else est.driveRevision = { ...(est.driveRevision || {}), [que]: { fecha: new Date().toISOString(), id: hechos[0].id, tam: hechos[0].tam, ver: hechos[0].ver, bajar: hechos[0].bajar,
      ...(hechos.length > 1 ? { minis: hechos.slice(1).map(h => ({ n: h.nombre.replace(/\.\w+$/, ""), id: h.id })) } : {}) } };
    guardarEstudio(c, est);
    // equipo de paso (el ordenador): con el Short ya en Drive y comprobado, se borra lo pesado de este equipo
    if (que === "short" && ajustes().equipoDePaso && !esOrigen() && hechos.every(h => h.verificado)) {
      for (const sub of ["planos_final", "planos_revisar", "_animatic"]) { try { fs.rmSync(path.join(c, sub), { recursive: true, force: true }); } catch (x) {} }
      for (const f of fs.readdirSync(c).filter(n => /^historia\d+_final.*\.mp4$/.test(n))) { try { fs.unlinkSync(path.join(c, f)); } catch (x) {} }
      try { fs.rmSync(path.join(listasDir(), tituloArchivo(t)), { recursive: true, force: true }); } catch (x) {}
    }
    try { sender.send("historias-progreso", { id, tipo: "driveListo", que }); } catch (x) {}
    return { ok: true, carpeta: carpetaUrl, archivos: hechos.length, verificados: hechos.every(h => h.verificado) };
  } catch (x) {
    return { ok: false, error: x.message };
  } finally { subiendo.delete(clave); }
});

/* v3.43.3 (pedido del 2-11): TODAS las historias terminadas se guardan también en el portátil, en Vídeos RDR\Editados\
 * RandomHistorias\<TÍTULO>\ (vídeo + miniatura), aunque las termine el ordenador (que, como equipo de paso, las sube a Drive y las borra). El portátil las baja de Drive; se apunta lo bajado para no volver a bajar lo que borres a mano. */
const idDeDrive = (ver) => (String(ver || "").match(/\/d\/([\w-]+)/) || [])[1] || null;
let bajandoEntrega = false;
ipcMain.handle("estudio-entrega-bajar", async (e, token, d) => {
  const archivos = ((d && d.archivos) || []).map(a => ({ ...a, id: a.id || idDeDrive(a.ver) })).filter(a => a.id && a.nombre);
  const mp4 = archivos.find(a => /\.mp4$/i.test(a.nombre));
  if (!mp4) return { ok: false, error: "Sin vídeo en Drive" };
  const nombre = path.basename(String(d.nombreCarpeta || mp4.nombre.replace(/\.mp4$/i, "")));
  const dir = path.join(listasDir(), nombre), reg = path.join(estudioDir(), "entregas_bajadas.json"), hechas = leerJson(reg, {});
  if (hechas[mp4.id]) return { ok: true, bajado: false };
  const apuntar = () => { hechas[mp4.id] = { carpeta: nombre, fecha: new Date().toISOString() }; escribirJson(reg, hechas); };
  if (existe(path.join(dir, path.basename(mp4.nombre)))) { apuntar(); return { ok: true, bajado: false }; }
  if (bajandoEntrega) return { ok: false, error: "Ya se está bajando otra" };
  bajandoEntrega = true;
  try {
    for (const a of archivos) { const f = path.join(dir, path.basename(a.nombre)); if (!existe(f)) await drive.bajar(token, a.id, f, a.md5 || null); }
    apuntar();
    return { ok: true, bajado: true, carpeta: dir };
  } catch (x) { return { ok: false, error: x.message }; }
  finally { bajandoEntrega = false; }
});

/* v3.39: el KIT viaja con RandomStudio. Cada versión lleva dentro el código del proyecto de historias del portátil
 * (proyecto/: kit/*.py, tools/*.py, tools/estudio/*.md, ver tools/proyecto.mjs). Al arrancar, los demás equipos lo
 * instalan en su proyecto para rodar con el mismo kit (cámara, escenario, revisor...). El portátil (tiene .origen_kit)
 * nunca se toca. Si este equipo cambió un archivo por su cuenta (p. ej. Claude añadió algo al kit aquí), se guarda una
 * copia en _kit_local/<fecha>/ antes de sustituirlo; los archivos nuevos de este equipo no se borran. */
function sincronizarKit() {
  const crypto = require("crypto");
  const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
  try {
    const R = raiz();
    if (!R || !existe(path.join(R, "tools")) || existe(path.join(R, ".origen_kit"))) return { ok: true, nada: true };
    const src = path.join(__dirname, "..", "proyecto");
    const man = JSON.parse(fs.readFileSync(path.join(src, "manifiesto.json"), "utf8"));
    const estF = path.join(R, ".kit_sync.json");
    const est = leerJson(estF, { archivos: {} });
    if (est.fecha === man.fecha) return { ok: true, al_dia: true };
    // (v3.42) si el kit vivo bajado de Drive es más nuevo que la copia que trae esta versión, no se pisa
    const kv = leerJson(path.join(estudioDir(), "_base", "kit_instalada.json"), null);
    if (kv && kv.origen && kv.origen > man.fecha) { escribirJson(estF, { ...est, fecha: man.fecha, saltado: "kit vivo más nuevo" }); return { ok: true, al_dia: true, kitVivo: true }; }
    const sello = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    let puestos = 0, guardados = 0;
    // v3.41.3: la memoria de las historias (_memoria/) va a la carpeta donde Claude Code la lee para este proyecto
    const memDir = path.join(require("os").homedir(), ".claude", "projects", R.replace(/[^a-zA-Z0-9]/g, "-"), "memory");
    for (const [rel, h] of Object.entries(man.archivos)) {
      const dst = rel.startsWith("_memoria/") ? path.join(memDir, rel.slice(9)) : path.join(R, rel);
      let actual = null;
      try { actual = sha(fs.readFileSync(dst)); } catch (e) {}
      if (actual === h) continue;
      // cambiado aquí (o primera vez, sin saber de dónde viene): copia de seguridad antes de sustituirlo
      if (actual && (!est.archivos[rel] || actual !== est.archivos[rel])) {
        const bk = path.join(R, "_kit_local", sello, rel);
        fs.mkdirSync(path.dirname(bk), { recursive: true });
        fs.copyFileSync(dst, bk);
        guardados++;
      }
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.writeFileSync(dst, fs.readFileSync(path.join(src, rel)));
      puestos++;
    }
    escribirJson(estF, { fecha: man.fecha, archivos: man.archivos, aplicado: new Date().toISOString(), puestos, guardados });
    if (puestos) { try { fs.unlinkSync(path.join(estudioDir(), "_base", "kit_instalada.json")); } catch (x) {} }   // (v3.41.7) que vuelva a bajar el kit vivo
    return { ok: true, puestos, guardados };
  } catch (e) { return { ok: false, error: e.message }; }
}
/* v3.47.1 (Manu, 3-11: «borra todo lo que se usa por Blender, solo quiero que usemos Roblox Studio»): al arrancar, cada
 * equipo aparta lo de Blender que tenga en el proyecto a <carpeta del proyecto>/../_archivo_blender (no se borra, por si
 * acaso). Las historias ya hechas conservan sus archivos; las que estaban a medias con Blender se rehacen al volver a la
 * escena (apartarBlender). */
const BLENDER_ARCHIVAR = ["kit", "library", "assets/textures", "tools/banner.py", "tools/banner_fondo.py", "tools/build_library.py",
  "tools/demo_planos.py", "tools/make_outfits.py", "tools/make_textures.py", "tools/resolver_poses.py", "tools/calavera.py",
  "tools/caras_cansadas.py", "tools/carteles.py", "tools/dibujos_tiza.py", "tools/figura2d.py", "tools/roblox/exportar_sombrero.py",
  "historias/_plantilla/escena.py"];
function archivarBlender() {
  const R = raiz(); if (!R || !existe(R)) return;
  const dest = path.join(path.dirname(R), "_archivo_blender"), sello = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  let lista = BLENDER_ARCHIVAR.slice();
  try { lista = lista.concat(fs.readdirSync(path.join(R, "tools")).filter(n => /^test_\w+\.py$/.test(n)).map(n => "tools/" + n)); } catch (e) {}
  const movidos = [];
  for (const rel of lista) {
    const o = path.join(R, rel);
    if (!existe(o)) continue;
    let d = path.join(dest, rel); if (existe(d)) d = path.join(dest, sello, rel);
    try { fs.mkdirSync(path.dirname(d), { recursive: true }); fs.renameSync(o, d); movidos.push(rel); } catch (e) {}
  }
  if (movidos.length) registro.anotar("kit", "lo de Blender archivado en " + dest + ": " + movidos.join(", "));
}
app.whenReady().then(() => setTimeout(() => { try { archivarBlender(); } catch (e) {} const r = sincronizarKit(); if (r.puestos) { console.log("kit actualizado:", r); registro.anotar("kit", "kit de esta versión instalado: " + r.puestos + " archivos puestos, " + r.guardados + " apartados"); } rescatarKit(); vigilarKit(); }, 8000));
/* v3.45.3: recupera los módulos del kit que usan las historias de este equipo y faltan (ver rescatekit.cjs). El resultado
 * sale en «Equipos» (capacidad.rescateKit). v3.45.4: también en el portátil (solo pone lo que falta). */
let rescateKit = null;
function rescatarKit() {
  // (v3.47.1) el rescate recuperaba módulos kit/*.py de Blender del historial de Claude: ya no hay kit de Blender
  if (true) { rescateKit = null; return null; }
  try {
    if (!existe(path.join(raiz(), "kit"))) return null;
    const r = require("./rescatekit.cjs").rescatar(raiz());
    if (r.restaurados.length || r.faltan.length) { rescateKit = r; escribirJson(path.join(estudioDir(), "_rescate_kit.json"), r); console.log("rescate del kit:", r); registro.anotar("kit", "rescate del kit: recuperados " + r.restaurados.map(x => x.nombre + ".py (" + x.de + ")").join(", ") + (r.faltan.length ? "; FALTAN " + r.faltan.join(", ") : "")); }
    else if (rescateKit && (rescateKit.faltan || []).length) rescateKit = null;      // (ya no falta nada: que «Equipos» deje de avisar)
    return r;
  } catch (e) { rescateKit = { fecha: new Date().toISOString(), error: e.message, restaurados: [], faltan: [] }; return null; }
}
ipcMain.handle("kit-sincronizar", async () => sincronizarKit());

/* v3.46 KIT COMPARTIDO (sustituye al «kit propio» de la 3.45.4, que solo llevaba los kit/*.py creados en el ordenador y
 * cada 3 minutos): TODO el árbol del kit (kit, tools, roblox, plantilla y guías) viaja entre los equipos al momento, con
 * borrados y sin pisar nada (ver kitcompartido.cjs). Mismos nombres de llamada que antes (kit-propio-*), así un equipo
 * con la 3.45 sigue entendiendo el paquete (lee «nombres»). */
let kitSubida = null;             // lo último subido: { huella, archivo, ... }
ipcMain.handle("kit-propio-subir", async (e, token, anterior) => {
  try {
    if (kitc.esOrigen(raiz())) return { ok: true, nada: true };
    fs.mkdirSync(baseDir(), { recursive: true });
    const f = path.join(baseDir(), "kit_cambios.tgz");
    const paq = await kitc.empaquetar(raiz(), PARTES.kit, tar, f);
    if (!paq) { kitSubida = null; return { ok: true, nada: true }; }
    const ant = anterior && anterior.huella ? anterior : kitSubida;
    if (ant && ant.huella === paq.huella && ant.archivo) return { ok: true, ...ant };
    let up = { id: null, md5: null, tam: 0 };
    if (paq.rutas.length) up = await drive.subir(token, f, ["RandomStudio", "RandomHistorias", "_Base"]);
    try { fs.unlinkSync(f); } catch (x) {}
    kitSubida = { ok: true, archivo: up.id || "sin-archivo-solo-borrados", md5: up.md5, tam: up.tam, fecha: new Date().toISOString(), ...paq };
    registro.anotar("kit", "cambios de este equipo subidos para los demás: " + paq.rutas.map(x => x.rel).join(", ") + (paq.borrados.length ? "; borrados: " + paq.borrados.join(", ") : ""), { huella: paq.huella, kb: Math.round((up.tam || 0) / 1024) });
    return kitSubida;
  } catch (x) { registro.anotar("kit", "no se pudieron subir los cambios del kit: " + x.message); return { ok: false, error: x.message }; }
});
ipcMain.handle("kit-propio-recibir", async (e, token, info) => {
  if (!info || !info.archivo) return { ok: false, error: "Sin paquete" };
  // (3-11) nunca con Claude u otra cadena en marcha (la interfaz lo repite en el primer hueco); sí con un render de fondo
  if (tarea || empaquetando || ligeras.size) { kitEsperando = true; return { ok: false, pendiente: true, error: "Hay una tarea en marcha" }; }   // (30-11) y las ligeras
  const tmp = path.join(baseDir(), "kit_cambios_recibidos");
  try {
    fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true });
    const rutas = Array.isArray(info.rutas) ? info.rutas : (info.nombres || []).map(n => ({ rel: "kit/" + n }));
    if (rutas.length) {
      const f = path.join(tmp, "kit_cambios.tgz");
      await drive.bajar(token, String(info.archivo), f, info.md5 || null);
      const r = await tar(["-xzf", f, "-C", tmp]);
      if (!r.ok) return r;
    }
    const r = kitc.aplicar(raiz(), PARTES.kit, tmp, { ...info, rutas });
    if (r.puestos.length || r.apartados.length) rescatarKit();
    kitEsperando = false;
    registro.anotar("kit", "recibidos los cambios de " + (info.equipo || "otro equipo") + ": puestos " + (r.puestos.join(", ") || "ninguno") + (r.apartados.length ? "; apartados " + r.apartados.join(", ") : "") + (r.conflictos.length ? "; CONFLICTOS: " + r.conflictos.map(c => c.rel + " (gana " + c.gana + (c.apartado ? ", el de aquí en " + c.apartado : "") + ")").join(", ") : ""), { huella: info.huella });
    return { ok: true, puestos: r.puestos, apartados: r.apartados, conflictos: r.conflictos };
  } catch (x) { registro.anotar("kit", "no se pudieron recibir los cambios del kit: " + x.message); return { ok: false, error: x.message }; }
  finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (x) {} }
});
/** Lo que se ve en «Equipos»: cuántos cambios de este equipo esperan a salir y cuándo fue lo último. */
ipcMain.handle("kit-compartido-estado", async () => {
  try { const c = kitc.cambios(raiz(), PARTES.kit); return { ok: true, origen: kitc.esOrigen(raiz()), pendientes: c.cambiados.length + c.borrados.length, ultimaSubida: kitSubida && kitSubida.fecha || null }; }
  catch (x) { return { ok: false, error: x.message }; }
});
// el vigilante: en cuanto se guarda un archivo del kit, la interfaz pone el kit al día (sube o baja al momento)
let pararVigilante = null;
function vigilarKit() {
  try {
    if (pararVigilante) pararVigilante();
    // (v3.47.3) se miraba kit/ (el de Blender): al archivarlo, el vigilante no arrancaba y los cambios tardaban 3 min en viajar
    if (!existe(path.join(raiz(), "tools"))) return;
    pararVigilante = kitc.vigilar(raiz(), PARTES.kit, () => {
      for (const w of require("electron").BrowserWindow.getAllWindows()) { try { w.webContents.send("kit-cambio", { cuando: Date.now() }); } catch (e) {} }
    });
  } catch (e) {}
}

/* v3.38.1: borrar una historia del estudio. Va a la PAPELERA de este equipo (se puede recuperar), nunca se borra del todo.
 * Solo las hechas con el estudio (las 01-08 hechas a mano no se pueden borrar desde aquí) y nunca la que está trabajando.
 * El Short ya entregado (.historiaslistas) no se toca; la idea vuelve a «por mirar». */
ipcMain.handle("estudio-borrar", async (e, id) => {
  if (!/^\d{2,3}_[\w-]+$/.test(String(id || ""))) return { ok: false, error: "Historia no válida" };
  const c = carpetaDe(id), est = estudioDe(c);
  if (!est.creado) return { ok: false, error: "Esta historia se hizo a mano: no se borra desde el estudio" };
  if (enMarcha(id)) return { ok: false, error: "Está trabajando: párala primero" };
  { const i = cola.indexOf(id); if (i >= 0) cola.splice(i, 1); }
  try { await shell.trashItem(c); } catch (x) { return { ok: false, error: "No se pudo mover a la papelera: " + x.message }; }
  try {
    const ideas = leerIdeas(), idea = ideas.find(x => x.historia === id);
    if (idea) { idea.estado = "nueva"; delete idea.historia; idea.cambio = Date.now(); escribirJson(ideasArchivo(), ideas); }
  } catch (x) {}
  return { ok: true };
});

/* 3-11 BORRAR TERMINADAS (él: «que las historias terminadas solo salgan en terminadas y que se puedan borrar todas o las
 * que yo quiera, porque si no vamos a tener muchísimas historias ocupando espacio»). Solo las que ya tienen su Short a
 * salvo (en Editados de este equipo o subido a Drive y comprobado): se borra DEL TODO la carpeta de trabajo (planos,
 * renders, audio) y sus copias apartadas de relevos, para liberar espacio de verdad (la papelera no lo libera). El Short
 * entregado, su miniatura, la copia de Drive y el guion (guiones/) no se tocan. Sin renumerar: su número ya se usó. */
function tamCarpeta(d) {
  let t = 0;
  try { for (const n of fs.readdirSync(d)) { const x = path.join(d, n); const st = fs.statSync(x); t += st.isDirectory() ? tamCarpeta(x) : st.size; } } catch (e) {}
  return t;
}
/** La carpeta de trabajo de una terminada y sus copias de relevo, del todo (lanza si no se puede). Devuelve lo liberado. */
function borrarCarpetaTerminada(id) {
  const c = carpetaDe(id);
  { const i = cola.indexOf(id); if (i >= 0) cola.splice(i, 1); }
  let liberado = tamCarpeta(c);
  fs.rmSync(c, { recursive: true, force: true });
  // sus copias apartadas de relevos (historias/_relevadas/<id>-<fecha>) y el paquete de relevo local
  try { const rel = path.join(histDir(), "_relevadas"); for (const n of fs.readdirSync(rel)) if (n.startsWith(id + "-")) { liberado += tamCarpeta(path.join(rel, n)); fs.rmSync(path.join(rel, n), { recursive: true, force: true }); } } catch (x) {}
  try { const f = path.join(relevoDir(), id + ".tgz"); if (existe(f)) { liberado += fs.statSync(f).size; fs.unlinkSync(f); } } catch (x) {}
  return liberado;
}
ipcMain.handle("estudio-borrar-terminada", async (e, id) => {
  if (!/^\d{2,3}_[\w-]+$/.test(String(id || ""))) return { ok: false, error: "Historia no válida" };
  let c; try { c = carpetaDe(id); } catch (x) { return { ok: false, error: x.message }; }
  if (enMarcha(id)) return { ok: false, error: "Está trabajando: párala primero" };
  const r = resumen(id), est = estudioDe(c);
  const enDrive = !!(est.drive && (est.drive.archivos || []).length && est.drive.archivos.every(a => a.verificado));
  const enDisco = existe(path.join(r.carpetaEntrega, tituloArchivo(titulo(c)) + ".mp4"));
  if (!enDrive && !enDisco) return { ok: false, error: "No está terminada (su Short no está en Editados ni en Drive): no se borra" };
  let liberado;
  try { liberado = borrarCarpetaTerminada(id); } catch (x) { return { ok: false, error: "No se pudo borrar: " + x.message }; }
  registro.anotar("historias", "borrada la terminada " + id + " (" + Math.round(liberado / 1e6) + " MB liberados; el Short sigue " + (enDisco ? "en Editados" : "") + (enDisco && enDrive ? " y " : "") + (enDrive ? "en Drive" : "") + ")");
  return { ok: true, liberado };
});

/* 3-11 PASO 8: ESTILO DE LAS CIFRAS (solo si la historia lleva contadores.py). La hoja con los 4 estilos sobre el plano con
 * más cifras (tools/contadores_estilos.py) y la elección, que el montaje aplica a todas sin volver a rodar. */
ipcMain.handle("estudio-estilos-cifras", async (e, id) => {
  let c; try { c = carpetaDe(id); } catch (x) { return { ok: false, error: x.message }; }
  if (!existe(path.join(c, "contadores.py"))) return { ok: true, cifras: false };
  const r = await new Promise((fin) => {
    let out = "";
    const p = spawn("python", [path.join(raiz(), "tools", "contadores_estilos.py"), c], { cwd: raiz(), env: { ...process.env, PYTHONIOENCODING: "utf-8" }, windowsHide: true });
    const t = setTimeout(() => { try { p.kill(); } catch (x) {} }, 120000);
    p.stdout.on("data", d => out += d); p.stderr.on("data", d => out += d);
    p.on("error", (x) => { clearTimeout(t); fin({ ok: false, error: x.message }); });
    p.on("close", (code) => { clearTimeout(t); try { fin({ ok: code === 0, ...JSON.parse(out.trim().split(/\r?\n/).pop()) }); } catch (x) { fin({ ok: false, error: out.trim().split(/\r?\n/).slice(-1)[0] || "código " + code }); } });
  });
  if (r.ok && r.hoja) r.imagen = miniDataUrl(r.hoja, 1400);
  return r;
});
ipcMain.handle("estudio-estilo-cifras-poner", async (e, id, op) => {
  let c; try { c = carpetaDe(id); } catch (x) { return { ok: false, error: x.message }; }
  const FORMAS = ["placa", "oscura", "nube", "etiqueta"];
  if (!op || !FORMAS.includes(op.forma)) return { ok: false, error: "Estilo no válido" };
  const v = { forma: op.forma, icono: op.forma === "oscura" && /^[a-z]+$/.test(String(op.icono || "")) ? op.icono : null, fija: true, fecha: new Date().toISOString() };
  escribirJson(path.join(c, "estilo_contadores.json"), v);
  registro.anotar("historias", "estilo de las cifras de " + id + ": " + v.forma + (v.icono ? " con " + v.icono : ""));
  return { ok: true, ...v };
});

/* v3.38.1: renumerar una historia (cuando se borra otra, las de detrás se corren para que no queden huecos).
 * Nunca la que está trabajando (se hace al acabar). Cambia la carpeta, su vídeo historiaNN_final, el guion de guiones/
 * y la referencia de la idea. */
ipcMain.handle("estudio-renumerar", async (e, de, a) => {
  const ok = (x) => /^\d{2,3}_[\w-]+$/.test(String(x || ""));
  if (!ok(de) || !ok(a) || restoDe(de) !== restoDe(a)) return { ok: false, error: "Números no válidos" };
  if (enMarcha(de)) return { ok: false, espera: true, error: "Está trabajando: se renumera al acabar" };
  const c = path.join(histDir(), de), nueva = path.join(histDir(), a);
  if (!existe(c)) return { ok: false, error: "No existe " + de };
  if (existe(nueva)) return { ok: false, espera: true, error: "Ya hay una carpeta " + a + " (se reintenta luego)" };
  if (!estudioDe(c).creado) return { ok: false, error: "Las hechas a mano no se renumeran" };
  const viejo = numDe(de), nn = numDe(a);
  fs.renameSync(c, nueva);
  for (const f of fs.readdirSync(nueva).filter(n => n.startsWith("historia" + viejo + "_final"))) {
    try { fs.renameSync(path.join(nueva, f), path.join(nueva, "historia" + nn + f.slice(("historia" + viejo).length))); } catch (x) {}
  }
  try {
    const g = path.join(raiz(), "guiones");
    for (const f of fs.readdirSync(g).filter(n => n.startsWith("historia-" + viejo + "-")))
      fs.renameSync(path.join(g, f), path.join(g, "historia-" + nn + "-" + f.slice(("historia-" + viejo + "-").length)));
  } catch (x) {}
  try { const ideas = leerIdeas(), i = ideas.find(x => x.historia === de); if (i) { i.historia = a; i.cambio = Date.now(); escribirJson(ideasArchivo(), ideas); } } catch (x) {}
  // (30-11) y su copia de relevo local (si no, «Seguir en…» buscaba <a>.tgz y no la encontraba)
  try { const t0 = path.join(relevoDir(), de + ".tgz"), t1 = path.join(relevoDir(), a + ".tgz"); if (existe(t0) && !existe(t1)) fs.renameSync(t0, t1); } catch (x) {}
  { const i = cola.indexOf(de); if (i >= 0) cola[i] = a; }
  return { ok: true };
});

/* (5-11) RECOPILACIONES (recopilaciones.cjs): su intro y outro se ruedan en Roblox Studio, así que ocupan el hueco
 * principal como una tarea más (las historias que usan Studio esperan en la cola, y siguen solas al terminar). */
function reservarStudio(t) {
  if (tarea || fondo) return false;
  tarea = { lineas: [], acciones: [], inicio: Date.now(), tipo: "agente", ...t, actividad: Date.now() };
  return tarea;
}
function liberarStudio(t, sender) {
  if (tarea === t) tarea = null;
  try { sacarDeCola(sender || (t && t.sender)); } catch (e) {}
}
module.exports = { etapasDe, reservarStudio, liberarStudio, emitir, claveFish, urlArchivo, ocupadaHistorias: () => !!(tarea || fondo || empaquetando),
  // (30-11, él: «los de Carental están en la cola pero no se hace ninguno»): el Ordenador siempre tiene alguna historia en
  // marcha, y la cola esperaba a que no hubiera NINGUNA. Ahora solo espera si una historia usa Roblox Studio (escena,
  // animatic, render) o se está empaquetando; con el guion o las voces, monta a la vez.
  studioOcupado: () => !!(fondo || empaquetando || (tarea && USAN_STUDIO.includes(tarea.etapa))) };   // (29-11) la cola de ReachIt espera mientras hay una historia en marcha

