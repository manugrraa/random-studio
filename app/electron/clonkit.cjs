/* (5-12, 4.47.1) EL MONTAJE DE LOS BRUTOS EN CUALQUIER EQUIPO.
 * Él: «al poner a montar las cuatro carpetas… en el móvil tengo puesto que los monte en el ordenador» → las 4 fallaron con
 * «python: can't open file 'E:\A RdeRandom\RandomClon\clon.py'»: el montaje (clon.py brutosmontar) solo existía en el
 * portátil. Ahora viaja como un PAQUETE más («clon»), igual que el kit de RandomHistorias (historias.cjs, base-subir /
 * base-instalar): el portátil (origen) lo sube a Drive cuando cambia y los demás equipos lo instalan solos.
 * El paquete NO va dentro de la app: las versiones se reparten por Supabase (cuota de tráfico) y la música pesa ~65 MB.
 * Lleva: el código del clon (clon.py, config_clon.py, perfil_carpetas.py, clon/), las fuentes de la Biblioteca, los SFX de
 * Carental, las canciones que usa Carental y los Logos de cada negocio (Recursos/<perfil>/Logos). */
const { app } = require("electron");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const CLON_ORIGEN = process.env.RANDOMCLON_DIR || "E:\\A RdeRandom\\RandomClon";   // (la variable, solo para las pruebas)
const existe = (p) => { try { return fs.existsSync(p); } catch (e) { return false; } };

/** Dónde vive el clon en ESTE equipo: el de siempre (E:\A RdeRandom\RandomClon); si el equipo no tiene ese disco, en sus datos. */
function clonDir() {
  if (existe(path.join(CLON_ORIGEN, "clon.py"))) return CLON_ORIGEN;
  if (existe(path.parse(CLON_ORIGEN).root)) return CLON_ORIGEN;
  return path.join(app.getPath("userData"), "RandomClon");
}
const puedeMontar = () => existe(path.join(clonDir(), "clon.py")) && existe(path.join(clonDir(), "clon", "concesionario.py"));

/* Las canciones de Carental: las que el montaje conoce por su nombre (INICIO_MUSICA, MUSICA_COMO) y las que ya salieron en
 * sus proyectos del RandomEditor. Claude elige entre las que hay en la carpeta: en otro equipo, entre estas. */
function cancionesCarental() {
  const nombres = new Set();
  try {
    const src = fs.readFileSync(path.join(CLON_ORIGEN, "clon", "concesionario.py"), "utf8");
    const i = src.indexOf("INICIO_MUSICA = {"), j = src.indexOf("# ----", src.indexOf("MUSICA_COMO = {"));
    for (const m of src.slice(i, j).matchAll(/"([^"]+)":\s*\(?[\d.]/g)) nombres.add(m[1]);
  } catch (e) {}
  const carpetas = require("./carpetas.cjs");
  const dirs = new Set([path.join(CLON_ORIGEN, "_trabajo", "random_editor", "proyectos")]);
  for (const id of perfilesConCarpetas()) { try { dirs.add(path.join(carpetas.carpetasDe(id).trabajo, "random_editor", "proyectos")); } catch (e) {} }
  for (const d of dirs) {
    let fs_ = []; try { fs_ = fs.readdirSync(d).filter(f => /^Carental.*\.json$/i.test(f)); } catch (e) { continue; }
    for (const f of fs_) {
      try { const pr = JSON.parse(fs.readFileSync(path.join(d, f), "utf8"));
        for (const t of pr.pistas || []) if (t.nombre === "Música") for (const c of t.clips || []) if (c.nombre) nombres.add(c.nombre); } catch (e) {}
    }
  }
  const dirM = path.join(CLON_ORIGEN, "Biblioteca", "Música");
  let hay = []; try { hay = fs.readdirSync(dirM); } catch (e) {}
  return hay.filter(f => /\.(mp3|wav|m4a)$/i.test(f) && nombres.has(f.replace(/\.[^.]+$/, ""))).map(f => path.join("Biblioteca", "Música", f));
}
function perfilesConCarpetas() {
  try { return fs.readdirSync(path.join(app.getPath("userData"), "perfiles")).filter(n => /^[a-z0-9][a-z0-9-]{1,39}$/.test(n)); } catch (e) { return []; }
}

/** Todo lo que lleva el paquete: [{ abs, rel, contenido }] (contenido = la huella va por contenido; si no, por tamaño). */
function lista() {
  const out = [];
  const ver = (abs, rel) => {
    let st; try { st = fs.statSync(abs); } catch (e) { return; }
    if (st.isDirectory()) {
      for (const n of fs.readdirSync(abs).sort()) { if (n === "__pycache__" || n.endsWith(".pyc")) continue; ver(path.join(abs, n), rel + "/" + n); }
    } else out.push({ abs, rel, contenido: /\.(py|json|txt|md|cube)$/i.test(abs) && st.size < 2e6, tam: st.size });
  };
  for (const f of ["clon.py", "config_clon.py", "perfil_carpetas.py", "glosario.txt", "clon", "Biblioteca/Fuentes", "Biblioteca/SFX/Carental"]) ver(path.join(CLON_ORIGEN, f), f);
  // (6-12, 4.47.5) y TODOS los scripts sueltos de la raíz (42_renderizar_sin_capcut.py, recortar.py…: el clon los carga con
  // rutas.modulo / rutas.script). Sin ellos el Ordenador fallaba al exportar: «No such file … 42_renderizar_sin_capcut.py»
  try { for (const n of fs.readdirSync(CLON_ORIGEN).sort()) if (/\.py$/i.test(n) && !["clon.py", "config_clon.py", "perfil_carpetas.py"].includes(n)) ver(path.join(CLON_ORIGEN, n), n); } catch (e) {}
  for (const c of cancionesCarental()) ver(path.join(CLON_ORIGEN, c), c.replace(/\\/g, "/"));
  // los logos de cada negocio: junto a su carpeta de brutos (Carental: «E:\A Trabajos\Carental La Carlota\Recursos\Logos»)
  const carpetas = require("./carpetas.cjs");
  // (uno por perfil aunque dos compartan carpeta, como local-carental y reachit-carental: el otro equipo los busca por su id)
  for (const id of perfilesConCarpetas()) {
    let d = null; try { d = path.join(path.dirname(carpetas.carpetasDe(id).bruto), "Logos"); } catch (e) {}
    if (!d || !existe(d)) continue;
    ver(d, "Recursos/" + id + "/Logos");
  }
  return out;
}
async function huella() {
  const h = crypto.createHash("sha1");
  let n = 0;
  for (const x of lista()) {
    h.update(x.rel + "|" + (x.contenido ? crypto.createHash("sha1").update(fs.readFileSync(x.abs)).digest("hex") : x.tam) + "\n");
    if (++n % 25 === 0) await new Promise(ok => setImmediate(ok));
  }
  return h.digest("hex").slice(0, 16);
}
/** Copia lo del paquete a una carpeta temporal (con su estructura) para comprimirla de una vez. */
function preparar(dest) {
  fs.rmSync(dest, { recursive: true, force: true });
  for (const x of lista()) { const d = path.join(dest, ...x.rel.split("/")); fs.mkdirSync(path.dirname(d), { recursive: true }); fs.copyFileSync(x.abs, d); }
}
/** Solo el portátil lo sube: es donde está el clon de verdad (y es el origen del kit de RandomHistorias). */
const esOrigenClon = () => existe(path.join(CLON_ORIGEN, "clon.py")) && existe(path.join(CLON_ORIGEN, "clon", "concesionario.py"));

/* Las carpetas del perfil para el clon (RS_CARPETAS) con lo que falte en este equipo apuntando al paquete: la Biblioteca (si
 * la del perfil no tiene los SFX de Carental) y, si el disco de «trabajo» no existe, unos temporales en sus datos. */
function carpetasParaMontar(perfil, archivo) {
  const carpetas = require("./carpetas.cjs");
  const c = { ...carpetas.carpetasDe(perfil) };
  const dir = clonDir();
  let cambia = false;
  if (!existe(path.join(c.biblioteca || "", "SFX", "Carental")) && existe(path.join(dir, "Biblioteca", "SFX", "Carental"))) { c.biblioteca = path.join(dir, "Biblioteca"); cambia = true; }
  for (const k of ["trabajo", "editados", "resultados"]) if (!c[k] || !existe(path.parse(c[k]).root)) { c[k] = path.join(app.getPath("userData"), "montaje", perfil, k); cambia = true; }
  if (!cambia) return archivo;
  const f = path.join(app.getPath("userData"), "montaje", perfil, "carpetas_montaje.json");
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, JSON.stringify(c, null, 1));
  return f;
}
/** --recursos (donde están los Logos) si junto a los brutos de este equipo no hay. */
function recursosPara(perfil) {
  const carpetas = require("./carpetas.cjs");
  try { if (existe(path.join(path.dirname(carpetas.carpetasDe(perfil).bruto), "Logos"))) return null; } catch (e) {}
  const r = path.join(clonDir(), "Recursos", perfil);
  return existe(path.join(r, "Logos")) ? r : null;
}

/* Las librerías de Python que usa el montaje. Si falta alguna en este equipo, se instala con pip (una vez). */
const LIBRERIAS = [["numpy", "numpy"], ["PIL", "pillow"], ["faster_whisper", "faster-whisper"], ["cv2", "opencv-python-headless"]];
let libsOk = false;
async function asegurarLibrerias(alPaso) {
  if (libsOk) return { ok: true };
  const { spawn } = require("child_process");
  const correr = (args, tope) => new Promise((ok) => {
    let out = "";
    const p = spawn("python", args, { windowsHide: true, env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
    const t = setTimeout(() => { try { p.kill(); } catch (e) {} }, tope);
    p.stdout.on("data", d => { out += d; }); p.stderr.on("data", d => { out += d; });
    p.on("close", (c) => { clearTimeout(t); ok({ codigo: c, out }); }); p.on("error", (e) => { clearTimeout(t); ok({ codigo: -1, out: e.message }); });
  });
  const prueba = "import importlib.util as u;print(','.join(m for m in " + JSON.stringify(LIBRERIAS.map(l => l[0])) + " if not u.find_spec(m)))";
  const r = await correr(["-c", prueba], 60000);
  if (r.codigo !== 0) return { ok: false, error: "Este equipo no tiene Python: " + r.out.trim().slice(-200) };
  const faltan = r.out.trim().split(/\r?\n/).pop().split(",").filter(Boolean);
  if (!faltan.length) { libsOk = true; return { ok: true }; }
  const paquetes = LIBRERIAS.filter(l => faltan.includes(l[0])).map(l => l[1]);
  if (alPaso) alPaso("instalando en este equipo lo que falta para montar: " + paquetes.join(", "));
  try { require("./registro.cjs").anotar("cola", "faltan librerías para montar (" + faltan.join(", ") + "): se instalan con pip"); } catch (e) {}
  const i = await correr(["-m", "pip", "install", "--user", "--disable-pip-version-check", ...paquetes], 20 * 60000);
  if (i.codigo !== 0) return { ok: false, error: "No se pudieron instalar " + paquetes.join(", ") + ": " + i.out.trim().slice(-300) };
  libsOk = true;
  return { ok: true };
}

module.exports = { clonDir, puedeMontar, lista, huella, preparar, esOrigenClon, carpetasParaMontar, recursosPara, asegurarLibrerias };
