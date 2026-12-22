/* (15-12-2026, 4.120.0) IDEAS DE RDeRandom. Él: «un gestor de ideas para RDeRandom… que yo pueda aceptar las ideas,
 * editarlas, añadir las mías y meterlas en el calendario», y que sea el mismo en RandomStudio y en MDM Studio.
 * Las ideas viven en MDM Studio (nicho «rivals»; las de Claude llegan los lunes y jueves como «propuesta»). Aquí se leen y
 * se cambian con las acciones studio_ideas / studio_idea_guardar / studio_idea_borrar (api/mdm.js, MDM 0.9), con la firma
 * de este equipo y la sesión de Google de MDM. «Al calendario» crea el vídeo en el calendario de este perfil y apunta en
 * la idea qué vídeo es y para qué día (studio_video, studio_fecha). */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fuenteIdeas } from "./ideas_fuente";   // (4.144.0) MDM (RDeRandom y los negocios) o la copia del perfil
// (MDM Studio 0.12, 16-12) el guion por personajes de cada idea: se escribe solo al aceptarla o al añadirla (en el servidor,
// después de responder); aquí se ve, se edita y se puede rehacer. Él: «un guion base que me guíe» (él solo, a cámara).
import { useBorradorDe, Recuperado } from "./mdm/ui";
import { TextoDictable } from "./dictado";
import { GuionEscribiendose, Libreto, LibretoEditor, libretoListo, libretoPendiente, libretoParaGuardar, libretoReciente, libretoTexto, libretoVacio } from "./mdm/guion";
// (16-12, 4.143.0) series («Desbloqueando las Rankeds 1, 2, 3…») y el puntito rojo de «vídeo detectado»
import { candidatos, capDe, capitulosDe, conEtiqueta, detectar, esSerie, guardarCache, hecha, serieDe, siguienteCap } from "./ideas_series";

const FILTROS = [["propuesta", "Por revisar"], ["aprobada", "Aceptadas"], ["series", "Series"], ["calendario", "En el calendario"], ["descartada", "Descartadas"]];
const fechaCorta = (f) => f ? f.split("-").reverse().slice(0, 2).join("/") : "";
const Punto = ({ t }) => <span title={t || "Vídeo detectado"} style={{ display: "inline-block", width: 9, height: 9, borderRadius: 9, background: "var(--red, #EF4444)", flex: "none", boxShadow: "0 0 0 2px rgba(239,68,68,.25)" }} />;
/** El guion de un capítulo: el de la serie si lo tiene; si no, uno mínimo (así no se escribe uno con IA por capítulo). */
const libretoCap = (s, n) => libretoListo(s.libreto) ? { voces: s.libreto.voces, partes: s.libreto.partes, origen: "mano" }
  : { voces: ["Manu"], partes: [{ voz: 0, dice: s.titulo + " " + n + ".", hace: "Al empezar, un resumen rápido de cómo va la serie" }], origen: "mano" };
const hoyISO = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
const caja = { border: "1px solid var(--border)", borderRadius: 14, background: "var(--card-2)", padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8 };
const entrada = { width: "100%", boxSizing: "border-box", background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 9, padding: "8px 10px", color: "var(--text)", fontSize: 14, fontFamily: "inherit" };
const boton = (oro, peligro) => ({ padding: "7px 12px", borderRadius: 9, fontSize: 13, fontWeight: 700, cursor: "pointer",
  border: "1px solid " + (oro ? "var(--gold)" : "var(--border)"), background: oro ? "var(--gold)" : "transparent",
  color: oro ? "#1a1405" : peligro ? "#F87171" : "var(--text)" });

export function Editar({ idea, onCerrar, onGuardar, conIA = true }) {
  // (18-12) él: «como clicas fuera… se te va. Ya me ha pasado 2 veces a mitad de guion». Clicar fuera ya no cierra, y lo
  // escrito se guarda al momento como borrador en este equipo: si la ventana se cierra sin guardar, al volver está ahí.
  const [x, setX] = useState({ titulo: idea.titulo || "", gancho: idea.gancho || "", guion: idea.guion || "", formato: idea.formato || "", notas: idea.notas || "", lib: null, quitarLib: false });
  const lib = x.lib;   // el guion por personajes que se está editando (null = sin tocar)
  const setLib = (v) => setX(p => ({ ...p, lib: typeof v === "function" ? v(p.lib) : v }));
  const borr = useBorradorDe("ideas_borrador:" + (idea.id || "nueva"), x, setX);
  const inicial = useRef(x), cambiado = JSON.stringify(x) !== JSON.stringify(inicial.current);
  const cancelar = () => { if (cambiado && !window.confirm("¿Salir sin guardar? Se pierde lo que has cambiado.")) return; borr.limpiar(); onCerrar(); };
  const nueva = !idea.id, laSerie = esSerie(idea) || idea.__serie;
  const [serie, setSerie] = useState(!!laSerie), [caps, setCaps] = useState(idea.__serie ? 10 : 0);   // (4.143.0) idea nueva = serie
  const [guardando, setGuardando] = useState(false), [error, setError] = useState("");
  const guardar = async (extra = {}) => {
    if (x.titulo.trim().length < 2) { setError("Ponle un título"); return; }
    setGuardando(true); setError("");
    const { lib: _lib, quitarLib, ...campos } = x;
    // (18-12) «Borrar el guion» = libreto null (el servidor no lo vuelve a escribir: la idea ya estaba aprobada)
    try { await onGuardar({ ...campos, ...(quitarLib && !extra.rehacer_guion ? { libreto: null } : lib && !extra.rehacer_guion ? { libreto: libretoParaGuardar(lib) } : {}), ...extra }, nueva && serie ? { caps: Math.max(0, Math.min(30, Math.round(Number(caps) || 0))) } : null); borr.limpiar(); onCerrar(); } catch (e) { setError(e.message); setGuardando(false); }
  };
  const campo = (k, n, area) => <label style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, color: "var(--text-3)", fontWeight: 600 }}>{n}
    {area ? <TextoDictable rows={area} value={x[k]} onChange={v => setX(p => ({ ...p, [k]: v }))} style={{ ...entrada, resize: "vertical" }} />
      : <input value={x[k]} onChange={e => { const v = e.target.value; setX(p => ({ ...p, [k]: v })); }} style={entrada} />}</label>;
  // (19-12) en el móvil la barra de abajo (z 800) tapaba los botones: la ventana va por encima y respeta la zona segura
  return <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", zIndex: 900, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
    <div onClick={e => e.stopPropagation()} style={{ ...caja, background: "var(--card)", width: "min(560px, 100%)", maxHeight: "calc(100dvh - env(safe-area-inset-top, 0px) - 16px)", overflowY: "auto", borderRadius: "16px 16px 0 0", padding: "16px 16px calc(16px + env(safe-area-inset-bottom, 0px))", gap: 10 }}>
      <b style={{ fontSize: 16 }}>{laSerie && !nueva ? "Editar la serie" : nueva ? (serie ? "Serie nueva" : "Idea nueva") : "Editar idea"}</b>
      <Recuperado borr={borr} />
      {nueva && <div style={{ display: "flex", gap: 6 }}>
        {[[false, "Una idea"], [true, "Una serie"]].map(([v, n]) => <button key={n} type="button" onClick={() => setSerie(v)} style={{ ...boton(false), flex: 1,
          background: serie === v ? "rgba(212,175,55,.16)" : "transparent", borderColor: serie === v ? "var(--gold)" : "var(--border)" }}>{n}</button>)}
      </div>}
      {nueva && serie && <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Cada capítulo es una idea con el título de la serie y su número
        («{(x.titulo.trim() || "Desbloqueando las Rankeds") + " 1"}», «… 2»…). Ponle ese mismo nombre al vídeo al montarlo y el Studio lo detecta solo.</span>}
      {campo("titulo", serie ? "Título de la serie" : "Título")}
      {nueva && serie && <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-3)", fontWeight: 600 }}>Capítulos que crear ya
        <input type="number" min={0} max={30} value={caps} onChange={e => setCaps(e.target.value)} style={{ ...entrada, width: 80 }} />
        <span style={{ fontWeight: 400 }}>(luego puedes añadir más)</span></label>}
      {campo("gancho", "Gancho (lo primero que se ve o se dice)")}
      {campo("formato", "Formato (Short, vídeo largo…)")}
      {idea.id && !laSerie && <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12.5, color: "var(--text-3)", fontWeight: 600 }}>Guion por personajes
        {x.quitarLib ? <span style={{ fontWeight: 400, fontSize: 13.5, color: "#F87171" }}>El guion por personajes se borra entero al pulsar «Guardar».</span>
          : lib ? <LibretoEditor valor={lib} onCambio={setLib} />
          : libretoListo(idea.libreto) ? <Libreto libreto={idea.libreto} /> : <GuionEscribiendose libreto={idea.libreto} />}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {x.quitarLib && <button onClick={() => setX(p => ({ ...p, quitarLib: false }))} style={boton(false)}>No borrarlo</button>}
          {/* (18-12) él: «un botón de borrar guion completo… para borrarlo tengo que darle yo manualmente a todo» */}
          {!x.quitarLib && (lib || libretoListo(idea.libreto) || libretoPendiente(idea.libreto)) && <button onClick={() => {
            if (window.confirm("¿Borrar el guion por personajes entero? Se borra al pulsar «Guardar».")) setX(p => ({ ...p, lib: null, quitarLib: true })); }} style={boton(false, true)}>Borrar el guion</button>}
          {!x.quitarLib && !lib && <button onClick={() => setLib(libretoListo(idea.libreto) ? idea.libreto : libretoVacio())} style={boton(false)}>{libretoListo(idea.libreto) ? "Editar el guion" : "Escribirlo a mano"}</button>}
          {!x.quitarLib && lib && <button onClick={() => setLib(null)} style={boton(false)}>Deshacer los cambios</button>}
          {conIA && !x.quitarLib && <button disabled={guardando} onClick={() => { if (!lib || window.confirm("Vas a perder lo que has cambiado en el guion. ¿Rehacerlo con IA?")) guardar({ rehacer_guion: true }); }} style={boton(false)}>{libretoListo(idea.libreto) ? "Rehacer con IA" : "Escribirlo con IA"}</button>}
        </div></div>}
      {campo("guion", !conIA ? "Guion o puntos" : idea.id ? "Puntos o guion en texto (de aquí sale el de personajes)" : "Guion o puntos", Math.min(18, Math.max(4, String(x.guion || "").split("\n").length + 2 + Math.floor(String(x.guion || "").length / 90))))}
      {campo("notas", "Notas", 2)}
      {error && <span style={{ color: "#F87171", fontSize: 13 }}>{error}</span>}
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button onClick={cancelar} style={boton(false)}>Cancelar</button>
        {/* (18-12) él: «al añadir la idea, que ponga añadir idea con guion o añadir idea tal cual… el guion quiero hacerlo yo» */}
        {nueva && !serie && conIA ? <>
          <button onClick={() => guardar()} disabled={guardando} title="Se añade y la IA le escribe el guion por personajes" style={boton(false)}>{guardando ? "Guardando…" : "Añadir con guion"}</button>
          <button onClick={() => guardar({ sin_guion: true })} disabled={guardando} title="Se añade sin guion: lo escribes tú" style={boton(true)}>{guardando ? "Guardando…" : "Añadir tal cual"}</button>
        </> : <button onClick={() => guardar()} disabled={guardando} style={boton(true)}>{guardando ? "Guardando…" : "Guardar"}</button>}
      </div>
    </div>
  </div>;
}

/** El aviso rojo de una idea: «¿Es este vídeo el de esta idea?» (4.143.0) */
function Deteccion({ video, onSi, onNo, ocupado }) {
  return <div style={{ border: "1px solid rgba(239,68,68,.55)", background: "rgba(239,68,68,.07)", borderRadius: 10, padding: "9px 11px", display: "flex", flexDirection: "column", gap: 7 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 13, fontWeight: 700 }}><Punto /> Vídeo detectado</div>
    <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.45 }}>¿Es este vídeo el de esta idea? <b style={{ color: "var(--text)" }}>«{video.title}»</b>
      {" · "}{video.date ? "en el calendario el " + fechaCorta(video.date) : "en «Sin asignar» del calendario"}</div>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <button disabled={ocupado} onClick={onSi} style={boton(true)}>{ocupado ? "Guardando…" : "Sí, es este"}</button>
      <button disabled={ocupado} onClick={onNo} style={boton(false)}>No</button>
    </div>
  </div>;
}

/** «Buscar vídeo»: los montados del calendario que aún no son de ninguna idea, los más parecidos primero. */
function Buscar({ idea, videos, onElegir, onCerrar, ocupado }) {
  const lista = candidatos(idea, videos);
  return <div onClick={onCerrar} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.6)", zIndex: 900, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
    <div onClick={e => e.stopPropagation()} style={{ ...caja, background: "var(--card)", width: "min(560px, 100%)", maxHeight: "calc(90dvh - env(safe-area-inset-top, 0px))", overflowY: "auto", borderRadius: "16px 16px 0 0", padding: "16px 16px calc(16px + env(safe-area-inset-bottom, 0px))", gap: 10 }}>
      <b style={{ fontSize: 16 }}>¿Qué vídeo es «{idea.titulo}»?</b>
      <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Los vídeos montados del calendario que aún no son de ninguna idea. Los que más se parecen, primero.</span>
      {!lista.length && <span style={{ fontSize: 13.5, color: "var(--text-3)" }}>No hay vídeos montados libres en el calendario. Cuando montes el vídeo, entra solo en «Sin asignar».</span>}
      {lista.map(({ video: v, p }) => <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 10, borderTop: "1px solid var(--border)", paddingTop: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.title}</div>
          <div style={{ fontSize: 12, color: "var(--text-3)" }}>{[v.date ? "el " + fechaCorta(v.date) : "Sin asignar", p >= 0.75 ? "se parece mucho" : p >= 0.4 ? "se parece algo" : ""].filter(Boolean).join(" · ")}</div>
        </div>
        <button disabled={ocupado} onClick={() => onElegir(v)} style={boton(p >= 0.75)}>Es este</button>
      </div>)}
      <div style={{ display: "flex", justifyContent: "flex-end" }}><button onClick={onCerrar} style={boton(false)}>Cerrar</button></div>
    </div>
  </div>;
}

export default function IdeasRdr({ toast, alCalendario, videos = [], setVideos, quitarVideo, perfil = "rderandom", perfilNombre = "" }) {
  const F = useMemo(() => fuenteIdeas(perfil), [perfil]);
  const [ideas, setIdeas] = useState(null), [error, setError] = useState(""), [cargando, setCargando] = useState(false);
  const [filtro, setFiltro] = useState("propuesta"), [editando, setEditando] = useState(null), [fechando, setFechando] = useState(null), [abiertas, setAbiertas] = useState([]), [textos, setTextos] = useState([]);
  const [buscando, setBuscando] = useState(null), [ocupado, setOcupado] = useState(""), [varios, setVarios] = useState(null);
  const cargar = useCallback(async () => {
    setCargando(true); setError("");
    try { const d = await F.leer(); setIdeas(d.ideas || []); }
    catch (e) { setError(e.message); setIdeas(i => i || []); }
    setCargando(false);
  }, [F]);
  useEffect(() => { setIdeas(null); cargar(); }, [cargar]);
  useEffect(() => { if (ideas) guardarCache(ideas, perfil); }, [ideas]);   // eslint-disable-line react-hooks/exhaustive-deps   // para el puntito rojo de «Ideas» en la barra
  const escribiendo = (ideas || []).some(i => libretoReciente(i.libreto));
  useEffect(() => { if (!escribiendo) return; const t = setInterval(() => { F.leer().then(d => setIdeas(d.ideas || [])).catch(() => {}); }, 6000); return () => clearInterval(t); }, [escribiendo, F]);
  const ponerUna = (i) => setIdeas(xs => { const ys = (xs || []).filter(y => y.id !== i.id); return [i, ...ys]; });
  const guardar = async (base, campos) => {
    const r = await F.guardar({ ...(base.id ? { id: base.id } : {}), ...campos });
    ponerUna({ ...base, ...campos, ...(r || {}) });
    return r;
  };
  const enCal = (i) => !!i.studio_video;
  const dets = useMemo(() => detectar(ideas || [], videos), [ideas, videos]);
  const detDe = (id) => dets.find(d => d.idea.id === id);
  const series = useMemo(() => (ideas || []).filter(esSerie), [ideas]);
  const serieExiste = (i) => { const s = serieDe(i); return s && series.some(x => x.id === s); };
  // de cada serie, en «Aceptadas» sale solo el capítulo siguiente (el primero sin grabar ni en el calendario)
  const proximos = useMemo(() => {
    const m = new Set();
    for (const s of series) { const c = capitulosDe(s, ideas).find(i => i.estado === "aprobada" && !hecha(i) && !i.studio_video); if (c) m.add(c.id); }
    return m;
  }, [series, ideas]);
  const enFiltro = (i, f) => {
    if (esSerie(i)) return f === "series";
    if (f === "series") return false;
    if (f === "calendario") return enCal(i);
    if ((i.estado || "aprobada") !== f || enCal(i)) return false;
    if (f === "aprobada" && serieExiste(i) && !proximos.has(i.id) && !detDe(i.id)) return false;
    return true;
  };
  const lista = useMemo(() => (ideas || []).filter(i => enFiltro(i, filtro)).sort((a, b) => (detDe(b.id) ? 1 : 0) - (detDe(a.id) ? 1 : 0)), [ideas, filtro, dets, proximos]);   // eslint-disable-line
  const cuenta = (f) => (ideas || []).filter(i => enFiltro(i, f)).length;
  const conPunto = (f) => dets.some(d => enFiltro(d.idea, f) || (f === "series" && serieExiste(d.idea)));
  const aceptar = async (i) => { try { await guardar(i, { estado: "aprobada" }); toast("Aceptada: «" + i.titulo + "»"); } catch (e) { toast(e.message); } };
  const descartar = async (i) => { try { await guardar(i, { estado: "descartada" }); toast("Descartada"); } catch (e) { toast(e.message); } };
  const borrar = async (i) => {
    if (!window.confirm("¿Borrar la idea «" + i.titulo + "»? No se puede deshacer.")) return;
    try { await F.borrar(i.id); setIdeas(xs => xs.filter(y => y.id !== i.id)); toast("Idea borrada"); } catch (e) { toast(e.message); }
  };
  const pasar = async () => {
    const { idea, fecha } = fechando;
    let v = null;
    try {
      v = alCalendario({ title: idea.titulo, date: fecha, notes: [idea.gancho && "Gancho: " + idea.gancho, libretoTexto(idea.libreto) || idea.guion, idea.notas].filter(Boolean).join("\n\n") });
      await guardar(idea, { estado: "aprobada", studio_video: v.id, studio_fecha: fecha });
      setFechando(null); toast("«" + idea.titulo + "» al calendario el " + fecha.split("-").reverse().join("/"));
    } catch (e) { if (v && quitarVideo) quitarVideo(v.id); toast(e.message); }   // (22-12) si no se pudo apuntar en la idea, al reintentar salía dos veces
  };

  /* (4.143.0) «Sí, es este»: el vídeo montado se queda en el calendario (con el día de la tarjeta «Idea» si la había y él
   * no tenía día), esa tarjeta se quita, y la idea deja de esperar vídeo (pasa a «En el calendario» como grabada). */
  const confirmar = async (idea, v) => {
    setOcupado(idea.id);
    try {
      const t = idea.studio_video && idea.studio_video !== v.id ? videos.find(x => x.id === idea.studio_video) : null;
      const tarjeta = t && t.status === "idea" && !t.archivoLocal && !t.youtubeId ? t : null;
      const fecha = v.date || (tarjeta && tarjeta.date) || null;
      await guardar(idea, { studio_video: v.id, studio_fecha: fecha, etiquetas: conEtiqueta(idea, e => e === "hecha", "hecha") });
      setVideos(vs => vs.map(x => x.id !== v.id ? x : { ...x, ideaId: idea.id, ideasNo: (x.ideasNo || []).filter(y => y !== idea.id), updatedAt: Date.now(),
        ...(!x.date && tarjeta && tarjeta.date ? { date: tarjeta.date, ...(tarjeta.time ? { time: tarjeta.time } : {}) } : {}),
        ...(!x.notes && tarjeta && tarjeta.notes ? { notes: tarjeta.notes } : {}) }));
      if (tarjeta && quitarVideo) quitarVideo(tarjeta.id);
      setBuscando(null);
      toast("Hecho: «" + idea.titulo + "» ya es un vídeo, " + (fecha ? "en el calendario el " + fechaCorta(fecha) : "en «Sin asignar» del calendario"));
    } catch (e) { toast(e.message); }
    setOcupado("");
  };
  const rechazar = (idea, v) => {
    setVideos(vs => vs.map(x => x.id === v.id ? { ...x, ideasNo: [...(x.ideasNo || []).filter(y => y !== idea.id), idea.id], updatedAt: Date.now() } : x));
    toast("Vale: la idea sigue en Ideas y el vídeo, en el calendario");
  };

  /* Series: crear capítulos (uno o varios), borrar la serie. */
  const crearCaps = async (s, cuantos, todas = ideas) => {
    let n = siguienteCap(s, todas), creados = 0;
    setOcupado(s.id);
    try {
      for (let k = 0; k < cuantos; k++, n++) {
        const r = await F.guardar({ titulo: s.titulo + " " + n, gancho: s.gancho || "", guion: s.guion || "", formato: s.formato || "",
          estado: "aprobada", etiquetas: ["serie:" + s.id, "cap:" + n], libreto: libretoCap(s, n) });
        ponerUna({ etiquetas: ["serie:" + s.id, "cap:" + n], estado: "aprobada", titulo: s.titulo + " " + n, ...(r || {}) }); creados++;
      }
      const sr = await F.guardar({ id: s.id, etiquetas: conEtiqueta(s, e => /^ultimo:\d+$/.test(e), "ultimo:" + (n - 1)) });
      ponerUna({ ...s, ...(sr || {}), etiquetas: conEtiqueta(s, e => /^ultimo:\d+$/.test(e), "ultimo:" + (n - 1)) });
      toast(creados === 1 ? "Capítulo " + (n - 1) + " creado" : creados + " capítulos creados (hasta el " + (n - 1) + ")");
    } catch (e) { toast(e.message + (creados ? " (se crearon " + creados + ")" : "")); }
    setOcupado(""); setVarios(null);
  };
  const borrarSerie = async (s) => {
    const pend = capitulosDe(s, ideas).filter(c => !hecha(c) && !c.studio_video);
    if (!window.confirm("¿Borrar la serie «" + s.titulo + "»" + (pend.length ? " y sus " + pend.length + " capítulos sin grabar" : "") + "? Los ya grabados o en el calendario se quedan. No se puede deshacer.")) return;
    try {
      for (const c of pend) await F.borrar(c.id);
      await F.borrar(s.id);
      const fuera = new Set([s.id, ...pend.map(c => c.id)]);
      setIdeas(xs => xs.filter(y => !fuera.has(y.id))); toast("Serie borrada");
    } catch (e) { toast(e.message); cargar(); }
  };

  const tarjetaSerie = (s) => {   // (una función, no un componente: así el número de «+ Varios» no pierde el foco)
    const caps = capitulosDe(s, ideas), grabados = caps.filter(hecha).length, sig = siguienteCap(s, ideas);
    return <div key={s.id} style={caja}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>{s.titulo}</div>
        {s.gancho && <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 2 }}>{s.gancho}</div>}
        <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 4 }}>Serie · {caps.length} {caps.length === 1 ? "capítulo" : "capítulos"} · {grabados} {grabados === 1 ? "grabado" : "grabados"}</div>
      </div>
      {caps.length > 0 && <div style={{ display: "flex", flexDirection: "column" }}>
        {caps.map(c => { const d = detDe(c.id); return <div key={c.id} style={{ display: "flex", flexDirection: "column", gap: 6, borderTop: "1px solid var(--border)", padding: "6px 0" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5 }}>
            <b style={{ minWidth: 22, color: "var(--text-3)", flex: "none" }}>{capDe(c)}</b>
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.titulo}</span>
            {d && <Punto />}
            <span style={{ fontSize: 12, color: hecha(c) ? "#34D399" : "var(--text-3)", flex: "none" }}>{hecha(c) ? "Grabado" + (c.studio_fecha ? " · " + fechaCorta(c.studio_fecha) : "")
              : c.studio_video ? "En el calendario" + (c.studio_fecha ? " · " + fechaCorta(c.studio_fecha) : "") : c.estado === "descartada" ? "Descartado" : "Pendiente"}</span>
            {!hecha(c) && !d && c.estado === "aprobada" && <button onClick={() => setBuscando(c)} style={{ ...boton(false), padding: "3px 9px", fontSize: 12, flex: "none" }}>Buscar vídeo</button>}
          </div>
          {d && <Deteccion video={d.video} ocupado={ocupado === c.id} onSi={() => confirmar(c, d.video)} onNo={() => rechazar(c, d.video)} />}
        </div>; })}
      </div>}
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <button disabled={!!ocupado} onClick={() => crearCaps(s, 1)} style={boton(true)}>{ocupado === s.id ? "Creando…" : "+ Capítulo " + sig}</button>
        {varios && varios.id === s.id
          ? <><input type="number" min={1} max={30} value={varios.n} onChange={e => setVarios({ ...varios, n: e.target.value })} style={{ ...entrada, width: 70 }} />
            <button disabled={!!ocupado} onClick={() => crearCaps(s, Math.max(1, Math.min(30, Math.round(Number(varios.n) || 0))))} style={boton(false)}>Crear {Math.max(1, Math.min(30, Math.round(Number(varios.n) || 0)))}</button>
            <button onClick={() => setVarios(null)} style={boton(false)}>Cancelar</button></>
          : <button disabled={!!ocupado} onClick={() => setVarios({ id: s.id, n: 5 })} style={boton(false)}>+ Varios</button>}
        <button onClick={() => setEditando(s)} style={boton(false)}>Editar</button>
        <span style={{ flex: 1 }} />
        <button onClick={() => borrarSerie(s)} style={boton(false, true)}>Borrar</button>
      </div>
    </div>;
  };

  const nombreSerie = (i) => { const s = series.find(x => x.id === serieDe(i)); return s ? "capítulo " + capDe(i) + " de «" + s.titulo + "»" : ""; };
  return <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 860 }}>
    <div className="idr-cab" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 200 }}>
        <b style={{ fontSize: 17 }}>Ideas{perfilNombre ? " de " + perfilNombre : ""}</b>
        <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{perfil === "rderandom" ? "Las mismas que en MDM Studio. Claude deja 10 de RIVALS cada lunes y jueves en «Por revisar»."
          : F.mdm ? "Las mismas que en MDM Studio." : "Las de este perfil, en el PC y en el móvil. Ponle al vídeo montado el mismo nombre que la idea y se detecta solo."}</div>
      </div>
      <button onClick={cargar} disabled={cargando} style={boton(false)} title="Actualizar">{cargando ? "…" : "↻"}</button>
      <button onClick={() => setEditando({ __serie: true })} style={boton(false)}>+ Serie</button>
      <button onClick={() => setEditando({})} style={boton(true)}>+ Idea</button>
    </div>
    <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
      {FILTROS.map(([k, n]) => <button key={k} onClick={() => setFiltro(k)} style={{ ...boton(false), flex: "none", borderRadius: 99, fontSize: 12.5, display: "flex", alignItems: "center", gap: 6,
        background: filtro === k ? "rgba(212,175,55,.16)" : "transparent", borderColor: filtro === k ? "var(--gold)" : "var(--border)" }}>{n} {ideas ? "(" + cuenta(k) + ")" : ""}{conPunto(k) && <Punto />}</button>)}
    </div>
    {dets.length > 0 && !dets.some(d => enFiltro(d.idea, filtro) || (filtro === "series" && serieExiste(d.idea))) && <button onClick={() => setFiltro(serieExiste(dets[0].idea) && !enFiltro(dets[0].idea, "aprobada") ? "series" : enCal(dets[0].idea) ? "calendario" : "aprobada")}
      style={{ ...caja, flexDirection: "row", alignItems: "center", gap: 8, border: "1px solid rgba(239,68,68,.55)", cursor: "pointer", textAlign: "left", color: "var(--text)", fontSize: 13.5 }}>
      <Punto /> {dets.length === 1 ? "Hay un vídeo montado que parece una de tus ideas: «" + dets[0].idea.titulo + "». Tócalo para verlo." : "Hay " + dets.length + " vídeos montados que parecen tus ideas. Tócalo para verlos."}</button>}
    {error && <div style={{ ...caja, borderColor: "#7c5a12", color: "#F59E0B", fontSize: 13 }}>{error}{/sesión de Google/i.test(error) ? ". Entra una vez en MDM Studio desde este equipo para que el Studio pueda leer sus ideas." : ""}</div>}
    {ideas === null && <span style={{ color: "var(--text-3)", fontSize: 13 }}>Cargando ideas…</span>}
    {ideas && !lista.length && <span style={{ color: "var(--text-3)", fontSize: 13.5 }}>{filtro === "propuesta" ? "No hay ideas por revisar." : filtro === "series" ? "Aún no hay series. Crea una con «+ Serie»." : "Nada aquí."}</span>}
    {filtro === "series" && lista.map(tarjetaSerie)}
    {filtro !== "series" && lista.map(i => { const d = detDe(i.id); return <div key={i.id} style={{ ...caja, border: "1px solid " + (d ? "rgba(239,68,68,.55)" : "var(--border)") }}>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 15, fontWeight: 700, display: "flex", alignItems: "center", gap: 8 }}>{d && <Punto />}<span>{i.titulo}</span></div>
          {i.gancho && <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 2 }}>{i.gancho}</div>}
          <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 4 }}>
            {[nombreSerie(i), i.formato, i.origen === "claude" ? "de Claude" : i.origen === "manual" || i.origen === "manu" ? "tuya" : i.origen,
              hecha(i) ? "grabada" + (i.studio_fecha ? ", en el calendario el " + fechaCorta(i.studio_fecha) : ", en «Sin asignar»") : enCal(i) && i.studio_fecha ? "en el calendario el " + i.studio_fecha.split("-").reverse().join("/") : ""].filter(Boolean).join(" · ")}
          </div>
        </div>
      </div>
      {d && <Deteccion video={d.video} ocupado={ocupado === i.id} onSi={() => confirmar(i, d.video)} onNo={() => rechazar(i, d.video)} />}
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
        {i.estado === "aprobada" && !hecha(i) && !d && <button onClick={() => setBuscando(i)} style={boton(false)}>Buscar vídeo</button>}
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
    </div>; })}
    {buscando && <Buscar idea={buscando} videos={videos} ocupado={!!ocupado} onElegir={(v) => confirmar(buscando, v)} onCerrar={() => setBuscando(null)} />}
    {editando && <Editar idea={editando} conIA={F.conIA} onCerrar={() => setEditando(null)} onGuardar={async (campos, comoSerie) => {
      if (comoSerie) {   // (4.143.0) una serie: archivada (que el planificador de MDM no la coja como idea de un vídeo) + sus capítulos
        const s = await guardar({}, { ...campos, estado: "archivada", etiquetas: ["serie", "ultimo:0"] });
        const serie = { ...campos, estado: "archivada", etiquetas: ["serie", "ultimo:0"], ...(s || {}) };
        setFiltro("series");
        if (comoSerie.caps) await crearCaps(serie, comoSerie.caps, []); else toast("Serie creada");
        return;
      }
      await guardar(editando, editando.id ? campos : { ...campos, estado: "aprobada" });
      toast(editando.id ? "Idea guardada" : "Idea añadida");
    }} />}
  </div>;
}
