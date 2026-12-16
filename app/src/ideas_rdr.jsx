/* (15-12-2026, 4.120.0) IDEAS DE RDeRandom. Él: «un gestor de ideas para RDeRandom… que yo pueda aceptar las ideas,
 * editarlas, añadir las mías y meterlas en el calendario», y que sea el mismo en RandomStudio y en MDM Studio.
 * Las ideas viven en MDM Studio (nicho «rivals»; las de Claude llegan los lunes y jueves como «propuesta»). Aquí se leen y
 * se cambian con las acciones studio_ideas / studio_idea_guardar / studio_idea_borrar (api/mdm.js, MDM 0.9), con la firma
 * de este equipo y la sesión de Google de MDM. «Al calendario» crea el vídeo en el calendario de este perfil y apunta en
 * la idea qué vídeo es y para qué día (studio_video, studio_fecha). */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import * as N from "./manu/nube";
// (MDM Studio 0.12, 16-12) el guion por personajes de cada idea: se escribe solo al aceptarla o al añadirla (en el servidor,
// después de responder); aquí se ve, se edita y se puede rehacer. Él: «un guion base que me guíe» (él solo, a cámara).
import { GuionEscribiendose, Libreto, LibretoEditor, libretoListo, libretoParaGuardar, libretoReciente, libretoTexto, libretoVacio } from "./mdm/guion";

const NEGOCIO = "rderandom";
const FILTROS = [["propuesta", "Por revisar"], ["aprobada", "Aceptadas"], ["calendario", "En el calendario"], ["descartada", "Descartadas"]];
const hoyISO = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
const caja = { border: "1px solid var(--border)", borderRadius: 14, background: "var(--card-2)", padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8 };
const entrada = { width: "100%", boxSizing: "border-box", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 9, padding: "8px 10px", color: "var(--text)", fontSize: 14, fontFamily: "inherit" };
const boton = (oro, peligro) => ({ padding: "7px 12px", borderRadius: 9, fontSize: 13, fontWeight: 700, cursor: "pointer",
  border: "1px solid " + (oro ? "var(--gold)" : "var(--border)"), background: oro ? "var(--gold)" : "transparent",
  color: oro ? "#1a1405" : peligro ? "#F87171" : "var(--text)" });

function Editar({ idea, onCerrar, onGuardar }) {
  const [x, setX] = useState({ titulo: idea.titulo || "", gancho: idea.gancho || "", guion: idea.guion || "", formato: idea.formato || "", notas: idea.notas || "" });
  const [lib, setLib] = useState(null);   // el guion por personajes que se está editando (null = sin tocar)
  const [guardando, setGuardando] = useState(false), [error, setError] = useState("");
  const guardar = async (extra = {}) => {
    if (x.titulo.trim().length < 2) { setError("Ponle un título"); return; }
    setGuardando(true); setError("");
    try { await onGuardar({ ...x, ...(lib && !extra.rehacer_guion ? { libreto: libretoParaGuardar(lib) } : {}), ...extra }); onCerrar(); } catch (e) { setError(e.message); setGuardando(false); }
  };
  const campo = (k, n, area) => <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, color: "var(--text-3)", fontWeight: 600 }}>{n}
    {area ? <textarea rows={area} value={x[k]} onChange={e => setX({ ...x, [k]: e.target.value })} style={{ ...entrada, resize: "vertical" }} />
      : <input value={x[k]} onChange={e => setX({ ...x, [k]: e.target.value })} style={entrada} />}</label>;
  return <div onClick={onCerrar} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", zIndex: 200, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
    <div onClick={e => e.stopPropagation()} style={{ ...caja, background: "var(--card)", width: "min(560px, 100%)", maxHeight: "90vh", overflowY: "auto", borderRadius: "16px 16px 0 0", padding: 16, gap: 10 }}>
      <b style={{ fontSize: 16 }}>{idea.id ? "Editar idea" : "Idea nueva"}</b>
      {campo("titulo", "Título")}
      {campo("gancho", "Gancho (lo primero que se ve o se dice)")}
      {campo("formato", "Formato (Short, vídeo largo…)")}
      {idea.id && <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12.5, color: "var(--text-3)", fontWeight: 600 }}>Guion por personajes
        {lib ? <LibretoEditor valor={lib} onCambio={setLib} />
          : libretoListo(idea.libreto) ? <Libreto libreto={idea.libreto} /> : <GuionEscribiendose libreto={idea.libreto} />}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {!lib && <button onClick={() => setLib(libretoListo(idea.libreto) ? idea.libreto : libretoVacio())} style={boton(false)}>{libretoListo(idea.libreto) ? "Editar el guion" : "Escribirlo a mano"}</button>}
          {lib && <button onClick={() => setLib(null)} style={boton(false)}>Deshacer los cambios</button>}
          <button disabled={guardando} onClick={() => { if (!lib || window.confirm("Vas a perder lo que has cambiado en el guion. ¿Rehacerlo con IA?")) guardar({ rehacer_guion: true }); }} style={boton(false)}>{libretoListo(idea.libreto) ? "Rehacer con IA" : "Escribirlo con IA"}</button>
        </div></div>}
      {campo("guion", idea.id ? "Puntos o guion en texto (de aquí sale el de personajes)" : "Guion o puntos (al guardarla se escribe sola la versión por personajes)", Math.min(18, Math.max(4, String(x.guion || "").split("\n").length + 2 + Math.floor(String(x.guion || "").length / 90))))}
      {campo("notas", "Notas", 2)}
      {error && <span style={{ color: "#F87171", fontSize: 13 }}>{error}</span>}
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button onClick={onCerrar} style={boton(false)}>Cancelar</button>
        <button onClick={() => guardar()} disabled={guardando} style={boton(true)}>{guardando ? "Guardando…" : "Guardar"}</button>
      </div>
    </div>
  </div>;
}

export default function IdeasRdr({ toast, alCalendario }) {
  const [ideas, setIdeas] = useState(null), [error, setError] = useState(""), [cargando, setCargando] = useState(false);
  const [filtro, setFiltro] = useState("propuesta"), [editando, setEditando] = useState(null), [fechando, setFechando] = useState(null), [abiertas, setAbiertas] = useState([]), [textos, setTextos] = useState([]);
  const cargar = useCallback(async () => {
    setCargando(true); setError("");
    try { const d = await N.leerIdeasMdm(NEGOCIO); setIdeas(d.ideas || []); }
    catch (e) { setError(e.message); setIdeas(i => i || []); }
    setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const escribiendo = (ideas || []).some(i => libretoReciente(i.libreto));
  useEffect(() => { if (!escribiendo) return; const t = setInterval(() => { N.leerIdeasMdm(NEGOCIO).then(d => setIdeas(d.ideas || [])).catch(() => {}); }, 6000); return () => clearInterval(t); }, [escribiendo]);
  const ponerUna = (i) => setIdeas(xs => { const ys = (xs || []).filter(y => y.id !== i.id); return [i, ...ys]; });
  const guardar = async (base, campos) => {
    const r = await N.guardarIdeaMdm({ ...(base.id ? { id: base.id } : { negocio: NEGOCIO }), ...campos });
    ponerUna({ ...base, ...campos, ...(r || {}) });
    return r;
  };
  const enCal = (i) => !!i.studio_video;
  const lista = useMemo(() => (ideas || []).filter(i => filtro === "calendario" ? enCal(i) : (i.estado || "aprobada") === filtro && !enCal(i)), [ideas, filtro]);
  const cuenta = (f) => (ideas || []).filter(i => f === "calendario" ? enCal(i) : (i.estado || "aprobada") === f && !enCal(i)).length;
  const aceptar = async (i) => { try { await guardar(i, { estado: "aprobada" }); toast("Aceptada: «" + i.titulo + "»"); } catch (e) { toast(e.message); } };
  const descartar = async (i) => { try { await guardar(i, { estado: "descartada" }); toast("Descartada"); } catch (e) { toast(e.message); } };
  const borrar = async (i) => {
    if (!window.confirm("¿Borrar la idea «" + i.titulo + "»? No se puede deshacer.")) return;
    try { await N.borrarIdeaMdm(i.id); setIdeas(xs => xs.filter(y => y.id !== i.id)); toast("Idea borrada"); } catch (e) { toast(e.message); }
  };
  const pasar = async () => {
    const { idea, fecha } = fechando;
    try {
      const v = alCalendario({ title: idea.titulo, date: fecha, notes: [idea.gancho && "Gancho: " + idea.gancho, libretoTexto(idea.libreto) || idea.guion, idea.notas].filter(Boolean).join("\n\n") });
      await guardar(idea, { estado: "aprobada", studio_video: v.id, studio_fecha: fecha });
      setFechando(null); toast("«" + idea.titulo + "» al calendario el " + fecha.split("-").reverse().join("/"));
    } catch (e) { toast(e.message); }
  };

  return <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 860 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 200 }}>
        <b style={{ fontSize: 17 }}>Ideas de RDeRandom</b>
        <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Las mismas que en MDM Studio. Claude deja 10 de RIVALS cada lunes y jueves en «Por revisar».</div>
      </div>
      <button onClick={cargar} disabled={cargando} style={boton(false)} title="Actualizar">{cargando ? "…" : "↻"}</button>
      <button onClick={() => setEditando({})} style={boton(true)}>+ Idea</button>
    </div>
    <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
      {FILTROS.map(([k, n]) => <button key={k} onClick={() => setFiltro(k)} style={{ ...boton(false), flex: "none", borderRadius: 99, fontSize: 12.5,
        background: filtro === k ? "rgba(212,175,55,.16)" : "transparent", borderColor: filtro === k ? "var(--gold)" : "var(--border)" }}>{n} {ideas ? "(" + cuenta(k) + ")" : ""}</button>)}
    </div>
    {error && <div style={{ ...caja, borderColor: "#7c5a12", color: "#F59E0B", fontSize: 13 }}>{error}{/sesión de Google/i.test(error) ? ". Entra una vez en MDM Studio desde este equipo para que el Studio pueda leer sus ideas." : ""}</div>}
    {ideas === null && <span style={{ color: "var(--text-3)", fontSize: 13 }}>Cargando ideas…</span>}
    {ideas && !lista.length && <span style={{ color: "var(--text-3)", fontSize: 13.5 }}>{filtro === "propuesta" ? "No hay ideas por revisar." : "Nada aquí."}</span>}
    {lista.map(i => <div key={i.id} style={caja}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700 }}>{i.titulo}</div>
          {i.gancho && <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 2 }}>{i.gancho}</div>}
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 4 }}>
            {[i.formato, i.origen === "claude" ? "de Claude" : i.origen === "manual" || i.origen === "manu" ? "tuya" : i.origen, enCal(i) && i.studio_fecha ? "en el calendario el " + i.studio_fecha.split("-").reverse().join("/") : ""].filter(Boolean).join(" · ")}
          </div>
        </div>
      </div>
      {libretoListo(i.libreto) && <Libreto libreto={i.libreto} max={abiertas.includes(i.id) ? 0 : 4} tam={13} />}
      {i.guion && (!libretoListo(i.libreto) || textos.includes(i.id)) && <div style={{ fontSize: 13, color: "var(--text-2)", whiteSpace: "pre-wrap", lineHeight: 1.5, borderLeft: "2px solid var(--border)", paddingLeft: 10 }}>
        {textos.includes(i.id) || i.guion.length <= 260 ? i.guion : i.guion.slice(0, 260).replace(/\s+\S*$/, "") + "…"}</div>}
      {i.guion && (libretoListo(i.libreto) || i.guion.length > 260) && <div><button onClick={() => setTextos(a => a.includes(i.id) ? a.filter(y => y !== i.id) : [...a, i.id])} style={{ ...boton(false), padding: "4px 10px", fontSize: 12 }}>
        {textos.includes(i.id) ? (libretoListo(i.libreto) ? "Ocultar los puntos" : "Ver menos") : (libretoListo(i.libreto) ? "Ver los puntos en texto" : "Ver guion")}</button></div>}
      <GuionEscribiendose libreto={i.libreto} />
      {libretoListo(i.libreto) && i.libreto.partes.length > 4 && <div><button onClick={() => setAbiertas(a => a.includes(i.id) ? a.filter(y => y !== i.id) : [...a, i.id])} style={{ ...boton(false), padding: "4px 10px", fontSize: 12 }}>{abiertas.includes(i.id) ? "Ver menos" : "Ver el guion entero"}</button></div>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {(i.estado === "propuesta") && <button onClick={() => aceptar(i)} style={boton(true)}>Aceptar</button>}
        {!enCal(i) && i.estado !== "descartada" && <button onClick={() => setFechando({ idea: i, fecha: hoyISO() })} style={boton(i.estado !== "propuesta")}>Al calendario</button>}
        <button onClick={() => setEditando(i)} style={boton(false)}>Editar</button>
        {i.estado === "propuesta" && <button onClick={() => descartar(i)} style={boton(false)}>Descartar</button>}
        {i.estado === "descartada" && <button onClick={() => aceptar(i)} style={boton(false)}>Recuperar</button>}
        <span style={{ flex: 1 }} />
        <button onClick={() => borrar(i)} style={boton(false, true)} title="Borrar la idea">Borrar</button>
      </div>
      {fechando && fechando.idea.id === i.id && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ fontSize: 13, color: "var(--text-2)" }}>¿Qué día?</span>
        <input type="date" value={fechando.fecha} onChange={e => setFechando({ ...fechando, fecha: e.target.value })} style={{ ...entrada, width: "auto" }} />
        <button onClick={pasar} disabled={!fechando.fecha} style={boton(true)}>Meter</button>
        <button onClick={() => setFechando(null)} style={boton(false)}>Cancelar</button>
      </div>}
    </div>)}
    {editando && <Editar idea={editando} onCerrar={() => setEditando(null)} onGuardar={async (campos) => {
      await guardar(editando, editando.id ? campos : { ...campos, estado: "aprobada" });
      toast(editando.id ? "Idea guardada" : "Idea añadida");
    }} />}
  </div>;
}
