/* Google Drive como almacén de RandomStudio (v3.30).
 *
 * Sube archivos ENTEROS, tal cual (Drive guarda el original byte a byte: el Short y la miniatura no pierden calidad;
 * lo comprobamos comparando el MD5 de Drive con el del archivo del disco). Permiso «drive.file»: la app solo ve y toca
 * lo que ella misma ha subido, nunca el resto de tu Drive.
 * Estructura: RandomStudio / <perfil> / <apartado> / <carpeta> / archivo
 *
 * Se registra solo con require("./drive.cjs") (desde historias.cjs).
 */
const { ipcMain } = require("electron");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const API = "https://www.googleapis.com/drive/v3";
const SUBIDA = "https://www.googleapis.com/upload/drive/v3/files";
const CARPETA = "application/vnd.google-apps.folder";
const TIPOS = { ".mp4": "video/mp4", ".png": "image/png", ".jpg": "image/jpeg", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".txt": "text/plain", ".json": "application/json", ".zip": "application/zip" };

async function g(token, url, opts = {}) {
  const r = await fetch(url, { ...opts, headers: { Authorization: "Bearer " + token, ...(opts.headers || {}) } });
  if (!r.ok) {
    const t = await r.text();
    if (r.status === 403 && /insufficient|scope/i.test(t)) throw new Error("Falta el permiso de Drive: vuelve a conectar Google (Ajustes → Google)");
    throw new Error("Drive " + r.status + ": " + t.slice(0, 200));
  }
  return r;
}

const esc = (s) => String(s).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
async function carpeta(token, nombre, padre) {
  const q = `name='${esc(nombre)}' and mimeType='${CARPETA}' and trashed=false and '${padre || "root"}' in parents`;
  const j = await (await g(token, API + "/files?fields=files(id)&q=" + encodeURIComponent(q))).json();
  if (j.files && j.files[0]) return j.files[0].id;
  const c = await (await g(token, API + "/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: nombre, mimeType: CARPETA, parents: [padre || "root"] }) })).json();
  return c.id;
}
const cacheCarpetas = new Map();          // «a/b/c» -> id (al archivar miles de archivos no se pregunta cada vez)
async function rutaCarpetas(token, partes) {
  let id = null, clave = "";
  // (30-11) la ruta puede empezar por una carpeta ya elegida en Drive: { id } (p. ej. «Carental la Carlota/AA terminado»)
  if (partes[0] && typeof partes[0] === "object") { id = String(partes[0].id); clave = "#" + id; partes = partes.slice(1); }
  for (const p of partes) {
    clave += "/" + String(p).slice(0, 120);
    if (cacheCarpetas.has(clave)) { id = cacheCarpetas.get(clave); continue; }
    id = await carpeta(token, String(p).slice(0, 120), id);
    cacheCarpetas.set(clave, id);
  }
  return id;
}

/** (22-12) Lo que llega de la red, a un archivo. Con el disco lleno o la red cortada acaba con error (antes se quedaba esperando para
 *  siempre) y no deja el trozo suelto. alLlegar(bytes): para la barra. */
async function aDisco(r, tmp, alLlegar) {
  const { Readable, Transform } = require("stream");
  const { pipeline } = require("stream/promises");
  const cuenta = new Transform({ transform(b, _, ok) { try { alLlegar && alLlegar(b.length); } catch (e) {} ok(null, b); } });
  try { await pipeline(Readable.fromWeb(r.body), cuenta, fs.createWriteStream(tmp)); }
  catch (e) { try { fs.unlinkSync(tmp); } catch (x) {} throw e.code === "ENOSPC" ? new Error("No queda sitio en el disco") : e; }
}
/** Baja un archivo de Drive (de los que subió la app) a una ruta local y comprueba que es idéntico. */
async function bajar(token, id, destino, md5Esperado) {
  const r = await g(token, API + "/files/" + encodeURIComponent(id) + "?alt=media");
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  const tmp = destino + ".bajando";
  await aDisco(r, tmp);
  if (md5Esperado && (await md5(tmp)) !== md5Esperado) { fs.unlinkSync(tmp); throw new Error("La copia bajada no es idéntica: " + path.basename(destino)); }
  fs.renameSync(tmp, destino);
}

function md5(ruta) {
  return new Promise((ok, ko) => {
    const h = crypto.createHash("md5");
    fs.createReadStream(ruta).on("data", d => h.update(d)).on("end", () => ok(h.digest("hex"))).on("error", ko);
  });
}

/** Sube (o sustituye, si ya existe con el mismo nombre en esa carpeta) un archivo. Subida reanudable por trozos. */
async function subir(token, ruta, partes, alProgreso) {
  const acabar = require("./hijos.cjs").trabajo("la subida a Drive de " + path.basename(ruta));   // (22-12) una actualización espera
  try { return await subirUna(token, ruta, partes, alProgreso); } finally { acabar(); }
}
async function subirUna(token, ruta, partes, alProgreso) {
  try { return await _subir(token, ruta, partes, alProgreso); }
  catch (e) {
    // (v3.42.1) la carpeta de la caché ya no existe en Drive (la borraste): se olvida la caché y se vuelve a intentar
    if (!/Drive 404/.test(e.message || "")) throw e;
    cacheCarpetas.clear();
    return await _subir(token, ruta, partes, alProgreso);
  }
}
async function _subir(token, ruta, partes, alProgreso) {
  const tam = fs.statSync(ruta).size, nombre = path.basename(ruta);
  const padre = await rutaCarpetas(token, partes);
  const q = `name='${esc(nombre)}' and '${padre}' in parents and trashed=false`;
  const prev = ((await (await g(token, API + "/files?fields=files(id)&q=" + encodeURIComponent(q))).json()).files || [])[0];
  const tipo = TIPOS[path.extname(ruta).toLowerCase()] || "application/octet-stream";
  const ini = await g(token, (prev ? SUBIDA + "/" + prev.id : SUBIDA) + "?uploadType=resumable&fields=id,md5Checksum,webViewLink,webContentLink,size", {
    method: prev ? "PATCH" : "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": tipo, "X-Upload-Content-Length": String(tam) },
    body: JSON.stringify(prev ? { name: nombre } : { name: nombre, parents: [padre] }),
  });
  const sesion = ini.headers.get("location");
  const TROZO = 16 * 1024 * 1024;
  const fd = fs.openSync(ruta, "r");
  let enviado = 0, fin = null, fallos = 0;
  // (22-12) por dónde va: Drive dice cuánto le ha llegado (308 con «Range: bytes=0-N»). Un corte o un 5xx repite solo ese trozo, hasta 5
  // veces seguidas; antes tiraba la subida entera (una recopilación de 2 GB)
  const cuantoTiene = (r) => { const m = /bytes=0-(\d+)/.exec(r.headers.get("range") || ""); return m ? Number(m[1]) + 1 : 0; };
  try {
    while (!fin) {
      const n = Math.min(TROZO, tam - enviado), buf = Buffer.alloc(n);
      fs.readSync(fd, buf, 0, n, enviado);
      let r = null, error = "";
      try { r = await fetch(sesion, { method: "PUT", signal: AbortSignal.timeout(10 * 60000), headers: { "Content-Length": String(n), "Content-Range": tam ? `bytes ${enviado}-${enviado + n - 1}/${tam}` : "bytes */0" }, body: buf }); }
      catch (e) { error = e.message; }
      if (r && r.status === 308) { const v = cuantoTiene(r); if (v > enviado) fallos = 0; else if (++fallos > 5) throw new Error("Drive no recibe el archivo"); enviado = v; alProgreso && alProgreso(enviado / tam); continue; }
      if (r && r.ok) { fin = await r.json(); enviado = tam; alProgreso && alProgreso(1); break; }
      if (r) error = "Drive " + r.status + ": " + (await r.text()).slice(0, 200);
      if ((r && r.status < 500 && r.status !== 429 && r.status !== 408) || ++fallos > 5) throw new Error(error || "se cortó la subida");
      await new Promise(ok => setTimeout(ok, Math.min(60000, (Number(process.env.RS_ESPERA_DRIVE) || 2000) * 2 ** fallos)));
      try {
        const q = await fetch(sesion, { method: "PUT", signal: AbortSignal.timeout(60000), headers: { "Content-Length": "0", "Content-Range": "bytes */" + tam } });
        if (q.status === 308) enviado = cuantoTiene(q); else if (q.ok) { fin = await q.json(); alProgreso && alProgreso(1); }
      } catch (e) {}
    }
  } finally { fs.closeSync(fd); }
  const local = await md5(ruta);
  if (fin.md5Checksum && fin.md5Checksum !== local) throw new Error("La copia de Drive no es idéntica a la del disco (" + nombre + ")");
  return { id: fin.id, nombre, tam, md5: local, verificado: fin.md5Checksum === local, ver: fin.webViewLink, bajar: fin.webContentLink, carpeta: padre };
}

async function espacio(token) {
  const j = await (await g(token, API + "/about?fields=storageQuota")).json();
  const q = j.storageQuota || {};
  return { limite: Number(q.limit || 0), usado: Number(q.usage || 0), enDrive: Number(q.usageInDrive || 0) };
}

ipcMain.handle("drive-espacio", async (e, token) => {
  try { return { ok: true, ...(await espacio(token)) }; } catch (x) { return { ok: false, error: x.message }; }
});

/** v3.41: borra un archivo que subió la app (la copia de relevo de una historia ya terminada). */
async function borrar(token, id) { await g(token, API + "/files/" + encodeURIComponent(id), { method: "DELETE" }); }

/* (30-11) para ordenar la carpeta de terminados que él elige: lo que hay dentro, mover y mandar a la papelera */
async function hijos(token, padre) {
  const out = []; let pag = "";
  do {
    const q = `'${padre}' in parents and trashed=false`;
    const j = await (await g(token, API + "/files?pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&fields=" + encodeURIComponent("nextPageToken,files(id,name,mimeType,size,modifiedTime)")
      + "&q=" + encodeURIComponent(q) + (pag ? "&pageToken=" + pag : ""))).json();
    out.push(...(j.files || [])); pag = j.nextPageToken || "";
  } while (pag);
  return out.map(f => ({ ...f, carpeta: f.mimeType === CARPETA }));
}
async function mover(token, id, a, de) {
  await g(token, API + "/files/" + encodeURIComponent(id) + "?supportsAllDrives=true&addParents=" + encodeURIComponent(a) + "&removeParents=" + encodeURIComponent(de), { method: "PATCH", headers: { "Content-Type": "application/json" }, body: "{}" });
}
async function papelera(token, id) {
  await g(token, API + "/files/" + encodeURIComponent(id) + "?supportsAllDrives=true", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trashed: true }) });
}
async function crearCarpeta(token, nombre, padre) {
  const c = await (await g(token, API + "/files?supportsAllDrives=true&fields=id", { method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: nombre, mimeType: CARPETA, parents: [padre] }) })).json();
  return c.id;
}

module.exports = { subir, bajar, aDisco, espacio, rutaCarpetas, md5, borrar, hijos, mover, papelera, crearCarpeta };
