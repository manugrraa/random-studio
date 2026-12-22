/* RandomFit (2-12): la rutina de inicio de cada persona, a partir del cuestionario. Él: «a cada uno le pongamos una rutina
 * predeterminada y un tiempo de descanso según para lo que quiera entrenar… tenemos que estar preparados para cualquier
 * tipo de persona». Sin React: se prueba con node.
 *
 * Cuestionario: { sexo, edad, altura, peso, objetivo, nivel, vuelve, dias, minutos, lugar, lesiones[], sinBarra }
 *   objetivo: musculo | grasa | fuerza | tonificar | resistencia | salud
 *   nivel: cero | algo | anos      lugar: gym | pequeno | casa | nada      lesiones: rodilla | hombro | espalda | muneca
 * Reparto según los días: 2-3 cuerpo completo · 4 torso/pierna · 5 empuje/tirón/pierna + torso/pierna · 6 empuje/tirón/pierna ×2.
 * Series, reps y descanso según el objetivo; menos ejercicios y series si empieza de cero o tiene poco tiempo. */
import { EJ } from "./ejercicios.js";

// el día de aquí, no el de Londres (entre las 0 y la 1-2 de la madrugada toISOString da el de ayer)
const diaISO = (t) => { const x = new Date(t); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

// los huecos de cada día (patrón de movimiento) y qué ejercicio va en cada sitio, por orden de preferencia
const POOL = {
  pecho_h:   { gym: ["press_isolateral", "press_pecho_maq", "press_mancuernas"], pequeno: ["press_mancuernas", "press_pecho_maq", "flexiones"], casa: ["press_mancuernas", "flexiones"], nada: ["flexiones"] },
  pecho_inc: { gym: ["press_inclinado_maq", "press_inclinado_mancuernas", "cruces_polea_bajo"], pequeno: ["press_inclinado_mancuernas", "flexiones"], casa: ["press_inclinado_mancuernas", "flexiones"], nada: ["flexiones"] },
  apertura:  { gym: ["aperturas_maq", "cruces_polea_bajo"], pequeno: ["aperturas_maq", "aperturas_mancuernas"], casa: ["aperturas_mancuernas"], nada: [] },
  tiron_v:   { gym: ["jalon_prono", "jalon_neutro", "dominada_asistida"], pequeno: ["jalon_prono", "dominada"], casa: ["remo_mancuerna"], nada: [] },
  tiron_h:   { gym: ["remo_sentado", "remo_iso", "remo_pecho_apoyado", "remo_mancuerna"], pequeno: ["remo_mancuerna", "remo_sentado"], casa: ["remo_mancuerna"], nada: ["superman"] },
  hombro_p:  { gym: ["press_militar_maq", "press_hombro_mancuernas"], pequeno: ["press_hombro_mancuernas"], casa: ["press_hombro_mancuernas"], nada: [] },
  hombro_l:  { gym: ["elev_lat_maq", "elev_lat_polea", "elev_lat_mancuerna"], pequeno: ["elev_lat_mancuerna"], casa: ["elev_lat_mancuerna"], nada: [] },
  hombro_post: { gym: ["face_pull", "pajaros_maq"], pequeno: ["face_pull", "pajaros_mancuerna"], casa: ["pajaros_mancuerna"], nada: [] },
  biceps:    { gym: ["curl_polea_una", "curl_bayesiano", "curl_predicador_maq", "curl_mancuerna"], pequeno: ["curl_mancuerna", "curl_inclinado"], casa: ["curl_mancuerna", "curl_inclinado"], nada: [] },
  triceps:   { gym: ["pushdown", "triceps_sentado", "ext_triceps_cabeza"], pequeno: ["pushdown", "ext_triceps_mancuerna"], casa: ["ext_triceps_mancuerna"], nada: ["flexiones"] },
  cuad:      { gym: ["prensa", "hack", "sentadilla_goblet"], pequeno: ["sentadilla_goblet", "prensa"], casa: ["sentadilla_goblet", "zancadas"], nada: ["sentadilla", "zancadas"] },
  cuad_ais:  { gym: ["ext_cuadriceps", "zancadas"], pequeno: ["ext_cuadriceps", "zancadas"], casa: ["zancadas"], nada: ["zancadas"] },
  isquios:   { gym: ["curl_femoral_sentado", "curl_femoral_tumbado", "peso_muerto_rumano_mancuernas"], pequeno: ["peso_muerto_rumano_mancuernas", "curl_femoral_tumbado"], casa: ["peso_muerto_rumano_mancuernas"], nada: ["puente_gluteo"] },
  gluteo:    { gym: ["hip_thrust_maq", "abduccion", "puente_gluteo"], pequeno: ["puente_gluteo"], casa: ["puente_gluteo"], nada: ["puente_gluteo"] },
  gemelos:   { gym: ["gemelo_maq", "gemelo_prensa"], pequeno: ["elevacion_talones"], casa: ["elevacion_talones"], nada: ["elevacion_talones"] },
  core:      { gym: ["rodillas_colgado", "plancha"], pequeno: ["plancha"], casa: ["plancha"], nada: ["plancha"] },
  lumbar:    { gym: ["hiperextension"], pequeno: ["superman"], casa: ["superman"], nada: ["superman"] },
};
export const BASICOS = new Set(["pecho_h", "pecho_inc", "tiron_v", "tiron_h", "hombro_p", "cuad", "isquios"]);
/** (16-12) Si un ejercicio es «básico» (multiarticular y pesado: press, jalón, remo, prensa…): los de los huecos básicos. */
const _basicos = new Set(Object.entries(POOL).filter(([h]) => BASICOS.has(h)).flatMap(([, l]) => Object.values(l).flat()).filter(id => !["flexiones", "superman"].includes(id)));
export const esBasico = (id) => _basicos.has(id);
// lo que no conviene con cada lesión (mejor que lo vea un fisio; esto solo no lo pone de entrada)
const EVITAR = {
  rodilla: ["zancadas", "hack", "ext_cuadriceps", "sentadilla"],
  hombro: ["press_militar_maq", "press_hombro_mancuernas", "fondos", "press_banca", "dominada", "elev_lat_polea"],
  espalda: ["hiperextension", "superman", "peso_muerto_rumano_mancuernas", "remo_mancuerna"],
  muneca: ["flexiones", "curl_predicador_maq"],
};

// [nombre, [hueco, variante]...]
const DIAS = {
  fb_a: ["Cuerpo completo A", [["cuad", 0], ["pecho_h", 0], ["tiron_v", 0], ["isquios", 0], ["hombro_l", 0], ["core", 0], ["biceps", 0]]],
  fb_b: ["Cuerpo completo B", [["cuad", 1], ["tiron_h", 0], ["pecho_inc", 0], ["gluteo", 0], ["triceps", 0], ["hombro_post", 0], ["core", 1]]],
  fb_c: ["Cuerpo completo C", [["cuad_ais", 0], ["pecho_h", 1], ["tiron_h", 1], ["isquios", 1], ["hombro_p", 0], ["gemelos", 0], ["triceps", 1]]],
  torso_a: ["Torso A", [["pecho_h", 0], ["tiron_v", 0], ["pecho_inc", 0], ["tiron_h", 0], ["hombro_l", 0], ["biceps", 0], ["triceps", 0]]],
  torso_b: ["Torso B", [["tiron_h", 1], ["pecho_h", 1], ["tiron_v", 1], ["hombro_p", 0], ["hombro_post", 0], ["triceps", 1], ["biceps", 1]]],
  pierna_a: ["Pierna A", [["cuad", 0], ["isquios", 0], ["gluteo", 0], ["cuad_ais", 0], ["gemelos", 0], ["core", 0]]],
  pierna_b: ["Pierna B", [["cuad", 1], ["isquios", 1], ["gluteo", 1], ["lumbar", 0], ["gemelos", 1], ["core", 1]]],
  empuje: ["Empuje (pecho, hombro y tríceps)", [["pecho_h", 0], ["pecho_inc", 0], ["hombro_p", 0], ["hombro_l", 0], ["apertura", 0], ["triceps", 0], ["triceps", 1]]],
  tiron: ["Tirón (espalda y bíceps)", [["tiron_v", 0], ["tiron_h", 0], ["tiron_h", 1], ["hombro_post", 0], ["biceps", 0], ["biceps", 1]]],
  pierna: ["Pierna", [["cuad", 0], ["isquios", 0], ["cuad_ais", 0], ["gluteo", 0], ["gemelos", 0], ["core", 0]]],
  empuje_b: ["Empuje B", [["pecho_inc", 1], ["pecho_h", 1], ["hombro_l", 1], ["hombro_p", 1], ["triceps", 1], ["apertura", 1]]],
  tiron_b: ["Tirón B", [["tiron_h", 2], ["tiron_v", 1], ["hombro_post", 1], ["tiron_h", 3], ["biceps", 2], ["biceps", 3]]],
  pierna_c: ["Pierna B", [["cuad", 1], ["isquios", 1], ["gluteo", 1], ["cuad_ais", 1], ["gemelos", 1], ["lumbar", 0]]],
};
const REPARTO = {
  2: { dias: ["fb_a", "fb_b"], semana: [0, 3], nombre: "Cuerpo completo, 2 días" },
  3: { dias: ["fb_a", "fb_b", "fb_c"], semana: [0, 2, 4], nombre: "Cuerpo completo, 3 días" },
  4: { dias: ["torso_a", "pierna_a", "torso_b", "pierna_b"], semana: [0, 1, 3, 4], nombre: "Torso / pierna, 4 días" },
  5: { dias: ["empuje", "tiron", "pierna", "torso_a", "pierna_b"], semana: [0, 1, 2, 4, 5], nombre: "Empuje / tirón / pierna + torso / pierna, 5 días" },
  6: { dias: ["empuje", "tiron", "pierna", "empuje_b", "tiron_b", "pierna_c"], semana: [0, 1, 2, 3, 4, 5], nombre: "Empuje / tirón / pierna dos veces, 6 días" },
};
// series × reps · descanso (s), para los básicos y para el resto
export const OBJETIVOS = {
  // (16-12) él: «ganar masa y fuerza… menos repeticiones con más peso para ir aumentándole cada vez más el peso». Básicos
  // pesados a 5-8 con descansos largos (2,5-3 min: con menos se pierden reps en la serie siguiente) y accesorios a 8-12.
  fuerza_musculo: { nombre: "Ganar músculo y fuerza", series: 4, basico: [5, 8], resto: [8, 12], dBas: 180, dRes: 105, cardio: 0 },
  musculo:     { nombre: "Ganar músculo", series: 3, basico: [8, 12], resto: [10, 15], dBas: 150, dRes: 90, cardio: 0 },
  fuerza:      { nombre: "Fuerza", series: 4, basico: [4, 6], resto: [6, 10], dBas: 180, dRes: 120, cardio: 0 },
  grasa:       { nombre: "Perder grasa", series: 3, basico: [10, 15], resto: [12, 15], dBas: 75, dRes: 45, cardio: 20 },
  tonificar:   { nombre: "Tonificar y ponerme en forma", series: 3, basico: [10, 15], resto: [12, 15], dBas: 90, dRes: 60, cardio: 15 },
  resistencia: { nombre: "Resistencia", series: 3, basico: [15, 20], resto: [15, 20], dBas: 45, dRes: 30, cardio: 20 },
  salud:       { nombre: "Salud general", series: 3, basico: [10, 15], resto: [12, 15], dBas: 90, dRes: 60, cardio: 15 },
};

function elegir(hueco, variante, lugar, prohibidos, usados) {
  const lista = ((POOL[hueco] || {})[lugar] || []).filter(id => EJ[id] && !prohibidos.has(id));
  if (!lista.length) return null;
  for (let k = 0; k < lista.length; k++) { const id = lista[(variante + k) % lista.length]; if (!usados.has(id)) return id; }
  return null;
}

/** La rutina de inicio de una persona. Devuelve { carpetas, rutinas, plan, descansoDefecto, modoFases, resumen }. */
export function generarRutinas(c = {}) {
  const obj = OBJETIVOS[c.objetivo] || OBJETIVOS.musculo;
  const dias = Math.max(2, Math.min(6, Number(c.dias) || 3));
  const lugar = POOL.cuad[c.lugar] ? c.lugar : "gym";
  const nivel = c.nivel || "algo";
  const prohibidos = new Set([...(c.lesiones || []).flatMap(l => EVITAR[l] || []), ...(c.sinBarra ? Object.keys(EJ).filter(id => EJ[id].eq === "barra") : [])]);
  const minutos = Number(c.minutos) || 60;
  const nivelFis = Number((/[1-5]$/.exec(c.fisico || "") || [0])[0]);   // (16-12) el físico elegido: 4-5 = con grasa
  const minCardio = obj.cardio || (c.perderGrasa ? 15 : nivelFis >= 4 ? 10 : 0);   // (16-12) «y perder grasa» con cualquier objetivo
  const tope = Math.min(nivel === "cero" ? 5 : nivel === "anos" ? 7 : 6, minutos <= 30 ? 4 : minutos <= 45 ? 5 : minutos <= 60 ? 6 : 7) - (minCardio && minutos <= 45 ? 1 : 0);
  const menosSeries = nivel === "cero" ? 1 : 0;
  // sin material no hay con qué hacer días de «tirón» o de «empuje»: siempre cuerpo completo, rotando A/B/C;
  // en casa con mancuernas, 5-6 días = torso/pierna + cuerpo completo
  let claves = REPARTO[dias].dias, nombreReparto = REPARTO[dias].nombre;
  if (lugar === "nada") { claves = Array.from({ length: dias }, (_, i) => ["fb_a", "fb_b", "fb_c"][i % 3]); nombreReparto = "Cuerpo completo sin material, " + dias + " días"; }
  else if (lugar === "casa" && dias >= 5) { claves = ["torso_a", "pierna_a", "torso_b", "pierna_b", "fb_a", "fb_b"].slice(0, dias); nombreReparto = "Torso / pierna + cuerpo completo en casa, " + dias + " días"; }
  const t = Date.now(), carpeta = { id: uid("c"), nombre: nombreReparto, orden: 0, cambio: t };
  const vistos = {};
  const rutinas = claves.map((clave, i) => {
    const [nombre0, huecos] = DIAS[clave];
    vistos[clave] = (vistos[clave] || 0) + 1;
    const nombre = vistos[clave] > 1 ? nombre0 + " (" + vistos[clave] + ")" : nombre0;
    const usados = new Set(), ejercicios = [];
    for (const [hueco, v] of huecos) {
      if (ejercicios.length >= Math.max(3, tope)) break;
      const id = elegir(hueco, v, lugar, prohibidos, usados);
      if (!id) continue;
      usados.add(id);
      const e = EJ[id], basico = BASICOS.has(hueco);
      const n = Math.max(2, (basico ? obj.series : Math.min(obj.series, 3)) - menosSeries);
      const rango = e.tipo === "tiempo" ? null : e.tipo === "corporal" ? [Math.max(6, (basico ? obj.basico : obj.resto)[0]), Math.max(12, (basico ? obj.basico : obj.resto)[1])] : (basico ? obj.basico : obj.resto);
      ejercicios.push({ id: uid("re"), ej: id, rango, descanso: basico ? obj.dBas : obj.dRes, nota: "",
        series: [...(basico && i === 0 && ejercicios.length === 0 && e.tipo === "peso" ? [{ t: "a", kg: null }] : []), ...Array.from({ length: n }, () => ({ t: "n", kg: null }))] });
    }
    if (minCardio) ejercicios.push({ id: uid("re"), ej: lugar === "nada" || lugar === "casa" ? "caminar" : "cinta_inclinada", rango: null, descanso: 0, nota: minCardio + " min a ritmo de poder hablar (zona 2). Si no tienes cinta: caminar rápido, bici o elíptica.", series: [{ t: "n", kg: null }] });
    const letra = String.fromCharCode(65 + i);
    return { id: uid("r"), nombre: letra + " · " + nombre, carpeta: carpeta.id, orden: i, nota: "", ejercicios, cambio: t };
  });
  const plan = {}; REPARTO[dias].semana.forEach((d, i) => { plan[d] = rutinas[i].id; });
  const resumen = [nombreReparto, obj.nombre + ": " + obj.series + " series de " + obj.basico.join("-") + " en los básicos, descanso " + String(Math.round(obj.dBas / 60 * 10) / 10).replace(".", ",") + " min",
    minCardio ? "+ " + minCardio + " min de cardio suave al final" : null, prohibidos.size && (c.lesiones || []).length ? "Sin los ejercicios que cargan " + (c.lesiones || []).join(", ") : null].filter(Boolean);
  return { carpetas: [carpeta], rutinas, plan, descansoDefecto: obj.dRes, modoFases: c.vuelve || nivel === "cero" ? "adaptacion" : "ninguna", resumen };
}

/** Pone la rutina generada en el estado de una persona nueva (lo que tuviera de antes queda borrado). */
export function aplicarCuestionario(est, c, base) {
  const t = Date.now();
  // (16-12) él: «habrá gente que no quiera que tú le pongas una rutina… que tenga su rutina hecha y se la hacen manualmente»
  const g = c.rutina === "propia" ? { rutinas: [], carpetas: [{ id: uid("c"), nombre: "Mis rutinas", orden: 0, cambio: t }], plan: {}, descansoDefecto: (OBJETIVOS[c.objetivo] || OBJETIVOS.musculo).dRes, modoFases: "ninguna" } : generarRutinas(c);
  const borrados = { ...(est.borrados || {}) };
  for (const x of [...(est.rutinas || []), ...(est.carpetas || [])]) borrados[x.id] = t;
  return { ...est, rutinas: g.rutinas, carpetas: g.carpetas, borrados,
    perfil: { ...(est.perfil || {}), sexo: c.sexo === "mujer" ? "mujer" : "hombre", altura: Number(c.altura) || null, edad: Number(c.edad) || (est.perfil || {}).edad || null, nacimiento: est.perfil && est.perfil.nacimiento || "", objetivo: (OBJETIVOS[c.objetivo] || OBJETIVOS.musculo).nombre, objetivoId: OBJETIVOS[c.objetivo] ? c.objetivo : "musculo", perderGrasa: !!c.perderGrasa, fisico: c.fisico || (est.perfil || {}).fisico || null, cambio: t },
    ajustes: { ...(est.ajustes || {}), inicio: base || diaISO(t), plan: g.plan, diasObjetivo: Number(c.dias) || 3, diasMinimo: Math.max(2, (Number(c.dias) || 3) - 1), descansoDefecto: g.descansoDefecto, modoFases: g.modoFases, cambio: t },
    medidas: c.peso ? [...(est.medidas || []), { id: uid("m"), fecha: (base || diaISO(t)), peso: Number(c.peso), cambio: t }] : (est.medidas || []) };
}
