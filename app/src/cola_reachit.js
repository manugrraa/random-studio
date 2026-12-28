/* 29-11 (ReachIt, Fase 3): la COLA DE MONTAJE de los negocios, en la nube (la copia «-brutos» de cada negocio).
 *  - Desde cualquier equipo (también el móvil), «Mandar a montar» deja la carpeta «en cola».
 *  - (4.22.3, él: «cópialo exactamente igual que RandomHistorias… en Carental solo pondría disponible el portátil»)
 *    Cada negocio dice QUÉ EQUIPOS lo montan (est.montan, se cambia desde la tarjeta de cada equipo en Brutos, también
 *    desde el móvil). Cada equipo monta UNA carpeta cada vez, por orden (cola.pedido); dos a la vez solo si hay dos
 *    equipos activados, cada uno la suya.
 *  - Todos los PCs dan señales cada 5 min (est.equipos) para que se vea cuáles están encendidos.
 *  - Mientras monta, el equipo sube a la nube su progreso (cola.progreso: fracción, paso y lo que queda) cada 20 s.
 * La sesión de Google es la de la empresa (la misma cuenta para todos sus negocios), guardada en su almacén. */
import { almacenDe, PERFILES } from "./perfiles";
import { cabeceraDe } from "./perfil_estado";
import { cabecerasEquipo } from "./seguridad";
import { YT_BACKEND, getSyncCode } from "./datos";
import { aplicarCambio, estadoVacio } from "./brutos_drive";

const K_MONTADOR = "rs_perfil_montador";      // (antes de la 4.22.3: «este PC monta la cola de todos»; ahora solo para migrar)
const esMontadorViejo = () => { try { return localStorage.getItem(K_MONTADOR) === "1"; } catch (e) { return false; } };

let _yo = null;
// (4-12, 4.44.0) la «salida» (carpeta de Drive de los terminados) de cada negocio, tal cual la trae la vuelta de la cola
// cada minuto: la subida de fondo (salida_drive.js) la usa sin volver a preguntar a la nube
const _salidas = {};
// (4.44.0) ¿este equipo monta cada negocio? (lo que dice est.montan en la última vuelta; para el desplegable «Disponible»)
const _montaEste = {};
export const montaEsteNegocio = (id) => Object.prototype.hasOwnProperty.call(_montaEste, id) ? _montaEste[id] : null;
/** Que ESTE equipo monte (o deje de montar) un negocio: lo mismo que «Montar aquí» en Brutos. */
export async function ponerMontaEste(n, on) {
  const yo = await miEquipoId();
  if (!yo) throw new Error("Este equipo aún no tiene id");
  const token = await tokenDeEmpresa(n.padre);
  if (!token) throw new Error("Falta la sesión de Google de la empresa en este equipo: entra una vez en " + n.nombre);
  const est = (await leer(n.id, token)) || estadoVacio();
  const montan = montanDe(est).filter(x => x !== yo);
  if (on) montan.push(yo);
  await cambiarEst(n.id, token, { tipo: "montan", montan });
  _montaEste[n.id] = !!on;
  try { window.dispatchEvent(new Event("rs-disponible-perfiles")); } catch (e) {}
  if (on) mirarColaYa();
  return true;
}
export const salidaDeNegocio = (id) => Object.prototype.hasOwnProperty.call(_salidas, id) ? _salidas[id] : undefined;
// (13-12, 4.114.0) los vídeos de las carpetas de montaje de cada negocio (nombre sin extensión): los sube montajes_drive.js,
// así que la subida suelta de «Terminados» no los toca (antes, un «Black Friday» nuevo pisaba o se confundía con el viejo)
const _mp4s = {};
export const mp4sDeNegocio = (id) => Object.prototype.hasOwnProperty.call(_mp4s, id) ? _mp4s[id] : undefined;
/** El id de ESTE equipo (el mismo que ve el servidor). */
export async function miEquipoId() {
  if (_yo) return _yo;
  try { _yo = (await cabecerasEquipo("GET", "/x"))["X-Disp-Id"] || null; } catch (e) {}
  return _yo;
}
async function miNombre() {
  try { const sg = await import("./seguridad"); if (sg.estadoEquipo && sg.estadoEquipo.nombre) return sg.estadoEquipo.nombre; } catch (e) {}
  return "Este PC";
}
/** Qué equipos montan este negocio (los antiguos: el que estaba marcado como montador). */
export const montanDe = (est) => Array.isArray(est && est.montan) ? est.montan : (est && est.montador && est.montador.id ? [est.montador.id] : []);
/** Orden de la cola: el que se pidió antes, primero (subir/bajar cambia cola.pedido). */
export const ordenCola = (carpetas) => (carpetas || []).filter(c => c.estado === "en cola").sort((a, b) => Date.parse((a.cola || {}).pedido || 0) - Date.parse((b.cola || {}).pedido || 0));
/** Segundos que tarda de media un montaje de n clips (de los últimos montajes de este negocio). */
export function mediaSegundos(est, nClips) {
  const t = ((est && est.tiempos) || []).filter(x => x && x.seg > 30);
  if (!t.length) return 120 + 60 * Math.max(1, nClips || 1);
  const porClip = t.reduce((a, x) => a + x.seg / Math.max(1, x.clips || 1), 0) / t.length;
  return Math.round(Math.max(60, porClip * Math.max(1, nClips || 1)));
}

/** El token de Google de la empresa (renovado si caducó), aunque el Studio esté en otro perfil. */
export async function tokenDeEmpresa(empresaId) {
  const alm = almacenDe(empresaId);
  let t = null; try { t = JSON.parse(alm.get("rds_yt_tokens") || "null"); } catch (e) {}
  if (!t) return null;
  if (t.access_token && t.expires_at && t.expires_at > Date.now() + 120000) return t.access_token;
  if (!t.refresh_token) return null;
  const r = await fetch(YT_BACKEND + "/api/auth/refresh", { method: "POST", headers: { "Content-Type": "application/json", ...(await cabecerasEquipo("POST", "/api/auth/refresh")) },
    body: JSON.stringify({ refreshToken: t.refresh_token }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.success || !d.access_token) return null;
  const nuevo = { ...t, access_token: d.access_token, expires_at: Date.now() + (d.expires_in || 3600) * 1000 };
  alm.set("rds_yt_tokens", JSON.stringify(nuevo));
  return nuevo.access_token;
}
// el código de la copia «-brutos» de OTRO perfil (getSyncCode da el del perfil abierto: «MAIN-<perfil>»)
const codigoBrutos = (perfil) => getSyncCode().slice(0, 36) + "-" + perfil + "-brutos";   // (el código base es un uuid de 36)
const tope = () => { try { return { signal: AbortSignal.timeout(25000) }; } catch (e) { return {}; } };
async function leer(perfil, token) {
  const r = await fetch(YT_BACKEND + "/api/datos?code=" + encodeURIComponent(codigoBrutos(perfil)), { headers: { Authorization: "Bearer " + token, ...(await cabecerasEquipo("GET", "/api/datos")), ...cabeceraDe(perfil) }, ...tope() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  recordar(perfil, j.updated_at, j.data);
  return j.data ? { ...estadoVacio(), ...j.data } : null;
}
/* (28-12, 4.193.1) la vuelta de cada minuto bajaba la copia entera de cada negocio aunque no hubiera cambiado nada (unas 3.800 al día,
 * 48 KB cada una de Carental): ahora se pregunta la fecha y, si es la misma, vale la última. Para CAMBIAR algo se sigue leyendo entera. */
const _ultima = {};                    // perfil -> { fecha, txt }
const recordar = (perfil, updated_at, data) => { const f = Date.parse(updated_at || "") || 0; if (f && data) _ultima[perfil] = { fecha: f, txt: JSON.stringify(data) }; else delete _ultima[perfil]; };
async function leerSiCambia(perfil, token) {
  const u = _ultima[perfil];
  if (u) {
    const r = await fetch(YT_BACKEND + "/api/datos?solo=fecha&code=" + encodeURIComponent(codigoBrutos(perfil)), { headers: { Authorization: "Bearer " + token, ...(await cabecerasEquipo("GET", "/api/datos")), ...cabeceraDe(perfil) }, ...tope() });
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.success && j.updated_at && Date.parse(j.updated_at) === u.fecha) return { ...estadoVacio(), ...JSON.parse(u.txt) };
  }
  return leer(perfil, token);
}
async function guardar(perfil, token, est) {
  const data = { ...est, guardado: new Date().toISOString() };
  const r = await fetch(YT_BACKEND + "/api/datos", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(await cabecerasEquipo("POST", "/api/datos")), ...cabeceraDe(perfil) },
    body: JSON.stringify({ code: codigoBrutos(perfil), data }), ...tope() });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  recordar(perfil, j.updated_at, data);
}
/** Un cambio sobre lo que hay AHORA en la nube (otro equipo o el móvil pudieron tocar la cola). */
async function cambiarEst(perfil, token, cambio) {
  const est = (await leer(perfil, token)) || estadoVacio();
  const nuevo = aplicarCambio(est, cambio);
  await guardar(perfil, token, nuevo);
  return nuevo;
}
const cambiarCarpeta = (perfil, token, id, patch) => cambiarEst(perfil, token, { tipo: "carpeta", carpeta: { id, ...patch } });
/** (18-12) varios cambios en UNA lectura y UNA escritura de la nube (la cuota de Supabase). */
async function cambiarVarios(perfil, token, cambios) {
  let est = (await leer(perfil, token)) || estadoVacio();
  for (const c of cambios) est = aplicarCambio(est, c);
  await guardar(perfil, token, est);
  return est;
}

/* (18-12, MDM Studio 0.14) CLASIFICAR SOLOS LOS CLIPS NUEVOS. Él: «que los clips que se suban al Drive se clasifiquen
 * solos en carpetas para montar, en cuanto se suban y sin pedir permiso… lo hace el equipo que esté disponible; con todo
 * apagado, espera… yo solo reviso (quitar, añadir y mover clips)».
 *  - Lo hace el equipo que monta el negocio (est.montan), en su vuelta de la cola, antes de montar.
 *  - Encendido por negocio (est.clasificar.on; desde «desde», para no clasificar los días viejos), o a mano para un día
 *    con «Clasificar ahora» (est.clasificar.pedir[día]).
 *  - Un día se clasifica cuando lleva ESPERA_SUBIDA sin clips nuevos (se suben de golpe desde el móvil).
 *  - Nuevos = ni en una carpeta, ni descartados, ni ya clasificados (est.clasificados: así, un clip que él saca de una
 *    carpeta no vuelve a entrar solo).
 *  - Las carpetas de ese día que aún no se mandaron a montar pueden recibir clips nuevos; las demás no se tocan.
 *  - Sus carpetas de otros días van de ejemplo (cómo agrupa y cómo las llama). Ver clon/clasificar.py. */
const ESPERA_SUBIDA = 20 * 60000;
const _clasifMirado = {}, _clasifFallo = {};
const uidC = () => "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const clasificaDia = (rel, dia) => dia ? String(rel).startsWith(dia + "/") : !String(rel).includes("/");
async function clasificarNuevos(n, token, est, yo) {
  const cf = est.clasificar || {};
  const pedidos = cf.pedir || {};
  const hayPedido = Object.keys(pedidos).length > 0;
  if ((!cf.on && !hayPedido) || !est.drive || !est.drive.id || !window.studioFS.colaClasificar) return null;
  if (!hayPedido && Date.now() - (_clasifMirado[n.id] || 0) < 3 * 60000) return null;
  _clasifMirado[n.id] = Date.now();
  const { driveBrutos } = await import("./brutos_drive");
  const dias = await driveBrutos(est.drive.id, token);
  const usados = new Set([...(est.descartados || []), ...Object.keys(est.clasificados || {})]);
  (est.carpetas || []).forEach(c => (c.clips || []).forEach(r => usados.add(r)));
  const desde = Date.parse(cf.desde || 0) || 0;
  for (const d of dias) {
    const dia = d.rel || "";
    const pedido = pedidos[dia];
    if (!pedido && Date.now() - (_clasifFallo[n.id + "|" + dia] || 0) < 30 * 60000) continue;   // falló hace poco
    const nuevos = d.brutos.filter(b => !usados.has(b.rel) && (pedido || (Date.parse(b.fecha || 0) || 0) >= desde));
    if (!nuevos.length) {
      if (pedido) { const p = { ...pedidos }; delete p[dia]; return await cambiarVarios(n.id, token, [{ tipo: "clasificar", clasificar: { pedir: p, ultimo: { fecha: new Date().toISOString(), dia, creadas: 0, anadidos: 0, sin: 0, nada: true } } }]); }
      continue;
    }
    const ultimo = Math.max(...nuevos.map(b => Date.parse(b.fecha || 0) || 0));
    if (!pedido && Date.now() - ultimo < ESPERA_SUBIDA) { avisarCola("Clips nuevos de " + n.nombre + " subiéndose: se clasifican cuando acabe la subida"); continue; }
    const abiertas = (est.carpetas || []).filter(c => (c.estado || "nuevo") === "nuevo" && !c.cola && (c.clips || []).length && c.clips.some(r => clasificaDia(r, dia)));
    const porRel = {}; d.brutos.forEach(b => { porRel[b.rel] = b; });
    const vistos = new Set();
    const items = [...nuevos, ...abiertas.flatMap(c => c.clips.map(r => porRel[r]).filter(Boolean))]
      .filter(b => !vistos.has(b.rel) && vistos.add(b.rel)).map(b => ({ id: b.driveId, rel: b.rel, bytes: b.bytes }));
    const ejemplos = (est.carpetas || []).filter(c => !abiertas.includes(c) && (c.clips || []).length).slice(0, 14).map(c => ({ nombre: c.nombre, clips: c.clips }));
    const entrada = { nombre: n.nombre + " · " + (dia || "sueltos"), negocio: n.nombre, clips: nuevos.map(b => b.rel),
      existentes: abiertas.map(c => ({ id: c.id, nombre: c.nombre, clips: c.clips })), ejemplos };
    anotar("clasificar: " + nuevos.length + " clip(s) nuevos de " + n.nombre + " · " + (dia || "sueltos"));
    avisarCola("Clasificando " + nuevos.length + " clip(s) nuevos de " + n.nombre);
    const modelo = "";   // (4.180.0) lo elige el clon: Sonnet 5.6 clasifica igual que Opus (prueba a ciegas del 22-12) y gasta la mitad
    const r = await window.studioFS.colaClasificar(n.id, n.nombre, token, items, entrada, modelo).catch(e => ({ ok: false, error: e.message }));
    if (r && (r.esperar || r.sinClon)) return null;
    const token2 = (await tokenDeEmpresa(n.padre).catch(() => null)) || token;
    const ahora = new Date().toISOString();
    if (!r || !r.ok) {
      _clasifFallo[n.id + "|" + dia] = Date.now();
      anotar("clasificar: falló con " + n.nombre + " · " + (dia || "sueltos") + ": " + ((r && r.error) || "sin respuesta"));
      const p = { ...pedidos }; delete p[dia];
      return await cambiarVarios(n.id, token2, [{ tipo: "clasificar", clasificar: { pedir: p, error: { fecha: ahora, dia, error: String((r && r.error) || "sin respuesta").slice(0, 300) } } }]);
    }
    // lo que decidió, en UNA escritura (sobre lo que haya AHORA en la nube: él pudo tocar algo mientras tanto)
    const fresca = (await leer(n.id, token2)) || estadoVacio();
    const ocupados = new Set([...(fresca.descartados || [])]); (fresca.carpetas || []).forEach(c => (c.clips || []).forEach(x => ocupados.add(x)));
    const cambios = [], clasif = {};
    let creadas = 0, anadidos = 0;
    const montar = !!cf.montar;
    for (const c of r.salida.carpetas || []) {
      const clips = (c.clips || []).filter(x => !ocupados.has(x));
      if (!clips.length) continue;
      const ex = c.id_existente && (fresca.carpetas || []).find(x => x.id === c.id_existente && (x.estado || "nuevo") === "nuevo" && !x.cola);
      if (ex) {
        cambios.push({ tipo: "carpeta", carpeta: { id: ex.id, clips: [...ex.clips, ...clips], auto: { ...(ex.auto || {}), anadidos: [...((ex.auto || {}).anadidos || []), ...clips], fecha_anadidos: ahora } } });
        anadidos += clips.length; clips.forEach(x => { clasif[x] = { fecha: ahora, carpeta: ex.id }; });
        continue;
      }
      const id = uidC();
      cambios.push({ tipo: "carpeta", carpeta: { id, nombre: String(c.nombre || "Vídeo sin nombre").slice(0, 80), clips, creada: ahora,
        auto: { fecha: ahora, por_que: String(c.por_que || "").slice(0, 300), equipo: yo },
        ...(montar ? { estado: "en cola", cola: { pedido: ahora, desde: "clasificador" } } : {}) } });
      creadas++; clips.forEach(x => { clasif[x] = { fecha: ahora, carpeta: id }; });
    }
    for (const s of r.salida.sin_carpeta || []) if (!clasif[s.clip]) clasif[s.clip] = { fecha: ahora, sin: String(s.por_que || "").slice(0, 160) };
    nuevos.forEach(b => { if (!clasif[b.rel]) clasif[b.rel] = { fecha: ahora, sin: "no se colocó" }; });
    const p = { ...((fresca.clasificar || {}).pedir || {}) }; delete p[dia];
    const sin = nuevos.filter(b => clasif[b.rel].sin).length;
    cambios.push({ tipo: "clasificados", clasificados: clasif });
    cambios.push({ tipo: "clasificar", clasificar: { pedir: p, error: null, ultimo: { fecha: ahora, dia, creadas, anadidos, sin, clips: nuevos.length } } });
    let fin = fresca; for (const c of cambios) fin = aplicarCambio(fin, c);
    await guardar(n.id, token2, fin);
    const resumen = (creadas ? creadas + (creadas === 1 ? " vídeo nuevo" : " vídeos nuevos") : "") + (anadidos ? (creadas ? " y " : "") + anadidos + " clip(s) a carpetas que ya estaban" : "") + (sin ? " · " + sin + " sin carpeta" : "");
    anotar("clasificar: " + n.nombre + " · " + (dia || "sueltos") + ": " + (resumen || "nada que juntar"));
    try { const { avisar } = await import("./avisos"); avisar("Clips clasificados · " + n.nombre, (resumen || "Nada que juntar") + (montar ? ": ya están en la cola de montaje" : ": revísalos en Brutos"), "clasif" + n.id + dia); } catch (e) {}
    return fin;                                   // un día por vuelta
  }
  return null;
}

/* ---------------- lo que hace la cola en ESTE PC, para enseñarlo en Brutos al momento ---------------- */
export let estadoCola = { texto: "", cuando: 0 };
function avisarCola(t) { estadoCola = { texto: t, cuando: Date.now() }; try { window.dispatchEvent(new Event("rs-cola-estado")); } catch (e) {} }
let ultimoAviso = "";
const anotar = (t) => { try { if (t !== ultimoAviso && window.studioFS && window.studioFS.registro) window.studioFS.registro("cola", t); } catch (e) {} ultimoAviso = t; avisarCola(t.replace(/^cola: /, "")); };

/** Señales de vida de este PC en el negocio (cada 5 min) y, la primera vez, pasar el «montador» viejo a la lista nueva. */
const _visto = {};
async function senales(n, token, est, yo) {
  const mio = est && est.equipos && est.equipos[yo];
  const migrar = !Array.isArray(est && est.montan);
  if (!migrar && mio && Date.now() - Date.parse(mio.visto || 0) < 300000) return est;
  if (!migrar && Date.now() - (_visto[n.id] || 0) < 300000) return est;
  _visto[n.id] = Date.now();
  const nombre = await miNombre();
  try {
    let e2 = await cambiarEst(n.id, token, { tipo: "equipo", id: yo, equipo: { nombre, visto: new Date().toISOString() } });
    if (!Array.isArray(e2.montan)) {
      const montan = montanDe(e2).slice();
      if (esMontadorViejo() && !montan.includes(yo)) montan.push(yo);
      e2 = await cambiarEst(n.id, token, { tipo: "montan", montan });
    }
    return e2;
  } catch (e) { return est; }
}

/** Mientras monta: el progreso a la nube cada 20 s (para el móvil y el otro PC; este PC lo ve al momento). */
function subirProgreso(n, token, c, nClips, est) {
  let ultimo = -1;
  const t = setInterval(async () => {
    try {
      const m = await window.studioFS.colaOcupada();
      const en = m && m.montando;
      if (!en || en.id !== c.id) return;
      const frac = Math.round((en.frac || 0) * 100) / 100;
      if (frac === ultimo) return;
      ultimo = frac;
      const seg = (Date.now() - en.inicio) / 1000;
      const quedan = frac >= .08 ? seg / frac * (1 - frac) : Math.max(30, mediaSegundos(est, nClips) - seg);
      await cambiarCarpeta(n.id, token, c.id, { cola: { ...(c.cola || {}), progreso: { frac, paso: en.paso || "", quedan: Math.round(quedan), act: new Date().toISOString() } } });
    } catch (e) {}
  }, 20000);
  return () => clearInterval(t);
}

/** (4.47.7) El proyecto del RandomEditor de una carpeta montada aquí, a Drive. Devuelve { id, md5, fecha } o null. */
const _subidoYa = {}, _alMovil = {};
async function subirProyecto(n, token, carpetaId, nombre) {
  if (!window.studioFS || !window.studioFS.colaSubirProyecto) return null;
  try {
    const x = await window.studioFS.colaSubirProyecto(n.id, n.nombre, nombre, carpetaId, token);
    if (x && x.ok) return { id: x.id, md5: x.md5, fecha: x.fecha };
    if (x && x.error && !x.noEsta) anotar("cola: no se pudo subir a Drive el proyecto «" + nombre + "»: " + x.error);
  } catch (e) {}
  return null;
}

async function unaVuelta() {
  if (!window.studioFS || !window.studioFS.colaMontar) return;
  const yo = await miEquipoId();
  if (!yo) return;
  const oc = await window.studioFS.colaOcupada().catch(() => ({}));
  for (const n of PERFILES.filter(p => p.tipo === "negocio" && p.activo)) {
    const token = await tokenDeEmpresa(n.padre).catch(() => null);
    if (!token) { anotar("cola: sin la sesión de Google de la empresa de " + n.nombre + " en este equipo (entra una vez en el negocio)"); continue; }
    let est; try { est = await leerSiCambia(n.id, token); } catch (e) { anotar("cola: no se pudo leer la cola de " + n.nombre + ": " + e.message); continue; }
    est = await senales(n, token, est || estadoVacio(), yo);
    _salidas[n.id] = est.salida || null;      // (4.44.0) la carpeta de Drive de sus terminados, para la subida de fondo
    try { _mp4s[n.id] = (await import("./montajes_drive")).mp4sDe(est); } catch (e) {}
    if (_montaEste[n.id] !== montanDe(est).includes(yo)) { _montaEste[n.id] = montanDe(est).includes(yo); try { window.dispatchEvent(new Event("rs-disponible-perfiles")); } catch (e) {} }
    // una carpeta «montando» de este PC que ya no monta (la app se cerró o se actualizó a mitad), o con más de 3 h, vuelve a la cola
    for (const x of est.carpetas || []) {
      if (x.estado !== "montando" || !x.cola) continue;
      const mia = x.cola.montador === yo && !(oc.montando && oc.montando.id === x.id);
      const vieja = x.cola.empezado && Date.now() - Date.parse(x.cola.empezado) > 3 * 3600000;
      if (mia || vieja) { try { est = await cambiarCarpeta(n.id, token, x.id, { estado: "en cola", error: null, cola: { ...x.cola, montador: null, progreso: null } }); anotar("cola: «" + x.nombre + "» se había quedado a medias: vuelve a la cola"); } catch (e) {} }
    }
    // (4.47.7) los que montó este equipo antes de que el proyecto viajase por Drive (las 4 de Carental del 6-12)
    for (const x of est.carpetas || []) {
      if (x.estado !== "montado" || !x.cola || x.cola.montador !== yo || !x.resultado || !x.resultado.proyecto || x.resultado.proyecto_drive || _subidoYa[x.id]) continue;
      _subidoYa[x.id] = true;
      const pd = await subirProyecto(n, token, x.id, x.resultado.proyecto);
      if (pd) { try { est = await cambiarCarpeta(n.id, token, x.id, { resultado: { ...x.resultado, proyecto_drive: pd } }); anotar("cola: proyecto de «" + x.nombre + "» subido a Drive (para editarlo en otro equipo)"); } catch (e) {} }
    }
    // (4.48.0) los montados aquí en las últimas 2 semanas, al RandomEditor del móvil (una vez por sesión; si ya están, no cambia nada)
    for (const x of est.carpetas || []) {
      if (x.estado !== "montado" || !x.cola || x.cola.montador !== yo || !x.resultado || !x.resultado.proyecto || _alMovil[x.id]) continue;
      if (Date.now() - Date.parse(x.cola.terminado || 0) > 14 * 86400000) continue;
      _alMovil[x.id] = true;
      try { (await import("./movil_pc")).publicarMontado(x.resultado.proyecto, n.id); } catch (e) {}
    }
    // (13-12, 4.114.0) los vídeos montados, a Drive: por revisar → (Revisado) → a los terminados. Lo hace cualquier equipo
    // que tenga el vídeo (y el paso a los terminados, cualquiera). Ver montajes_drive.js
    try {
      const M = await import("./montajes_drive");
      est = await M.sincronizarMontajes(n, token, est, { yo, anotar, tokenFresco: () => tokenDeEmpresa(n.padre).catch(() => null),
        cambiarCarpeta: async (id, patch) => cambiarCarpeta(n.id, (await tokenDeEmpresa(n.padre).catch(() => null)) || token, id, patch) });
      _mp4s[n.id] = M.mp4sDe(est);
    } catch (e) { anotar("montajes: " + (e.message || e)); }
    if (!montanDe(est).includes(yo)) continue;                 // este equipo no monta este negocio
    // (5-12) las que fallaron porque el equipo no tenía el montaje («can't open file … clon.py») vuelven solas a la cola
    // en cuanto este equipo ya lo tiene (las 4 de Carental del 5-12)
    if (oc.puede) for (const x of est.carpetas || []) {
      if (x.estado !== "error" || !/clon\.py/.test(String(x.error || "")) || !/can't open file|No such file/i.test(String(x.error || ""))) continue;
      try { est = await cambiarCarpeta(n.id, token, x.id, { estado: "en cola", error: null, cola: { ...(x.cola || {}), montador: null, progreso: null, pedido: (x.cola && x.cola.pedido) || new Date().toISOString() } }); anotar("cola: «" + x.nombre + "» vuelve a la cola (falló porque faltaba el montaje)"); } catch (e) {}
    }
    // (18-12, MDM Studio 0.14) antes de montar: los clips nuevos de Drive, a sus carpetas (si el negocio lo tiene encendido)
    if (!oc.montando && !oc.clasificando && oc.puede !== false && !window.__rsActualizacionEsperando) {
      let hecho = null;
      try { hecho = await clasificarNuevos(n, token, est, yo); } catch (e) { anotar("clasificar: " + (e.message || e)); }
      if (hecho) return;                          // una tarea por vuelta: lo que clasificó (y lo que mande a montar) va en la siguiente
    }
    if (oc.clasificando) { avisarCola("Clasificando clips nuevos: " + (oc.clasificando.paso || "")); continue; }
    const siguiente = ordenCola(est.carpetas)[0];
    if (!siguiente) { if (!oc.montando) avisarCola("Libre · no hay nada en cola de " + n.nombre); continue; }
    if (oc.montando) { anotar("cola: hay carpetas en cola de " + n.nombre + ": empiezan cuando acabe «" + oc.montando.nombre + "»"); continue; }
    // (5-12, 4.47.1) un equipo sin el programa de montaje no coge nada (antes la cogía y fallaba: «can't open file clon.py»);
    // se las quedan los demás equipos disponibles. El programa le llega solo del portátil (clonkit.cjs)
    // (4.47.3) con una versión nueva esperando, no se empieza otra: se actualiza en el hueco y luego sigue la cola
    if (window.__rsActualizacionEsperando) { avisarCola("Hay una versión nueva: se instala y luego sigue la cola"); continue; }
    if (oc.puede === false) { avisarCola("Este equipo aún no tiene el programa de montaje: le llega solo del portátil por Drive"); continue; }
    // (4-12, 4.44.0) ya no espera a Roblox Studio: monta a la vez que las historias
    const c = siguiente;
    // reservar: se marca «montando» con este equipo y se vuelve a leer para ver que nadie se adelantó
    await cambiarCarpeta(n.id, token, c.id, { estado: "montando", error: null, cola: { ...(c.cola || {}), montador: yo, empezado: new Date().toISOString(), progreso: { frac: 0, paso: "Empezando", quedan: mediaSegundos(est, c.clips.length), act: new Date().toISOString() } } });
    const otra = ((await leer(n.id, token)) || estadoVacio()).carpetas.find(x => x.id === c.id);
    if (!otra || !otra.cola || otra.cola.montador !== yo) continue;
    anotar("cola: montando «" + c.nombre + "» de " + n.nombre);
    // los clips de Drive que lleva (sus ids salen de la lista de Drive del negocio)
    let items = [];
    if (est.drive && est.drive.id) {
      try {
        const { driveBrutos } = await import("./brutos_drive");
        const porRel = {}; (await driveBrutos(est.drive.id, token)).forEach(d => d.brutos.forEach(b => { porRel[b.rel] = b; }));
        items = c.clips.map(r => porRel[r]).filter(Boolean).map(b => ({ id: b.driveId, rel: b.rel, bytes: b.bytes }));
      } catch (e) { await cambiarCarpeta(n.id, token, c.id, { estado: "error", error: "No se pudo leer Drive: " + e.message, cola: { ...(otra.cola || {}), progreso: null } }); continue; }
    }
    const inicio = Date.now();
    const pararProgreso = subirProgreso(n, token, otra, c.clips.length, est);
    let r;
    try {
      const tipo = await (await import("./mdm/studio_puente")).nichoMdm(n.id).catch(() => null);   // (4.179.0) la receta de su sector
      r = await window.studioFS.colaMontar(n.id, n.nombre, otra, token, items, (() => { try { return (localStorage.getItem("rds_modelo_brutos") || "").replace(/-5-5$/, "-5-6"); } catch (e) { return ""; } })(), tipo);
    } finally { pararProgreso(); }
    const token2 = (await tokenDeEmpresa(n.padre).catch(() => null)) || token;   // (un montaje largo: el token pudo caducar)
    if (r && (r.esperar || r.sinClon)) { await cambiarCarpeta(n.id, token2, c.id, { estado: "en cola", cola: { ...(otra.cola || {}), montador: null, progreso: null } }); return; }
    const fin = r && r.carpeta;
    const cola = { ...(otra.cola || {}), progreso: null, terminado: new Date().toISOString() };
    // (4.47.7) su proyecto del RandomEditor, a Drive: así se edita desde cualquier equipo (antes solo existía en este)
    let resultado = (fin && fin.resultado) || null;
    if (r && r.ok && resultado && resultado.proyecto) { const pd = await subirProyecto(n, token2, c.id, resultado.proyecto); if (pd) resultado = { ...resultado, proyecto_drive: pd }; }
    // (4.48.0) y al RandomEditor del móvil: así se revisa y se le meten 2 cortes desde el móvil
    if (r && r.ok && resultado && resultado.proyecto) { try { (await import("./movil_pc")).publicarMontado(resultado.proyecto, n.id); } catch (e) {} }
    // (MDM Studio 0.5) su vídeo de MDM Studio pasa solo a «Montado» (el elegido en la carpeta, o el de su mismo título)
    let mdm = {};
    if (r && r.ok) { try { const vm = await (await import("./mdm/studio_puente")).marcarMdm(n.id, otra, "montado"); if (vm) mdm = { mdm_video: vm.id, mdm_fase: vm.fase }; } catch (e) {} }
    await cambiarCarpeta(n.id, token2, c.id, r && r.ok
      ? { estado: "montado", resultado, error: null, cola, ...mdm }
      : { estado: "error", error: (r && r.error) || (fin && fin.error) || "El montaje no acabó", cola });
    if (r && r.ok) { try { await cambiarEst(n.id, token2, { tipo: "tiempo", tiempo: { seg: Math.round((Date.now() - inicio) / 1000), clips: c.clips.length, equipo: yo } }); } catch (e) {} }
    anotar("cola: «" + c.nombre + "» " + (r && r.ok ? "montado" : "con error: " + ((r && r.error) || (fin && fin.error) || "el montaje no acabó")));
    // (29-11) aviso al móvil: el vídeo está listo para revisar (o falló)
    try { const { avisar } = await import("./avisos"); avisar(r && r.ok ? "Vídeo montado · " + n.nombre : "El montaje falló · " + n.nombre,
      r && r.ok ? "«" + c.nombre + "» está listo para revisar en el RandomEditor" : "«" + c.nombre + "»: " + String((r && r.error) || "mira Brutos").slice(0, 160), "cola" + c.id); } catch (e) {}
    return;                                     // una carpeta por vuelta
  }
}

let vuelta = null, ocupadoVuelta = false;
async function darVuelta() {
  if (ocupadoVuelta) return; ocupadoVuelta = true;
  try { await unaVuelta(); } catch (e) { anotar("cola: fallo al mirar la cola: " + (e.message || e)); }
  ocupadoVuelta = false;
}
/** Mirar la cola ya (al activar un equipo o mandar algo a montar), sin esperar al minuto. */
/** (4.48.1) Los clips en Drive de la carpeta de un negocio que dio ese proyecto, para volver a bajarlos a este PC (el
 *  RandomEditor del móvil pide un vídeo cuyos clips ya se borraron de aquí con el visto bueno). { token, items } o null. */
export async function clipsEnDrive(perfilId, nombreProyecto) {
  const n = PERFILES.find(p => p.id === perfilId && p.tipo === "negocio");
  if (!n) return null;
  const token = await tokenDeEmpresa(n.padre);
  if (!token) return null;
  const est = await leer(n.id, token);
  if (!est || !est.drive || !est.drive.id) return null;
  const c = (est.carpetas || []).find(x => x.resultado && x.resultado.proyecto === nombreProyecto);
  if (!c) return null;
  const { driveBrutos } = await import("./brutos_drive");
  const porRel = {}; (await driveBrutos(est.drive.id, token)).forEach(d => d.brutos.forEach(b => { porRel[b.rel] = b; }));
  return { token, items: (c.clips || []).map(r => porRel[r]).filter(Boolean).map(b => ({ id: b.driveId, rel: b.rel, bytes: b.bytes })) };
}

export function mirarColaYa() { if (window.studioFS && window.studioFS.colaMontar) { for (const k in _visto) delete _visto[k]; setTimeout(darVuelta, 300); } }
/** Arranca la vuelta de cada minuto (en todos los PCs; solo monta si el negocio tiene este equipo en su lista). */
export function iniciarCola() {
  if (vuelta || !window.studioFS) return;
  vuelta = setInterval(darVuelta, 60000);
  setTimeout(darVuelta, 15000);                 // la primera vuelta al poco de abrir, no al minuto
  // (MDM Studio 0.6) y las tandas de ideas de Claude de MDM (lunes y jueves)
  import("./mdm/studio_puente").then(m => { m.iniciarIdeasMdm(); m.iniciarMaggiMdm(); }).catch(() => {});   // (MDM 0.21.0) y Claudie contesta los reportes
}
