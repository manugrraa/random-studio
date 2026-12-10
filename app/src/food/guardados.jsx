/* RandomFood (10-12-2026, 4.79.0): guardados con carpetas, el registro de me gusta y compartir por enlace. Él:
 *  «un sistema de guardado de comida… que se pueda compartir… por enlace… WhatsApp, Instagram, TikTok, a quien yo quiera»
 *  «en ajustes… las cosas que has guardado como un registro y también los me gusta… en los guardados puedas crear como
 *  carpetas… una carpeta de guardado general… literalmente como en Instagram… postres… carne».
 * Guardar (el marcador) la mete en «Todo lo guardado»; desde el aviso que sale se elige además una carpeta. Quitarla de
 * guardados la quita de todas sus carpetas; quitarla de una carpeta la deja en «Todo lo guardado». */
import React from "react";
import { createPortal } from "react-dom";
import { api, falsa } from "./api";
import { YT_BACKEND } from "../datos";
import { BolaNota, Boton, Entrada, Foto, Ic, ROJO, Vacio, Ventana } from "./ui";
const { useState, useEffect, useRef } = React;

/** El enlace de una comida. (4.80.0) Va a la página del servidor <backend>/f/<id>, que da la vista previa con la foto
 *  del plato (WhatsApp, Instagram…) y salta a la app (?abrir=c:<id>). En pruebas (base falsa), directo a la app. */
export const enlaceComida = (id) => falsa() ? location.origin + location.pathname + "?abrir=c:" + id : YT_BACKEND + "/f/" + id;

/** (4.80.0) Él: «que esté bien dividido y con emoji… el título de la publicación entre comillas… "mira" el título… de
 *  arroba y el arroba de la persona que ha publicado… en RandomFood… y ya abajo sale el enlace». */
export const textoCompartir = (c, autor) => "🍽️ Mira “" + c.plato + "”" + (autor && autor.usuario ? " de @" + autor.usuario : "") + " en RandomFood";

/** Compartir: el menú del móvil (WhatsApp, Instagram, TikTok…) y, si no lo hay, copiar texto y enlace. `autor` es quien
 *  la subió (para su @). El enlace va dentro del texto, en su línea, para que salga siempre debajo y en ese orden. */
export async function compartirComida(c, avisar, autor) {
  const url = enlaceComida(c.id), todo = textoCompartir(c, autor) + "\n\n👉 " + url;
  if (navigator.share) {
    try { await navigator.share({ text: todo }); return; }
    catch (e) { if (e && e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(todo); avisar && avisar("Enlace copiado: pégalo donde quieras"); }
  catch (e) { window.prompt("Copia el enlace:", url); }
}

/** Un aviso corto abajo (por encima de la barra). Va al <body> para que no lo recorte ninguna ventana. */
export function Aviso({ texto, accion, onAccion, onFin, ms = 4500 }) {
  useEffect(() => { const t = setTimeout(onFin, ms); return () => clearTimeout(t); }, [texto]);
  return createPortal(<div style={{ position: "fixed", left: 12, right: 12, bottom: "calc(84px + env(safe-area-inset-bottom, 0px))", zIndex: 400, display: "flex", justifyContent: "center", pointerEvents: "none" }}>
    <div style={{ pointerEvents: "auto", display: "flex", alignItems: "center", gap: 12, maxWidth: 460, width: "100%", padding: "11px 14px", borderRadius: 14, background: "#26262B", color: "#fff", border: "1px solid rgba(255,255,255,.1)", boxShadow: "0 10px 30px rgba(0,0,0,.55)", fontFamily: "Inter, system-ui, sans-serif", animation: "rfo-aviso .18s ease-out" }}>
      <style>{"@keyframes rfo-aviso{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}"}</style>
      <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>{texto}</span>
      {accion && <button type="button" onClick={onAccion} style={{ fontSize: 14, fontWeight: 800, color: ROJO, padding: 0 }}>{accion}</button>}
    </div></div>, document.body);
}

/** El marcador de guardar (y su aviso con «Guardar en una carpeta»). */
export function BotonGuardar({ c, tam = 25, onCambio, conTexto }) {
  const [si, setSi] = useState(!!c.guardada), [aviso, setAviso] = useState(null), [carpetas, setCarpetas] = useState(false);
  useEffect(() => { setSi(!!c.guardada); }, [c.id, c.guardada]);
  const cambiar = async () => {
    const nuevo = !si; setSi(nuevo);
    try { await api("guardar", { id: c.id, si: nuevo }); setAviso(nuevo ? "Guardado" : "Quitado de guardados"); onCambio && onCambio(nuevo); }
    catch (e) { setSi(!nuevo); setAviso(e.message); }
  };
  const icono = <Ic n="guardar" tam={conTexto ? 16 : tam} relleno={si} color={si ? "currentColor" : "currentColor"} />;
  return <>
    {conTexto ? <Boton peque onClick={cambiar}>{icono}{si ? "Guardado" : "Guardar"}</Boton>
      : <button type="button" onClick={cambiar} aria-label={si ? "Quitar de guardados" : "Guardar"} style={{ padding: 8, display: "flex", color: "var(--text)" }}>{icono}</button>}
    {aviso && <Aviso texto={aviso} accion={aviso === "Guardado" ? "Guardar en una carpeta" : null} onAccion={() => { setAviso(null); setCarpetas(true); }} onFin={() => setAviso(null)} />}
    {carpetas && <ElegirCarpeta id={c.id} onCerrar={() => setCarpetas(false)} onGuardada={() => { setSi(true); onCambio && onCambio(true); }} />}
  </>;
}

/** Mosaico de 4 fotos (la portada de una carpeta). */
function Mosaico({ fotos, tam }) {
  const fs = (fotos || []).slice(0, 4);
  const estilo = { width: "100%", height: "100%" };
  return <div style={{ width: tam || "100%", aspectRatio: "1", borderRadius: 14, overflow: "hidden", background: "var(--card)", border: "1px solid var(--border)", display: "grid", gridTemplateColumns: fs.length > 1 ? "1fr 1fr" : "1fr", gridTemplateRows: fs.length > 2 ? "1fr 1fr" : "1fr", gap: 2 }}>
    {fs.length ? fs.map((f, i) => <Foto key={i} foto={f} peque style={{ ...estilo, gridRow: fs.length === 3 && i === 0 ? "span 2" : undefined }} />)
      : <span style={{ display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)" }}><Ic n="guardar" tam={28} /></span>}
  </div>;
}

/** Ventana para meter (o sacar) una comida de tus carpetas, y crear una nueva. */
export function ElegirCarpeta({ id, onCerrar, onGuardada }) {
  const [r, setR] = useState(null), [nueva, setNueva] = useState(""), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const cargar = () => api("carpetas", { id }).then(setR).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, [id]);
  const poner = async (cp) => {
    setError(""); setR(x => ({ ...x, carpetas: x.carpetas.map(y => y.id === cp.id ? { ...y, dentro: !cp.dentro } : y) }));
    try { await api("carpeta_poner", { carpeta_id: cp.id, id, si: !cp.dentro }); if (!cp.dentro) onGuardada && onGuardada(); cargar(); } catch (e) { setError(e.message); cargar(); }
  };
  const crear = async () => {
    if (!nueva.trim()) return; setOcupado(true); setError("");
    try { const x = await api("carpeta_guardar", { nombre: nueva.trim() }); await api("carpeta_poner", { carpeta_id: x.id, id, si: true }); setNueva(""); onGuardada && onGuardada(); await cargar(); } catch (e) { setError(e.message); }
    setOcupado(false);
  };
  return <Ventana titulo="Guardar en una carpeta" onCerrar={onCerrar} ancho={440} pie={<Boton tipo="rojo" onClick={onCerrar} style={{ flex: 1 }}>Listo</Boton>}>
    {!r ? <span style={{ color: "var(--text-3)" }}>{error || "Cargando…"}</span> : <>
      {!r.carpetas.length && <span style={{ fontSize: 13.5, color: "var(--text-3)", lineHeight: 1.45 }}>Aún no tienes carpetas. Crea una (por ejemplo «Postres» o «Carne») y lo que metas en ella también queda en «Todo lo guardado».</span>}
      {r.carpetas.map(cp => <button key={cp.id} type="button" onClick={() => poner(cp)} style={{ display: "flex", alignItems: "center", gap: 12, padding: 6, borderRadius: 12, textAlign: "left", color: "var(--text)" }}>
        <Mosaico fotos={cp.fotos} tam={52} />
        <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cp.nombre}</b><span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{cp.n === 1 ? "1 comida" : cp.n + " comidas"}</span></span>
        <span style={{ width: 26, height: 26, borderRadius: "50%", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", border: "2px solid " + (cp.dentro ? ROJO : "var(--border)"), background: cp.dentro ? ROJO : "transparent", color: "#fff" }}>{cp.dentro && <Ic n="check" tam={15} grueso={3} />}</span>
      </button>)}
      <div style={{ display: "flex", gap: 8, paddingTop: 6, borderTop: "1px solid var(--border)" }}>
        <Entrada value={nueva} maxLength={40} placeholder="Nueva carpeta" onChange={e => setNueva(e.target.value)} onKeyDown={e => { if (e.key === "Enter") crear(); }} />
        <Boton peque icono="mas" disabled={!nueva.trim() || ocupado} onClick={crear}>Crear</Boton></div>
      {error && <span style={{ fontSize: 13, color: "#F87171" }}>{error}</span>}
    </>}
  </Ventana>;
}

/** La cuadrícula de comidas (con su media), para guardados y me gusta. */
function Rejilla({ comidas, abrir }) {
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4 }}>
    {comidas.map(c => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", padding: 0 }}>
      <Foto foto={c.fotos[0]} peque style={{ width: "100%", height: "100%" }} alt={c.plato} />
      {(c.a_ciegas || c.nota_media != null) && <span style={{ position: "absolute", top: 4, right: 4 }}><BolaNota nota={c.nota_media} tam={32} oculta={c.a_ciegas} /></span>}
      <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "14px 6px 5px", background: "linear-gradient(transparent, rgba(0,0,0,.8))", color: "#fff", fontSize: 11, fontWeight: 800, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</span>
    </button>)}
  </div>;
}

/** Ajustes › Me gusta: todo a lo que le has dado me gusta, lo último primero. */
export function PaginaMeGusta({ abrir }) {
  const [r, setR] = useState(null), [error, setError] = useState("");
  useEffect(() => { api("mis_megusta").then(setR).catch(e => setError(e.message)); }, []);
  if (!r) return <span style={{ color: "var(--text-3)" }}>{error || "Cargando…"}</span>;
  return <>
    <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Lo que te ha gustado, lo último primero. Solo lo ves tú.</span>
    {r.comidas.length ? <Rejilla comidas={r.comidas} abrir={abrir} /> : <Vacio icono="corazon" texto="Aún no le has dado me gusta a nada." />}
  </>;
}

/** Ajustes › Guardados: «Todo lo guardado» y tus carpetas; dentro de cada una, sus comidas. */
export function PaginaGuardados({ abrir, carpeta, onCarpeta }) {
  const [r, setR] = useState(null), [lista, setLista] = useState(null), [error, setError] = useState(""), [nueva, setNueva] = useState(null), [menu, setMenu] = useState(false);
  const cargar = () => api("carpetas").then(setR).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, []);
  useEffect(() => { setLista(null); setMenu(false); if (carpeta) api("guardados", carpeta.id === "todo" ? {} : { carpeta_id: carpeta.id }).then(setLista).catch(e => setError(e.message)); }, [carpeta && carpeta.id]);
  const crear = async () => { if (!nueva || !nueva.trim()) return; try { await api("carpeta_guardar", { nombre: nueva.trim() }); setNueva(null); cargar(); } catch (e) { setError(e.message); } };
  const renombrar = async () => { const n = window.prompt("Nuevo nombre de la carpeta", carpeta.nombre); if (!n || !n.trim()) return; setMenu(false);
    try { await api("carpeta_guardar", { id: carpeta.id, nombre: n.trim() }); onCarpeta({ ...carpeta, nombre: n.trim() }); cargar(); } catch (e) { setError(e.message); } };
  const borrar = async () => { if (!window.confirm("¿Borrar la carpeta «" + carpeta.nombre + "»? Lo que tiene sigue en «Todo lo guardado».")) return;
    try { await api("carpeta_borrar", { id: carpeta.id }); onCarpeta(null); cargar(); } catch (e) { setError(e.message); } };
  if (carpeta) return <>
    {carpeta.id !== "todo" && <div style={{ display: "flex", gap: 8, position: "relative" }}>
      <span style={{ flex: 1, fontSize: 12.5, color: "var(--text-3)", alignSelf: "center" }}>Una carpeta tuya: solo la ves tú.</span>
      <Boton peque onClick={() => setMenu(!menu)}>Opciones</Boton>
      {menu && <div style={{ position: "absolute", right: 0, top: 40, zIndex: 5, display: "flex", flexDirection: "column", padding: 6, borderRadius: 12, background: "var(--card-2, #1c1c20)", border: "1px solid var(--border)", boxShadow: "0 10px 30px rgba(0,0,0,.5)" }}>
        <Boton tipo="nada" onClick={renombrar}>Cambiar el nombre</Boton><Boton tipo="nada" onClick={borrar} style={{ color: "#F87171" }}>Borrar la carpeta</Boton></div>}
    </div>}
    {error && <span style={{ fontSize: 13, color: "#F87171" }}>{error}</span>}
    {!lista ? <span style={{ color: "var(--text-3)" }}>Cargando…</span> : lista.comidas.length ? <Rejilla comidas={lista.comidas} abrir={abrir} />
      : <Vacio icono="guardar" texto={carpeta.id === "todo" ? "Aún no has guardado nada. Toca el marcador de una publicación para guardarla." : "Esta carpeta está vacía. Al guardar algo, elige «Guardar en una carpeta»."} />}
  </>;
  if (!r) return <span style={{ color: "var(--text-3)" }}>{error || "Cargando…"}</span>;
  const caja = (cp, k) => <button key={k} type="button" onClick={() => onCarpeta(cp)} style={{ display: "flex", flexDirection: "column", gap: 6, padding: 0, textAlign: "left", color: "var(--text)", minWidth: 0 }}>
    <Mosaico fotos={cp.fotos} /><span style={{ minWidth: 0 }}><b style={{ display: "block", fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{cp.nombre}</b>
      <span style={{ fontSize: 12, color: "var(--text-3)" }}>{cp.n === 1 ? "1 comida" : cp.n + " comidas"}</span></span></button>;
  return <>
    <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Solo lo ves tú. Lo que guardes con el marcador va a «Todo lo guardado»; además puedes ordenarlo en carpetas.</span>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
      {caja({ id: "todo", nombre: "Todo lo guardado", n: r.general.n, fotos: r.general.fotos }, "todo")}
      {r.carpetas.map(cp => caja(cp, cp.id))}
    </div>
    {nueva == null ? <Boton icono="mas" onClick={() => setNueva("")}>Nueva carpeta</Boton>
      : <div style={{ display: "flex", gap: 8 }}><Entrada value={nueva} maxLength={40} placeholder="Postres, Carne, Para el finde…" autoFocus onChange={e => setNueva(e.target.value)} onKeyDown={e => { if (e.key === "Enter") crear(); }} />
        <Boton peque tipo="rojo" disabled={!nueva.trim()} onClick={crear}>Crear</Boton><Boton peque onClick={() => setNueva(null)}>No</Boton></div>}
    {error && <span style={{ fontSize: 13, color: "#F87171" }}>{error}</span>}
  </>;
}
