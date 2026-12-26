/* MDM Studio (10-12-2026), fase 1 (0.1.0): la app por dentro.
 *  - Inicio: lo que se sube esta semana en cada negocio (sus días fijos) y, para Manu, lo que falta por configurar.
 *  - Negocios: los de MDM (los mismos perfiles que Brutos del Studio) con su nicho, días de subida, contacto y quién los ve.
 *  - Equipo (solo admin): dar de alta usuarios con la contraseña que pone Manu, desbloquear, cerrar sesiones y qué
 *    negocios ve cada uno.
 *  - Ajustes: mi contraseña, la versión y cerrar sesión.
 * Arriba, el selector de vista (General / Mío / un negocio). Móvil: barra de abajo; PC (≥ 900 px): barra lateral.
 * 0.2-0.7 (10-12): captación con mapa, ideas y vídeos, calendario de grabaciones, unión con RandomStudio, ideas de Claude,
 * reportes y tareas (trabajo.jsx). El plan y lo que falta: manuales/mdmstudio.md. */
import React from "react";
import { FichaNicho, QueGrabarNegocio } from "./nichos";   // (0.27.0) reformas, pisos vacacionales…
import { HoyGrabas, VerGrabacion } from "./rodaje";
import { fijarUsuario, useAlTimbre, useTimbre } from "./vivo";   // (0.26.0)
import { activarPush, api, esIphone, enPantallaInicio, estadoPush, quitarPush } from "./api";
import { useArrastre, CSS_ARRASTRE } from "../arrastre";
import { Captacion, CiudadBuscador, EstadoChip, urlRed, useProspectos, vencido } from "./captacion";
import { FASES, FichaVideo, Ideas, PreguntaPublicar, Videos, faseDe, fechaCorta, negociosDeVista, porConfirmar, tarde, useContenido, sumar } from "./contenido";
import { Calendario, HojaRodaje, EnlaceCalendario, grabacionesDeVista, useGrabaciones, ESTADOS_GRAB } from "./calendario";
import { HISTORIAL, VERSION_MDM } from "./version";
import { IdeasNegocio, PreguntaGrabado, porGrabar } from "./ideas_negocio";   // (0.19.0) las ideas de cada negocio por semanas (Dani)
import { RedesSociales, RedesLectura, redesIniciales, redesParaGuardar, columnasDeRedes, redDe } from "./redes";
import { Reportes, Tareas, TareasInicio, useReportes, useTareas } from "./trabajo";
import { Tips, porRevisar, useTips } from "./tips";   // (0.31.0) lo que hace que los vídeos funcionen mejor (Dani)
import { Acciones, esMovil, direccionesNeg, textoDir, useBorradorDe, useFicha, AvisoChoque, Recuperado, useAlVolver, ENLACE_TXT, AMARILLO, AMARILLO_SUAVE, AZUL, Aviso, Boton, COLORES, Campo, DIAS, Dias, Entrada, Ic, Inicial, Interruptor, Logo, LogoMarca, ROJO,
  Selector, Tarjeta, Titulo, VERDE, Ventana, avisoClave, hace, Grupo } from "./ui";
const { useState, useEffect, useMemo, useCallback } = React;

function useAncho() {
  const [a, setA] = useState(() => window.innerWidth);
  useEffect(() => { const f = () => setA(window.innerWidth); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  return a;
}
const guardado = (k, def) => { try { return localStorage.getItem(k) || def; } catch (e) { return def; } };

// (0.24.0, 21-12) Dani: «cuando le doy clic al negocio por favor la ficha que se vea más grande que se ve muy chica en el
// ordenador y en móvil intenta que sea responsivo y que se vea grande siempre con una X para que se vaya». La ficha del
// negocio lleva la marca .rmdm-grande: en el ordenador, ventana centrada de min(1100px, 94vw) por 92vh con scroll dentro; en
// el móvil, la pantalla entera. La X va en un círculo para que se vea. Solo con :has(), sin tocar la Ventana de RandomFit.
const CSS_FICHA_GRANDE = `.rf-fondo-ventana:has(.rmdm-grande) .rf-ventana button[title="Cerrar"]{width:42px;height:42px;min-width:42px;min-height:42px;border-radius:50%;
background:var(--card);border:1px solid var(--border);display:inline-grid;place-items:center;padding:0;margin:-4px -4px -4px 0;color:var(--text);cursor:pointer}
@media (min-width:821px){.rf-fondo-ventana:has(.rmdm-grande){align-items:center!important;padding:3vh 3vw!important}
.rf-fondo-ventana:has(.rmdm-grande) .rf-ventana{width:min(1100px,94vw)!important;height:92vh!important;max-height:92vh!important;border-radius:18px!important}
.rf-fondo-ventana:has(.rmdm-grande) .rf-ventana>div{padding-left:28px!important;padding-right:28px!important}}
@media (max-width:820px){.rf-fondo-ventana:has(.rmdm-grande){padding-top:env(safe-area-inset-top,0px)}
.rf-fondo-ventana:has(.rmdm-grande) .rf-ventana{width:100%!important;height:100%!important;max-height:100%!important;border-radius:0!important;border-left:0!important;border-right:0!important}}`;
// (0.7.2, 10-12) él, con foto del iPhone: el «Día de subida» de «Vídeo para subir» se salía por la derecha. Safari da a los
// campos de fecha y hora un ancho mínimo propio (y más alto y centrado) e ignora width:100%. Aquí se igualan a los demás campos.
const CSS_IOS = `input[type=date],input[type=time],input[type=datetime-local]{-webkit-appearance:none;appearance:none;display:block;
min-width:0;max-width:100%;width:100%;min-height:44px;text-align:left;line-height:1.25}
input[type=date]::-webkit-date-and-time-value,input[type=time]::-webkit-date-and-time-value,
input[type=datetime-local]::-webkit-date-and-time-value{text-align:left;margin:0;min-height:1.25em}
input[type=date]::-webkit-calendar-picker-indicator,input[type=time]::-webkit-calendar-picker-indicator{filter:invert(.8);cursor:pointer}
@media (pointer:coarse){.leaflet-touch .leaflet-bar a{width:40px;height:40px;line-height:40px;font-size:20px}
button[title="Cerrar"]{min-width:42px;min-height:42px;display:inline-grid;place-items:center;margin:-6px -6px -6px 0}}
${CSS_FICHA_GRANDE}`;

export function MdmApp({ datos, setDatos, recargar, onSalir }) {
  fijarUsuario(datos.usuario.id);   // (0.26.0) antes de cargar nada: lo guardado en el dispositivo va por usuario
  useAlVolver(recargar);   // (0.8.3) los negocios, el equipo y los permisos, al día al volver a la app
  useTimbre(datos.timbre); useAlTimbre("yo", recargar);   // (0.26.0) lo que cambia otro sale solo
  const pc = useAncho() >= 900;
  const yo = datos.usuario, admin = yo.rol === "admin";
  const [sec, setSec0] = useState(() => guardado("rmdm_sec", "inicio"));
  const [vista, setVista0] = useState(() => guardado("rmdm_vista", "general"));
  const [toast, setToast] = useState("");
  const setSec = (s) => { setSec0(s); try { localStorage.setItem("rmdm_sec", s); } catch (e) {} window.scrollTo(0, 0); };
  const setVista = (v) => { setVista0(v); try { localStorage.setItem("rmdm_vista", v); } catch (e) {} };
  const aviso = useCallback((t) => { setToast(t); clearTimeout(aviso._t); aviso._t = setTimeout(() => setToast(""), 3200); }, []);
  const secciones = [{ id: "inicio", n: "Inicio", ic: "inicio" }, { id: "calendario", n: "Calendario", ic: "calendario" }, { id: "videos", n: "Vídeos", ic: "video" }, { id: "ideas", n: "Ideas", ic: "idea" },
    { id: "tareas", n: "Tareas", ic: "lista", mas: true }, { id: "reportes", n: "Reportes", ic: "nota", mas: true }, { id: "tips", n: "Tips", ic: "rayo", mas: true },
    { id: "captacion", n: "Captación", ic: "mapa", mas: true }, { id: "negocios", n: "Negocios", ic: "negocio", mas: true },
    ...(admin ? [{ id: "equipo", n: "Equipo", ic: "equipo", mas: true }] : []), { id: "ajustes", n: "Ajustes", ic: "ajustes", mas: true }];
  const actual = sec === "mas" && !pc ? "mas" : secciones.some(s => s.id === sec) ? sec : "inicio";
  const vistaOk = vista === "general" || vista === "mio" || datos.negocios.some(n => n.id === vista) ? vista : "general";
  const cont = useContenido(), grab = useGrabaciones(), tareas = useTareas(), reportes = useReportes(), tips = useTips();
  // (0.8.12) al tocar «¿Has publicado?» en el móvil: mdm.html?publicar=<id>&r=si|no (con «Sí» o «No» se responde solo; si se
  // toca el aviso en sí, se abre la pregunta)
  const [preguntar, setPreguntar] = useState(null);
  const [abrirReporte, setAbrirReporte] = useState(null);   // (0.18.0) al tocar el aviso de un reporte nuevo: mdm.html?reporte=<id>
  const [verVideo, setVerVideo] = useState(null);   // (0.35.0) al tocar «Vídeo Subido»: mdm.html?video=<id>
  const [preguntarGrab, setPreguntarGrab] = useState(null);   // (0.22.0) «<negocio>:<lunes>»
  useEffect(() => {
    const leerUrl = async (url) => {
      const q = new URL(url, location.href).searchParams, id = q.get("publicar"), r = q.get("r");
      const rep = q.get("reporte");
      // (0.22.0) «¿Grabasteis?»: mdm.html?grabado=<negocio>:<lunes>&r=si|no (con «Sí» o «No» se responde solo)
      const grabado = q.get("grabado");
      if (grabado) {
        if (new URL(url, location.href).href === location.href) { const l = new URL(location.href); l.searchParams.delete("grabado"); l.searchParams.delete("r"); history.replaceState(null, "", l.pathname + l.search + l.hash); }
        if (r === "si" || r === "no") {
          try { const x = await api("semana_grabada", { id: grabado, si: r === "si" }); cont.ponSemana(x.semana); (x.videos || []).forEach(v => cont.ponVideo(v));
            aviso(r === "si" ? (x.videos.length ? x.videos.length + (x.videos.length === 1 ? " idea pasa" : " ideas pasan") + " a grabadas" : "Apuntado como grabado") : "Apuntado: no se grabó"); }
          catch (e) { aviso(e.message); }
        } else setPreguntarGrab(grabado);
        return;
      }
      if (rep) {
        if (new URL(url, location.href).href === location.href) { const l = new URL(location.href); l.searchParams.delete("reporte"); history.replaceState(null, "", l.pathname + l.search + l.hash); }
        setSec("reportes"); setAbrirReporte(rep); reportes.cargar(); return;
      }
      const vid = q.get("video");
      if (vid) {
        if (new URL(url, location.href).href === location.href) { const l = new URL(location.href); l.searchParams.delete("video"); history.replaceState(null, "", l.pathname + l.search + l.hash); }
        setVerVideo(vid); cont.cargar && cont.cargar(); return;
      }
      if (!id) return;
      if (new URL(url, location.href).href === location.href) { const l = new URL(location.href); l.searchParams.delete("publicar"); l.searchParams.delete("r"); history.replaceState(null, "", l.pathname + l.search + l.hash); }
      if (r === "si" || r === "no") {
        try { const x = await api("publicacion_responder", { id, si: r === "si" }); x.videos.forEach(v => cont.ponVideo(v));
          const v = x.videos.find(y => y.id === id) || {};
          aviso(r === "si" ? "Apuntado como publicado" : "Pasa al " + fechaCorta(v.fecha_subida) + (x.videos.length > 1 ? "; " + (x.videos.length - 1) + " más se corre" + (x.videos.length > 2 ? "n" : "") + " un día" : "")); }
        catch (e) { aviso(e.message); }
      } else setPreguntar(id);
    };
    leerUrl(location.href);
    const m = (e) => { if (e.data && e.data.aviso) leerUrl(e.data.aviso); };
    if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", m);
    return () => { if (navigator.serviceWorker) navigator.serviceWorker.removeEventListener("message", m); };
  }, []);   // eslint-disable-line
  const vVer = verVideo && (cont.videos || []).find(v => v.id === verVideo);
  const ventanaVideo = vVer && <FichaVideo v={vVer} datos={datos} admin={admin} aviso={aviso} cont={cont} onCerrar={() => setVerVideo(null)} />;
  const vPreg = preguntar && (cont.videos || []).find(v => v.id === preguntar);
  const ventanaPreg = vPreg && <Ventana titulo={"¿Has publicado " + (vPreg.tipo === "foto" ? "la foto" : "el vídeo") + "?"} onCerrar={() => setPreguntar(null)} ancho={440}>
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontSize: 14.5, lineHeight: 1.45 }}><b>{vPreg.titulo}</b><div style={{ color: "var(--text-3)", fontSize: 13, marginTop: 3 }}>
        {(datos.negocios.find(n => n.id === vPreg.negocio) || {}).nombre} · {vPreg.fecha_subida ? fechaCorta(vPreg.fecha_subida) : "sin día"}{vPreg.fase === "publicado" ? " · ya está publicado" : ""}</div></div>
      {vPreg.fase !== "publicado" && <PreguntaPublicar v={vPreg} cont={cont} aviso={aviso} grande onHecho={() => setPreguntar(null)} />}
      <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Si no se publicó, pasa al siguiente día de subida de ese negocio y lo que ya estaba programado detrás se corre un día.</div>
    </div></Ventana>;
  const mGrab = preguntarGrab && /^(.+):(\d{4}-\d{2}-\d{2})$/.exec(preguntarGrab), negGrab = mGrab && datos.negocios.find(n => n.id === mGrab[1]);
  const ventanaGrab = mGrab && <Ventana titulo="¿Grabasteis?" onCerrar={() => setPreguntarGrab(null)} ancho={440}>
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ fontSize: 14.5, lineHeight: 1.45 }}><b>{negGrab ? negGrab.nombre : "Negocio"}</b><div style={{ color: "var(--text-3)", fontSize: 13, marginTop: 3 }}>Semana del {fechaCorta(mGrab[2])}</div></div>
      <PreguntaGrabado negocio={mGrab[1]} semana={mGrab[2]} cont={cont} aviso={aviso} grande onHecho={() => setPreguntarGrab(null)} />
      <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Con «Sí», todas las ideas de esa semana pasan a Grabadas.</div>
    </div></Ventana>;
  // (0.26.0) sin cobertura se sigue viendo lo último que se cargó (la hoja de rodaje incluida): se dice de cuándo es
  const sinRed = !!cont.guardado && !!cont.error && <div role="status" style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "9px 12px", marginBottom: 12, borderRadius: 12, border: "1px solid rgba(250,204,21,.4)", background: "rgba(250,204,21,.07)", fontSize: 13, lineHeight: 1.4 }}>
    <span style={{ color: AMARILLO }}><Ic n="aviso" tam={16} /></span><span style={{ flex: "1 1 200px" }}>Sin conexión: ves lo último que se cargó ({hace(new Date(cont.guardado).toISOString())}). Los reportes se guardan y se mandan solos.</span>
    <Boton peque onClick={() => window.dispatchEvent(new Event("mdm-recargar"))}>Reintentar</Boton></div>;
  const [crear, setCrear] = useState(null);   // (0.27.0) «Apuntar» desde Inicio en el móvil: la sección que se abre, con lo nuevo ya abierto
  const p = { crear, setCrear, nuevoEn: (s) => { setCrear(s); setSec(s); }, datos, setDatos, recargar, yo, admin, aviso, vista: vistaOk, setSec, pc, cont, grab, tareas, reportes, tips, abrirReporte, setAbrirReporte };
  const cuerpo = actual === "calendario" ? <Calendario {...p} /> : actual === "tareas" ? <Tareas {...p} /> : actual === "reportes" ? <Reportes {...p} /> : actual === "tips" ? <Tips {...p} /> : actual === "videos" ? <Videos {...p} /> : actual === "ideas" ? <Ideas {...p} /> : actual === "captacion" ? <Captacion {...p} /> : actual === "negocios" ? <Negocios {...p} />
    : actual === "equipo" ? <Equipo {...p} /> : actual === "ajustes" ? <Ajustes {...p} onSalir={onSalir} /> : actual === "mas" ? <Mas secciones={secciones.filter(s => s.mas)} setSec={setSec} avisos={{ tips: porRevisar(tips), reportes: (reportes.lista || []).filter(r => r.autor === yo.id && r.maggi === "pregunta").length, tareas: (tareas.lista || []).filter(t => !t.hecha && (!t.para.length || t.para.includes(yo.id))).length }} /> : <Inicio {...p} />;
  const barra = [...secciones.filter(s => !s.mas), { id: "mas", n: "Más", ic: "menu" }];
  const enMas = secciones.some(s => s.mas && s.id === actual);
  const selector = <SelectorVista datos={datos} vista={vistaOk} setVista={setVista} />;
  const pieToast = toast && <div role="status" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: pc ? 24 : "calc(84px + env(safe-area-inset-bottom, 0px))", zIndex: 900,
    background: "#1C1C20", border: "1px solid var(--border)", borderRadius: 12, padding: "10px 16px", fontSize: 14, boxShadow: "0 10px 30px rgba(0,0,0,.5)", maxWidth: "calc(100vw - 32px)" }}>{toast}</div>;

  if (pc) return <div style={{ display: "flex", minHeight: "100vh", background: "var(--bg, #09090B)", color: "var(--text)", fontFamily: "Inter, system-ui, sans-serif" }}>
    <style>{CSS_IOS}</style>
    <aside style={{ width: 236, flex: "none", borderRight: "1px solid var(--border)", padding: "18px 12px", display: "flex", flexDirection: "column", gap: 4, position: "sticky", top: 0, height: "100vh", boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "0 8px 16px" }}><LogoMarca tam={34} /><Logo tam={17} /></div>
      {secciones.map(s => { const on = s.id === actual;
        return <button key={s.id} onClick={() => setSec(s.id)} style={{ display: "flex", alignItems: "center", gap: 11, padding: "10px 12px", borderRadius: 11, border: "none", cursor: "pointer", fontFamily: "inherit",
          background: on ? AMARILLO_SUAVE : "transparent", color: on ? AMARILLO : "var(--text-2)", fontWeight: 700, fontSize: 14.5, textAlign: "left" }}><Ic n={s.ic} tam={18} />{s.n}</button>; })}
      <div style={{ flex: 1 }} />
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 8px", borderTop: "1px solid var(--border)" }}>
        <Inicial nombre={yo.nombre} color={yo.color} /><div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{yo.nombre}</div>
          <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{admin ? "Administrador" : "Equipo"} · v{VERSION_MDM}</div></div></div>
    </aside>
    <main style={{ flex: 1, minWidth: 0, padding: "22px 28px 40px" }}>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>{selector}</div>
        {sinRed}{cuerpo}
      </div>
    </main>
    {ventanaPreg}{ventanaGrab}{ventanaVideo}{pieToast}
  </div>;

  return <div style={{ minHeight: "100dvh", background: "var(--bg, #09090B)", color: "var(--text)", fontFamily: "Inter, system-ui, sans-serif" }}>
    <style>{CSS_IOS}</style>
    <header style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(9,9,11,.92)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", borderBottom: "1px solid var(--border)",
      padding: "calc(10px + env(safe-area-inset-top, 0px)) 14px 10px", display: "flex", alignItems: "center", gap: 10 }}>
      <LogoMarca tam={30} /><Logo tam={16} /><div style={{ flex: 1 }} />{selector}
    </header>
    <main style={{ padding: "14px 14px calc(96px + env(safe-area-inset-bottom, 0px))" }}>{sinRed}{cuerpo}</main>
    {ventanaPreg}{ventanaGrab}{ventanaVideo}
    <nav style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 60, background: "rgba(12,12,14,.96)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)",
      borderTop: "1px solid var(--border)", display: "flex", padding: "6px 6px calc(6px + env(safe-area-inset-bottom, 0px))" }}>
      {barra.map(s => { const on = s.id === actual || (s.id === "mas" && enMas);
        return <button key={s.id} onClick={() => setSec(s.id)} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "7px 2px", border: "none", borderRadius: 12,
          background: on ? AMARILLO_SUAVE : "transparent", color: on ? AMARILLO : "var(--text-3)", fontSize: 11, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }}><Ic n={s.ic} tam={21} />{s.n}</button>; })}
    </nav>
    {pieToast}
  </div>;
}

/* ---------------------------------------------------------------- Más (móvil) */
/** (0.27.0) En cuadros grandes y con lo que espera respuesta: «Reportes» con un 1 es que Maggi te ha preguntado algo. */
function Mas({ secciones, setSec, avisos }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <Titulo>Más</Titulo>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 10 }}>
      {secciones.map(s => { const n = avisos[s.id];
        return <button key={s.id} type="button" onClick={() => setSec(s.id)} style={{ position: "relative", minHeight: 104, display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "flex-start", padding: 15, borderRadius: 18, border: "1px solid var(--border)", background: "var(--bg-2, #111113)", color: "var(--text)", fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
          <span style={{ color: AMARILLO }}><Ic n={s.ic} tam={26} /></span><span style={{ fontWeight: 800, fontSize: 16.5 }}>{s.n}</span>
          {n ? <span style={{ position: "absolute", top: 13, right: 13, minWidth: 26, height: 26, boxSizing: "border-box", padding: "0 7px", borderRadius: 999, background: s.id === "reportes" ? "#FB923C" : AMARILLO_SUAVE, color: s.id === "reportes" ? "#111" : AMARILLO, fontSize: 14, fontWeight: 800, display: "grid", placeItems: "center" }}>{n}</span> : null}</button>; })}</div>
  </div>;
}

/* ---------------------------------------------------------------- selector de vista */
function SelectorVista({ datos, vista, setVista }) {
  const [abierto, setAbierto] = useState(false);
  const neg = datos.negocios.find(n => n.id === vista);
  const nombre = vista === "general" ? "General" : vista === "mio" ? "Mío" : neg ? neg.nombre : "General";
  const op = (id, txt, color) => <button key={id} onClick={() => { setVista(id); setAbierto(false); }}
    style={{ display: "flex", alignItems: "center", gap: 9, width: "100%", minHeight: esMovil() ? 48 : undefined, padding: "10px 12px", border: "none", borderRadius: 9, cursor: "pointer", fontFamily: "inherit", textAlign: "left", fontSize: esMovil() ? 15.5 : 14,
      background: vista === id ? AMARILLO_SUAVE : "transparent", color: vista === id ? AMARILLO : "var(--text)", fontWeight: vista === id ? 700 : 500 }}>
    {color !== undefined && <span style={{ width: 9, height: 9, borderRadius: "50%", background: color || "#71717A", flex: "none" }} />}{txt}</button>;
  return <div style={{ position: "relative" }}>
    <button onClick={() => setAbierto(!abierto)} aria-haspopup="true" aria-expanded={abierto} style={{ display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", minHeight: esMovil() ? 44 : 38, boxSizing: "border-box", borderRadius: 999, border: "1px solid var(--border)", background: "rgba(255,255,255,.05)",
      color: "var(--text)", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", maxWidth: 170 }}>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nombre}</span><Ic n="abajo" tam={14} /></button>
    {abierto && <>
      <div onClick={() => setAbierto(false)} style={{ position: "fixed", inset: 0, zIndex: 70 }} />
      <div style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", zIndex: 71, width: 230, maxHeight: "60vh", overflow: "auto", background: "#151518", border: "1px solid var(--border)", borderRadius: 13, padding: 5, boxShadow: "0 14px 40px rgba(0,0,0,.55)" }}>
        {op("general", "General: todo junto")}{op("mio", "Mío: lo que me toca")}
        {datos.negocios.length > 0 && <div style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, padding: "8px 12px 4px", textTransform: "uppercase", letterSpacing: .5 }}>Negocios</div>}
        {datos.negocios.map(n => op(n.id, n.nombre, n.color))}
      </div></>}
  </div>;
}

/* ---------------------------------------------------------------- Inicio */
const lunesIso = (f) => { const d = new Date(f + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
function lunesDe(f) { const d = new Date(f); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
function Inicio({ datos, yo, admin, vista, setSec, cont, grab, aviso, tareas, pc, nuevoEn }) {
  const negocios = negociosDeVista(datos, vista);
  const [abierto, setAbierto] = useState(null);
  // (0.27.0) EN EL MÓVIL: primero lo que se usa fuera (la grabación de hoy y apuntar algo), luego lo que espera un «sí» o un «no» y
  // después el resto. `o(n)` = el sitio de cada tarjeta en el móvil; en el PC, el orden de siempre.
  const [verG, setVerG] = useState(null), [hojaG, setHojaG] = useState(null);
  const o = (n, st) => pc ? st : { ...(st || {}), order: n };
  const idsNeg = new Set(negocios.map(n => n.id));
  const videos = (cont.videos || []).filter(v => idsNeg.has(v.negocio));
  const hoyI = cont.hoy;
  // (0.8.12) lo que ya tocaba publicar y nadie ha confirmado: se pregunta aquí también (por si el aviso no llegó)
  const sinConfirmar = videos.filter(v => porConfirmar(v, hoyI, datos.negocios.find(n => n.id === v.negocio))).sort((a, b) => a.fecha_subida.localeCompare(b.fecha_subida));
  const vanTarde = videos.filter(v => tarde(v, hoyI) && !sinConfirmar.includes(v)).sort((a, b) => a.fecha_subida.localeCompare(b.fecha_subida));
  const huecosLibres = [];
  for (let k = 0; k < 7; k++) { const f = sumar(hoyI, k), dia = new Date(f + "T12:00:00").getDay();
    for (const n of negocios) if ((n.dias_subida || []).includes(dia) && !videos.some(v => v.negocio === n.id && v.fecha_subida === f)) huecosLibres.push({ n, f }); }
  const [usuarios, setUsuarios] = useState(null);
  useEffect(() => { if (admin) api("admin_usuarios").then(r => setUsuarios(r.usuarios)).catch(() => {}); }, [admin]);
  const { lista: prospectos } = useProspectos();
  const pasos = (prospectos || []).filter(x => vencido(x) && (vista !== "mio" || !x.lleva || x.lleva === yo.id)).sort((a, b) => a.proximo_fecha.localeCompare(b.proximo_fecha));
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const semana = Array.from({ length: 7 }, (_, i) => { const d = lunesDe(hoy); d.setDate(d.getDate() + i); return d; });
  const total = negocios.reduce((s, n) => s + (n.dias_subida || []).length, 0);
  const pendientes = [];
  if (admin) {
    for (const n of datos.negocios) {
      if (!n.nicho) pendientes.push({ t: n.nombre + " no tiene nicho: sin él no le llegarán ideas del carrete.", ir: "negocios" });
      if (!(n.dias_subida || []).length && !n.canal) pendientes.push({ t: n.nombre + " no tiene días de subida.", ir: "negocios" });
    }
    for (const u of usuarios || []) {
      if (u.rol !== "admin" && !datos.negocios.some(n => (n.ven || []).includes(u.id))) pendientes.push({ t: u.nombre + " todavía no ve ningún negocio.", ir: "equipo" });
      // (15-12, Manu: «Eso déjalo, olvídalo… ya tenemos sistemas de seguridad») ya no se avisa de la contraseña corta
      if (u.bloqueado_hasta) pendientes.push({ t: u.nombre + " está bloqueado por intentos fallidos hasta las " + new Date(u.bloqueado_hasta).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) + ".", ir: "equipo" });
    }
  }
  const fecha = hoy.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  return <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
    {!pc && <div style={{ order: 2 }}><div style={{ fontSize: 14, fontWeight: 800, color: "var(--text-2)", margin: "0 2px 8px" }}>Apuntar</div><Acciones ops={[{ ic: "nota", n: "Reporte", onClick: () => nuevoEn("reportes") }, { ic: "idea", n: "Idea", onClick: () => nuevoEn("ideas") }, { ic: "rayo", n: "Tip", onClick: () => nuevoEn("tips") }]} />
      <div style={{ height: 8 }} /><Acciones ops={[{ ic: "lista", n: "Tarea", onClick: () => nuevoEn("tareas") }, { ic: "camara", n: "Grabación", no: !datos.negocios.length, onClick: () => nuevoEn("calendario") }]} /></div>}
    {verG && (grab.lista || []).find(g => g.id === verG) && <VerGrabacion g={grab.lista.find(g => g.id === verG)} datos={datos} cont={cont} grab={grab} aviso={aviso} onCerrar={() => setVerG(null)} onHoja={() => { setHojaG(verG); setVerG(null); }} onEditar={() => { setVerG(null); setSec("calendario"); }} />}
    {hojaG && (grab.lista || []).find(g => g.id === hojaG) && <HojaRodaje g={grab.lista.find(g => g.id === hojaG)} datos={datos} cont={cont} grab={grab} aviso={aviso} onCerrar={() => setHojaG(null)} />}
    <div style={{ padding: "2px 2px 0" }}>
      <div style={{ fontFamily: "Sora, Inter, sans-serif", fontSize: 22, fontWeight: 800, letterSpacing: -0.4 }}>Hola, {yo.nombre}</div>
      <div style={{ color: "var(--text-2)", fontSize: 13.5, marginTop: 2 }}>{fecha.charAt(0).toUpperCase() + fecha.slice(1)}</div>
    </div>
    <ActivarAvisos aviso={aviso} style={o(0)} />
    {(() => { const fin = new Date(sumar(hoyI, 2) + "T00:00");
      const proximas = grabacionesDeVista(grab.lista, datos, vista, yo).filter(g => g.estado !== "cancelada" && g.estado !== "hecha" && new Date(g.inicio) >= new Date(hoyI + "T00:00") && new Date(g.inicio) < fin);
      if (!proximas.length) return null;
      if (!pc) return <div style={{ order: 1, display: "flex", flexDirection: "column", gap: 12 }}><HoyGrabas gs={proximas} datos={datos} cont={cont} onVer={setVerG} onHoja={setHojaG} /></div>;
      return <Tarjeta>
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
          <div style={{ fontWeight: 800, fontSize: 15.5 }}>Grabaciones hoy y mañana</div>
          <button onClick={() => setSec("calendario")} style={ENLACE_TXT}>Calendario</button></div>
        <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
          {proximas.map(g => { const n = datos.negocios.find(x => x.id === g.negocio), d = new Date(g.inicio), e = ESTADOS_GRAB.find(x => x.id === g.estado);
            const esHoy = d.toDateString() === new Date().toDateString();
            return <button key={g.id} onClick={() => setSec("calendario")} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", background: "rgba(255,255,255,.03)", border: "1px solid var(--border)", borderLeft: "3px solid " + ((n && n.color) || "#A1A1AA"),
              borderRadius: 11, padding: "9px 11px", color: "var(--text)", fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" }}>
              <div style={{ minWidth: 58 }}><div style={{ fontSize: 11.5, fontWeight: 800, color: esHoy ? AMARILLO : "var(--text-3)" }}>{esHoy ? "Hoy" : "Mañana"}</div>
                <div style={{ fontWeight: 800 }}>{d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</div></div>
              <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700 }}>{n ? n.nombre : "Negocio"}</div>
                <div style={{ fontSize: 12.5, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{[(g.videos || []).length ? g.videos.length + " vídeos" : null, g.lugar].filter(Boolean).join(" · ")}</div></div>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: e ? e.c : "var(--text-3)" }}>{e ? e.n : ""}</span></button>; })}
        </div></Tarjeta>; })()}
    <TareasInicio datos={datos} yo={yo} aviso={aviso} tareas={tareas} setSec={setSec} style={o(5)} />
    <Tarjeta style={o(7)}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
        <div style={{ fontWeight: 800, fontSize: 15.5 }}>Esta semana se sube</div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{total} {total === 1 ? "vídeo" : "vídeos"}</div></div>
      {!negocios.length ? <div style={{ color: "var(--text-3)", fontSize: 13.5 }}>{admin ? "Aún no hay negocios." : "Manu todavía no te ha abierto ningún negocio."}</div> :
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: 5 }}>
          {semana.map(d => { const esHoy = d.getTime() === hoy.getTime(), pasado = d < hoy, dia = DIAS.find(x => x.d === d.getDay());
            const fI = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
            const toca = negocios.filter(n => (n.dias_subida || []).includes(d.getDay()) || videos.some(v => v.negocio === n.id && v.fecha_subida === fI)).map(n => {
              const v = videos.find(x => x.negocio === n.id && x.fecha_subida === fI); return { n, v }; });
            return <button type="button" key={d.getTime()} onClick={() => setSec("videos")} aria-label={dia.c + " " + d.getDate() + ": " + (toca.length ? toca.map(({ n, v }) => n.nombre + (v ? ", " + v.titulo : ", sin vídeo")).join("; ") : "nada") + ". Abrir Vídeos"}
              style={{ borderRadius: 11, padding: "7px 3px 8px", minHeight: 78, display: "flex", flexDirection: "column", alignItems: "center", gap: 5, cursor: "pointer", fontFamily: "inherit", color: "var(--text)",
              background: esHoy ? AMARILLO_SUAVE : "rgba(255,255,255,.03)", border: "1px solid " + (esHoy ? "rgba(250,204,21,.45)" : "var(--border)"), opacity: pasado ? .55 : 1 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: esHoy ? AMARILLO : "var(--text-3)" }}>{dia.c}</div>
              <div style={{ fontSize: 15, fontWeight: 800 }}>{d.getDate()}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 3, justifyContent: "center" }}>
                {toca.map(({ n, v }) => <span key={n.id} title={n.nombre + ": " + (v ? v.titulo + " (" + faseDe(v.fase).n.toLowerCase() + ")" : "sin vídeo")}
                  style={{ width: 10, height: 10, borderRadius: "50%", background: v ? faseDe(v.fase).c : "transparent", border: "2px solid " + (n.color || "#A1A1AA"), boxSizing: "border-box",
                    outline: v && tarde(v, hoyI) ? "2px solid " + ROJO : "none", outlineOffset: 1 }} />)}</div>
            </button>; })}
        </div>}
      {negocios.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: "6px 14px", marginTop: 12 }}>
        {negocios.map(n => <span key={n.id} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--text-2)" }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", border: "2px solid " + (n.color || "#A1A1AA"), boxSizing: "border-box" }} />{n.nombre} · {n.canal && !(n.dias_subida || []).length ? "sin horario" : (n.dias_subida || []).length + "/sem"}</span>)}</div>}
      {negocios.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px", marginTop: 8, fontSize: 11.5, color: "var(--text-3)" }}>
        {FASES.map(f => <span key={f.id} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><span style={{ width: 7, height: 7, borderRadius: "50%", background: f.c }} />{f.n}</span>)}</div>}
      <div style={{ marginTop: 10 }}><button onClick={() => setSec("videos")} style={ENLACE_TXT}>Ver el plan de vídeos</button></div>
    </Tarjeta>
    {(() => { const ps = porGrabar(cont, idsNeg);   // (0.22.0) por si el aviso al móvil no llegó
      if (!ps.length) return null;
      return <Tarjeta style={o(3, { borderColor: "rgba(250,204,21,.45)" })}>
        <div style={{ fontWeight: 800, fontSize: 15.5, marginBottom: 4 }}>¿Grabasteis?</div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", marginBottom: 10, lineHeight: 1.45 }}>Con «Sí», todas las ideas de esa semana pasan a Grabadas.</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {ps.slice(0, 6).map(sm => { const n = datos.negocios.find(x => x.id === sm.negocio);
            const nIdeas = videos.filter(v => v.negocio === sm.negocio && (v.fecha_subida ? lunesIso(v.fecha_subida) : v.semana) === sm.semana && (v.fase === "idea" || v.fase === "guion")).length;
            return <div key={sm.id} style={{ display: "flex", flexDirection: "column", gap: 8, padding: "10px 11px", borderRadius: 11, border: "1px solid var(--border)", background: "rgba(255,255,255,.025)" }}>
              <div><div style={{ fontWeight: 700, fontSize: 14 }}>{n ? n.nombre : "Negocio"}</div>
                <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Grabación del {fechaCorta(sm.dia_grabacion)} · {nIdeas === 1 ? "1 idea" : nIdeas + " ideas"}</div></div>
              <PreguntaGrabado negocio={sm.negocio} semana={sm.semana} cont={cont} aviso={aviso} /></div>; })}
        </div></Tarjeta>; })()}
    {sinConfirmar.length > 0 && <Tarjeta style={o(4, { borderColor: "rgba(250,204,21,.45)" })}>
      <div style={{ fontWeight: 800, fontSize: 15.5, marginBottom: 4 }}>¿Se ha publicado?</div>
      <div style={{ fontSize: 12.5, color: "var(--text-3)", marginBottom: 10, lineHeight: 1.45 }}>Si no, pasa al siguiente día de subida y lo programado detrás se corre un día.</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {sinConfirmar.slice(0, 6).map(v => { const n = datos.negocios.find(x => x.id === v.negocio);
          return <div key={v.id} style={{ display: "flex", flexDirection: "column", gap: 8, padding: "10px 11px", borderRadius: 11, border: "1px solid var(--border)", background: "rgba(255,255,255,.025)" }}>
            <button onClick={() => setAbierto(v.id)} style={{ textAlign: "left", background: "none", border: "none", padding: 0, color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{v.tipo === "foto" ? "Foto · " : ""}{v.titulo}</div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>{n ? n.nombre + " · " : ""}{v.fecha_subida === hoyI ? "hoy" : fechaCorta(v.fecha_subida)}{v.pospuesto ? " · pospuesto " + (v.pospuesto === 1 ? "1 vez" : v.pospuesto + " veces") : ""} · {faseDe(v.fase).n.toLowerCase()}</div></button>
            <PreguntaPublicar v={v} cont={cont} aviso={aviso} /></div>; })}
      </div></Tarjeta>}
    {vanTarde.length > 0 && <Tarjeta style={o(6, { borderColor: "rgba(248,113,113,.4)" })}>
      <div style={{ fontWeight: 800, fontSize: 15.5, marginBottom: 10, color: ROJO }}>Van tarde</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
        {vanTarde.slice(0, 8).map(v => { const n = datos.negocios.find(x => x.id === v.negocio);
          return <button key={v.id} onClick={() => setAbierto(v.id)} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", background: "rgba(248,113,113,.06)", border: "1px solid rgba(248,113,113,.25)",
            borderRadius: 11, padding: "9px 11px", color: "var(--text)", fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" }}>
            <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.titulo}</div>
              <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>{n ? n.nombre + " · " : ""}para el {fechaCorta(v.fecha_subida)}: {v.fecha_subida < hoyI ? "no se ha subido" : "aún sin montar"}</div></div>
            <span style={{ fontSize: 12, fontWeight: 800, color: faseDe(v.fase).c }}>{faseDe(v.fase).n}</span></button>; })}
      </div></Tarjeta>}
    {huecosLibres.length > 0 && cont.videos && <Tarjeta style={o(9)}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 6 }}>
        <div style={{ fontWeight: 800, fontSize: 15.5 }}>Días sin vídeo (próximos 7 días)</div>
        <button onClick={() => setSec("videos")} style={ENLACE_TXT}>Rellenar</button></div>
      <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.5 }}>{huecosLibres.slice(0, 8).map(h => h.n.nombre + " el " + fechaCorta(h.f)).join(" · ")}{huecosLibres.length > 8 ? " y " + (huecosLibres.length - 8) + " más" : ""}</div>
    </Tarjeta>}
    {abierto && cont.videos.find(v => v.id === abierto) && <FichaVideo v={cont.videos.find(v => v.id === abierto)} datos={datos} admin={admin} aviso={aviso} cont={cont} onCerrar={() => setAbierto(null)} />}
    {pasos.length > 0 && <Tarjeta style={o(8)}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
        <div style={{ fontWeight: 800, fontSize: 15.5 }}>Captación: toca hoy</div>
        <button onClick={() => setSec("captacion")} style={ENLACE_TXT}>Ver todo</button></div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {pasos.slice(0, 6).map(x => <button key={x.id} onClick={() => setSec("captacion")} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", background: "rgba(255,255,255,.03)", border: "1px solid var(--border)",
          borderRadius: 11, padding: "9px 11px", color: "var(--text)", fontSize: 13.5, cursor: "pointer", fontFamily: "inherit" }}>
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.nombre}</div>
            <div style={{ fontSize: 12.5, color: x.proximo_fecha < hoyI ? ROJO : "var(--text-2)" }}>{x.proximo_paso || "Próximo paso"}</div></div>
          <EstadoChip id={x.estado} /></button>)}
        {pasos.length > 6 && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>y {pasos.length - 6} más</div>}
      </div></Tarjeta>}
    {admin && pendientes.length > 0 && <Tarjeta style={o(10)}>
      <div style={{ fontWeight: 800, fontSize: 15.5, marginBottom: 10 }}>Por configurar</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {pendientes.map((x, i) => <button key={i} onClick={() => setSec(x.ir)} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", background: "rgba(250,204,21,.06)", border: "1px solid rgba(250,204,21,.22)",
          borderRadius: 11, padding: "9px 11px", color: "var(--text)", fontSize: 13.5, lineHeight: 1.4, cursor: "pointer", fontFamily: "inherit" }}>
          <span style={{ color: AMARILLO }}><Ic n="aviso" tam={16} /></span><span style={{ flex: 1 }}>{x.t}</span><Ic n="der" tam={15} color="var(--text-3)" /></button>)}
      </div></Tarjeta>}
  </div>;
}

/* ---------------------------------------------------------------- Negocios */
function Negocios({ datos, setDatos, admin, aviso, vista, cont }) {
  const [abierto, setAbierto] = useState(null), [nuevo, setNuevo] = useState(false);
  const lista = vista === "general" || vista === "mio" ? datos.negocios : datos.negocios.filter(n => n.id === vista);
  const nicho = (id) => (datos.nichos.find(x => x.id === id) || {}).nombre;
  const quien = (id) => datos.equipo.find(u => u.id === id);
  const neg = datos.negocios.find(n => n.id === abierto);
  // (10-12, él: «reorganizar como tú quieras… arrastrarlos para poner uno delante de otro») el mismo orden que en los
  // perfiles del Studio (perfiles.orden): manda en toda la app (selector de vista, calendario…)
  const arr = useArrastre(async (ids) => {
    try { const r = await api("negocios_ordenar", { ids }); setDatos({ ...datos, negocios: r.negocios }); } catch (e) { aviso("No se pudo guardar el orden: " + e.message); }
  });
  const enOrden = arr.orden ? arr.orden.map(id => lista.find(n => n.id === id)).filter(Boolean) : lista;
  const puedeOrdenar = admin && lista.length > 1 && lista.length === datos.negocios.length;
  return <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
    <style>{CSS_ARRASTRE}</style>
    <Titulo accion={admin && <div style={{ display: "flex", gap: 8 }}>
      {puedeOrdenar && <Boton peque onClick={() => arr.editando ? arr.terminar() : arr.empezar(lista.map(n => n.id))}>{arr.editando ? "Hecho" : "Ordenar"}</Boton>}
      {!arr.editando && <Boton tipo="amarillo" peque icono="mas" onClick={() => setNuevo(true)}>Negocio</Boton>}</div>}>Negocios</Titulo>
    {arr.editando && <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: -8 }}>Arrastra los negocios para cambiarlos de sitio. Este orden sale en toda la app y en los perfiles del Studio.</div>}
    {!lista.length && <Tarjeta><div style={{ color: "var(--text-3)", fontSize: 14 }}>{admin ? "Aún no hay negocios." : "Manu todavía no te ha abierto ningún negocio."}</div></Tarjeta>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 12 }}>
      {enOrden.map(n => <div key={n.id} {...arr.props(n.id)} className={arr.clase(n.id)} style={{ minWidth: 0 }}><Tarjeta onClick={arr.editando ? undefined : () => setAbierto(n.id)} style={{ borderLeft: "4px solid " + (n.color || "#52525B") }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ fontWeight: 800, fontSize: 16, flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.nombre}</div>
          {admin && <div style={{ display: "flex" }}>{[{ id: "dueno" }, ...(n.ven || []).map(id => ({ id }))].map((x, i) => { const u = quien(x.id);
            return u ? <span key={x.id} style={{ marginLeft: i ? -6 : 0 }}><Inicial nombre={u.nombre} color={u.color} tam={24} /></span> : null; })}</div>}
        </div>
        <div style={{ fontSize: 13, color: n.nicho ? "var(--text-2)" : AMARILLO, margin: "3px 0 10px" }}>{nicho(n.nicho) || "Sin nicho"}{n.ciudad ? " · " + n.ciudad : ""}</div>
        <Dias dias={n.dias_subida} tam={24} />
      </Tarjeta></div>)}
    </div>
    {admin && <Nichos datos={datos} setDatos={setDatos} aviso={aviso} />}
    {neg && <FichaNegocio neg={neg} datos={datos} setDatos={setDatos} admin={admin} aviso={aviso} cont={cont} onCerrar={() => setAbierto(null)} />}
    {nuevo && <NuevoNegocio datos={datos} setDatos={setDatos} aviso={aviso} onCerrar={() => setNuevo(false)} onCreado={(id) => { setNuevo(false); setAbierto(id); }} />}
  </div>;
}
/** (0.8.12) Él: «en cada negocio se tiene que poder rellenar individualmente… Telepizza lo voy a rellenar yo… los martes
 * locos y los jueves familiares». A mano o con las ideas del carrete; un tema opcional por día; la hora de publicar (a esa
 * hora llega «¿Has publicado?»). */
function PlanNegocio({ f, pon }) {
  const dias = DIAS.filter(d => f.dias_subida.includes(d.d));
  return <>
    <Grupo etiqueta="Cómo se llena su plan" ayuda={f.plan_modo === "manual" ? "«Rellenar huecos» no lo toca: cada día lo pones tú (o lo rellenas con ideas eligiendo solo este negocio)." : "«Rellenar huecos» pone una idea del carrete en cada día libre."}>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {[["auto", "Con ideas del carrete"], ["manual", "A mano"]].map(([id, n]) => { const on = f.plan_modo === id;
          return <button key={id} type="button" onClick={() => pon("plan_modo", id)} style={{ minHeight: 38, padding: "7px 14px", borderRadius: 999, fontSize: 13.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
            background: on ? AMARILLO_SUAVE : "transparent", color: on ? AMARILLO : "var(--text-2)", border: "1px solid " + (on ? AMARILLO : "var(--border)") }}>{n}</button>; })}</div></Grupo>
    {dias.length > 0 && <Grupo etiqueta="Tema de cada día (opcional)" ayuda="Si un día tiene tema y no se publica, pasa al siguiente día con ese mismo tema.">
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10 }}>
        {dias.map(d => <Campo key={d.d} etiqueta={d.n}><Entrada value={(f.temas || {})[d.d] || ""} onChange={e => pon("temas", { ...(f.temas || {}), [d.d]: e.target.value })} placeholder={d.d === 2 ? "Martes locos" : "Sin tema"} /></Campo>)}</div></Grupo>}
    <Campo etiqueta="Hora de publicar" ayuda="A esa hora te llega «¿Has publicado?» (si tienes los avisos activados). Cada publicación puede llevar la suya."><Entrada type="time" value={f.hora_publicar} onChange={e => pon("hora_publicar", e.target.value)} style={{ maxWidth: 160 }} /></Campo>
  </>;
}
/** (0.8.11) Él: «permitir añadir varias direcciones: el Telepizza Jaén son 2 telepizzas». La primera es la principal. */
function Direcciones({ lista, onCambio }) {
  const cambia = (i, k, v) => onCambio(l => l.map((d, j) => j === i ? { ...d, [k]: v } : d));
  const varias = lista.length > 1;
  return <Grupo etiqueta={varias ? "Direcciones (" + lista.length + " locales)" : "Dirección"}>
    {lista.map((d, i) => <div key={i} style={{ display: "flex", flexDirection: "column", gap: 10, padding: varias ? 12 : 0, borderRadius: 12, border: varias ? "1px solid var(--border)" : "none", fontWeight: 400 }}>
      {varias && <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <b style={{ flex: 1, fontSize: 13.5, color: "var(--text)" }}>{d.nombre || "Local " + (i + 1)}{i === 0 ? " · principal" : ""}</b>
        <Boton peque onClick={() => onCambio(l => l.filter((_, j) => j !== i))}>Quitar</Boton></div>}
      {varias && <Campo etiqueta="Nombre del local (opcional)"><Entrada value={d.nombre || ""} onChange={e => cambia(i, "nombre", e.target.value)} placeholder="Telepizza Bulevar" /></Campo>}
      <Campo etiqueta={varias ? "Dirección" : "Calle y número"}><Entrada value={d.direccion || ""} onChange={e => cambia(i, "direccion", e.target.value)} /></Campo>
      <CiudadBuscador f={d} pon={(k, v) => { if (k === "ciudad" || k === "_provincia") cambia(i, k, v); }} etiqueta="Ciudad o pueblo" />
    </div>)}
    <div><Boton peque icono="mas" onClick={() => onCambio(l => [...l, { nombre: "", direccion: "", ciudad: "" }])}>Añadir otra dirección</Boton></div>
  </Grupo>;
}
function NuevoNegocio({ datos, setDatos, aviso, onCerrar, onCreado }) {
  const [fn, setFn] = useState(() => ({ nombre: "", nicho: datos.nichos[0] ? datos.nichos[0].id : "" })), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const { nombre, nicho } = fn, setNombre = (v) => setFn(x => ({ ...x, nombre: v })), setNicho = (v) => setFn(x => ({ ...x, nicho: v }));
  const borr = useBorradorDe("rmdm_borrador_negocio_nuevo", fn, setFn);   // (0.8.10)
  const crear = async () => {
    setOcupado(true); setError("");
    try { const r = await api("negocio_crear", { nombre, nicho }); borr.limpiar(); setDatos({ ...datos, negocios: r.negocios }); aviso("Negocio creado: también sale en Brutos del Studio"); onCreado(r.id); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  return <Ventana titulo="Negocio nuevo" onCerrar={onCerrar} ancho={440}
    pie={<Boton tipo="amarillo" onClick={crear} disabled={ocupado || nombre.trim().length < 2} style={{ width: "100%" }}>{ocupado ? "Creando…" : "Crear negocio"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <Campo etiqueta="Nombre"><Entrada value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Trasierra Motor" autoFocus /></Campo>
      <Campo etiqueta="Nicho"><Selector value={nicho} onChange={e => setNicho(e.target.value)}><option value="">Sin nicho</option>{datos.nichos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</Selector></Campo>
      <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.5 }}>Se crea como negocio de MDM en RandomStudio (sale en Brutos). Después le pones los días de subida, el contacto y quién lo ve.</div>
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}
function FichaNegocio({ neg, datos, setDatos, admin, aviso, cont, onCerrar }) {
  // (0.19.0) Dani: «cuando le das a Carental, que se abra una ficha… con las semanas, la tarifa y las ideas». Primero las ideas.
  const [pest, setPest] = useState("ideas");
  const pestanas = <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>{[["ideas", "Ideas"], ["grabar", "Qué grabar"], ["datos", esMovil() ? "Datos" : "Datos del negocio"]].map(([id, n]) =>
    <button key={id} type="button" onClick={() => setPest(id)} style={{ flex: 1, minHeight: esMovil() ? 46 : 38, borderRadius: 10, fontSize: 14.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
      background: pest === id ? AMARILLO_SUAVE : "transparent", color: pest === id ? AMARILLO : "var(--text-2)", border: "1px solid " + (pest === id ? AMARILLO : "var(--border)") }}>{n}</button>)}</div>;
  // (0.27.0) y qué hay que grabar en cada visita según su nicho
  const ideas = pest === "grabar" ? <QueGrabarNegocio neg={neg} datos={datos} /> : cont && <IdeasNegocio neg={neg} datos={datos} setDatos={setDatos} admin={admin} cont={cont} aviso={aviso} />;
  const ficha = useFicha("rmdm_borrador_ficha_negocio_" + neg.id, neg, neg => ({ nombre: neg.nombre, nicho: neg.nicho || "", color: neg.color || "", dias_subida: neg.dias_subida || [], contacto: neg.contacto, telefono: neg.telefono,
    direcciones: (direccionesNeg(neg).length ? direccionesNeg(neg) : [{ nombre: "", direccion: "", ciudad: "" }]).map(d => ({ ...d })), web: neg.web || "", redes: redesIniciales(neg), notas: neg.notas, ven: neg.ven || [],
    plan_modo: neg.plan_modo === "manual" ? "manual" : "auto", temas: { ...(neg.temas || {}) }, hora_publicar: neg.hora_publicar || "13:00", tarifa: neg.tarifa || "" }),
    { aServidor: (c, f) => { if (!("redes" in c)) return c; const redes = redesParaGuardar(f.redes || [], neg.redes || []); return { ...c, redes, ...columnasDeRedes(redes) }; } });   // (0.11.0) cada red con sus seguidores y su media
  const { f, setF, borr } = ficha;   // (0.26.0) solo se guarda lo tocado
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const pon = (k, v) => setF(x => ({ ...x, [k]: v }));
  const miembros = datos.equipo.filter(u => u.id !== "dueno" && u.rol !== "admin");
  const tel = String(f.telefono || "").replace(/[^\d+]/g, ""), wa = tel ? (tel.startsWith("+") ? tel.slice(1) : tel.length === 9 ? "34" + tel : tel) : "";
  // (0.8.11) un «Cómo llegar» por local; y su web y sus redes
  const dirs = (f.direcciones || []).filter(d => d.direccion || d.ciudad);
  const maps = dirs.map((d, i) => ({ n: dirs.length > 1 ? (d.nombre || "Local " + (i + 1)) : "Cómo llegar", url: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([neg.nombre, d.direccion, d.ciudad].filter(Boolean).join(", ")) }));
  const web = f.web ? (/^https?:\/\//.test(f.web) ? f.web : "https://" + f.web) : null;
  const guardar = async (forzar) => {
    if (!ficha.hay) { borr.limpiar(); onCerrar(); return; }
    setOcupado(true); setError(""); ficha.sinChoque();
    try { const r = await api("negocio_guardar", { id: neg.id, ...ficha.paraGuardar(forzar) }); borr.limpiar(); setDatos({ ...datos, negocios: r.negocios }); aviso("Guardado"); onCerrar(); }
    catch (e) { if (!ficha.esChoque(e)) setError(e.message); }
    setOcupado(false);
  };
  const cols = columnasDeRedes(f.redes || []), otrasRedes = (f.redes || []).filter(r => !["instagram", "tiktok"].includes(r.red) && /^https?:\/\//i.test(r.enlace || ""));
  const atajos = (tel || maps.length || web || cols.instagram || cols.tiktok || otrasRedes.length) && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
    {tel && <a href={"tel:" + tel} style={{ textDecoration: "none" }}><Boton peque icono="telefono">Llamar</Boton></a>}
    {wa && <a href={"https://wa.me/" + wa} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="whatsapp">WhatsApp</Boton></a>}
    {maps.map(m => <a key={m.url} href={m.url} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="pin">{m.n}</Boton></a>)}
    {web && <a href={web} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="globo">Web</Boton></a>}
    {cols.instagram && <a href={urlRed("instagram", cols.instagram)} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="instagram">Instagram</Boton></a>}
    {cols.tiktok && <a href={urlRed("tiktok", cols.tiktok)} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="tiktok">TikTok</Boton></a>}
    {otrasRedes.map((r, i) => <a key={i} href={r.enlace} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono={redDe(r.red).ic}>{r.red === "otra" ? (r.nombre || "Red") : redDe(r.red).n}</Boton></a>)}</div>;
  if (!admin) return <Ventana titulo={neg.nombre} onCerrar={onCerrar} ancho={1100}>
    <span className="rmdm-grande" hidden />{pestanas}{pest !== "datos" ? ideas : <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {neg.tarifa && <Fila t="Tarifa">{neg.tarifa}</Fila>}
      <Fila t="Nicho">{(datos.nichos.find(x => x.id === neg.nicho) || {}).nombre || "Sin nicho"}</Fila>
      <Fila t="Días de subida"><Dias dias={neg.dias_subida} /></Fila>
      {DIAS.filter(d => (neg.dias_subida || []).includes(d.d) && (neg.temas || {})[d.d]).map(d => <Fila key={d.d} t={d.n}>{neg.temas[d.d]}</Fila>)}
      {neg.contacto && <Fila t="Contacto">{neg.contacto}{neg.telefono ? " · " + neg.telefono : ""}</Fila>}
      {direccionesNeg(neg).map((d, i, ds) => <Fila key={i} t={ds.length > 1 ? (d.nombre || "Local " + (i + 1)) : "Dirección"}>{textoDir(d)}</Fila>)}
      {!!(neg.redes || []).length && <Fila t="Redes sociales"><RedesLectura lista={neg.redes} /></Fila>}
      {atajos}
      {neg.notas && <Fila t="Notas"><div style={{ whiteSpace: "pre-wrap" }}>{neg.notas}</div></Fila>}
    </div>}</Ventana>;
  return <Ventana titulo={neg.nombre} onCerrar={onCerrar} ancho={1100}
    pie={pest === "datos" ? <Boton tipo="amarillo" onClick={() => guardar()} disabled={ocupado} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Guardar"}</Boton> : null}>
    <span className="rmdm-grande" hidden />{pestanas}{pest !== "datos" ? ideas : <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
      <Recuperado borr={borr} />
      <Campo etiqueta="Nombre"><Entrada value={f.nombre} onChange={e => pon("nombre", e.target.value)} /></Campo>
      <Campo etiqueta="Nicho" ayuda="Los negocios del mismo nicho comparten el carrete de ideas."><Selector value={f.nicho} onChange={e => pon("nicho", e.target.value)}>
        <option value="">Sin nicho</option>{datos.nichos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</Selector></Campo>
      <Grupo etiqueta="Días de subida" ayuda={f.dias_subida.length ? f.dias_subida.length + " vídeos a la semana: " + DIAS.filter(x => f.dias_subida.includes(x.d)).map(x => x.n.toLowerCase()).join(", ") : "Toca los días en que se sube un vídeo."}>
        <Dias dias={f.dias_subida} onCambio={v => pon("dias_subida", v)} tam={esMovil() ? 43 : 36} /></Grupo>
      <Campo etiqueta="Tarifa" ayuda="Lo que tiene contratado (sale en sus Ideas). Las ideas a la semana son sus días de subida."><Entrada value={f.tarifa || ""} onChange={e => pon("tarifa", e.target.value)} placeholder="Pack 5 vídeos a la semana · 450 € al mes" /></Campo>
      <PlanNegocio f={f} pon={pon} />
      <Grupo etiqueta="Color"><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {COLORES.map(c => <button key={c} type="button" onClick={() => pon("color", c)} aria-label={c} style={{ width: 36, height: 36, borderRadius: "50%", background: c, cursor: "pointer",
          border: f.color === c ? "3px solid #fff" : "2px solid transparent", boxShadow: f.color === c ? "0 0 0 2px " + c : "none" }} />)}</div></Grupo>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <Campo etiqueta="Persona de contacto"><Entrada value={f.contacto} onChange={e => pon("contacto", e.target.value)} /></Campo>
        <Campo etiqueta="Teléfono"><Entrada value={f.telefono} onChange={e => pon("telefono", e.target.value)} inputMode="tel" /></Campo>
      </div>
      <Direcciones lista={f.direcciones} onCambio={fn => setF(x => ({ ...x, direcciones: fn(x.direcciones || []) }))} />
      <Campo etiqueta="Página web"><Entrada value={f.web || ""} onChange={e => pon("web", e.target.value)} autoCapitalize="none" autoCorrect="off" inputMode="url" placeholder="ejemplo.com" /></Campo>
      <RedesSociales lista={f.redes || []} onCambio={fn => setF(x => ({ ...x, redes: fn(x.redes || []) }))} />
      {atajos}
      <Campo etiqueta="Notas"><textarea value={f.notas} onChange={e => pon("notas", e.target.value)} rows={3} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px",
        color: "var(--text)", fontSize: 16, width: "100%", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" }} /></Campo>
      <Grupo etiqueta="Quién lo ve" ayuda="Tú siempre lo ves. Los demás solo ven los negocios que marques aquí.">
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {!miembros.length && <div style={{ fontSize: 13, color: "var(--text-3)", fontWeight: 400 }}>Aún no hay nadie más en el equipo (Equipo › Usuario).</div>}
          {miembros.map(u => <div key={u.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Inicial nombre={u.nombre} color={u.color} tam={28} /><span style={{ flex: 1, fontWeight: 600, color: "var(--text)" }}>{u.nombre}</span>
            <Interruptor si={f.ven.includes(u.id)} onCambio={si => pon("ven", si ? [...f.ven, u.id] : f.ven.filter(x => x !== u.id))} /></div>)}
        </div></Grupo>
      <AvisoChoque ficha={ficha} ocupado={ocupado} onMio={() => guardar(true)} />
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>}
  </Ventana>;
}
function Fila({ t, children }) {
  return <div><div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)", marginBottom: 4 }}>{t}</div><div style={{ fontSize: 14.5 }}>{children}</div></div>;
}
function Nichos({ datos, setDatos, aviso }) {
  const [nuevo, setNuevo] = useState(""), [editando, setEditando] = useState(null), [ocupado, setOcupado] = useState(false), [ver, setVer] = useState(null);
  const elegido = ver && datos.nichos.find(x => x.id === ver);
  const uso = (id) => datos.negocios.filter(n => n.nicho === id).length;
  const hacer = async (accion, d, txt) => {
    setOcupado(true);
    try { const r = await api(accion, d); setDatos({ ...datos, nichos: r.nichos || datos.nichos, negocios: r.negocios || datos.negocios }); if (txt) aviso(txt); setNuevo(""); setEditando(null); }
    catch (e) { aviso(e.message); }
    setOcupado(false);
  };
  return <Tarjeta>
    <div style={{ fontWeight: 800, fontSize: 15.5 }}>Nichos</div>
    <div style={{ fontSize: 12.5, color: "var(--text-3)", margin: "3px 0 10px" }}>Cada nicho tiene su carrete de ideas, que se reparte entre sus negocios, y su ficha: qué vídeos le van y qué no puede faltar en cada visita.</div>
    {elegido && <FichaNicho nicho={elegido} admin datos={datos} setDatos={setDatos} aviso={aviso} onCerrar={() => setVer(null)} />}
    {datos.nichos.map(x => <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 0", borderTop: "1px solid var(--border)" }}>
      {editando && editando.id === x.id ? <>
        <Entrada value={editando.nombre} onChange={e => setEditando({ ...editando, nombre: e.target.value })} style={{ padding: "8px 10px" }} autoFocus />
        <Boton peque tipo="amarillo" disabled={ocupado} onClick={() => hacer("nicho_editar", { id: x.id, nombre: editando.nombre })}>Guardar</Boton>
        <Boton peque tipo="nada" onClick={() => setEditando(null)}>Cancelar</Boton></> : <>
        <button type="button" onClick={() => setVer(x.id)} style={{ flex: 1, minWidth: 0, minHeight: 40, display: "flex", alignItems: "center", gap: 6, background: "none", border: "none", padding: 0, color: "var(--text)", fontFamily: "inherit", fontWeight: 600, fontSize: 14.5, textAlign: "left", cursor: "pointer" }}>{x.nombre}<Ic n="der" tam={13} color="var(--text-3)" /></button>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>{uso(x.id)} {uso(x.id) === 1 ? "negocio" : "negocios"}</span>
        <button onClick={() => setEditando({ id: x.id, nombre: x.nombre })} aria-label="Cambiar nombre" style={{ background: "none", border: "none", color: "var(--text-3)", padding: esMovil() ? 14 : 10, margin: esMovil() ? "-4px -10px -4px -4px" : -4, cursor: "pointer" }}><Ic n="lapiz" tam={16} /></button>
        <button onClick={() => { if (confirm("¿Borrar el nicho «" + x.nombre + "»?" + (uso(x.id) ? " Sus negocios se quedan sin nicho." : "") + " Sus ideas pasan al Archivo.")) hacer("nicho_borrar", { id: x.id }, "Nicho borrado"); }} aria-label="Borrar"
          style={{ background: "none", border: "none", color: "var(--text-3)", padding: esMovil() ? 14 : 10, margin: esMovil() ? "-4px -10px -4px -4px" : -4, cursor: "pointer" }}><Ic n="basura" tam={16} /></button></>}
    </div>)}
    <div style={{ display: "flex", gap: 8, paddingTop: 10, borderTop: "1px solid var(--border)" }}>
      <Entrada value={nuevo} onChange={e => setNuevo(e.target.value)} placeholder="Nicho nuevo (talleres, gimnasios…)" style={{ padding: "9px 11px" }}
        onKeyDown={e => { if (e.key === "Enter" && nuevo.trim().length >= 2) hacer("nicho_crear", { nombre: nuevo }, "Nicho creado"); }} />
      <Boton peque disabled={ocupado || nuevo.trim().length < 2} onClick={() => hacer("nicho_crear", { nombre: nuevo }, "Nicho creado")} icono="mas">Añadir</Boton>
    </div>
  </Tarjeta>;
}

/* ---------------------------------------------------------------- Equipo (admin) */
function Equipo({ datos, setDatos, recargar, yo, aviso }) {
  const [usuarios, setUsuarios] = useState(null), [abierto, setAbierto] = useState(null), [nuevo, setNuevo] = useState(false), [error, setError] = useState("");
  const cargar = useCallback(() => api("admin_usuarios").then(r => { setUsuarios(r.usuarios); setError(""); }).catch(e => setError(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);
  const al = async () => { await cargar(); await recargar(); };
  const u = (usuarios || []).find(x => x.id === abierto);
  const ve = (id) => datos.negocios.filter(n => (n.ven || []).includes(id));
  return <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
    <Titulo accion={<Boton tipo="amarillo" peque icono="mas" onClick={() => setNuevo(true)}>Usuario</Boton>}>Equipo</Titulo>
    {error && <Aviso tipo="error">{error}</Aviso>}
    {!usuarios && !error && <div style={{ color: "var(--text-3)", fontSize: 14 }}>Cargando…</div>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 12 }}>
      {(usuarios || []).map(x => <Tarjeta key={x.id} onClick={() => setAbierto(x.id)}>
        <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
          <Inicial nombre={x.nombre} color={x.color} tam={40} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}><span style={{ fontWeight: 800, fontSize: 15.5 }}>{x.nombre}</span>
              <span style={{ fontSize: 11, fontWeight: 800, padding: "2px 7px", borderRadius: 999, background: x.rol === "admin" ? AMARILLO_SUAVE : "rgba(255,255,255,.07)", color: x.rol === "admin" ? AMARILLO : "var(--text-2)" }}>{x.rol === "admin" ? "Admin" : "Equipo"}</span></div>
            <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 2 }}>{x.usuario ? "@" + x.usuario : "sin usuario"} · {x.id === yo.id ? "tú" : "entró " + hace(x.ultimo)}</div>
          </div><Ic n="der" tam={16} color="var(--text-3)" /></div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
          {x.estado !== "activo" && <Chip c={ROJO}>Desactivado</Chip>}
          {x.bloqueado_hasta && <Chip c={ROJO}>Bloqueado por intentos</Chip>}
          {x.id !== "dueno" && !x.tiene_clave && <Chip c={AMARILLO}>Sin contraseña</Chip>}
          {x.clave_debil && <Chip c={AMARILLO}>Contraseña floja</Chip>}
          {x.rol !== "admin" && <Chip c={ve(x.id).length ? VERDE : AMARILLO}>{ve(x.id).length ? "Ve " + ve(x.id).map(n => n.nombre).join(", ") : "No ve ningún negocio"}</Chip>}
          {x.rol === "admin" && <Chip c={AZUL}>Ve todos los negocios</Chip>}
        </div>
      </Tarjeta>)}
    </div>
    {u && <FichaUsuario u={u} yo={yo} datos={datos} setDatos={setDatos} aviso={aviso} onCambio={al} onCerrar={() => setAbierto(null)} />}
    {nuevo && <NuevoUsuario datos={datos} setDatos={setDatos} aviso={aviso} onCerrar={() => setNuevo(false)} onCreado={async () => { setNuevo(false); await al(); }} />}
  </div>;
}
const Chip = ({ c, children }) => <span style={{ fontSize: 12, fontWeight: 700, padding: "3px 9px", borderRadius: 999, background: c + "1A", color: c, border: "1px solid " + c + "40", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{children}</span>;

function CampoClave({ valor, onCambio, etiqueta = "Contraseña", autoFocus }) {
  const [ver, setVer] = useState(false);
  const a = avisoClave(valor);
  return <Campo etiqueta={etiqueta}>
    <div style={{ position: "relative" }}>
      <Entrada type={ver ? "text" : "password"} value={valor} onChange={e => onCambio(e.target.value)} autoComplete="new-password" autoFocus={autoFocus} style={{ paddingRight: 44 }} />
      <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Ocultar" : "Ver"} style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "var(--text-3)", padding: 8, cursor: "pointer" }}>
        <Ic n={ver ? "ojo_no" : "ojo"} tam={18} /></button>
    </div>
    {a && <div style={{ fontWeight: 400 }}><Aviso tipo={a.tipo}>{a.txt}</Aviso></div>}
  </Campo>;
}
const sinAcentos = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 30);

function NuevoUsuario({ datos, setDatos, aviso, onCerrar, onCreado }) {
  const [f, setF] = useState({ nombre: "", usuario: "", clave: "", rol: "miembro", color: COLORES[1], email: "", ven: [] });
  const [tocado, setTocado] = useState(false), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const borr = useBorradorDe("rmdm_borrador_usuario_nuevo", f, setF, { excluir: ["clave"], alRecuperar: (d) => { if (d.usuario) setTocado(true); } });   // (0.8.10) la contraseña nunca se guarda
  const pon = (k, v) => setF(x => ({ ...x, [k]: v, ...(k === "nombre" && !tocado ? { usuario: sinAcentos(v.split(" ")[0]) } : {}) }));
  const crear = async () => {
    setOcupado(true); setError("");
    try {
      const r = await api("usuario_crear", { nombre: f.nombre, usuario: f.usuario, clave: f.clave, rol: f.rol, color: f.color, email: f.email });
      borr.limpiar();
      // (0.8.3) el usuario ya existe: si luego falla darle algún negocio, se avisa pero la ventana se cierra igual
      // (antes se quedaba abierta y al reintentar salía «Ese usuario ya existe»)
      let negocios = datos.negocios, fallo = null;
      for (const id of f.ven) { try { const n = negocios.find(x => x.id === id); const r2 = await api("negocio_guardar", { id, ven: [...(n.ven || []), r.id] }); negocios = r2.negocios; } catch (e) { fallo = e; } }
      setDatos({ ...datos, negocios });
      aviso(fallo ? f.nombre + " está creado, pero no se le han podido abrir todos los negocios: ábreselos en su ficha (" + fallo.message + ")" : f.nombre + " ya puede entrar en MDM Studio con @" + f.usuario);
      await onCreado();
    } catch (e) { setError(e.message); }
    setOcupado(false);
  };
  return <Ventana titulo="Usuario nuevo" onCerrar={onCerrar} ancho={480}
    pie={<Boton tipo="amarillo" onClick={crear} disabled={ocupado || f.nombre.trim().length < 2 || f.usuario.length < 3 || f.clave.length < 4} style={{ width: "100%" }}>{ocupado ? "Creando…" : "Crear usuario"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <Campo etiqueta="Nombre"><Entrada value={f.nombre} onChange={e => pon("nombre", e.target.value)} placeholder="Dani" autoFocus /></Campo>
      <Campo etiqueta="Usuario para entrar" ayuda="Sin acentos ni espacios. Al entrar da igual mayúsculas o minúsculas.">
        <Entrada value={f.usuario} onChange={e => { setTocado(true); pon("usuario", sinAcentos(e.target.value)); }} autoCapitalize="none" autoCorrect="off" /></Campo>
      <CampoClave valor={f.clave} onCambio={v => pon("clave", v)} etiqueta="Contraseña (la pones tú y se la dices)" />
      <Grupo etiqueta="Qué negocios ve">
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {f.rol === "admin" ? <div style={{ fontSize: 13, color: "var(--text-3)", fontWeight: 400 }}>Un administrador los ve todos.</div> : datos.negocios.map(n => <div key={n.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: n.color || "#71717A" }} /><span style={{ flex: 1, fontWeight: 600, color: "var(--text)" }}>{n.nombre}</span>
            <Interruptor si={f.ven.includes(n.id)} onCambio={si => pon("ven", si ? [...f.ven, n.id] : f.ven.filter(x => x !== n.id))} /></div>)}
        </div></Grupo>
      <Grupo etiqueta="Color"><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {COLORES.map(c => <button key={c} type="button" onClick={() => pon("color", c)} aria-label={c} style={{ width: 36, height: 36, borderRadius: "50%", background: c, cursor: "pointer",
          border: f.color === c ? "3px solid #fff" : "2px solid transparent" }} />)}</div></Grupo>
      <Campo etiqueta="Rol"><Selector value={f.rol} onChange={e => pon("rol", e.target.value)}><option value="miembro">Equipo: ve los negocios que le abras</option><option value="admin">Administrador: lo ve y lo cambia todo</option></Selector></Campo>
      <Campo etiqueta="Correo de Google (opcional)" ayuda="Si lo pones, también podrá entrar con ese Google."><Entrada type="email" value={f.email} onChange={e => pon("email", e.target.value)} autoCapitalize="none" /></Campo>
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}
function FichaUsuario({ u, yo, datos, setDatos, aviso, onCambio, onCerrar }) {
  const [f, setF] = useState({ nombre: u.nombre, usuario: u.usuario || "", color: u.color || "", rol: u.rol, estado: u.estado, email: u.email || "" });
  const [clave, setClave] = useState(""), [ponerClave, setPonerClave] = useState(false), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const pon = (k, v) => setF(x => ({ ...x, [k]: v }));
  const soyYo = u.id === yo.id, esDueno = u.id === "dueno";
  const hacer = async (accion, d, txt, cerrar) => {
    setOcupado(true); setError("");
    try { const r = await api(accion, { id: u.id, ...d }); if (r.negocios) setDatos({ ...datos, negocios: r.negocios }); if (txt) aviso(txt); await onCambio(); if (cerrar) onCerrar(); return true; }
    catch (e) { setError(e.message); return false; }
    finally { setOcupado(false); }
  };
  const cambiarVe = async (n, si) => {
    setOcupado(true); setError("");
    try { const r = await api("negocio_guardar", { id: n.id, ven: si ? [...(n.ven || []), u.id] : (n.ven || []).filter(x => x !== u.id) }); setDatos({ ...datos, negocios: r.negocios }); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  const guardar = () => hacer("usuario_editar", { nombre: f.nombre, usuario: f.usuario, color: f.color || null, ...(esDueno ? {} : { email: f.email }), ...(soyYo || esDueno ? {} : { rol: f.rol, estado: f.estado }) }, "Guardado", true);
  return <Ventana titulo={u.nombre} onCerrar={onCerrar} ancho={500}
    pie={<Boton tipo="amarillo" onClick={guardar} disabled={ocupado} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Guardar"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 15 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}>
        <Campo etiqueta="Nombre"><Entrada value={f.nombre} onChange={e => pon("nombre", e.target.value)} /></Campo>
        <Campo etiqueta="Usuario para entrar"><Entrada value={f.usuario} onChange={e => pon("usuario", sinAcentos(e.target.value))} autoCapitalize="none" autoCorrect="off" /></Campo>
      </div>
      <Grupo etiqueta="Color"><div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {COLORES.map(c => <button key={c} type="button" onClick={() => pon("color", c)} aria-label={c} style={{ width: 36, height: 36, borderRadius: "50%", background: c, cursor: "pointer",
          border: f.color === c ? "3px solid #fff" : "2px solid transparent" }} />)}</div></Grupo>
      {!soyYo && !esDueno && <>
        <Campo etiqueta="Rol"><Selector value={f.rol} onChange={e => pon("rol", e.target.value)}><option value="miembro">Equipo: ve los negocios que le abras</option><option value="admin">Administrador: lo ve y lo cambia todo</option></Selector></Campo>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>Puede entrar</span>
          <Interruptor si={f.estado === "activo"} onCambio={si => pon("estado", si ? "activo" : "bloqueado")} /></div>
      </>}
      {!esDueno && <Campo etiqueta="Correo de Google (opcional)" ayuda="Con él también puede entrar con Google."><Entrada type="email" value={f.email} onChange={e => pon("email", e.target.value)} autoCapitalize="none" /></Campo>}

      <Bloque t="Contraseña">
        <div style={{ fontSize: 13, color: "var(--text-2)" }}>{u.tiene_clave ? "Puesta " + hace(u.clave_cambiada) + "." : esDueno ? "Entras con Google; si quieres, ponte también una." : "Todavía no tiene contraseña."}</div>
        {u.bloqueado_hasta && <Aviso tipo="error">Bloqueado por intentos fallidos hasta las {new Date(u.bloqueado_hasta).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}.
          <div style={{ marginTop: 8 }}><Boton peque onClick={() => hacer("usuario_desbloquear", {}, "Desbloqueado")} disabled={ocupado}>Desbloquear ahora</Boton></div></Aviso>}
        {!ponerClave ? <div><Boton peque icono="candado" onClick={() => setPonerClave(true)}>{u.tiene_clave ? "Poner una contraseña nueva" : "Poner contraseña"}</Boton></div> : <>
          <CampoClave valor={clave} onCambio={setClave} etiqueta="Contraseña nueva" autoFocus />
          <div style={{ display: "flex", gap: 8 }}>
            <Boton peque tipo="amarillo" disabled={ocupado || clave.length < 4} onClick={async () => { if (await hacer("usuario_clave", { clave }, "Contraseña cambiada" + (soyYo ? "" : ": se han cerrado sus sesiones"))) { setClave(""); setPonerClave(false); } }}>Guardar contraseña</Boton>
            <Boton peque tipo="nada" onClick={() => { setClave(""); setPonerClave(false); }}>Cancelar</Boton></div>
          {!soyYo && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Al cambiarla se cierran sus sesiones abiertas: tendrá que entrar con la nueva.</div>}
        </>}
      </Bloque>

      {u.rol !== "admin" && <Bloque t="Qué negocios ve">
        {datos.negocios.map(n => <div key={n.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 10, height: 10, borderRadius: "50%", background: n.color || "#71717A" }} /><span style={{ flex: 1, fontWeight: 600, fontSize: 14 }}>{n.nombre}</span>
          <Interruptor si={(n.ven || []).includes(u.id)} disabled={ocupado} onCambio={si => cambiarVe(n, si)} /></div>)}
      </Bloque>}

      {!soyYo && <Bloque t="Sesiones abiertas">
        {!u.sesiones.length ? <div style={{ fontSize: 13, color: "var(--text-3)" }}>Ninguna con usuario y contraseña.</div> :
          u.sesiones.map((s, i) => <div key={i} style={{ fontSize: 13.5, color: "var(--text-2)" }}>{s.equipo || "Equipo"} · {hace(s.ultimo)}</div>)}
        {u.sesiones.length > 0 && <div><Boton peque onClick={() => hacer("usuario_cerrar_sesiones", {}, "Sesiones cerradas")} disabled={ocupado} icono="salir">Cerrar sus sesiones</Boton></div>}
      </Bloque>}

      {!soyYo && !esDueno && <div><Boton peque tipo="peligro" icono="basura" disabled={ocupado}
        onClick={() => { if (confirm("¿Borrar a " + u.nombre + " de MDM Studio? No podrá volver a entrar.")) hacer("usuario_borrar", {}, u.nombre + " borrado", true); }}>Borrar usuario</Boton></div>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}
function Bloque({ t, children }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 14, borderTop: "1px solid var(--border)" }}>
    <div style={{ fontWeight: 800, fontSize: 14.5 }}>{t}</div>{children}</div>;
}

/** (0.35.0) En Inicio, mientras este aparato no tenga los avisos: sin ellos no llega ni «Vídeo Subido» ni «¿Has publicado?», y
 *  en Ajustes no los encontraba nadie. «Ahora no» lo esconde una semana. */
const K_AVISOS_NO = "rmdm_avisos_no";
function ActivarAvisos({ aviso, style }) {
  const [est, setEst] = useState(null), [ocupado, setOcupado] = useState(false);
  const [no, setNo] = useState(() => { try { return Date.now() - (+localStorage.getItem(K_AVISOS_NO) || 0) < 7 * 864e5; } catch (e) { return false; } });
  useEffect(() => { estadoPush().then(setEst).catch(() => {}); }, []);
  const faltaInicio = !!est && !est.posible && esIphone() && !enPantallaInicio();
  if (no || !est || est.activos || (!est.posible && !faltaInicio)) return null;
  const activar = async () => { setOcupado(true); try { await activarPush(); aviso("Avisos activados"); } catch (e) { aviso(e.message); } setEst(await estadoPush().catch(() => est)); setOcupado(false); };
  const luego = () => { try { localStorage.setItem(K_AVISOS_NO, String(Date.now())); } catch (e) {} setNo(true); };
  return <Tarjeta style={{ ...(style || {}), borderColor: "rgba(250,204,21,.4)" }}>
    <div style={{ fontWeight: 800, fontSize: 15.5, marginBottom: 4 }}>Activa los avisos</div>
    <div style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.45, marginBottom: 12 }}>{faltaInicio ? "Para que te avise cuando se suba un vídeo, pon MDM Studio en tu pantalla de inicio: Compartir › Añadir a pantalla de inicio. Ábrela desde ahí y actívalos."
      : est.permiso === "denied" ? "Están bloqueados en este aparato. Permite las notificaciones de MDM Studio en sus ajustes y te avisará cuando se suba un vídeo."
      : "Te llega un mensaje cuando se sube un vídeo de tus negocios y cuando toca publicar."}</div>
    <div style={{ display: "flex", gap: 8 }}>{!faltaInicio && est.permiso !== "denied" && <Boton tipo="amarillo" disabled={ocupado} onClick={activar}>{ocupado ? "Activando…" : "Activar"}</Boton>}
      <Boton tipo="nada" onClick={luego}>Ahora no</Boton></div>
  </Tarjeta>;
}

/* ---------------------------------------------------------------- Ajustes */
/** (0.8.12) Los avisos en el móvil: «¿Has publicado?» a la hora de cada publicación, con «Sí» o «No: pasarlo». */
function AvisosMovil({ aviso, yo, recargar }) {
  const [est, setEst] = useState(null), [ocupado, setOcupado] = useState(false);
  // (0.18.0) él: «actívame las notificaciones en mi perfil para que cuando haya un reporte me llegue»
  const [avRep, setAvRep] = useState(!!(yo && yo.avisar_reportes));
  useEffect(() => { setAvRep(!!(yo && yo.avisar_reportes)); }, [yo && yo.avisar_reportes]);
  const cambiarAvRep = async (on) => { setAvRep(on); try { await api("avisar_reportes", { on }); aviso(on ? "Te llegará un aviso con cada reporte nuevo" : "Ya no te llegan avisos de los reportes"); recargar && recargar(); } catch (e) { setAvRep(!on); aviso(e.message); } };
  const mirar = () => estadoPush().then(setEst).catch(() => setEst({ posible: false }));
  useEffect(() => { mirar(); }, []);
  const hacer = async (fn, ok) => { setOcupado(true); try { await fn(); if (ok) aviso(ok); } catch (e) { aviso(e.message); } await mirar(); setOcupado(false); };
  return <Tarjeta>
    <div style={{ fontWeight: 800, fontSize: 15.5, marginBottom: 6 }}>Avisos en el móvil</div>
    <div style={{ fontSize: 13, color: "var(--text-2)", marginBottom: 10, lineHeight: 1.45 }}>Cada vez que un vídeo de tus negocios sube a Drive te llega «Vídeo Subido», con su nombre y el negocio. Y a la hora de cada publicación te pregunta «¿Has publicado?». Con «Sí» queda como publicado; con «No» pasa al siguiente día de subida y lo de detrás se corre un día.</div>
    {!est ? null : !est.posible ? <div style={{ fontSize: 13, color: "var(--text-3)" }}>{esIphone() && !enPantallaInicio() ? "En iPhone: Compartir › Añadir a pantalla de inicio, y abre MDM Studio desde ahí para activarlos." : "Este navegador no admite avisos. Ábrelo en el móvil, desde la web."}</div>
      : est.activos ? <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <span style={{ fontSize: 13.5, color: VERDE, fontWeight: 700 }}>Activados en este móvil</span>
        <Boton peque disabled={ocupado} onClick={() => hacer(() => api("push_probar"), "Aviso de prueba mandado")}>Probar</Boton>
        <Boton peque tipo="nada" disabled={ocupado} onClick={() => hacer(quitarPush, "Avisos quitados en este móvil")}>Quitar</Boton></div>
      : <Boton peque tipo="amarillo" icono="aviso" disabled={ocupado} onClick={() => hacer(activarPush, "Avisos activados")}>{est.permiso === "denied" ? "Permiso denegado: dalo en los ajustes" : "Activar los avisos"}</Boton>}
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 14 }}>Reportes nuevos</div>
        <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.4 }}>Te avisa cuando alguien del equipo manda un reporte (los «Para Maggi», marcados). Al tocar el aviso se abre.</div></div>
      <Interruptor si={avRep} onCambio={cambiarAvRep} />
    </div>
  </Tarjeta>;
}
function Ajustes({ yo, admin, aviso, recargar, onSalir }) {
  const [cambiar, setCambiar] = useState(false), [actual, setActual] = useState(""), [nueva, setNueva] = useState(""), [otra, setOtra] = useState("");
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [historial, setHistorial] = useState(false);
  const pideActual = yo.tiene_clave && !yo.google;
  const guardar = async () => {
    if (nueva !== otra) { setError("Las dos contraseñas nuevas no son iguales"); return; }
    setOcupado(true); setError("");
    try { await api("mi_clave", { actual, nueva }); aviso("Contraseña cambiada: tus otras sesiones se han cerrado"); setCambiar(false); setActual(""); setNueva(""); setOtra(""); await recargar(); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  return <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 620 }}>
    <Titulo>Ajustes</Titulo>
    <Tarjeta>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Inicial nombre={yo.nombre} color={yo.color} tam={46} />
        <div style={{ minWidth: 0 }}><div style={{ fontWeight: 800, fontSize: 17 }}>{yo.nombre}</div>
          <div style={{ fontSize: 13, color: "var(--text-3)" }}>{yo.usuario ? "@" + yo.usuario + " · " : ""}{admin ? "Administrador" : "Equipo"} · {yo.google ? "entraste con Google" : "entraste con usuario y contraseña"}</div></div>
      </div>
    </Tarjeta>
    <Tarjeta>
      <div style={{ fontWeight: 800, fontSize: 15.5, marginBottom: 6 }}>Mi contraseña</div>
      {!cambiar ? <>
        <div style={{ fontSize: 13, color: "var(--text-2)", marginBottom: 10 }}>{yo.tiene_clave ? "Tienes contraseña para entrar con @" + yo.usuario + "." : "No tienes contraseña: entras con Google."}</div>
        <Boton peque icono="candado" onClick={() => setCambiar(true)}>{yo.tiene_clave ? "Cambiar mi contraseña" : "Ponerme una contraseña"}</Boton></> :
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {pideActual && <Campo etiqueta="Contraseña actual"><Entrada type="password" value={actual} onChange={e => setActual(e.target.value)} autoComplete="current-password" /></Campo>}
          <CampoClave valor={nueva} onCambio={setNueva} etiqueta="Contraseña nueva" />
          <Campo etiqueta="Repite la nueva"><Entrada type="password" value={otra} onChange={e => setOtra(e.target.value)} autoComplete="new-password" /></Campo>
          {error && <Aviso tipo="error">{error}</Aviso>}
          <div style={{ display: "flex", gap: 8 }}><Boton tipo="amarillo" peque disabled={ocupado || nueva.length < 4 || (pideActual && !actual)} onClick={guardar}>{ocupado ? "Guardando…" : "Guardar"}</Boton>
            <Boton peque tipo="nada" onClick={() => { setCambiar(false); setError(""); }}>Cancelar</Boton></div>
        </div>}
    </Tarjeta>
    <AvisosMovil aviso={aviso} yo={yo} recargar={recargar} />
    <Tarjeta>
      <div style={{ fontWeight: 800, fontSize: 15.5, marginBottom: 6 }}>Mis grabaciones en el calendario del móvil</div>
      <EnlaceCalendario aviso={aviso} />
    </Tarjeta>
    <Tarjeta>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <LogoMarca tam={40} /><div style={{ flex: 1 }}><div style={{ fontWeight: 800 }}>MDM Studio {VERSION_MDM}</div>
          <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Una rama de RandomStudio para organizar MDM</div></div>
        <Boton peque tipo="nada" onClick={() => setHistorial(!historial)}>{historial ? "Ocultar" : "Novedades"}</Boton></div>
      {historial && <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10 }}>
        {HISTORIAL.map(h => <div key={h.v} style={{ borderTop: "1px solid var(--border)", paddingTop: 10 }}>
          <div style={{ fontWeight: 800, fontSize: 13.5 }}>{h.v} <span style={{ color: "var(--text-3)", fontWeight: 500 }}>· {h.fecha}</span></div>
          <div style={{ fontSize: 13, color: "var(--text-2)", marginTop: 3, lineHeight: 1.45 }}>{h.que}</div></div>)}
      </div>}
    </Tarjeta>
    <div><Boton tipo="peligro" icono="salir" onClick={() => { if (confirm("¿Cerrar sesión en este dispositivo?")) onSalir(); }}>Cerrar sesión</Boton></div>
  </div>;
}
