/* MDM Studio 0.33.0 (23-12-2026): CATEGORÍAS de las ideas y «Investigar más ideas». Lo pidió Dani en su reporte del 23-12:
 * «necesito que filtres la idea que tengan categorías porque quiero buscar ideas de humor… botones todas y botón de humor
 * entretenimiento… y luego por si salen poca investiga ideas de y ya pongo yo el tipo que yo quiera».
 *  - `mdm_ideas.categoria`: de qué va la idea (null = sin categoría). No es el «Formato» (cómo se graba) ni el «Tipo» (guion o lista).
 *    La misma lista está en el servidor (api/mdm.js › CATEGORIAS): si se añade una, en los dos sitios.
 *  - Pedir NO usa IA: apunta una línea «Pedido: Humor» en `que_investigar` del negocio (lo que ya hubiera escrito se queda) y marca su
 *    «tanda extra». Al llegar ideas de esa categoría para su nicho, el servidor quita esa línea. */
import React from "react";
import { api } from "./api";
import { Chip } from "./contenido";
import { AMARILLO, Aviso, Boton, Campo, Entrada, Grupo, Selector, VERDE, Ventana, useMovil } from "./ui";
const { useState } = React;

export const CATEGORIAS = [
  { id: "humor", n: "Humor", c: "#F472B6" }, { id: "entretenimiento", n: "Entretenimiento", c: "#A78BFA" }, { id: "consejos", n: "Consejos", c: "#2DD4BF" },
  { id: "venta", n: "Venta", c: "#22C55E" }, { id: "confianza", n: "Confianza y clientes", c: "#60A5FA" }, { id: "detras", n: "Detrás de las cámaras", c: "#FB923C" }];
export const catDe = (id) => CATEGORIAS.find(c => c.id === id) || null;
/** cat: "" = todas · "sin" = sin categoría · id */
export const pasaCat = (i, cat) => !cat || (cat === "sin" ? !catDe(i.categoria) : i.categoria === cat);
/** Las opciones del filtro, con cuántas ideas hay de cada una: [id, nombre, color]. */
export const opsCat = (ideas) => [["", "Todas · " + ideas.length], ...CATEGORIAS.map(c => [c.id, c.n + " · " + ideas.filter(i => pasaCat(i, c.id)).length, c.c]), ["sin", "Sin categoría · " + ideas.filter(i => pasaCat(i, "sin")).length]];
/** Los botones de categoría, en una fila (en el móvil se desliza con el dedo). */
export function FilaCategorias({ ideas, valor, poner }) {
  const mv = useMovil();
  return <div role="group" aria-label="Categoría" style={{ display: "flex", gap: 5, ...(mv ? { overflowX: "auto", margin: "0 -16px", padding: "0 16px 2px" } : { flexWrap: "wrap" }) }}>
    {opsCat(ideas).map(([id, n, c]) => <Chip key={id || "todas"} on={valor === id} c={c || AMARILLO} onClick={() => poner(id)}>{n}</Chip>)}</div>;
}

/* ---------------- lo pedido de cada negocio */
const PRE = "Pedido: ";
const lineas = (t) => String(t || "").split("\n");
export const pedidosDe = (neg) => lineas(neg && neg.que_investigar).filter(l => l.startsWith(PRE)).map(l => l.slice(PRE.length).trim()).filter(Boolean);
/** Lo que hay escrito a mano en «Qué investigar», sin las líneas de lo pedido. */
export const sinPedidos = (t) => lineas(t).filter(l => !l.startsWith(PRE)).join("\n").trim();
const igual = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
/** Añade o quita un pedido sin tocar lo demás. Si otro lo ha cambiado a la vez, se rehace una vez sobre lo suyo. */
async function cambiarPedido(neg, tipo, poner) {
  const nuevo = (t) => { const xs = lineas(t).filter(l => !(l.startsWith(PRE) && igual(l.slice(PRE.length), tipo))); return (poner ? [...xs, PRE + tipo] : xs).join("\n").trim(); };
  const mandar = (viejo) => { const q = nuevo(viejo); if (poner && q.length > 1000) throw new Error("No cabe más en «Qué investigar» de " + neg.nombre + ": quita algo antes");
    return api("negocio_investigar", { id: neg.id, que_investigar: q, antes: { que_investigar: viejo || "" }, ...(poner ? { tanda_extra: true } : {}) }); };
  try { return await mandar(neg.que_investigar); } catch (e) { if (!e.choque || !e.actual) throw e; return await mandar(e.actual.que_investigar); }
}
/** «Pedido: Humor. Queda apuntado…», con «Quitar». */
export function Pedidos({ neg, setDatos, aviso }) {
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const quitar = async (t) => { setOcupado(true); setError("");
    try { const r = await cambiarPedido(neg, t, false); setDatos(x => ({ ...x, negocios: r.negocios })); aviso("Quitado"); } catch (e) { setError(e.message); }
    setOcupado(false); };
  const ps = pedidosDe(neg);
  if (!ps.length) return null;
  return <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    {ps.map((t, k) => <div key={k} style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div role="status" style={{ flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: 1.45, color: "var(--text-2)", overflowWrap: "anywhere" }}><b style={{ color: VERDE }}>Pedido: {t}.</b> Queda apuntado para las tandas de ideas.</div>
      <Boton peque tipo="nada" disabled={ocupado} onClick={() => quitar(t)}>Quitar</Boton></div>)}
    {error && <Aviso tipo="error">{error}</Aviso>}</div>;
}
/** La ventana «Investigar más ideas»: el negocio, una categoría o el tipo que se quiera. `cat` = la del filtro. */
export function InvestigarMas({ negId, cat, nicho, datos, setDatos, aviso, onCerrar }) {
  const negs = datos.negocios.filter(n => !nicho || n.nicho === nicho);
  const [id, setId] = useState(() => negId || (negs.length === 1 ? negs[0].id : "")), [c, setC] = useState(() => catDe(cat) ? cat : ""), [libre, setLibre] = useState("");
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const neg = datos.negocios.find(n => n.id === id) || null;
  const tipo = libre.replace(/\s+/g, " ").trim() || (catDe(c) || {}).n || "";
  const ya = neg && tipo && pedidosDe(neg).some(t => igual(t, tipo));
  const pedir = async () => {
    if (!neg) return setError("Elige para qué negocio son las ideas");
    if (!tipo) return setError("Elige una categoría o escribe el tipo de ideas");
    setOcupado(true); setError("");
    try { const r = await cambiarPedido(neg, tipo, true); setDatos(x => ({ ...x, negocios: r.negocios })); setLibre(""); setC(""); aviso("Pedido: " + tipo); } catch (e) { setError(e.message); }
    setOcupado(false);
  };
  return <Ventana titulo="Investigar más ideas" onCerrar={onCerrar} ancho={480}
    pie={<Boton tipo="amarillo" disabled={ocupado || !tipo || !!ya} onClick={pedir} style={{ width: "100%" }}>{ocupado ? "Apuntando…" : ya ? "Ya está pedido" : tipo ? "Pedir ideas: " + (tipo.length > 28 ? tipo.slice(0, 27) + "…" : tipo) : "Pedir ideas"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {!negId && (negs.length ? <Campo etiqueta="Para qué negocio"><Selector value={id} onChange={e => { setId(e.target.value); setError(""); }}>
        <option value="">Elige uno</option>{negs.map(n => <option key={n.id} value={n.id}>{n.nombre}</option>)}</Selector></Campo> : <Aviso>No hay ningún negocio de este nicho.</Aviso>)}
      <Grupo etiqueta="Ideas de"><div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
        {CATEGORIAS.map(x => <Chip key={x.id} on={!libre.trim() && c === x.id} c={x.c} onClick={() => { setLibre(""); setC(c === x.id && !libre.trim() ? "" : x.id); }}>{x.n}</Chip>)}</div></Grupo>
      <Campo etiqueta="O escribe el tipo que quieras"><Entrada value={libre} maxLength={120} onChange={e => setLibre(e.target.value)} placeholder="Bromas entre el jefe y los vendedores" /></Campo>
      <div style={{ fontSize: 13, lineHeight: 1.5, color: "var(--text-3)" }}>No salen al momento: se apunta para las tandas de ideas de los lunes y los jueves, y las ideas nuevas llegan a «Por revisar».</div>
      {neg && <Pedidos neg={neg} setDatos={setDatos} aviso={aviso} />}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div></Ventana>;
}
