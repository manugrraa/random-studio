/* (4-12, 4.44.0) DISPONIBLE POR PERFIL. Él: «el botón de disponible de RandomHistorias, que sea un desplegable para ver para
 * qué perfil está disponible el ordenador… a lo mejor me pongo en el portátil y solo quiero que esté disponible para Rental:
 * quitaría disponible de todo menos de Rental». Y en el desplegable, TODOS los perfiles.
 * Cada perfil se guarda donde ya vivía su interruptor, para que nada cambie de comportamiento:
 *  - RandomHistorias: «disponible» de siempre (remoto.js: coge historias e ideas de la cola compartida; se recuerda «parado»).
 *  - Cada negocio (Carental…): si este equipo está en su lista de montadores (est.montan en la nube, el mismo «Montar aquí»
 *    de Brutos), así lo ven igual el resto de equipos y el móvil.
 *  - Los demás perfiles: un interruptor de este equipo (hoy no tienen trabajo de fondo; queda listo para cuando lo tengan).
 * Se publica en el estado del equipo (disponiblePerfiles) y se cambia también desde otro equipo o el móvil con la orden
 * «disponible_perfil» (remoto.js). */
import { PERFILES } from "./perfiles";
import { disponible, guardarParado, ponerDisponible, alCambiarDisponible } from "./remoto";
import { montaEsteNegocio, ponerMontaEste } from "./cola_reachit";

const HISTORIAS = "randomhistorias";
const K = "rs_perfil_disponible";        // (empieza por «rs_perfil»: es de ESTE equipo, igual en todos los perfiles)
const leerLocal = () => { try { return JSON.parse(localStorage.getItem(K) || "{}") || {}; } catch (e) { return {}; } };
const guardarLocal = (m) => { try { localStorage.setItem(K, JSON.stringify(m)); } catch (e) {} };
const avisar = () => { try { window.dispatchEvent(new Event("rs-disponible-perfiles")); } catch (e) {} };

/** Los perfiles del desplegable: todos los que se pueden abrir aquí, menos el «contenedor» de una empresa (sus negocios van solos). */
export const perfilesDisponibles = () => PERFILES.filter(p => p.activo && p.tipo !== "empresa");
/** Qué hace este equipo con cada tipo de perfil cuando está disponible. */
export const queHace = (p) => p.id === HISTORIAS ? "Hace historias e ideas de la cola" : p.tipo === "negocio" ? "Monta los vídeos de su cola" : "Sin trabajo de fondo por ahora";

/** true / false / null (aún no se sabe: la cola todavía no ha mirado ese negocio). */
export function estaDisponible(p) {
  if (!p) return false;
  if (p.id === HISTORIAS) return disponible();
  if (p.tipo === "negocio") return montaEsteNegocio(p.id);
  const m = leerLocal();
  return m[p.id] !== false;
}
export async function ponerDisponiblePerfil(id, on) {
  const p = PERFILES.find(x => x.id === id);
  if (id === HISTORIAS || (!p && id === HISTORIAS)) { guardarParado(!on); ponerDisponible(!!on); avisar(); return true; }
  if (!p) throw new Error("Ese perfil no está en este equipo");
  if (p.tipo === "negocio") { await ponerMontaEste(p, !!on); avisar(); return true; }
  const m = leerLocal(); m[id] = !!on; guardarLocal(m); avisar();
  return true;
}
/** Lo que se publica del equipo: { id: true/false } (sin los que aún no se saben). */
export function mapaDisponible() {
  const out = {};
  for (const p of perfilesDisponibles()) { const v = estaDisponible(p); if (v !== null) out[p.id] = !!v; }
  return out;
}
/** Avisar al cambiar cualquier cosa (también «Parar todo» o «Montar aquí» desde Brutos). */
export function alCambiarDisponiblePerfiles(f) {
  window.addEventListener("rs-disponible-perfiles", f);
  const off = alCambiarDisponible(f);
  return () => { window.removeEventListener("rs-disponible-perfiles", f); off && off(); };
}
