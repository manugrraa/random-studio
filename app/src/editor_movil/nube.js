/* (6-12, 4.48.0) El RandomEditor en el móvil — lo que comparten el PC y el móvil en la nube (/api/datos).
 *  - «…-<perfil>-editor»: el ÍNDICE de ese perfil (pequeño): los proyectos que hay para el móvil, quién los mandó, si se
 *    editaron en el móvil, si se aplicaron en el PC, lo pedido (exportar) y cómo va; los «nuevos desde Brutos»; y los PCs
 *    que atienden (con su última señal).
 *  - «…-<perfil>-editor-<id>»: el de CADA proyecto: su paquete (el proyecto para el móvil, sus medios en Drive, las
 *    plantillas de subtítulos) y la última edición del móvil.
 * Los vídeos nunca pasan por aquí (van por Drive): la base de datos gratis tiene 5 GB de tráfico al mes.
 * Cada cambio se hace sobre lo que hay AHORA en la nube (otro equipo o el móvil pudieron tocarlo). */
import { YT_BACKEND, MAIN_SYNC_CODE, cloudToken } from "../datos";
import { cabecerasEquipo } from "../seguridad";
import { cabeceraDe, tipoPerfil, empresaDe, perfilEnUso } from "../perfil_estado";
import { tokenDeEmpresa } from "../cola_reachit";

export const codigoIndice = (perfil) => MAIN_SYNC_CODE + "-" + perfil + "-editor";
export const codigoProyecto = (perfil, id) => MAIN_SYNC_CODE + "-" + perfil + "-editor-" + id;
/** (7-12, M4) la biblioteca del PC para el móvil (voces, música, efectos), sin rutas */
export const codigoCatalogo = (perfil) => MAIN_SYNC_CODE + "-" + perfil + "-editor-catalogo";
export const esPerfilSinNube = (perfil) => /^local-/.test(String(perfil || ""));

/** La sesión con la que se habla con la nube por ESE perfil (aunque el Studio esté en otro). */
export async function credDe(perfil) {
  const tipo = tipoPerfil(perfil), deEmpresa = tipo === "negocio" || tipo === "empresa";
  if (perfil === perfilEnUso()) return { token: await cloudToken(), hdr: deEmpresa ? cabeceraDe(perfil) : {} };
  const token = await tokenDeEmpresa(tipo === "negocio" ? empresaDe(perfil) : perfil);
  if (!token) throw new Error("Falta la sesión de Google de ese perfil en este equipo");
  return { token, hdr: deEmpresa ? cabeceraDe(perfil) : {} };
}
const tope = (ms) => { try { return { signal: AbortSignal.timeout(ms) }; } catch (e) { return {}; } };
async function pedir(perfil, metodo, q, cuerpo) {
  const { token, hdr } = await credDe(perfil);
  const r = await fetch(YT_BACKEND + "/api/datos" + q, {
    method: metodo, headers: { ...(metodo === "POST" ? { "Content-Type": "application/json" } : {}), Authorization: "Bearer " + token, ...(await cabecerasEquipo(metodo, "/api/datos")), ...hdr },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined, ...tope(25000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j;
}
export async function leer(perfil, code) { const j = await pedir(perfil, "GET", "?code=" + encodeURIComponent(code)); return j.data || null; }
export async function fecha(perfil, code) { const j = await pedir(perfil, "GET", "?solo=fecha&code=" + encodeURIComponent(code)); return j.updated_at ? Date.parse(j.updated_at) : 0; }
/** timbre: que los PCs se enteren al momento (lo pide el móvil al guardar o pedir algo) */
export async function guardar(perfil, code, data, timbre) { await pedir(perfil, "POST", "", { code, data, ...(timbre ? { timbre: true } : {}) }); }

export const indiceVacio = () => ({ v: 1, proyectos: {}, nuevos: {}, pcs: {} });
export async function leerIndice(perfil) { const d = await leer(perfil, codigoIndice(perfil)); return { ...indiceVacio(), ...(d || {}) }; }
/** Cambia el índice sobre lo que hay ahora en la nube. f(índice) → índice (o lo cambia en el sitio). */
export async function cambiarIndice(perfil, f, timbre) {
  const i = await leerIndice(perfil);
  const n = f(i) || i;
  n.guardado = new Date().toISOString();
  await guardar(perfil, codigoIndice(perfil), n, timbre);
  return n;
}
export const cambiarEntrada = (perfil, id, patch, timbre) => cambiarIndice(perfil, (i) => {
  const e = i.proyectos[id] || { id };
  i.proyectos[id] = typeof patch === "function" ? (patch(e) || e) : { ...e, ...patch };
}, timbre);

export async function leerProyecto(perfil, id) { return (await leer(perfil, codigoProyecto(perfil, id))) || {}; }
export async function cambiarProyecto(perfil, id, f, timbre) {
  const d = await leerProyecto(perfil, id);
  const n = f(d) || d;
  await guardar(perfil, codigoProyecto(perfil, id), n, timbre);
  return n;
}

/** ¿Está encendido ese PC? (su última señal en el índice, cada 5 min) */
export const pcVivo = (indice, id) => { const p = indice && indice.pcs && indice.pcs[id]; return !!(p && Date.now() - Date.parse(p.visto || 0) < 8 * 60000); };
