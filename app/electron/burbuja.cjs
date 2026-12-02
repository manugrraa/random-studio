/* (2-12-2026) LA «BURBUJA» DE LA APP DE CLAUDE.
 * La app de escritorio de Claude es una app empaquetada (MSIX). Todo lo que se arranca desde una de sus sesiones (una
 * terminal de Claude Code) hereda su AppData VIRTUAL: lo que escribe en %APPDATA% va a
 *   %LOCALAPPDATA%\Packages\Claude_xxx\LocalCache\Roaming\RDeRandom Studio
 * y no a la carpeta de verdad. Ahí dentro el Studio tenía OTRA llave de cifrado (su propio «Local State»): los permisos de
 * Claude pegados allí no se leían fuera (y al revés), la sesión de Google era otra y los iconos que guardaba no los veía
 * Windows (icono en blanco). Él lo vio como «cada día tengo que poner un token nuevo y volver a iniciar sesión».
 *
 *  - enBurbuja(): este Studio se ha abierto dentro de la burbuja (entonces no se toca nada y se avisa).
 *  - rescatar(): fuera de la burbuja, al abrir: los permisos de Claude y las claves de voz que se guardaron dentro se
 *    descifran con la llave de la burbuja (DPAPI del usuario) y se vuelven a guardar con la de verdad (safeStorage).
 *    Nadie ve los permisos: solo pasan de un archivo cifrado a otro. La copia de la burbuja queda como «.rescatado». */
const { app, safeStorage } = require("electron");
const fs = require("fs"), path = require("path"), crypto = require("crypto");
const { spawn } = require("child_process");

const SECRETOS = /^(claude-[a-z0-9][a-z0-9-]{1,19}\.token|fishaudio\.key|elevenlabs\.key)$/;
const anotar = (t, d) => { try { require("./registro.cjs").anotar("burbuja", t, d); } catch (e) {} };

/** Las carpetas «RDeRandom Studio» dentro del AppData virtual de las apps empaquetadas (la de Claude, sobre todo). */
function carpetasBurbuja() {
  const pk = path.join(process.env.LOCALAPPDATA || "", "Packages"), nombre = path.basename(app.getPath("userData"));
  let ls = []; try { ls = fs.readdirSync(pk); } catch (e) { return []; }
  return ls.map(n => path.join(pk, n, "LocalCache", "Roaming", nombre)).filter(d => { try { return fs.statSync(d).isDirectory(); } catch (e) { return false; } });
}

/** ¿Este Studio escribe dentro de una burbuja? (se escribe una sonda y se mira si aparece dentro de alguna) */
let _enBurbuja = null;
function enBurbuja() {
  if (_enBurbuja !== null) return _enBurbuja;
  _enBurbuja = false;
  if (process.platform !== "win32") return false;
  const bs = carpetasBurbuja();
  if (!bs.length) return false;
  const n = ".sonda-" + process.pid + "-" + Date.now(), f = path.join(app.getPath("userData"), n);
  try {
    fs.writeFileSync(f, "1");
    _enBurbuja = bs.some(d => fs.existsSync(path.join(d, n)));
  } catch (e) {}
  try { fs.unlinkSync(f); } catch (e) {}
  if (_enBurbuja) anotar("¡OJO! RandomStudio se ha abierto DENTRO de la app de Claude (desde una terminal de Claude): lo que guarde no lo verá el Studio normal. Ciérralo y ábrelo con su icono.");
  return _enBurbuja;
}

/** La llave AES de un «Local State» de Chromium (os_crypt.encrypted_key, protegida con DPAPI del usuario). */
function llaveDe(localState) {
  return new Promise((ok) => {
    let b64 = "";
    try { const k = Buffer.from(JSON.parse(fs.readFileSync(localState, "utf8")).os_crypt.encrypted_key, "base64"); if (k.slice(0, 5).toString() !== "DPAPI") return ok(null); b64 = k.slice(5).toString("base64"); }
    catch (e) { return ok(null); }
    const ps = "Add-Type -AssemblyName System.Security; $b=[Convert]::FromBase64String([Console]::In.ReadToEnd().Trim()); [Convert]::ToBase64String([Security.Cryptography.ProtectedData]::Unprotect($b,$null,'CurrentUser'))";
    const p = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { windowsHide: true });
    let out = "";
    p.stdout.on("data", d => out += d);
    p.on("error", () => ok(null));
    p.on("close", () => { try { const k = Buffer.from(out.trim(), "base64"); ok(k.length === 32 ? k : null); } catch (e) { ok(null); } });
    p.stdin.end(b64);
  });
}
/** Descifra un dato de safeStorage («v10» + nonce de 12 + cifrado + etiqueta de 16) con una llave dada. */
function descifrar(buf, llave) {
  if (!buf || buf.length < 31 || buf.slice(0, 3).toString() !== "v10") return null;
  try {
    const d = crypto.createDecipheriv("aes-256-gcm", llave, buf.slice(3, 15));
    d.setAuthTag(buf.slice(buf.length - 16));
    return Buffer.concat([d.update(buf.slice(15, buf.length - 16)), d.final()]).toString("utf8");
  } catch (e) { return null; }
}
const leeAqui = (f) => { try { return safeStorage.decryptString(fs.readFileSync(f)); } catch (e) { return null; } };

/** Fuera de la burbuja: trae a la carpeta de verdad los secretos que se guardaron dentro. Devuelve los nombres rescatados. */
async function rescatar() {
  if (process.platform !== "win32" || enBurbuja() || !safeStorage.isEncryptionAvailable()) return [];
  const real = app.getPath("userData"), hechos = [];
  // las de la carpeta de verdad que no se pueden leer aquí: si YA existían, la burbuja las sobrescribió en su sitio, pero
  // cifradas con SU llave (le pasó a la clave de fish.audio el 1-12)
  let ilegibles = []; try { ilegibles = fs.readdirSync(real).filter(n => SECRETOS.test(n) && leeAqui(path.join(real, n)) === null); } catch (e) {}
  for (const b of carpetasBurbuja()) {
    let nombres = []; try { nombres = fs.readdirSync(b).filter(n => SECRETOS.test(n)); } catch (e) {}
    if (!nombres.length && !ilegibles.length) continue;
    const llave = await llaveDe(path.join(b, "Local State"));
    if (!llave) { anotar("hay claves guardadas dentro de la app de Claude, pero no pude abrir su llave", { carpeta: b }); continue; }
    for (const n of ilegibles.slice()) {
      const fr = path.join(real, n), valor = descifrar(fs.readFileSync(fr), llave);
      if (!valor || !valor.trim()) continue;
      fs.writeFileSync(fr, safeStorage.encryptString(valor)); hechos.push(n);
      ilegibles = ilegibles.filter(x => x !== n);
    }
    for (const n of nombres) {
      const fb = path.join(b, n), fr = path.join(real, n);
      const valor = descifrar(fs.readFileSync(fb), llave);
      if (!valor || !valor.trim()) continue;
      const actual = fs.existsSync(fr) ? leeAqui(fr) : null;
      // la de la burbuja gana si aquí no hay, si la de aquí no se puede leer o si la de la burbuja es más nueva
      const nueva = !actual || (actual !== valor && fs.statSync(fb).mtimeMs > fs.statSync(fr).mtimeMs);
      if (nueva) { fs.writeFileSync(fr, safeStorage.encryptString(valor)); hechos.push(n); }
      try { fs.renameSync(fb, fb + ".rescatado"); } catch (e) {}
    }
  }
  if (hechos.length) anotar("rescatadas de la app de Claude (se habían guardado dentro de su burbuja): " + hechos.join(", "));
  return hechos;
}

module.exports = { enBurbuja, rescatar, carpetasBurbuja };
