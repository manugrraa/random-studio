/* (16-12-2026, 4.144.0) DE DÓNDE SALEN LAS IDEAS DE CADA PERFIL (Planificación › Ideas, en TODOS los perfiles).
 * Él (de las series y el «vídeo detectado» de RDeRandom): «Sí, en todos».
 *  - RDeRandom y los negocios de MDM (Carental, Telepizza Jaén: mismo id en mdm_negocios) → las de MDM Studio, como hasta
 *    ahora en RDeRandom (studio_ideas / studio_idea_guardar / studio_idea_borrar), con su guion por IA.
 *  - Los demás perfiles → su copia en la nube «<código del perfil>-ideasplan» = { ideas, borradas, guardado }
 *    (lib/seguridad.js › codigoDelPerfil la permite desde la 4.144.0), con un espejo en el equipo. Cada cambio lee la nube,
 *    junta por id (gana el «actualizado» más nuevo; lo borrado no vuelve) y la sube. Los perfiles locales (local-…), solo en
 *    el equipo. Mismas ideas que las de MDM (titulo, gancho, guion, formato, notas, estado, etiquetas, studio_video…), sin IA. */
import * as N from "./manu/nube";
import { cloudLoad, cloudSave, getSyncCode } from "./datos";
import { tipoPerfil } from "./perfil_estado";

export const usaMdm = (perfil) => perfil === "rderandom" || tipoPerfil(perfil) === "negocio";

const K_LOCAL = (p) => "rds_ideasplan_" + p;
const nuevoId = () => "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const sinNube = (p) => /^local-/.test(String(p || ""));
const vacio = () => ({ ideas: [], borradas: {} });
const MES3 = 90 * 86400000;

/** Junta dos copias: por id gana el «actualizado» más nuevo; lo borrado (con su hora) no vuelve. */
export function juntarIdeas(a, b) {
  const borradas = { ...((a && a.borradas) || {}) };
  for (const [k, t] of Object.entries((b && b.borradas) || {})) borradas[k] = Math.max(Number(borradas[k]) || 0, Number(t) || 0);
  for (const k of Object.keys(borradas)) if (Date.now() - borradas[k] > MES3) delete borradas[k];
  const m = new Map();
  for (const i of [...((a && a.ideas) || []), ...((b && b.ideas) || [])]) {
    if (!i || !i.id) continue;
    const y = m.get(i.id);
    if (!y || String(i.actualizado || "") > String(y.actualizado || "")) m.set(i.id, i);
  }
  return { ideas: [...m.values()].filter((i) => !borradas[i.id]), borradas };
}

function fuenteLocal(perfil) {
  const codigo = () => getSyncCode() + "-ideasplan";
  const leerAqui = () => { try { return JSON.parse(localStorage.getItem(K_LOCAL(perfil))) || null; } catch (e) { return null; } };
  const guardarAqui = (d) => { try { localStorage.setItem(K_LOCAL(perfil), JSON.stringify(d)); } catch (e) {} };
  // sin conexión: se trabaja con la copia del equipo y se sube en cuanto la nube responda (marca «pendiente»)
  const K_PEND = "rds_ideasplan_pend_" + perfil;
  const pendiente = (v) => { try { v ? localStorage.setItem(K_PEND, "1") : localStorage.removeItem(K_PEND); } catch (e) {} };
  const hayPendiente = () => { try { return !!localStorage.getItem(K_PEND); } catch (e) { return false; } };
  async function subir(d) { try { await cloudSave(codigo(), d); pendiente(false); } catch (e) { pendiente(true); } }
  async function leerDoc() {
    const aqui = leerAqui() || vacio();
    if (sinNube(perfil)) return aqui;
    let r;
    try { r = await cloudLoad(codigo()); } catch (e) { return aqui; }
    const d = juntarIdeas(r && r.data ? r.data : vacio(), aqui);
    guardarAqui(d);
    if (hayPendiente()) await subir(d);
    return d;
  }
  async function cambiar(fn) {
    const d = await leerDoc();
    const out = fn(d);
    d.guardado = Date.now();
    guardarAqui(d);
    if (!sinNube(perfil)) await subir(d);
    return out;
  }
  return {
    mdm: false, conIA: false,
    leer: async () => { const d = await leerDoc(); return { ideas: [...d.ideas].sort((a, b) => String(b.creado || "").localeCompare(String(a.creado || ""))) }; },
    guardar: (campos) => cambiar((d) => {
      const ahora = new Date().toISOString();
      const { rehacer_guion, negocio, ...c } = campos || {};   // eslint-disable-line no-unused-vars
      let i = c.id ? d.ideas.find((x) => x.id === c.id) : null;
      if (c.id && !i) throw new Error("Esa idea ya no existe");
      if ("titulo" in c && String(c.titulo || "").trim().length < 2) throw new Error("Ponle un título a la idea");
      if (!i) {
        if (!String(c.titulo || "").trim()) throw new Error("Ponle un título a la idea");
        i = { id: nuevoId(), origen: "manual", creado: ahora, estado: "aprobada", etiquetas: [] };
        d.ideas.push(i);
      }
      Object.assign(i, c, { id: i.id, actualizado: ahora });
      return { ...i };
    }),
    borrar: (id) => cambiar((d) => { d.ideas = d.ideas.filter((x) => x.id !== id); d.borradas = { ...(d.borradas || {}), [id]: Date.now() }; return true; }),
  };
}

function fuenteMdm(perfil) {
  return {
    mdm: true, conIA: true,
    leer: () => N.leerIdeasMdm(perfil),
    guardar: (campos) => N.guardarIdeaMdm(campos && campos.id ? campos : { negocio: perfil, ...campos }),
    borrar: (id) => N.borrarIdeaMdm(id),
  };
}

/** La fuente de ideas de un perfil: { mdm, conIA, leer() → { ideas }, guardar(campos) → idea, borrar(id) }. */
export const fuenteIdeas = (perfil) => (usaMdm(perfil) ? fuenteMdm(perfil) : fuenteLocal(perfil));
