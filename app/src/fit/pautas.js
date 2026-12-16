/* RandomFit (16-12): las pautas según el OBJETIVO de cada uno y las ALTERNATIVAS de un ejercicio. Sin React: se prueba con node.
 * Él: «dependiendo de tu objetivo, tiene que ser un tiempo de descanso u otro… no sé si estoy descansando lo que tengo que
 * descansar entre series»; «no puedo hacerla porque no está la máquina: un botón… otra opción lo más parecida a esa».
 *
 *   objetivoDe(est)            -> { id, nombre, perderGrasa, fisico, o }   (o = la fila de OBJETIVOS)
 *   pautaDe(est, ejId)         -> { rango, descanso, series, basico }      (lo que toca a ese ejercicio con ese objetivo)
 *   ajustarRutina(est, rutina) -> { rutina, cambios: [{ ej, nombre, antes, despues }] }
 *   alternativas(est, ejId, n) -> [{ id, nombre, parecido (0-100), por }]
 *   consejoObjetivo(est)       -> líneas de texto para explicar la pauta */
import { EJ, EJERCICIOS, MUSCULOS } from "./ejercicios.js";
import { OBJETIVOS, esBasico } from "./generador.js";

const ejercicioDe = (est, id) => EJ[id] || ((est && est.propios) || []).find(p => p.id === id) || { id, nombre: id, m: "", s: [], tipo: "peso" };

export function objetivoDe(est) {
  const p = (est && est.perfil) || {};
  let id = p.objetivoId;
  if (!OBJETIVOS[id]) id = (Object.entries(OBJETIVOS).find(([, o]) => o.nombre === p.objetivo) || [])[0] || "musculo";
  return { id, nombre: OBJETIVOS[id].nombre, perderGrasa: !!p.perderGrasa, fisico: p.fisico || null, o: OBJETIVOS[id] };
}

/** Un ejercicio propio (sin ficha) cuenta como básico si mueve varios músculos grandes. */
function basicoDe(e) {
  if (EJ[e.id]) return esBasico(e.id);
  const grandes = ["pecho", "dorsal", "espalda_media", "cuadriceps", "isquios", "gluteo"];
  return e.tipo === "peso" && grandes.includes(e.m) && (e.s || []).length >= 2;
}

export function pautaDe(est, ejId) {
  const e = ejercicioDe(est, ejId), { o } = objetivoDe(est), basico = basicoDe(e);
  if (e.tipo === "cardio") return { rango: null, descanso: 0, series: 1, basico: false };
  if (e.tipo === "tiempo") return { rango: null, descanso: Math.min(90, o.dRes), series: 3, basico: false };
  const r = basico ? o.basico : o.resto;
  const rango = e.tipo === "corporal" ? [Math.max(6, r[0]), Math.max(12, r[1])] : [...r];
  return { rango, descanso: basico ? o.dBas : o.dRes, series: basico ? o.series : Math.min(o.series, 3), basico };
}

/** La rutina con las reps y el descanso de su objetivo. Las series que tiene se respetan (son suyas). */
export function ajustarRutina(est, rutina) {
  const cambios = [];
  const ejercicios = (rutina.ejercicios || []).map(x => {
    const e = ejercicioDe(est, x.ej);
    if (e.tipo === "cardio") return x;
    const p = pautaDe(est, x.ej);
    const antes = { rango: x.rango || null, descanso: x.descanso == null ? null : x.descanso };
    const despues = { rango: p.rango, descanso: p.descanso };
    if (JSON.stringify(antes.rango) === JSON.stringify(despues.rango) && antes.descanso === despues.descanso) return x;
    cambios.push({ ej: x.ej, nombre: e.nombre, antes, despues, basico: p.basico });
    return { ...x, rango: p.rango, descanso: p.descanso };
  });
  return { rutina: { ...rutina, ejercicios, cambio: Date.now() }, cambios };
}

const mmss = (s) => s >= 60 ? (Math.floor(s / 60) + (s % 60 ? ":" + String(s % 60).padStart(2, "0") : "") + " min") : s + " s";

export function consejoObjetivo(est) {
  const { id, o, perderGrasa } = objetivoDe(est);
  const l = [
    "Básicos (press, jalón, remo, prensa…): " + o.series + " series de " + o.basico.join("-") + " reps, descanso " + mmss(o.dBas) + ".",
    "El resto: " + Math.min(o.series, 3) + " series de " + o.resto.join("-") + " reps, descanso " + mmss(o.dRes) + ".",
  ];
  if (id === "fuerza_musculo" || id === "fuerza") l.push("Sube el peso cuando llegues al tope del rango en todas las series. Deja 1-2 reps en la recámara; la última serie puede ir al límite, pero si la técnica se rompe, esa rep no cuenta.");
  else if (id === "musculo") l.push("Acércate al fallo (1-2 reps en la recámara) y sube el peso cuando completes el rango en todas las series.");
  if (perderGrasa || o.cardio) l.push("Para perder grasa manda la comida (un poco por debajo de lo que gastas y proteína alta); el cardio suave al final ayuda.");
  return l;
}

// ----------------------------------------------------------------- alternativas
// el mismo movimiento (lo que de verdad sustituye a un ejercicio cuando falta su máquina): pesa más que los músculos
const FAMILIAS = [
  ["aperturas_maq", "cruces_polea_bajo", "cruces_polea_alta", "aperturas_mancuernas"],
  ["press_pecho_maq", "press_isolateral", "press_inclinado_maq", "press_inclinado_guiada", "press_banca", "press_mancuernas", "press_inclinado_mancuernas", "flexiones"],
  ["jalon_prono", "jalon_neutro", "dominada_asistida", "dominada"],
  ["remo_sentado", "remo_iso", "remo_pecho_apoyado", "remo_mancuerna"],
  ["elev_lat_maq", "elev_lat_polea", "elev_lat_mancuerna"],
  ["press_militar_maq", "press_hombro_mancuernas"],
  ["pajaros_maq", "pajaros_polea", "pajaros_mancuerna", "face_pull"],
  ["curl_predicador_maq", "curl_bayesiano", "curl_polea_una", "curl_martillo_polea", "curl_inclinado", "curl_mancuerna"],
  ["pushdown", "ext_triceps_una", "ext_triceps_cabeza", "ext_triceps_mancuerna"],
  ["triceps_sentado", "fondos"],
  ["prensa", "hack", "sentadilla_goblet", "sentadilla", "zancadas"],
  ["curl_femoral_sentado", "curl_femoral_tumbado"],
  ["peso_muerto_rumano_mancuernas", "hiperextension"],
  ["hip_thrust_maq", "puente_gluteo"],
  ["gemelo_maq", "gemelo_sentado", "gemelo_prensa", "elevacion_talones"],
  ["rodillas_colgado", "piernas_colgado"],
];
const familia = {}; FAMILIAS.forEach((f, i) => f.forEach(id => { familia[id] = i; }));
const PESO_P = 1, PESO_S = 0.4;
function vector(e) {
  const v = {};
  if (e.z) { for (const k of e.z.p || []) v["z:" + k] = PESO_P; for (const k of e.z.s || []) v["z:" + k] = (v["z:" + k] || 0) + PESO_S; }
  else { if (e.m) v["m:" + e.m] = PESO_P; for (const k of e.s || []) v["m:" + k] = PESO_S; }
  return v;
}
// los ejercicios sin cabezas (los propios) se comparan por músculo: se pasan las cabezas a su músculo
function aMusculos(e) {
  const v = {};
  if (e.m) v["m:" + e.m] = PESO_P;
  for (const k of e.s || []) v["m:" + k] = (v["m:" + k] || 0) + PESO_S;
  return v;
}
function coseno(a, b) {
  let p = 0, na = 0, nb = 0;
  for (const k in a) { na += a[k] * a[k]; if (b[k]) p += a[k] * b[k]; }
  for (const k in b) nb += b[k] * b[k];
  return na && nb ? p / Math.sqrt(na * nb) : 0;
}

export function alternativas(est, ejId, n = 6) {
  const e = ejercicioDe(est, ejId);
  const todos = [...EJERCICIOS, ...((est && est.propios) || []).filter(p => !p.borrado)];
  const conCabezas = !!e.z;
  const out = [];
  for (const x of todos) {
    if (x.id === e.id) continue;
    if ((x.tipo === "cardio") !== (e.tipo === "cardio")) continue;
    let s = conCabezas && x.z ? coseno(vector(e), vector(x)) : coseno(aMusculos(e), aMusculos(x));
    if (x.m === e.m) s += 0.12;
    if ((x.tipo === "tiempo") !== (e.tipo === "tiempo")) s -= 0.3;
    if (basicoDe(x) === basicoDe(e)) s += 0.05;
    const mismaFamilia = familia[x.id] != null && familia[x.id] === familia[e.id];
    if (mismaFamilia) s += 0.25;
    if (s < 0.35) continue;
    const mismo = x.m === e.m;
    out.push({ id: x.id, nombre: x.nombre, eq: x.eq, parecido: Math.max(1, Math.min(99, Math.round(Math.min(1, s / 1.42) * 100))),
      por: mismaFamilia ? "El mismo movimiento" : mismo ? "Trabaja lo mismo: " + (MUSCULOS[x.m] || x.m).toLowerCase() : "Parecido: " + (MUSCULOS[x.m] || x.m).toLowerCase() });
  }
  return out.sort((a, b) => b.parecido - a.parecido).slice(0, n);
}
