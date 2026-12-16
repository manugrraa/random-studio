/* RandomFit (1-12): su gimnasio, dentro de RandomStudio. Él: «como RandomCash, una aplicación aparte… copiar Hevy… pero
 * privada» (sin red social; el perfil se queda para ver el progreso). Ventana propia en el PC (#fit) y su propio icono en
 * el móvil (fit.html), que es donde se usa: en el gimnasio, entre series. Manual: app/manuales/randomfit.md */
import React from "react";
import * as M from "./modelo";
import { cargar, guardar, guardarEnCurso, hayNuevoEnNube, leerEnCurso, traerNube } from "./nube";
import { Boton, Ic, Logo, mmss, NARANJA, Pregunta, ROJO, Tarjeta } from "./ui";
import { Ajustes, ApuntarPeso, DetalleEntreno, Ejercicios, Entrenador, Hoy, Progreso, registrarCrearPropio, Rutinas } from "./vistas";
import { Perfil } from "./perfil";
import { EntrenoEnMarcha, ResumenEntreno } from "./entreno";
import { Avatar, Comunidad } from "./comunidad";
import { Nombre } from "./avatar";
import { PanelAdmin } from "./admin";
import { Cuestionario } from "./cuestionario";
import { aplicarCuestionario } from "./generador";
import { api, salirSocial, tarjetaDe } from "./social";
import { olvidarAqui } from "./nube";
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
@media (max-width: 380px){ .rf-fila{grid-template-columns:32px minmax(46px,1fr) minmax(48px,1fr) minmax(42px,.9fr) 34px 40px;gap:4px} }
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
  const [enCurso, setEnCurso] = useState(() => leerEnCurso());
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
  const guardarYa = useCallback(async () => {
    if (!estRef.current) return;
    setSync("guardando");
    const antes = estRef.current, r = await guardar(antes);
    if (r.ok) { if (r.juntado && estRef.current === antes) { estRef.current = r.est; setEst(r.est); } setSync("ok"); } else setSync("sin");
  }, []);
  const cambiar = useCallback((fn, msg) => {
    const nuevo = typeof fn === "function" ? fn(estRef.current) : fn;
    estRef.current = nuevo; setEst(nuevo); if (msg) toast(msg);
    clearTimeout(tGuardar.current); setSync("guardando"); tGuardar.current = setTimeout(guardarYa, 800);
  }, [guardarYa, toast]);
  useEffect(() => { registrarCrearPropio((x) => cambiar(e => M.poner(e, "propios", x), "Ejercicio creado")); }, [cambiar]);

  const abrirApp = useCallback(async () => {
    setFase("cargando");
    const r = await cargar();
    let e = r.est;
    // (1-12) sin nube también se entrena (el gimnasio sin cobertura, o el servidor sin desplegar): se empieza con su rutina
    // aquí y, al volver la conexión, se junta con la nube por id (las rutinas iniciales tienen ids fijos: no se duplican)
    if (!e) e = cuenta === "social" ? M.estadoVacio({ sinRutinas: true }) : M.estadoVacio();
    estRef.current = e; setEst(e); setFase("abierto");
    if (r.sinConexion) { setSync("sin"); setAviso(r.error || ""); toast("Sin conexión: se guarda en este dispositivo y se sube al volver"); }
    else if (r.subir || r.nuevo) guardarYa();
  }, [guardarYa, toast]);
  useEffect(() => { abrirApp(); }, [abrirApp]);
  const mirarYo = useCallback(async () => {
    try {
      const j = await api("yo");
      setYo(j.usuario); setAdmin(!!j.admin); setDueno(!!j.dueno || (cuenta === "dueno" && !!j.admin && j.dueno === undefined)); setYoError("");
      try { localStorage.setItem(cuenta === "social" ? "rf_yo_s" : "rf_yo", JSON.stringify(j.usuario)); } catch (e) {}
      return j.usuario;
    } catch (e) { setYoError(e.message); if (e.sesion && cuenta === "social") { salirSocial(); location.reload(); } return null; }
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
  const publicando = useRef(false);
  const [feedV, setFeedV] = useState(0);                       // al publicar algo, el feed se vuelve a cargar
  const publicarPendientes = useCallback(async () => {
    const e0 = estRef.current;
    if (publicando.current || !e0 || !yo || yo.estado !== "aprobado" || !yo.usuario || (e0.ajustes || {}).publicar === false) return;
    const hechos = e0.publicados || {};
    const lista = M.terminados(e0).filter(en => !hechos[en.id]).slice(0, 40).reverse();
    if (!lista.length) return;
    publicando.current = true;
    const ok = {};
    for (const en of lista) {
      try { await api("publicar", { id: en.id, tarjeta: tarjetaDe(M, estRef.current, en, M.recordsNuevos(estRef.current, en)) }); ok[en.id] = Date.now(); }
      catch (err) { toast("No se pudo publicar en la comunidad: " + err.message); break; }
    }
    publicando.current = false;
    if (Object.keys(ok).length) { cambiar(e => ({ ...e, publicados: { ...(e.publicados || {}), ...ok } })); setFeedV(v => v + 1); }
  }, [yo, cambiar, toast]);
  useEffect(() => { if (fase === "abierto") publicarPendientes(); }, [fase, publicarPendientes]);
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
    const mirar = async () => { if (document.hidden) return; if (await hayNuevoEnNube()) { const e = await traerNube(estRef.current).catch(() => null); if (e) { estRef.current = e; setEst(e); setSync("ok"); } } };
    const t = setInterval(mirar, 45000), t2 = setInterval(() => { if (sync === "sin") guardarYa(); }, 60000);
    const vis = () => { if (!document.hidden) mirar(); }; const online = () => guardarYa();
    document.addEventListener("visibilitychange", vis); window.addEventListener("online", online);
    return () => { clearInterval(t); clearInterval(t2); document.removeEventListener("visibilitychange", vis); window.removeEventListener("online", online); };
  }, [fase, sync, guardarYa]);
  useEffect(() => { if (!enCurso || abierto) return; const t = setInterval(() => tic(n => n + 1), 1000); return () => clearInterval(t); }, [enCurso, abierto]);

  const ir = (v) => { setVista(v); try { localStorage.setItem("rf_vista", v); } catch (e) {} const cu = document.querySelector(".rf-cuerpo"); if (cu) cu.scrollTop = 0; window.scrollTo(0, 0); };
  // acepta el entreno o una función sobre el último (cada toque se guarda en este dispositivo)
  const ponEnCurso = useCallback((x) => { setEnCurso(prev => { const n = typeof x === "function" ? x(prev) : x; guardarEnCurso(n); return n; }); }, []);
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
    // solo se guardan las series marcadas (sin el objetivo ni el consejo del entrenador, que son de la pantalla)
    const final = { ...enCurso, fin: Date.now(), ejercicios: enCurso.ejercicios
      .map(({ consejo, tono, ...x }) => ({ ...x, series: x.series.filter(s => s.hecha).map(({ objetivo, kgGuia, repsGuia, ...s }) => s) })).filter(x => x.series.length) };
    setResumen({ en: final, est: estRef.current });            // los récords se miran contra lo de antes
    // (15-12) y la rutina queda como la acabó (ejercicios y series), para empezar igual la próxima vez
    const rut = enCurso.rutinaId && M.vivas(estRef.current.rutinas).find(r => r.id === enCurso.rutinaId);
    cambiar(e => { const e2 = M.poner(e, "entrenos", final); return rut ? M.poner(e2, "rutinas", M.rutinaComoAcabo(rut, enCurso)) : e2; });
    ponEnCurso(null); setAbierto(false);
    setTimeout(publicarPendientes, 300);                          // a la comunidad, solo
  };

  if (fase !== "abierto") return <><style>{ESTILOS}</style><div className="rf-app" style={{ alignItems: "center", justifyContent: "center", padding: 20 }}>
    {fase === "cargando" && <span style={{ color: "var(--text-3)" }}>Abriendo RandomFit…</span>}
    {fase === "error" && <Tarjeta style={{ maxWidth: 420 }}><Logo /><div style={{ color: ROJO, fontSize: 14 }}>{aviso}</div><Boton tipo="naranja" onClick={abrirApp}>Reintentar</Boton></Tarjeta>}
  </div></>;

  // (2-12) alguien nuevo: primero el cuestionario; luego, hasta que Manu le acepte, la espera
  if (cuest || (cuenta === "social" && yo && !yo.usuario))
    return <><style>{ESTILOS}</style><Cuestionario soloPerfil={cuest === "perfil"} inicial={cuest === "perfil" && yo ? { usuario: yo.usuario || "", nombre: yo.nombre || "", ...(yo.maniqui ? { avatar: yo.maniqui } : {}), sexo: (yo.maniqui || {}).sexo || (est.perfil || {}).sexo || "hombre", altura: (est.perfil || {}).altura || "", fisico: (est.perfil || {}).fisico || "" } : {}}
      onTerminar={terminarCuestionario} guardando={cuestGuardando} error={cuestError} /></>;
  if (cuenta === "social" && (!yo || yo.estado !== "aprobado")) return <><style>{ESTILOS}</style>
    <div className="rf-app" style={{ alignItems: "center", justifyContent: "center", padding: 24, flexDirection: "column", gap: 16, textAlign: "center" }}>
      <Logo tam={30} />
      {yo && <Avatar maniqui={yo.maniqui} tam={90} />}
      <div style={{ fontSize: 15, color: "var(--text-2)", maxWidth: 340, lineHeight: 1.55 }}>
        {!yo ? (yoError ? "No se pudo conectar con RandomFit: " + yoError : "Conectando…") : yo.estado === "rechazado" ? "Esta cuenta no tiene acceso a RandomFit." : <>Hola, <b style={{ color: "var(--text)" }}>{yo.nombre}</b>. Tu rutina ya está preparada. RandomFit es privado: en cuanto Manu acepte tu cuenta, entras.</>}</div>
      <div style={{ display: "flex", gap: 8 }}>
        <Boton tipo="naranja" onClick={mirarYo}>Comprobar ahora</Boton>
        <Boton tipo="nada" onClick={() => { olvidarAqui(); salirSocial();   /* primero olvidar (con el modo aún puesto: claves «_s») */ try { localStorage.removeItem("rf_yo_s"); } catch (e) {} location.reload(); }}>Salir</Boton>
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
          <span style={{ fontSize: 12, color: sync === "sin" ? ROJO : "var(--text-3)", display: "flex", alignItems: "center", gap: 5 }} title={sync === "sin" ? "Se guarda en este dispositivo y se subirá al volver la conexión" + (aviso ? " (" + aviso + ")" : "") : "Guardado en tu nube privada"}>
            <Ic n="nube" tam={15} />{sync === "guardando" ? "Guardando…" : sync === "sin" ? "Sin conexión" : "Al día"}</span>
          <span className="rf-solo-movil" style={{ display: "flex", gap: 2 }}>
            <button onClick={() => ir("entrenador")} title="Entrenador" style={{ padding: 6, color: vista === "entrenador" ? NARANJA : "var(--text-2)" }}><Ic n="chispa" /></button>
            <button onClick={() => ir("ejercicios")} title="Ejercicios" style={{ padding: 6, color: vista === "ejercicios" ? NARANJA : "var(--text-2)" }}><Ic n="ejercicios" /></button>
            <button onClick={() => ir("ajustes")} title="Ajustes" style={{ padding: 6, color: vista === "ajustes" ? NARANJA : "var(--text-2)" }}><Ic n="ajustes" /></button>
          </span>
        </header>
        <main className="rf-contenido">
          <h1 style={{ fontSize: 22, margin: "2px 0 14px", fontWeight: 800, fontFamily: "Sora, Inter, sans-serif" }}>{nombreVista}</h1>
          {vista === "comunidad" && (yo && yo.usuario ? <Comunidad key={feedV} yo={yo} admin={admin} toast={toast} irAdmin={() => ir("admin")} />
            : <Tarjeta titulo="Comunidad"><div style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.5 }}>{yoError ? "No se pudo conectar con la comunidad: " + yoError : "Crea tu perfil (usuario y maniquí) para salir en el feed y ver el de los demás."}</div>
              {!yoError && <Boton tipo="naranja" onClick={() => setCuest("perfil")} style={{ alignSelf: "flex-start" }}>Crear mi perfil</Boton>}{yoError && <Boton onClick={mirarYo} style={{ alignSelf: "flex-start" }}>Reintentar</Boton>}</Tarjeta>)}
          {vista === "admin" && (admin ? <PanelAdmin toast={toast} yo={yo} onCambio={setPendientes} dueno={dueno} /> : <Tarjeta><div style={{ fontSize: 14, color: "var(--text-2)" }}>Solo para el administrador.</div></Tarjeta>)}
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
                <div style={{ flex: 1, minWidth: 0 }}><Nombre u={yo} estilo={{ fontWeight: 800, fontSize: 16 }} /><div style={{ fontSize: 13, color: "var(--text-3)" }}>@{yo.usuario}</div></div>
                <Boton peque onClick={() => setCuest("perfil")}>Cambiar</Boton>
              </div>
              {admin && <Boton icono="escudo" onClick={() => ir("admin")} style={{ alignSelf: "flex-start" }}>Panel de administrador</Boton>}
              <label style={{ display: "flex", alignItems: "flex-start", gap: 10, fontSize: 14, color: "var(--text-2)", lineHeight: 1.4 }}>
                <input type="checkbox" style={{ width: 18, height: 18, flex: "none", marginTop: 1 }} checked={(est.ajustes || {}).publicar !== false} onChange={e => cambiar(x => M.ponerObjeto(x, "ajustes", { publicar: e.target.checked }))} />
                Publicar mis entrenos en el feed al terminarlos</label>
              {cuenta === "social" && <Boton tipo="nada" onClick={() => { if (!confirm("¿Cerrar la sesión en este dispositivo? Tus datos siguen guardados en tu cuenta.")) return; olvidarAqui(); salirSocial();   /* primero olvidar (con el modo aún puesto: claves «_s») */ try { localStorage.removeItem("rf_yo_s"); } catch (e) {} location.reload(); }} style={{ alignSelf: "flex-start" }}>Cerrar sesión</Boton>}
              {cuenta === "social" && !dueno && <Boton tipo="rojo" icono="basura" onClick={() => setBorrarCuenta(true)} style={{ alignSelf: "flex-start" }}>Borrar mi cuenta</Boton>}
            </Tarjeta>}
            <Ajustes est={est} cambiar={cambiar} sync={sync} toast={toast} /></>}
        </main>
      </div>
      <nav className={"rf-abajo" + (admin ? " seis" : "")}>
        {VISTAS.filter(v => v.abajo && (!v.soloAdmin || admin)).map(v => <button key={v.id} className={vista === v.id ? "on" : ""} onClick={() => ir(v.id)} style={{ position: "relative" }}><Ic n={v.ic} tam={21} /><span>{v.corto || v.nombre}</span>
          {v.id === "admin" && pendientes > 0 && <b style={{ position: "absolute", top: 0, left: "calc(50% + 6px)", minWidth: 17, height: 17, padding: "0 4px", boxSizing: "border-box", borderRadius: 99, background: ROJO, color: "#fff", fontSize: 10.5, lineHeight: "17px", textAlign: "center" }}>{pendientes}</b>}</button>)}
      </nav>
      {enCurso && !abierto && <button className="rf-marcha" onClick={() => setAbierto(true)}>
        <Ic n="play" tam={18} relleno color="#1a0b00" /><span style={{ flex: 1, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{enCurso.nombre}</span>
        <span style={{ fontVariantNumeric: "tabular-nums" }}>{mmss((Date.now() - enCurso.inicio) / 1000)}</span></button>}
      {pideTaquilla && <Pregunta titulo="¿Número de taquilla?" texto="Te lo enseño durante el entreno y te lo recuerdo al terminar." numerico placeholder="Por ejemplo 23"
        aceptar="Empezar" onCerrar={() => setPideTaquilla(null)} onAceptar={(v) => arrancar(pideTaquilla.rutina, v)}
        extra={<Boton tipo="nada" onClick={() => arrancar(pideTaquilla.rutina, "")}>Empezar sin taquilla</Boton>} />}
      {enCurso && abierto && <EntrenoEnMarcha est={est} en={enCurso} cambiar={ponEnCurso} cambiarEst={cambiar} toast={toast} onMinimizar={() => setAbierto(false)}
        onTerminar={terminar} onDescartar={() => { ponEnCurso(null); setAbierto(false); toast("Entreno cancelado: no se ha guardado nada"); }} />}
      {resumen && <ResumenEntreno est={resumen.est} en={resumen.en} onCerrar={() => setResumen(null)} />}
      {detalle && <DetalleEntreno est={est} en={detalle} cambiar={cambiar} onCerrar={() => setDetalle(null)} onBorrado={(en) => { if (yo && yo.usuario) api("despublicar", { id: en.id }).catch(() => {}); }} />}
      {/* (2-12) él: «una opción en cuenta de borrar la cuenta, y que ese correo se quede liberado para poder crear otra» */}
      {borrarCuenta && <Pregunta titulo="Borrar mi cuenta" aceptar="Borrar para siempre" placeholder="BORRAR" onCerrar={() => setBorrarCuenta(false)}
        texto="Se borran tu perfil, tus rutinas, tus entrenos, tus publicaciones, tus likes y tus comentarios. No se puede deshacer. Tu correo queda libre: si vuelves a entrar con él, empiezas de cero. Escribe BORRAR para confirmarlo."
        onAceptar={async (v) => { if (v.trim().toUpperCase() !== "BORRAR") { toast("Escribe BORRAR para confirmarlo"); return; }
          try { await api("borrar_cuenta", { confirmar: "BORRAR" }); } catch (e) { toast(e.message); return; }
          olvidarAqui(); salirSocial();   /* primero olvidar (con el modo aún puesto: claves «_s») */ try { ["rf_yo_s", "rf_vista", "rf_progreso"].forEach(k => localStorage.removeItem(k)); } catch (e) {}
          alert("Tu cuenta de RandomFit se ha borrado."); location.reload(); }} />}
      {peso && <ApuntarPeso est={est} cambiar={cambiar} onCerrar={() => setPeso(false)} />}
      {toastTxt && <div style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(150px + env(safe-area-inset-bottom,0px))", zIndex: 400, background: "var(--card-2)", border: "1px solid var(--border-2)", borderRadius: 12, padding: "10px 16px", fontSize: 14, fontWeight: 600, boxShadow: "var(--sombra-2)", maxWidth: "90vw", textAlign: "center" }}>{toastTxt}</div>}
    </div></>);
}
