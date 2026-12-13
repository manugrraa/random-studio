/* MDM Studio 0.5 (10-12-2026): el PUENTE entre RandomStudio (Brutos y su cola de montaje) y MDM Studio.
 *  - En una carpeta de Brutos de un negocio de MDM se elige «¿Qué vídeo de MDM es?» (carpeta.mdm_video).
 *  - Cuando la cola (o «Montar con IA») termina esa carpeta, el vídeo pasa solo a «Montado» en MDM Studio.
 *  - Al darle el visto bueno (o «Revisado en MDM»), pasa a «Revisado».
 * Sin vídeo elegido, el servidor lo busca por el título de la carpeta entre los pendientes del negocio (si hay uno claro).
 * Va con la misma confianza que Brutos: la firma de este equipo y la sesión de Google de la empresa. Si algo falla no
 * molesta al montaje: solo se apunta en el registro. */
import { PERFILES } from "../perfiles";
import { YT_BACKEND } from "../datos";
import { cabecerasEquipo } from "../seguridad";

const EMPRESA = "reachit";
/** ¿Este perfil es un negocio de MDM? */
export const esNegocioMdm = (id) => { const p = PERFILES.find(x => x.id === id); return !!(p && p.tipo === "negocio" && p.padre === EMPRESA); };

async function pedir(accion, negocio, extra) {
  const { tokenDeEmpresa } = await import("../cola_reachit");
  const token = await tokenDeEmpresa(EMPRESA);
  if (!token) throw new Error("Falta la sesión de Google de MDM en este equipo");
  const r = await fetch(YT_BACKEND + "/api/mdm", { method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(await cabecerasEquipo("POST", "/api/mdm")) },
    body: JSON.stringify({ accion, negocio, ...extra }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.success) throw new Error(d.error || "MDM Studio no responde (" + r.status + ")");
  return d;
}

/** Los vídeos de MDM de ese negocio que aún no están revisados (para elegir cuál es la carpeta). */
export async function videosMdm(negocio) {
  if (!esNegocioMdm(negocio)) return [];
  return (await pedir("studio_videos", negocio)).videos || [];
}

/** (4.114.0) La fase en MDM Studio de cada carpeta de Brutos de ese negocio: { <carpeta>: { id, fase, titulo } } o null. */
export async function fasesMdm(negocio) {
  if (!esNegocioMdm(negocio)) return null;
  try { return (await pedir("studio_fases", negocio)).fases || null; } catch (e) { return null; }
}

/** Avisa a MDM Studio de que una carpeta se montó o se revisó. Nunca lanza: devuelve el vídeo tocado o null. */
export async function marcarMdm(negocio, carpeta, fase) {
  if (!esNegocioMdm(negocio) || !carpeta) return null;
  try {
    const d = await pedir("studio_fase", negocio, { video: carpeta.mdm_video || null, carpeta: carpeta.id, titulo: carpeta.titulo || carpeta.nombre || "", fase });
    return d.video || null;
  } catch (e) {
    try { console.warn("MDM Studio (" + fase + "):", e.message); } catch (x) {}
    return null;
  }
}

/* MDM Studio 0.7.1 (10-12, él: «no se van a poder pedir dentro de MDM Studio. Se hacen desde aquí… y se mandan a MDM
 * Studio»): las IDEAS DE CLAUDE las investiga una sesión de Claude los lunes y jueves y las deja con mandar_ideas.py en
 * <RandomStudio>\MDM\ideas\entrada. Este Studio mira el buzón cada 2 min y las sube (studio_ideas_subir) con su firma y la
 * sesión de Google de MDM. Salen en MDM Studio → Ideas → Por revisar. (Hasta 0.7.0 las escribía este Studio con Claude.) */
let _ideas = null, _ocupadoIdeas = false;
const registrar = (t) => { try { if (window.studioFS && window.studioFS.registro) window.studioFS.registro("mdm", t); } catch (e) {} };

async function vueltaIdeas() {
  if (_ocupadoIdeas || !window.studioFS || !window.studioFS.mdmIdeasEntrada) return;
  _ocupadoIdeas = true;
  try {
    const r = await window.studioFS.mdmIdeasEntrada().catch(() => null);
    if (!r || !r.lotes || !r.lotes.length) return;
    const { tokenDeEmpresa } = await import("../cola_reachit");
    if (!(await tokenDeEmpresa(EMPRESA).catch(() => null))) { registrar("ideas de MDM: hay ideas en el buzón pero falta la sesión de Google de MDM"); return; }
    for (const l of r.lotes) {
      try {
        const d = await pedir("studio_ideas_subir", EMPRESA, { ideas: l.ideas });
        const txt = new Date().toISOString() + ": " + d.ideas + " ideas nuevas" + (d.repetidas ? ", " + d.repetidas + " repetidas (no entran)" : "");
        await window.studioFS.mdmIdeasHechas(l.archivo, txt);
        registrar("ideas de MDM: " + l.archivo + " → " + txt);
        if (d.ideas) try { const { avisar } = await import("../avisos"); avisar("MDM Studio · " + d.ideas + " ideas nuevas", "Están en Ideas → Por revisar", "mdmideas" + l.archivo); } catch (e) {}
      } catch (e) { registrar("ideas de MDM: " + l.archivo + " no se pudo subir (" + e.message + ")"); }
    }
  } catch (e) {
    registrar("ideas de MDM: " + e.message);
  } finally { _ocupadoIdeas = false; }
}

/** Arranca la vuelta del buzón de ideas de MDM (cada 2 min, la primera a los 40 s de abrir). Solo en el escritorio. */
export function iniciarIdeasMdm() {
  if (_ideas || !window.studioFS) return;
  _ideas = setInterval(vueltaIdeas, 2 * 60000);
  setTimeout(vueltaIdeas, 40000);
}
