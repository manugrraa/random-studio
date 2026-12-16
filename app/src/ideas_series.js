/* (16-12-2026, 4.143.0) SERIES DE IDEAS Y VÍDEOS DETECTADOS (RDeRandom › Ideas; desde la 4.144.0 en TODOS los perfiles,
 * con las ideas de ideas_fuente.js).
 * Él: «dar la opción de añadir una idea que sea una serie… Desbloqueando las Rankeds… dentro de la serie se puedan crear
 * esas ideas, desbloqueando las ranked 1, 2, 3, 4. Y que luego, cuando se graben los vídeos, que yo les pondré el mismo
 * nombre, automáticamente detectará la idea… que salga un puntito rojo de vídeo detectado: ¿es este vídeo el de esta
 * idea? Si es, se va al calendario, la idea se quita y queda solo el vídeo. Si no, la idea sigue y el vídeo va solo al
 * calendario. Y con las series cuidado: si acepto un vídeo, la serie no se tiene que borrar».
 *
 * Las ideas viven en MDM (mdm_ideas). Sin tocar el servidor, la serie va en sus «etiquetas»:
 *   - la serie: ["serie", "ultimo:N"] y estado «archivada» (así el planificador de MDM no la usa como idea de un vídeo);
 *   - cada capítulo: ["serie:<id de la serie>", "cap:N"], estado «aprobada», título «<serie> N»;
 *   - una idea ya grabada: + "hecha" (y studio_video = la tarjeta del vídeo montado). Se queda en «En el calendario»
 *     en vez de borrarse, para que la serie sepa qué capítulos llevas y siga numerando.
 * En el vídeo del calendario: ideaId = la idea que es; ideasNo = las ideas a las que dijo «No» (no se vuelven a preguntar).
 * Los vídeos que se miran son los montados (terminados_calendario.js: archivoLocal / terminado). */

export const esSerie = (i) => !!i && (i.etiquetas || []).includes("serie");
export const serieDe = (i) => { const e = ((i && i.etiquetas) || []).find((x) => x.startsWith("serie:")); return e ? e.slice(6) : null; };
export const capDe = (i) => { const e = ((i && i.etiquetas) || []).find((x) => /^cap:\d+$/.test(x)); return e ? Number(e.slice(4)) : null; };
export const hecha = (i) => !!i && (i.etiquetas || []).includes("hecha");
export const ultimoDe = (s) => { const e = ((s && s.etiquetas) || []).find((x) => /^ultimo:\d+$/.test(x)); return e ? Number(e.slice(7)) : 0; };
export const conEtiqueta = (i, quitar, poner) => [...((i && i.etiquetas) || []).filter((e) => !quitar(e)), ...(poner ? [poner] : [])];

/** Los capítulos de una serie, por número. */
export const capitulosDe = (s, ideas) => (ideas || []).filter((i) => serieDe(i) === s.id).sort((a, b) => (capDe(a) || 0) - (capDe(b) || 0));
/** El número del capítulo siguiente (el mayor que haya existido + 1, aunque se haya borrado alguno). */
export const siguienteCap = (s, ideas) => Math.max(ultimoDe(s), ...capitulosDe(s, ideas).map((c) => capDe(c) || 0), 0) + 1;

const VACIAS = new Set(["el", "la", "los", "las", "lo", "de", "del", "en", "y", "a", "al", "un", "una", "con", "por", "para", "mi", "me", "que", "e", "o", "the", "of"]);
export const normalizar = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const numeros = (s) => (normalizar(s).match(/\d+/g) || []).map(Number).join(",");
const palabras = (s) => normalizar(s).split(" ").filter((w) => w && !/^\d+$/.test(w) && !VACIAS.has(w)).map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w));

/** Lo que se parecen dos títulos (0-1). Los números tienen que ser los mismos: «Rankeds 1» nunca es «Rankeds 2». */
export function parecido(a, b) {
  const na = normalizar(a), nb = normalizar(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  if (numeros(a) !== numeros(b)) return 0;
  const A = new Set(palabras(a)), B = new Set(palabras(b));
  if (!A.size || !B.size) return 0;
  let c = 0; A.forEach((w) => { if (B.has(w)) c++; });
  return c / Math.max(A.size, B.size);
}
/** Los nombres de un vídeo montado: el de su archivo (sin «RDeRandom - ») y el de la tarjeta (puede ser el de YouTube). */
const nombresDe = (v) => {
  const ns = [v.terminado ? String(v.terminado).replace(/\|\d+$/, "") : null, v.title].filter(Boolean);
  // y sin el «Perfil - » del principio, si se quedó puesto (el RandomEditor exporta «RDeRandom - Título»)
  return [...ns, ...ns.map((n) => n.replace(/^[^-]{2,40}?\s+-\s+/, "")).filter((n) => !ns.includes(n))];
};
export const parecidoVideo = (idea, v) => Math.max(0, ...nombresDe(v).map((n) => parecido(idea.titulo, n)));

/** ¿Este vídeo del calendario se puede proponer como el de una idea? */
export const esMontado = (v) => !!v && (v.archivoLocal || v.terminado) && v.status !== "idea" && !v.ideaId;
/** Las ideas que esperan su vídeo: aceptadas, sin grabar, y que no son una serie. */
export const esperaVideo = (i) => !!i && i.estado === "aprobada" && !esSerie(i) && !hecha(i);

export const UMBRAL = 0.75;
/** Las parejas idea ↔ vídeo montado detectadas (cada vídeo y cada idea, una vez; primero las más parecidas). */
export function detectar(ideas, videos) {
  const ids = (ideas || []).filter(esperaVideo);
  const vs = (videos || []).filter(esMontado);
  const parejas = [];
  for (const i of ids) {
    const creada = Date.parse(i.creado || 0) || 0;
    for (const v of vs) {
      if ((v.ideasNo || []).includes(i.id)) continue;
      if (creada && (v.createdAt || 0) && v.createdAt < creada - 86400000) continue;   // un vídeo de antes de la idea, no
      const p = parecidoVideo(i, v);
      if (p >= UMBRAL) parejas.push({ idea: i, video: v, p });
    }
  }
  parejas.sort((a, b) => b.p - a.p || (b.video.createdAt || 0) - (a.video.createdAt || 0));
  const usadasI = new Set(), usadosV = new Set(), r = [];
  for (const x of parejas) {
    if (usadasI.has(x.idea.id) || usadosV.has(x.video.id)) continue;
    usadasI.add(x.idea.id); usadosV.add(x.video.id); r.push(x);
  }
  return r;
}
/** Para «Buscar vídeo»: los montados que puede ser (también uno al que dijo «No»: buscarlo a mano manda), los más
 * parecidos y los más nuevos primero. */
export function candidatos(idea, videos, max = 20) {
  return (videos || []).filter(esMontado)
    .map((v) => ({ video: v, p: parecidoVideo(idea, v) }))
    .sort((a, b) => b.p - a.p || (b.video.createdAt || 0) - (a.video.createdAt || 0)).slice(0, max);
}

/* Las ideas, guardadas en este equipo (lo justo para el puntito rojo de «Ideas» en la barra sin pedirlas al servidor). */
// (4.144.0) una por perfil (la de RDeRandom conserva su nombre de antes)
const K_CACHE = (perfil) => !perfil || perfil === "rderandom" ? "rds_ideas_rdr_cache" : "rds_ideas_cache_" + perfil;
export function guardarCache(ideas, perfil) {
  try {
    localStorage.setItem(K_CACHE(perfil), JSON.stringify((ideas || []).filter(esperaVideo).map((i) => ({ id: i.id, titulo: i.titulo, estado: i.estado, etiquetas: i.etiquetas || [], creado: i.creado || null }))));
    window.dispatchEvent(new Event("rds-ideas-cache"));
  } catch (e) {}
}
export function leerCache(perfil) { try { return JSON.parse(localStorage.getItem(K_CACHE(perfil)) || "[]") || []; } catch (e) { return []; } }
