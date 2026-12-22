/* (1-12) LAS IDEAS EN LA NUBE (copia <MAIN>-<perfil>-ideas: { ideas, virales, guardado }).
 *  - En el ESCRITORIO se juntan las del disco con las de la nube (gana el «cambio» más nuevo de cada una). Antes solo pasaba
 *    con la pestaña Ideas abierta; ahora también de fondo cada 2 min (solo se pregunta la fecha de la nube; se baja y se sube
 *    únicamente si algo cambió), para que el móvil vea las ideas nuevas aunque nadie abra Ideas en el PC.
 *  - En el MÓVIL (sin disco) se lee esa copia y los cambios (estado de una idea, descartar un viral…) se escriben en ella con
 *    la hora de ahora: el PC los recoge en su siguiente vuelta. */
import { cloudFecha, cloudLoad, cloudSave, getSyncCode, MAIN_SYNC_CODE } from "./datos";

const SF = () => window.studioFS;
/* (22-12) las ideas son del perfil RandomHistorias, esté abierto el que esté: antes, con otro perfil abierto no se juntaban nunca (los
 * virales del lunes 21 no llegaron a la nube ni al móvil porque el PC tenía abierto otro perfil). */
const enHistorias = () => /-randomhistorias$/.test(getSyncCode());
const codigoBase = () => String(getSyncCode()).startsWith(MAIN_SYNC_CODE) ? MAIN_SYNC_CODE + "-randomhistorias" : getSyncCode();
export const codigoIdeas = () => codigoBase() + "-ideas";
const firma = (l) => JSON.stringify((l || []).map(i => [i.id, Number(i.cambio) || 0, i.estado]).sort());
const avisar = () => { try { window.dispatchEvent(new Event("rs-ideas")); } catch (e) {} };

let nubeFecha = 0, firmaLocal = "", corriendo = null;
/** Escritorio: junta disco y nube. forzar = bajar aunque la fecha de la nube no haya cambiado. */
export function sincronizarIdeas(forzar) {
  const s = SF();
  if (!s || !s.estudioIdeasJuntar) return Promise.resolve(null);
  if (!/-randomhistorias$/.test(codigoBase())) return Promise.resolve(null);
  if (corriendo) return corriendo;
  corriendo = (async () => {
    // lo de este equipo cambió desde la última vez (ideas nuevas, una idea montada…): hay que subirlo
    const loc = await s.estudioIdeas().catch(() => null);
    if (!enHistorias() && !(loc && loc.ideas && loc.ideas.length)) return null;   // un equipo que no lleva historias no se baja las ideas
    const fl = firma(loc && loc.ideas), cambioAqui = fl !== firmaLocal;
    if (!forzar && !cambioAqui) { const f = await cloudFecha(codigoIdeas()); if (f && f === nubeFecha) return null; }
    const nube = await cloudLoad(codigoIdeas());
    const deNube = (nube && nube.data && Array.isArray(nube.data.ideas)) ? nube.data.ideas : [];
    nubeFecha = nube && nube.updated_at ? new Date(nube.updated_at).getTime() : 0;
    const j = await s.estudioIdeasJuntar(deNube);
    const vNube = (nube && nube.data && Array.isArray(nube.data.virales)) ? nube.data.virales : [];
    const jv = s.estudioViralesJuntar ? await s.estudioViralesJuntar(vNube) : { virales: vNube };
    if (firma(j.ideas) !== firma(deNube) || firma(jv.virales || []) !== firma(vNube)) {
      await cloudSave(codigoIdeas(), { ideas: j.ideas, virales: jv.virales || [], guardado: new Date().toISOString() });
      nubeFecha = await cloudFecha(codigoIdeas()).catch(() => 0);
    }
    firmaLocal = firma(j.ideas);
    if (j.cambiado || cambioAqui) avisar();
    return { ideas: j.ideas, virales: jv.virales || [], cambiado: j.cambiado };
  })().catch(e => { console.warn("ideas: no se pudo sincronizar", e.message); return null; }).finally(() => { corriendo = null; });
  return corriendo;
}

let iniciado = false;
export function iniciarIdeasFondo() {
  if (iniciado || !(SF() && SF().estudioIdeasJuntar)) return;
  iniciado = true;
  setTimeout(() => sincronizarIdeas(false), 30000);
  setInterval(() => sincronizarIdeas(false), 120000);
}

// ------------------------------------------------------------------ móvil
/** Móvil: la copia de la nube ({ ideas, virales }) y su fecha. */
export async function leerIdeasNube() {
  if (import.meta.env.DEV && window.__rhFalso) return window.__rhFalso("ideas", "GET");
  const nube = await cloudLoad(codigoIdeas());
  const d = (nube && nube.data) || {};
  return { ideas: Array.isArray(d.ideas) ? d.ideas : [], virales: Array.isArray(d.virales) ? d.virales : [], fecha: nube && nube.updated_at ? new Date(nube.updated_at).getTime() : 0 };
}
export const fechaIdeasNube = () => (import.meta.env.DEV && window.__rhFalso) ? window.__rhFalso("ideas", "FECHA") : cloudFecha(codigoIdeas());
/** Móvil: cambia ideas y virales en la nube (lee lo último, aplica y guarda). cambios = { ideas: { id: {estado} }, virales: { id: {estado} } } */
export async function cambiarIdeasNube(cambios, faltan) {
  if (import.meta.env.DEV && window.__rhFalso) return window.__rhFalso("ideas", "CAMBIAR", { cambios, faltan });
  const nube = await cloudLoad(codigoIdeas());
  const d = (nube && nube.data) || {};
  const ahora = Date.now();
  const aplicar = (lista, c) => (Array.isArray(lista) ? lista : []).map(x => c && c[x.id] ? { ...x, ...c[x.id], cambio: ahora } : x);
  // (las que publicaba un equipo y aún no estaban en la nube entran enteras)
  const ideas0 = Array.isArray(d.ideas) ? d.ideas.slice() : [];
  for (const i of faltan || []) if (i && i.id && i.titulo && !ideas0.some(x => x.id === i.id)) ideas0.unshift(i);
  const nuevo = { ideas: aplicar(ideas0, cambios.ideas), virales: aplicar(d.virales, cambios.virales), guardado: new Date().toISOString() };
  await cloudSave(codigoIdeas(), nuevo);
  return nuevo;
}
