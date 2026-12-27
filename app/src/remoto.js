/* Control remoto de RandomStudio (v3.30).
 *
 * En el ESCRITORIO (portátil u ordenador): cada 8 s publica cómo va (historias, etapa en marcha, plano del render, ideas,
 * enlaces de Drive) y cada 5 s recoge las órdenes que le manden otros equipos aprobados (el móvil). Solo ejecuta las de
 * una lista cerrada, y el servidor ya ha comprobado que vienen de un equipo con permiso para este perfil.
 * También sube solo a Drive los Shorts entregados (y lo que espera revisión, para poder verlo desde el móvil).
 * En la WEB/móvil: remotoApi() lee ese estado y manda órdenes (lo usa la vista de Historias).
 */
import { APP_VERSION } from "./base";
import { YT_BACKEND, ytIsConnected } from "./datos";
import { driveConectadoTrabajo, driveHistorias, driveTokenTrabajo, tokenTrabajo } from "./sesion_historias";
import { alTimbre, fijarTimbre, timbreConectado } from "./timbre";
import { cabecerasEquipo, idEquipo } from "./seguridad";
import { PERFILES, perfilActual, refrescarIaPerfiles } from "./perfiles";
import { avisar } from "./avisos";
import { ytPublicable } from "./yt_horario";
import { mapaDisponible, ponerDisponiblePerfil } from "./disponible_perfiles";   // (4.44.0) disponible por perfil

const SF = () => window.studioFS;

/* (8/11, Supabase bloqueado por tráfico: cada consulta traía ~88 KB) el estado se pide en LIGERO (sin las listas de
   historias e ideas de cada equipo, ~2 KB) y esas listas solo se piden cuando cambia su huella; se guardan aquí y se
   juntan, así que quien llama recibe lo mismo que antes. */
const _pesadas = {};          // { equipo: { huella, historias, ideas } }
export async function remotoApi(metodo, cuerpo) {
  if (import.meta.env.DEV && window.__rhFalso) return window.__rhFalso("remoto", metodo, cuerpo);   // (solo en vite: pruebas sin servidor)
  if (metodo === "GET") {
    const j = await remotoLlamar("GET", null, "?ligero=1");
    for (const e of j.equipos || []) {
      if (!e.datos || !e.huella) continue;
      let p = _pesadas[e.id];
      if (!p || p.huella !== e.huella) {
        try { const h = await remotoLlamar("GET", null, "?pesadas=" + encodeURIComponent(e.id)); p = _pesadas[e.id] = { huella: e.huella, historias: h.historias, ideas: h.ideas }; }
        catch (x) { p = null; }
      }
      if (p) { if (p.historias != null) e.datos.historias = p.historias; if (p.ideas != null) e.datos.ideas = p.ideas; }
    }
    return j;
  }
  return remotoLlamar(metodo, cuerpo, "");
}
// (30-11) sin respuesta en 20 s, la llamada se corta: con el servidor lento, las vueltas de 20 s se amontonaban
const conTope = () => { try { return AbortSignal.timeout(20000); } catch (e) { return undefined; } };
// (30-11) el error lleva el código HTTP (p. ej. 404: el pedido ya no existe)
const errorDe = (j, r) => { const e = new Error(j.error || ("Error " + r.status)); e.status = r.status; return e; };
async function remotoLlamar(metodo, cuerpo, q) {
  const token = await tokenTrabajo();
  const r = await fetch(YT_BACKEND + "/api/remoto" + q, {
    method: metodo,
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(await cabecerasEquipo(metodo, "/api/remoto")) },
    body: metodo === "GET" ? undefined : JSON.stringify(cuerpo || {}),
    signal: conTope(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw errorDe(j, r);
  if (j.timbre) fijarTimbre(j.timbre);
  return j;
}

const nombrePerfil = () => (PERFILES.find(p => p.id === perfilActual()) || PERFILES[0] || {}).nombre || "RandomStudio";
// la carpeta de Drive: la de RandomHistorias si su Drive está conectado en este equipo (v3.40.1)
const perfilDrive = () => driveHistorias() ? "RandomHistorias" : nombrePerfil();

// ------------------------------------------------------------------ órdenes que entiende el escritorio
async function ejecutar(o) {
  const a = o.args || {}, s = SF();
  switch (o.que) {
    case "avanzar": return s.estudioAvanzar(a.id);
    case "revisar": return s.estudioRevisar(a.id, a.etapa, !!a.ok, String(a.nota || ""));
    case "rehacer": return s.estudioRehacer(a.id, a.etapa, String(a.nota || ""));
    case "nota": return s.estudioNotaFinal(a.id, String(a.texto || ""));
    // (9-11) un pedido que no llegó a empezar no tiene historia: no hay nada que parar (antes, sin id, se paraba TODO lo de
    // este equipo, aunque fuera otra historia)
    case "cancelar": return a.historia || !a.pedido ? s.historiasCancelar(a.historia || undefined) : { ok: true, nada: true };
    case "ideas_generar": return s.estudioIdeasGenerar(Number(a.n) || 5, String(a.pista || ""), null, { tipo: a.tipo || "" });   // (30-11) por tipo
    // (26-12) los capítulos de «SIN GUION» van por esta orden (el servidor solo deja pasar las que conoce): a.serie = montar | rehacer
    case "idea_poner": return a.serie ? (s.estudioSerie ? s.estudioSerie(a.id, a.serie, String(a.nota || "")) : { ok: false, error: "Este equipo necesita la versión nueva de RandomStudio" }) : s.estudioIdeaPoner(a.id, { estado: a.estado });
    // (v3.38.1: ya no hay orden «crear»: toda historia nueva pasa por la cola, que es la que impide repetirlas)
    case "borrar": return Array.isArray(a.ids) ? borrarVarias(a.ids.map(String).filter(x => /^\d{2,3}_[\w-]+$/.test(x)).slice(0, 200)) : borrarHistoria(a.id);
    case "parar_todo": return pararTodo();
    // (4.44.0) para qué perfiles está disponible este equipo (desde otro equipo o el móvil)
    case "disponible_perfil": return ponerDisponiblePerfil(String(a.perfil || ""), !!a.on).then(() => { publicarYa(); return { ok: true }; });
    case "reanudar_todo": return reanudarTodo();
    case "drive_subir": return s.estudioDriveSubir(a.id, await driveTokenTrabajo(), perfilDrive(), a.que || "short");
    case "ajustes": return s.estudioAjustes(a.nuevos || {});
    case "instalar_git": return s.instalarGit ? s.instalarGit() : { ok: false, error: "Este equipo necesita la versión nueva de RandomStudio" };
    case "instalar_cuda": return s.instalarCuda ? s.instalarCuda() : { ok: false, error: "Este equipo necesita la versión nueva de RandomStudio" };
    case "pasar": return pasarHistoria(String(a.id || ""), String(a.a || ""));
    // (4.11.0) con qué cuenta de Claude se gasta (la elige cualquier panel de administrador; gana la más nueva)
    case "claude_cuenta": return s.claudeElegir ? s.claudeElegir(String(a.cuenta || ""), Number(a.cuando) || Date.now(), typeof a.paso === "boolean" ? a.paso : undefined) : { ok: false, error: "Este equipo necesita la versión 4.11.0" };
  }
  throw new Error("Orden desconocida");
}

/** (1-12) Las opciones de un pedido de ideas hecho desde el móvil: el tipo (miedo/anime/aleatoria) y el viral, si lo hay. */
export function ideasOpciones(args) {
  const a = args || {}, o = {};
  if (["anime", "miedo", "aleatoria"].includes(a.tipo)) o.tipo = a.tipo;
  const v = a.viral;
  if (v && typeof v === "object" && v.titulo) o.viral = { id: String(v.id || "").slice(0, 60), titulo: String(v.titulo).slice(0, 200), resumen: String(v.resumen || "").slice(0, 600), por_que: String(v.por_que || "").slice(0, 400), fuente: String(v.fuente || "").slice(0, 300), plataforma: String(v.plataforma || "").slice(0, 60) };
  return o;
}

let _iniciado = false;
/* v3.40.1: arrancan al abrir la app (main.jsx), antes de elegir perfil, y siguen igual al cambiar de perfil. Los avisos en
 * pantalla (toast) llegan cuando la ventana principal se monta y se los pasa. */
let _toast = null, _base = null, _kitVivo = null, _kitPropio = null, _basePendiente = null, _instalarBase = null;
// (5-12, 4.47.1) el paquete «clon» (el montaje de los brutos): lo sube el portátil y lo instalan los demás (clonkit.cjs)
let _clonVivo = null, _puedeMontar = null;
// 3-11: el kit compartido al momento (ver kitcompartido.cjs): lo que este equipo tiene del kit, en una huella corta que va
// en el timbre; los demás, al oírla distinta, se ponen al día en segundos. _kitPendiente: llegaron cambios con una tarea en
// marcha: se aplican en el primer hueco.
let _kitPendiente = false, _otros = [], _igualarAhora = null, _publicarPronto = null;
// (10-11) lo último que se publicó (para no repetir el estado entero si no cambió) y si el servidor sabe de «latidos»
const _publicado = { firma: "", cuando: 0, latido: null };
// (30-11) subidas a Drive (Short, voces, animatic) que fallaron: «id:que» → { n, hasta }. Se reintentan a los 10 min, 20, 40…
// (máx. 6 h); antes se repetían cada ~20 s sin fin
const _frenoDrive = {};
let _recogido = 0;
const publicarYa = () => { try { _publicarPronto && _publicarPronto(); } catch (e) {} };
try { window.addEventListener("rs-disponible-perfiles", () => publicarYa()); } catch (e) {}   // (4.44.0) que el móvil lo vea al momento
const miKitHuella = () => ((_kitVivo && _kitVivo.huella) || "") + "/" + ((_kitPropio && _kitPropio.huella) || "");
const anotar = (ambito, texto, datos) => { try { const s = SF(); if (s && s.registro) s.registro(ambito, texto, datos); } catch (e) {} };
// (v3.42.1) el último fallo se guarda: antes vivía en memoria y se perdía al reiniciar la app
const K_FALLO = "rs_perfil_ultimo_fallo";
let _ultimoFallo = (() => { try { return JSON.parse(localStorage.getItem(K_FALLO) || "null"); } catch (e) { return null; } })();
const toast = (m) => { if (_toast) _toast(m); };
export function iniciarRemotoEscritorio(t) {
  if (t) _toast = t;
  const s = SF();
  if (_iniciado || !s || !s.historiasLista || !s.estudioEtapas) return;
  _iniciado = true;
  let subiendo = false;

  // (devuelve false si el servidor no contestó: lo usa el freno de «publicar», más abajo)
  const publicarUna = async () => {
    if (!navigator.onLine) return;
    try { await tokenTrabajo(); } catch (e) { return false; }
    const [l0, t, aj, id] = await Promise.all([s.historiasLista(), s.historiasTareaEstado(), s.estudioAjustes(), s.estudioIdeas()]);
    // sin el proyecto de historias (p. ej. el ordenador antes de prepararlo) se publica igual: así se ve que está encendido
    const l = l0 && l0.ok ? l0 : { ok: true, historias: [] };
    // (20-11) una historia de aquí se terminó o se subió a Drive: a la lista compartida de terminadas al momento
    const kEnt = l.historias.filter(h => h.entregada).map(h => h.id + (h.drive ? "+" : "")).join(",");
    if (kEnt !== _kEntregadas) { const primera = _kEntregadas === null; _kEntregadas = kEnt; if (!primera) sincronizarTerminadas(true); }
    // Drive: el Short entregado (si está activado) y lo que espera revisión de voces o animatic, de uno en uno
    if (!subiendo && driveConectadoTrabajo()) {
      // (27-12) el freno es de ESE archivo: si el vídeo ha cambiado desde el fallo, se sube ya
      const revDe = (h, q) => (h.revMs && h.revMs[q]) || 0;
      const frenada = (h, q) => { const f = _frenoDrive[h.id + ":" + q]; return !!f && f.hasta > Date.now() && f.rev === revDe(h, q); };
      // (27-12) y no se sube mientras se está escribiendo: la etapa acabada y el archivo quieto 15 s (el capítulo 8 se subió a medias,
      // la copia no salió idéntica y el móvil se quedó en «Subiéndolo a Drive…»)
      const quieta = (h, q) => Date.now() - revDe(h, q) > 15000 && (h.etapas || []).some(x => x.id === q && (x.estado === "hecho" || x.estado === "revisar"));
      const lista = aj.ajustes.driveAuto && l.historias.find(h => !h.legado && h.entregada && h.entregaAqui !== false && !h.drive && !frenada(h, "short"));
      const pend = lista ? { h: lista, que: "short" } : null;
      // (v3.43.3) también si la de Drive es más vieja que la del disco (tras pedir cambios), y el animatic de TODAS las
      // historias aunque no esté en revisión: así se ve dentro de la app desde cualquier equipo y desde el móvil
      const vieja = (h, q) => { const d = (h.driveRevision || {})[q]; return !d || !!(h.revMs && h.revMs[q] && Date.parse(d.fecha) < h.revMs[q]) || (q === "animatic" && !!h.serie && (d.minis || []).length < (h.minis || 0)); };
      const rev = !pend && l.historias.map(h => ({ h, e: (h.etapas || []).find(x => x.estado === "revisar" && (x.id === "voces" || x.id === "animatic")) }))
        .find(x => x.e && vieja(x.h, x.e.id) && quieta(x.h, x.e.id) && !frenada(x.h, x.e.id));
      const anim = !pend && !rev && l.historias.find(h => h.revMs && h.revMs.animatic && vieja(h, "animatic") && quieta(h, "animatic") && !frenada(h, "animatic"));
      const tarea = pend || (rev && { h: rev.h, que: rev.e.id }) || (anim && { h: anim, que: "animatic" });
      if (tarea) {
        subiendo = true;
        const clave = tarea.h.id + ":" + tarea.que;
        const fallo = (err) => {
          if (/Ya se est[áa] subiendo/i.test(err)) return;
          const n = ((_frenoDrive[clave] || {}).n || 0) + 1, espera = Math.min(6 * 3600000, 10 * 60000 * 2 ** (n - 1));
          _frenoDrive[clave] = { n, hasta: Date.now() + espera, rev: revDe(tarea.h, tarea.que) };
          anotar("drive", "no se pudo subir " + tarea.que + " de " + tarea.h.id + " a Drive (vez " + n + "): " + err + " · se reintenta en " + Math.round(espera / 60000) + " min");
        };
        driveTokenTrabajo().then(dt => s.estudioDriveSubir(tarea.h.id, dt, perfilDrive(), tarea.que))
          .then(r => { if (r && r.ok) { delete _frenoDrive[clave]; if (tarea.que === "short" && toast) toast("☁️ «" + tarea.h.titulo + "» ya está en tu Drive"); } else fallo((r && r.error) || "?"); })
          .catch((e) => fallo((e && e.message) || String(e))).finally(() => { subiendo = false; });
      }
    }
    // avisos al móvil: lo que acaba de cambiar desde la última vuelta (se recuerda para no repetir tras reiniciar)
    const K_AV = "rs_perfil_avisados";
    let previos = {}; try { previos = JSON.parse(localStorage.getItem(K_AV) || "{}"); } catch (e) {}
    const ahora = {};
    for (const h of l.historias) {
      if (h.legado) continue;
      const rev = (h.etapas || []).find(e => e.estado === "revisar");
      const clave = h.entregada ? "listo" : rev ? "revisar:" + rev.id : "";
      ahora[h.id] = clave;
      if (clave && previos[h.id] !== clave && previos.__iniciado) {
        if (clave === "listo") avisar("🎉 Short listo", "«" + (h.titulo || h.id) + "» ya está terminado" + (h.drive ? " y en tu Drive" : ""), "h" + h.id);
        else avisar("📋 Te toca revisar", "Historia " + h.id.split("_")[0] + (h.titulo ? " «" + h.titulo + "»" : "") + " · " + ({ guion: "el guion", voces: "las voces", animatic: "el animatic" }[rev.id] || rev.id), "h" + h.id);
      }
      // v3.37.4: cada etapa terminada (guion, voces, escena, animatic, render…), también avisa
      const hechas = (h.etapas || []).filter(e => e.estado === "hecho").map(e => e.id);
      ahora["e" + h.id] = hechas.join(",");
      const antes = String(previos["e" + h.id] || "").split(",").filter(Boolean);
      const nueva = [...hechas].reverse().find(id => !antes.includes(id));
      if (nueva && previos.__iniciado && previos["e" + h.id] !== undefined && clave !== "listo" && !(clave && previos[h.id] !== clave)) {
        const et = (h.etapas || []).find(e => e.id === nueva) || {};
        avisar("✅ " + (et.nombre || nueva) + " hecho", "Historia " + h.id.split("_")[0] + (h.titulo ? " · «" + h.titulo + "»" : "") + " sigue adelante", "e" + h.id + nueva);
      }
    }
    ahora.__iniciado = 1;
    try { localStorage.setItem(K_AV, JSON.stringify(ahora)); } catch (e) {}
    // v3.45.6: con una versión nueva, las historias paradas se vuelven a intentar (una vez): suele traer el arreglo
    try {
      if (localStorage.getItem("rs_perfil_version_paradas") !== APP_VERSION) {
        const m = mios(); for (const x of Object.values(m)) if (x.parada) { x.parada = false; x.fallos = 0; x.reintentar = 0; } guardarMios(m);
        localStorage.setItem("rs_perfil_version_paradas", APP_VERSION);
      }
    } catch (e) {}
    // v3.45.3: si el rescate del kit recuperó algo, las historias paradas se vuelven a intentar (una vez por rescate)
    const rk = aj.rescateKit;
    if (rk && (rk.restaurados || []).length) {
      let visto = ""; try { visto = localStorage.getItem("rs_perfil_rescate_kit_visto") || ""; } catch (e) {}
      if (visto !== rk.fecha) {
        const m = mios(); for (const x of Object.values(m)) if (x.parada) { x.parada = false; x.fallos = 0; x.reintentar = 0; } guardarMios(m);
        try { localStorage.setItem("rs_perfil_rescate_kit_visto", rk.fecha); } catch (e) {}
        toast("🧰 Recuperado del kit: " + rk.restaurados.map(r => r.nombre + ".py").join(", ") + ". Las historias paradas siguen solas");
      }
    }
    const historias = [];
    for (const h of l.historias.slice(0, 12)) {
      const x = { id: h.id, titulo: h.titulo, etapas: h.etapas, entregada: h.entregada, entregaAqui: h.entregaAqui, legado: h.legado, drive: h.drive, driveRevision: h.driveRevision, ...(h.serie ? { serie: h.serie, minis: h.minis } : {}) };
      const fr = ["voces", "animatic"].map(q => _frenoDrive[h.id + ":" + q]).find(f => f && f.hasta > Date.now());
      if (fr) x.driveFallo = fr.hasta;   // (27-12) el móvil dice que no se pudo subir y cuándo se reintenta
      if ((h.etapas || []).some(e => e.estado === "revisar" && e.id === "guion")) {
        try { const m = await s.estudioMaterial(h.id); x.narracion = (m.narracion || "").slice(0, 8000); x.guionTitulo = m.titulo; } catch (e) {}
      }
      historias.push(x);
    }
    const datos = {
      tipo: "escritorio", version: APP_VERSION, ts: Date.now(), historias, disponible: _disponible, disponiblePerfiles: (() => { try { return mapaDisponible(); } catch (e) { return null; } })(), enCurso: enCursoAqui(), limiteHasta: limiteAqui(),
      capacidad: { proyecto: !!aj.proyecto, claude: !!aj.claude, claudeInstalado: aj.claudeInstalado !== false, claudeError: aj.claudeError || "", blender: !!aj.blender, eleven: !!aj.eleven, fish: aj.fish, fishError: aj.fishError || "",
        // v3.41: la salud del equipo (la pestaña «Equipos» dice qué le falta a cada uno y cómo arreglarlo)
        bash: aj.bash !== false, disco: aj.disco || null, elevenError: aj.elevenError || "", gpu: aj.gpu || null, whisper: aj.whisper || null, drive: driveConectadoTrabajo(), kit: aj.kit || null, rescateKit: aj.rescateKit || null, esperandoLimite: Object.keys(esperas()).length },
      numeros: l.historias.map(h => parseInt(h.id, 10)).filter(n => !isNaN(n)),
      ligeras: ((t && t.ligeras) || []).map(x => ({ id: x.id, titulo: ((l.historias || []).find(h => h.id === x.id) || {}).titulo || "", etapa: x.etapa, inicio: x.inicio, accion: x.accion })),
      fondo: t && t.fondo ? { id: t.fondo.id, titulo: ((l.historias || []).find(h => h.id === t.fondo.id) || {}).titulo || "", etapa: t.fondo.etapa, inicio: t.fondo.inicio, render: t.fondo.render } : null,
      tarea: t && t.activa ? { id: t.id, titulo: ((l.historias || []).find(h => h.id === t.id) || {}).titulo || "", tipo: t.tipo, etapa: t.etapa, inicio: t.inicio, paso: t.paso, render: t.render, accion: t.accion, acciones: (t.acciones || []).slice(-8), ultimas: (t.lineas || []).slice(-8).map(x => String(x).slice(0, 220)) } : null,
      ajustes: aj.ajustes,
      ytHistorias: { ...ytPublicable(), conectado: (() => { try { return ytIsConnected(); } catch (e) { return null; } })() },   // (3-12) horario y plantilla de YouTube (el móvil propone los mismos huecos)
      ideas: (id.ideas || []).filter(i => i.estado !== "descartada").slice(0, 30).map(i => ({ id: i.id, tipo: i.tipo, anime: i.anime, titulo: i.titulo, regla: i.regla, resumen: i.resumen, estado: i.estado, temporada: i.temporada, historia: i.historia, de: i.de, comentario: i.comentario })),
      generandoIdeas: !!id.generando,
      colaIdeas: (id.cola || []).length + (id.actual ? 1 : 0),     // (4-12) tandas de ideas pensándose o esperando aquí
      // v3.40.6: el uso de Claude de este equipo (lo ve el móvil en su marcador); se lee como mucho cada 10 min
      claudeUso: s.claudeUso ? await s.claudeUso(false).catch(() => null) : null,
      // (4.11.0) las cuentas de Claude de este equipo (solo nombres y límites, nunca permisos), la elegida y la que usa
      claudeCuentas: aj.claudeCuentas || null,
      // v3.41.3: la base que sube el portátil (los demás la bajan) y el último fallo de este equipo (se ve en «Equipos»)
      base: _base, kitVivo: _kitVivo, ultimoFallo: _ultimoFallo, clonVivo: _clonVivo, puedeMontar: _puedeMontar,
      // v3.45.4: los módulos del kit creados en este equipo (los demás bajan los que les falten); 3-11: todo el kit compartido
      kitPropio: _kitPropio && _kitPropio.archivo ? _kitPropio : null, kitHuella: miKitHuella(),
    };
    try { if (window.studioFS && window.studioFS.maggiEstado) window.studioFS.maggiEstado({ yo: datos, otros: _otros }); } catch (e) {}   // (27-12) la app Maggi de este equipo
    /* (10-11, Vercel pausó el servidor: 12 GB/mes de «Fast Origin Transfer», casi todo esto) el estado entero (~44 KB) solo
     * se manda cuando CAMBIA algo que se vea; si no, un «sigo vivo» de unos bytes (o, con el servidor de antes, el estado
     * entero cada 60 s: «en línea» dura 90 s). Las líneas del registro de la tarea no cuentan como cambio. */
    // (30-11) sin el disco a la décima ni los tiempos del render (render.en cambia en cada plano): se publicaban ~44 KB cada
    // 20 s. Del render solo cuenta el plano
    const soloPlano = (r) => (r ? { plano: r.plano } : null);
    const firma = JSON.stringify({ ...datos, ts: 0, claudeUso: null,
      capacidad: { ...datos.capacidad, disco: datos.capacidad.disco == null ? null : Math.round(Number(datos.capacidad.disco)) },
      fondo: datos.fondo ? { ...datos.fondo, render: soloPlano(datos.fondo.render) } : null,
      tarea: datos.tarea ? { ...datos.tarea, ultimas: null, acciones: null, paso: null, accion: null, render: soloPlano(datos.tarea.render) } : null,
      ligeras: (datos.ligeras || []).map(x => ({ id: x.id, etapa: x.etapa })) });
    const hace = Date.now() - _publicado.cuando;
    if (firma === _publicado.firma && hace < 5 * 60000) {
      if (hace < 55000) return;
      if (_publicado.latido !== false) {
        const lt = await remotoApi("POST", { accion: "latido" }).catch(e => (/no v[aá]lid|desconocid|400/i.test(e.message) ? { viejo: true } : null));
        if (lt && !lt.viejo) { _publicado.cuando = Date.now(); if (lt.otros) { _otros = lt.otros; vigilarOtros(_otros); igualarBase(_otros, t).catch(() => {}); } if (aj.origen) bajarEntregas().catch(() => {}); return; }
        if (lt && lt.viejo) _publicado.latido = false;
        else return false;
      }
    }
    const r = await remotoApi("POST", { accion: "publicar", datos }).catch(() => null);
    if (r) { _publicado.firma = firma; _publicado.cuando = Date.now(); _otros = r.otros || []; vigilarOtros(_otros); igualarBase(_otros, t).catch(() => {}); }
    if (aj.origen) bajarEntregas().catch(() => {});
    return !!r;
  };
  // (30-11) una sola publicación a la vez (cada 20 s y con el servidor lento se solapaban) y, si el servidor falla, freno:
  // 20 s·2^fallos, como mucho 5 min
  let publicando = false, fallosPub = 0, pubTras = 0;
  const publicar = async () => {
    if (publicando || Date.now() < pubTras) return;
    publicando = true;
    try { if ((await publicarUna()) === false) throw new Error("sin servidor"); fallosPub = 0; pubTras = 0; }
    catch (e) { fallosPub++; pubTras = Date.now() + Math.min(5 * 60000, 20000 * 2 ** fallosPub); }
    finally { publicando = false; }
  };
  // v3.43.3: el portátil guarda TODAS las historias terminadas en Vídeos RDR\Editados\RandomHistorias\<TÍTULO>\: las que
  // termina otro equipo (y sube a Drive) las baja de allí. Se mira cada 2 min, de una en una.
  let bajando = false, bajadaMirada = 0;
  const fallosBajada = {};                 // (el aviso de un fallo, una vez por Short)
  const bajarEntregas = async () => {
    if (bajando || !s.estudioEntregaBajar || !driveConectadoTrabajo() || Date.now() - bajadaMirada < 120000) return;
    // (20-11) con la lista compartida de terminadas, las baja ella (sincronizarTerminadas); esto queda para el servidor viejo
    if (_term.desde && Date.now() >= _termSinServidor) return;
    bajadaMirada = Date.now(); bajando = true;
    try {
      const r = await remotoApi("GET");
      for (const eq of r.equipos || []) {
        if (eq.id === r.yo) continue;
        for (const h of (eq.datos && eq.datos.historias) || []) {
          if (!h.entregada || !h.drive || !(h.drive.archivos || []).length) continue;
          const x = await s.estudioEntregaBajar(await driveTokenTrabajo(), h.drive);
          // (19-11, Manu: «se acaba de terminar una en el ordenador y en el portátil no la veo») avisa a la pestaña Historias
          // para que la ponga en Terminadas al momento (antes solo salía al reabrir la app)
          if (x && x.bajado) { toast("⬇ «" + (h.titulo || h.id) + "» (de " + eq.nombre + ") ya está en Editados\\RandomHistorias"); try { window.dispatchEvent(new Event("rs-entregas")); } catch (e) {} }
          else if (x && !x.ok && !fallosBajada[h.drive.carpeta]) { fallosBajada[h.drive.carpeta] = 1; toast("❌ No pude bajar «" + (h.titulo || h.id) + "» de Drive: " + (x.error || "")); }
        }
      }
    } finally { bajando = false; }
  };
  // v3.41.3: los recursos del proyecto, iguales en todos los equipos (el portátil los sube a Drive si cambian; los demás
  // los bajan cuando su huella no coincide y están libres). Con la base nueva, las historias paradas se vuelven a intentar.
  let baseOcupada = false, baseMirada = 0;
  // v3.42: dos paquetes: «base» (recursos fijos, ~45 MB, casi nunca cambia) y «kit» (kit vivo, ~1 MB, cambia a menudo)
  const instalarPaquetes = async (pendientes) => {
    let alguno = false;
    for (const { cual, o } of pendientes) {
      toast((cual === "kit" ? "🧰 Pongo al día el kit (del " : "📦 Bajo los recursos del proyecto (del ") + o.nombre + ")…");
      const r = await s.baseInstalar(await driveTokenTrabajo(), o[cual === "kit" ? "kitVivo" : "base"], cual);
      if (!r || !r.ok) { toast("❌ No pude bajar " + (cual === "kit" ? "el kit" : "los recursos") + ": " + ((r && r.error) || "")); continue; }
      alguno = true;
    }
    if (alguno) { const m = mios(); for (const x of Object.values(m)) if (x.parada) { x.parada = false; x.fallos = 0; x.reintentar = 0; } guardarMios(m); toast("✅ Este equipo trabaja ya con lo mismo que el portátil"); }
    return alguno;
  };
  _instalarBase = async () => {            // (lo llama el trabajador entre etapas)
    if (baseOcupada) return false;
    const pb = _basePendiente; _basePendiente = null; baseOcupada = true;
    try {
      let alguno = false;
      if (_kitPendiente) { _kitPendiente = false; await cambiarKitPropio().catch(() => {}); alguno = true; }   // (3-11) los cambios del kit que esperaban
      if (pb) alguno = (await instalarPaquetes(pb)) || alguno;
      return alguno;
    } catch (e) { return false; } finally { baseOcupada = false; }
  };
  // v3.45.4 KIT PROPIO (ver kit-propio-* en historias.cjs): subir los módulos del kit creados aquí y bajar los de los demás
  const cambiarKitPropio = async () => {
    if (!s.kitPropioSubir) return;
    const tk = await driveTokenTrabajo();
    const up = await s.kitPropioSubir(tk, _kitPropio);
    if (up && up.ok) _kitPropio = up.nada ? null : up;
    const g = await remotoApi("GET").catch(() => null);
    if (!g) return;
    let vistos = {}; try { vistos = JSON.parse(localStorage.getItem("rs_perfil_kit_propio_visto") || "{}"); } catch (e) {}
    const puestos = [], conflictos = [];
    for (const e of g.equipos || []) {
      const kp = e.id !== g.yo && e.datos && e.datos.kitPropio;
      if (!kp || !kp.archivo || vistos[e.id] === kp.huella) continue;
      const r = await s.kitPropioRecibir(tk, kp).catch(() => null);
      if (r && r.ok) { vistos[e.id] = kp.huella; puestos.push(...(r.puestos || [])); conflictos.push(...(r.conflictos || [])); }
      else if (r && r.pendiente) { _kitPendiente = true; anotar("kit", "cambios del kit de " + e.nombre + " esperando a que este equipo quede libre"); }
    }
    try { localStorage.setItem("rs_perfil_kit_propio_visto", JSON.stringify(vistos)); } catch (e) {}
    if (puestos.length) {
      const m = mios(); for (const x of Object.values(m)) if (x.parada) { x.parada = false; x.fallos = 0; x.reintentar = 0; } guardarMios(m);
      toast("🧰 Del otro equipo: " + puestos.map(p => p.split("/").pop()).join(", ") + ". Las historias paradas siguen solas");
      publicarPronto();            // (3-11) con lo recibido, la huella cambia: que los demás lo sepan ya
    }
    for (const c of conflictos) if (c.apartado) toast("⚠️ " + c.rel + ": lo cambiaron los dos equipos; se queda el de " + c.gana + " (el de aquí, en " + c.apartado + ")");
  };
  // (3-11) poner el kit al día AHORA (sin esperar a la vuelta de los 3 min): al guardar un archivo del kit aquí, o al oír en
  // el timbre que otro equipo cambió el suyo. Como mucho una vez cada 8 s.
  let igualadoA = 0;
  _igualarAhora = async (motivo) => {
    if (Date.now() - igualadoA < 8000) return;
    igualadoA = Date.now();
    baseMirada = 0;
    let t = null; try { t = await s.historiasTareaEstado(); } catch (e) {}
    anotar("kit", "kit al día ahora (" + motivo + ")");
    await igualarBase(_otros, t).catch(() => {});
    publicarPronto();
  };
  if (s.onKitCambio) s.onKitCambio(() => _igualarAhora("cambió un archivo del kit en este equipo"));
  const igualarBase = async (otros, t) => {
    if (baseOcupada || !s.baseEstado || !driveConectadoTrabajo() || Date.now() - baseMirada < 3 * 60000) return;
    baseMirada = Date.now(); baseOcupada = true;
    try {
      const b = await s.baseEstado();
      if (!b || !b.ok) return;
      await cambiarKitPropio().catch(() => {});
      // (5-12) el montaje de los brutos: se sube o se instala ya (no espera a que acabe una historia; sí a un montaje)
      _puedeMontar = b.puedeMontar == null ? null : !!b.puedeMontar;
      if (b.origenClon) {
        _clonVivo = b.subidaClon || null;
        if (!b.subidaClon || b.subidaClon.huella !== b.huellaClon) { const up = await s.baseSubir(await driveTokenTrabajo(), "clon"); if (up && up.ok) _clonVivo = up; }
      } else {
        const oc = otros.filter(x => x.clonVivo && x.clonVivo.archivo).sort((x, y) => String(y.clonVivo.fecha || "").localeCompare(String(x.clonVivo.fecha || "")))[0];   // (4.47.2) la subida más reciente
        if (oc && !(b.instaladaClon && b.instaladaClon.huella === oc.clonVivo.huella)) {
          toast((b.puedeMontar ? "🎬 Pongo al día el montaje de los brutos (del " : "🎬 Bajo el montaje de los brutos (del ") + oc.nombre + ")…");
          const r = await s.baseInstalar(await driveTokenTrabajo(), oc.clonVivo, "clon").catch(e => ({ ok: false, error: e.message }));
          if (r && r.ok) { _puedeMontar = true; toast("✅ Este equipo ya puede montar los brutos de los negocios"); publicarPronto(); }
          else if (r && !/montando/.test(r.error || "")) toast("❌ No pude bajar el montaje de los brutos: " + ((r && r.error) || ""));
        }
      }
      if (b.origen) {
        _base = b.subida || null; _kitVivo = b.subidaKit || null;
        if (!b.subida || b.subida.huella !== b.huella) { const up = await s.baseSubir(await driveTokenTrabajo(), "base"); if (up && up.ok) _base = up; }
        if (!b.subidaKit || b.subidaKit.huella !== b.huellaKit) { const up = await s.baseSubir(await driveTokenTrabajo(), "kit"); if (up && up.ok) _kitVivo = up; }
        return;
      }
      const pend = [];
      const ob = otros.find(x => x.base && x.base.archivo);
      if (ob && !(b.instalada && b.instalada.huella === ob.base.huella)) pend.push({ cual: "base", o: ob });
      const ok = otros.find(x => x.kitVivo && x.kitVivo.archivo);
      if (ok && !(b.instaladaKit && b.instaladaKit.huella === ok.kitVivo.huella)) pend.push({ cual: "kit", o: ok });
      if (!pend.length) { _basePendiente = null; return; }
      // ocupado ahora: se instala en el primer hueco entre etapas (la vuelta del trabajador)
      if (t && (t.activa || (t.ligeras || []).length)) { _basePendiente = pend; return; }     // (v3.49.1) con un render de fondo SÍ se instala: cada acto carga el kit al empezar (30-11: con ligeras de Claude, no)
      await instalarPaquetes(pend);
    } finally { baseOcupada = false; }
  };
  // v3.41: si otro equipo se desconecta a mitad de una historia, aviso (una vez hasta que vuelva); a los 10 min, el
  // primer equipo libre la sigue con su copia de Drive (relevo, en el servidor)
  const caidos = {};
  const vigilarOtros = (otros) => {
    for (const o of otros) {
      if (o.en_linea) { delete caidos[o.id]; continue; }
      if (!o.tarea || caidos[o.id]) continue;
      caidos[o.id] = 1;
      const txt = "Estaba con «" + (o.tarea.titulo || o.tarea.id) + "». Si en 10 min no vuelve, la sigue otro equipo.";
      avisar("⚠️ " + o.nombre + " se ha desconectado", txt, "off" + o.id);
      toast("⚠️ " + o.nombre + " se ha desconectado. " + txt);
    }
  };
  // publicar al momento lo que cambia aquí (sin esperar a la siguiente vuelta)
  let pronto = null;
  const publicarPronto = () => { clearTimeout(pronto); pronto = setTimeout(publicar, 1500); };
  _publicarPronto = publicarPronto;
  s.onHistoriasProgreso && s.onHistoriasProgreso((d) => { if (["fin", "terminado", "espera", "driveListo"].includes(d.tipo)) publicarPronto(); });
  alCambiarDisponible(publicarPronto);

  // (30-11) una sola recogida a la vez; si suena el timbre mientras tanto, se repite al acabar. Si el servidor falla, freno
  // (20 s·2^fallos, máx. 5 min), salvo cuando la pide el timbre («ya»)
  let recogiendo = false, otraVez = false, fallosRec = 0, recTras = 0;
  const recoger = async (ya) => {
    if (recogiendo) { if (ya) otraVez = true; return; }
    if (!navigator.onLine || (!ya && Date.now() < recTras)) return;
    recogiendo = true;
    try { await recogerUna(); } finally { recogiendo = false; if (otraVez) { otraVez = false; setTimeout(() => recoger(true), 500); } }
  };
  const recogerUna = async () => {
    _recogido = Date.now();
    let r; try { r = await remotoApi("POST", { accion: "recoger" }); fallosRec = 0; recTras = 0; } catch (e) { fallosRec++; recTras = Date.now() + Math.min(5 * 60000, 20000 * 2 ** fallosRec); return; }
    for (const o of r.ordenes || []) {
      let ok = true, txt = "";
      try { const x = await ejecutar(o); if (x && x.ok === false) { ok = false; txt = x.error || ""; } }
      catch (e) { ok = false; txt = e.message || String(e); }
      if (toast) toast(`📱 Orden de ${o.de || "otro equipo"}: ${o.que}${ok ? "" : " (no se pudo: " + txt + ")"}`);
      anotar("orden", "orden «" + o.que + "» de " + (o.de || "otro equipo") + (ok ? ": hecha" : ": NO se pudo (" + txt + ")"), o.args || null);
      await remotoApi("POST", { accion: "resultado", id: o.id, ok, resultado: txt }).catch(() => {});
      setTimeout(publicar, 500);
    }
  };

  publicar(); recoger();
  /* (4.11.0) un equipo que estaba apagado (o es nuevo) cuando se eligió la cuenta de Claude: al arrancar toma la elección
   * más nueva de los demás equipos (una sola consulta, ligera). Lo de después le llega como orden. */
  setTimeout(async () => {
    if (!s.claudeCuentas || !s.claudeElegir) return;
    try {
      const [mia, g] = await Promise.all([s.claudeCuentas(), remotoApi("GET")]);
      const otra = (g.equipos || []).map(e => e.id !== g.yo && e.datos && e.datos.claudeCuentas).filter(c => c && c.cuando)
        .sort((a, b) => b.cuando - a.cuando)[0];
      // (4.11.1) cada equipo elige la suya: solo un equipo que NUNCA eligió toma la de los demás como punto de partida
      if (otra && !((mia && mia.cuando) || 0)) { await s.claudeElegir(otra.elegida, otra.cuando, typeof otra.paso === "boolean" ? otra.paso : undefined); publicarPronto(); }
    } catch (e) {}
  }, 25000);
  // v3.41: con el timbre, las órdenes llegan al instante; las vueltas de siempre quedan de respaldo, más espaciadas
  const kitOido = {};
  alTimbre((d) => {
    if (d.que === "orden") recoger(true);
    // (20-11) la lista compartida de terminadas cambió (también suena con lo que pone este equipo: solo trae lo nuevo)
    if (d.que === "terminadas") setTimeout(() => sincronizarTerminadas(true), 1500);
    // (3-11) otro equipo publica con otra huella del kit: me pongo al día al momento
    if (d.que === "estado" && d.kit && d.de && kitOido[d.de] !== d.kit) { const primera = !(d.de in kitOido); kitOido[d.de] = d.kit; if (!primera && d.kit !== miKitHuella() && _igualarAhora) _igualarAhora("el timbre dice que " + String(d.de).slice(0, 8) + " cambió su kit"); }
  });
  // (10-11) publicar mira cada 20 s, pero solo llama al servidor si algo cambió (o el latido de cada minuto); las órdenes
  // llegan al momento por el timbre: la vuelta de respaldo, cada minuto
  setInterval(publicar, 20000);
  // (30-11) con el timbre conectado, la vuelta de respaldo cada 5 min (las órdenes llegan por el timbre); sin él, como antes
  setInterval(() => { if (!timbreConectado() || Date.now() - _recogido > 5 * 60000) recoger(); }, 20000);
  // (20-11) la lista compartida de terminadas: al poco de arrancar, al bajar un Short y, de respaldo, cada 10 min
  setTimeout(() => sincronizarTerminadas(true), 15000);
  setInterval(() => sincronizarTerminadas(false), 10 * 60000);
  try { window.addEventListener("rs-entregas", () => setTimeout(() => sincronizarTerminadas(true), 2000)); } catch (e) {}
}

// ------------------------------------------------------------------ trabajo dual
/** Los otros equipos de escritorio en línea que pueden hacer historias (para «Crear en el ordenador»). */
export async function equiposDual() {
  try {
    const r = await remotoApi("GET");
    return { yo: r.yo, todos: r.equipos || [], otros: (r.equipos || []).filter(e => e.id !== r.yo && e.en_linea && e.datos && e.datos.capacidad
      && e.datos.capacidad.proyecto && e.datos.capacidad.claude) };
  } catch (e) { return { yo: null, todos: [], otros: [] }; }
}
/** El número de la siguiente historia contando las de TODOS los equipos (que no se pisen dos «09»). */
export function numeroSiguiente(todos, locales) {
  const ns = [...(locales || [])];
  (todos || []).forEach(e => ((e.datos && e.datos.numeros) || []).forEach(n => ns.push(n)));
  return (ns.length ? Math.max(...ns) : 0) + 1;
}
/** (26-12) Montar o rehacer un capítulo de «SIN GUION»: aquí si este equipo tiene el mundo de la serie; si no, se le manda al dueño. */
export const esSerieIdea = (i) => /^\s*SIN GUION\b/i.test(String((i && i.temporada) || ""));
export async function capituloSerie(ideaId, accion, nota) {
  const s = window.studioFS;
  if (s && s.estudioSerie) { const p = await s.estudioSerie(ideaId, "puede").catch(() => null); if (p && p.puede) { const r = await s.estudioSerie(ideaId, accion, nota); if (!r || r.ok === false) throw new Error((r && r.error) || "No se pudo"); return "aqui"; } }
  const d = ((await remotoApi("GET")).equipos || []).find(e => e.rol === "dueno");
  if (!d) throw new Error("No encuentro el Portátil, que es quien hace los capítulos");
  await remotoApi("POST", { accion: "orden", para: d.id, que: "idea_poner", args: { id: ideaId, serie: accion, nota: String(nota || "").slice(0, 4000) } });
  return d.en_linea ? "enviado" : "apagado";
}
export async function ordenA(para, que, args) { return remotoApi("POST", { accion: "orden", para, que, args }); }

// ------------------------------------------------------------------ cola compartida (v3.33): /api/pedidos
export async function pedidosApi(metodo, cuerpo) {
  if (import.meta.env.DEV && window.__rhFalso) return window.__rhFalso("pedidos", metodo, cuerpo);
  const token = await tokenTrabajo();
  const r = await fetch(YT_BACKEND + "/api/pedidos", {
    method: metodo,
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + token, ...(await cabecerasEquipo(metodo, "/api/pedidos")) },
    body: metodo === "GET" ? undefined : JSON.stringify(cuerpo || {}),
    signal: conTope(),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw errorDe(j, r);
  if (j.timbre) fijarTimbre(j.timbre);
  return j;
}

/** Parar todo en ESTE equipo: deja de coger trabajo y para lo que esté haciendo (lo hecho se queda).
 * v3.43.1: la parada se RECUERDA (también si el equipo se reinicia o se actualiza) hasta pulsar «Reanudar todo»: antes, al
 * reabrir RandomStudio volvía a estar disponible solo y seguía gastando tokens por la noche. */
let _parando = 0;
// (v3.45.8) con «rs_perfil_» delante es de todo el equipo: sin él se guardaba por perfil pero se leía al arrancar, antes de
// entrar en el perfil, y el ordenador arrancaba siempre «Parado» tras actualizarse
const K_PARADO = "rs_perfil_equipo_parado";
const leerParado = () => { try { return localStorage.getItem(K_PARADO) === "1"; } catch (e) { return false; } };
export function guardarParado(v) { try { if (v) localStorage.setItem(K_PARADO, "1"); else localStorage.removeItem(K_PARADO); } catch (e) {} }
export async function pararTodo() {
  anotar("equipo", "PARADO: este equipo deja de coger trabajo");
  guardarParado(true);
  ponerDisponible(false);
  _parando = Date.now();          // lo que se corte ahora no cuenta como fallo: mañana sigue sola
  return SF() && SF().historiasPararTodo ? SF().historiasPararTodo() : { ok: true };
}
/** Reanudar todo en ESTE equipo: vuelve a coger trabajo y sigue las historias por donde se quedaron. */
export async function reanudarTodo() {
  anotar("equipo", "REANUDADO: este equipo vuelve a coger trabajo");
  guardarParado(false);
  try { if (SF() && SF().historiasPausarEncadenado) await SF().historiasPausarEncadenado(false); } catch (e) {}
  ponerDisponible(true);
  return { ok: true };
}
/** Parar o reanudar TODOS los equipos: este directamente y los demás (en línea) con una orden. Devuelve cuántos otros. */
export async function enTodosLosEquipos(que) {
  if (window.studioFS) await (que === "parar_todo" ? pararTodo() : reanudarTodo());
  let otros = 0;
  try {
    const r = await remotoApi("GET");
    for (const e of (r.equipos || [])) {
      if (!e.en_linea || e.id === r.yo || !(e.datos && e.datos.historias)) continue;
      try { await remotoApi("POST", { accion: "orden", para: e.id, que, args: {} }); otros++; } catch (x) {}
    }
  } catch (x) {}
  return otros;
}

/* (20-11-2026, Manu: «todos los equipos que creen historias en la misma cuenta deben tener las mismas historias
 * terminadas») LA LISTA COMPARTIDA DE TERMINADAS. El servidor guarda una fila por Short (vídeo en Drive, miniatura en
 * pequeño, recopilación, quién la hizo); cada equipo de escritorio:
 *   1) trae lo que cambió desde la última vez (poco: solo lo nuevo);
 *   2) borra aquí lo que se borró en otro equipo (carpeta de trabajo y Short; la copia de Drive se queda);
 *   3) baja la miniatura si la cambiaron en otro equipo, y sube la suya si la cambió aquí;
 *   4) pone en la lista lo suyo que haya cambiado (nada si no cambió nada);
 *   5) el portátil (el que guarda todo) se baja los Shorts que le falten; los demás, solo al abrirlos.
 * Va al arrancar, al sonar el timbre «terminadas», al terminar o bajar un Short aquí y, si no, cada 10 min. */
const K_TERM = "rs_perfil_terminadas_v1";
const leerTerm = () => { try { const j = JSON.parse(localStorage.getItem(K_TERM) || "null"); if (j && j.filas) return j; } catch (e) {} return { desde: null, filas: {}, firmas: {}, aplicadas: {} }; };
let _term = leerTerm(), _termLocales = [], _termCorre = null, _termUltima = 0, _termSinServidor = 0, _termError = "";
const _termNoBajar = new Set();
let _kEntregadas = null;
const guardarTerm = () => { try { localStorage.setItem(K_TERM, JSON.stringify(_term)); } catch (e) {} };
const msDe = (x) => (x ? Date.parse(x) || 0 : 0);
const pngDe = (f) => ((f && f.drive && f.drive.archivos) || []).find(a => /miniatura\.png$/i.test(a.nombre)) || null;
const avisarTerm = () => { try { window.dispatchEvent(new Event("rs-terminadas")); } catch (e) {} };
let _termBajando = null;     // (1-12) { nombre, hechas, total } mientras el portátil baja Shorts de Drive
const corto = (n) => String(n || "").replace(/\s*\(.*\)\s*$/, "");
/** Lo que ve la pestaña Terminadas: la lista del servidor (sin las borradas), lo de este equipo y los nombres de los equipos. */
export function terminadasEstado() {
  return { filas: Object.values(_term.filas).filter(f => !f.borrada), locales: _termLocales, equipos: _term.equipos || {}, error: _termError,
    sinServidor: Date.now() < _termSinServidor, bajando: _termBajando, web: !(SF() && SF().terminadasLocales) };
}
/** (3-12) La subida a YouTube de un Short (yt: estado, cuando, titulo, descripcion, mini, videoId, error…). Se junta con la
 * que hay, se apunta aquí al momento y se manda a la lista compartida (gana la más nueva en todos los equipos). */
export async function ponerYtTerminada(nombre, cambios) {
  const f = _term.filas[nombre];
  if (!f) throw new Error("Ese Short no está en la lista");
  const yt = { ...(f.yt || {}), ...cambios, cambio: new Date().toISOString() };
  Object.keys(yt).forEach(k => yt[k] === undefined && delete yt[k]);
  f.yt = yt; guardarTerm(); avisarTerm();
  // (22-12) si justo ahí falla la red, se repite solo (antes el apunte se quedaba en este equipo y los demás no lo veían)
  const mandar = () => pedidosApi("POST", { accion: "terminadas_poner", filas: [{ nombre, yt }] });
  for (let k = 0; ; k++) { try { await mandar(); break; } catch (e) { if (k >= 2) throw e; await new Promise(ok => setTimeout(ok, 1500 * (k + 1))); } }
  return yt;
}
export function sincronizarTerminadas(ya) {
  const s = SF();
  if (_termCorre) return _termCorre;
  if (!ya && Date.now() - _termUltima < 20000) return Promise.resolve();
  // (1-12) en el móvil (sin disco): solo la lista compartida, para verlas y abrir su Drive
  if (!s || !s.terminadasLocales) {
    _termCorre = (async () => {
      try {
        const r = await pedidosApi("POST", { accion: "terminadas", desde: _term.desde });
        _termError = "";
        for (const f of r.filas || []) { _term.filas[f.nombre] = f; if (!_term.desde || msDe(f.actualizado) > msDe(_term.desde)) _term.desde = f.actualizado; }
        if (r.equipos) _term.equipos = { ...(_term.equipos || {}), ...r.equipos };
        guardarTerm();
      } catch (e) { _termError = e.message || String(e); }
      avisarTerm();
    })().finally(() => { _termCorre = null; _termUltima = Date.now(); });
    return _termCorre;
  }
  _termCorre = (async () => {
    let loc = await s.terminadasLocales().catch(() => null);
    if (!loc || !loc.ok) return;
    _termLocales = loc.filas;
    if (Date.now() < _termSinServidor || !navigator.onLine) { avisarTerm(); return; }
    // 1) lo que cambió en el servidor
    let r;
    try { r = await pedidosApi("POST", { accion: "terminadas", desde: _term.desde }); }
    catch (e) {
      // (servidor de antes, sin la lista: se vuelve a mirar dentro de una hora)
      if (/no v[aá]lid|desconocid|400/i.test(e.message || "")) _termSinServidor = Date.now() + 3600000;
      _termError = e.message || String(e); avisarTerm(); return;
    }
    _termError = "";
    for (const f of r.filas || []) { _term.filas[f.nombre] = f; if (!_term.desde || msDe(f.actualizado) > msDe(_term.desde)) _term.desde = f.actualizado; }
    if (r.equipos) _term.equipos = { ...(_term.equipos || {}), ...r.equipos };
    // (22-12) el progreso de cada historia mira también esta lista: una terminada en cualquier equipo no vuelve a salir «a medias»
    if (s.terminadasConocidas) await s.terminadasConocidas(Object.values(_term.filas).map(f => ({ historia_id: f.historia_id || null, nombre: f.nombre, fecha: f.fecha || null }))).catch(() => {});
    const dt = driveConectadoTrabajo() ? await driveTokenTrabajo().catch(() => null) : null;
    let tocado = false;
    // 2) lo borrado en otro equipo (nunca un Short de aquí hecho DESPUÉS de borrarlo: ese vuelve a la lista)
    for (const f of Object.values(_term.filas)) {
      if (!f.borrada || _term.aplicadas[f.nombre] === f.borrada) continue;
      const l = loc.filas.find(x => x.nombre === f.nombre);
      if (l && msDe(l.fecha) > msDe(f.borrada)) continue;
      if (l) {
        const b = await s.terminadaBorrarLocal(f.nombre).catch(e => ({ ok: false, error: e.message }));
        if (!b || !b.ok) { anotar("terminadas", "no pude borrar aquí «" + f.nombre + "»: " + ((b && b.error) || "?")); continue; }
        tocado = true;
        anotar("terminadas", "borrada aquí «" + f.nombre + "» (se borró en otro equipo)");
      }
      _term.aplicadas[f.nombre] = f.borrada;
    }
    // 3) miniaturas: bajar las que cambiaron en otro equipo (hasta 5 por vuelta) y subir las cambiadas aquí (hasta 3)
    let bajadas = 0, subidas = 0;
    for (const l of loc.filas) {
      const f = _term.filas[l.nombre];
      if (!f || f.borrada || !l.local || !dt || !f.mini_md5 || !l.mini_md5) continue;
      const png = pngDe(f);
      // la de la lista es más nueva y Drive ya la tiene: se baja
      if (l.mini_md5 !== f.mini_md5 && msDe(f.mini_fecha) > msDe(l.mini_fecha)) {
        if (png && png.md5 === f.mini_md5 && bajadas < 5) {
          const b = await s.terminadaBajar(dt, f, true).catch(e => ({ ok: false, error: e.message }));
          if (b && b.ok) { bajadas++; tocado = true; }
        }
      // la de aquí es la buena (o más nueva) y Drive tiene otra: se sube
      // (30-11) UNA vez por miniatura: el 30-11 el portátil subió las mismas 6 más de 1.600 veces (mandaba luego la lista
      // vieja del disco, el servidor la daba por buena y en la vuelta siguiente «faltaba» otra vez) y tumbó la base de datos
      } else if (f.drive && !(png && png.md5 === l.mini_md5) && subidas < 3 && (_term.miniSubidas || {})[l.nombre] !== l.mini_md5) {
        _term.miniSubidas = { ...(_term.miniSubidas || {}), [l.nombre]: l.mini_md5 }; guardarTerm();
        const u = await s.terminadaMiniSubir(dt, perfilDrive(), l.nombre).catch(e => ({ ok: false, error: e.message }));
        if (u && u.ok) {
          subidas++;
          const archivos = (f.drive.archivos || []).filter(a => !(png && a.id === png.id) && a.nombre !== u.nombre);
          f.drive = l.drive = { ...f.drive, fecha: new Date().toISOString(), archivos: [...archivos, { id: u.id, md5: u.md5, nombre: u.nombre, tam: u.tam }] };
        }
      }
    }
    if (tocado) { const l2 = await s.terminadasLocales().catch(() => null); if (l2 && l2.ok) { const conDrive = loc.filas.filter(x => x.drive); loc = l2; for (const x of conDrive) { const y = loc.filas.find(z => z.nombre === x.nombre); if (y && !y.drive) y.drive = x.drive; } _termLocales = loc.filas; } }
    // 4) lo de aquí que cambió (cada fila con su «firma»: solo se manda lo que no se mandó ya)
    const poner = [];
    for (const l of loc.filas) {
      const f = _term.filas[l.nombre];
      if (f && f.borrada && !(msDe(l.fecha) > msDe(f.borrada))) continue;
      const fila = { nombre: l.nombre, fecha: l.fecha };
      if (l.historia_id) fila.historia_id = l.historia_id;
      // (30-11) la de Drive solo se manda si es MÁS NUEVA que la de la lista (si no, se pisaba la buena con la vieja del disco)
      if (l.drive && (!f || !f.drive || msDe(l.drive.fecha) > msDe(f.drive.fecha))) fila.drive = l.drive;
      if (l.mini_md5) { fila.mini_md5 = l.mini_md5; fila.mini_fecha = l.mini_fecha; }
      if ("recop" in l) fila.recop = l.recop;
      const firma = JSON.stringify(fila);
      if (_term.firmas[l.nombre] === firma && f) continue;
      if (l.mini && (!f || !f.mini || f.mini_md5 !== l.mini_md5)) fila.mini = l.mini;
      poner.push({ fila, firma });
    }
    for (let i = 0; i < poner.length; i += 30) {
      const trozo = poner.slice(i, i + 30);
      try { await pedidosApi("POST", { accion: "terminadas_poner", filas: trozo.map(x => x.fila) }); for (const x of trozo) _term.firmas[x.fila.nombre] = x.firma; }
      catch (e) { _termError = e.message || String(e); break; }
    }
    // 5) el portátil guarda TODOS los Shorts: baja de Drive los que le falten (los demás equipos, al abrirlos).
    // (1-12, él: «al abrir RandomStudio en el portátil, que se descargue solo todo lo que ha hecho el otro equipo») todos los
    // que falten en esta vuelta, de uno en uno y de fondo, con UN aviso al final: «3 historias nuevas del Ordenador».
    // Las que no se pueden bajar, o que borraste a mano de Editados, no se reintentan hasta reiniciar la app.
    if (loc.origen && dt && s.estudioEntregaBajar) {
      const faltan = Object.values(_term.filas).filter(f => !f.borrada && !_termNoBajar.has(f.nombre) && f.drive && (f.drive.archivos || []).some(a => /\.mp4$/i.test(a.nombre))
        && !loc.filas.some(l => l.nombre === f.nombre && l.local));
      const bajadasDe = {};
      for (const falta of faltan) {
        _termBajando = { nombre: falta.nombre, hechas: Object.values(bajadasDe).reduce((a, n) => a + n, 0), total: faltan.length }; avisarTerm();
        const x = await s.estudioEntregaBajar(dt, falta.drive).catch(e => ({ ok: false, error: e.message }));
        if (x && x.bajado) {
          const de = (_term.equipos || {})[falta.equipo] || "otro equipo";
          bajadasDe[de] = (bajadasDe[de] || 0) + 1;
          anotar("terminadas", "bajada de Drive «" + falta.nombre + "» (la hizo " + de + ")");
          continue;
        }
        _termNoBajar.add(falta.nombre);
        if (x && !x.ok) { anotar("terminadas", "no pude bajar «" + falta.nombre + "» de Drive: " + (x.error || "?")); if (/token|401|403|sesi[oó]n|permiso/i.test(x.error || "")) break; }
      }
      _termBajando = null;
      const partes = Object.entries(bajadasDe).map(([de, n]) => (n === 1 ? "1 historia nueva" : n + " historias nuevas") + " de" + (/^el |^la /i.test(de) ? " " : "l ") + corto(de));
      if (partes.length) {
        const txt = partes.join(" y ") + ": ya están en Editados\\RandomHistorias";
        toast("⬇ " + txt.charAt(0).toUpperCase() + txt.slice(1));
        avisar("⬇ Historias nuevas", txt, "bajadas" + Date.now());
        const l2 = await s.terminadasLocales().catch(() => null); if (l2 && l2.ok) _termLocales = l2.filas;
        try { window.dispatchEvent(new CustomEvent("rs-entregas", { detail: { bajadas: true } })); } catch (e) {}
      }
    }
    // 6) (1-12) una terminada de otro equipo que NO está en Drive no la puede bajar nadie: el 1-12 había 7 del Ordenador así
    // (su subida automática no las subió). El portátil le pide a ese equipo que la suba (una vez cada 6 h por Short, como
    // mucho 3 por vuelta); al subirla, entra en la lista con su Drive y el paso 5 la baja sola.
    if (loc.origen) {
      const pedidas = _term.pidoSubir || (_term.pidoSubir = {});
      // (2-12) nunca a sí mismo: las suyas que no están ni aquí ni en Drive (borradas a mano hace tiempo) no tienen arreglo
      const yo = await idEquipo().catch(() => null);
      const sinDrive = Object.values(_term.filas).filter(f => !f.borrada && !f.drive && f.equipo && f.equipo !== yo && f.historia_id && /^\d{2,3}_[\w-]+$/.test(f.historia_id)
        && !loc.filas.some(l => l.nombre === f.nombre) && Date.now() - (pedidas[f.nombre] || 0) > 6 * 3600000).slice(0, 3);
      for (const f of sinDrive) {
        pedidas[f.nombre] = Date.now();
        try {
          await remotoApi("POST", { accion: "orden", para: f.equipo, que: "drive_subir", args: { id: f.historia_id, que: "short" } });
          anotar("terminadas", "le pido a " + ((_term.equipos || {})[f.equipo] || "otro equipo") + " que suba a Drive «" + f.nombre + "» (no estaba)");
        } catch (e) { anotar("terminadas", "no pude pedir la subida de «" + f.nombre + "»: " + (e.message || e)); }
      }
    }
    guardarTerm(); avisarTerm();
  })().catch(e => { _termError = e.message || String(e); }).finally(() => { _termCorre = null; _termUltima = Date.now(); });
  return _termCorre;
}
/** Bajar el vídeo de una terminada a este equipo (al abrirla aquí). */
export async function bajarTerminada(nombre) {
  const f = _term.filas[nombre], s = SF();
  if (!f || !f.drive) return { ok: false, error: "Ese Short no está en Drive" };
  if (!driveConectadoTrabajo()) return { ok: false, error: "Conecta Drive en este equipo (Ajustes)" };
  const r = await s.terminadaBajar(await driveTokenTrabajo(), f, false);
  if (r && r.ok) { _termUltima = 0; await sincronizarTerminadas(true); }
  return r;
}
/** Borrar terminadas en TODOS los equipos: la lista del servidor las marca y cada equipo las borra al enterarse. */
export async function borrarTerminadas(nombres) {
  const ns = [...new Set((nombres || []).filter(Boolean))];
  if (!ns.length) return { ok: false, error: "Nada que borrar" };
  await pedidosApi("POST", { accion: "terminadas_borrar", nombres: ns });
  anotar("terminadas", "borradas en todos los equipos: " + ns.join(" · ").slice(0, 300));
  _termUltima = 0;
  await sincronizarTerminadas(true);
  const quedan = ns.filter(n => _termLocales.some(l => l.nombre === n));
  return { ok: !quedan.length, borradas: ns.length, error: quedan.length ? "No se pudieron borrar aquí: " + quedan.join(", ") + " (mira si están trabajando)" : "" };
}

/** Borra una historia de ESTE equipo (a su papelera) y la quita de la cola compartida para que se pueda volver a pedir. */
export async function borrarHistoria(id) {
  // 3-11: una TERMINADA (su Short ya está en Editados o en Drive) se borra del todo para liberar espacio, y SIN renumerar
  // las demás (su número ya se usó); las que están a medias van a la papelera y se renumeran, como siempre
  try {
    const l = await SF().historiasLista();
    const h = l && (l.historias || []).find(x => x.id === id);
    if (h && h.entregada && SF().estudioBorrarTerminada) return await SF().estudioBorrarTerminada(id);
  } catch (e) {}
  const r = await SF().estudioBorrar(id);
  if (r && r.ok) await pedidosApi("POST", { accion: "borrada", historia_id: id }).catch(() => {});
  anotar("historias", (r && r.ok ? "borrada (a la papelera) " : "NO se pudo borrar ") + id + (r && r.error ? ": " + r.error : ""));
  return r;
}
/** Varias de una vez (la orden «borrar» con ids: una sola orden por equipo, sin llegar al límite de órdenes por minuto). */
export async function borrarVarias(ids) {
  let hechas = 0, liberado = 0; const fallos = [];
  for (const id of ids) {
    const r = await borrarHistoria(id).catch(e => ({ ok: false, error: e.message }));
    if (r && r.ok) { hechas++; liberado += r.liberado || 0; } else fallos.push(id + ": " + ((r && r.error) || "?"));
  }
  return { ok: !fallos.length, hechas, liberado, error: fallos.join(" · ") };
}

/* Disponible para trabajar: al abrir RandomStudio empieza en «disponible», salvo que se dejara PARADO (v3.43.1). */
let _disponible = !leerParado();
const _oyentes = new Set();
export const disponible = () => _disponible;
export function ponerDisponible(v) { _disponible = !!v; _oyentes.forEach(f => f(_disponible)); }
export function alCambiarDisponible(f) { _oyentes.add(f); return () => _oyentes.delete(f); }

/* El trabajador: si este escritorio está disponible y libre, coge el siguiente pedido de la cola compartida.
 * Una historia se queda en el equipo que la empieza (sus archivos están ahí); mientras espera tu revisión, el equipo
 * queda libre y coge otro pedido. Los pedidos de este equipo se guardan aquí para seguir su estado aunque se reinicie. */
const K_MIOS = "rs_perfil_pedidos_mios";
const mios = () => { try { return JSON.parse(localStorage.getItem(K_MIOS) || "{}"); } catch (e) { return {}; } };
/* (6-11, Manu: «hago 6 historias a la vez y 5 las hace el ordenador y 1 el portátil, en vez de 3 y 3») REPARTO: cuántas
 * historias lleva este equipo a medias (pedidos suyos sin terminar y sin pasar a otro). Cada equipo lo publica, y nadie
 * coge una historia NUEVA si ya lleva más que otro equipo disponible: así 6 pedidos a la vez quedan 3 y 3. */
const enCursoAqui = () => Object.values(mios()).filter(x => x.tipo === "historia" && x.historia && !x.fin && !x.traspasada).length;
async function voyPorDelante() {
  try {
    const r = await remotoApi("GET");
    const rivales = (r.equipos || []).filter(e => e.id !== r.yo && e.en_linea && e.datos && e.datos.tipo === "escritorio" && e.datos.disponible !== false
      && e.datos.capacidad && e.datos.capacidad.proyecto && e.datos.capacidad.claude && typeof e.datos.enCurso === "number");
    if (!rivales.length) return false;
    return enCursoAqui() > Math.min(...rivales.map(e => e.datos.enCurso));
  } catch (e) { return false; }
}
const guardarMios = (m) => { try { localStorage.setItem(K_MIOS, JSON.stringify(m)); } catch (e) {} };
/** (22-12) cambiar UN pedido sobre lo que hay guardado AHORA. Subir o bajar una copia tarda minutos: guardar la lista de antes pisaba lo
 * que cambió mientras (una historia parada a mano volvía a arrancar). null: quitarlo. */
const marcarMio = (id, cambios) => { const m = mios(); m[id] = { ...(m[id] || {}), ...cambios }; guardarMios(m); return m; };
/* v3.40.4: lo que se paró por el LÍMITE de uso de Claude espera aquí a que se restablezca y luego sigue solo: historias
 * (de la cola o empezadas a mano) y pedidos de ideas. { "h:<historia>": hora, "i:<pedido>": hora } */
const K_LIM = "rs_perfil_limite";
const esperas = () => { try { return JSON.parse(localStorage.getItem(K_LIM) || "{}"); } catch (e) { return {}; } };
const guardarEsperas = (w) => { try { localStorage.setItem(K_LIM, JSON.stringify(w)); } catch (e) {} };
const hora = (ms) => new Date(ms).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
// (15-11, Manu: «cuando se acabe el límite de Claude, que las historias no se releven de un ordenador a otro, que se
// esperen») hasta cuándo dura el límite en este equipo (0 = sin límite). Mientras dure: no se pasa nada al otro equipo,
// no se coge trabajo nuevo y el servidor no deja que otro equipo releve sus historias (va en el estado: limiteHasta)
const limiteAqui = () => { const v = Object.values(esperas()).filter(x => Number(x) > Date.now()); return v.length ? Math.max(...v.map(Number)) : 0; };

/* v3.41.2 REPARTO: el ordenador prepara (guion y voces) y el portátil anima (escena, animatic, render, montaje).
 * v3.41.7: el ordenador prepara TODAS las suyas antes de animar ninguna; cada preparada se ofrece al portátil. */
let _soyDueno = false;
const BLENDER = ["escena", "animatic", "render", "montaje"];
// (v3.50) lo que Claude hace sin Roblox Studio va en paralelo (una por historia, sin límite): no espera a que el equipo quede libre
const LIGERAS = ["guion", "voces", "escribir"];
const ETAPA_TXT = { guion: "guion", voces: "voces y efectos", escribir: "escribir la escena", escena: "escena 3D", animatic: "animatic", render: "render", montaje: "montaje" };
/** Historia preparada en este equipo: si el servidor dice que el portátil puede animarla, se sube su copia y se le pasa. */
/** (6-11) otro equipo en línea, disponible, con Roblox Studio y Drive y SIN nada en Studio (ni tarea ni render de fondo). */
async function equipoStudioLibre() {
  try {
    const r = await remotoApi("GET");
    return (r.equipos || []).find(e => e.id !== r.yo && e.en_linea && e.datos && e.datos.tipo === "escritorio" && e.datos.disponible !== false
      && e.datos.capacidad && e.datos.capacidad.blender && e.datos.capacidad.proyecto && e.datos.capacidad.claude && e.datos.capacidad.drive
      && !e.datos.tarea && !e.datos.fondo && !(Number(e.datos.limiteHasta) > Date.now())) || null;
  } catch (x) { return null; }
}
/** (7-12, él: «que las voces se hagan con el portátil y luego se reparta el 3D entre los dos») otro equipo en línea y
 * disponible con la clave de fish.audio funcionando, Claude, Drive y el proyecto: el que hace las voces que aquí no se pueden. */
async function equipoConVoces() {
  try {
    const r = await remotoApi("GET");
    return (r.equipos || []).find(e => e.id !== r.yo && e.en_linea && e.datos && e.datos.tipo === "escritorio" && e.datos.disponible !== false
      && e.datos.capacidad && e.datos.capacidad.fish && !e.datos.capacidad.fishError && e.datos.capacidad.proyecto && e.datos.capacidad.claude
      && e.datos.capacidad.drive && !(Number(e.datos.limiteHasta) > Date.now())) || null;
  } catch (x) { return null; }
}

async function pasarAlPortatil(pid, id, para, voces) {
  const s = SF();
  // v3.45.11: cada paso queda escrito en el pedido (se ve en la cola y desde el otro equipo): antes, si algo fallaba, la
  // historia se quedaba «esperando» sin que nadie supiera por qué
  // (19-11) el último motivo vuelve como error: el detalle del pedido se pisa en la vuelta siguiente y no se veía por qué falló
  let motivo = "", rvPrev = null;
  const nota = (det) => { motivo = det; return pedidosApi("POST", { accion: "estado", id: Number(pid), estado: "trabajando", detalle: "➡️ pasar al otro equipo: " + det }).catch(() => {}); };
  const no = () => ({ traspasado: false, error: motivo ? "No se pudo pasar: " + motivo : undefined });
  const c = await pedidosApi("POST", { accion: "fase_blender", id: Number(pid), consulta: true, ...(para ? { para } : {}), ...(voces ? { voces: true } : {}) });
  if (!c.pasar) { if (para) await nota(voces ? "el otro equipo no está en línea o no tiene la clave de fish.audio" : "el otro equipo no está en línea o no tiene Roblox Studio/Drive"); return no(); }
  if (!s.estudioRelevoPreparar || !driveConectadoTrabajo()) { await nota("este equipo no tiene Drive conectado"); return no(); }
  // v3.45.10: la copia que ya está en Drive (se sube tras cada etapa) sirve si la historia no ha cambiado desde entonces:
  // el otro equipo la coge AL MOMENTO, sin volver a empaquetar y subir ~120 MB (él: "¿por qué no detectan los dos equipos
  // los archivos del Drive?")
  try {
    const g = await pedidosApi("GET");
    const ped = (g.pedidos || []).find(x => Number(x.id) === Number(pid));
    const rv = ped && ped.args && ped.args.relevo;
    rvPrev = rv || null;
    if (!para && rv && rv.archivo && rv.fecha && s.estudioCambiadoDesde && ["escribir", "escena", "animatic"].includes(rv.etapa)) {
      const ch = await s.estudioCambiadoDesde(id, rv.fecha);
      if (ch && ch.ok && !ch.cambiado) { await nota("uso la copia que ya está en Drive"); return pedidosApi("POST", { accion: "fase_blender", id: Number(pid), relevo: { archivo: rv.archivo, md5: rv.md5, tam: rv.tam } }); }
      if (ch && ch.ok) await nota("la copia de Drive es anterior a " + (ch.archivo || "un cambio") + ": preparo otra");
    }
  } catch (e) {}
  await nota("empaquetando la copia…");
  const pr = await s.estudioRelevoPreparar(id, !!para);
  if (!pr || !pr.ok) { await nota("no se pudo empaquetar: " + ((pr && pr.error) || "?")); return no(); }
  await nota("subiendo la copia a Drive…");
  const up = await s.estudioRelevoSubir(id, await driveTokenTrabajo());
  if (!up || !up.ok) { await nota("no se pudo subir a Drive: " + ((up && up.error) || "?")); return no(); }
  // (30-11) la copia nueva (mismo nombre en Drive) se apunta YA en el pedido: si el pase no salía, el pedido se quedaba con el
  // md5 de la anterior y el equipo que la recibía la rechazaba («no es idéntica»)
  await pedidosApi("POST", { accion: "relevo", id: Number(pid), relevo: { archivo: up.archivo, md5: up.md5, tam: up.tam, etapa: (rvPrev && rvPrev.etapa) || "" } })
    .catch(e => anotar("relevo", "la copia nueva de " + id + " no quedó apuntada en el pedido: " + ((e && e.message) || e)));
  const f = await pedidosApi("POST", { accion: "fase_blender", id: Number(pid), relevo: { archivo: up.archivo, md5: up.md5, tam: up.tam }, ...(para ? { para } : {}), ...(voces ? { voces: true } : {}) });
  if (!f || !f.traspasado) { await nota("el servidor no la dejó pasar: " + ((f && (f.error || (f.pasar === false ? "el otro equipo ya no está disponible" : ""))) || "?")); return no(); }
  return f;
}

/* (3/11) «Seguir en…»: él elige en qué equipo sigue una historia (p. ej. el render de la 17 en el portátil). Lo ejecuta el
 * equipo que la lleva: para lo que esté haciendo con ella, sube su copia (con los planos ya renderizados) y la deja para
 * ese equipo, que la coge en cuanto quede libre. */
export async function pasarHistoria(hid, destino) {
  const s = SF(), m = mios();
  if (!/^\d{2,3}_[\w-]+$/.test(hid) || !destino) return { ok: false, error: "Faltan datos" };
  const pid = Object.keys(m).find(k => m[k].historia === hid && !m[k].fin && !m[k].traspasada);
  if (!pid) return { ok: false, error: "Esa historia no la lleva este equipo" };
  // (19-11) también si esta historia se graba DE FONDO o va en paralelo (guion, voces, escribir): antes no se paraba y la
  // copia fallaba al momento («Esa historia está en marcha»), como la 51 pasada a mano al portátil
  const conElla = (t) => !!t && ((t.activa && t.id === hid) || (t.fondo && t.fondo.id === hid) || (t.ligeras || []).some(y => y.id === hid));
  const t = s.historiasTareaEstado ? await s.historiasTareaEstado() : null;
  if (conElla(t)) {
    _parando = Date.now();                 // (no cuenta como fallo)
    await s.historiasCancelar(hid);
    for (let i = 0; i < 30; i++) { await new Promise(r => setTimeout(r, 1000)); const t2 = await s.historiasTareaEstado(); if (!conElla(t2)) break; }
  }
  m[pid].ofrecida = Date.now(); m[pid].pausada = Date.now(); guardarMios(m);
  const r = await pasarAlPortatil(pid, hid, destino).catch(e => ({ error: e.message || String(e) }));
  if (r && r.traspasado) {
    const m2 = mios(); if (m2[pid]) { m2[pid].traspasada = true; guardarMios(m2); }
    anotar("relevo", "historia " + hid + " pasada a mano al equipo " + String(destino).slice(0, 8));
    toast("➡️ Historia " + hid.split("_")[0] + ": pasa al otro equipo");
    return { ok: true };
  }
  const m3 = mios(); if (m3[pid]) { delete m3[pid].pausada; guardarMios(m3); }     // (no se pudo: sigue aquí)
  return { ok: false, error: (r && r.error) || "No se pudo pasar: mira el detalle del pedido" };
}

/* (5/11) Los comentarios recientes del canal de RandomHistorias (con la sesión de Google de ese perfil), para las ideas
 * que sugiere la gente. 1 unidad de cuota por página de 100. */
const CANAL_HISTORIAS = "UCt7hr6bzAxETC8y961WmH4g";
async function comentariosDelCanal() {
  const tk = await tokenTrabajo();
  const out = [];
  let pag = "";
  for (let i = 0; i < 2; i++) {
    const u = "https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&maxResults=100&order=time&textFormat=plainText&allThreadsRelatedToChannelId=" + CANAL_HISTORIAS + (pag ? "&pageToken=" + pag : "");
    const r = await fetch(u, { headers: { Authorization: "Bearer " + tk } });
    if (!r.ok) break;
    const d = await r.json();
    for (const it of d.items || []) {
      const c = it.snippet && it.snippet.topLevelComment && it.snippet.topLevelComment.snippet;
      if (c && c.textDisplay && c.authorChannelId && c.authorChannelId.value !== CANAL_HISTORIAS) out.push({ autor: String(c.authorDisplayName || "").replace(/^@/, ""), texto: c.textDisplay, likes: c.likeCount || 0 });
    }
    pag = d.nextPageToken; if (!pag) break;
  }
  // los que más pinta tienen de sugerencia primero (piden algo o tienen likes)
  const pide = t => /(haz|has|podr[ií]as|hagan|hacer|historia|pueblo|deber[ií]as|quiero|ojal[aá]|idea|sobre|de\s+(uno|una)\b)/i.test(t);
  return out.sort((a, b) => (pide(b.texto) - pide(a.texto)) || (b.likes - a.likes)).slice(0, 60);
}

let _trabajador = false;
export function iniciarTrabajador(t) {
  if (t) _toast = t;
  const s = SF();
  if (_trabajador || !s || !s.estudioCrear) return;
  _trabajador = true;
  let ocupadoCogiendo = false, ultimoAviso = {};
  let pedidosNuevos = true, reclamadoA = 0;       // (10-11) ver «coger trabajo nuevo»
  const detalles = {};
  // (30-11) tras un fallo del servidor, 5 min antes de repetir el mismo aviso (antes, cada 15 s para siempre); y si el
  // servidor dice que el pedido no existe, se da por cerrado
  const frenoAviso = {}, _perdidos = new Set();
  const pedidoPerdido = (e) => !!e && (e.status === 404 || /no existe|not found/i.test(e.message || ""));
  const cerrarPerdido = (pid, e) => {
    if (_perdidos.has(String(pid))) return;
    _perdidos.add(String(pid));
    const m = mios(); if (m[pid] && !m[pid].fin) { m[pid].fin = true; guardarMios(m); }
    anotar("equipo", "el pedido " + pid + " ya no existe en el servidor: se da por cerrado", { error: (e && e.message) || "" });
  };
  const avisarDetalle = (pid, det) => {
    if (detalles[pid] === det || (frenoAviso["d" + pid] || 0) > Date.now()) return;
    detalles[pid] = det;
    pedidosApi("POST", { accion: "estado", id: Number(pid), estado: "trabajando", detalle: det }).catch((e) => {
      if (pedidoPerdido(e)) return cerrarPerdido(pid, e);
      delete detalles[pid]; frenoAviso["d" + pid] = Date.now() + 5 * 60000;
    });
  };
  const avisarPedido = (id, estado, extra) => {
    const k = id + estado + (estado === "trabajando" && extra && extra.detalle ? ":" + extra.detalle : "");   // (v3.41.9) el detalle cuenta
    if (ultimoAviso[k] || (frenoAviso[k] || 0) > Date.now()) return Promise.resolve();
    ultimoAviso[k] = 1;
    return pedidosApi("POST", { accion: "estado", id, estado, ...(extra || {}) }).catch((e) => {
      if (pedidoPerdido(e)) return cerrarPerdido(id, e);
      delete ultimoAviso[k]; frenoAviso[k] = Date.now() + 5 * 60000;
    });
  };

  // los fallos de una etapa de una historia de la cola
  s.onHistoriasProgreso && s.onHistoriasProgreso((d) => {
    if (d.tipo !== "fin" || d.bloqueada) return;       // (bloqueada: la etapa ni empezó, p. ej. clave de ElevenLabs mala)
    const m = mios(), p = Object.keys(m).find(k => m[k].historia === d.id);
    if (d.ok) { if (p && m[p].fallos) { m[p].fallos = 0; guardarMios(m); } return; }
    // parada a mano (botón «Parar» o «Parar todo»): no se reintenta hasta que la sigas tú
    if (d.cancelada || Date.now() - _parando < 20000) { if (p) { m[p].pausada = Date.now(); guardarMios(m); } return; }
    // v3.41.3: el porqué del último fallo, a la vista en «Equipos» (antes había que adivinarlo)
    _ultimoFallo = { id: d.id, etapa: d.etapa || "", texto: String(d.informe || "").slice(-1500), fecha: Date.now() };
    anotar("historias", "fallo apuntado en " + (d.etapa || "") + " de " + d.id + " (se reintenta sola)", { informe: String(d.informe || "").slice(-300) });
    try { localStorage.setItem(K_FALLO, JSON.stringify(_ultimoFallo)); } catch (e) {}
    if (d.limite) {
      const w = esperas(); w["h:" + d.id] = d.limite; guardarEsperas(w);
      const txt = "Historia " + d.id.split("_")[0] + " · sigue sola a las " + hora(d.limite);
      if (p) { delete ultimoAviso[p + "trabajando"]; avisarPedido(Number(p), "trabajando", { historia_id: d.id, detalle: "⏸ límite de Claude: sigue a las " + hora(d.limite) }); }
      avisar("⏸ Se acabó el límite de Claude", txt, "l" + d.id);
      toast("⏸ Límite de Claude. " + txt);
      return;
    }
    // v3.41.2: un fallo se reintenta solo a los 2 min, hasta 3 veces (muchos «fallos» eran la app reiniciándose al
    // actualizar, y esas historias se quedaban paradas para siempre)
    if (p) {
      const x = m[p];
      // (30-11) «parar»: la etapa terminó 3 veces sin dejarse hecha (historias.cjs): se para ya, sin más intentos de Opus
      x.fallos = d.parar ? Math.max(3, (x.fallos || 0) + 1) : (x.fallos || 0) + 1; x.reintentar = Date.now() + 2 * 60000; x.parada = x.fallos >= 3; guardarMios(m);
      delete ultimoAviso[p + "trabajando"]; delete ultimoAviso[p + "fallido"];
      if (x.parada) {
        avisarPedido(Number(p), "fallido", { detalle: "se paró en " + (d.etapa || "una etapa") + " (3 intentos)" });
        avisar("⚠️ Una historia se paró", "Historia " + d.id.split("_")[0] + " (" + d.id.replace(/^[0-9]+_/, "").replace(/_/g, " ") + ") · " + (d.etapa || "una etapa") + " · 3 intentos", "f" + d.id);
      } else avisarPedido(Number(p), "trabajando", { historia_id: d.id, detalle: "falló " + (d.etapa || "una etapa") + ": lo reintento en 2 min (" + x.fallos + "/3)" });
    }
  });
  s.onEstudioIdeas && s.onEstudioIdeas((d) => {
    // (4-12) con la cola de ideas, cada tanda dice de qué pedido es; las tandas pedidas aquí a mano no tienen pedido
    pedidosNuevos = true;           // libre otra vez para coger ideas de la cola compartida
    const m = mios(), p = d.pedido ? (m[d.pedido] && m[d.pedido].tipo === "ideas" && !m[d.pedido].fin ? String(d.pedido) : null)
      : (d.titulo ? null : Object.keys(m).find(k => m[k].tipo === "ideas" && !m[k].fin));
    if (p && d.quitada) { m[p].fin = true; guardarMios(m); pedidosApi("POST", { accion: "cancelar", id: Number(p) }).catch(() => {}); return; }
    if (p && !d.ok && d.limite) {
      const w = esperas(); w["i:" + p] = d.limite; guardarEsperas(w);
      delete ultimoAviso[p + "trabajando"];
      avisarPedido(Number(p), "trabajando", { detalle: "⏸ límite de Claude: sigue a las " + hora(d.limite) });
      avisar("⏸ Se acabó el límite de Claude", "Las ideas siguen solas a las " + hora(d.limite), "li" + p);
      return;
    }
    if (p) { m[p].fin = true; guardarMios(m); avisarPedido(Number(p), d.ok ? "hecho" : "fallido", { detalle: d.ok ? d.n + " ideas nuevas" : d.error }); }
  });
  // v3.41 RELEVO: al terminar cada etapa, el motor prepara una copia de la historia y aquí se sube a Drive; si este equipo
  // se apaga, otro la sigue desde ahí. Solo las historias de la cola, y si este equipo tiene Drive conectado.
  s.onHistoriasProgreso && s.onHistoriasProgreso(async (d) => {
    if (d.tipo !== "relevo" || !s.estudioRelevoSubir || !driveConectadoTrabajo()) return;
    const m = mios(), p = Object.keys(m).find(k => m[k].historia === d.id && !m[k].fin);
    if (!p) return;
    try {
      const r = await s.estudioRelevoSubir(d.id, await driveTokenTrabajo());
      if (r && r.ok) {
        await pedidosApi("POST", { accion: "relevo", id: Number(p), relevo: { archivo: r.archivo, md5: r.md5, tam: r.tam, etapa: d.etapa } });
        const m2 = mios(); if (m2[p]) { m2[p].relevo = r.archivo; guardarMios(m2); }
      } else anotar("relevo", "no se pudo subir la copia de " + d.id + " tras " + d.etapa + ": " + ((r && r.error) || "?"));
    } catch (e) { anotar("relevo", "la copia de " + d.id + " (tras " + d.etapa + ") no quedó apuntada en el pedido: " + ((e && e.message) || e)); }   // (30-11) antes se tragaba
  });
  // v3.41: ¿alguna historia de este equipo la siguió otro mientras este estaba apagado? Entonces aquí se aparta (no se
  // borra: va a historias/_relevadas) y no se reanuda. Hasta comprobarlo, este equipo no reanuda nada.
  let revisadoRelevo = false;
  const comprobarRelevos = async () => {
    try {
      const r = await pedidosApi("GET");
      _soyDueno = ((r.equipos || []).find(e => e.id === r.yo) || {}).rol === "dueno";
      const m = mios(); let cambio = false;
      const w = esperas(); let generando = null;
      for (const [pid, x] of Object.entries(m)) {
        if (x.fin) continue;
        const ped0 = (r.pedidos || []).find(q => String(q.id) === String(pid));
        // (30-11) cancelado o hecho en el servidor (o unas ideas fallidas): fin, y ni «Reanudar todo» ni el límite lo vuelven a
        // empezar. Las historias «fallido» no: son paradas de aquí, que una versión nueva vuelve a intentar a propósito
        // (si lo lleva OTRO equipo, sigue lo de abajo: se aparta la copia de aquí como relevada)
        if (ped0 && (!ped0.equipo || ped0.equipo === r.yo) && (["cancelado", "hecho"].includes(ped0.estado) || (x.tipo === "ideas" && ped0.estado === "fallido"))) {
          x.fin = true; cambio = true;
          if (x.historia) delete w["h:" + x.historia];
          delete w["i:" + pid];
          anotar("equipo", "el pedido " + pid + (x.historia ? " (" + x.historia + ")" : "") + " está «" + ped0.estado + "» en la cola: no se sigue");
          continue;
        }
        // (30-11) unas ideas que se estaban pensando cuando se cerró la app se quedaban «trabajando» para siempre: al arrancar,
        // si no se están generando ni esperan al límite, se cierran
        if (x.tipo === "ideas") {
          if (!revisadoRelevo && !w["i:" + pid]) {
            if (generando === null) generando = !!(((await s.estudioIdeas().catch(() => null)) || {}).generando);
            if (!generando) {
              x.fin = true; cambio = true;
              await pedidosApi("POST", { accion: "estado", id: Number(pid), estado: "fallido", detalle: "se cortó (reinicio)" }).catch(() => {});
            }
          }
          continue;
        }
        if (x.tipo !== "historia") continue;
        const ped = ped0;
        if (!ped || !ped.equipo || ped.equipo === r.yo) continue;
        // v3.41.2: la que pasó al portátil ya la está animando él: aquí se aparta sin avisar (es lo previsto)
        if (x.traspasada) { x.fin = true; cambio = true; if (s.estudioRelevada) await s.estudioRelevada(x.historia).catch(() => {}); continue; }
        x.fin = true; x.relevada = true; cambio = true;
        if (s.estudioRelevada) await s.estudioRelevada(x.historia).catch(() => {});
        toast("🔁 La historia " + String(x.historia).split("_")[0] + " la siguió otro equipo mientras este estaba apagado");
      }
      // v3.41.3: historias que el servidor da a este equipo pero que aquí no estaban apuntadas (p. ej. un pedido cancelado
      // por repetido y reactivado): se adoptan, para seguirlas, reintentarlas y darlas por hechas como las demás
      const locales = ((await s.historiasLista().catch(() => null)) || {}).historias || [];
      for (const ped of (r.pedidos || [])) {
        if (ped.tipo !== "historia" || ped.equipo !== r.yo || !ped.historia_id || m[ped.id] || !["asignado", "trabajando", "revision"].includes(ped.estado)) continue;
        if (!locales.some(h => h.id === ped.historia_id)) continue;
        m[ped.id] = { tipo: "historia", historia: ped.historia_id, faseOk: _soyDueno }; cambio = true;
      }
      // (9-11) historias NUEVAS que el servidor da a este equipo pero que aquí nunca empezaron (sin historia, sin apuntar y
      // hace más de 3 min): vuelven a la cola para el primero que pueda (cancelar + reintentar; sin avisos al móvil)
      if (!ocupadoCogiendo) for (const ped of (r.pedidos || [])) {
        if (ped.tipo !== "historia" || ped.equipo !== r.yo || ped.estado !== "asignado" || ped.historia_id || m[ped.id]) continue;
        if (Date.now() - new Date(ped.actualizado || ped.creado).getTime() < 3 * 60000) continue;
        try {
          await pedidosApi("POST", { accion: "cancelar", id: ped.id });
          await pedidosApi("POST", { accion: "reintentar", id: ped.id });
          anotar("equipo", "la historia «" + (ped.titulo || ped.id) + "» estaba atada a este equipo sin empezar: vuelve a la cola");
        } catch (e) {}
      }
      if (cambio) { guardarMios(m); guardarEsperas(w); }
      revisadoRelevo = true;
    } catch (e) {}
  };

  let relevoFalloA = 0;      // (30-11) cuándo falló el último relevo (una hora sin pedir otro)
  let iaLeidaA = 0, soltadoA = 0;   // (8-12) la cuenta de Claude de cada perfil; las esperas del límite soltadas
  const vueltaUna = async () => {
    if (!navigator.onLine || ocupadoCogiendo) return;
    // (8-12) cada 10 min, la cuenta de Claude de cada perfil (cambiarla en otro equipo no llegaba hasta reiniciar)
    if (Date.now() - iaLeidaA > 10 * 60000) { iaLeidaA = Date.now(); refrescarIaPerfiles().catch(() => {}); }
    let aj, t, l;
    try { [aj, t, l] = await Promise.all([s.estudioAjustes(), s.historiasTareaEstado(), s.historiasLista()]); } catch (e) { return; }
    // (8-12) lo que espera al límite de Claude sigue YA si la cuenta con la que trabajaría ahora este perfil tiene margen
    // (cambió la cuenta del perfil, o el equipo pasó solo a otra cuenta): antes esperaba a que se restableciera la que se
    // agotó aunque hubiera otra libre (11 historias paradas 5 h en el Ordenador con «maggi» al 14 %). Como mucho cada 10 min:
    // si vuelve a saltar el límite, cada historia vuelve a esperar a su hora.
    if (aj && aj.claudeLibre && aj.claudeLibre.libre && limiteAqui() > 0 && Date.now() - soltadoA > 10 * 60000) {
      soltadoA = Date.now();
      const w0 = esperas(); let n = 0;
      for (const k of Object.keys(w0)) if (Number(w0[k]) > Date.now()) { w0[k] = Date.now(); n++; }
      guardarEsperas(w0);
      if (n) { anotar("claude", "la cuenta «" + aj.claudeLibre.cuenta + "» tiene margen: " + n + (n === 1 ? " cosa que esperaba" : " cosas que esperaban") + " al límite siguen ya"); toast("▶ Claude con margen («" + aj.claudeLibre.cuenta + "»): sigo con lo que esperaba al límite"); }
    }
    // v3.41.8: kit y recursos nuevos del portátil esperando: se instalan en este hueco, antes de empezar nada
    // (30-11) tampoco con tareas ligeras de Claude en marcha (editan el kit); mientras tanto no se empieza nada nuevo, para que
    // acaben y el kit entre
    if ((_basePendiente || _kitPendiente) && _instalarBase && !(t && t.activa)) { if (!((t && t.ligeras) || []).length) await _instalarBase(); return; }
    const m = mios(), w = esperas();
    // (v3.51) «trabajar hasta»: lo que va después de esa etapa no se empieza ni se ofrece al otro equipo
    const ORDEN_ET = ["guion", "voces", "escribir", "escena", "animatic", "render", "montaje"];
    const hasta = ((aj && aj.ajustes) || {}).hasta || "";
    const pasaDe = (id) => !!hasta && ORDEN_ET.indexOf(id) > ORDEN_ET.indexOf(hasta);
    // 0) lo que esperaba al límite de Claude: a su hora, sigue (de uno en uno, y solo si estoy disponible y libre)
    const vencida = Object.keys(w).find(k => w[k] <= Date.now());
    // (v3.50) aunque Studio esté ocupado: estudioAvanzar la pone en marcha (guion, voces, escribir) o en la cola
    if (vencida && _disponible && revisadoRelevo) {
      delete w[vencida]; guardarEsperas(w);
      const id = vencida.slice(2);
      // (30-11) no la que su pedido ya está cerrado (p. ej. cancelada mientras esperaba al límite)
      const suyos = Object.values(m).filter(x => x.historia === id), cerrada = suyos.length > 0 && suyos.every(x => x.fin);
      try {
        if (vencida[0] === "h" && !cerrada && (l.historias || []).some(h => h.id === id)) {
          const pid = Object.keys(m).find(k => m[k].historia === id);
          if (pid) delete ultimoAviso[pid + "trabajando"];
          await s.estudioAvanzar(id);
          toast("▶ Límite de Claude restablecido: sigo con la historia " + id.split("_")[0]);
          avisar("▶ Límite restablecido", "Sigo con la historia " + id.split("_")[0], "l" + id);
        } else if (vencida[0] === "i" && m[id] && !m[id].fin) {
          delete ultimoAviso[id + "trabajando"];
          await s.estudioIdeasGenerar(Number(m[id].n) || 5, String(m[id].pista || ""), null, m[id].opc || {});
          avisarPedido(Number(id), "trabajando", { detalle: "pensando ideas" });
        }
      } catch (e) {}
      return;
    }
    // 1) seguir el estado de mis pedidos. v3.41.2: las historias EMPEZADAS van antes que cualquier pedido nuevo (de la más
    // antigua a la más nueva); se apunta la primera que puede seguir aquí
    let empezada = null;
    const blender = [];             // v3.41.7: empezadas a las que les toca Blender (en el ordenador, van al final)
    // (6-11, Manu: «3 historias paradas cuando el ordenador podría estar haciéndolas») las del portátil que esperan a Roblox
    // Studio mientras el suyo está ocupado (render de fondo u otra etapa): se pasan a otro equipo con Studio LIBRE
    const esperaStudio = [];
    const sinVoces = [];            // (7-12) les tocan las voces y aquí no hay clave de fish.audio
    const ordenadas = Object.entries(m).sort((a, b) => String(a[1].historia || "").localeCompare(String(b[1].historia || "")));
    for (const [pid, x] of ordenadas) {
      if (!x.fin && _perdidos.has(String(pid))) x.fin = true;       // (30-11) el servidor ya no lo tiene
      if (x.tipo !== "historia" || !x.historia || x.fin || x.traspasada) continue;
      const h = (l.historias || []).find(y => y.id === x.historia);
      if (!h) {
        // (22-12) su historia ya no existe en este equipo: tras 24 h sin moverse se cierra (había dos «trabajando» desde el 19-11)
        if (!(l.historias || []).length) continue;
        if (!x.sinHistoria) x.sinHistoria = Date.now();
        else if (Date.now() - x.sinHistoria > 24 * 3600000) { x.fin = true; avisarPedido(Number(pid), "fallido", { detalle: "la historia ya no está en ningún equipo" }); }
        continue;
      }
      if (x.sinHistoria) delete x.sinHistoria;
      const et = h.etapas || [];
      if (x.parada && x.fallos === undefined) { x.parada = false; x.fallos = 1; }   // las paradas de antes: se reintentan
      if (x.pausada === true) x.pausada = false;   // (v3.41.7) las paradas a mano de antes se quedaban así para siempre
      if (h.entregada || (et.length && et.every(e => e.estado === "hecho"))) {
        x.fin = true; avisarPedido(Number(pid), "hecho", { historia_id: h.id, detalle: "Short entregado" });
        // v3.41: la copia de relevo ya no hace falta (ni aquí ni en Drive)
        if (s.estudioRelevoBorrar) driveTokenTrabajo().then(tk => s.estudioRelevoBorrar(h.id, tk, x.relevo || null)).catch(() => {});
      }
      else if (et.some(e => e.estado === "revisar")) { delete ultimoAviso[pid + "trabajando"]; avisarPedido(Number(pid), "revision", { historia_id: h.id, detalle: "te toca revisar: " + ({ guion: "el guion", voces: "las voces", animatic: "el animatic" }[(et.find(e => e.estado === "revisar") || {}).id] || "una etapa") }); }
      else if (t && t.activa && t.id === h.id) { x.parada = false; x.pausada = false; x.quieta = 0; delete ultimoAviso[pid + "revision"]; avisarPedido(Number(pid), "trabajando", { historia_id: h.id, detalle: t.etapa || "" }); }
      // (v3.50) en paralelo (guion, voces o escribir la escena) mientras el hueco principal hace otra cosa
      else if (((t && t.ligeras) || []).some(y => y.id === h.id)) { const y = t.ligeras.find(z => z.id === h.id); x.parada = false; x.pausada = false; x.quieta = 0; delete ultimoAviso[pid + "revision"]; avisarPedido(Number(pid), "trabajando", { historia_id: h.id, detalle: (ETAPA_TXT[y.etapa] || y.etapa || "") + " (en paralelo)" }); }
      // v3.48: la que se graba de fondo (Roblox Studio) también está trabajando, aunque el hueco principal haga otra cosa
      else if (t && t.fondo && t.fondo.id === h.id) { x.parada = false; x.pausada = false; x.quieta = 0; avisarPedido(Number(pid), "trabajando", { historia_id: h.id, detalle: "render (de fondo)" }); }
      // a medias (equipo apagado, app actualizada, fallo que se reintenta…): se apunta para seguirla (si lleva quieta dos
      // vueltas, para no pisar el paso de una etapa a la siguiente; nunca la parada a mano ni la que espera al límite)
      else if ((!(t && t.activa) || LIGERAS.includes((et.find(e => e.estado === "pendiente") || {}).id)) && !x.parada && !x.pausada && !w["h:" + h.id] && Date.now() >= (x.reintentar || 0)) {
        const sig = et.find(e => e.estado === "pendiente");
        if (sig && pasaDe(sig.id)) { avisarDetalle(pid, "en espera: hoy se trabaja solo hasta «" + (ETAPA_TXT[hasta] || hasta) + "»"); continue; }
        // v3.41.6: sin una clave de ElevenLabs que funcione, las voces ni se intentan (antes fallaban cada 2 min, en bucle)
        // (7-12, él: «creo que no están en marcha»): el pedido se quedaba en «guion (en paralelo)» horas después de acabar
        // el guion, sin decir que las voces esperaban la clave; ahora lo dice (se ve en la cola y en el móvil)
        // (7-12) y se pasa al equipo que sí tiene la clave (más abajo, de una en una): allí se hacen las voces y luego el 3D
        // se reparte entre los dos como siempre
        if (sig && sig.id === "voces" && aj.fishError) { sinVoces.push({ pid, x, h, sig }); avisarDetalle(pid, "en espera: " + (/no se puede leer/.test(aj.fishError) ? "la clave de fish.audio de este equipo no se puede leer" : "falta la clave de fish.audio en este equipo") + " (RandomHistorias → Ajustes)"); continue; }   // (1-12) las voces son de fish.audio, no de ElevenLabs
        // v3.48: con Studio grabando de fondo, las que necesitan Studio esperan y este equipo sigue con guiones y voces
        // (19-11, Manu: «solo lo hacen en el ordenador, no se pasan al portátil») en el ordenador también se OFRECEN al
        // portátil: antes se quedaban «preparada · espera» todo el rato que el ordenador grababa otra de fondo
        if (sig && t && t.fondo && ["escena", "animatic", "render"].includes(sig.id)) { if (!pasaDe(sig.id)) (_soyDueno ? esperaStudio : blender).push({ pid, x, h, sig }); continue; }
        if (sig && (x.quieta = (x.quieta || 0) + 1) >= 2) {
          // v3.49.2 — PRIORIDADES (Manu, 1-11): 1) las historias empezadas antes que nada nuevo; 2) el portátil anima y
          // renderiza; 3) el ordenador PREPARA TODO (guion y voces) y, «cuando acabe de preparar todo», se pone también a
          // animar y renderizar. La 3.47.1 hacía que el ordenador rodara cada historia nada más prepararla aunque quedaran
          // otras por preparar: ahora la escena, el animatic y el render del ordenador esperan (y se ofrecen al portátil)
          // hasta que no haya nada que preparar (más abajo, «nada nuevo que preparar»). Sin Studio, siempre se ofrecen.
          if (BLENDER.includes(sig.id) && (!aj.blender || (!_soyDueno && !x.faseOk))) blender.push({ pid, x, h, sig });
          else if (!empezada) empezada = { pid, x, h, sig };
        }
      }
      // v3.45.9: mientras este equipo está con OTRA historia, las suyas que esperan escena, animatic o render se ofrecen
      // al otro equipo aunque ya se animaran aquí: la sigue el primero que quede libre (él, 3/11: "que no se fijen para
      // siempre las historias para un dispositivo, que la haga el que esté disponible"). El montaje no: necesita los
      // planos renderizados, que no viajan en la copia, y son 4 minutos.
      else if (t && t.activa && t.id !== h.id && !_soyDueno && !x.parada && !x.pausada && !w["h:" + h.id]) {
        const sig = et.find(e => e.estado === "pendiente");
        if (sig && ["escena", "animatic", "render"].includes(sig.id) && !pasaDe(sig.id)) blender.push({ pid, x, h, sig });
      }
      // (6-11) lo mismo en el portátil (antes nunca pasaba nada: era la regla que dejaba al ordenador parado)
      else if (t && t.activa && t.id !== h.id && _soyDueno && !x.parada && !x.pausada && !w["h:" + h.id]) {
        const sig = et.find(e => e.estado === "pendiente");
        if (sig && ["escena", "animatic", "render"].includes(sig.id) && !pasaDe(sig.id)) esperaStudio.push({ pid, x, h, sig });
      }
    }
    guardarMios(m);
    // v3.41.8: el pedido dice el estado real de las que esperan aquí (antes se quedaba «voces» aunque estuviera parada)
    for (const b of blender) avisarDetalle(b.pid, "preparada · espera para animarse");
    // 2) seguir la empezada antes de coger nada nuevo (v3.47.1: el que la preparó la rueda; solo se pasa al otro si este no
    // tiene Roblox Studio o está ocupado con otra)
    // (15-11) con el límite de Claude acabado, nada pasa al otro equipo ni se coge nuevo: se espera a que se restablezca
    const enLimite = limiteAqui() > 0;
    // v3.41.7: en el ordenador, cada historia preparada se ofrece al portátil (cada 5 min como mucho, de una en una)
    if (_disponible && revisadoRelevo && !enLimite) {
      const of = blender.find(b => Date.now() - (b.x.ofrecida || 0) > 5 * 60000 && !(t && t.activa && t.id === b.h.id));
      if (of) {
        of.x.ofrecida = Date.now(); guardarMios(m);
        const r = await pasarAlPortatil(of.pid, of.h.id).catch((e) => { pedidosApi("POST", { accion: "estado", id: Number(of.pid), estado: "trabajando", detalle: "➡️ pasar al otro equipo: error " + (e && e.message || e) }).catch(() => {}); return null; });
        if (r && r.traspasado) { marcarMio(of.pid, { traspasada: true }); toast("➡️ Historia " + of.h.id.split("_")[0] + " preparada: pasa al portátil para animarla"); return; }
      }
    }
    // (7-12) UNA de las que esperan las voces pasa al equipo con la clave de fish.audio (cada 5 min como mucho cada una)
    if (sinVoces.length && _disponible && revisadoRelevo && !enLimite) {
      const of = sinVoces.find(b => Date.now() - (b.x.ofrecida || 0) > 5 * 60000);
      const otro = of ? await equipoConVoces() : null;
      if (of && !otro) marcarMio(of.pid, { ofrecida: Date.now() - 3 * 60000 });   // (22-12) nadie puede: se vuelve a mirar en 2 min, no cada 15 s
      if (of && otro) {
        of.x.ofrecida = Date.now(); guardarMios(m);
        const r = await pasarAlPortatil(of.pid, of.h.id, otro.id, true).catch((e) => { pedidosApi("POST", { accion: "estado", id: Number(of.pid), estado: "trabajando", detalle: "➡️ pasar al otro equipo: error " + (e && e.message || e) }).catch(() => {}); return null; });
        if (r && r.traspasado) {
          marcarMio(of.pid, { traspasada: true });
          anotar("equipo", "la historia " + of.h.id + " pasa a " + (otro.nombre || "otro equipo") + " para las voces: aquí no hay clave de fish.audio");
          toast("➡️ Historia " + of.h.id.split("_")[0] + ": las voces se hacen en " + (otro.nombre || "el otro equipo"));
          return;
        }
      }
    }
    // (6-11) el portátil pasa UNA de las que esperan a Studio a otro equipo con Studio libre (cada 5 min como mucho cada una)
    if (_soyDueno && esperaStudio.length && _disponible && revisadoRelevo && !enLimite) {
      const of = esperaStudio.find(b => Date.now() - (b.x.ofrecida || 0) > 5 * 60000);
      const libre = of ? await equipoStudioLibre() : null;
      if (of && !libre) marcarMio(of.pid, { ofrecida: Date.now() - 3 * 60000 });
      if (of && libre) {
        of.x.ofrecida = Date.now(); guardarMios(m);
        const r = await pasarAlPortatil(of.pid, of.h.id, libre.id).catch((e) => { pedidosApi("POST", { accion: "estado", id: Number(of.pid), estado: "trabajando", detalle: "➡️ pasar al otro equipo: error " + (e && e.message || e) }).catch(() => {}); return null; });
        if (r && r.traspasado) {
          marcarMio(of.pid, { traspasada: true });
          anotar("equipo", "la historia " + of.h.id + " (" + (ETAPA_TXT[of.sig.id] || of.sig.id) + ") pasa a " + (libre.nombre || "otro equipo") + ": el Roblox Studio de aquí está ocupado y el suyo, libre");
          toast("➡️ Historia " + of.h.id.split("_")[0] + ": Roblox Studio está ocupado aquí, sigue en " + (libre.nombre || "el otro equipo"));
          return;
        }
      }
    }
    if (empezada && _disponible && revisadoRelevo && (!(t && t.activa) || LIGERAS.includes(empezada.sig.id))) {
      const { pid, x, h, sig } = empezada;
      x.quieta = 0;
      if (BLENDER.includes(sig.id) && !x.faseOk) x.faseOk = true;     // (aquí solo llega en el portátil)
      try { delete ultimoAviso[pid + "trabajando"]; await s.estudioAvanzar(h.id); toast("▶ Sigo con la historia " + h.id.split("_")[0] + " (" + (ETAPA_TXT[sig.id] || sig.id) + ")"); } catch (e) {}
      marcarMio(pid, { quieta: 0, ...(x.faseOk ? { faseOk: true } : {}) });
      return;
    }
    // 3) coger trabajo nuevo: solo si estoy disponible, libre y preparado
    if (!_disponible || !aj.proyecto || !aj.claude || enLimite) return;
    // (10-11, menos tráfico) a la cola se pregunta al momento si el timbre avisa de pedidos; si no, una vez por minuto
    // (30-11) con el timbre conectado, cada 5 min (un pedido nuevo lo avisa el timbre y entra al momento); sin él, cada minuto
    if (!pedidosNuevos && Date.now() - reclamadoA < (timbreConectado() ? 5 * 60000 : 60000)) return;
    pedidosNuevos = false; reclamadoA = Date.now();
    const ocupadoAqui = !!(t && t.activa);
    // v3.47.0: preparar (guion y voces) lo puede hacer cualquier equipo; rodar, solo el que tiene Roblox Studio
    const puedeRodar = !!aj.blender && !(t && t.fondo) && !ocupadoAqui && !pasaDe("escena");
    // (6-11) reparto: si este equipo ya lleva más historias que otro, no coge NUEVAS (sí las que hay que animar aquí)
    const porDelante = await voyPorDelante();
    // (9-11) el que va por delante no pide historias nuevas: el servidor no deja «devolver» una nueva (solo relevos) y se
    // quedaban atadas a este equipo sin empezar (6 pedidos del móvil, 9-11). El dueño sí pide: le tocan antes las de animar
    let tipos = porDelante && (!puedeRodar || !_soyDueno) ? ["ideas"] : ["historia", "ideas"];
    // (4-12) con ideas pensándose aquí, las de la cola compartida se dejan para otro equipo libre (al acabar, se vuelve a mirar)
    if (s.estudioIdeasCola) { const ci = await s.estudioIdeasCola().catch(() => null); if (ci && (ci.actual || (ci.cola || []).length)) tipos = tipos.filter(x => x !== "ideas"); }
    // (7-12) las que otro equipo sin clave de fish.audio pasa aquí para las voces: se cogen aunque Studio esté ocupado (las
    // voces van en paralelo) y aunque este equipo vaya por delante
    const puedeVoces = !!(aj.fish && !aj.fishError && s.estudioRelevoRecibir && driveConectadoTrabajo()) && !pasaDe("guion");
    if (!tipos.length && !puedeVoces) return;
    ocupadoCogiendo = true;
    try {
      // v3.41: solo se ofrece a seguir relevos si puede bajar la copia de Drive
      // (v3.49.2) con Studio grabando de fondo, no coge historias para animar (esperarían a Studio): que las coja el otro
      const r = await pedidosApi("POST", { accion: "reclamar", tipos, rodar: puedeRodar, voces: puedeVoces, relevo: !!(s.estudioRelevoRecibir && driveConectadoTrabajo()) && !ocupadoAqui && Date.now() - relevoFalloA > 3600000 });
      const p = r.pedido;
      // (9-11) una nueva aunque vaya por delante (solo el dueño): se hace aquí; devolverla la dejaba atada sin empezar
      if (!p) {
        // v3.41.7: nada nuevo que preparar ni que animar del portátil: el ordenador anima lo suyo que ya está preparado
        const b = blender[0];
        if (b && !_soyDueno && aj.blender && !(t && t.fondo) && !ocupadoAqui) {
          b.x.faseOk = true; b.x.quieta = 0; guardarMios(m);
          try { await s.estudioAvanzar(b.h.id); toast("🎬 Ya está todo preparado: animo aquí la historia " + b.h.id.split("_")[0]); } catch (e) {}
        }
        return;
      }
      if (p.porAnimar && p.historia_id) {
        // v3.41.2: historia preparada para animar. Si la preparó este equipo, ya la tiene; si no, se baja su copia de Drive
        const rv = (p.args || {}).relevo || {}, mia = (p.args || {}).de && (l.historias || []).some(h => h.id === p.historia_id) && Object.values(m).some(x => x.historia === p.historia_id);
        if (!mia) {
          let ok = false, err = "";
          // (v3.51) lo pasajero (otra copia empaquetándose, un corte de Drive) se reintenta antes de darla por fallida
          for (let intento = 0; intento < 4 && !ok; intento++) {
            if (intento) await new Promise(r => setTimeout(r, 20000));
            try { const x = await s.estudioRelevoRecibir(p.historia_id, await driveTokenTrabajo(), rv.archivo, rv.md5); ok = !!(x && x.ok); err = (x && x.error) || ""; }
            catch (e) { err = e.message || String(e); }
          }
          if (!ok) { await pedidosApi("POST", { accion: "estado", id: p.id, estado: "fallido", detalle: "no se pudo bajar la copia: " + err }).catch(() => {}); toast("❌ No pude bajar «" + (p.titulo || p.historia_id) + "»: " + err); return; }
        }
        // (7-12) si viene para las voces, no se marca para animar aquí: tras las voces, el 3D se reparte como cualquier otra
        const paraVoces = !!(p.args || {}).voces;
        marcarMio(p.id, paraVoces ? { tipo: "historia", historia: p.historia_id } : { tipo: "historia", historia: p.historia_id, faseOk: true });
        await pedidosApi("POST", { accion: "estado", id: p.id, estado: "trabajando", historia_id: p.historia_id, detalle: paraVoces ? "voces y efectos" : "escena 3D" });
        toast((paraVoces ? "🎙 Hago aquí las voces de la historia " : "🎬 Animo aquí la historia ") + p.historia_id.split("_")[0] + " «" + (p.titulo || "") + "»");
        await s.estudioAvanzar(p.historia_id);
        return;
      }
      if (p.relevo && p.historia_id) {
        // relevo de un equipo desconectado: se baja su copia de Drive y la historia sigue aquí
        const rv = (p.args || {}).relevo || {};
        let ok = false, err = "";
        try { const x = await s.estudioRelevoRecibir(p.historia_id, await driveTokenTrabajo(), rv.archivo, rv.md5); ok = !!(x && x.ok); err = (x && x.error) || ""; }
        catch (e) { err = e.message || String(e); }
        // (30-11) al fallar, una hora sin pedir relevos: devolverlo hace sonar el timbre y se volvía a coger el mismo cada 15 s
        // (la 56 del ordenador apagado, con una copia del 19-11 que llegaba vacía)
        if (!ok) { relevoFalloA = Date.now(); anotar("relevo", "no se pudo seguir el relevo de " + p.historia_id + " (" + err + "): una hora sin pedir relevos"); await pedidosApi("POST", { accion: "devolver", id: p.id }).catch(() => {}); toast("❌ No pude seguir el relevo de «" + (p.titulo || p.historia_id) + "»: " + err); return; }
        marcarMio(p.id, { tipo: "historia", historia: p.historia_id });
        await pedidosApi("POST", { accion: "estado", id: p.id, estado: "trabajando", historia_id: p.historia_id, detalle: "🔁 relevo: sigue aquí desde «" + (rv.etapa || "su última etapa") + "»" });
        toast("🔁 Sigo aquí la historia " + p.historia_id.split("_")[0] + " «" + (p.titulo || "") + "»: su equipo se desconectó");
        await s.estudioAvanzar(p.historia_id);
        return;
      }
      if (p.tipo === "historia") {
        const idea = (p.args && p.args.idea) || { titulo: p.titulo };
        let c; try { c = await s.estudioCrear("p" + p.id, { nn: p.numero, idea, ideaId: p.args && p.args.ideaId }); } catch (e) { c = { ok: false, error: e.message || String(e) }; }
        // (30-11) falló DESPUÉS de crear la carpeta: se apunta igual (si no, a los 3 min el pedido volvía a la cola y salía otra
        // historia repetida); el guion se reintenta solo como cualquier historia a medias
        if (c && c.ok === false && c.id) {
          anotar("historias", "la historia " + c.id + " se creó pero no empezó: " + (c.error || "?") + " (se reintenta sola)");
          marcarMio(p.id, { tipo: "historia", historia: c.id });
          await pedidosApi("POST", { accion: "estado", id: p.id, estado: "trabajando", historia_id: c.id, detalle: "no empezó el guion: se reintenta" }).catch(() => {});
          return;
        }
        if (!c || c.ok === false) {
          anotar("historias", "no se pudo crear la historia del pedido " + p.id + ": " + ((c && c.error) || "?"));
          // si justo empezó otra cosa aquí, el pedido vuelve a la cola para otro equipo (o para este, al quedar libre)
          await pedidosApi("POST", { accion: "estado", id: p.id, estado: "fallido", detalle: (c && c.error) || "no se pudo crear" });
          if (/en marcha/.test((c && c.error) || "")) await pedidosApi("POST", { accion: "reintentar", id: p.id }).catch(() => {});
          return;
        }
        marcarMio(p.id, { tipo: "historia", historia: c.id });
        publicarYa();          // (6-11) que el otro equipo sepa cuanto antes cuántas llevo (reparto)
        await pedidosApi("POST", { accion: "estado", id: p.id, estado: "trabajando", historia_id: c.id, detalle: "guion" });
        if (toast) toast("📥 Pedido de la cola: «" + (p.titulo || c.id) + "» (historia " + c.id.split("_")[0] + ")");
      } else {
        const coms = p.args && p.args.comentarios ? await comentariosDelCanal().catch(() => []) : [];
        // (1-12) desde el móvil también se piden por tipo (2 de miedo / anime / aleatorias) y desde un viral
        const opc = { ...ideasOpciones(p.args), pedido: p.id };
        const g = await s.estudioIdeasGenerar(Number(p.args && p.args.n) || 5, String((p.args && p.args.pista) || ""), coms, opc);
        if (g && g.ok === false) { await pedidosApi("POST", { accion: "estado", id: p.id, estado: "fallido", detalle: g.error }); return; }
        marcarMio(p.id, { tipo: "ideas", n: Number(p.args && p.args.n) || 5, pista: String((p.args && p.args.pista) || ""), opc });
        await pedidosApi("POST", { accion: "estado", id: p.id, estado: "trabajando", detalle: "pensando ideas" });
      }
    } catch (e) {} finally { ocupadoCogiendo = false; }
  };
  // una sola vuelta a la vez (ahora también las lanza el timbre)
  let enVuelta = false;
  const vuelta = async () => { if (enVuelta) return; enVuelta = true; try { await vueltaUna(); } finally { enVuelta = false; } };
  // v3.38.1: numeración seguida: si se borró una historia, las de este equipo que van detrás se renumeran (cada 30 s,
  // nunca la que está trabajando)
  let ultimaNumeracion = 0;
  const renumerar = async () => {
    // (10-11) cada 3 min (y al oír en el timbre que cambió la cola): antes cada 30 s
    if (Date.now() - ultimaNumeracion < 180000 || !s.estudioRenumerar) return;
    ultimaNumeracion = Date.now();
    try {
      const r = await pedidosApi("POST", { accion: "numeracion" });
      for (const c of (r.cambios || [])) {
        const x = await s.estudioRenumerar(c.de, c.a);
        if (x && x.ok) {
          await pedidosApi("POST", { accion: "renombrada", id: c.pedido, a: c.a }).catch(() => {});
          const m = mios(); if (m[c.pedido]) { m[c.pedido].historia = c.a; guardarMios(m); }
          if (toast) toast("🔢 Historia " + c.de.split("_")[0] + " → " + c.a.split("_")[0]);
        }
      }
    } catch (e) {}
  };
  setInterval(renumerar, 10000);
  // que el número global de historia nunca vaya por detrás de las hechas A MANO que existen aquí (las del estudio las
  // numera el servidor, y así no vuelve a subir el contador después de borrar una)
  s.historiasLista().then(l => {
    const max = Math.max(0, ...((l && l.historias) || []).filter(h => h.legado).map(h => parseInt(h.id, 10)).filter(n => !isNaN(n)));
    if (max) pedidosApi("POST", { accion: "contador", minimo: max }).catch(() => {});
  }).catch(() => {});
  // v3.41.7: al volver a estar disponible (tras «Parar todo»), lo parado a mano sigue solo
  // (30-11) antes se mira la cola: lo cancelado mientras estaba parado queda cerrado y no vuelve a gastar
  alCambiarDisponible((v) => {
    if (!v) return;
    comprobarRelevos().finally(() => {
      const m = mios(); let c = false;
      for (const x of Object.values(m)) if (x.pausada && !x.fin) { x.pausada = false; c = true; }
      if (c) guardarMios(m);
    });
  });
  comprobarRelevos().then(vuelta);
  setInterval(comprobarRelevos, 3 * 60000);
  // v3.41: con el timbre, los pedidos nuevos se cogen al instante; la vuelta de siempre queda de respaldo, más espaciada
  alTimbre((d) => { if (d.que === "pedidos") { pedidosNuevos = true; vuelta(); ultimaNumeracion = 0; } });
  setInterval(vuelta, 15000);         // (lo de este equipo cada 15 s; la cola, ver «coger trabajo nuevo»)
}
