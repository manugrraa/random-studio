/* MDM Studio 0.3 (10-12-2026): IDEAS y VÍDEOS.
 *  - Ideas: el carrete de cada nicho (aprobadas), «Por revisar» (propuestas; ahí llegarán las 10 de los lunes y jueves)
 *    y «Usadas» (antes «Archivo», con las descartadas en su filtro). Contador por negocio: cuántas lleva hechas en esta vuelta. Las de Carental ya hechas vienen importadas.
 *  - Vídeos: el plan de publicación. Cada negocio tiene sus días fijos de subida; cada día es un hueco con su vídeo, del
 *    color de su fase (idea → guion listo → grabado → montado → revisado → subido). Él (10-12): «repartas las ideas por
 *    días y así también puedo ver si me queda algún vídeo por editar y para qué día». «Rellenar huecos» pone en cada día
 *    libre la siguiente idea del carrete con las reglas de §3 (la menos usada por ese negocio; la misma idea en otro
 *    negocio, a 30 días si se puede y nunca a menos de 3; eso último lo comprueba también el servidor).
 *  - «Revisado» lo marca solo Manu (el servidor lo rechaza a los demás). */
import React from "react";
import { api, leerPdf } from "./api";
import { useAlTimbre, useCarga } from "./vivo";   // (0.26.0) lo que cambia otro sale solo
import { AsignarIdea, asignarVarias, semanaTxt } from "./ideas_negocio";   // (0.19.0; 0.25.0 asignarVarias para «Añadir PDF» del negocio)
import { GuionEscribiendose, Libreto, LibretoEditor, libretoListo, libretoParaGuardar, libretoPendiente, libretoReciente, libretoTexto, libretoVacio } from "./guion";   // (0.12)
import { FiltrosIdeas, RevisarIdeas, VerIdea } from "./ideas_movil";   // (0.27.0)
import { CATEGORIAS, FilaCategorias, InvestigarMas, Pedidos, catDe, opsCat, pasaCat } from "./categorias";   // (0.33.0)
import { tiposDe } from "./nichos";
import { DeCarpeta, PasoMontaje, Reorganizar } from "./carpetas";   // (0.34.0) las carpetas de montaje del Studio
import { esMovil, useMovil, Plegable, useFicha, AvisoChoque, Recuperado, useAlVolver, ErrorCarga, AMARILLO, AMARILLO_SUAVE, Aviso, Boton, Campo, DIAS, Entrada, Grupo, Ic, Interruptor, ROJO, Selector, Tarjeta, Titulo, VERDE, Ventana, hace } from "./ui";
const { useState, useEffect, useMemo, useCallback } = React;

export const FASES = [
  { id: "idea", n: "Idea", c: "#A1A1AA" }, { id: "guion", n: "Guion listo", c: "#A78BFA" }, { id: "grabado", n: "Grabado", c: "#60A5FA" },
  { id: "montado", n: "Montado", c: "#FB923C" }, { id: "revisado", n: "Revisado", c: "#FACC15" }, { id: "subido", n: "Subido", c: "#2DD4BF" },
  // (0.8.12) él: «añadir otro apartado en la checklist que sea publicado… el de Ángel lo subimos al Drive, pero nadie lo publicó»
  { id: "publicado", n: "Publicado", c: "#22C55E" }];
export const FINAL = "publicado";
/** (0.8.12) Fotos y vídeos por igual: lo que cambia es la palabra. */
export const queEs = (v) => v && v.tipo === "foto" ? "foto" : "vídeo";
export const faseDe = (id) => FASES.find(f => f.id === id) || FASES[0];
const ordenFase = (id) => FASES.findIndex(f => f.id === id);
export const FORMATOS = ["Walkaround", "Antes y después", "POV", "Precio sorpresa", "Cliente real", "Preguntas y respuestas", "Tendencia o audio viral",
  "Detrás de las cámaras", "Comparativa", "Humor", "Lista o top"];

/* ---------------- fechas (texto AAAA-MM-DD, hora de aquí) */
export const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const deIso = (f) => { const [y, m, d] = f.split("-").map(Number); return new Date(y, m - 1, d); };
export const sumar = (f, n) => { const d = deIso(f); d.setDate(d.getDate() + n); return iso(d); };
export const lunes = (f) => { const d = deIso(f); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
export const fechaLarga = (f) => { const s = deIso(f).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }); return s.charAt(0).toUpperCase() + s.slice(1); };
export const fechaCorta = (f) => deIso(f).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
/** Un vídeo va tarde si su día ya pasó sin subirse, o si es para hoy o mañana y aún no está montado. */
export function tarde(v, hoy) {
  if (!v.fecha_subida || v.fase === FINAL) return false;
  if (v.fecha_subida < hoy) return true;
  return v.fecha_subida <= sumar(hoy, 1) && ordenFase(v.fase) < ordenFase("montado");
}

/** (0.8.12) Ya pasó su hora de publicar y nadie ha dicho si se publicó: toca preguntar «¿Se ha publicado?». */
export function porConfirmar(v, hoy, neg) {
  if (!v.fecha_subida || v.fase === FINAL || v.fecha_subida > hoy) return false;
  if (v.fecha_subida < hoy) return true;
  const ahora = new Date(), hm = String(ahora.getHours()).padStart(2, "0") + ":" + String(ahora.getMinutes()).padStart(2, "0");
  return hm >= (v.hora || (neg && neg.hora_publicar) || "13:00");
}
/** (0.8.12) «¿Has publicado?»: sí = Publicado; no = pasa al siguiente día de subida y lo que va detrás se corre. */
export function PreguntaPublicar({ v, cont, aviso, onHecho, grande }) {
  const [ocupado, setOcupado] = useState(false);
  const responder = async (si) => {
    setOcupado(true);
    try {
      const r = await api("publicacion_responder", { id: v.id, si });
      r.videos.forEach(x => cont.ponVideo(x));
      const yo = r.videos.find(x => x.id === v.id) || v;
      aviso(si ? "«" + v.titulo + "»: publicado" : "Pasa al " + fechaCorta(yo.fecha_subida) + (r.videos.length > 1 ? "; " + (r.videos.length - 1) + (r.videos.length === 2 ? " más se corre" : " más se corren") + " un día" : ""));
      if (onHecho) onHecho(si);
    } catch (e) { aviso(e.message); }
    setOcupado(false);
  };
  const mv = useMovil(), ancho = grande || mv ? { flex: 1, paddingLeft: 10, paddingRight: 10 } : undefined;
  return <div style={{ display: "flex", gap: 8, flexWrap: mv ? "nowrap" : "wrap" }}>
    <Boton peque={!grande} tipo="amarillo" icono="check" disabled={ocupado} onClick={() => responder(true)} style={ancho}>Sí, publicado</Boton>
    <Boton peque={!grande} disabled={ocupado} onClick={() => responder(false)} title="Pasa al siguiente día de subida y lo programado detrás se corre un día" style={ancho}>{mv ? "No, otro día" : "No: pasarlo al siguiente"}</Boton>
  </div>;
}

/** Ideas y vídeos de todo MDM Studio (lo comparten Inicio, Ideas y Vídeos). */
export function useContenido() {
  const { d, error, guardado, cargar, cambiar } = useCarga("contenido", () => api("contenido"));
  useAlVolver(cargar);
  const c = d ? { ideas: d.ideas, videos: d.videos, semanas: d.semanas || [], hoy: iso(new Date()) } : { ideas: null, videos: null, semanas: [], hoy: iso(new Date()) };
  // (0.26.0) antes, tocar «Sí» en el aviso del móvil con la app cerrada la dejaba en blanco: se quería cambiar una lista que
  // aún no había llegado. Ahora, si todavía no está, no se toca y se vuelve a pedir (useCarga).
  const en = (campo, fn) => cambiar(x => ({ ...x, [campo]: fn(x[campo] || []) }));
  const poner = (campo, y) => y && en(campo, xs => xs.some(x => x.id === y.id) ? xs.map(x => x.id === y.id ? y : x) : [...xs, y]);
  const ponIdea = (i) => poner("ideas", i), quitaIdea = (id) => en("ideas", xs => xs.filter(y => y.id !== id));
  const ponVideo = (v) => poner("videos", v), quitaVideo = (id) => en("videos", xs => xs.filter(y => y.id !== id));
  const ponVideos = (vs) => en("videos", () => vs);
  // (0.22.0) la semana de un negocio con su día de grabación y la respuesta a «¿Grabasteis?»
  const ponSemana = (s) => poner("semanas", s);
  // (0.12) las ideas cuyo guion se está escribiendo ahora mismo: se recogen solas en cuanto está (cada 5 s, hasta 3 min)
  const escribiendo = (c.ideas || []).filter(i => libretoReciente(i.libreto)).map(i => i.id).slice(0, 4).join(",");
  useEffect(() => {
    if (!escribiendo) return;
    const t = setInterval(() => { for (const id of escribiendo.split(",")) api("idea_ver", { id }).then(r => { if (r.idea && !libretoReciente(r.idea.libreto)) ponIdea(r.idea); }).catch(() => {}); }, 5000);
    return () => clearInterval(t);
  }, [escribiendo]);
  return { ...c, error, guardado, cargar, ponIdea, quitaIdea, ponVideo, quitaVideo, ponVideos, ponSemana };
}
/** Los negocios de la vista elegida (General y Mío: todos los que ve). */
export const negociosDeVista = (datos, vista) => vista === "general" || vista === "mio" ? datos.negocios : datos.negocios.filter(n => n.id === vista);

/** Cuántas veces ha usado cada idea cada negocio, y la vuelta en la que va (§3). */
export function usos(cont, neg) {
  const m = new Map();
  for (const v of cont.videos || []) if (v.negocio === neg.id && v.idea) m.set(v.idea, (m.get(v.idea) || 0) + 1);
  for (const i of neg.saltadas || []) m.set(i, (m.get(i) || 0) + 1);
  return m;
}
export function vuelta(cont, neg) {
  const carrete = (cont.ideas || []).filter(i => i.estado === "aprobada" && i.pulida && (!neg.nicho || !i.nicho || i.nicho === neg.nicho));   // (0.23.0) solo las pulidas
  if (!carrete.length) return { hechas: 0, total: 0, n: 1 };
  const u = usos(cont, neg), min = Math.min(...carrete.map(i => u.get(i.id) || 0));
  return { hechas: carrete.filter(i => (u.get(i.id) || 0) > min).length, total: carrete.length, n: min + 1 };
}

export function FaseChip({ id, peque }) { const f = faseDe(id);
  return <span style={{ fontSize: peque ? 11 : 12, fontWeight: 800, padding: peque ? "2px 7px" : "3px 9px", borderRadius: 999, background: f.c + "1F", color: f.c, border: "1px solid " + f.c + "55", whiteSpace: "nowrap" }}>{f.n}</span>; }
export function Chip({ on, c = AMARILLO, onClick, children }) {
  return <button type="button" onClick={onClick} style={{ flex: "none", padding: esMovil() ? "8px 14px" : "6px 12px", minHeight: esMovil() ? 44 : 36, boxSizing: "border-box", borderRadius: 999, fontSize: esMovil() ? 14 : 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
    background: on ? c + "26" : "transparent", color: on ? c : "var(--text-2)", border: "1px solid " + (on ? c + "66" : "var(--border)") }}>{children}</button>;
}
export function Pestanas({ valor, onCambio, ops }) {
  return <div style={{ display: "flex", gap: 4, background: "var(--card)", border: "1px solid var(--border)", borderRadius: 11, padding: 3 }}>
    {ops.map(([id, n, num]) => <button key={id} type="button" onClick={() => onCambio(id)} style={{ flex: 1, minWidth: 0, minHeight: esMovil() ? 44 : 38, borderRadius: 8, padding: "8px 6px", fontSize: esMovil() ? 14.5 : 13.5, fontWeight: 700, border: "none", cursor: "pointer", fontFamily: "inherit",
      display: "flex", alignItems: "center", justifyContent: "center", gap: 6, whiteSpace: "nowrap",
      background: valor === id ? AMARILLO_SUAVE : "transparent", color: valor === id ? AMARILLO : "var(--text-2)" }}>{n}
      {num ? <span style={{ fontSize: 11, fontWeight: 800, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 999, display: "inline-flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box",
        background: valor === id ? AMARILLO : "rgba(255,255,255,.12)", color: valor === id ? "#111" : "var(--text)" }}>{num}</span> : null}</button>)}
  </div>;
}
const tarea = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, width: "100%", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" };
const guardadoLS = (k, d) => { try { return localStorage.getItem(k) || d; } catch (e) { return d; } };
const guardaLS = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

/* ================================================================ VÍDEOS (plan de publicación) */
export function Videos({ datos, setDatos, admin, aviso, vista, pc, cont, yo }) {
  const [modo, setModo] = useState(() => guardadoLS("rmdm_videos_modo", "dias"));
  const [desde, setDesde] = useState(() => lunes(cont.hoy));
  const [abierto, setAbierto] = useState(null), [hueco, setHueco] = useState(null), [rellenando, setRellenando] = useState(false);
  const [confirmarRelleno, setConfirmarRelleno] = useState(false), [quitando, setQuitando] = useState(false), [organizar, setOrganizar] = useState(false), [reorg, setReorg] = useState(false);
  const negocios = negociosDeVista(datos, vista);
  const conConv = negocios.some(n => CONVERTIDORES.has(n.id));
  const ponModo = (m) => { setModo(m); guardaLS("rmdm_videos_modo", m); };
  if (!cont.videos) return <ErrorCarga error={cont.error} onReintentar={cont.cargar} />;
  const ids = new Set(negocios.map(n => n.id));
  const videos = cont.videos.filter(v => ids.has(v.negocio));
  const rellenar = async () => {
    setConfirmarRelleno(false); setRellenando(true);
    try {
      const r = await api("plan_rellenar", { negocio: negocios.length === 1 ? negocios[0].id : undefined, semanas: 2 });
      cont.ponVideos(r.videos.concat(cont.videos.filter(v => !r.videos.some(x => x.id === v.id) && !ids.has(v.negocio))));
      aviso(r.creados ? (r.creados === 1 ? "1 día rellenado" : r.creados + " días rellenados") + " con ideas del carrete" + (r.sin_idea.length ? "; en " + r.sin_idea.length + " no quedaba ninguna idea válida" : "")
        : r.sin_idea.length ? "No quedan ideas válidas para " + r.sin_idea.length + " días: apunta ideas nuevas en el carrete" : "Las 2 próximas semanas ya están llenas"
        + ((r.a_mano || []).length ? " (" + r.a_mano.join(", ") + " se rellena" + (r.a_mano.length > 1 ? "n" : "") + " a mano)" : ""));
    } catch (e) { aviso(e.message); }
    setRellenando(false);
  };
  const v = abierto && cont.videos.find(x => x.id === abierto);
  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <Titulo accion={!pc ? <Boton peque icono="ajustes" disabled={!negocios.length} onClick={() => setOrganizar(true)}>Organizar</Boton> : <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end" }}>
      <Boton peque icono="basura" disabled={!negocios.length} onClick={() => setQuitando(true)}>Quitar</Boton>
      <Boton peque icono="calendario" disabled={!negocios.length} onClick={() => setReorg(true)}>Reorganizar</Boton>
      <Boton peque tipo="amarillo" icono="rayo" disabled={rellenando || !negocios.length} onClick={() => setConfirmarRelleno(true)}>{rellenando ? "Rellenando…" : "Rellenar huecos"}</Boton></div>}>Vídeos</Titulo>
    <Pestanas valor={conConv && modo === "candidatos" ? modo : modo === "candidatos" ? "dias" : modo} onCambio={ponModo} ops={[["dias", "Por días"], ["fases", "Por fases"], ...(conConv ? [["candidatos", "Candidatos"]] : [])]} />
    {conConv && modo === "candidatos" ? <Candidatos negocios={negocios.filter(n => CONVERTIDORES.has(n.id))} cont={cont} admin={admin} aviso={aviso} onAbrir={setAbierto} /> :
     !negocios.length ? <Tarjeta><div style={{ color: "var(--text-3)", fontSize: 14 }}>{admin ? "Aún no hay negocios." : "Manu todavía no te ha abierto ningún negocio."}</div></Tarjeta>
      : modo === "dias" ? <PorDias negocios={negocios} videos={videos} cont={cont} desde={desde} setDesde={setDesde} pc={pc} onAbrir={setAbierto} onHueco={setHueco} multi={negocios.length > 1} />
      : <PorFases negocios={negocios} videos={videos} cont={cont} pc={pc} onAbrir={setAbierto} multi={negocios.length > 1} />}
    {v && <FichaVideo v={v} datos={datos} admin={admin} aviso={aviso} cont={cont} onCerrar={() => setAbierto(null)} />}
    {organizar && <Ventana titulo="Organizar el plan" onCerrar={() => setOrganizar(false)} ancho={440}>
      <Boton icono="rayo" tipo="amarillo" disabled={rellenando} onClick={() => { setOrganizar(false); setConfirmarRelleno(true); }} style={{ width: "100%" }}>{rellenando ? "Rellenando…" : "Rellenar los días libres"}</Boton>
      <div style={{ fontSize: 14, color: "var(--text-3)", lineHeight: 1.45, marginTop: -6 }}>Pone una idea del carrete en cada día sin vídeo de las 2 próximas semanas.</div>
      <Boton icono="calendario" onClick={() => { setOrganizar(false); setReorg(true); }} style={{ width: "100%" }}>Reorganizar los días</Boton>
      <div style={{ fontSize: 14, color: "var(--text-3)", lineHeight: 1.45, marginTop: -6 }}>Lo grabado y montado, uno por día de subida. Ves cómo queda antes de aplicarlo.</div>
      <Boton icono="basura" onClick={() => { setOrganizar(false); setQuitando(true); }} style={{ width: "100%" }}>Quitar vídeos del plan</Boton>
      <div style={{ fontSize: 14, color: "var(--text-3)", lineHeight: 1.45, marginTop: -6 }}>Eliges cuáles. Lo grabado o montado no se borra.</div></Ventana>}
    {confirmarRelleno && <Ventana titulo="Rellenar huecos" onCerrar={() => setConfirmarRelleno(false)} ancho={440}
      pie={<><Boton onClick={() => setConfirmarRelleno(false)} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="amarillo" icono="rayo" onClick={rellenar} style={{ flex: 1 }}>Rellenar</Boton></>}>
      <div style={{ fontSize: 14.5, color: "var(--text-2)", lineHeight: 1.5 }}>Pone una idea del carrete en cada día de subida que esté libre en las 2 próximas semanas{negocios.length === 1 ? " de " + negocios[0].nombre : ""}. Los días que ya tienen vídeo no se tocan.
        Si luego sobran, se quitan con «Quitar».
        {negocios.length > 1 && negocios.some(n => n.plan_modo === "manual") && <> Los que se llenan a mano ({negocios.filter(n => n.plan_modo === "manual").map(n => n.nombre).join(", ")}) no se tocan; si quieres rellenar uno de ellos con ideas, elígelo arriba y dale aquí.</>}</div></Ventana>}
    {reorg && <Reorganizar negocios={negocios} cont={cont} aviso={aviso} onCerrar={() => setReorg(false)} />}
    {quitando && <QuitarDelPlan videos={videos} negocios={negocios} cont={cont} aviso={aviso} multi={negocios.length > 1} onCerrar={() => setQuitando(false)} />}
    {hueco && <NuevoVideo base={hueco} datos={datos} setDatos={setDatos} aviso={aviso} cont={cont} onCerrar={() => setHueco(null)} onCreado={(id) => { setHueco(null); setAbierto(id); }} />}
  </div>;
}

/** (0.7.3) él: «un botón para quitar todas las ideas… porque a lo mejor le das sin querer a rellenar huecos… pero seleccionar
 * los que tú no quieras quitar». Salen los vídeos del plan desde hoy que no estén subidos, con las «Idea» ya marcadas; se
 * desmarcan los que se quedan. Las «Idea» se borran (su idea vuelve al carrete); lo grabado o montado no se pierde: pasa a
 * «Sin día de subida». */
function QuitarDelPlan({ videos, negocios, cont, aviso, multi, onCerrar }) {
  const lista = videos.filter(v => v.fecha_subida && v.fecha_subida >= cont.hoy && v.fase !== FINAL)
    .sort((a, b) => a.fecha_subida.localeCompare(b.fecha_subida) || String(a.negocio).localeCompare(String(b.negocio)));
  const [marcados, setMarcados] = useState(() => new Set(lista.filter(v => v.fase === "idea").map(v => v.id)));
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const cambia = (id) => setMarcados(m => { const n = new Set(m); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const nIdea = lista.filter(v => marcados.has(v.id) && v.fase === "idea").length, nOtros = marcados.size - nIdea;
  const quitar = async () => {
    setOcupado(true); setError("");
    try {
      const r = await api("plan_quitar", { ids: [...marcados] });
      const fuera = new Set(r.quitados || []), sinDia = new Set(r.sin_dia_ids || []);
      cont.ponVideos(cont.videos.filter(v => !fuera.has(v.id)).map(v => sinDia.has(v.id) ? { ...v, fecha_subida: null } : v));
      aviso([r.borrados && (r.borrados === 1 ? "1 idea quitada del plan" : r.borrados + " ideas quitadas del plan"),
        r.sin_dia && (r.sin_dia === 1 ? "1 vídeo pasa a «Sin día de subida»" : r.sin_dia + " vídeos pasan a «Sin día de subida»")].filter(Boolean).join("; ") || "Nada que quitar");
      onCerrar();
    } catch (e) { setError(e.message); setOcupado(false); }
  };
  const boton = (txt, ids) => <Boton peque tipo="nada" onClick={() => setMarcados(new Set(ids))}>{txt}</Boton>;
  return <Ventana titulo="Quitar del plan" onCerrar={onCerrar} ancho={540}
    pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton>
      <Boton tipo="peligro" icono="basura" disabled={ocupado || !marcados.size} onClick={quitar} style={{ flex: 1 }}>{ocupado ? "Quitando…" : marcados.size ? "Quitar " + marcados.size : "Quitar"}</Boton></>}>
    {!lista.length ? <div style={{ fontSize: 14, color: "var(--text-3)" }}>No hay vídeos en el plan desde hoy.</div>
      : <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.45 }}>Desmarca los que quieras dejar. Las ideas se quitan del plan y vuelven al carrete; lo grabado o montado no se borra: se queda sin día de subida.</div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>{boton("Todos", lista.map(v => v.id))}{boton("Solo ideas", lista.filter(v => v.fase === "idea").map(v => v.id))}{boton("Ninguno", [])}</div>
        <div style={{ display: "flex", flexDirection: "column", borderRadius: 12, border: "1px solid var(--border)", overflow: "hidden" }}>
          {lista.map((v, i) => { const on = marcados.has(v.id), neg = negocios.find(n => n.id === v.negocio);
            return <button key={v.id} type="button" onClick={() => cambia(v.id)} style={{ display: "flex", alignItems: "center", gap: 11, minHeight: 52, padding: "8px 12px", textAlign: "left",
              border: "none", borderTop: i ? "1px solid var(--border)" : "none", background: on ? "rgba(248,113,113,.07)" : "transparent", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
              <span style={{ width: 22, height: 22, borderRadius: 6, flex: "none", display: "flex", alignItems: "center", justifyContent: "center",
                border: "2px solid " + (on ? ROJO : "rgba(255,255,255,.25)"), background: on ? ROJO : "transparent", color: "#111" }}>{on && <Ic n="check" tam={13} />}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 700, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textDecoration: on ? "line-through" : "none", color: on ? "var(--text-3)" : "var(--text)" }}>{v.titulo}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>
                  {multi && neg && <span style={{ width: 7, height: 7, borderRadius: "50%", background: neg.color || "#A1A1AA", flex: "none" }} />}
                  {(multi && neg ? neg.nombre + " · " : "") + fechaLarga(v.fecha_subida)}</span></span>
              <FaseChip id={v.fase} peque /></button>; })}
        </div>
        {nOtros > 0 && <Aviso>{nOtros === 1 ? "1 vídeo marcado ya está grabado o montado: no se borra, pasa a «Sin día de subida»." : nOtros + " vídeos marcados ya están grabados o montados: no se borran, pasan a «Sin día de subida»."}</Aviso>}
        {error && <Aviso tipo="error">{error}</Aviso>}
      </div>}
  </Ventana>;
}

/* ---------------------------------------------------------------- (0.8.13) CANDIDATOS
 * Él: «analizar los vídeos que yo me descargo de Telepizza y que en MDM Studio… salgan esos vídeos con… la descripción…
 * yo no subo nada sin que no le dé el visto bueno a la jefa… si no se va a subir lo quitaré… y automáticamente se tiene
 * que borrar tanto del convertidor como de mi ordenador… sin posibilidad de recuperarlo». Lo bajado con el Convertidor de
 * redes de ese negocio sale aquí; «Programar» lo pone en el plan (como Montado: lo siguiente es el visto bueno = Revisado). */
export const CONVERTIDORES = new Set(["reachit-telepizzajaen"]);
const RED_N = { instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube" };
function Candidatos({ negocios, cont, admin, aviso, onAbrir }) {
  const [lista, setLista] = useState(null), [error, setError] = useState(""), [programar, setProgramar] = useState(null), [borrar, setBorrar] = useState(null);
  const cargar = useCallback(() => Promise.all(negocios.map(n => api("candidatos", { negocio: n.id }).then(r => r.candidatos.map(c => ({ ...c, negocio: n })))))
    .then(xs => { setLista(xs.flat()); setError(""); }).catch(e => setError(e.message)), [negocios.map(n => n.id).join()]);   // eslint-disable-line
  useEffect(() => { cargar(); }, [cargar]);
  useAlVolver(cargar);
  if (!lista) return error ? <ErrorCarga error={error} onReintentar={cargar} /> : <div style={{ color: "var(--text-3)", fontSize: 13.5 }}>Cargando lo bajado con el convertidor…</div>;
  // (lo programado y luego quitado del plan vuelve a salir como libre; la ficha manda sobre lo que dijo el servidor)
  const vDe = (c) => (cont.videos || []).find(v => v.convertido === c.id) || null;
  const libres = lista.filter(c => !vDe(c)), puestos = lista.filter(c => vDe(c));
  const tarjeta = (c) => { const v = vDe(c);
    return <Tarjeta key={c.id} pad={12}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12.5, color: "var(--text-3)" }}>
          <b style={{ color: "var(--text-2)" }}>{c.tipo === "foto" ? (c.fotos > 1 ? c.fotos + " fotos" : "Foto") : "Vídeo"}</b>
          <span>{[RED_N[c.red] || c.red, c.cuenta && "@" + String(c.cuenta).replace(/^@/, ""), c.publicado && "publicado el " + c.publicado].filter(Boolean).join(" · ")}</span></div>
        <Descripcion texto={c.texto} aviso={aviso} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {v ? <Boton peque tipo="amarillo" onClick={() => onAbrir(v.id)}>{v.fecha_subida ? "Programado: " + fechaCorta(v.fecha_subida) : "En el plan, sin día"}</Boton>
            : <Boton peque tipo="amarillo" icono="calendario" onClick={() => setProgramar(c)}>Programar</Boton>}
          {c.enlace && <a href={c.enlace} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque tipo="nada" icono="enlace">Ver el original</Boton></a>}
          <div style={{ flex: 1 }} />
          {admin && <Boton peque tipo="peligro" icono="basura" onClick={() => setBorrar(c)}>Quitar</Boton>}
        </div>
      </div></Tarjeta>; };
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ fontSize: 13, color: "var(--text-3)", lineHeight: 1.45 }}>Lo que bajas con el Convertidor de redes{negocios.length === 1 ? " de " + negocios[0].nombre : ""}. «Programar» lo pone en el plan para un día (como «Montado»: lo siguiente es el visto bueno, «Revisado»). La descripción se cambia en su ficha.</div>
    <Tarjeta pad={12}><ComoBajar plegado={lista.length > 0} /></Tarjeta>
    {libres.length > 0 && <div style={{ fontWeight: 800, fontSize: 14.5 }}>Por programar ({libres.length})</div>}
    {libres.map(tarjeta)}
    {puestos.length > 0 && <div style={{ fontWeight: 800, fontSize: 14.5, marginTop: 6 }}>Ya en el plan ({puestos.length})</div>}
    {puestos.map(tarjeta)}
    {programar && <ProgramarCandidato c={programar} cont={cont} aviso={aviso} onCerrar={() => setProgramar(null)} onHecho={(id) => { setProgramar(null); onAbrir(id); }} />}
    {borrar && <Ventana titulo="Borrar para siempre" onCerrar={() => setBorrar(null)} ancho={440}
      pie={<><Boton onClick={() => setBorrar(null)} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="peligro" icono="basura" style={{ flex: 1 }} onClick={async () => {
        const c = borrar; setBorrar(null);
        try { const r = await api("candidato_borrar", { negocio: c.negocio.id, id: c.id }); (r.quitados || []).forEach(id => cont.quitaVideo(id)); setLista(l => l.filter(x => x.id !== c.id));
          aviso("Borrado: el PC que lo bajó lo quitará de su disco y de Drive"); } catch (e) { aviso(e.message); } }}>Borrar para siempre</Boton></>}>
      <div style={{ fontSize: 14.5, color: "var(--text-2)", lineHeight: 1.5 }}>
        Se borra <b style={{ color: "var(--text)" }}>del todo</b>: de MDM Studio{vDe(borrar) ? " (también del plan)" : ""}, de la lista del convertidor, del disco del ordenador que lo bajó{borrar.por ? " (" + borrar.por + ")" : ""} y de su copia en Drive.
        <div style={{ marginTop: 8, color: ROJO, fontWeight: 700 }}>No se puede recuperar. Si luego lo quieres, tendrás que bajarlo otra vez.</div></div></Ventana>}
  </div>;
}
/** (0.8.14) Él: «no sé dónde está la ventana… dame un tutorial». Los pasos para bajar de la cuenta de Instagram (con su sesión)
 *  y que salga aquí. La sesión vive en un PC (manual convertidor-redes.md, «Instagram con sesión»). */
export function ComoBajar({ plegado }) {
  const [abierto, setAbierto] = useState(!plegado);
  const paso = (n, t) => <div style={{ display: "flex", gap: 9, alignItems: "flex-start" }}>
    <span style={{ width: 20, height: 20, borderRadius: 10, flex: "none", background: AMARILLO_SUAVE, color: AMARILLO, fontSize: 11.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", marginTop: 1 }}>{n}</span>
    <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.45 }}>{t}</span></div>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
    <button type="button" onClick={() => setAbierto(!abierto)} style={{ display: "flex", alignItems: "center", gap: 8, background: "none", border: "none", padding: 0, color: "var(--text)", cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
      <span style={{ flex: 1, fontWeight: 800, fontSize: 14 }}>Cómo bajar publicaciones de Instagram</span>
      <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{abierto ? "Ocultar" : "Ver los pasos"}</span></button>
    {abierto && <>
      {paso(1, <>En el <b style={{ color: "var(--text)" }}>PC</b>, abre RandomStudio y entra en el perfil <b style={{ color: "var(--text)" }}>Telepizza Jaén</b> (dentro de MDM).</>)}
      {paso(2, <>Menú <b style={{ color: "var(--text)" }}>Producción › Convertidor</b>.</>)}
      {paso(3, <>Arriba, en el recuadro de Instagram, toca <b style={{ color: "var(--text)" }}>Entrar en Instagram</b>. Se abre la ventana de Instagram: pon tu usuario y tu contraseña (el Studio no los ve). Se cierra sola al entrar. Solo hace falta una vez en ese PC.</>)}
      {paso(4, <>Pega el enlace de la cuenta (<b style={{ color: "var(--text)" }}>instagram.com/usuario</b>) y toca <b style={{ color: "var(--text)" }}>Descargar</b>: salen sus 12 últimas publicaciones («Cargar 12 más» para ver más).</>)}
      {paso(5, <>Marca las que quieras y toca <b style={{ color: "var(--text)" }}>Descargar</b>. Al acabar salen aquí, en <b style={{ color: "var(--text)" }}>Candidatos</b>, y al tocar un día libre de Telepizza en el plan.</>)}
      <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Desde el móvil también vale (RandomStudio › Telepizza Jaén › Convertidor): la cuenta la lee el PC que tiene la sesión, si está encendido. Un reel suelto baja sin sesión pegando su enlace.</div>
    </>}
  </div>;
}
/** La descripción tal cual (saltos de línea, emojis y hashtags), recortada si es larga, con «Copiar». */
export function Descripcion({ texto, aviso }) {
  const [entera, setEntera] = useState(false);
  const t = String(texto || ""), larga = t.length > 220 || t.split("\n").length > 4;
  if (!t.trim()) return <div style={{ fontSize: 13, color: "var(--text-3)" }}>Sin descripción.</div>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    <div style={{ fontSize: 13.5, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere", ...(larga && !entera ? { display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" } : {}) }}>{t}</div>
    <div style={{ display: "flex", gap: 8 }}>
      {larga && <Boton peque tipo="nada" onClick={() => setEntera(!entera)}>{entera ? "Ver menos" : "Ver entera"}</Boton>}
      <Boton peque tipo="nada" onClick={() => navigator.clipboard.writeText(t).then(() => aviso("Descripción copiada"), () => aviso("No se pudo copiar"))}>Copiar descripción</Boton></div>
  </div>;
}
function ProgramarCandidato({ c, cont, aviso, onCerrar, onHecho }) {
  const neg = c.negocio, dias = neg.dias_subida || [];
  // el primer día de subida libre desde hoy (si no hay días fijos, hoy)
  const libre = useMemo(() => { for (let k = 0; k < 60; k++) { const f = sumar(cont.hoy, k);
    if ((!dias.length || dias.includes(deIso(f).getDay())) && !(cont.videos || []).some(v => v.negocio === neg.id && v.fecha_subida === f)) return f; } return cont.hoy; }, []);   // eslint-disable-line
  const [fecha, setFecha] = useState(libre), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const tema = fecha && (neg.temas || {})[deIso(fecha).getDay()];
  const primera = String(c.texto || "").split("\n").map(x => x.trim()).find(Boolean) || "Publicación bajada";
  const crear = async () => {
    setOcupado(true); setError("");
    try { const r = await api("video_guardar", { negocio: neg.id, convertido: c.id, titulo: (tema ? tema + ": " : "") + primera.slice(0, 100), descripcion: c.texto || "", tipo: c.tipo, fase: "montado", fecha_subida: fecha || null });
      cont.ponVideo(r.video); aviso("Programado para el " + (fecha ? fechaCorta(fecha) : "plan")); onHecho(r.video.id); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  return <Ventana titulo="Programar" onCerrar={onCerrar} ancho={440}
    pie={<Boton tipo="amarillo" disabled={ocupado} onClick={crear} style={{ width: "100%" }}>{ocupado ? "Programando…" : "Programar"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.4 }}>{primera}</div>
      <Campo etiqueta="Día de subida" ayuda={tema ? "Ese día toca «" + tema + "»." : dias.length ? "Sale el primer día de subida libre." : ""}><Entrada type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></Campo>
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div></Ventana>;
}

/** Las semanas desde `desde`: cada día con sus huecos (negocio que sube ese día) y los vídeos que tiene. */
function semanasDe(negocios, videos, desde, n) {
  return Array.from({ length: n }, (_, s) => Array.from({ length: 7 }, (_, d) => {
    const fecha = sumar(desde, s * 7 + d), dia = deIso(fecha).getDay();
    const items = [];
    for (const neg of negocios) {
      const vs = videos.filter(v => v.negocio === neg.id && v.fecha_subida === fecha);
      if (vs.length) vs.forEach(v => items.push({ neg, v }));
      else if ((neg.dias_subida || []).includes(dia)) items.push({ neg, v: null, tema: (neg.temas || {})[dia] || "" });
    }
    return { fecha, items };
  }));
}
function PorDias({ negocios, videos, cont, desde, setDesde, pc, onAbrir, onHueco, multi }) {
  const semanas = semanasDe(negocios, videos, desde, pc ? 3 : 2);
  const sinDia = videos.filter(v => !v.fecha_subida && v.fase !== FINAL);
  const hasta = sumar(desde, (pc ? 3 : 2) * 7 - 1);
  const rango = deIso(desde).toLocaleDateString("es-ES", { day: "numeric", month: "short" }) + " – " + deIso(hasta).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
  const pendientes = videos.filter(v => v.fecha_subida && v.fecha_subida >= cont.hoy && v.fase !== FINAL);
  const porFase = FASES.filter(f => f.id !== FINAL).map(f => [f, pendientes.filter(v => v.fase === f.id).length]).filter(x => x[1]);
  const nav = <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
    <Boton peque tipo="normal" icono="izq" onClick={() => setDesde(sumar(desde, -7))} style={{ padding: "7px 10px" }} />
    <div style={{ flex: 1, textAlign: "center", fontWeight: 700, fontSize: 14 }}>{rango}</div>
    {desde !== lunes(cont.hoy) && <Boton peque tipo="nada" onClick={() => setDesde(lunes(cont.hoy))}>Hoy</Boton>}
    <Boton peque tipo="normal" icono="der" onClick={() => setDesde(sumar(desde, 7))} style={{ padding: "7px 10px" }} />
  </div>;
  const resumen = porFase.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", fontSize: 12.5, color: "var(--text-3)" }}>
    <span>Por subir:</span>{porFase.map(([f, n]) => <span key={f.id} style={{ color: f.c, fontWeight: 700 }}>{n} {f.n.toLowerCase()}</span>)}</div>;
  const ficha = (it, i, compacto) => {
    if (!it.v) return <button key={"h" + it.neg.id + i} type="button" onClick={() => onHueco({ negocio: it.neg.id, fecha: it.fecha, tema: it.tema })} style={{ display: "flex", alignItems: "center", gap: 7, width: "100%", textAlign: "left",
      minHeight: compacto ? undefined : 46, padding: compacto ? "6px 7px" : "9px 12px", borderRadius: compacto ? 10 : 12, border: "1px dashed rgba(255,255,255,.18)", background: "transparent", color: "var(--text-3)", fontSize: compacto ? 11.5 : 14.5, cursor: "pointer", fontFamily: "inherit" }}>
      {multi && <span style={{ width: 8, height: 8, borderRadius: "50%", background: it.neg.color || "#A1A1AA", flex: "none" }} />}<Ic n="mas" tam={13} />{compacto ? (it.tema || "Libre") : (multi ? it.neg.nombre + ": " : "") + (it.tema ? it.tema + " (sin publicación)" : "sin publicación")}</button>;
    const f = faseDe(it.v.fase), late = tarde(it.v, cont.hoy);
    return <button key={it.v.id} type="button" onClick={() => onAbrir(it.v.id)} style={{ display: "flex", flexDirection: compacto ? "column" : "row", alignItems: compacto ? "stretch" : "center", gap: compacto ? 4 : 9, width: "100%", textAlign: "left",
      minHeight: compacto ? undefined : 50, padding: compacto ? "6px 7px" : "9px 12px", borderRadius: compacto ? 10 : 12, border: "1px solid " + (late ? "rgba(248,113,113,.55)" : f.c + "44"), borderLeft: "3px solid " + f.c, background: late ? "rgba(248,113,113,.08)" : f.c + "10",
      color: "var(--text)", cursor: "pointer", fontFamily: "inherit", minWidth: 0 }}>
      <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6 }}>
        {multi && <span style={{ width: 8, height: 8, borderRadius: "50%", background: it.neg.color || "#A1A1AA", flex: "none" }} />}
        <span style={{ fontWeight: 700, fontSize: compacto ? 12 : 15, overflow: "hidden", textOverflow: "ellipsis", lineHeight: 1.3, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{it.v.tipo === "foto" ? "Foto · " : ""}{it.v.titulo}</span></div>
      <span style={{ fontSize: compacto ? 10.5 : 12, fontWeight: 800, color: late ? ROJO : f.c, whiteSpace: "nowrap" }}>{late && !compacto ? "Va tarde · " : ""}{f.n}</span>
    </button>;
  };
  if (pc) return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    {nav}{resumen}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: 6 }}>
      {DIAS.map(d => <div key={d.d} style={{ fontSize: 11.5, fontWeight: 800, color: "var(--text-3)", textAlign: "center", padding: "2px 0" }}>{d.n}</div>)}
      {semanas.flat().map(dia => { const esHoy = dia.fecha === cont.hoy;
        return <div key={dia.fecha} style={{ minHeight: 104, borderRadius: 12, padding: 6, display: "flex", flexDirection: "column", gap: 5, background: esHoy ? AMARILLO_SUAVE : "rgba(255,255,255,.025)",
          border: "1px solid " + (esHoy ? "rgba(250,204,21,.45)" : "var(--border)"), opacity: dia.fecha < cont.hoy ? .6 : 1 }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: esHoy ? AMARILLO : "var(--text-2)", padding: "0 2px" }}>{deIso(dia.fecha).getDate()}</div>
          {dia.items.map((it, i) => ficha({ ...it, fecha: dia.fecha }, i, true))}
        </div>; })}
    </div>
    {sinDia.length > 0 && <SinDia videos={sinDia} negocios={negocios} onAbrir={onAbrir} multi={multi} />}
  </div>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    {nav}{resumen}
    {semanas.flat().filter(d => d.items.length || d.fecha === cont.hoy).map(dia => { const esHoy = dia.fecha === cont.hoy;
      return <div key={dia.fecha} style={{ display: "flex", flexDirection: "column", gap: 6, opacity: dia.fecha < cont.hoy ? .6 : 1 }}>
        <div style={{ fontSize: 14, fontWeight: 800, color: esHoy ? AMARILLO : "var(--text-2)", padding: "6px 2px 0" }}>{esHoy ? "Hoy · " : ""}{fechaLarga(dia.fecha)}</div>
        {dia.items.length ? dia.items.map((it, i) => ficha({ ...it, fecha: dia.fecha }, i, false)) : <div style={{ fontSize: 12.5, color: "var(--text-3)", padding: "0 2px" }}>Hoy no se sube nada.</div>}
      </div>; })}
    {sinDia.length > 0 && <SinDia videos={sinDia} negocios={negocios} onAbrir={onAbrir} multi={multi} />}
  </div>;
}
function SinDia({ videos, negocios, onAbrir, multi }) {
  return <Tarjeta pad={12}>
    <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 8 }}>Sin día de subida</div>
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {videos.map(v => { const neg = negocios.find(n => n.id === v.negocio);
        return <button key={v.id} type="button" onClick={() => onAbrir(v.id)} style={{ display: "flex", alignItems: "center", gap: 8, textAlign: "left", padding: "8px 10px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
          {multi && neg && <span style={{ width: 8, height: 8, borderRadius: "50%", background: neg.color || "#A1A1AA", flex: "none" }} />}
          <span style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.titulo}</span>
          <span style={{ fontSize: 11.5, color: "var(--text-3)", flex: "none" }}>{v.carpeta_info ? <PasoMontaje v={v} /> : v.semana ? "semana del " + fechaCorta(v.semana) : "en espera"}</span><FaseChip id={v.fase} peque /></button>; })}
    </div></Tarjeta>;
}
function PorFases({ negocios, videos, cont, pc, onAbrir, multi }) {
  const [fase, setFase] = useState(() => guardadoLS("rmdm_videos_fase", "pendientes"));
  const [verSubidos, setVerSubidos] = useState(false);
  const orden = (a, b) => (a.fecha_subida || "9999").localeCompare(b.fecha_subida || "9999");
  const tarjeta = (v) => { const neg = negocios.find(n => n.id === v.negocio), late = tarde(v, cont.hoy);
    return <Tarjeta key={v.id} pad={10} onClick={() => onAbrir(v.id)} style={{ borderLeft: "3px solid " + faseDe(v.fase).c, ...(late ? { borderColor: "rgba(248,113,113,.55)", borderLeftColor: faseDe(v.fase).c } : {}) }}>
      <div style={{ fontWeight: 700, fontSize: 13.5, lineHeight: 1.3 }}>{v.titulo}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 5, fontSize: 12, color: late ? ROJO : "var(--text-3)", flexWrap: "wrap" }}>
        {multi && neg && <><span style={{ width: 8, height: 8, borderRadius: "50%", background: neg.color || "#A1A1AA" }} />{neg.nombre} · </>}
        {v.fecha_subida ? fechaCorta(v.fecha_subida) : "Sin día"}{late ? " · va tarde" : ""}{!pc && <span style={{ marginLeft: "auto" }}><FaseChip id={v.fase} peque /></span>}</div>
    </Tarjeta>; };
  if (pc) {
    const cols = FASES.filter(f => verSubidos || f.id !== FINAL);
    return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-2)", alignSelf: "flex-end" }}>Ver los publicados <Interruptor si={verSubidos} onCambio={setVerSubidos} /></label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(" + cols.length + ", minmax(0,1fr))", gap: 8, alignItems: "start" }}>
        {cols.map(f => { const xs = videos.filter(v => v.fase === f.id).sort(orden);
          return <div key={f.id} style={{ display: "flex", flexDirection: "column", gap: 7, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 800, fontSize: 13, padding: "2px 2px" }}><span style={{ width: 9, height: 9, borderRadius: "50%", background: f.c }} />{f.n}<span style={{ color: "var(--text-3)", fontWeight: 600 }}>{xs.length}</span></div>
            {(f.id === FINAL ? xs.slice(-30).reverse() : xs).map(tarjeta)}</div>; })}
      </div></div>;
  }
  const xs = videos.filter(v => fase === "pendientes" ? v.fase !== FINAL : v.fase === fase).sort(orden);
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "flex", gap: 5, overflowX: "auto", paddingBottom: 2 }}>
      <Chip on={fase === "pendientes"} onClick={() => { setFase("pendientes"); guardaLS("rmdm_videos_fase", "pendientes"); }}>Por subir</Chip>
      {FASES.map(f => { const n = videos.filter(v => v.fase === f.id).length; return <Chip key={f.id} c={f.c} on={fase === f.id} onClick={() => { setFase(f.id); guardaLS("rmdm_videos_fase", f.id); }}>{f.n} · {n}</Chip>; })}
    </div>
    {!xs.length && <div style={{ color: "var(--text-3)", fontSize: 13.5 }}>Nada aquí.</div>}
    {(fase === FINAL ? xs.reverse() : xs).map(tarjeta)}
  </div>;
}

/** Hueco vacío (o «Nuevo vídeo»): las ideas que tocan según el carrete, o un título a mano. */
function NuevoVideo({ base, datos, setDatos, aviso, cont, onCerrar, onCreado }) {
  const [negocio, setNegocio] = useState(base.negocio || (datos.negocios[0] || {}).id);
  const [fecha, setFecha] = useState(base.fecha || "");
  const [tipo, setTipo] = useState("video");   // (0.8.12) fotos y vídeos por igual
  const [cands, setCands] = useState(null), [titulo, setTitulo] = useState(base.tema ? base.tema + ": " : ""), [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [saltada, setSaltada] = useState(null);
  useEffect(() => { if (!negocio) return; let vale = true; setCands(null);   // (0.26.0) si se cambia de negocio deprisa, la respuesta del anterior no cuenta
    api("siguiente_idea", { negocio, fecha }).then(r => vale && setCands(r.candidatas || [])).catch(e => { if (vale) { setError(e.message); setCands([]); } });
    return () => { vale = false; }; }, [negocio, fecha]);
  const crear = async (idea) => {
    setOcupado(true); setError("");
    try { const r = await api("video_guardar", { negocio, fecha_subida: fecha || null, tipo, ...(idea ? { idea } : { titulo }) }); cont.ponVideo(r.video); aviso(tipo === "foto" ? "Foto apuntada" : "Vídeo apuntado"); onCreado(r.video.id); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  const saltar = async (idea) => {
    try { const r = await api("idea_saltar", { negocio, idea }); setDatos({ ...datos, negocios: r.negocios }); setCands(c => c.filter(x => x.idea !== idea)); setSaltada(idea); aviso("Saltada para este negocio en esta vuelta"); }
    catch (e) { aviso(e.message); }
  };
  // (0.8.3) «No pega» se puede deshacer (el servidor ya lo admitía con «quitar»)
  const deshacerSalto = async () => {
    const idea = saltada; if (!idea) return;
    try { const r = await api("idea_saltar", { negocio, idea, quitar: true }); setDatos({ ...datos, negocios: r.negocios }); setSaltada(null);
      const x = await api("siguiente_idea", { negocio, fecha }); setCands(x.candidatas || []); aviso("Vuelve a estar entre las que tocan"); }
    catch (e) { aviso(e.message); }
  };
  const neg = datos.negocios.find(n => n.id === negocio);
  // (0.8.14) Él: «Nueva publicación Telepizza Jaén… yo no sé dónde está». En un negocio con convertidor lo primero es lo
  // bajado de Instagram/TikTok (los candidatos sin programar), y si no hay nada, cómo bajarlo.
  const conConv = CONVERTIDORES.has(negocio);
  const [bajados, setBajados] = useState(null);
  useEffect(() => { setBajados(null); if (!conConv) return; let vale = true;
    api("candidatos", { negocio }).then(r => vale && setBajados((r.candidatos || []).filter(c => !(cont.videos || []).some(v => v.convertido === c.id)))).catch(() => vale && setBajados([]));
    return () => { vale = false; }; }, [negocio]);   // eslint-disable-line
  const usarBajado = async (c) => {
    setOcupado(true); setError("");
    const tema = fecha && (neg && neg.temas || {})[deIso(fecha).getDay()];
    const primera = String(c.texto || "").split("\n").map(x => x.trim()).find(Boolean) || "Publicación bajada";
    try { const r = await api("video_guardar", { negocio, convertido: c.id, titulo: (tema ? tema + ": " : "") + primera.slice(0, 100), descripcion: c.texto || "", tipo: c.tipo, fase: "montado", fecha_subida: fecha || null });
      cont.ponVideo(r.video); aviso("Programado para el " + (fecha ? fechaCorta(fecha) : "plan")); onCreado(r.video.id); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  return <Ventana titulo={"Nueva publicación" + (neg ? " · " + neg.nombre : "")} onCerrar={onCerrar} ancho={540}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {!conConv && <Pestanas valor={tipo} onCambio={setTipo} ops={[["video", "Vídeo"], ["foto", "Foto"]]} />}
      {base.tema && <div style={{ fontSize: 13.5, color: "var(--text-2)" }}>Tema de ese día: <b style={{ color: AMARILLO }}>{base.tema}</b></div>}
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.3fr) minmax(0,1fr)", gap: 10 }}>
        <Campo etiqueta="Negocio"><Selector value={negocio || ""} onChange={e => setNegocio(e.target.value)}>{datos.negocios.map(n => <option key={n.id} value={n.id}>{n.nombre}</option>)}</Selector></Campo>
        <Campo etiqueta="Día de subida"><Entrada type="date" value={fecha} onChange={e => setFecha(e.target.value)} /></Campo>
      </div>
      {conConv && <div>
        <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>Lo bajado con el convertidor</div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", marginBottom: 8, lineHeight: 1.4 }}>Elige qué se publica ese día. Entra como «Montado»: lo siguiente es el visto bueno.</div>
        {!bajados ? <div style={{ color: "var(--text-3)", fontSize: 13 }}>Buscando…</div> : !bajados.length ? <ComoBajar /> :
          <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 320, overflowY: "auto" }}>
            {bajados.map((c, i) => { const primera = String(c.texto || "").split("\n").map(x => x.trim()).find(Boolean) || "Sin descripción";
              return <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 10px", borderRadius: 11, border: "1px solid " + (i === 0 ? "rgba(250,204,21,.45)" : "var(--border)"), background: i === 0 ? "rgba(250,204,21,.06)" : "transparent" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{primera}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 2 }}>{[c.tipo === "foto" ? (c.fotos > 1 ? c.fotos + " fotos" : "Foto") : "Vídeo", RED_N[c.red] || c.red, c.cuenta && "@" + String(c.cuenta).replace(/^@/, ""), c.publicado && "publicado el " + c.publicado].filter(Boolean).join(" · ")}</div></div>
                {c.enlace && <a href={c.enlace} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque tipo="nada">Ver</Boton></a>}
                <Boton peque tipo={i === 0 ? "amarillo" : "normal"} disabled={ocupado} onClick={() => usarBajado(c)}>Usar</Boton></div>; })}
          </div>}
      </div>}
      {conConv && <Pestanas valor={tipo} onCambio={setTipo} ops={[["video", "Vídeo"], ["foto", "Foto"]]} />}
      <div>
        <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 4 }}>{conConv ? "O una idea del carrete (para grabarla)" : "Las que tocan del carrete"}</div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", marginBottom: 8, lineHeight: 1.4 }}>Primero las que {neg ? neg.nombre : "este negocio"} no ha hecho nunca; la misma idea en otro negocio, a 30 días si se puede (y nunca a menos de 3).</div>
        {saltada && <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8, fontSize: 13, color: "var(--text-2)" }}>
          <span style={{ flex: 1 }}>Has saltado «{((cont.ideas || []).find(x => x.id === saltada) || {}).titulo || "una idea"}».</span><Boton peque tipo="nada" onClick={deshacerSalto}>Deshacer</Boton></div>}
        {!cands ? <div style={{ color: "var(--text-3)", fontSize: 13 }}>Buscando…</div> : !cands.length ? <Aviso>No queda ninguna idea válida para ese día. Apunta ideas nuevas en el carrete o escribe el título abajo.</Aviso> :
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {cands.slice(0, 5).map((c, i) => { const idea = (cont.ideas || []).find(x => x.id === c.idea); if (!idea) return null;
              return <div key={c.idea} style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 10px", borderRadius: 11, border: "1px solid " + (i === 0 ? "rgba(250,204,21,.45)" : "var(--border)"), background: i === 0 ? "rgba(250,204,21,.06)" : "transparent" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>{idea.titulo}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 2 }}>{c.usos ? "Hecha " + c.usos + (c.usos === 1 ? " vez" : " veces") : "Nunca hecha aquí"}{c.dist != null ? " · en otro negocio a " + c.dist + " días" : ""}</div></div>
                <Boton peque tipo="nada" title="Para este negocio no pega: se salta en esta vuelta" onClick={() => saltar(c.idea)}>No pega</Boton>
                <Boton peque tipo={i === 0 ? "amarillo" : "normal"} disabled={ocupado} onClick={() => crear(c.idea)}>Usar</Boton></div>; })}
          </div>}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "flex-end", paddingTop: 12, borderTop: "1px solid var(--border)" }}>
        <div style={{ flex: 1, minWidth: 0 }}><Campo etiqueta="O sin idea del carrete, con un título"><Entrada value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Lo que se va a grabar" /></Campo></div>
        <Boton peque disabled={ocupado || titulo.trim().length < 2} onClick={() => crear(null)} style={{ marginBottom: 4 }}>Apuntar</Boton>
      </div>
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}

/** (0.7.3) él: «las fases… que no sean literalmente botones, que sea una lista y que se vaya tachando lo que esté hecho o que
 * se marque por dónde va». Lo hecho, tachado con su check; la fase en la que está, resaltada con «Ahora»; lo que falta, en
 * gris. Tocar una fila la marca como la fase actual (también para volver atrás). */
function ListaFases(p) { return useMovil() ? <FasesMovil {...p} /> : <TodasFases {...p} />; }
/** (0.27.0) En el móvil: por dónde va y un botón para pasarlo a la siguiente. La lista entera, plegada (para volver atrás o saltarse una). */
function FasesMovil(p) {
  const ia = ordenFase(p.actual), ahora = FASES[ia], sig = FASES[ia + 1], manu = sig && sig.id === "revisado" && !p.admin;
  return <div style={{ display: "flex", flexDirection: "column", gap: 10, fontWeight: 400 }}>
    <div style={{ padding: "12px 14px", borderRadius: 14, border: "1px solid " + ahora.c + "66", background: ahora.c + "14", display: "flex", flexDirection: "column", gap: 11 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}><span style={{ fontSize: 19, fontWeight: 800, color: ahora.c }}>{ahora.n}</span><span style={{ marginLeft: "auto", fontSize: 13, color: "var(--text-3)" }}>{ia + 1} de {FASES.length}</span></div>
      <div style={{ display: "flex", gap: 4 }}>{FASES.map((x, i) => <span key={x.id} style={{ flex: 1, height: 5, borderRadius: 3, background: i <= ia ? ahora.c : "rgba(255,255,255,.12)" }} />)}</div>
      {sig && (manu ? <div style={{ fontSize: 14, color: "var(--text-2)" }}>Lo siguiente es la revisión de Manu.</div> : <Boton icono="check" disabled={p.ocupado} onClick={() => p.onFase(sig.id)} style={{ width: "100%" }}>Marcar «{sig.n}»</Boton>)}</div>
    <Plegable titulo="Todas las fases"><TodasFases {...p} /></Plegable></div>;
}
function TodasFases({ actual, admin, ocupado, onFase }) {
  const ia = ordenFase(actual);
  return <div style={{ display: "flex", flexDirection: "column", borderRadius: 12, border: "1px solid var(--border)", overflow: "hidden" }}>
    {FASES.map((x, i) => { const hecho = i < ia || (actual === FINAL && i === ia), ahora = i === ia && actual !== FINAL, bloqueado = x.id === "revisado" && !admin && i !== ia;
      return <button key={x.id} type="button" disabled={ocupado || bloqueado || i === ia} onClick={() => onFase(x.id)}
        title={bloqueado ? "«Revisado» lo marca Manu desde el RandomEditor" : i === ia ? "" : hecho ? "Volver a «" + x.n + "»" : "Marcar «" + x.n + "»"}
        style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 46, padding: "8px 12px", textAlign: "left", fontFamily: "inherit", fontSize: 14.5,
          border: "none", borderTop: i ? "1px solid var(--border)" : "none", background: ahora ? x.c + "1C" : "transparent", color: "var(--text)",
          cursor: bloqueado ? "not-allowed" : i === ia ? "default" : "pointer", opacity: bloqueado ? .45 : 1 }}>
        <span style={{ width: 24, height: 24, borderRadius: "50%", flex: "none", display: "flex", alignItems: "center", justifyContent: "center",
          border: "2px solid " + (hecho ? VERDE : ahora ? x.c : "rgba(255,255,255,.22)"), background: hecho ? VERDE : "transparent", color: "#111" }}>
          {hecho ? <Ic n="check" tam={14} /> : ahora ? <span style={{ width: 9, height: 9, borderRadius: "50%", background: x.c }} /> : null}</span>
        <span style={{ flex: 1, fontWeight: ahora ? 800 : 600, color: hecho ? "var(--text-3)" : ahora ? "var(--text)" : "var(--text-2)",
          textDecoration: hecho ? "line-through" : "none" }}>{x.n}</span>
        {ahora && <span style={{ fontSize: 11.5, fontWeight: 800, color: x.c, textTransform: "uppercase", letterSpacing: ".04em" }}>Ahora</span>}
        {x.id === "revisado" && !admin && !hecho && !ahora && <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>Lo marca Manu</span>}
      </button>; })}
  </div>;
}

/** Filas para que un texto se lea entero sin arrastrar (hasta 12). */
const altoDe = (t, min) => Math.min(12, Math.max(min, String(t || "").split("\n").reduce((n, l) => n + 1 + Math.floor(l.length / 42), 0)));
export function FichaVideo({ v, datos, admin, aviso, cont, onCerrar }) {
  const ficha = useFicha("rmdm_borrador_video_" + v.id, v, x => ({ titulo: x.titulo, descripcion: x.descripcion || "", tipo: x.tipo === "foto" ? "foto" : "video", fecha_subida: x.fecha_subida || "", hora: x.hora || "", enlace: x.enlace || "", notas: x.notas || "",
    ...(x.improvisado ? { principal: x.principal || "", caracteristicas: x.caracteristicas || "" } : {}) }));   // (0.32.0)
  const { f, setF, borr } = ficha;   // (0.26.0) solo se guarda lo tocado
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [cambiarIdea, setCambiarIdea] = useState(null);
  const neg = datos.negocios.find(n => n.id === v.negocio), idea = v.idea && (cont.ideas || []).find(i => i.id === v.idea);
  const quien = (id) => id === "studio" ? "RandomStudio" : (datos.equipo.find(u => u.id === id) || {}).nombre || "Alguien";
  const guardar = async (extra, cerrar = true) => {
    setOcupado(true); setError("");
    try { const r = await api("video_guardar", { id: v.id, ...extra }); cont.ponVideo(r.video); if (cerrar) { borr.limpiar(); aviso("Guardado"); onCerrar(); } return r.video; }
    catch (e) { if (cerrar && ficha.esChoque(e)) return; if (e.choque && e.actual) { cont.ponVideo(e.actual); setError("Otra persona la acaba de cambiar: ya está al día. Mira si sigue haciendo falta."); } else setError(e.message); }
    finally { setOcupado(false); }
  };
  const guardarFicha = (forzar) => { ficha.sinChoque(); if (!ficha.hay) { borr.limpiar(); onCerrar(); return; } guardar(ficha.paraGuardar(forzar)); };
  const fase = async (id) => { const r = await guardar({ fase: id, antes: { fase: v.fase } }, false); if (r) aviso(r.titulo + ": " + faseDe(id).n.toLowerCase()); };
  const borrar = async () => { if (!confirm("¿Quitar «" + v.titulo + "» del plan?" + (v.carpeta_info && !v.carpeta_info.falta ? " Su carpeta de montaje sigue en RandomStudio, pero ya no volverá a salir aquí." : ""))) return;
    try { await api("video_borrar", { id: v.id }); cont.quitaVideo(v.id); aviso("Quitado del plan"); onCerrar(); } catch (e) { setError(e.message); } };
  const [buscandoIdea, setBuscandoIdea] = useState(false);
  const abrirCambio = () => { setCambiarIdea([]); setBuscandoIdea(true);
    api("siguiente_idea", { negocio: v.negocio, fecha: f.fecha_subida || null, excepto: v.id }).then(r => setCambiarIdea(r.candidatas || [])).catch(e => { setError(e.message); setCambiarIdea(null); }).finally(() => setBuscandoIdea(false)); };
  return <Ventana titulo={v.titulo} onCerrar={onCerrar} ancho={560}
    pie={<Boton tipo="amarillo" disabled={ocupado} onClick={() => guardarFicha()} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Guardar"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-2)" }}>
        <span style={{ width: 9, height: 9, borderRadius: "50%", background: (neg && neg.color) || "#A1A1AA" }} />{neg ? neg.nombre : "Negocio"}
        {v.fecha_subida && <span>· {fechaLarga(v.fecha_subida)}</span>}{tarde(v, cont.hoy) && <span style={{ color: ROJO, fontWeight: 700 }}>· va tarde</span>}</div>
      {porConfirmar(v, cont.hoy, neg) && <div style={{ padding: 12, borderRadius: 12, border: "1px solid rgba(250,204,21,.45)", background: AMARILLO_SUAVE, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontWeight: 800, fontSize: 14.5 }}>¿Se ha publicado {v.tipo === "foto" ? "la foto" : "el vídeo"}?</div>
        <PreguntaPublicar v={v} cont={cont} aviso={aviso} onHecho={onCerrar} /></div>}
      {/* (0.32.0) uno improvisado: lo primero, lo que tiene que saber quien lo monta (son las notas del vídeo) */}
      {v.improvisado && <>
        <div style={{ padding: 12, borderRadius: 12, border: "1px solid rgba(250,204,21,.45)", background: AMARILLO_SUAVE, display: "flex", flexDirection: "column", gap: 8 }}>
          <label htmlFor={"indic_" + v.id} style={{ fontWeight: 800, fontSize: 14.5, color: AMARILLO }}>Indicaciones para el editor</label>
          <textarea id={"indic_" + v.id} rows={altoDe(f.notas, 3)} maxLength={2000} value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })} placeholder="Sin indicaciones" style={tarea} /></div>
        <Campo etiqueta="Idea principal"><textarea rows={altoDe(f.principal, 2)} maxLength={1000} value={f.principal} onChange={e => setF({ ...f, principal: e.target.value })} style={tarea} /></Campo>
        <Campo etiqueta="Características"><textarea rows={altoDe(f.caracteristicas, 3)} maxLength={2000} value={f.caracteristicas} onChange={e => setF({ ...f, caracteristicas: e.target.value })} style={tarea} /></Campo></>}
      <DeCarpeta v={v} cont={cont} aviso={aviso} onUnido={onCerrar} />
      <Pestanas valor={f.tipo} onCambio={t => setF({ ...f, tipo: t })} ops={[["video", "Vídeo"], ["foto", "Foto"]]} />
      <Grupo etiqueta="Fases">
        <ListaFases actual={v.fase} admin={admin} ocupado={ocupado} onFase={fase} />
      </Grupo>
      {idea ? <div style={{ padding: 12, borderRadius: 12, border: "1px solid var(--border)", background: "rgba(255,255,255,.025)", display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}><span style={{ color: AMARILLO }}><Ic n="idea" tam={16} /></span><b style={{ flex: 1, fontSize: 14 }}>{idea.titulo}</b>
          <Boton peque tipo="nada" onClick={abrirCambio}>Cambiar</Boton></div>
        {idea.gancho && <div style={{ fontSize: 13.5, color: "var(--text-2)" }}><b>Gancho:</b> {idea.gancho}</div>}
        {libretoListo(idea.libreto) ? <Libreto libreto={idea.libreto} tam={13} /> : idea.guion && <div style={{ fontSize: 13, color: "var(--text-2)", whiteSpace: "pre-wrap", lineHeight: 1.45 }}>{idea.guion}</div>}
        <GuionEscribiendose libreto={idea.libreto} />
        {(idea.formato || idea.a_camara) && <div style={{ fontSize: 12, color: "var(--text-3)" }}>{[idea.formato, idea.a_camara && !/c[aá]mara/i.test(idea.formato || "") && "Alguien a cámara"].filter(Boolean).join(" · ")}</div>}
        {idea.referencia && <a href={/^https?:/.test(idea.referencia) ? idea.referencia : "https://" + idea.referencia} target="_blank" rel="noreferrer" style={{ fontSize: 12.5, color: AMARILLO }}>Ver la referencia</a>}
      </div> : <div><Boton peque icono="idea" onClick={abrirCambio}>Ponerle una idea del carrete</Boton></div>}
      {cambiarIdea && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {buscandoIdea ? <div style={{ fontSize: 13, color: "var(--text-3)" }}>Buscando…</div> : !cambiarIdea.length ? <Aviso>No queda ninguna idea del carrete que valga para este vídeo. Apunta ideas nuevas en Ideas.</Aviso> : cambiarIdea.slice(0, 5).map(c => { const i = (cont.ideas || []).find(x => x.id === c.idea); if (!i) return null;
          return <button key={c.idea} type="button" onClick={async () => { const r = await guardar({ idea: c.idea, titulo: "" }, false); if (r) { setCambiarIdea(null); aviso("Idea cambiada"); } }}
            style={{ display: "flex", alignItems: "center", gap: 8, textAlign: "left", padding: "8px 10px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
            <span style={{ flex: 1, fontWeight: 700, fontSize: 13.5 }}>{i.titulo}</span><span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{c.usos ? "hecha " + c.usos : "nueva"}</span></button>; })}
      </div>}
      <Campo etiqueta="Título"><Entrada value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} /></Campo>
      {/* (0.8.13) la descripción para publicar (la de lo bajado del convertidor, que se puede cambiar) */}
      <Campo etiqueta={v.convertido ? "Descripción (la original, cámbiala si quieres)" : "Descripción para publicar"}><textarea rows={5} value={f.descripcion} onChange={e => setF({ ...f, descripcion: e.target.value })} style={tarea} /></Campo>
      {f.descripcion.trim() && <div style={{ marginTop: -6 }}><Boton peque tipo="nada" onClick={() => navigator.clipboard.writeText(f.descripcion).then(() => aviso("Descripción copiada"), () => aviso("No se pudo copiar"))}>Copiar descripción</Boton></div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <Campo etiqueta="Día de subida" ayuda={v.fecha_mano && v.fecha_subida ? "Puesto a mano: «Reorganizar» no lo mueve si no lo marcas." : undefined}><Entrada type="date" value={f.fecha_subida} onChange={e => setF({ ...f, fecha_subida: e.target.value })} /></Campo>
        <Campo etiqueta="Hora de publicar" ayuda={"Si la dejas vacía, la del negocio (" + ((neg && neg.hora_publicar) || "13:00") + ")."}><Entrada type="time" value={f.hora} onChange={e => setF({ ...f, hora: e.target.value })} /></Campo>
        <Campo etiqueta="Enlace de la publicación"><Entrada value={f.enlace} onChange={e => setF({ ...f, enlace: e.target.value })} placeholder="TikTok, Instagram…" autoCapitalize="none" /></Campo>
      </div>
      {!v.improvisado && <Campo etiqueta="Notas"><textarea rows={3} value={f.notas} onChange={e => setF({ ...f, notas: e.target.value })} style={tarea} /></Campo>}
      <div style={{ display: "flex", flexDirection: "column", gap: 6, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
        <div style={{ fontWeight: 800, fontSize: 14 }}>Historial</div>
        {[...(v.historial || [])].reverse().map((h, i) => <div key={i} style={{ fontSize: 13, color: "var(--text-2)" }}>
          <span style={{ color: "var(--text-3)" }}>{hace(h.fecha)} · {quien(h.quien)}: </span>{!h.a ? h.nota : <>{h.de ? faseDe(h.de).n + " → " + faseDe(h.a).n : "apuntado como " + faseDe(h.a).n.toLowerCase()}{h.nota ? " (" + h.nota + ")" : ""}</>}</div>)}
      </div>
      <div><Boton peque tipo="peligro" icono="basura" onClick={borrar}>Quitar del plan</Boton></div>
      <AvisoChoque ficha={ficha} ocupado={ocupado} onMio={() => guardarFicha(true)} />
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}

/* ================================================================ IDEAS (el carrete) */
/* (0.6) Las ideas de Claude: 10 los lunes y jueves a las 7:00, las escribe el primer PC con Claude que esté encendido.
 * «Generar ahora» solo lo ve el admin (el servidor también se lo niega a los demás). */
const ESTADO_TANDA = { pendiente: ["Esperando a un PC con Claude", AMARILLO], trabajando: ["Claude la está escribiendo", "#60A5FA"], hecha: ["Hecha", VERDE], fallida: ["Falló", ROJO] };
function proximaTanda(hoy) {
  const d = deIso(hoy); const dow = d.getDay();   // 1 lunes, 4 jueves
  const faltan = [1, 4].map(x => ((x - dow + 7) % 7) || 7).sort((a, b) => a - b)[0];
  return fechaCorta(sumar(hoy, faltan));
}
function IdeasClaude({ cont }) {
  const [ts, setTs] = useState(null);
  const cargar = useCallback(() => api("tandas").then(d => setTs(d.tandas || [])).catch(() => setTs(x => x || [])), []);
  useEffect(() => { cargar(); }, [cargar]);
  useAlTimbre("contenido", cargar);   // (0.26.0) antes preguntaba cada minuto; ahora, cuando llegan ideas
  const viva = (ts || []).find(t => t.estado === "pendiente" || t.estado === "trabajando");
  const ultima = (ts || []).find(t => t.estado === "hecha");
  const est = viva ? ESTADO_TANDA[viva.estado] : null;
  return <Tarjeta pad={12}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      <div style={{ flex: 1, minWidth: 200 }}>
        <div style={{ fontWeight: 800, fontSize: 14.5 }}>Ideas de Claude</div>
        <div style={{ fontSize: 12.5, color: "var(--text-2)", marginTop: 3, lineHeight: 1.45 }}>
          Claude analiza lo que se hace viral en el nicho y manda ideas nuevas los lunes y jueves por la mañana{cont.hoy ? " · la próxima, el " + proximaTanda(cont.hoy) : ""}. Apruébalas para el carrete, cámbialas o descártalas.</div>
        {viva && <div style={{ fontSize: 12.5, marginTop: 6, color: est[1], fontWeight: 700 }}>{est[0]}{viva.estado === "trabajando" && viva.equipo_nombre ? " (" + viva.equipo_nombre + ")" : ""}</div>}
        {!viva && ultima && <div style={{ fontSize: 12, marginTop: 6, color: "var(--text-3)" }}>Última tanda: {hace(ultima.actualizado)}, {ultima.ideas} ideas{ultima.equipo_nombre ? " desde " + ultima.equipo_nombre : ""}</div>}
        {!viva && ts && ts[0] && ts[0].estado === "fallida" && <div style={{ fontSize: 12, marginTop: 6, color: ROJO }}>La última falló: {ts[0].error || "sin motivo"}</div>}
      </div>
    </div>
  </Tarjeta>;
}

export function Ideas({ datos, setDatos, admin, aviso, vista, pc, cont, yo, crear, setCrear }) {
  // (0.23.0) «Archivo» pasa a llamarse «Usadas» (Dani: «en vez de ideas archivo, pones ideas usadas»)
  const [pest, setPest] = useState(() => { const g = guardadoLS("rmdm_ideas_pest", "carrete"); return g === "archivo" ? "usadas" : g; });
  const nichosVisibles = admin ? datos.nichos : datos.nichos.filter(n => datos.negocios.some(x => x.nicho === n.id));
  const negVista = datos.negocios.find(n => n.id === vista);
  // (0.8.3) el nicho guardado solo vale si sigue existiendo y lo ves (si no, el primero que ves)
  const [nicho, setNicho] = useState(() => { const g = (negVista && negVista.nicho) || guardadoLS("rmdm_ideas_nicho", "");
    return g === "" || nichosVisibles.some(n => n.id === g) ? g : (nichosVisibles[0] || {}).id || ""; });
  useEffect(() => { if (nicho && !nichosVisibles.some(n => n.id === nicho)) setNicho((nichosVisibles[0] || {}).id || ""); }, [datos.nichos]);
  useEffect(() => { if (negVista && negVista.nicho) setNicho(negVista.nicho); }, [vista]);
  const [q, setQ] = useState(""), [abierta, setAbierta] = useState(null), [nueva, setNueva] = useState(false);
  const [editando, setEditando] = useState(false), [filtros, setFiltros] = useState(false), [revisando, setRevisando] = useState(false);   // (0.27.0) solo en el móvil
  useEffect(() => { if (crear === "ideas") { setNueva(true); setCrear(null); } }, [crear]);   // desde Inicio
  const abrir = (id) => { setEditando(false); setAbierta(id); };
  // (0.19.0) Dani: «ideas usadas, ideas no usadas en ideas porfa, filtro importante» y «ideas solo de Carental, ideas según los negocios»
  // (0.23.0, 21-12) Dani: «por ahora vas a poner pulidas, sin pulir dentro de todas. Y usadas y sin usar… Una idea no
  // pulida no puede estar ni sin usar ni usar». Sin usar y Usadas cuentan solo las pulidas. En «Usadas»: usadas y descartadas.
  const [uso, setUso] = useState("todas"), [negF, setNegF] = useState(""), [usF, setUsF] = useState("usadas");
  const [conPdf, setConPdf] = useState(() => !!guardadoLS(K_PDF, null));   // (0.10) si quedó un PDF a medias, se reabre
  const [reut, setReut] = useState("");   // (0.30.0) filtro por reutilización: "" | alta (4-5) | sin (sin valorar)
  const [cat, setCat] = useState(""), [pidiendo, setPidiendo] = useState(false);   // (0.33.0) Dani: «botones todas y botón de humor, entretenimiento…»
  const ponPest = (p) => { setPest(p); guardaLS("rmdm_ideas_pest", p); };
  const ponNicho = (n) => { setNicho(n); guardaLS("rmdm_ideas_nicho", n); };
  if (!cont.ideas) return <ErrorCarga error={cont.error} onReintentar={cont.cargar} />;
  // (18-12) él: «la idea en MDM Studio quiero que la dividas por nicho… y que se puedan filtrar por nicho, porque ahora
  // mismo has juntado las de RDeRandom con las de los concesionarios». Las tres pestañas filtran por nicho (con «Todos») y,
  // en «Todos», salen en secciones: una por nicho.
  const propuestas = cont.ideas.filter(i => i.estado === "propuesta");
  const negSel = negF && datos.negocios.find(n => n.id === negF);
  const usada = (id) => (cont.videos || []).some(v => v.idea === id && (!negSel || v.negocio === negSel.id));
  const usadaAlguna = (id) => (cont.videos || []).some(v => v.idea === id);
  const usadasT = cont.ideas.filter(i => i.estado !== "propuesta" && usadaAlguna(i.id));
  const descartadas = cont.ideas.filter(i => (i.estado === "descartada" || i.estado === "archivada") && !usadaAlguna(i.id));
  const dePest = pest === "carrete" ? cont.ideas.filter(i => i.estado === "aprobada") : pest === "revisar" ? propuestas : usF === "descartadas" ? descartadas : usadasT;
  const pasaUso = (i) => uso === "todas" || (uso === "sinpulir" ? !i.pulida : uso === "pulidas" ? !!i.pulida : !!i.pulida && (uso === "usadas") === usada(i.id));
  const sinCat = dePest.filter(i => !nicho || i.nicho === nicho || !i.nicho)
    .filter(i => !negSel || !negSel.nicho || !i.nicho || i.nicho === negSel.nicho)
    .filter(i => pest !== "carrete" || (pasaUso(i) && (!reut || (reut === "alta" ? i.reutilizable >= 4 : !i.reutilizable))))
    .filter(i => !q.trim() || (i.titulo + " " + (i.gancho || "") + " " + (i.etiquetas || []).join(" ")).toLowerCase().includes(q.trim().toLowerCase()));
  const lista = sinCat.filter(i => pasaCat(i, cat));   // los números de cada categoría salen de sinCat
  const negsNicho = datos.negocios.filter(n => n.nicho === nicho);
  const negPedir = negSel || negVista || (nicho && negsNicho.length === 1 ? negsNicho[0] : null);   // para quién se pide; si no está claro, se elige
  const usoDe = (id) => (cont.videos || []).filter(v => v.idea === id);
  const i = abierta && cont.ideas.find(x => x.id === abierta);
  const USOS = [["todas", "Todas"], ["sinpulir", "Sin pulir", NARANJA_I], ["pulidas", "Pulidas"], ["sin", negSel ? "Sin usar en " + negSel.nombre : "Sin usar", VERDE], ["usadas", negSel ? "De " + negSel.nombre : "Usadas"]];
  const REUTS = [["", "Todas"], ["alta", "Solo reutilizables 4-5", AZUL_R], ["sin", "Sin valorar"]];
  const enCarrete = pest === "carrete", nFiltros = (nicho && nichosVisibles.length > 1 ? 1 : 0) + (enCarrete && negF ? 1 : 0) + (enCarrete && uso !== "todas" ? 1 : 0) + (enCarrete && reut ? 1 : 0) + (cat ? 1 : 0);
  const resumenF = [cat && (cat === "sin" ? "Sin categoría" : catDe(cat).n), nicho && nichosVisibles.length > 1 && (nichosVisibles.find(n => n.id === nicho) || {}).nombre, enCarrete && negSel && negSel.nombre, enCarrete && uso !== "todas" && USOS.find(x => x[0] === uso)[1], enCarrete && reut && REUTS.find(x => x[0] === reut)[1]].filter(Boolean).join(" · ");
  const rejilla = (xs) =>
    <div style={{ display: "grid", gridTemplateColumns: pc ? "repeat(auto-fill, minmax(280px, 1fr))" : "1fr", gap: 8 }}>
    {xs.map(x => { const us = usoDe(x.id);
      return <Tarjeta key={x.id} pad={pc ? 12 : 14} onClick={() => abrir(x.id)}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 800, fontSize: pc ? 14.5 : 16, lineHeight: 1.3 }}>{x.titulo}</div>
            {x.gancho && <div style={{ fontSize: pc ? 13 : 14.5, color: "var(--text-2)", marginTop: 4, lineHeight: 1.4 }}>«{x.gancho}»</div>}</div>
          {x.tipo === "lista" && <span style={{ fontSize: 10.5, fontWeight: 800, color: "#2DD4BF", border: "1px solid rgba(45,212,191,.4)", borderRadius: 6, padding: "1px 5px" }}>LISTA</span>}
          {x.origen === "pdf" && <span style={{ fontSize: 10.5, fontWeight: 800, color: "#60A5FA", border: "1px solid rgba(96,165,250,.4)", borderRadius: 6, padding: "1px 5px" }}>PDF</span>}
          {x.origen === "claude" && <span style={{ fontSize: 10.5, fontWeight: 800, color: "#A78BFA", border: "1px solid rgba(167,139,250,.4)", borderRadius: 6, padding: "1px 5px" }}>IA</span>}
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginTop: 8, fontSize: pc ? 11.5 : 13, color: "var(--text-3)" }}>
          {catDe(x.categoria) && <span style={{ color: catDe(x.categoria).c, fontWeight: 700 }}>{catDe(x.categoria).n}{x.formato || x.a_camara ? " ·" : ""}</span>}
          {x.formato && <span>{x.formato}</span>}{x.a_camara && !/c[aá]mara/i.test(x.formato || "") && <span>{x.formato ? "· " : ""}a cámara</span>}
          {datos.negocios.map(n => { const k = us.filter(v => v.negocio === n.id).length; return k ? <span key={n.id} style={{ display: "inline-flex", alignItems: "center", gap: 4, marginLeft: 4 }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: n.color || "#A1A1AA" }} />{n.nombre}{k > 1 ? " ×" + k : ""}</span> : null; })}
          {x.studio_video && <span style={{ color: AMARILLO }}>En el calendario del Studio{x.studio_fecha ? " · " + fechaCorta(x.studio_fecha) : ""}</span>}
          {pest === "carrete" && !x.pulida && <span style={{ color: NARANJA_I, fontWeight: 700 }}>Sin pulir</span>}
          {!us.length && !x.studio_video && pest === "carrete" && x.pulida && <span style={{ color: VERDE }}>Sin usar</span>}
          {x.reutilizable && <span style={{ color: AZUL_R, fontWeight: 700, whiteSpace: "nowrap" }}>Reutilización {x.reutilizable}/5</span>}
        </div>
        {pest === "revisar" && <div style={{ display: "flex", gap: 6, marginTop: 10 }} onClick={e => e.stopPropagation()}>
          <Boton peque tipo="amarillo" icono="check" onClick={async () => { try { const r = await api("idea_guardar", { id: x.id, estado: "aprobada" }); cont.ponIdea(r.idea); aviso("Al carrete"); } catch (e) { aviso(e.message); } }}>Aprobar</Boton>
          <Boton peque tipo="nada" onClick={async () => { try { const r = await api("idea_guardar", { id: x.id, estado: "descartada" }); cont.ponIdea(r.idea); aviso("Descartada: la tienes en Usadas › Descartadas por si acaso"); } catch (e) { aviso(e.message); } }}>Descartar</Boton>
        </div>}
      </Tarjeta>; })}
  </div>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <Titulo accion={<div style={{ display: "flex", gap: 6 }}>
      <Boton peque icono="archivo" onClick={() => setConPdf(true)} title="Subir un PDF con varias ideas">PDF</Boton>
      <Boton peque tipo="amarillo" icono="mas" onClick={() => setNueva(true)}>Idea</Boton></div>}>Ideas</Titulo>
    <Pestanas valor={pest} onCambio={ponPest} ops={[["carrete", "Carrete"], ["revisar", "Por revisar", propuestas.length], ["usadas", "Usadas"]]} />
    {/* (0.27.0) en el móvil había tres filas de botones antes de la primera idea: buscar y «Filtros» en una sola línea */}
    {!pc && <div style={{ display: "flex", gap: 8 }}>
      <Entrada value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar ideas" type="search" enterKeyHint="search" style={{ flex: 1, minWidth: 0, padding: "10px 13px", fontSize: 16 }} />
      <Boton peque icono="ajustes" onClick={() => setFiltros(true)} style={nFiltros ? { borderColor: AMARILLO, color: AMARILLO } : undefined}>{nFiltros ? "Filtros · " + nFiltros : "Filtros"}</Boton></div>}
    {!pc && <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: -4 }}>
      <div style={{ flex: 1, minWidth: 0, fontSize: 13.5, color: "var(--text-2)" }}>{resumenF || "Todas las categorías"}</div>
      <Boton peque icono="mas" onClick={() => setPidiendo(true)}>Investigar más ideas</Boton></div>}
    {!pc && pest === "revisar" && lista.length > 0 && <Boton tipo="amarillo" icono="check" onClick={() => setRevisando(true)} style={{ width: "100%" }}>{lista.length === 1 ? "Revisarla" : "Revisar las " + lista.length + ", una a una"}</Boton>}
    {pc && nichosVisibles.length > 1 && <div style={{ display: "flex", gap: 5, overflowX: "auto", paddingBottom: 2 }}>
      <Chip on={!nicho} onClick={() => ponNicho("")}>Todos · {dePest.length}</Chip>
      {nichosVisibles.map(n => <Chip key={n.id} on={nicho === n.id} onClick={() => ponNicho(n.id)}>{n.nombre} · {dePest.filter(i => i.nicho === n.id).length}</Chip>)}</div>}
    {pc && <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
      <div style={{ flex: 1, minWidth: 0 }}><FilaCategorias ideas={sinCat} valor={cat} poner={setCat} /></div>
      <Boton peque icono="mas" onClick={() => setPidiendo(true)}>Investigar más ideas</Boton></div>}
    {negPedir && <Pedidos neg={negPedir} setDatos={setDatos} aviso={aviso} />}
    {pidiendo && <InvestigarMas negId={negPedir ? negPedir.id : null} nicho={nicho} cat={cat} datos={datos} setDatos={setDatos} aviso={aviso} onCerrar={() => setPidiendo(false)} />}
    {pc && pest === "carrete" && <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
      {(nicho ? negsNicho : datos.negocios).length > 0 && <>
        <Chip on={!negF} onClick={() => setNegF("")}>Todos los negocios</Chip>
        {(nicho ? negsNicho : datos.negocios).map(n => <Chip key={n.id} on={negF === n.id} c={n.color || AMARILLO} onClick={() => setNegF(negF === n.id ? "" : n.id)}>{n.nombre}</Chip>)}
        <span style={{ width: 1, background: "var(--border)", margin: "0 4px", flex: "none" }} /></>}
      {USOS.map(([id, n, c]) => <Chip key={id} on={uso === id} c={c || AMARILLO} onClick={() => setUso(id)}>{n}</Chip>)}
      <span style={{ width: 1, background: "var(--border)", margin: "0 4px", flex: "none" }} />
      {REUTS.slice(1).map(([id, n, c]) => <Chip key={id} on={reut === id} c={c || AMARILLO} onClick={() => setReut(reut === id ? "" : id)}>{n}</Chip>)}
    </div>}
    {pest === "carrete" && uso === "sinpulir" && <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Las ideas sin pulir no se pueden asignar a un negocio. Ábrela, márcala como «Pulida», elige si es de guion o de lista y guarda.</div>}
    {pest === "usadas" && <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
      <Chip on={usF === "usadas"} onClick={() => setUsF("usadas")}>Usadas · {usadasT.length}</Chip>
      <Chip on={usF === "descartadas"} c={ROJO} onClick={() => setUsF("descartadas")}>Descartadas · {descartadas.length}</Chip></div>}
    {pc && pest === "carrete" && negsNicho.length > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 8 }}>
      {negsNicho.map(n => { const vu = vuelta(cont, n);
        return <Tarjeta key={n.id} pad={11}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 800, fontSize: 13.5 }}><span style={{ width: 9, height: 9, borderRadius: "50%", background: n.color || "#A1A1AA" }} />{n.nombre}</div>
          <div style={{ fontSize: 12.5, color: "var(--text-2)", marginTop: 5 }}>{vu.hechas} de {vu.total} usadas{vu.n > 1 ? " en la vuelta " + vu.n : ""}</div>
          <div style={{ height: 5, borderRadius: 3, background: "rgba(255,255,255,.08)", marginTop: 7, overflow: "hidden" }}><div style={{ height: "100%", width: (vu.total ? vu.hechas / vu.total * 100 : 0) + "%", background: AMARILLO }} /></div>
        </Tarjeta>; })}</div>}
    {pest === "revisar" && (pc || !lista.length) && <IdeasClaude admin={admin} aviso={aviso} cont={cont} />}
    {pc && <Entrada value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar ideas" style={{ padding: "9px 11px", fontSize: 16 }} />}
    {!lista.length && <Tarjeta><div style={{ color: "var(--text-3)", fontSize: 14, lineHeight: 1.5 }}>{cat && sinCat.length ? "No hay ninguna de esta categoría con estos filtros. Con «Investigar más ideas» la dejas pedida." : pest === "carrete" ? "No hay ideas en el carrete de este nicho. Apunta la primera con «Idea»." : pest === "revisar" ? (nicho ? "No hay nada por revisar en este nicho." : "No hay nada por revisar.") : usF === "descartadas" ? "No hay ideas descartadas." : "Aún no se ha usado ninguna idea."}</div></Tarjeta>}
    {nicho ? rejilla(lista) : [...nichosVisibles.map(n => ({ id: n.id, nombre: n.nombre })), { id: null, nombre: "Para todos los nichos" }]
      .map(g => ({ ...g, xs: lista.filter(i => g.id ? i.nicho === g.id : !i.nicho || !nichosVisibles.some(n => n.id === i.nicho)) })).filter(g => g.xs.length)
      .map(g => <div key={g.id || "todos"} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 4 }}><b style={{ fontSize: 15 }}>{g.nombre}</b><span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{g.xs.length} {g.xs.length === 1 ? "idea" : "ideas"}</span></div>
        {rejilla(g.xs)}</div>)}
    {revisando && <RevisarIdeas ideas={lista} datos={datos} cont={cont} aviso={aviso} onCerrar={() => setRevisando(false)} onEditar={(id) => { setEditando(true); setAbierta(id); }} />}
    {i && (pc || editando ? <FichaIdea idea={i} datos={datos} admin={admin} yo={yo} aviso={aviso} cont={cont} nichos={nichosVisibles} onCerrar={() => { setEditando(false); if (revisando || pc) setAbierta(null); }} />
      : <VerIdea idea={i} datos={datos} cont={cont} aviso={aviso} onCerrar={() => setAbierta(null)} onEditar={() => setEditando(true)} />)}
    {filtros && <FiltrosIdeas total={lista.length} onCerrar={() => setFiltros(false)} onLimpiar={() => { ponNicho(""); setNegF(""); setUso("todas"); setReut(""); setCat(""); }} grupos={[
      { t: "Categoría", valor: cat, poner: setCat, ops: opsCat(sinCat) },
      { t: "Nicho", valor: nicho, poner: ponNicho, ops: [["", "Todos"], ...nichosVisibles.map(n => [n.id, n.nombre])] },
      ...(enCarrete ? [{ t: "Negocio", valor: negF, poner: setNegF, ops: [["", "Todos"], ...(nicho ? negsNicho : datos.negocios).map(n => [n.id, n.nombre, n.color])] }, { t: "Cuáles", valor: uso, poner: setUso, ops: USOS }, { t: "Reutilización", valor: reut, poner: setReut, ops: REUTS }] : [])]} />}
    {nueva && <FichaIdea idea={{ categoria: (catDe(cat) || {}).id || null, nicho, titulo: "", estado: "aprobada", pulida: false, tipo: "guion" }} nueva datos={datos} admin={admin} yo={yo} aviso={aviso} cont={cont} nichos={nichosVisibles} onCerrar={() => setNueva(false)} />}
    {conPdf && <IdeasDePdf nichos={nichosVisibles} nichoInicial={nicho} aviso={aviso} cont={cont} datos={datos} onCerrar={() => setConPdf(false)}
      onGuardadas={(n) => { ponNicho(n); ponPest("carrete"); }} />}
  </div>;
}

/* ---------------- (0.10) Ideas desde un PDF
 * Dani le pide ideas con su guion a su Claude y se las da en un PDF (3, 5, 10… en uno). Se elige el nicho, se sube el
 * PDF y el servidor lo lee y lo separa por ideas (título, gancho, guion y formato copiados del PDF tal cual). Aquí se
 * revisan: cada una se marca «Está bien» (o se cambia antes), o «Todas están bien», y van al carrete de ese nicho.
 * Lo leído se queda en este dispositivo hasta guardarlo o descartarlo (si se cierra a medias, se recupera). */
/* (0.25.0, 21-12) Dani: «cuando le dé añadir idea me vas a poder también poner el añadir PDF… que leas todas las ideas del
 * PDF las añada… en el historial de todas en el apartado de ideas» y «si te paso el pdf entre ya pulidas todas las ideas…
 * si te las meto desde el negocio en la semana tal pues ya se asignan a esta». Con `neg` (ficha del negocio): el nicho es el
 * del negocio, las ideas entran ya pulidas y se asignan a ese negocio, a la semana `semana` (lunes) o en espera (null).
 * Lo leído guarda también negocio y semana, así que si se reabre a medias (también desde Ideas) sigue yendo al negocio. */
export const K_PDF = "rmdm_pdf_pendiente";
const normT = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export function IdeasDePdf({ nichos, nichoInicial, aviso, cont, datos, neg: negProp, semana: semProp, onCerrar, onGuardadas }) {
  const guardado = useMemo(() => { try { return JSON.parse(localStorage.getItem(K_PDF) || "null"); } catch (e) { return null; } }, []);
  // (0.25.0) el negocio y la semana: los de lo que quedó a medias, o los de la ficha desde la que se abre
  const negId = guardado ? guardado.negocio || null : negProp ? negProp.id : null;
  const neg = negId ? (negProp && negProp.id === negId ? negProp : ((datos && datos.negocios) || []).find(n => n.id === negId) || null) : null;
  const semDestino = guardado ? guardado.semana || null : negProp ? semProp || null : null;
  const nichoNeg = neg && neg.nicho && nichos.some(n => n.id === neg.nicho) ? neg.nicho : "";
  const [nicho, setNicho] = useState(() => (guardado && guardado.nicho) || nichoNeg || (nichos.some(n => n.id === nichoInicial) ? nichoInicial : (nichos[0] || {}).id || ""));
  const destinoTxt = neg ? neg.nombre + (semDestino ? ", " + semanaTxt(semDestino, cont.hoy).toLowerCase() : ", en espera") : "";
  const [archivo, setArchivo] = useState(null);
  const [leido, setLeido] = useState(guardado);   // { pdf, nicho, ideas, ok: [bool], como, avisos }
  const [paso, setPaso] = useState(""), [error, setError] = useState(""), [abierta, setAbierta] = useState(-1), [editando, setEditando] = useState(-1);
  const ya = useMemo(() => new Set((cont.ideas || []).map(i => normT(i.titulo))), [cont.ideas]);
  const pon = (l) => { setLeido(l); try { localStorage.setItem(K_PDF, JSON.stringify(l)); } catch (e) {} };
  const leer = async () => {
    setError(""); setPaso("leyendo");
    try { const r = await leerPdf(archivo);
      if (!r.ideas || !r.ideas.length) throw new Error("No he encontrado ideas en ese PDF");
      pon({ pdf: archivo.name, nicho, como: r.como, avisos: r.avisos || [], ideas: r.ideas, ok: r.ideas.map(() => false), ...(neg ? { negocio: neg.id, semana: semDestino } : {}) }); setAbierta(-1); }
    catch (e) { setError(e.message); }
    setPaso("");
  };
  const descartar = () => { if (leido && !confirm("¿Descartar las ideas de este PDF? No se guarda ninguna.")) return; try { localStorage.removeItem(K_PDF); } catch (e) {} onCerrar(); };
  const guardar = async (todas) => {
    const lista = leido.ideas.filter((x, k) => todas || leido.ok[k]);
    if (!lista.length) return setError("Marca al menos una idea con «Está bien»");
    setError(""); setPaso("guardando");
    try {
      const r = await api("ideas_pdf_guardar", { nicho: leido.nicho, pdf: leido.pdf, ideas: lista.map(({ original, ...x }) => x), ...(neg ? { pulida: true } : {}) });
      (r.ideas || []).forEach(i => cont.ponIdea(i));
      try { localStorage.removeItem(K_PDF); } catch (e) {}
      const n = (r.ideas || []).length, rep = (r.repetidas || []).length;
      const repTxt = rep ? " (" + rep + " ya estaba" + (rep === 1 ? "" : "n") + " en el carrete" + (neg ? ": asígnala" + (rep === 1 ? "" : "s") + " con «Añadir idea»" : "") + ")" : "";
      if (neg && n) {   // (0.25.0) ya pulidas: al negocio, a esa semana o en espera
        const a = await asignarVarias({ cont, neg, ideas: r.ideas, semana: semDestino });
        aviso(n + (n === 1 ? " idea pulida" : " ideas pulidas") + " para " + destinoTxt + (a.sinDia ? " (" + a.sinDia + " sin día: no queda día de subida libre)" : "") + (a.fallos ? ". " + a.fallos + " no se pudo asignar: está en Ideas" : "") + repTxt);
      } else aviso(n ? n + (n === 1 ? " idea al carrete" : " ideas al carrete") + repTxt : "Ya estaban todas en el carrete");
      onGuardadas && onGuardadas(leido.nicho); onCerrar();
    } catch (e) { setError(e.message); setPaso(""); }
  };
  const nombreNicho = (id) => (nichos.find(n => n.id === id) || {}).nombre || "";

  // 1) elegir el nicho y el PDF
  if (!leido) return <Ventana titulo={neg ? "Añadir PDF · " + neg.nombre : "Ideas desde un PDF"} onCerrar={onCerrar} ancho={560}
    pie={<Boton tipo="amarillo" disabled={!archivo || !nicho || paso === "leyendo"} onClick={leer} style={{ width: "100%" }}>{paso === "leyendo" ? "Leyendo el PDF…" : "Leer el PDF"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>{neg
        ? <>Sube el PDF con las ideas, traiga las que traiga. Lo leo, lo separo idea por idea y te las enseño. Al guardarlas entran <b>ya pulidas</b>, salen en Ideas y se quedan en <b>{destinoTxt}</b>. Hasta entonces no se guarda nada.</>
        : "Sube el PDF con las ideas que te ha dado Claude, traiga las que traiga. Lo leo, lo separo idea por idea y te las enseño para que digas cuáles van al carrete. Hasta entonces no se guarda nada."}</div>
      {!nichoNeg && <Campo etiqueta="Nicho de estas ideas"><Selector value={nicho} onChange={e => setNicho(e.target.value)}>
        {!nicho && <option value="">Elige el nicho</option>}{nichos.map(n => <option key={n.id} value={n.id}>{n.nombre}</option>)}</Selector></Campo>}
      <label style={{ display: "flex", alignItems: "center", gap: 12, padding: "16px 14px", borderRadius: 12, border: "1.5px dashed " + (archivo ? AMARILLO : "var(--border)"), cursor: "pointer", background: archivo ? AMARILLO_SUAVE : "transparent" }}>
        <Ic n="archivo" tam={24} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{archivo ? archivo.name : "Elegir el PDF"}</div>
          <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 2 }}>{archivo ? (archivo.size / 1048576).toFixed(1).replace(".", ",") + " MB · toca para cambiarlo" : "Del móvil, de Drive o de donde lo tengas"}</div>
        </div>
        <input type="file" accept="application/pdf,.pdf" style={{ display: "none" }} onChange={e => { const f = e.target.files && e.target.files[0]; if (f) { setArchivo(f); setError(""); } e.target.value = ""; }} />
      </label>
      {paso === "leyendo" && <div style={{ fontSize: 13, color: AMARILLO, lineHeight: 1.45 }}>Leyendo el PDF y separando las ideas. Tarda unos segundos (uno muy largo, hasta un minuto); no cierres la ventana.</div>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;

  // 2) revisar lo que ha salido
  const marcadas = leido.ok.filter(Boolean).length;
  const cambia = (k, campo, v) => pon({ ...leido, ideas: leido.ideas.map((x, j) => j === k ? { ...x, [campo]: v } : x) });
  const marca = (k, v) => pon({ ...leido, ok: leido.ok.map((x, j) => j === k ? v : x) });
  const quita = (k) => pon({ ...leido, ideas: leido.ideas.filter((x, j) => j !== k), ok: leido.ok.filter((x, j) => j !== k) });
  const n = leido.ideas.length;
  return <Ventana titulo={"Ideas del PDF · " + (neg ? neg.nombre : nombreNicho(leido.nicho))} onCerrar={onCerrar} ancho={640}
    pie={<div style={{ display: "flex", gap: 8, flexWrap: "wrap", width: "100%" }}>
      <Boton tipo="amarillo" icono="check" disabled={!!paso || !n} onClick={() => guardar(true)} style={{ flex: "1 1 200px" }}>{paso === "guardando" ? "Guardando…" : n === 1 ? (neg ? "Está bien: añadirla" : "Está bien: al carrete") : "Todas están bien (" + n + ")"}</Boton>
      {n > 1 && <Boton disabled={!!paso || !marcadas} onClick={() => guardar(false)} style={{ flex: "1 1 200px" }}>Guardar las marcadas ({marcadas})</Boton>}
    </div>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>
        {n === 1 ? "He encontrado 1 idea" : "He encontrado " + n + " ideas"} en «{leido.pdf}». Revísalas: marca «Está bien» en las que valgan (o cámbialas antes) y guarda; las que no marques no se guardan.
        {neg ? " Entran ya pulidas y se quedan en " + destinoTxt + "." : ""}</div>
      {leido.como === "una" && n === 1 && <Aviso>No he visto varias ideas separadas: sale todo como una sola. Si eran varias, puedes copiarlas a mano con «Idea».</Aviso>}
      {(leido.avisos || []).map((a, k) => <Aviso key={k}>{a}</Aviso>)}
      {leido.ideas.map((x, k) => { const ok = leido.ok[k], repe = ya.has(normT(x.titulo)), ver = abierta === k, ed = editando === k;
        return <Tarjeta key={k} pad={12} style={{ borderColor: ok ? VERDE : undefined }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <button type="button" onClick={() => marca(k, !ok)} aria-label={ok ? "Quitar la marca" : "Está bien"}
              style={{ width: 30, height: 30, flexShrink: 0, borderRadius: 8, border: "1.5px solid " + (ok ? VERDE : "var(--border)"), background: ok ? VERDE : "transparent", color: "#111", display: "grid", placeItems: "center", cursor: "pointer", marginTop: 1 }}>
              {ok && <Ic n="check" tam={18} />}</button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11.5, color: "var(--text-3)", fontWeight: 700 }}>Idea {k + 1} de {n}</div>
              {ed ? <Entrada value={x.titulo} onChange={e => cambia(k, "titulo", e.target.value)} style={{ marginTop: 4 }} />
                : <div style={{ fontWeight: 800, fontSize: 15, lineHeight: 1.3, marginTop: 2 }}>{x.titulo}</div>}
              {!ed && x.gancho && <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 4, lineHeight: 1.4 }}>«{x.gancho}»</div>}
              {!ed && (x.formato || x.a_camara) && <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 6 }}>{[x.formato, x.a_camara ? "a cámara" : ""].filter(Boolean).join(" · ")}</div>}
              {repe && <div style={{ fontSize: 12, color: AMARILLO, marginTop: 6 }}>Ya hay una idea con este título: si la guardas, no se repite.</div>}
            </div>
          </div>
          {ed && <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 10 }}>
            <Campo etiqueta="Gancho"><Entrada value={x.gancho || ""} onChange={e => cambia(k, "gancho", e.target.value)} /></Campo>
            <Campo etiqueta="Formato"><Selector value={FORMATOS.includes(x.formato) ? x.formato : ""} onChange={e => cambia(k, "formato", e.target.value)}>
              <option value="">Sin decir</option>{FORMATOS.map(f => <option key={f} value={f}>{f}</option>)}</Selector></Campo>
            <Campo etiqueta="Guion"><textarea rows={Math.min(14, Math.max(5, String(x.guion || "").split("\n").length + 1))} value={x.guion || ""} onChange={e => cambia(k, "guion", e.target.value)} style={tarea} /></Campo>
            <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}><Interruptor si={!!x.a_camara} onCambio={v => cambia(k, "a_camara", v)} />Necesita a alguien a cámara</label>
            <Campo etiqueta="Notas"><textarea rows={3} value={x.notas || ""} onChange={e => cambia(k, "notas", e.target.value)} style={tarea} /></Campo>
          </div>}
          {!ed && ver && <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            {x.guion && <div style={{ fontSize: 13.5, lineHeight: 1.5, whiteSpace: "pre-wrap", background: "rgba(255,255,255,.04)", borderRadius: 10, padding: "10px 12px" }}>{x.guion}</div>}
            {x.notas && <div style={{ fontSize: 12.5, lineHeight: 1.45, whiteSpace: "pre-wrap", color: "var(--text-2)" }}>{x.notas}</div>}
          </div>}
          <div style={{ display: "flex", gap: 6, marginTop: 10, flexWrap: "wrap" }}>
            {!ed && <Boton peque tipo={ok ? "normal" : "amarillo"} icono={ok ? "x" : "check"} onClick={() => marca(k, !ok)}>{ok ? "Quitar" : "Está bien"}</Boton>}
            {!ed && (x.guion || x.notas) && <Boton peque tipo="nada" onClick={() => setAbierta(ver ? -1 : k)}>{ver ? "Ocultar guion" : "Ver guion"}</Boton>}
            <Boton peque tipo="nada" icono={ed ? "check" : "lapiz"} onClick={() => setEditando(ed ? -1 : k)}>{ed ? "Listo" : "Cambiar"}</Boton>
            {!ed && <Boton peque tipo="nada" icono="basura" onClick={() => quita(k)}>Quitar del PDF</Boton>}
          </div>
        </Tarjeta>; })}
      {!n && <Tarjeta><div style={{ color: "var(--text-3)", fontSize: 14 }}>Has quitado todas las ideas de este PDF.</div></Tarjeta>}
      {error && <Aviso tipo="error">{error}</Aviso>}
      <div><Boton peque tipo="nada" onClick={descartar}>Descartar este PDF</Boton></div>
    </div>
  </Ventana>;
}
/* (0.23.0) Idea de lista: los elementos uno debajo de otro; añadir, quitar y subir o bajar. */
const NARANJA_I = "#FB923C", AZUL_R = "#60A5FA";
function EditorLista({ valor, onCambio }) {
  const xs = valor.length ? valor : [""];
  const cambia = (k, v) => onCambio(xs.map((x, j) => j === k ? v : x));
  const mueve = (k, d) => { const n = [...xs], j = k + d; if (j < 0 || j >= n.length) return; [n[k], n[j]] = [n[j], n[k]]; onCambio(n); };
  const flecha = { width: 36, height: 36, flexShrink: 0, borderRadius: 9, border: "1px solid var(--border)", background: "transparent", color: "var(--text-2)", cursor: "pointer", fontFamily: "inherit", fontSize: 15, fontWeight: 800 };
  return <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    {xs.map((x, k) => <div key={k} style={{ display: "flex", alignItems: "center", gap: 5 }}>
      <span style={{ width: 22, flexShrink: 0, textAlign: "right", fontSize: 13, fontWeight: 800, color: "var(--text-3)" }}>{k + 1}.</span>
      <Entrada value={x} onChange={e => cambia(k, e.target.value)} placeholder={k === 0 ? "Primer elemento" : "Elemento " + (k + 1)} style={{ flex: 1, minWidth: 0 }} />
      <button type="button" style={{ ...flecha, opacity: k === 0 ? .35 : 1 }} disabled={k === 0} onClick={() => mueve(k, -1)} aria-label="Subir">↑</button>
      <button type="button" style={{ ...flecha, opacity: k === xs.length - 1 ? .35 : 1 }} disabled={k === xs.length - 1} onClick={() => mueve(k, 1)} aria-label="Bajar">↓</button>
      <button type="button" style={flecha} onClick={() => onCambio(xs.filter((_, j) => j !== k))} aria-label="Quitar"><Ic n="x" tam={14} /></button>
    </div>)}
    <div><Boton peque icono="mas" onClick={() => onCambio([...xs, ""])}>Añadir elemento</Boton></div>
  </div>;
}
function FichaIdea({ idea, nueva, datos, admin, yo, aviso, cont, nichos, onCerrar }) {
  const ficha = useFicha("rmdm_borrador_idea_" + (nueva ? "nueva" : idea.id), idea, i => ({ nicho: i.nicho || (!admin && nichos[0] ? nichos[0].id : ""), titulo: i.titulo || "", gancho: i.gancho || "", guion: i.guion || "", formato: i.formato || "",
    a_camara: !!i.a_camara, referencia: i.referencia || "", etiquetas: (i.etiquetas || []).join(", "), notas: i.notas || "", estado: i.estado || "aprobada",
    pulida: !!i.pulida, tipo: i.tipo === "lista" ? "lista" : "guion", lista: Array.isArray(i.lista) ? i.lista : [], reutilizable: i.reutilizable || null, categoria: (catDe(i.categoria) || {}).id || null, libreto: null }),   // (0.23.0) · libreto: el que se está editando a mano (null = sin tocar)
    { aServidor: (c) => ({ ...c, ...("etiquetas" in c ? { etiquetas: c.etiquetas.split(",").map(x => x.trim()).filter(Boolean) } : {}), ...("lista" in c ? { lista: c.lista.map(x => String(x || "").trim()).filter(Boolean) } : {}),
      ...("libreto" in c ? { libreto: libretoParaGuardar(c.libreto) } : {}) }) });
  const { f, setF, borr } = ficha;   // (0.26.0) solo se guarda lo tocado; el guion a medias también queda en el borrador
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const pon = (k, v) => setF(x => ({ ...x, [k]: v }));
  // (0.12) el guion por personajes: se ve; «Editar» lo cambia a mano (se manda al guardar); «Rehacer con IA» lo reescribe ya
  const formatos = [...new Set([...tiposDe(datos, f.nicho), ...FORMATOS])];   // (0.27.0) primero los de su nicho (reformas, pisos…)
  const lib = f.libreto, setLib = (l) => pon("libreto", l), [escribiendo, setEscribiendo] = useState(false);
  const escribirYa = async () => {
    if (lib && !confirm("Vas a perder lo que has cambiado en el guion. ¿Reescribirlo con IA?")) return;
    setEscribiendo(true); setError("");
    try { const r = await api("idea_guion", { id: idea.id }); cont.ponIdea(r.idea); setLib(null); aviso("Guion escrito"); }
    catch (e) { setError(e.message); }
    setEscribiendo(false);
  };
  const us = nueva ? [] : (cont.videos || []).filter(v => v.idea === idea.id);
  const guardar = async (forzar) => {
    if (!nueva && !ficha.hay) { borr.limpiar(); onCerrar(); return; }
    setOcupado(true); setError(""); ficha.sinChoque();
    try { const { libreto, ...todo } = f;
      const r = await api("idea_guardar", nueva ? { ...todo, etiquetas: f.etiquetas.split(",").map(x => x.trim()).filter(Boolean), lista: f.lista.map(x => String(x || "").trim()).filter(Boolean) } : { id: idea.id, ...ficha.paraGuardar(forzar) });
      borr.limpiar(); cont.ponIdea(r.idea); aviso(nueva ? "Idea apuntada" : "Guardada"); onCerrar(); }
    catch (e) { if (!ficha.esChoque(e)) setError(e.message); }
    setOcupado(false);
  };
  const borrar = async () => { if (!confirm("¿Borrar «" + idea.titulo + "»?")) return;
    try { await api("idea_borrar", { id: idea.id }); cont.quitaIdea(idea.id); aviso("Borrada"); onCerrar(); } catch (e) { setError(e.message); } };
  return <Ventana titulo={nueva ? "Idea nueva" : idea.titulo} onCerrar={onCerrar} ancho={560}
    pie={<Boton tipo="amarillo" disabled={ocupado || f.titulo.trim().length < 2} onClick={() => guardar()} style={{ width: "100%" }}>{ocupado ? "Guardando…" : nueva ? "Apuntar" : "Guardar"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <Campo etiqueta="Título"><Entrada value={f.titulo} onChange={e => pon("titulo", e.target.value)} placeholder="Coche de 3.000 € vs de 30.000 €" autoFocus={nueva} /></Campo>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
        <Campo etiqueta="Nicho"><Selector value={f.nicho} onChange={e => pon("nicho", e.target.value)}>{admin && <option value="">Todos los nichos</option>}{nichos.map(n => <option key={n.id} value={n.id}>{n.nombre}</option>)}</Selector></Campo>
        <Campo etiqueta="Formato"><Selector value={formatos.includes(f.formato) || !f.formato ? f.formato : "__otro"} onChange={e => pon("formato", e.target.value === "__otro" ? "" : e.target.value)}>
          <option value="">Sin decir</option>{formatos.map(x => <option key={x} value={x}>{x}</option>)}{f.formato && !formatos.includes(f.formato) && <option value="__otro">{f.formato}</option>}</Selector></Campo>
      </div>
      {/* (0.33.0, 23-12) Dani: «necesito que filtres la idea que tengan categorías porque quiero buscar ideas de humor» */}
      <Grupo etiqueta="Categoría">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {CATEGORIAS.map(k => <Chip key={k.id} on={f.categoria === k.id} c={k.c} onClick={() => pon("categoria", k.id)}>{k.n}</Chip>)}
          <Chip on={!f.categoria} onClick={() => pon("categoria", null)}>Sin categoría</Chip></div>
      </Grupo>
      <Campo etiqueta="Gancho (la primera frase)"><Entrada value={f.gancho} onChange={e => pon("gancho", e.target.value)} placeholder="¿Cuánto crees que cuesta este coche?" /></Campo>
      {/* (0.23.0, 21-12) Dani: «una idea no pulida… no se puede asignar hasta que no esté pulida» y «tiene que haber dos cosas,
          con guion o de listas: coches que más se rompen, eso es una lista». */}
      <Grupo etiqueta="Pulido">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <Chip on={!f.pulida} c={NARANJA_I} onClick={() => { if (us.length) return setError("Esta idea ya se ha usado: no puede volver a «Sin pulir»"); pon("pulida", false); }}>Sin pulir</Chip>
          <Chip on={f.pulida} c={VERDE} onClick={() => pon("pulida", true)}>Pulida</Chip></div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>{f.pulida ? "Lista para asignarla a un negocio." : "Mientras esté sin pulir no se puede asignar a ningún negocio ni cuenta como usada o sin usar."}</div>
      </Grupo>
      <Grupo etiqueta="Tipo de idea">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <Chip on={f.tipo === "guion"} onClick={() => pon("tipo", "guion")}>Guion</Chip>
          <Chip on={f.tipo === "lista"} c="#2DD4BF" onClick={() => pon("tipo", "lista")}>Lista</Chip></div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>{f.tipo === "lista" ? "Una lista, como «Los coches que más se rompen»: el título y los elementos, uno debajo de otro." : "Un guion con personajes (presentador, cliente…)."}</div>
      </Grupo>
      {/* (0.30.0, 22-12) Dani: «quiero del uno al cinco que se le evalúe según cómo de reutilizable es… se puede fumar en el coche,
          esa idea no puedo hacerla más de una vez… pero una idea que sea por dos mil euros tiene este coche, tantas veces como quieras». */}
      <Grupo etiqueta="Reutilización">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[1, 2, 3, 4, 5].map(k => <Chip key={k} on={f.reutilizable === k} c={AZUL_R} onClick={() => pon("reutilizable", k)}>{k}</Chip>)}
          <Chip on={!f.reutilizable} onClick={() => pon("reutilizable", null)}>Sin valorar</Chip></div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>1 = solo se puede hacer una vez; 5 = se puede repetir cuantas veces quieras.</div>
      </Grupo>
      {f.tipo === "lista" && <Grupo etiqueta="Elementos de la lista"><EditorLista valor={f.lista} onCambio={v => pon("lista", v)} /></Grupo>}
      {f.tipo !== "lista" && <Grupo etiqueta="Guion por personajes">
        {nueva ? <div style={{ fontSize: 13, color: "var(--text-3)", lineHeight: 1.45 }}>Al apuntarla se escribe solo, con 1, 2 o más personas según el vídeo, a partir del título, el gancho y los puntos de abajo. Luego lo puedes cambiar.</div>
          : lib ? <><LibretoEditor valor={lib} onCambio={setLib} />
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Boton peque tipo="nada" onClick={() => setLib(null)}>Deshacer los cambios</Boton></div></>
          : <>{libretoListo(idea.libreto) ? <Libreto libreto={idea.libreto} /> : !libretoPendiente(idea.libreto) && <div style={{ fontSize: 13, color: "var(--text-3)" }}>Esta idea aún no tiene guion por personajes.</div>}
            <GuionEscribiendose libreto={idea.libreto} />
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {libretoListo(idea.libreto) && <Boton peque icono="lapiz" onClick={() => setLib(idea.libreto)}>Editar</Boton>}
              <Boton peque tipo={libretoListo(idea.libreto) ? "nada" : "amarillo"} disabled={escribiendo} onClick={escribirYa}>{escribiendo ? "Escribiendo… (unos segundos)" : libretoListo(idea.libreto) ? "Rehacer con IA" : "Escribirlo con IA"}</Boton>
              {!libretoListo(idea.libreto) && <Boton peque tipo="nada" onClick={() => setLib(libretoVacio())}>Escribirlo a mano</Boton>}
              {libretoListo(idea.libreto) && <Boton peque tipo="nada" onClick={() => navigator.clipboard.writeText(libretoTexto(idea.libreto)).then(() => aviso("Guion copiado"), () => aviso("No se pudo copiar"))}>Copiar</Boton>}
            </div></>}
      </Grupo>}
      <Campo etiqueta="Puntos o guion en texto" ayuda="Lo que se graba, en qué orden y cómo acaba. El guion por personajes sale de aquí."><textarea rows={Math.min(14, Math.max(4, String(f.guion || "").split("\n").length + 1))} value={f.guion} onChange={e => pon("guion", e.target.value)} style={tarea} placeholder="Qué se graba, en qué orden y cómo acaba" /></Campo>
      <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14 }}><Interruptor si={f.a_camara} onCambio={v => pon("a_camara", v)} />Necesita a alguien a cámara</label>
      <Campo etiqueta="Vídeo que la inspiró (enlace)"><Entrada value={f.referencia} onChange={e => pon("referencia", e.target.value)} autoCapitalize="none" placeholder="https://www.tiktok.com/…" /></Campo>
      <Campo etiqueta="Etiquetas (separadas por comas)"><Entrada value={f.etiquetas} onChange={e => pon("etiquetas", e.target.value)} placeholder="precio, humor" /></Campo>
      <Campo etiqueta="Notas"><textarea rows={2} value={f.notas} onChange={e => pon("notas", e.target.value)} style={tarea} /></Campo>
      {!nueva && <Grupo etiqueta="Estado">
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[["propuesta", "Por revisar"], ["aprobada", "En el carrete"], ["archivada", "Archivada"], ["descartada", "Descartada"]].map(([id, n]) =>
            <Chip key={id} on={f.estado === id} c={id === "aprobada" ? VERDE : id === "descartada" ? ROJO : AMARILLO} onClick={() => pon("estado", id)}>{n}</Chip>)}</div></Grupo>}
      {us.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 5, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
        <div style={{ fontWeight: 800, fontSize: 14 }}>Dónde se ha usado</div>
        {us.map(v => { const n = datos.negocios.find(x => x.id === v.negocio);
          return <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "var(--text-2)" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: (n && n.color) || "#A1A1AA" }} />{n ? n.nombre : "Otro negocio"} · {v.fecha_subida ? fechaCorta(v.fecha_subida) : "sin día"}<span style={{ marginLeft: "auto" }}><FaseChip id={v.fase} peque /></span></div>; })}
      </div>}
      {!nueva && <AsignarIdea idea={idea} datos={datos} cont={cont} aviso={aviso} />}
      {!nueva && idea.origen === "carental" && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Importada de los vídeos ya hechos de Carental.</div>}
      {!nueva && (admin || idea.creada_por === yo.id) && !us.length && <div><Boton peque tipo="peligro" icono="basura" onClick={borrar}>Borrar</Boton></div>}
      <AvisoChoque ficha={ficha} ocupado={ocupado} onMio={() => guardar(true)} />
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}
