/* (3-12-2026) El horario y la plantilla de los Shorts de RandomHistorias en YouTube. Se guardan en el PC (Ajustes →
 * YouTube) y cada equipo los publica en su estado, así el móvil propone los mismos huecos que el portátil.
 * Sin dependencias: lo usan remoto.js y programar_historias.js. */
/* (22-12, Manu: «en vez de subir 3 historias cada día, vamos a subir 2 historias por día») las dos horas de más público en
 * Latinoamérica. Un equipo que tuviera guardadas las tres de antes pasa solo a dos; si se vuelven a poner a mano, se respetan. */
export const HORAS_DEF = ["20:10", "23:10"];
const HORAS_VIEJAS = "17:10,20:10,23:10", K_DOS = "rh_yt_dos";
/* (4-12, Manu: «los Shorts no llevan descripción; la descripción solo la llevan las recopilaciones») */
export const PLANTILLA_DEF = "";
const K_HORAS = "rh_yt_horas", K_PLANT = "rh_yt_plantilla";
const hora = (h) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(h || "")) ? String(h) : null;
export function horasYt() {
  try { const j = JSON.parse(localStorage.getItem(K_HORAS) || "null"); if (Array.isArray(j)) { const l = [...new Set(j.map(hora).filter(Boolean))].sort(); if (l.length && !(l.join() === HORAS_VIEJAS && !localStorage.getItem(K_DOS))) return l; } } catch (e) {}
  return HORAS_DEF.slice();
}
export function guardarHorasYt(l) {
  const v = [...new Set((l || []).map(hora).filter(Boolean))].sort();
  try { localStorage.setItem(K_DOS, "1"); if (v.length) localStorage.setItem(K_HORAS, JSON.stringify(v)); else localStorage.removeItem(K_HORAS); } catch (e) {}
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
export function plantillaYt() { return PLANTILLA_DEF; }   // (4-12) los Shorts van sin descripción (lo guardado antes ya no cuenta)
export function guardarPlantillaYt(t) { try { if (t && t.trim()) localStorage.setItem(K_PLANT, t); else localStorage.removeItem(K_PLANT); } catch (e) {} }
/** Lo que publica cada equipo (pequeño). */
/** (4-12) cómo se leyó el canal la última vez (lo apunta programar_historias.jsx en rh_yt_fondo): fuente, completo, n, cuando, conectado */
export function lecturaCanalYt() { try { const l = (JSON.parse(localStorage.getItem("rh_yt_fondo") || "{}") || {}).lectura; return l && typeof l === "object" ? l : null; } catch (e) { return null; } }
/** (4-12) las recopilaciones montadas y lo que pasó con ellas en YouTube, en corto (lo apunta programar_historias.jsx en el
 * PC que las tiene; así el móvil ve en el calendario la del domingo) */
export function recopsYt() { try { const l = JSON.parse(localStorage.getItem("rh_yt_recops") || "[]"); return Array.isArray(l) ? l.slice(0, 40) : []; } catch (e) { return []; } }
/* (7-12, Manu: «hoy se me ha pasado programarlas y había 3 preparadas: un sistema de seguridad anti-olvidos») un Short
 * propuesto sin programar avisa al móvil una hora antes de su hueco y, si media hora antes sigue sin programar, lo
 * programa solo cualquier PC encendido. Encendido de partida. */
export const AVISO_ANTES = 60 * 60000;
export const AUTO_ANTES = 30 * 60000;
const K_AUTO = "rh_yt_auto";
export function autoYt() { try { return localStorage.getItem(K_AUTO) !== "0"; } catch (e) { return true; } }
export function guardarAutoYt(v) { try { localStorage.setItem(K_AUTO, v ? "1" : "0"); } catch (e) {} return autoYt(); }
export const ytPublicable = () => ({ horas: horasYt(), plantilla: "", lectura: lecturaCanalYt(), recop: recopYt(), recops: recopsYt(), auto: autoYt() });
