/* (22-12-2026, 4.182.0) «REPORTAR UN PROBLEMA», LA MISMA PIEZA EN RANDOMFOOD, RANDOMFIT Y RANDOMCASH.
 * Se escribe el fallo o la idea y contesta Maggi en unos minutos (con el manual de esa app: src/mdm/studio_puente.js › vueltaApps). Si pregunta
 * algo, se le responde aquí mismo. Cada app pasa sus botones y su color para que se vea como el resto de su pantalla.
 *   api(accion, datos): reporte_crear { tipo, texto } · mis_reportes · reporte_responder { id, texto }
 *   ui: { Boton, Ventana, Campo, estiloInput } · principal: el «tipo» del botón fuerte de esa app */
import React from "react";
const { useState, useEffect, useRef, useCallback } = React;

export const TIPOS_REPORTE = [{ id: "error", nombre: "Algo falla" }, { id: "idea", nombre: "Una idea" }, { id: "queja", nombre: "Una queja" }, { id: "otro", nombre: "Otra cosa" }];
const nombreTipo = (t) => t === "contenido" ? "Denuncia" : (TIPOS_REPORTE.find(x => x.id === t) || TIPOS_REPORTE[3]).nombre;
const cuando = (iso) => { const d = new Date(iso), m = Math.round((Date.now() - d) / 60000); return m < 1 ? "ahora" : m < 60 ? "hace " + m + " min" : m < 1440 && d.getDate() === new Date().getDate() ? "hoy a las " + d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString("es-ES", { day: "numeric", month: "short" }); };
/** En qué punto está, dicho para quien lo mandó. */
export function puntoDe(r) {
  if (r.tipo === "contenido") return r.estado === "resuelto" ? ["Revisada", "#22C55E"] : ["En revisión", "#60A5FA"];
  if (r.maggi === "pregunta") return ["Te ha preguntado", "#FACC15"];
  if (r.maggi === "apuntado") return r.estado === "resuelto" ? ["Resuelto", "#22C55E"] : ["Apuntado", "#60A5FA"];
  if (r.maggi === "hecho" || r.estado === "resuelto") return ["Contestado", "#22C55E"];
  return ["Contestando…", "#A1A1AA"];
}
const esperando = (r) => r.tipo !== "contenido" && r.estado !== "resuelto" && (!r.maggi || r.maggi === "respondido");
const borrador = (k, v) => { try { if (v === undefined) return localStorage.getItem(k) || ""; v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} return ""; };

export function ReportarProblema({ api, ui, principal, color, app, aviso }) {
  const { Boton } = ui;
  const [lista, setLista] = useState(null), [error, setError] = useState(""), [nuevo, setNuevo] = useState(false), [abiertos, setAbiertos] = useState({});
  const estaAbierto = (r) => abiertos[r.id] ?? r.maggi === "pregunta";   // (si Maggi pregunta, se abre solo)
  const cargar = useCallback(() => api("mis_reportes", {}).then(r => { setLista(r.reportes || []); setError(""); }).catch(e => { setLista(l => l || []); setError(e.message || "No se ha podido leer"); }), [api]);
  useEffect(() => { cargar(); }, [cargar]);
  // mientras Maggi contesta, se mira cada 20 s; si no, solo al volver a la app
  const espera = (lista || []).some(esperando);
  useEffect(() => {
    const ver = () => { if (document.visibilityState === "visible") cargar(); };
    const t = espera ? setInterval(ver, 20000) : null;
    document.addEventListener("visibilitychange", ver);
    return () => { if (t) clearInterval(t); document.removeEventListener("visibilitychange", ver); };
  }, [espera, cargar]);
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>Cuéntanos qué falla o qué te gustaría. Te contesta Maggi, la IA de {app}, en unos minutos{aviso ? " " + aviso : ""}.</span>
    <Boton tipo={principal} onClick={() => setNuevo(true)} style={{ alignSelf: "flex-start", minHeight: 44 }}>Escribir un reporte</Boton>
    {error && <span role="status" style={{ fontSize: 12.5, color: "#F59E0B" }}>{error}. <button type="button" onClick={cargar} style={{ color, fontWeight: 700, background: "none", border: "none", padding: "8px 4px", cursor: "pointer", fontSize: 12.5, fontFamily: "inherit" }}>Reintentar</button></span>}
    {(lista || []).map(r => <Reporte key={r.id} r={r} api={api} ui={ui} principal={principal} color={color} abierto={estaAbierto(r)} onAbrir={() => setAbiertos(a => ({ ...a, [r.id]: !estaAbierto(r) }))}
      onCambio={(x) => setLista(l => l.map(y => y.id === x.id ? { ...y, ...x } : y))} />)}
    {nuevo && <Nuevo api={api} ui={ui} principal={principal} color={color} app={app} onCerrar={() => setNuevo(false)} onHecho={(id) => { setNuevo(false); if (id) setAbiertos(a => ({ ...a, [id]: true })); cargar(); }} />}
  </div>;
}

function Reporte({ r, api, ui, principal, color, abierto, onAbrir, onCambio }) {
  const { Boton, estiloInput } = ui, K = "rep_borrador_" + r.id;
  const [texto, setTexto0] = useState(() => borrador(K)), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const setTexto = (t) => { setTexto0(t); borrador(K, t || null); };
  const [n, c] = puntoDe(r), ms = r.mensajes && r.mensajes.length ? r.mensajes : r.respuesta ? [{ de: "maggi", texto: r.respuesta, fecha: r.cambiado }] : [];
  const mandar = async () => {
    setOcupado(true); setError("");
    try { const x = await api("reporte_responder", { id: r.id, texto: texto.trim() }); setTexto(""); onCambio(x.reporte); } catch (e) { setError(e.message || "No se ha podido enviar"); }
    setOcupado(false);
  };
  const globo = (m, i) => { const mia = m.de === "yo";
    return <div key={i} style={{ alignSelf: mia ? "flex-end" : "flex-start", maxWidth: "92%", padding: "9px 12px", borderRadius: 14, borderBottomRightRadius: mia ? 4 : 14, borderBottomLeftRadius: mia ? 14 : 4, background: mia ? "var(--card-2)" : "transparent", border: "1px solid " + (mia ? "var(--border)" : color + "55"), fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
      {!mia && <div style={{ fontSize: 11.5, fontWeight: 800, color, marginBottom: 2 }}>{m.de === "maggi" ? "Maggi" : "Respuesta"}</div>}{m.texto}</div>; };
  return <div style={{ borderRadius: 14, background: "var(--card)", border: "1px solid " + (r.maggi === "pregunta" ? "rgba(250,204,21,.5)" : "var(--border)"), overflow: "hidden" }}>
    <button type="button" onClick={onAbrir} aria-expanded={abierto} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, minHeight: 48, padding: "10px 12px", textAlign: "left", background: "none", border: "none", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
      <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 14, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.texto}</span>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>{nombreTipo(r.tipo)} · {cuando(r.creado)}</span></span>
      <span style={{ flex: "none", fontSize: 11.5, fontWeight: 800, color: c, border: "1px solid " + c + "66", borderRadius: 999, padding: "3px 9px" }}>{n}</span></button>
    {abierto && <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "2px 12px 12px" }}>
      {globo({ de: "yo", texto: r.texto }, "p")}{ms.map(globo)}
      {esperando(r) && <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Maggi lo está leyendo. Puedes cerrar: la respuesta se queda aquí.</span>}
      {r.tipo !== "contenido" && ms.length > 0 && <>
        <textarea value={texto} maxLength={2000} rows={2} onChange={e => setTexto(e.target.value)} onKeyDown={e => e.stopPropagation()} aria-label="Tu respuesta" placeholder={r.maggi === "pregunta" ? "Contéstale aquí…" : "¿Algo más? Escríbelo aquí…"} style={{ ...estiloInput, fontSize: 16, width: "100%", boxSizing: "border-box", resize: "vertical" }} />
        {(texto.trim() || error) && <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}><Boton tipo={principal} disabled={ocupado || !texto.trim()} onClick={mandar} style={{ minHeight: 44 }}>{ocupado ? "Enviando…" : "Enviar"}</Boton>{error && <span style={{ fontSize: 13, color: "#F87171" }}>{error}</span>}</div>}</>}
    </div>}
  </div>;
}

function Nuevo({ api, ui, principal, color, app, onCerrar, onHecho }) {
  const { Boton, Ventana, Campo, estiloInput } = ui, K = "rep_borrador_" + app;
  const [tipo, setTipo] = useState("error"), [texto, setTexto0] = useState(() => borrador(K)), [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), ya = useRef(false);
  const setTexto = (t) => { setTexto0(t); borrador(K, t || null); };   // (lo escrito no se pierde si se cierra o falla la red)
  const enviar = async () => {
    if (ya.current) return; ya.current = true; setOcupado(true); setError("");
    try { const r = await api("reporte_crear", { tipo, texto: texto.trim() }); borrador(K, null); onHecho(r.id); } catch (e) { setError(e.message || "No se ha podido enviar"); setOcupado(false); ya.current = false; }
  };
  return <Ventana titulo="Escribir un reporte" onCerrar={onCerrar} ancho={520} cierraFuera={false}>
    <Campo etiqueta="¿Qué es?"><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{TIPOS_REPORTE.map(t =>
      <button key={t.id} type="button" aria-pressed={tipo === t.id} onClick={() => setTipo(t.id)} style={{ minHeight: 44, padding: "0 14px", borderRadius: 999, fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
        background: tipo === t.id ? color + "22" : "transparent", color: tipo === t.id ? color : "var(--text-2)", border: "1px solid " + (tipo === t.id ? color + "88" : "var(--border)") }}>{t.nombre}</button>)}</div></Campo>
    <Campo etiqueta={tipo === "error" ? "¿Qué ha pasado?" : "Cuéntanoslo"}>
      <textarea value={texto} maxLength={2000} rows={5} onChange={e => setTexto(e.target.value)} onKeyDown={e => e.stopPropagation()} style={{ ...estiloInput, fontSize: 16, width: "100%", boxSizing: "border-box", resize: "vertical" }}
        placeholder={tipo === "error" ? "Qué estabas haciendo, qué esperabas y qué salió…" : "Escríbelo como te salga…"} /></Campo>
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    <div style={{ display: "flex", gap: 8 }}><Boton onClick={onCerrar} style={{ flex: 1, minHeight: 46 }}>Cancelar</Boton><Boton tipo={principal} disabled={ocupado || texto.trim().length < 3} onClick={enviar} style={{ flex: 2, minHeight: 46 }}>{ocupado ? "Enviando…" : "Enviar"}</Boton></div>
  </Ventana>;
}
