/* (22-12, 4.177.0) LA FUSIÓN de los datos de un perfil entre equipos (portátil, Ordenador, móvil). Funciones puras: las
 * usa Principal.jsx y las comprueba tools/prueba_fusion.mjs con dos y tres equipos de mentira.
 *
 * Reglas:
 *  - cada cosa se junta por su id y gana la versión con «updatedAt» más reciente; en empate, la misma en todos los equipos;
 *  - lo borrado deja una lápida { id, kind, at } y no vuelve salvo que se haya tocado después;
 *  - la papelera tiene sus propias lápidas (kind «trash»): las de los vídeos la vaciaban sola en cada sincronización;
 *  - el orden de las tarjetas lo manda quien ordenó el último («ordenAt»): antes cada equipo ponía lo suyo primero y los dos
 *    subían el estado entero cada 20 s sin parar;
 *  - la huella no depende del orden, ni de listas plegadas, ni del orden de las claves (la base de datos las reordena). */

export const TOMB_TTL = 45*24*60*60*1000;   // las lápidas se olvidan a los 45 días

/** JSON siempre igual para el mismo contenido (claves ordenadas). */
export function estable(v) {
  if (v === null || typeof v !== "object") { const s = JSON.stringify(v); return s === undefined ? "null" : s; }
  if (Array.isArray(v)) return "[" + v.map(estable).join(",") + "]";
  return "{" + Object.keys(v).filter(k => v[k] !== undefined && typeof v[k] !== "function").sort()
    .map(k => JSON.stringify(k) + ":" + estable(v[k])).join(",") + "}";
}
const porId = (a, b) => (String(a && a.id) < String(b && b.id) ? -1 : 1);
const lista = (x) => Array.isArray(x) ? x.filter(Boolean) : [];

/** La huella de lo que se sincroniza: dos equipos con lo mismo dan la misma. */
export function huella(s) {
  return estable({
    videos: lista(s.videos).slice().sort(porId), trash: lista(s.trash).slice().sort(porId), formats: s.formats || {},
    taskLists: lista(s.taskLists).slice().sort(porId).map(l => { const { collapsed, ...r } = l; return { ...r, tasks: lista(l.tasks).slice().sort(porId) }; }),
    dailyArchive: s.dailyArchive || {}, tagTemplates: lista(s.tagTemplates).slice().sort(porId), subHistory: s.subHistory || [],
    promptTemplates: lista(s.promptTemplates).slice().sort(porId), goals: s.goals || null, ordenAt: s.ordenAt || 0,
  });
}

/** Quita lápidas caducadas y repetidas: una por (tipo, id), la más reciente. */
// (1-12) al juntar dos equipos se sumaban sin quitar repetidas: RandomHistorias llegó a 101.302 (6 distintas, 5,4 MB)
export function pruneTombs(tombs) {
  const now = Date.now(), uno = new Map();
  for (const t of (tombs||[])) {
    if (!t || !t.id || (now-(t.at||0)) >= TOMB_TTL) continue;
    const k = (t.kind||"") + "\u0000" + t.id, prev = uno.get(k);
    if (!prev || (t.at||0) > (prev.at||0)) uno.set(k, t);
  }
  return [...uno.values()].sort((a, b) => (a.at||0)-(b.at||0) || porId(a, b));
}

const tsDe = (i) => i.updatedAt || i.createdAt || 0;
const tsPapelera = (i) => i.deletedAt || tsDe(i);
const lapidas = (a, b, vale) => {
  const m = {};
  [...(a||[]), ...(b||[])].forEach(t => { if (t && t.id && vale(t.kind || "item")) m[t.id] = Math.max(m[t.id]||0, t.at||0); });
  return m;
};
/** Junta dos listas por id. */
export function mergeById(localArr, remoteArr, tombs, ts = tsDe) {
  const byId = new Map();
  const mirar = (item) => {
    if (!item || !item.id) return;
    const prev = byId.get(item.id);
    if (!prev) { byId.set(item.id, item); return; }
    const a = ts(item), b = ts(prev);
    // (30-11) en empate decide el contenido, igual en todos los equipos
    if (a > b || (a === b && item !== prev && estable(item) > estable(prev))) byId.set(item.id, item);
  };
  lista(localArr).forEach(mirar); lista(remoteArr).forEach(mirar);
  return [...byId.values()].filter(item => { const at = tombs[item.id]; return !(at && at >= ts(item)); });   // borrado después de tocarlo: fuera
}

/** Pone una lista en el orden de otra; lo que no está allí, detrás y por antigüedad. */
export function ordenarComo(arr, ref) {
  const pos = new Map(lista(ref).map((x, i) => [x.id, i]));
  return arr.slice().sort((a, b) => {
    const i = pos.has(a.id) ? pos.get(a.id) : Infinity, j = pos.has(b.id) ? pos.get(b.id) : Infinity;
    if (i !== j) return i < j ? -1 : 1;
    return i !== Infinity ? 0 : (a.createdAt||0)-(b.createdAt||0) || porId(a, b);
  });
}
// ¿de quién es el orden que vale? Del que ordenó el último; si no se sabe, el mismo en todos los equipos
function ordenDe(s, r, clave) {
  const a = s.ordenAt||0, b = r.ordenAt||0;
  if (a !== b) return a > b ? s[clave] : r[clave];
  const ids = (x) => lista(x).map(y => y.id).join("|");
  return ids(s[clave]) >= ids(r[clave]) ? s[clave] : r[clave];
}

/** Listas de tareas: cada lista se junta y dentro se juntan sus tareas. */
export function mergeTaskLists(localLists, remoteLists, localTombs, remoteTombs) {
  const deListas = lapidas(localTombs, remoteTombs, k => k === "list"), deTareas = lapidas(localTombs, remoteTombs, k => k !== "list" && k !== "trash");
  const map = new Map();
  lista(localLists).forEach(l => { if (l.id) map.set(l.id, { ...l, tasks: mergeById(l.tasks, [], deTareas) }); });
  lista(remoteLists).forEach(l => {
    if (!l.id) return;
    const prev = map.get(l.id);
    if (!prev) { map.set(l.id, { ...l, tasks: mergeById([], l.tasks, deTareas) }); return; }
    prev.tasks = mergeById(prev.tasks, l.tasks, deTareas).sort((a, b) => (a.createdAt||0)-(b.createdAt||0) || porId(a, b));
    // nombre y demás: la más reciente (en empate, la misma en los dos). Plegada o no, lo de cada equipo
    const meta = (x) => estable({ n: x.name, f: !!x.fixed });
    if ((l.updatedAt||0) > (prev.updatedAt||0) || ((l.updatedAt||0) === (prev.updatedAt||0) && meta(l) > meta(prev)))
      { prev.name = l.name; prev.updatedAt = l.updatedAt; prev.fixed = l.fixed; }
  });
  return [...map.values()].filter(l => { const at = deListas[l.id]; return l.fixed || !(at && at >= (l.updatedAt||0)); });
}

/** Lo hecho cada semana, sin repetidos (título + día). */
export function mergeDailyArchive(a, b) {
  const out = {};
  new Set([...Object.keys(a||{}), ...Object.keys(b||{})]).forEach(wk => {
    const visto = new Set(), todo = [];
    [...((a&&a[wk])||[]), ...((b&&b[wk])||[])].forEach(it => {
      if (!it || !it.title) return;
      const k = it.title + "|" + (it.doneAt ? new Date(it.doneAt).toDateString() : "");
      if (!visto.has(k)) { visto.add(k); todo.push(it); }
    });
    if (todo.length) out[wk] = todo.sort((x, y) => (x.doneAt||0)-(y.doneAt||0) || (x.title < y.title ? -1 : 1));
  });
  return out;
}

/** Un objeto { clave: entrada } (los formatos): entrada a entrada, con sus lápidas. */
function mergeMapa(a, b, tombs) {
  const out = {};
  [...new Set([...Object.keys(a||{}), ...Object.keys(b||{})])].sort().forEach(k => {
    const x = (a||{})[k], y = (b||{})[k];
    const g = !x ? y : !y ? x : (x.updatedAt||0) !== (y.updatedAt||0) ? ((x.updatedAt||0) > (y.updatedAt||0) ? x : y) : (estable(x) >= estable(y) ? x : y);
    if (g && !(tombs[k] && tombs[k] >= (g.updatedAt||1))) out[k] = g;
  });
  return out;
}
/** Plantillas (etiquetas y prompts): por nombre. */
function mergePlantillas(a, b, tombs) {
  const m = new Map();
  [...lista(a), ...lista(b)].forEach(t => {
    if (!t.name) return;
    const p = m.get(t.name);
    if (!p || (t.updatedAt||0) > (p.updatedAt||0) || ((t.updatedAt||0) === (p.updatedAt||0) && estable(t) > estable(p))) m.set(t.name, t);
  });
  return [...m.values()].filter(t => !(tombs[t.name] && tombs[t.name] >= (t.updatedAt||1))).sort((x, y) => x.name < y.name ? -1 : 1);
}

/** Junta el estado de aquí (s) con el de la nube (r). arreglar: lo que Principal hace con cada vídeo (formatos v2, checklist). */
export function fusionar(s, r, { esV2 = () => true, arreglar = (v) => v } = {}) {
  const T = (vale) => lapidas(s.tombstones, r.tombstones, vale);
  const videos = mergeById(s.videos, r.videos, T(k => !["trash", "task", "list", "format", "tag", "prompt"].includes(k)));
  const vivos = new Map(videos.map(v => [v.id, tsDe(v)]));
  // un vídeo recuperado no se queda además en la papelera
  const trash = mergeById(s.trash, r.trash, T(k => k === "trash"), tsPapelera).filter(v => !(vivos.has(v.id) && vivos.get(v.id) >= tsPapelera(v)));
  const enPapelera = new Set(trash.map(v => v.id));
  const lv2 = esV2(s.formats), rv2 = esV2(r.formats);
  let formats = lv2 !== rv2 ? (lv2 ? s.formats : r.formats) : mergeMapa(s.formats, r.formats, T(k => k === "format"));
  if (!Object.keys(formats || {}).length) formats = s.formats || r.formats || {};
  const subs = {};
  [...(s.subHistory||[]), ...(r.subHistory||[])].forEach(p => {
    if (!p || p.t == null) return;
    const k = Math.round(p.t/60000);
    if (!subs[k] || estable(p) > estable(subs[k])) subs[k] = p;
  });
  const goals = (() => {
    const a = s.goals, b = r.goals;
    if (!a || !b) return a || b || null;
    const mayor = (x, y, f) => !x ? y : !y ? x : f(x) !== f(y) ? (f(x) > f(y) ? x : y) : (estable(x) >= estable(y) ? x : y);
    const daily = { ...(a.daily||{}) };
    Object.entries(b.daily||{}).forEach(([k, v]) => { daily[k] = mayor(daily[k], v, x => (x && x.views) || 0); });
    return { cfg: mayor(a.cfg, b.cfg, x => x.updatedAt||0) || null, rpm: mayor(a.rpm, b.rpm, x => x.at||0) || null, daily, dailyAt: Math.max(a.dailyAt||0, b.dailyAt||0) };
  })();
  const listas = ordenarComo(mergeTaskLists(s.taskLists, r.taskLists, s.tombstones, r.tombstones), ordenDe(s, r, "taskLists"))
    .sort((a, b) => (b.fixed?1:0)-(a.fixed?1:0));   // la diaria, siempre la primera
  return {
    videos: ordenarComo(videos.filter(v => !enPapelera.has(v.id)), ordenDe(s, r, "videos")).map(v => arreglar(v, formats)),
    trash: trash.sort((a, b) => tsPapelera(b)-tsPapelera(a) || porId(a, b)).map(v => arreglar(v, formats)),
    formats, taskLists: listas, tombstones: pruneTombs([...(s.tombstones||[]), ...(r.tombstones||[])]),
    dailyArchive: mergeDailyArchive(s.dailyArchive, r.dailyArchive),
    tagTemplates: mergePlantillas(s.tagTemplates, r.tagTemplates, T(k => k === "tag")),
    promptTemplates: mergePlantillas(s.promptTemplates, r.promptTemplates, T(k => k === "prompt")),
    subHistory: Object.values(subs).sort((a, b) => a.t-b.t), goals, ordenAt: Math.max(s.ordenAt||0, r.ordenAt||0),
  };
}

/** ¿Han cambiado de orden los que están en las dos listas? */
export function otroOrden(a, b) {
  const enB = new Set(lista(b).map(x => x.id)), enA = new Set(lista(a).map(x => x.id));
  return lista(a).filter(x => enB.has(x.id)).map(x => x.id).join("|") !== lista(b).filter(x => enA.has(x.id)).map(x => x.id).join("|");
}

/* DESHACER y REHACER: se aplica al estado de AHORA solo lo que cambió entre «de» y «a» (dos fotos seguidas del historial).
 * Antes se ponía la foto entera: lo deshecho volvía a la versión nueva al sincronizar (o desaparecía para siempre si era un
 * borrado) y se perdía lo que hubiera llegado mientras de otro equipo. Todo lo que vuelve lleva la hora de ahora. */
function deshacerLista(cur, de, a, kind, ahora, fuera, dentro, marca) {
  const D = new Map(lista(de).map(x => [x.id, x])), A = new Map(lista(a).map(x => [x.id, x]));
  let out = lista(cur).filter(x => { const quitar = D.has(x.id) && !A.has(x.id); if (quitar) fuera.push({ id: x.id, kind }); return !quitar; });
  const hay = new Map(out.map((x, i) => [x.id, i]));
  A.forEach((x, id) => {
    const antes = D.get(id);
    if (antes && estable(antes) === estable(x)) return;                  // no lo tocó ese cambio
    const nuevo = marca(x, antes, hay.has(id) ? out[hay.get(id)] : null);
    if (hay.has(id)) out[hay.get(id)] = nuevo;
    else if (!antes) { dentro.push({ id, kind }); out.push(nuevo); }
  });
  return otroOrden(de, a) || lista(a).length > lista(de).length ? ordenarComo(out, a) : out;
}
export function aplicarDiferencia(cur, de, a, ahora = Date.now()) {
  const fuera = [], dentro = [];
  const sello = (x) => ({ ...x, updatedAt: ahora });
  const videos = deshacerLista(cur.videos, de.videos, a.videos, "video", ahora, fuera, dentro, sello);
  const trash = deshacerLista(cur.trash, de.trash, a.trash, "trash", ahora, fuera, dentro, (x) => ({ ...x, deletedAt: ahora }));
  const taskLists = deshacerLista(cur.taskLists, de.taskLists, a.taskLists, "list", ahora, fuera, dentro, (l, antes, actual) => {
    if (!antes) { lista(l.tasks).forEach(t => dentro.push({ id: t.id, kind: "task" })); return { ...sello(l), tasks: lista(l.tasks).map(sello) }; }
    return { ...sello(l), collapsed: actual ? actual.collapsed : l.collapsed,
      tasks: deshacerLista(actual ? actual.tasks : antes.tasks, antes.tasks, l.tasks, "task", ahora, fuera, dentro, sello) };
  });
  const formats = { ...(cur.formats||{}) };
  Object.keys(de.formats||{}).forEach(k => { if (!(a.formats||{})[k] && formats[k]) { delete formats[k]; fuera.push({ id: k, kind: "format" }); } });
  Object.entries(a.formats||{}).forEach(([k, f]) => { if (estable((de.formats||{})[k]) !== estable(f)) { formats[k] = { ...f, updatedAt: ahora }; dentro.push({ id: k, kind: "format" }); } });
  return { videos, trash, taskLists, formats, fuera, dentro, orden: otroOrden(de.videos, a.videos) || otroOrden(de.taskLists, a.taskLists) };
}
/** Las lápidas tras deshacer: sin las de lo que vuelve, con las de lo que se quita. */
export function lapidasTras(tombs, { fuera, dentro }, ahora = Date.now()) {
  const vuelve = new Set(dentro.map(x => x.kind + "|" + x.id));
  const clase = (k) => (!k || k === "item") ? "video" : k;
  return pruneTombs([...(tombs||[]).filter(t => !vuelve.has(clase(t.kind) + "|" + t.id)), ...fuera.map(x => ({ ...x, at: ahora }))]);
}
