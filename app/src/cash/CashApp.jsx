/* RandomCash (30-11): sus cuentas, dentro de RandomStudio. Ventana propia en el PC (#cash) y su propio icono en el móvil
 * (cash.html). Todo cifrado con su PIN (cripto.js); la nube del Studio solo guarda el bloque cifrado (nube.js).
 * SOLO LECTURA del dinero: aquí no hay nada que pueda mover un euro. Manual: app/manuales/randomcash.md */
import React from "react";
import * as M from "./modelo";
import { abrirCaja, abrirConFaceId, activarFaceId, cambiarCodigo, cambiarPin, cifrarDatos, crearCaja, descifrarDatos, hayFaceId, puedeFaceId, quitarFaceId, resumen } from "./cripto";
import { abrirDatos, bancoApi, cabeceraNueva, cargarDoc, guardar, hayNuevoEnNube, olvidarAqui, traerNube } from "./nube";
import { abrirDelServidor } from "./cripto";
import { aArchivo, deArchivo, guardarCopia, leerCopia, listarCopias } from "./copias";
import { Boton, Campo, Entrada, estiloInput, guardarArchivo, Logo, Selector, Tarjeta, useMovil, VERDE, ROJO, Ventana } from "./ui";
import { Bienvenida, Cuentas, EditarMov, filtrarMovs, EditarSub, Informes, Inicio, Movimientos, Suscripciones } from "./vistas";
import { AvisosTarjeta, Metas } from "./vistas3";
import { Balance } from "./vistas4";
import { VERSION_CASH } from "./version";
import { ReportarProblema } from "../reportes_app";   // (1.3.0) contesta Maggi
import { ApuntarMovil, BarraMovil, ESTILOS_MOVIL, FichaMovil, Icono, InicioMovil, MasMovil, MovimientosMovil } from "./movil";
const { useState, useEffect, useRef, useCallback } = React;

const BLOQUEO_MS = 5 * 60000;          // sin tocar nada 5 min (o 2 min en segundo plano): se bloquea
const ESTILOS = `
.rc-app{min-height:100dvh;background:var(--bg);color:var(--text);font-family:Inter,system-ui,sans-serif;display:flex}
.rc-app button{background:none;border:none;color:inherit;font:inherit;cursor:pointer}
.rc-lado{width:220px;flex:none;border-right:1px solid var(--border);background:var(--bg-2);padding:18px 12px;display:flex;flex-direction:column;gap:4px;position:sticky;top:0;height:100dvh;box-sizing:border-box}
.rc-nav{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:11px;font-size:14.5px;font-weight:600;color:var(--text-2);text-align:left}
.rc-nav.on{background:rgba(34,197,94,.12);color:${VERDE}}
.rc-cuerpo{flex:1;min-width:0;display:flex;flex-direction:column}
.rc-cabecera{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:8px;padding:calc(10px + env(safe-area-inset-top,0px)) 16px 10px;background:var(--header-bg);backdrop-filter:blur(14px);border-bottom:1px solid var(--border)}
.rc-contenido{padding:16px;max-width:1180px;width:100%;margin:0 auto;box-sizing:border-box;padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
.rc-rejilla{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.rc-abajo{display:none}
.rc-mas{position:fixed;right:20px;bottom:calc(24px + env(safe-area-inset-bottom,0px));width:56px;height:56px;border-radius:18px;background:${VERDE}!important;color:#04150a!important;font-size:30px!important;font-weight:800!important;box-shadow:0 10px 30px rgba(34,197,94,.35);z-index:30}
@media (max-width: 460px){ .rc-sync-txt{display:none} }
html,body{overscroll-behavior:none}
.rc-fuera{box-sizing:border-box}
.rc-fuera > *{margin:auto}
@media (max-width: 820px){
  /* (1-12) en el iPhone la pagina no se mueve: solo se desplaza el contenido, asi la barra de abajo no baila al arrastrar */
  .rc-app{height:100dvh;overflow:hidden}
  .rc-app.rc-fuera{overflow-y:auto;overflow-x:hidden}
  .rc-cuerpo{height:100dvh;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior-y:contain}
  .rc-lado{display:none}
  .rc-rejilla{grid-template-columns:minmax(0,1fr)}
  .rc-abajo{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:40;background:var(--bg-2);border-top:1px solid var(--border);padding:6px 4px calc(6px + env(safe-area-inset-bottom,0px))}
  .rc-abajo button{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;font-size:10.5px;font-weight:600;color:var(--text-3);padding:4px 0}
  .rc-abajo button.on{color:${VERDE}}
  .rc-abajo .ic{font-size:20px}
  .rc-mas{bottom:calc(78px + env(safe-area-inset-bottom,0px))}
}
@media (min-width: 821px){ .rc-solo-movil > *{display:none} .rc-fondo-ventana{align-items:center!important} .rc-ventana{border-radius:20px!important} }
`;
const VISTAS = [
  { id: "inicio", nombre: "Inicio", ic: "🏠" }, { id: "movs", nombre: "Movimientos", corto: "Movs", ic: "📋" }, { id: "balance", nombre: "Balance", ic: "⚖️" }, { id: "subs", nombre: "Suscripciones", corto: "Suscrip.", ic: "🔁" }, { id: "metas", nombre: "Metas", ic: "🎯" },
  { id: "informes", nombre: "Informes", ic: "📊" }, { id: "cuentas", nombre: "Cuentas", ic: "🏦" }, { id: "ajustes", nombre: "Ajustes", ic: "⚙️" },
];

export function CashApp() {
  const [fase, setFase] = useState("cargando");      // cargando | crear | codigo | bloqueado | abierto | error
  const [carga, setCarga] = useState(null);          // lo cifrado: { doc, local, nube } (nube.js › cargarDoc)
  const [tapado, setTapado] = useState(false);       // en segundo plano se tapan las cifras (la foto del cambio de apps)
  const [aviso, setAviso] = useState("");
  const [codigo, setCodigo] = useState("");          // el de recuperación, solo al crear
  const clave = useRef(null), cabecera = useRef(null);
  const [est, setEst] = useState(null); const estRef = useRef(null);
  const [sync, setSync] = useState("ok");            // ok | guardando | sin
  const [toastTxt, setToastTxt] = useState("");
  const [oculto, setOculto] = useState(() => { try { return localStorage.getItem("rc_oculto") === "1"; } catch (e) { return false; } });
  const [vista, setVista] = useState(() => { try { return localStorage.getItem("rc_vista") || "inicio"; } catch (e) { return "inicio"; } });
  const [vistaArgs, setVistaArgs] = useState(null);
  const [mov, setMov] = useState(null), [sub, setSub] = useState(null);
  // (fase 2) el BBVA automático: lo que el servidor leyó llega en paquetes cifrados para esta caja
  const [banco, setBanco] = useState(null), [bancoError, setBancoError] = useState(""), [bancoOcupado, setBancoOcupado] = useState(false), [esperandoBanco, setEsperandoBanco] = useState(false);
  // (30-11) en el móvil el BBVA se abre con un enlace que toca él: Safari bloquea abrir ventanas después de esperar al servidor
  const [urlBanco, setUrlBanco] = useState("");
  const esperandoRef = useRef(false);
  useEffect(() => { esperandoRef.current = esperandoBanco; if (!esperandoBanco) setUrlBanco(""); }, [esperandoBanco]);

  useEffect(() => { document.title = "RandomCash"; }, []);
  // «atras» (opcional): lo que hace «Deshacer»; con él, el aviso se queda más rato
  const [deshacer, setDeshacer] = useState(null), tToast = useRef(null);
  const toast = useCallback((t, atras) => { setToastTxt(t); setDeshacer(() => atras || null); clearTimeout(tToast.current); tToast.current = setTimeout(() => { setToastTxt(""); setDeshacer(null); }, atras ? 6000 : 3200); }, []);
  const movil = useMovil(), [mas, setMas] = useState(false), [completo, setCompleto] = useState(false);      // completo: el formulario entero, también en el móvil
  useEffect(() => { if (mov || sub || mas) { setToastTxt(""); setDeshacer(null); } }, [mov, sub, mas]);        // al abrir una hoja, el aviso no la tapa

  // 1) cargar el documento cifrado
  const cargar = useCallback(async () => {
    setFase("cargando"); setAviso("");
    const r = await cargarDoc();
    setCarga(r);
    if (r.doc && r.doc.cabecera) { setFase("bloqueado"); if (r.sinConexion) setAviso("Sin conexión: abres la copia de este dispositivo."); }
    else if (r.sinConexion) { setFase("error"); setAviso(r.error || "Sin conexión"); }
    else setFase("crear");
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  // 2) guardar (cifrado) cada cambio, juntando con la nube si hace falta
  const tGuardar = useRef(null);
  const guardarYa = useCallback(async () => {
    if (!clave.current || !estRef.current) return false;
    clearTimeout(tGuardar.current); tGuardar.current = null;
    setSync("guardando");
    const antes = estRef.current, k = clave.current;
    const r = await guardar(cabecera.current, k, antes);
    if (clave.current !== k) return r.ok;          // se bloqueó mientras guardaba
    cabecera.current = cabeceraNueva(cabecera.current, r.cabecera);      // si en otro equipo cambió el PIN, aquí también (si no, volvía el viejo)
    // lo que él haya tocado mientras se guardaba se junta con lo que vino de la nube: antes se quedaba solo lo de aquí y se perdía lo otro
    if (r.juntado) { const e = estRef.current === antes ? r.estado : M.juntar(estRef.current, r.estado); estRef.current = e; setEst(e); }
    setSync(tGuardar.current ? "guardando" : r.ok ? "ok" : "sin");
    if (r.otraCaja) toast("⚠️ " + r.error); else if (!r.ok && !r.aqui) toast("⚠️ No he podido guardar ni aquí ni en la nube: no cierres RandomCash y revisa la conexión");
    return r.ok;
  }, [toast]);
  const cambiar = useCallback((fn, msg) => {
    const nuevo = typeof fn === "function" ? fn(estRef.current) : fn;
    estRef.current = nuevo; setEst(nuevo);
    if (msg) toast(msg);
    clearTimeout(tGuardar.current); setSync("guardando");
    tGuardar.current = setTimeout(guardarYa, 900);
  }, [guardarYa, toast]);

  // 3) abrir con el PIN
  const abrir = async (pin, porCodigo, kDirecta) => {
    const cab = carga.doc.cabecera, k = kDirecta || await abrirCaja(cab, pin, porCodigo);
    const r = await abrirDatos(k, carga);          // junta la copia de aquí y la de la nube
    const e = r.estado || M.estadoVacio();
    clave.current = k; cabecera.current = cab; estRef.current = e; setEst(e);
    setSync(carga.sinConexion ? "sin" : "ok");
    setFase("abierto"); setAviso("");
    if (r.subir && !carga.sinConexion) guardarYa();
    if (porCodigo) setTimeout(() => toast("Abierto con el código de recuperación: ve a Ajustes y pon un PIN nuevo"), 300);
    else if (!kDirecta && !window.studioFS && !hayFaceId()) puedeFaceId().then(si => {
      let dicho = false; try { dicho = localStorage.getItem("rc_faceid_dicho") === "1"; if (si) localStorage.setItem("rc_faceid_dicho", "1"); } catch (e) {}
      if (si && !dicho) setTimeout(() => toast("🙂 Puedes abrir RandomCash con Face ID: actívalo en Ajustes"), 800);
    });
  };
  const abrirFaceId = async () => abrir(null, false, await abrirConFaceId(carga.doc.cabecera));
  const crear = async (pin) => {
    const c = await crearCaja(pin);
    clave.current = c.clave; cabecera.current = c.cabecera;
    const e = M.estadoVacio(); estRef.current = e; setEst(e);
    setCodigo(c.recuperacion); setFase("codigo");
    await guardarYa();
  };
  // empezar desde una copia guardada en un archivo (dispositivo nuevo y la nube vacía)
  const desdeArchivo = async (txt) => { const d = deArchivo(txt); setCarga({ doc: d, local: d, nube: null }); setAviso("Copia del archivo: entra con el PIN que tenías entonces (o con el código)."); setFase("bloqueado"); };
  const bloquear = useCallback(() => {
    // primero se quita todo de la pantalla y de la memoria; lo que quedara por guardar se guarda por detrás (antes, con mala
    // conexión, las cuentas seguían a la vista hasta 25 s después de bloquear)
    const falta = tGuardar.current && estRef.current && clave.current ? guardar(cabecera.current, clave.current, estRef.current) : null;
    clearTimeout(tGuardar.current); tGuardar.current = null;
    clave.current = null; estRef.current = null; setEst(null); setMov(null); setSub(null); setCodigo(""); setTapado(false); setFase("cargando");
    Promise.resolve(falta).finally(cargar);
  }, [cargar]);

  const copiaBuena = async () => {
    try {
      if (carga.nube) await guardarCopia(carga.nube, "danada");
      const k = (await listarCopias()).find(x => !x.includes("·")), d = k && await leerCopia(k);
      if (!d) throw new Error("En este dispositivo no hay copias: prueba en otro equipo o con un archivo");
      setCarga({ doc: d, local: d, nube: null }); setAviso("Copia del " + k.split("-").reverse().join("/") + ": entra con tu PIN.");
    } catch (e) { setAviso(e.message); }
  };
  // (22-12) antes, al «olvidar», se bloqueaba y al volver a cargar se bajaba otra vez la copia: no se olvidaba nada
  const olvidar = async () => {
    if (!window.confirm("Se borra todo lo de RandomCash de ESTE dispositivo (lo de la nube se queda). ¿Seguro?")) return;
    if (!(await guardarYa()) && !window.confirm("⚠️ No hay conexión y puede haber cambios que solo están aquí: si sigues, se pierden. ¿Borrar igualmente?")) return;
    clave.current = null; estRef.current = null; setEst(null); setCarga(null); olvidarAqui(); quitarFaceId(); setFase("olvidado");
  };

  // 4) bloqueo automático y traer lo de otros equipos
  useEffect(() => {
    if (fase !== "abierto") return;
    let ultimo = Date.now(), oculta = 0;
    const toque = () => { ultimo = Date.now(); };
    const irse = () => { if (tGuardar.current) guardarYa(); };      // al salir de la app se guarda YA: el iPhone puede cerrarla antes de los 0,9 s
    const vis = () => {
      if (document.hidden) { oculta = Date.now(); irse(); setTapado(true); return; }
      const fuera = oculta ? Date.now() - oculta : 0; oculta = 0;
      if (fuera > (esperandoRef.current ? 15 : 2) * 60000) return bloquear();
      setTapado(false); mirar();
    };
    const mirar = async () => {
      if (document.hidden || !clave.current || !(await hayNuevoEnNube())) return;
      const k = clave.current, r = await traerNube(k, cabecera.current).catch(() => null);
      if (!r || clave.current !== k) return;
      cabecera.current = cabeceraNueva(cabecera.current, r.cabecera);
      const e = M.juntar(estRef.current, r.estado); estRef.current = e; setEst(e);
      if (M.firma(e) !== M.firma(r.estado)) guardarYa(); else setSync("ok");       // a la nube le falta algo de aquí
    };
    const t = setInterval(() => { if (Date.now() - ultimo > BLOQUEO_MS) bloquear(); }, 15000);
    const t2 = setInterval(mirar, 45000);
    ["pointerdown", "keydown", "scroll", "touchstart"].forEach(ev => window.addEventListener(ev, toque, { passive: true }));
    document.addEventListener("visibilitychange", vis); window.addEventListener("pagehide", irse);
    return () => { clearInterval(t); clearInterval(t2); ["pointerdown", "keydown", "scroll", "touchstart"].forEach(ev => window.removeEventListener(ev, toque)); document.removeEventListener("visibilitychange", vis); window.removeEventListener("pagehide", irse); };
  }, [fase, bloquear, guardarYa]);
  // reintentar lo pendiente cuando vuelve la conexión
  useEffect(() => { const h = () => { if (fase === "abierto" && sync === "sin") guardarYa(); }; window.addEventListener("online", h); const t = setInterval(h, 60000); return () => { window.removeEventListener("online", h); clearInterval(t); }; }, [fase, sync, guardarYa]);

  const traerBanco = useCallback(async (opc) => {
    if (!clave.current || !cabecera.current) return null;
    try {
      const r = await bancoApi({ accion: "estado", pub: cabecera.current.pub, leer: !(opc && opc.sinLeer) });
      setBanco(r); setBancoError("");
      const paqs = r.paquetes || [];
      if (paqs.length && clave.current) {
        const k = clave.current, hechos = [], abiertos = []; let nuevos = 0;
        for (const p of paqs) {
          try { abiertos.push(await abrirDelServidor(cabecera.current, k, p)); hechos.push(p.id); }
          catch (err) { if (/decrypt|OperationError/i.test(String(err && (err.name || err.message)))) hechos.push(p.id); }   // de una caja vieja: no se puede abrir
        }
        if (hechos.length && clave.current === k) {
          // se aplica de una vez sobre lo que hay AHORA (si él apuntó algo mientras se descifraba, no se pierde)
          let e = estRef.current; for (const datos of abiertos) { const x = M.aplicarBanco(e, datos); e = x.est; nuevos += x.nuevos; }
          estRef.current = e; setEst(e);
          // los paquetes solo se borran del servidor cuando ya está guardado (cifrado) en la nube; repetirlos no duplica
          if (await guardarYa()) await bancoApi({ accion: "recibidos", ids: hechos }).catch(() => {});
          if (nuevos) toast("🏦 " + nuevos + " movimiento" + (nuevos === 1 ? "" : "s") + " nuevo" + (nuevos === 1 ? "" : "s") + " del BBVA");
        }
      }
      return r;
    } catch (e) { setBancoError(e.message); return null; }
  }, [guardarYa, toast]);
  useEffect(() => {
    if (fase !== "abierto") return;
    traerBanco();
    const t = setInterval(() => { if (!document.hidden) traerBanco({ sinLeer: true }); }, 5 * 60000);
    return () => clearInterval(t);
  }, [fase, traerBanco]);
  const bancoAcciones = {
    estado: banco, error: bancoError, ocupado: bancoOcupado, esperando: esperandoBanco, urlBanco,
    conectar: async () => {
      setBancoOcupado(true);
      try {
        const r = await bancoApi({ accion: "conectar", pub: cabecera.current.pub });
        if (window.studioFS) window.open(r.url, "_blank", "noopener"); else setUrlBanco(r.url);
        setEsperandoBanco(true);
        const fin = Date.now() + 15 * 60000;
        const mirar = async () => { const x = await traerBanco({ sinLeer: true }); if (x && x.conectado) { setEsperandoBanco(false); toast("🏦 BBVA conectado"); return; } if (Date.now() < fin && clave.current) setTimeout(mirar, 5000); else setEsperandoBanco(false); };
        setTimeout(mirar, 6000);
      } catch (e) { toast("❌ " + e.message); }
      setBancoOcupado(false);
    },
    leer: async () => { setBancoOcupado(true); try { const r = await bancoApi({ accion: "leer" }); if (!r.ok) toast("⚠️ " + (r.error || "No se pudo leer")); await traerBanco({ sinLeer: true }); } catch (e) { toast("❌ " + e.message); } setBancoOcupado(false); },
    desconectar: async () => { setBancoOcupado(true); try { await bancoApi({ accion: "desconectar" }); await traerBanco({ sinLeer: true }); toast("BBVA desconectado"); } catch (e) { toast("❌ " + e.message); } setBancoOcupado(false); },
  };

  useEffect(() => {
    if (fase !== "abierto" || !est) return;
    const t = setTimeout(async () => {
      // se guarda solo un resumen de lo enviado: antes quedaban aquí, SIN CIFRAR, los nombres e importes de sus cobros. Lleva el
      // día para reenviarlos al menos una vez al día
      const lista = M.recordatorios(est), h = await resumen(M.hoy() + JSON.stringify(lista));
      let antes = ""; try { antes = localStorage.getItem("rc_rec_huella") || ""; } catch (e) {}
      if (h === antes) return;
      bancoApi({ accion: "recordatorios", lista }).then(() => { try { localStorage.setItem("rc_rec_huella", h); } catch (e) {} }).catch(() => {});
    }, 4000);
    return () => clearTimeout(t);
  }, [fase, est]);

  const ir = (v, args) => { setVista(v); setVistaArgs(args || null); try { localStorage.setItem("rc_vista", v); } catch (e) {} window.scrollTo(0, 0); const cu = document.querySelector(".rc-cuerpo"); if (cu) cu.scrollTop = 0; };
  const ponerOculto = () => { setOculto(o => { try { localStorage.setItem("rc_oculto", o ? "0" : "1"); } catch (e) {} return !o; }); };

  if (fase !== "abierto") return <><style>{ESTILOS + ESTILOS_MOVIL}</style><div className="rc-app rc-fuera" style={{ padding: "calc(20px + env(safe-area-inset-top,0px)) 20px calc(20px + env(safe-area-inset-bottom,0px))" }}>
    {fase === "cargando" && <span style={{ color: "var(--text-3)" }}>Abriendo RandomCash…</span>}
    {fase === "error" && <Tarjeta style={{ maxWidth: 420 }}><Logo /><div style={{ color: ROJO, fontSize: 14 }}>{aviso}</div><Boton tipo="verde" onClick={cargar}>Reintentar</Boton></Tarjeta>}
    {fase === "crear" && <CrearPin onCrear={crear} onArchivo={desdeArchivo} />}
    {fase === "codigo" && <EnseñarCodigo codigo={codigo} onListo={() => { setCodigo(""); setFase("abierto"); }} />}
    {fase === "bloqueado" && <PantallaPin onAbrir={abrir} onFaceId={abrirFaceId} onCopia={copiaBuena} aviso={aviso} />}
    {fase === "olvidado" && <Tarjeta style={{ maxWidth: 420 }}><Logo /><div style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.55 }}>En este dispositivo ya no queda nada de RandomCash. Tus cuentas siguen en la nube y en tus otros equipos.</div><Boton onClick={cargar}>Volver a entrar</Boton></Tarjeta>}
  </div></>;

  const guardarMov = (m, aprenderCat) => {
    cambiar(e => { let x = M.poner(e, "movs", m); if (aprenderCat) x = M.aprender(x, x.movs.find(y => y.id === m.id) || m, m.categoria); return { ...x, movs: M.nuevosArriba(x.movs) }; },
      aprenderCat ? "Guardado · lo recordaré para los próximos de este comercio" : "Guardado");
    setMov(null); setCompleto(false);
  };
  // apuntado desde el móvil: se guarda del tirón y, si se equivocó, «Deshacer»
  const apuntado = (m) => { const id = M.nuevoId(); guardarMov({ ...m, id }, false); toast("Apuntado: " + m.concepto + " " + (m.importe < 0 ? "−" : "+") + M.euros(Math.abs(m.importe)), () => cambiar(e => M.borrarMov(e, id), "Deshecho")); };
  const cerrarMov = () => { setMov(null); setCompleto(false); };
  const borrarMov = (m) => { if (!window.confirm("¿Borrar «" + m.concepto + "»?")) return; cambiar(e => M.borrarMov(e, m.id), "Movimiento borrado"); cerrarMov(); };
  return (
    <><style>{ESTILOS + ESTILOS_MOVIL}</style>
    <div className="rc-app">
      <nav className="rc-lado">
        <div style={{ padding: "4px 12px 18px" }}><Logo tam={21} /></div>
        {VISTAS.map(v => <button key={v.id} className={"rc-nav" + (vista === v.id ? " on" : "")} onClick={() => ir(v.id)}><span>{v.ic}</span>{v.nombre}</button>)}
        <span style={{ flex: 1 }} />
        <button className="rc-nav" onClick={bloquear}>🔒 Bloquear</button>
      </nav>
      <div className="rc-cuerpo">
        <header className="rc-cabecera">
          <span className="rc-solo-movil" style={{ flex: 1 }}><Logo tam={19} /></span>
          {movil ? <>
            {sync !== "ok" && <span role="status" style={{ fontSize: 13, fontWeight: 600, color: sync === "sin" ? ROJO : "var(--text-3)" }}>{sync === "sin" ? "Sin conexión" : "Guardando…"}</span>}
            <button type="button" className="rc-icono" onClick={ponerOculto} aria-label={oculto ? "Enseñar las cifras" : "Ocultar las cifras"}><Icono n={oculto ? "ojoNo" : "ojo"} tam={22} /></button>
            <button type="button" className="rc-icono" onClick={bloquear} aria-label="Bloquear" title="Bloquear" style={{ marginRight: -10 }}><Icono n="candado" tam={21} /></button>
          </> : <>
          <span style={{ fontSize: 12, color: sync === "sin" ? ROJO : "var(--text-3)" }} title={sync === "sin" ? "Se guarda en este dispositivo y se subirá al volver la conexión" : "Cifrado y sincronizado"}>
            {sync === "guardando" ? "⏳" : sync === "sin" ? "●" : "🔒"}<span className="rc-sync-txt">{sync === "guardando" ? " Guardando…" : sync === "sin" ? " Sin conexión" : " Sincronizado"}</span></span>
          <Boton peque tipo="nada" onClick={ponerOculto} title={oculto ? "Enseñar las cifras" : "Ocultar las cifras"}>{oculto ? "🙈" : "👁"}</Boton>
          <Boton peque tipo="nada" onClick={bloquear} title="Bloquear">🔒</Boton></>}
        </header>
        <main className={"rc-contenido" + (movil && !["inicio", "movs"].includes(vista) ? " rc-letra" : "")}>
          {!(movil && vista === "inicio") && <h1 style={{ fontSize: movil ? 24 : 22, margin: movil ? "0 0 12px" : "2px 0 14px", fontWeight: 800 }}>{(VISTAS.find(v => v.id === vista) || VISTAS[0]).nombre}</h1>}
          {vista === "inicio" && movil && <InicioMovil est={est} oculto={oculto} ir={ir} abrirMov={setMov} abrirSub={setSub} cambiar={cambiar} bienvenida={<Bienvenida ir={ir} />} />}
          {vista === "movs" && movil && <MovimientosMovil est={est} oculto={oculto} abrirMov={setMov} filtrar={filtrarMovs} />}
          {vista === "inicio" && !movil && <Inicio est={est} oculto={oculto} ir={ir} abrirMov={setMov} abrirSub={setSub} cambiar={cambiar} />}
          {vista === "movs" && !movil && <Movimientos est={est} oculto={oculto} abrirMov={setMov} />}
          {vista === "subs" && <Suscripciones est={est} oculto={oculto} abrirSub={setSub} cambiar={cambiar} ir={ir} />}
          {vista === "balance" && <Balance est={est} oculto={oculto} abrirSub={setSub} abrirMov={setMov} />}
          {vista === "informes" && <Informes est={est} oculto={oculto} />}
          {vista === "metas" && <Metas est={est} oculto={oculto} cambiar={cambiar} />}
          {vista === "cuentas" && <Cuentas key={JSON.stringify(vistaArgs)} est={est} oculto={oculto} cambiar={cambiar} toast={toast} inicial={vistaArgs} banco={bancoAcciones} />}
          {vista === "ajustes" && <Ajustes est={est} cambiar={cambiar} toast={toast} cabecera={cabecera} clave={clave} guardarYa={guardarYa} bloquear={bloquear} olvidar={olvidar} />}
        </main>
      </div>
      {!movil && est.cuentas.some(c => !c.borrado) && <button className="rc-mas" onClick={() => setMov({})} title="Apuntar un movimiento">+</button>}
      {movil && <BarraMovil vista={vista} ir={ir} mas={mas} abrirMas={() => setMas(true)} apuntar={() => setMov({})} hayCuentas={est.cuentas.some(c => !c.borrado)} />}
      {mas && movil && <MasMovil est={est} oculto={oculto} ir={ir} bloquear={bloquear} onCerrar={() => setMas(false)} />}
      {mov && movil && !completo && !mov.id && <ApuntarMovil est={est} mov={mov} onCerrar={cerrarMov} onGuardar={apuntado} masDetalles={(m) => { setMov(m); setCompleto(true); }} />}
      {mov && movil && !completo && mov.id && <FichaMovil est={est} mov={mov} oculto={oculto} onCerrar={cerrarMov} onGuardar={guardarMov} onBorrar={borrarMov} editar={(m) => { setMov(m); setCompleto(true); }} />}
      {mov && (!movil || completo) && <EditarMov est={est} mov={mov} onCerrar={cerrarMov} onGuardar={guardarMov} onBorrar={borrarMov} />}
      {sub && <EditarSub est={est} sub={sub} cambiar={cambiar} oculto={oculto} onCerrar={() => setSub(null)} onGuardar={(s) => { cambiar(e => M.poner(e, "subs", s), "Guardada"); setSub(null); }} onBorrar={(s) => { if (!window.confirm("¿Borrar «" + s.nombre + "»?")) return; cambiar(e => M.borrar(e, "subs", s.id), "Suscripción borrada"); setSub(null); }} />}
      {tapado && <div style={{ position: "fixed", inset: 0, zIndex: 500, background: "var(--bg)", display: "flex", alignItems: "center", justifyContent: "center" }}><Logo tam={30} /></div>}
      {toastTxt && <div role="status" style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: movil ? "calc(76px + env(safe-area-inset-bottom,0px))" : "calc(150px + env(safe-area-inset-bottom,0px))", zIndex: 200, background: "var(--card-2)", border: "1px solid var(--border-2)", borderRadius: 12, padding: "10px 16px", fontSize: 14, fontWeight: 600, boxShadow: "var(--sombra-2)", width: "max-content", maxWidth: "90vw", boxSizing: "border-box", display: "flex", alignItems: "center", gap: 14 }}><span>{toastTxt}</span>{deshacer && <button type="button" onClick={() => { const f = deshacer; setDeshacer(null); setToastTxt(""); f(); }} style={{ color: VERDE, fontWeight: 800, fontSize: 15, minHeight: 40, padding: "0 4px" }}>Deshacer</button>}</div>}
    </div></>);
}

// ------------------------------------------------------------------ PIN
// (30-11) El PIN va en un formulario de verdad (usuario «RandomCash» + contraseña): así el llavero del iPhone ofrece
// guardarlo y lo rellena con Face ID. Y si Face ID está activado en este dispositivo, se abre con la cara sin escribir nada.
const usuarioOculto = <input type="text" name="username" autoComplete="username" value="RandomCash" readOnly tabIndex={-1} aria-hidden="true"
  style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none", left: 0, top: 0 }} />;
const esCancelado = (e) => /NotAllowed|AbortError|cancel/i.test(String(e && ((e.name || "") + " " + (e.message || ""))));
// (22-12) Tras 5 PIN malos seguidos hay que esperar (30 s, 1 min, 2… hasta 10). El código de recuperación y Face ID no esperan.
const leerFallos = () => { try { return JSON.parse(localStorage.getItem("rc_fallos") || "null") || { n: 0, hasta: 0 }; } catch (e) { return { n: 0, hasta: 0 }; } };
const ponFallos = (f) => { try { f ? localStorage.setItem("rc_fallos", JSON.stringify(f)) : localStorage.removeItem("rc_fallos"); } catch (e) {} };
function PantallaPin({ onAbrir, onFaceId, onCopia, aviso }) {
  const [espera, setEspera] = useState(() => leerFallos().hasta), [, tic] = useState(0);
  const quedan = Math.min(600, Math.ceil((espera - Date.now()) / 1000));
  useEffect(() => { if (quedan <= 0) return; const t = setInterval(() => tic(x => x + 1), 1000); return () => clearInterval(t); }, [espera, quedan > 0]);
  const [pin, setPin] = useState(""), [error, setError] = useState(""), [abriendo, setAbriendo] = useState(false), [porCodigo, setPorCodigo] = useState(false);
  const [conCara, setConCara] = useState(() => hayFaceId());
  const abrir = async (ev) => {
    if (ev && ev.preventDefault) ev.preventDefault();
    if (!pin || abriendo || (!porCodigo && quedan > 0)) return; setAbriendo(true); setError("");
    try { await onAbrir(pin, porCodigo); ponFallos(null); }
    catch (e) {
      setError(e.message); setPin("");
      if (!porCodigo && e.message === "PIN incorrecto") { const n = leerFallos().n + 1, hasta = n >= 5 ? Date.now() + Math.min(600, 30 * 2 ** (n - 5)) * 1000 : 0; ponFallos({ n, hasta }); setEspera(hasta); }
    }
    setAbriendo(false);
  };
  const cara = async (callado) => {
    if (abriendo) return; setAbriendo(true); setError("");
    try { await onFaceId(); } catch (e) { if (!esCancelado(e) && !callado) setError(e.message); if (!hayFaceId()) setConCara(false); setAbriendo(false); }
  };
  // al aparecer, prueba Face ID directamente (si el navegador lo deja sin tocar nada; si no, queda el botón)
  useEffect(() => { if (conCara) cara(true); }, []); // eslint-disable-line
  return (
    <Tarjeta style={{ width: "min(380px, 100%)", alignItems: "center", textAlign: "center", padding: 26 }}>
      <Logo tam={28} />
      {conCara && !porCodigo && <Boton tipo="verde" style={{ width: "100%", fontSize: 16 }} disabled={abriendo} onClick={() => cara(false)}>{abriendo ? "Abriendo…" : "🙂 Abrir con Face ID"}</Boton>}
      <form onSubmit={abrir} autoComplete="on" style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%", alignItems: "center", position: "relative" }}>
        {!porCodigo && usuarioOculto}
        <span style={{ fontSize: 13.5, color: "var(--text-2)" }}>{porCodigo ? "Escribe tu código de recuperación" : conCara ? "o escribe tu PIN" : "Escribe tu PIN"}</span>
        <Entrada key={porCodigo ? "cod" : "pin"} autoFocus={!conCara} type={porCodigo ? "text" : "password"} name={porCodigo ? "codigo" : "password"} autoComplete={porCodigo ? "off" : "current-password"}
          value={pin} onChange={e => setPin(e.target.value)} placeholder={porCodigo ? "XXXX-XXXX-…" : "••••••"}
          style={{ width: "100%", boxSizing: "border-box", textAlign: "center", fontSize: porCodigo ? 16 : 24, letterSpacing: porCodigo ? 1 : 6 }} />
        {error && <span role="alert" style={{ color: ROJO, fontSize: 13 }}>{error}</span>}
        {/dañada/.test(error) && <Boton onClick={onCopia}>Recuperar la última copia buena de este dispositivo</Boton>}
        {!porCodigo && quedan > 0 && <span style={{ color: "#F59E0B", fontSize: 13 }}>Demasiados intentos: espera {quedan >= 60 ? Math.floor(quedan / 60) + " min " : ""}{quedan % 60} s</span>}
        {aviso && <span style={{ color: "#F59E0B", fontSize: 12.5 }}>{aviso}</span>}
        <Boton type="submit" tipo={conCara && !porCodigo ? "normal" : "verde"} style={{ width: "100%" }} disabled={!pin || abriendo || (!porCodigo && quedan > 0)}>{abriendo ? "Abriendo…" : "Abrir"}</Boton>
      </form>
      <button type="button" onClick={() => { setPorCodigo(p => !p); setPin(""); setError(""); }} style={{ fontSize: 12.5, color: "var(--text-3)" }}>{porCodigo ? "Usar mi PIN" : "¿Olvidaste el PIN? Usar el código de recuperación"}</button>
    </Tarjeta>);
}

const PinFlojo = ({ pin }) => /^\d{6,7}$/.test(pin) ? <span style={{ color: "#F59E0B", fontSize: 12.5, lineHeight: 1.5 }}>Vale, pero solo con {pin.length} números es flojo: si alguien consiguiera la copia cifrada, un ordenador lo sacaría en minutos. Con 8 o más y alguna letra, no (y con Face ID no lo tienes que escribir).</span> : null;
function CrearPin({ onCrear, onArchivo }) {
  const arch = useRef(null);
  const abrirArchivo = async (f) => { if (!f) return; try { await onArchivo(await f.text()); } catch (e) { setError(e.message); } };
  const [a, setA] = useState(""), [b, setB] = useState(""), [creando, setCreando] = useState(false), [error, setError] = useState("");
  const ok = a.length >= 6 && a === b;
  const crear = async (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); if (!ok || creando) return; setCreando(true); try { await onCrear(a); } catch (e) { setError(e.message); setCreando(false); } };
  return (
    <Tarjeta style={{ width: "min(420px, 100%)", padding: 26, gap: 14 }}>
      <div style={{ textAlign: "center" }}><Logo tam={28} /></div>
      <span style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.55 }}>Crea tu <b>PIN de RandomCash</b>. Con él se cifra todo: ni la nube, ni GitHub, ni nadie puede ver tus cifras sin él. Lo pedirá en cada equipo y al volver tras unos minutos.</span>
      <form onSubmit={crear} autoComplete="on" style={{ display: "flex", flexDirection: "column", gap: 14, position: "relative" }}>
        {usuarioOculto}
        <Campo etiqueta="PIN (mínimo 6; mejor números y letras)"><Entrada type="password" name="password" autoFocus value={a} onChange={e => setA(e.target.value)} autoComplete="new-password" /></Campo>
        <Campo etiqueta="Repítelo"><Entrada type="password" name="password2" value={b} onChange={e => setB(e.target.value)} autoComplete="new-password" /></Campo>
        {a && a.length < 6 && <span style={{ color: "#F59E0B", fontSize: 12.5 }}>Al menos 6 caracteres.</span>}
        <PinFlojo pin={a} />
        {b && a !== b && <span style={{ color: ROJO, fontSize: 12.5 }}>No coinciden.</span>}
        {error && <span style={{ color: ROJO, fontSize: 12.5 }}>{error}</span>}
        <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>En el iPhone, deja que el llavero lo guarde: luego te lo rellena con Face ID.</span>
        <Boton type="submit" tipo="verde" disabled={!ok || creando}>{creando ? "Creando tu caja fuerte…" : "Crear RandomCash"}</Boton>
      </form>
      <input ref={arch} type="file" accept=".json,application/json" style={{ display: "none" }} onChange={e => { abrirArchivo(e.target.files[0]); e.target.value = ""; }} />
      <button type="button" onClick={() => arch.current.click()} style={{ fontSize: 12.5, color: "var(--text-3)" }}>Tengo una copia de RandomCash en un archivo</button>
    </Tarjeta>);
}

function EnseñarCodigo({ codigo, onListo }) {
  const [visto, setVisto] = useState(false);
  return (
    <Tarjeta style={{ width: "min(460px, 100%)", padding: 26, gap: 14 }}>
      <b style={{ fontSize: 18 }}>🔑 Tu código de recuperación</b>
      <span style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.55 }}>Si olvidas el PIN, solo esto abre RandomCash. <b>Apúntalo en papel</b> o guárdalo en un sitio seguro. No lo volveré a enseñar y yo no puedo recuperarlo.</span>
      <div style={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: 19, fontWeight: 800, letterSpacing: 1, textAlign: "center", padding: 14, borderRadius: 12, background: "var(--card-2)", userSelect: "all", wordBreak: "break-all" }}>{codigo}</div>
      <label style={{ display: "flex", gap: 8, fontSize: 13.5, alignItems: "center" }}><input type="checkbox" checked={visto} onChange={e => setVisto(e.target.checked)} /> Lo he guardado</label>
      <Boton tipo="verde" disabled={!visto} onClick={onListo}>Entrar</Boton>
    </Tarjeta>);
}

// ------------------------------------------------------------------ AJUSTES
/** Copia de seguridad (22-12): sacar un archivo cifrado y recuperar lo que falte desde un archivo o una copia de estos días. */
function CopiasTarjeta({ est, cambiar, toast, cabecera, clave }) {
  const [copias, setCopias] = useState([]), [ocupado, setOcupado] = useState(false); const arch = useRef(null);
  const releer = () => listarCopias().then(setCopias);
  useEffect(() => { releer(); }, []);
  const con = async (fn) => { setOcupado(true); try { await fn(); } catch (e) { if (!esCancelado(e)) toast("❌ " + (e.message || e)); } setOcupado(false); };
  const ahora = async () => ({ cabecera: cabecera.current, datos: await cifrarDatos(clave.current, est), cambio: Date.now() });
  const sacar = () => con(async () => {
    const nombre = "RandomCash copia " + M.hoy() + ".json", f = new File([aArchivo(await ahora())], nombre, { type: "application/json" });
    await guardarArchivo(f);
    toast("💾 Copia cifrada guardada");
  });
  const recuperar = (d) => con(async () => {
    if (!d || !d.datos) throw new Error("Esa copia ya no está");
    let c; try { c = await descifrarDatos(clave.current, d.datos); } catch (e) { throw new Error("Esa copia es de otra caja de RandomCash (otro código de recuperación) o está dañada"); }
    const r = M.restaurar(est, c);
    if (!r.n) return toast("No falta nada: todo lo de esa copia ya está");
    if (!window.confirm((r.n === 1 ? "Vuelve 1 cosa" : "Vuelven " + r.n + " cosas") + " de esa copia que ahora no " + (r.n === 1 ? "está" : "están") + " (movimientos, cuentas, suscripciones o huchas). Lo que tienes ahora no se toca. ¿Seguir?")) return;
    await guardarCopia(await ahora(), "antes-restaurar");
    cambiar(e => M.restaurar(e, c).est, "♻️ Recuperado: " + r.n); releer();
  });
  const nombreCopia = (k) => { const [d, m] = k.split("·"); return M.aFecha(d).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }) + (m === "antes-restaurar" ? " (antes de recuperar)" : m ? " (apartada)" : ""); };
  return (
    <Tarjeta titulo="💾 Copia de seguridad">
      <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.55 }}>Cada día que abres RandomCash se guarda aquí, cifrada, la copia de ese día (las 10 últimas). Para tener una fuera, guárdala en un archivo: también va cifrada, solo se abre con tu PIN o tu código.</span>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Boton disabled={ocupado} onClick={sacar}>Guardar en un archivo</Boton>
        <Boton tipo="nada" disabled={ocupado} onClick={() => arch.current.click()}>Recuperar de un archivo</Boton>
        <input ref={arch} type="file" accept=".json,application/json" style={{ display: "none" }} onChange={e => { const f = e.target.files[0]; e.target.value = ""; if (f) con(async () => { const d = deArchivo(await f.text()); await recuperar(d); }); }} />
      </div>
      {copias.length > 0 && <Campo etiqueta="Recuperar lo que falte de…"><Selector value="" disabled={ocupado} onChange={async e => { const k = e.target.value; if (k) recuperar(await leerCopia(k).catch(() => null)); }}>
        <option value="">Elige un día</option>{copias.map(k => <option key={k} value={k}>{nombreCopia(k)}</option>)}</Selector></Campo>}
    </Tarjeta>);
}
const apiReportes = (accion, datos) => bancoApi({ accion, ...datos });
function Ajustes({ est, cambiar, toast, cabecera, clave, guardarYa, bloquear, olvidar }) {
  const [codigo, setCodigo] = useState("");
  const nuevoCodigo = async () => {
    if (!window.confirm("Se crea un código de recuperación nuevo y el de antes deja de valer. ¿Seguir?")) return;
    const r = await cambiarCodigo(cabecera.current, clave.current); cabecera.current = r.cabecera; setCodigo(r.recuperacion); await guardarYa();
  };
  const [pin, setPin] = useState(false);
  const ajustes = est.ajustes || {};
  const dias = ajustes.avisoDias || 3;
  const enApp = !!window.studioFS;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 640 }}>
      <AvisosTarjeta est={est} cambiar={cambiar} toast={toast} />
      {!enApp && <FaceIdTarjeta cabecera={cabecera} clave={clave} toast={toast} />}
      <Tarjeta titulo="Seguridad">
        <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.55 }}>Todo está cifrado con tu PIN antes de salir de este dispositivo. La nube del Studio solo guarda un bloque ilegible y solo lo dan a tus equipos administradores. RandomCash <b>no puede mover dinero</b>: solo lee y apunta.</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Boton onClick={() => setPin(true)}>Cambiar el PIN</Boton>
          <Boton onClick={nuevoCodigo}>Nuevo código de recuperación</Boton>
          <Boton onClick={bloquear}>🔒 Bloquear ahora</Boton>
          <Boton tipo="rojo" onClick={olvidar}>Olvidar en este dispositivo</Boton>
        </div>
      </Tarjeta>
      <Tarjeta titulo="Reportar un problema">
        <ReportarProblema api={apiReportes} ui={{ Boton, Ventana, Campo, estiloInput }} principal="verde" color={VERDE} app="RandomCash" aviso="(lo que escribas aquí no va cifrado con tu PIN: no pongas cifras)" />
      </Tarjeta>
      <CopiasTarjeta est={est} cambiar={cambiar} toast={toast} cabecera={cabecera} clave={clave} />
      <Tarjeta titulo={enApp ? "En el móvil" : "Icono en el móvil"}>
        <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.6 }}>
          En el iPhone, abre <b>manugrraa.github.io/random-studio/cash.html</b> en Safari → botón Compartir → <b>Añadir a pantalla de inicio</b>. Te queda el icono verde de RandomCash, que abre directamente tus cuentas.
          La primera vez te pedirá entrar con Google y aprobar el móvil desde el portátil, como el Studio.</span>
      </Tarjeta>
      <Tarjeta titulo="Categorías">
        <span style={{ fontSize: 13, color: "var(--text-3)" }}>Las categorías se aprenden solas: cambia la de un movimiento y la recuerdo para ese comercio. Reglas aprendidas: {(est.reglas || []).length}.</span>
        {(est.reglas || []).length > 0 && <Boton peque tipo="nada" style={{ alignSelf: "flex-start" }} onClick={() => { if (window.confirm("¿Olvidar todo lo aprendido de las categorías?")) cambiar(M.olvidarReglas, "Olvidado"); }}>Olvidar lo aprendido</Boton>}
      </Tarjeta>
      <span style={{ fontSize: 12, color: "var(--text-3)", textAlign: "center" }}>RandomCash {VERSION_CASH}</span>
      {pin && <CambiarPinVentana onCerrar={() => setPin(false)} onCambiar={async (nuevo) => { cabecera.current = await cambiarPin(cabecera.current, clave.current, nuevo); const ok = await guardarYa(); toast(ok ? "🔑 PIN cambiado en todos tus equipos" : "🔑 PIN cambiado aquí; en tus otros equipos, en cuanto vuelva la conexión"); setPin(false); }} />}
      {codigo && <Ventana titulo="Tu código nuevo" onCerrar={() => { if (window.confirm("¿Lo has apuntado? No se vuelve a enseñar.")) setCodigo(""); }}><EnseñarCodigo codigo={codigo} onListo={() => setCodigo("")} /></Ventana>}
    </div>);
}
function FaceIdTarjeta({ cabecera, clave, toast }) {
  const [puede, setPuede] = useState(null), [activo, setActivo] = useState(() => hayFaceId()), [yendo, setYendo] = useState(false), [error, setError] = useState("");
  useEffect(() => { puedeFaceId().then(setPuede); }, []);
  const activar = async () => {
    setYendo(true); setError("");
    try { await activarFaceId(cabecera.current, clave.current); setActivo(true); toast("🙂 Face ID activado en este dispositivo"); }
    catch (e) { setError(esCancelado(e) ? "Cancelado." : e.message); }
    setYendo(false);
  };
  if (puede === null) return null;
  return (
    <Tarjeta titulo="🙂 Face ID">
      {!puede && <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.55 }}>Este dispositivo no tiene Face ID ni huella para la web. Usa el PIN: el gestor de contraseñas te lo puede guardar y rellenar.</span>}
      {puede && !activo && <>
        <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.55 }}>Abre RandomCash con la cara, sin escribir el PIN. Solo en este dispositivo: tu PIN y el código de recuperación siguen valiendo igual. Para activarlo te pedirá Face ID una o dos veces.</span>
        <Boton tipo="verde" disabled={yendo} onClick={activar} style={{ alignSelf: "flex-start" }}>{yendo ? "Activando…" : "Activar Face ID"}</Boton>
      </>}
      {puede && activo && <>
        <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.55 }}>✅ Activado en este dispositivo. Al abrir RandomCash te pedirá la cara; si algo falla, siempre puedes usar el PIN.</span>
        <Boton peque tipo="nada" style={{ alignSelf: "flex-start" }} onClick={() => { quitarFaceId(); setActivo(false); toast("Face ID quitado de este dispositivo"); }}>Quitar Face ID de aquí</Boton>
      </>}
      {error && <span style={{ color: ROJO, fontSize: 12.5 }}>{error}</span>}
    </Tarjeta>);
}
function CambiarPinVentana({ onCerrar, onCambiar }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [yendo, setYendo] = useState(false);
  const ok = a.length >= 6 && a === b;
  return (
    <Ventana titulo="Cambiar el PIN" onCerrar={onCerrar}>
      <form onSubmit={async (ev) => { ev.preventDefault(); if (!ok || yendo) return; setYendo(true); await onCambiar(a); }} autoComplete="on" style={{ display: "flex", flexDirection: "column", gap: 12, position: "relative" }}>
        {usuarioOculto}
        <Campo etiqueta="PIN nuevo (mínimo 6)"><Entrada type="password" name="password" autoFocus value={a} onChange={e => setA(e.target.value)} autoComplete="new-password" /></Campo>
        <Campo etiqueta="Repítelo"><Entrada type="password" name="password2" value={b} onChange={e => setB(e.target.value)} autoComplete="new-password" /></Campo>
        <PinFlojo pin={a} />
        <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Tu código de recuperación sigue valiendo, y Face ID también. Si el llavero te pregunta, dile que actualice la contraseña.</span>
        <Boton type="submit" tipo="verde" disabled={!ok || yendo}>{yendo ? "Cambiando…" : "Cambiar"}</Boton>
      </form>
    </Ventana>);
}
