/* MDM Studio 0.27.0 (22-12-2026): LAS IDEAS EN EL MÓVIL (el encargo de Manu: diseñado para el móvil, no solo encogido).
 *  - VerIdea: tocar una idea la enseña para leerla (primera frase, guion, dónde se ha usado) y, abajo, lo que toca hacer con ella:
 *    aprobarla, marcarla como pulida o asignarla. «Cambiar» abre la ficha de siempre con todos sus campos.
 *  - RevisarIdeas: las que llegan los lunes y jueves, una a una a pantalla completa, con «Descartar» y «Aprobar» bajo el pulgar y
 *    «Deshacer» por si se va el dedo.
 *  - FiltrosIdeas: las tres filas de filtros, en una hoja que sale de abajo. */
import React from "react";
import { api } from "./api";
import { Chip, fechaCorta, FaseChip } from "./contenido";
import { GuionEscribiendose, Libreto, libretoListo } from "./guion";
import { AsignarIdea } from "./ideas_negocio";
import { catDe } from "./categorias";
import { AMARILLO, AMARILLO_SUAVE, Aviso, Boton, Grupo, Ic, ROJO, Ventana, VERDE } from "./ui";
const { useState } = React;

const enlace = (u) => /^https?:/i.test(u) ? u : "https://" + u;
/** El contenido de una idea, para leerlo. */
function CuerpoIdea({ idea, datos, grande }) {
  const nicho = datos.nichos.find(n => n.id === idea.nicho);
  const etq = (t, c = "var(--text-2)") => <span key={t} style={{ fontSize: 13, fontWeight: 700, color: c, border: "1px solid " + (c === "var(--text-2)" ? "var(--border)" : c + "66"), borderRadius: 999, padding: "4px 11px", whiteSpace: "nowrap" }}>{t}</span>;
  return <>
    <div style={{ fontSize: grande ? 23 : 21, fontWeight: 800, letterSpacing: -.3, lineHeight: 1.25 }}>{idea.titulo}</div>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
      {idea.estado === "aprobada" && (idea.pulida ? etq("Pulida", VERDE) : etq("Sin pulir", "#FB923C"))}
      {idea.estado === "propuesta" && etq("Por revisar", AMARILLO)}{(idea.estado === "descartada" || idea.estado === "archivada") && etq(idea.estado === "descartada" ? "Descartada" : "Archivada", ROJO)}
      {etq(nicho ? nicho.nombre : "Todos los nichos")}{catDe(idea.categoria) && etq(catDe(idea.categoria).n, catDe(idea.categoria).c)}{idea.tipo === "lista" && etq("Lista")}{idea.formato && etq(idea.formato)}{idea.a_camara && !/c[aá]mara/i.test(idea.formato || "") && etq("A cámara")}{idea.reutilizable && etq("Reutilización " + idea.reutilizable + "/5", "#60A5FA")}</div>
    {idea.gancho && <div style={{ padding: "12px 14px", borderRadius: 14, background: AMARILLO_SUAVE, border: "1px solid rgba(250,204,21,.4)" }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: AMARILLO }}>Primera frase</div><div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.4, marginTop: 3 }}>{idea.gancho}</div></div>}
    {idea.tipo === "lista" && (idea.lista || []).length > 0 && <ol style={{ margin: 0, paddingLeft: 24, fontSize: 16, lineHeight: 1.7 }}>{idea.lista.map((x, i) => <li key={i}>{x}</li>)}</ol>}
    {libretoListo(idea.libreto) ? <Libreto libreto={idea.libreto} tam={15.5} /> : idea.guion && <div style={{ fontSize: 15.5, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{idea.guion}</div>}
    <GuionEscribiendose libreto={idea.libreto} />
    {idea.notas && <div style={{ fontSize: 14.5, lineHeight: 1.5, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>{idea.notas}</div>}
    {idea.referencia && <a href={enlace(idea.referencia)} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, color: AMARILLO, fontWeight: 700, fontSize: 15, textDecoration: "none" }}><Ic n="enlace" tam={17} />Ver el vídeo que la inspiró</a>}
  </>;
}

export function VerIdea({ idea, datos, cont, aviso, onCerrar, onEditar }) {
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const us = (cont.videos || []).filter(v => v.idea === idea.id);
  const cambiar = async (c, txt, cerrar) => { setOcupado(true); setError("");
    try { const antes = {}; for (const k of Object.keys(c)) antes[k] = idea[k] === undefined ? null : idea[k];
      const r = await api("idea_guardar", { id: idea.id, ...c, antes }); cont.ponIdea(r.idea); aviso(txt); if (cerrar) { onCerrar(); return; } }
    catch (e) { if (e.actual) cont.ponIdea(e.actual); setError(e.message); }
    setOcupado(false); };
  const p = idea.estado === "propuesta", editar = <Boton icono="lapiz" onClick={onEditar} style={{ flex: 1 }}>Cambiar</Boton>;
  return <Ventana titulo="Idea" onCerrar={onCerrar} ancho={560}
    pie={p ? <><Boton disabled={ocupado} onClick={() => cambiar({ estado: "descartada" }, "Descartada: la tienes en Usadas › Descartadas", true)} style={{ flex: 1 }}>Descartar</Boton><Boton tipo="amarillo" icono="check" disabled={ocupado} onClick={() => cambiar({ estado: "aprobada" }, "Al carrete", true)} style={{ flex: 1.3 }}>Aprobar</Boton></>
      : idea.estado === "aprobada" && !idea.pulida ? <>{editar}<Boton tipo="amarillo" icono="check" disabled={ocupado} onClick={() => cambiar({ pulida: true }, "Pulida: ya se puede asignar")} style={{ flex: 1.5 }}>Está pulida</Boton></> : editar}>
    <CuerpoIdea idea={idea} datos={datos} />
    {p && <div><Boton peque icono="lapiz" onClick={onEditar}>Cambiarla antes</Boton></div>}
    {us.length > 0 && <div style={{ paddingTop: 12, borderTop: "1px solid var(--border)" }}><div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>Dónde se ha usado</div>
      {us.map(v => { const n = datos.negocios.find(x => x.id === v.negocio); return <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 14.5, color: "var(--text-2)", padding: "6px 0" }}>
        <span style={{ width: 9, height: 9, borderRadius: "50%", background: (n && n.color) || "#A1A1AA" }} />{n ? n.nombre : "Otro negocio"} · {v.fecha_subida ? fechaCorta(v.fecha_subida) : "sin día"}<span style={{ marginLeft: "auto" }}><FaseChip id={v.fase} peque /></span></div>; })}</div>}
    {idea.pulida && <AsignarIdea idea={idea} datos={datos} cont={cont} aviso={aviso} />}
    {error && <Aviso tipo="error">{error}</Aviso>}
  </Ventana>;
}

/** Las propuestas, una a una. `ideas` = las que salen en la lista (con sus filtros) al empezar. */
export function RevisarIdeas({ ideas, datos, cont, aviso, onCerrar, onEditar }) {
  const [cola] = useState(() => ideas.map(i => i.id)), [k, setK] = useState(0), [hechas, setHechas] = useState([]), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  // las que otro ya haya revisado mientras tanto se saltan solas
  const quedan = cola.slice(k).filter(id => { const i = (cont.ideas || []).find(x => x.id === id); return i && i.estado === "propuesta"; });
  const idea = quedan.length ? cont.ideas.find(i => i.id === quedan[0]) : null;
  const arriba = () => setTimeout(() => { const c = document.querySelector(".rf-ventana .rmdm-revisar"); if (c && c.parentElement) c.parentElement.scrollTop = 0; }, 0);
  const decidir = async (estado) => { setOcupado(true); setError("");
    try { const r = await api("idea_guardar", { id: idea.id, estado, antes: { estado: "propuesta" } }); setHechas(h => [...h, { id: idea.id, estado }]); setK(cola.indexOf(idea.id) + 1); cont.ponIdea(r.idea); arriba(); }
    catch (e) { if (e.actual) cont.ponIdea(e.actual); else setError(e.message); }
    setOcupado(false); };
  const deshacer = async () => { const u = hechas[hechas.length - 1]; if (!u) return; setOcupado(true); setError("");
    try { const r = await api("idea_guardar", { id: u.id, estado: "propuesta" }); cont.ponIdea(r.idea); setHechas(h => h.slice(0, -1)); setK(cola.indexOf(u.id)); arriba(); } catch (e) { setError(e.message); }
    setOcupado(false); };
  const si = hechas.filter(h => h.estado === "aprobada").length;
  return <Ventana titulo={idea ? (quedan.length === 1 ? "La última" : "Quedan " + quedan.length) : "Revisadas"} onCerrar={onCerrar} ancho={560}
    pie={idea ? <><Boton icono="x" disabled={ocupado} onClick={() => decidir("descartada")} style={{ flex: 1 }}>Descartar</Boton><Boton tipo="amarillo" icono="check" disabled={ocupado} onClick={() => decidir("aprobada")} style={{ flex: 1.3 }}>Aprobar</Boton></>
      : <Boton tipo="amarillo" onClick={onCerrar} style={{ width: "100%" }}>Volver a Ideas</Boton>}>
    <span className="rmdm-grande rmdm-revisar" hidden />
    {idea ? <><CuerpoIdea idea={idea} datos={datos} grande />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 6 }}>
        <Boton peque icono="lapiz" onClick={() => onEditar(idea.id)}>Cambiarla antes</Boton>
        <Boton peque tipo="nada" disabled={ocupado} onClick={() => { setK(cola.indexOf(idea.id) + 1); arriba(); }}>Luego</Boton>
        {hechas.length > 0 && <Boton peque tipo="nada" disabled={ocupado} onClick={deshacer}>Deshacer la anterior</Boton>}</div></>
      : <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-start" }}>
        <div style={{ fontSize: 22, fontWeight: 800 }}>{hechas.length ? "Listo" : "No queda ninguna"}</div>
        {hechas.length > 0 && <div style={{ fontSize: 15.5, color: "var(--text-2)", lineHeight: 1.5 }}>{si} al carrete y {hechas.length - si} descartadas.{si ? " Para poder asignarlas, márcalas como pulidas." : ""}</div>}
        {hechas.length > 0 && <Boton peque tipo="nada" disabled={ocupado} onClick={deshacer}>Deshacer la última</Boton>}</div>}
    {error && <Aviso tipo="error">{error}</Aviso>}
  </Ventana>;
}

/** Los filtros del Carrete, en una hoja. ops de cada grupo: [id, nombre, color]. */
export function FiltrosIdeas({ grupos, total, onCerrar, onLimpiar }) {
  return <Ventana titulo="Filtrar ideas" onCerrar={onCerrar} ancho={480}
    pie={<><Boton onClick={onLimpiar} style={{ flex: 1 }}>Quitar filtros</Boton><Boton tipo="amarillo" onClick={onCerrar} style={{ flex: 1.3 }}>{total === 1 ? "Ver 1 idea" : "Ver " + total + " ideas"}</Boton></>}>
    {grupos.filter(g => g.ops.length > 1).map(g => <Grupo key={g.t} etiqueta={g.t}><div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
      {g.ops.map(([id, n, c]) => <Chip key={id || "todos"} on={g.valor === id} c={c || AMARILLO} onClick={() => g.poner(id)}>{n}</Chip>)}</div></Grupo>)}
  </Ventana>;
}
