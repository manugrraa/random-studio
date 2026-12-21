/* (13-12, 4.114.0) LOS VÍDEOS MONTADOS DE UN NEGOCIO, EN DRIVE, con su estado a la vista en todos los equipos y el móvil.
 * Él: «no sé qué vídeos están hechos y cuáles faltan por hacer… hay vídeos que ya están subidos, revisados, simplemente
 * montados y sin montar… para que yo me entere qué falta por hacer, qué está hecho, qué está subido y qué falta por subir».
 *
 * El camino de cada carpeta de montaje (cada una, un vídeo):  Sin montar → En cola → Montado (por revisar) → Revisado → Subido
 *  - Montado: el equipo que TIENE el vídeo lo sube a «RandomStudio/<negocio> - .Por revisar/<carpeta>/». Así se ve y se
 *    revisa desde el móvil o desde otro PC (antes solo existía en el disco del que montó).
 *  - «Revisado» (desde cualquier sitio, también el móvil): un PC lo MUEVE en Drive a la carpeta de los terminados que se
 *    eligió (est.salida, «AA Terminados»), en «<salida>/<carpeta>/». Eso es «Subido». No se vuelve a subir nada.
 *  - Si se retoca en el RandomEditor y se vuelve a exportar (mismo archivo, otro tamaño), se sube otra vez y sustituye a la
 *    copia de Drive (Drive guarda la anterior en su historial de versiones).
 *  - Lo que ya estaba en los terminados antes de la 4.114.0 (mismo archivo y mismo tamaño) se da por subido sin tocarlo.
 * En la nube, en cada carpeta: video { id, mini, carpeta, tam, mtime, archivo, en: "revisar"|"terminados", fecha, equipo },
 * revisado (fecha), subido (fecha). Lo hace la vuelta de la cola de cada PC (cola_reachit.js), cada minuto. */

/* (18-12, 4.156.0) PROGRAMADOR DE SUBIDAS. Él: «que no se suban automáticamente cuando lo haya revisado y que yo indique
 * el día y la hora que se tienen que subir desde el Random Studio al Drive… así, cuando lo suba, le digo "ya está subido",
 * como si lo acabase de editar ese día» (que el cliente no vea todos los vídeos de una sesión entregados de golpe).
 * «Revisado» ya NO pasa el vídeo a los terminados: espera a `subir_en` (ISO; «Subir ya» = ahora). Lo revisado antes de
 * esta versión sin hora sigue como antes (se sube). Lo mueve cualquier equipo encendido en su vuelta de la cola (cada
 * minuto): si a esa hora están todos apagados, se sube en cuanto se encienda uno. */
/* (18-12, 4.157.0) El 18-12 un equipo con el Studio viejo (sin programador) subió «Range Rover» a los 25 s de marcarlo:
 * las versiones de antes suben todo lo que tenga `revisado`. Ahora «Revisado» guarda `aprobado` y `revisado` se pone
 * SOLO cuando llega su hora (al subirlo), así ningún equipo sin actualizar se adelanta. */
const CORTE_PROGRAMADOR = Date.parse("2026-12-18T16:00:00Z");
export const revisadoYa = (c) => !!(c && (c.revisado || c.aprobado));
export function listoParaSubir(c) {
  if (!revisadoYa(c)) return false;
  if (c.subir_en) return Date.now() >= (Date.parse(c.subir_en) || 0);
  if (c.aprobado) return false;
  return (Date.parse(c.revisado) || 0) < CORTE_PROGRAMADOR;
}

/** El estado de una carpeta para enseñarlo: sin · error · cola · revisar · programado · subiendo · subido · publicado. */
export function pasoDe(c) {
  if (!c) return "sin";
  if (c.estado === "en cola" || c.estado === "montando") return "cola";
  if (c.estado === "error") return "error";
  if (c.estado !== "montado") return "sin";
  if (c.mdm_fase === "publicado") return "publicado";
  if (c.video && c.video.en === "terminados") return "subido";
  if (revisadoYa(c)) return listoParaSubir(c) ? "subiendo" : "programado";
  return "revisar";
}
export const PASOS = {
  sin: { n: "Sin montar", c: "var(--text-3)" },
  error: { n: "Con error", c: "var(--red)" },
  cola: { n: "En cola", c: "#60a5fa" },
  revisar: { n: "Por revisar", c: "#FB923C" },
  programado: { n: "Revisado · programado", c: "#A78BFA" },
  subiendo: { n: "Revisado · subiendo", c: "#FACC15" },
  subido: { n: "Subido a Drive", c: "#2DD4BF" },
  publicado: { n: "Publicado", c: "#22C55E" },
};

const nombreDe = (p) => String(p || "").split(/[\\/]/).pop();
const sinExt = (s) => String(s || "").replace(/\.(mp4|mov)$/i, "");
const limpio = (s) => String(s || "").replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim().replace(/[. ]+$/, "").slice(0, 100) || "Vídeo";
/** Los nombres (sin extensión) de los vídeos de las carpetas de montaje: la subida suelta de terminados no los toca. */
export const mp4sDe = (est) => new Set((est && est.carpetas || []).filter(c => c.resultado && c.resultado.mp4).map(c => sinExt(nombreDe(c.resultado.mp4))));

/* (21-12, 4.167.0) Él: «quizás debes descargarte los clips temporalmente y, cuando suba el vídeo exportado al Drive, que se
 * borren los clips de mi almacenamiento». Cuando ESTE equipo sube a Drive el vídeo de una carpeta (montado o retocado en el
 * RandomEditor), sus clips bajados de Drive se apuntan aquí y se borran del PC (de Drive, nunca) en cuanto el RandomEditor
 * esté cerrado (abierto, puede estar editándolo todavía). «Editar en el RandomEditor» los vuelve a bajar si hacen falta. */
const LIMPIAR = "rs_limpiar_clips";
const leerLimpiar = () => { try { return JSON.parse(localStorage.getItem(LIMPIAR) || "{}") || {}; } catch (e) { return {}; } };
const ponerLimpiar = (o) => { try { localStorage.setItem(LIMPIAR, JSON.stringify(o)); } catch (e) {} };
export function apuntarLimpieza(perfil, c) {
  if (!c || !(c.clips || []).length) return;
  const o = leerLimpiar(); o[perfil + ":" + c.id] = { perfil, id: c.id, nombre: c.nombre || "", clips: c.clips, desde: new Date().toISOString() }; ponerLimpiar(o);
}
/** Borra los clips bajados de las carpetas ya subidas de este negocio, si el RandomEditor no está abierto. */
export async function limpiarSubidos(perfil, anotar) {
  const fs = window.studioFS, o = leerLimpiar();
  const mias = Object.entries(o).filter(([, x]) => x && x.perfil === perfil);
  if (!mias.length || !fs || !fs.colaVistoBueno) return;
  try { if (fs.editorAbierto && await fs.editorAbierto()) return; } catch (e) { return; }
  for (const [k, x] of mias) {
    try {
      const r = await fs.colaVistoBueno(perfil, x.nombre, x.clips, "subido a Drive");
      if (r && r.n && anotar) anotar("montajes: «" + x.nombre + "» ya está en Drive: borrados del PC sus " + r.n + " clips bajados (" + r.mb + " MB)");
    } catch (e) { continue; }
    delete o[k];
  }
  ponerLimpiar(o);
}

const _buscado = {};        // carpeta → cuándo se buscó en los terminados (una vez cada 10 min por equipo, hasta encontrarla)
const _fases = {};          // negocio → { cuando, fases }
async function fasesMdm(n) {
  const x = _fases[n.id];
  if (x && Date.now() - x.cuando < 300000) return x.fases;
  let fases = null;
  try { fases = await (await import("./mdm/studio_puente")).fasesMdm(n.id); } catch (e) {}
  _fases[n.id] = { cuando: Date.now(), fases };
  return fases;
}

/**
 * Una vuelta para un negocio. ayudas: { yo, cambiarCarpeta(id, patch) → est, anotar(t), tokenFresco() }.
 * Devuelve el estado (puede haber cambiado).
 */
export async function sincronizarMontajes(n, token, est, ayudas) {
  const fs = window.studioFS;
  if (!fs || !fs.enPerfil || !est) return est;
  const { yo, cambiarCarpeta, anotar } = ayudas;
  const salida = est.salida && est.salida.tipo === "drive" && est.salida.id ? est.salida : null;
  const montadas = (est.carpetas || []).filter(c => c.estado === "montado" && c.resultado && c.resultado.mp4);
  await limpiarSubidos(n.id, anotar);
  if (!montadas.length) return est;

  // 1) lo que dice MDM Studio: revisado / subido / publicado allí cuenta aquí
  const fases = await fasesMdm(n);
  if (fases) for (const c of montadas) {
    const f = fases[c.id] && fases[c.id].fase;
    if (!f || f === c.mdm_fase) continue;
    const patch = { mdm_fase: f, mdm_video: fases[c.id].id || c.mdm_video || null };
    if (f === "revisado" && !revisadoYa(c)) patch.aprobado = new Date().toISOString();       // (4.157.0) se programa aquí
    if (["subido", "publicado"].includes(f) && !c.revisado) patch.revisado = new Date().toISOString();
    try { est = await cambiarCarpeta(c.id, patch); } catch (e) {}
  }

  let lista = null;
  try { const r = await fs.enPerfil(n.id, "terminados-lista"); lista = (r && r.lista) || []; } catch (e) { lista = []; }
  let subidas = 0;
  for (const c0 of montadas) {
    const c = (est.carpetas || []).find(x => x.id === c0.id) || c0;
    const archivo = nombreDe(c.resultado.mp4), base = sinExt(archivo), carpetaNombre = limpio(c.nombre || base);
    // el suyo: el mismo archivo que dejó el montaje o, en otro equipo, uno que se llama igual y se exportó DESPUÉS del
    // montaje (retocado aquí). Uno viejo con el mismo nombre es OTRO vídeo («Black Friday» del 29-11 ≠ «Coches Black Friday»)
    const montadoEn = Date.parse((c.cola && c.cola.terminado) || 0) || 0;
    const candidatos = lista.filter(t => t.nombre === base && (t.video === c.resultado.mp4 || (montadoEn && t.fecha > montadoEn)));
    const local = candidatos.find(t => t.video === c.resultado.mp4) || candidatos.sort((a, b) => b.fecha - a.fecha)[0] || null;
    const v = c.video || null;
    const final = salida ? [{ id: salida.id }, carpetaNombre] : null;
    try {
      // a) ¿ya estaba en los terminados? (subido antes de la 4.114.0, a mano o por la subida suelta) → subido, sin tocar nada.
      // Cualquier equipo lo mira, tenga o no el vídeo: mismo tamaño que el de aquí, o subido después de su montaje.
      if (!v && salida && Date.now() - (_buscado[c.id] || 0) > 600000) {
        _buscado[c.id] = Date.now();
        const b = await fs.enPerfil(n.id, "montajes-drive", "buscar", (await ayudas.tokenFresco()) || token,
          { destino: salida.id, nombres: [c.nombre, base, c.titulo].filter(Boolean), archivo, tam: local ? local.tam : null, desde: montadoEn });
        if (b && b.video) {
          const ahora = new Date().toISOString(), bv = b.video;
          est = await cambiarCarpeta(c.id, { video: { id: bv.id, mini: bv.mini, carpeta: bv.carpeta, tam: bv.tam, mtime: Date.parse(bv.modificado || 0) || Date.now(), archivo, en: "terminados", fecha: ahora, equipo: yo },
            revisado: c.revisado || ahora, subido: c.subido || ahora });
          anotar("montajes: «" + c.nombre + "» ya estaba en Drive › " + salida.nombre);
          if (c.mdm_fase !== "publicado") await alSubir(n, c, salida, true);
          continue;
        }
      }
      // b) hay que subir: no estaba, o este equipo tiene una versión más nueva (retocada en el RandomEditor)
      const nuevo = local && (!v || (Number(v.tam) !== Number(local.tam) && local.fecha > (Number(v.mtime) || 0)));
      if (nuevo) {
        if (subidas >= 2) continue;                    // (como mucho 2 por vuelta: la cola no se queda esperando)
        const aFinal = !!(final && listoParaSubir(c));
        // (en los terminados, a SU carpeta de siempre: la que se encontró ya subida puede llamarse como el vídeo, no como la carpeta)
        const partes = aFinal ? (v && v.en === "terminados" && v.carpeta ? [{ id: v.carpeta }] : final) : ["RandomStudio", n.nombre + " - .Por revisar", carpetaNombre];
        const tk = (await ayudas.tokenFresco()) || token;
        const x = await fs.enPerfil(n.id, "montajes-drive", "subir", tk, { video: local.id, partes, anterior: v });
        if (!x || x.error) { anotar("montajes: no se pudo subir «" + c.nombre + "» a Drive: " + ((x && x.error) || "error")); continue; }
        subidas++;
        const ahora = new Date().toISOString();
        est = await cambiarCarpeta(c.id, { video: { id: x.id, mini: x.mini, carpeta: x.carpeta, tam: x.tam, mtime: x.mtime, archivo: x.archivo, en: aFinal ? "terminados" : "revisar", fecha: ahora, equipo: yo },
          ...(aFinal ? { subido: ahora, revisado: c.revisado || ahora } : {}) });
        anotar("montajes: «" + c.nombre + "» subido a Drive" + (aFinal ? " › " + salida.nombre : " (por revisar)"));
        apuntarLimpieza(n.id, c);
        if (aFinal) await alSubir(n, c, salida);
        continue;
      }
      // c) revisado y aún en «Por revisar»: se mueve a los terminados (cualquier equipo; no hace falta tener el vídeo)
      if (v && v.en === "revisar" && final && listoParaSubir(c)) {
        const x = await fs.enPerfil(n.id, "montajes-drive", "mover", (await ayudas.tokenFresco()) || token, { de: v, partes: final });
        if (!x || x.error) { anotar("montajes: no se pudo pasar «" + c.nombre + "» a los terminados: " + ((x && x.error) || "error")); continue; }
        const ahora = new Date().toISOString();
        est = await cambiarCarpeta(c.id, { video: { ...v, carpeta: x.carpeta, en: "terminados", fecha: ahora }, subido: ahora, revisado: c.revisado || ahora });
        anotar("montajes: «" + c.nombre + "» revisado → Drive › " + salida.nombre);
        await alSubir(n, c, salida);
      }
    } catch (e) { anotar("montajes: «" + c.nombre + "»: " + (e.message || e)); }
  }
  return est;
}

async function alSubir(n, c, salida, callado) {
  try { await (await import("./mdm/studio_puente")).marcarMdm(n.id, c, "subido"); } catch (e) {}
  if (callado) return;       // (lo que ya estaba subido: sin aviso al móvil)
  try { const { avisar } = await import("./avisos"); avisar("Subido a Drive · " + n.nombre, "«" + c.nombre + "» está en «" + salida.nombre + "»", "montaje-subido" + c.id); } catch (e) {}
}
