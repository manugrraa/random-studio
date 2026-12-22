/* 29-11 (ReachIt, Fase 3): el MONTADOR DE LA COLA. Él: "desde el móvil… mandar a la cola para que se vayan haciendo los
 * vídeos… cuando llegue a casa ya están montados y solo tengo que revisarlos". Decidido: monta un PC siempre encendido
 * (el Ordenador; más adelante un mini-servidor).
 * La parte de la nube (leer la cola de cada negocio, reservar la carpeta, apuntar el resultado) la hace la ventana
 * (src/cola.js, con la sesión de Google de la empresa). Aquí, para UNA carpeta de un negocio aunque el Studio esté en otro
 * perfil: 1) baja de Drive solo sus clips a la carpeta de brutos de ESE perfil, 2) la apunta en su estado.json (es lo que
 * lee el clon), 3) lanza `clon.py brutosmontar` con las carpetas y la cuenta de Claude de ese perfil, 4) devuelve cómo quedó.
 * Uno cada vez, y nunca mientras haya una historia en marcha (el Ordenador hace las historias). */
const { ipcMain, app } = require("electron");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const carpetas = require("./carpetas.cjs");
const brutosDe = (c) => (c && (c.grabaciones || c.bruto)) || null;   // (15-12) la carpeta de Brutos (en RDeRandom, «Vídeos RDR\\Sin Editar»)

// (5-12, 4.47.1) el clon ya no es solo del portátil: en los demás equipos llega como paquete (clonkit.cjs)
const clonkit = require("./clonkit.cjs");
let enMarcha = null;           // { perfil, id, inicio, paso }
let clasificando = null;       // (18-12) { perfil, inicio, paso }: clasificar los clips nuevos de un día (uno cada vez, nunca a la vez que un montaje)
// (30-11) el python del montaje: sin tope ni limpieza se quedaba colgado para siempre (o huérfano al cerrar la app)
let procMontar = null, procClasificar = null;
const TOPE_MONTAR = 2 * 3600000;
const matarArbol = (p, sincrono) => { try { if (p && p.pid) require("child_process")[sincrono ? "spawnSync" : "spawn"]("taskkill", ["/PID", String(p.pid), "/T", "/F"], { windowsHide: true, ...(sincrono ? { timeout: 8000 } : {}) }); } catch (e) {} };
app.on("before-quit", () => { for (const p of [procMontar, procClasificar]) if (p) matarArbol(p, true); });   // (22-12) y el de clasificar, que seguía solo

const leerJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch (e) { return d; } };
const { escribirJson } = require("./json_seguro.cjs");   // (22-12) de golpe: un corte de luz no lo deja a medias
const estadoArchivo = (perfil) => path.join(carpetas.carpetasDe(perfil).trabajo, "brutos", "estado.json");

// (30-11, él: «si hace falta descargarse los clips para montarlos, te los descargas, los montas y cuando esté montado
// borras los que te has descargado de Drive… de mi ordenador; del Drive no, del Drive los borro yo»). Se apunta qué bajó la
// cola (bajados_cola.json) para borrar SOLO eso al acabar bien (nunca los brutos que ya estaban en el PC).
// (4.22.3) en los datos del perfil (AppData), no en «temporales»: si esa carpeta cambia, el registro no se pierde
const bajadosArchivo = (perfil) => path.join(carpetas.dirDatos(perfil), "bajados_cola.json");
// (4.23.1, él: «los clips no se tienen que borrar del ordenador hasta que yo le dé el visto bueno… ahora voy a editar los
// vídeos en el RandomEditor y no puedo»). Ya NO se borran al acabar el montaje: solo con «Visto bueno» en la carpeta.
function apuntarBajado(perfil, destino) {
  try { const f = bajadosArchivo(perfil), reg = leerJson(f, {}) || {}; reg[destino] = new Date().toISOString(); escribirJson(f, reg); } catch (x) {}
}
function borrarBajados(perfil, items) {
  const f = bajadosArchivo(perfil), reg = leerJson(f, {}) || {}, raiz = brutosDe(carpetas.carpetasDe(perfil));
  let n = 0, mb = 0;
  for (const it of items) {
    const destino = raiz && path.resolve(raiz, String(it.rel || ""));
    if (!destino || !reg[destino]) continue;
    try { mb += fs.statSync(destino).size / 1e6; fs.unlinkSync(destino); n++; } catch (x) {}
    delete reg[destino];
    try { const d = path.dirname(destino); if (d !== path.resolve(raiz) && !fs.readdirSync(d).length) fs.rmdirSync(d); } catch (x) {}
  }
  escribirJson(f, reg);
  return { n, mb: Math.round(mb) };
}
async function bajar(perfil, token, items, alPaso) {
  const raiz = brutosDe(carpetas.carpetasDe(perfil));
  if (!raiz) throw new Error("El perfil no tiene carpeta de brutos");
  let n = 0;
  for (const it of items) {
    if (!/^[\w-]{10,}$/.test(String(it.id)) || typeof it.rel !== "string") continue;
    const destino = path.resolve(raiz, it.rel);
    if (!destino.startsWith(path.resolve(raiz) + path.sep)) throw new Error("Ruta no válida: " + it.rel);
    n++;
    try { if (fs.statSync(destino).size === Number(it.bytes)) continue; } catch (x) {}
    alPaso("bajando de Drive " + n + "/" + items.length + ": " + it.rel, n - 1, items.length);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    const r = await fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(it.id) + "?alt=media&supportsAllDrives=true", { headers: { Authorization: "Bearer " + token } });
    if (!r.ok || !r.body) throw new Error("Drive " + r.status + " al bajar " + it.rel);
    const tmp = destino + ".bajando", out = fs.createWriteStream(tmp), lector = r.body.getReader();
    // (22-12) si el disco falla a media bajada (lleno, desconectado), se para con su error: antes se esperaba para siempre a
    // que el archivo «siguiera» y la cola se quedaba en «bajando» hasta reiniciar la app
    const roto = new Promise((ok, mal) => out.once("error", mal)); roto.catch(() => {});
    try {
      for (;;) { const { done, value } = await lector.read(); if (done) break; if (!out.write(Buffer.from(value))) await Promise.race([new Promise(ok => out.once("drain", ok)), roto]); }
      await Promise.race([new Promise((ok, mal) => out.end(err => err ? mal(err) : ok())), roto]);
    } catch (x) { try { lector.cancel().catch(() => {}); } catch (y) {} try { out.destroy(); fs.unlinkSync(tmp); } catch (y) {} throw x; }   // (30-11) sin restos «.bajando»
    fs.renameSync(tmp, destino);
    apuntarBajado(perfil, destino);
  }
}

// (4.22.3, él: «con su barra de progreso, diciéndome cómo va cada vídeo… una estimación de cuánto tarda, como RandomHistorias»)
// El clon dice en qué paso va (evento «paso») y cuánto lleva de cada uno («progreso» hechos/total); cada paso ocupa en la
// barra lo que tardó de media (medido con «300€ al mes»: escuchar 13 %, Claude repasa 9 %, fotogramas 5 %, guion 26 %,
// preparar 5 %, exportar 37 %). Bajar de Drive va antes (0-5 %).
const FASES = { bajando: [0, .05, "Bajando los clips de Drive"], transcribir: [.05, .18, "Escuchando los clips"], corregir: [.18, .27, "Claude repasa lo que se oye"],
  fotogramas: [.27, .32, "Mirando los fotogramas"], guion: [.32, .58, "Claude decide el montaje"], exportar: [.58, .63, "Preparando el vídeo"], render: [.63, 1, "Exportando el vídeo"] };
function avance(fase, h, t) {
  const f = FASES[fase]; if (!f || !enMarcha) return;
  const x = f[0] + (f[1] - f[0]) * (t > 0 ? Math.max(0, Math.min(1, h / t)) : 0);
  enMarcha.fase = fase; enMarcha.paso = f[2];
  enMarcha.frac = Math.max(enMarcha.frac || 0, Math.min(.99, x));
}
ipcMain.handle("cola-ocupada", async () => {
  let historias = false;
  try { const h = require("./historias.cjs"); historias = h.studioOcupado ? h.studioOcupado() : h.ocupadaHistorias(); } catch (e) {}
  return { montando: enMarcha, clasificando, historias, puede: clonkit.puedeMontar() };
});

ipcMain.handle("cola-montar", async (e, perfil, perfilNombre, carpeta, token, items, modelo, tipo) => {
  if (enMarcha) return { error: "Ya se está montando otra carpeta de la cola" };
  if (clasificando) return { esperar: true, error: "Se están clasificando clips nuevos" };
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(String(perfil)) || !carpeta || !carpeta.id) return { error: "Pedido no válido" };
  // (5-12) sin el programa de montaje no se baja nada ni se marca la carpeta: vuelve a la cola para otro equipo
  if (!clonkit.puedeMontar()) return { error: "Este equipo aún no tiene el programa de montaje (llega solo del portátil por Drive)", sinClon: true };
  // (4-12, 4.44.0, él: «montar los vídeos de Rental mientras se está renderizando en el Roblox Studio. Claro que se puede»):
  // ya no se espera a que Roblox Studio quede libre; el montaje de un negocio va a la vez que las historias
  enMarcha = { perfil, id: carpeta.id, nombre: carpeta.nombre, inicio: Date.now(), paso: "Empezando", fase: "bajando", frac: 0 };
  const paso = (t, h, tot) => { if (!enMarcha) return; if (h != null) avance("bajando", h, tot); enMarcha.detalle = t; };
  try {
    carpetas.archivoCarpetas(perfil);              // (4.22.2) el carpetas.json del clon, al día con el de la app
    await bajar(perfil, token, items || [], paso);
    // la carpeta, tal cual viene de la nube, en el estado.json de ese perfil (el clon la lee de ahí y apunta el resultado)
    const f = estadoArchivo(perfil);
    const est = { descartados: [], carpetas: [], nombres: {}, ...leerJson(f, {}) };
    const i = est.carpetas.findIndex(x => x.id === carpeta.id);
    const c = { ...(i >= 0 ? est.carpetas[i] : {}), ...carpeta, estado: "montando", error: null };
    if (i >= 0) est.carpetas[i] = c; else est.carpetas.unshift(c);
    escribirJson(f, est);
    // (5-12) las librerías de Python que usa el montaje (en un equipo sin ellas, se instalan una vez)
    const libs = await clonkit.asegurarLibrerias((t) => paso(t));
    if (!libs.ok) throw new Error(libs.error);
    avance("transcribir", 0, 1); paso("montando con el clon");
    const CLON_DIR = clonkit.clonDir();
    const env = require("./claude.cjs").entornoClaude({ PYTHONIOENCODING: "utf-8", PYTHONDONTWRITEBYTECODE: "1", RS_CARPETAS: clonkit.carpetasParaMontar(perfil, carpetas.archivoCarpetas(perfil)),
      // (6-12, 4.47.4) dónde está Claude Code en ESTE equipo (en el Ordenador no está en el PATH: «[WinError 2]»)
      CLAUDE_EXE: require("./claude.cjs").exeClaude() || "" }, undefined, perfil);
    const recursos = clonkit.recursosPara(perfil);
    const args = [path.join(CLON_DIR, "clon.py"), "brutosmontar", carpeta.id, "--perfil", String(perfilNombre || "Carental"), ...(modelo ? ["--modelo", String(modelo)] : []), ...(recursos ? ["--recursos", recursos] : []),
      ...(/^[a-z]{3,30}$/.test(String(tipo || "")) ? ["--tipo", tipo] : [])];   // (4.179.0) el nicho de MDM: elige la receta del sector
    let errClon = "", colaErr = "";
    const codigo = await new Promise((ok) => {
      const p = spawn("python", args, { cwd: CLON_DIR, env, windowsHide: true });
      procMontar = p;
      const tope = setTimeout(() => { paso("cortado: más de 2 h montando"); matarArbol(p); }, TOPE_MONTAR);
      p.on("close", () => { clearTimeout(tope); if (procMontar === p) procMontar = null; });
      p.on("error", () => { clearTimeout(tope); if (procMontar === p) procMontar = null; });
      let fase = "transcribir";
      p.stdout.on("data", d => { for (const l of String(d).trim().split(/\r?\n/)) { try {
        const j = JSON.parse(l);
        if (j.evento === "error" && j.mensaje) errClon = String(j.mensaje).slice(0, 300);
        if (j.evento === "paso" && FASES[j.paso]) { fase = j.paso; avance(fase, 0, 1); }
        if (j.evento === "progreso" && Number(j.total) > 0) {
          if (fase === "exportar" && Number(j.total) > 1) fase = "render";      // el render cuenta segundos de vídeo
          avance(fase, Number(j.hechos) || 0, Number(j.total));
        }
        if (j.detalle || j.paso) paso(String(j.detalle || j.paso).slice(0, 140));
      } catch (x) {} } });
      p.stderr.on("data", d => { colaErr = (colaErr + String(d)).slice(-2000); });
      p.on("close", ok);
      p.on("error", () => ok(-1));
    });
    const final = ((leerJson(f, {}).carpetas) || []).find(x => x.id === carpeta.id) || null;
    const ok = codigo === 0 && final && final.estado === "montado";
    if (!ok) {
      const ult = colaErr.trim().split(/\r?\n/).filter(Boolean).pop() || "";
      // (4.47.4) con el paso en que falló («[WinError 2]» a secas no decía qué faltaba)
      const enPaso = enMarcha && enMarcha.paso ? enMarcha.paso + ": " : "";
      const motivo = enPaso + (errClon || (final && final.error) || ult || ("el clon acabó con el código " + codigo));
      try { require("./registro.cjs").anotar("cola", "«" + carpeta.nombre + "» falló: " + motivo, { codigo, stderr: colaErr.slice(-600) }); } catch (x) {}
      return { ok: false, codigo, carpeta: final, error: motivo };
    }
    return { ok, codigo, carpeta: final };
  } catch (x) {
    return { error: x.message || String(x) };
  } finally { enMarcha = null; }
});

/** (18-12, MDM Studio 0.14) CLASIFICAR SOLOS LOS CLIPS NUEVOS de un día. Él: «que los clips que se suban al Drive se
 *  clasifiquen solos en carpetas para montar… yo solo reviso». Baja de Drive los clips nuevos (y los de las carpetas de ese
 *  día que aún aceptan clips, para leerlos), y `clon.py clasificar` (clon/clasificar.py) los escucha, los mira y Claude los
 *  junta por vídeo. Devuelve { ok, salida: { carpetas, sin_carpeta } }; la ventana lo apunta en la nube. Los clips que
 *  quedan sin carpeta y bajó esto se borran del PC al acabar (los de las carpetas, con el visto bueno, como siempre). */
ipcMain.handle("cola-clasificar", async (e, perfil, perfilNombre, token, items, entrada, modelo) => {
  if (enMarcha || clasificando) return { esperar: true };
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(String(perfil)) || !entrada || !Array.isArray(entrada.clips)) return { error: "Pedido no válido" };
  if (!clonkit.puedeMontar()) return { sinClon: true, error: "Este equipo aún no tiene el programa de montaje" };
  clasificando = { perfil, inicio: Date.now(), paso: "Bajando los clips nuevos de Drive", nombre: entrada.nombre || "" };
  const paso = (t) => { if (clasificando) clasificando.paso = String(t).slice(0, 140); };
  const raiz = brutosDe(carpetas.carpetasDe(perfil));
  const antes = new Set(Object.keys(leerJson(bajadosArchivo(perfil), {}) || {}));
  try {
    if (!raiz) throw new Error("El perfil no tiene carpeta de brutos");
    carpetas.archivoCarpetas(perfil);
    await bajar(perfil, token, items || [], (t) => paso(t));
    const conRuta = (rel) => ({ rel, ruta: path.resolve(raiz, String(rel)) });
    const ent = { ...entrada, modelo: modelo || entrada.modelo || undefined,
      clips: entrada.clips.map(conRuta),
      existentes: (entrada.existentes || []).map(x => ({ ...x, clips: (x.clips || []).map(conRuta) })) };
    const libs = await clonkit.asegurarLibrerias((t) => paso(t));
    if (!libs.ok) throw new Error(libs.error);
    const dir = path.join(carpetas.dirDatos(perfil), "clasificar");
    fs.mkdirSync(dir, { recursive: true });
    const fe = path.join(dir, "entrada.json"), fsal = path.join(dir, "salida.json");
    escribirJson(fe, ent); try { fs.unlinkSync(fsal); } catch (x) {}
    const CLON_DIR = clonkit.clonDir();
    const env = require("./claude.cjs").entornoClaude({ PYTHONIOENCODING: "utf-8", PYTHONDONTWRITEBYTECODE: "1", RS_CARPETAS: clonkit.carpetasParaMontar(perfil, carpetas.archivoCarpetas(perfil)),
      CLAUDE_EXE: require("./claude.cjs").exeClaude() || "" }, undefined, perfil);
    let errClon = "", err = "";
    const codigo = await new Promise((ok) => {
      const p = spawn("python", [path.join(CLON_DIR, "clon.py"), "clasificar", fe, fsal], { cwd: CLON_DIR, env, windowsHide: true });
      procClasificar = p;
      const tope = setTimeout(() => matarArbol(p), 45 * 60000);
      p.stdout.on("data", d => { for (const l of String(d).trim().split(/\r?\n/)) { try {
        const j = JSON.parse(l);
        if (j.evento === "error" && j.mensaje) errClon = String(j.mensaje).slice(0, 300);
        if (j.detalle) paso(j.detalle + (j.total ? " (" + (Number(j.hechos) + 1) + "/" + j.total + ")" : ""));
      } catch (x) {} } });
      p.stderr.on("data", d => { err = (err + String(d)).slice(-2000); });
      const fin = (c) => { clearTimeout(tope); if (procClasificar === p) procClasificar = null; ok(c); };
      p.on("close", fin);
      p.on("error", () => fin(-1));
    });
    const salida = leerJson(fsal, null);
    if (codigo !== 0 || !salida) {
      const motivo = errClon || err.trim().split(/\r?\n/).filter(Boolean).pop() || ("el clon acabó con el código " + codigo);
      try { require("./registro.cjs").anotar("cola", "clasificar «" + (entrada.nombre || "") + "» falló: " + motivo, { stderr: err.slice(-600) }); } catch (x) {}
      return { ok: false, error: motivo };
    }
    // los clips que bajó ESTO y quedaron sin carpeta, fuera del PC (de Drive no se borra nada)
    const sin = (salida.sin_carpeta || []).map(x => x.clip).filter(rel => { const d = path.resolve(raiz, String(rel)); return !antes.has(d); });
    if (sin.length) borrarBajados(perfil, sin.map(rel => ({ rel })));
    return { ok: true, salida };
  } catch (x) {
    return { ok: false, error: x.message || String(x) };
  } finally { clasificando = null; }
});

/** (4.48.1) Vuelve a bajar de Drive los clips de un vídeo ya montado (para el RandomEditor del móvil): a la carpeta de
 *  brutos de ese perfil, con su misma ruta; los que ya están no se bajan, y se apuntan para borrarse con el visto bueno. */
ipcMain.handle("cola-bajar-clips", async (e, perfil, token, items) => {
  try { await bajar(perfil, token, Array.isArray(items) ? items : [], () => {}); return { ok: true }; }
  catch (x) { return { error: x.message }; }
});

/** Los clips de una carpeta en ESTE PC: cuántos faltan y cuántos bajó de Drive (y se pueden borrar con el visto bueno). */
ipcMain.handle("cola-clips-pc", async (e, perfil, rels) => {
  const raiz = brutosDe(carpetas.carpetasDe(perfil));
  if (!raiz) return { faltan: (rels || []).length, bajados: 0, mb: 0 };
  const reg = leerJson(bajadosArchivo(perfil), {}) || {};
  let faltan = 0, bajados = 0, mb = 0;
  for (const rel of Array.isArray(rels) ? rels : []) {
    const d = path.resolve(raiz, String(rel));
    let tam = -1; try { tam = fs.statSync(d).size; } catch (x) {}
    if (tam < 0) faltan++;
    else if (reg[d]) { bajados++; mb += tam / 1e6; }
  }
  return { faltan, bajados, mb: Math.round(mb) };
});
/** Visto bueno: borra del PC los clips de la carpeta que se bajaron de Drive (de Drive no se borra nada). */
ipcMain.handle("cola-visto-bueno", async (e, perfil, nombre, rels, motivo) => {
  const r = borrarBajados(perfil, (Array.isArray(rels) ? rels : []).map(rel => ({ rel })));
  try { require("./registro.cjs").anotar("cola", (motivo || "visto bueno") + " a «" + nombre + "»: borrados del PC " + r.n + " clips bajados de Drive (" + r.mb + " MB)"); } catch (x) {}
  return { ok: true, ...r };
});

module.exports = { apuntarBajado, ocupadaCola: () => enMarcha, bajar };   // (4.48.0) bajar: también para «nuevo desde Brutos» del móvil
