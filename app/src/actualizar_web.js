/* (2-12, 4.38.4) La web (index.html, cash.html, fit.html en GitHub Pages) también se pone al día sola.
 * Él, con Safari: seguía viendo los fallos ya arreglados, porque el navegador guarda la página hasta 10 min
 * (Cache-Control de GitHub) y la app no sabía que había otra.
 *  - publicar.mjs deja al lado un version.json diminuto ({ version }).
 *  - Al abrir la página y al volver a ella (como mucho cada 2 min) se mira ese archivo, sin caché.
 *  - Si hay una más nueva: al abrir, se baja la página nueva y se recarga sola (aún no se ha tocado nada);
 *    al volver a la app, un aviso «Hay una versión nueva · Actualizar» (para no cortar un entreno a medias).
 *  - Nunca en bucle: si tras recargar sigue la vieja (la red aún la sirve), solo el aviso.
 * Solo en la web publicada: ni en el Studio de escritorio (tiene su propio aviso) ni en vite. Nada de Supabase. */
import { APP_VERSION } from "./base";

const num = (v) => String(v || "0").split(".").map(n => parseInt(n, 10) || 0).reduce((a, n) => a * 1000 + n, 0);
let mirada = 0, aviso = null, tocado = false;

async function versionPublicada() {
  const r = await fetch(new URL("version.json", location.href).href + "?t=" + Date.now(), { cache: "no-store" });
  if (!r.ok) return null;
  const j = await r.json();
  return j && j.version ? String(j.version) : null;
}

async function recargar(v) {
  try { sessionStorage.setItem("rs_web_recarga", v); } catch (e) {}
  // la página nueva entra en la caché del navegador antes de recargar (si no, Safari vuelve a enseñar la vieja)
  try { await fetch(location.pathname, { cache: "reload" }); } catch (e) {}
  location.reload();
}

function mostrarAviso(v) {
  if (aviso) return;
  aviso = document.createElement("div");
  aviso.setAttribute("role", "status");
  aviso.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:calc(10px + env(safe-area-inset-top, 0px));z-index:100000;" +
    "display:flex;align-items:center;gap:12px;padding:10px 10px 10px 16px;border-radius:14px;background:#18181B;border:1px solid #3F3F46;" +
    "box-shadow:0 8px 30px rgba(0,0,0,.45);font:600 14px Inter,system-ui,sans-serif;color:#FAFAFA;max-width:calc(100vw - 24px)";
  const t = document.createElement("span");
  t.textContent = "Hay una versión nueva";
  const b = document.createElement("button");
  b.textContent = "Actualizar";
  b.style.cssText = "border:none;border-radius:10px;padding:8px 14px;font:800 14px Inter,system-ui,sans-serif;color:#09090B;background:#FAFAFA;cursor:pointer";
  b.onclick = () => { b.disabled = true; b.textContent = "Un momento…"; recargar(v); };
  aviso.append(t, b);
  document.body.appendChild(aviso);
}

async function mirar(alAbrir) {
  if (Date.now() - mirada < (alAbrir ? 0 : 2 * 60000)) return;
  mirada = Date.now();
  let v = null;
  try { v = await versionPublicada(); } catch (e) { return; }
  if (!v || num(v) <= num(APP_VERSION)) return;
  let yaRecargada = false;
  try { yaRecargada = sessionStorage.getItem("rs_web_recarga") === v; } catch (e) {}
  if (alAbrir && !yaRecargada && !tocado) recargar(v);   // (22-12) con red lenta llegaba cuando ya se estaba escribiendo
  else mostrarAviso(v);
}

/** saltarArranque: la página viene de Google (?code=…): recargar cortaría la entrada; solo se mira al volver. */
export function iniciarActualizarWeb({ saltarArranque } = {}) {
  if (import.meta.env.DEV || window.studioFS || !/^https?:$/.test(location.protocol) || window.self !== window.top) return;
  for (const x of ["pointerdown", "keydown"]) window.addEventListener(x, () => { tocado = true; }, { once: true, passive: true });
  if (!saltarArranque) setTimeout(() => mirar(true), 1500);
  else mirada = Date.now();
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") mirar(false); });
}
