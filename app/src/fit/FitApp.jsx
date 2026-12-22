/* RandomFit (1-12): su gimnasio, dentro de RandomStudio. Él: «como RandomCash, una aplicación aparte… copiar Hevy… pero
 * privada» (sin red social; el perfil se queda para ver el progreso). Ventana propia en el PC (#fit) y su propio icono en
 * el móvil (fit.html), que es donde se usa: en el gimnasio, entre series. Manual: app/manuales/randomfit.md */
import React from "react";
import * as M from "./modelo";
import { guardarEnCurso, guardarLocal, hayPendiente, leerEnCurso, leerLocal, olvidarAqui, sincronizar } from "./nube";
import { Boton, Ic, Logo, mmss, NARANJA, Pregunta, ROJO, Tarjeta, tx, VERDE } from "./ui";
import { Ajustes, ApuntarPeso, DetalleEntreno, Ejercicios, Entrenador, Hoy, Progreso, registrarCrearPropio, Rutinas } from "./vistas";
import { Perfil } from "./perfil";
import { EntrenoEnMarcha, ResumenEntreno, VigiaDescanso } from "./entreno";
import { Avatar, Comunidad } from "./comunidad";
import { Nombre } from "./avatar";
import { PanelAdmin } from "./admin";
import { Cuestionario } from "./cuestionario";
import { aplicarCuestionario } from "./generador";
import { api, entrarGoogle, ponerModo, salirSocial, sesionCaducada, tarjetaDe } from "./social";
import { precargarDemos } from "./demo";
const { useState, useEffect, useRef, useCallback } = React;

const ESTILOS = `
.rf-app{min-height:100dvh;background:var(--bg);color:var(--text);font-family:Inter,system-ui,sans-serif;display:flex}
.rf-app button,.rf-entreno button,.rf-ventana button{background:none;border:none;color:inherit;font:inherit;cursor:pointer}
.rf-lado{width:220px;flex:none;border-right:1px solid var(--border);background:var(--bg-2);padding:18px 12px;display:flex;flex-direction:column;gap:4px;position:sticky;top:0;height:100dvh;box-sizing:border-box}
.rf-nav{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:10px;font-size:14.5px;font-weight:600;color:var(--text-2);text-align:left}
.rf-nav.on{background:rgba(255,122,26,.13);color:${NARANJA}}
.rf-cuerpo{flex:1;min-width:0;display:flex;flex-direction:column}
.rf-cabecera{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top,0px)) 16px 10px;background:var(--header-bg);backdrop-filter:blur(14px);border-bottom:1px solid var(--border)}
.rf-contenido{padding:16px;max-width:1180px;width:100%;margin:0 auto;box-sizing:border-box;padding-bottom:calc(110px + env(safe-area-inset-bottom,0px))}
.rf-rejilla{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.rf-abajo{display:none}
.rf-entreno{position:fixed;inset:0;z-index:200;background:var(--bg);color:var(--text);overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;font-family:Inter,system-ui,sans-serif}
.rf-tabla{display:flex;flex-direction:column;gap:4px}
.rf-fila{display:grid;grid-template-columns:38px minmax(54px,1.1fr) minmax(52px,1fr) minmax(46px,.9fr) 40px 44px;gap:6px;align-items:center;padding:3px 2px;border-radius:9px}
.rf-fila.rf-cab{font-size:11px;font-weight:700;color:var(--text-3);text-transform:uppercase;letter-spacing:.03em;text-align:center}
.rf-fila.rf-cab>span:nth-child(2){text-align:left}
.rf-fila.hecha{background:rgba(34,197,94,.10)}
.rf-num{background:var(--card-2);border:1px solid var(--border);border-radius:8px;padding:9px 4px;color:var(--text);font-size:16px;font-weight:700;text-align:center;width:100%;box-sizing:border-box;font-family:inherit;min-width:0;font-variant-numeric:tabular-nums}
.rf-num::placeholder{color:var(--text-3);font-weight:500}
.rf-pasos,.rf-barra{display:none}
.rf-fila.hecha .rf-num{background:transparent;border-color:transparent}
.rf-rir{font-size:14px;padding:9px 2px}
.rf-check{height:38px;border-radius:9px!important;display:flex;align-items:center;justify-content:center}
.rf-descanso{position:fixed;left:0;right:0;bottom:0;z-index:220;display:flex;align-items:center;gap:8px;padding:12px 16px calc(12px + env(safe-area-inset-bottom,0px));background:var(--bg-2);border-top:1px solid var(--border);box-shadow:0 -10px 30px rgba(0,0,0,.4)}
/* (4.118.1) con «.rf-app button» delante: esa regla (fondo transparente) pesaba más y la barra se veía sin fondo */
.rf-app button.rf-marcha,button.rf-marcha{position:fixed;left:12px;right:12px;bottom:calc(20px + env(safe-area-inset-bottom,0px));z-index:60;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:14px;background:${NARANJA};color:#1a0b00;font-weight:800;box-shadow:0 10px 30px rgba(255,122,26,.35);max-width:560px;margin:0 auto;border:none}
html,body{overscroll-behavior:none}
/* (2-12, él: «hay botones y opciones que no están bien encuadrados y se salen de su sitio… todo responsive»)
   Safari del iPhone le da a los campos de fecha su propio ancho y alto (se salían de su columna): fuera su aspecto nativo */
.rf-app input[type=date],.rf-ventana input[type=date]{-webkit-appearance:none;appearance:none;display:block;width:100%;max-width:100%;min-width:0;min-height:46px;box-sizing:border-box;text-align:left;line-height:1.2}
.rf-app input[type=date]::-webkit-date-and-time-value,.rf-ventana input[type=date]::-webkit-date-and-time-value{text-align:left;margin:0}
.rf-app input,.rf-app select,.rf-app textarea,.rf-ventana input,.rf-ventana select,.rf-ventana textarea{max-width:100%;box-sizing:border-box}
.rf-app label{min-width:0}
/* (2-12, él: «queda un hueco grande entre la parte de abajo del móvil y la barra») fallo de iOS en las apps de la pantalla de
   inicio: la página medía la altura de la barra de estado de menos y lo fijado abajo quedaba más arriba. Remedio conocido: */
html.rs-app-aparte{min-height:calc(100% + env(safe-area-inset-top,0px))}
@media (max-width: 820px){
  .rf-app{height:100dvh;overflow:hidden}
  .rf-cuerpo{height:100dvh;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain}
  .rf-lado,.rf-solo-pc{display:none}
  .rf-rejilla{grid-template-columns:minmax(0,1fr)}
  .rf-abajo{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:40;background:var(--bg-2);border-top:1px solid var(--border);padding:6px 4px max(6px, calc(env(safe-area-inset-bottom,0px) - 12px))}
  .rf-abajo button{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:10.5px;font-weight:600;color:var(--text-3);padding:4px 0}
  .rf-abajo button span{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .rf-abajo button.on{color:${NARANJA}}
  /* el administrador lleva un sexto botón («Admin»): la letra un pelo más pequeña para que «Comunidad» quepa en 320 px */
  .rf-abajo.seis button{font-size:10px;letter-spacing:-.25px}
  .rf-app button.rf-marcha,button.rf-marcha{bottom:calc(74px + env(safe-area-inset-bottom,0px))}
}
/* (22-12) Él: «que diseñes también todo para móvil… mucho más fácil de usar»: todo lo que se toca, 44 px; la letra pequeña, un
   poco más grande; los campos nunca por debajo de 16 px (el iPhone hacía zoom al tocar el RIR o la nota de la rutina) */
@media (max-width: 820px){
  :root{--rf-letra:1.09}
  .rf-app input:not([type=checkbox]),.rf-app select,.rf-app textarea,.rf-ventana input:not([type=checkbox]),.rf-ventana select,.rf-ventana textarea,.rf-entreno input{font-size:16px!important}
  .rf-app select,.rf-ventana select{min-height:46px}
  .rf-peque{min-height:44px;padding:8px 14px!important}
  .rf-boton{min-height:48px}
  .rf-seg button,.rf-chip{min-height:44px}
  .rf-chip{padding:6px 15px!important}
  .rf-toque{min-width:44px!important;min-height:44px;display:flex;align-items:center;justify-content:center}
  .rf-enlace{min-height:44px}
  .rf-notas{min-height:44px;margin:0 4px -4px!important}
  .rf-llenar button{flex:1 1 auto}
  .rf-color{width:44px!important;height:44px!important}
  .rf-cuest{height:100dvh}
  .rf-cuest>div{flex-shrink:0}
  .rf-cuest>div:nth-child(2){min-height:0;flex-shrink:1!important}
  .rf-cuest input{font-size:16px!important}
  .rf-cabecera{padding-right:6px}
  .rf-cabecera button{min-width:44px;min-height:44px;display:flex;align-items:center;justify-content:center}
  .rf-ventana button[title=Cerrar]{min-width:44px;min-height:44px;margin:-8px -8px -8px 0;display:flex;align-items:center;justify-content:center}
  .rf-entreno header{gap:4px!important;padding-left:4px!important;padding-right:10px!important}
  .rf-linea{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .rf-entreno header button{min-width:44px;min-height:44px;justify-content:center}
  .rf-entreno button[title=Opciones]{min-width:48px;min-height:44px;margin:-8px -6px 0 0}
  .rf-tabla{gap:6px}
  .rf-fila{grid-template-columns:40px minmax(54px,1.1fr) minmax(56px,1fr) minmax(48px,.9fr) 44px 50px}
  .rf-fila:not(.rf-cab) button,.rf-fila .rf-num{min-height:46px}
  .rf-check{height:46px}
  .rf-fila.toca{background:rgba(255,122,26,.10);box-shadow:inset 0 0 0 1px rgba(255,122,26,.35)}
  .rf-dos{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
  .rf-tres{display:grid!important;grid-template-columns:repeat(auto-fit,minmax(96px,1fr))}
  .rf-tres button{flex-direction:column;padding:10px 4px!important;gap:5px!important;white-space:normal!important;line-height:1.2;text-align:center}
  .rf-iconos{justify-content:space-between;background:var(--card-2);border-radius:12px}
  .rf-iconos button{min-width:52px;min-height:46px;display:flex;align-items:center;justify-content:center;color:var(--text-2)!important}
  .rf-iconos button:last-child{color:${ROJO}!important}
  .rf-series{display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px!important}
  .rf-serie{padding:3px!important}
  .rf-serie button{min-width:40px;min-height:44px;display:flex;align-items:center;justify-content:center;font-size:15px!important}
  .rf-serie .rf-num{width:auto!important;flex:1;background:var(--card)}
  .rf-abajo button{font-size:11.5px;min-height:46px}
  .rf-toast{bottom:auto!important;top:calc(70px + env(safe-area-inset-top,0px))}
  /* la barra de la serie que toca */
  .rf-barra{display:flex;flex-direction:column;gap:8px;position:fixed;left:0;right:0;bottom:0;z-index:220;padding:8px 12px calc(10px + env(safe-area-inset-bottom,0px));background:var(--bg-2);border-top:1px solid var(--border);border-radius:18px 18px 0 0;box-shadow:0 -10px 30px rgba(0,0,0,.45);max-width:620px;margin:0 auto;touch-action:manipulation;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  .rf-barra-fila{display:flex;gap:10px;align-items:center}
  .rf-barra-descanso{display:flex;align-items:center;gap:6px;margin:-8px -12px 0;padding:5px 12px 5px 16px;border-bottom:1px solid var(--border);position:relative;overflow:hidden;border-radius:18px 18px 0 0}
  .rf-barra-descanso button{min-width:54px;min-height:44px;padding:0 10px;border-radius:10px;background:var(--card-2);font-weight:800;font-size:15px}
  .rf-ir{width:46px;min-height:44px;flex:none;display:flex;align-items:center;justify-content:center;color:var(--text-2)!important}
  .rf-pasos{display:flex;flex:1;min-width:0;background:var(--card);border:1px solid var(--border);border-radius:14px;overflow:hidden}
  .rf-mas{width:50px;flex:none;min-height:56px;display:flex;align-items:center;justify-content:center;touch-action:manipulation}
  .rf-mas:active,.rf-ir:active,.rf-deshacer:active{background:var(--card-2)!important}
  .rf-pasos-n{flex:1;min-width:0;padding:0!important;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1}
  .rf-pasos-n b{font-size:21px;font-weight:800;font-variant-numeric:tabular-nums}
  .rf-pasos-n span{font-size:12px;color:var(--text-3);white-space:nowrap}
  .rf-entreno button.rf-hecha{flex:1;min-height:58px;border-radius:14px;background:${VERDE};color:#04150a;font-size:18px;font-weight:800;display:flex;align-items:center;justify-content:center;gap:10px}
  .rf-hecha:active{filter:brightness(.85)}
  .rf-deshacer{width:58px;height:58px;flex:none;border-radius:14px!important;border:1px solid var(--border)!important;display:flex;align-items:center;justify-content:center;color:var(--text-2)!important}
}
@media (max-width: 350px){ :root{--rf-letra:1} .rf-aldia,.rf-cuantas{display:none} .rf-boton{padding:11px 11px!important} .rf-tres{grid-template-columns:repeat(3,minmax(0,1fr))} .rf-tres button{font-size:12.5px!important} .rf-mas{width:42px} .rf-ir{width:40px} }
@media (max-width: 820px) and (max-height: 700px){ .rf-barra{gap:6px} .rf-mas{min-height:48px} .rf-entreno button.rf-hecha{min-height:50px} .rf-deshacer{height:50px} }
@media (max-width: 380px){ .rf-fila{grid-template-columns:32px minmax(42px,1fr) minmax(50px,1fr) minmax(42px,.9fr) 36px 44px;gap:4px} }
@media (min-width: 821px){ .rf-solo-movil{display:none!important} .rf-fondo-ventana{align-items:center!important;padding:24px!important} .rf-ventana{border-radius:18px!important} }
.rf-fondo-ventana button{background:none;border:none;color:inherit;font:inherit;cursor:pointer}
.rf-ventana input{min-width:0}
`;
// (2-12) él: «en la barra de abajo está hoy, comunidad, rutinas, progreso y perfil». El historial vive dentro de Progreso
// (pestaña) y en el Perfil; Entrenador, Ejercicios y Ajustes siguen arriba a la derecha en el móvil.
// (2-12) y: «yo quiero ver todo como todos lo ven… pero con mi ventanita de administrador abajo a la derecha del todo, para
// verificar a la gente que entre nueva». El admin ve la misma barra y, al final, «Admin» (con cuántos esperan).
const VISTAS = [
  { id: "hoy", nombre: "Hoy", ic: "hoy", abajo: true }, { id: "comunidad", nombre: "Comunidad", ic: "gente", abajo: true }, { id: "rutinas", nombre: "Rutinas", ic: "rutinas", abajo: true },
  { id: "progreso", nombre: "Progreso", ic: "progreso", abajo: true }, { id: "perfil", nombre: "Perfil", ic: "entrenador", abajo: true },
  { id: "entrenador", nombre: "Entrenador", ic: "chispa" }, { id: "ejercicios", nombre: "Ejercicios", ic: "ejercicios" }, { id: "ajustes", nombre: "Ajustes", ic: "ajustes" },
  { id: "admin", nombre: "Administración", corto: "Admin", ic: "escudo", soloAdmin: true, abajo: true },
];

/** cuenta: «dueno» (Manu, sus equipos) o «social» (alguien que entra con su Google; sus datos van en el servidor). */
export function FitApp({ cuenta = "dueno" }) {
  useState(() => { ponerModo(cuenta); });               // antes de leer nada: de quién son las claves de este dispositivo
  const [est, setEst] = useState(null); const estRef = useRef(null);
  // (2-12) RandomFit compartido: quién es en la comunidad (de /api/fit «yo»; la última respuesta se guarda por si no hay red)
  const [yo, setYo] = useState(() => { try { return JSON.parse(localStorage.getItem(cuenta === "social" ? "rf_yo_s" : "rf_yo") || "null"); } catch (e) { return null; } });
  const [admin, setAdmin] = useState(false), [dueno, setDueno] = useState(false);
  const [yoError, setYoError] = useState("");
  const [cuest, setCuest] = useState(null);           // null | "completo" | "perfil"
  const [cuestGuardando, setCuestGuardando] = useState(false), [cuestError, setCuestError] = useState("");
  const [fase, setFase] = useState("cargando");      // cargando | abierto | error
  const [aviso, setAviso] = useState("");
  const [sync, setSync] = useState("ok");            // ok | guardando | sin
  const [toastTxt, setToastTxt] = useState("");
  const [vista, setVista] = useState(() => {
    try { const v = localStorage.getItem("rf_vista") || "hoy";
      if (v === "historial") { localStorage.setItem("rf_progreso", "historial"); return "progreso"; }   // (2-12) el historial pasó a Progreso
      return VISTAS.some(x => x.id === v) ? v : "hoy"; } catch (e) { return "hoy"; } });
  const [caducada, setCaducada] = useState(() => cuenta === "social" && sesionCaducada());   // (22-12) hay que volver a entrar con Google
  const [enCurso, setEnCurso] = useState(() => leerEnCurso()); const enRef = useRef(enCurso);
  const [abierto, setAbierto] = useState(() => !!leerEnCurso());   // el entreno en marcha a pantalla completa
  const [resumen, setResumen] = useState(null);
  const [pideTaquilla, setPideTaquilla] = useState(null);   // (2-12) { rutina }: antes de empezar, el número de taquilla
  const [detalle, setDetalle] = useState(null);
  const [peso, setPeso] = useState(false);
  const [borrarCuenta, setBorrarCuenta] = useState(false);
  const [, tic] = useState(0);

  useEffect(() => { document.title = "RandomFit"; }, []);
  const toast = useCallback((t) => { setToastTxt(t); clearTimeout(toast._t); toast._t = setTimeout(() => setToastTxt(""), 3200); }, []);

  const tGuardar = useRef(null);
  const ponerEst = useCallback((e) => { estRef.current = e; setEst(e); }, []);
  // (22-12) baja lo nuevo y sube lo pendiente. Lo del dispositivo ya está escrito (cambiar): si falla, no se pierde nada
  const guardarYa = useCallback(async () => {
    clearTimeout(tGuardar.current);
    if (hayPendiente()) setSync("guardando");
    const r = await sincronizar(() => estRef.current, ponerEst);
    setSync(r.ok ? (hayPendiente() ? "guardando" : "ok") : "sin"); setAviso(r.ok ? "" : r.error || "");
    if (r.sesion && cuenta === "social") setCaducada(true); else if (r.ok) setCaducada(false);
    return r;
  }, [cuenta, ponerEst]);
  const sinSitio = useRef(false);
  const cambiar = useCallback((fn, msg) => {
    const nuevo = typeof fn === "function" ? fn(estRef.current) : fn;
    ponerEst(nuevo);
    const ok = guardarLocal(nuevo);                          // aquí y ahora: aunque cierre la app en este mismo segundo
    if (!ok && !sinSitio.current) { sinSitio.current = true; toast("Este dispositivo no tiene sitio para guardar: se sube a la nube, no cierres la app hasta que ponga «Al día»"); }
    else { if (ok) sinSitio.current = false; if (msg) toast(msg); }
    clearTimeout(tGuardar.current); setSync("guardando"); tGuardar.current = setTimeout(guardarYa, 800);
    return ok;
  }, [guardarYa, toast, ponerEst]);
  useEffect(() => { registrarCrearPropio((x) => cambiar(e => M.poner(e, "propios", x), "Ejercicio creado")); }, [cambiar]);

  const abrirApp = useCallback(async () => {
    // (22-12) con copia en este dispositivo se abre al instante y se sincroniza por detrás: antes esperaba a la red y, con una
    // raya de cobertura en el gimnasio, se quedaba en «Abriendo RandomFit…» hasta 25 s
    const local = leerLocal();
    if (local) { ponerEst(local); setFase("abierto"); guardarYa(); return; }
    setFase("cargando");
    const r = await guardarYa();
    if (!estRef.current) {
      // (1-12) sin nube también se entrena: se empieza con su rutina aquí y, al volver la conexión, se junta con la nube por id
      ponerEst(M.estadoVacio({ sinRutinas: cuenta === "social" })); guardarLocal(estRef.current);
      if (r.ok) guardarYa();
    }
    setFase("abierto");
    if (!r.ok) toast("Sin conexión: se guarda en este dispositivo y se sube al volver");
  }, [guardarYa, toast, ponerEst, cuenta]);
  useEffect(() => { abrirApp(); }, [abrirApp]);
  const mirarYo = useCallback(async () => {
    try {
      const j = await api("yo");
      setYo(j.usuario); setAdmin(!!j.admin); setDueno(!!j.dueno || (cuenta === "dueno" && !!j.admin && j.dueno === undefined)); setYoError("");
      try { localStorage.setItem(cuenta === "social" ? "rf_yo_s" : "rf_yo", JSON.stringify(j.usuario)); } catch (e) {}
      return j.usuario;
    } catch (e) { setYoError(e.message); if (e.sesion && cuenta === "social") setCaducada(true); return null; }
  }, [cuenta]);
  useEffect(() => { if (fase === "abierto") mirarYo(); }, [fase, mirarYo]);
  // (4.134.1) los vídeos de demostración de la rutina de hoy se bajan solos al abrir (al tocar un ejercicio ya están)
  let rutinaHoy = null; try { rutinaHoy = est && fase === "abierto" ? M.rutinaDeHoy(est) : null; } catch (e) {}
  const sexoDemo = ((est && est.perfil) || {}).sexo === "mujer" ? "mujer" : "hombre";
  const idsHoy = rutinaHoy ? (rutinaHoy.ejercicios || []).map(x => x.ej).join(",") : "";
  useEffect(() => { if (idsHoy) precargarDemos(idsHoy.split(","), sexoDemo); }, [idsHoy, sexoDemo]);
  // (2-12) el número rojo de «Admin»: cuántos esperan. Una consulta al abrir y al volver a la app o al panel (sin sondeos)
  const [pendientes, setPendientes] = useState(0);
  const mirarPendientes = useCallback(() => { api("admin_resumen").then(j => setPendientes(j.resumen.pendientes || 0)).catch(() => {}); }, []);
  useEffect(() => { if (!admin) return; mirarPendientes(); const vis = () => { if (!document.hidden) mirarPendientes(); };
    document.addEventListener("visibilitychange", vis); return () => document.removeEventListener("visibilitychange", vis); }, [admin, mirarPendientes]);
  // mientras espera a que Manu le acepte: se comprueba sola cada 30 s
  useEffect(() => { if (cuenta !== "social" || !yo || yo.estado !== "pendiente" || !yo.usuario) return; const t = setInterval(mirarYo, 30000); return () => clearInterval(t); }, [cuenta, yo, mirarYo]);
  // (2-12) él: «que la rutina de hoy que he hecho se suba automáticamente a la comunidad… todos los días que están hechos».
  // Todo entreno terminado y sin publicar se sube (del más viejo al más nuevo, con su hora real); queda apuntado en
  // est.publicados para no repetirlo. Solo la tarjeta: nunca peso corporal, notas ni taquilla. Se apaga en Ajustes.
  // (22-12) un entreno borrado sin cobertura se quedaba en la comunidad para siempre: se apunta y se quita al volver la red
  const quitarDelFeed = async (id) => {
    const K = "rf_despublicar" + (cuenta === "social" ? "_s" : ""); let l = []; try { l = JSON.parse(localStorage.getItem(K) || "[]"); } catch (e) {}
    if (id) l = [...new Set([...l, id])];
    for (const x of l.slice()) { try { await api("despublicar", { id: x }); l = l.filter(y => y !== x); } catch (e) { break; } }
    try { l.length ? localStorage.setItem(K, JSON.stringify(l)) : localStorage.removeItem(K); } catch (e) {}
  };
  const publicando = useRef(false);
  const [feedV, setFeedV] = useState(0);                       // al publicar algo, el feed se vuelve a cargar
  const publicarPendientes = useCallback(async () => {
    const e0 = estRef.current;
    if (yo && yo.usuario) await quitarDelFeed();
    if (publicando.current || !e0 || !yo || yo.estado !== "aprobado" || !yo.usuario || (e0.ajustes || {}).publicar === false) return;
    const faltan = () => M.terminados(estRef.current).filter(en => M.faltaPublicar(estRef.current, en)).slice(0, 40).reverse();
    if (!faltan().length) return;
    publicando.current = true;
    // (22-12) primero se pone de acuerdo con la nube: la app abre ya con la copia de aquí, y lo que se borró o se publicó desde
    // otro equipo no se puede volver a subir
    if (!(await guardarYa()).ok) { publicando.current = false; return; }
    const lista = faltan();
    const ok = {};
    for (const en of lista) {
      try { await api("publicar", { id: en.id, tarjeta: tarjetaDe(M, estRef.current, en, M.recordsNuevos(estRef.current, en)) }); ok[en.id] = Date.now(); }
      catch (err) { if (!err.red && !err.sesion) toast("No se pudo publicar en la comunidad: " + err.message); break; }   // sin red: se publica al volver
    }
    publicando.current = false;
    if (Object.keys(ok).length) { cambiar(e => ({ ...e, publicados: { ...(e.publicados || {}), ...ok } })); setFeedV(v => v + 1); }
  }, [yo, cambiar, toast, guardarYa]);   // eslint-disable-line
  useEffect(() => { if (fase === "abierto") publicarPendientes(); }, [fase, publicarPendientes]);
  useEffect(() => { const f = () => publicarPendientes(); window.addEventListener("online", f); return () => window.removeEventListener("online", f); }, [publicarPendientes]);
  const terminarCuestionario = async (c) => {
    setCuestGuardando(true); setCuestError("");
    try {
      const { usuario, nombre, maniqui, color, ...resto } = c;
      const j = await api("perfil_guardar", { usuario, nombre, maniqui, cuestionario: cuest === "perfil" ? undefined : resto });
      setYo(j.usuario); try { localStorage.setItem(cuenta === "social" ? "rf_yo_s" : "rf_yo", JSON.stringify(j.usuario)); } catch (e) {}
      if (cuest === "completo" || !cuest) cambiar(e => aplicarCuestionario(e, resto), "Tu rutina está lista");
      else cambiar(e => M.ponerObjeto(e, "perfil", { sexo: maniqui.sexo, ...(resto.altura ? { altura: Number(resto.altura) } : {}), ...(resto.fisico ? { fisico: resto.fisico } : {}) }), "Perfil guardado");
      // al momento, sin esperar: justo después del cuestionario es cuando alguien cierra la app
      clearTimeout(tGuardar.current); await guardarYa();
      setCuest(null);
    } catch (e) { setCuestError(e.message); }
    setCuestGuardando(false);
  };

  // traer lo de otros equipos y reintentar lo pendiente
  useEffect(() => {
    if (fase !== "abierto") return;
    const mirar = () => { if (!document.hidden) guardarYa(); };
    const t = setInterval(mirar, 45000);
    const vis = () => { if (!document.hidden || hayPendiente()) guardarYa(); }, online = () => guardarYa();   // al irse, lo pendiente sale ya
    document.addEventListener("visibilitychange", vis); window.addEventListener("online", online);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", online); };
  }, [fase, guardarYa]);
  useEffect(() => { if (!enCurso || abierto) return; const t = setInterval(() => tic(n => n + 1), 1000); return () => clearInterval(t); }, [enCurso, abierto]);

  const ir = (v) => { setVista(v); try { localStorage.setItem("rf_vista", v); } catch (e) {} const cu = document.querySelector(".rf-cuerpo"); if (cu) cu.scrollTop = 0; window.scrollTo(0, 0); };
  // acepta el entreno o una función sobre el último (cada toque se guarda en este dispositivo)
  const ponEnCurso = useCallback((x) => { const n = typeof x === "function" ? x(enRef.current) : x; if (n === enRef.current) return; enRef.current = n; setEnCurso(n); if (!guardarEnCurso(n)) toast("Este dispositivo no tiene sitio para guardar el entreno: libera espacio antes de cerrar la app"); }, [toast]);
  // (2-12) él: «cuando le das a empezar el entrenamiento, que te aparezca el número de taquilla para que no se te olvide, y
  // cuando lo termines que te lo recuerde»: primero la taquilla (se puede saltar), luego el entreno
  const empezar = (rutina) => {
    if (enCurso) { setAbierto(true); return; }
    setPideTaquilla({ rutina });
  };
  const arrancar = (rutina, taquilla) => {
    const en = M.nuevoEntreno(estRef.current, rutina, M.hoyISO(), taquilla);
    ponEnCurso(en); setAbierto(true); setPideTaquilla(null);
  };
  const terminar = () => {
    const en = enRef.current; if (!en) return;
    // solo se guardan las series marcadas (sin el objetivo ni el consejo del entrenador, que son de la pantalla)
    const { desc, crono, ultima, ...limpio } = en;
    const final = { ...limpio, fin: M.finDe(en), ejercicios: en.ejercicios
      .map(({ consejo, tono, ...x }) => ({ ...x, series: x.series.filter(s => s.hecha).map(({ objetivo, kgGuia, repsGuia, ...s }) => s) })).filter(x => x.series.length) };
    setResumen({ en: final, est: estRef.current });            // los récords se miran contra lo de antes
    // (15-12) y la rutina queda como la acabó (ejercicios y series), para empezar igual la próxima vez
    const rut = en.rutinaId && M.vivas(estRef.current.rutinas).find(r => r.id === en.rutinaId);
    const ok = cambiar(e => { const e2 = M.poner(e, "entrenos", final); return rut ? M.poner(e2, "rutinas", M.rutinaComoAcabo(rut, en)) : e2; });
    // el entreno a medias solo se olvida cuando el terminado ya está escrito
    if (ok) ponEnCurso(null); else { enRef.current = null; setEnCurso(null); }
    setAbierto(false);
    setTimeout(publicarPendientes, 300);                          // a la comunidad, solo
  };

  // (22-12) cerrar la sesión olvidaba también lo que aún no se había subido: primero se sube y, si no se puede, se dice
  const salir = async (preguntar) => {
    if (preguntar && !confirm("¿Cerrar la sesión en este dispositivo? Tus datos siguen guardados en tu cuenta.")) return;
    if (hayPendiente()) await guardarYa();
    if ((hayPendiente() || enRef.current) && !confirm(enRef.current ? "Tienes un entreno a medias: si sales, se pierde. ¿Salir igualmente?" : "Hay cambios sin subir y ahora no hay conexión: si sales, se pierden. ¿Salir igualmente?")) return;
    olvidarAqui(); salirSocial();   /* primero olvidar (con el modo aún puesto: claves «_s») */ try { localStorage.removeItem("rf_yo_s"); } catch (e) {} location.reload();
  };
  const entrarOtraVez = () => entrarGoogle().then(t => { if (t) location.reload(); }).catch(e => toast(e.message));
  const avisoSesion = caducada && <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "10px 12px", marginBottom: 12, borderRadius: 12, background: "rgba(251,191,36,.1)", border: "1px solid rgba(251,191,36,.4)", fontSize: tx(13.5), lineHeight: 1.45, color: "var(--text-2)" }}>
    <span style={{ flex: 1, minWidth: 180 }}><b style={{ color: "#FBBF24" }}>Tu sesión de Google ha caducado.</b> Puedes seguir entrenando: todo se guarda en este dispositivo y se sube al entrar.</span>
    <Boton peque tipo="naranja" onClick={entrarOtraVez}>Entrar de nuevo</Boton></div>;

  if (fase !== "abierto") return <><style>{ESTILOS}</style><div className="rf-app" style={{ alignItems: "center", justifyContent: "center", padding: 20 }}>
    {fase === "cargando" && <span style={{ color: "var(--text-3)" }}>Abriendo RandomFit…</span>}
    {fase === "error" && <Tarjeta style={{ maxWidth: 420 }}><Logo /><div style={{ color: ROJO, fontSize: tx(14) }}>{aviso}</div><Boton tipo="naranja" onClick={abrirApp}>Reintentar</Boton></Tarjeta>}
  </div></>;

  // (2-12) alguien nuevo: primero el cuestionario; luego, hasta que Manu le acepte, la espera
  if (cuest || (cuenta === "social" && yo && !yo.usuario))
    return <><style>{ESTILOS}</style><Cuestionario soloPerfil={cuest === "perfil"} inicial={cuest === "perfil" && yo ? { usuario: yo.usuario || "", nombre: yo.nombre || "", ...(yo.maniqui ? { avatar: yo.maniqui } : {}), sexo: (yo.maniqui || {}).sexo || (est.perfil || {}).sexo || "hombre", altura: (est.perfil || {}).altura || "", fisico: (est.perfil || {}).fisico || "" } : {}}
      onTerminar={terminarCuestionario} guardando={cuestGuardando} error={cuestError} /></>;
  if (cuenta === "social" && (!yo || yo.estado !== "aprobado")) return <><style>{ESTILOS}</style>
    <div className="rf-app" style={{ alignItems: "center", justifyContent: "center", padding: 24, flexDirection: "column", gap: 16, textAlign: "center" }}>
      <Logo tam={30} />
      {yo && <Avatar maniqui={yo.maniqui} tam={90} />}
      <div style={{ fontSize: tx(15), color: "var(--text-2)", maxWidth: 340, lineHeight: 1.55 }}>
        {avisoSesion}{!yo ? (yoError ? "No se pudo conectar con RandomFit: " + yoError : "Conectando…") : yo.estado === "rechazado" ? "Esta cuenta no tiene acceso a RandomFit." : <>Hola, <b style={{ color: "var(--text)" }}>{yo.nombre}</b>. Tu rutina ya está preparada. RandomFit es privado: en cuanto Manu acepte tu cuenta, entras.</>}</div>
      <div style={{ display: "flex", gap: 8 }}>
        <Boton tipo="naranja" onClick={mirarYo}>Comprobar ahora</Boton>
        <Boton tipo="nada" onClick={() => salir()}>Salir</Boton>
      </div>
    </div></>;

  const nombreVista = (VISTAS.find(v => v.id === vista) || VISTAS[0]).nombre;
  return (
    <><style>{ESTILOS}</style>
    <div className="rf-app">
      <nav className="rf-lado">
        <div style={{ padding: "4px 12px 18px" }}><Logo tam={21} /></div>
        {VISTAS.filter(v => !v.soloAdmin || admin).map(v => <button key={v.id} className={"rf-nav" + (vista === v.id ? " on" : "")} onClick={() => ir(v.id)}><Ic n={v.ic} />{v.nombre}</button>)}
      </nav>
      <div className="rf-cuerpo">
        <header className="rf-cabecera">
          <span className="rf-solo-movil" style={{ flex: 1 }}><Logo tam={19} /></span>
          <span style={{ flex: 1 }} className="rf-solo-pc" />
          <span style={{ fontSize: tx(12), color: sync === "sin" ? ROJO : "var(--text-3)", display: "flex", alignItems: "center", gap: 5 }} title={sync === "sin" ? "Se guarda en este dispositivo y se subirá al volver la conexión" + (aviso ? " (" + aviso + ")" : "") : "Guardado en tu nube privada"}>
            <Ic n="nube" tam={15} />{sync === "guardando" ? "Guardando…" : sync === "sin" ? (caducada ? "Sin sesión" : "Sin conexión") : <span className="rf-aldia">Al día</span>}</span>
          <span className="rf-solo-movil" style={{ display: "flex", gap: 2 }}>
            <button onClick={() => ir("entrenador")} title="Entrenador" style={{ padding: 6, color: vista === "entrenador" ? NARANJA : "var(--text-2)" }}><Ic n="chispa" /></button>
            <button onClick={() => ir("ejercicios")} title="Ejercicios" style={{ padding: 6, color: vista === "ejercicios" ? NARANJA : "var(--text-2)" }}><Ic n="ejercicios" /></button>
            <button onClick={() => ir("ajustes")} title="Ajustes" style={{ padding: 6, color: vista === "ajustes" ? NARANJA : "var(--text-2)" }}><Ic n="ajustes" /></button>
          </span>
        </header>
        <main className="rf-contenido">
          {avisoSesion}
          <h1 style={{ fontSize: 22, margin: "2px 0 14px", fontWeight: 800, fontFamily: "Sora, Inter, sans-serif" }}>{nombreVista}</h1>
          {vista === "comunidad" && (yo && yo.usuario ? <Comunidad key={feedV} yo={yo} admin={admin} toast={toast} irAdmin={() => ir("admin")} />
            : <Tarjeta titulo="Comunidad"><div style={{ fontSize: tx(14), color: "var(--text-2)", lineHeight: 1.5 }}>{yoError ? "No se pudo conectar con la comunidad: " + yoError : "Crea tu perfil (usuario y maniquí) para salir en el feed y ver el de los demás."}</div>
              {!yoError && <Boton tipo="naranja" onClick={() => setCuest("perfil")} style={{ alignSelf: "flex-start" }}>Crear mi perfil</Boton>}{yoError && <Boton onClick={mirarYo} style={{ alignSelf: "flex-start" }}>Reintentar</Boton>}</Tarjeta>)}
          {vista === "admin" && (admin ? <PanelAdmin toast={toast} yo={yo} onCambio={setPendientes} dueno={dueno} /> : <Tarjeta><div style={{ fontSize: tx(14), color: "var(--text-2)" }}>Solo para el administrador.</div></Tarjeta>)}
          {vista === "hoy" && <Hoy est={est} empezar={empezar} enCurso={!!enCurso} ir={ir} abrirEntreno={setDetalle} apuntarPeso={() => setPeso(true)} />}
          {vista === "rutinas" && <Rutinas est={est} cambiar={cambiar} empezar={empezar} enCurso={!!enCurso} toast={toast} />}
          {vista === "progreso" && <Progreso est={est} cambiar={cambiar} apuntarPeso={() => setPeso(true)} abrirEntreno={setDetalle} />}
          {vista === "perfil" && <Perfil est={est} yo={yo} admin={admin} abrirEntreno={setDetalle} editar={() => setCuest("perfil")} ir={ir} toast={toast} />}
          {vista === "entrenador" && <Entrenador est={est} cambiar={cambiar} />}
          {vista === "ejercicios" && <Ejercicios est={est} cambiar={cambiar} />}
          {vista === "ajustes" && <>
            {yo && yo.usuario && <Tarjeta titulo="Tu perfil en la comunidad" style={{ marginBottom: 12 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <Avatar maniqui={yo.maniqui} tam={56} />
                <div style={{ flex: 1, minWidth: 0 }}><Nombre u={yo} estilo={{ fontWeight: 800, fontSize: 16 }} /><div style={{ fontSize: tx(13), color: "var(--text-3)" }}>@{yo.usuario}</div></div>
                <Boton peque onClick={() => setCuest("perfil")}>Cambiar</Boton>
              </div>
              {admin && <Boton icono="escudo" onClick={() => ir("admin")} style={{ alignSelf: "flex-start" }}>Panel de administrador</Boton>}
              <label style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: tx(14), color: "var(--text-2)", lineHeight: 1.4 }}>
                <input type="checkbox" style={{ width: 18, height: 18, flex: "none", marginTop: 1 }} checked={(est.ajustes || {}).publicar !== false} onChange={e => cambiar(x => M.ponerObjeto(x, "ajustes", { publicar: e.target.checked }))} />
                Publicar mis entrenos en el feed al terminarlos</label>
              {cuenta === "social" && <Boton tipo="nada" onClick={() => salir(true)} style={{ alignSelf: "flex-start" }}>Cerrar sesión</Boton>}
              {cuenta === "social" && !dueno && <Boton tipo="rojo" icono="basura" onClick={() => setBorrarCuenta(true)} style={{ alignSelf: "flex-start" }}>Borrar mi cuenta</Boton>}
            </Tarjeta>}
            <Ajustes est={est} cambiar={cambiar} sync={sync} toast={toast} /></>}
        </main>
      </div>
      <nav className={"rf-abajo" + (admin ? " seis" : "")}>
        {VISTAS.filter(v => v.abajo && (!v.soloAdmin || admin)).map(v => <button key={v.id} className={vista === v.id ? "on" : ""} onClick={() => ir(v.id)} style={{ position: "relative" }}><Ic n={v.ic} tam={21} /><span>{v.corto || v.nombre}</span>
          {v.id === "admin" && pendientes > 0 && <b style={{ position: "absolute", top: 0, left: "calc(50% + 6px)", minWidth: 17, height: 17, padding: "0 4px", boxSizing: "border-box", borderRadius: 99, background: ROJO, color: "#fff", fontSize: tx(10.5), lineHeight: "17px", textAlign: "center" }}>{pendientes}</b>}</button>)}
      </nav>
      {enCurso && !abierto && <button className="rf-marcha" onClick={() => setAbierto(true)}>
        <Ic n="play" tam={18} relleno color="#1a0b00" /><span style={{ flex: 1, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{enCurso.nombre}</span>
        {enCurso.desc && enCurso.desc.fin > Date.now() && <span style={{ fontVariantNumeric: "tabular-nums", background: "#1a0b00", color: NARANJA, borderRadius: 8, padding: "3px 8px", whiteSpace: "nowrap" }}>{enCurso.desc.etiqueta || "Descanso"} {mmss((enCurso.desc.fin - Date.now()) / 1000)}</span>}
        <span style={{ fontVariantNumeric: "tabular-nums" }}>{mmss((Date.now() - enCurso.inicio) / 1000)}</span></button>}
      {enCurso && <VigiaDescanso en={enCurso} cambiar={ponEnCurso} toast={toast} />}
      {pideTaquilla && <Pregunta titulo="¿Número de taquilla?" texto="Te lo enseño durante el entreno y te lo recuerdo al terminar." numerico placeholder="Por ejemplo 23"
        aceptar="Empezar" onCerrar={() => setPideTaquilla(null)} onAceptar={(v) => arrancar(pideTaquilla.rutina, v)}
        extra={<Boton tipo="nada" onClick={() => arrancar(pideTaquilla.rutina, "")}>Empezar sin taquilla</Boton>} />}
      {enCurso && abierto && <EntrenoEnMarcha est={est} en={enCurso} cambiar={ponEnCurso} cambiarEst={cambiar} toast={toast} onMinimizar={() => setAbierto(false)}
        onTerminar={terminar} onDescartar={() => { ponEnCurso(null); setAbierto(false); toast("Entreno cancelado: no se ha guardado nada"); }} />}
      {resumen && <ResumenEntreno est={resumen.est} en={resumen.en} onCerrar={() => setResumen(null)} />}
      {detalle && <DetalleEntreno est={est} en={detalle} cambiar={cambiar} onCerrar={() => setDetalle(null)} onBorrado={(en) => { if (yo && yo.usuario) quitarDelFeed(en.id); }}
        onCorregido={(en) => { setDetalle(en); cambiar(e => M.poner(e, "entrenos", en), "Entreno corregido"); setTimeout(publicarPendientes, 300); }} />}
      {/* (2-12) él: «una opción en cuenta de borrar la cuenta, y que ese correo se quede liberado para poder crear otra» */}
      {borrarCuenta && <Pregunta titulo="Borrar mi cuenta" aceptar="Borrar para siempre" placeholder="BORRAR" onCerrar={() => setBorrarCuenta(false)}
        texto="Se borran tu perfil, tus rutinas, tus entrenos, tus publicaciones, tus likes y tus comentarios. No se puede deshacer. Tu correo queda libre: si vuelves a entrar con él, empiezas de cero. Escribe BORRAR para confirmarlo."
        onAceptar={async (v) => { if (v.trim().toUpperCase() !== "BORRAR") { toast("Escribe BORRAR para confirmarlo"); return; }
          try { await api("borrar_cuenta", { confirmar: "BORRAR" }); } catch (e) { toast(e.message); return; }
          olvidarAqui(); salirSocial();   /* primero olvidar (con el modo aún puesto: claves «_s») */ try { ["rf_yo_s", "rf_vista", "rf_progreso"].forEach(k => localStorage.removeItem(k)); } catch (e) {}
          alert("Tu cuenta de RandomFit se ha borrado."); location.reload(); }} />}
      {peso && <ApuntarPeso est={est} cambiar={cambiar} onCerrar={() => setPeso(false)} />}
      {toastTxt && <div className="rf-toast" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(150px + env(safe-area-inset-bottom,0px))", zIndex: 400, background: "var(--card-2)", border: "1px solid var(--border-2)", borderRadius: 12, padding: "10px 16px", fontSize: tx(14), fontWeight: 600, boxShadow: "var(--sombra-2)", maxWidth: "90vw", textAlign: "center" }}>{toastTxt}</div>}
    </div></>);
}
