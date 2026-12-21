/* MDM Studio 0.7 (10-12-2026): REPORTES y TAREAS del equipo.
 *  - Reportes: lo que alguien cuenta tras grabar, una reunión o una visita. Escrito, dictado (el dictado lo hace el
 *    propio móvil, sin servidor) o grabado en audio. El audio va a R2 y el servidor lo transcribe con Whisper; si es
 *    largo, además lo resume en puntos con las tareas que salen.
 *  - Tareas: la checklist del equipo, para alguien o para todos, con negocio y fecha si hace falta. En Inicio salen
 *    las tuyas pendientes. */
import React from "react";
import { api, retranscribir, subirAudio, urlAudio, comprimirFoto, subirFoto, borrarFoto, urlFoto } from "./api";
import { useBorradorDe, Recuperado, veNegocio, useAlVolver, ErrorCarga, ENLACE_TXT, AMARILLO, Aviso, Boton, Campo, Entrada, Grupo, Ic, Inicial, Interruptor, ROJO, Selector, Tarjeta, Titulo, VERDE, Ventana, hace } from "./ui";
import { Chip, Pestanas, fechaCorta, iso } from "./contenido";

const { useState, useEffect, useCallback, useRef } = React;
const tarea = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, width: "100%", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" };
const guardadoLS = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const guardaLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const mmss = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const nombreDe = (datos, id) => (datos.equipo.find(u => u.id === id) || {}).nombre || "Alguien";

/* ------------------------------------------------------------------ tareas */
export function useTareas() {
  const [lista, setLista] = useState(null), [error, setError] = useState("");
  const cargar = useCallback(() => api("tareas").then(r => { setLista(r.tareas); setError(""); }).catch(e => setError(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);
  useAlVolver(cargar);
  const pon = (t) => setLista(x => (x || []).some(y => y.id === t.id) ? x.map(y => y.id === t.id ? t : y) : [...(x || []), t]);
  const quita = (id) => setLista(x => (x || []).filter(y => y.id !== id));
  return { lista, error, cargar, pon, quita };
}
const esMia = (t, yo) => !t.para.length || t.para.includes(yo.id);
const vencida = (t) => t.fecha && !t.hecha && t.fecha < iso(new Date());
const ordenTareas = (a, b) => (a.hecha - b.hecha) || (a.fecha || "9999").localeCompare(b.fecha || "9999") || a.creado.localeCompare(b.creado);

function FilaTarea({ t, datos, yo, onAbrir, onMarcar }) {
  const n = t.negocio && datos.negocios.find(x => x.id === t.negocio);
  const meta = [t.para.length ? t.para.map(id => id === yo.id ? "Tú" : nombreDe(datos, id)).join(", ") : "Todos", n ? n.nombre : null,
    t.fecha ? (vencida(t) ? "venció el " : "") + fechaCorta(t.fecha) : null, t.hecha && t.hecha_por ? "hecha por " + (t.hecha_por === yo.id ? "ti" : nombreDe(datos, t.hecha_por)) : null].filter(Boolean).join(" · ");
  return <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 11px", borderRadius: 11, background: "rgba(255,255,255,.03)", border: "1px solid var(--border)", opacity: t.hecha ? .6 : 1 }}>
    <button aria-label={t.hecha ? "Marcar como pendiente" : "Marcar como hecha"} onClick={() => onMarcar(t)}
      style={{ width: 40, height: 40, margin: -7, flexShrink: 0, background: "none", border: "none", display: "grid", placeItems: "center", cursor: "pointer", padding: 0 }}>
      <span style={{ width: 26, height: 26, boxSizing: "border-box", borderRadius: "50%", border: "2px solid " + (t.hecha ? VERDE : "var(--text-3)"), background: t.hecha ? VERDE : "transparent", display: "grid", placeItems: "center" }}>
      {t.hecha && <Ic n="check" tam={15} color="#06120a" grueso={3} />}</span></button>
    <button onClick={() => onAbrir(t)} style={{ flex: 1, minWidth: 0, textAlign: "left", background: "none", border: "none", padding: 0, color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
      <div style={{ fontWeight: 700, fontSize: 14.5, textDecoration: t.hecha ? "line-through" : "none", lineHeight: 1.3 }}>{t.titulo}</div>
      <div style={{ fontSize: 12, color: vencida(t) ? ROJO : "var(--text-3)", marginTop: 2 }}>{meta}</div></button>
  </div>;
}

function marcarCon(tareas, aviso) {
  return async (t) => {
    const antes = t; tareas.pon({ ...t, hecha: !t.hecha });
    try { const r = await api("tarea_guardar", { id: t.id, hecha: !t.hecha }); tareas.pon(r.tarea); }
    catch (e) { tareas.pon(antes); aviso(e.message); }
  };
}

export function Tareas({ datos, yo, admin, aviso, vista, tareas }) {
  const [filtro, setFiltro] = useState(() => guardadoLS("rmdm_tareas_filtro", "mias"));
  const [nueva, setNueva] = useState(""), [para, setPara] = useState([]), [abierta, setAbierta] = useState(null), [ocupado, setOcupado] = useState(false);
  const ponFiltro = (f) => { setFiltro(f); guardaLS("rmdm_tareas_filtro", f); };
  if (!tareas.lista) return <ErrorCarga error={tareas.error} onReintentar={tareas.cargar} />;
  const deVista = tareas.lista.filter(t => vista === "general" || vista === "mio" ? true : t.negocio === vista);
  const lista = deVista.filter(t => filtro === "hechas" ? t.hecha : !t.hecha && (filtro === "todas" || esMia(t, yo))).sort(ordenTareas);
  const anadir = async () => {
    if (nueva.trim().length < 2) return;
    setOcupado(true);
    try { const r = await api("tarea_guardar", { titulo: nueva.trim(), para, negocio: vista !== "general" && vista !== "mio" ? vista : null }); tareas.pon(r.tarea); setNueva(""); }
    catch (e) { aviso(e.message); } finally { setOcupado(false); }
  };
  const marcar = marcarCon(tareas, aviso);
  const t = abierta && tareas.lista.find(x => x.id === abierta);
  return <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 760 }}>
    <Titulo>Tareas</Titulo>
    <Tarjeta pad={12}>
      <div style={{ display: "flex", gap: 8 }}>
        <Entrada value={nueva} onChange={e => setNueva(e.target.value)} onKeyDown={e => { if (e.key === "Enter") anadir(); }} placeholder="Apunta una tarea" style={{ flex: 1, padding: "9px 11px", fontSize: 16 }} />
        <Boton tipo="amarillo" icono="mas" disabled={ocupado || nueva.trim().length < 2} onClick={anadir}>Añadir</Boton></div>
      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", marginTop: 9, alignItems: "center" }}>
        <span style={{ fontSize: 12, color: "var(--text-3)", marginRight: 2 }}>Para</span>
        <Chip on={!para.length} onClick={() => setPara([])}>Todos</Chip>
        {datos.equipo.filter(u => u.estado === "activo" && veNegocio(u, vista !== "general" && vista !== "mio" && datos.negocios.find(n => n.id === vista))).map(u => <Chip key={u.id} on={para.includes(u.id)} onClick={() => setPara(p => p.includes(u.id) ? p.filter(x => x !== u.id) : [...p, u.id])}>{u.id === yo.id ? "Yo" : u.nombre}</Chip>)}
      </div>
    </Tarjeta>
    <Pestanas valor={filtro} onCambio={ponFiltro} ops={[["mias", "Mías"], ["todas", "Todas"], ["hechas", "Hechas"]]} />
    {!lista.length && <Tarjeta><div style={{ color: "var(--text-3)", fontSize: 14 }}>{filtro === "hechas" ? "Nada hecho en los últimos 30 días." : "No hay tareas pendientes."}</div></Tarjeta>}
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {lista.map(x => <FilaTarea key={x.id} t={x} datos={datos} yo={yo} onAbrir={() => setAbierta(x.id)} onMarcar={marcar} />)}</div>
    {t && <FichaTarea t={t} datos={datos} yo={yo} admin={admin} aviso={aviso} tareas={tareas} onCerrar={() => setAbierta(null)} />}
  </div>;
}

function FichaTarea({ t, datos, yo, admin, aviso, tareas, onCerrar }) {
  const [f, setF] = useState({ titulo: t.titulo, notas: t.notas || "", para: t.para || [], negocio: t.negocio || "", fecha: t.fecha || "" });
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const borr = useBorradorDe("rmdm_borrador_tarea_" + t.id, f, setF);   // (0.8.10)
  const guardar = async () => {
    setOcupado(true); setError("");
    try { const r = await api("tarea_guardar", { id: t.id, ...f, negocio: f.negocio || null, fecha: f.fecha || null }); borr.limpiar(); tareas.pon(r.tarea); onCerrar(); }
    catch (e) { setError(e.message); } finally { setOcupado(false); }
  };
  const borrar = async () => {
    if (!confirm("¿Borrar esta tarea?")) return;
    try { await api("tarea_borrar", { id: t.id }); tareas.quita(t.id); onCerrar(); } catch (e) { setError(e.message); }
  };
  return <Ventana titulo="Tarea" onCerrar={onCerrar} ancho={520}
    pie={<Boton tipo="amarillo" disabled={ocupado || f.titulo.trim().length < 2} onClick={guardar} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Guardar"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <Campo etiqueta="Qué hay que hacer"><Entrada value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} /></Campo>
      <Grupo etiqueta="Para">
        <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
          <Chip on={!f.para.length} onClick={() => setF({ ...f, para: [] })}>Todos</Chip>
          {datos.equipo.filter(u => u.estado === "activo" && (veNegocio(u, f.negocio && datos.negocios.find(n => n.id === f.negocio)) || f.para.includes(u.id))).map(u => <Chip key={u.id} on={f.para.includes(u.id)} onClick={() => setF({ ...f, para: f.para.includes(u.id) ? f.para.filter(x => x !== u.id) : [...f.para, u.id] })}>{u.id === yo.id ? "Yo" : u.nombre}</Chip>)}</div>
      </Grupo>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 10 }}>
        <Campo etiqueta="Negocio"><Selector value={f.negocio} onChange={e => setF({ ...f, negocio: e.target.value })}><option value="">Ninguno</option>{datos.negocios.map(n => <option key={n.id} value={n.id}>{n.nombre}</option>)}</Selector></Campo>
        <Campo etiqueta="Para cuándo"><Entrada type="date" value={f.fecha} onChange={e => setF({ ...f, fecha: e.target.value })} /></Campo>
      </div>
      <Campo etiqueta="Notas"><textarea rows={3} value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })} style={tarea} /></Campo>
      <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>La apuntó {t.creado_por === yo.id ? "tú" : nombreDe(datos, t.creado_por)} {hace(t.creado)}.</div>
      {(admin || t.creado_por === yo.id) && <div><Boton peque tipo="peligro" icono="basura" onClick={borrar}>Borrar tarea</Boton></div>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}

/** En Inicio: tus tareas pendientes (las de todos y las tuyas), las 5 primeras. */
export function TareasInicio({ datos, yo, aviso, tareas, setSec }) {
  if (!tareas.lista) return null;
  const mias = tareas.lista.filter(t => !t.hecha && esMia(t, yo)).sort(ordenTareas);
  const marcar = marcarCon(tareas, aviso);
  return <Tarjeta>
    <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
      <div style={{ fontWeight: 800, fontSize: 15.5 }}>Tus tareas{mias.length ? " · " + mias.length : ""}</div>
      <button onClick={() => setSec("tareas")} style={ENLACE_TXT}>{mias.length ? "Ver todas" : "Apuntar una"}</button></div>
    {!mias.length ? <div style={{ color: "var(--text-3)", fontSize: 13.5 }}>No tienes nada pendiente.</div> :
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {mias.slice(0, 5).map(t => <FilaTarea key={t.id} t={t} datos={datos} yo={yo} onAbrir={() => setSec("tareas")} onMarcar={marcar} />)}</div>}
  </Tarjeta>;
}

/* ------------------------------------------------------------------ reportes */
export function useReportes() {
  const [lista, setLista] = useState(null), [error, setError] = useState("");
  const cargar = useCallback(() => api("reportes").then(r => { setLista(r.reportes); setError(""); }).catch(e => setError(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);
  useAlVolver(cargar);
  const pon = (r) => setLista(x => (x || []).some(y => y.id === r.id) ? x.map(y => y.id === r.id ? r : y) : [r, ...(x || [])]);
  const quita = (id) => setLista(x => (x || []).filter(y => y.id !== id));
  return { lista, error, cargar, pon, quita };
}

const SR = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
const AUDIO_MAX_SEG = 40 * 60;

/** Dictar: el propio navegador pasa la voz a texto (Chrome, Android, iPhone). No hay en el Studio de escritorio. */
function useDictado(onTexto) {
  const [on, setOn] = useState(false), [parcial, setParcial] = useState("");
  const rec = useRef(null);
  const parar = () => { try { rec.current && rec.current.stop(); } catch (e) {} };
  const empezar = () => {
    if (!SR || on) return;
    const r = new SR(); rec.current = r;
    r.lang = "es-ES"; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => { let fin = "", par = "";
      for (let i = e.resultIndex; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript) : (par += e.results[i][0].transcript));
      if (fin) onTexto(fin.trim()); setParcial(par); };
    r.onend = () => { setOn(false); setParcial(""); };
    r.onerror = () => { setOn(false); setParcial(""); };
    try { r.start(); setOn(true); } catch (e) {}
  };
  useEffect(() => () => parar(), []);
  return { puede: !!SR, on, parcial, empezar, parar };
}

/** Grabar un audio con el micrófono (webm/opus en Android y PC; mp4/aac en el iPhone), a 32 kbps. */
function useGrabadora() {
  const [estado, setEstado] = useState("nada"), [seg, setSeg] = useState(0), [blob, setBlob] = useState(null), [url, setUrl] = useState(null), [error, setError] = useState("");
  const rec = useRef(null), t0 = useRef(0), reloj = useRef(null);
  const puede = typeof window !== "undefined" && !!(navigator.mediaDevices && window.MediaRecorder);
  const empezar = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const tipo = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)) || "";
      const r = new MediaRecorder(stream, { ...(tipo ? { mimeType: tipo } : {}), audioBitsPerSecond: 32000 });
      const trozos = [];
      r.ondataavailable = (e) => { if (e.data && e.data.size) trozos.push(e.data); };
      r.onstop = () => { stream.getTracks().forEach(x => x.stop()); clearInterval(reloj.current);
        const b = new Blob(trozos, { type: (r.mimeType || tipo || "audio/webm").split(";")[0] }); setBlob(b); setUrl(URL.createObjectURL(b)); setEstado("hecho"); };
      rec.current = r; r.start(1000); t0.current = Date.now(); setSeg(0); setEstado("grabando");
      reloj.current = setInterval(() => { const s = (Date.now() - t0.current) / 1000; setSeg(s); if (s >= AUDIO_MAX_SEG) parar(); }, 500);
    } catch (e) { setError(e && e.name === "NotAllowedError" ? "Sin permiso para el micrófono: actívalo en los ajustes del navegador" : "No se pudo usar el micrófono"); }
  };
  const parar = () => { try { if (rec.current && rec.current.state !== "inactive") rec.current.stop(); } catch (e) {} };
  const quitar = () => { if (url) URL.revokeObjectURL(url); setBlob(null); setUrl(null); setSeg(0); setEstado("nada"); };
  useEffect(() => () => { clearInterval(reloj.current); parar(); }, []);
  return { puede, estado, seg, blob, url, error, empezar, parar, quitar };
}

/* (0.17.0, 21-12) «PARA MAGGI»: Manu: «¿dónde puede Dani mandar todos los reportes para que los añadas tú? También vamos a
 * habilitarle que pueda subir fotos». Un reporte marcado «Para Maggi» es un cambio o un fallo de la app que hace Claude:
 * Manu le dice «mira los reportes» y Claude los lee de la base de datos. Al acabar, Claude pone `maggi` (visto · hecho) y
 * una nota con lo que hizo, que se ve aquí. Las fotos (capturas de pantalla, fotos del sitio) van a R2. */
const MAGGI = "#A78BFA";
const estadoMaggi = (r) => r.maggi === "hecho" ? ["Hecho por Maggi", VERDE] : r.maggi === "pregunta" ? ["Maggi te pregunta algo", "#FB923C"]
  : r.maggi === "respondido" ? ["Respondido · Maggi lo mira", AMARILLO] : r.maggi === "visto" ? ["Maggi lo está mirando", AMARILLO]
  // (0.20.0) Maggi automático: entendido y en cola · haciéndolo · en estudio (0.23.1: sin nombrar a nadie)
  : r.maggi === "encargo" ? ["Maggi se pone con ello", AMARILLO] : r.maggi === "trabajando" ? ["Maggi lo está haciendo", AMARILLO]
  : r.maggi === "leyendo" ? ["Maggi lo está leyendo", AMARILLO] : r.maggi === "manu" ? ["Maggi lo está estudiando", "#F472B6"] : r.maggi === "no_es" ? ["Sin nada para Maggi", "#71717A"] : ["Pendiente de Maggi", MAGGI];
/* (0.18.0, 21-12) Manu: «mi compañero a veces se explica mal, entonces si tienes alguna duda se la debes de preguntar y que
 * te responda». La conversación del reporte: Maggi pregunta (le llega un aviso al autor) y el autor responde aquí (le llega
 * a Manu, que se lo dice a Maggi). */
function ConversacionMaggi({ r, datos, puede, reportes, setError }) {
  const [t, setT] = useState(""), [ocupado, setOcupado] = useState(false);
  const ms = Array.isArray(r.mensajes) ? r.mensajes : [];
  const pregunta = r.maggi === "pregunta";
  const mandar = async () => {
    setOcupado(true); setError("");
    try { const x = await api("reporte_responder", { id: r.id, texto: t }); reportes.pon(x.reporte); setT(""); } catch (e) { setError(e.message); } finally { setOcupado(false); }
  };
  if (!ms.length && !puede) return null;
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <div style={{ fontWeight: 800, fontSize: 13.5 }}>Con Maggi</div>
    {ms.map((m, i) => { const suyo = m.de === "maggi";
      return <div key={i} style={{ alignSelf: suyo ? "flex-start" : "flex-end", maxWidth: "88%", background: suyo ? MAGGI + "1c" : "rgba(255,255,255,.05)", border: "1px solid " + (suyo ? MAGGI + "55" : "var(--border)"),
        borderRadius: 12, padding: "8px 11px" }}>
        <div style={{ fontSize: 11.5, fontWeight: 800, color: suyo ? MAGGI : "var(--text-3)", marginBottom: 3 }}>{suyo ? "Maggi" : nombreDe(datos, m.de)} · {hace(m.fecha)}</div>
        <div style={{ fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-line" }}>{m.texto}</div></div>; })}
    {puede && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <textarea rows={pregunta ? 3 : 2} value={t} onChange={e => setT(e.target.value)} placeholder={pregunta ? "Contesta a Maggi" : "Añade algo para Maggi (más detalles, otra foto arriba…)"}
        style={{ ...tarea, borderColor: pregunta ? "#FB923C" : "var(--border)" }} />
      <div><Boton peque tipo={pregunta ? "amarillo" : "normal"} disabled={ocupado || !t.trim()} onClick={mandar}>{ocupado ? "Mandando…" : pregunta ? "Responder" : "Mandar"}</Boton></div>
    </div>}
  </div>;
}
function EtiquetaMaggi({ r }) {
  if (!r.para_maggi) return null;
  const [t, c] = estadoMaggi(r);
  return <span style={{ fontSize: 11.5, fontWeight: 800, color: c, background: c + "1f", border: "1px solid " + c + "55", borderRadius: 999, padding: "2px 8px", whiteSpace: "nowrap" }}>{t}</span>;
}
const FOTOS_MAX = 10;
/** Elegir fotos (de la galería o la cámara del móvil) antes de guardar: se ven en pequeño y se quitan con la «×». */
function ElegirFotos({ fotos, setFotos, disabled, max = FOTOS_MAX }) {
  const ref = useRef(null);
  const poner = (files) => {
    const nuevas = [...files].filter(f => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name)).slice(0, Math.max(0, max - fotos.length))
      .map(file => ({ id: Math.random().toString(36).slice(2), file, url: URL.createObjectURL(file) }));
    if (nuevas.length) setFotos(x => [...x, ...nuevas]);
  };
  useEffect(() => () => fotos.forEach(f => URL.revokeObjectURL(f.url)), []);
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
    {fotos.map(f => <div key={f.id} style={{ position: "relative", width: 72, height: 72 }}>
      <img src={f.url} alt="" style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 9, border: "1px solid var(--border)" }} />
      {!disabled && <button type="button" aria-label="Quitar foto" onClick={() => { URL.revokeObjectURL(f.url); setFotos(x => x.filter(y => y.id !== f.id)); }}
        style={{ position: "absolute", top: -7, right: -7, width: 26, height: 26, borderRadius: "50%", border: "none", background: "#000c", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Ic n="x" tam={14} /></button>}
    </div>)}
    {fotos.length < max && <Boton peque icono="camara" disabled={disabled} onClick={() => ref.current && ref.current.click()}>{fotos.length ? "Más fotos" : "Añadir fotos"}</Boton>}
    <input ref={ref} type="file" accept="image/*" multiple hidden onChange={e => { poner(e.target.files || []); e.target.value = ""; }} />
  </div>;
}
/** Las fotos ya subidas de un reporte: se ven en pequeño, se abren en grande y (el autor o un admin) se quitan o se añaden más. */
function FotosReporte({ r, puede, reportes, setError }) {
  const [urls, setUrls] = useState({}), [grande, setGrande] = useState(null), [nuevas, setNuevas] = useState([]), [subiendo, setSubiendo] = useState("");
  const fotos = Array.isArray(r.fotos) ? r.fotos : [];
  useEffect(() => { let vivo = true;
    fotos.forEach(f => { if (!urls[f.k]) urlFoto(r.id, f.k).then(u => vivo && setUrls(x => ({ ...x, [f.k]: u }))).catch(() => {}); });
    return () => { vivo = false; }; }, [r.fotos]);
  const quitar = async (k) => {
    if (!confirm("¿Quitar esta foto? No se puede deshacer.")) return;
    try { reportes.pon(await borrarFoto(r.id, k)); } catch (e) { setError(e.message); }
  };
  const subir = async () => {
    for (let i = 0; i < nuevas.length; i++) {
      setSubiendo("Subiendo " + (i + 1) + " de " + nuevas.length + "…");
      try { reportes.pon(await subirFoto(r.id, await comprimirFoto(nuevas[i].file))); }
      catch (e) { setError("No se pudo subir la foto: " + e.message); setNuevas(nuevas.slice(i)); setSubiendo(""); return; }
    }
    nuevas.forEach(f => URL.revokeObjectURL(f.url)); setNuevas([]); setSubiendo("");
  };
  if (!fotos.length && !puede) return null;
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <div style={{ fontWeight: 800, fontSize: 13.5 }}>Fotos{fotos.length ? " · " + fotos.length : ""}</div>
    {fotos.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {fotos.map(f => <div key={f.k} style={{ position: "relative", width: 96, height: 96 }}>
        {urls[f.k] ? <img src={urls[f.k]} alt="" onClick={() => setGrande(urls[f.k])} style={{ width: 96, height: 96, objectFit: "cover", borderRadius: 10, border: "1px solid var(--border)", cursor: "zoom-in" }} />
          : <div style={{ width: 96, height: 96, borderRadius: 10, background: "rgba(255,255,255,.05)", border: "1px solid var(--border)" }} />}
        {puede && <button type="button" aria-label="Quitar foto" onClick={() => quitar(f.k)} style={{ position: "absolute", top: -7, right: -7, width: 26, height: 26, borderRadius: "50%", border: "none", background: "#000c", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Ic n="x" tam={14} /></button>}
      </div>)}
    </div>}
    {puede && fotos.length < FOTOS_MAX && <>
      <ElegirFotos fotos={nuevas} setFotos={setNuevas} disabled={!!subiendo} max={FOTOS_MAX - fotos.length} />
      {nuevas.length > 0 && <div><Boton peque tipo="amarillo" disabled={!!subiendo} onClick={subir}>{subiendo || "Subir " + nuevas.length + (nuevas.length === 1 ? " foto" : " fotos")}</Boton></div>}
    </>}
    {grande && <div onClick={() => setGrande(null)} style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,.88)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, cursor: "zoom-out" }}>
      <img src={grande} alt="" style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 10 }} /></div>}
  </div>;
}

export function Reportes({ datos, yo, admin, aviso, vista, pc, reportes, abrirReporte, setAbrirReporte }) {
  const [nuevo, setNuevo] = useState(false), [abierto, setAbierto] = useState(null), [soloMaggi, setSoloMaggi] = useState(false);
  // (0.19.0) Manu: «los reportes que estén ya revisados y corregidos, que los marques como hechos». Los hechos se apartan.
  const [cuales, setCuales] = useState("pendientes");
  // (0.18.0) desde el aviso del móvil: se abre ese reporte en cuanto está en la lista
  useEffect(() => { if (abrirReporte && reportes.lista && reportes.lista.some(x => x.id === abrirReporte)) { setAbierto(abrirReporte); setAbrirReporte && setAbrirReporte(null); } }, [abrirReporte, reportes.lista]);
  if (!reportes.lista) return <ErrorCarga error={reportes.error} onReintentar={reportes.cargar} />;
  const lista0 = reportes.lista.filter(r => vista === "general" ? true : vista === "mio" ? r.autor === yo.id : r.negocio === vista).filter(r => !soloMaggi || r.para_maggi);
  const nHechos = lista0.filter(x => x.maggi === "hecho").length;
  const lista = lista0.filter(x => cuales === "todos" ? true : cuales === "hechos" ? x.maggi === "hecho" : x.maggi !== "hecho");
  const r = abierto && reportes.lista.find(x => x.id === abierto);
  return <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 820 }}>
    <Titulo accion={<Boton peque tipo="amarillo" icono="mas" onClick={() => setNuevo(true)}>Reporte</Boton>}>Reportes</Titulo>
    <div style={{ fontSize: 13, color: "var(--text-3)", lineHeight: 1.45 }}>Cuenta cómo fue una grabación, una reunión o una visita: escríbelo, díctalo, graba un audio o pon fotos. Los audios se pasan a texto solos y, si son largos, se resumen. Lo que haya que cambiar o arreglar en la app, márcalo «Para Maggi».</div>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {[["pendientes", "Pendientes · " + (lista0.length - nHechos)], ["hechos", "Hechos · " + nHechos], ["todos", "Todos"]].map(([id, n]) => <Chip key={id} on={cuales === id} c={id === "hechos" ? VERDE : AMARILLO} onClick={() => setCuales(id)}>{n}</Chip>)}
      <Chip on={soloMaggi} c={MAGGI} onClick={() => setSoloMaggi(!soloMaggi)}>Solo «Para Maggi»</Chip></div>
    {!lista.length && <Tarjeta><div style={{ color: "var(--text-3)", fontSize: 14 }}>{cuales === "pendientes" && lista0.length ? "No queda ningún reporte pendiente." : cuales === "hechos" ? "Ninguno marcado como hecho todavía." : "Todavía no hay reportes."}</div></Tarjeta>}
    <div style={{ display: "grid", gridTemplateColumns: pc ? "repeat(auto-fill, minmax(320px, 1fr))" : "1fr", gap: 8 }}>
      {lista.map(x => { const n = x.negocio && datos.negocios.find(y => y.id === x.negocio), u = datos.equipo.find(y => y.id === x.autor) || {};
        const txt = x.resumen || x.texto || x.transcripcion || "";
        return <Tarjeta key={x.id} pad={12} onClick={() => setAbierto(x.id)}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <Inicial nombre={u.nombre || "?"} color={u.color} tam={28} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.titulo || (n ? n.nombre : "Reporte")}</div>
              <div style={{ fontSize: 12, color: "var(--text-3)" }}>{[x.autor === yo.id ? "Tú" : u.nombre, n && x.titulo ? n.nombre : null, hace(x.creado)].filter(Boolean).join(" · ")}</div></div>
            {(x.fotos || []).length > 0 && <span title={(x.fotos || []).length + " fotos"} style={{ color: "var(--text-3)", display: "inline-flex", alignItems: "center", gap: 3, fontSize: 12 }}><Ic n="camara" tam={16} />{(x.fotos || []).length}</span>}
            {x.audio && <span title="Con audio" style={{ color: "var(--text-3)" }}><Ic n="micro" tam={16} /></span>}
          </div>
          {x.para_maggi && <div style={{ marginTop: 8 }}><EtiquetaMaggi r={x} /></div>}
          {x.estado === "procesando" ? <div style={{ fontSize: 13, color: AMARILLO, marginTop: 8 }}>Pasando el audio a texto…</div> :
            x.estado === "fallido" ? <div style={{ fontSize: 13, color: ROJO, marginTop: 8 }}>No se pudo transcribir el audio</div> :
            txt && <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 8, lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", whiteSpace: "pre-line" }}>{txt}</div>}
        </Tarjeta>; })}
    </div>
    {nuevo && <NuevoReporte datos={datos} vista={vista} aviso={aviso} reportes={reportes} onCerrar={() => setNuevo(false)} />}
    {r && <FichaReporte r={r} datos={datos} yo={yo} admin={admin} aviso={aviso} reportes={reportes} onCerrar={() => setAbierto(null)} />}
  </div>;
}

function NuevoReporte({ datos, vista, aviso, reportes, onCerrar }) {
  const [f, setF] = useState({ negocio: datos.negocios.some(n => n.id === vista) ? vista : "", titulo: "", texto: "", para_maggi: false });
  const [fotos, setFotos] = useState([]);   // (0.17.0) { id, file, url } por subir
  const [paso, setPaso] = useState(""), [error, setError] = useState(""), [hecho, setHecho] = useState(null);   // hecho: el reporte ya guardado, falta su audio
  const borr = useBorradorDe("rmdm_borrador_reporte_nuevo", f, setF);   // (0.8.10) el texto; la grabación de audio no se puede guardar así
  const dic = useDictado((t) => setF(x => ({ ...x, texto: (x.texto ? x.texto.replace(/\s+$/, "") + " " : "") + t })));
  const gra = useGrabadora();
  const guardar = async () => {
    if (dic.on) dic.parar();
    setError(""); setPaso("Guardando…");
    try {
      let r = hecho || (await api("reporte_guardar", { negocio: f.negocio || null, titulo: f.titulo, texto: f.texto, para_maggi: !!f.para_maggi, con_audio: !!gra.blob, con_fotos: fotos.length > 0 })).reporte;
      borr.limpiar();
      reportes.pon(r);
      if (gra.blob) {
        setHecho(r);
        setPaso("Subiendo el audio y pasándolo a texto…");
        // (0.8.3) si el audio no sube, la ventana se queda abierta con la grabación para reintentarlo (antes se perdía)
        if (!r.audio) {
          try { r = await subirAudio(r.id, gra.blob, gra.seg); reportes.pon(r); }
          catch (e) { setError("El reporte está guardado, pero el audio no ha subido: " + e.message + ". No cierres: dale a «Reintentar»."); setPaso(""); return; }
        }
      }
      // (0.17.0) las fotos, una a una; la que falla y las de detrás se quedan aquí para reintentar
      if (fotos.length) {
        setHecho(r);
        for (let i = 0; i < fotos.length; i++) {
          setPaso("Subiendo las fotos (" + (i + 1) + " de " + fotos.length + ")…");
          try { r = await subirFoto(r.id, await comprimirFoto(fotos[i].file)); reportes.pon(r); setHecho(r); }
          catch (e) { setFotos(fotos.slice(i)); setError("El reporte está guardado, pero " + (fotos.length - i === 1 ? "una foto no ha subido" : (fotos.length - i) + " fotos no han subido") + ": " + e.message + ". No cierres: dale a «Reintentar»."); setPaso(""); return; }
        }
      }
      aviso("Reporte guardado"); onCerrar();
    } catch (e) { setError(e.message); setPaso(""); }
  };
  const hayAlgo = gra.estado === "grabando" || !!gra.blob || !!f.texto.trim() || !!f.titulo.trim() || fotos.length > 0;
  const cerrar = () => {
    if (ocupado) return;
    if (gra.estado === "grabando") { if (!confirm("Estás grabando. ¿Cerrar y tirar la grabación?")) return; }
    else if (hecho && (gra.blob || fotos.length)) { if (!confirm("Falta por subir " + (gra.blob && !hecho.audio ? "el audio" : "alguna foto") + ". ¿Cerrar y perderlo?")) return; }
    else if (hayAlgo && !confirm("¿Cerrar sin guardar? Se pierde lo que has puesto.")) return;
    onCerrar();
  };
  const ocupado = !!paso;
  return <Ventana titulo="Reporte nuevo" onCerrar={cerrar} ancho={580}
    pie={<Boton tipo="amarillo" disabled={ocupado || gra.estado === "grabando" || (!f.texto.trim() && !gra.blob && !fotos.length)} onClick={guardar} style={{ width: "100%" }}>{paso || (hecho ? "Reintentar" : "Guardar reporte")}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        <Campo etiqueta="Negocio"><Selector value={f.negocio} onChange={e => setF({ ...f, negocio: e.target.value })}><option value="">General</option>{datos.negocios.map(n => <option key={n.id} value={n.id}>{n.nombre}</option>)}</Selector></Campo>
        <Campo etiqueta="Título (opcional)"><Entrada value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} placeholder="Ej.: Grabación en Carental" /></Campo>
      </div>
      <Grupo etiqueta="Qué ha pasado">
        <textarea rows={6} value={f.texto + (dic.parcial ? (f.texto ? " " : "") + dic.parcial : "")} onChange={e => setF({ ...f, texto: e.target.value })} readOnly={dic.on}
          placeholder="Escríbelo o pulsa «Dictar» y habla" style={{ ...tarea, borderColor: dic.on ? AMARILLO : "var(--border)" }} />
        {dic.puede && <div style={{ marginTop: 8 }}><Boton peque icono={dic.on ? "parar" : "micro"} tipo={dic.on ? "amarillo" : "normal"} onClick={dic.on ? dic.parar : dic.empezar}>{dic.on ? "Parar el dictado" : "Dictar"}</Boton></div>}
      </Grupo>
      <Grupo etiqueta="Fotos" ayuda="Capturas de pantalla o fotos del sitio. Hasta 10.">
        <ElegirFotos fotos={fotos} setFotos={setFotos} disabled={ocupado || !!hecho} />
      </Grupo>
      <div style={{ display: "flex", alignItems: "center", gap: 12, background: f.para_maggi ? MAGGI + "14" : "transparent", border: "1px solid " + (f.para_maggi ? MAGGI + "66" : "var(--border)"), borderRadius: 12, padding: "10px 12px" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 14 }}>Para Maggi</div>
          <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.4 }}>Un cambio o un fallo de la app. Maggi lo hace y te deja aquí una nota con lo que hizo.</div></div>
        <Interruptor si={!!f.para_maggi} onCambio={v => setF({ ...f, para_maggi: v })} disabled={!!hecho} />
      </div>
      {gra.puede && <Grupo etiqueta="O graba un audio" ayuda="Para contarlo largo: se pasa a texto solo y, si es largo, se resume. Hasta 40 min.">
        {gra.estado === "nada" && <Boton icono="micro" onClick={gra.empezar} disabled={dic.on}>Grabar audio</Boton>}
        {gra.estado === "grabando" && <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ width: 11, height: 11, borderRadius: "50%", background: ROJO, animation: "mdmLatido 1.2s ease-in-out infinite" }} />
          <span style={{ fontWeight: 800, fontSize: 18, fontVariantNumeric: "tabular-nums" }}>{mmss(gra.seg)}</span>
          <Boton tipo="amarillo" icono="parar" onClick={gra.parar}>Parar</Boton>
          <style>{"@keyframes mdmLatido{0%,100%{opacity:1}50%{opacity:.25}}"}</style></div>}
        {gra.estado === "hecho" && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <audio src={gra.url} controls style={{ width: "100%" }} />
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}><span style={{ fontSize: 13, color: "var(--text-2)" }}>{mmss(gra.seg)} grabados</span>
            <Boton peque tipo="nada" icono="basura" onClick={gra.quitar} disabled={ocupado}>Quitar audio</Boton></div></div>}
        {gra.error && <div style={{ marginTop: 8 }}><Aviso tipo="error">{gra.error}</Aviso></div>}
      </Grupo>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}

function FichaReporte({ r, datos, yo, admin, aviso, reportes, onCerrar }) {
  const n = r.negocio && datos.negocios.find(x => x.id === r.negocio), u = datos.equipo.find(x => x.id === r.autor) || {};
  const mio = r.autor === yo.id;
  const [editar, setEditar] = useState(false), [f, setF] = useState({ titulo: r.titulo || "", texto: r.texto || "", para_maggi: !!r.para_maggi });
  const borr = useBorradorDe("rmdm_borrador_reporte_" + r.id, f, setF, { alRecuperar: () => setEditar(true) });   // (0.8.10)
  const [url, setUrl] = useState(null), [cargando, setCargando] = useState(false), [verTrans, setVerTrans] = useState(!r.resumen), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { if (r.estado !== "procesando") return; const t = setInterval(reportes.cargar, 8000); return () => clearInterval(t); }, [r.estado]);
  const escuchar = async () => { setCargando(true); try { setUrl(await urlAudio(r.id)); } catch (e) { setError(e.message); } finally { setCargando(false); } };
  const otraVez = async () => { setOcupado(true); setError(""); try { reportes.pon(await retranscribir(r.id)); } catch (e) { setError(e.message); } finally { setOcupado(false); } };
  const guardar = async () => {
    setOcupado(true); setError("");
    try { const x = await api("reporte_guardar", { id: r.id, titulo: f.titulo, texto: f.texto, para_maggi: !!f.para_maggi }); borr.limpiar(); reportes.pon(x.reporte); setEditar(false); }
    catch (e) { setError(e.message); } finally { setOcupado(false); }
  };
  const borrar = async () => {
    if (!confirm("¿Borrar este reporte" + (r.audio ? " y su audio" : "") + ((r.fotos || []).length ? " y sus fotos" : "") + "? No se puede deshacer.")) return;
    try { await api("reporte_borrar", { id: r.id }); reportes.quita(r.id); aviso("Reporte borrado"); onCerrar(); } catch (e) { setError(e.message); }
  };
  const caja = { background: "rgba(255,255,255,.03)", border: "1px solid var(--border)", borderRadius: 11, padding: "10px 12px", fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-line" };
  return <Ventana titulo={r.titulo || (n ? n.nombre : "Reporte")} onCerrar={onCerrar} ancho={620}
    pie={editar ? <div style={{ display: "flex", gap: 8 }}><Boton tipo="amarillo" disabled={ocupado} onClick={guardar} style={{ flex: 1 }}>{ocupado ? "Guardando…" : "Guardar"}</Boton>
      <Boton tipo="nada" onClick={() => { borr.descartar(); setEditar(false); }}>Cancelar</Boton></div> : null}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
        <Inicial nombre={u.nombre || "?"} color={u.color} tam={30} />
        <div style={{ fontSize: 13, color: "var(--text-2)" }}>{mio ? "Tú" : u.nombre || "Alguien"}{n ? " · " + n.nombre : ""} · {hace(r.creado)}</div></div>
      {editar ? <>
        <Campo etiqueta="Título"><Entrada value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} /></Campo>
        <Campo etiqueta="Texto"><textarea rows={7} value={f.texto} onChange={e => setF({ ...f, texto: e.target.value })} style={tarea} /></Campo>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}><div style={{ flex: 1, fontWeight: 800, fontSize: 14 }}>Para Maggi <span style={{ fontWeight: 500, fontSize: 12.5, color: "var(--text-3)" }}>(cambio o fallo de la app)</span></div>
          <Interruptor si={!!f.para_maggi} onCambio={v => setF({ ...f, para_maggi: v })} /></div>
      </> : <>
        {r.para_maggi && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div><EtiquetaMaggi r={r} />{r.maggi_fecha && <span style={{ fontSize: 12, color: "var(--text-3)", marginLeft: 8 }}>{hace(r.maggi_fecha)}</span>}</div>
          {r.maggi_nota && <div style={{ background: MAGGI + "14", border: "1px solid " + MAGGI + "55", borderRadius: 11, padding: "10px 12px", fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-line" }}>{r.maggi_nota}</div>}
        </div>}
        {r.resumen && <div><div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 6, color: AMARILLO }}>Resumen</div><div style={caja}>{r.resumen}</div></div>}
        {r.texto && <div><div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 6 }}>Lo que escribió</div><div style={caja}>{r.texto}</div></div>}
        {r.audio && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ fontWeight: 800, fontSize: 13.5 }}>Audio{r.audio_seg ? " · " + mmss(r.audio_seg) : ""}</div>
          {url ? <audio src={url} controls style={{ width: "100%" }} /> : <div><Boton peque icono="play" disabled={cargando} onClick={escuchar}>{cargando ? "Cargando…" : "Escuchar"}</Boton></div>}
          {r.estado === "procesando" && <div style={{ fontSize: 13, color: AMARILLO }}>Pasando el audio a texto…</div>}
          {r.estado === "fallido" && <Aviso tipo="error">No se pudo transcribir: {r.error || "sin motivo"}</Aviso>}
          {(mio || admin) && (r.estado === "fallido" || (r.estado !== "procesando" && !r.transcripcion)) && <div><Boton peque icono="micro" disabled={ocupado} onClick={otraVez}>{ocupado ? "Pasándolo a texto…" : "Volver a pasarlo a texto"}</Boton></div>}
          {r.transcripcion && <div>
            <button onClick={() => setVerTrans(!verTrans)} style={ENLACE_TXT}>{verTrans ? "Ocultar lo que dijo" : "Ver lo que dijo, palabra por palabra"}</button>
            {verTrans && <div style={{ ...caja, marginTop: 8, color: "var(--text-2)" }}>{r.transcripcion}</div>}</div>}
        </div>}
      </>}
      {!editar && <FotosReporte r={r} puede={mio || admin} reportes={reportes} setError={setError} />}
      {!editar && r.para_maggi && <ConversacionMaggi r={r} datos={datos} puede={mio || admin} reportes={reportes} setError={setError} />}
      {!editar && (mio || admin) && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Boton peque icono="lapiz" onClick={() => setEditar(true)}>Editar</Boton>
        <Boton peque tipo="peligro" icono="basura" onClick={borrar}>Borrar</Boton></div>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}
