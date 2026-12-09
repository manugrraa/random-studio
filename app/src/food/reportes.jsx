/* RandomFood (9-12-2026): reportes. Él: «un apartado en la parte de perfil en el que podamos añadir quejas, que sea
 * como un reporte… para reportar» (luego también en RandomFit y RandomCash).
 *  - Perfil › «Reportar un problema»: tipo (fallo, queja, idea u otro) y qué pasa. Debajo, los tuyos con su estado y la
 *    respuesta del administrador.
 *  - Admin › Reportes: todos, con quién lo mandó; se marcan «Visto» o «Resuelto» y se pueden contestar.
 * Servidor: reporte_crear, mis_reportes, admin_reportes, admin_reporte (rderandom-backend/api/food.js, tabla food_reportes). */
import React from "react";
import { api } from "./api";
import { Avatar, Nombre } from "./avatar";
import { Boton, Campo, Chip, Ic, ROJO, Seg, Vacio, Ventana, estiloInput, fechaCorta } from "./ui";
const { useState, useEffect } = React;

export const TIPOS_REPORTE = [
  { id: "error", nombre: "Algo falla" }, { id: "queja", nombre: "Queja" }, { id: "idea", nombre: "Idea" }, { id: "otro", nombre: "Otro" },
];
const ESTADOS = { abierto: { nombre: "Enviado", color: "#FBBF24" }, visto: { nombre: "Visto", color: "#60A5FA" }, resuelto: { nombre: "Resuelto", color: "#22C55E" } };
const nombreTipo = (t) => t === "contenido" ? "Denuncia" : (TIPOS_REPORTE.find(x => x.id === t) || TIPOS_REPORTE[3]).nombre;

function Estado({ e }) {
  const x = ESTADOS[e] || ESTADOS.abierto;
  return <span style={{ fontSize: 11, fontWeight: 900, padding: "3px 8px", borderRadius: 999, border: "1.5px solid " + x.color, color: x.color, whiteSpace: "nowrap", textTransform: "uppercase" }}>{x.nombre}</span>;
}

/** En el Perfil propio: el botón y la lista de lo que has mandado. */
export function MisReportes() {
  const [abierto, setAbierto] = useState(false), [lista, setLista] = useState(null);
  const cargar = () => api("mis_reportes").then(r => setLista(r.reportes || [])).catch(() => setLista([]));
  useEffect(() => { cargar(); }, []);
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <b style={{ fontSize: 15 }}>¿Algo no va bien?</b>
    <Boton icono="bandera" onClick={() => setAbierto(true)}>Reportar un problema</Boton>
    {lista && lista.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {lista.map(r => <div key={r.id} style={{ padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}><b style={{ fontSize: 13, flex: 1 }}>{nombreTipo(r.tipo)} · <span style={{ fontWeight: 500, color: "var(--text-3)" }}>{fechaCorta(r.creado)}</span></b><Estado e={r.estado} /></div>
        <div style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.texto}</div>
        {r.respuesta && <div style={{ fontSize: 13, lineHeight: 1.45, padding: "8px 10px", borderRadius: 10, background: "rgba(255,77,61,.08)", borderLeft: "3px solid " + ROJO, whiteSpace: "pre-wrap" }}><b>Respuesta:</b> {r.respuesta}</div>}
      </div>)}
    </div>}
    {abierto && <NuevoReporte onCerrar={() => setAbierto(false)} onHecho={() => { setAbierto(false); cargar(); }} />}
  </div>;
}

function NuevoReporte({ onCerrar, onHecho }) {
  const [tipo, setTipo] = useState("error"), [texto, setTexto] = useState(""), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const enviar = async () => {
    setOcupado(true); setError("");
    try { await api("reporte_crear", { tipo, texto: texto.trim() }); onHecho(); } catch (e) { setError(e.message); setOcupado(false); }
  };
  return <Ventana titulo="Reportar un problema" onCerrar={onCerrar} ancho={520}
    pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={ocupado || texto.trim().length < 3} onClick={enviar} style={{ flex: 2 }}>{ocupado ? "Enviando…" : "Enviar"}</Boton></>}>
    <Campo etiqueta="¿Qué es?">
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{TIPOS_REPORTE.map(t => <Chip key={t.id} on={tipo === t.id} onClick={() => setTipo(t.id)}>{t.nombre}</Chip>)}</div>
    </Campo>
    <Campo etiqueta={tipo === "error" ? "¿Qué ha pasado?" : tipo === "idea" ? "Cuéntanos la idea" : "Cuéntanoslo"}>
      <textarea value={texto} maxLength={2000} rows={5} onChange={e => setTexto(e.target.value)} style={{ ...estiloInput, resize: "vertical" }}
        placeholder={tipo === "error" ? "Qué estabas haciendo, qué esperabas y qué salió…" : "Escríbelo aquí…"} />
    </Campo>
    <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Lo ve el administrador. Cuando lo mire o lo arregle, lo verás aquí mismo, en tu perfil.</span>
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </Ventana>;
}

/* (4.72.0) Denunciar una publicación o un perfil. Él: «más vale prevenir que curar». Avisa a los administradores y, si
 * tres personas distintas denuncian la misma publicación, se oculta sola hasta que un administrador la revise. */
export const MOTIVOS_DENUNCIA = ["Desnudos o sexo", "Violencia o algo desagradable", "Odio o acoso", "Spam o engaño", "Se hace pasar por otra persona", "No es comida ni tiene que ver", "Otra cosa"];
export function Denunciar({ comida, reportado, nombre, onCerrar }) {
  const [motivo, setMotivo] = useState(""), [texto, setTexto] = useState(""), [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [hecho, setHecho] = useState(false);
  const enviar = async () => {
    setOcupado(true); setError("");
    const que = comida ? "Publicación «" + (comida.plato || "") + "»" : "Perfil de " + (nombre || reportado);
    try { await api("reporte_crear", { tipo: "contenido", texto: que + " · " + motivo + (texto.trim() ? " · " + texto.trim() : ""), comida_id: comida ? comida.id : null, reportado_id: comida ? comida.usuario_id : reportado }); setHecho(true); }
    catch (e) { setError(e.message); setOcupado(false); }
  };
  return <Ventana titulo={comida ? "Denunciar publicación" : "Denunciar perfil"} onCerrar={onCerrar} ancho={480}
    pie={hecho ? <Boton tipo="rojo" onClick={onCerrar} style={{ flex: 1 }}>Hecho</Boton>
      : <><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={ocupado || !motivo} onClick={enviar} style={{ flex: 2 }}>{ocupado ? "Enviando…" : "Denunciar"}</Boton></>}>
    {hecho ? <span style={{ fontSize: 14, lineHeight: 1.55, color: "var(--text-2)" }}>Gracias. Lo revisará un administrador. No se le dice a nadie que lo has denunciado. Si no quieres verle, también puedes bloquearle desde su perfil.</span> : <>
      <Campo etiqueta="¿Qué pasa?">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{MOTIVOS_DENUNCIA.map(m => <Chip key={m} on={motivo === m} onClick={() => setMotivo(m)}>{m}</Chip>)}</div>
      </Campo>
      <Campo etiqueta="Algo más (si quieres)">
        <textarea value={texto} maxLength={600} rows={3} onChange={e => setTexto(e.target.value)} style={{ ...estiloInput, resize: "vertical" }} />
      </Campo>
      <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Es anónimo para la otra persona. Si varias personas denuncian la misma publicación, se oculta hasta que un administrador la mire.</span>
      {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    </>}
  </Ventana>;
}

/** En Admin: todos los reportes. */
export function AdminReportes({ onCambio }) {
  const [d, setD] = useState(null), [filtro, setFiltro] = useState("abierto"), [error, setError] = useState("");
  const cargar = () => api("admin_reportes").then(setD).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, []);
  const cambiar = async (id, cambio) => { setError(""); try { await api("admin_reporte", { id, ...cambio }); await cargar(); onCambio && onCambio(); } catch (e) { setError(e.message); } };
  const lista = d ? d.reportes.filter(r => filtro === "todos" || (filtro === "abierto" ? r.estado !== "resuelto" : r.estado === filtro)) : [];
  return <>
    <Seg envolver opciones={[{ id: "abierto", nombre: "Por mirar" }, { id: "resuelto", nombre: "Resueltos" }, { id: "todos", nombre: "Todos" }]} valor={filtro} onCambio={setFiltro} />
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    {!d ? <Vacio icono="bandera" texto="Cargando…" /> : !lista.length && <Vacio icono="bandera" texto={filtro === "abierto" ? "Nada por mirar." : "Nada aquí."} />}
    {lista.map(r => <TarjetaReporte key={r.id} r={r} u={d.usuarios[r.usuario_id]} onCambiar={(c) => cambiar(r.id, c)} />)}
  </>;
}
function TarjetaReporte({ r, u, onCambiar }) {
  const [resp, setResp] = useState(r.respuesta || ""), [escribir, setEscribir] = useState(false);
  return <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <Avatar u={u} tam={34} />
      <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}><Nombre u={u} tam={14} /><span style={{ fontSize: 12, color: "var(--text-3)" }}>{nombreTipo(r.tipo)} · {fechaCorta(r.creado)}</span></div>
      <Estado e={r.estado} />
    </div>
    <div style={{ fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{r.texto}</div>
    {r.respuesta && !escribir && <div style={{ fontSize: 13, lineHeight: 1.45, padding: "8px 10px", borderRadius: 10, background: "rgba(255,77,61,.08)", borderLeft: "3px solid " + ROJO, whiteSpace: "pre-wrap" }}><b>Tu respuesta:</b> {r.respuesta}</div>}
    {escribir && <textarea autoFocus value={resp} maxLength={1000} rows={3} onChange={e => setResp(e.target.value)} placeholder="Lo que verá en su perfil…" style={{ ...estiloInput, resize: "vertical" }} />}
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {escribir
        ? <><Boton peque tipo="rojo" onClick={() => { onCambiar({ respuesta: resp }); setEscribir(false); }}>Guardar respuesta</Boton><Boton peque onClick={() => setEscribir(false)}>Cancelar</Boton></>
        : <Boton peque icono="responder" onClick={() => setEscribir(true)}>{r.respuesta ? "Cambiar respuesta" : "Responder"}</Boton>}
      {r.estado === "abierto" && <Boton peque onClick={() => onCambiar({ estado: "visto" })}>Visto</Boton>}
      {r.estado !== "resuelto" ? <Boton peque onClick={() => onCambiar({ estado: "resuelto" })}><Ic n="check" tam={15} />Resuelto</Boton>
        : <Boton peque onClick={() => onCambiar({ estado: "abierto" })}>Volver a abrir</Boton>}
    </div>
  </div>;
}
