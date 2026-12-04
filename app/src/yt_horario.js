/* (3-12-2026) El horario y la plantilla de los Shorts de RandomHistorias en YouTube. Se guardan en el PC (Ajustes →
 * YouTube) y cada equipo los publica en su estado, así el móvil propone los mismos huecos que el portátil.
 * Sin dependencias: lo usan remoto.js y programar_historias.js. */
export const HORAS_DEF = ["17:10", "20:10", "23:10"];
export const PLANTILLA_DEF = "{titulo}\n\n#shorts #historias #anime";
const K_HORAS = "rh_yt_horas", K_PLANT = "rh_yt_plantilla";
const hora = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(h || "")) ? String(h) : null;
export function horasYt() {
  try { const j = JSON.parse(localStorage.getItem(K_HORAS) || "null"); if (Array.isArray(j)) { const l = [...new Set(j.map(hora).filter(Boolean))].sort(); if (l.length) return l; } } catch (e) {}
  return HORAS_DEF.slice();
}
export function guardarHorasYt(l) {
  const v = [...new Set((l || []).map(hora).filter(Boolean))].sort();
  try { if (v.length) localStorage.setItem(K_HORAS, JSON.stringify(v)); else localStorage.removeItem(K_HORAS); } catch (e) {}
  return v.length ? v : HORAS_DEF.slice();
}
export function plantillaYt() { try { return localStorage.getItem(K_PLANT) || PLANTILLA_DEF; } catch (e) { return PLANTILLA_DEF; } }
export function guardarPlantillaYt(t) { try { if (t && t.trim()) localStorage.setItem(K_PLANT, t); else localStorage.removeItem(K_PLANT); } catch (e) {} }
/** Lo que publica cada equipo (pequeño). */
/** (4-12) cómo se leyó el canal la última vez (lo apunta programar_historias.jsx en rh_yt_fondo): fuente, completo, n, cuando, conectado */
export function lecturaCanalYt() { try { const l = (JSON.parse(localStorage.getItem("rh_yt_fondo") || "{}") || {}).lectura; return l && typeof l === "object" ? l : null; } catch (e) { return null; } }
export const ytPublicable = () => ({ horas: horasYt(), plantilla: plantillaYt().slice(0, 1500), lectura: lecturaCanalYt() });
