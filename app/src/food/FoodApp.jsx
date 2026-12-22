/* RandomFood (8-12-2026): el armazón y los apartados.
 *  Barra de abajo: Inicio · Registro · + (subir) · Grupos · Perfil (+ Admin para los administradores).
 *  - Inicio: lo de tus grupos y lo de todos, por orden (sin algoritmo), con «Te falta tu nota» arriba y la ruleta
 *    «¿Qué comemos hoy?».
 *  - Registro: la cuadrícula de fotos con la nota encima, y los filtros (tipo, orden, grupo, persona, etiqueta, TOP,
 *    sin valorar por mí, buscar).
 *  - Grupos: crear, meter gente, salir; las comidas de cada grupo y su media.
 *  - Perfil: avatar, estadísticas, tus ideas, su top y editar el perfil.
 *  - Ideas (8-12, ideas.jsx): personales en el Perfil y de cada grupo en su ficha; el «+» deja subir comida o apuntar idea.
 *  - Admin: aprobar gente, verificar, dar el panel (igual que RandomFit).
 *  - (9-12, avisos.jsx) La campana de arriba (avisos y push), invitaciones y solicitudes para entrar en un grupo (nadie
 *    entra sin permiso), grupos públicos o privados, «Descubrir grupos» y «Avisarme cuando suba» en cada perfil.
 * Los datos se piden al abrir, al volver a la app y al cambiar algo (sin sondeos: la cuota de Supabase). */
import React from "react";
import { api, cacheGuardar, cacheLeer, salir as salirCuenta, borrarFotos, modoAdmin } from "./api";
import { TIPOS, colorNota, cuantos, desacuerdo, esTop, fmtNota, repetirDe, tipoDe } from "./criterios";
import { Avatar, EditorAvatar, Nombre, Verificado } from "./avatar";
import { BolaNota, Boton, Campo, Chip, Entrada, Foto, Ic, Logo, NotaGrande, PantallaCarga, ROJO, Seg, Vacio, Ventana, estiloInput, fechaCorta, euros, TirarParaActualizar, Pie, SiFalla } from "./ui";
import { MisReportes, AdminReportes, Denunciar } from "./reportes";
import { Subir } from "./subir";
import { FichaComida, HechoPor } from "./comida";
import { Ideas, FichaIdea, EditarIdea, ElegirMas } from "./ideas";
import { MapaComidas } from "./mapa";
import { PanelAvisos, DescubrirGrupos, porResponderDe, nombreModeracion } from "./avisos";
import { invitar, llaveAutomatica } from "./instalar";
import { TarjetaComida, Visor } from "./feed";
import { Ajustes, BotonesSeguir, ListaSeguidores, EnlacesPerfil, EditorEnlaces, Normas } from "./ajustes";
import { IconoGrupo, EditorIcono } from "./icono";
import { PaginaEtiqueta } from "./etiquetas";
const { useState, useEffect, useMemo, useCallback, useRef } = React;

const VISTAS = [
  { id: "inicio", nombre: "Inicio", icono: "inicio" },
  { id: "registro", nombre: "Registro", icono: "registro" },
  { id: "subir", nombre: "Subir", icono: "mas" },
  { id: "grupos", nombre: "Grupos", icono: "grupos" },
  { id: "perfil", nombre: "Perfil", icono: "perfil" },
  { id: "admin", nombre: "Admin", icono: "escudo", soloAdmin: true },
];
const CSS = `
html.rfo-html{height:auto;min-height:calc(100% + env(safe-area-inset-top,0px));overscroll-behavior:none;background:#0E0E11}
html.rfo-html body{margin:0;overscroll-behavior:none;background:#0E0E11;overflow-wrap:anywhere}
/* (Food 0.19.0, análisis de pruebas) una palabra larguísima sin espacios (un nombre, un enlace, «jajajaja…») se parte en
 * vez de salirse de la pantalla; lo que va en una línea con «…» sigue igual (nowrap no parte). Los nombres en árabe o
 * hebreo van aislados para que no le den la vuelta a lo que tienen al lado («· Siguiendo», «@usuario»). */
html.rfo-html span,html.rfo-html bdi{unicode-bidi:isolate}
/* (Food 0.19.0, accesibilidad) el gris de los textos secundarios (#6E6E75) daba 3,6:1 sobre el fondo; WCAG 2.2 AA pide 4,5:1.
 * Con #8E8E96 da 5,3:1 sobre las ventanas y 6:1 sobre el fondo. Solo en RandomFood. */
html.rfo-html{--text-3:#8E8E96}
/* (Food 0.19.0, accesibilidad) con teclado o lector de pantalla se ve dónde está el foco (con el dedo no sale) */
html.rfo-html :is(button,a,[role=button],[tabindex]):focus-visible{outline:2px solid #FF6250;outline-offset:2px}
.rfo-app{position:fixed;top:0;left:0;right:0;bottom:0;display:flex;flex-direction:column;overflow:hidden;background:radial-gradient(130% 30% at 50% -4%,rgba(255,90,61,.09),transparent 70%),#0A0A0C;color:var(--text);font-family:Inter,system-ui,sans-serif}
.rfo-scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain}
.rfo-cab{position:relative;flex:none;z-index:20;display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 10px;background:rgba(10,10,12,.82);backdrop-filter:blur(18px) saturate(150%);-webkit-backdrop-filter:blur(18px) saturate(150%);border-bottom:.5px solid rgba(255,255,255,.08)}
.rfo-cuerpo{max-width:720px;margin:0 auto;padding:14px 14px 28px;display:flex;flex-direction:column;gap:14px;box-sizing:border-box}
.rfo-abajo{position:relative;flex:none;z-index:30;display:flex;justify-content:space-around;align-items:stretch;padding:6px 4px;margin:4px max(10px,env(safe-area-inset-left,0px)) max(10px,calc(env(safe-area-inset-bottom,0px) - 12px)) max(10px,env(safe-area-inset-right,0px));
  border-radius:26px;background:linear-gradient(180deg,#1C1C21,#151518);border:.5px solid rgba(255,255,255,.1);box-shadow:inset 0 .5px 0 rgba(255,255,255,.08),0 8px 24px rgba(0,0,0,.45)}
.rfo-abajo button{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:7px 2px 6px;margin:0 2px;border-radius:18px;font-size:10.5px;font-weight:700;color:#7C7C86;position:relative}
.rfo-abajo button.on{color:#fff;background:rgba(255,255,255,.1);box-shadow:inset 0 .5px 0 rgba(255,255,255,.12)}
.rfo-abajo button.subir,.rfo-abajo button.subir.on{background:none;box-shadow:none}
.rfo-abajo .mas{width:50px;height:38px;border-radius:999px;background:linear-gradient(180deg,#FF6250,#EE3B2D);color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.25)}
.rfo-abajo .punto{position:absolute;top:1px;left:calc(50% + 6px);border:2px solid #19191D;min-width:16px;height:16px;border-radius:8px;background:${ROJO};color:#fff;font-size:10px;font-weight:900;display:flex;align-items:center;justify-content:center;padding:0 4px}
.rfo-app img{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-user-drag:none}
.rfo-celda{-webkit-touch-callout:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
.rfo-toque{position:relative}
.rfo-toque::after{content:"";position:absolute;inset:-11px -7px}
.rfo-rejilla{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
@media(min-width:620px){.rfo-rejilla{grid-template-columns:repeat(4,minmax(0,1fr))}}
.rfo-filtros{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}
.rfo-filtros::-webkit-scrollbar{display:none}
input[type=range].rfo-rango{-webkit-appearance:auto}
@keyframes rfo-girar{to{transform:rotate(360deg)}}
/* (Food 0.14.0) Estilo «Mezcla» (el de antes + Cristal), elegido por él en food-estilos.html#8. Reglas para el iPhone:
 * dentro de algo con backdrop-filter, nada de filter / drop-shadow / transiciones de transform u opacidad (WebKit pinta
 * cuadros oscuros detrás de los iconos), sin halos de color, y la barra de abajo y las ventanas opacas al 100 %. */
.rfo-campana{position:relative;width:38px;height:38px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;color:var(--text);background:rgba(255,255,255,.07)}
.rfo-pestanas{display:flex;gap:4px;margin:-2px auto -2px;padding:4px;width:max-content;border-radius:999px;background:rgba(255,255,255,.05);border:.5px solid rgba(255,255,255,.07)}
.rfo-pestanas button{padding:7px 18px;border-radius:999px;font-size:14.5px;font-weight:800;color:var(--text-3)}
.rfo-pestanas button.on{color:var(--text);background:rgba(255,255,255,.11);box-shadow:inset 0 .5px 0 rgba(255,255,255,.16)}
html.rfo-html .rf-ventana{border-radius:26px 26px 0 0!important;background:#18181C!important;border:.5px solid rgba(255,255,255,.1)!important;border-bottom:0!important;box-shadow:0 -10px 30px rgba(0,0,0,.4)}
html.rfo-html .rf-ventana[style*="border-radius: 0"]{border-radius:0!important}
html.rfo-html .rf-ventana button[title="Cerrar"]{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center;padding:0!important;color:var(--text-2)!important}
`;

export function FoodApp({ yo, onYo, onSalir }) {
  // (10-12, 4.79.0) MODO ADMIN. Él: «en ajustes y actividad… una opción, que será la primera, de modo admin… activará el modo
  // administrador… y también se le activará el apartado de Admin en la barra de abajo, pero si tienen el modo admin
  // desactivado, serán un perfil normal y corriente». puedeAdmin = la cuenta lo es; esAdmin = además, el modo puesto.
  const puedeAdmin = !!(yo && yo.admin);
  const [modo, setModo] = useState(() => puedeAdmin && modoAdmin());
  const esAdmin = puedeAdmin && modo;
  const cambiarModo = (si) => { try { if (si) localStorage.setItem("rfo_modo_admin", "1"); else localStorage.removeItem("rfo_modo_admin"); } catch (e) {} setModo(si); if (!si) setVista(v => v === "admin" ? "inicio" : v); };
  // (4.73.0) en el navegador del iPhone, la dirección lleva siempre una llave para que el icono entre sin contraseña
  useEffect(() => llaveAutomatica(), []);
  // (10-12, 4.79.0) él: «cuando elimines la aplicación de segundo plano y te metas otra vez… la pantalla de carga y te salga
  // la pantalla de inicio… en la pestaña de para ti». Al abrir, siempre Inicio › Para ti (ya no se vuelve a la última pestaña).
  const [vista, setVista] = useState("inicio"), [pestana, setPestana] = useState("parati");
  const [carga, setCarga] = useState(true), t0 = useRef(Date.now());
  const [datos, setDatos] = useState(() => ({ ideas: [], ...(cacheLeer() || { comidas: [], grupos: [], usuarios: {} }) }));
  const [mas, setMas] = useState(false), [fichaIdea, setFichaIdea] = useState(null), [editIdea, setEditIdea] = useState(null);
  const [cargando, setCargando] = useState(true), [error, setError] = useState("");
  const [ficha, setFicha] = useState(null), [subir, setSubir] = useState(null), [perfilDe, setPerfilDe] = useState(null), [pendientesAdmin, setPendAdmin] = useState(0);
  const [avisos, setAvisos] = useState(false), [grupoIr, setGrupoIr] = useState(null);   // (9-12) la campana; abrir un grupo desde un aviso
  const [normas, setNormas] = useState(false), [grupoVer, setGrupoVer] = useState(null);
  // (4.80.0) tocar una #etiqueta en cualquier sitio abre su página encima de lo que haya
  const [etiqueta, setEtiqueta] = useState(null);
  useEffect(() => { const h = (e) => setEtiqueta(e.detail); window.addEventListener("rfo-etiqueta", h); return () => window.removeEventListener("rfo-etiqueta", h); }, []);
  const [refresco, setRefresco] = useState(0);   // (9-12) tirar hacia abajo: las pestañas con datos propios (Perfil, Grupos, Admin) vuelven a cargar
  /* (Food 0.17.0) «Para ti» cambia al actualizar. Él: «si le das a actualizar… te debe enseñar otra cosa diferente». Cada
   * «tirada» (al abrir la app, al tirar para actualizar o al volver tras 10 min fuera) es una semilla nueva para el azar del
   * servidor, y va con las 8 que estaban arriba («arriba»; «antes» ya es la fecha de cargar más) para que bajen. Entre tiradas el orden no cambia: si das un me
   * gusta y se recarga, no salta todo. */
  const tirada = useRef({ t: Math.random().toString(36).slice(2, 10), antes: [] }), ultimoPara = useRef([]), oculto = useRef(0);
  const nuevaTirada = () => { tirada.current = { t: Math.random().toString(36).slice(2, 10), antes: ultimoPara.current.slice(0, 8) }; };
  const turno = useRef(0), puesto = useRef(0), ultima = useRef(0);   // (Food 0.21.0) una carga vieja que llega tarde no pisa a la nueva
  const cargar = useCallback(async () => {
    const n = ++turno.current; ultima.current = Date.now();
    try {
      const [r, ri] = await Promise.all([api("comidas", { tirada: tirada.current.t, arriba: tirada.current.antes }), api("ideas").catch(() => null)]);
      if (n < puesto.current) return;
      puesto.current = n;
      if (r.para_ti) ultimoPara.current = r.para_ti;
      setDatos(prev => { const d = { comidas: r.comidas, para_ti: r.para_ti || null, sigo: r.sigo || [], pedidos: r.pedidos || [], sigo_grupos: r.sigo_grupos || [], seguidores_grupos: r.seguidores_grupos || {}, grupos: r.grupos, usuarios: { ...(ri ? ri.usuarios : {}), ...r.usuarios }, ideas: ri ? ri.ideas : prev.ideas || [], solicitudes: r.solicitudes || [], sin_leer: r.sin_leer || 0, etiquetas_pendientes: r.etiquetas_pendientes || 0,
        seguir_pendientes: r.seguir_pendientes || 0, por_aprobar: r.por_aprobar || 0, grupos_info: r.grupos_info || {}, privado: !!r.privado }; cacheGuardar(d); return d; });
      setError("");
    }
    catch (e) { if (e.sesion) return onSalir(); if (n === turno.current) { ultima.current = 0; setError(e.message || String(e)); } }
    setCargando(false);
    setTimeout(() => setCarga(false), Math.max(0, 700 - (Date.now() - t0.current)));
    if (esAdmin) api("admin_resumen").then(r => setPendAdmin((r.resumen.pendientes || 0) + (r.resumen.reportes || 0) + (r.resumen.revision || 0))).catch(() => {});
  }, [esAdmin]);
  useEffect(() => {
    cargar();
    const v = () => {
      if (document.visibilityState !== "visible") { oculto.current = Date.now(); return; }
      if (oculto.current && Date.now() - oculto.current > 10 * 60000) nuevaTirada();
      // (Food 0.21.0) volver de elegir una foto o de contestar un mensaje no recarga todo si se acaba de cargar
      else if (Date.now() - ultima.current < 60000) return;
      cargar();
    };
    const red = () => { if (!ultima.current) cargar(); };   // vuelve la conexión y lo último había fallado
    document.addEventListener("visibilitychange", v); window.addEventListener("online", red);
    return () => { document.removeEventListener("visibilitychange", v); window.removeEventListener("online", red); };
  }, [cargar]);
  useEffect(() => { const s = document.querySelector("[data-scroll-app]"); if (s) s.scrollTop = 0; }, [vista]);
  // sin conexión, la pantalla de carga no se queda para siempre: a los 6 s, lo guardado de la última vez
  useEffect(() => { const t = setTimeout(() => setCarga(false), 6000); return () => clearTimeout(t); }, []);
  // (9-12) él: «la barra de abajo, que esté fija, porque a veces se buguea y se desfija». Ya no es «fixed»: la app es una
  // columna de alto fijo (cabecera · contenido que se desliza · barra) y el documento no se mueve nunca. En el iPhone,
  // al cerrar el teclado o con el rebote, lo «fixed» se quedaba a media pantalla.
  useEffect(() => { document.documentElement.classList.add("rfo-html"); return () => document.documentElement.classList.remove("rfo-html"); }, []);
  /* (4.74.0-4.75.1) Él: «la barra de abajo… que se pegue lo más abajo posible… un poquito por encima de la raya del iPhone…
   * el color que no difiera… para cada dispositivo». En la app del icono del iPhone (iOS 26, barra de estado translúcida) la
   * página mide la zona segura de arriba (~59 pt) de menos: lo fijado abajo quedaba más arriba (4.73, «huecazo») y lo que
   * se estiraba con el alto de la pantalla no se pintaba (4.75, barra cortada: html con overflow hidden no deja crecer el
   * documento). Remedio, el mismo que RandomFit (FitApp.jsx): el documento crece esa zona segura
   * (`min-height: calc(100% + env(safe-area-inset-top))`) y la app es una caja fija pegada a los cuatro bordes. Donde no
   * hay fallo (Safari, Android, PC) la zona segura de arriba es 0 y no cambia nada. Diagnóstico en ≡ › Acerca de. */
  // (22-12, 0.23.0) Maggi ha contestado un reporte: se abre su conversación (desde el aviso del móvil o desde la campana)
  const [reportesVer, setReportes] = useState(false);
  useEffect(() => { const h = () => setReportes(true); window.addEventListener("rfo-reportes", h); return () => window.removeEventListener("rfo-reportes", h); }, []);
  // (9-12) al tocar un aviso del móvil: food.html?abrir=c:<comida> | g:<grupo> | avisos (al abrir la app, o con ella ya abierta)
  useEffect(() => {
    const abrirAviso = (url) => {
      let a = null;
      try { a = new URL(url, location.href).searchParams.get("abrir"); } catch (e) {}
      if (!a) return;
      if (a.startsWith("c:")) setFicha(a.slice(2));
      else if (a.startsWith("g:")) { setVista("grupos"); setGrupoIr(a.slice(2)); }
      else if (a === "avisos") setAvisos(true);
      else if (a.startsWith("u:")) setPerfilDe(a.slice(2));
      else if (a === "admin") setVista("admin");
      else if (a === "normas") setNormas(true);
      else if (a === "reportes") setReportes(true);
      cargar();
    };
    abrirAviso(location.href);
    try { const g = sessionStorage.getItem("rfo_abrir"); if (g) { sessionStorage.removeItem("rfo_abrir"); if (!new URLSearchParams(location.search).get("abrir")) abrirAviso("?abrir=" + encodeURIComponent(g)); } } catch (e) {}
    try { const u = new URL(location.href); if (u.searchParams.has("abrir")) { u.searchParams.delete("abrir"); history.replaceState(null, "", u.pathname + u.search + u.hash); } } catch (e) {}
    const m = (e) => { if (e.data && e.data.aviso) abrirAviso(e.data.aviso); };
    if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", m);
    return () => { if (navigator.serviceWorker) navigator.serviceWorker.removeEventListener("message", m); };
  }, []);
  const ir = (v) => { if (v === "subir") return setMas(true); setVista(v); };
  const yoU = { ...(yo.usuario || {}), ...(datos.usuarios[yo.usuario.id] || {}), ...yo.usuario };
  const pendientes = datos.comidas.filter(c => c.me_toca && !c.mia);
  // (9-12) la campana: en rojo lo que espera tu respuesta (invitaciones, solicitudes y etiquetas); si no hay, los avisos sin leer
  const porResponder = porResponderDe(datos, yo.usuario.id, datos.grupos).total + (datos.etiquetas_pendientes || 0);
  const numCampana = porResponder || datos.sin_leer || 0;
  const abrir = (c) => setFicha(c.id);
  const vistas = VISTAS.filter(v => !v.soloAdmin || esAdmin);
  const abrirIdea = (i) => setFichaIdea(i.id), nuevaIdea = (grupo) => setEditIdea({ grupo: grupo || null });
  // (9-12) tocar un grupo (en la cabecera de una foto): si estoy dentro, se abre en Grupos; si no, su ficha para entrar
  const onGrupo = (gid) => { if (datos.grupos.some(g => g.id === gid)) { setFicha(null); setPerfilDe(null); setVista("grupos"); setGrupoIr(gid); } else setGrupoVer(gid); };
  const comun = { datos, yo: { ...yoU, privado: datos.privado != null ? datos.privado : yoU.privado }, abrir, ir, setPerfilDe, abrirIdea, nuevaIdea, esAdmin, onGrupo };
  const idea = fichaIdea && (datos.ideas || []).find(i => i.id === fichaIdea);
  const actualizar = useCallback(async () => { setCargando(true); setRefresco(n => n + 1); nuevaTirada(); await cargar(); }, [cargar]);
  return <div className="rfo-app">
    <style>{CSS}</style>
    {carga && <PantallaCarga />}
    <header className="rfo-cab">
      <Logo tam={21} />
      <span style={{ flex: 1 }} />
      {cargando && <span style={{ fontSize: 12, color: "var(--text-3)" }}>Actualizando…</span>}
      <button type="button" aria-label={numCampana ? "Avisos, " + numCampana + (porResponder ? " por responder" : " sin leer") : "Avisos"} onClick={() => setAvisos(true)} className="rfo-campana">
        <Ic n="campana" tam={21} />
        {numCampana > 0 && <span style={{ position: "absolute", top: -3, right: -4, minWidth: 17, height: 17, borderRadius: 9, background: ROJO, color: "#fff", fontSize: 10.5, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px", border: "2px solid #0A0A0C" }}>{numCampana > 9 ? "9+" : numCampana}</span>}
      </button>
      <Avatar u={yoU} tam={32} onClick={() => setVista("perfil")} />
    </header>
    <main className="rfo-scroll" data-scroll-app><div className="rfo-cuerpo">
      <TirarParaActualizar onActualizar={actualizar} />
      {error && <div role="alert" style={{ fontSize: 13, color: "#F87171", padding: "8px 12px", borderRadius: 10, background: "rgba(248,113,113,.1)", display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ flex: 1, lineHeight: 1.45 }}>{error}{datos.comidas.length ? " Mientras, ves lo último que se cargó." : ""}</span><Boton peque disabled={cargando} onClick={() => { setCargando(true); cargar(); }}>Reintentar</Boton></div>}
      <SiFalla key={refresco + vista} modo="pantalla">
      {vista === "inicio" && <Inicio {...comun} pendientes={pendientes} pestana={pestana} setPestana={setPestana} />}
      {vista === "registro" && <Registro {...comun} />}
      {vista === "grupos" && <Grupos {...comun} recargar={cargar} onAbrirAvisos={() => setAvisos(true)} grupoIr={grupoIr} onGrupoIr={() => setGrupoIr(null)} onVerGrupo={setGrupoVer} />}
      {vista === "perfil" && <Perfil {...comun} id={yoU.id} propio onYo={(u) => { onYo({ ...yo, usuario: u }); cargar(); }} onSalir={() => { salirCuenta(); onSalir(); }} esAdmin={esAdmin} puedeAdmin={puedeAdmin} modo={modo} onModo={cambiarModo} />}
      {vista === "admin" && esAdmin && <Admin dueno={!!yo.dueno} yoId={yo.usuario.id} onCambio={cargar} />}
      </SiFalla>
    </div></main>
    <nav className="rfo-abajo">
      {vistas.map(v => <button key={v.id} type="button" className={(vista === v.id ? "on " : "") + (v.id === "subir" ? "subir" : "")} onClick={() => ir(v.id)} aria-label={v.nombre + (v.id === "inicio" && pendientes.length ? ", " + pendientes.length + " sin tu nota" : "")} aria-current={vista === v.id ? "page" : undefined}>
        {v.id === "subir" ? <span className="mas"><Ic n="mas" tam={22} grueso={2.6} /></span> : <Ic n={v.icono} tam={22} />}
        {v.id !== "subir" && <span>{v.nombre}</span>}
        {v.id === "inicio" && pendientes.length > 0 && <span className="punto">{pendientes.length}</span>}
        {v.id === "admin" && pendientesAdmin > 0 && <span className="punto">{pendientesAdmin}</span>}
      </button>)}
    </nav>
    {ficha && <FichaComida key={ficha} id={ficha} yo={yoU} esAdmin={esAdmin} onYo={(u) => onYo({ ...yo, usuario: u })} onCerrar={() => setFicha(null)} onCambio={cargar} onPerfil={(id) => { setFicha(null); setPerfilDe(id); }}
      onEditar={(c) => { setFicha(null); setSubir({ comida: c }); }} />}
    {mas && <ElegirMas onCerrar={() => setMas(false)} onComida={() => { setMas(false); setSubir({}); }} onIdea={() => { setMas(false); nuevaIdea(null); }} />}
    {idea && <FichaIdea idea={idea} usuarios={datos.usuarios} yo={yoU} esAdmin={esAdmin} grupos={datos.grupos} onCerrar={() => setFichaIdea(null)}
      onEditar={(i) => { setFichaIdea(null); setEditIdea({ idea: i }); }} onBorrada={() => { setFichaIdea(null); cargar(); }}
      onCocinar={(i) => { setFichaIdea(null); setSubir({ idea: i }); }} onVerComida={(id) => { setFichaIdea(null); setFicha(id); }} />}
    {editIdea && <EditarIdea idea={editIdea.idea} grupos={datos.grupos} grupoInicial={editIdea.grupo} onCerrar={() => setEditIdea(null)}
      onHecho={(id) => { setEditIdea(null); cargar().then(() => setFichaIdea(id)); }} />}
    {subir && <Subir yo={{ ...yoU, privado: !!datos.privado }} grupos={datos.grupos} usuarios={datos.usuarios} comida={subir.comida} idea={subir.idea} onCerrar={() => setSubir(null)} onHecho={(id) => { setSubir(null); cargar(); setVista("inicio"); if (id) setFicha(id); }} />}
    {avisos && <PanelAvisos yoId={yo.usuario.id} grupos={datos.grupos} onAdmin={() => { setAvisos(false); setVista("admin"); }} onCerrar={() => setAvisos(false)} onCambio={cargar}
      onComida={(id) => { setAvisos(false); setFicha(id); }} onGrupo={(id) => { setAvisos(false); setVista("grupos"); setGrupoIr(id); }} onPerfil={(id) => { setAvisos(false); setPerfilDe(id); }} />}
    {perfilDe && <Ventana titulo="Perfil" onCerrar={() => setPerfilDe(null)} ancho={620}><Perfil key={perfilDe} {...comun} id={perfilDe} puedeAdmin={puedeAdmin} modo={modo} onModo={cambiarModo} onBorrado={() => { setPerfilDe(null); cargar(); }} propio={perfilDe === yo.usuario.id} onYo={(u) => { onYo({ ...yo, usuario: u }); cargar(); }} onSalir={() => { salirCuenta(); onSalir(); }} abrir={(c) => { setPerfilDe(null); abrir(c); }} /></Ventana>}
    {normas && <Normas onCerrar={() => setNormas(false)} />}
    {grupoVer && <GrupoAjeno id={grupoVer} datos={datos} esAdmin={esAdmin} yo={yoU} onCambio={cargar} onCerrar={() => setGrupoVer(null)} abrir={(c) => { setGrupoVer(null); abrir(c); }} onPerfil={(id) => { setGrupoVer(null); setPerfilDe(id); }} onDentro={() => { setGrupoVer(null); cargar(); }} />}
    {reportesVer && <Ventana titulo="Reportar un problema" onCerrar={() => setReportes(false)} ancho={560}><MisReportes /></Ventana>}
    {etiqueta && <PaginaEtiqueta key={etiqueta} t={etiqueta} abrir={(c) => setFicha(c.id)} onCerrar={() => setEtiqueta(null)} />}
  </div>;
}

/* ───────────── Inicio ───────────── */
/* (10-12, 4.79.0) Dos pestañas. Él: «para ti… un algoritmo… según tu comida y los hashtags que uses, o los hashtags que más
 * veas, o los hashtags que más me gusta le des» y «en siguiendo… la gente que sigues en orden». El orden de «Para ti» lo
 * calcula el servidor (food.js › paraTi) y llega como una lista de ids; lo tuyo y lo que no puntúa va detrás, por fecha.
 * «¿Qué comemos hoy?» se ha ido a Registro (el dado dorado). */
const publicadaC = (c) => !c.archivada && c.aprobada !== false && (c.moderacion || "ok") === "ok";
const porSubida = (a, b) => (a.creado || a.fecha) < (b.creado || b.fecha) ? 1 : -1;
function Inicio({ datos, yo, abrir, ir, pendientes, setPerfilDe, onGrupo, esAdmin, pestana, setPestana }) {
  // (Food 0.18.0) a quién acabo de seguir desde una tarjeta (para que todas sus tarjetas cambien a la vez sin recargar)
  const [seguidos, setSeguidos] = useState({});
  const sigoA = (uid) => seguidos[uid] || ((datos.sigo || []).includes(uid) ? "si" : (datos.pedidos || []).includes(uid) ? "pendiente" : "no");
  const lista = useMemo(() => datos.comidas.filter(publicadaC), [datos.comidas]);
  const paraTi = useMemo(() => {
    const pos = Object.fromEntries((datos.para_ti || []).map((id, i) => [id, i]));
    return [...lista.filter(c => pos[c.id] != null).sort((a, b) => pos[a.id] - pos[b.id]), ...lista.filter(c => pos[c.id] == null).sort(porSubida)];
  }, [lista, datos.para_ti]);
  // (Food 0.16.0) también lo de los grupos que sigues
  const siguiendo = useMemo(() => { const s = new Set(datos.sigo || []), sg = new Set(datos.sigo_grupos || []); return lista.filter(c => s.has(c.usuario_id) || (c.grupo_id && sg.has(c.grupo_id))).sort(porSubida); }, [lista, datos.sigo, datos.sigo_grupos]);
  const pestanas = <div className="rfo-pestanas">
    {[["parati", "Para ti"], ["siguiendo", "Siguiendo"]].map(([id, t]) => <button key={id} type="button" aria-pressed={pestana === id} onClick={() => setPestana(id)} className={"rfo-toque" + (pestana === id ? " on" : "")}>{t}</button>)}
  </div>;
  if (!lista.length) return <>
    {pestanas}
    <Vacio texto="Aún no hay comidas. Haz una foto a lo próximo que comas y puntúala.">
      <Boton tipo="rojo" icono="camara" onClick={() => ir("subir")}>Subir la primera</Boton>
      {!datos.grupos.length && <Boton icono="grupos" onClick={() => ir("grupos")}>Crear un grupo</Boton>}
    </Vacio></>;
  const ver = pestana === "siguiendo" ? siguiendo : paraTi;
  return <>
    {pestanas}
    {pendientes.length > 0 && <button type="button" onClick={() => abrir(pendientes[0])} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 20, background: "rgba(255,77,61,.09)", border: "1px solid rgba(255,77,61,.35)", textAlign: "left", color: "var(--text)" }}>
      <Foto foto={pendientes[0].fotos[0]} peque style={{ width: 46, height: 46, borderRadius: 10, flex: "none" }} />
      <div style={{ flex: 1, minWidth: 0 }}><b style={{ color: ROJO }}>{pendientes.length === 1 ? "Te falta 1 nota" : "Te faltan " + pendientes.length + " notas"}</b>
        <div style={{ fontSize: 13, color: "var(--text-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pendientes[0].plato}{pendientes.length > 1 ? " y " + (pendientes.length - 1) + " más" : ""}</div></div>
      <Ic n="der" color={ROJO} /></button>}
    {!ver.length && <Vacio icono="perfil" texto={(datos.sigo || []).length || (datos.sigo_grupos || []).length ? "La gente que sigues aún no ha subido nada." : "Aún no sigues a nadie. Entra en un perfil y dale a «Seguir»: lo que suba saldrá aquí, por orden."} />}
    {ver.map(c => <SiFalla key={c.id} modo="tarjeta"><TarjetaComida c={c} sigoA={sigoA} onSeguido={(uid, e) => setSeguidos(s => ({ ...s, [uid]: e }))} us={datos.usuarios} grupos={datos.grupos} gruposInfo={datos.grupos_info} yo={yo} esAdmin={esAdmin} onAbrir={() => abrir(c)} onPonerNota={() => abrir(c)} onPerfil={setPerfilDe} onGrupo={onGrupo} /></SiFalla>)}
    {/* (4.80.0) Él: «al final del feed… "Ya lo has visto todo"». */}
    {ver.length > 0 && <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: "26px 10px 34px", textAlign: "center" }}>
      <span style={{ width: 58, height: 58, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", border: "2.5px solid " + ROJO }}><Ic n="check" tam={28} color={ROJO} grueso={2.6} /></span>
      <b style={{ fontSize: 17, fontWeight: 900 }}>Ya lo has visto todo</b>
      <span style={{ fontSize: 13.5, color: "var(--text-3)", lineHeight: 1.45, maxWidth: 300 }}>{pestana === "siguiendo" ? "Has visto todo lo que ha subido la gente que sigues." : "No hay más publicaciones por ahora. Vuelve luego o sube lo próximo que comas."}</span>
      <button type="button" onClick={() => { const m = document.querySelector("[data-scroll-app]"); if (m) m.scrollTo({ top: 0, behavior: "smooth" }); else window.scrollTo({ top: 0, behavior: "smooth" }); }} style={{ fontSize: 13.5, fontWeight: 800, color: ROJO, padding: "6px 10px" }}>Volver arriba</button>
    </div>}
  </>;
}
/** La ruleta: elige al azar entre lo que tiene buena nota (o lo que «repetiríais»), con filtro de casa / fuera.
 *  (4.79.0) Se abre con el dado dorado de Registro, entre el buscador y el orden. */
function Ruleta({ comidas, onCerrar, onAbrir }) {
  const [donde, setDonde] = useState("todo"), [minimo, setMinimo] = useState(8), [sale, setSale] = useState(null), [girando, setGirando] = useState(false);
  const bolsa = comidas.filter(c => !c.a_ciegas && c.nota_media != null && c.nota_media >= minimo && (donde === "todo" || (donde === "casa" ? c.tipo === "casa" : c.tipo !== "casa")) && !c.notas.some(n => n.repetir === "no"));
  const giro = useRef(null);
  useEffect(() => () => clearInterval(giro.current), []);
  const girar = () => {
    if (!bolsa.length) return;
    setGirando(true); let i = 0;
    clearInterval(giro.current);
    giro.current = setInterval(() => { setSale(bolsa[Math.floor(Math.random() * bolsa.length)]); if (++i > 14) { clearInterval(giro.current); setGirando(false); } }, 90);
  };
  return <Ventana titulo="¿Qué comemos hoy?" onCerrar={onCerrar} ancho={460} pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cerrar</Boton><Boton tipo="rojo" icono="dado" disabled={!bolsa.length || girando} onClick={girar} style={{ flex: 2 }}>{sale ? "Otra vez" : "Girar"}</Boton></>}>
    <span style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13.5, color: "var(--text-2)" }}><Ic n="dado" tam={22} color="#FACC15" />La ruleta elige entre lo mejor que habéis probado</span>
    <Seg opciones={[{ id: "todo", nombre: "Todo" }, { id: "casa", nombre: "En casa" }, { id: "fuera", nombre: "Fuera" }]} valor={donde} onCambio={(x) => { setDonde(x); setSale(null); }} />
    <Seg opciones={[{ id: 7, nombre: "7 o más" }, { id: 8, nombre: "8 o más" }, { id: 9, nombre: "Solo TOP" }]} valor={minimo} onCambio={(x) => { setMinimo(x); setSale(null); }} />
    <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{bolsa.length ? "Entran " + bolsa.length + " comidas (sin las de «Nunca más»)." : "Con esto no entra ninguna: baja la nota o cambia el filtro."}</span>
    {sale && <button type="button" onClick={() => !girando && onAbrir(sale)} style={{ position: "relative", borderRadius: 16, overflow: "hidden", border: "1px solid var(--border)", padding: 0, color: "#fff", textAlign: "left" }}>
      <Foto foto={sale.fotos[0]} style={{ width: "100%", aspectRatio: "4 / 3", filter: girando ? "blur(2px)" : "none" }} />
      <div style={{ position: "absolute", top: 10, right: 10 }}><BolaNota nota={sale.nota_media} tam={54} /></div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "30px 12px 10px", background: "linear-gradient(transparent, rgba(0,0,0,.85))" }}>
        <b style={{ fontSize: 18 }}>{sale.plato}</b><div style={{ fontSize: 13, opacity: .9 }}>{sale.sitio ? sale.sitio.nombre : tipoDe(sale.tipo).largo}</div></div>
    </button>}
  </Ventana>;
}

/* ───────────── Registro ───────────── */
const ORDENES = [{ id: "nuevo", nombre: "Lo último" }, { id: "mejor", nombre: "Mejor nota" }, { id: "peor", nombre: "Peor nota" }, { id: "viejo", nombre: "Lo primero" }];
function Registro({ datos, yo, abrir, abrirIdea }) {
  const [ruleta, setRuleta] = useState(false);
  const [f, setF] = useState(() => { try { return JSON.parse(localStorage.getItem("rfo_filtros") || "null") || {}; } catch (e) { return {}; } });
  const poner = (k, v) => setF(x => { const n = { ...x, [k]: v }; try { localStorage.setItem("rfo_filtros", JSON.stringify(n)); } catch (e) {} return n; });
  const tipo = f.tipo || "todo", orden = f.orden || "nuevo";
  const texto = (f.q || "").trim().toLowerCase();
  let lista = datos.comidas.filter(c =>
    (tipo === "todo" || c.tipo === tipo)
    && (!texto || (c.plato + " " + (c.sitio ? c.sitio.nombre + " " + (c.sitio.ciudad || "") : "") + " " + (c.etiquetas || []).join(" ")).toLowerCase().includes(texto)));
  const n = (c) => c.nota_media == null ? -1 : c.nota_media;
  lista = [...lista].sort(orden === "mejor" ? (a, b) => n(b) - n(a) : orden === "peor" ? (a, b) => (a.nota_media == null ? 99 : a.nota_media) - (b.nota_media == null ? 99 : b.nota_media)
    : orden === "viejo" ? (a, b) => (a.fecha + a.creado < b.fecha + b.creado ? -1 : 1) : (a, b) => (a.fecha + a.creado < b.fecha + b.creado ? 1 : -1));
  const conNota = lista.filter(c => c.nota_media != null);
  const media = conNota.length ? conNota.reduce((s, c) => s + c.nota_media, 0) / conNota.length : null;
  const algo = texto || tipo !== "todo";
  return <>
    <div style={{ display: "flex", gap: 8 }}>
      <div style={{ position: "relative", flex: 1 }}><span style={{ position: "absolute", left: 11, top: 13, color: "var(--text-3)" }}><Ic n="buscar" tam={18} /></span>
        <Entrada value={f.q || ""} placeholder="Buscar" aria-label="Buscar plato, sitio o etiqueta" enterKeyHint="search" onChange={e => poner("q", e.target.value)} style={{ paddingLeft: 38 }} /></div>
      {/* (4.79.0) él: «entre busca plato… y el filtro de lo último… un dado… el dado dorado… al pulsarlo salga… qué comemos hoy» */}
      <button type="button" onClick={() => setRuleta(true)} aria-label="¿Qué comemos hoy?" title="¿Qué comemos hoy?" style={{ flex: "none", width: 46, height: 46, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center",
        background: "linear-gradient(145deg, rgba(250,204,21,.22), rgba(250,204,21,.08))", border: "1px solid rgba(250,204,21,.55)", color: "#FACC15", boxShadow: "0 0 18px rgba(250,204,21,.18)" }}><Ic n="dado" tam={24} grueso={2.2} /></button>
      {/* (Food 0.19.1) ahora es el único filtro: con el estilo de la app (con el del sistema salía blanco y sin leerse) */}
      <span style={{ position: "relative", flex: "none", display: "flex" }}>
        <select value={orden} onChange={e => poner("orden", e.target.value)} aria-label="Orden" style={{ ...estiloInput, width: "auto", WebkitAppearance: "none", MozAppearance: "none", appearance: "none", paddingRight: 30, fontWeight: 700 }}>{ORDENES.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select>
        <span style={{ position: "absolute", right: 9, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", color: "var(--text-3)", display: "flex" }}><Ic n="abajo" tam={16} /></span>
      </span>
    </div>
    {/* (Food 0.15.0) con «Súper» son 5: sin iconos, para que quepan los nombres enteros en el móvil */}
    <Seg opciones={[{ id: "todo", nombre: "Todo" }, ...TIPOS.map(t => ({ id: t.id, nombre: t.corto || t.nombre }))]} valor={tipo} onCambio={(x) => poner("tipo", x)} />
    {/* (Food 0.19.1) él: «vamos a quitar… lo de top, me falta mi nota, subidas por mí… los grupos y los usuarios… y los
        hashtags… vamos a dejar lo de todo, casa, bar, calle, súper… los filtros solo se van a poder elegir desde arriba a la
        derecha (lo último, mejor nota, peor nota, lo primero)». Los filtros viejos guardados en rfo_filtros ya no se aplican. */}
    <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--text-2)" }}>
      <span><b style={{ color: "var(--text)" }}>{lista.length}</b> {lista.length === 1 ? "comida" : "comidas"}</span>
      {media != null && <span>· media <b style={{ color: colorNota(media) }}>{fmtNota(media)}</b></span>}
      <span style={{ marginLeft: "auto", display: "flex", gap: 2, padding: 2, borderRadius: 9, background: "var(--card)", border: "1px solid var(--border)" }}>
        {[["fotos", "registro", "Fotos"], ["mapa", "pin", "Mapa"]].map(([id, ic, t]) => <button key={id} type="button" onClick={() => poner("vista", id)} className="rfo-toque" aria-label={t} aria-pressed={(f.vista || "fotos") === id}
          style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 9px", borderRadius: 7, fontSize: 12.5, fontWeight: 800, background: (f.vista || "fotos") === id ? "rgba(255,77,61,.14)" : "transparent", color: (f.vista || "fotos") === id ? ROJO : "var(--text-3)" }}><Ic n={ic} tam={14} />{t}</button>)}
      </span>
      {algo && <button type="button" onClick={() => { setF({ orden, vista: f.vista }); try { localStorage.setItem("rfo_filtros", JSON.stringify({ orden, vista: f.vista })); } catch (e) {} }} style={{ color: ROJO, fontWeight: 700, fontSize: 13 }}>Quitar</button>}
    </div>
    {f.vista === "mapa" ? <MapaComidas comidas={lista} ideas={datos.ideas} onAbrir={abrir} onAbrirIdea={abrirIdea} />
      : !lista.length ? <Vacio texto={datos.comidas.length ? "Nada con estos filtros." : "Aún no hay comidas."} icono="filtro" />
      : <div className="rfo-rejilla">{lista.map(c => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", padding: 0, border: esTop(c.nota_media) ? "2px solid #FACC15" : "none" }}>
          <Foto foto={c.fotos[0]} peque style={{ width: "100%", height: "100%" }} alt={c.plato} />
          <span style={{ position: "absolute", top: 5, right: 5 }}><BolaNota nota={c.nota_media} tam={36} oculta={c.a_ciegas} /></span>
          <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "16px 6px 5px", background: "linear-gradient(transparent, rgba(0,0,0,.8))", color: "#fff", fontSize: 11.5, fontWeight: 800, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</span>
        </button>)}</div>}
    {ruleta && <Ruleta comidas={datos.comidas.filter(publicadaC)} onCerrar={() => setRuleta(false)} onAbrir={(c) => { setRuleta(false); abrir(c); }} />}
  </>;
}

/* ───────────── Grupos ───────────── */
const COLORES_GRUPO = ["#FF4D3D", "#FB923C", "#FACC15", "#4ADE80", "#2DD4BF", "#60A5FA", "#A78BFA", "#F472B6"];
// (9-12) él: «el creador es el administrador, con una corona dorada… los que él haga administradores, corona negra»
const esAdminDe = (g, uid) => !!g && (g.creado_por === uid || (g.admins || []).includes(uid));
export function Corona({ g, uid, tam = 15 }) {
  if (!g || !esAdminDe(g, uid)) return null;
  const oro = g.creado_por === uid;
  return <span title={oro ? "Creador del grupo" : "Administrador"} style={{ display: "inline-flex", flex: "none" }}>
    <svg width={tam} height={tam} viewBox="0 0 24 24"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill={oro ? "#FACC15" : "#18181B"} stroke={oro ? "#B45309" : "#A1A1AA"} strokeWidth="1.6" strokeLinejoin="round" /></svg></span>;
}
const TXT_VISIBLE = { publico: "Público: sus fotos las ve todo el mundo", privado: "Privado: sus fotos solo las ven el grupo y los seguidores que aceptéis" };
const TXT_ACCESO = { abierto: "Abierto: entra quien quiera", solicitud: "Con solicitud: se pide entrar y se acepta; los de dentro invitan", invitacion: "Solo por invitación: nadie puede pedir entrar" };
const PERMISOS = [
  { id: "publicar", nombre: "Quién publica", opc: [["todos", "Todos"], ["aprobacion", "Con aprobación"], ["admins", "Solo admins"]], ayuda: { todos: "Lo que sube cualquiera sale al momento.", aprobacion: "Lo que suben los que no son admins espera a que un admin lo apruebe.", admins: "Solo los administradores pueden subir fotos al grupo." } },
  { id: "invitar", nombre: "Quién invita", opc: [["todos", "Todos"], ["admins", "Solo admins"]] },
  { id: "aceptar", nombre: "Quién acepta solicitudes", opc: [["admins", "Solo admins"], ["todos", "Todos"]] },
  { id: "ideas", nombre: "Quién apunta ideas", opc: [["todos", "Todos"], ["admins", "Solo admins"]] },
  { id: "editar", nombre: "Quién cambia nombre, icono y color", opc: [["admins", "Solo admins"], ["todos", "Todos"]] },
];
const permisosDe = (g) => ({ publicar: "todos", invitar: "todos", aceptar: "admins", ideas: "todos", editar: "admins", ...((g && g.permisos) || {}) });
const puedeEn = (g, uid, p, esAdminApp) => esAdminApp || esAdminDe(g, uid) || permisosDe(g)[p] === "todos";

function Grupos({ datos, yo, abrir, recargar, setPerfilDe, abrirIdea, nuevaIdea, grupoIr, onGrupoIr, esAdmin, onAbrirAvisos, onVerGrupo }) {
  const [nuevo, setNuevo] = useState(false), [abierto, setAbierto] = useState(null);
  const pr = porResponderDe(datos, yo.id, datos.grupos), porInvitacion = pr.invitaciones.length + pr.quieren.length;   // (9-12) se responden en la campana
  // (9-12) desde un aviso: abrir ese grupo (si ya estás dentro)
  useEffect(() => { if (grupoIr && datos.grupos.some(x => x.id === grupoIr)) { setAbierto(grupoIr); onGrupoIr(); } }, [grupoIr, datos.grupos]);
  const g = abierto && datos.grupos.find(x => x.id === abierto);
  return <>
    {porInvitacion > 0 && <button type="button" onClick={onAbrirAvisos} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", color: "var(--text)", textAlign: "left" }}>
      <Ic n="invitar" tam={20} color={ROJO} /><span style={{ flex: 1, fontSize: 13.5 }}>{porInvitacion === 1 ? "Tienes 1 invitación o solicitud por responder" : "Tienes " + porInvitacion + " invitaciones o solicitudes por responder"}</span><Ic n="der" /></button>}
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}><b style={{ fontSize: 20, flex: 1 }}>Tus grupos</b><Boton tipo="rojo" peque icono="mas" onClick={() => setNuevo(true)}>Nuevo grupo</Boton></div>
    <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>En un grupo, quien sube algo elige quién lo puntúa (solo él, los que elija o todo el grupo) y sale la media. Los grupos también se pueden seguir (los privados, si os lo aceptan).</span>
    {!datos.grupos.length && <Vacio icono="grupos" texto="Aún no estás en ningún grupo."><Boton tipo="rojo" icono="mas" onClick={() => setNuevo(true)}>Crear el primero</Boton></Vacio>}
    {datos.grupos.map(gr => { const cs = datos.comidas.filter(c => c.grupo_id === gr.id && c.aprobada !== false && !c.archivada), con = cs.filter(c => c.nota_media != null), m = con.length ? con.reduce((s, c) => s + c.nota_media, 0) / con.length : null, falta = cs.filter(c => c.me_toca && !c.mia).length;
      const piden = esAdminDe(gr, yo.id) || permisosDe(gr).aceptar === "todos" ? (datos.solicitudes || []).filter(s => s.grupo_id === gr.id && s.tipo === "solicitud").length : 0;
      const espera = esAdminDe(gr, yo.id) ? datos.comidas.filter(c => c.grupo_id === gr.id && c.aprobada === false).length : 0;
      return <button key={gr.id} type="button" onClick={() => setAbierto(gr.id)} style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, borderRadius: 16, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
        <IconoGrupo g={gr} usuarios={datos.usuarios} tam={52} />
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
          <b style={{ fontSize: 16, display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{gr.nombre}</span><Ic n={gr.visible === "publico" ? "mundo" : "candado"} tam={13} color="var(--text-3)" /><Corona g={gr} uid={yo.id} /></b>
          <div style={{ display: "flex", alignItems: "center" }}>{gr.miembros.slice(0, 6).map((id, i) => <Avatar key={id} u={datos.usuarios[id]} tam={24} style={{ marginLeft: i ? -7 : 0, border: "2px solid var(--card)" }} />)}
            <span style={{ fontSize: 12.5, color: "var(--text-3)", marginLeft: 8 }}>{cs.length} {cs.length === 1 ? "comida" : "comidas"}{falta ? " · te faltan " + falta : ""}</span></div>
          <span style={{ fontSize: 12, color: "var(--text-3)" }}>{cuantos(gr.miembros.length, (datos.seguidores_grupos || {})[gr.id] || 0)}</span>
          {(piden > 0 || espera > 0) && <span style={{ fontSize: 12.5, fontWeight: 800, color: ROJO }}>{[piden ? (piden === 1 ? "1 quiere entrar" : piden + " quieren entrar") : "", espera ? (espera === 1 ? "1 foto por aprobar" : espera + " fotos por aprobar") : ""].filter(Boolean).join(" · ")}</span>}
        </div>
        {m != null && <BolaNota nota={m} tam={46} sombra={false} />}
        <Ic n="der" color="var(--text-3)" />
      </button>; })}
    <DescubrirGrupos onCambio={recargar} onVer={onVerGrupo} />
    {nuevo && <EditarGrupo onCerrar={() => setNuevo(false)} onHecho={() => { setNuevo(false); recargar(); }} yo={yo} usuarios={datos.usuarios} />}
    {g && <FichaGrupo g={g} datos={datos} yo={yo} esAdmin={esAdmin} abrir={(c) => { setAbierto(null); abrir(c); }} onCerrar={() => setAbierto(null)} recargar={recargar} onPerfil={(id) => { setAbierto(null); setPerfilDe(id); }}
      abrirIdea={(i) => { setAbierto(null); abrirIdea(i); }} nuevaIdea={() => { setAbierto(null); nuevaIdea(g.id); }} />}
  </>;
}
function BuscarGente({ excluir, onElegir, boton = "Invitar" }) {
  const [q, setQ] = useState(""), [gente, setGente] = useState(null), [error, setError] = useState("");
  useEffect(() => { let vale = true; const t = setTimeout(() => api("gente", { q }).then(r => { if (vale) { setGente(r.gente); setError(""); } }).catch(e => vale && setError(e.message)), q ? 350 : 0); return () => { vale = false; clearTimeout(t); }; }, [q]);
  const lista = (gente || []).filter(p => !excluir.includes(p.id));
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <Entrada value={q} placeholder="Buscar por nombre o @usuario" autoCapitalize="none" onChange={e => setQ(e.target.value)} />
    {lista.slice(0, 8).map(p => <button key={p.id} type="button" onClick={() => onElegir(p)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", minHeight: 48, borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
      <Avatar u={p} tam={32} /><Nombre u={p} tam={14} conUsuario /><span style={{ marginLeft: "auto", color: ROJO, fontWeight: 800, fontSize: 13 }}>{boton}</span></button>)}
    {!lista.length && <span style={{ fontSize: 12.5, color: error ? "#F87171" : "var(--text-3)" }}>{error ? error : !gente ? "Buscando…" : q ? "Nadie con ese nombre." : "No hay más gente aprobada todavía."}</span>}
  </div>;
}
function EditarGrupo({ g, onCerrar, onHecho, yo, esAdmin, usuarios }) {
  const [nombre, setNombre] = useState(g ? g.nombre : ""), [color, setColor] = useState((g && g.color) || COLORES_GRUPO[0]), [miembros, setMiembros] = useState([]);
  const [icono, setIcono] = useState((g && g.icono) || null);
  const [visible, setVisible] = useState((g && g.visible) || "privado"), [acceso, setAcceso] = useState((g && g.acceso) || "solicitud"), [permisos, setPermisos] = useState(permisosDe(g));
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [parte, setParte] = useState("grupo");
  const soyAdmin = !g || esAdminDe(g, yo.id) || esAdmin, puedoEditar = !g || puedeEn(g, yo.id, "editar", esAdmin);
  const guardar = async () => {
    setOcupado(true); setError("");
    const info = puedoEditar ? { nombre, color, icono } : {}, reglas = soyAdmin ? { visible, acceso, permisos } : {};
    try { if (g) await api("grupo_editar", { id: g.id, ...info, ...reglas }); else await api("grupo_crear", { ...info, ...reglas, miembros: miembros.map(m => m.id) }); onHecho(); }
    catch (e) { setError(e.message); setOcupado(false); }
  };
  return <Ventana titulo={g ? "Ajustes del grupo" : "Nuevo grupo"} onCerrar={onCerrar} ancho={500}
    pie={<Pie error={error}><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={ocupado || !nombre.trim()} onClick={guardar} style={{ flex: 2 }}>{ocupado ? "Guardando…" : g ? "Guardar" : "Crear grupo"}</Boton></Pie>}>
    {soyAdmin && <Seg opciones={[{ id: "grupo", nombre: "Grupo", icono: "grupos" }, { id: "permisos", nombre: "Acceso y permisos", icono: "candado" }]} valor={parte} onCambio={setParte} />}
    {parte === "grupo" || !soyAdmin ? <>
      {puedoEditar ? <>
        <Campo etiqueta="Nombre"><Entrada value={nombre} maxLength={40} placeholder="Manu y Claudia" onChange={e => setNombre(e.target.value)} /></Campo>
        <Campo etiqueta="Icono"><EditorIcono valor={icono} onCambio={setIcono} g={{ ...(g || { id: "nuevo", miembros: [yo.id, ...miembros.map(m => m.id)] }) }} usuarios={{ ...(usuarios || {}), [yo.id]: yo, ...Object.fromEntries(miembros.map(m => [m.id, m])) }} /></Campo>
        <Campo etiqueta="Color"><div style={{ display: "flex", gap: 6, justifyContent: "space-between" }}>{COLORES_GRUPO.map(c => <button key={c} type="button" aria-label={"Color " + (COLORES_GRUPO.indexOf(c) + 1)} aria-pressed={color === c} onClick={() => setColor(c)} style={{ width: 34, height: 34, flex: "none", borderRadius: "50%", background: c, border: color === c ? "3px solid #fff" : "2px solid transparent" }} />)}</div></Campo>
      </> : <span style={{ fontSize: 13, color: "var(--text-3)" }}>En este grupo, el nombre, el icono y el color los cambian los administradores.</span>}
      {!g && <Campo etiqueta="¿A quién invitas?">
        {miembros.map(m => <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 10 }}><Avatar u={m} tam={30} /><Nombre u={m} tam={14} /><button type="button" aria-label={"Quitar a " + (m.nombre || "@" + m.usuario)} onClick={() => setMiembros(x => x.filter(y => y.id !== m.id))} style={{ marginLeft: "auto", color: "var(--text-3)", padding: 6 }}><Ic n="x" tam={16} /></button></div>)}
        <BuscarGente excluir={[yo.id, ...miembros.map(m => m.id)]} onElegir={(p) => setMiembros(x => [...x, p])} />
        <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Les llega una invitación y entran cuando la aceptan.</span>
      </Campo>}
    </> : <>
      <Campo etiqueta="¿Quién ve sus fotos?">
        <Seg opciones={[{ id: "privado", nombre: "Privado", icono: "candado" }, { id: "publico", nombre: "Público", icono: "mundo" }]} valor={visible} onCambio={setVisible} />
        <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>{TXT_VISIBLE[visible]}.</span>
      </Campo>
      <Campo etiqueta="¿Cómo se entra?">
        <Seg envolver opciones={[{ id: "abierto", nombre: "Abierto" }, { id: "solicitud", nombre: "Con solicitud" }, { id: "invitacion", nombre: "Solo invitación" }]} valor={acceso} onCambio={setAcceso} />
        <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>{TXT_ACCESO[acceso]}.</span>
      </Campo>
      {PERMISOS.map(p => <Campo key={p.id} etiqueta={p.nombre}>
        <Seg envolver opciones={p.opc.map(([id, nombre]) => ({ id, nombre }))} valor={permisos[p.id]} onCambio={(v) => setPermisos(x => ({ ...x, [p.id]: v }))} />
        {p.ayuda && <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>{p.ayuda[permisos[p.id]]}</span>}
      </Campo>)}
      <span style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.45 }}>Los administradores (corona) pueden hacer de todo. El creador lleva la corona dorada y a él no se le puede echar ni quitar.</span>
    </>}
  </Ventana>;
}
function FichaGrupo({ g, datos, yo, abrir, onCerrar, recargar, onPerfil, abrirIdea, nuevaIdea, esAdmin }) {
  const [editar, setEditar] = useState(false), [meter, setMeter] = useState(false), [error, setError] = useState(""), [salir, setSalir] = useState(false), [aviso, setAviso] = useState(""), [menuDe, setMenuDe] = useState(null);
  const soyAdmin = esAdminDe(g, yo.id) || esAdmin, perm = permisosDe(g);
  const sols = (datos.solicitudes || []).filter(s => s.grupo_id === g.id), piden = puedeEn(g, yo.id, "aceptar", esAdmin) ? sols.filter(s => s.tipo === "solicitud") : [], invitados = sols.filter(s => s.tipo === "invitacion");
  const responder = async (s, si) => { setError(""); try { await api("solicitud_responder", { sid: s.id, si }); recargar(); } catch (e) { setError(e.message); } };
  const cs = datos.comidas.filter(c => c.grupo_id === g.id && c.aprobada !== false && !c.archivada);
  const porAprobar = soyAdmin ? datos.comidas.filter(c => c.grupo_id === g.id && c.aprobada === false) : [];
  const con = cs.filter(c => c.nota_media != null), m = con.length ? con.reduce((s, c) => s + c.nota_media, 0) / con.length : null;
  const top = [...con].sort((a, b) => b.nota_media - a.nota_media).slice(0, 3);
  const falta = cs.filter(c => c.me_toca && !c.mia);
  const accion = async (a, d) => { setError(""); setMenuDe(null); try { await api(a, { id: g.id, ...d }); recargar(); return true; } catch (e) { setError(e.message); return false; } };
  const aprobar = async (c, si) => { setError(""); try { await api("grupo_aprobar", { id: c.id, si }); recargar(); } catch (e) { setError(e.message); } };
  const [todos, setTodos] = useState(false), [verIdeas, setVerIdeas] = useState(false);
  const ordenados = [...g.miembros].sort((a, b) => (a === g.creado_por ? -1 : b === g.creado_por ? 1 : 0) || ((g.admins || []).includes(b) - (g.admins || []).includes(a)));
  return <Ventana titulo={g.nombre} onCerrar={onCerrar} ancho={600}>
    <div style={{ display: "flex", alignItems: "center", gap: 16, justifyContent: "center" }}>
      <IconoGrupo g={g} usuarios={datos.usuarios} tam={84} />
      <NotaGrande nota={m} tam={100} sub={con.length ? "Media de " + con.length + (con.length === 1 ? " comida" : " comidas") : "Aún sin notas"} />
    </div>
    <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.5, textAlign: "center" }}><span style={{ display: "inline-block", verticalAlign: "-2px", marginRight: 6 }}><Ic n={g.visible === "publico" ? "mundo" : "candado"} tam={13} /></span>{TXT_VISIBLE[g.visible || "privado"]} · {TXT_ACCESO[g.acceso || "solicitud"].split(":")[0]}</span>
    <Cifras miembros={g.miembros.length} seguidores={(datos.seguidores_grupos || {})[g.id] || 0} />
    {/* (Food 0.18.3) él: «los miembros de un grupo también deben poder seguir a ese grupo… yo quiero poder seguirlo». Sus fotos salen en «Siguiendo». */}
    <SeguirMiGrupo g={g} sigo={(datos.sigo_grupos || []).includes(g.id)} onCambio={recargar} />
    {porAprobar.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 14, background: "rgba(250,204,21,.07)", border: "1px solid rgba(250,204,21,.35)" }}>
      <b style={{ fontSize: 14 }}>Por aprobar ({porAprobar.length})</b>
      {porAprobar.map(c => <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button type="button" onClick={() => abrir(c)} style={{ padding: 0, flex: "none" }}><Foto foto={c.fotos[0]} peque style={{ width: 48, height: 48, borderRadius: 9 }} /></button>
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 800, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</div><div style={{ fontSize: 12, color: "var(--text-3)" }}>de {(datos.usuarios[c.usuario_id] || {}).nombre || "alguien"}</div></div>
        <Boton peque tipo="rojo" onClick={() => aprobar(c, true)}>Publicar</Boton><Boton peque tipo="nada" onClick={() => aprobar(c, false)}>No</Boton></div>)}
    </div>}
    {falta.length > 0 && <Boton tipo="rojo" onClick={() => abrir(falta[0])}>{falta.length === 1 ? "Te falta 1 nota" : "Te faltan " + falta.length + " notas"}</Boton>}
    {top.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}><b style={{ fontSize: 14 }}>Vuestro top</b>
      {top.map((c, i) => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ display: "flex", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
        <b style={{ width: 18, color: i === 0 ? "#FACC15" : "var(--text-3)" }}>{i + 1}</b><Foto foto={c.fotos[0]} peque style={{ width: 44, height: 44, borderRadius: 8, flex: "none" }} />
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</div><div style={{ fontSize: 12, color: "var(--text-3)" }}>{c.sitio ? c.sitio.nombre : tipoDe(c.tipo).largo}</div></div>
        <BolaNota nota={c.nota_media} tam={38} sombra={false} /></button>)}</div>}
    <Compatibilidad g={g} cs={cs} usuarios={datos.usuarios} abrir={abrir} />
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center" }}><b style={{ fontSize: 14, flex: 1 }}>Gente ({g.miembros.length})</b>
        {puedeEn(g, yo.id, "invitar", esAdmin) && <Boton peque icono="invitar" onClick={() => setMeter(!meter)}>Invitar</Boton>}</div>
      {meter && <BuscarGente excluir={[...g.miembros, ...invitados.map(s => s.usuario_id)]} onElegir={async (p) => { setMeter(false); setAviso(""); if (await accion("grupo_invitar", { usuario_id: p.id })) setAviso("Invitación enviada a " + (p.nombre || "@" + p.usuario) + ". Entrará cuando la acepte."); }} />}
      {aviso && <span style={{ fontSize: 12.5, color: "#4ADE80" }}>{aviso}</span>}
      {error && <span role="alert" style={{ fontSize: 12.5, color: "#F87171" }}>{error}</span>}
      {piden.map(s => <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, background: "rgba(255,77,61,.08)", border: "1px solid rgba(255,77,61,.35)" }}>
        <Avatar u={datos.usuarios[s.usuario_id]} tam={34} onClick={() => onPerfil(s.usuario_id)} /><div style={{ minWidth: 0, flex: 1 }}><Nombre u={datos.usuarios[s.usuario_id]} tam={14} /><div style={{ fontSize: 12, color: "var(--text-3)" }}>Quiere entrar</div></div>
        <Boton peque tipo="rojo" onClick={() => responder(s, true)}>Aceptar</Boton><Boton peque tipo="nada" onClick={() => responder(s, false)}>No</Boton></div>)}
      {(todos || ordenados.length <= 4 ? ordenados : ordenados.slice(0, 3)).map(id => { const u = datos.usuarios[id], esCreador = id === g.creado_por, esAd = esAdminDe(g, id);
        return <div key={id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Avatar u={u} tam={34} onClick={() => onPerfil(id)} />
            <div style={{ minWidth: 0, flex: 1, display: "flex", alignItems: "center", gap: 6 }}><Nombre u={u} tam={14} conUsuario /><Corona g={g} uid={id} tam={16} /></div>
            {esCreador ? <span style={{ fontSize: 11.5, color: "#FACC15", fontWeight: 700 }}>Creador</span> : esAd ? <span style={{ fontSize: 11.5, color: "var(--text-3)", fontWeight: 700 }}>Admin</span> : null}
            {soyAdmin && id !== yo.id && (!esCreador || esAdmin) && <button type="button" aria-label="Opciones" onClick={() => setMenuDe(menuDe === id ? null : id)} style={{ minWidth: 44, minHeight: 40, fontWeight: 900, color: "var(--text-2)" }}>···</button>}
          </div>
          {menuDe === id && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingLeft: 44 }}>
            <Boton peque icono="corona" onClick={() => accion("grupo_rol", { usuario_id: id, admin: !esAd })}>{esAd ? "Quitar admin" : "Hacer admin"}</Boton>
            <Boton peque tipo="peligro" onClick={() => accion("grupo_sacar", { usuario_id: id })}>Sacar del grupo</Boton></div>}
        </div>; })}
      {!todos && ordenados.length > 4 && <button type="button" onClick={() => setTodos(true)} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, padding: 0, color: "var(--text-2)", fontSize: 13.5, fontWeight: 700, textAlign: "left" }}>
        <span style={{ display: "flex" }}>{ordenados.slice(3, 7).map((id, i) => <span key={id} style={{ marginLeft: i ? -12 : 0, display: "flex" }}><Avatar u={datos.usuarios[id]} tam={30} /></span>)}</span>
        <span style={{ flex: 1 }}>Ver a los {ordenados.length}</span><Ic n="der" tam={18} color="var(--text-3)" /></button>}
      {invitados.map(s => <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, opacity: .75 }}>
        <Avatar u={datos.usuarios[s.usuario_id]} tam={34} onClick={() => onPerfil(s.usuario_id)} /><div style={{ minWidth: 0, flex: 1 }}><Nombre u={datos.usuarios[s.usuario_id]} tam={14} /><div style={{ fontSize: 12, color: "var(--text-3)" }}>Invitación enviada</div></div>
        {(s.de_id === yo.id || soyAdmin) && <Boton peque tipo="nada" onClick={() => responder(s, false)}>Cancelar</Boton>}</div>)}
    </div>
    <BotonIdeas ideas={(datos.ideas || []).filter(i => i.grupo_id === g.id)} titulo="Ideas del grupo" vacio="Lo que queréis cocinar o probar" onAbrir={() => setVerIdeas(true)} />
    {verIdeas && <Ventana titulo="Ideas del grupo" onCerrar={() => setVerIdeas(false)} ancho={620}>
    <Ideas ideas={(datos.ideas || []).filter(i => i.grupo_id === g.id)} usuarios={datos.usuarios} titulo="Lo que queréis hacer" onNueva={puedeEn(g, yo.id, "ideas", esAdmin) ? nuevaIdea : null} onAbrir={abrirIdea}
      vacio="Apuntad aquí lo que queréis cocinar o probar: una captura, un reel de Instagram, un sitio… y cuando lo hagáis, le dais a «Cocinar idea»." /></Ventana>}
    {cs.length > 0 && <div className="rfo-rejilla">{cs.map(c => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", padding: 0 }}>
      <Foto foto={c.fotos[0]} peque style={{ width: "100%", height: "100%" }} /><span style={{ position: "absolute", top: 4, right: 4 }}><BolaNota nota={c.nota_media} tam={32} oculta={c.a_ciegas} /></span></button>)}</div>}
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <Boton peque icono="ajustes" onClick={() => setEditar(true)}>{soyAdmin ? "Ajustes del grupo" : "Nombre e icono"}</Boton>
      {salir ? <><Boton peque tipo="peligro" onClick={async () => { if (await accion("grupo_sacar", { usuario_id: yo.id })) onCerrar(); }}>Sí, salir</Boton><Boton peque onClick={() => setSalir(false)}>No</Boton></>
        : <Boton peque tipo="peligro" icono="salir" onClick={() => setSalir(true)}>Salir del grupo</Boton>}
      {esAdmin && <BorrarGrupoAdmin g={g} onHecho={() => { onCerrar(); recargar(); }} />}
    </div>
    {salir && g.creado_por === yo.id && g.miembros.length > 1 && <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Eres el creador: si sales, la corona dorada pasa al administrador más antiguo (o al miembro más antiguo).</span>}
    {editar && <EditarGrupo g={g} yo={yo} esAdmin={esAdmin} usuarios={datos.usuarios} onCerrar={() => setEditar(false)} onHecho={() => { setEditar(false); recargar(); }} />}
  </Ventana>;
}
/** (Food 0.16.0) «12 miembros · 340 seguidores» (él: «el número de personas que tiene, para que vean lo grandes que son»).
 *  Los privados no tienen seguidores (seguidores = null). */
function SeguirMiGrupo({ g, sigo, onCambio }) {
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const cambiar = async () => { setOcupado(true); setError(""); try { await api("grupo_seguir", { id: g.id, si: !sigo }); await onCambio(); } catch (e) { setError(e.message); } setOcupado(false); };
  return <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
    <Boton peque icono={sigo ? "check" : "mas"} disabled={ocupado} onClick={cambiar}>{sigo ? "Siguiendo" : "Seguir el grupo"}</Boton>
    {!sigo && <span style={{ fontSize: 12, color: "var(--text-3)", textAlign: "center" }}>Si lo sigues, sus fotos también te salen en «Siguiendo».</span>}
    {error && <span style={{ fontSize: 12.5, color: "#F87171" }}>{error}</span>}
  </div>;
}
function Cifras({ miembros, seguidores, media }) {
  const caja = (n, t) => <span style={{ display: "flex", flexDirection: "column", alignItems: "center", minWidth: 70 }}><b style={{ fontSize: 18, fontVariantNumeric: "tabular-nums" }}>{n}</b><span style={{ fontSize: 12, color: "var(--text-3)" }}>{t}</span></span>;
  return <div style={{ display: "flex", justifyContent: "center", gap: 18 }}>{caja(miembros, miembros === 1 ? "miembro" : "miembros")}{seguidores != null && caja(seguidores, seguidores === 1 ? "seguidor" : "seguidores")}{media !== undefined && caja(media == null ? "–" : String(media).replace(".", ","), "media")}</div>;
}
/** (9-12) Un grupo en el que no estoy (desde la cabecera de una foto): su icono, su gente y entrar o pedirlo. */
/** (4.79.0) Modo admin: borrar un grupo. Lo que tenía vuelve a quien lo subió, archivado. */
function BorrarGrupoAdmin({ g, onHecho }) {
  const [error, setError] = useState("");
  const borrar = async () => {
    if (!window.confirm("¿Borrar el grupo «" + g.nombre + "»? Se va para todos. Lo que se subió en él vuelve a quien lo subió, archivado.")) return;
    try { await api("grupo_borrar", { id: g.id }); onHecho(); } catch (e) { setError(e.message); }
  };
  return <><Boton peque tipo="peligro" icono="escudo" onClick={borrar}>Borrar el grupo (admin)</Boton>{error && <span style={{ fontSize: 12.5, color: "#F87171" }}>{error}</span>}</>;
}
function GrupoAjeno({ id, datos, onCerrar, abrir, onPerfil, onDentro, esAdmin, yo, onCambio }) {
  const [r, setR] = useState(null), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const cargar = () => api("grupo_info", { id }).then(setR).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, [id]);
  const g = r && r.grupo;
  const pedir = async () => { setOcupado(true); setError(""); try { const x = await api("grupo_pedir", { id }); if (x.dentro) onDentro(); else cargar(); } catch (e) { setError(e.message); } setOcupado(false); };
  const cancelar = async () => { setOcupado(true); try { await api("solicitud_responder", { sid: g.sid, si: false }); cargar(); } catch (e) { setError(e.message); } setOcupado(false); };
  // (Food 0.16.0) seguir: sus fotos salen en «Siguiendo». (0.18.0) En uno privado es una solicitud que acepta el grupo.
  const seguir = async () => { setOcupado(true); setError(""); try { const x = await api("grupo_seguir", { id, si: !(g.sigo || g.seguir_pedido) }); if (x.sigo && g.cerrado) cargar(); else setR(v => ({ ...v, grupo: { ...v.grupo, sigo: x.sigo, seguir_pedido: !!x.pedido, seguidores: x.seguidores } })); onCambio && onCambio(); } catch (e) { setError(e.message); } setOcupado(false); };
  const fotos = g && g.cerrado ? [] : datos.comidas.filter(c => c.grupo_id === id && c.aprobada !== false && !c.archivada);
  const txtSeguir = g ? (g.sigo ? "Siguiendo" : g.seguir_pedido ? "Pedido · Cancelar" : g.visible === "publico" ? "Seguir" : "Pedir seguir") : "";
  return <Ventana titulo={g ? g.nombre : "Grupo"} onCerrar={onCerrar} ancho={520}>
    {!g ? <span style={{ color: "var(--text-3)" }}>{error || "Cargando…"}</span> : <>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center" }}>
        <IconoGrupo g={g} usuarios={r.usuarios} tam={84} />
        <b style={{ fontSize: 19 }}>{g.nombre}</b>
        <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{TXT_VISIBLE[g.visible || "privado"]}</span>
        <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{TXT_ACCESO[g.acceso || "solicitud"]}</span>
        <Cifras miembros={g.n_miembros != null ? g.n_miembros : g.miembros.length} seguidores={g.seguidores || 0} media={g.media} />
      </div>
      {/* (Food 0.18.0) Él: «si es privado… sale que es privado, la media y la foto de perfil del grupo… los miembros que hay
          y los seguidores… y no se muestra nada más». Para verlo hay que seguirlo (y que lo acepten) o estar dentro. */}
      {g.cerrado && <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "16px 12px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", textAlign: "center" }}>
        <Ic n="candado" tam={26} color="var(--text-2)" />
        <b style={{ fontSize: 15 }}>Este grupo es privado</b>
        <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>{g.seguir_pedido ? "Has pedido seguirlo. Cuando te acepten, verás sus fotos." : "Pide seguirlo para ver sus fotos y quién está dentro."}</span>
      </div>}
      {!g.cerrado && <div style={{ display: "flex", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
        {g.miembros.slice(0, 24).map(uid => <button key={uid} type="button" onClick={() => onPerfil(uid)} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: 0, width: 62, color: "var(--text-2)" }}>
          <span style={{ position: "relative" }}><Avatar u={r.usuarios[uid]} tam={44} />{esAdminDe(g, uid) && <span style={{ position: "absolute", top: -6, right: -4 }}><Corona g={g} uid={uid} tam={16} /></span>}</span>
          <span style={{ fontSize: 11, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 62 }}>{(r.usuarios[uid] || {}).nombre || "·"}</span></button>)}
      </div>}
      {/* (Food 0.16.0) él: «dos opciones para unirte a un grupo, que es seguir y unirte». Seguir: ver sus fotos en
          «Siguiendo» (solo los públicos). Unirte: subir, puntuar y comentar (abierto: directo; con solicitud: se pide). */}
      <div style={{ display: "flex", gap: 8 }}>
        {!g.dentro && <Boton icono={g.sigo ? "check" : g.seguir_pedido ? "reloj" : "mas"} disabled={ocupado} onClick={seguir} style={{ flex: 1 }}>{txtSeguir}</Boton>}
        {g.dentro ? <Boton tipo="rojo" onClick={onDentro} style={{ flex: 1 }}>Ya estás dentro</Boton>
          : g.invitado ? <Boton tipo="rojo" disabled={ocupado} onClick={pedir} style={{ flex: 1 }}>Aceptar la invitación</Boton>
          : g.pedida ? <Boton disabled={ocupado} onClick={cancelar} style={{ flex: 1 }}>Pedida · Cancelar</Boton>
          : g.acceso === "abierto" ? <Boton tipo="rojo" disabled={ocupado} onClick={pedir} style={{ flex: 1 }}>Unirme</Boton>
          : g.acceso === "solicitud" ? <Boton tipo="rojo" disabled={ocupado} onClick={pedir} style={{ flex: 1 }}>Pedir unirme</Boton>
          : <span style={{ flex: 1, fontSize: 13, color: "var(--text-3)", textAlign: "center", alignSelf: "center" }}>Solo por invitación</span>}
      </div>
      {!g.dentro && <span style={{ fontSize: 12, color: "var(--text-3)", textAlign: "center", lineHeight: 1.45 }}>{g.visible === "publico" ? "Si lo sigues, sus fotos te salen en «Siguiendo»." : "Seguirlo es pedir ver sus fotos; lo aceptan los del grupo."} Para subir fotos y puntuar, únete.</span>}
      {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
      {/* (4.79.0) modo admin: sacar a cualquiera (también al creador) y borrar el grupo, aunque no estés dentro */}
      {esAdmin && <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 14, border: "1px solid rgba(255,77,61,.35)", background: "rgba(255,77,61,.05)" }}>
        <b style={{ fontSize: 13, color: ROJO, display: "flex", alignItems: "center", gap: 6 }}><Ic n="escudo" tam={15} />Modo admin</b>
        {g.miembros.map(uid => <div key={uid} style={{ display: "flex", alignItems: "center", gap: 10 }}><Avatar u={r.usuarios[uid]} tam={30} /><span style={{ flex: 1, minWidth: 0 }}><Nombre u={r.usuarios[uid]} tam={13.5} /></span>
          {uid !== (yo && yo.id) && <Boton peque tipo="peligro" onClick={async () => { if (!window.confirm("¿Sacar a esta persona del grupo?")) return; try { await api("grupo_sacar", { id, usuario_id: uid }); cargar(); onCambio && onCambio(); } catch (e) { setError(e.message); } }}>Sacar</Boton>}</div>)}
        <BorrarGrupoAdmin g={g} onHecho={() => { onCambio && onCambio(); onCerrar(); }} />
      </div>}
      {fotos.length > 0 && <div className="rfo-rejilla">{fotos.map(c => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", padding: 0 }}>
        <Foto foto={c.fotos[0]} peque style={{ width: "100%", height: "100%" }} /><span style={{ position: "absolute", top: 4, right: 4 }}><BolaNota nota={c.nota_media} tam={32} /></span></button>)}</div>}
    </>}
  </Ventana>;
}

/** (8-12, fase 4) ¿Cuánto coincidís? Con las comidas del grupo que han puntuado los dos: el acuerdo (100 % = misma nota;
 *  cada punto de diferencia de media resta un 10 %), quién pone más nota y la comida que más os separó. */
function Compatibilidad({ g, cs, usuarios, abrir }) {
  const pares = [];
  const ms = g.miembros;
  for (let a = 0; a < ms.length; a++) for (let b = a + 1; b < ms.length; b++) {
    const comunes = cs.map(c => { const na = c.notas.find(n => n.usuario_id === ms[a]), nb = c.notas.find(n => n.usuario_id === ms[b]); return na && nb ? { c, a: Number(na.nota), b: Number(nb.nota) } : null; }).filter(Boolean);
    if (!comunes.length) continue;
    const dif = comunes.reduce((s, x) => s + Math.abs(x.a - x.b), 0) / comunes.length;
    const ma = comunes.reduce((s, x) => s + x.a, 0) / comunes.length, mb = comunes.reduce((s, x) => s + x.b, 0) / comunes.length;
    const peor = [...comunes].sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b))[0];
    pares.push({ ua: usuarios[ms[a]], ub: usuarios[ms[b]], n: comunes.length, acuerdo: Math.max(0, Math.round(100 - dif * 10)), ma, mb, peor });
  }
  if (!pares.length) return null;
  const nombre = (u) => (u && (u.nombre || u.usuario)) || "alguien";
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <b style={{ fontSize: 14 }}>¿Cuánto coincidís?</b>
    {pares.slice(0, 6).map((p, k) => { const col = p.acuerdo >= 85 ? "#4ADE80" : p.acuerdo >= 70 ? "#FB923C" : "#F87171";
      const masAlta = Math.abs(p.ma - p.mb) < 0.25 ? null : p.ma > p.mb ? p.ua : p.ub;
      return <div key={k} style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ display: "flex" }}><Avatar u={p.ua} tam={30} /><Avatar u={p.ub} tam={30} style={{ marginLeft: -8, border: "2px solid var(--card)" }} /></span>
          <div style={{ flex: 1, minWidth: 0, fontSize: 13.5 }}><b>{nombre(p.ua)} y {nombre(p.ub)}</b><div style={{ fontSize: 12, color: "var(--text-3)" }}>En {p.n} {p.n === 1 ? "comida" : "comidas"}</div></div>
          <b style={{ fontSize: 22, fontWeight: 900, color: col, fontVariantNumeric: "tabular-nums" }}>{p.acuerdo} %</b>
        </div>
        <div style={{ height: 6, borderRadius: 3, background: "var(--border)", overflow: "hidden" }}><div style={{ width: p.acuerdo + "%", height: "100%", background: col }} /></div>
        <span style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.45 }}>
          {masAlta ? <>{nombre(masAlta)} pone más nota ({fmtNota(Math.max(p.ma, p.mb))} contra {fmtNota(Math.min(p.ma, p.mb))}).</> : <>Ponéis casi la misma nota de media ({fmtNota(p.ma)}).</>}
        </span>
        {Math.abs(p.peor.a - p.peor.b) >= 1.5 && <button type="button" onClick={() => abrir(p.peor.c)} style={{ display: "flex", alignItems: "center", gap: 8, padding: 6, borderRadius: 10, background: "rgba(255,255,255,.03)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
          <Foto foto={p.peor.c.fotos[0]} peque style={{ width: 36, height: 36, borderRadius: 7, flex: "none" }} />
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 11.5, color: "var(--text-3)" }}>La que más os separó</div><div style={{ fontWeight: 800, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.peor.c.plato}</div></div>
          <span style={{ fontSize: 13, fontWeight: 900, whiteSpace: "nowrap" }}><span style={{ color: colorNota(p.peor.a) }}>{fmtNota(p.peor.a)}</span> <span style={{ color: "var(--text-3)" }}>vs</span> <span style={{ color: colorNota(p.peor.b) }}>{fmtNota(p.peor.b)}</span></span>
        </button>}
      </div>; })}
  </div>;
}

/* ───────────── Perfil ───────────── */
/** (Food 0.20.1) «Tus ideas» en el perfil: una sola fila que abre la ventana con todas. */
function BotonIdeas({ ideas, onAbrir, titulo = "Tus ideas", vacio = "Lo que te apetece cocinar o probar algún día" }) {
  const pend = ideas.filter(i => !i.comida_id).length, hechas = ideas.length - pend;
  return <button type="button" onClick={onAbrir} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)", width: "100%" }}>
    <span style={{ width: 38, height: 38, flex: "none", borderRadius: 12, background: "rgba(250,204,21,.12)", display: "flex", alignItems: "center", justifyContent: "center" }}><Ic n="idea" tam={20} color="#FACC15" /></span>
    <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}>
      <b style={{ fontSize: 15 }}>{titulo}</b>
      <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{ideas.length ? pend + " por hacer" + (hechas ? " · " + hechas + (hechas === 1 ? " hecha" : " hechas") : "") : vacio}</span>
    </span>
    <Ic n="der" tam={18} color="var(--text-3)" />
  </button>;
}
function Perfil({ datos, yo, id, propio, abrir, onYo, onSalir, esAdmin, abrirIdea, nuevaIdea, setPerfilDe, onGrupo, puedeAdmin, modo, onModo, onBorrado }) {
  const [otro, setOtro] = useState(null), [editar, setEditar] = useState(false), [editarOtro, setEditarOtro] = useState(false), [ajustes, setAjustes] = useState(false), [lista, setLista] = useState(null), [menu, setMenu] = useState(false), [parte, setParte] = useState("subidas"), [denunciar, setDenunciar] = useState(false);
  const [n, setN] = useState(0), [verIdeas, setVerIdeas] = useState(false);
  const misIdeas = (datos.ideas || []).filter(i => !i.grupo_id && i.usuario_id === yo.id);
  // (9-12) el perfil de cualquiera (también el mío, para los contadores de seguidores) viene del servidor
  useEffect(() => { let vale = true; api("perfil_de", { id }).then(x => vale && setOtro(x)).catch(() => vale && setOtro(o => o && !o.error && o.perfil && o.perfil.id === id ? o : { error: true })); return () => { vale = false; }; }, [id, n]);
  const u = propio ? { ...yo, ...((otro && otro.perfil) || {}), ...yo } : (otro && otro.perfil) || datos.usuarios[id];
  const todas = propio ? datos.comidas.filter(c => c.usuario_id === id) : ((otro && otro.comidas) || []);
  const subidas = todas.filter(c => !c.archivada && c.aprobada !== false && (c.moderacion || "ok") === "ok");
  const archivadas = propio ? todas.filter(c => c.archivada || c.aprobada === false || (c.moderacion || "ok") !== "ok") : [];
  const misNotas = propio ? datos.comidas.filter(c => c.mia).map(c => c.mia.nota) : [];
  const mediaQuePone = misNotas.length ? misNotas.reduce((s, x) => s + x, 0) / misNotas.length : null;
  // (9-12) lo que ha cocinado (lo subiera quien lo subiera)
  const hechas = propio ? datos.comidas.filter(c => c.hecho_por_id === id && c.hecho_por_ok && !c.archivada) : ((otro && otro.hechas) || []);
  /* (10-12, 4.75.0) Él: «en el perfil no [tiene que] salir la nota media… yo le di un 8,3 y la media es un 9… en mi top que
   * salga la nota que yo le doy y en mi perfil… solo las notas que yo le doy… al darle a la imagen ya sale la media».
   * En la cuadrícula y en el top de un perfil va la nota que puso ESA persona (sin nota suya, sin bola); la ficha del
   * plato sigue con la media. El top se ordena por su nota, entre lo que ha subido y lo que ha cocinado. */
  const notaSuya = (c) => { const x = (c.notas || []).find(n => n.usuario_id === id); return x ? Number(x.nota) : null; };
  const top = [...new Map([...subidas, ...hechas].map(c => [c.id, c])).values()].filter(c => !c.a_ciegas && notaSuya(c) != null)
    .sort((a, b) => notaSuya(b) - notaSuya(a)).slice(0, 5);
  const cerrado = !propio && otro && otro.cerrado;
  // (4.77.0) las fijadas (3 como mucho) van primero en «Publicaciones», en el orden que elija
  const idsFij = (u && u.fijadas) || [];
  const fijadasC = idsFij.map(x => subidas.find(c => c.id === x)).filter(Boolean);
  const subidasOrden = [...fijadasC, ...subidas.filter(c => !idsFij.includes(c.id))];
  const [ordenar, setOrdenar] = useState(false), [vistazo, setVistazo] = useState(null);
  const bloquear = async (si) => { if (si && !window.confirm("¿Bloquear a " + ((u && (u.nombre || "@" + u.usuario)) || "esta cuenta") + "? No verá lo tuyo, no te seguirá ni te comentará. No se le avisa.")) return; setMenu(false); try { await api("bloquear", { id, si }); } catch (e) { window.alert((si ? "No se ha bloqueado. " : "No se ha desbloqueado. ") + e.message); } setN(x => x + 1); };
  // (4.79.0) modo admin: borrar la cuenta de otra persona (con todo lo suyo)
  const borrarCuenta = async () => {
    setMenu(false);
    const t = window.prompt("Se borra la cuenta de " + ((u && (u.nombre || "@" + u.usuario)) || "esta persona") + " con sus comidas, fotos, notas y comentarios. No se puede deshacer. Escribe BORRAR:");
    if (t !== "BORRAR") return;
    try { const r = await api("admin_borrar_cuenta", { id, confirmar: "BORRAR" }); await borrarFotos(r.fotos); onBorrado && onBorrado(); } catch (e) { window.alert(e.message); }
  };
  if (!u) return <Vacio texto={otro && otro.error ? "No se pudo abrir este perfil." : "Cargando…"} icono="perfil" />;
  const rejilla = (cs, borde, alAbrir) => <div className="rfo-rejilla">{cs.map(c => <CeldaRejilla key={c.id} onAbrir={() => { alAbrir && alAbrir(); abrir(c); }} onVistazo={(si) => setVistazo(si ? c : null)} style={{ border: borde || "none" }}>
    <Foto foto={c.fotos[0]} peque style={{ width: "100%", height: "100%" }} />
    {idsFij.includes(c.id) && fijadasC.includes(c) && <span aria-label="Fijada" style={{ position: "absolute", top: 5, left: 5, width: 24, height: 24, borderRadius: "50%", background: "rgba(0,0,0,.62)", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}><Ic n="chincheta" tam={14} /></span>}{(c.a_ciegas || notaSuya(c) != null) && <span style={{ position: "absolute", top: 4, right: 4 }}><BolaNota nota={notaSuya(c)} tam={32} oculta={c.a_ciegas} /></span>}
    {(c.archivada || c.aprobada === false || (c.moderacion || "ok") !== "ok") && <span style={{ position: "absolute", left: 4, bottom: 4, fontSize: 10.5, fontWeight: 800, padding: "2px 6px", borderRadius: 6, background: "rgba(0,0,0,.7)", color: "#FBBF24" }}>{c.archivada ? "Archivada" : c.aprobada === false ? "Por aprobar" : nombreModeracion(c.moderacion)}</span>}</CeldaRejilla>)}</div>;
  const contador = (k, v, fn) => <button type="button" onClick={fn} disabled={!fn} style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: "2px 6px", color: "var(--text)", minWidth: 64 }}>
    <b style={{ fontSize: 18, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{v}</b><span style={{ fontSize: 12, color: "var(--text-3)" }}>{k}</span></button>;
  const nSeg = otro && !otro.error ? otro.seguidores : null, nSig = otro && !otro.error ? otro.siguiendo : null;
  const verLista = (l) => (!cerrado ? () => setLista(l) : undefined);
  return <>
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center", position: "relative" }}>
      {propio ? <button type="button" aria-label="Ajustes y actividad" onClick={() => setAjustes(true)} style={{ position: "absolute", right: 0, top: 0, padding: 8, color: "var(--text)" }}><Ic n="menu" tam={26} /></button>
        : id !== yo.id && <button type="button" aria-label="Más opciones" onClick={() => setMenu(!menu)} style={{ position: "absolute", right: 0, top: 0, padding: 8, color: "var(--text-2)", fontSize: 22, fontWeight: 900, lineHeight: 1 }}>···</button>}
      {menu && <div style={{ position: "absolute", right: 0, top: 40, zIndex: 5, display: "flex", flexDirection: "column", padding: 6, borderRadius: 12, background: "var(--card-2, #1c1c20)", border: "1px solid var(--border)", boxShadow: "0 10px 30px rgba(0,0,0,.5)" }}>
        {esAdmin && <Boton tipo="nada" icono="escudo" onClick={() => { setMenu(false); setEditarOtro(true); }} style={{ color: ROJO }}>Editar perfil (admin)</Boton>}
        {esAdmin && <Boton tipo="nada" icono="basura" onClick={borrarCuenta} style={{ color: "#F87171" }}>Borrar la cuenta (admin)</Boton>}
        <Boton tipo="nada" onClick={() => { setMenu(false); setDenunciar(true); }}>Denunciar</Boton>
        <Boton tipo="nada" onClick={() => bloquear(!(otro && otro.bloqueado))} style={{ color: "#F87171" }}>{otro && otro.bloqueado ? "Desbloquear" : "Bloquear"}</Boton></div>}
      <Avatar u={u} tam={104} />
      <span style={{ display: "flex", alignItems: "center", gap: 6, maxWidth: "100%", minWidth: 0 }}><Nombre u={u} tam={21} />{u.privado && <Ic n="candado" tam={15} color="var(--text-3)" />}</span>
      {u.usuario && <span style={{ fontSize: 14, color: "var(--text-3)", marginTop: -4 }}>@{u.usuario}</span>}
      <div style={{ display: "flex", justifyContent: "center", gap: 4 }}>
        {contador("Subidas", otro && otro.n_subidas != null ? otro.n_subidas : subidas.length)}
        {contador("Seguidores", nSeg == null ? "·" : nSeg, verLista("seguidores"))}
        {contador("Siguiendo", nSig == null ? "·" : nSig, verLista("siguiendo"))}
      </div>
      {u.bio && <span style={{ fontSize: 14, color: "var(--text-2)", maxWidth: 360, lineHeight: 1.45, whiteSpace: "pre-wrap" }}>{u.bio}</span>}
      <EnlacesPerfil enlaces={u.enlaces} />
      {propio && <div style={{ display: "flex", gap: 8, marginTop: 4, width: "100%", maxWidth: 380 }}><Boton peque icono="lapiz" onClick={() => setEditar(true)} style={{ flex: 1 }}>Editar perfil</Boton>
        <Boton peque icono="compartir" onClick={invitar} style={{ flex: 1 }}>Invitar</Boton></div>}
      {!propio && id !== yo.id && otro && !otro.error && !otro.bloqueado && <BotonesSeguir id={id} info={otro} onCambio={() => setN(x => x + 1)} />}
    </div>
    {otro && otro.bloqueado ? <Vacio icono="candado" texto="Has bloqueado esta cuenta."><Boton onClick={() => bloquear(false)}>Desbloquear</Boton></Vacio>
    : cerrado && !subidas.length && !hechas.length ? <Vacio icono="candado" texto={"Esta cuenta es privada. " + (otro.estado === "pendiente" ? "Cuando acepte tu solicitud verás lo que sube." : "Síguela para ver lo que sube.")} />
    : <>
    {cerrado && <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", fontSize: 13, color: "var(--text-2)", lineHeight: 1.45 }}>
      <Ic n="candado" tam={18} color="var(--text-3)" /><span>Cuenta privada. Ves solo lo que ha subido a los grupos que compartís{otro.estado === "pendiente" ? "; cuando acepte tu solicitud verás el resto." : "."}</span></div>}
    {propio && <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 8 }}>
      {[["En casa", subidas.filter(c => c.tipo === "casa").length], ["Nota que pones", fmtNota(mediaQuePone)]].map(([k, v]) =>
        <div key={k} style={{ padding: "10px 8px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", textAlign: "center" }}>
          <div style={{ fontSize: 19, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{v}</div><div style={{ fontSize: 11.5, color: "var(--text-3)", fontWeight: 700, textTransform: "uppercase" }}>{k}</div></div>)}
    </div>}
    {/* (Food 0.20.1) Él: «no me gusta que haya tanta cosa en el perfil hasta llegar a las publicaciones… que salga lo de
        tus ideas, pero que al pulsar te lleve a otra ventana y ahí puedas ver todas las ideas». */}
    {propio && <BotonIdeas ideas={misIdeas} onAbrir={() => setVerIdeas(true)} />}
    {propio && verIdeas && <Ventana titulo="Tus ideas" onCerrar={() => setVerIdeas(false)} ancho={620}>
      <Ideas ideas={misIdeas} usuarios={datos.usuarios} titulo="Lo que quieres cocinar o probar" onNueva={() => nuevaIdea(null)} onAbrir={abrirIdea}
        vacio="Guarda aquí lo que te apetece cocinar o probar algún día: una captura, el enlace de un reel… Solo las ves tú." />
    </Ventana>}
    {top.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}><b style={{ fontSize: 15 }}>{propio ? "Tu top" : "Su top"}</b>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>{propio ? "con tus notas" : "con sus notas"}</span></span>
      {top.map((c, i) => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ display: "flex", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
        <b style={{ width: 18, color: i === 0 ? "#FACC15" : "var(--text-3)" }}>{i + 1}</b><Foto foto={c.fotos[0]} peque style={{ width: 46, height: 46, borderRadius: 8, flex: "none" }} />
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</div><div style={{ fontSize: 12, color: "var(--text-3)" }}>{c.sitio ? c.sitio.nombre : tipoDe(c.tipo).largo} · {fechaCorta(c.fecha)}</div></div>
        <BolaNota nota={notaSuya(c)} tam={40} sombra={false} /></button>)}
    </div>}
    {/* (4.72.0) Él: «un apartado de publicaciones… la cuadrícula principal, y luego un apartado como cocinado… todos los
        platos hechos por ti, en los que estás etiquetado». Lo archivado va al menú ≡ › Archivo. */}
    <Seg opciones={[{ id: "subidas", nombre: "Publicaciones", icono: "rejilla" }, { id: "hechas", nombre: "Cocinado" + (hechas.length ? " (" + hechas.length + ")" : ""), icono: "olla" }]} valor={parte} onCambio={setParte} />
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: -6 }}>
      <span style={{ flex: 1, fontSize: 12, color: "var(--text-3)", lineHeight: 1.4 }}>{propio ? "Cada foto lleva tu nota. Dentro de cada plato, la media de todos." + (parte === "subidas" && !fijadasC.length && subidas.length ? " Puedes fijar 3 arriba desde su ficha." : "") : "Cada foto lleva su nota. Dentro de cada plato, la media de todos."}</span>
      {propio && parte === "subidas" && fijadasC.length >= 2 && <Boton peque icono="chincheta" onClick={() => setOrdenar(true)} style={{ flex: "none" }}>Ordenar fijadas</Boton>}
    </div>
    {parte === "hechas" ? (hechas.length ? rejilla(hechas) : <Vacio icono="olla" texto={propio ? "Cuando alguien suba un plato y diga que lo hiciste tú (o lo subas tú diciendo quién lo hizo), saldrá aquí." : "Aún no hay platos cocinados por esta persona."} />)
      : subidas.length ? rejilla(subidasOrden) : <Vacio texto={propio ? "Aún no has subido nada." : "Aún no ha subido nada."} />}
    </>}
    {editar && <EditarPerfil u={yo} onCerrar={() => setEditar(false)} onHecho={(nu) => { setEditar(false); onYo(nu); setN(x => x + 1); }} />}
    {editarOtro && <EditarPerfil u={u} de={id} onCerrar={() => setEditarOtro(false)} onHecho={() => { setEditarOtro(false); setN(x => x + 1); }} />}
    {ajustes && <Ajustes yo={yo} puedeAdmin={puedeAdmin} modo={modo} onModo={onModo} abrir={abrir} onCerrar={() => setAjustes(false)} onYo={(nu) => { onYo(nu); setN(x => x + 1); }} onSalir={onSalir}
      onEditar={() => { setAjustes(false); setEditar(true); }} nArchivo={archivadas.length} archivo={rejilla(archivadas, null, () => setAjustes(false))} />}
    {ordenar && <OrdenarFijadas cs={fijadasC} onCerrar={() => setOrdenar(false)} onHecho={(nu) => { setOrdenar(false); onYo(nu); }} />}
    {vistazo && <Vistazo c={vistazo} u={datos.usuarios[vistazo.usuario_id] || (vistazo.usuario_id === id ? u : null)} nota={notaSuya(vistazo)} />}
    {denunciar && <Denunciar reportado={id} nombre={u.nombre || "@" + u.usuario} onCerrar={() => setDenunciar(false)} />}
    {lista && <ListaSeguidores id={id} lista={lista} propio={propio} onCerrar={() => setLista(null)} onPerfil={(pid) => { setLista(null); setPerfilDe && setPerfilDe(pid); }} />}
  </>;
}
/** (4.77.0) Una foto de la cuadrícula. Él: «si mantienes pulsado sobre una imagen… se selecciona la imagen [para
 *  descargarla]… en vez de abrir una vista previa de cómo es la publicación». Mantener pulsado ya no selecciona ni ofrece
 *  descargar (CSS de .rfo-app img): enseña un vistazo de la publicación mientras dejas el dedo, como Instagram. Un toque
 *  normal la abre. Si el dedo se mueve (desplazar la página), no hay vistazo. */
function CeldaRejilla({ onAbrir, onVistazo, style, children }) {
  const r = useRef({ t: null, x: 0, y: 0, largo: false });
  const fin = () => { clearTimeout(r.current.t); r.current.t = null; if (r.current.largo) onVistazo(false); };
  return <button type="button" className="rfo-celda"
    onTouchStart={e => { const p = e.touches[0]; r.current = { x: p.clientX, y: p.clientY, largo: false, t: setTimeout(() => { r.current.largo = true; r.current.t = null; try { navigator.vibrate && navigator.vibrate(12); } catch (er) {} onVistazo(true); }, 420) }; }}
    onTouchMove={e => { const p = e.touches[0], k = r.current; if (k.t && (Math.abs(p.clientX - k.x) > 10 || Math.abs(p.clientY - k.y) > 10)) { clearTimeout(k.t); k.t = null; } }}
    onTouchEnd={e => { const largo = r.current.largo; fin(); if (largo) e.preventDefault(); }} onTouchCancel={fin}
    onContextMenu={e => e.preventDefault()}
    onClick={() => { if (r.current.largo) { r.current.largo = false; return; } onAbrir(); }}
    style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", padding: 0, ...style }}>{children}</button>;
}
/** El vistazo: la publicación en grande, sobre el fondo difuminado, mientras se mantiene el dedo. */
function Vistazo({ c, u, nota }) {
  return <div style={{ position: "fixed", inset: 0, zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center", padding: 22, background: "rgba(0,0,0,.45)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", pointerEvents: "none", animation: "rfo-vistazo .16s ease-out" }}>
    <style>{"@keyframes rfo-vistazo{from{opacity:0;transform:scale(.94)}to{opacity:1;transform:none}}"}</style>
    <div style={{ width: "100%", maxWidth: 420, borderRadius: 18, overflow: "hidden", background: "var(--card)", border: "1px solid var(--border)", boxShadow: "0 20px 60px rgba(0,0,0,.6)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px" }}>
        <Avatar u={u} tam={32} /><div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}><Nombre u={u} tam={13.5} />
          <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{fechaCorta(c.fecha)}{c.sitio ? " · " + c.sitio.nombre : ""}</span></div></div>
      <div style={{ position: "relative" }}>
        <Foto foto={c.fotos[0]} style={{ width: "100%", aspectRatio: "4 / 5", maxHeight: "60vh" }} />
        {(c.a_ciegas || nota != null) && <span style={{ position: "absolute", top: 10, right: 10 }}><BolaNota nota={nota} tam={52} oculta={c.a_ciegas} /></span>}
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "34px 14px 12px", background: "linear-gradient(transparent, rgba(0,0,0,.8))", color: "#fff", fontSize: 18, fontWeight: 900 }}>{c.plato}</div>
      </div>
    </div>
  </div>;
}
/** (4.77.0) Ordenar las fijadas arrastrándolas (él: «cuando las fijes, las puedes reordenar arrastrándolas»). */
function OrdenarFijadas({ cs, onCerrar, onHecho }) {
  const ALTO = 74;
  const [orden, setOrden] = useState(cs), [arr, setArr] = useState(null), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const a = useRef(null);
  const bajar = (e, i) => { e.preventDefault(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) {} a.current = { i, y0: e.clientY }; setArr({ i, dy: 0 }); };
  const mover = (e) => {
    const k = a.current; if (!k) return;
    let dy = e.clientY - k.y0;
    // el intercambio con los índices de AHORA (el actualizador de React se ejecuta después, cuando k.i ya ha cambiado)
    const cambiar = (x, y) => setOrden(o => { const n = [...o]; [n[x], n[y]] = [n[y], n[x]]; return n; });
    while (dy > ALTO / 2 && k.i < orden.length - 1) { cambiar(k.i, k.i + 1); k.i++; k.y0 += ALTO; dy -= ALTO; }
    while (dy < -ALTO / 2 && k.i > 0) { cambiar(k.i, k.i - 1); k.i--; k.y0 -= ALTO; dy += ALTO; }
    setArr({ i: k.i, dy });
  };
  const soltar = () => { a.current = null; setArr(null); };
  const guardar = async () => { setOcupado(true); setError(""); try { const r = await api("fijar", { ids: orden.map(c => c.id) }); onHecho(r.usuario); } catch (e) { setError(e.message); setOcupado(false); } };
  return <Ventana titulo="Ordenar fijadas" onCerrar={onCerrar} ancho={440} pie={<Pie error={error}><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={ocupado} onClick={guardar} style={{ flex: 2 }}>{ocupado ? "Guardando…" : "Guardar el orden"}</Boton></Pie>}>
    <span style={{ fontSize: 13, color: "var(--text-3)" }}>Arrastra para cambiar el orden. La primera sale arriba a la izquierda.</span>
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {orden.map((c, i) => { const en = arr && arr.i === i;
        return <div key={c.id} onPointerDown={e => bajar(e, i)} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={soltar}
          style={{ height: ALTO - 8, display: "flex", alignItems: "center", gap: 12, padding: "0 12px 0 8px", borderRadius: 14, background: "var(--card)", border: "1px solid " + (en ? "rgba(255,77,61,.6)" : "var(--border)"),
            touchAction: "none", userSelect: "none", WebkitUserSelect: "none", cursor: en ? "grabbing" : "grab", position: "relative", zIndex: en ? 2 : 1,
            transform: en ? "translateY(" + arr.dy + "px) scale(1.03)" : "none", transition: en ? "none" : "transform .15s", boxShadow: en ? "0 10px 30px rgba(0,0,0,.5)" : "none" }}>
          <b style={{ width: 16, color: "var(--text-3)", textAlign: "center" }}>{i + 1}</b>
          <Foto foto={c.fotos[0]} peque style={{ width: 52, height: 52, borderRadius: 10, flex: "none", pointerEvents: "none" }} />
          <span style={{ flex: 1, minWidth: 0, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</span>
          <Ic n="agarrar" tam={22} grueso={3.2} color="var(--text-3)" />
        </div>; })}
    </div>
  </Ventana>;
}
function EditarPerfil({ u, de, onCerrar, onHecho }) {
  const [nombre, setNombre] = useState(u.nombre || ""), [usuario, setUsuario] = useState(u.usuario || ""), [bio, setBio] = useState(u.bio || ""), [avatar, setAvatar] = useState(u.avatar || null), [enlaces, setEnlaces] = useState(u.enlaces || []);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [conAvatar, setConAvatar] = useState(false);
  const guardar = async () => { setOcupado(true); setError(""); try { const r = await api("perfil_guardar", { nombre: nombre.trim(), usuario, bio, avatar, enlaces, ...(de ? { de } : {}) }); onHecho(r.usuario); } catch (e) { setError(e.message); setOcupado(false); } };
  return <Ventana titulo={de ? "Editar perfil (admin)" : "Editar perfil"} onCerrar={onCerrar} ancho={540} pie={<Pie error={error}><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={ocupado || !nombre.trim() || !/^[a-z0-9_.]{3,20}$/.test(usuario)} onClick={guardar} style={{ flex: 2 }}>{ocupado ? "Comprobando…" : "Guardar"}</Boton></Pie>}>
    {/* (10-12, 4.75.0) Él: «en editar perfil… debe haber un botón para editar el avatar… al lado del avatar, y luego ya
        que cuando le das… te salga lo de al azar»; primero nombre, usuario, descripción y enlaces. Se guarda con el perfil. */}
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <Avatar u={{ id: u.id, avatar }} tam={76} />
      <Boton icono="lapiz" onClick={() => setConAvatar(true)}>Editar avatar</Boton>
    </div>
    {conAvatar && <Ventana titulo="Editar avatar" onCerrar={() => setConAvatar(false)} ancho={540} pie={<Boton tipo="rojo" onClick={() => setConAvatar(false)} style={{ flex: 1 }}>Listo</Boton>}>
      <EditorAvatar valor={avatar} onCambio={setAvatar} semilla={u.id} />
    </Ventana>}
    <Campo etiqueta="Nombre"><Entrada value={nombre} maxLength={40} onChange={e => setNombre(e.target.value)} /></Campo>
    <Campo etiqueta="Nombre de usuario"><Entrada value={usuario} maxLength={20} autoCapitalize="none" autoCorrect="off" onChange={e => setUsuario(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ""))} /></Campo>
    <Campo etiqueta="Descripción (opcional)"><textarea value={bio} maxLength={160} rows={3} placeholder="Fan de la pizza con piña…" onChange={e => setBio(e.target.value)} style={{ ...estiloInput, resize: "vertical" }} /></Campo>
    <Campo etiqueta="Enlaces (opcional)"><EditorEnlaces valor={enlaces} onCambio={setEnlaces} /></Campo>
  </Ventana>;
}

/* ───────────── Admin ───────────── */
/** (9-12) Las fotos que ha parado el filtro (IA). Él: «que lo revise yo o un administrador… alguien con un plato en la
 *  mano está bien». Publicar = sale con normalidad (y se avisa a su gente); Borrar = se quita y se le avisa. */
function AdminRevision({ onCambio }) {
  const [r, setR] = useState(null), [error, setError] = useState(""), [ocupado, setOcupado] = useState(""), [ver, setVer] = useState(null);
  const cargar = () => api("admin_revision").then(setR).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, []);
  const decidir = async (c, si) => {
    if (!si && !window.confirm("¿Borrar «" + c.plato + "»? Se quita para siempre y se le avisa de que no cumple las normas.")) return;
    setOcupado(c.id); setError("");
    try { const x = await api("admin_revisar", { id: c.id, si, idea: !!c.es_idea }); if (!si && x.fotos) await borrarFotos(x.fotos); await cargar(); onCambio(); } catch (e) { setError(e.message); }
    setOcupado("");
  };
  if (!r) return <span style={{ color: "var(--text-3)" }}>{error || "Cargando…"}</span>;
  // (Food 0.20.0) comidas e ideas juntas: lo que alguien ha apelado y lo que el filtro no pudo mirar (o tiene 3 denuncias)
  const items = [...r.comidas, ...(r.ideas || []).map(i => ({ ...i, plato: i.titulo, es_idea: true }))].sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
  return <>
    <span style={{ fontSize: 13, color: "var(--text-3)", lineHeight: 1.5 }}>Lo que tiene que mirar una persona: lo que el filtro automático ha parado y quien lo subió ha apelado, y las fotos que el filtro no ha podido mirar. Mientras, solo lo ve quien lo subió. Una persona con un plato en la mano está bien.</span>
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    {!items.length && <Vacio icono="escudo" texto="No hay fotos por revisar." />}
    {items.map(c => <div key={c.id} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
      <div style={{ display: "flex", gap: 6, overflowX: "auto" }}>{(c.fotos || []).map((f, i) => <button key={f.id || i} type="button" onClick={() => setVer({ fotos: c.fotos, i })} style={{ padding: 0, flex: "none" }}><Foto foto={f} peque style={{ width: 96, height: 96, borderRadius: 10 }} /></button>)}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}><Avatar u={r.usuarios[c.usuario_id]} tam={28} /><div style={{ minWidth: 0, flex: 1 }}><b style={{ fontSize: 14 }}>{c.plato}</b><div style={{ fontSize: 12, color: "var(--text-3)" }}>{c.es_idea ? "Idea · " : ""}{(r.usuarios[c.usuario_id] || {}).nombre || "alguien"} · {c.moderacion === "apelada" ? <b style={{ color: "#FBBF24" }}>Apelada · </b> : null}{c.moderacion_motivo || "marcada por el filtro"}</div></div></div>
      <div style={{ display: "flex", gap: 8 }}><Boton peque tipo="rojo" disabled={ocupado === c.id} onClick={() => decidir(c, true)}>Está bien, publicar</Boton><Boton peque tipo="peligro" disabled={ocupado === c.id} onClick={() => decidir(c, false)}>Borrar</Boton></div>
    </div>)}
    {ver && <Visor fotos={ver.fotos} inicio={ver.i} onCerrar={() => setVer(null)} />}
  </>;
}
function Admin({ dueno, yoId, onCambio }) {
  const [r, setR] = useState(null), [gente, setGente] = useState([]), [filtro, setFiltro] = useState("pendiente"), [error, setError] = useState("");
  const cargar = () => Promise.all([api("admin_resumen"), api("admin_lista")]).then(([a, b]) => { setR(a.resumen); setGente(b.usuarios); }).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, []);
  const hacer = async (accion, d) => { setError(""); try { await api(accion, d); await cargar(); onCambio && onCambio(); } catch (e) { setError(e.message); } };
  const lista = gente.filter(u => filtro === "todas" || u.estado === filtro);
  const [parte, setParte] = useState("personas");
  return <>
    <b style={{ fontSize: 20 }}>Administración</b>
    <Seg opciones={[{ id: "personas", nombre: "Personas" + (r && r.pendientes ? " (" + r.pendientes + ")" : "") }, { id: "revision", nombre: "Fotos" + (r && r.revision ? " (" + r.revision + ")" : "") }, { id: "reportes", nombre: "Reportes" + (r && r.reportes ? " (" + r.reportes + ")" : "") }]} valor={parte} onCambio={setParte} />
    {parte === "reportes" ? <AdminReportes onCambio={() => { cargar(); onCambio && onCambio(); }} />
    : parte === "revision" ? <AdminRevision onCambio={() => { cargar(); onCambio && onCambio(); }} /> : <>
    {r && <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
      {[["Personas", r.aprobadas], ["Esperando", r.pendientes], ["Comidas", r.comidas], ["Esta semana", r.semana], ["Notas", r.notas], ["Grupos", r.grupos]].map(([k, v]) =>
        <div key={k} style={{ padding: "10px 6px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", textAlign: "center" }}>
          <div style={{ fontSize: 20, fontWeight: 900, color: k === "Esperando" && v ? ROJO : "var(--text)" }}>{v}</div><div style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, textTransform: "uppercase" }}>{k}</div></div>)}
    </div>}
    <Seg envolver opciones={[{ id: "pendiente", nombre: "Esperando" }, { id: "aprobado", nombre: "Dentro" }, { id: "rechazado", nombre: "Fuera" }, { id: "todas", nombre: "Todas" }]} valor={filtro} onCambio={setFiltro} />
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    {!lista.length && <Vacio icono="perfil" texto={filtro === "pendiente" ? "Nadie esperando." : "Nadie aquí."} />}
    {lista.map(u => <div key={u.id} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Avatar u={u} tam={40} />
        <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}>
          <Nombre u={u} tam={14.5} conUsuario />
          <span style={{ fontSize: 12, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email || u.nombre_google || (String(u.id).startsWith("c") ? "Con usuario y contraseña" : u.id)}{u.comidas ? " · " + u.comidas + (u.comidas === 1 ? " comida" : " comidas") : ""}</span>
        </div>
        {u.id === "dueno" ? <span style={{ fontSize: 11.5, fontWeight: 800, color: "#FACC15" }}>Dueño</span> : u.admin && <span style={{ fontSize: 11.5, fontWeight: 800, color: ROJO }}>Admin</span>}
      </div>
      {u.id !== "dueno" && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {u.id !== yoId && u.estado !== "aprobado" && <Boton peque tipo="rojo" onClick={() => hacer("admin_estado", { id: u.id, estado: "aprobado" })}>Aprobar</Boton>}
        {u.id !== yoId && u.estado !== "rechazado" && <Boton peque tipo="peligro" onClick={() => hacer("admin_estado", { id: u.id, estado: "rechazado" })}>{u.estado === "aprobado" ? "Quitar" : "Rechazar"}</Boton>}
        {/* (8-12, 4.65.3) él: «en el panel de administrador da la opción de verificar… la insignia, como en RandomFit»: cualquier administrador
            (a otro administrador, solo Manu); hacer administrador, solo Manu */}
        {(dueno || !u.admin || u.id === yoId) && <Boton peque onClick={() => hacer("admin_verificar", { id: u.id, si: !u.verificado })}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>{!u.verificado && <Verificado tam={15} />}{u.verificado ? "Quitar verificado" : "Verificar"}</span></Boton>}
        {dueno && u.estado === "aprobado" && <Boton peque onClick={() => hacer("admin_hacer", { id: u.id, si: !u.admin })}>{u.admin ? "Quitar admin" : "Hacer admin"}</Boton>}
      </div>}
    </div>)}
    </>}
  </>;
}
