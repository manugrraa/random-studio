/* RandomFood (8-12-2026): cómo se puntúa una comida. Lo mismo que el servidor (rderandom-backend/api/food.js › CRITERIOS).
 * Él eligió: cada criterio de 0 a 10 con deslizador (de medio en medio); la nota es la media ponderada, con un decimal.
 * Sabor pesa el triple: en los concursos de cocina es lo que más cuenta (en el Bocuse d'Or, la mitad de los puntos). */

export const CRITERIOS = [
  { id: "sabor", nombre: "Sabor", peso: 3, ayuda: "Lo que más cuenta: ¿está bueno?" },
  { id: "textura", nombre: "Textura", peso: 1.5, ayuda: "Crujiente, jugoso, cremoso… como tiene que ser" },
  { id: "punto", nombre: "Punto", peso: 1.5, ayuda: "Cocción y temperatura: ni pasado ni crudo, ni frío" },
  { id: "presentacion", nombre: "Presentación", peso: 1, ayuda: "Cómo entra por los ojos" },
  { id: "cantidad", nombre: "Cantidad", peso: 1, ayuda: "¿Te has quedado con hambre o te ha sobrado?" },
  { id: "precio", nombre: "Calidad-precio", peso: 1.5, tipos: ["bar", "calle", "super"], ayuda: "¿Vale lo que cuesta?" },
];
export const TIPOS = [
  { id: "casa", nombre: "Casa", largo: "Hecha en casa" },
  { id: "bar", nombre: "Bar o restaurante", corto: "Bar", largo: "Bar o restaurante" },
  { id: "calle", nombre: "Calle", largo: "Calle o para llevar" },
  // (Food 0.15.0) Él: «te la has comido en casa, pero la has comprado en un supermercado, como Mercadona… podrás
  // seleccionar el supermercado de donde la hayas comprado». El sitio es el súper (la cadena o la tienda concreta).
  { id: "super", nombre: "Supermercado", corto: "Súper", largo: "Comprada en el súper" },
];
/** Las cadenas de súper más comunes en España: un toque y listo (si no está, se escribe o se busca). */
export const SUPERS = ["Mercadona", "Dia", "Deza", "El Jamón", "Lidl", "Carrefour", "Aldi", "Alcampo", "Covirán", "Eroski", "Consum", "El Corte Inglés", "Ahorramás", "Spar"];
export const tipoDe = (id) => TIPOS.find(t => t.id === id) || TIPOS[0];
export const criteriosDe = (tipo) => CRITERIOS.filter(c => !c.tipos || c.tipos.includes(tipo));
export const REPETIR = [
  { id: "si", nombre: "Sí o sí", color: "#22C55E" },
  { id: "quiza", nombre: "Quizá", color: "#FBBF24" },
  { id: "no", nombre: "Nunca más", color: "#F87171" },
];
export const repetirDe = (id) => REPETIR.find(r => r.id === id) || null;
export const ETIQUETAS = ["pizza", "hamburguesa", "pasta", "arroz", "carne", "pescado", "marisco", "sushi", "asiática", "mexicana",
  "tapas", "bocadillo", "ensalada", "verdura", "huevos", "desayuno", "postre", "dulce", "casera", "rápida"];

/** (4.80.0) Una etiqueta limpia: sin «#», sin espacios, en minúsculas, hasta 24 letras. */
// (Food 0.19.0) igual que el servidor: las letras «bonitas» de los convertidores (𝕻𝖆𝖊𝖑𝖑𝖆) pasan a normales y solo quedan
// letras, números y «_»; se corta sin partir una letra en dos.
export const limpiaEtiqueta = (t) => [...String(t || "").replace(/^#+/, "").normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}_]/gu, "")].slice(0, 24).join("");
/** Los #hashtags escritos en un texto (para sumarlos a las etiquetas y para pintarlos como enlace). */
export const HASHTAG = /#([\p{L}\p{M}\p{N}_]{1,24})/gu;
export const hashtagsDe = (texto) => [...String(texto || "").matchAll(HASHTAG)].map(m => limpiaEtiqueta(m[1]));
export const MAX_ETIQUETAS = 10;

export function notaDe(criterios, tipo) {
  let s = 0, p = 0;
  for (const c of criteriosDe(tipo)) {
    const v = Number(criterios && criterios[c.id]);
    if (!isFinite(v)) continue;
    s += Math.max(0, Math.min(10, v)) * c.peso; p += c.peso;
  }
  return p ? Math.round((s / p) * 10) / 10 : null;
}
export const criteriosIniciales = (tipo) => Object.fromEntries(criteriosDe(tipo).map(c => [c.id, 7]));

/** El color de una nota: rojo < 5, naranja < 7, verde < 8,5, verde intenso < 9 y DORADO (TOP) desde 9. */
export function colorNota(n) {
  if (n == null) return "#8E8E96";   // (Food 0.19.0) contraste 4,5:1 (antes #71717A daba 4:1)
  if (n >= 9) return "#FACC15";
  if (n >= 8.5) return "#22C55E";
  if (n >= 7) return "#4ADE80";
  if (n >= 5) return "#FB923C";
  return "#F87171";
}
export const esTop = (n) => n != null && n >= 9;
export const fmtNota = (n) => n == null ? "—" : (Math.round(n * 10) / 10).toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Una frase para la nota (va debajo del número grande). */
export function fraseNota(n) {
  if (n == null) return "";
  if (n >= 9.5) return "De otro planeta";
  if (n >= 9) return "Top";
  if (n >= 8) return "Muy buena";
  if (n >= 7) return "Buena";
  if (n >= 6) return "Bien sin más";
  if (n >= 5) return "Justita";
  if (n >= 3) return "Floja";
  return "Para olvidar";
}
/** ¿No estáis de acuerdo? (dos notas a 3 puntos o más) */
export function desacuerdo(notas) {
  const v = (notas || []).map(n => Number(n.nota)).filter(isFinite);
  return v.length >= 2 && Math.max(...v) - Math.min(...v) >= 3;
}

/* (10-12, 4.76.0) PLATO COMBINADO: lo mismo que el servidor (food.js › partesLimpias, notaFila, mediasPartes).
 * Una comida con `partes` = [{ id, titulo, foto }] (2 o más); fotos[0] es la portada. Cada nota guarda la de cada parte
 * en criterios.partes[id]; el servidor manda en cada nota `partes` = { idParte: nota } y en la comida `partes_media`. */
export const partesDe = (c) => (c && Array.isArray(c.partes) && c.partes.length >= 2 ? c.partes : null);
const mediaDe = (v) => (v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length * 10) / 10 : null);
export function notasPartes(criterios, tipo, partes) {
  const o = {}, cp = (criterios && criterios.partes) || {};
  for (const p of partes) { const n = notaDe(cp[p.id], tipo); if (n != null) o[p.id] = n; }
  return o;
}
export function notaFila(criterios, tipo, partes) {
  return partes ? mediaDe(Object.values(notasPartes(criterios, tipo, partes))) : notaDe(criterios, tipo);
}
export function mediasPartes(ns, tipo, partes) {
  const o = {};
  for (const p of partes) o[p.id] = mediaDe(ns.map(n => notaDe(((n.criterios && n.criterios.partes) || {})[p.id], tipo)).filter(x => x != null));
  return o;
}
/** Lo que se ve al pasar las fotos: la portada y, en un combinado, la foto de cada comida (puede repetir la portada). */
export function fotosVista(c) {
  const fs = (c && c.fotos) || [], p = partesDe(c);
  if (!p) return fs.map(f => ({ foto: f, parte: null }));
  return [{ foto: fs[0], parte: null }, ...p.map(x => ({ foto: fs.find(f => f.id === x.foto) || fs[0], parte: x }))];
}
/** El nombre por defecto de un combinado (él: «de predeterminado… plato combinado, aunque podrás cambiarlo»). */
export const TITULO_COMBINADO = "Plato combinado";

/** (Food 0.16.0) «12 miembros · 340 seguidores» de un grupo (seguidores = null en los privados, que no se siguen). */
export const cuantos = (m, s) => m + (m === 1 ? " miembro" : " miembros") + (s == null ? "" : " · " + s + (s === 1 ? " seguidor" : " seguidores"));
