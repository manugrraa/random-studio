/* (30-11) DESTINO DE LOS VÍDEOS TERMINADOS de un negocio (MDM › Carental…). Él: «al exportar los vídeos en RandomEditor,
 * que se suban a la carpeta de Drive que yo elija… que dé la opción de elegir la carpeta local o la carpeta en Drive».
 *  - Local: la carpeta «Shorts listos» del perfil (Configuración → Carpetas); es donde exporta el RandomEditor.
 *  - Drive: además, cada vídeo nuevo que aparece ahí se sube solo a la carpeta de Drive elegida (con la cuenta de la empresa).
 * Se guarda en el estado del negocio en la nube (igual en todos los equipos) y en este equipo («rds_salida»), que es lo que
 * mira el subidor de fondo. Solo sube lo exportado DESPUÉS de elegir la carpeta (lo de antes, con «Subir los nuevos»). */
import { cloudToken } from "./datos";
import { driveCompleto } from "./brutos_drive";
import { tipoPerfil } from "./perfil_estado";
import { PERFILES, perfilActual } from "./perfiles";

const CLAVE = "rds_salida";
export function salidaLeer() { try { return JSON.parse(localStorage.getItem(CLAVE) || "null"); } catch (e) { return null; } }
export function salidaGuardar(s) {
  try { s ? localStorage.setItem(CLAVE, JSON.stringify(s)) : localStorage.removeItem(CLAVE); } catch (e) {}
  window.dispatchEvent(new Event("rs-salida"));
}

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
    const antes = await fs.terminadosLista(), desde0 = Date.parse(s.desde || 0) || 0;
    if (!((antes && antes.lista) || []).some(t => !t.drive && (todos || Date.parse(t.fecha) > desde0))) return 0;   // (nada nuevo: ni se mira Drive)
    if (fs.terminadosDetectar) { try { await fs.terminadosDetectar(await cloudToken(), (PERFILES.find(p => p.id === perfilActual()) || {}).nombre || "Perfil", { id: s.id, nombre: s.nombre }); } catch (e) {} }
    const r = await fs.terminadosLista();
    const desde = Date.parse(s.desde || 0) || 0;
    const nuevos = ((r && r.lista) || []).filter(t => !t.drive && (todos || Date.parse(t.fecha) > desde));
    const perfil = (PERFILES.find(p => p.id === perfilActual()) || {}).nombre || "Perfil";
    for (const t of nuevos) {
      const x = await fs.terminadosSubir(t.id, await cloudToken(), perfil, { id: s.id, nombre: s.nombre });
      if (x && x.ok) { n++; alSubir && alSubir(t); window.dispatchEvent(new CustomEvent("rs-salida-subido", { detail: { nombre: t.nombre, carpeta: s.nombre } })); }
    }
  } catch (e) { console.warn("salida a Drive:", e.message); }
  finally { subiendo = false; }
  return n;
}

let iniciado = false;
export function iniciarSalida() {
  if (iniciado || !(window.studioFS && window.studioFS.terminadosLista)) return;
  iniciado = true;
  setInterval(() => { subirNuevos(); }, 60000);
}
