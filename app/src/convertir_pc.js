/* (8-12, 4.60.0) CONVERTIR DESDE EL MÓVIL — lo que hace el PC (la ventana principal del Studio, de fondo).
 * Mira los pedidos del móvil (src/convertir_nube.js), los baja con el motor del convertidor (electron/main.cjs ›
 * redes-remoto: Descargas de Telepizza Jaén en ESTE disco) y sube una copia a Drive para el móvil.
 *  - Baja primero el Ordenador («pref»: el que monta ese negocio o se llama Ordenador). Los demás PCs solo si él está
 *    apagado o si un pedido lleva 10 min sin que lo coja.
 *  - Las copias de Drive se borran a los 30 días (o cuando el móvil las quita de la lista); las del disco se quedan.
 *  - Lo que se baja a mano en el convertidor del PC también sube su copia (copiaParaMovil).
 * Todo de uno en uno (una cadena), aparte de la cola de montaje. */
import * as C from "./convertir_nube";
import { PERFILES } from "./perfiles";
import { tipoPerfil, empresaDe } from "./perfil_estado";
import { tokenDeEmpresa, miEquipoId, montaEsteNegocio } from "./cola_reachit";
import { alTimbre } from "./timbre";

const fs = () => window.studioFS;
const ahora = () => new Date().toISOString();
const base = (r) => String(r || "").split(/[\\/]/).pop();
const anotar = (t) => { try { fs().registro && fs().registro("convertidor", t); } catch (e) {} };
const nombrePerfil = (id) => (PERFILES.find(p => p.id === id) || {}).nombre || id;

let cadena = Promise.resolve();
const enColaY = (f) => new Promise(ok => { cadena = cadena.then(async () => { try { ok(await f()); } catch (e) { anotar("fallo: " + ((e && e.message) || e)); ok({ error: (e && e.message) || String(e) }); } }); });

let _nombreEq = null;
async function miEquipo() {
  const id = await miEquipoId();
  if (!_nombreEq) { try { const sg = await import("./seguridad"); _nombreEq = (sg.estadoEquipo && sg.estadoEquipo.nombre) || null; } catch (e) {} }
  return { id, nombre: _nombreEq || "Este PC" };
}
const esPref = (perfil, eq) => montaEsteNegocio(perfil) === true || /ordenador|sobremesa/i.test(eq.nombre || "");
async function tokenDrive(perfil) {
  const t = tipoPerfil(perfil);
  return tokenDeEmpresa(t === "negocio" ? empresaDe(perfil) : perfil);
}

/** Sube a Drive el vídeo (o el audio, o todas las fotos de una publicación) y la miniatura. */
const MEDIO = /\.(mp4|mp3|m4a|webm|jpe?g|png|webp)$/i, FOTO = /\.(jpe?g|png|webp)$/i;
async function subirCopia(perfil, token, r) {
  const meds = (r.archivos || []).filter(a => MEDIO.test(a));
  if (!meds.length) throw new Error("No salió ningún vídeo, audio ni foto");
  const archivos = [];
  for (const med of meds) {
    const u = await fs().redesDriveSubir(token, med, nombrePerfil(perfil));
    if (!u || !u.ok) throw new Error("Bajado en el PC, pero no se pudo subir a Drive: " + ((u && u.error) || "error"));
    archivos.push({ nombre: base(med), drive: u.id, mb: Math.round((u.tam || 0) / 104857.6) / 10, tipo: (base(med).split(".").pop() || "").toLowerCase() });
  }
  if (archivos.length === 1 && r.mb) archivos[0].mb = r.mb;
  let mini = null;
  if (r.mini) { const m = await fs().redesDriveSubir(token, r.mini, nombrePerfil(perfil)).catch(() => null); if (m && m.ok) mini = m.id; }
  // (4.61.0) archivo = el primero (lo que ya leían las versiones de antes); archivos = todos, si es una publicación de fotos
  return { archivo: archivos[0], archivos: archivos.length > 1 ? archivos : null, fotos: meds.filter(a => FOTO.test(a)).length, mini };
}
/** Los ids de Drive de una entrada (para borrarlos). */
const idsDrive = (it) => [it.mini, ...((it.archivos && it.archivos.length ? it.archivos : [it.archivo]).map(a => a && a.drive))].filter(Boolean);
const datosDe = (r) => ({ titulo: r.titulo || null, red: r.red || null, cuenta: r.cuenta || null, texto: r.texto || "", publicado: r.publicado || null,
  musica: r.musica || null, aviso: r.aviso || null, calidad: r.calidad || null, enPC: base((r.archivos || [])[0]),
  rutas: (r.archivos || []).slice(0, 30) });   // (4.111.0) dónde quedó en ESTE disco, para borrarlo si se quita en MDM Studio
/** El [id] de la publicación en el nombre de lo bajado («… [DgdHvk1hEKF].mp4»). */
const marcaDe = (it) => { const m = String((it.archivo && it.archivo.nombre) || it.enPC || "").match(/\[([\w-]{5,40})\](?: \d{2})?\.\w+$/); return m ? m[1] : null; };

const _enMarcha = new Set();
/** Cómo va (o null: ya acabó). */
function progreso(perfil, id, p) {
  C.cambiarVivo(perfil, (v) => { if (p) v.prog[id] = { ...(v.prog[id] || {}), ...p, act: ahora() }; else delete v.prog[id]; }).catch(() => {});
}
async function atender(perfil, it, eq) {
  // reservarlo y volver a leer (otro PC pudo adelantarse)
  await C.cambiarConv(perfil, (d) => { const x = d.items[it.id]; if (x && x.estado === "pendiente") d.items[it.id] = { ...x, estado: "bajando", por: eq, act: ahora(), frac: 0, paso: "Empezando", error: null }; });
  const x = (await C.leerConv(perfil)).items[it.id];
  if (!x || !x.por || x.por.id !== eq.id || x.estado !== "bajando") return;
  _enMarcha.add(it.id);
  const poner = (p) => C.cambiarItem(perfil, it.id, p);
  const red = x.red && x.red !== "auto" ? x.red : (C.redDe(x.url) || "auto");
  try {
    if (x.tipo === "cuenta") {
      progreso(perfil, it.id, { frac: 0.3, paso: "Leyendo los vídeos de la cuenta" });
      const r = await fs().redesRemotoListar(perfil, { url: x.url, red, max: 30 });
      if (!r || r.error) throw new Error((r && r.error) || "No se pudo leer la cuenta");
      const entradas = (r.entradas || []).slice(0, 30).map(e => ({ url: e.url, titulo: String(e.titulo || "").slice(0, 90), duracion: e.duracion || null, vistas: e.vistas == null ? null : e.vistas, miniatura: e.miniatura || null, fecha: e.fecha || null, ...(e.tipo ? { tipo: e.tipo, n: e.n || 1 } : {}) }));
      await poner({ estado: "listo", frac: 1, paso: null, error: null, lista: { cuenta: r.cuenta || null, red: r.red || red, entradas } });
      anotar("cuenta leída para el móvil: " + x.url + " (" + entradas.length + " vídeos)");
      return;
    }
    // (el progreso va al documento pequeño, cada 12 s como mucho)
    let ultimo = 0, paso = "Bajando";
    const off = fs().onRedesRemotoProgreso((ev) => {
      if (ev.evento === "estado" && ev.texto) paso = String(ev.texto).slice(0, 80);
      if (Date.now() - ultimo < 12000) return;
      if (ev.evento === "progreso") { ultimo = Date.now(); progreso(perfil, it.id, { frac: Math.round((Number(ev.pct) || 0) * 0.9) / 100, paso }); }
      else if (ev.evento === "estado") { ultimo = Date.now(); progreso(perfil, it.id, { paso }); }
    });
    let r;
    try { r = await fs().redesRemoto(perfil, { url: x.url, red, formato: x.formato, altura: x.altura, kbps: x.kbps }); }
    finally { off && off(); }
    if (!r || r.error) throw new Error((r && r.error) || "No se pudo bajar");
    progreso(perfil, it.id, { frac: 0.92, paso: "Subiendo a Drive" });
    const token = await tokenDrive(perfil).catch(() => null);
    if (!token) throw new Error("Bajado en «" + eq.nombre + "», pero ese PC no tiene la sesión de Google de la empresa para subirlo a Drive");
    const up = await subirCopia(perfil, token, r);
    await poner({ estado: "listo", frac: 1, paso: null, error: null, hecho: ahora(), ...datosDe(r), ...up });
    anotar("bajado para el móvil: " + (r.titulo || x.url) + " → " + up.archivo.nombre);
    try { const { avisar } = await import("./avisos"); avisar("Convertido · " + nombrePerfil(perfil), "«" + String(r.titulo || up.archivo.nombre).slice(0, 80) + "» ya está en el móvil", "conv" + it.id); } catch (e) {}
  } catch (e) {
    await poner({ estado: "error", paso: null, error: String((e && e.message) || e).slice(0, 300) }).catch(() => {});
    anotar("lo pedido desde el móvil falló (" + x.url + "): " + ((e && e.message) || e));
  } finally { _enMarcha.delete(it.id); progreso(perfil, it.id, null); }
}

/** Borra de Drive lo caducado (30 días) o quitado desde el móvil, y lo quita de la lista. (4.111.0) Lo quitado en MDM Studio
 * («borrarPC») se borra además del disco: solo lo hace el PC que lo bajó; hasta entonces se queda en la lista (oculto). */
async function limpiar(perfil, d, eq) {
  const t = Date.now();
  const items = Object.values(d.items || {});
  const viejo = (it) => it.quitar || t > C.caduca(it) || (it.tipo === "cuenta" && t - Date.parse(it.fecha || 0) > 2 * 86400000);
  let quitar = items.filter(it => viejo(it) && it.estado !== "bajando" && it.estado !== "subiendo" && !(it.borrarPC && it.por && it.por.id && eq && it.por.id !== eq.id));
  // (la lista, como mucho 60: los más viejos terminados se van antes)
  const resto = items.filter(it => !quitar.includes(it)).sort((a, b) => Date.parse(b.fecha || 0) - Date.parse(a.fecha || 0));
  quitar = quitar.concat(resto.slice(60).filter(it => it.estado === "listo" || it.estado === "error"));
  if (!quitar.length) return;
  const conDrive = quitar.some(it => idsDrive(it).length);
  const token = conDrive ? await tokenDrive(perfil).catch(() => null) : null;
  if (conDrive && !token) return;
  // (un archivo con el mismo nombre se sube encima: si otro de la lista lo usa, no se borra)
  const usados = new Set(items.filter(it => !quitar.includes(it)).flatMap(idsDrive));
  const hechos = [];
  for (const it of quitar) {
    let ok = true;
    if (it.borrarPC) {
      const r = fs().redesBorrarLocal ? await fs().redesBorrarLocal(perfil, { rutas: it.rutas || [], marca: marcaDe(it) }).catch(e => ({ error: e.message })) : { error: "Este Studio es antiguo: actualízalo" };
      if (!r || !r.ok) { ok = false; anotar("no se pudo borrar del disco lo quitado en MDM Studio: " + ((r && r.error) || "?")); continue; }
      anotar("borrado del disco (quitado en MDM Studio): " + (r.borrados || []).join(", "));
    }
    for (const id of idsDrive(it)) {
      if (usados.has(id)) continue;
      const r = await fs().redesDriveBorrar(token, id).catch(e => ({ error: e.message }));
      if (!r || !r.ok) ok = false;
    }
    if (ok) hechos.push(it.id);
  }
  if (!hechos.length) return;
  await C.cambiarConv(perfil, (x) => { for (const id of hechos) delete x.items[id]; });
  anotar("quitadas " + hechos.length + " copias de Drive del convertidor (caducadas o quitadas en el móvil)");
}

/* ---------------- la vuelta ---------------- */
let _fecha = null, _senal = 0, _limpio = 0, _ocupado = false, _repasar = false;
async function vuelta(forzar) {
  const f = fs();
  if (_ocupado || !f || !f.redesRemoto) return;
  const perfil = C.PERFIL_CONVERTIR;
  if (!PERFILES.some(p => p.id === perfil)) return;              // (esta cuenta no tiene ese perfil)
  _ocupado = true;
  try {
    const eq = await miEquipo();
    if (!eq.id) return;
    const pref = esPref(perfil, eq);
    // la señal de vida, cada 5 min, en el documento pequeño
    let vivo = null;
    if (Date.now() - _senal > 5 * 60000) { _senal = Date.now(); vivo = await C.cambiarVivo(perfil, (v) => { v.pcs = { ...(v.pcs || {}), [eq.id]: { nombre: eq.nombre, visto: ahora(), pref } }; }); }
    const fe = await C.fechaConv(perfil).catch(() => -1);
    if (fe === -1) return;                                         // (sin red o sin la sesión de la empresa)
    const tocaLimpiar = Date.now() - _limpio > 6 * 3600000;        // (lo caducado se mira cada 6 h aunque no cambie nada)
    if (!forzar && fe === _fecha && !_repasar && !tocaLimpiar) return;
    _fecha = fe; _repasar = false;
    let d = await C.leerConv(perfil);
    if (!Object.keys(d.items).length) { _limpio = Date.now(); return; }
    if (!vivo) vivo = await C.leerVivo(perfil);
    // lo que dejó a medias un PC que se apagó (o este mismo, antes de reiniciarse)
    const ultimaVez = (it) => Math.max(Date.parse(it.act || 0), Date.parse(((vivo.prog || {})[it.id] || {}).act || 0));
    const colgados = Object.values(d.items).filter(it => (it.estado === "bajando" || it.estado === "subiendo") && it.por && (
      it.por.id === eq.id ? !_enMarcha.has(it.id) && Date.now() - ultimaVez(it) > 2 * 60000
        : Date.now() - ultimaVez(it) > (C.pcVivo(vivo, it.por.id) ? 60 : 20) * 60000));
    if (Object.values(d.items).some(it => it.estado === "bajando" || it.estado === "subiendo")) _repasar = true;   // (para ver si se cuelga)
    if (colgados.length) d = await C.cambiarConv(perfil, (x) => { for (const it of colgados) if (x.items[it.id]) x.items[it.id] = { ...x.items[it.id], estado: "pendiente", por: null, paso: null, frac: 0 }; });
    const otroPref = C.pcsVivos(vivo).some(p => p.pref && p.id !== eq.id);
    const pend = Object.values(d.items).filter(it => it.estado === "pendiente").sort((a, b) => Date.parse(a.fecha || 0) - Date.parse(b.fecha || 0));
    for (const it of pend) {
      if (!pref && otroPref && Date.now() - Date.parse(it.fecha || 0) < 10 * 60000) { _repasar = true; continue; }   // (lo baja el Ordenador)
      await enColaY(() => atender(perfil, it, eq));
      _repasar = true;                                             // (pudieron llegar más mientras tanto)
    }
    if (tocaLimpiar || Object.values(d.items).some(it => it.quitar)) {
      _limpio = Date.now();
      await enColaY(async () => limpiar(perfil, await C.leerConv(perfil), eq));
    }
  } catch (e) { /* (a la próxima) */ }
  finally { _ocupado = false; }
}

/** Lo bajado a mano en el convertidor del PC: su copia a Drive para el móvil (él: «en el propio PC y a Drive»). */
export function copiaParaMovil(archivos, o) {
  return enColaY(async () => {
    const perfil = C.PERFIL_CONVERTIR, eq = await miEquipo();
    const ex = await fs().redesExtra(archivos);
    if (!ex || ex.error) throw new Error((ex && ex.error) || "No se pudo preparar la copia");
    const id = C.nuevoId(), r = { ...ex, archivos, titulo: o.titulo, red: o.red };
    _enMarcha.add(id);
    await C.cambiarConv(perfil, (d) => { d.items[id] = { id, tipo: "bajar", url: o.url, red: o.red || C.redDe(o.url) || "auto", formato: o.formato === "mp3" ? "mp3" : "mp4",
      altura: Number(o.altura) || 0, kbps: Number(o.kbps) || 192, de: "pc", fecha: ahora(), act: ahora(), estado: "subiendo", por: eq, ...datosDe(r) }; });
    try {
      const token = await tokenDrive(perfil).catch(() => null);
      if (!token) throw new Error("Este PC no tiene la sesión de Google de la empresa para subirlo a Drive");
      const up = await subirCopia(perfil, token, r);
      await C.cambiarItem(perfil, id, { estado: "listo", frac: 1, paso: null, error: null, hecho: ahora(), ...up });
      return { ok: true };
    } catch (e) {
      await C.cambiarItem(perfil, id, { estado: "error", paso: null, error: String((e && e.message) || e).slice(0, 300) }).catch(() => {});
      return { error: (e && e.message) || String(e) };
    } finally { _enMarcha.delete(id); }
  });
}

let _iniciado = false;
/** Lo arranca main.jsx en la ventana principal del escritorio (como iniciarMovilPC). */
export function iniciarConvertirPC() {
  const f = fs();
  if (_iniciado || !f || !f.redesRemoto) return;
  _iniciado = true;
  alTimbre((d) => { if (d && d.que === "editor" && (!d.perfil || d.perfil === C.PERFIL_CONVERTIR)) setTimeout(() => vuelta(true), 800); });
  setInterval(() => vuelta(false), 60000);
  setTimeout(() => vuelta(true), 25000);
}
