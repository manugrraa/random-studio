/* MDM Studio 0.27.0 (22-12-2026): EL DÍA DE GRABACIÓN EN EL MÓVIL. Manu: «a veces lo que está diseñado por ordenador no queda tan
 * bien, aunque sea responsive… que diseñes también todo para móvil, para que sea mucho más fácil de usar». En la calle no se
 * rellena un formulario: se mira a qué hora es, se va, se llama y se graba. Por eso, en el móvil:
 *  - HoyGrabas: arriba en Inicio, con la hoja de rodaje, cómo llegar, llamar y WhatsApp a un toque.
 *  - VerGrabacion: tocar una grabación la ENSEÑA (antes abría el formulario); cambiarla es el segundo botón.
 *  - Rodaje: la hoja a pantalla completa, un vídeo cada vez, letra grande, la pantalla no se apaga y un solo botón abajo.
 * En el PC sigue la hoja de siempre (calendario.jsx › HojaRodaje) y tocar una grabación abre su ficha. */
import React from "react";
import { api } from "./api";
import { fechaCorta, fechaLarga, iso } from "./contenido";
import { Libreto, libretoListo } from "./guion";
import { fichaDe, QueGrabar } from "./nichos";
import { Acciones, AMARILLO, AMARILLO_SUAVE, Aviso, Boton, contactoDe, Ic, Inicial, mapaDe, Plegable, Tarjeta, Ventana, VERDE } from "./ui";
const { useEffect, useState } = React;

const hora = (t) => new Date(t).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const leerLS = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } };
const ponerLS = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const ESTADO = { por_concretar: ["Por concretar", "#A1A1AA"], confirmada: ["Confirmada", "#60A5FA"], hecha: ["Hecha", "#22C55E"], cancelada: ["Cancelada", "#F87171"] };

/** Ir, llamar y escribir: lo que se toca de camino. */
function AccionesGrab({ g, neg }) {
  const c = contactoDe(neg && neg.telefono);
  return <Acciones ops={[g.lugar && { ic: "pin", n: "Cómo llegar", href: mapaDe(g.lugar) }, c.tel && { ic: "telefono", n: "Llamar", href: "tel:" + c.tel }, c.wa && { ic: "whatsapp", n: "WhatsApp", href: "https://wa.me/" + c.wa }]} />;
}
/** Inicio en el móvil: la grabación de hoy (o la de mañana), con todo a un toque. */
export function HoyGrabas({ gs, datos, cont, onVer, onHoja }) {
  return gs.map(g => { const neg = datos.negocios.find(n => n.id === g.negocio), d = new Date(g.inicio), esHoy = iso(d) === iso(new Date());
    const n = (g.videos || []).filter(id => (cont.videos || []).some(v => v.id === id)).length;
    return <Tarjeta key={g.id} pad={14} style={{ borderColor: esHoy ? "rgba(250,204,21,.5)" : "var(--border)", background: esHoy ? "linear-gradient(180deg, rgba(250,204,21,.09), rgba(250,204,21,.02))" : "var(--bg-2, #111113)" }}>
      <button type="button" onClick={() => onVer(g.id)} style={{ display: "block", width: "100%", textAlign: "left", background: "none", border: "none", padding: 0, color: "var(--text)", fontFamily: "inherit", cursor: "pointer" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <span style={{ fontSize: 13.5, fontWeight: 800, color: esHoy ? AMARILLO : "var(--text-2)" }}>{esHoy ? "Hoy grabas" : "Mañana grabas"}</span>
          <span style={{ marginLeft: "auto", fontSize: 13, fontWeight: 700, color: ESTADO[g.estado][1] }}>{ESTADO[g.estado][0]}</span></div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginTop: 6 }}>
          <span style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 26, fontWeight: 800, letterSpacing: -.5 }}>{hora(g.inicio)}</span>
          <span style={{ fontSize: 18, fontWeight: 800, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{neg ? neg.nombre : "Negocio"}</span></div>
        <div style={{ fontSize: 14.5, color: "var(--text-2)", marginTop: 4, lineHeight: 1.4 }}>{[n ? (n === 1 ? "1 vídeo" : n + " vídeos") : "Sin vídeos elegidos", g.lugar].filter(Boolean).join(" · ")}</div>
      </button>
      <div style={{ marginTop: 12 }}><AccionesGrab g={g} neg={neg} /></div>
      {n > 0 && <Boton tipo="amarillo" icono="lista" onClick={() => onHoja(g.id)} style={{ width: "100%", marginTop: 10 }}>Hoja de rodaje</Boton>}
    </Tarjeta>; });
}

/** Una grabación, para mirarla en el móvil. */
export function VerGrabacion({ g, datos, cont, grab, aviso, onCerrar, onHoja, onEditar }) {
  const neg = datos.negocios.find(n => n.id === g.negocio), d = new Date(g.inicio), [t, c] = ESTADO[g.estado] || ESTADO.por_concretar;
  const vids = (g.videos || []).map(id => (cont.videos || []).find(v => v.id === id)).filter(Boolean);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const confirmar = async () => { setOcupado(true); setError("");
    try { const r = await api("grabacion_guardar", { id: g.id, estado: "confirmada", antes: { estado: g.estado } }); grab.pon(r.grabacion); aviso("Grabación confirmada"); } catch (e) { setError(e.message); } setOcupado(false); };
  return <Ventana titulo={neg ? neg.nombre : "Grabación"} onCerrar={onCerrar} ancho={560}
    pie={<><Boton icono="lapiz" onClick={onEditar} style={{ flex: vids.length ? 1 : 2 }}>{vids.length ? "Cambiar" : "Elegir los vídeos"}</Boton>
      {vids.length > 0 && <Boton tipo="amarillo" icono="lista" onClick={onHoja} style={{ flex: 1.4 }}>Hoja de rodaje</Boton>}</>}>
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 30, fontWeight: 800, letterSpacing: -.6 }}>{hora(g.inicio)}</span>
        {g.fin && <span style={{ fontSize: 16, color: "var(--text-3)" }}>a {hora(g.fin)}</span>}
        <span style={{ marginLeft: "auto", fontSize: 13, fontWeight: 800, color: c, border: "1px solid " + c + "66", background: c + "1A", borderRadius: 999, padding: "4px 11px" }}>{t}</span></div>
      <div style={{ fontSize: 15.5, color: "var(--text-2)", marginTop: 3 }}>{fechaLarga(iso(d))}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 9, fontSize: 14.5, color: "var(--text-2)" }}>{(g.quien || []).map(id => { const u = datos.equipo.find(x => x.id === id); return u ? <span key={id} style={{ display: "inline-flex", alignItems: "center", gap: 6, marginRight: 6 }}><Inicial nombre={u.nombre} color={u.color} tam={24} />{u.nombre}</span> : null; })}</div>
    </div>
    {g.estado === "por_concretar" && <Boton icono="check" disabled={ocupado} onClick={confirmar} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Ya está confirmada"}</Boton>}
    {g.lugar && <div style={{ fontSize: 15.5, lineHeight: 1.4 }}>{g.lugar}</div>}
    <AccionesGrab g={g} neg={neg} />
    {g.notas && <div style={{ fontSize: 15, lineHeight: 1.5, whiteSpace: "pre-wrap", padding: "11px 13px", borderRadius: 12, background: "rgba(255,255,255,.04)", border: "1px solid var(--border)" }}>{g.notas}</div>}
    <div><div style={{ fontWeight: 800, fontSize: 15, marginBottom: 4 }}>{vids.length ? "Se graban " + vids.length : "Vídeos"}</div>
      {!vids.length && <div style={{ fontSize: 14.5, color: "var(--text-3)", lineHeight: 1.45 }}>Aún no hay ninguno elegido.</div>}
      {vids.map((v, i) => <div key={v.id} style={{ display: "flex", gap: 11, padding: "10px 0", borderTop: i ? "1px solid var(--border)" : "none" }}>
        <span style={{ color: "var(--text-3)", fontWeight: 800, fontSize: 14, minWidth: 16 }}>{i + 1}</span><span style={{ flex: 1, minWidth: 0, fontSize: 15.5, fontWeight: 600, lineHeight: 1.35 }}>{v.titulo}</span></div>)}</div>
    {(g.material || []).length > 0 && <div style={{ fontSize: 14.5, color: "var(--text-2)", lineHeight: 1.5 }}><b style={{ color: "var(--text)" }}>Lleva: </b>{g.material.join(", ")}</div>}
    {error && <Aviso tipo="error">{error}</Aviso>}
  </Ventana>;
}

/** Que no se apague la pantalla mientras se lee el guion (si el móvil lo deja). */
function usePantallaEncendida() {
  useEffect(() => { let lock = null, vivo = true;
    const pedir = async () => { try { if (navigator.wakeLock && document.visibilityState === "visible") { const l = await navigator.wakeLock.request("screen"); if (vivo) lock = l; else l.release(); } } catch (e) {} };
    pedir(); document.addEventListener("visibilitychange", pedir);
    return () => { vivo = false; document.removeEventListener("visibilitychange", pedir); try { lock && lock.release(); } catch (e) {} };
  }, []);
}
/** La hoja de rodaje en el móvil: un vídeo cada vez. Los tics se guardan donde siempre (rmdm_hoja_<id>), así que al cerrarla no se pierden. */
export function Rodaje({ g, datos, cont, grab, aviso, onCerrar }) {
  usePantallaEncendida();
  const clave = "rmdm_hoja_" + g.id, claveMat = "rmdm_material_" + g.id;
  const [hechos, setHechos] = useState(() => leerLS(clave)), [material, setMaterial] = useState(() => leerLS(claveMat)), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const neg = datos.negocios.find(n => n.id === g.negocio);
  const vids = (g.videos || []).map(id => (cont.videos || []).find(v => v.id === id)).filter(Boolean).sort((a, b) => (a.fecha_subida || "9999").localeCompare(b.fecha_subida || "9999"));
  // 0 = antes de empezar (material y qué no puede faltar); 1..n = cada vídeo; n + 1 = el final
  const primero = () => { const i = vids.findIndex(v => !hechos.includes(v.id)); return hechos.length ? (i < 0 ? vids.length + 1 : i + 1) : 0; };
  const [paso, setPaso] = useState(primero);
  const arriba = () => { const c = document.querySelector(".rf-ventana .rmdm-rodaje"); if (c && c.parentElement) c.parentElement.scrollTop = 0; };
  const ir = (p) => { setPaso(Math.max(0, Math.min(vids.length + 1, p))); setTimeout(arriba, 0); };
  const marcar = (id, si) => { const x = si ? [...new Set([...hechos, id])] : hechos.filter(y => y !== id); setHechos(x); ponerLS(clave, x); return x; };
  const v = paso >= 1 && paso <= vids.length ? vids[paso - 1] : null, idea = v && v.idea && (cont.ideas || []).find(i => i.id === v.idea), hecho = v && hechos.includes(v.id);
  const van = vids.filter(x => hechos.includes(x.id)).length;
  const terminar = async () => {
    setOcupado(true); setError("");
    try { const r = await api("grabacion_guardar", { id: g.id, estado: "hecha", grabados: hechos }); grab.pon(r.grabacion); if (r.videos) cont.ponVideos(r.videos);
      ponerLS(clave, null); ponerLS(claveMat, null); aviso("Grabación hecha" + (van ? ": " + van + (van === 1 ? " vídeo pasa" : " vídeos pasan") + " a Grabado" : "")); onCerrar(); }
    catch (e) { setError(e.message + (e.red ? " Lo tachado está guardado: ciérrala y termina cuando tengas cobertura." : "")); }
    setOcupado(false);
  };
  const punto = (p, on, ok, txt, et) => <button key={p} type="button" aria-label={et} aria-current={on ? "step" : undefined} onClick={() => ir(p)} style={{ flex: "none", width: 44, height: 44, display: "grid", placeItems: "center", background: "none", border: "none", padding: 0, cursor: "pointer", fontFamily: "inherit" }}>
    <span style={{ width: 34, height: 34, borderRadius: 11, display: "grid", placeItems: "center", fontSize: 15, fontWeight: 800, border: "2px solid " + (on ? AMARILLO : ok ? VERDE : "var(--border)"), background: ok ? "rgba(34,197,94,.16)" : on ? AMARILLO_SUAVE : "transparent", color: ok ? VERDE : on ? AMARILLO : "var(--text-2)" }}>{txt}</span></button>;
  return <Ventana titulo={neg ? neg.nombre : "Rodaje"} onCerrar={onCerrar} ancho={620}
    pie={paso === 0 ? <Boton tipo="amarillo" onClick={() => ir(1)} style={{ width: "100%" }}>Empezar a grabar</Boton>
      : v ? <><Boton aria-label="Anterior" icono="izq" onClick={() => ir(paso - 1)} style={{ width: 52, padding: 0 }} />
        <Boton tipo={hecho ? "normal" : "amarillo"} icono={hecho ? undefined : "check"} onClick={() => { if (hecho) { marcar(v.id, false); return; } marcar(v.id, true); ir(paso + 1); }} style={{ flex: 1 }}>{hecho ? "Quitar el «grabado»" : "Grabado"}</Boton>
        <Boton aria-label="Siguiente" icono="der" onClick={() => ir(paso + 1)} style={{ width: 52, padding: 0 }} /></>
      : <><Boton aria-label="Anterior" icono="izq" onClick={() => ir(vids.length)} style={{ width: 52, padding: 0 }} /><Boton tipo="amarillo" icono="check" disabled={ocupado} onClick={terminar} style={{ flex: 1 }}>{ocupado ? "Guardando…" : "Terminar la grabación"}</Boton></>}>
    <span className="rmdm-grande rmdm-rodaje" hidden />
    <div style={{ display: "flex", gap: 2, overflowX: "auto", margin: "0 -5px" }}>
      {punto(0, paso === 0, false, <Ic n="lista" tam={16} />, "Antes de empezar")}
      {vids.map((x, i) => punto(i + 1, paso === i + 1, hechos.includes(x.id), hechos.includes(x.id) ? <Ic n="check" tam={16} grueso={3} /> : i + 1, "Vídeo " + (i + 1) + ": " + x.titulo))}
      {punto(vids.length + 1, paso === vids.length + 1, false, <Ic n="saltar" tam={15} />, "Terminar")}</div>
    {paso === 0 && <>
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -.3 }}>Antes de empezar</div>
      {g.notas && <div style={{ fontSize: 16, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{g.notas}</div>}
      {(g.material || []).length > 0 && <Plegable titulo="Material" nota={material.length + " de " + g.material.length} abierto>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, paddingTop: 4 }}>{g.material.map(m => { const on = material.includes(m);
          return <button key={m} type="button" aria-pressed={on} onClick={() => { const x = on ? material.filter(y => y !== m) : [...material, m]; setMaterial(x); ponerLS(claveMat, x); }} style={{ minHeight: 46, padding: "8px 15px", borderRadius: 999, fontSize: 15, fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
            display: "inline-flex", alignItems: "center", gap: 7, border: "1px solid " + (on ? VERDE : "var(--border)"), background: on ? "rgba(34,197,94,.14)" : "transparent", color: on ? VERDE : "var(--text)" }}>{on && <Ic n="check" tam={15} grueso={3} />}{m}</button>; })}</div></Plegable>}
      <QueGrabar ficha={fichaDe(datos, neg && neg.nicho)} clave={"grab_" + g.id} abierto={!(g.material || []).length} />
    </>}
    {v && <>
      <div><div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--text-3)" }}>Vídeo {paso} de {vids.length}{v.fecha_subida ? " · sale el " + fechaCorta(v.fecha_subida) : ""}</div>
        <div style={{ fontSize: 23, fontWeight: 800, letterSpacing: -.3, lineHeight: 1.22, marginTop: 4 }}>{v.titulo}</div></div>
      {idea && idea.gancho && <div style={{ padding: "13px 15px", borderRadius: 14, background: AMARILLO_SUAVE, border: "1px solid rgba(250,204,21,.4)" }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: AMARILLO }}>Primera frase</div><div style={{ fontSize: 19, fontWeight: 700, lineHeight: 1.35, marginTop: 4 }}>{idea.gancho}</div></div>}
      {idea && idea.tipo === "lista" && (idea.lista || []).length > 0 && <ol style={{ margin: 0, paddingLeft: 26, fontSize: 18, fontWeight: 600, lineHeight: 1.7 }}>{idea.lista.map((x, i) => <li key={i}>{x}</li>)}</ol>}
      {idea && (libretoListo(idea.libreto) ? <Libreto libreto={idea.libreto} tam={17} /> : idea.guion ? <div style={{ fontSize: 17, lineHeight: 1.55, whiteSpace: "pre-wrap" }}>{idea.guion}</div> : null)}
      {!idea && <div style={{ fontSize: 15, color: "var(--text-3)", lineHeight: 1.5 }}>{v.notas || "Este vídeo no tiene guion."}</div>}
      {idea && v.notas && <div style={{ fontSize: 15, color: "var(--text-2)", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{v.notas}</div>}
      {idea && idea.formato && <div style={{ fontSize: 14, color: "var(--text-3)" }}>{[idea.formato, idea.a_camara && !/c[aá]mara/i.test(idea.formato) && "a cámara"].filter(Boolean).join(" · ")}</div>}
    </>}
    {paso === vids.length + 1 && <>
      <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: -.3 }}>{van === vids.length ? "Todo grabado" : van ? "Grabados " + van + " de " + vids.length : "Aún no has marcado ninguno"}</div>
      {van < vids.length && <div style={{ fontSize: 15.5, color: "var(--text-2)", lineHeight: 1.5 }}>Los que no estén marcados siguen por grabar:</div>}
      <div>{vids.map((x, i) => { const on = hechos.includes(x.id); return <button key={x.id} type="button" onClick={() => marcar(x.id, !on)} role="checkbox" aria-checked={on} style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left", minHeight: 52, padding: "10px 0", border: "none", borderTop: i ? "1px solid var(--border)" : "none", background: "none", color: "var(--text)", fontFamily: "inherit", cursor: "pointer" }}>
        <span style={{ width: 26, height: 26, flex: "none", borderRadius: 8, border: "2px solid " + (on ? VERDE : "var(--text-3)"), background: on ? VERDE : "transparent", display: "grid", placeItems: "center" }}>{on && <Ic n="check" tam={16} color="#06120a" grueso={3} />}</span>
        <span style={{ fontSize: 16, fontWeight: 600, lineHeight: 1.35 }}>{x.titulo}</span></button>; })}</div>
      <QueGrabar ficha={fichaDe(datos, neg && neg.nicho)} clave={"grab_" + g.id} />
    </>}
    {error && <Aviso tipo="error">{error}</Aviso>}
  </Ventana>;
}
