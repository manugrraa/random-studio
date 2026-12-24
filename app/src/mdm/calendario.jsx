/* MDM Studio 0.4 (10-12-2026): CALENDARIO DE GRABACIONES.
 *  - (0.28.0, 22-12, Manu: «en MDM Studio con la vista general verías los vídeos de los perfiles a los que tiene acceso») y los
 *    VÍDEOS que se publican: en General, los de todos los negocios que ve esa persona; dentro de un negocio, solo los suyos.
 *  - Agenda (los próximos días) y Mes. «Mío» enseña solo las grabaciones en las que voy yo; «General», todas.
 *  - Cada grabación: negocio, día y hora, quién va, estado (por concretar, confirmada, hecha, cancelada), dirección (abre
 *    Maps), el contacto del negocio (llamar o WhatsApp), qué vídeos se graban (del plan del negocio), el material y notas.
 *  - Hoja de rodaje: al llegar, los vídeos con su gancho y su guion para ir tachando. Al terminar, la grabación queda
 *    «hecha» y los vídeos tachados pasan a «Grabado».
 *  - Calendario del móvil: un enlace privado .ics (Ajustes) con aviso la tarde antes y una hora antes. */
import React from "react";
import { api } from "./api";
import { useCarga } from "./vivo";
import { YT_BACKEND } from "../datos";
import { FASES, faseDe, fechaCorta, fechaLarga, iso, deIso, sumar, lunes, FaseChip, FichaVideo, tarde } from "./contenido";
import { Libreto, libretoListo } from "./guion";   // (0.12)
import { fichaDe, QueGrabar } from "./nichos";
import { PasoMontaje, PonerDia, Reorganizar, SinDiaCalendario } from "./carpetas";   // (0.34.0)
import { Rodaje, VerGrabacion } from "./rodaje";   // (0.27.0) el día de grabación en el móvil
import { esMovil, useMovil, direccionesNeg, textoDir, useFicha, AvisoChoque, Recuperado, veNegocio, useAlVolver, ErrorCarga, AMARILLO, AMARILLO_SUAVE, Aviso, Boton, Campo, DIAS, Entrada, Grupo, Ic, Inicial, ROJO, Selector, Tarjeta, Titulo, VERDE, Ventana, hace } from "./ui";
const { useState, useEffect } = React;

export const ESTADOS_GRAB = [
  { id: "por_concretar", n: "Por concretar", c: "#A1A1AA" }, { id: "confirmada", n: "Confirmada", c: "#60A5FA" },
  { id: "hecha", n: "Hecha", c: "#22C55E" }, { id: "cancelada", n: "Cancelada", c: "#F87171" }];
const estadoG = (id) => ESTADOS_GRAB.find(e => e.id === id) || ESTADOS_GRAB[0];
const MATERIAL = ["Gimbal", "Micros", "Luz", "Trípode", "Batería extra", "Tarjetas de memoria", "Drone"];
const hora = (isoT) => new Date(isoT).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
const diaDe = (isoT) => iso(new Date(isoT));
const tarea = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, width: "100%", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" };

export function useGrabaciones() {
  const { d: lista, error, cargar, cambiar } = useCarga("grabaciones", () => api("grabaciones").then(r => r.grabaciones));
  useAlVolver(cargar);
  // (0.26.0) se ordena también al cambiar una (antes, al moverla de día se quedaba en su sitio de antes en la Agenda)
  const pon = (g) => cambiar(x => (x.some(y => y.id === g.id) ? x.map(y => y.id === g.id ? g : y) : [...x, g]).sort((a, b) => Date.parse(a.inicio) - Date.parse(b.inicio)));
  const quita = (id) => cambiar(x => x.filter(y => y.id !== id));
  return { lista, error, cargar, pon, quita };
}
/** Las grabaciones de la vista: un negocio, las mías, o todas. */
export const grabacionesDeVista = (lista, datos, vista, yo) => (lista || []).filter(g => vista === "mio" ? (g.quien || []).includes(yo.id) : vista === "general" ? true : g.negocio === vista);

export function Calendario({ datos, admin, yo, vista, pc, cont, grab, aviso, crear, setCrear }) {
  const [modo, setModo] = useState(() => { try { return localStorage.getItem("rmdm_cal_modo") || "agenda"; } catch (e) { return "agenda"; } });
  const [mes, setMes] = useState(() => iso(new Date()).slice(0, 7));
  const [abierta, setAbierta] = useState(null), [nueva, setNueva] = useState(null), [hoja, setHoja] = useState(null), [diaSel, setDiaSel] = useState(null), [pasadas, setPasadas] = useState(false);
  const ponModo = (m) => { setModo(m); try { localStorage.setItem("rmdm_cal_modo", m); } catch (e) {} };
  const [editar, setEditar] = useState(false);   // (0.27.0) en el móvil, tocar una la enseña; «Cambiar» abre el formulario
  useEffect(() => { if (crear === "calendario") { setNueva({ fecha: iso(new Date()) }); setCrear(null); } }, [crear]);   // desde Inicio
  const [ver, setVer0] = useState(() => { try { return localStorage.getItem("rmdm_cal_ver") || "todo"; } catch (e) { return "todo"; } }), [vid, setVid] = useState(null);
  const [mueve, setMueve] = useState(null), [reorg, setReorg] = useState(false);   // (0.34.0) el vídeo al que se le cambia el día
  const setVer = (x) => { setVer0(x); try { localStorage.setItem("rmdm_cal_ver", x); } catch (e) {} };
  if (!grab.lista) return <ErrorCarga error={grab.error} onReintentar={grab.cargar} />;
  const hoy = iso(new Date());
  const conVideos = vista !== "mio";   // «Mío» son las grabaciones en las que voy yo
  const gs = conVideos && ver === "videos" ? [] : grabacionesDeVista(grab.lista, datos, vista, yo);
  // el servidor solo manda los vídeos de los negocios a los que esta persona tiene acceso
  const pubs = !conVideos || ver === "grabaciones" ? [] : ((cont && cont.videos) || []).filter(v => v.fecha_subida && datos.negocios.some(n => n.id === v.negocio) && (vista === "general" || v.negocio === vista))
    .map(v => ({ ...v, _h: v.hora || (datos.negocios.find(n => n.id === v.negocio) || {}).hora_publicar || "" }));
  const tarjetaPub = (v) => <TarjetaPub key={v.id} v={v} datos={datos} hoy={hoy} onAbrir={() => setVid(v.id)} onDia={() => setMueve(v.id)} />;
  const deVista = ((cont && cont.videos) || []).filter(v => vista === "general" ? datos.negocios.some(n => n.id === v.negocio) : v.negocio === vista);
  const negsVista = vista === "general" ? datos.negocios : datos.negocios.filter(n => n.id === vista);
  const vMueve = mueve && ((cont && cont.videos) || []).find(v => v.id === mueve);
  const vAbierto = vid && ((cont && cont.videos) || []).find(v => v.id === vid);
  const g = abierta && grab.lista.find(x => x.id === abierta), gh = hoja && grab.lista.find(x => x.id === hoja);
  // (0.8.3) solo cuentan los vídeos que siguen en el plan (antes «2 vídeos» aunque uno ya se hubiera quitado)
  const existen = cont && cont.videos ? new Set(cont.videos.map(v => v.id)) : null;
  const tarjeta = (x) => <TarjetaGrab key={x.id} g={existen ? { ...x, videos: (x.videos || []).filter(id => existen.has(id)) } : x} datos={datos} onAbrir={() => { setEditar(false); setAbierta(x.id); }} />;
  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <Titulo accion={<Boton peque tipo="amarillo" icono="mas" disabled={!datos.negocios.length} onClick={() => setNueva({ fecha: (modo === "mes" && diaSel) || hoy })}>Grabación</Boton>}>Calendario</Titulo>
    <div style={{ display: "flex", gap: 4, background: "var(--card)", border: "1px solid var(--border)", borderRadius: 11, padding: 3 }}>
      {[["agenda", "Agenda"], ["mes", "Mes"]].map(([id, n]) => <button key={id} onClick={() => ponModo(id)} style={{ flex: 1, minHeight: pc ? 38 : 44, borderRadius: 8, padding: "8px 10px", fontSize: 13.5, fontWeight: 700, border: "none", cursor: "pointer", fontFamily: "inherit",
        background: modo === id ? AMARILLO_SUAVE : "transparent", color: modo === id ? AMARILLO : "var(--text-2)" }}>{n}</button>)}
    </div>
    {conVideos && <div style={{ display: "flex", gap: 6 }} role="group" aria-label="Qué se ve">
      {[["todo", "Todo"], ["grabaciones", "Grabaciones"], ["videos", "Vídeos"]].map(([id, n]) => <button key={id} type="button" aria-pressed={ver === id} onClick={() => setVer(id)} style={{ minHeight: pc ? 34 : 44, padding: "0 14px", borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
        background: ver === id ? AMARILLO_SUAVE : "transparent", color: ver === id ? AMARILLO : "var(--text-2)", border: "1px solid " + (ver === id ? "rgba(250,204,21,.45)" : "var(--border)") }}>{n}</button>)}</div>}
    {conVideos && ver !== "grabaciones" && cont && cont.videos && <>
      <SinDiaCalendario videos={deVista} datos={datos} hoy={hoy} onAbrir={v => setVid(v.id)} onDia={v => setMueve(v.id)} />
      {negsVista.some(n => (n.dias_subida || []).length) && <div><Boton peque icono="calendario" onClick={() => setReorg(true)} title="Un vídeo por día de subida, en los días de cada negocio">Reorganizar los vídeos</Boton></div>}</>}
    {vista === "mio" && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Solo las grabaciones en las que vas tú.</div>}
    {modo === "agenda" ? <Agenda gs={gs} pubs={pubs} tarjetaPub={tarjetaPub} ver={conVideos ? ver : "grabaciones"} hoy={hoy} tarjeta={tarjeta} pasadas={pasadas} setPasadas={setPasadas} />
      : <Mes gs={gs} pubs={pubs} tarjetaPub={tarjetaPub} datos={datos} mes={mes} setMes={setMes} hoy={hoy} diaSel={diaSel} setDiaSel={setDiaSel} tarjeta={tarjeta} pc={pc} onNueva={(f) => setNueva({ fecha: f })} />}
    {g && !pc && !editar && <VerGrabacion g={g} datos={datos} cont={cont} grab={grab} aviso={aviso} onCerrar={() => setAbierta(null)} onEditar={() => setEditar(true)} onHoja={() => { setHoja(g.id); setAbierta(null); }} />}
    {g && (pc || editar) && <FichaGrab g={g} datos={datos} yo={yo} cont={cont} grab={grab} aviso={aviso} onCerrar={() => { if (pc) setAbierta(null); setEditar(false); }} onHoja={() => { setHoja(g.id); setAbierta(null); }} />}
    {nueva && <FichaGrab nueva g={{ negocio: vista !== "general" && vista !== "mio" ? vista : (datos.negocios[0] || {}).id, inicio: new Date(nueva.fecha + "T10:00").toISOString(), quien: [yo.id], estado: "por_concretar", videos: [], material: [] }}
      datos={datos} yo={yo} cont={cont} grab={grab} aviso={aviso} onCerrar={() => setNueva(null)} onCreada={(id) => { setNueva(null); setAbierta(id); }} />}
    {vAbierto && <FichaVideo v={vAbierto} datos={datos} admin={admin} aviso={aviso} cont={cont} onCerrar={() => setVid(null)} />}
    {vMueve && <PonerDia v={vMueve} neg={datos.negocios.find(n => n.id === vMueve.negocio) || {}} cont={cont} aviso={aviso} onCerrar={() => setMueve(null)} />}
    {reorg && <Reorganizar negocios={negsVista} cont={cont} aviso={aviso} onCerrar={() => setReorg(false)} />}
    {gh && <HojaRodaje g={gh} datos={datos} cont={cont} grab={grab} aviso={aviso} onCerrar={() => setHoja(null)} />}
  </div>;
}

/** (0.28.0) Un vídeo o una foto que se publica ese día. */
function TarjetaPub({ v, datos, hoy, onAbrir, onDia }) {
  const n = datos.negocios.find(x => x.id === v.negocio), late = tarde(v, hoy);
  return <Tarjeta pad={12} onClick={onAbrir} style={{ borderLeft: "3px solid " + ((n && n.color) || "#A1A1AA") }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, minWidth: 44, color: "var(--text-2)" }}><Ic n="video" tam={17} />{v._h && <div style={{ fontWeight: 800, fontSize: 12.5, color: "var(--text)" }}>{v._h}</div>}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 14.5, lineHeight: 1.3, overflowWrap: "anywhere" }}>{v.titulo}</div>
        <div style={{ fontSize: 12.5, color: late ? ROJO : "var(--text-3)" }}>{(n ? n.nombre : "Negocio") + " · " + (v.fase === "publicado" ? "publicado" : "se publica") + (v.tipo === "foto" ? " (foto)" : "") + (late ? " · va tarde" : "")}<PasoMontaje v={v} antes=" · " /></div></div>
      <FaseChip id={v.fase} peque />
      {onDia && v.fase !== "publicado" && <button type="button" aria-label={"Cambiar el día de " + v.titulo} title="Cambiar el día" onClick={e => { e.stopPropagation(); onDia(); }}
        style={{ width: 44, height: 44, margin: "-6px -6px -6px -4px", flex: "none", borderRadius: 11, border: "none", background: "none", color: "var(--text-2)", cursor: "pointer", display: "grid", placeItems: "center" }}><Ic n="calendario" tam={19} /></button>}
    </div></Tarjeta>;
}
function TarjetaGrab({ g, datos, onAbrir, compacta }) {
  const n = datos.negocios.find(x => x.id === g.negocio), e = estadoG(g.estado);
  return <Tarjeta pad={compacta ? 9 : 12} onClick={onAbrir} style={{ borderLeft: "3px solid " + ((n && n.color) || "#A1A1AA"), opacity: g.estado === "cancelada" ? .5 : 1 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <div style={{ textAlign: "center", minWidth: 44 }}><div style={{ fontWeight: 800, fontSize: 15 }}>{hora(g.inicio)}</div>
        {g.fin && <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{hora(g.fin)}</div>}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 14.5, textDecoration: g.estado === "cancelada" ? "line-through" : "none" }}>{n ? n.nombre : "Negocio"}</div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {[(g.videos || []).length ? (g.videos.length === 1 ? "1 vídeo" : g.videos.length + " vídeos") : null, g.lugar].filter(Boolean).join(" · ") || "Sin vídeos apuntados"}</div></div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5 }}>
        <span style={{ fontSize: 11, fontWeight: 800, color: e.c }}>{e.n}</span>
        <div style={{ display: "flex", gap: 2 }}>{(g.quien || []).map(id => { const u = datos.equipo.find(x => x.id === id); return u ? <Inicial key={id} nombre={u.nombre} color={u.color} tam={20} /> : null; })}</div></div>
    </div></Tarjeta>;
}
function Agenda({ gs, pubs, tarjetaPub, ver, hoy, tarjeta, pasadas, setPasadas }) {
  // de cada día, primero lo que se graba y luego lo que se publica
  const todo = [...gs.map(g => ({ d: diaDe(g.inicio), k: "0" + g.inicio, id: g.id, ver: () => tarjeta(g), g })), ...pubs.map(v => ({ d: v.fecha_subida, k: "1" + (v._h || "99"), id: v.id, ver: () => tarjetaPub(v), g: v }))]
    .sort((a, b) => a.d.localeCompare(b.d) || a.k.localeCompare(b.k));
  const prox = todo.filter(x => x.d >= hoy), viejas = todo.filter(x => x.d < hoy).reverse();
  const porDia = []; for (const x of prox) { if (!porDia.length || porDia[porDia.length - 1].d !== x.d) porDia.push({ d: x.d, xs: [] }); porDia[porDia.length - 1].xs.push(x); }
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    {!prox.length && <Tarjeta><div style={{ color: "var(--text-3)", fontSize: 14, lineHeight: 1.5 }}>{ver === "videos" ? "No hay vídeos con día puesto a partir de hoy." : ver === "todo" ? "No hay grabaciones ni vídeos con día puesto a partir de hoy." : "No hay grabaciones próximas. Apunta una con «Grabación»."}</div></Tarjeta>}
    {porDia.map(x => <div key={x.d} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ fontSize: 12.5, fontWeight: 800, color: x.d === hoy ? AMARILLO : "var(--text-2)", padding: "4px 2px 0" }}>{x.d === hoy ? "Hoy · " : x.d === sumar(hoy, 1) ? "Mañana · " : ""}{fechaLarga(x.d)}</div>
      {x.xs.map(y => <React.Fragment key={y.id}>{y.ver()}</React.Fragment>)}</div>)}
    {viejas.length > 0 && <div><Boton peque tipo="nada" onClick={() => setPasadas(!pasadas)}>{pasadas ? "Ocultar lo pasado" : "Ver lo pasado (" + viejas.length + ")"}</Boton></div>}
    {pasadas && viejas.map(x => <div key={x.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}><div style={{ fontSize: 12, color: "var(--text-3)", padding: "0 2px" }}>{fechaCorta(x.d)}</div>{x.ver()}</div>)}
  </div>;
}
function Mes({ gs, pubs, tarjetaPub, datos, mes, setMes, hoy, diaSel, setDiaSel, tarjeta, pc, onNueva }) {
  const primero = mes + "-01", ini = lunes(primero);
  const [y, m] = mes.split("-").map(Number);
  const mover = (k) => { const d = new Date(y, m - 1 + k, 1); setMes(iso(d).slice(0, 7)); setDiaSel(null); };
  const dias = Array.from({ length: 42 }, (_, i) => sumar(ini, i)).filter((d, i) => i < 35 || d.slice(0, 7) === mes);
  const titulo = new Date(y, m - 1, 1).toLocaleDateString("es-ES", { month: "long", year: "numeric" });
  const delDia = (d) => gs.filter(g => diaDe(g.inicio) === d), pubsDe = (d) => pubs.filter(v => v.fecha_subida === d).sort((a, b) => (a._h || "99").localeCompare(b._h || "99"));
  // en la casilla: las grabaciones, con su hora y rellenas; los vídeos, con su título y solo el borde (en el móvil, punto lleno o aro)
  const delCuadro = (d) => [...delDia(d).map(g => ({ id: g.id, neg: g.negocio, t: hora(g.inicio), no: g.estado === "cancelada" })), ...pubsDe(d).map(v => ({ id: v.id, neg: v.negocio, t: v.titulo, pub: true }))];
  const sel = diaSel || (hoy.slice(0, 7) === mes ? hoy : null);
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <Boton peque icono="izq" onClick={() => mover(-1)} style={{ padding: "7px 10px" }} />
      <div style={{ flex: 1, textAlign: "center", fontWeight: 800, fontSize: 15 }}>{titulo.charAt(0).toUpperCase() + titulo.slice(1)}</div>
      <Boton peque icono="der" onClick={() => mover(1)} style={{ padding: "7px 10px" }} />
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: pc ? 6 : 3 }}>
      {DIAS.map(d => <div key={d.d} style={{ fontSize: 11, fontWeight: 800, color: "var(--text-3)", textAlign: "center" }}>{pc ? d.n : d.c}</div>)}
      {dias.map(d => { const xs = delCuadro(d), fuera = d.slice(0, 7) !== mes, esHoy = d === hoy, on = d === sel;
        return <button key={d} type="button" onClick={() => setDiaSel(d)} style={{ minHeight: pc ? 92 : 50, borderRadius: 10, padding: pc ? 6 : 4, display: "flex", flexDirection: "column", alignItems: pc ? "stretch" : "center", gap: 3, textAlign: "left",
          background: on ? AMARILLO_SUAVE : "rgba(255,255,255,.025)", border: "1px solid " + (on ? "rgba(250,204,21,.5)" : esHoy ? "rgba(250,204,21,.3)" : "var(--border)"), opacity: fuera ? .35 : 1, cursor: "pointer", fontFamily: "inherit", color: "var(--text)" }}>
          <span style={{ fontSize: 12, fontWeight: 800, color: esHoy ? AMARILLO : "var(--text-2)" }}>{deIso(d).getDate()}</span>
          {pc ? xs.slice(0, 3).map(g => { const n = datos.negocios.find(x => x.id === g.neg);
            return <span key={g.id} title={(n ? n.nombre + ": " : "") + g.t} style={{ fontSize: 11, fontWeight: 700, padding: "2px 5px", borderRadius: 6, background: g.pub ? "transparent" : ((n && n.color) || "#A1A1AA") + "26", border: "1px solid " + (g.pub ? ((n && n.color) || "#A1A1AA") + "66" : "transparent"), color: (n && n.color) || "#A1A1AA", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              textDecoration: g.no ? "line-through" : "none" }}>{g.pub ? g.t : g.t + " " + (n ? n.nombre : "")}</span>; })
            : <span style={{ display: "flex", gap: 2, flexWrap: "wrap", justifyContent: "center" }}>{xs.slice(0, 4).map(g => { const n = datos.negocios.find(x => x.id === g.neg), c = (n && n.color) || "#A1A1AA";
              return <span key={g.id} style={{ width: 7, height: 7, borderRadius: "50%", boxSizing: "border-box", background: g.pub ? "transparent" : c, border: "1.5px solid " + c, opacity: g.no ? .4 : 1 }} />; })}</span>}
          {pc && xs.length > 3 && <span style={{ fontSize: 10.5, color: "var(--text-3)" }}>y {xs.length - 3} más</span>}
        </button>; })}
    </div>
    {sel && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 2px 0" }}>
        <span style={{ fontSize: 13, fontWeight: 800, color: "var(--text-2)" }}>{fechaLarga(sel)}</span>
        <Boton peque tipo="nada" icono="mas" onClick={() => onNueva(sel)}>Grabación aquí</Boton></div>
      {delCuadro(sel).length ? <>{delDia(sel).map(tarjeta)}{pubsDe(sel).map(tarjetaPub)}</> : <div style={{ fontSize: 13, color: "var(--text-3)", padding: "0 2px" }}>Nada este día.</div>}
    </div>}
  </div>;
}

function FichaGrab({ g, nueva, datos, yo, cont, grab, aviso, onCerrar, onCreada, onHoja }) {
  const ficha = useFicha("rmdm_borrador_grab_" + (nueva ? "nueva" : g.id), g, x => ({ negocio: x.negocio || "", fecha: iso(new Date(x.inicio)), hIni: hora(x.inicio), hFin: x.fin ? hora(x.fin) : "", quien: x.quien || [], estado: x.estado,
    lugar: x.lugar || "", videos: (x.videos || []).filter(id => !cont || !cont.videos || cont.videos.some(v => v.id === id)), material: x.material || [], notas: x.notas || "" }),
    { aServidor: ({ fecha, hIni, hFin, ...c }, f) => { const t = (h) => { const d = new Date(f.fecha + "T" + h); return isNaN(d) ? null : d.toISOString(); };
      return { ...c, ...(fecha !== undefined || hIni !== undefined ? { inicio: t(f.hIni || "10:00") } : {}), ...(fecha !== undefined || hFin !== undefined ? { fin: f.hFin ? t(f.hFin) : null } : {}) }; } });
  const { f, setF, borr } = ficha;   // (0.26.0) solo se guarda lo tocado
  const [otro, setOtro] = useState(""), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const pon = (k, v) => setF(x => ({ ...x, [k]: v }));
  const n = datos.negocios.find(x => x.id === f.negocio);
  // (0.8.3) al cambiar de negocio, la dirección cambia con él si seguía siendo la del anterior (antes se quedaba la del primero)
  const dirDe = (x) => x && direccionesNeg(x)[0] ? textoDir(direccionesNeg(x)[0]) : "";
  const esDe = (x, lugar) => !!x && direccionesNeg(x).some(d => textoDir(d) === lugar);   // (0.8.11) varios locales
  const negAnt = React.useRef(f.negocio);
  useEffect(() => {
    const ant = datos.negocios.find(x => x.id === negAnt.current); negAnt.current = f.negocio;
    if (n && (!f.lugar || (ant && ant !== n && esDe(ant, f.lugar)))) pon("lugar", dirDe(n));
    if (n) setF(x => ({ ...x, quien: x.quien.filter(id => { const u = datos.equipo.find(e => e.id === id); return !u || veNegocio(u, n); }) }));
  }, [f.negocio]);
  const vids = (cont.videos || []).filter(v => v.negocio === f.negocio && (f.videos.includes(v.id) || FASES.findIndex(x => x.id === v.fase) < 2))
    .sort((a, b) => (a.fecha_subida || "9999").localeCompare(b.fecha_subida || "9999"));
  const tel = String((n && n.telefono) || "").replace(/[^\d+]/g, ""), wa = tel ? (tel.startsWith("+") ? tel.slice(1) : tel.length === 9 ? "34" + tel : tel) : "";
  const maps = f.lugar ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(f.lugar) : null;
  const alterna = (k, v) => pon(k, f[k].includes(v) ? f[k].filter(x => x !== v) : [...f[k], v]);
  const guardar = async (forzar) => {
    if (!nueva && !ficha.hay) { borr.limpiar(); onCerrar(); return; }
    setOcupado(true); setError(""); ficha.sinChoque();
    try {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(f.fecha || "")) throw new Error("Pon el día de la grabación");
      const inicio = new Date(f.fecha + "T" + (f.hIni || "10:00")), fin = f.hFin ? new Date(f.fecha + "T" + f.hFin) : null;
      if (isNaN(inicio) || (fin && isNaN(fin))) throw new Error("Esa hora no vale");
      if (fin && fin <= inicio) throw new Error("La hora de fin tiene que ser después de la de inicio");
      const r = await api("grabacion_guardar", nueva ? { negocio: f.negocio, inicio: inicio.toISOString(), fin: fin ? fin.toISOString() : null,
        quien: f.quien, estado: f.estado, lugar: f.lugar, videos: f.videos, material: f.material, notas: f.notas } : { id: g.id, ...ficha.paraGuardar(forzar) });
      borr.limpiar(); grab.pon(r.grabacion); aviso(nueva ? "Grabación apuntada" : "Guardada");
      if (nueva) onCreada(r.grabacion.id); else onCerrar();
    } catch (e) { if (!ficha.esChoque(e)) setError(e.message); }
    setOcupado(false);
  };
  const borrar = async () => { if (!confirm("¿Borrar esta grabación?")) return;
    try { await api("grabacion_borrar", { id: g.id }); grab.quita(g.id); aviso("Grabación borrada"); onCerrar(); } catch (e) { setError(e.message); } };
  return <Ventana titulo={nueva ? "Grabación nueva" : "Grabar en " + (n ? n.nombre : "MDM")} onCerrar={onCerrar} ancho={560}
    pie={<div style={{ display: "flex", gap: 8, width: "100%" }}>
      {!nueva && (g.videos || []).length > 0 && <Boton icono="lista" onClick={onHoja}>Hoja de rodaje</Boton>}
      <Boton tipo="amarillo" disabled={ocupado || !f.negocio} onClick={() => guardar()} style={{ flex: 1 }}>{ocupado ? "Guardando…" : nueva ? "Apuntar" : "Guardar"}</Boton></div>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <Campo etiqueta="Negocio"><Selector value={f.negocio} onChange={e => { pon("negocio", e.target.value); pon("videos", []); }}>{datos.negocios.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</Selector></Campo>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 8 }}>
        <div style={{ gridColumn: "1 / -1" }}><Campo etiqueta="Día"><Entrada type="date" value={f.fecha} onChange={e => pon("fecha", e.target.value)} /></Campo></div>
        <Campo etiqueta="Desde"><Entrada type="time" value={f.hIni} onChange={e => pon("hIni", e.target.value)} /></Campo>
        <Campo etiqueta="Hasta"><Entrada type="time" value={f.hFin} onChange={e => pon("hFin", e.target.value)} /></Campo>
      </div>
      <Grupo etiqueta="Quién va"><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {datos.equipo.filter(u => u.estado === "activo" && (veNegocio(u, datos.negocios.find(n => n.id === f.negocio)) || f.quien.includes(u.id))).map(u => { const on = f.quien.includes(u.id), c = u.color || "#A1A1AA";
          return <button key={u.id} type="button" onClick={() => alterna("quien", u.id)} style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: esMovil() ? 44 : 34, padding: "6px 13px 6px 7px", borderRadius: 999, fontSize: esMovil() ? 14.5 : 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
            background: on ? c + "26" : "transparent", color: on ? c : "var(--text-2)", border: "1px solid " + (on ? c + "66" : "var(--border)") }}><Inicial nombre={u.nombre} color={c} tam={20} />{u.nombre}</button>; })}</div></Grupo>
      <Grupo etiqueta="Estado"><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {ESTADOS_GRAB.map(e => { const on = f.estado === e.id; return <button key={e.id} type="button" onClick={() => pon("estado", e.id)} style={{ minHeight: esMovil() ? 44 : 36, boxSizing: "border-box", padding: "7px 13px", borderRadius: 999, fontSize: esMovil() ? 14 : 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
          background: on ? e.c : e.c + "14", color: on ? "#111" : e.c, border: "1px solid " + e.c + (on ? "" : "55") }}>{e.n}</button>; })}</div></Grupo>
      <Campo etiqueta="Dónde"><Entrada value={f.lugar} onChange={e => pon("lugar", e.target.value)} placeholder="Dirección" /></Campo>
      {n && direccionesNeg(n).length > 1 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: -6 }}>
        {direccionesNeg(n).map((d, i) => { const t = textoDir(d), on = f.lugar === t;
          return <button key={i} type="button" onClick={() => pon("lugar", t)} style={{ minHeight: 36, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
            background: on ? AMARILLO_SUAVE : "transparent", color: on ? AMARILLO : "var(--text-2)", border: "1px solid " + (on ? AMARILLO : "var(--border)") }}>{d.nombre || "Local " + (i + 1)}</button>; })}</div>}
      {(maps || tel) && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {maps && <a href={maps} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="pin">Cómo llegar</Boton></a>}
        {tel && <a href={"tel:" + tel} style={{ textDecoration: "none" }}><Boton peque icono="telefono">Llamar{n && n.contacto ? " a " + n.contacto : ""}</Boton></a>}
        {wa && <a href={"https://wa.me/" + wa} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="whatsapp">WhatsApp</Boton></a>}</div>}
      <Grupo etiqueta={"Qué vídeos se graban" + (f.videos.length ? " (" + f.videos.length + ")" : "")}>
        {!vids.length ? <div style={{ fontSize: 13, fontWeight: 400, color: "var(--text-3)" }}>Este negocio no tiene vídeos por grabar. Apúntalos en Vídeos (o con «Rellenar huecos»).</div> :
          <div style={{ display: "flex", flexDirection: "column", gap: 5, maxHeight: 260, overflowY: "auto" }}>
            {vids.map(v => { const on = f.videos.includes(v.id);
              return <button key={v.id} type="button" onClick={() => alterna("videos", v.id)} style={{ display: "flex", alignItems: "center", gap: 9, textAlign: "left", padding: "8px 10px", minHeight: esMovil() ? 48 : undefined, borderRadius: 10, cursor: "pointer", fontFamily: "inherit",
                border: "1px solid " + (on ? "rgba(250,204,21,.5)" : "var(--border)"), background: on ? "rgba(250,204,21,.07)" : "transparent", color: "var(--text)" }}>
                <span style={{ width: 18, height: 18, borderRadius: 5, flex: "none", border: "2px solid " + (on ? AMARILLO : "var(--text-3)"), background: on ? AMARILLO : "transparent", display: "flex", alignItems: "center", justifyContent: "center" }}>{on && <Ic n="check" tam={12} color="#111" grueso={3} />}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 600 }}>{v.titulo}</span>
                <span style={{ fontSize: 11.5, color: "var(--text-3)", whiteSpace: "nowrap" }}>{v.fecha_subida ? fechaCorta(v.fecha_subida) : "sin día"}</span></button>; })}
          </div>}
      </Grupo>
      <Grupo etiqueta="Material"><div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[...new Set([...MATERIAL, ...f.material])].map(m => { const on = f.material.includes(m);
          return <button key={m} type="button" onClick={() => alterna("material", m)} style={{ minHeight: esMovil() ? 44 : 36, boxSizing: "border-box", padding: "6px 13px", borderRadius: 999, fontSize: esMovil() ? 14 : 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
            background: on ? AMARILLO_SUAVE : "transparent", color: on ? AMARILLO : "var(--text-2)", border: "1px solid " + (on ? "rgba(250,204,21,.5)" : "var(--border)") }}>{m}</button>; })}
        <form onSubmit={e => { e.preventDefault(); if (otro.trim()) { pon("material", [...f.material, otro.trim()]); setOtro(""); } }} style={{ display: "flex" }}>
          <input value={otro} onChange={e => setOtro(e.target.value)} placeholder="Otro…" style={{ width: 96, padding: "6px 11px", borderRadius: 999, fontSize: 16, border: "1px dashed var(--border)", background: "transparent", color: "var(--text)", fontFamily: "inherit" }} /></form>
      </div></Grupo>
      <Campo etiqueta="Notas"><textarea rows={3} value={f.notas} onChange={e => pon("notas", e.target.value)} style={tarea} placeholder="Aparcar detrás, preguntar por Antonio…" /></Campo>
      {!nueva && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Apuntada {hace(g.creado)}{g.creado_por ? " por " + ((datos.equipo.find(u => u.id === g.creado_por) || {}).nombre || "alguien") : ""}.</div>}
      {!nueva && <div><Boton peque tipo="peligro" icono="basura" onClick={borrar}>Borrar</Boton></div>}
      <AvisoChoque ficha={ficha} ocupado={ocupado} onMio={() => guardar(true)} />
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}

/** La hoja de rodaje: los vídeos de la grabación con su gancho y su guion, para ir tachando. */
export function HojaRodaje(p) { return useMovil() ? <Rodaje {...p} /> : <HojaPC {...p} />; }
function HojaPC({ g, datos, cont, grab, aviso, onCerrar }) {
  const clave = "rmdm_hoja_" + g.id;
  const [hechos, setHechos] = useState(() => { try { return JSON.parse(localStorage.getItem(clave)) || []; } catch (e) { return []; } });
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const alterna = (id) => { const x = hechos.includes(id) ? hechos.filter(y => y !== id) : [...hechos, id]; setHechos(x); try { localStorage.setItem(clave, JSON.stringify(x)); } catch (e) {} };
  const n = datos.negocios.find(x => x.id === g.negocio);
  const vids = (g.videos || []).map(id => (cont.videos || []).find(v => v.id === id)).filter(Boolean).sort((a, b) => (a.fecha_subida || "9999").localeCompare(b.fecha_subida || "9999"));
  const terminar = async () => {
    if (hechos.length < vids.length && !confirm(hechos.length ? "Solo has tachado " + hechos.length + " de " + vids.length + ". ¿Terminar igualmente? Los que no están tachados siguen sin grabar."
      : "No has tachado ningún vídeo. ¿Terminar la grabación igualmente?")) return;
    setOcupado(true); setError("");
    try { const r = await api("grabacion_guardar", { id: g.id, estado: "hecha", grabados: hechos }); grab.pon(r.grabacion); if (r.videos) cont.ponVideos(r.videos);
      try { localStorage.removeItem(clave); } catch (e) {}
      aviso("Grabación hecha" + (hechos.length ? ": " + hechos.length + (hechos.length === 1 ? " vídeo pasa" : " vídeos pasan") + " a Grabado" : "")); onCerrar(); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  return <Ventana titulo={"Hoja de rodaje · " + (n ? n.nombre : "")} onCerrar={onCerrar} ancho={620}
    pie={<Boton tipo="amarillo" icono="check" disabled={ocupado} onClick={terminar} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Terminar grabación (" + hechos.length + " de " + vids.length + ")"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {(g.material || []).length > 0 && <div style={{ fontSize: 13, color: "var(--text-2)" }}><b>Material:</b> {g.material.join(", ")}</div>}
      {g.notas && <div style={{ fontSize: 13, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>{g.notas}</div>}
      <QueGrabar ficha={fichaDe(datos, n && n.nicho)} clave={"grab_" + g.id} />
      {vids.map((v, i) => { const idea = v.idea && (cont.ideas || []).find(x => x.id === v.idea), on = hechos.includes(v.id);
        return <div key={v.id} onClick={() => alterna(v.id)} style={{ display: "flex", gap: 12, padding: 13, borderRadius: 14, cursor: "pointer", border: "1px solid " + (on ? "rgba(34,197,94,.45)" : "var(--border)"), background: on ? "rgba(34,197,94,.07)" : "var(--bg-2, #111113)" }}>
          <span style={{ width: 26, height: 26, borderRadius: 8, flex: "none", border: "2px solid " + (on ? VERDE : "var(--text-3)"), background: on ? VERDE : "transparent", display: "flex", alignItems: "center", justifyContent: "center", marginTop: 1 }}>
            {on ? <Ic n="check" tam={16} color="#111" grueso={3} /> : <span style={{ fontSize: 12, fontWeight: 800, color: "var(--text-3)" }}>{i + 1}</span>}</span>
          <div style={{ flex: 1, minWidth: 0, opacity: on ? .6 : 1 }}>
            <div style={{ fontWeight: 800, fontSize: 15.5, textDecoration: on ? "line-through" : "none" }}>{v.titulo}</div>
            {idea && idea.gancho && <div style={{ fontSize: 14, color: AMARILLO, marginTop: 5 }}>«{idea.gancho}»</div>}
            {idea && libretoListo(idea.libreto) ? <div style={{ marginTop: 7 }} onClick={e => e.stopPropagation()}><Libreto libreto={idea.libreto} /></div>
              : idea && idea.guion && <div style={{ fontSize: 13.5, color: "var(--text-2)", marginTop: 5, whiteSpace: "pre-wrap", lineHeight: 1.5 }}>{idea.guion}</div>}
            <div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 6 }}>{[idea && idea.formato, idea && idea.a_camara && "a cámara", v.fecha_subida && "sale el " + fechaCorta(v.fecha_subida)].filter(Boolean).join(" · ")}</div>
          </div></div>; })}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}

/** Ajustes › calendario del móvil: el enlace privado .ics. */
export function EnlaceCalendario({ aviso }) {
  const [clave, setClave] = useState(() => { try { return localStorage.getItem("rmdm_ics") || ""; } catch (e) { return ""; } });
  const [ocupado, setOcupado] = useState(false), [tiene, setTiene] = useState(false);
  const url = clave ? YT_BACKEND.replace(/^https:/, "webcal:") + "/api/mdm/cal/" + clave + ".ics" : "";
  const pedir = async (nuevo) => {
    if (nuevo && (clave || tiene) && !confirm("El enlace de ahora dejará de funcionar (también en los calendarios donde ya lo añadiste). ¿Hacer uno nuevo?")) return;
    setOcupado(true);
    try { const r = await api("ics_enlace", { nuevo: !!nuevo }); if (r.tiene) setTiene(true);
      if (r.clave) { setClave(r.clave); setTiene(false); try { localStorage.setItem("rmdm_ics", r.clave); } catch (e) {} } }
    catch (e) { aviso(e.message); }
    setOcupado(false);
  };
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>Tus grabaciones en el calendario del iPhone o de Google, con aviso la tarde antes y una hora antes (los avisos los respeta el iPhone; Google Calendar no). El enlace es privado: no lo compartas.</div>
    {url ? <>
      <div style={{ fontSize: 12, wordBreak: "break-all", padding: "9px 11px", borderRadius: 10, background: "rgba(255,255,255,.04)", border: "1px solid var(--border)", color: "var(--text-2)" }}>{url}</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <a href={url} style={{ textDecoration: "none" }}><Boton peque tipo="amarillo" icono="calendario">Añadir al calendario</Boton></a>
        <Boton peque icono="enlace" onClick={() => { navigator.clipboard && navigator.clipboard.writeText(url.replace(/^webcal:/, "https:")).then(() => aviso("Enlace copiado")).catch(() => {}); }}>Copiar</Boton>
        <Boton peque tipo="nada" disabled={ocupado} onClick={() => pedir(true)}>Hacer uno nuevo</Boton></div>
    </> : tiene ? <>
      <Aviso>Ya tienes un enlace, creado desde otro dispositivo (por seguridad no se puede volver a enseñar). Si lo has perdido, haz uno nuevo: el anterior dejará de funcionar.</Aviso>
      <div><Boton peque disabled={ocupado} onClick={() => pedir(true)}>Hacer uno nuevo</Boton></div>
    </> : <div><Boton peque icono="calendario" disabled={ocupado} onClick={() => pedir(false)}>{ocupado ? "Creando…" : "Crear mi enlace"}</Boton></div>}
  </div>;
}
