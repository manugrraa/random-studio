/* RandomCash (30-11): el cifrado. Todo lo de RandomCash viaja y se guarda CIFRADO; solo se abre con su PIN.
 * El código y la web del Studio son públicos (GitHub), así que nada de sus cuentas puede ir en claro a ningún sitio.
 *
 *  - Clave de datos (AES-GCM 256, aleatoria). Con ella se cifra todo.
 *  - Esa clave se guarda «envuelta» dos veces: con el PIN (PBKDF2-SHA256, 600.000 vueltas) y con el código de
 *    recuperación (24 letras que se enseñan UNA vez). Sin uno de los dos no se abre nada: ni el servidor ni nadie.
 *  - Par de claves RSA-OAEP: la pública va en claro en la nube para que, en la fase 2, el servidor pueda guardar los
 *    movimientos del BBVA cifrados para él (sin poder leerlos después); la privada va cifrada con la clave de datos.
 *  - Los datos se comprimen (gzip) antes de cifrar. */
const sutil = () => window.crypto.subtle;
const ITER = 600000;
const enc = new TextEncoder(), dec = new TextDecoder();

export const aB64 = (buf) => { const b = new Uint8Array(buf); let s = ""; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
export const deB64 = (s) => { const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
const azar = (n) => window.crypto.getRandomValues(new Uint8Array(n));

async function derivar(secreto, sal, iter) {
  const base = await sutil().importKey("raw", enc.encode(String(secreto).normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return sutil().deriveKey({ name: "PBKDF2", salt: sal, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
async function cifrarCon(clave, bytes) { const iv = azar(12); const ct = await sutil().encrypt({ name: "AES-GCM", iv }, clave, bytes); return { iv: aB64(iv), ct: aB64(ct) }; }
async function descifrarCon(clave, o) { return new Uint8Array(await sutil().decrypt({ name: "AES-GCM", iv: deB64(o.iv) }, clave, deB64(o.ct))); }

async function comprimir(bytes) {
  if (typeof CompressionStream === "undefined") return { z: false, bytes };
  const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  return { z: true, bytes: new Uint8Array(await new Response(s).arrayBuffer()) };
}
async function descomprimir(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}

/** Código de recuperación: 24 letras/números sin los que se confunden (0/O, 1/I/L), en grupos de 4. */
export function nuevoCodigoRecuperacion() {
  const abc = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", b = azar(24);
  let s = ""; for (let i = 0; i < 24; i++) { s += abc[b[i] % abc.length]; if (i % 4 === 3 && i < 23) s += "-"; }
  return s;
}
const limpiaCodigo = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Crea la caja fuerte nueva: devuelve { cabecera (va a la nube), clave (en memoria), recuperacion (se enseña una vez) }. */
export async function crearCaja(pin) {
  const clave = await sutil().generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
  const cruda = new Uint8Array(await sutil().exportKey("raw", clave));
  const recuperacion = nuevoCodigoRecuperacion();
  const salPin = azar(16), salRec = azar(16);
  const envPin = await cifrarCon(await derivar(pin, salPin, ITER), cruda);
  const envRec = await cifrarCon(await derivar(limpiaCodigo(recuperacion), salRec, ITER), cruda);
  const par = await sutil().generateKey({ name: "RSA-OAEP", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["encrypt", "decrypt"]);
  const pub = await sutil().exportKey("jwk", par.publicKey);
  const priv = await sutil().exportKey("jwk", par.privateKey);
  const privEnc = await cifrarCon(clave, enc.encode(JSON.stringify(priv)));
  const cabecera = { v: 1, iter: ITER, pin: { sal: aB64(salPin), ...envPin }, rec: { sal: aB64(salRec), ...envRec }, pub, privEnc, creada: new Date().toISOString() };
  return { cabecera, clave: await importarClave(cruda), recuperacion };
}
const importarClave = (cruda) => sutil().importKey("raw", cruda, { name: "AES-GCM" }, true, ["encrypt", "decrypt"]);

/** Abre la caja con el PIN (o con el código de recuperación si porCodigo). Lanza «PIN incorrecto» si no cuadra. */
export async function abrirCaja(cabecera, secreto, porCodigo) {
  const env = porCodigo ? cabecera.rec : cabecera.pin;
  try {
    const k = await derivar(porCodigo ? limpiaCodigo(secreto) : secreto, deB64(env.sal), cabecera.iter || ITER);
    return await importarClave(await descifrarCon(k, env));
  } catch (e) { throw new Error(porCodigo ? "Código de recuperación incorrecto" : "PIN incorrecto"); }
}

/** Cambia el PIN (hace falta la caja abierta): devuelve la cabecera nueva. */
export async function cambiarPin(cabecera, clave, pinNuevo) {
  const cruda = new Uint8Array(await sutil().exportKey("raw", clave));
  const sal = azar(16);
  return { ...cabecera, iter: ITER, pinCambio: Date.now(), pin: { sal: aB64(sal), ...(await cifrarCon(await derivar(pinNuevo, sal, ITER), cruda)) } };
}

export async function cifrarDatos(clave, obj) {
  const c = await comprimir(enc.encode(JSON.stringify(obj)));
  return { z: c.z, ...(await cifrarCon(clave, c.bytes)) };
}
export async function descifrarDatos(clave, o) {
  let b = await descifrarCon(clave, o);
  if (o.z) b = await descomprimir(b);
  return JSON.parse(dec.decode(b));
}

/** (fase 2) Lo que el servidor deje cifrado con la clave pública: { k (clave AES envuelta con RSA), iv, ct }. */
export async function abrirDelServidor(cabecera, clave, paquete) {
  const priv = JSON.parse(dec.decode(await descifrarCon(clave, cabecera.privEnc)));
  const kPriv = await sutil().importKey("jwk", priv, { name: "RSA-OAEP", hash: "SHA-256" }, false, ["decrypt"]);
  const cruda = new Uint8Array(await sutil().decrypt({ name: "RSA-OAEP" }, kPriv, deB64(paquete.k)));
  const k = await importarClave(cruda);
  return JSON.parse(dec.decode(await descifrarCon(k, paquete)));
}
