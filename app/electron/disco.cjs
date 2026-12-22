/* (22-12, 4.177.0) Guardar JSON sin perderlo. Había seis copias de esto y varias escribían encima del archivo: con un corte de luz o
 * un cierre forzado a mitad quedaba a medias, al leerlo se daba por vacío y el siguiente guardado borraba lo demás para siempre
 * (p. ej. el índice de lo archivado en Drive, cuyos originales ya no están en el disco).
 *  - escribirJson: a un temporal y luego se cambia el nombre (nunca hay un archivo a medias);
 *  - leerJson: si el archivo está pero no se puede leer, se aparta como «<nombre>.roto-<fecha>» en vez de darlo por perdido. */
const fs = require("fs");
const path = require("path");

const dormir = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) {} };
function escribirTexto(f, texto) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const tmp = f + "." + process.pid + ".tmp";
  fs.writeFileSync(tmp, texto, "utf8");
  // en Windows el antivirus o el indexador pueden tenerlo abierto un instante (EPERM/EBUSY)
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, f); return; }
    catch (e) { if (i >= 5) { try { fs.writeFileSync(f, texto, "utf8"); } finally { try { fs.unlinkSync(tmp); } catch (x) {} } return; } dormir(30 * (i + 1)); }
  }
}
const escribirJson = (f, v, sangria = 1) => escribirTexto(f, JSON.stringify(v, null, sangria));
function leerJson(f, def = null) {
  let t; try { t = fs.readFileSync(f, "utf8"); } catch (e) { return def; }
  try { return JSON.parse(t.replace(/^\uFEFF/, "")); }
  catch (e) {
    if (t.trim()) { try { fs.renameSync(f, f + ".roto-" + new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)); } catch (x) {}
      try { require("./registro.cjs").anotar("error", "no se puede leer " + path.basename(f) + ": se aparta (" + e.message + ")"); } catch (x) {} }
    return def;
  }
}
module.exports = { escribirTexto, escribirJson, leerJson };
