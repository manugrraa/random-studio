/* RandomFit (1-12): el modelo. Sin React: se puede probar con node.
 * Estado: { v, rutinas, carpetas, entrenos, medidas, propios, perfil, ajustes, borrados }
 *  - rutina: { id, nombre, carpeta, orden, nota, ejercicios: [{ id, ej, rango:[min,max], descanso, series:[{t, kg}], nota }] , cambio }
 *  - entreno: { id, nombre, rutinaId, inicio, fin, fecha, ejercicios: [{ id, ej, rango, descanso, series:[{t, kg, reps, seg, min, km, rir, hecha}], nota }], nota, cambio }
 *  - t de una serie: "n" normal · "a" aproximación (no cuenta) · "f" al fallo · "d" drop set
 * Juntar dos copias (dos equipos): por id gana el «cambio» más nuevo; lo borrado va en «borrados» (id → cuándo). */
import { EJ, EJERCICIOS, GRUPOS, MUSCULOS } from "./ejercicios.js";
import { pautaDe } from "./pautas.js";

export const uid = (p = "x") => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ahora = () => Date.now();
export const hoyISO = (d = new Date()) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
export const aFecha = (iso) => { const [y, m, d] = String(iso).split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const sumarDias = (iso, n) => { const d = aFecha(iso); d.setDate(d.getDate() + n); return hoyISO(d); };
export const lunesDe = (iso) => { const d = aFecha(iso); const dw = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dw); return hoyISO(d); };
export const diaSemana = (iso) => (aFecha(iso).getDay() + 6) % 7;      // 0 = lunes … 6 = domingo
export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
export const DIAS_C = ["L", "M", "X", "J", "V", "S", "D"];

export function ejercicio(est, id) { return EJ[id] || (est && (est.propios || []).find(p => p.id === id)) || { id, nombre: id, m: "", s: [], eq: "", tipo: "peso", como: "" }; }
export function todosLosEjercicios(est) { return [...EJERCICIOS, ...((est && est.propios) || []).filter(p => !p.borrado)]; }

export const kgTxt = (n) => n == null || n === "" || isNaN(n) ? "" : (Math.round(Number(n) * 100) / 100).toLocaleString("es-ES", { maximumFractionDigits: 2 });
export const pasoDe = (kg) => (kg != null && kg < 20 ? 1 : 2.5);
export const redondear = (kg, paso) => { if (kg == null || isNaN(kg)) return null; const p = paso || pasoDe(kg); return Math.max(0, Math.round(kg / p) * p); };

// ------------------------------------------------------------------ estado inicial: su rutina
const S = (n, kg, t = "n") => Array.from({ length: n }, () => ({ t, kg }));
const X = (ej, rango, descanso, series, nota) => ({ id: uid("re"), ej, rango, descanso, series, nota: nota || "" });
export const CARPETA_REACOND = "c_reacond", CARPETA_5 = "c_5dias";

export function rutinasIniciales(cambio) {
  const t = cambio || ahora();
  const R = (id, nombre, carpeta, orden, nota, ejercicios) => ({ id, nombre, carpeta, orden, nota, ejercicios, cambio: t });
  const rr = [12, 15], RIR = "RIR 3-4: acaba cada serie sabiendo que podrías hacer 3-4 más.";
  return {
    carpetas: [
      { id: CARPETA_REACOND, nombre: "Semana 1 · Reacondicionamiento", orden: 0, cambio: t },
      { id: CARPETA_5, nombre: "Rutina 5 días", orden: 1, cambio: t },
    ],
    rutinas: [
      // semana 1 (1-7 dic): 2 series, ~55-60 % de sus pesos de antes, 12-15 reps, RIR 3-4, nada al fallo
      R("r1_a", "A · Espalda y bíceps", CARPETA_REACOND, 0, RIR, [
        X("jalon_prono", rr, 120, [{ t: "a", kg: 20 }, ...S(2, 30)]), X("remo_sentado", rr, 120, S(2, 25)), X("remo_iso", rr, 120, S(2, 25)),
        X("pullover_polea", rr, 90, S(2, null)), X("face_pull", rr, 90, S(2, null)),
        X("curl_bayesiano", rr, 90, S(2, 10)), X("curl_predicador_maq", rr, 90, S(2, 12.5)), X("curl_martillo_polea", rr, 90, S(2, 5))]),
      R("r1_b", "B · Pecho, hombro y tríceps", CARPETA_REACOND, 1, RIR, [
        X("press_isolateral", rr, 120, [{ t: "a", kg: 15 }, ...S(2, 25)]), X("press_inclinado_maq", rr, 120, S(2, null)), X("aperturas_maq", rr, 90, S(2, 10)),
        X("elev_lat_maq", rr, 90, S(2, 12.5)), X("triceps_sentado", rr, 120, S(2, 55)), X("ext_triceps_cabeza", rr, 90, S(2, null))]),
      R("r1_c", "C · Pierna", CARPETA_REACOND, 2, RIR + " En la prensa, el peso con el que hagas 15 limpias y te sobren 4.", [
        X("prensa", rr, 150, [{ t: "a", kg: null }, ...S(2, null)]), X("ext_cuadriceps", rr, 90, S(2, 45)), X("curl_femoral_sentado", rr, 90, S(2, 30)),
        X("abduccion", rr, 60, S(2, 35)), X("aduccion", rr, 60, S(2, 30)), X("gemelo_maq", rr, 60, S(2, null)), X("rodillas_colgado", [6, 12], 60, S(2, null))]),
      R("r1_d", "D · Torso completo (si el cuerpo responde)", CARPETA_REACOND, 3, RIR, [
        X("dominada_asistida", [8, 12], 120, S(2, null)), X("press_pecho_maq", rr, 120, S(2, 30)), X("remo_mancuerna", rr, 90, S(2, null)),
        X("cruces_polea_bajo", rr, 90, S(2, null)), X("pajaros_maq", rr, 90, S(2, null)), X("elev_lat_polea", rr, 90, S(2, null))]),
      // la rutina de verdad: pesos de partida = los de su mejor momento, ajustados al rango
      R("r5_a", "A · Espalda y bíceps", CARPETA_5, 0, "Lunes.", [
        X("jalon_prono", [8, 12], 150, [{ t: "a", kg: 25 }, ...S(3, 45)]), X("remo_sentado", [8, 12], 150, S(3, 37.5)), X("remo_iso", [8, 12], 120, S(3, 37.5)),
        X("pullover_polea", [12, 15], 90, S(2, null)), X("face_pull", [12, 15], 90, S(2, null)),
        X("curl_bayesiano", [8, 12], 90, S(3, 15)), X("curl_predicador_maq", [8, 12], 90, S(3, 17.5)), X("curl_martillo_polea", [10, 15], 90, S(2, 7.5))]),
      R("r5_b", "B · Pecho, hombro y tríceps", CARPETA_5, 1, "Martes.", [
        X("press_isolateral", [6, 10], 150, [{ t: "a", kg: 20 }, ...S(3, 37.5)]), X("press_inclinado_maq", [8, 12], 150, S(3, null)), X("aperturas_maq", [10, 15], 90, S(3, 15)),
        X("elev_lat_maq", [12, 15], 90, S(3, 17.5)), X("triceps_sentado", [8, 12], 120, S(3, 85)), X("ext_triceps_cabeza", [10, 15], 90, S(3, null))]),
      R("r5_c", "C · Pierna", CARPETA_5, 2, "Miércoles. Corta (~45 min) para que no sea el día que se salta.", [
        X("prensa", [8, 12], 180, [{ t: "a", kg: null }, ...S(3, null)]), X("ext_cuadriceps", [10, 15], 90, S(3, 70)), X("curl_femoral_sentado", [10, 12], 90, S(3, 50)),
        X("abduccion", [12, 15], 60, S(2, 60)), X("aduccion", [12, 15], 60, S(2, 50)), X("gemelo_maq", [10, 15], 60, S(3, null)), X("rodillas_colgado", [8, 15], 60, S(3, null))]),
      R("r5_d", "D · Torso completo", CARPETA_5, 3, "Viernes. Segunda vez en la semana para espalda y pecho.", [
        X("dominada_asistida", [6, 10], 150, S(3, null)), X("press_pecho_maq", [8, 12], 150, S(3, 45)), X("remo_mancuerna", [8, 12], 90, S(3, null)),
        X("cruces_polea_bajo", [12, 15], 90, S(2, null)), X("pajaros_maq", [12, 15], 90, S(2, null)), X("elev_lat_polea", [12, 15], 60, S(2, null))]),
      R("r5_e", "E · Hombro, brazos y core", CARPETA_5, 4, "Sábado, opcional: el primero que se cae si la semana no da.", [
        X("press_militar_maq", [8, 12], 120, S(3, null)), X("elev_lat_maq", [12, 15], 90, S(3, 17.5)),
        X("curl_polea_una", [10, 12], 60, S(3, 15), "Superserie con la extensión a una mano: una detrás de otra."), X("ext_triceps_una", [10, 12], 90, S(3, 7.5), "Superserie con el curl a una mano."),
        X("curl_inclinado", [10, 12], 90, S(2, null)), X("pushdown", [10, 15], 90, S(2, null)), X("piernas_colgado", [6, 12], 60, S(3, null))]),
    ],
  };
}

/* (22-12) Lo que la app pone sola va con cambio = 1 (lo más viejo que hay): si se abría por primera vez sin conexión en otro
 * móvil, sus rutinas de fábrica llevaban la hora de ese momento y, al volver la red, pisaban las que tú habías editado. */
export function estadoVacio(opc = {}) {
  // (2-12) una persona nueva de RandomFit compartido empieza sin la rutina de Manu: la suya sale del cuestionario
  if (opc.sinRutinas) { const t = 1; return { v: 1, rutinas: [], carpetas: [], entrenos: [], medidas: [], propios: [], borrados: {}, notasEj: {},
    perfil: { altura: null, nacimiento: "", objetivo: "", cambio: t }, ajustes: { inicio: hoyISO(), diasObjetivo: 3, diasMinimo: 2, plan: {}, descansoDefecto: 90, modoFases: "ninguna", cambio: t } }; }
  const t = 1, r = rutinasIniciales(t);
  return {
    v: 1, rutinas: r.rutinas, carpetas: r.carpetas, entrenos: [], medidas: [], propios: [], borrados: {}, notasEj: {},
    perfil: { altura: 178, nacimiento: "", objetivo: "Recuperar la masa y la dureza de antes, y superarlas", cambio: t },
    // plan: qué rutina toca cada día (0 = lunes); inicio: el día que volvió (marca las fases)
    ajustes: { inicio: "2026-12-01", diasObjetivo: 5, diasMinimo: 4, plan: { 0: "A", 1: "B", 2: "C", 4: "D", 5: "E" }, descansoDefecto: 90, cambio: t },
  };
}

/** Las fases desde que volvió: semana 1 reacondicionamiento, 2 y 3 vuelta a sus pesos, luego progresión. */
export function fase(est, iso = hoyISO()) {
  const ini = lunesDe((est.ajustes && est.ajustes.inicio) || iso);
  // (22-12) redondeando: en la semana del cambio de hora de marzo faltan 60 minutos y Math.floor se quedaba una semana atrás
  const sem = Math.round((aFecha(lunesDe(iso)) - aFecha(ini)) / (7 * 86400000)) + 1;
  // (2-12) la gente nueva no tiene «pesos de antes»: una semana de adaptación (si empieza de cero o vuelve) y progresión
  const modo = (est.ajustes && est.ajustes.modoFases) || "manu";
  if (modo !== "manu") {
    if (modo === "adaptacion" && sem <= 1) return { sem: 1, id: "adaptacion", nombre: "Semana 1 · Adaptación", factor: null, texto: "Pesos con los que hagas todas las repeticiones dejando 3-4 en reserva. Esta semana se aprende la técnica y el cuerpo se acostumbra: nada al fallo." };
    const enC = Math.max(0, sem - 2) % 8;
    if (sem > 2 && enC === 7) return { sem, id: "descarga", nombre: "Semana " + sem + " · Descarga", factor: null, texto: "Mismo peso, la mitad de series. El cuerpo asimila lo de las últimas semanas." };
    return { sem, id: "progresion", nombre: "Semana " + Math.max(1, sem) + " · Progresión", factor: null, texto: "Doble progresión: cuando todas las series llegan arriba del rango, sube el peso mínimo." };
  }
  if (sem <= 1) return { sem: 1, id: "reacond", nombre: "Semana 1 · Reacondicionamiento", factor: null, texto: "2 series por ejercicio a ~55-60 % de tus pesos de antes, RIR 3-4. Nada al fallo: hoy se viene a que los tendones vuelvan a tolerar la carga." };
  if (sem === 2) return { sem, id: "vuelta1", nombre: "Semana 2 · Vuelta a tus pesos", factor: 0.775, texto: "3 series a ~75-80 % de tus pesos de antes, RIR 2-3. Ya con la rutina de 5 días." };
  if (sem === 3) return { sem, id: "vuelta2", nombre: "Semana 3 · Casi en tus pesos", factor: 0.95, texto: "~90-100 % de tus pesos de antes, RIR 1-2. A partir de aquí manda la doble progresión." };
  const enCiclo = (sem - 4) % 7;          // cada 7 semanas, una de descarga
  if (enCiclo === 6) return { sem, id: "descarga", nombre: "Semana " + sem + " · Descarga", factor: null, texto: "Mismo peso, la mitad de series. El cuerpo asimila lo de las últimas semanas: no es perder el tiempo." };
  return { sem, id: "progresion", nombre: "Semana " + sem + " · Progresión", factor: null, texto: "Doble progresión: cuando todas las series llegan arriba del rango, sube el peso mínimo." };
}

/** La rutina que toca hoy según el plan de la semana y la fase. */
/** (2-12) Lo que sale en la casilla de un día: el plan de Manu guarda letras («A»); el de la gente nueva, el id de la rutina
 *  (se veía el id entero, «rmx6i9vfq…», saliéndose de la semana). De una rutina: lo de antes de « · » si es corto, o su inicial. */
export function letraPlan(est, v) {
  if (!v) return "";
  const r = vivas(est.rutinas).find(x => x.id === v);
  if (!r) return String(v).slice(0, 2);
  const pre = String(r.nombre || "").split("·")[0].trim();
  return (pre && pre.length <= 2 ? pre : String(r.nombre || "?").trim().charAt(0)).toUpperCase();
}
/** El nombre de lo que toca ese día (para el texto del entrenador). */
export function nombrePlan(est, v) { const r = vivas(est.rutinas).find(x => x.id === v); return r ? r.nombre : v; }

export function rutinaDeHoy(est, iso = hoyISO()) {
  const f = fase(est, iso), letra = (est.ajustes.plan || {})[diaSemana(iso)];
  if (!letra) return null;
  // (2-12) el plan de la gente nueva apunta directamente a la rutina (su id), no a una letra
  const directa = vivas(est.rutinas).find(r => r.id === letra);
  if (directa) return directa;
  const carpeta = f.id === "reacond" ? CARPETA_REACOND : CARPETA_5;
  const lista = vivas(est.rutinas).filter(r => r.carpeta === carpeta);
  return lista.find(r => r.nombre.trim().toUpperCase().startsWith(letra + " ")) || lista.find(r => r.nombre.trim().toUpperCase().startsWith(letra)) || null;
}

// ------------------------------------------------------------------ guardar / borrar / juntar
export const vivas = (lista) => (lista || []).filter(x => x && !x.borrado);
export function poner(est, campo, item) {
  const lista = est[campo] || [], x = { ...item, cambio: ahora() };
  const i = lista.findIndex(y => y.id === x.id);
  return { ...est, [campo]: i >= 0 ? lista.map((y, j) => j === i ? x : y) : [...lista, x] };
}
export function borrar(est, campo, id) {
  return { ...est, [campo]: (est[campo] || []).filter(y => y.id !== id), borrados: { ...(est.borrados || {}), [id]: ahora() } };
}
export function ponerObjeto(est, campo, cambios) { return { ...est, [campo]: { ...(est[campo] || {}), ...cambios, cambio: ahora() } }; }
/** (2-12, él: «en cada ejercicio puedas poner notas, y una que venga ya para la altura del asiento») las notas que se quedan
 *  con el ejercicio (no con un entreno): salen cada vez que lo haces. { asiento, nota } */
export const notasDe = (est, ejId) => ((est && est.notasEj) || {})[ejId] || {};
export function ponerNotas(est, ejId, cambios) { return { ...est, notasEj: { ...(est.notasEj || {}), [ejId]: { ...notasDe(est, ejId), ...cambios, cambio: ahora() } } }; }

/** (22-12) ¿este entreno falta en la comunidad? Sin publicar, o corregido después de publicarlo (se vuelve a subir encima). */
export const faltaPublicar = (est, en) => { const p = ((est && est.publicados) || {})[en.id]; return !p || (en.corregido || 0) > p; };
const LISTAS = ["rutinas", "carpetas", "entrenos", "medidas", "propios"];
export function juntar(a, b) {
  if (!a) return b; if (!b) return a;
  const borrados = { ...(a.borrados || {}) };
  for (const [k, v] of Object.entries(b.borrados || {})) borrados[k] = Math.max(borrados[k] || 0, v);
  const out = { ...a, v: Math.max(a.v || 1, b.v || 1), borrados };
  for (const campo of LISTAS) {
    const m = new Map();
    for (const x of [...(a[campo] || []), ...(b[campo] || [])]) {
      if (!x || !x.id) continue;
      const y = m.get(x.id);
      if (!y || (x.cambio || 0) > (y.cambio || 0)) m.set(x.id, x);
    }
    out[campo] = [...m.values()].filter(x => !(borrados[x.id] && borrados[x.id] >= (x.cambio || 0)));
  }
  for (const campo of ["perfil", "ajustes"]) out[campo] = ((b[campo] || {}).cambio || 0) > ((a[campo] || {}).cambio || 0) ? b[campo] : a[campo];
  // (2-12) las notas de cada ejercicio (altura del asiento…): por ejercicio, gana la más nueva
  const notas = { ...(a.notasEj || {}) };
  for (const [k, v] of Object.entries(b.notasEj || {})) if (!notas[k] || (v && (v.cambio || 0) > (notas[k].cambio || 0))) notas[k] = v;
  out.notasEj = notas;
  out.publicados = { ...(a.publicados || {}) }; for (const [k, v] of Object.entries(b.publicados || {})) out.publicados[k] = Math.max(Number(out.publicados[k]) || 0, Number(v) || 1);   // (2-12) lo ya subido a la comunidad
  out.entrenos.sort((x, y) => (y.inicio || 0) - (x.inicio || 0));
  return out;
}

/** (22-12) Una huella de lo que hay dentro (ids y cuándo cambió cada cosa): dos copias con la misma huella son la misma. */
export function firma(e) {
  if (!e) return "";
  const k = (o) => Object.keys(o || {}).sort().join(",");
  return LISTAS.map(c => (e[c] || []).map(x => x.id + ":" + (x.cambio || 0)).sort().join(",")).join("|") + "|" + ((e.perfil || {}).cambio || 0) + "|" + ((e.ajustes || {}).cambio || 0)
    + "|" + Object.entries(e.notasEj || {}).map(([i, v]) => i + ":" + ((v || {}).cambio || 0)).sort().join(",") + "|" + k(e.borrados) + "|" + k(e.publicados);
}
export const esManu = (est) => (((est || {}).ajustes || {}).modoFases || "manu") === "manu";

/* (22-12) Se le olvidó darle a «Terminar» y lo cierra horas después (o al día siguiente): si la última serie marcada fue hace
 * más de 45 minutos, el entreno acabó con ella. Si no, un entreno de 1 h salía de 14 h en las estadísticas. */
export function finDe(en, t = ahora()) { return en.ultima && t - en.ultima > 45 * 60000 ? Math.max(en.inicio + 60000, en.ultima + 60000) : t; }

// ------------------------------------------------------------------ series, marcas y estadísticas
export const cuenta = (s) => s && s.hecha && s.t !== "a";
export const e1rm = (kg, reps) => (kg > 0 && reps > 0 ? kg * (1 + Math.min(reps, 15) / 30) : 0);   // Epley (con tope: a muchas reps se dispara)
export function volumenSerie(est, ejId, s) { const e = ejercicio(est, ejId); return cuenta(s) && (e.tipo === "peso") ? (Number(s.kg) || 0) * (Number(s.reps) || 0) : 0; }
export function volumenEntreno(est, en) { let v = 0; for (const x of en.ejercicios || []) for (const s of x.series || []) v += volumenSerie(est, x.ej, s); return v; }
export function seriesEntreno(en) { let n = 0; for (const x of en.ejercicios || []) for (const s of x.series || []) if (cuenta(s)) n++; return n; }
export const duracionMin = (en) => en && en.fin && en.inicio ? Math.max(1, Math.round((en.fin - en.inicio) / 60000)) : 0;
export const terminados = (est) => vivas(est.entrenos).filter(e => e.fin).sort((a, b) => b.inicio - a.inicio);

/** Cada sesión en la que hizo ese ejercicio (de la más nueva a la más vieja), con sus mejores cifras. */
export function sesionesDe(est, ejId, antesDe) {
  const out = [];
  for (const en of terminados(est)) {
    if (antesDe && en.inicio >= antesDe) continue;
    const xs = (en.ejercicios || []).filter(x => x.ej === ejId);
    const series = xs.flatMap(x => (x.series || []).filter(cuenta));
    if (!series.length) continue;
    let mejorE1 = 0, pesoMax = 0, vol = 0, repsMax = 0, mejorSerie = null, segMax = 0, minTot = 0, kmTot = 0;
    for (const s of series) {
      const kg = Number(s.kg) || 0, r = Number(s.reps) || 0, e1 = e1rm(kg, r);
      if (e1 > mejorE1) { mejorE1 = e1; mejorSerie = s; }
      pesoMax = Math.max(pesoMax, kg); vol += kg * r; repsMax = Math.max(repsMax, r);
      segMax = Math.max(segMax, Number(s.seg) || 0); minTot += Number(s.min) || 0; kmTot += Number(s.km) || 0;
    }
    out.push({ fecha: en.fecha, inicio: en.inicio, entrenoId: en.id, series, normales: xs.flatMap(x => (x.series || []).filter(s => cuenta(s) && s.t !== "d")), mejorE1, pesoMax, vol, repsMax, mejorSerie, segMax, minTot, kmTot, rango: (xs[0] || {}).rango });
  }
  return out;
}
export const ultimaSesion = (est, ejId, antesDe) => sesionesDe(est, ejId, antesDe)[0] || null;

/** Los récords de un ejercicio (antes de una fecha, si se pide). ayuda = la menor ayuda con la que ha hecho 3 reps o más (en
 *  las máquinas asistidas, menos ayuda es más fuerza). */
const marcasDe = (series) => {
  const r = { e1rm: 0, peso: 0, vol: 0, reps: 0, seg: 0, min: 0, ayuda: null };
  for (const s of series) {
    const kg = Number(s.kg) || 0, n = Number(s.reps) || 0;
    r.e1rm = Math.max(r.e1rm, e1rm(kg, n)); r.peso = Math.max(r.peso, kg); r.vol += kg * n; r.reps = Math.max(r.reps, n);
    r.seg = Math.max(r.seg, Number(s.seg) || 0); r.min += Number(s.min) || 0;
    if (s.kg != null && s.kg !== "" && n >= 3) r.ayuda = r.ayuda == null ? kg : Math.min(r.ayuda, kg);
  }
  return r;
};
export function records(est, ejId, antesDe) {
  const r = marcasDe([]);
  for (const s of sesionesDe(est, ejId, antesDe)) {
    const m = marcasDe(s.series);
    for (const k of ["e1rm", "peso", "vol", "reps", "seg", "min"]) r[k] = Math.max(r[k], m[k]);
    if (m.ayuda != null) r.ayuda = r.ayuda == null ? m.ayuda : Math.min(r.ayuda, m.ayuda);
  }
  return r;
}
/** Los récords que bate un entreno recién terminado. */
export function recordsNuevos(est, en) {
  const out = [];
  for (const id of new Set((en.ejercicios || []).map(x => x.ej))) {
    // (22-12) si el mismo ejercicio sale dos veces en el entreno, cuentan las dos (antes solo la primera)
    const series = (en.ejercicios || []).filter(x => x.ej === id).flatMap(x => (x.series || []).filter(cuenta)); if (!series.length) continue;
    if (!sesionesDe(est, id, en.inicio).length) continue;              // la primera vez no es récord: es la marca de partida
    const antes = records(est, id, en.inicio), m = marcasDe(series), e = ejercicio(est, id), que = [];
    if (e.tipo === "peso") {
      if (m.peso > antes.peso + 0.01) que.push("peso máximo " + kgTxt(m.peso) + " kg");
      if (m.e1rm > antes.e1rm + 0.05) que.push("1RM estimado " + kgTxt(Math.round(m.e1rm * 10) / 10) + " kg");
      if (m.vol > antes.vol + 0.01) que.push("volumen " + kgTxt(m.vol) + " kg");
    } else if (e.tipo === "asistido") {
      if (m.ayuda != null && antes.ayuda != null && m.ayuda < antes.ayuda - 0.01) que.push(m.ayuda ? "solo " + kgTxt(m.ayuda) + " kg de ayuda" : "sin ayuda");
      // más reps solo es récord si no fue a base de ponerse más ayuda que nunca
      if (m.reps > antes.reps && (m.ayuda == null || antes.ayuda == null || m.ayuda <= antes.ayuda + 0.01)) que.push(m.reps + " repeticiones");
    } else if (e.tipo === "corporal") {
      if (m.peso > antes.peso + 0.01) que.push("+" + kgTxt(m.peso) + " kg de lastre");
      if (m.reps > antes.reps) que.push(m.reps + " repeticiones");
    } else if (e.tipo === "tiempo") { if (m.seg > antes.seg) que.push(m.seg + " s"); }
    if (que.length) out.push({ ej: id, nombre: e.nombre, que });
  }
  return out;
}

/** Resumen de un periodo [desde, hasta] (fechas ISO, ambas incluidas). */
export function resumen(est, desde, hasta) {
  const ens = terminados(est).filter(e => e.fecha >= desde && e.fecha <= hasta);
  let min = 0, vol = 0, series = 0, reps = 0;
  for (const e of ens) { min += duracionMin(e); vol += volumenEntreno(est, e); series += seriesEntreno(e); for (const x of e.ejercicios || []) for (const s of x.series || []) if (cuenta(s)) reps += Number(s.reps) || 0; }
  return { entrenos: ens.length, dias: new Set(ens.map(e => e.fecha)).size, min, vol, series, reps, lista: ens };
}

/** Series hechas por grupo muscular en un periodo (el músculo principal cuenta 1; los secundarios, media). */
export function seriesPorGrupo(est, desde, hasta) {
  const out = Object.fromEntries(Object.keys(GRUPOS).map(g => [g, 0]));
  const grupoDe = (m) => Object.keys(GRUPOS).find(g => GRUPOS[g].includes(m));
  for (const en of terminados(est)) {
    if (en.fecha < desde || en.fecha > hasta) continue;
    for (const x of en.ejercicios || []) {
      const e = ejercicio(est, x.ej), n = (x.series || []).filter(cuenta).length; if (!n) continue;
      const g = grupoDe(e.m); if (g) out[g] += n;
      for (const s2 of new Set((e.s || []).map(grupoDe).filter(Boolean))) if (s2 !== g) out[s2] += n * 0.5;
    }
  }
  return out;
}

/** Semanas (de lunes a domingo) hacia atrás: días entrenados, volumen y minutos. */
export function semanas(est, n = 8, iso = hoyISO()) {
  const out = []; let l = lunesDe(iso);
  for (let i = 0; i < n; i++) { const r = resumen(est, l, sumarDias(l, 6)); out.unshift({ lunes: l, ...r }); l = sumarDias(l, -7); }
  return out;
}
/** Semanas seguidas (contando la actual solo si ya cumple) que llegó al mínimo de días. */
export function racha(est, iso = hoyISO()) {
  const min = (est.ajustes && est.ajustes.diasMinimo) || 4;
  let n = 0, l = lunesDe(iso);
  const estaSemana = resumen(est, l, sumarDias(l, 6)).dias;
  if (estaSemana >= min) n++;
  for (let i = 0; i < 260; i++) { l = sumarDias(l, -7); if (resumen(est, l, sumarDias(l, 6)).dias >= min) n++; else break; }
  return { semanas: n, estaSemana, min, objetivo: (est.ajustes && est.ajustes.diasObjetivo) || 5 };
}

// ------------------------------------------------------------------ el entrenador: qué peso poner y por qué
const subida = (kg) => (kg >= 20 ? 2.5 : 1);
/** Lo que el entrenador propone para un ejercicio de una rutina: kg por serie, reps objetivo y el porqué. */
export function propuesta(est, rEj, opc = {}) {
  const e = ejercicio(est, rEj.ej), rango = rEj.rango || [8, 12], f = opc.fase || fase(est);
  const series = rEj.series || [];
  const ult = ultimaSesion(est, rEj.ej, opc.antesDe);
  const normalesUlt = ult ? ult.normales : [];
  let kgs = series.map(s => s.kg), texto = "", tono = "neutro";
  const esBase = opc.carpeta === CARPETA_5;
  if (e.tipo !== "peso" && e.tipo !== "asistido") {
    texto = e.tipo === "cardio" ? "A ritmo de poder hablar (zona 2)." : e.tipo === "tiempo" ? "Suma unos segundos a lo de la última vez." : ult ? "La última vez: " + normalesUlt.map(s => (s.reps || 0)).join(" · ") + " reps. Intenta una más en cada serie." : "Al máximo controlado, sin balanceo.";
    return { kgs, texto, tono, reps: series.map((s, i) => (normalesUlt[i] || {}).reps || null) };
  }
  if (f.factor && esBase && series.some(s => s.kg)) {
    // semanas 2 y 3: un porcentaje de sus pesos de antes, salvo que ya esté por encima
    kgs = series.map((s, i) => { if (s.t === "a" || !s.kg) return s.kg; const k = redondear(s.kg * f.factor); const u = (normalesUlt[i - series.filter((x, j) => j < i && x.t === "a").length] || {}).kg; return u && u > k ? u : k; });
    texto = "Al " + Math.round(f.factor * 100) + " % de tus pesos de antes (" + f.nombre.split("·")[1].trim().toLowerCase() + ").";
    return { kgs, texto, tono: "sube", reps: series.map(() => null) };
  }
  if (!ult) { texto = series.some(s => s.kg) ? "Primera vez: comprueba que el peso te deja hacer " + rango[0] + "-" + rango[1] + " limpias." : "Primera vez: busca un peso con el que hagas " + rango[1] + " limpias dejando 2-3 en reserva. Apúntalo y la app te guía desde ahí."; return { kgs, texto, tono: "nuevo", reps: series.map(() => null) }; }
  // (una serie guardada sin peso no cuenta como «0 kg»: se usa la de al lado)
  const reps = normalesUlt.map(s => Number(s.reps) || 0), kgU = normalesUlt.map(s => (s.kg != null && s.kg !== "" && +s.kg > 0 ? +s.kg : null));
  for (let j = 0; j < kgU.length; j++) if (kgU[j] == null) kgU[j] = kgU.slice(0, j).reverse().find(v => v != null) ?? kgU.slice(j + 1).find(v => v != null) ?? null;
  const todasArriba = reps.length && reps.every(r => r >= rango[1]);
  const caida = reps.length >= 2 && reps[0] >= 6 && (reps[0] - reps[reps.length - 1]) / reps[0] >= 0.4;
  const pocas = reps.length && reps[0] < rango[0];
  let i = 0;
  kgs = series.map(s => { if (s.t === "a") return s.kg; const u = i < kgU.length ? kgU[i] : kgU[kgU.length - 1]; i++; if (u == null) return s.kg; if (e.tipo === "asistido") return todasArriba ? Math.max(0, u - subida(u)) : u; return todasArriba ? u + subida(u) : pocas ? redondear(u * 0.92) : u; });
  if (f.id === "descarga") { kgs = series.map((s, k) => (s.t === "a" ? s.kg : kgU[k - series.slice(0, k).filter(y => y.t === "a").length] ?? kgU[kgU.length - 1] ?? s.kg)); return { kgs, texto: "Semana de descarga: el mismo peso de la última vez y la mitad de series, sin acercarte al fallo.", tono: "neutro", reps }; }
  if (e.tipo === "asistido") texto = todasArriba ? "Llegaste arriba del rango: quita " + kgTxt(subida(kgU[0] || 0)) + " kg de ayuda." : "Misma ayuda; busca llegar a " + rango[1] + " en todas.";
  else if (todasArriba) { texto = "Llegaste a " + rango[1] + " en todas las series: sube a " + kgTxt(kgs.find((k, j) => series[j].t !== "a")) + " kg y vuelve a empezar por " + rango[0] + "."; tono = "sube"; }
  else if (caida) { texto = "La última vez las reps cayeron mucho (" + reps.join("→") + "): mismo peso, descansa " + Math.max(2, Math.round((rEj.descanso || 90) / 60 + 1)) + " min entre series y busca que la última no baje de " + rango[0] + "."; tono = "ojo"; }
  else if (pocas) { texto = "La última vez no llegaste a " + rango[0] + " reps: baja un poco el peso y haz el rango entero."; tono = "baja"; }
  else { texto = "Mismo peso. Objetivo: " + reps.map(r => Math.min(rango[1], r + 1)).join(" · ") + " reps (una más que la última vez)."; }
  return { kgs, texto, tono, reps };
}

/** Empezar un entreno desde una rutina (con los pesos que propone el entrenador) o vacío. */
export function nuevoEntreno(est, rutina, iso = hoyISO(), taquilla = "") {
  const f = fase(est, iso), t = ahora();
  const ejercicios = rutina ? (rutina.ejercicios || []).map(rEj => {
    // (15-12) él, en el gimnasio: la propuesta del entrenador es SOLO una nota («quien quiera la sigue»). Las casillas
    // salen vacías con lo de la última vez en gris (kgGuia/repsGuia) y el check las rellena con eso; nada de pesos
    // cambiados ni series puestas por la app
    const p = propuesta(est, rEj, { fase: f, carpeta: rutina.carpeta });
    const ult = ultimaSesion(est, rEj.ej), nu = ult ? ult.normales : [];
    let n = 0;
    const lleno = (v) => v != null && v !== "" && +v > 0;
    return { id: uid("ee"), re: rEj.id, ej: rEj.ej, rango: rEj.rango, descanso: rEj.descanso, nota: rEj.nota || "", consejo: p.texto, tono: p.tono,
      series: (rEj.series || []).map((s) => {
        if (s.t === "a") return { t: "a", kg: null, reps: null, kgGuia: lleno(s.kg) ? s.kg : null, repsGuia: 10, hecha: false };
        const u = nu[n] || nu[nu.length - 1] || null; n++;
        return { t: s.t || "n", kg: null, reps: null, kgGuia: u && lleno(u.kg) ? +u.kg : lleno(s.kg) ? s.kg : null,
          repsGuia: u && u.reps ? u.reps : (rEj.rango ? rEj.rango[0] : null), hecha: false };
      }) };
  }) : [];
  return { id: uid("en"), nombre: rutina ? rutina.nombre : "Entreno libre", rutinaId: rutina ? rutina.id : null, inicio: t, fin: null, fecha: iso, ejercicios, nota: "", fase: f.id, taquilla: String(taquilla || "").trim() };
}
export function ejercicioParaEntreno(est, ejId) {
  const e = ejercicio(est, ejId), ult = ultimaSesion(est, ejId);
  const base = ult ? ult.normales.map(s => ({ t: "n", kg: null, reps: null, kgGuia: s.kg != null && s.kg !== "" ? s.kg : null, repsGuia: s.reps || null, hecha: false })) : [];
  const series = base.length ? base : e.tipo === "cardio" ? [{ t: "n", min: null, km: null, hecha: false }] : [1, 2, 3].map(() => ({ t: "n", kg: null, reps: null, hecha: false }));
  const pa = pautaDe(est, ejId);   // (16-12) reps y descanso según su objetivo
  return { id: uid("ee"), ej: ejId, rango: e.tipo === "peso" || e.tipo === "asistido" ? pa.rango : null, descanso: pa.descanso, nota: "", series };
}

/** (15-12) él: «la rutina como la acabes es como tienes que empezarla al día siguiente». Al terminar, la rutina de la
 * que salió el entreno queda con sus ejercicios (los añadidos, quitados, sustituidos y en su orden) y sus series. El
 * peso de cada serie de la rutina se queda el que tenía (son «tus pesos de antes» de las fases); las nuevas, el de hoy. */
export function rutinaComoAcabo(rutina, en) {
  return { ...rutina, ejercicios: (en.ejercicios || []).map(x => {
    const v = (rutina.ejercicios || []).find(y => y.id === x.re);
    return { ...(v || {}), id: v ? v.id : uid("re"), ej: x.ej, rango: x.rango || null, descanso: x.descanso, nota: v ? v.nota || "" : x.nota || "",
      series: x.series.map((s, i) => { const vs = v && v.ej === x.ej ? (v.series || [])[i] : null;
        const kg = vs && vs.kg != null && vs.kg !== "" ? vs.kg : s.kg != null && s.kg !== "" ? s.kg : s.kgGuia != null ? s.kgGuia : null;
        return { t: s.t || "n", kg }; }) };
  }) };
}

/** Lo que se vio en el entreno al terminarlo: récords, caídas de reps y lo que hay que hacer la próxima vez. */
export function analisisEntreno(est, en) {
  const notas = [];
  for (const x of en.ejercicios || []) {
    const e = ejercicio(est, x.ej); if (e.tipo !== "peso") continue;
    const ns = (x.series || []).filter(s => cuenta(s) && s.t !== "d"); if (ns.length < 2) continue;
    const reps = ns.map(s => +s.reps || 0), rango = x.rango || [8, 12];
    if (reps[0] >= 6 && (reps[0] - reps[reps.length - 1]) / reps[0] >= 0.4) notas.push(e.nombre + ": de " + reps[0] + " a " + reps[reps.length - 1] + " reps. Descansa más o baja un poco el peso.");
    else if (reps.every(r => r >= rango[1])) notas.push(e.nombre + ": rango completado. La próxima vez, más peso.");
  }
  return notas;
}

// ------------------------------------------------------------------ para Claude (el entrenador con IA, en el PC)
export function datosParaClaude(est, iso = hoyISO()) {
  const f = fase(est, iso), ult = terminados(est).filter(e => e.fecha >= sumarDias(iso, -56));
  const lineas = [];
  const p = est.perfil || {}, peso = vivas(est.medidas).filter(m => m.peso).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const edad = p.nacimiento ? Math.floor((aFecha(iso) - aFecha(p.nacimiento)) / 31557600000) : p.edad;
  lineas.push("PERFIL: " + (edad ? "edad " + edad + " años; " : "") + "altura " + (p.altura || "?") + " cm; peso " + (peso ? peso.peso + " kg (" + peso.fecha + ")" : "sin apuntar") + "; nacimiento " + (p.nacimiento || "?") + "; objetivo: " + (p.objetivo || "") + ".");
  lineas.push("FASE: " + f.nombre + " — " + f.texto);
  lineas.push("PLAN SEMANAL: " + Object.entries(est.ajustes.plan || {}).map(([d, l]) => DIAS[d] + " " + nombrePlan(est, l)).join(", ") + ". Objetivo " + est.ajustes.diasObjetivo + " días (mínimo " + est.ajustes.diasMinimo + ").");
  lineas.push("RUTINAS:");
  for (const r of vivas(est.rutinas)) lineas.push("- [" + ((vivas(est.carpetas).find(c => c.id === r.carpeta) || {}).nombre || "") + "] " + r.nombre + ": " + (r.ejercicios || []).map(x => ejercicio(est, x.ej).nombre + " " + (x.series || []).filter(s => s.t !== "a").length + "x" + (x.rango ? x.rango.join("-") : "")).join("; "));
  lineas.push("ENTRENOS DE LAS ÚLTIMAS 8 SEMANAS (" + ult.length + "):");
  for (const en of ult.slice(0, 40)) {
    lineas.push("- " + en.fecha + " " + en.nombre + " (" + duracionMin(en) + " min): " + (en.ejercicios || []).map(x => { const ss = (x.series || []).filter(cuenta); if (!ss.length) return null; const e = ejercicio(est, x.ej); return e.nombre + " " + ss.map(s => e.tipo === "cardio" ? (s.min || 0) + "min" : e.tipo === "tiempo" ? (s.seg || 0) + "s" : (s.kg != null && s.kg !== "" ? kgTxt(s.kg) + "x" : "") + (s.reps || 0) + (s.rir != null && s.rir !== "" ? "@RIR" + s.rir : "")).join(","); }).filter(Boolean).join("; "));
  }
  const g = seriesPorGrupo(est, sumarDias(lunesDe(iso), -7), sumarDias(lunesDe(iso), -1));
  lineas.push("SERIES POR GRUPO LA SEMANA PASADA: " + Object.entries(g).map(([k, v]) => k + " " + v).join(", "));
  const meds = vivas(est.medidas).sort((a, b) => a.fecha.localeCompare(b.fecha)).slice(-12);
  if (meds.length) lineas.push("MEDIDAS: " + meds.map(m => m.fecha + " " + (m.peso ? m.peso + "kg" : "") + (m.cintura ? " cintura " + m.cintura : "")).join("; "));
  return lineas.join("\n");
}
export const SISTEMA_ENTRENADOR = "Eres el entrenador personal de Manu dentro de RandomFit: un entrenador profesional senior, con muchos años de experiencia en hipertrofia y recomposición. Manu tiene 20 años (21 a mediados de diciembre de 2026), mide 1,78 m, entrena desde los 15 y vuelve tras 6 meses parado, con buena base de masa muscular. No le gusta la barra libre (prefiere máquinas, poleas y mancuernas); los abdominales en el suelo le aburren (core colgado de la barra, camino a la calistenia); va fatal de cardio y lo empieza de forma progresiva en enero; toma creatina. Contesta en español de España, directo y concreto: qué hacer, con qué peso o series, y por qué en una frase. Usa SUS datos (abajo). Nada de diagnósticos médicos: si habla de dolor articular o lesión, dile que pare ese ejercicio y lo vea un fisio o médico. Sin emojis.";

export { EJ, EJERCICIOS, GRUPOS, MUSCULOS };
