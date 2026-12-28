/* 29-11 (ReachIt, Fase 2): los brutos de un NEGOCIO desde su carpeta de Drive y su estado en la nube.
 * Él: "que los detecte, y cuando haya que usarlos, si es necesario, se descargan… una vista previa para descartarlos
 * desde el móvil o desde el dispositivo que quiera".
 *  - La lista sale de Drive (cada subcarpeta = una grabación) con miniatura y duración: no se baja nada.
 *  - El estado (descartes, carpetas de montaje, nombres y la carpeta de Drive) vive en la nube, igual en todos los equipos.
 *    En el PC además se escribe en estado.json, que es donde el clon apunta el montaje (estado y resultado de cada carpeta).
 *  - Al montar, el PC baja SOLO los clips de esa carpeta a su carpeta de brutos (los que ya estén con el mismo tamaño, no). */
import { cloudFecha, cloudLoad, cloudSave, cloudToken, fijarRecuperadorEmpresa, getSyncCode, EMPRESA_SCOPES, YT_BACKEND, YT_CLIENT_ID, YT_REDIRECT, ytCanjear } from "./datos";
import { accesoApi } from "./seguridad";
import { almacenDe } from "./perfiles";
import { empresaDe, negociosDe, perfilEnUso } from "./perfil_estado";

const API = "https://www.googleapis.com/drive/v3/files";
const CAMPOS_VIDEO = "id,name,size,mimeType,thumbnailLink,createdTime,modifiedTime,videoMediaMetadata(durationMillis,width,height)";

async function pedir(url, token) {
  const r = await fetch(url, { headers: { Authorization: "Bearer " + token } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error("Drive: " + ((j.error && j.error.message) || r.status));
  return j;
}
async function todos(q, campos, token) {
  const out = [];
  let pagina = "";
  do {
    const j = await pedir(API + "?pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&q=" + encodeURIComponent(q)
      + "&fields=" + encodeURIComponent("nextPageToken,files(" + campos + ")") + (pagina ? "&pageToken=" + pagina : ""), token);
    out.push(...(j.files || []));
    pagina = j.nextPageToken || "";
  } while (pagina);
  return out;
}

/** Las carpetas dentro de una carpeta de Drive («root» = Mi unidad), para elegir la de un negocio. */
export async function driveCarpetas(padre = "root") {
  const token = await cloudToken();
  const fs = await todos(`'${padre}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`, "id,name", token);
  return fs.sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
}
export async function driveNombre(id) {
  const token = await cloudToken();
  return (await pedir(API + "/" + encodeURIComponent(id) + "?supportsAllDrives=true&fields=id,name", token)).name;
}

/* ------------------------------------------------------------------ (30-11) escribir en Drive
 * Él: «que se puedan eliminar clips y eliminar carpetas de Drive y crear nuevas carpetas desde RandomStudio, donde yo elija».
 * Hace falta el permiso COMPLETO de Drive de la cuenta de la empresa (antes solo se pedía leer). Borrar = a la PAPELERA de
 * Drive (se recupera desde drive.google.com durante 30 días), nunca un borrado definitivo. */
let _completo = null;
export async function driveCompleto() {
  if (_completo !== null) return _completo;
  try {
    const t = await cloudToken();
    const j = await (await fetch("https://oauth2.googleapis.com/tokeninfo?access_token=" + encodeURIComponent(t))).json();
    _completo = String(j.scope || "").split(" ").includes("https://www.googleapis.com/auth/drive");
  } catch (e) { return false; }   // (30-11) fallo de red: no se recuerda (antes apagaba la subida de fondo hasta reiniciar)
  return _completo;
}
/** Vuelve a entrar con la cuenta de la empresa pidiendo Drive completo; la sesión nueva vale para la empresa y sus negocios. */
export async function pedirDriveCompleto() {
  if (!(window.studioFS && window.studioFS.oauth)) throw new Error("El permiso de Drive se da desde RandomStudio de escritorio");
  const params = new URLSearchParams({ client_id: YT_CLIENT_ID, redirect_uri: YT_REDIRECT, response_type: "code", access_type: "offline",
    scope: EMPRESA_SCOPES, include_granted_scopes: "false", prompt: "select_account consent", state: "rs_drive_completo" });
  const ret = String(await window.studioFS.oauth("https://accounts.google.com/o/oauth2/v2/auth?" + params.toString(), YT_REDIRECT, {}) || "");
  const code = new URLSearchParams(ret.replace(/^[?#]/, "")).get("code");
  if (!code) throw new Error("No se completó el permiso de Drive");
  const t = await ytCanjear(code);
  if (!t || !t.access_token) throw new Error("Google no dio el permiso de Drive");
  const txt = JSON.stringify(t), yo = perfilEnUso(), emp = empresaDe(yo);
  for (const id of new Set([yo, emp].filter(Boolean))) almacenDe(id).set("rds_yt_tokens", txt);
  _completo = null;
  if (!(await driveCompleto())) throw new Error("Esa cuenta no ha dado el permiso para editar Drive (marca la casilla de Drive al aceptar)");
  return true;
}
/** Hace «fn» con permiso de escribir: si falta, lo pide (una ventana de Google) y lo vuelve a intentar. */
export async function conDriveCompleto(fn) {
  if (!(await driveCompleto())) {
    if (!window.confirm("Para borrar, crear carpetas o subir a Drive, la cuenta de la empresa tiene que dar permiso para EDITAR su Drive (ahora solo puede leerlo).\n\n¿Lo das ahora? Se abre Google: elige la cuenta de la empresa y acepta.")) throw new Error("Sin permiso para editar Drive");
    await pedirDriveCompleto();
  }
  return fn(await cloudToken());
}
async function editar(url, token, opts) {
  const r = await fetch(url, { ...opts, headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", ...((opts && opts.headers) || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    // (30-11) solo es «falta el permiso» si Google habla de los PERMISOS DE LA SESIÓN; «insufficientFilePermissions» es otra
    // cosa (el archivo es de otra cuenta) y antes hacía pedir el permiso otra vez para nada
    if (r.status === 403 && /authentication scopes|ACCESS_TOKEN_SCOPE_INSUFFICIENT/i.test(JSON.stringify(j))) _completo = false;
    const err = new Error("Drive: " + ((j.error && j.error.message) || r.status));
    err.razon = ((j.error && j.error.errors && j.error.errors[0]) || {}).reason || "";
    err.estado = r.status;
    throw err;
  }
  return j;
}
/** Manda a la papelera de Drive archivos o carpetas (una carpeta, con todo lo de dentro).
 * (30-11) En una carpeta compartida, solo el DUEÑO de un archivo puede mandarlo a la papelera; quien puede editar la
 * carpeta lo que puede es QUITARLO de ella (lo mismo que hace drive.google.com con los archivos de otros). Así que si
 * Google dice «no tienes permiso para este archivo», se quita de la carpeta en la que está.
 * Devuelve { papelera, quitados, fallos: [{ id, error }] }. */
export async function drivePapelera(ids, padre) {
  return conDriveCompleto(async (token) => {
    const out = { papelera: 0, quitados: 0, fallos: [] };
    for (const id of ids) {
      const url = API + "/" + encodeURIComponent(id) + "?supportsAllDrives=true";
      try { await editar(url, token, { method: "PATCH", body: JSON.stringify({ trashed: true }) }); out.papelera++; continue; }
      catch (e) {
        if (!(e.estado === 403 && /insufficientFilePermissions|forbidden|cannotTrash/i.test(e.razon + " " + e.message))) { out.fallos.push({ id, error: e.message }); continue; }
      }
      try {
        const padres = padre ? [padre] : ((await editar(url + "&fields=parents", token, { method: "GET" })).parents || []);
        if (!padres.length) throw new Error("no se sabe en qué carpeta está");
        await editar(url + "&removeParents=" + encodeURIComponent(padres.join(",")), token, { method: "PATCH", body: "{}" });
        out.quitados++;
      } catch (e2) {
        out.fallos.push({ id, error: /insufficientFilePermissions|sufficient permissions/i.test(e2.razon + " " + e2.message)
          ? "es de otra cuenta y la de la empresa solo puede verlo (que su dueño le dé permiso de Editor en la carpeta)" : e2.message });
      }
    }
    return out;
  });
}
/** El texto para el aviso tras borrar. */
export function resumenBorrado(r, que) {
  const p = [];
  if (r.papelera) p.push(r.papelera + " a la papelera de Drive");
  if (r.quitados) p.push(r.quitados + " quitado" + (r.quitados === 1 ? "" : "s") + " de la carpeta (eran de otra cuenta: siguen en el Drive de su dueño)");
  if (r.fallos.length) p.push(r.fallos.length + " no se pudo: " + r.fallos[0].error);
  return "🗑 " + (que ? que + ": " : "") + (p.join(" · ") || "nada");
}
export async function driveCrearCarpeta(padre, nombre) {
  nombre = String(nombre || "").replace(/[\\/]/g, "-").trim().slice(0, 120);
  if (!nombre) throw new Error("Ponle un nombre a la carpeta");
  return conDriveCompleto(async (token) => {
    const j = await editar(API + "?supportsAllDrives=true&fields=id,name", token, { method: "POST",
      body: JSON.stringify({ name: nombre, mimeType: "application/vnd.google-apps.folder", parents: [padre || "root"] }) });
    return { id: j.id, nombre: j.name };
  });
}

const esVideo = (f) => /^video\//.test(f.mimeType || "") || /\.(mp4|mov|m4v|avi|mkv|mts)$/i.test(f.name || "");
const brutoDe = (f, carpeta) => ({
  rel: (carpeta ? carpeta + "/" : "") + f.name, nombre: f.name.replace(/\.[^.]+$/, ""), driveId: f.id,
  mb: Math.round(Number(f.size || 0) / 1048576), bytes: Number(f.size || 0),
  dur: f.videoMediaMetadata && f.videoMediaMetadata.durationMillis ? Number(f.videoMediaMetadata.durationMillis) / 1000 : 0,
  mini: f.thumbnailLink ? f.thumbnailLink.replace(/=s\d+$/, "=s400") : null, fecha: f.createdTime,
});
/** Los brutos de la carpeta de un negocio, agrupados por subcarpeta (cada grabación), como los del disco. */
export async function driveBrutos(raiz, tokenDado) {
  const token = tokenDado || await cloudToken();
  const subs = await todos(`'${raiz}' in parents and mimeType='application/vnd.google-apps.folder' and trashed=false`, "id,name,createdTime", token);
  const sueltos = (await todos(`'${raiz}' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'`, CAMPOS_VIDEO, token)).filter(esVideo);
  const dias = await Promise.all(subs.map(async s => {
    const vs = (await todos(`'${s.id}' in parents and trashed=false and mimeType!='application/vnd.google-apps.folder'`, CAMPOS_VIDEO, token)).filter(esVideo);
    return { rel: s.name, nombre: s.name, fecha: s.createdTime, driveId: s.id, brutos: vs.map(f => brutoDe(f, s.name)).sort((a, b) => a.rel.localeCompare(b.rel, "es", { numeric: true })) };
  }));
  const out = dias.filter(d => d.brutos.length).sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
  if (sueltos.length) out.push({ rel: "", nombre: "Sueltos (en la carpeta principal)", brutos: sueltos.map(f => brutoDe(f, "")) });
  return out;
}

// ------------------------------------------------------------------ el estado en la nube
const codigo = () => getSyncCode() + "-brutos";
export const estadoVacio = () => ({ descartados: [], carpetas: [], nombres: {}, drive: null });
export async function nubeLeer() { const r = await cloudLoad(codigo()); return r && r.data ? { ...estadoVacio(), ...r.data } : null; }
/** (28-12, 4.193.1) Para el repaso de cada 20 s: primero solo la fecha y, si nadie ha guardado nada, vale la última copia. Antes se
 *  bajaba entera cada vez (la de Carental ya pesa 48 KB). Para CAMBIAR algo, siempre nubeLeer. */
let _vista = { code: "", fecha: 0, txt: "" };
export async function nubeLeerSiCambia() {
  const code = codigo();
  if (_vista.code === code && _vista.fecha && await cloudFecha(code) === _vista.fecha) return { ...estadoVacio(), ...JSON.parse(_vista.txt) };
  const r = await cloudLoad(code), hay = !!(r && r.data);
  _vista = { code, fecha: (hay && Date.parse(r.updated_at || "")) || 0, txt: hay ? JSON.stringify(r.data) : "" };
  return hay ? { ...estadoVacio(), ...r.data } : null;
}
export async function nubeGuardar(est) { await cloudSave(codigo(), { ...est, guardado: new Date().toISOString() }); }

/** El mismo cambio que hace electron/brutos.cjs en estado.json, aplicado al estado de la nube. */
export function aplicarCambio(est0, cambio) {
  const est = { ...estadoVacio(), ...est0, carpetas: [...(est0.carpetas || [])] };
  const k = cambio && cambio.tipo;
  if (k === "descartar") est.descartados = [...new Set([...(est.descartados || []), ...(cambio.rels || [])])];
  else if (k === "restaurar") { const s = new Set(cambio.rels || []); est.descartados = (est.descartados || []).filter(r => !s.has(r)); }
  else if (k === "carpeta") {
    const c = cambio.carpeta || {};
    const i = est.carpetas.findIndex(x => x.id === c.id);
    if (i >= 0) est.carpetas[i] = { ...est.carpetas[i], ...c };
    else est.carpetas.unshift({ estado: "nuevo", creada: new Date().toISOString(), clips: [], nota: "", titulo_modo: "ninguno", ...c });
  } else if (k === "quitar-carpeta") est.carpetas = est.carpetas.filter(x => x.id !== cambio.id);
  else if (k === "nombre" && cambio.rel) {
    est.nombres = { ...(est.nombres || {}) };
    const n = String(cambio.nombre || "").trim().slice(0, 80);
    if (n) est.nombres[cambio.rel] = n; else delete est.nombres[cambio.rel];
  } else if (k === "drive") est.drive = cambio.drive || null;
  else if (k === "salida") est.salida = cambio.salida || null;     // (30-11) la carpeta de Drive de los terminados
  // (4.22.3) la cola de montaje: qué equipos montan este negocio, sus señales de vida y cuánto tardan los montajes
  else if (k === "montan") est.montan = [...new Set((cambio.montan || []).filter(Boolean))];
  else if (k === "equipo" && cambio.id) est.equipos = { ...(est.equipos || {}), [cambio.id]: { ...((est.equipos || {})[cambio.id] || {}), ...(cambio.equipo || {}) } };
  else if (k === "tiempo" && cambio.tiempo) est.tiempos = [...(est.tiempos || []), { ...cambio.tiempo, fecha: new Date().toISOString() }].slice(-12);
  // (18-12, MDM Studio 0.14) clasificar solos los clips nuevos: los ajustes del negocio y los clips ya clasificados
  // (rel → { fecha, carpeta } o { fecha, sin: motivo }), para no volver a colocar uno que él sacó de una carpeta
  else if (k === "clasificar") est.clasificar = { ...(est.clasificar || {}), ...(cambio.clasificar || {}) };
  else if (k === "clasificados") est.clasificados = { ...(est.clasificados || {}), ...(cambio.clasificados || {}) };
  return est;
}
/** Junta la nube (manda en lo que él decide) con lo del disco del PC (manda en cómo va cada montaje). */
export function juntar(nube, local) {
  if (!nube) return local ? { ...estadoVacio(), ...local } : estadoVacio();
  if (!local) return nube;
  const porId = Object.fromEntries((local.carpetas || []).map(c => [c.id, c]));
  // (4.22.3) las carpetas de la COLA las lleva la nube (el estado.json del PC se quedaba en «montando» si el clon fallaba
  // y lo devolvía a la nube): de lo local solo se toma el resultado y la subida a Drive
  return { ...nube, carpetas: nube.carpetas.map(c => { const l = porId[c.id]; if (!l) return c;
    if (c.cola) return { ...c, resultado: c.resultado || l.resultado, drive: l.drive || c.drive };
    return { ...c, estado: l.estado || c.estado, resultado: l.resultado || c.resultado, error: l.error ?? c.error, drive: l.drive || c.drive }; }) };
}

/* (6-12, 4.47.4, él: «desde el móvil inicio sesión en MDM y Carental, pero pone que me vuelva a conectar con Google…
 * inicio sesión con la cuenta de manugrraa y sigue dando error») VOLVER A ENTRAR CON GOOGLE EN UNA EMPRESA O UN NEGOCIO.
 * Antes el botón pedía los permisos de YouTube (ytStartAuth) y el servidor lo tomaba como el canal de esa cuenta.
 *  1) Sin Google: el servidor da la sesión que la empresa guardó con sus credenciales (/api/acceso «empresa_sesion»).
 *  2) Si caducó (o se pide con Google): Google con Drive (EMPRESA_SCOPES) y el servidor comprueba que es la cuenta de la
 *     empresa («empresa_reconectar»); si lo es, esa sesión nueva sustituye a la guardada y vale para todos los equipos.
 * En la web Google vuelve con ?code=…&state=rs_empresa_rec y lo termina terminarReconexionEmpresa() (Principal.jsx). */
// (12-12) la sesión de la empresa vale para la empresa y TODOS sus negocios (antes solo para el perfil abierto y la empresa:
// al cambiar de negocio se quedaba la sesión vieja o la de otra cuenta)
const guardarSesionEmpresa = (yo, t) => {
  const txt = JSON.stringify(t), emp = empresaDe(yo);
  for (const id of new Set([yo, emp, ...negociosDe(emp)].filter(Boolean))) almacenDe(id).set("rds_yt_tokens", txt);
  _completo = null;
};
export const esPerfilDeEmpresa = (id) => !!empresaDe(id || perfilEnUso());
async function conGoogleEmpresa(yo, code) {
  const t = await ytCanjear(code);
  if (!t || !t.access_token) throw new Error("No se pudo completar el inicio de sesión con Google");
  await accesoApi(YT_BACKEND, "empresa_reconectar", t.access_token, { perfil: yo, refresh_token: t.refresh_token || "" });
  guardarSesionEmpresa(yo, t);
  return { ok: true, conGoogle: true };
}
export async function reconectarEmpresa({ conGoogle = false, soloGuardada = false } = {}) {
  const yo = perfilEnUso();
  if (!empresaDe(yo)) throw new Error("Este perfil no es de una empresa");
  if (!conGoogle) {
    try {
      const j = await accesoApi(YT_BACKEND, "empresa_sesion", null, { perfil: yo });
      const g = j.google || {};
      guardarSesionEmpresa(yo, { access_token: g.access_token, refresh_token: g.refresh_token || null, expires_at: Date.now() + (g.expires_in || 3600) * 1000 });
      return { ok: true };
    } catch (e) {
      // (12-12) a Google SOLO si el servidor dice que la sesión guardada caducó o no existe. Antes cualquier fallo (un corte
      // de red, un 403) mandaba a Google, y en el iPhone la vuelta de Google no llega a la app: «me conecto y no vale para nada»
      const d = e.datos || {};
      if (soloGuardada || !(d.caducada || d.sinGuardada)) throw e;
    }
  }
  const params = new URLSearchParams({ client_id: YT_CLIENT_ID, redirect_uri: YT_REDIRECT, response_type: "code", access_type: "offline",
    scope: EMPRESA_SCOPES, include_granted_scopes: "false", prompt: "select_account consent", state: "rs_empresa_rec" });
  const url = "https://accounts.google.com/o/oauth2/v2/auth?" + params.toString();
  if (window.studioFS && window.studioFS.oauth) {
    const ret = String(await window.studioFS.oauth(url, YT_REDIRECT, {}) || "");
    const code = new URLSearchParams(ret.replace(/^[?#]/, "")).get("code");
    if (!code) throw new Error("No se completó el inicio de sesión con Google");
    return conGoogleEmpresa(yo, code);
  }
  try { sessionStorage.setItem("rs_empresa_rec", yo); } catch (e) {}
  window.location.href = url;
  return { ok: false, redirigiendo: true };
}
// (12-12) la nube de una empresa o un negocio recupera sola la sesión guardada de la empresa (datos.jsx › cloudToken)
fijarRecuperadorEmpresa(() => reconectarEmpresa({ soloGuardada: true }));
/** En la web, a la vuelta de Google (?state=rs_empresa_rec). null si la URL no es de esto. */
export async function terminarReconexionEmpresa() {
  const q = new URLSearchParams(window.location.search);
  if (q.get("state") !== "rs_empresa_rec") return null;
  const code = q.get("code");
  let yo = null; try { yo = sessionStorage.getItem("rs_empresa_rec"); sessionStorage.removeItem("rs_empresa_rec"); } catch (e) {}
  history.replaceState(null, "", window.location.pathname);
  if (!code) throw new Error(q.get("error") ? "Google: " + q.get("error") : "No se completó el inicio de sesión con Google");
  return conGoogleEmpresa(yo || perfilEnUso(), code);
}
