/* MDM Studio 0.19.0 (21-12-2026): las ideas de cada negocio, por semanas. Lo pidió Dani en sus reportes:
 *  - «Cuando le das a Carental, que se abra una ficha en el que te dé la opción de semana, esta semana, semana siguiente,
 *    que pueda filtrar las semanas, que te dé la opción de añadir ideas a esa semana… que esté la tarifa y que ponga ideas
 *    de la semana y el número de ideas. Si ha contratado 5, pues 5».
 *  - «Si esa idea se comparte en una misma semana o en una semana anterior, que ponga esta idea se utilizó, por ejemplo,
 *    en compraventa Sevilla hace 14 días… para saber que no reutilizamos».
 *  - «Puedes asignar una idea a un negocio y tienes que decir para qué semana lo quieres o ponerlo en espera… en la ficha
 *    del negocio ves ideas en espera… y un apartado de ideas ya hechas».
 * Una idea asignada a un negocio es un vídeo suyo (mdm_videos), como siempre: con día si cabe en un día de subida libre de
 * esa semana, o solo con `semana` (el lunes) si no; «en espera» = sin día ni semana. Hechas = subidas o publicadas.
 * Las ideas por semana que tiene contratadas = sus días de subida.
 * (0.22.0) Grabadas, Subidas y Sin subir, y el día de grabación de cada semana con «¿Grabasteis?»: ver más abajo.
 * (0.23.0, 21-12) Dani: «una idea no pulida… no se puede asignar hasta que no esté pulida» y «en vez de ideas archivo, pones
 * ideas usadas… este apartado también estará en negocio»: solo se eligen pulidas, y el negocio tiene su apartado «Usadas». */
import React from "react";
import { api } from "./api";
import { Chip, FaseChip, FichaVideo, IdeasDePdf, K_PDF, deIso, fechaCorta, iso, lunes, sumar } from "./contenido";
import { Acciones, contactoDe, direccionesNeg, mapaDe, textoDir, useMovil, AMARILLO, Aviso, Boton, Entrada, Tarjeta, Ventana, VERDE } from "./ui";
import { VideoGrabado } from "./video_grabado";   // (0.32.0) Dani: los vídeos improvisados
import { FilaCategorias, InvestigarMas, catDe, pasaCat } from "./categorias";   // (0.33.0) Dani: filtrar por categoría
import { PasoMontaje, PonerDia, Reorganizar, enMontaje } from "./carpetas";   // (0.34.0)
import { QueInvestigar } from "./investigar";   // (0.29.0) Dani: qué investigar y tanda extra
const { useState, useMemo } = React;

const NARANJA = "#FB923C";
/* (0.22.0, 21-12) Dani: «por ejemplo mañana es día de grabación del 21 al 28, entonces semana del 21 al 28 marco como día de
 * grabación el 22; ese día me llega notificación grabasteis, digo que sí y entonces todas pasan a grabadas; luego siempre a
 * final de la semana yo podré poner estas como subidas o no subidas… dentro del negocio apartado de ideas grabadas, subidas,
 * sin subir, por si se nos queda alguna atrás por cualquier motivo y Manu pueda verlo». Nunca se marcan grabadas a mano: el
 * «sí» a «¿Grabasteis?» pasa a «Grabado» las ideas de esa semana. «Subida / No subida» es una marca aparte (columna `subida`),
 * que no cambia la fase: «Subido» como fase sigue pidiendo la revisión de Manu. */
export const grabada = (v) => ["grabado", "montado", "revisado"].includes(v.fase);
export const subidaOk = (v) => hecha(v) || v.subida === "si";
export const sinSubir = (v) => !hecha(v) && v.subida === "no";
export const semanaDeNeg = (cont, negId, sem) => (cont.semanas || []).find(s => s.negocio === negId && s.semana === sem) || null;
/** Las semanas cuyo día de grabación ya ha llegado y nadie ha contestado (desde las 19:00 del día, como el aviso). */
export function porGrabar(cont, negIds) {
  const hm = new Date().toTimeString().slice(0, 5);
  return (cont.semanas || []).filter(s => s.dia_grabacion && !s.respuesta && (!negIds || negIds.has(s.negocio)) && s.dia_grabacion >= sumar(cont.hoy, -13)
    && (s.dia_grabacion < cont.hoy || (s.dia_grabacion === cont.hoy && hm >= "19:00"))).sort((a, b) => a.dia_grabacion.localeCompare(b.dia_grabacion));
}
/** «¿Grabasteis?»: sí = las ideas de esa semana pasan a «Grabado». */
export function PreguntaGrabado({ negocio, semana, cont, aviso, grande, onHecho }) {
  const [ocupado, setOcupado] = useState(false);
  const responder = async (si) => {
    setOcupado(true);
    try {
      const r = await api("semana_grabada", { negocio, semana, si });
      cont.ponSemana(r.semana); (r.videos || []).forEach(v => cont.ponVideo(v));
      aviso(si ? (r.videos.length ? r.videos.length + (r.videos.length === 1 ? " idea pasa" : " ideas pasan") + " a grabadas" : "Apuntado como grabado") : "Apuntado: no se grabó");
      if (onHecho) onHecho(si);
    } catch (e) { aviso(e.message); }
    setOcupado(false);
  };
  const mv = useMovil();
  return <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
    <Boton peque={!grande} tipo="amarillo" icono="check" disabled={ocupado} onClick={() => responder(true)} style={grande || mv ? { flex: 1.6 } : undefined}>Sí, grabamos</Boton>
    <Boton peque={!grande} disabled={ocupado} onClick={() => responder(false)} style={grande || mv ? { flex: 1 } : undefined}>No</Boton>
  </div>;
}
/** En «Por semanas»: el día de grabación de esa semana y, cuando llega, «¿Grabasteis?». */
function DiaGrabacion({ neg, semana, cont, aviso }) {
  const s = semanaDeNeg(cont, neg.id, semana);
  const [ocupado, setOcupado] = useState(false);
  const poner = async (dia) => {
    setOcupado(true);
    try { const r = await api("semana_guardar", { negocio: neg.id, semana, dia_grabacion: dia || null }); cont.ponSemana(r.semana); aviso(dia ? "Día de grabación: " + fechaCorta(dia) : "Sin día de grabación"); }
    catch (e) { aviso(e.message); }
    setOcupado(false);
  };
  const dias = Array.from({ length: 7 }, (_, i) => sumar(semana, i));
  const dia = s && s.dia_grabacion;
  const llegado = dia && dia <= cont.hoy;
  return <Tarjeta pad={12}>
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
      <b style={{ fontSize: 14 }}>Día de grabación</b>
      <span style={{ fontSize: 12.5, fontWeight: 800, color: s && s.respuesta === "si" ? VERDE : s && s.respuesta === "no" ? NARANJA : "var(--text-3)" }}>
        {s && s.respuesta === "si" ? "Grabada" : s && s.respuesta === "no" ? "No se grabó" : dia ? fechaCorta(dia) : "Sin marcar"}</span></div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: 4, marginTop: 9 }}>
      {dias.map(f => { const on = f === dia, d = deIso(f);
        return <button key={f} type="button" disabled={ocupado} onClick={() => poner(on ? null : f)} aria-pressed={on}
          style={{ minHeight: 50, borderRadius: 10, border: "1px solid " + (on ? "rgba(250,204,21,.6)" : "var(--border)"), background: on ? "rgba(250,204,21,.14)" : "rgba(255,255,255,.03)",
            color: on ? AMARILLO : "var(--text)", fontFamily: "inherit", cursor: ocupado ? "wait" : "pointer", padding: "4px 0", opacity: f < cont.hoy && !on ? .55 : 1 }}>
          <div style={{ fontSize: 11.5, fontWeight: 800, textTransform: "capitalize" }}>{d.toLocaleDateString("es-ES", { weekday: "short" }).replace(".", "")}</div>
          <div style={{ fontSize: 14, fontWeight: 800 }}>{d.getDate()}</div></button>; })}
    </div>
    <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 8, lineHeight: 1.45 }}>
      {!dia ? "Toca el día en que grabáis las ideas de esta semana. Ese día, a las 19:00, os llega «¿Grabasteis?» al móvil." : s.respuesta === "si" ? "Las ideas de esta semana ya están en Grabadas. Al acabar la semana, márcalas como subidas o no subidas." : "Ese día, a las 19:00, llega «¿Grabasteis?». Con «Sí», todas las ideas de esta semana pasan a Grabadas."}</div>
    {llegado && s.respuesta !== "si" && <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ fontWeight: 800, fontSize: 13.5 }}>¿Grabasteis?</div>
      <PreguntaGrabado negocio={neg.id} semana={semana} cont={cont} aviso={aviso} /></div>}
  </Tarjeta>;
}
/** «Subida» / «No subida» de una grabada. */
function MarcaSubida({ v, cont, aviso }) {
  const [ocupado, setOcupado] = useState(false);
  const marcar = async (subida) => {
    setOcupado(true);
    try { const r = await api("video_subida", { id: v.id, subida }); cont.ponVideo(r.video); aviso(subida === "si" ? "Marcada como subida" : subida === "no" ? "Pasa a «Sin subir»" : "Vuelve a grabadas"); }
    catch (e) { aviso(e.message); }
    setOcupado(false);
  };
  if (v.subida === "si") return <Boton peque tipo="nada" disabled={ocupado} onClick={() => marcar(null)}>Deshacer</Boton>;
  if (v.subida === "no") return <div style={{ display: "flex", gap: 5 }}>
    <Boton peque tipo="amarillo" disabled={ocupado} onClick={() => marcar("si")}>Ya subida</Boton>
    <Boton peque tipo="nada" disabled={ocupado} onClick={() => marcar(null)}>Deshacer</Boton></div>;
  return <div style={{ display: "flex", gap: 5 }}>
    <Boton peque tipo="amarillo" disabled={ocupado} onClick={() => marcar("si")}>Subida</Boton>
    <Boton peque disabled={ocupado} onClick={() => marcar("no")}>No subida</Boton></div>;
}
export const semanaDe = (v) => v.fecha_subida ? lunes(v.fecha_subida) : v.semana || null;
export const hecha = (v) => v.fase === "subido" || v.fase === "publicado";
const diaN = (f) => Math.round(deIso(f).getTime() / 864e5);
/** El día que cuenta de un vídeo: el de subida, o el lunes de su semana, o el día en que se asignó. */
const fechaUso = (v) => v.fecha_subida || v.semana || String(v.creado || "").slice(0, 10) || null;
export const cuandoTxt = (f, hoy) => {
  if (!f) return "";
  const n = diaN(hoy) - diaN(f);
  return n === 0 ? "hoy" : n === 1 ? "ayer" : n === -1 ? "mañana" : n > 0 ? "hace " + n + " días" : "dentro de " + (-n) + " días";
};
export const semanaTxt = (l, hoy) => {
  const esta = lunes(hoy);
  if (l === esta) return "Esta semana";
  if (l === sumar(esta, 7)) return "Semana que viene";
  if (l === sumar(esta, -7)) return "Semana pasada";
  return "Semana del " + deIso(l).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
};
/** Dónde más se ha usado (o se va a usar) una idea, sin contar este negocio: lo más reciente primero. */
export function otrosUsos(cont, datos, ideaId, negId) {
  return (cont.videos || []).filter(v => v.idea === ideaId && v.negocio !== negId).map(v => ({ v, neg: datos.negocios.find(n => n.id === v.negocio), f: fechaUso(v) }))
    .sort((a, b) => String(b.f).localeCompare(String(a.f)));
}
export function TextoUsos({ cont, datos, ideaId, negId, max = 2 }) {
  const us = otrosUsos(cont, datos, ideaId, negId);
  if (!us.length) return null;
  return <div style={{ fontSize: 12, color: NARANJA, lineHeight: 1.4 }}>
    {us.slice(0, max).map((u, i) => <div key={i}>Se {u.f && u.f > cont.hoy ? "va a usar" : "usó"} en {u.neg ? u.neg.nombre : "otro negocio"}{u.f ? " " + cuandoTxt(u.f, cont.hoy) : ""}{u.v.fecha_subida ? "" : u.v.semana ? " (sin día)" : " (en espera)"}</div>)}
    {us.length > max && <div>y en {us.length - max} sitio{us.length - max > 1 ? "s" : ""} más</div>}
  </div>;
}
/** Asigna una idea a un negocio: para la semana `semana` (lunes) en su primer día de subida libre, o en espera (null). */
export async function asignarIdea({ cont, neg, idea, semana, ocupados: ocupadosYa }) {
  if (!semana) { const r = await api("video_guardar", { negocio: neg.id, idea: idea.id }); cont.ponVideo(r.video); return { v: r.video, txt: "En espera para " + neg.nombre }; }
  // (0.25.0) `ocupadosYa`: al asignar varias seguidas, los días que ya han cogido las anteriores (cont.videos aún no los tiene)
  const ocupados = ocupadosYa || new Set((cont.videos || []).filter(v => v.negocio === neg.id && v.fecha_subida).map(v => v.fecha_subida));
  const libres = Array.from({ length: 7 }, (_, i) => sumar(semana, i)).filter(f => f >= cont.hoy && (neg.dias_subida || []).includes(deIso(f).getDay()) && !ocupados.has(f));
  for (const f of libres) {
    try { const r = await api("video_guardar", { negocio: neg.id, idea: idea.id, fecha_subida: f, semana }); cont.ponVideo(r.video); ocupados.add(f); return { v: r.video, txt: neg.nombre + ": " + fechaCorta(f) }; }
    catch (e) { if (!/3 días/.test(e.message)) throw e; }   // la misma idea en otro negocio a menos de 3 días: el siguiente día libre
  }
  const r = await api("video_guardar", { negocio: neg.id, idea: idea.id, semana });
  cont.ponVideo(r.video);
  return { v: r.video, txt: neg.nombre + ": " + semanaTxt(semana, cont.hoy).toLowerCase() + ", sin día (no queda un día de subida libre)" };
}
/** (0.25.0) Varias ideas seguidas al mismo negocio (las del «Añadir PDF»): cada una en el siguiente día de subida libre de
 * esa semana; si no quedan, en la semana sin día. Con `semana` null, todas en espera. */
export async function asignarVarias({ cont, neg, ideas, semana }) {
  const ocupados = new Set((cont.videos || []).filter(v => v.negocio === neg.id && v.fecha_subida).map(v => v.fecha_subida));
  let sinDia = 0, fallos = 0;
  for (const idea of ideas) {
    try { const r = await asignarIdea({ cont, neg, idea, semana, ocupados }); if (semana && !r.v.fecha_subida) sinDia++; }
    catch (e) { fallos++; }
  }
  return { sinDia, fallos };
}
/** En la ficha de una idea: «Asignar a un negocio», para esta semana, la que viene o en espera. */
export function AsignarIdea({ idea, datos, cont, aviso }) {
  const negs = datos.negocios.filter(n => !idea.nicho || !n.nicho || n.nicho === idea.nicho);
  const [negId, setNegId] = useState(() => (negs[0] || {}).id || ""), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  if (!negs.length || idea.estado !== "aprobada") return null;
  if (!idea.pulida) return <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
    <div style={{ fontWeight: 800, fontSize: 14 }}>Asignar a un negocio</div>
    <div style={{ fontSize: 12.5, color: NARANJA, lineHeight: 1.45 }}>Esta idea está sin pulir. Márcala como «Pulida» arriba y guarda: después ya la puedes asignar.</div></div>;
  const neg = negs.find(n => n.id === negId) || negs[0];
  const esta = lunes(cont.hoy);
  const hacer = async (semana) => {
    setOcupado(true); setError("");
    try { const r = await asignarIdea({ cont, neg, idea, semana }); aviso(r.txt); } catch (e) { setError(e.message); }
    setOcupado(false);
  };
  const aqui = (cont.videos || []).filter(v => v.idea === idea.id && v.negocio === neg.id);
  return <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
    <div style={{ fontWeight: 800, fontSize: 14 }}>Asignar a un negocio</div>
    {negs.length > 1 && <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>{negs.map(n => <Chip key={n.id} on={n.id === neg.id} c={n.color || AMARILLO} onClick={() => setNegId(n.id)}>{n.nombre}</Chip>)}</div>}
    {aqui.length > 0 && <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Ya está en {neg.nombre}: {aqui.map(v => v.fecha_subida ? fechaCorta(v.fecha_subida) : v.semana ? semanaTxt(v.semana, cont.hoy).toLowerCase() : "en espera").join(", ")}</div>}
    <TextoUsos cont={cont} datos={datos} ideaId={idea.id} negId={neg.id} max={3} />
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <Boton peque tipo="amarillo" disabled={ocupado} onClick={() => hacer(esta)}>Esta semana</Boton>
      <Boton peque disabled={ocupado} onClick={() => hacer(sumar(esta, 7))}>Semana que viene</Boton>
      <Boton peque tipo="nada" disabled={ocupado} onClick={() => hacer(null)}>En espera</Boton>
    </div>
    {error && <Aviso tipo="error">{error}</Aviso>}
  </div>;
}
/** Elegir una idea del carrete para un negocio: las que no ha usado primero, con dónde más se ha usado. */
function ElegirIdea({ neg, datos, setDatos, aviso, cont, titulo, onElegir, onCerrar }) {
  const [cat, setCat] = useState(""), [pidiendo, setPidiendo] = useState(false);   // (0.33.0)
  const [q, setQ] = useState(""), [solo, setSolo] = useState(true), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const usosAqui = useMemo(() => { const m = new Map(); for (const v of cont.videos || []) if (v.negocio === neg.id && v.idea) { const f = fechaUso(v); if (!m.has(v.idea) || String(f) > String(m.get(v.idea))) m.set(v.idea, f); } return m; }, [cont.videos, neg.id]);
  const sinCat = (cont.ideas || []).filter(i => i.estado === "aprobada" && i.pulida && (!neg.nicho || !i.nicho || i.nicho === neg.nicho))
    .filter(i => !solo || !usosAqui.has(i.id))
    .filter(i => !q.trim() || (i.titulo + " " + (i.gancho || "")).toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (usosAqui.has(a.id) ? 1 : 0) - (usosAqui.has(b.id) ? 1 : 0) || (otrosUsos(cont, datos, a.id, neg.id).length - otrosUsos(cont, datos, b.id, neg.id).length));
  const lista = sinCat.filter(i => pasaCat(i, cat));
  const elegir = async (i) => { setOcupado(true); setError(""); try { await onElegir(i); } catch (e) { setError(e.message); setOcupado(false); } };
  return <Ventana titulo={titulo} onCerrar={onCerrar} ancho={520}>
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
        <Chip on={solo} onClick={() => setSolo(true)}>Sin usar en {neg.nombre}</Chip><Chip on={!solo} onClick={() => setSolo(false)}>Todas</Chip></div>
      <FilaCategorias ideas={sinCat} valor={cat} poner={setCat} />
      <Entrada value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar ideas" style={{ padding: "9px 11px", fontSize: 16 }} />
      {error && <Aviso tipo="error">{error}</Aviso>}
      {!lista.length && <div style={{ fontSize: 13.5, color: "var(--text-3)", lineHeight: 1.5 }}>{cat && sinCat.length ? "No hay ideas pulidas de esta categoría" + (solo ? " sin usar en " + neg.nombre : "") + "." : solo ? "No quedan ideas sin usar en " + neg.nombre + ". Toca «Todas» o apunta ideas nuevas en Ideas." : "No hay ideas pulidas en el carrete de su nicho."}</div>}
      <div style={{ fontSize: 12, color: "var(--text-3)" }}>Solo salen las ideas pulidas.</div>
      {setDatos && <div><Boton peque icono="mas" onClick={() => setPidiendo(true)}>Investigar más ideas</Boton></div>}
      {pidiendo && <InvestigarMas negId={neg.id} cat={cat} datos={datos} setDatos={setDatos} aviso={aviso} onCerrar={() => setPidiendo(false)} />}
      {lista.map(i => <button key={i.id} type="button" disabled={ocupado} onClick={() => elegir(i)} style={{ textAlign: "left", padding: "10px 12px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)",
        color: "var(--text)", cursor: ocupado ? "wait" : "pointer", fontFamily: "inherit", display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ fontWeight: 800, fontSize: 14 }}>{i.titulo}</div>
        <div style={{ fontSize: 12, color: usosAqui.has(i.id) ? "var(--text-3)" : VERDE }}>{usosAqui.has(i.id) ? "Usada en " + neg.nombre + " " + cuandoTxt(usosAqui.get(i.id), cont.hoy) : "Sin usar en " + neg.nombre}</div>
        {catDe(i.categoria) && <div style={{ fontSize: 12, fontWeight: 700, color: catDe(i.categoria).c }}>{catDe(i.categoria).n}</div>}
        <TextoUsos cont={cont} datos={datos} ideaId={i.id} negId={neg.id} />
      </button>)}
    </div></Ventana>;
}
function FilaVideo({ v, neg, datos, cont, onAbrir, acciones }) {
  const mv = useMovil();
  return <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "9px 11px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)" }}>
    <button type="button" onClick={() => onAbrir(v)} style={{ flex: mv ? "1 1 100%" : "1 1 160px", minWidth: 0, textAlign: "left", background: "none", border: "none", padding: 0, color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
      <div style={{ fontWeight: 800, fontSize: mv ? 15.5 : 13.5, lineHeight: 1.3, ...(mv ? {} : { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }) }}>{v.titulo}</div>
      <div style={{ fontSize: mv ? 13.5 : 12, color: "var(--text-3)", marginTop: 2 }}>{v.fecha_subida ? fechaCorta(v.fecha_subida) : v.semana ? semanaTxt(v.semana, cont.hoy) + ", sin día" : "En espera"}
        {v.subida === "si" ? <span style={{ color: VERDE, fontWeight: 800 }}> · Subida</span> : v.subida === "no" ? <span style={{ color: NARANJA, fontWeight: 800 }}> · No subida</span> : null}<PasoMontaje v={v} antes=" · " /></div>
      {v.idea && <TextoUsos cont={cont} datos={datos} ideaId={v.idea} negId={neg.id} max={1} />}
    </button>
    {mv && <FaseChip id={v.fase} />}
    {mv ? <span style={{ marginLeft: "auto" }}>{acciones}</span> : acciones}
    {!mv && <FaseChip id={v.fase} peque />}
  </div>;
}
/** La sección «Ideas» de la ficha de un negocio. */
export function IdeasNegocio({ neg, datos, setDatos, admin, cont, aviso }) {
  const esta = lunes(cont.hoy);
  const [modo, setModo] = useState("semana"), [semana, setSemana] = useState(esta), [eligiendo, setEligiendo] = useState(null), [abierto, setAbierto] = useState(null);
  const [mueve, setMueve] = useState(null), [reorg, setReorg] = useState(false);   // (0.34.0)
  // (0.25.0) «Añadir PDF»: "espera" o el lunes de la semana. Si quedó uno a medias de este negocio, se reabre solo.
  const mv = useMovil(), [grabado, setGrabado] = useState(null);   // (0.32.0) el lunes de la semana del vídeo improvisado
  const [conPdf, setConPdf] = useState(() => { try { const g = JSON.parse(localStorage.getItem(K_PDF) || "null"); return g && g.negocio === neg.id ? (g.semana || "espera") : null; } catch (e) { return null; } });
  if (!cont.videos || !cont.ideas) return <div style={{ color: "var(--text-3)", fontSize: 14 }}>{cont.error || "Cargando…"}</div>;
  const vs = cont.videos.filter(v => v.negocio === neg.id);
  const porSemana = vs.filter(v => semanaDe(v) === semana).sort((a, b) => String(a.fecha_subida || "9").localeCompare(String(b.fecha_subida || "9")));
  const espera = vs.filter(v => !semanaDe(v) && !hecha(v) && !grabada(v) && !v.subida);
  const porFecha = (a, b) => String(fechaUso(b)).localeCompare(String(fechaUso(a)));
  const grabadas = vs.filter(v => grabada(v) && !v.subida).sort(porFecha);   // (0.22.0)
  const hechas = vs.filter(subidaOk).sort(porFecha);   // «Subidas»: subidas o publicadas, o marcadas como subidas
  const atras = vs.filter(sinSubir).sort(porFecha);   // «Sin subir»: grabadas que se quedaron sin subir
  const anteriores = vs.filter(v => semanaDe(v) && semanaDe(v) < esta).sort((a, b) => String(semanaDe(b)).localeCompare(String(semanaDe(a))));
  const usadas = vs.filter(v => v.idea).sort(porFecha);   // (0.23.0) «Usadas»: todas las ideas que ha usado este negocio
  const montaje = vs.filter(enMontaje).sort((a, b) => (a.fecha_subida || "9").localeCompare(b.fecha_subida || "9") || String(a.creado).localeCompare(String(b.creado)));   // (0.34.0) las carpetas del Studio
  const contratadas = (neg.dias_subida || []).length;
  const mover = async (v, sem) => {
    try { const r = await api("video_guardar", { id: v.id, semana: sem, ...(sem ? {} : { fecha_subida: null }) }); cont.ponVideo(r.video); aviso(sem ? "A " + semanaTxt(sem, cont.hoy).toLowerCase() + " (ponle el día en el vídeo)" : "En espera"); }
    catch (e) { aviso(e.message); }
  };
  const lista = modo === "montaje" ? montaje : modo === "semana" ? porSemana : modo === "espera" ? espera : modo === "grabadas" ? grabadas : modo === "hechas" ? hechas : modo === "sinsubir" ? atras : modo === "usadas" ? usadas : anteriores;
  const c = contactoDe(neg.telefono), dir = direccionesNeg(neg)[0], sitio = dir && textoDir(dir);
  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    {mv && <Acciones ops={[sitio && { ic: "pin", n: "Cómo llegar", href: mapaDe(neg.nombre + ", " + sitio) }, c.tel && { ic: "telefono", n: "Llamar", href: "tel:" + c.tel }, c.wa && { ic: "whatsapp", n: "WhatsApp", href: "https://wa.me/" + c.wa }]} />}
    {mv ? <div style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.45 }}>{[neg.tarifa, contratadas ? contratadas + " ideas a la semana" : "Sin días de subida"].filter(Boolean).join(" · ")}</div> : <Tarjeta pad={12}>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13.5 }}>
        <div><div style={{ fontSize: 11.5, color: "var(--text-3)", fontWeight: 700 }}>Tarifa</div><div style={{ fontWeight: 800 }}>{neg.tarifa || (admin ? "Sin poner (en Datos)" : "Sin poner")}</div></div>
        <div><div style={{ fontSize: 11.5, color: "var(--text-3)", fontWeight: 700 }}>Contratadas</div><div style={{ fontWeight: 800 }}>{contratadas ? contratadas + " ideas a la semana" : "Sin días de subida"}</div></div>
      </div></Tarjeta>}
    {setDatos && <QueInvestigar neg={neg} datos={datos} setDatos={setDatos} aviso={aviso} />}
    <div style={mv ? { display: "flex", gap: 6, overflowX: "auto", margin: "0 -16px", padding: "0 16px 2px" } : { display: "flex", gap: 5, flexWrap: "wrap" }}>
      {[["semana", "Por semanas"], ["montaje", "En montaje · " + montaje.length], ["espera", "En espera · " + espera.length], ["grabadas", "Grabadas · " + grabadas.length], ["hechas", "Subidas · " + hechas.length], ["sinsubir", "Sin subir · " + atras.length], ["usadas", "Usadas · " + usadas.length], ["anteriores", "Anteriores"]].map(([id, n]) => <Chip key={id} on={modo === id} onClick={() => setModo(id)}>{n}</Chip>)}</div>
    {modo === "semana" && <>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Boton peque tipo={mv ? "normal" : "nada"} icono={mv ? "izq" : undefined} onClick={() => setSemana(sumar(semana, -7))} aria-label="Semana anterior" style={mv ? { width: 48, padding: 0 } : undefined}>{mv ? null : "‹"}</Boton>
        <div style={{ flex: 1, textAlign: "center" }}><div style={{ fontWeight: 800, fontSize: 15 }}>{semanaTxt(semana, cont.hoy)}</div>
          <div style={{ fontSize: 12, color: "var(--text-3)" }}>{fechaCorta(semana)} – {fechaCorta(sumar(semana, 6))}</div></div>
        <Boton peque tipo={mv ? "normal" : "nada"} icono={mv ? "der" : undefined} onClick={() => setSemana(sumar(semana, 7))} aria-label="Semana siguiente" style={mv ? { width: 48, padding: 0 } : undefined}>{mv ? null : "›"}</Boton></div>
      {mv && semana !== esta && <Boton peque onClick={() => setSemana(esta)} style={{ alignSelf: "center" }}>Volver a esta semana</Boton>}
      {!mv && <div style={{ display: "flex", gap: 5, flexWrap: "wrap", justifyContent: "center" }}>
        <Chip on={semana === esta} onClick={() => setSemana(esta)}>Esta semana</Chip><Chip on={semana === sumar(esta, 7)} onClick={() => setSemana(sumar(esta, 7))}>Semana que viene</Chip></div>}
      <div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}><b style={{ fontSize: 14 }}>Ideas de la semana</b>
          <span style={{ fontSize: 13, fontWeight: 800, color: contratadas && porSemana.length >= contratadas ? VERDE : AMARILLO }}>{porSemana.length}{contratadas ? " de " + contratadas : ""}</span></div>
        {contratadas > 0 && <div style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,.08)", marginTop: 6, overflow: "hidden" }}>
          <div style={{ height: "100%", width: Math.min(100, porSemana.length / contratadas * 100) + "%", background: porSemana.length >= contratadas ? VERDE : AMARILLO }} /></div>}
      </div>
      <DiaGrabacion neg={neg} semana={semana} cont={cont} aviso={aviso} /></>}
    {modo === "montaje" && montaje.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 9, alignItems: "flex-start" }}>
      <div style={{ fontSize: 13, color: "var(--text-3)", lineHeight: 1.45 }}>Cada carpeta de montaje de RandomStudio entra aquí sola, en el siguiente día de subida libre. Cámbiale el día si hace falta.</div>
      {contratadas > 0 && <Boton peque icono="calendario" onClick={() => setReorg(true)}>Reorganizar los días</Boton>}</div>}
    {modo === "grabadas" && grabadas.length > 0 && <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Al acabar la semana, marca cada una como subida o no subida. Las no subidas pasan a «Sin subir» para que no se queden atrás.</div>}
    {!lista.length && <div style={{ fontSize: 13.5, color: "var(--text-3)" }}>{modo === "montaje" ? "No hay carpetas de montaje pendientes. Cuando se cree una en RandomStudio, sale aquí sola." : modo === "semana" ? "Ninguna idea para esta semana todavía." : modo === "espera" ? "No hay ideas en espera." : modo === "grabadas" ? "No hay grabadas pendientes de marcar. Pasan aquí al contestar «Sí» a «¿Grabasteis?»." : modo === "hechas" ? "Aún no hay ninguna subida." : modo === "sinsubir" ? "Ninguna se ha quedado sin subir." : modo === "usadas" ? "Este negocio aún no ha usado ninguna idea." : "Nada en semanas anteriores."}</div>}
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {lista.map(v => <FilaVideo key={v.id} v={v} neg={neg} datos={datos} cont={cont} onAbrir={x => setAbierto(x.id)}
        acciones={modo === "espera" ? <Boton peque tipo="nada" onClick={() => mover(v, esta)}>A esta semana</Boton>
          : modo === "montaje" || (modo === "semana" && enMontaje(v)) ? <Boton peque onClick={() => setMueve(v.id)}>{v.fecha_subida ? "Cambiar día" : "Poner día"}</Boton>
          : modo === "semana" && !hecha(v) && v.fase === "idea" ? <Boton peque tipo="nada" onClick={() => mover(v, null)}>A espera</Boton>
          : (modo === "grabadas" || modo === "sinsubir" || (modo === "hechas" && !hecha(v))) && !hecha(v) ? <MarcaSubida v={v} cont={cont} aviso={aviso} /> : null} />)}</div>
    {/* (0.27.0) en el móvil, siempre a mano abajo aunque la lista sea larga */}
    {(modo === "semana" || modo === "espera") && <div style={mv ? { display: "flex", gap: 8, position: "sticky", bottom: -18, margin: "0 -16px -18px", padding: "10px 16px max(12px, env(safe-area-inset-bottom, 0px))", background: "var(--bg-2)", borderTop: "1px solid var(--border)", flexWrap: "wrap" } : { display: "flex", gap: 6, flexWrap: "wrap" }}>
      <Boton peque={!mv} tipo="amarillo" icono="mas" onClick={() => setEligiendo(modo === "semana" ? semana : "espera")} style={mv ? { flex: 1 } : undefined}>{mv ? "Añadir idea" : modo === "semana" ? "Añadir idea a esta semana" : "Añadir idea en espera"}</Boton>
      <Boton peque={!mv} icono="archivo" onClick={() => setConPdf(modo === "semana" ? semana : "espera")} title="Todas las ideas de un PDF, ya pulidas">{mv ? "PDF" : "Añadir PDF"}</Boton>
      {modo === "semana" && <Boton peque={!mv} icono="video" onClick={() => setGrabado(semana)} title="Uno que habéis improvisado y no estaba en las ideas" style={mv ? { flex: "1 1 100%" } : undefined}>Añadir vídeo grabado</Boton>}</div>}
    {grabado && <VideoGrabado neg={neg} semana={grabado} cont={cont} aviso={aviso} onCerrar={() => setGrabado(null)} />}
    {conPdf && <IdeasDePdf nichos={(datos.nichos || []).filter(n => admin || datos.negocios.some(x => x.nicho === n.id))} aviso={aviso} cont={cont} datos={datos} neg={neg} semana={conPdf === "espera" ? null : conPdf} onCerrar={() => setConPdf(null)}
      onGuardadas={() => { if (conPdf === "espera") setModo("espera"); else { setModo("semana"); setSemana(conPdf); } }} />}
    {eligiendo && <ElegirIdea neg={neg} datos={datos} setDatos={setDatos} aviso={aviso} cont={cont} titulo={eligiendo === "espera" ? "Idea en espera para " + neg.nombre : neg.nombre + " · " + semanaTxt(eligiendo, cont.hoy).toLowerCase()}
      onCerrar={() => setEligiendo(null)} onElegir={async (i) => { const r = await asignarIdea({ cont, neg, idea: i, semana: eligiendo === "espera" ? null : eligiendo }); aviso(r.txt); setEligiendo(null); }} />}
    {mueve && vs.some(v => v.id === mueve) && <PonerDia v={vs.find(v => v.id === mueve)} neg={neg} cont={cont} aviso={aviso} onCerrar={() => setMueve(null)} />}
    {reorg && <Reorganizar negocios={[neg]} cont={cont} aviso={aviso} onCerrar={() => setReorg(false)} />}
    {abierto && cont.videos.find(v => v.id === abierto) && <FichaVideo v={cont.videos.find(v => v.id === abierto)} datos={datos} admin={admin} aviso={aviso} cont={cont} onCerrar={() => setAbierto(null)} />}
  </div>;
}
