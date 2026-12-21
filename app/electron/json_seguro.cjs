/* (22-12) JSON A PRUEBA DE CORTES. Los estados de RandomHistorias (estudio.json, ideas.json, ajustes.json, la base del kit,
 * recopilacion.json, estado.json de la cola…) se escribían encima del archivo bueno: si se iba la luz o se mataba la app a
 * media escritura quedaba cortado o vacío, leerJson devolvía «nada» y la siguiente escritura lo daba por bueno (una historia
 * perdía su idea y sus revisiones, y pasaba por delante de «te toca revisar»).
 * Ahora se escribe aparte (.tmp), se vuelca al disco y se cambia de golpe: o está el de antes o está el nuevo. Y si el que
 * hay está dañado, se guarda al lado (.danado-<fecha>) antes de sustituirlo, para poder mirarlo. Sin Electron. */
const fs = require("fs");
const path = require("path");

const dormir = (ms) => { try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); } catch (e) {} };
function apartarDanado(p) {
  let txt; try { txt = fs.readFileSync(p, "utf8"); } catch (e) { return; }
  try { JSON.parse(txt.replace(/^\uFEFF/, "")); return; } catch (e) {}
  if (!txt.length) return;
  try { fs.copyFileSync(p, p + ".danado-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")); } catch (e) {}
}
function escribirJson(p, v) {
  const texto = JSON.stringify(v, null, 1);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  apartarDanado(p);
  const tmp = p + "." + process.pid + ".tmp";
  const fd = fs.openSync(tmp, "w");
  try { fs.writeFileSync(fd, texto); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  // (Windows no deja cambiar un archivo que otro programa está leyendo en ese instante: se insiste un momento)
  for (let k = 0; ; k++) {
    try { fs.renameSync(tmp, p); return; }
    catch (e) {
      if (k >= 5 || !/^(EPERM|EBUSY|EACCES)$/.test(e.code || "")) {
        try { fs.writeFileSync(p, texto); } finally { try { fs.unlinkSync(tmp); } catch (x) {} }   // como antes
        return;
      }
      dormir(15 * (k + 1));
    }
  }
}
module.exports = { escribirJson };
