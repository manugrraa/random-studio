/* (4.49.0) LA RED DEL MÓVIL. Él (6-12): «tienes que reconfigurar todo el Random Studio para móvil, porque si no, este tipo
 * de cosas fallan» (en Brutos, «Editar en el RandomEditor» no hacía nada en el móvil).
 * En el escritorio existe window.studioFS (lo que da Electron: archivos, el clon, ffmpeg…); en el móvil no. Cada apartado
 * ya oculta o adapta lo suyo, pero si algo se escapa, el error era mudo: el botón «no hacía nada» o la vista se rompía.
 * Esta red lo reconoce (por el nombre de la función del escritorio, que vite saca de electron/preload.cjs) y avisa:
 * «esto se hace en el PC». Además lo apunta, para encontrarlo y arreglarlo (localStorage rs_movil_fallos). */
const API = new Set(typeof __API_PC__ !== "undefined" ? __API_PC__ : []);
const K = "rs_movil_fallos";

/** El nombre de la función del escritorio que falló (o null si el error es otra cosa). */
export function funcionPC(msg) {
  const t = String(msg || "");
  // Chrome/Android: «Cannot read properties of undefined (reading 'clonAbrir')»
  // Safari/iPhone: «undefined is not an object (evaluating 'window.studioFS.clonAbrir')» (o «e().clonAbrir» minificado)
  // Firefox: «window.studioFS is undefined»
  if (/studioFS is undefined|studioFS\b.*(undefined|null)/.test(t) && !/reading|evaluating/.test(t)) return "studioFS";
  const m = /reading '(\w+)'/.exec(t) || /evaluating '[^']*?\.?(\w+)'\)?$/.exec(t) || /evaluating '[^']*?\.(\w+)'/.exec(t);
  if (m && API.has(m[1])) return m[1];
  if (/evaluating 'window\.studioFS\./.test(t)) return "studioFS";
  return null;
}

let _ultimo = 0;
function avisar(nombre) {
  try {
    const l = JSON.parse(localStorage.getItem(K) || "[]");
    l.unshift({ f: nombre, vista: location.hash || "", fecha: new Date().toISOString(), version: typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "" });
    localStorage.setItem(K, JSON.stringify(l.slice(0, 30)));
  } catch (e) {}
  if (Date.now() - _ultimo < 1500) return;   // (un clic puede fallar varias veces seguidas: un solo aviso)
  _ultimo = Date.now();
  try { window.dispatchEvent(new CustomEvent("rs-toast", { detail: "Esto solo se puede hacer en el PC (RandomStudio de escritorio)" })); } catch (e) {}
}

let _puesta = false;
/** La pone main.jsx al arrancar, solo fuera del escritorio. */
export function ponerRedMovil() {
  if (_puesta || typeof window === "undefined" || window.studioFS) return;
  _puesta = true;
  window.addEventListener("error", (ev) => {
    const f = funcionPC((ev.error && ev.error.message) || ev.message);
    if (f) { avisar(f); ev.preventDefault(); }
  });
  window.addEventListener("unhandledrejection", (ev) => {
    const r = ev.reason, f = funcionPC((r && r.message) || r);
    if (f) { avisar(f); ev.preventDefault(); }
  });
}
