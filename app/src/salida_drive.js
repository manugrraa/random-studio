/* (30-11) DESTINO DE LOS VÍDEOS TERMINADOS de un negocio (MDM › Carental…). Él: «al exportar los vídeos en RandomEditor,
 * que se suban a la carpeta de Drive que yo elija… que dé la opción de elegir la carpeta local o la carpeta en Drive».
 *  - Local: la carpeta «Shorts listos» del perfil (Configuración → Carpetas); es donde exporta el RandomEditor.
 *  - Drive: además, cada vídeo nuevo que aparece ahí se sube solo a la carpeta de Drive elegida (con la cuenta de la empresa).
 * Se guarda en el estado del negocio en la nube (igual en todos los equipos) y en este equipo («rds_salida»), que es lo que
 * mira el subidor de fondo. Solo sube lo exportado DESPUÉS de elegir la carpeta (lo de antes, con «Subir los nuevos»). */
import { cloudToken } from "./datos";
import { driveCompleto } from "./brutos_drive";
import { tipoPerfil } from "./perfil_estado";
import { PERFILES, perfilActual, almacenDe } from "./perfiles";

const CLAVE = "rds_salida";
export function salidaLeer() { try { return JSON.parse(localStorage.getItem(CLAVE) || "null"); } catch (e) { return null; } }
export function salidaGuardar(s) {
  try { s ? localStorage.setItem(CLAVE, JSON.stringify(s)) : localStorage.removeItem(CLAVE); } catch (e) {}
  window.dispatchEvent(new Event("rs-salida"));
}

/* (18-12, 4.157.0) él: «que no se suban solos… quiero programarlos yo». Los vídeos SUELTOS de un negocio (los que no son
 * de una carpeta de montaje) ya no se suben solos al exportarlos: cada uno lleva su día y hora (o «Subir»/«Subir ya» a
 * mano). Viven en el equipo que los exportó, así que su hora se guarda en el almacén de ese perfil en este equipo. */
const PROG = "rds_salida_prog";
export function progLeer(perfilId) { try { return JSON.parse(almacenDe(perfilId).get(PROG) || "{}") || {}; } catch (e) { return {}; } }
export function progPoner(perfilId, nombre, iso) {
  const p = progLeer(perfilId);
  if (iso) p[nombre] = iso; else delete p[nombre];
  almacenDe(perfilId).set(PROG, JSON.stringify(p));
  window.dispatchEvent(new Event("rs-salida-prog"));
}
const tocaSubir = (prog, t) => !!(prog[t.nombre] && Date.now() >= (Date.parse(prog[t.nombre]) || 0));

let subiendo = false;
/** Sube a la carpeta de Drive elegida los terminados nuevos. Devuelve cuántos subió. */
export async function subirNuevos({ todos = false, alSubir } = {}) {
  const s = salidaLeer();
  if (subiendo || !s || s.tipo !== "drive" || !s.id || tipoPerfil() !== "negocio") return 0;
  const fs = window.studioFS;
  if (!fs || !fs.terminadosLista || !fs.terminadosSubir) return 0;
  subiendo = true;
  let n = 0;
  try {
    if (!(await driveCompleto())) return 0;          // (sin permiso de editar Drive, no se pregunta de fondo: lo pide el botón)
    // (30-11) antes de subir, lo que ya esté en la carpeta se da por subido (y lo suelto se mete en su carpeta)
    const { mp4sDeNegocio } = await import("./cola_reachit");   // (4.114.0) los de las carpetas de montaje van por montajes_drive.js
    const ex = mp4sDeNegocio(perfilActual());
    if (!ex) return 0;
    const antes = await fs.terminadosLista(), prog = progLeer(perfilActual());
    if (!((antes && antes.lista) || []).some(t => !t.drive && !ex.has(t.nombre) && (todos || tocaSubir(prog, t)))) return 0;   // (nada nuevo: ni se mira Drive)
    if (fs.terminadosDetectar) { try { await fs.terminadosDetectar(await cloudToken(), (PERFILES.find(p => p.id === perfilActual()) || {}).nombre || "Perfil", { id: s.id, nombre: s.nombre }); } catch (e) {} }
    const r = await fs.terminadosLista();
    const nuevos = ((r && r.lista) || []).filter(t => !t.drive && !ex.has(t.nombre) && (todos || tocaSubir(prog, t)));
    const perfil = (PERFILES.find(p => p.id === perfilActual()) || {}).nombre || "Perfil";
    for (const t of nuevos) {
      const x = await fs.terminadosSubir(t.id, await cloudToken(), perfil, { id: s.id, nombre: s.nombre });
      if (x && x.ok) { n++; progPoner(perfilActual(), t.nombre, null); alSubir && alSubir(t); window.dispatchEvent(new CustomEvent("rs-salida-subido", { detail: { nombre: t.nombre, carpeta: s.nombre } })); }
    }
  } catch (e) { console.warn("salida a Drive:", e.message); }
  finally { subiendo = false; }
  return n;
}

/* (4-12, 4.44.0, él: «mi torre siempre va a estar encendida… metida en RandomHistorias») LA SUBIDA DE FONDO DE TODOS LOS
 * NEGOCIOS, esté el perfil que esté en pantalla. Antes solo subía el negocio abierto, así que con la torre en RandomHistorias
 * los vídeos montados de Carental se quedaban en el disco. Para cada negocio:
 *  - la carpeta de Drive es la que eligió (est.salida, que la cola trae cada minuto; si no, la guardada en su almacén);
 *  - la sesión es la de su empresa (tokenDeEmpresa), con permiso de Drive completo;
 *  - lista, comprueba y sube con las carpetas de ESE perfil (studioFS.enPerfil → el proceso principal lo hace con él). */
const completoDe = {};          // token → ¿tiene Drive completo? (se pregunta una vez por sesión de Google)
async function tokenCompleto(t) {
  if (!t) return false;
  if (completoDe[t] != null) return completoDe[t];
  try {
    const j = await (await fetch("https://oauth2.googleapis.com/tokeninfo?access_token=" + encodeURIComponent(t))).json();
    completoDe[t] = String(j.scope || "").split(" ").includes("https://www.googleapis.com/auth/drive");
  } catch (e) { return false; }
  return completoDe[t];
}
async function subirNegocio(n) {
  const fs = window.studioFS;
  const { salidaDeNegocio, tokenDeEmpresa } = await import("./cola_reachit");
  const { almacenDe } = await import("./perfiles");
  let s = salidaDeNegocio(n.id);
  if (s === undefined) { try { s = JSON.parse(almacenDe(n.id).get(CLAVE) || "null"); } catch (e) { s = null; } }
  if (!s || s.tipo !== "drive" || !s.id) return 0;
  // (13-12, 4.114.0) los vídeos de las carpetas de montaje los lleva montajes_drive.js (por revisar → terminados); aquí solo
  // los sueltos. Sin saber aún cuáles son (la cola no ha dado su primera vuelta), no se sube nada.
  const { mp4sDeNegocio } = await import("./cola_reachit");
  const ex = mp4sDeNegocio(n.id);
  if (!ex) return 0;
  const suelto = (t) => !ex.has(t.nombre);
  const lista = await fs.enPerfil(n.id, "terminados-lista");
  const prog = progLeer(n.id);
  if (!((lista && lista.lista) || []).some(t => !t.drive && suelto(t) && tocaSubir(prog, t))) return 0;   // nada a su hora: ni se mira Drive
  const token = await tokenDeEmpresa(n.padre).catch(() => null);
  if (!(await tokenCompleto(token))) return 0;
  try { await fs.enPerfil(n.id, "terminados-detectar", token, n.nombre, { id: s.id, nombre: s.nombre }); } catch (e) {}
  const r = await fs.enPerfil(n.id, "terminados-lista");
  let hechos = 0;
  for (const t of ((r && r.lista) || []).filter(t => !t.drive && suelto(t) && tocaSubir(prog, t))) {
    const tk = (await tokenDeEmpresa(n.padre).catch(() => null)) || token;     // (una subida larga: el token pudo caducar)
    const x = await fs.enPerfil(n.id, "terminados-subir", t.id, tk, n.nombre, { id: s.id, nombre: s.nombre });
    if (x && x.ok) { hechos++; progPoner(n.id, t.nombre, null); window.dispatchEvent(new CustomEvent("rs-salida-subido", { detail: { nombre: t.nombre, carpeta: s.nombre, perfil: n.id } })); }
  }
  if (hechos) { try { const { avisar } = await import("./avisos"); avisar("Subido a Drive · " + n.nombre, hechos + (hechos === 1 ? " vídeo terminado subido" : " vídeos terminados subidos") + " a «" + s.nombre + "»", "salida" + n.id + Date.now()); } catch (e) {} }
  return hechos;
}
export async function subirTodosNegocios() {
  const fs = window.studioFS;
  if (subiendo || !fs || !fs.enPerfil) return 0;
  subiendo = true;
  let n = 0;
  try {
    for (const p of PERFILES.filter(x => x.tipo === "negocio" && x.activo && x.padre)) {
      try { n += await subirNegocio(p); } catch (e) { console.warn("salida a Drive de " + p.nombre + ":", e.message); }
    }
  } finally { subiendo = false; }
  return n;
}

let iniciado = false;
export function iniciarSalida() {
  if (iniciado || !(window.studioFS && window.studioFS.terminadosLista)) return;
  iniciado = true;
  // (MDM Studio 0.35.0) cada vídeo suelto que sube, a quien lleva ese negocio: «Vídeo Subido»
  window.addEventListener("rs-salida-subido", (e) => { const d = e.detail || {}; import("./mdm/studio_puente").then(m => m.avisarSubidoMdm(d.perfil || perfilActual(), d.nombre)).catch(() => {}); });
  // (4.44.0) todos los negocios a la vez (los de antes de esta versión, sin enPerfil: solo el abierto, como siempre)
  setInterval(() => { (window.studioFS.enPerfil ? subirTodosNegocios() : subirNuevos()); }, 60000);
}
