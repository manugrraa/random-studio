/* 29-11 (ReachIt, Fase 3): la COLA DE MONTAJE de los negocios, en la nube.
 *  - Desde cualquier equipo (también el móvil), «Mandar a montar» deja la carpeta en estado «en cola».
 *  - El PC marcado como MONTADOR (Configuración → IA del perfil → «Este equipo monta la cola») la mira cada minuto,
 *    esté en el perfil que esté: reserva la primera carpeta en cola, la monta (electron/cola.cjs) y apunta el resultado.
 * La sesión de Google es la de la empresa (la misma cuenta para todos sus negocios), guardada en su almacén. */
import { almacenDe, PERFILES } from "./perfiles";
import { cabeceraDe } from "./perfil_estado";
import { cabecerasEquipo } from "./seguridad";
import { YT_BACKEND, getSyncCode } from "./datos";
import { aplicarCambio, estadoVacio } from "./brutos_drive";

const K_MONTADOR = "rs_perfil_montador";      // (empieza por rs_perfil: es de TODO el equipo, no de un perfil)
export const esMontador = () => { try { return localStorage.getItem(K_MONTADOR) === "1"; } catch (e) { return false; } };
export const ponerMontador = (on) => {
  try { localStorage.setItem(K_MONTADOR, on ? "1" : "0"); } catch (e) {}
  window.dispatchEvent(new Event("rs-montador"));
  if (on) { for (const k in _vivoA) delete _vivoA[k]; avisarCola("Mirando la cola…"); setTimeout(() => darVuelta(), 300); }   // (4.22.2) sin esperar al minuto
  else avisarCola("");
};
/** (4.22.2, él: «no entiendo dónde lo tengo que activar… la usabilidad hay que mejorarla»): lo que está haciendo la cola EN
 * ESTE PC, para enseñarlo en Brutos al momento (el aviso de la nube tarda en llegar a los demás). */
export let estadoCola = { texto: "", cuando: 0 };
function avisarCola(t) { estadoCola = { texto: t, cuando: Date.now() }; try { window.dispatchEvent(new Event("rs-cola-estado")); } catch (e) {} }

/** El token de Google de la empresa (renovado si caducó), aunque el Studio esté en otro perfil. */
export async function tokenDeEmpresa(empresaId) {
  const alm = almacenDe(empresaId);
  let t = null; try { t = JSON.parse(alm.get("rds_yt_tokens") || "null"); } catch (e) {}
  if (!t) return null;
  if (t.access_token && t.expires_at && t.expires_at > Date.now() + 120000) return t.access_token;
  if (!t.refresh_token) return null;
  const r = await fetch(YT_BACKEND + "/api/auth/refresh", { method: "POST", headers: { "Content-Type": "application/json", ...(await cabecerasEquipo("POST", "/api/auth/refresh")) },
    body: JSON.stringify({ refreshToken: t.refresh_token }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.success || !d.access_token) return null;
  const nuevo = { ...t, access_token: d.access_token, expires_at: Date.now() + (d.expires_in || 3600) * 1000 };
  alm.set("rds_yt_tokens", JSON.stringify(nuevo));
  return nuevo.access_token;
}
// el código de la copia «-brutos» de OTRO perfil (getSyncCode da el del perfil abierto: «MAIN-<perfil>»)
const codigoBrutos = (perfil) => getSyncCode().slice(0, 36) + "-" + perfil + "-brutos";   // (el código base es un uuid de 36)
const tope = () => { try { return { signal: AbortSignal.timeout(25000) }; } catch (e) { return {}; } };
async function leer(perfil, token) {
  const r = await fetch(YT_BACKEND + "/api/datos?code=" + encodeURIComponent(codigoBrutos(perfil)), { headers: { Authorization: "Bearer " + token, ...(await cabecerasEquipo("GET", "/api/datos")), ...cabeceraDe(perfil) }, ...tope() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j.data ? { ...estadoVacio(), ...j.data } : null;
}
async function guardar(perfil, token, est) {
  const r = await fetch(YT_BACKEND + "/api/datos", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(await cabecerasEquipo("POST", "/api/datos")), ...cabeceraDe(perfil) },
    body: JSON.stringify({ code: codigoBrutos(perfil), data: { ...est, guardado: new Date().toISOString() } }), ...tope() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
}
/** Cambia una carpeta en la nube releyendo antes (otro equipo pudo tocar la cola). */
async function cambiarCarpeta(perfil, token, id, patch) {
  const est = (await leer(perfil, token)) || estadoVacio();
  const nuevo = aplicarCambio(est, { tipo: "carpeta", carpeta: { id, ...patch } });
  await guardar(perfil, token, nuevo);
  return nuevo;
}

let vuelta = null, ultimoAviso = "";
const anotar = (t) => { try { if (t !== ultimoAviso && window.studioFS && window.studioFS.registro) window.studioFS.registro("cola", t); } catch (e) {} ultimoAviso = t; avisarCola(t.replace(/^cola: /, "")); };
// (30-11, él: «están en la cola pero no se hace ninguno»): si ningún PC estaba marcado como montador, nadie lo decía. Ahora
// el montador apunta en la nube que está vivo (est.montador, como mucho una escritura cada 10 min) y Brutos lo enseña.
const _vivoA = {};
async function apuntarVivo(n, token, est) {
  const yo = (await cabecerasEquipo("GET", "/x"))["X-Disp-Id"] || "pc";
  const m = est && est.montador;
  if (m && m.id === yo && Date.now() - Date.parse(m.visto || 0) < 300000) return;   // (4.22.2) latido cada 5 min
  if (Date.now() - (_vivoA[n.id] || 0) < 300000) return;
  _vivoA[n.id] = Date.now();
  let nombre = "Este PC"; try { const sg = await import("./seguridad"); if (sg.estadoEquipo && sg.estadoEquipo.nombre) nombre = sg.estadoEquipo.nombre; } catch (e) {}
  try { const fresca = (await leer(n.id, token)) || estadoVacio(); await guardar(n.id, token, { ...fresca, montador: { id: yo, nombre, visto: new Date().toISOString() } }); } catch (e) {}
}
async function unaVuelta() {
  if (!esMontador() || !window.studioFS || !window.studioFS.colaMontar) return;
  const oc = await window.studioFS.colaOcupada().catch(() => ({}));
  for (const n of PERFILES.filter(p => p.tipo === "negocio" && p.activo)) {
    const token = await tokenDeEmpresa(n.padre).catch(() => null);
    if (!token) { anotar("cola: sin la sesión de Google de la empresa de " + n.nombre + " en este equipo (entra una vez en el negocio)"); continue; }
    let est; try { est = await leer(n.id, token); } catch (e) { anotar("cola: no se pudo leer la cola de " + n.nombre + ": " + e.message); continue; }
    await apuntarVivo(n, token, est);
    // (4.22.2) una carpeta «montando» que ya no monta nadie (la app se cerró o se actualizó a mitad) vuelve a la cola
    const yoId = (await cabecerasEquipo("GET", "/x"))["X-Disp-Id"] || "pc";
    for (const x of (est && est.carpetas) || []) {
      if (x.estado !== "montando" || !x.cola) continue;
      const mia = x.cola.montador === yoId && !(oc.montando && oc.montando.id === x.id);
      const vieja = x.cola.empezado && Date.now() - Date.parse(x.cola.empezado) > 3 * 3600000;
      if (mia || vieja) { try { est = await cambiarCarpeta(n.id, token, x.id, { estado: "en cola", error: null, cola: { ...x.cola, montador: null } }); anotar("cola: «" + x.nombre + "» se había quedado a medias: vuelve a la cola"); } catch (e) {} }
    }
    if (!(est && est.carpetas.some(x => x.estado === "en cola")) && !oc.montando) avisarCola("Este PC monta la cola · no hay nada en cola de " + n.nombre);
    if (oc.montando || oc.historias) { if (est && est.carpetas.some(x => x.estado === "en cola")) anotar("cola: hay carpetas en cola, esperando a que " + (oc.montando ? "acabe el montaje en marcha" : "Roblox Studio quede libre")); continue; }
    const c = est && est.carpetas.slice().reverse().find(x => x.estado === "en cola");   // la más antigua primero
    if (!c) continue;
    // reservar: se marca «montando» con este equipo y se vuelve a leer para ver que nadie se adelantó
    const yo = (await cabecerasEquipo("GET", "/x"))["X-Disp-Id"] || "pc";
    await cambiarCarpeta(n.id, token, c.id, { estado: "montando", cola: { ...(c.cola || {}), montador: yo, empezado: new Date().toISOString() } });
    const otra = ((await leer(n.id, token)) || estadoVacio()).carpetas.find(x => x.id === c.id);
    if (!otra || !otra.cola || otra.cola.montador !== yo) continue;
    anotar("cola: montando «" + c.nombre + "» de " + n.nombre);
    // los clips de Drive que lleva (sus ids salen de la lista de Drive del negocio)
    let items = [];
    if (est.drive && est.drive.id) {
      try {
        const { driveBrutos } = await import("./brutos_drive");
        const porRel = {}; (await driveBrutos(est.drive.id, token)).forEach(d => d.brutos.forEach(b => { porRel[b.rel] = b; }));
        items = c.clips.map(r => porRel[r]).filter(Boolean).map(b => ({ id: b.driveId, rel: b.rel, bytes: b.bytes }));
      } catch (e) { await cambiarCarpeta(n.id, token, c.id, { estado: "error", error: "No se pudo leer Drive: " + e.message }); continue; }
    }
    avisarCola("Montando «" + c.nombre + "» de " + n.nombre + " (bajando los clips de Drive y montando con el clon)…");
    const r = await window.studioFS.colaMontar(n.id, n.nombre, otra, token, items, (() => { try { return localStorage.getItem("rds_modelo_brutos") || ""; } catch (e) { return ""; } })());
    const token2 = (await tokenDeEmpresa(n.padre).catch(() => null)) || token;   // (un montaje largo: el token pudo caducar)
    if (r && r.esperar) { await cambiarCarpeta(n.id, token2, c.id, { estado: "en cola", cola: { ...(otra.cola || {}), montador: null } }); return; }
    const fin = r && r.carpeta;
    await cambiarCarpeta(n.id, token2, c.id, r && r.ok
      ? { estado: "montado", resultado: fin.resultado || null, error: null, cola: { ...(otra.cola || {}), terminado: new Date().toISOString() } }
      : { estado: "error", error: (r && r.error) || (fin && fin.error) || "El montaje no acabó", cola: { ...(otra.cola || {}), terminado: new Date().toISOString() } });
    anotar("cola: «" + c.nombre + "» " + (r && r.ok ? "montado" : "con error: " + ((r && r.error) || (fin && fin.error) || "el montaje no acabó")));
    // (29-11) aviso al móvil: el vídeo está listo para revisar (o falló)
    try { const { avisar } = await import("./avisos"); avisar(r && r.ok ? "🎬 Vídeo montado · " + n.nombre : "⚠️ El montaje falló · " + n.nombre,
      r && r.ok ? "«" + c.nombre + "» está listo para revisar en el RandomEditor" : "«" + c.nombre + "»: " + String((r && r.error) || "mira Brutos").slice(0, 160), "cola" + c.id); } catch (e) {}
    return;                                     // una carpeta por vuelta
  }
}
/** Arranca la vuelta de cada minuto (en todos los PCs; solo trabaja si el equipo es el montador). */
let ocupadoVuelta = false;
async function darVuelta() {
  if (ocupadoVuelta) return; ocupadoVuelta = true;
  try { await unaVuelta(); } catch (e) { anotar("cola: fallo al mirar la cola: " + (e.message || e)); }
  ocupadoVuelta = false;
}
export function iniciarCola() {
  if (vuelta || !window.studioFS) return;
  vuelta = setInterval(darVuelta, 60000);
  setTimeout(darVuelta, 15000);                 // (4.22.2) la primera vuelta al poco de abrir, no al minuto
}
