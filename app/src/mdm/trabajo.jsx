/* MDM Studio 0.7 (10-12-2026): REPORTES y TAREAS del equipo.
 *  - Reportes: lo que alguien cuenta tras grabar, una reunión o una visita. Escrito, dictado (el dictado lo hace el
 *    propio móvil, sin servidor) o grabado en audio. El audio va a R2 y el servidor lo transcribe con Whisper; si es
 *    largo, además lo resume en puntos con las tareas que salen.
 *  - Tareas: la checklist del equipo, para alguien o para todos, con negocio y fecha si hace falta. En Inicio salen
 *    las tuyas pendientes. */
import React from "react";
import { api, retranscribir, urlAudio, comprimirFoto, borrarFoto, urlFoto } from "./api";
import { mandarReporte, useCarga, useCola } from "./vivo";   // (0.26.0) se pone al día solo y los envíos no se pierden sin cobertura
import { Acciones, useMovil, useBorrador, useBorradorDe, useFicha, AvisoChoque, Recuperado, veNegocio, useAlVolver, ErrorCarga, ENLACE_TXT, AMARILLO, Aviso, Boton, Campo, Entrada, Grupo, Ic, Inicial, Interruptor, ROJO, Selector, Tarjeta, Titulo, VERDE, Ventana, hace } from "./ui";
import { Chip, Pestanas, fechaCorta, iso } from "./contenido";

const { useState, useEffect, useRef } = React;
const tarea = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, width: "100%", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" };
const guardadoLS = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const guardaLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const mmss = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const nombreDe = (datos, id) => (datos.equipo.find(u => u.id === id) || {}).nombre || "Alguien";

/* ------------------------------------------------------------------ tareas */
export function useTareas() {
  const { d: lista, error, cargar, cambiar } = useCarga("tareas", () => api("tareas").then(r => r.tareas));
  useAlVolver(cargar);
  const pon = (t) => cambiar(x => x.some(y => y.id === t.id) ? x.map(y => y.id === t.id ? t : y) : [...x, t]);
  const quita = (id) => cambiar(x => x.filter(y => y.id !== id));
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
    <button onClick={() => onAbrir(t)} style={{ flex: 1, minWidth: 0, minHeight: 44, textAlign: "left", background: "none", border: "none", padding: 0, color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
      <div style={{ fontWeight: 700, fontSize: 15.5, textDecoration: t.hecha ? "line-through" : "none", lineHeight: 1.3 }}>{t.titulo}</div>
      <div style={{ fontSize: 13, color: vencida(t) ? ROJO : "var(--text-3)", marginTop: 2 }}>{meta}</div></button>
  </div>;
}

function marcarCon(tareas, aviso) {
  return async (t) => {
    const antes = t; tareas.pon({ ...t, hecha: !t.hecha });
    try { const r = await api("tarea_guardar", { id: t.id, hecha: !t.hecha }); tareas.pon(r.tarea); }
    catch (e) { tareas.pon(antes); aviso(e.message); }
  };
}

export function Tareas({ datos, yo, admin, aviso, vista, tareas, pc, crear, setCrear }) {
  const [filtro, setFiltro] = useState(() => guardadoLS("rmdm_tareas_filtro", "mias"));
  const [nueva, setNueva] = useState(""), [para, setPara] = useState([]), [abierta, setAbierta] = useState(null), [ocupado, setOcupado] = useState(false);
  const ponFiltro = (f) => { setFiltro(f); guardaLS("rmdm_tareas_filtro", f); };
  const apunta = useRef(null);
  useEffect(() => { if (crear === "tareas" && apunta.current) { const i = apunta.current.querySelector("input"); if (i) i.focus(); setCrear(null); } }, [crear, !tareas.lista]);   // desde Inicio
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
      <div ref={apunta} style={{ display: "flex", gap: 8 }}>
        <Entrada enterKeyHint="done" value={nueva} onChange={e => setNueva(e.target.value)} onKeyDown={e => { if (e.key === "Enter") anadir(); }} placeholder="Apunta una tarea" style={{ flex: 1, padding: "9px 11px", fontSize: 16 }} />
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
  const ficha = useFicha("rmdm_borrador_tarea_" + t.id, t, x => ({ titulo: x.titulo, notas: x.notas || "", para: x.para || [], negocio: x.negocio || "", fecha: x.fecha || "" }));
  const { f, setF, borr } = ficha;
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const guardar = async (forzar) => {
    if (!ficha.hay) { borr.limpiar(); onCerrar(); return; }
    setOcupado(true); setError(""); ficha.sinChoque();
    try { const r = await api("tarea_guardar", { id: t.id, ...ficha.paraGuardar(forzar) }); borr.limpiar(); tareas.pon(r.tarea); onCerrar(); }
    catch (e) { if (!ficha.esChoque(e)) setError(e.message); } finally { setOcupado(false); }
  };
  const borrar = async () => {
    if (!confirm("¿Borrar esta tarea?")) return;
    try { await api("tarea_borrar", { id: t.id }); tareas.quita(t.id); onCerrar(); } catch (e) { setError(e.message); }
  };
  return <Ventana titulo="Tarea" onCerrar={onCerrar} ancho={520}
    pie={<Boton tipo="amarillo" disabled={ocupado || f.titulo.trim().length < 2} onClick={() => guardar()} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Guardar"}</Boton>}>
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
      <AvisoChoque ficha={ficha} ocupado={ocupado} onMio={() => guardar(true)} />
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}

/** En Inicio: tus tareas pendientes (las de todos y las tuyas), las 5 primeras. */
export function TareasInicio({ datos, yo, aviso, tareas, setSec, style }) {
  if (!tareas.lista) return null;
  const mias = tareas.lista.filter(t => !t.hecha && esMia(t, yo)).sort(ordenTareas);
  const marcar = marcarCon(tareas, aviso);
  return <Tarjeta style={style}>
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
  const { d: lista, error, cargar, cambiar } = useCarga("reportes", () => api("reportes").then(r => r.reportes));
  useAlVolver(cargar);
  const pon = (r) => r && cambiar(x => x.some(y => y.id === r.id) ? x.map(y => y.id === r.id ? r : y) : [r, ...x]);
  const quita = (id) => cambiar(x => x.filter(y => y.id !== id));
  const cola = useCola(pon);   // (0.26.0) lo que falta por mandar desde este móvil
  return { lista, error, cargar, pon, quita, cola };
}

const SR = typeof window !== "undefined" ? (window.SpeechRecognition || window.webkitSpeechRecognition) : null;
const AUDIO_MAX_SEG = 40 * 60;

/** Dictar: el propio navegador pasa la voz a texto (Chrome, Android, iPhone). No hay en el Studio de escritorio.
 * (0.26.0) El navegador se para solo en cuanto hay un silencio y lo que se decía después se perdía sin avisar: ahora sigue
 * escuchando hasta que se toca «Parar el dictado». Si no deja (sin permiso, sin red), se para y lo dice. */
export function useDictado(onTexto) {   // también en tips.jsx (0.31.0)
  const [on, setOn] = useState(false), [parcial, setParcial] = useState(""), [error, setError] = useState("");
  const rec = useRef(null), quiere = useRef(false), cortos = useRef(0), cb = useRef(onTexto); cb.current = onTexto;
  const parar = () => { quiere.current = false; try { rec.current && rec.current.stop(); } catch (e) {} };
  const escuchar = () => {
    const r = new SR(); rec.current = r; const t0 = Date.now(); let ultimo = "";
    r.lang = "es-ES"; r.continuous = true; r.interimResults = true;
    r.onresult = (e) => { let fin = "", par = "";
      for (let i = e.resultIndex; i < e.results.length; i++) (e.results[i].isFinal ? (fin += e.results[i][0].transcript) : (par += e.results[i][0].transcript));
      if (fin.trim()) cb.current(fin.trim()); ultimo = par; setParcial(par); };
    r.onend = () => {
      if (ultimo.trim()) cb.current(ultimo.trim());   // lo último que oyó y no llegó a dar por bueno
      ultimo = ""; setParcial(""); cortos.current = Date.now() - t0 < 800 ? cortos.current + 1 : 0;
      if (quiere.current && cortos.current < 4) { setTimeout(() => { if (!quiere.current) { setOn(false); return; } try { escuchar(); } catch (e) { quiere.current = false; setOn(false); } }, 200); return; }
      quiere.current = false; setOn(false);
    };
    r.onerror = (e) => { const x = e && e.error; if (x === "no-speech" || x === "aborted") return;   // un silencio: sigue
      quiere.current = false; setError(x === "not-allowed" || x === "service-not-allowed" ? "Sin permiso para el micrófono: actívalo en los ajustes del navegador" : x === "network" ? "Sin conexión no se puede dictar: escríbelo o graba un audio" : "El dictado se ha parado"); };
    r.start();
  };
  const empezar = () => { if (!SR || on) return; setError(""); quiere.current = true; cortos.current = 0; try { escuchar(); setOn(true); } catch (e) { quiere.current = false; } };
  useEffect(() => () => { quiere.current = false; cb.current = () => {}; try { rec.current && rec.current.abort(); } catch (e) {} }, []);
  return { puede: !!SR, on, parcial, error, empezar, parar };
}

/** Grabar un audio con el micrófono (webm/opus en Android y PC; mp4/aac en el iPhone), a 32 kbps. */
function useGrabadora() {
  const [estado, setEstado] = useState("nada"), [seg, setSeg] = useState(0), [blob, setBlob] = useState(null), [url, setUrl] = useState(null), [error, setError] = useState("");
  const rec = useRef(null), t0 = useRef(0), reloj = useRef(null), viva = useRef(true);
  const puede = typeof window !== "undefined" && !!(navigator.mediaDevices && window.MediaRecorder);
  const empezar = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      if (!viva.current) { stream.getTracks().forEach(x => x.stop()); return; }   // (0.26.0) se cerró la ventana mientras pedía permiso: el micrófono se queda libre
      const tipo = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)) || "";
      const r = new MediaRecorder(stream, { ...(tipo ? { mimeType: tipo } : {}), audioBitsPerSecond: 32000 });
      const trozos = [];
      r.ondataavailable = (e) => { if (e.data && e.data.size) trozos.push(e.data); };
      r.onstop = () => { stream.getTracks().forEach(x => x.stop()); clearInterval(reloj.current);
        if (!viva.current) return;
        const b = new Blob(trozos, { type: (r.mimeType || tipo || "audio/webm").split(";")[0] }); setBlob(b); setUrl(URL.createObjectURL(b)); setEstado("hecho"); };
      rec.current = r; r.start(1000); t0.current = Date.now(); setSeg(0); setEstado("grabando");
      reloj.current = setInterval(() => { const s = (Date.now() - t0.current) / 1000; setSeg(s); if (s >= AUDIO_MAX_SEG) parar(); }, 500);
    } catch (e) { setError(e && e.name === "NotAllowedError" ? "Sin permiso para el micrófono: actívalo en los ajustes del navegador" : "No se pudo usar el micrófono"); }
  };
  const parar = () => { try { if (rec.current && rec.current.state !== "inactive") rec.current.stop(); } catch (e) {} };
  const quitar = () => { if (url) URL.revokeObjectURL(url); setBlob(null); setUrl(null); setSeg(0); setEstado("nada"); };
  useEffect(() => { viva.current = true; return () => { viva.current = false; clearInterval(reloj.current); parar(); }; }, []);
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
  const [x0, setX0] = useState({ t: "" }), [ocupado, setOcupado] = useState(false), t = x0.t, setT = (v) => setX0({ t: v });
  const borr = useBorrador("rmdm_borrador_respuesta_" + r.id, x0, setX0, (x) => !String(x.t || "").trim());   // (0.26.0) lo escrito no se pierde al cerrar
  const ms = Array.isArray(r.mensajes) ? r.mensajes : [];
  const pregunta = r.maggi === "pregunta";
  const mandar = async () => {
    setOcupado(true); setError("");
    try { const x = await api("reporte_responder", { id: r.id, texto: t }); borr.limpiar(); reportes.pon(x.reporte); setT(""); } catch (e) { setError(e.message); } finally { setOcupado(false); }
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
function ElegirFotos({ fotos, setFotos, disabled, max = FOTOS_MAX, abrir }) {   // abrir: un ref; el botón está fuera (móvil)
  const ref = useRef(null);
  if (abrir) abrir.current = () => ref.current && ref.current.click();
  const poner = (files) => {
    const nuevas = [...files].filter(f => /^image\//.test(f.type) || /\.(heic|heif)$/i.test(f.name)).slice(0, Math.max(0, max - fotos.length))
      .map(file => ({ id: Math.random().toString(36).slice(2), file, url: URL.createObjectURL(file) }));
    if (nuevas.length) setFotos(x => [...x, ...nuevas]);
  };
  const todas = useRef(fotos); todas.current = fotos;
  useEffect(() => () => todas.current.forEach(f => URL.revokeObjectURL(f.url)), []);   // (0.26.0) antes no soltaba ninguna: miraba la lista vacía del principio
  return <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
    {fotos.map(f => <div key={f.id} style={{ position: "relative", width: 72, height: 72 }}>
      <img src={f.url} alt="" style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 9, border: "1px solid var(--border)" }} />
      {!disabled && <button type="button" aria-label="Quitar foto" onClick={() => { URL.revokeObjectURL(f.url); setFotos(x => x.filter(y => y.id !== f.id)); }}
        style={{ position: "absolute", top: -7, right: -7, width: 26, height: 26, borderRadius: "50%", border: "none", background: "#000c", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><Ic n="x" tam={14} /></button>}
    </div>)}
    {fotos.length < max && !(abrir && !fotos.length) && <Boton peque icono="camara" disabled={disabled} onClick={() => ref.current && ref.current.click()}>{fotos.length ? "Más fotos" : "Añadir fotos"}</Boton>}
    <input ref={ref} type="file" accept="image/*" multiple hidden onChange={e => { poner(e.target.files || []); e.target.value = ""; }} />
  </div>;
}
/** Las fotos ya subidas de un reporte: se ven en pequeño, se abren en grande y (el autor o un admin) se quitan o se añaden más. */
function FotosReporte({ r, puede, reportes, setError }) {
  const [urls, setUrls] = useState({}), [grande, setGrande] = useState(null), [nuevas, setNuevas] = useState([]), [subiendo, setSubiendo] = useState(""), [nota, setNota] = useState("");
  const fotos = Array.isArray(r.fotos) ? r.fotos : [];
  useEffect(() => { let vivo = true;
    fotos.forEach(f => { if (!urls[f.k]) urlFoto(r.id, f.k).then(u => vivo && setUrls(x => ({ ...x, [f.k]: u }))).catch(() => {}); });
    return () => { vivo = false; }; }, [r.fotos]);
  const quitar = async (k) => {
    if (!confirm("¿Quitar esta foto? No se puede deshacer.")) return;
    try { reportes.pon(await borrarFoto(r.id, k)); } catch (e) { setError(e.message); }
  };
  const subir = async () => {
    setSubiendo("Preparando…"); setNota("");
    try {
      const blobs = []; for (const x of nuevas) blobs.push(await comprimirFoto(x.file));
      const res = await mandarReporte({ rid: r.id, fotos: blobs, paso: setSubiendo, alReporte: reportes.pon });
      nuevas.forEach(f => URL.revokeObjectURL(f.url)); setNuevas([]);
      if (res.pendiente) res.error ? setError("Alguna foto no ha subido: " + res.error) : setNota("Sin cobertura: las fotos están guardadas en este dispositivo y suben solas en cuanto vuelva.");
    } catch (e) { setError("No se pudieron subir las fotos: " + e.message); }
    setSubiendo("");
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
    {nota && <Aviso>{nota}</Aviso>}
    {grande && <div onClick={() => setGrande(null)} style={{ position: "fixed", inset: 0, zIndex: 9999, background: "rgba(0,0,0,.88)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, cursor: "zoom-out" }}>
      <img src={grande} alt="" style={{ maxWidth: "100%", maxHeight: "100%", borderRadius: 10 }} /></div>}
  </div>;
}

export function Reportes({ datos, yo, admin, aviso, vista, pc, reportes, abrirReporte, setAbrirReporte, crear, setCrear }) {
  const [nuevo, setNuevo] = useState(false), [abierto, setAbierto] = useState(null), [soloMaggi, setSoloMaggi] = useState(false);
  // (0.19.0) Manu: «los reportes que estén ya revisados y corregidos, que los marques como hechos». Los hechos se apartan.
  const [cuales, setCuales] = useState("pendientes");
  useEffect(() => { if (crear === "reportes") { setNuevo(true); setCrear(null); } }, [crear]);   // desde Inicio
  // (0.18.0) desde el aviso del móvil: se abre ese reporte en cuanto está en la lista
  useEffect(() => { if (abrirReporte && reportes.lista && reportes.lista.some(x => x.id === abrirReporte)) { setAbierto(abrirReporte); setAbrirReporte && setAbrirReporte(null); } }, [abrirReporte, reportes.lista]);
  if (!reportes.lista) return <ErrorCarga error={reportes.error} onReintentar={reportes.cargar} />;
  const lista0 = reportes.lista.filter(r => vista === "general" ? true : vista === "mio" ? r.autor === yo.id : r.negocio === vista).filter(r => !soloMaggi || r.para_maggi);
  const nHechos = lista0.filter(x => x.maggi === "hecho").length;
  const lista = lista0.filter(x => cuales === "todos" ? true : cuales === "hechos" ? x.maggi === "hecho" : x.maggi !== "hecho");
  const r = abierto && reportes.lista.find(x => x.id === abierto);
  return <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 820 }}>
    <Titulo accion={<Boton peque tipo="amarillo" icono="mas" onClick={() => setNuevo(true)}>Reporte</Boton>}>Reportes</Titulo>
    {(pc || !lista0.length) && <div style={{ fontSize: 13, color: "var(--text-3)", lineHeight: 1.45 }}>Cuenta cómo fue una grabación, una reunión o una visita: escríbelo, díctalo, graba un audio o pon fotos. Los audios se pasan a texto solos y, si son largos, se resumen. Lo que haya que cambiar o arreglar en la app, márcalo «Para Maggi».</div>}
    <div style={pc ? { display: "flex", gap: 6, flexWrap: "wrap" } : { display: "flex", gap: 6, overflowX: "auto", margin: "0 -14px", padding: "0 14px 2px" }}>
      {[["pendientes", "Pendientes · " + (lista0.length - nHechos)], ["hechos", "Hechos · " + nHechos], ["todos", "Todos"]].map(([id, n]) => <Chip key={id} on={cuales === id} c={id === "hechos" ? VERDE : AMARILLO} onClick={() => setCuales(id)}>{n}</Chip>)}
      <Chip on={soloMaggi} c={MAGGI} onClick={() => setSoloMaggi(!soloMaggi)}>Solo «Para Maggi»</Chip></div>
    <PorMandar cola={reportes.cola} />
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
            txt && <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 8, lineHeight: 1.45, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden", whiteSpace: "pre-line", ...(pc ? {} : { fontSize: 15 }) }}>{txt}</div>}
        </Tarjeta>; })}
    </div>
    {nuevo && <NuevoReporte datos={datos} vista={vista} aviso={aviso} reportes={reportes} onCerrar={() => setNuevo(false)} />}
    {r && <FichaReporte r={r} datos={datos} yo={yo} admin={admin} aviso={aviso} reportes={reportes} onCerrar={() => setAbierto(null)} />}
  </div>;
}

/** (0.26.0) Lo que se ha escrito, grabado o fotografiado sin cobertura y aún no ha llegado: se manda solo. */
function PorMandar({ cola }) {
  const xs = (cola && cola.lista) || [];
  if (!xs.length) return null;
  return <Tarjeta pad={12} style={{ borderColor: "rgba(250,204,21,.45)" }}>
    <div style={{ fontWeight: 800, fontSize: 14.5 }}>Por mandar desde este dispositivo</div>
    <div style={{ fontSize: 12.5, color: "var(--text-3)", margin: "3px 0 9px", lineHeight: 1.45 }}>Está guardado aquí y se manda solo cuando haya cobertura, aunque cierres la app (al volver a abrirla).</div>
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {xs.map(x => <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "8px 10px", borderRadius: 11, border: "1px solid var(--border)" }}>
        <div style={{ flex: "1 1 170px", minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.texto || (x.nuevo ? "Reporte" : "Fotos de un reporte")}</div>
          <div style={{ fontSize: 12, color: x.error ? ROJO : "var(--text-3)" }}>{x.error || [x.enCurso ? "Mandándolo…" : hace(new Date(x.fecha).toISOString()), x.audio && "audio", x.fotos && (x.fotos === 1 ? "1 foto" : x.fotos + " fotos")].filter(Boolean).join(" · ")}</div></div>
        {!x.enCurso && <Boton peque onClick={cola.probar}>Mandar ahora</Boton>}
        {!x.enCurso && <Boton peque tipo="nada" onClick={() => { if (confirm("¿Quitarlo sin mandarlo? Se pierde lo que falta por subir.")) cola.quitar(x.id); }}>Quitar</Boton>}
      </div>)}
    </div></Tarjeta>;
}

function NuevoReporte({ datos, vista, aviso, reportes, onCerrar }) {
  const [f, setF] = useState({ negocio: datos.negocios.some(n => n.id === vista) ? vista : "", titulo: "", texto: "", para_maggi: false });
  const [fotos, setFotos] = useState([]);   // (0.17.0) { id, file, url } por subir
  const [paso, setPaso] = useState(""), [error, setError] = useState("");
  const borr = useBorradorDe("rmdm_borrador_reporte_nuevo", f, setF);   // (0.8.10) el texto; la grabación de audio no se puede guardar así
  const dic = useDictado((t) => setF(x => ({ ...x, texto: (x.texto ? x.texto.replace(/\s+$/, "") + " " : "") + t })));
  const gra = useGrabadora();
  // (0.26.0) primero se guarda en el móvil y luego se sube por partes (vivo.js): si se corta la cobertura o se cierra la app, lo
  // que falte se manda solo. Antes había que quedarse en la ventana dándole a «Reintentar», y si se cerraba se perdía.
  const guardar = async () => {
    const texto = (f.texto + (dic.on && dic.parcial ? (f.texto ? " " : "") + dic.parcial : "")).trim();
    if (dic.on) dic.parar();
    setError(""); setPaso("Guardando…");
    try {
      const blobs = []; if (fotos.length) setPaso("Preparando las fotos…"); for (const x of fotos) blobs.push(await comprimirFoto(x.file));
      const r = await mandarReporte({ datos: { negocio: f.negocio || null, titulo: f.titulo, texto, para_maggi: !!f.para_maggi, con_audio: !!gra.blob, con_fotos: fotos.length > 0 },
        audio: gra.blob ? { blob: gra.blob, seg: gra.seg } : null, fotos: blobs, paso: setPaso, alReporte: reportes.pon });
      borr.limpiar();
      aviso(!r.pendiente ? "Reporte guardado" : r.error ? "El reporte está guardado, pero falta algo por subir: míralo arriba en Reportes" : "Sin cobertura: guardado en este dispositivo. Se manda solo en cuanto vuelva"); onCerrar();
    } catch (e) { setError(e.message); setPaso(""); }
  };
  const cerrar = () => {
    if (ocupado) return;
    if (gra.estado === "grabando") { if (!confirm("Estás grabando. ¿Cerrar y tirar la grabación?")) return; }
    else if ((gra.blob || fotos.length) && !confirm("¿Cerrar sin guardar? Se pierde" + (gra.blob ? " el audio" : fotos.length === 1 ? " la foto" : "n las fotos") + "; lo escrito se queda como borrador.")) return;
    onCerrar();
  };
  const ocupado = !!paso;
  const mv = useMovil(), camara = useRef(null);
  // (0.27.0) EN EL MÓVIL: primero contarlo (escribir, dictar, fotos o audio a un toque) y luego de quién es. En el PC, como siempre.
  if (mv) return <Ventana titulo="Reporte nuevo" onCerrar={cerrar} ancho={580}
    pie={<Boton tipo="amarillo" disabled={ocupado || gra.estado === "grabando" || (!f.texto.trim() && !dic.parcial && !gra.blob && !fotos.length)} onClick={guardar} style={{ width: "100%" }}>{paso || "Mandar"}</Boton>}>
    <Recuperado borr={borr} />
    {gra.estado === "grabando" ? <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16, padding: "26px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}><span style={{ width: 14, height: 14, borderRadius: "50%", background: ROJO, animation: "mdmLatido 1.2s ease-in-out infinite" }} /><span style={{ fontWeight: 800, fontSize: 38, fontVariantNumeric: "tabular-nums" }}>{mmss(gra.seg)}</span></div>
        <Boton tipo="amarillo" icono="parar" onClick={gra.parar} style={{ minWidth: 200 }}>Parar</Boton><style>{"@keyframes mdmLatido{0%,100%{opacity:1}50%{opacity:.25}}"}</style></div>
      : <><textarea rows={5} aria-label="Qué ha pasado" value={f.texto + (dic.parcial ? (f.texto ? " " : "") + dic.parcial : "")} onChange={e => setF({ ...f, texto: e.target.value })} readOnly={dic.on} placeholder="Cuéntalo: escríbelo, díctalo o graba un audio" style={{ ...tarea, fontSize: 17, lineHeight: 1.45, borderColor: dic.on ? AMARILLO : "var(--border)" }} />
        <Acciones ops={[dic.puede && { ic: dic.on ? "parar" : "micro", n: dic.on ? "Parar" : "Dictar", on: dic.on, no: ocupado, onClick: dic.on ? dic.parar : dic.empezar },
          { ic: "camara", n: fotos.length ? "Fotos · " + fotos.length : "Fotos", on: fotos.length > 0, no: ocupado || dic.on || fotos.length >= FOTOS_MAX, onClick: () => camara.current && camara.current() },
          gra.puede && !gra.blob && { ic: "onda", n: "Grabar audio", no: ocupado || dic.on, onClick: gra.empezar }]} /></>}
    {dic.error && <Aviso tipo="error">{dic.error}</Aviso>}{gra.error && <Aviso tipo="error">{gra.error}</Aviso>}
    <ElegirFotos fotos={fotos} setFotos={setFotos} disabled={ocupado} abrir={camara} />
    {gra.estado === "hecho" && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}><audio src={gra.url} controls style={{ width: "100%" }} />
      <div><Boton peque icono="basura" onClick={gra.quitar} disabled={ocupado}>Quitar el audio ({mmss(gra.seg)})</Boton></div></div>}
    <button type="button" role="switch" aria-checked={!!f.para_maggi} disabled={ocupado} onClick={() => setF({ ...f, para_maggi: !f.para_maggi })} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", fontFamily: "inherit", color: "var(--text)", cursor: "pointer",
      background: f.para_maggi ? MAGGI + "1c" : "transparent", border: "1px solid " + (f.para_maggi ? MAGGI + "88" : "var(--border)"), borderRadius: 14, padding: "12px 14px" }}>
      <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontWeight: 800, fontSize: 15.5 }}>Para Maggi</span><span style={{ display: "block", fontSize: 13.5, color: "var(--text-3)", lineHeight: 1.4, marginTop: 2 }}>Es un cambio o un fallo de la app</span></span>
      <span aria-hidden style={{ width: 48, height: 28, flex: "none", boxSizing: "border-box", borderRadius: 999, padding: 3, background: f.para_maggi ? MAGGI : "rgba(255,255,255,.14)" }}><span style={{ display: "block", width: 22, height: 22, borderRadius: "50%", background: "#fff", transform: f.para_maggi ? "translateX(20px)" : "none", transition: "transform .15s" }} /></span></button>
    {!f.para_maggi && <Grupo etiqueta="¿De qué negocio?"><div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
      {[{ id: "", nombre: "General" }, ...datos.negocios].map(n => <Chip key={n.id || "g"} on={f.negocio === n.id} c={n.color || AMARILLO} onClick={() => setF({ ...f, negocio: n.id })}>{n.nombre}</Chip>)}</div></Grupo>}
    <Campo etiqueta="Título (opcional)"><Entrada value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} placeholder="Ej.: Grabación en Carental" /></Campo>
    {error && <Aviso tipo="error">{error}</Aviso>}
  </Ventana>;
  return <Ventana titulo="Reporte nuevo" onCerrar={cerrar} ancho={580}
    pie={<Boton tipo="amarillo" disabled={ocupado || gra.estado === "grabando" || (!f.texto.trim() && !dic.parcial && !gra.blob && !fotos.length)} onClick={guardar} style={{ width: "100%" }}>{paso || "Guardar reporte"}</Boton>}>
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
        {dic.error && <div style={{ marginTop: 8, fontSize: 12.5, fontWeight: 400, color: ROJO }}>{dic.error}</div>}
      </Grupo>
      <Grupo etiqueta="Fotos" ayuda="Capturas de pantalla o fotos del sitio. Hasta 10.">
        <ElegirFotos fotos={fotos} setFotos={setFotos} disabled={ocupado} />
      </Grupo>
      <div style={{ display: "flex", alignItems: "center", gap: 12, background: f.para_maggi ? MAGGI + "14" : "transparent", border: "1px solid " + (f.para_maggi ? MAGGI + "66" : "var(--border)"), borderRadius: 12, padding: "10px 12px" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 14 }}>Para Maggi</div>
          <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.4 }}>Un cambio o un fallo de la app. Maggi lo hace y te deja aquí una nota con lo que hizo.</div></div>
        <Interruptor si={!!f.para_maggi} onCambio={v => setF({ ...f, para_maggi: v })} disabled={ocupado} />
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
  const [editar, setEditar] = useState(false);
  const ficha = useFicha("rmdm_borrador_reporte_" + r.id, r, x => ({ titulo: x.titulo || "", texto: x.texto || "", para_maggi: !!x.para_maggi }), { alRecuperar: () => setEditar(true) });
  const { f, setF, borr } = ficha;
  const [url, setUrl] = useState(null), [cargando, setCargando] = useState(false), [verTrans, setVerTrans] = useState(!r.resumen), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { if (r.estado !== "procesando") return; const t = setInterval(reportes.cargar, 8000); return () => clearInterval(t); }, [r.estado]);
  const escuchar = async () => { setCargando(true); try { setUrl(await urlAudio(r.id)); } catch (e) { setError(e.message); } finally { setCargando(false); } };
  const otraVez = async () => { setOcupado(true); setError(""); try { reportes.pon(await retranscribir(r.id)); } catch (e) { setError(e.message); } finally { setOcupado(false); } };
  const guardar = async (forzar) => {
    if (!ficha.hay) { borr.limpiar(); setEditar(false); return; }
    setOcupado(true); setError(""); ficha.sinChoque();
    try { const x = await api("reporte_guardar", { id: r.id, ...ficha.paraGuardar(forzar) }); borr.limpiar(); reportes.pon(x.reporte); setEditar(false); }
    catch (e) { if (!ficha.esChoque(e)) setError(e.message); } finally { setOcupado(false); }
  };
  const borrar = async () => {
    if (!confirm("¿Borrar este reporte" + (r.audio ? " y su audio" : "") + ((r.fotos || []).length ? " y sus fotos" : "") + "? No se puede deshacer.")) return;
    try { await api("reporte_borrar", { id: r.id }); reportes.quita(r.id); aviso("Reporte borrado"); onCerrar(); } catch (e) { setError(e.message); }
  };
  const caja = { background: "rgba(255,255,255,.03)", border: "1px solid var(--border)", borderRadius: 11, padding: "10px 12px", fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-line" };
  return <Ventana titulo={r.titulo || (n ? n.nombre : "Reporte")} onCerrar={onCerrar} ancho={620}
    pie={editar ? <div style={{ display: "flex", gap: 8 }}><Boton tipo="amarillo" disabled={ocupado} onClick={() => guardar()} style={{ flex: 1 }}>{ocupado ? "Guardando…" : "Guardar"}</Boton>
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
      <AvisoChoque ficha={ficha} ocupado={ocupado} onMio={() => guardar(true)} />
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}
