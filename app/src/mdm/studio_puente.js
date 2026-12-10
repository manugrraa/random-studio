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

/* MDM Studio 0.6: las IDEAS DE CLAUDE. Los lunes y jueves el servidor deja una tanda de 10 ideas «pendiente» (o Manu la
 * pide con «Generar ahora»). Cada Studio de escritorio con Claude Code y la sesión de Google de MDM mira cada 10 min si hay
 * una; el primero que la reclama la escribe con Claude y la entrega. Las ideas salen en MDM Studio → Ideas → Por revisar. */
let _ideas = null, _ocupadoIdeas = false;
const registrar = (t) => { try { if (window.studioFS && window.studioFS.registro) window.studioFS.registro("mdm", t); } catch (e) {} };

function promptTanda(ctx) {
  const nichos = ctx.nichos.map(x => [
    "## Nicho «" + x.nombre + "» (id: " + x.id + ") — escribe " + x.cuantas + " ideas",
    "Negocios: " + (x.negocios.map(g => g.nombre + (g.ciudad ? " (" + g.ciudad + ")" : "") + (g.notas ? ": " + g.notas : "")).join("; ") || "aún ninguno"),
    "Ideas que YA existen (no repitas ninguna ni hagas variaciones obvias):",
    ...(x.hechas.length ? x.hechas.map(i => "- " + i.titulo + (i.gancho ? " — " + i.gancho : "")) : ["- (ninguna)"]),
    x.descartadas.length ? "Ideas que NO gustaron (evita ese estilo):\n" + x.descartadas.map(t => "- " + t).join("\n") : "",
  ].filter(Boolean).join("\n")).join("\n\n");
  return [
    "Eres el guionista de MDM, una agencia de vídeos cortos (TikTok, Reels, Shorts) para negocios locales de España.",
    "Escribe exactamente " + ctx.n + " ideas NUEVAS de vídeo, repartidas por nichos como se indica. Cada idea debe poder grabarse en el propio negocio",
    "en menos de una hora, con un móvil, y servir para cualquier negocio de ese nicho (sin depender de un producto concreto).",
    "Lo que funciona: premisa clara en el primer segundo, curiosidad o polémica sana, contadores y listas, mitos y verdades,",
    "«lo que nadie te cuenta», reacciones de clientes, comparativas de precio, retos, el antes y el después, humor del día a día.",
    "",
    nichos,
    "",
    "Responde SOLO con un JSON (sin texto antes ni después, sin ```), una lista de objetos con estos campos:",
    '[{"nicho":"<id del nicho>","titulo":"<máx. 80 caracteres>","gancho":"<la primera frase del vídeo, literal>",',
    '"guion":"<3-6 frases: qué se graba y qué se dice, en orden>","formato":"<a cámara | lista o top | antes y después | tour | reacción | comparativa | tutorial | humor>",',
    '"a_camara":true,"etiquetas":["<2-4 palabras clave>"],"por_que":"<una frase: por qué puede hacerse viral>"}]',
  ].join("\n");
}

function leerJson(t) {
  const s = String(t || ""); const a = s.indexOf("["), b = s.lastIndexOf("]");
  if (a < 0 || b <= a) throw new Error("Claude no devolvió una lista de ideas");
  const l = JSON.parse(s.slice(a, b + 1));
  if (!Array.isArray(l) || !l.length) throw new Error("La lista de ideas venía vacía");
  return l;
}

async function vueltaIdeas() {
  if (_ocupadoIdeas || !window.studioFS || !window.studioFS.claude) return;
  _ocupadoIdeas = true;
  try {
    const disp = await window.studioFS.claudeDisponible().catch(() => null);
    if (!disp || !disp.ok) return;
    const { tokenDeEmpresa } = await import("../cola_reachit");
    if (!(await tokenDeEmpresa(EMPRESA).catch(() => null))) return;        // este equipo no tiene la sesión de MDM
    const r = await pedir("studio_tanda_reclamar", EMPRESA);
    if (!r.tanda) return;
    registrar("ideas de MDM: escribiendo la tanda " + r.tanda.id + " con Claude");
    let ideas;
    try {
      const x = await window.studioFS.claude(promptTanda(r.contexto));
      if (!x || x.ok === false) throw new Error((x && x.error) || "Claude no respondió");
      ideas = leerJson(x.texto);
    } catch (e) {
      registrar("ideas de MDM: falló (" + e.message + ")");
      await pedir("studio_tanda_entregar", EMPRESA, { id: r.tanda.id, error: e.message }).catch(() => {});
      return;
    }
    const d = await pedir("studio_tanda_entregar", EMPRESA, { id: r.tanda.id, ideas });
    registrar("ideas de MDM: entregadas " + d.ideas + " ideas");
    try { const { avisar } = await import("../avisos"); avisar("MDM Studio · " + d.ideas + " ideas nuevas", "Están en Ideas → Por revisar", "mdmideas" + r.tanda.id); } catch (e) {}
  } catch (e) {
    registrar("ideas de MDM: " + e.message);
  } finally { _ocupadoIdeas = false; }
}

/** Arranca la vuelta de las ideas de MDM (cada 10 min, la primera al minuto de abrir). Solo en el escritorio. */
export function iniciarIdeasMdm() {
  if (_ideas || !window.studioFS) return;
  _ideas = setInterval(vueltaIdeas, 10 * 60000);
  setTimeout(vueltaIdeas, 60000);
}
