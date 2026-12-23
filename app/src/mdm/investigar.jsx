/* MDM Studio 0.29.0 (22-12-2026): «Qué investigar» y «Pedir tanda extra» de cada negocio. Lo pidió Dani en su reporte del 21-12:
 * «pon un botón de investigación de ideas y que investigue según cuál» y «pon la investigación rápida por si me cargué todas
 * las ideas». Ninguno de los dos usa IA: guardan el texto y la marca en el negocio (`negocio_investigar`), que es lo que tiene
 * que mirar la tanda de los lunes y jueves. La marca se quita sola cuando llegan ideas de Claude de su nicho. */
import React from "react";
import { api } from "./api";
import { InvestigarMas, Pedidos, pedidosDe, sinPedidos } from "./categorias";   // (0.33.0) pedir ideas de una categoría
import { AvisoChoque, Aviso, Boton, Recuperado, Tarjeta, VERDE, useFicha, useMovil } from "./ui";
const { useState } = React;

const dia = (f) => new Date(f).toLocaleDateString("es-ES", { day: "numeric", month: "long" });

export function QueInvestigar({ neg, datos, setDatos, aviso }) {
  const mv = useMovil();
  const ficha = useFicha("rmdm_borrador_investigar_" + neg.id, neg, n => ({ que_investigar: n.que_investigar || "" }), { alRecuperar: () => setEditar(true) });
  const { f, setF, borr } = ficha;
  const [editar, setEditar] = useState(false), [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [pidiendo, setPidiendo] = useState(false);
  const escrito = sinPedidos(neg.que_investigar);
  const mandar = async (d, txt) => {
    setOcupado(true); setError(""); ficha.sinChoque();
    let bien = false;
    try { const r = await api("negocio_investigar", { id: neg.id, ...d }); setDatos(x => ({ ...x, negocios: r.negocios })); aviso(txt); bien = true; }
    catch (e) { if (!ficha.esChoque(e)) setError(e.message); }
    setOcupado(false);
    return bien;
  };
  const guardar = async (forzar) => {
    if (!ficha.hay) { borr.limpiar(); setEditar(false); return; }
    if (await mandar(ficha.paraGuardar(forzar), "Guardado")) { borr.limpiar(); setEditar(false); }
  };
  const quien = neg.tanda_extra_por && (datos.equipo || []).find(u => u.id === neg.tanda_extra_por);
  return <Tarjeta pad={12}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
      <b style={{ fontSize: 14 }}>Qué investigar</b>
      {!editar && <Boton peque tipo="nada" onClick={() => setEditar(true)}>{escrito ? "Cambiar" : "Escribir"}</Boton>}</div>
    {editar ? <div style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: 8 }}>
      <Recuperado borr={borr} />
      <textarea aria-label="Qué investigar" value={f.que_investigar} onChange={e => setF(x => ({ ...x, que_investigar: e.target.value }))} rows={4} maxLength={1000} autoFocus
        placeholder="Coches de ocasión que se hacen virales, lo que hace la competencia en Jaén, ofertas 2x1…"
        style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, lineHeight: 1.45, width: "100%", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" }} />
      <AvisoChoque ficha={ficha} ocupado={ocupado} onMio={() => guardar(true)} />
      <div style={{ display: "flex", gap: 8 }}>
        <Boton peque tipo="amarillo" disabled={ocupado} onClick={() => guardar()} style={mv ? { flex: 1.6 } : undefined}>{ocupado ? "Guardando…" : "Guardar"}</Boton>
        <Boton peque disabled={ocupado} onClick={() => { borr.descartar(); setEditar(false); }} style={mv ? { flex: 1 } : undefined}>Cancelar</Boton></div>
    </div> : <div style={{ fontSize: 13.5, lineHeight: 1.5, marginTop: 4, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: escrito ? "var(--text)" : "var(--text-3)" }}>
      {escrito || "Escribe sobre qué quieres las ideas nuevas de este negocio. Queda apuntado para las tandas de los lunes y los jueves."}</div>}
    {/* (0.33.0, 23-12) Dani: «por si salen poca investiga ideas de y ya pongo yo el tipo que yo quiera» */}
    {!editar && <div style={{ display: "flex", flexDirection: "column", gap: 9, marginTop: 10 }}>
      {pedidosDe(neg).length > 0 && <Pedidos neg={neg} setDatos={setDatos} aviso={aviso} />}
      <div><Boton peque icono="mas" onClick={() => setPidiendo(true)} style={mv ? { width: "100%" } : undefined}>Investigar más ideas</Boton></div></div>}
    {pidiendo && <InvestigarMas negId={neg.id} datos={datos} setDatos={setDatos} aviso={aviso} onCerrar={() => setPidiendo(false)} />}
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginTop: 11, paddingTop: 11, borderTop: "1px solid var(--border)" }}>
      {neg.tanda_extra ? <>
        <div role="status" style={{ flex: "1 1 180px", fontSize: 13, lineHeight: 1.45, color: "var(--text-2)" }}><b style={{ color: VERDE }}>Pedida</b> el {dia(neg.tanda_extra)}{quien ? " por " + quien.nombre : ""}. Se quita sola cuando lleguen ideas nuevas.</div>
        <Boton peque tipo="nada" disabled={ocupado} onClick={() => mandar({ tanda_extra: false }, "Tanda extra quitada")}>Quitar</Boton></>
      : <>
        <div style={{ flex: "1 1 180px", fontSize: 13, lineHeight: 1.45, color: "var(--text-3)" }}>¿Te quedas sin ideas? Pídela y este negocio queda marcado como el primero para la siguiente tanda.</div>
        <Boton peque disabled={ocupado} onClick={() => mandar({ tanda_extra: true }, "Tanda extra pedida")} style={mv ? { flex: "1 1 100%" } : undefined}>Pedir tanda extra</Boton></>}
    </div>
    {error && <div style={{ marginTop: 9 }}><Aviso tipo="error">{error}</Aviso></div>}
  </Tarjeta>;
}
