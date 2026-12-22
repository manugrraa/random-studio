/* (22-12-2026, 4.182.0) POR DÓNDE VA CADA HISTORIA, SIN QUE SE EQUIVOQUE.
 * Manu: «quiero que no se buguee el progreso de las historias, mejora la inteligencia que lleva el progreso». Historias publicadas hacía
 * mes y medio salían en «4/6»: solo se miraba si el vídeo seguía en la carpeta de entregas de ESE equipo, y al limpiar los vídeos
 * viejos dejaban de estar acabadas (y un equipo disponible podía ponerse a rehacerlas).
 *
 * Ahora una historia está ACABADA si lo dice cualquiera de estas pruebas, y una vez visto se apunta en su estudio.json («entregada») y
 * ya no se olvida, se borre lo que se borre:
 *   entrega   su Short está en las entregas (y es suyo: no de otra historia vieja con el mismo título)
 *   drive     su Short está subido a Drive
 *   lista     sale en la lista compartida de Terminadas (todos los equipos), publicada o no
 *   cadena    la cadena la entregó y su vídeo final sigue en su carpeta
 *   chat      es de antes del Studio (sin «creado») y tiene su vídeo final
 * Funciones puras: las usa historias.cjs y las comprueba tools/pruebas_historias/progreso.cjs. */

/** Igual que se escribe el nombre del Short, sin fijarse en signos, tildes ni emojis. */
const normal = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** La lista compartida de Terminadas, en corto: { ids: {id: cuándo}, nombres: {nombre sin historia: 1} } */
function indice(filas) {
  const ids = {}, nombres = {};
  for (const f of filas || []) {
    if (!f) continue;
    if (f.historia_id) ids[f.historia_id] = Math.max(ids[f.historia_id] || 1, Date.parse(f.fecha || "") || 1);
    else if (normal(f.nombre)) nombres[normal(f.nombre)] = 1;   // (sin saber de qué historia es, vale el nombre)
  }
  return { ids, nombres };
}

/** ¿Está acabada? La prueba («entrega», «drive», «lista», «cadena», «chat», «apuntado») o "". p: lo que se ve en su carpeta:
 *  { id, titulo, creado, apuntada, entregaMs, drive, finalMs, cadenaEntrego }  · conocidas: indice() */
function acabada(p, conocidas) {
  if (p.apuntada) return "apuntado";
  if (p.drive) return "drive";
  const creado = Date.parse(p.creado || "") || 0;
  // (un minuto de margen: el reloj de otro equipo) un vídeo anterior a que existiera la historia es de otra con el mismo título
  if (p.entregaMs && (!creado || p.entregaMs >= creado - 60000)) return "entrega";
  const c = conocidas || { ids: {}, nombres: {} };
  if (c.ids[p.id] && (!creado || c.ids[p.id] === 1 || c.ids[p.id] >= creado - 60000)) return "lista";
  if (!creado && p.titulo && c.nombres[normal(p.titulo)]) return "lista";
  if (p.finalMs && p.cadenaEntrego) return "cadena";
  if (p.finalMs && !creado) return "chat";
  return "";
}

/** Lo que se enseña de una que sigue en marcha: { hechas, total, siguiente, falta }. «falta» = hay algo posterior hecho y esto no
 *  (se dice con su nombre, en vez de dejar una barra que no se entiende). */
function avance(etapas) {
  const l = etapas || [], total = l.length || 1;
  const hechas = l.filter((e) => e.estado === "hecho").length, i = l.findIndex((e) => e.estado !== "hecho");
  const siguiente = i < 0 ? null : l[i].id;
  return { hechas, total, siguiente, falta: i >= 0 && l.slice(i + 1).some((e) => e.estado === "hecho") ? siguiente : null };
}

module.exports = { normal, indice, acabada, avance };
