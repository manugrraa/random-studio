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
/* (4-12, Manu: «cada domingo vamos a subir una recopilación … tienes que dejar ese hueco») el hueco de la recopilación:
 * un día de la semana (0 = domingo, como getDay) y una hora. Ese hueco no se propone para Shorts; si un domingo no hay
 * recopilación, Manu arrastra un Short ahí a mano. null = sin hueco reservado. */
export const RECOP_DEF = { dia: 0, hora: "17:10" };
const K_RECOP = "rh_yt_recop";
export function recopYt() {
  try { const j = JSON.parse(localStorage.getItem(K_RECOP) || "null"); if (j === false) return null; if (j && hora(j.hora) && +j.dia >= 0 && +j.dia <= 6) return { dia: +j.dia, hora: j.hora }; } catch (e) {}
  return { ...RECOP_DEF };
}
export function guardarRecopYt(r) {
  try { localStorage.setItem(K_RECOP, JSON.stringify(r && hora(r.hora) ? { dia: +r.dia || 0, hora: r.hora } : false)); } catch (e) {}
  return recopYt();
}
/** ¿Esa hora (ms) es la de la recopilación? */
export function esHuecoRecop(t, recop) {
  if (!recop) return false;
  const d = new Date(t);
  return d.getDay() === recop.dia && String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0") === recop.hora;
}
export function plantillaYt() { try { return localStorage.getItem(K_PLANT) || PLANTILLA_DEF; } catch (e) { return PLANTILLA_DEF; } }
export function guardarPlantillaYt(t) { try { if (t && t.trim()) localStorage.setItem(K_PLANT, t); else localStorage.removeItem(K_PLANT); } catch (e) {} }
/** Lo que publica cada equipo (pequeño). */
/** (4-12) cómo se leyó el canal la última vez (lo apunta programar_historias.jsx en rh_yt_fondo): fuente, completo, n, cuando, conectado */
export function lecturaCanalYt() { try { const l = (JSON.parse(localStorage.getItem("rh_yt_fondo") || "{}") || {}).lectura; return l && typeof l === "object" ? l : null; } catch (e) { return null; } }
export const ytPublicable = () => ({ horas: horasYt(), plantilla: plantillaYt().slice(0, 1500), lectura: lecturaCanalYt(), recop: recopYt() });
