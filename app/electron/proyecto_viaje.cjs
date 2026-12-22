/* (6-12, 4.47.7) El PROYECTO del RandomEditor de un vídeo montado por la cola viaja a los otros equipos.
 * Él: «los vídeos montados de Carental en el ordenador al darle a bajar clips y editar, no salen los vídeos bien en el
 * RandomEditor». El proyecto (JSON) solo existía en el equipo que lo montó; el portátil abría uno SUYO viejo con el mismo
 * nombre («Carental - Black Friday» del 29-11, con clips ya borrados) y salía todo en negro.
 *  - El montador, al acabar, sube el proyecto a Drive (RandomStudio/<negocio> - .Proyectos/<id de la carpeta>.json) con
 *    sus carpetas de origen (_origen); la cola apunta en la nube resultado.proyecto_drive.
 *  - El que edita lo baja, cambia las rutas del otro equipo por las suyas (brutos, Biblioteca, salida…), rehace la voz
 *    mejorada (es un .wav que solo estaba en el otro equipo) y lo guarda con un nombre que no pise ninguno suyo. */
const { ipcMain, app } = require("electron");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const carpetas = require("./carpetas.cjs");
const clonkit = require("./clonkit.cjs");
const drive = require("./drive.cjs");

const proyectosDir = () => path.join(clonkit.clonDir(), "_trabajo", "random_editor", "proyectos");
const nombreSeguro = n => String(n || "").replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
const leerJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } };
const escribirJson = (f, j) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + ".tmp", JSON.stringify(j, null, 1), "utf8"); fs.renameSync(f + ".tmp", f); };
const existe = f => { try { return !!f && fs.existsSync(f); } catch (e) { return false; } };

/** Las carpetas con las que monta (o edita) ESTE equipo ese perfil: las mismas que le pasa la cola al clon. */
function carpetasEfectivas(perfil) {
  const f = clonkit.carpetasParaMontar(perfil, null);
  const c = f ? leerJson(f, null) : null;
  return c || { ...carpetas.carpetasDe(perfil) };
}
function recursosDe(perfil, c) {
  return clonkit.recursosPara(perfil) || (c.bruto ? path.dirname(c.bruto) : null);
}

/* ---------------- en el MONTADOR: subirlo ---------------- */
ipcMain.handle("cola-subir-proyecto", async (e, perfil, perfilNombre, nombre, carpetaId, token) => {
  try {
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(String(perfil)) || !/^[\w-]{4,60}$/.test(String(carpetaId))) return { error: "Pedido no válido" };
    const f = path.join(proyectosDir(), nombreSeguro(nombre) + ".json");
    const p = leerJson(f, null);
    if (!p) return { error: "No está el proyecto «" + nombre + "» en este equipo", noEsta: true };
    const c = carpetasEfectivas(perfil);
    p._origen = { equipo: os.hostname(), carpeta: String(carpetaId), clon: clonKitDir(), recursos: recursosDe(perfil, c), carpetas: c, subido: new Date().toISOString() };
    const tmp = path.join(app.getPath("userData"), "montaje", String(perfil), "subir", String(carpetaId) + ".json");
    escribirJson(tmp, p);
    try {
      const r = await drive.subir(token, tmp, ["RandomStudio", (perfilNombre || perfil) + " - .Proyectos"]);
      return { ok: true, id: r.id, md5: r.md5, fecha: p._origen.subido };
    } finally { try { fs.unlinkSync(tmp); } catch (x) {} }
  } catch (x) { return { error: x.message || String(x) }; }
});
const clonKitDir = () => clonkit.clonDir();

/* ---------------- en el que EDITA: traerlo ---------------- */
const norm = s => String(s).replace(/\//g, "\\").replace(/\\+$/, "");
const esRuta = s => typeof s === "string" && /^[A-Za-z]:[\\/]/.test(s);

/** Cambia en todo el proyecto las rutas del otro equipo por las de este. */
function adaptarRutas(p, perfil, rels) {
  const o = p._origen || {};
  const aqui = carpetasEfectivas(perfil);
  const pares = [];
  const par = (de, a) => { if (de && a && typeof de === "string" && typeof a === "string") pares.push([norm(de), norm(a)]); };
  for (const k of Object.keys(o.carpetas || {})) par(o.carpetas[k], aqui[k]);
  par(o.clon, clonkit.clonDir());
  par(o.recursos, recursosDe(perfil, aqui));
  pares.sort((a, b) => b[0].length - a[0].length);
  const raiz = aqui.bruto ? norm(aqui.bruto) : null;
  const porFin = (rels || []).map(r => String(r).replace(/\//g, "\\"));
  let cambiadas = 0, sinSitio = [];
  const cambiar = (s) => {
    const n = norm(s), bajo = n.toLowerCase();
    let nueva = null;
    for (const [de, a] of pares) {
      const d = de.toLowerCase();
      if (bajo === d || bajo.startsWith(d + "\\")) { nueva = a + n.slice(de.length); break; }
    }
    // un clip de la carpeta que no casó con ninguna raíz: por su ruta relativa («Diciembre 5\IMG_1396.MOV»)
    if ((!nueva || !existe(nueva)) && raiz) {
      const rel = porFin.find(r => bajo.endsWith("\\" + r.toLowerCase()));
      if (rel) nueva = raiz + "\\" + rel;
    }
    if (!nueva) return s;
    if (nueva !== s) cambiadas++;
    return nueva;
  };
  const andar = (x, clave) => {
    if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) { if (esRuta(x[i])) x[i] = cambiar(x[i]); else if (x[i] && typeof x[i] === "object") andar(x[i]); } return; }
    for (const k of Object.keys(x)) {
      if (k === "_origen") continue;
      const v = x[k];
      if (esRuta(v)) x[k] = cambiar(v);
      else if (v && typeof v === "object") andar(v, k);
    }
  };
  andar(p);
  // lo que sigue sin estar en este equipo (salvo la voz, que se rehace, y el vídeo de salida, que aún no existe)
  const mirar = (x, k) => {
    if (Array.isArray(x)) { x.forEach(y => y && typeof y === "object" && mirar(y)); return; }
    for (const kk of Object.keys(x)) {
      if (kk === "_origen" || kk === "voz") continue;
      const v = x[kk];
      if (esRuta(v) && kk !== "destino" && kk !== "salida" && !existe(v)) sinSitio.push(v);
      else if (v && typeof v === "object") mirar(v, kk);
    }
  };
  mirar(p);
  return { cambiadas, sinSitio: [...new Set(sinSitio)] };
}

/** La voz mejorada de cada clip: el .wav era del otro equipo; se rehace aquí (mismos ajustes) o se quita. */
function procesarVoz(perfil, ruta, mejorar, aislar) {
  return new Promise((ok) => {
    const dir = clonkit.clonDir();
    const env = { ...process.env, PYTHONIOENCODING: "utf-8", PYTHONDONTWRITEBYTECODE: "1", RS_CARPETAS: clonkit.carpetasParaMontar(perfil, carpetas.archivoCarpetas(perfil)) };
    const p = spawn("python", [path.join(dir, "clon.py"), "redvozproc", ruta, String(mejorar || 0), aislar ? "si" : "no"], { cwd: dir, env, windowsHide: true });
    let out = "";
    const tope = setTimeout(() => { try { p.kill(); } catch (x) {} }, 180000);
    p.stdout.setEncoding("utf8");             // (22-12: con tildes en la ruta, a veces llegaba rota y se quitaba la voz mejorada)
    p.stdout.on("data", d => { out += d; });
    p.on("error", () => { clearTimeout(tope); ok(null); });
    p.on("close", () => {
      clearTimeout(tope);
      for (const l of out.split(/\r?\n/)) { try { const j = JSON.parse(l.trim()); if (j.evento === "hecho" && j.ruta && existe(j.ruta)) return ok(j.ruta); } catch (x) {} }
      ok(null);
    });
  });
}
async function rehacerVoces(p, perfil, alPaso) {
  const clips = [];
  const andar = x => { if (Array.isArray(x)) x.forEach(andar); else if (x && typeof x === "object") { if (x.voz && typeof x.voz === "object" && x.ruta) clips.push(x); for (const k of Object.keys(x)) if (k !== "_origen" && k !== "voz") andar(x[k]); } };
  andar(p);
  const hechas = new Map();
  let rehechas = 0, quitadas = 0;
  for (const c of clips) {
    if (existe(c.voz.ruta)) continue;
    const clave = c.ruta + "|" + (c.voz.mejorar || 0) + "|" + !!c.voz.aislar;
    if (!hechas.has(clave)) {
      alPaso && alPaso("Rehaciendo la voz mejorada (" + (hechas.size + 1) + ")");
      hechas.set(clave, existe(c.ruta) && (c.voz.mejorar || c.voz.aislar) ? await procesarVoz(perfil, c.ruta, c.voz.mejorar, c.voz.aislar) : null);
    }
    const r = hechas.get(clave);
    if (r) { c.voz = { ...c.voz, ruta: r }; rehechas++; }
    else { c.voz = null; quitadas++; }          // sin el .wav, el clip suena con su sonido original (nunca mudo)
  }
  return { rehechas, quitadas };
}

const traidosArchivo = (perfil) => path.join(carpetas.dirDatos(perfil), "proyectos_traidos.json");
function nombreLibre(base, propio) {
  const dir = proyectosDir();
  if (base === propio || !existe(path.join(dir, base + ".json"))) return base;
  for (let i = 2; i < 100; i++) { const n = nombreSeguro(base.slice(0, 74) + " (" + i + ")"); if (n === propio || !existe(path.join(dir, n + ".json"))) return n; }
  return nombreSeguro(base.slice(0, 66) + " " + Date.now());
}

ipcMain.handle("red-traer-proyecto", async (e, perfil, carpeta, token) => {
  const sender = e.sender;
  const paso = t => { try { sender.send("brutos-progreso", { id: "proyecto", texto: t }); } catch (x) {} };
  try {
    if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(String(perfil)) || !carpeta || !carpeta.id) return { error: "Pedido no válido" };
    const pd = carpeta.resultado && carpeta.resultado.proyecto_drive;
    if (!pd || !/^[\w-]{10,}$/.test(String(pd.id))) return { error: "Este vídeo no tiene su proyecto en Drive" };
    const reg = leerJson(traidosArchivo(perfil), {}) || {};
    const ya = reg[carpeta.id];
    const dir = proyectosDir();
    // ya traído y sin cambios en Drive: se abre el de aquí (con lo que él haya retocado)
    if (ya && ya.md5 === pd.md5 && existe(path.join(dir, ya.nombre + ".json"))) return { ok: true, nombre: ya.nombre, yaEstaba: true };
    paso("Bajando el proyecto de Drive");
    const r = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(pd.id) + "?alt=media&supportsAllDrives=true", { headers: { Authorization: "Bearer " + token } });
    if (!r.ok) return { error: "Drive " + r.status + " al bajar el proyecto" };
    const p = JSON.parse(await r.text());
    const { cambiadas, sinSitio } = adaptarRutas(p, perfil, carpeta.clips);
    const voces = await rehacerVoces(p, perfil, paso);
    // un montaje nuevo de la misma carpeta pisa la copia anterior solo si él no la había retocado aquí
    let propio = null;
    if (ya && existe(path.join(dir, ya.nombre + ".json"))) {
      let mt = 0; try { mt = fs.statSync(path.join(dir, ya.nombre + ".json")).mtimeMs; } catch (x) {}
      if (Math.abs(mt - (ya.escrito || 0)) < 2000) propio = ya.nombre;
    }
    const nombre = nombreLibre(nombreSeguro(p.nombre || (carpeta.resultado && carpeta.resultado.proyecto) || "Proyecto"), propio);
    const origen = p._origen || {};
    delete p._origen;
    p.nombre = nombre;
    p.traido = { de: origen.equipo || null, carpeta: carpeta.id, fecha: new Date().toISOString() };
    const f = path.join(dir, nombre + ".json");
    escribirJson(f, p);
    let mt = Date.now(); try { mt = fs.statSync(f).mtimeMs; } catch (x) {}
    reg[carpeta.id] = { nombre, md5: pd.md5, id: pd.id, escrito: mt, traido: new Date().toISOString() };
    escribirJson(traidosArchivo(perfil), reg);
    try { require("./registro.cjs").anotar("cola", "proyecto «" + nombre + "» traído de " + (origen.equipo || "otro equipo") + ": " + cambiadas + " rutas cambiadas, voz rehecha en " + voces.rehechas + " clips" + (voces.quitadas ? ", sin voz mejorada en " + voces.quitadas : "") + (sinSitio.length ? "; sin encontrar: " + sinSitio.slice(0, 5).join(" | ") : "")); } catch (x) {}
    return { ok: true, nombre, cambiadas, sinSitio: sinSitio.slice(0, 20), voces };
  } catch (x) { return { error: x.message || String(x) }; }
  finally { try { sender.send("brutos-progreso", null); } catch (x) {} }
});

module.exports = { adaptarRutas, rehacerVoces };
