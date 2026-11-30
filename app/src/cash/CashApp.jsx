/* RandomCash (30-11): sus cuentas, dentro de RandomStudio. Ventana propia en el PC (#cash) y su propio icono en el móvil
 * (cash.html). Todo cifrado con su PIN (cripto.js); la nube del Studio solo guarda el bloque cifrado (nube.js).
 * SOLO LECTURA del dinero: aquí no hay nada que pueda mover un euro. Manual: app/manuales/randomcash.md */
import React from "react";
import * as M from "./modelo";
import { abrirCaja, abrirConFaceId, activarFaceId, cambiarPin, crearCaja, hayFaceId, puedeFaceId, quitarFaceId } from "./cripto";
import { bancoApi, cargarDoc, guardar, hayNuevoEnNube, juntarConNube, olvidarAqui, traerNube } from "./nube";
import { abrirDelServidor, descifrarDatos } from "./cripto";
import { Boton, Campo, Entrada, Logo, Tarjeta, VERDE, ROJO, Ventana } from "./ui";
import { Cuentas, EditarMov, EditarSub, Informes, Inicio, Movimientos, Suscripciones } from "./vistas";
import { AvisosTarjeta, Metas } from "./vistas3";
import { Balance } from "./vistas4";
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
@media (max-width: 820px){
  /* (1-12) en el iPhone la pagina no se mueve: solo se desplaza el contenido, asi la barra de abajo no baila al arrastrar */
  .rc-app{height:100dvh;overflow:hidden}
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
  const [doc, setDoc] = useState(null);              // el documento cifrado (cabecera + datos)
  const [nubeDoc, setNubeDoc] = useState(null);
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
  const toast = useCallback((t) => { setToastTxt(t); clearTimeout(toast._t); toast._t = setTimeout(() => setToastTxt(""), 3200); }, []);

  // 1) cargar el documento cifrado
  const cargar = useCallback(async () => {
    setFase("cargando");
    const r = await cargarDoc();
    setNubeDoc(r.nube);
    if (r.doc && r.doc.cabecera) { setDoc(r.doc); setFase("bloqueado"); if (r.sinConexion) setAviso("Sin conexión: abres la copia de este dispositivo."); }
    else if (r.sinConexion) { setFase("error"); setAviso(r.error || "Sin conexión"); }
    else setFase("crear");
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  // 2) guardar (cifrado) cada cambio, juntando con la nube si hace falta
  const tGuardar = useRef(null);
  const guardarYa = useCallback(async () => {
    if (!clave.current || !estRef.current) return;
    setSync("guardando");
    const antes = estRef.current;
    const r = await guardar(cabecera.current, clave.current, antes);
    if (r.ok) { if (r.juntado && estRef.current === antes) { estRef.current = r.estado; setEst(r.estado); } setSync("ok"); }
    else setSync("sin");
  }, []);
  const cambiar = useCallback((fn, msg) => {
    const nuevo = typeof fn === "function" ? fn(estRef.current) : fn;
    estRef.current = nuevo; setEst(nuevo);
    if (msg) toast(msg);
    clearTimeout(tGuardar.current); setSync("guardando");
    tGuardar.current = setTimeout(guardarYa, 900);
  }, [guardarYa, toast]);

  // 3) abrir con el PIN
  const abrir = async (pin, porCodigo, kDirecta) => {
    const k = kDirecta || await abrirCaja(doc.cabecera, pin, porCodigo);
    clave.current = k; cabecera.current = doc.cabecera;
    let e = doc.datos ? await descifrarDatos(k, doc.datos) : M.estadoVacio();
    if (nubeDoc && nubeDoc !== doc) { e = await juntarConNube(k, e, nubeDoc); estRef.current = e; setEst(e); guardarYa(); }
    else { estRef.current = e; setEst(e); }
    setFase("abierto"); setAviso("");
    if (porCodigo) setTimeout(() => toast("Abierto con el código de recuperación: ve a Ajustes y pon un PIN nuevo"), 300);
    else if (!kDirecta && !window.studioFS && !hayFaceId()) puedeFaceId().then(si => {
      let dicho = false; try { dicho = localStorage.getItem("rc_faceid_dicho") === "1"; if (si) localStorage.setItem("rc_faceid_dicho", "1"); } catch (e) {}
      if (si && !dicho) setTimeout(() => toast("🙂 Puedes abrir RandomCash con Face ID: actívalo en Ajustes"), 800);
    });
  };
  const abrirFaceId = async () => abrir(null, false, await abrirConFaceId(doc.cabecera));
  const crear = async (pin) => {
    const c = await crearCaja(pin);
    clave.current = c.clave; cabecera.current = c.cabecera;
    const e = M.estadoVacio(); estRef.current = e; setEst(e);
    setCodigo(c.recuperacion); setFase("codigo");
    await guardarYa();
  };
  const bloquear = useCallback(() => {
    clearTimeout(tGuardar.current);
    const pend = estRef.current && clave.current ? guardar(cabecera.current, clave.current, estRef.current) : null;
    Promise.resolve(pend).finally(() => { clave.current = null; estRef.current = null; setEst(null); setMov(null); setSub(null); cargar(); });
  }, [cargar]);

  // 4) bloqueo automático y traer lo de otros equipos
  useEffect(() => {
    if (fase !== "abierto") return;
    let ultimo = Date.now(), oculta = 0;
    const toque = () => { ultimo = Date.now(); };
    const vis = () => { if (document.hidden) oculta = Date.now(); else { if (oculta && Date.now() - oculta > (esperandoRef.current ? 15 : 2) * 60000) bloquear(); oculta = 0; mirar(); } };
    const mirar = async () => { if (document.hidden || !clave.current) return; if (await hayNuevoEnNube()) { const e = await traerNube(clave.current, estRef.current).catch(() => null); if (e && clave.current) { estRef.current = e; setEst(e); setSync("ok"); } } };
    const t = setInterval(() => { if (Date.now() - ultimo > BLOQUEO_MS) bloquear(); }, 15000);
    const t2 = setInterval(mirar, 45000);
    ["pointerdown", "keydown", "scroll", "touchstart"].forEach(ev => window.addEventListener(ev, toque, { passive: true }));
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); clearInterval(t2); ["pointerdown", "keydown", "scroll", "touchstart"].forEach(ev => window.removeEventListener(ev, toque)); document.removeEventListener("visibilitychange", vis); };
  }, [fase, bloquear]);
  // reintentar lo pendiente cuando vuelve la conexión
  useEffect(() => { const h = () => { if (fase === "abierto" && sync === "sin") guardarYa(); }; window.addEventListener("online", h); const t = setInterval(h, 60000); return () => { window.removeEventListener("online", h); clearInterval(t); }; }, [fase, sync, guardarYa]);

  const traerBanco = useCallback(async (opc) => {
    if (!clave.current || !cabecera.current) return null;
    try {
      const r = await bancoApi({ accion: "estado", pub: cabecera.current.pub, leer: !(opc && opc.sinLeer) });
      setBanco(r); setBancoError("");
      const paqs = r.paquetes || [];
      if (paqs.length && clave.current) {
        let e = estRef.current, nuevos = 0; const hechos = [];
        for (const p of paqs) {
          try { const datos = await abrirDelServidor(cabecera.current, clave.current, p); const x = M.aplicarBanco(e, datos); e = x.est; nuevos += x.nuevos; hechos.push(p.id); }
          catch (err) { if (/decrypt|OperationError/i.test(String(err && (err.name || err.message)))) hechos.push(p.id); }   // de una caja vieja: no se puede abrir
        }
        if (hechos.length && clave.current) {
          estRef.current = e; setEst(e);
          await guardarYa();                              // guardado (cifrado) aquí y en la nube antes de borrar los paquetes
          await bancoApi({ accion: "recibidos", ids: hechos }).catch(() => {});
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
    const t = setTimeout(() => {
      const lista = M.recordatorios(est), h = JSON.stringify(lista);
      let antes = ""; try { antes = localStorage.getItem("rc_rec_huella") || ""; } catch (e) {}
      if (h === antes) return;
      bancoApi({ accion: "recordatorios", lista }).then(() => { try { localStorage.setItem("rc_rec_huella", h); } catch (e) {} }).catch(() => {});
    }, 4000);
    return () => clearTimeout(t);
  }, [fase, est]);

  const ir = (v, args) => { setVista(v); setVistaArgs(args || null); try { localStorage.setItem("rc_vista", v); } catch (e) {} window.scrollTo(0, 0); const cu = document.querySelector(".rc-cuerpo"); if (cu) cu.scrollTop = 0; };
  const ponerOculto = () => { setOculto(o => { try { localStorage.setItem("rc_oculto", o ? "0" : "1"); } catch (e) {} return !o; }); };

  if (fase !== "abierto") return <><style>{ESTILOS}</style><div className="rc-app" style={{ alignItems: "center", justifyContent: "center", padding: 20 }}>
    {fase === "cargando" && <span style={{ color: "var(--text-3)" }}>Abriendo RandomCash…</span>}
    {fase === "error" && <Tarjeta style={{ maxWidth: 420 }}><Logo /><div style={{ color: ROJO, fontSize: 14 }}>{aviso}</div><Boton tipo="verde" onClick={cargar}>Reintentar</Boton></Tarjeta>}
    {fase === "crear" && <CrearPin onCrear={crear} />}
    {fase === "codigo" && <EnseñarCodigo codigo={codigo} onListo={() => { setCodigo(""); setFase("abierto"); }} />}
    {fase === "bloqueado" && <PantallaPin onAbrir={abrir} onFaceId={abrirFaceId} aviso={aviso} />}
  </div></>;

  const guardarMov = (m, aprenderCat) => {
    cambiar(e => { let x = M.poner(e, "movs", m); if (aprenderCat) x = M.aprender(x, x.movs.find(y => y.id === m.id) || m, m.categoria); return { ...x, movs: x.movs.slice().sort((a, b) => b.fecha.localeCompare(a.fecha)) }; },
      aprenderCat ? "Guardado · lo recordaré para los próximos de este comercio" : "Guardado");
    setMov(null);
  };
  return (
    <><style>{ESTILOS}</style>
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
          <span style={{ fontSize: 12, color: sync === "sin" ? ROJO : "var(--text-3)" }} title={sync === "sin" ? "Se guarda en este dispositivo y se subirá al volver la conexión" : "Cifrado y sincronizado"}>
            {sync === "guardando" ? "⏳" : sync === "sin" ? "●" : "🔒"}<span className="rc-sync-txt">{sync === "guardando" ? " Guardando…" : sync === "sin" ? " Sin conexión" : " Sincronizado"}</span></span>
          <Boton peque tipo="nada" onClick={ponerOculto} title={oculto ? "Enseñar las cifras" : "Ocultar las cifras"}>{oculto ? "🙈" : "👁"}</Boton>
          <span className="rc-solo-movil" style={{ display: "contents" }}><Boton peque tipo="nada" onClick={() => ir("cuentas")} title="Cuentas">🏦</Boton><Boton peque tipo="nada" onClick={() => ir("ajustes")} title="Ajustes">⚙️</Boton></span>
          <Boton peque tipo="nada" onClick={bloquear} title="Bloquear">🔒</Boton>
        </header>
        <main className="rc-contenido">
          <h1 style={{ fontSize: 22, margin: "2px 0 14px", fontWeight: 800 }}>{(VISTAS.find(v => v.id === vista) || VISTAS[0]).nombre}</h1>
          {vista === "inicio" && <Inicio est={est} oculto={oculto} ir={ir} abrirMov={setMov} abrirSub={setSub} cambiar={cambiar} />}
          {vista === "movs" && <Movimientos est={est} oculto={oculto} abrirMov={setMov} />}
          {vista === "subs" && <Suscripciones est={est} oculto={oculto} abrirSub={setSub} cambiar={cambiar} ir={ir} />}
          {vista === "balance" && <Balance est={est} oculto={oculto} abrirSub={setSub} abrirMov={setMov} />}
          {vista === "informes" && <Informes est={est} oculto={oculto} />}
          {vista === "metas" && <Metas est={est} oculto={oculto} cambiar={cambiar} />}
          {vista === "cuentas" && <Cuentas key={JSON.stringify(vistaArgs)} est={est} oculto={oculto} cambiar={cambiar} toast={toast} inicial={vistaArgs} banco={bancoAcciones} />}
          {vista === "ajustes" && <Ajustes est={est} cambiar={cambiar} toast={toast} cabecera={cabecera} clave={clave} guardarYa={guardarYa} bloquear={bloquear} />}
        </main>
      </div>
      {est.cuentas.some(c => !c.borrado) && <button className="rc-mas" onClick={() => setMov({})} title="Apuntar un movimiento">+</button>}
      <nav className="rc-abajo">
        {VISTAS.filter(v => v.id !== "ajustes" && v.id !== "cuentas").map(v => <button key={v.id} className={vista === v.id ? "on" : ""} onClick={() => ir(v.id)}><span className="ic">{v.ic}</span>{v.corto || v.nombre}</button>)}
      </nav>
      {mov && <EditarMov est={est} mov={mov} onCerrar={() => setMov(null)} onGuardar={guardarMov} onBorrar={(m) => { cambiar(e => M.borrar(e, "movs", m.id), "Movimiento borrado"); setMov(null); }} />}
      {sub && <EditarSub est={est} sub={sub} cambiar={cambiar} oculto={oculto} onCerrar={() => setSub(null)} onGuardar={(s) => { cambiar(e => M.poner(e, "subs", s), "Guardada"); setSub(null); }} onBorrar={(s) => { cambiar(e => M.borrar(e, "subs", s.id), "Suscripción borrada"); setSub(null); }} />}
      {toastTxt && <div style={{ position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "calc(150px + env(safe-area-inset-bottom,0px))", zIndex: 200, background: "var(--card-2)", border: "1px solid var(--border-2)", borderRadius: 12, padding: "10px 16px", fontSize: 14, fontWeight: 600, boxShadow: "var(--sombra-2)", maxWidth: "90vw" }}>{toastTxt}</div>}
    </div></>);
}

// ------------------------------------------------------------------ PIN
// (30-11) El PIN va en un formulario de verdad (usuario «RandomCash» + contraseña): así el llavero del iPhone ofrece
// guardarlo y lo rellena con Face ID. Y si Face ID está activado en este dispositivo, se abre con la cara sin escribir nada.
const usuarioOculto = <input type="text" name="username" autoComplete="username" value="RandomCash" readOnly tabIndex={-1} aria-hidden="true"
  style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none", left: 0, top: 0 }} />;
const esCancelado = (e) => /NotAllowed|AbortError|cancel/i.test(String(e && ((e.name || "") + " " + (e.message || ""))));
function PantallaPin({ onAbrir, onFaceId, aviso }) {
  const [pin, setPin] = useState(""), [error, setError] = useState(""), [abriendo, setAbriendo] = useState(false), [porCodigo, setPorCodigo] = useState(false);
  const [conCara, setConCara] = useState(() => hayFaceId());
  const abrir = async (ev) => {
    if (ev && ev.preventDefault) ev.preventDefault();
    if (!pin || abriendo) return; setAbriendo(true); setError("");
    try { await onAbrir(pin, porCodigo); } catch (e) { setError(e.message); setPin(""); }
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
        {error && <span style={{ color: ROJO, fontSize: 13 }}>{error}</span>}
        {aviso && <span style={{ color: "#F59E0B", fontSize: 12.5 }}>{aviso}</span>}
        <Boton type="submit" tipo={conCara && !porCodigo ? "normal" : "verde"} style={{ width: "100%" }} disabled={!pin || abriendo}>{abriendo ? "Abriendo…" : "Abrir"}</Boton>
      </form>
      <button type="button" onClick={() => { setPorCodigo(p => !p); setPin(""); setError(""); }} style={{ fontSize: 12.5, color: "var(--text-3)" }}>{porCodigo ? "Usar mi PIN" : "¿Olvidaste el PIN? Usar el código de recuperación"}</button>
    </Tarjeta>);
}

function CrearPin({ onCrear }) {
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
        {b && a !== b && <span style={{ color: ROJO, fontSize: 12.5 }}>No coinciden.</span>}
        {error && <span style={{ color: ROJO, fontSize: 12.5 }}>{error}</span>}
        <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>En el iPhone, deja que el llavero lo guarde: luego te lo rellena con Face ID.</span>
        <Boton type="submit" tipo="verde" disabled={!ok || creando}>{creando ? "Creando tu caja fuerte…" : "Crear RandomCash"}</Boton>
      </form>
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
function Ajustes({ est, cambiar, toast, cabecera, clave, guardarYa, bloquear }) {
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
          <Boton onClick={bloquear}>🔒 Bloquear ahora</Boton>
          <Boton tipo="rojo" onClick={() => { if (window.confirm("Se borra la copia de RandomCash de ESTE dispositivo (la de la nube se queda). ¿Seguro?")) { olvidarAqui(); quitarFaceId(); bloquear(); } }}>Olvidar en este dispositivo</Boton>
        </div>
      </Tarjeta>
      <Tarjeta titulo={enApp ? "En el móvil" : "Icono en el móvil"}>
        <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.6 }}>
          En el iPhone, abre <b>manugrraa.github.io/random-studio/cash.html</b> en Safari → botón Compartir → <b>Añadir a pantalla de inicio</b>. Te queda el icono verde de RandomCash, que abre directamente tus cuentas.
          La primera vez te pedirá entrar con Google y aprobar el móvil desde el portátil, como el Studio.</span>
      </Tarjeta>
      <Tarjeta titulo="Categorías">
        <span style={{ fontSize: 13, color: "var(--text-3)" }}>Las categorías se aprenden solas: cambia la de un movimiento y la recuerdo para ese comercio. Reglas aprendidas: {(est.reglas || []).length}.</span>
        {(est.reglas || []).length > 0 && <Boton peque tipo="nada" style={{ alignSelf: "flex-start" }} onClick={() => { if (window.confirm("¿Olvidar todo lo aprendido de las categorías?")) cambiar(x => ({ ...x, reglas: [] }), "Olvidado"); }}>Olvidar lo aprendido</Boton>}
      </Tarjeta>
      {pin && <CambiarPinVentana onCerrar={() => setPin(false)} onCambiar={async (nuevo) => { cabecera.current = await cambiarPin(cabecera.current, clave.current, nuevo); await guardarYa(); toast("🔑 PIN cambiado en todos tus equipos"); setPin(false); }} />}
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
        <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Tu código de recuperación sigue valiendo, y Face ID también. Si el llavero te pregunta, dile que actualice la contraseña.</span>
        <Boton type="submit" tipo="verde" disabled={!ok || yendo}>{yendo ? "Cambiando…" : "Cambiar"}</Boton>
      </form>
    </Ventana>);
}
