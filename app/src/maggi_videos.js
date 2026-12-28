/* (28-12) Las tareas del día de Maggi. Él, hablándole: «que tú detectes todos los vídeos: los que están hechos, los que me quedan por hacer,
 * por revisar, por montar… vamos a tener que interconectar Maggi con RandomStudio». Aquí se junta el estado de los vídeos de cada negocio
 * y canal y sale por la tubería de electron/maggi_enlace.cjs. Maggi lo pide al conectar y cada 5 min; sin Maggi no se lee nada.
 *  - MDM (Carental, Telepizza Jaén…): studio_calendario. Son unas decenas de filas.
 *  - Canales: el perfil abierto, de memoria; los demás, su copia de la nube, y solo se baja si ha cambiado su fecha (la de RDeRandom: 517 KB).
 *  - RandomHistorias lleva además los Shorts «propuestos»: su día y su hora los calcula planYt y no están en el calendario (conPropuestos).
 *  - Solo id, título, fase, día, hora y tipo: ni notas, ni guiones, ni enlaces. */
const CANALES = [["rderandom", "RDeRandom"], ["randomhistorias", "RandomHistorias"]];
const DE_MDM = [["reachit-carental", "Carental"], ["reachit-telepizzajaen", "Telepizza Jaén"]];
export const FASES = ["idea", "guion", "grabado", "montado", "revisado", "subido", "propuesto", "programado", "publicado"];
const DEL_CANAL = { idea: "idea", grabacion: "grabado", edicion: "montado", programado: "programado", publicado: "publicado" };
const DIAS = 14, TOPE = 600;

const dia = (ms) => { const d = new Date(ms); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
export const rango = (ahora = Date.now()) => { const d = new Date(ahora); const a = (n) => dia(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12).getTime()); return [a(-DIAS), a(DIAS)]; };

/** Lo que entra: con día, de 14 atrás a 14 adelante; sin día, lo que no esté publicado. Los de día, primero. */
function limpiar(lista, ahora) {
  const [desde, hasta] = rango(ahora);
  return lista.filter(v => v && v.id && FASES.includes(v.fase) && (v.fecha ? v.fecha >= desde && v.fecha <= hasta : v.fase !== "publicado"))
    .sort((a, b) => (a.fecha ? 0 : 1) - (b.fecha ? 0 : 1) || String(a.fecha).localeCompare(String(b.fecha)) || a.hora.localeCompare(b.hora)).slice(0, TOPE);
}
const uno = (v, fase, fecha, hora, titulo) => ({ id: String(v.id || ""), titulo: String(titulo || "").slice(0, 200), fase,
  fecha: /^\d{4}-\d\d-\d\d/.test(fecha || "") ? String(fecha).slice(0, 10) : null, hora: /^\d\d:\d\d/.test(hora || "") ? String(hora).slice(0, 5) : "", tipo: v.tipo === "foto" ? "foto" : "video" });
const deVerdad = (videos) => (videos || []).filter(v => v && !/\.exportando(\.|$)/i.test(String(v.archivoLocal || "")) && !/\.exportando(\.|$)/i.test(String(v.title || "")));
export const deCanal = (videos, ahora) => limpiar(deVerdad(videos)
  .map(v => uno(v, DEL_CANAL[v.status], v.date, v.time, v.title)), ahora);
const clave = (x) => String(x || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/_sin_interfaz$/, "").replace(/[^a-z0-9]+/g, "");
const archivoDe = (v) => String(v.archivoLocal || "").split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
const huella = (t) => { let h = 5381; for (const c of t) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
/** (28-12, Manu: «los propuestos tienen que salir también, cuéntalos») El calendario con lo que planYt propone: la ficha de ese Short pasa a
 * «propuesto» con su día y su hora; si no tiene, va una con id fijo por su nombre. «Pedido» y «subiendo» también: aún no están programados.
 * Más allá de los 14 días la ficha se queda como estaba. No cambia el calendario: solo lo que se le manda a Maggi. */
export function conPropuestos(videos, plan, ahora = Date.now()) {
  const [desde, hasta] = rango(ahora), usados = new Set(), sobran = new Set(), sale = new Map(), sueltos = [];
  const l = deVerdad(videos);
  const nombres = l.map(v => [clave(v.title), clave(archivoDe(v))].filter(Boolean));
  for (const p of plan || []) {
    if (!p || !p.cuando || !["propuesto", "pedido", "subiendo"].includes(p.estado)) continue;
    const fecha = dia(p.cuando), d = new Date(p.cuando), hora = String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    if (fecha < desde || fecha > hasta) continue;
    const k = [clave(p.nombre), clave(p.titulo)].filter(Boolean), suyas = l.filter((v, i) => !usados.has(v) && nombres[i].some(n => k.includes(n)));
    if (suyas.some(v => v.status === "programado")) continue;                 // su ficha ya dice cuándo sale
    const libres = suyas.filter(v => v.status !== "publicado"), v = libres.find(x => x.status === "edicion") || libres[0];
    for (const x of libres) { usados.add(x); if (x !== v && x.status === "edicion") sobran.add(x); }
    if (v) sale.set(v, { fecha, hora }); else sueltos.push(uno({ id: "rh-" + huella(p.nombre) }, "propuesto", fecha, hora, p.titulo || p.nombre));
  }
  const quedan = l.filter(v => !sobran.has(v)).map(v => sale.has(v) ? uno(v, "propuesto", sale.get(v).fecha, sale.get(v).hora, v.title) : uno(v, DEL_CANAL[v.status], v.date, v.time, v.title));
  return limpiar([...quedan, ...sueltos], ahora);
}
export const deMdm = (d, negocio, ahora) => limpiar([...(d.videos || []), ...(d.sin_dia || [])].filter(v => v && v.negocio === negocio).map(v => uno(v, v.fase, v.fecha, v.hora, v.titulo)), ahora);

const fallo = (e) => String((e && e.message) || e || "sin respuesta").slice(0, 120);
/* (4.194.1) una petición colgada no puede dejar a Maggi sin nada: a los 25 s ese negocio va con error y los demás salen. */
let TOPE_MS = 25000;
export const ponerTope = (ms) => { TOPE_MS = ms; };        // (para la prueba)
const conTope = (p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error("no contesta")), TOPE_MS); })]).finally(() => clearTimeout(t)); };
let abierto = { perfil: "", videos: null };
const _copia = {};                    // canal -> { fecha, videos ya limpios de lo que no hace falta }
/** El plan de RandomHistorias, el mismo que pinta su calendario, también con otro perfil abierto o ninguno. Solo se lee. */
async function leerPlan(ahora) {
  const [P, H, C, R, A] = await Promise.all([import("./programar_historias"), import("./yt_horario"), import("./yt_categorias"), import("./remoto"), import("./perfiles")]);
  const de = A.almacenDe("randomhistorias");
  // las categorías reparten los que no tienen hora puesta: con el perfil abierto, las suyas; si no, de las ideas de este equipo
  if (P.esPerfilHistorias()) await C.refrescarCategoriasYt(false);
  else { const j = SF().estudioIdeas && await SF().estudioIdeas().catch(() => null); if (j && j.ideas && j.ideas.length) C.ponerIdeasCategorias(j.ideas, 1); }
  return P.planYt(R.terminadasEstado().filas, H.horasYt(de), ahora, H.recopYt(de)).map(i => ({ nombre: i.nombre, titulo: i.yt.titulo || "", estado: i.estado, cuando: i.cuando }));
}
let _planDicho = "", _planEnviado = "";
/** Los vídeos de un canal: RandomHistorias, con su plan. Si el plan falla, sale el calendario solo y queda en el registro. */
async function delCanal(perfil, videos, ahora, plan) {
  if (perfil !== "randomhistorias" || !plan) return deCanal(videos, ahora);
  let p = [], mal = "";
  try { p = await conTope(plan(ahora)); } catch (e) { mal = fallo(e); }
  if (mal !== _planDicho) { _planDicho = mal; registrar("plan de RandomHistorias para Maggi", mal || "bien"); }
  return mal ? deCanal(videos, ahora) : conPropuestos(videos, p, ahora);
}
/** Todo, negocio a negocio: el que falla va con «error» y no estropea a los demás. */
export async function reunir(N, ahora = Date.now(), pedirToken = undefined, plan = null) {
  const mdm = (async () => {
    try {
      const [desde, hasta] = rango(ahora), d = await conTope(N.leerMdm(desde, hasta, true));
      const ids = new Map(DE_MDM); for (const n of d.negocios || []) if (n && !n.canal && /^[a-z0-9][a-z0-9-]{1,60}$/.test(n.id || "")) ids.set(n.id, n.nombre || n.id);
      const estan = new Set((d.negocios || []).map(n => n.id));
      return [...ids].map(([perfil, nombre]) => estan.has(perfil) ? { perfil, nombre, videos: deMdm(d, perfil, ahora) } : { perfil, nombre, error: "no está en MDM Studio" });
    } catch (e) { return DE_MDM.map(([perfil, nombre]) => ({ perfil, nombre, error: fallo(e) })); }
  })();
  const canales = CANALES.map(async ([perfil, nombre]) => {
    try {
      if (abierto.perfil === perfil && abierto.videos) return { perfil, nombre, videos: await delCanal(perfil, abierto.videos, ahora, plan) };
      const f = await conTope(N.fechaPerfil(perfil, pedirToken)), ya = _copia[perfil];
      if (!ya || !f || ya.fecha !== f) {
        const d = await conTope(N.leerPerfil(perfil, pedirToken));
        if (!d || !Array.isArray(d.videos)) throw new Error("no hay copia en la nube");
        _copia[perfil] = { fecha: f, videos: d.videos.map(v => v && { id: v.id, title: v.title, status: v.status, date: v.date, time: v.time, archivoLocal: v.archivoLocal }) };
      }
      return { perfil, nombre, videos: await delCanal(perfil, _copia[perfil].videos, ahora, plan) };
    } catch (e) { return { perfil, nombre, error: fallo(e) }; }
  });
  return [...await mdm, ...await Promise.all(canales)];
}

let _pedido = 0, _leyendo = false, _otra = false, _pronto = null, _antes = "", _dicho = "";
const registrar = (t, d) => { try { SF().registro("maggi", t, { como: d }); } catch (e) {} };
const SF = () => (typeof window !== "undefined" ? window.studioFS : null);
const escucha = () => _pedido && Date.now() - _pedido < 11 * 60000;       // Maggi ha preguntado hace poco: está abierta
async function mandarTodo() {
  if (_leyendo) { _otra = true; return; }
  _leyendo = true;
  try {
    const [N, { tokenTrabajo }] = await Promise.all([import("./manu/nube"), import("./sesion_historias")]);
    const l = await reunir(N, Date.now(), tokenTrabajo, leerPlan); SF().maggiVideos(l);
    // al registro solo si cambia lo que falla (sin títulos): si no llegan, se ve por qué
    const h = l.map(g => g.nombre + ": " + (g.error || "bien")).join(" · "); if (h !== _dicho) { _dicho = h; registrar("vídeos para Maggi", h); }
  } catch (e) { registrar("vídeos para Maggi", fallo(e)); }
  finally { _leyendo = false; if (_otra) { _otra = false; setTimeout(mandarTodo, 1000); } }
}
/** Los vídeos del perfil abierto cada vez que cambian: a Maggi al momento, sin tocar la nube. */
export function videosAbiertos(perfil, videos) {
  abierto = { perfil: perfil || "", videos };
  const canal = CANALES.find(c => c[0] === perfil);
  if (!canal || !escucha()) return;
  clearTimeout(_pronto);
  _pronto = setTimeout(async () => {
    try { const n = { perfil, nombre: canal[1], videos: await delCanal(perfil, videos, Date.now(), leerPlan) }, h = JSON.stringify(n); if (h !== _antes) { _antes = h; SF().maggiVideos([n]); } } catch (e) {}
  }, 2000);
}
/** El plan ha podido cambiar (Terminadas, horario o categorías): se vuelve a mandar solo si es otro. */
let _tPlan = null;
function planCambiado() {
  if (!escucha()) return;
  clearTimeout(_tPlan);
  _tPlan = setTimeout(async () => { try { const h = JSON.stringify(await leerPlan(Date.now())); if (h !== _planEnviado) { _planEnviado = h; mandarTodo(); } } catch (e) {} }, 2000);
}
let _puesto = false;
/** Desde main.jsx, con lo demás de fondo: también en la pantalla de elegir perfil (la 4.194.0 esperaba a que entrara en uno y a Maggi no le llegaba nada). */
export function iniciarMaggiVideos() {
  const s = SF();
  if (_puesto || !s || !s.maggiVideos || !s.onMaggiVideosPedir) return;
  _puesto = true;
  s.onMaggiVideosPedir(() => { _pedido = Date.now(); _antes = ""; mandarTodo(); });
  let t = null; window.addEventListener("rs-mdm-videos", () => { if (!escucha()) return; clearTimeout(t); t = setTimeout(mandarTodo, 2000); });   // algo de MDM cambiado desde aquí
  for (const e of ["rs-terminadas", "rs-yt-horario", "rs-yt-cats"]) window.addEventListener(e, planCambiado);
  s.maggiVideosAqui();
}
