/* (6-12, 4.48.0) EL RANDOMEDITOR EN EL MÓVIL — lo que hace el PC (la ventana principal del Studio, de fondo).
 * Él: «que directamente te mande a ti que montas los vídeos y luego los revise con el móvil y meta 2 cortes y ya está».
 * El móvil no tiene los originales, ni ffmpeg, ni el motor de exportar; por eso el PC:
 *  1. PUBLICA cada proyecto que se guarda en el editor (o que monta la cola): prepara las copias ligeras (electron/movil.cjs),
 *     las sube a Drive (RandomStudio/<perfil> - .Movil/medios) y deja en la nube el proyecto «para el móvil».
 *  2. APLICA lo editado en el móvil a su proyecto (si aquí también se tocó, no se pisa: «<nombre> (móvil)»).
 *  3. EXPORTA lo que se pide desde el móvil con el motor de siempre y sube una copia ligera del vídeo para verlo allí.
 *  4. Crea los proyectos NUEVOS que se piden desde Brutos en el móvil (baja los clips y los pone seguidos).
 * Todo va de uno en uno (una cadena), nunca dos exportaciones a la vez, y los vídeos nunca pasan por la base de datos. */
import * as N from "./editor_movil/nube";
import { PERFILES, perfilActual } from "./perfiles";
import { tipoPerfil, empresaDe, perfilEnUso } from "./perfil_estado";
import { tokenDeEmpresa, miEquipoId, montaEsteNegocio, clipsEnDrive } from "./cola_reachit";
import { driveTokenDe } from "./sesion_historias";
import { alTimbre } from "./timbre";

const fs = () => window.studioFS;
const ahora = () => new Date().toISOString();
const nombrePerfil = (id) => (PERFILES.find(p => p.id === id) || {}).nombre || id;
const anotar = (t) => { try { fs().registro && fs().registro("editor", "móvil: " + t); } catch (e) {} };

/* ---------------- de uno en uno ---------------- */
let cadena = Promise.resolve();
const enCola = (f) => (cadena = cadena.then(f).catch(e => anotar("fallo: " + (e && e.message || e))));
/** Lo mismo, esperando a que acabe (y aunque falle). */
const enColaY = (f) => new Promise(ok => enCola(async () => { try { await f(); } finally { ok(); } }));

/* ---------------- este equipo ---------------- */
let _nombreEq = null;
async function miEquipo() {
  const id = await miEquipoId();
  if (!_nombreEq) { try { const sg = await import("./seguridad"); _nombreEq = (sg.estadoEquipo && sg.estadoEquipo.nombre) || null; } catch (e) {} }
  return { id, nombre: _nombreEq || "Este PC" };
}

/** Los perfiles de los que este PC se ocupa: los que ya publicó aquí, los negocios que monta y el abierto. */
const K_PERFILES = "rs_movil_perfiles";
const perfilesMios = () => { try { return JSON.parse(localStorage.getItem(K_PERFILES) || "[]"); } catch (e) { return []; } };
function apuntarPerfil(p) { const l = perfilesMios(); if (!l.includes(p)) { l.push(p); try { localStorage.setItem(K_PERFILES, JSON.stringify(l)); } catch (e) {} } }
function perfilesAtendidos() {
  const s = new Set(perfilesMios());
  for (const p of PERFILES) if (p.tipo === "negocio" && p.activo && montaEsteNegocio(p.id)) s.add(p.id);
  const abierto = perfilActual() || perfilEnUso();
  if (abierto) s.add(abierto);
  return [...s].filter(p => p && !N.esPerfilSinNube(p) && PERFILES.some(x => x.id === p));
}

/** La sesión de Google con la que se SUBE a Drive por ese perfil (negocio/empresa: la de la empresa, con Drive completo;
 *  canal: el Drive conectado en ese perfil). */
async function tokenDrive(perfil) {
  const t = tipoPerfil(perfil);
  if (t === "negocio" || t === "empresa") return tokenDeEmpresa(t === "negocio" ? empresaDe(perfil) : perfil);
  return driveTokenDe(perfil);
}

const aplicadaV = (e) => (e && e.aplicado && e.aplicado.version) || 0;

/* ---------------- 1. publicar un proyecto ---------------- */
/** Prepara, sube y deja en la nube un proyecto del editor. Devuelve el id del móvil (o null).
 *  opc.bajar (4.48.1): si a este PC le faltan los clips de un vídeo de un negocio (se borraron con el visto bueno), se
 *  vuelven a bajar de Drive antes (lo pide el móvil al abrirlo). */
async function publicar(nombre, perfilDado, opc = {}) {
  const f = fs();
  if (!f || !f.movilPreparar) return null;
  const inf = await f.movilInfo(nombre);
  if (!inf || !inf.existe) return null;
  let perfil = inf.perfil || perfilDado || perfilActual() || perfilEnUso();
  if (!perfil || N.esPerfilSinNube(perfil)) return null;          // (los perfiles locales no tienen nube)
  if (!inf.perfil) await f.movilPonerPerfil(nombre, perfil);
  // lo editado en el móvil y aún sin aplicar va antes (si no, el paquete nuevo lo dejaría atrás)
  if (inf.id) {
    try { const i0 = await N.leerIndice(perfil); const e0 = i0.proyectos[inf.id];
      if (e0 && e0.equipo && e0.equipo.id === (await miEquipo()).id && e0.movil && e0.movil.version > aplicadaV(e0)) await aplicar(perfil, e0); } catch (e) {}
  }
  let prep = await f.movilPreparar(nombre);
  if (!prep || !prep.ok) { if (prep && !prep.noEsta) anotar("no se pudo preparar «" + nombre + "»: " + (prep && prep.error)); return null; }
  if (opc.bajar && (prep.faltan || []).length && tipoPerfil(perfil) === "negocio" && f.colaBajarClips) {
    const x = await clipsEnDrive(perfil, nombre).catch(() => null);
    if (x && x.items.length) {
      anotar("bajando de Drive " + x.items.length + " clips de «" + nombre + "» para el móvil");
      const r = await f.colaBajarClips(perfil, x.token, x.items).catch(e => ({ error: e.message }));
      if (r && r.ok) { const p2 = await f.movilPreparar(nombre); if (p2 && p2.ok) prep = p2; }
      else anotar("no se pudieron bajar los clips de «" + nombre + "»: " + (r && r.error));
    }
  }
  const eq = await miEquipo();
  const token = await tokenDrive(perfil).catch(() => null);
  if (!token) {
    await N.cambiarEntrada(perfil, prep.id, (e) => ({ ...e, id: prep.id, nombre: prep.nombre, equipo: eq, error: "El PC «" + eq.nombre + "» no tiene Drive conectado en " + nombrePerfil(perfil) + " (Historias → Ajustes)" })).catch(() => {});
    return null;
  }
  const up = await f.movilSubir(token, nombrePerfil(perfil), prep.archivos, perfil);
  if (!up || !up.ok) { anotar("no se pudieron subir a Drive las copias de «" + nombre + "»: " + (up && up.error)); return null; }
  const ids = up.ids || {};
  const medios = {};
  for (const [id, m] of Object.entries(prep.medios)) {
    const drive = {};
    for (const [k, n] of Object.entries(m.archivos || {})) if (ids[n]) drive[k] = ids[n];
    medios[id] = { ...m, drive };
  }
  const doc = await N.leerProyecto(perfil, prep.id).catch(() => ({}));
  // (igual que lo ya publicado y sigue en la lista: nada que hacer; así no cambia la versión sobre la que edita el móvil)
  // (7-12, M2/M3: un paquete de antes, sin los estilos de texto o sin las máscaras en subsInfo.textos, se vuelve a mandar una vez)
  if (doc.paquete && doc.paquete.md5 === prep.md5 && doc.paquete.subsInfo && doc.paquete.subsInfo.textos && Array.isArray(doc.paquete.subsInfo.textos.mascaras) && Object.keys(prep.medios).every(id => doc.paquete.medios && doc.paquete.medios[id])) {
    const i0 = await N.leerIndice(perfil).catch(() => null);
    if (i0 && i0.proyectos[prep.id] && i0.proyectos[prep.id].version === doc.paquete.version) { apuntarPerfil(perfil); return prep.id; }
  }
  const version = ((doc.paquete && doc.paquete.version) || 0) + 1;
  const paquete = { version, fecha: ahora(), equipo: eq, nombre: prep.nombre, proyecto: prep.proyecto, medios, subsInfo: prep.subsInfo || null,
    faltan: (prep.faltan || []).map(r => String(r).split(/[\\/]/).pop()), formato: prep.formato, dur: prep.dur, md5: prep.md5 };
  await N.guardar(perfil, N.codigoProyecto(perfil, prep.id), { paquete, edicion: doc.edicion || null });
  await N.cambiarIndice(perfil, (i) => {
    const e = i.proyectos[prep.id] || { id: prep.id };
    i.proyectos[prep.id] = { ...e, id: prep.id, nombre: prep.nombre, equipo: eq, fecha: paquete.fecha, version, dur: prep.dur, formato: prep.formato,
      mini: prep.mini ? ids[prep.mini] || null : null, faltan: paquete.faltan.length, error: null };
    i.pcs = { ...(i.pcs || {}), [eq.id]: { nombre: eq.nombre, visto: ahora() } };
    // (la lista del móvil: los 60 más recientes)
    const l = Object.values(i.proyectos).sort((a, b) => Date.parse(b.fecha || 0) - Date.parse(a.fecha || 0));
    for (const x of l.slice(60)) delete i.proyectos[x.id];
  });
  apuntarPerfil(perfil);
  anotar("«" + prep.nombre + "» listo para el móvil (" + Object.keys(medios).length + " archivos" + (paquete.faltan.length ? ", faltan " + paquete.faltan.length : "") + ")");
  return prep.id;
}

const _pendiente = {};
/** El editor del PC guardó: se publica cuando lleve un rato quieto (el editor guarda solo cada 45 s mientras se edita). */
function alGuardarEnPC(nombre) {
  if (!nombre) return;
  clearTimeout(_pendiente[nombre]);
  _pendiente[nombre] = setTimeout(() => { delete _pendiente[nombre]; enCola(() => publicar(nombre)); }, 60000);
}
/** La cola acaba de montar un proyecto de un negocio: al móvil ya. */
export function publicarMontado(nombre, perfil) { if (fs() && fs().movilPreparar && nombre) enCola(() => publicar(nombre, perfil)); }

/* ---------------- 2 y 3. lo pedido desde el móvil ---------------- */

/** (4.48.1) El móvil pide un proyecto que aún no está (o al que le faltan vídeos): «Editar en el RandomEditor» de un vídeo
 *  montado en Brutos. Lo atiende el PC que lo montó (o, si no se sabe, el que lo tenga): lo publica bajando antes de Drive
 *  los clips que falten. índice.piden[id] = { id, nombre, equipo, bajar, estado: pendiente|preparando|hecho|error, … } */
async function atenderPedido(perfil, q, eq) {
  const f = fs();
  const marca = (patch) => N.cambiarIndice(perfil, (i) => {
    i.piden = i.piden || {};
    if (i.piden[q.id]) i.piden[q.id] = { ...i.piden[q.id], ...patch, act: ahora() };
    for (const [k, x] of Object.entries(i.piden)) if (!x || Date.now() - Date.parse(x.act || x.fecha || 0) > 2 * 86400000) delete i.piden[k];
  });
  const i = await marca({ estado: "preparando", por: eq.id });
  if (((i.piden || {})[q.id] || {}).por !== eq.id) return;
  const inf = await f.movilInfo(q.nombre).catch(() => null);
  if (!inf || !inf.existe) { await marca({ estado: "error", error: "El PC «" + eq.nombre + "» no tiene el proyecto «" + q.nombre + "»" }); return; }
  const id = await publicar(q.nombre, perfil, { bajar: !!q.bajar });
  if (id) await marca({ estado: "hecho", proyecto: id });
  else await marca({ estado: "error", error: "El PC «" + eq.nombre + "» no pudo preparar «" + q.nombre + "»" });
}

/** Aplica aquí la última edición del móvil de un proyecto (si hay una nueva). Devuelve el nombre a exportar. */
async function aplicar(perfil, e) {
  const doc = await N.leerProyecto(perfil, e.id);
  const ed = doc.edicion, pq = doc.paquete;
  if (!ed || !ed.proyecto || !(ed.version > aplicadaV(e))) return { nombre: (e.aplicado && e.aplicado.nombre) || e.nombre, copia: !!(e.aplicado && e.aplicado.copia) };
  const otraBase = !pq || ed.base !== pq.version;          // (se editó sobre un paquete viejo: el PC publicó otro entretanto)
  const r = await fs().movilAplicar(e.nombre, ed.proyecto, ed.fecha, otraBase);
  if (!r || !r.ok) throw new Error((r && r.error) || "no se pudo aplicar");
  await N.cambiarEntrada(perfil, e.id, (x) => ({ ...x, aplicado: { version: ed.version, fecha: ahora(), nombre: r.nombre, copia: !!r.copia } }));
  anotar("cambios del móvil aplicados en «" + r.nombre + "»" + (r.copia ? " (copia: aquí también se había tocado)" : ""));
  return { nombre: r.nombre, copia: !!r.copia };
}

async function exportar(perfil, e) {
  const p = e.pedido;
  const poner = (exp) => N.cambiarEntrada(perfil, e.id, (x) => ({ ...x, exp: { ...(x.exp || {}), pedido: p.id, ...exp, act: ahora() } }), false);
  await poner({ estado: "preparando", frac: 0, paso: "Aplicando los cambios", error: null, video: null, mini: null });
  let nombre;
  try { nombre = (await aplicar(perfil, e)).nombre; }
  catch (x) { await poner({ estado: "error", error: "No se pudieron aplicar los cambios: " + x.message }); return; }
  // el progreso, a la nube cada 15 s (el móvil lo enseña)
  let ultimo = 0, frac = 0, paso = "Exportando";
  const off = fs().onMovilProgreso((d) => {
    if (!d || !(d.exportar || d.subida)) return;
    frac = d.subida ? 0.9 + 0.1 * (d.frac || 0) : 0.9 * (d.frac || 0); paso = d.paso || paso;
    if (Date.now() - ultimo > 15000) { ultimo = Date.now(); poner({ estado: d.subida ? "subiendo" : "exportando", frac: Math.round(frac * 100) / 100, paso }).catch(() => {}); }
  });
  try {
    // (21-12) los clips bajados de Drive se borran del PC al subir el vídeo: si faltan, se vuelven a bajar antes de exportar
    if (tipoPerfil(perfil) === "negocio" && fs().colaBajarClips) {
      const x = await clipsEnDrive(perfil, nombre).catch(() => null);
      if (x && x.items.length) {
        await poner({ estado: "preparando", frac: 0, paso: "Bajando los clips de Drive" });
        const b = await fs().colaBajarClips(perfil, x.token, x.items).catch(e => ({ error: e.message }));
        if (!b || !b.ok) { await poner({ estado: "error", error: "No se pudieron bajar los clips de Drive: " + ((b && b.error) || "error") }); return; }
      }
    }
    await poner({ estado: "exportando", frac: 0, paso: "Exportando" });
    const r = await fs().movilExportar(perfil, nombre);
    if (!r || !r.ok) { await poner({ estado: "error", error: (r && r.error) || "No se pudo exportar" }); anotar("exportar «" + nombre + "» falló: " + (r && r.error)); return; }
    const token = await tokenDrive(perfil).catch(() => null);
    let video = null, mini = null;
    if (token && r.ligero) { const u = await fs().movilSubirUno(token, nombrePerfil(perfil), r.ligero, "exportados"); if (u && u.ok) video = u.id; }
    if (token && r.mini) { const u = await fs().movilSubirUno(token, nombrePerfil(perfil), r.mini, "exportados"); if (u && u.ok) mini = u.id; }
    await poner({ estado: "hecho", frac: 1, paso: "Exportado", video, mini, mb: r.mb, salida: String(r.salida).split(/[\\/]/).pop(), fecha: ahora(),
      error: video ? null : "Exportado en el PC, pero no se pudo subir la copia para verlo en el móvil" });
    anotar("exportado desde el móvil: " + r.salida);
    try { const { avisar } = await import("./avisos"); avisar("Vídeo exportado · " + nombrePerfil(perfil), "«" + nombre + "» ya está exportado en el PC", "movil" + e.id); } catch (x) {}
  } finally { off && off(); }
}

/* ---------------- (7-12, M4) lo que solo hace el PC, pedido desde el móvil ----------------
   El móvil guarda, deja en su entrada del índice `pide = { id, que, … }` y espera (sin editar) a `tarea`. Aquí: se aplica
   lo editado en el móvil, se lanza el clon, se cambia el proyecto con la lógica del editor del PC (editor_movil/tareas_pc.js),
   se escribe y se vuelve a publicar (las copias nuevas a Drive). El móvil recarga el paquete nuevo.
   tarea = { pedido, que, estado: preparando|haciendo|subiendo|hecho|error, paso, frac, resumen, error, version } */
const hechoDe = (ev) => (ev || []).find(x => x && x.evento === "hecho") || {};
const lsJ = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
async function clon(perfil, args, nombre) {
  const r = await fs().movilClon(perfil, args, nombre);
  if (!r || !r.ok) throw new Error((r && r.error) || "El clon no pudo hacerlo");
  return r.eventos || [];
}
const PASO_TAREA = { subtitulos: "Escuchando y escribiendo los subtítulos", aire: "Buscando los silencios", voz: "Mejorando la voz",
  tts: "Generando la voz", biblio: "Metiendo el sonido", efecto: "Preparando el efecto", cara: "Buscando la cara" };
async function hacerTarea(perfil, e) {
  const q = e.pide, f = fs();
  const T = await import("./editor_movil/tareas_pc");
  const M = await import("./editor/modelo");
  const poner = (t) => N.cambiarEntrada(perfil, e.id, (x) => ({ ...x, tarea: { ...(x.tarea && x.tarea.pedido === q.id ? x.tarea : {}), pedido: q.id, que: q.que, ...t, act: ahora() } }));
  await poner({ estado: "preparando", frac: 0, paso: "Aplicando lo editado en el móvil", error: null, resumen: null });
  let ultimo = 0;
  const off = f.onMovilProgreso((d) => {
    if (!d || !d.tarea || Date.now() - ultimo < 10000) return; ultimo = Date.now();
    poner({ estado: "haciendo", ...(d.frac != null ? { frac: Math.round(d.frac * 90) / 100 } : {}), ...(d.paso ? { paso: String(d.paso).slice(0, 80) } : {}) }).catch(() => {});
  });
  try {
    const ap = await aplicar(perfil, e);
    if (ap.copia) throw new Error("En el PC también se cambió este proyecto: lo del móvil quedó aparte como «" + ap.nombre + "». Hazlo desde el PC o abre esa copia.");
    const nombre = ap.nombre;
    const lp = await f.movilLeer(nombre);
    if (!lp || !lp.ok) throw new Error((lp && lp.error) || "No se pudo leer el proyecto");
    let p = lp.proyecto;
    M.fijarFps(p.fps || 30);
    const W = p.ancho || 1080, H = p.alto || 1920;
    const clip = () => { const c = M.todos(p).find(x => x.id === q.clip); if (!c || !c.ruta) throw new Error("Ese clip ya no está en el proyecto"); return c; };
    let resumen = "";
    await poner({ estado: "haciendo", frac: 0.05, paso: PASO_TAREA[q.que] || "Haciéndolo" });
    if (q.que === "subtitulos") {
      const pistaS = p.pistas.find(x => x.tipo === "subtitulos");
      // (22-12: `subs_pista` puede ser varias o «*»; con la principal vacía decía que no había nada que escuchar)
      const sp = p.subs_pista, ids = Array.isArray(sp) ? sp : sp ? [sp] : ["v1"];
      const oida = p.pistas.filter(x => (x.tipo === "video" || x.tipo === "audio") && (sp === "*" || ids.includes(x.id) || x.id === "v1"));
      if (!oida.some(x => x.clips.some(c => c.ruta))) throw new Error("La pista que escuchan los subtítulos está vacía");
      const plant = String(q.plantilla || (pistaS && pistaS.plantilla) || lsJ("red_subs_plantilla", "shorts"));
      const max = String(q.palabras || lsJ("red_subs_palabras", 3));
      const ia = q.ia !== false, ctx = String(q.contexto || "").trim();
      const ev = await clon(perfil, ["redsubs", "@proyecto", plant, max, ...(ia ? ["--ia", ...(ctx ? ["--contexto", ctx] : [])] : [])], nombre);
      const fin = ev.find(x => x.evento === "fin");
      if (!fin || !fin.clips) throw new Error("No salieron subtítulos");
      p = T.normal(p, M.ponerSubtitulos(p, fin.clips, fin.plantilla));
      resumen = fin.clips.length + " tarjetas de subtítulos (" + fin.palabras + " palabras)" + (fin.corregidas != null ? " · la IA corrigió " + fin.corregidas + " tramo(s)" : "");
    } else if (q.que === "aire") {
      const v1 = p.pistas.find(x => x.id === "v1"), aires = {};
      for (const r of [...new Set(((v1 && v1.clips) || []).map(c => c.ruta).filter(Boolean))]) aires[r] = hechoDe(await clon(perfil, ["redaire", r])).aire || [];
      const [r2, k] = M.quitarAire(p, aires);
      p = T.normal(p, r2);
      resumen = k ? "Aire quitado en " + k + " sitio" + (k !== 1 ? "s" : "") : "No había silencios largos que quitar";
    } else if (q.que === "voz") {
      const c = clip(), mejorar = Math.max(0, Math.min(100, Number(q.mejorar) || 0)), aislar = !!q.aislar;
      let voz = null;
      if (mejorar || aislar) { const r = hechoDe(await clon(perfil, ["redvozproc", c.ruta, String(mejorar), aislar ? "si" : "no"])); if (!r.ruta) throw new Error("No salió la voz procesada"); voz = { mejorar, aislar, ruta: r.ruta }; }
      p = T.cambiarClipEn(p, c.id, (x) => ({ ...x, voz }));
      resumen = !voz ? "Sonido original" : aislar ? "Voz aislada" + (mejorar ? " y mejorada" : "") : "Voz mejorada";
    } else if (q.que === "tts") {
      const texto = String(q.texto || "").trim().slice(0, 1500);
      if (!texto) throw new Error("No hay texto que decir");
      const r = hechoDe(await clon(perfil, ["redtts", String(q.voz || "alex"), texto]));
      if (!r.ruta) throw new Error("No salió la voz");
      const vel = Math.max(0.5, Math.min(2, Number(q.velocidad) || 1));
      p = T.meterAudio(p, { ruta: r.ruta, dur: r.dur, nombre: "Voz " + (q.nombreVoz || q.voz) + ": " + texto.slice(0, 40) }, q.en,
        { ...(Math.abs(vel - 1) > 0.001 ? { velocidad: vel } : {}), ...(q.tono ? { tono: true } : {}) });
      resumen = r.aviso || "Voz añadida en la vara";
    } else if (q.que === "biblio") {
      const b = hechoDe(await clon(perfil, ["redbiblio"]));
      const l = [...(b.musica || []).map(m => ["musica", m]), ...(b.sfx || []).map(m => ["sfx", m])];
      const x = l.find(([t, m]) => T.claveSonido(t, m) === q.clave);
      if (!x) throw new Error("Ese sonido ya no está en la biblioteca del PC");
      p = T.meterAudio(p, x[1], q.en);
      resumen = "«" + x[1].nombre + "» en la vara";
    } else if (q.que === "efecto") {
      const ef = (hechoDe(await clon(perfil, ["redefectos"])).efectos || []).find(x => x.id === q.efecto);
      if (!ef) throw new Error("Ese efecto ya no está en el PC");
      const r = hechoDe(await clon(perfil, ["redefecto", ef.id, String(W), String(H)]));
      if (!r.ruta) throw new Error("No se pudo preparar el efecto");
      p = T.meterEfecto(p, ef, r, !!q.conSonido, q.en);
      resumen = "Efecto «" + ef.nombre + "» en la vara";
    } else if (q.que === "cara") {
      const c = clip();
      const r = hechoDe(await clon(perfil, ["redcara", c.ruta, String(c.desde), String(c.hasta)]));
      const o = T.caraEnClip(c, r, W, H, { px: Number(q.px), py: Number(q.py), modo: q.modo === "fijo" ? "fijo" : "seguir", escala: q.escala ? Number(q.escala) : null });
      p = T.cambiarClipEn(p, c.id, () => { const { pista, ...x } = o.clip; return x; });
      resumen = o.resumen;
    } else throw new Error("No sé hacer «" + q.que + "»");
    const w = await f.movilEscribir(nombre, p);
    if (!w || !w.ok) throw new Error((w && w.error) || "No se pudo guardar el proyecto");
    await poner({ estado: "subiendo", frac: 0.95, paso: "Mandándolo al móvil" });
    const id = await publicar(nombre, perfil);
    if (!id) throw new Error("Hecho en el PC, pero no se pudo volver a mandar al móvil");
    const d = await N.leerProyecto(perfil, id).catch(() => ({}));
    await poner({ estado: "hecho", frac: 1, paso: "Hecho", resumen, version: (d.paquete && d.paquete.version) || 0 });
    anotar("hecho desde el móvil (" + q.que + ") en «" + nombre + "»: " + resumen);
  } catch (x) {
    await poner({ estado: "error", error: String((x && x.message) || x).slice(0, 300) }).catch(() => {});
    anotar("lo pedido desde el móvil (" + q.que + ") falló: " + ((x && x.message) || x));
  } finally { off && off(); }
}

/** El catálogo de la biblioteca para el móvil (voces, música, efectos): solo si cambió o lo pide el móvil. */
async function publicarCatalogo(perfil, forzar) {
  const K = "rs_movil_cat_" + perfil, ya = lsJ(K, null);
  if (!forzar && ya && Date.now() - ya.t < 12 * 3600000) return;
  let b, v, ef;
  try { [b, v, ef] = await Promise.all([clon(perfil, ["redbiblio"]), clon(perfil, ["redvoces"]).catch(() => []), clon(perfil, ["redefectos"]).catch(() => [])]); }
  catch (x) { try { localStorage.setItem(K, JSON.stringify({ t: Date.now(), firma: ya && ya.firma })); } catch (y) {} return; }   // (sin el clon: a las 12 h)
  const T = await import("./editor_movil/tareas_pc");
  const cat = T.catalogo(hechoDe(b), hechoDe(v), hechoDe(ef));
  const firma = T.claveSonido("cat", { nombre: JSON.stringify(cat) });
  if (forzar || !ya || ya.firma !== firma) {
    await N.guardar(perfil, N.codigoCatalogo(perfil), { ...cat, fecha: ahora(), equipo: await miEquipo() });
    anotar("biblioteca mandada al móvil (" + cat.musica.length + " temas, " + cat.sfx.length + " sonidos)");
  }
  try { localStorage.setItem(K, JSON.stringify({ t: Date.now(), firma })); } catch (e) {}
}

/** Un «nuevo desde Brutos»: bajar sus clips, crear el proyecto y publicarlo. */
async function nuevo(perfil, n, eq) {
  // reservarlo (y volver a leer por si otro PC se adelantó)
  await N.cambiarIndice(perfil, (i) => { const x = i.nuevos[n.id]; if (x && x.estado === "pendiente") i.nuevos[n.id] = { ...x, estado: "preparando", para: eq.id, act: ahora() }; });
  const i2 = await N.leerIndice(perfil);
  const x = i2.nuevos[n.id];
  if (!x || x.para !== eq.id || x.estado !== "preparando") return;
  const poner = (patch) => N.cambiarIndice(perfil, (i) => { if (i.nuevos[n.id]) i.nuevos[n.id] = { ...i.nuevos[n.id], ...patch, act: ahora() }; });
  try {
    const items = (x.items || []).filter(it => it && it.rel);
    const tk = await tokenDrive(perfil).catch(() => null);
    const b = await fs().movilBajar(perfil, tk, items.filter(it => it.id));
    if (!b || !b.ok) throw new Error((b && b.error) || "no se pudieron bajar los clips");
    // (los que no venían de Drive ya están en la carpeta de brutos de este equipo)
    const c = await fs().movilNuevo(x.nombre || "Desde el móvil", (b.rutas || []).length ? b.rutas : [], perfil);
    if (!c || !c.ok) throw new Error((c && c.error) || "no se pudo crear el proyecto");
    const id = await publicar(c.nombre, perfil);
    if (!id) throw new Error("no se pudo mandar al móvil");
    await poner({ estado: "listo", proyecto: id, nombreProyecto: c.nombre, error: null });
    anotar("proyecto nuevo desde Brutos del móvil: «" + c.nombre + "»");
  } catch (e) { await poner({ estado: "error", error: e.message || String(e) }); }
}

/* ---------------- la vuelta ---------------- */
const _fechas = {}, _senal = {};
let _ocupado = false;
async function vuelta(forzar) {
  const f = fs();
  if (_ocupado || !f || !f.movilPreparar) return;
  _ocupado = true;
  try {
    const eq = await miEquipo();
    if (!eq.id) return;
    for (const perfil of perfilesAtendidos()) {
      try {
        // (primero solo la hora del último cambio: si no cambió y no toca dar señal, ni se baja)
        const senalToca = Date.now() - (_senal[perfil] || 0) > 5 * 60000;
        const fe = await N.fecha(perfil, N.codigoIndice(perfil)).catch(() => -1);
        if (fe === 0 && !senalToca) continue;                     // (aún no hay índice de ese perfil)
        if (!forzar && fe === _fechas[perfil] && !senalToca && !hayPendientes(perfil)) continue;
        let i = await N.leerIndice(perfil);
        _fechas[perfil] = fe;
        if (senalToca) { _senal[perfil] = Date.now(); i = await N.cambiarIndice(perfil, (x) => { x.pcs = { ...(x.pcs || {}), [eq.id]: { nombre: eq.nombre, visto: ahora() } }; }); }
        const exporta = await f.movilExportando();
        for (const e of Object.values(i.proyectos || {})) {
          if (!e.equipo || e.equipo.id !== eq.id) continue;           // (lo atiende el PC que lo mandó: tiene sus originales)
          if (e.pedido && e.pedido.que === "exportar" && (!e.exp || e.exp.pedido !== e.pedido.id) && !exporta) {
            await enColaY(() => exportar(perfil, e));
            continue;
          }
          // (M4) lo pedido desde el móvil que solo hace el PC (subtítulos, aire, voces, cara…)
          if (e.pide && e.pide.id && (!e.tarea || e.tarea.pedido !== e.pide.id) && !exporta) {
            await enColaY(() => hacerTarea(perfil, e));
            continue;
          }
          // una edición del móvil sin aplicar, con el móvil quieto 30 s (mientras edita guarda a menudo)
          if (e.movil && e.movil.version > aplicadaV(e) && Date.now() - Date.parse(e.movil.fecha || 0) > 30000)
            await enColaY(() => aplicar(perfil, e));
          else if (e.movil && e.movil.version > aplicadaV(e)) _pend[perfil] = true;
        }
        for (const q of Object.values(i.piden || {})) {
          if (!q || q.estado !== "pendiente" || !q.nombre) continue;
          if (q.equipo ? q.equipo !== eq.id : !((await f.movilInfo(q.nombre).catch(() => null)) || {}).existe) continue;
          await enColaY(() => atenderPedido(perfil, q, eq));
        }
        // (M4) la biblioteca para el móvil: cada 12 h si cambió, o al momento si la pide
        const pideCat = i.pideCatalogo && i.pideCatalogo !== lsJ("rs_movil_catpide_" + perfil, null);
        if (pideCat) { try { localStorage.setItem("rs_movil_catpide_" + perfil, JSON.stringify(i.pideCatalogo)); } catch (x) {} }
        await enColaY(() => publicarCatalogo(perfil, pideCat));
        for (const n of Object.values(i.nuevos || {})) {
          if (n.estado !== "pendiente") continue;
          if (tipoPerfil(perfil) === "negocio" ? !montaEsteNegocio(perfil) : perfil !== (perfilActual() || perfilEnUso())) continue;
          await enColaY(() => nuevo(perfil, n, eq));
        }
      } catch (e) { /* (sin red o sin sesión de ese perfil: a la próxima) */ }
    }
  } finally { _ocupado = false; }
}
const _pend = {};
const hayPendientes = (perfil) => { const p = _pend[perfil]; _pend[perfil] = false; return !!p; };

let _iniciado = false;
/** Lo arranca main.jsx en la ventana principal del escritorio (no en la segunda ni en las ventanas propias). */
export function iniciarMovilPC() {
  const f = fs();
  if (_iniciado || !f || !f.movilPreparar) return;
  _iniciado = true;
  f.onMovilGuardado((d) => alGuardarEnPC(d && d.nombre));
  alTimbre((d) => { if (d && d.que === "editor") setTimeout(() => vuelta(true), 500); });
  setInterval(() => vuelta(false), 60000);
  setTimeout(() => vuelta(true), 20000);
}
