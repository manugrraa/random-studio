/* (0.34.0, 24-12) LAS CARPETAS DE MONTAJE DEL STUDIO, EN EL PLAN. Manu, idea de Dani: «cuando yo cree las carpetas de montaje, que
 * automáticamente en MDM Studio salgan para que él las pueda ver y las pueda organizar… en la ficha de negocio y en el calendario. Y
 * también quede la opción de reorganizarlo automáticamente para que se pongan en el día que corresponda, los días marcados de cada
 * empresa». El servidor las apunta al guardarse en el Studio (api/mdm.js › sincronizarCarpetas); aquí se ven y se organizan:
 *  - Reorganizar: uno por día de subida desde mañana, enseñando antes cómo queda. Lo puesto a mano (fecha_mano) sale desmarcado.
 *  - PonerDia: los próximos días de subida con lo que hay en cada uno (libre, cambiarlo por otro o poner los dos).
 *  - DeCarpeta (ficha del vídeo): su carpeta y cómo va el montaje; si en realidad era otro vídeo del plan, se unen. */
import React from "react";
import { api } from "./api";
import { Chip, FaseChip, FASES, FINAL, deIso, fechaCorta, fechaLarga, iso, sumar } from "./contenido";
import { AMARILLO, AMARILLO_SUAVE, Aviso, Boton, DIAS, Entrada, Ic, Tarjeta, Ventana, useMovil } from "./ui";
const { useState } = React;

const PASOS = { sin: ["Sin montar", "#A1A1AA"], cola: ["Montándose", "#60A5FA"], error: ["Falló el montaje", "#F87171"], revisar: ["Montado, por revisar", "#FB923C"],
  programado: ["Con el visto bueno", "#FACC15"], subido: ["Montado y en Drive", "#2DD4BF"] };
export const grabadoYa = (v) => v.fase !== "idea" && v.fase !== "guion";
/** ¿Viene de una carpeta de montaje que sigue en el Studio? */
export const enMontaje = (v) => !!(v.carpeta && v.carpeta_info && !v.carpeta_info.falta) && v.fase !== FINAL && v.subida !== "si";
/** Cómo va su montaje, en texto corto. */
export function PasoMontaje({ v, antes = "" }) {
  const p = enMontaje(v) && PASOS[v.carpeta_info.paso];
  return p ? <span style={{ color: p[1], fontWeight: 700 }}>{antes}{p[0]}</span> : null;
}

/* ---------------- repartir por días (lo mismo que hace el servidor: repartirDias en api/mdm.js) */
const nDia = (f) => Math.round(Date.UTC(...f.split("-").map((x, i) => i === 1 ? x - 1 : +x)) / 864e5);
const temaDe = (neg, f) => String((neg.temas || {})[deIso(f).getDay()] || "").trim();
function diaLibre(neg, cogidos, desde, tema, vale) {
  const todos = neg.dias_subida || [], conTemas = Object.keys(neg.temas || {}).length > 0;
  const del = (t) => conTemas ? todos.filter(d => String((neg.temas || {})[d] || "").trim() === t) : todos;
  const dias = del(tema).length ? del(tema) : del("").length ? del("") : todos;
  for (let k = 0; dias.length && k < 180; k++) { const f = sumar(desde, k); if (dias.includes(deIso(f).getDay()) && !cogidos.has(f) && vale(f)) return f; }
  return null;
}
export function repartir(neg, ids, videos, hoy) {
  const suyos = new Set(ids), deNeg = videos.filter(v => v.negocio === neg.id), cogidos = new Set(deNeg.filter(v => v.fecha_subida && !suyos.has(v.id)).map(v => v.fecha_subida));
  return ids.map(id => {
    const v = deNeg.find(x => x.id === id); if (!v) return [id, null];
    const lejos = (f) => !v.idea || !videos.some(x => x.idea === v.idea && x.negocio !== neg.id && x.fecha_subida && Math.abs(nDia(x.fecha_subida) - nDia(f)) < 3);
    const f = diaLibre(neg, cogidos, sumar(hoy, 1), v.fecha_subida ? temaDe(neg, v.fecha_subida) : "", lejos);
    if (f) cogidos.add(f);
    return [id, f];
  });
}
/** Subido a Drive y sin día (o con el día pasado): lo más seguro es que ya esté publicado y nadie lo haya marcado. */
export const quizaPublicado = (v, hoy) => v.fase === "subido" && (!v.fecha_subida || v.fecha_subida < hoy);
/** Lo que se puede reorganizar, en su orden: primero lo grabado (por su día) y detrás las ideas que ya tienen día. */
function movibles(neg, cont) {
  const vs = cont.videos.filter(v => v.negocio === neg.id && v.fase !== FINAL && v.subida !== "si" && v.fecha_subida !== cont.hoy && (grabadoYa(v) || (v.fecha_subida && v.fecha_subida > cont.hoy)));
  return vs.sort((a, b) => (grabadoYa(b) ? 1 : 0) - (grabadoYa(a) ? 1 : 0) || (a.fecha_subida || "9").localeCompare(b.fecha_subida || "9") || String(a.creado || "").localeCompare(String(b.creado || "")));
}
const diasTxt = (neg) => { const n = DIAS.filter(d => (neg.dias_subida || []).includes(d.d)).map(d => String(d.n).toLowerCase()); return n.length > 1 ? n.slice(0, -1).join(", ") + " y " + n[n.length - 1] : n[0] || ""; };

/** Los vídeos en los días de subida del negocio. Se ve cómo queda antes de aplicarlo. */
export function Reorganizar({ negocios, cont, aviso, onCerrar }) {
  const con = negocios.filter(n => (n.dias_subida || []).length);
  // el que tenga más vídeos grabados sin día, delante
  const [negId, setNegId] = useState(() => { const s = (n) => movibles(n, cont).filter(v => !v.fecha_subida).length; return ([...con].sort((a, b) => s(b) - s(a))[0] || {}).id || ""; });
  const neg = con.find(n => n.id === negId);
  return <Ventana titulo={"Reorganizar" + (neg ? " " + neg.nombre : "")} onCerrar={onCerrar} ancho={560}>
    {con.length > 1 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}>{con.map(n => <Chip key={n.id} on={n.id === negId} c={n.color || AMARILLO} onClick={() => setNegId(n.id)}>{n.nombre}</Chip>)}</div>}
    {neg ? <ReorganizarNegocio key={neg.id} neg={neg} cont={cont} aviso={aviso} onCerrar={onCerrar} />
      : <div style={{ fontSize: 14, color: "var(--text-3)", lineHeight: 1.5 }}>{negocios.length === 1 ? negocios[0].nombre + " no tiene días de subida puestos." : "Ningún negocio tiene días de subida puestos."} Los pone Manu en los datos del negocio.</div>}
  </Ventana>;
}
function ReorganizarNegocio({ neg, cont, aviso, onCerrar }) {
  const mv = useMovil(), todos = movibles(neg, cont);
  const [ids, setIds] = useState(() => todos.filter(v => !v.fecha_mano && !quizaPublicado(v, cont.hoy)).map(v => v.id));
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const de = new Map(todos.map(v => [v.id, v])), dentro = ids.filter(id => de.has(id)), fuera = todos.filter(v => !dentro.includes(v.id));
  const plan = repartir(neg, dentro, cont.videos, cont.hoy), cambian = plan.filter(([id, f]) => f && f !== de.get(id).fecha_subida).length;
  const mover = (i, k) => { const x = [...dentro], j = i + k; if (j < 0 || j >= x.length) return; [x[i], x[j]] = [x[j], x[i]]; setIds(x); };
  // lo ya grabado entra delante de las ideas sin grabar
  const meter = (v) => { const i = grabadoYa(v) ? dentro.findIndex(id => !grabadoYa(de.get(id))) : -1; return i < 0 ? [...dentro, v.id] : [...dentro.slice(0, i), v.id, ...dentro.slice(i)]; };
  const aplicar = async () => {
    setOcupado(true); setError("");
    try {
      const r = await api("plan_reorganizar", { negocio: neg.id, ids: dentro }), nuevos = new Map(r.videos.map(v => [v.id, v]));
      cont.ponVideos(cont.videos.map(v => nuevos.get(v.id) || v));
      aviso(r.videos.length ? (r.videos.length === 1 ? "1 vídeo cambiado de día" : r.videos.length + " vídeos cambiados de día") : "Ya estaban en su sitio"); onCerrar();
    } catch (e) { setError(e.message); setOcupado(false); }
  };
  const casilla = (v, on) => <button type="button" role="checkbox" aria-checked={on} aria-label={(on ? "Dejar como está " : "Reorganizar ") + v.titulo} onClick={() => setIds(on ? dentro.filter(x => x !== v.id) : meter(v))}
    style={{ width: 44, minHeight: 56, flex: "none", border: "none", background: "none", cursor: "pointer", display: "grid", placeItems: "center", padding: 0 }}>
    <span style={{ width: 22, height: 22, borderRadius: 6, display: "grid", placeItems: "center", border: "2px solid " + (on ? AMARILLO : "rgba(255,255,255,.3)"), background: on ? AMARILLO : "transparent", color: "#111" }}>{on && <Ic n="check" tam={13} />}</span></button>;
  const flecha = (i, k) => <button type="button" onClick={() => mover(i, k)} disabled={k < 0 ? i === 0 : i === dentro.length - 1} aria-label={k < 0 ? "Antes" : "Después"}
    style={{ width: mv ? 42 : 34, height: mv ? 44 : 36, border: "none", borderRadius: 9, background: "none", color: "var(--text-2)", cursor: "pointer", opacity: (k < 0 ? i === 0 : i === dentro.length - 1) ? .25 : 1, display: "grid", placeItems: "center", transform: k < 0 ? "rotate(180deg)" : undefined }}><Ic n="abajo" tam={18} /></button>;
  const fila = { display: "flex", alignItems: "center", gap: 2, padding: "4px 6px 4px 0", borderRadius: 12, border: "1px solid var(--border)" };
  if (!todos.length) return <div style={{ fontSize: 14, color: "var(--text-3)", lineHeight: 1.5 }}>No hay vídeos pendientes de publicar en {neg.nombre}.</div>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.5 }}>Un vídeo por día de subida ({diasTxt(neg)}), desde mañana. Así quedan; cambia el orden con las flechas.</div>
    {plan.map(([id, f], i) => { const v = de.get(id), igual = f === v.fecha_subida;
      return <div key={id} style={{ ...fila, background: "var(--card)" }}>{casilla(v, true)}
        <div style={{ flex: 1, minWidth: 0, padding: "6px 0" }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: f ? AMARILLO : "#F87171" }}>{f ? fechaLarga(f) : "No queda ningún día libre"}</div>
          <div style={{ fontWeight: 700, fontSize: 15, lineHeight: 1.3, overflowWrap: "anywhere" }}>{v.titulo}</div>
          <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 2 }}>{igual ? "Se queda en su día" : v.fecha_subida ? "Ahora: " + fechaCorta(v.fecha_subida) : "Ahora sin día"} · {(FASES.find(x => x.id === v.fase) || {}).n}</div></div>
        {flecha(i, -1)}{flecha(i, 1)}</div>; })}
    {!dentro.length && <div style={{ fontSize: 14, color: "var(--text-3)" }}>Marca abajo los que quieras colocar.</div>}
    {fuera.length > 0 && <>
      <div style={{ fontSize: 13.5, fontWeight: 800, color: "var(--text-2)", marginTop: 6 }}>Se quedan como están</div>
      {fuera.map(v => <div key={v.id} style={fila}>{casilla(v, false)}
        <div style={{ flex: 1, minWidth: 0, padding: "6px 0" }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, lineHeight: 1.3, overflowWrap: "anywhere", color: "var(--text-2)" }}>{v.titulo}</div>
          <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 2 }}>{(v.fecha_subida ? fechaCorta(v.fecha_subida) : "Sin día") + (quizaPublicado(v, cont.hoy) ? " · en Drive, puede que ya esté publicado" : v.fecha_mano ? " · día puesto a mano" : "")}</div></div></div>)}</>}
    {error && <Aviso tipo="error">{error}</Aviso>}
    <div style={{ display: "flex", gap: 8, position: "sticky", bottom: -18, margin: "4px -16px -18px", padding: "10px 16px max(12px, env(safe-area-inset-bottom, 0px))", background: "var(--bg-2)", borderTop: "1px solid var(--border)" }}>
      <Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton>
      <Boton tipo="amarillo" disabled={ocupado || !cambian} onClick={aplicar} style={{ flex: 1.6 }}>{ocupado ? "Guardando…" : cambian ? "Aplicar" + (cambian > 1 ? " (" + cambian + " cambian)" : " (1 cambia)") : "Ya están en orden"}</Boton></div>
  </div>;
}

/** Elegir el día de un vídeo entre los próximos días de subida del negocio, con lo que hay en cada uno. */
export function PonerDia({ v, neg, cont, aviso, onCerrar }) {
  const [otro, setOtro] = useState(v.fecha_subida || ""), [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [lleno, setLleno] = useState(null);
  const guardar = async (cambios, txt) => {
    setOcupado(true); setError("");
    try { for (const [x, c] of cambios) { const r = await api("video_guardar", { id: x.id, ...c }); cont.ponVideo(r.video); } aviso(txt); onCerrar(); }
    catch (e) { setError(e.message); setOcupado(false); }
  };
  const poner = (f) => guardar([[v, { fecha_subida: f }]], f ? v.titulo + ": " + fechaCorta(f) : "Se queda sin día");
  const dias = []; for (let k = 0; (neg.dias_subida || []).length && dias.length < 10 && k < 60; k++) { const f = sumar(cont.hoy, k); if (neg.dias_subida.includes(deIso(f).getDay())) dias.push(f); }
  const en = (f) => cont.videos.filter(x => x.negocio === neg.id && x.id !== v.id && x.fecha_subida === f);
  return <Ventana titulo="Día de subida" onCerrar={onCerrar} ancho={480}>
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ marginBottom: 2 }}><div style={{ fontWeight: 800, fontSize: 16, lineHeight: 1.3 }}>{v.titulo}</div>
        <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: 2 }}>{neg.nombre + " · " + (v.fecha_subida ? "ahora, " + fechaCorta(v.fecha_subida) : "sin día")}<PasoMontaje v={v} antes=" · " /></div></div>
      {v.fase === "subido" && <Boton icono="check" disabled={ocupado} onClick={() => guardar([[v, { fase: "publicado", antes: { fase: v.fase } }]], v.titulo + ": publicado")} style={{ width: "100%" }}>Ya está publicado</Boton>}
      {dias.map(f => { const xs = en(f), suyo = f === v.fecha_subida, abierto = lleno === f, cambiable = xs.length === 1 && xs[0].fase !== FINAL && v.fecha_subida && v.fecha_subida >= cont.hoy;
        return <div key={f} style={{ borderRadius: 12, border: "1px solid " + (suyo ? "rgba(250,204,21,.5)" : "var(--border)"), background: suyo ? AMARILLO_SUAVE : "var(--card)" }}>
          <button type="button" disabled={ocupado || suyo} aria-expanded={xs.length ? abierto : undefined} onClick={() => xs.length ? setLleno(abierto ? null : f) : poner(f)}
            style={{ width: "100%", minHeight: 50, display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", border: "none", background: "none", color: "var(--text)", fontFamily: "inherit", textAlign: "left", cursor: suyo ? "default" : "pointer" }}>
            <span style={{ flex: "none", fontWeight: 800, fontSize: 15 }}>{f === cont.hoy ? "Hoy" : f === sumar(cont.hoy, 1) ? "Mañana" : fechaCorta(f)}</span>
            <span style={{ flex: 1, minWidth: 0, textAlign: "right", fontSize: 13.5, fontWeight: 700, color: suyo ? AMARILLO : xs.length ? "var(--text-3)" : "#22C55E", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{suyo ? "Está aquí" : xs.length ? xs.map(x => x.titulo).join(", ") : "Libre"}</span></button>
          {abierto && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", padding: "0 12px 12px" }}>
            {cambiable && <Boton peque tipo="amarillo" disabled={ocupado} onClick={() => guardar([[v, { fecha_subida: f }], [xs[0], { fecha_subida: v.fecha_subida }]], "Cambiados de día")}>Cambiar uno por otro</Boton>}
            <Boton peque disabled={ocupado} onClick={() => poner(f)}>Publicar {xs.length > 1 ? "también ese día" : "los dos ese día"}</Boton></div>}
        </div>; })}
      <div style={{ fontWeight: 800, fontSize: 14, marginTop: 6 }}>Otro día</div>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}><div style={{ flex: 1, minWidth: 0 }}><Entrada type="date" aria-label="Otro día" value={otro} onChange={e => setOtro(e.target.value)} /></div>
        <Boton disabled={ocupado || !otro || otro === v.fecha_subida} onClick={() => poner(otro)}>Poner</Boton></div>
      {v.fecha_subida && <Boton tipo="nada" disabled={ocupado} onClick={() => poner(null)}>Dejarlo sin día</Boton>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}

/** En el calendario: lo grabado que aún no tiene día de subida. */
export function SinDiaCalendario({ videos, datos, hoy, onAbrir, onDia }) {
  const [todos, setTodos] = useState(false);
  const xs = videos.filter(v => !v.fecha_subida && grabadoYa(v) && v.fase !== FINAL && v.subida !== "si").sort((a, b) => (quizaPublicado(a, hoy) ? 1 : 0) - (quizaPublicado(b, hoy) ? 1 : 0) || String(b.creado || "").localeCompare(String(a.creado || "")));
  if (!xs.length) return null;
  return <Tarjeta pad={12}>
    <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 4 }}>Sin día de subida · {xs.length}</div>
    {(todos ? xs : xs.slice(0, 3)).map((v, i) => { const n = datos.negocios.find(x => x.id === v.negocio);
      return <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "7px 0", borderTop: i ? "1px solid var(--border)" : "none" }}>
        <button type="button" onClick={() => onAbrir(v)} style={{ flex: 1, minWidth: 0, minHeight: 44, textAlign: "left", background: "none", border: "none", padding: 0, color: "var(--text)", fontFamily: "inherit", cursor: "pointer" }}>
          <div style={{ fontWeight: 700, fontSize: 14.5, lineHeight: 1.3, overflowWrap: "anywhere" }}>{v.titulo}</div>
          <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 1 }}><span style={{ color: (n && n.color) || undefined, fontWeight: 700 }}>{n ? n.nombre : "Negocio"}</span>{quizaPublicado(v, hoy) ? " · en Drive, ¿ya publicado?" : <PasoMontaje v={v} antes=" · " />}</div></button>
        <Boton peque onClick={() => onDia(v)}>Poner día</Boton></div>; })}
    {xs.length > 3 && <Boton peque tipo="nada" onClick={() => setTodos(!todos)}>{todos ? "Ver menos" : "Ver los " + xs.length}</Boton>}
  </Tarjeta>;
}

const parecido = (a, b) => { const p = (t) => new Set(String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter(x => x.length > 2)); const A = p(a), B = p(b); return [...A].filter(x => B.has(x)).length; };
/** En la ficha del vídeo: su carpeta de montaje, y unirla al vídeo del plan que era. */
export function DeCarpeta({ v, cont, aviso, onUnido }) {
  const [abierto, setAbierto] = useState(false), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const c = v.carpeta_info; if (!v.carpeta || !c) return null;
  const xs = c.auto && v.fase !== FINAL ? cont.videos.filter(x => x.negocio === v.negocio && x.id !== v.id && !x.carpeta && x.fase !== FINAL).sort((a, b) => parecido(b.titulo, v.titulo) - parecido(a.titulo, v.titulo) || (a.fecha_subida || "9").localeCompare(b.fecha_subida || "9")) : [];
  const unir = async (x) => {
    if (!confirm("¿«" + v.titulo + "» es el mismo vídeo que «" + x.titulo + "»? Se quedan en uno solo, con su idea y su carpeta.")) return;
    setOcupado(true); setError("");
    try { const r = await api("carpeta_unir", { id: v.id, con: x.id }); cont.quitaVideo(r.quitado); cont.ponVideo(r.video); aviso("Unidos en «" + r.video.titulo + "»"); onUnido(); }
    catch (e) { setError(e.message); setOcupado(false); }
  };
  return <div style={{ padding: 12, borderRadius: 12, border: "1px solid var(--border)", background: "rgba(255,255,255,.025)", display: "flex", flexDirection: "column", gap: 8 }}>
    <div style={{ display: "flex", gap: 9, alignItems: "flex-start" }}><span style={{ color: "var(--text-2)", marginTop: 1 }}><Ic n="archivo" tam={17} /></span>
      <div style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 1.45 }}><b>Carpeta de montaje</b>{c.nombre && c.nombre !== v.titulo ? " «" + c.nombre + "»" : ""}
        <div style={{ fontSize: 13, color: "var(--text-3)" }}>{c.falta ? "Ya no está en RandomStudio" : <><PasoMontaje v={v} />{enMontaje(v) && c.clips ? " · " : ""}{c.clips ? c.clips + (c.clips === 1 ? " clip" : " clips") : ""}</>}</div></div></div>
    {xs.length > 0 && !abierto && <div><Boton peque onClick={() => setAbierto(true)}>Ya estaba en el plan con otro título</Boton></div>}
    {abierto && <><div style={{ fontSize: 13.5, color: "var(--text-2)" }}>¿Cuál es?</div>
      {xs.slice(0, 12).map(x => <button key={x.id} type="button" disabled={ocupado} onClick={() => unir(x)} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 46, textAlign: "left", padding: "8px 10px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
        <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontWeight: 700, fontSize: 14, overflowWrap: "anywhere" }}>{x.titulo}</span><span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{x.fecha_subida ? fechaCorta(x.fecha_subida) : "sin día"}</span></span><FaseChip id={x.fase} peque /></button>)}
      <div><Boton peque tipo="nada" onClick={() => setAbierto(false)}>Ninguno</Boton></div></>}
    {error && <Aviso tipo="error">{error}</Aviso>}
  </div>;
}
