import React from "react";
import ReactDOM from "react-dom/client";
import "./styles.css";
import { App } from "./Principal";
import { EditorApp } from "./editor/EditorApp";
import { ChatApp } from "./chatventana";
import { CashApp } from "./cash/CashApp";
import { ManuApp } from "./manu/ManuApp";   // (10-12) el perfil personal «Manu»: calendario de todo, agenda y checklists
import { iniciarAgendaBuzon } from "./manu/buzon_pc";
import { FitApp } from "./fit/FitApp";   // (1-12) RandomFit: su gimnasio
import { EntradaApp } from "./entrada_app";
import { FitEntrada } from "./fit/entrada";   // (2-12) RandomFit compartido: Manu como siempre; los demás, con su Google   // (1-12) RandomCash y RandomFit, aparte: sin pantalla de perfiles
import { FoodEntrada } from "./food/entrada";   // (8-12) RandomFood: red social de comida (food.html)
import { MdmEntrada } from "./mdm/entrada";   // (10-12) MDM Studio: la organización de MDM (mdm.html)
import { PERFILES, PantallaBloqueo, PantallaPerfiles, comprobarAcceso, entrarEnPerfil, usarPerfilPuesto, esSegundaVentana, perfilPrincipal, perfilSegundaGuardado, olvidarPerfilSegunda, fotoPerfil } from "./perfiles";
import { AvisoActualizacion, publicarSiToca } from "./actualizar";
import { ponerRedMovil } from "./red_movil";   // (4.49.0) en el móvil, lo del PC que se escape avisa en vez de no hacer nada
ponerRedMovil();
import { iniciarActualizarWeb } from "./actualizar_web";
import { iniciarRemotoEscritorio, iniciarTrabajador } from "./remoto";
import { iniciarMaggiVideos } from "./maggi_videos";
import { iniciarMaggiProspectos } from "./maggi_prospectos";   // (29-12) lo que Maggi encuentra en Google, a Captación de MDM
import { iniciarCola } from "./cola_reachit";
import { iniciarIdeasFondo } from "./ideas_nube";
import { iniciarYtFondo } from "./programar_historias";   // (3-12) subir a YouTube lo pedido desde el móvil, avisos   // (1-12) las ideas con la nube también de fondo (para el móvil)
import { iniciarChecklists } from "./checklists";   // (30-11) el buzón de checklist.py
import { iniciarMovilPC } from "./movil_pc";
import { iniciarConvertirPC } from "./convertir_pc";
const PruebaMovil = import.meta.env.DEV ? React.lazy(() => import("./editor_movil/prueba_dev")) : null;   // (6-12, 4.48.0) el RandomEditor en el móvil: el PC publica, aplica y exporta
import { iniciarSalida } from "./salida_drive";   // (30-11) los terminados de un negocio, a su carpeta de Drive   // (29-11) ReachIt: el montador de la cola (solo trabaja en el PC marcado)

// (29/11) vigía de tirones de la ventana: cada tarea larga (>100 ms con la página congelada) con el apartado abierto
try {
  const pend = [];
  new PerformanceObserver(l => { for (const e of l.getEntries()) if (e.duration > 100) pend.push({ at: new Date().toISOString(), ms: Math.round(e.duration),
    ventana: location.hash.slice(0, 20) || "principal", apartado: (document.querySelector("[data-apartado]") || {}).dataset?.apartado || document.title }); })
    .observe({ type: "longtask", buffered: true });
  setInterval(() => { if (pend.length && window.studioFS && window.studioFS.vigiaLargas) window.studioFS.vigiaLargas(pend.splice(0)); }, 30000);
} catch (e) {}

// v3.14: la misma página sirve a las dos ventanas; la del RandomEditor se abre con #editor
// v3.21: antes de la app, la pantalla para elegir perfil (canal)
// v3.30: el servidor decide qué cuentas puede abrir este equipo (las pendientes salen con candado)
// (4.49.0) las ventanas propias del escritorio (#editor, #randomchat) en el móvil se quedaban en blanco: allí, la app normal
const esEditor = location.hash === "#editor" && !!window.studioFS;
// 2/11: el RandomChat también en su propia ventana (#randomchat)
const esChat = location.hash === "#randomchat" && !!window.studioFS;
// 30-11: RandomCash (sus cuentas). En el PC, su ventana (#cash); en el móvil, cash.html (su propio icono). Tras volver de
// Google (que siempre vuelve a la raíz), sessionStorage recuerda que se estaba entrando en RandomCash.
let esCash = location.hash === "#cash" || /cash\.html$/i.test(location.pathname);
try {
  if (esCash) sessionStorage.setItem("rc_app", "1");
  else if (sessionStorage.getItem("rc_app") === "1" && /[?&#](code|access_token|state|error)=/.test(location.search + location.hash)) esCash = true;   // vuelta de Google
  else sessionStorage.removeItem("rc_app");
} catch (e) {}
// 1-12: RandomFit (su gimnasio), igual que RandomCash: ventana propia en el PC (#fit) y fit.html en el móvil
let esFit = location.hash === "#fit" || /fit\.html$/i.test(location.pathname);
try {
  if (esFit) sessionStorage.setItem("rf_app", "1");
  else if (sessionStorage.getItem("rf_app") === "1" && /[?&#](code|access_token|state|error)=/.test(location.search + location.hash)) esFit = true;   // vuelta de Google
  else sessionStorage.removeItem("rf_app");
} catch (e) {}
// 8-12: RandomFood (red social de comida), igual: #food en el PC y food.html en el móvil
let esFood = location.hash === "#food" || /food\.html$/i.test(location.pathname);
try {
  if (esFood) sessionStorage.setItem("rfo_app", "1");
  else if (sessionStorage.getItem("rfo_app") === "1" && /[?&#](code|access_token|state|error)=/.test(location.search + location.hash)) esFood = true;   // vuelta de Google
  else sessionStorage.removeItem("rfo_app");
} catch (e) {}
// 10-12: MDM Studio (organización de MDM con Dani), igual: #mdm en el PC y mdm.html en el móvil
let esMdm = location.hash === "#mdm" || /mdm\.html$/i.test(location.pathname);
try {
  if (esMdm) sessionStorage.setItem("rmdm_app", "1");
  else if (sessionStorage.getItem("rmdm_app") === "1" && /[?&#](code|access_token|state|error)=/.test(location.search + location.hash)) esMdm = true;   // vuelta de Google
  else sessionStorage.removeItem("rmdm_app");
} catch (e) {}
// (1-12) Cash y Fit ponen ellos el hueco de la barra del iPhone (cabecera pegajosa, barras de abajo): el body no lo suma otra vez
if (esCash || esFit || esFood || esMdm) document.documentElement.classList.add("rs-app-aparte");
const q = new URLSearchParams(location.search);
if (esChat || ((esCash || esFit) && q.get("perfil"))) usarPerfilPuesto(q.get("perfil"));     // (el perfil de la ventana principal: su sesión de YouTube)
// vuelta de Google al pedir entrar con una cuenta (pantalla de perfiles)
const codigoEntrar = q.get("state") === "rs_entrar" ? q.get("code") : null;
// (2-12) RandomFit / RandomCash: Google vuelve a la raíz; se deja la dirección en su página (fit.html / cash.html). Si no,
// al recargar se abría RandomStudio (él: «le he dado a actualizar y me ha llevado a Random Studio, sin fit.html»)
const paginaApp = esFit ? "fit.html" : esCash ? "cash.html" : esFood ? "food.html" : esMdm ? "mdm.html" : null;
if (codigoEntrar) history.replaceState(null, "", paginaApp && !location.hash && !/\.html$/i.test(location.pathname) ? location.pathname.replace(/[^/]*$/, paginaApp) : location.pathname);
// vuelta de Google dentro de un perfil (o la renovación silenciosa en un iframe): directo a la app, que recoge el token
if (import.meta.env.DEV && q.get("diseno") && q.get("manu")) await import("./manu/nube_falsa");
if (import.meta.env.DEV && q.get("diseno") && q.get("perfiles")) await import("./perfiles_falsa");
if (import.meta.env.DEV && q.get("diseno") && q.get("datos")) await import("./diseno_falsa");   // (22-12) calendario y tareas de prueba
const BrutosPrueba = import.meta.env.DEV && q.get("diseno") && q.get("brutos") ? (await import("./brutos_falsa"), (await import("./brutos")).BrutosView) : null;   // (13-12) Brutos de un negocio con montajes de prueba   // (10-12) la pantalla de perfiles con cuentas de prueba
const vueltaGoogle = !codigoEntrar && (/access_token=|[?&#]code=|error=/.test(location.hash + location.search) || window.self !== window.top);
// (2-12, 4.38.4) la web publicada se pone al día sola (Safari enseñaba la versión vieja guardada)
iniciarActualizarWeb({ saltarArranque: !!codigoEntrar || vueltaGoogle });

// (4-12, 4.44.0) la SEGUNDA VENTANA (doble ventana, solo en el PC): otro perfil a la vez. No arranca nada de fondo (ya lo hace
// la principal), no toca el perfil «de siempre» ni el de volver tras actualizar, y no puede abrir el perfil de la principal
// (los dos se pisarían los datos). Si la principal se pasa al perfil de esta, esta vuelve a elegir.
const esSegunda = esSegundaVentana() && !esEditor && !esChat && !esCash && !esFit && !esFood && !esMdm;
if (esSegunda) try {
  document.title = "RandomStudio · 2.ª ventana";
  window.studioFS && window.studioFS.onPerfilPrincipal && window.studioFS.onPerfilPrincipal((d) => {
    if (!d) return;
    try { sessionStorage.setItem("rs_segunda", d.principal || ""); } catch (e) {}
    if (d.ocupado) { olvidarPerfilSegunda(); location.reload(); }
  });
} catch (e) {}
function ElegirSegunda({ onElegir }) {
  const principal = perfilPrincipal();
  const lista = PERFILES.filter(p => p.activo && p.id !== principal);
  const nombreDe = (id) => (PERFILES.find(p => p.id === id) || {}).nombre || id;
  const [entrando, setEntrando] = React.useState("");
  const elegir = (p) => { if (entrando) return; setEntrando(p.id); entrarEnPerfil(p.id).then(() => onElegir(p.id)); };
  const fila = (p, sangria) => (
    <button key={p.id} onClick={() => elegir(p)} disabled={!!entrando}
      style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "10px 12px", paddingLeft: sangria ? 30 : 12, borderRadius: 12,
        border: "1px solid var(--border)", background: entrando === p.id ? "rgba(212,175,55,.12)" : "var(--bg-2)", textAlign: "left", cursor: entrando ? "default" : "pointer" }}>
      <img src={fotoPerfil(p)} alt="" referrerPolicy="no-referrer" style={{ width: 34, height: 34, borderRadius: 9, objectFit: "cover", flexShrink: 0 }}/>
      <span style={{ minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 700, fontSize: 14, color: "var(--text)" }}>{p.nombre}</span>
        <span style={{ display: "block", fontSize: 12, color: "var(--text-3)" }}>{entrando === p.id ? "Abriendo…" : p.lema}</span>
      </span>
    </button>);
  const sinEmpresa = lista.filter(p => p.tipo !== "negocio" || !lista.some(e => e.id === p.padre));
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
      <div style={{ width: "min(460px, 100%)" }}>
        <div style={{ fontFamily: "Sora, sans-serif", fontWeight: 800, fontSize: 22, textAlign: "center" }}>
          <span style={{ color: "var(--text)" }}>Random</span><span className="gold-text">Studio</span>
          <span style={{ marginLeft: 8, fontFamily: "Inter, sans-serif", fontSize: 12, fontWeight: 800, color: "var(--gold)", border: "1px solid var(--border-gold)", borderRadius: 6, padding: "2px 6px", verticalAlign: "4px" }}>2.ª ventana</span>
        </div>
        <div style={{ textAlign: "center", fontSize: 13, color: "var(--text-2)", margin: "8px 0 18px" }}>
          Elige el perfil para esta ventana.{principal ? <> La principal está en <b>{nombreDe(principal)}</b>.</> : null}</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: "70vh", overflow: "auto" }}>
          {sinEmpresa.map(p => p.tipo === "empresa"
            ? <React.Fragment key={p.id}>{fila(p, false)}{lista.filter(n => n.padre === p.id).map(n => fila(n, true))}</React.Fragment>
            : fila(p, false))}
          {!lista.length && <div style={{ textAlign: "center", fontSize: 13, color: "var(--text-3)", padding: 20 }}>No hay otro perfil con permiso en este equipo.</div>}
        </div>
      </div>
    </div>);
}
function InicioSegunda() {
  const [estado, setEstado] = React.useState(null);
  const [perfil, setPerfil] = React.useState("");
  React.useEffect(() => {
    comprobarAcceso().then(r => {
      const g = perfilSegundaGuardado();
      const ok = !r.bloqueado && g && g !== perfilPrincipal() && PERFILES.find(p => p.id === g && p.activo);
      if (ok) entrarEnPerfil(g).then(() => { setPerfil(g); setEstado(r); });
      else setEstado(r);
    });
  }, []);
  if (estado === null) return null;
  if (estado.bloqueado) return <PantallaBloqueo ip={estado.ip}/>;
  if (!perfil) return <ElegirSegunda onElegir={setPerfil}/>;
  return <App/>;
}

// v3.26: todos los perfiles abren la MISMA app; cambia la cuenta (datos, Google y carpetas)
function Inicio() {
  const [estado, setEstado] = React.useState(null);     // null = comprobando
  const [perfil, setPerfil] = React.useState("");
  const [manu, setManu] = React.useState(false);        // (10-12) el perfil «Manu» (con la sesión de Google de un perfil suyo)
  React.useEffect(() => {
    if (window.studioFS) setTimeout(publicarSiToca, 4000);   // el portátil deja su versión publicada para los demás equipos
    comprobarAcceso().then(r => {
      // v3.40.1: las historias siguen en marcha en cualquier perfil (y en esta pantalla): el escritorio publica su estado,
      // recoge órdenes y coge pedidos desde que se abre, con la sesión de RandomHistorias
      if (!r.bloqueado && window.studioFS && !esEditor && !esChat && !esCash && !esFit) { iniciarRemotoEscritorio(); iniciarTrabajador(); iniciarCola(); iniciarSalida(); iniciarChecklists(); iniciarAgendaBuzon(); iniciarIdeasFondo(); iniciarYtFondo(); iniciarMovilPC(); iniciarConvertirPC(); if (!esSegundaVentana()) { iniciarMaggiProspectos(); iniciarMaggiVideos(); } }
      const auto = r.auto || (vueltaGoogle && (r.lista || []).find(p => p.activo && p.id === localStorage.getItem("rs_perfil")) || {}).id;
      if (!r.bloqueado && auto && !codigoEntrar) entrarEnPerfil(auto).then(() => { setPerfil(auto); setEstado(r); });
      else setEstado(r);
    });
  }, []);
  // solo en desarrollo (vite): ?editormovil=1 abre el RandomEditor del móvil con un proyecto de prueba servido en local
  if (PruebaMovil && q.get("editormovil")) return <React.Suspense fallback={null}><PruebaMovil/></React.Suspense>;
  // solo en desarrollo (vite): ?diseno=1 abre la app sin cuenta para revisar la interfaz; no existe en la versión publicada
  if (import.meta.env.DEV && q.get("diseno") && q.get("manu")) return <ManuApp onSalir={() => {}}/>;   // (con src/manu/nube_falsa.js)
  if (BrutosPrueba) return <div style={{ padding: 14 }}><BrutosPrueba toast={(t) => console.log("toast:", t)}/></div>;
  if (import.meta.env.DEV && q.get("diseno") && q.get("perfiles")) return <PantallaPerfiles onElegir={() => {}} onManu={() => {}} inicial={{ dispositivo: { estado: "aprobado", rol: "dueno" } }}/>;
  if (import.meta.env.DEV && q.get("diseno")) { if (q.get("perfil") && !esChat) usarPerfilPuesto(q.get("perfil")); return <App/>; }   // (&perfil=<id> para ver un perfil)
  if (estado === null) return null;
  if (estado.bloqueado) return <PantallaBloqueo ip={estado.ip}/>;
  // el aviso de versión nueva también en la pantalla de cuentas (encima de todo)
  if (manu && !perfil) return <ManuApp onSalir={() => setManu(false)}/>;
  if (!perfil) return <><div style={{ position: "fixed", top: "env(safe-area-inset-top, 0px)", left: 0, right: 0, zIndex: 10000 }}><AvisoActualizacion/></div>
    {esCash && <div style={{ textAlign: "center", padding: "calc(14px + env(safe-area-inset-top, 0px)) 16px 0", fontFamily: "Sora, sans-serif", fontWeight: 800, fontSize: 20 }}>
      <span style={{ color: "#fff" }}>Random</span><span style={{ color: "#22C55E" }}>Cash</span>
      <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 500, fontSize: 13, color: "var(--text-2)", marginTop: 6 }}>Entra con tu cuenta del Studio para abrir tus cuentas</div></div>}
    {esFit && <div style={{ textAlign: "center", padding: "calc(14px + env(safe-area-inset-top, 0px)) 16px 0", fontFamily: "Sora, sans-serif", fontWeight: 800, fontSize: 20 }}>
      <span style={{ color: "#fff" }}>Random</span><span style={{ color: "#FF7A1A" }}>Fit</span>
      <div style={{ fontFamily: "Inter, sans-serif", fontWeight: 500, fontSize: 13, color: "var(--text-2)", marginTop: 6 }}>Entra con tu cuenta del Studio para abrir tu gimnasio</div></div>}
    <PantallaPerfiles onElegir={setPerfil} codigo={codigoEntrar} inicial={estado} onManu={esCash || esFit ? null : (base) => entrarEnPerfil(base).then(() => setManu(true))}/></>;
  return esCash ? <CashApp/> : esFit ? <FitApp/> : <App/>;
}

// v3.37.5: cada botón «se hunde» un momento al pulsarlo, aunque el toque sea muy corto (en el móvil :active casi no se ve)
document.addEventListener("pointerdown", (e) => {
  const b = e.target && e.target.closest && e.target.closest("button");
  if (!b || b.disabled) return;
  b.classList.add("rs-pulso");
  setTimeout(() => b.classList.remove("rs-pulso"), 160);
}, { passive: true });
document.addEventListener("touchstart", () => {}, { passive: true });   // iOS: sin esto no aplica :active

// (1-12, 4.31.0, él: «separarlos de RandomStudio… que se pueda entrar sin tener que elegir el perfil») cash.html y fit.html
// no pasan por la pantalla de perfiles: entran con la cuenta guardada en este dispositivo (o «Entrar con Google» una vez)
const entradaApp = (app, hijo) => <EntradaApp app={app} codigo={codigoEntrar}>{hijo}</EntradaApp>;
ReactDOM.createRoot(document.getElementById("root")).render(esEditor ? <EditorApp/> : esChat ? <ChatApp/>
  : esCash ? (q.get("perfil") ? <CashApp/> : entradaApp("cash", <CashApp/>))
  : esFood ? <FoodEntrada codigo={codigoEntrar} />
  : esMdm ? <MdmEntrada codigo={codigoEntrar} />
  : esFit ? <FitEntrada codigo={codigoEntrar} conPerfil={!!q.get("perfil")} /> : esSegunda ? <InicioSegunda/> : <Inicio/>);
