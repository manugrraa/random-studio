/* (10-12-2026) El perfil personal «Manu». Él: «un perfil que sea personal y en ese perfil que yo pueda ver todo… todos los
 * proyectos… todas las checklists… el calendario con todas las cosas de todos los proyectos… y a la hora que ocurre… y una
 * agenda, como la típica agenda de clase… ver diariamente todas las cosas que hacemos… por puntos y por categoría…
 * por aplicación, por apartado, por negocio… cuando acabe una semana, un mes, un año, diga qué barbaridad de cosas he hecho».
 * Solo en sus equipos administradores, con su Google (la sesión del Studio) y su PIN (Face ID en el iPhone). La agenda va
 * cifrada como RandomCash; lo nuevo llega por el buzón (agenda.py en los PCs). Manual: app/manuales/perfil-manu.md */
import React from "react";
import { abrirCaja, abrirConFaceId, activarFaceId, cambiarPin, crearCaja, descifrarDatos, hayFaceId, puedeFaceId, quitarFaceId } from "../cash/cripto";
import { Boton, Campo, Entrada, Selector, Ventana, estiloInput } from "../cash/ui";
import { PERFILES, fotoPerfil } from "../perfiles";
import { STATUSES } from "../base";
import * as N from "./nube";
import "../movil/movil.css";
import { Icons } from "../base";
import * as M from "./modelo";
const { useState, useEffect, useRef, useCallback, useMemo } = React;

const ORO = "#D4AF37", ROJO = "#F87171";
const HUECO = "rm_faceid";
const usuarioOculto = <input type="text" name="username" autoComplete="username" value="Manu" readOnly tabIndex={-1} aria-hidden="true"
  style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />;
const esCancelado = (e) => e && (e.name === "NotAllowedError" || e.name === "AbortError");
const COLORES_PERFIL = ["#D4AF37", "#F472B6", "#3B82F6", "#22C55E", "#F97316", "#A78BFA", "#14B8A6", "#EF4444", "#EAB308", "#38BDF8"];
const FRASE = "Mira todo lo que he conseguido trabajando con pereza, imagínate.";
const FRASE2 = "No doy mi 100 % para que esté compensado.";

function Caja({ children, style, pad = 16 }) {
  return <section style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: pad, display: "flex", flexDirection: "column", gap: 12, minWidth: 0, ...style }}>{children}</section>;
}
const BotonOro = (p) => <Boton {...p} tipo="normal" style={{ background: ORO, color: "#1a1405", border: "1px solid " + ORO, ...(p.style || {}) }} />;
const Punto = ({ c, s = 8 }) => <span style={{ width: s, height: s, borderRadius: 99, background: c, flex: "none", display: "inline-block" }} />;

// ================================================================== la app
export function ManuApp({ onSalir }) {
  const [fase, setFase] = useState("cargando");      // cargando | crear | codigo | bloqueado | abierto | error
  const [doc, setDoc] = useState(null), [nubeDoc, setNubeDoc] = useState(null);
  const [aviso, setAviso] = useState(""), [codigo, setCodigo] = useState("");
  const clave = useRef(null), cabecera = useRef(null);
  const [est, setEst] = useState(null); const estRef = useRef(null);
  const [sync, setSync] = useState("ok");
  const [toastTxt, setToastTxt] = useState("");
  const [vista, setVista] = useState(() => { try { return localStorage.getItem("rm_vista") || "hoy"; } catch (e) { return "hoy"; } });
  const [foto, setFoto] = useState(() => { try { return localStorage.getItem("rs_perfil_foto_manu"); } catch (e) { return null; } });
  useEffect(() => { try { localStorage.setItem("rm_vista", vista); } catch (e) {} }, [vista]);
  const refCab = useRef(null), [altoCab, setAltoCab] = useState(104);
  useEffect(() => {
    const el = refCab.current; if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setAltoCab(el.offsetHeight)); ro.observe(el); setAltoCab(el.offsetHeight);
    return () => ro.disconnect();
  }, [fase]);
  useEffect(() => { const t = document.title; document.title = "Manu · RandomStudio"; return () => { document.title = t; }; }, []);
  const toast = useCallback((t) => { setToastTxt(t); clearTimeout(toast._t); toast._t = setTimeout(() => setToastTxt(""), 3400); }, []);

  const cargar = useCallback(async () => {
    setFase("cargando");
    const r = await N.cargarDoc();
    setNubeDoc(r);
    if (r.doc && r.doc.cabecera) { setDoc(r.doc); setFase("bloqueado"); if (r.sinConexion) setAviso("Sin conexión: abres la copia de este dispositivo."); }
    else if (r.sinConexion) { setFase("error"); setAviso(r.error || "Sin conexión"); }
    else setFase("crear");
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { N.leerFotoManu().then(f => { if (f === undefined) return; try { f ? localStorage.setItem("rs_perfil_foto_manu", f) : localStorage.removeItem("rs_perfil_foto_manu"); } catch (e) {} setFoto(f); }).catch(() => {}); }, []);

  const tGuardar = useRef(null);
  const guardarYa = useCallback(async () => {
    if (!clave.current || !estRef.current) return;
    setSync("guardando");
    const antes = estRef.current;
    const r = await N.guardar(cabecera.current, clave.current, antes);
    if (r.cabecera) cabecera.current = r.cabecera;
    if (!estRef.current) return r;                            // (se bloqueó mientras guardaba)
    // (22-12) si se juntó con lo de otro equipo y además se tocó algo mientras, se quedan las dos cosas y se vuelve a guardar (antes lo
    // juntado se descartaba y el siguiente guardado lo pisaba)
    if (r.juntado) { const e = estRef.current === antes ? r.estado : M.juntar(r.estado, estRef.current); const otra = estRef.current !== antes; estRef.current = e; setEst(e); if (otra) { clearTimeout(tGuardar.current); tGuardar.current = setTimeout(guardarYa, 300); } }
    setSync(r.ok ? "ok" : "sin");
    return r;
  }, []);
  const cambiar = useCallback((fn, msg) => {
    const nuevo = typeof fn === "function" ? fn(estRef.current) : fn;
    estRef.current = nuevo; setEst(nuevo);
    if (msg) toast(msg);
    clearTimeout(tGuardar.current); setSync("guardando");
    tGuardar.current = setTimeout(guardarYa, 900);
  }, [guardarYa, toast]);

  // lo que dejaron los PCs (la historia y lo de cada día)
  const buzon = useCallback(async () => {
    if (!clave.current || !estRef.current) return;
    const r = await N.vaciarBuzon(cabecera.current, clave.current, estRef.current);
    if (!estRef.current) return;
    if (r.n) {
      estRef.current = M.juntar(r.estado, estRef.current); setEst(estRef.current);   // (22-12) con lo que él haya tocado mientras
      clearTimeout(tGuardar.current);
      const g = await guardarYa();
      if (g && g.ok) await r.quitar();                                              // primero guardado; luego se vacía el buzón
      toast("Agenda al día: " + r.n + (r.n === 1 ? " lote nuevo" : " lotes nuevos"));
    } else if (r.yaVistos > 0 && r.quitar) await r.quitar();
  }, [guardarYa, toast]);

  const abrir = async (pin, porCodigo, kDirecta) => {
    const k = kDirecta || await abrirCaja(doc.cabecera, pin, porCodigo);
    clave.current = k; cabecera.current = doc.cabecera;
    const ab = await N.abrirDatos(k, nubeDoc || { local: doc, nube: null }), e = ab.estado || M.estadoVacio();
    estRef.current = e; setEst(e);
    if (ab.subir) { clearTimeout(tGuardar.current); tGuardar.current = setTimeout(guardarYa, 400); }   // a la nube le faltaba algo de este equipo
    setFase("abierto"); setAviso("");
    setTimeout(buzon, 300);
    if (porCodigo) setTimeout(() => toast("Abierto con el código de recuperación: pon un PIN nuevo en Ajustes"), 300);
  };
  const abrirFaceId = async () => abrir(null, false, await abrirConFaceId(doc.cabecera, HUECO));
  const crear = async (pin) => {
    const c = await crearCaja(pin);
    clave.current = c.clave; cabecera.current = c.cabecera;
    const e = M.estadoVacio(); estRef.current = e; setEst(e);
    setCodigo(c.recuperacion); setFase("codigo");
    await guardarYa();
  };
  const bloquear = useCallback(() => {
    clearTimeout(tGuardar.current);
    const pend = estRef.current && clave.current ? N.guardar(cabecera.current, clave.current, estRef.current) : null;
    Promise.resolve(pend).finally(() => { clave.current = null; estRef.current = null; setEst(null); cargar(); });
  }, [cargar]);

  // bloqueo (10 min sin tocar, 3 min en segundo plano) y lo de otros equipos cada 45 s
  useEffect(() => {
    if (fase !== "abierto") return;
    let ultimo = Date.now(), oculto = 0;
    const toque = () => { ultimo = Date.now(); };
    const vis = () => { if (document.hidden) { oculto = Date.now(); if (tGuardar.current) { clearTimeout(tGuardar.current); tGuardar.current = null; guardarYa(); } } else { if (oculto && Date.now() - oculto > 3 * 60000) bloquear(); oculto = 0; } };
    const t = setInterval(async () => {
      if (Date.now() - ultimo > 10 * 60000) return bloquear();
      if (document.hidden) return;
      if (await N.hayNuevoEnNube()) { const r = await N.traerNube(clave.current, cabecera.current).catch(() => null); if (!estRef.current) return; if (r) { cabecera.current = r.cabecera; const j = M.juntar(r.estado, estRef.current); estRef.current = j; setEst(j); } }
      buzon();
    }, 45000);
    ["pointerdown", "keydown", "scroll"].forEach(x => window.addEventListener(x, toque, { passive: true }));
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); ["pointerdown", "keydown", "scroll"].forEach(x => window.removeEventListener(x, toque)); document.removeEventListener("visibilitychange", vis); };
  }, [fase, bloquear, buzon]);

  const marco = (hijo) => (
    <div style={{ minHeight: "100dvh", background: "var(--bg)", color: "var(--text)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
      padding: "calc(20px + env(safe-area-inset-top, 0px)) 16px calc(20px + env(safe-area-inset-bottom, 0px))", gap: 16, boxSizing: "border-box" }}>
      <Cabecita foto={foto} />
      {hijo}
      <button onClick={onSalir} style={{ fontSize: 13, color: "var(--text-3)" }}>Volver a los perfiles</button>
    </div>);

  if (fase === "cargando") return marco(<span style={{ color: "var(--text-3)", fontSize: 14 }}>Abriendo…</span>);
  if (fase === "error") return marco(<Caja style={{ width: "min(380px,100%)", textAlign: "center" }}><b>No se pudo abrir</b><span style={{ fontSize: 13.5, color: "var(--text-2)" }}>{aviso}</span><Boton onClick={cargar}>Reintentar</Boton></Caja>);
  if (fase === "crear") return marco(<CrearPin onCrear={crear} />);
  if (fase === "codigo") return marco(<EnseñarCodigo codigo={codigo} onListo={() => { setCodigo(""); setFase("abierto"); setTimeout(buzon, 500); }} />);
  if (fase === "bloqueado") return marco(<PantallaPin onAbrir={abrir} onFaceId={abrirFaceId} aviso={aviso} />);

  const TABS = [["hoy", "Hoy"], ["calendario", "Calendario"], ["agenda", "Agenda"], ["checklists", "Checklists"], ["ajustes", "Ajustes"]];
  return (
    <div style={{ minHeight: "100dvh", background: "var(--bg)", color: "var(--text)" }}>
      {/* (15-12) Él: «la barra de Manu, todo guardado y cifrado, que se quede arriba pegada». Con sticky se iba en el iPhone
          (el overflow-x del body): ahora va fija y un hueco de su alto le hace sitio. */}
      <div style={{ height: altoCab }} />
      <header ref={refCab} style={{ position: "fixed", top: 0, left: 0, right: 0, zIndex: 50, background: "rgba(10,10,10,.86)", backdropFilter: "blur(14px)", borderBottom: "1px solid var(--border)",
        padding: "calc(10px + env(safe-area-inset-top, 0px)) 16px 0" }}>
        <div style={{ maxWidth: 980, margin: "0 auto", display: "flex", alignItems: "center", gap: 11 }}>
          <img src={foto || fotoBase()} alt="" style={{ width: 36, height: 36, borderRadius: 10, objectFit: "cover", flex: "none" }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 17 }}>Manu</div>
            <div style={{ fontSize: 11.5, color: sync === "sin" ? "#F59E0B" : "var(--text-3)" }}>{sync === "guardando" ? "Guardando…" : sync === "sin" ? "Sin conexión: se sube al volver" : "Todo guardado y cifrado"}</div>
          </div>
          <Boton peque onClick={bloquear} title="Bloquear (pide el PIN otra vez)">Bloquear</Boton>
          <Boton peque tipo="nada" onClick={() => { bloquear(); onSalir(); }} title="Volver a los perfiles">Salir</Boton>
        </div>
        <nav className="solo-pc" style={{ maxWidth: 980, margin: "8px auto 0", display: "flex", gap: 4, overflowX: "auto", scrollbarWidth: "none" }}>
          {TABS.map(([k, n]) => <button key={k} onClick={() => setVista(k)} style={{ padding: "9px 12px", fontSize: 14, fontWeight: 700, whiteSpace: "nowrap",
            color: vista === k ? ORO : "var(--text-2)", borderBottom: "2px solid " + (vista === k ? ORO : "transparent") }}>{n}</button>)}
        </nav>
      </header>
      {/* (22-12) en el móvil, los apartados abajo como en el resto (arriba había que deslizar para llegar a Ajustes) */}
      <nav className="nav-movil mm-nav" aria-label="Apartados">
        {TABS.map(([k, n]) => <button key={k} className={vista === k ? "activo" : ""} onClick={() => { setVista(k); window.scrollTo(0, 0); }}><span className="ico">{ICONO_TAB[k]}</span><span className="txt">{n}</span></button>)}
      </nav>
      <main className="mm-cuerpo" style={{ maxWidth: 980, margin: "0 auto", padding: "16px 14px calc(40px + env(safe-area-inset-bottom, 0px))", display: "flex", flexDirection: "column", gap: 14 }}>
        {vista === "hoy" && <Hoy est={est} irA={setVista} />}
        {vista === "calendario" && <Calendario toast={toast} />}
        {vista === "agenda" && <Agenda est={est} cambiar={cambiar} />}
        {vista === "checklists" && <><Personal est={est} cambiar={cambiar} /><Checklists toast={toast} /></>}
        {vista === "ajustes" && <Ajustes cabecera={cabecera} clave={clave} guardarYa={guardarYa} toast={toast} setFoto={setFoto} est={est} />}
      </main>
      {toastTxt && <div className="mm-toast" style={{ position: "fixed", left: "50%", bottom: "calc(22px + env(safe-area-inset-bottom, 0px))", transform: "translateX(-50%)", zIndex: 200,
        background: "#1c1c1c", border: "1px solid #3a3119", color: "var(--text)", padding: "10px 16px", borderRadius: 12, fontSize: 13.5, maxWidth: "90vw", boxShadow: "0 10px 30px rgba(0,0,0,.5)" }}>{toastTxt}</div>}
    </div>);
}

const ICONO_TAB = { hoy: Icons.home, calendario: Icons.calendar, agenda: Icons.chart, checklists: Icons.tasks, ajustes: Icons.gear };
const INICIAL = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6D365"/><stop offset="1" stop-color="#C9962B"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><text x="50" y="68" font-family="Arial" font-weight="700" font-size="52" text-anchor="middle" fill="#1a1405">M</text></svg>');
const fotoBase = () => { const p = PERFILES.find(x => x.id === "rderandom") || PERFILES[0]; return (p && fotoPerfil(p)) || INICIAL; };
function Cabecita({ foto }) {
  return <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
    <img src={foto || fotoBase()} alt="" style={{ width: 84, height: 84, borderRadius: 22, objectFit: "cover", boxShadow: "0 0 0 1px #3a3119, 0 0 50px rgba(212,175,55,.25)" }} />
    <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 24 }}>Manu</div>
  </div>;
}

// ================================================================== PIN
function PantallaPin({ onAbrir, onFaceId, aviso }) {
  const [pin, setPin] = useState(""), [error, setError] = useState(""), [abriendo, setAbriendo] = useState(false), [porCodigo, setPorCodigo] = useState(false);
  const [conCara, setConCara] = useState(() => hayFaceId(HUECO));
  const abrir = async (ev) => {
    if (ev && ev.preventDefault) ev.preventDefault();
    if (!pin || abriendo) return; setAbriendo(true); setError("");
    try { await onAbrir(pin, porCodigo); } catch (e) { setError(e.message); setPin(""); }
    setAbriendo(false);
  };
  const cara = async (callado) => {
    if (abriendo) return; setAbriendo(true); setError("");
    try { await onFaceId(); } catch (e) { if (!esCancelado(e) && !callado) setError(e.message); if (!hayFaceId(HUECO)) setConCara(false); setAbriendo(false); }
  };
  useEffect(() => { if (conCara) cara(true); }, []); // eslint-disable-line
  return (
    <Caja style={{ width: "min(380px, 100%)", alignItems: "center", textAlign: "center", padding: 24 }}>
      {conCara && !porCodigo && <BotonOro style={{ width: "100%", fontSize: 16 }} disabled={abriendo} onClick={() => cara(false)}>{abriendo ? "Abriendo…" : "Abrir con Face ID"}</BotonOro>}
      <form onSubmit={abrir} autoComplete="on" style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%", alignItems: "center", position: "relative" }}>
        {!porCodigo && usuarioOculto}
        <span style={{ fontSize: 13.5, color: "var(--text-2)" }}>{porCodigo ? "Escribe tu código de recuperación" : conCara ? "o escribe tu PIN" : "Escribe tu PIN"}</span>
        <Entrada key={porCodigo ? "cod" : "pin"} autoFocus={!conCara} type={porCodigo ? "text" : "password"} name={porCodigo ? "codigo" : "password"} autoComplete={porCodigo ? "off" : "current-password"}
          value={pin} onChange={e => setPin(e.target.value)} placeholder={porCodigo ? "XXXX-XXXX-…" : "••••••"}
          style={{ textAlign: "center", fontSize: porCodigo ? 16 : 24, letterSpacing: porCodigo ? 1 : 6 }} />
        {error && <span style={{ color: ROJO, fontSize: 13 }}>{error}</span>}
        {aviso && <span style={{ color: "#F59E0B", fontSize: 12.5 }}>{aviso}</span>}
        {conCara && !porCodigo ? <Boton type="submit" style={{ width: "100%" }} disabled={!pin || abriendo}>{abriendo ? "Abriendo…" : "Abrir"}</Boton>
          : <BotonOro type="submit" style={{ width: "100%" }} disabled={!pin || abriendo}>{abriendo ? "Abriendo…" : "Abrir"}</BotonOro>}
      </form>
      <button type="button" onClick={() => { setPorCodigo(p => !p); setPin(""); setError(""); }} style={{ fontSize: 12.5, color: "var(--text-3)" }}>{porCodigo ? "Usar mi PIN" : "¿Olvidaste el PIN? Usar el código de recuperación"}</button>
    </Caja>);
}
function CrearPin({ onCrear }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [creando, setCreando] = useState(false), [error, setError] = useState("");
  const ok = a.length >= 6 && a === b;
  const crear = async (ev) => { if (ev && ev.preventDefault) ev.preventDefault(); if (!ok || creando) return; setCreando(true); try { await onCrear(a); } catch (e) { setError(e.message); setCreando(false); } };
  return (
    <Caja style={{ width: "min(420px, 100%)", padding: 24, gap: 14 }}>
      <span style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.55 }}>Crea el <b>PIN de tu perfil</b>. Con él se cifra tu agenda: ni la nube, ni GitHub, ni nadie puede leerla sin él. Puede ser el mismo que el de RandomCash o uno distinto.</span>
      <form onSubmit={crear} autoComplete="on" style={{ display: "flex", flexDirection: "column", gap: 14, position: "relative" }}>
        {usuarioOculto}
        <Campo etiqueta="PIN (mínimo 6)"><Entrada type="password" name="password" autoFocus value={a} onChange={e => setA(e.target.value)} autoComplete="new-password" /></Campo>
        <Campo etiqueta="Repítelo"><Entrada type="password" name="password2" value={b} onChange={e => setB(e.target.value)} autoComplete="new-password" /></Campo>
        {a && a.length < 6 && <span style={{ color: "#F59E0B", fontSize: 12.5 }}>Al menos 6 caracteres.</span>}
        {b && a !== b && <span style={{ color: ROJO, fontSize: 12.5 }}>No coinciden.</span>}
        {error && <span style={{ color: ROJO, fontSize: 12.5 }}>{error}</span>}
        <BotonOro type="submit" disabled={!ok || creando}>{creando ? "Creando tu caja fuerte…" : "Crear mi perfil"}</BotonOro>
      </form>
    </Caja>);
}
function EnseñarCodigo({ codigo, onListo }) {
  const [visto, setVisto] = useState(false);
  return (
    <Caja style={{ width: "min(460px, 100%)", padding: 24, gap: 14 }}>
      <b style={{ fontSize: 18 }}>Tu código de recuperación</b>
      <span style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.55 }}>Si olvidas el PIN, solo esto abre tu perfil. <b>Apúntalo en papel</b> o guárdalo en un sitio seguro. No se vuelve a enseñar y nadie puede recuperarlo.</span>
      <div style={{ fontFamily: "ui-monospace, Consolas, monospace", fontSize: 19, fontWeight: 800, letterSpacing: 1, textAlign: "center", padding: 14, borderRadius: 12, background: "var(--card-2)", userSelect: "all", wordBreak: "break-all" }}>{codigo}</div>
      <label style={{ display: "flex", gap: 8, fontSize: 13.5, alignItems: "center" }}><input type="checkbox" checked={visto} onChange={e => setVisto(e.target.checked)} /> Lo he guardado</label>
      <BotonOro disabled={!visto} onClick={onListo}>Entrar</BotonOro>
    </Caja>);
}

// ================================================================== el calendario de todo
const K_CAL = "rm_cal";
function useCalendarioTodo() {
  const [eventos, setEventos] = useState(() => { try { return JSON.parse(localStorage.getItem(K_CAL) || "null") || null; } catch (e) { return null; } });
  const [cargando, setCargando] = useState(false), [error, setError] = useState("");
  // (15-12) Él: «si pulso en uno, se pulsan los 2». Carental y Telepizza venían dos veces en PERFILES (el del servidor y
  // su copia dentro de la empresa) con el mismo id: uno por id.
  // (15-12) los negocios (Carental, Telepizza…) salen de MDM Studio, que es donde está su plan de verdad: su copia del
  // Studio solo tenía vídeos viejos de pruebas
  const perfiles = useMemo(() => { const vistos = new Set(); return PERFILES.filter(p => p.activo && !p.local && p.tipo !== "empresa" && p.tipo !== "negocio" && !vistos.has(p.id) && vistos.add(p.id)); }, []);
  const cargar = useCallback(async () => {
    setCargando(true); setError("");
    const out = []; let fallos = 0, falloMdm = "";
    const negociosMdm = [];
    const hoy = M.hoyISO();
    const mdm = N.leerMdm(M.sumarDias(hoy, -120), M.sumarDias(hoy, 240)).then(d => {
      const ns = (d.negocios || []).filter(n => !n.canal);
      ns.forEach(n => negociosMdm.push({ id: n.id, nombre: n.nombre, color: n.color || "#22C55E", mdm: true }));
      for (const v of d.videos || []) {
        const n = ns.find(x => x.id === v.negocio); if (!n || !v.fecha) continue;
        out.push({ id: "mdm:" + v.id, perfil: n.id, nombre: n.nombre, color: n.color || "#22C55E", fecha: String(v.fecha).slice(0, 10), hora: v.hora || "",
          titulo: v.titulo || "(sin título)", estado: v.fase || "idea", tipo: v.tipo || "video", vid: v.id, mdm: true });
      }
    }).catch(e => { falloMdm = e.message || String(e); });
    await Promise.all([mdm, ...perfiles.map(async (p, i) => {
      try {
        const d = await N.leerPerfil(p.id);
        for (const v of (d && d.videos) || []) {
          if (!v || !v.date || v.deleted) continue;
          out.push({ id: p.id + ":" + v.id, perfil: p.id, nombre: p.nombre, color: COLORES_PERFIL[i % COLORES_PERFIL.length], fecha: String(v.date).slice(0, 10),
            hora: v.time || "", titulo: v.title || "(sin título)", estado: v.status || "", formato: v.format || "", tipo: v.type || "",
            vid: v.id, yt: v.youtubeStatus || "" });
        }
      } catch (e) { fallos++; }
    })]);
    out.sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    const r = { at: Date.now(), lista: out, perfiles: [...perfiles.map((p, i) => ({ id: p.id, nombre: p.nombre, color: COLORES_PERFIL[i % COLORES_PERFIL.length] })), ...negociosMdm] };
    setEventos(r); try { localStorage.setItem(K_CAL, JSON.stringify(r)); } catch (e) {}
    const avisos = [];
    if (fallos) avisos.push(fallos === perfiles.length ? "No se pudieron leer los calendarios (¿sin conexión?)" : "No se pudo leer el calendario de " + fallos + (fallos === 1 ? " perfil" : " perfiles"));
    if (falloMdm) avisos.push("MDM Studio: " + falloMdm);
    if (avisos.length) setError(avisos.join(" · "));
    setCargando(false);
  }, [perfiles]);
  useEffect(() => { if (!eventos || Date.now() - eventos.at > 10 * 60000) cargar(); }, []); // eslint-disable-line
  const ev = eventos || { lista: [], perfiles: [] };
  const unicos = (xs, k) => { const v = new Set(); return xs.filter(x => !v.has(k(x)) && v.add(k(x))); };
  const cambiarUno = useCallback((id, campos) => setEventos(r => {
    if (!r) return r;
    const lista = r.lista.map(e => e.id === id ? { ...e, ...campos } : e).sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
    const n = { ...r, lista }; try { localStorage.setItem(K_CAL, JSON.stringify(n)); } catch (e) {} return n;
  }), []);
  return { eventos: { ...ev, lista: unicos(ev.lista, e => e.id), perfiles: unicos(ev.perfiles, p => p.id) }, cargando, error, cargar, cambiarUno };
}
const ESTADOS = { idea: "Idea", guion: "Guion listo", montado: "Montado", revisado: "Revisado", subido: "Subido", grabado: "Grabado", grabando: "Grabando", editado: "Editado", editando: "Editando", programado: "Programado", publicado: "Publicado",
  grabacion: "Grabado", edicion: "Editado" };
function FilaEvento({ e, onTocar }) {
  return <div onClick={onTocar} role="button" style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 2px", borderBottom: "1px solid var(--border)", cursor: onTocar ? "pointer" : "default" }}>
    <span style={{ width: 44, fontSize: 13, fontWeight: 700, color: "var(--text-2)", flex: "none", fontVariantNumeric: "tabular-nums" }}>{e.hora || "—"}</span>
    <Punto c={e.color} s={9} />
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.titulo}</div>
      <div style={{ fontSize: 12, color: "var(--text-3)" }}>{e.nombre}{e.estado ? " · " + (ESTADOS[e.estado] || e.estado) : ""}</div>
    </div>
    {onTocar && <span style={{ color: "var(--text-3)", fontSize: 18, flex: "none" }}>›</span>}
  </div>;
}

/* (15-12) Él: «desde el perfil personal de Random Studio no puedo gestionar nada… quiero que esté todo sincronizado».
 * Tocar un vídeo del calendario lo abre aquí: título, día, hora y estado. Se guarda en SU perfil (solo ese vídeo). */
// (15-12) las fases de MDM Studio (las mismas que src/mdm/contenido.jsx › FASES)
const FASES_MDM = [["idea", "Idea"], ["guion", "Guion listo"], ["grabado", "Grabado"], ["montado", "Montado"], ["revisado", "Revisado"], ["subido", "Subido"], ["publicado", "Publicado"]];
export function EditarEvento({ e, onCerrar, onGuardado, toast }) {
  const [x, setX] = useState({ titulo: e.titulo === "(sin título)" ? "" : e.titulo, fecha: e.fecha, hora: e.hora, estado: e.estado || "idea" });
  const [guardando, setGuardando] = useState(false), [error, setError] = useState("");
  const enYouTube = e.yt === "scheduled" || e.yt === "published";
  const guardarMdm = async () => {
    const campos = {};
    if (x.titulo.trim() && x.titulo.trim() !== e.titulo) campos.titulo = x.titulo.trim();
    if (x.fecha !== e.fecha) campos.fecha = x.fecha;
    if (x.hora !== e.hora) campos.hora = x.hora || null;
    if (x.estado !== e.estado) campos.fase = x.estado;
    if (!Object.keys(campos).length) return onCerrar();
    setGuardando(true); setError("");
    try {
      await N.cambiarMdm(e.vid, e.perfil, campos);
      onGuardado({ ...(campos.titulo ? { titulo: campos.titulo } : {}), ...(campos.fecha ? { fecha: campos.fecha } : {}), ...("hora" in campos ? { hora: campos.hora || "" } : {}), ...(campos.fase ? { estado: campos.fase } : {}) });
      toast("Guardado en MDM Studio › " + e.nombre); onCerrar();
    } catch (err) { setError(err.message); setGuardando(false); }
  };
  const abrirMdm = () => { if (window.studioFS && window.studioFS.abrirMdm) window.studioFS.abrirMdm(); else window.open("mdm.html", "_blank"); };
  if (e.mdm) return <Ventana titulo={e.nombre + " · MDM Studio"} onCerrar={onCerrar}>
    <Campo etiqueta="Título"><Entrada value={x.titulo} onChange={ev => setX({ ...x, titulo: ev.target.value })} placeholder="(sin título)" /></Campo>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
      <Campo etiqueta="Día"><Entrada type="date" value={x.fecha} onChange={ev => setX({ ...x, fecha: ev.target.value })} /></Campo>
      <Campo etiqueta="Hora"><Entrada type="time" value={x.hora} onChange={ev => setX({ ...x, hora: ev.target.value })} /></Campo>
    </div>
    <Campo etiqueta="Fase"><Selector value={x.estado} onChange={ev => setX({ ...x, estado: ev.target.value })}>
      {FASES_MDM.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
    </Selector></Campo>
    {error && <span style={{ color: ROJO, fontSize: 13 }}>{error}</span>}
    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
      <Boton tipo="nada" onClick={abrirMdm}>Abrir MDM Studio</Boton>
      <span style={{ flex: 1 }} />
      <Boton tipo="nada" onClick={onCerrar}>Cancelar</Boton>
      <BotonOro onClick={guardarMdm} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</BotonOro>
    </div>
  </Ventana>;
  const guardar = async () => {
    const campos = {};
    if (x.titulo.trim() && x.titulo.trim() !== e.titulo) campos.title = x.titulo.trim();
    if (!enYouTube && x.fecha !== e.fecha) campos.date = x.fecha;
    if (!enYouTube && x.hora !== e.hora) campos.time = x.hora;
    if (x.estado !== e.estado) campos.status = x.estado;
    if (!Object.keys(campos).length) return onCerrar();
    setGuardando(true); setError("");
    try {
      await N.cambiarVideo(e.perfil, e.vid, campos);
      onGuardado({ ...(campos.title ? { titulo: campos.title } : {}), ...(campos.date ? { fecha: campos.date } : {}), ...(campos.time !== undefined ? { hora: campos.time } : {}), ...(campos.status ? { estado: campos.status } : {}) });
      toast("Guardado en " + e.nombre); onCerrar();
    } catch (err) { setError(err.message); setGuardando(false); }
  };
  return <Ventana titulo={e.nombre} onCerrar={onCerrar}>
    <Campo etiqueta="Título"><Entrada value={x.titulo} onChange={ev => setX({ ...x, titulo: ev.target.value })} placeholder="(sin título)" /></Campo>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
      <Campo etiqueta="Día"><Entrada type="date" value={x.fecha} disabled={enYouTube} onChange={ev => setX({ ...x, fecha: ev.target.value })} /></Campo>
      <Campo etiqueta="Hora"><Entrada type="time" value={x.hora} disabled={enYouTube} onChange={ev => setX({ ...x, hora: ev.target.value })} /></Campo>
    </div>
    {enYouTube && <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Ya está {e.yt === "published" ? "publicado" : "programado"} en YouTube: el día y la hora se cambian desde su perfil, para que YouTube cambie también.</span>}
    <Campo etiqueta="Estado"><Selector value={x.estado} onChange={ev => setX({ ...x, estado: ev.target.value })}>
      {Object.entries(STATUSES).map(([k, s]) => <option key={k} value={k}>{s.label === "Editados" ? "Editado" : s.label}</option>)}
      {!STATUSES[x.estado] && <option value={x.estado}>{ESTADOS[x.estado] || x.estado}</option>}
    </Selector></Campo>
    {error && <span style={{ color: ROJO, fontSize: 13 }}>{error}</span>}
    <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
      <Boton tipo="nada" onClick={onCerrar}>Cancelar</Boton>
      <BotonOro onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</BotonOro>
    </div>
  </Ventana>;
}
function Calendario({ toast }) {
  const { eventos, cargando, error, cargar, cambiarUno } = useCalendarioTodo();
  const [editando, setEditando] = useState(null);
  const [mes, setMes] = useState(() => M.hoyISO().slice(0, 7) + "-01");
  const [dia, setDia] = useState(M.hoyISO());
  const [ocultos, setOcultos] = useState({});
  const lista = eventos.lista.filter(e => !ocultos[e.perfil]);
  const porDia = useMemo(() => { const m = {}; for (const e of lista) (m[e.fecha] = m[e.fecha] || []).push(e); return m; }, [lista]);
  const d0 = M.deISO(mes), primero = M.lunesDe(mes);
  const celdas = Array.from({ length: 42 }, (_, i) => M.sumarDias(primero, i));
  const hoy = M.hoyISO();
  return <>
    <Caja>
      <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
        <Boton peque onClick={() => setMes(M.moverRango("mes", mes, -1))}>‹</Boton>
        <b style={{ flex: 1, minWidth: 0, textAlign: "center", fontSize: 15.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{M.tituloRango("mes", mes)}</b>
        <Boton peque onClick={() => setMes(M.moverRango("mes", mes, 1))}>›</Boton>
        <Boton peque onClick={() => { setMes(hoy.slice(0, 7) + "-01"); setDia(hoy); }}>Hoy</Boton>
        <Boton peque onClick={cargar} disabled={cargando} title="Actualizar">{cargando ? "…" : "↻"}</Boton>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {eventos.perfiles.map(p => <button key={p.id} onClick={() => setOcultos(o => ({ ...o, [p.id]: !o[p.id] }))}
          style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 10px", borderRadius: 99, fontSize: 12.5, fontWeight: 600, border: "1px solid var(--border)", opacity: ocultos[p.id] ? .4 : 1, background: "var(--card-2)" }}>
          <Punto c={p.color} />{p.nombre}</button>)}
      </div>
      {error && <span style={{ fontSize: 12.5, color: "#F59E0B" }}>{error}</span>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 3 }}>
        {["L", "M", "X", "J", "V", "S", "D"].map(x => <div key={x} style={{ textAlign: "center", fontSize: 11.5, color: "var(--text-3)", fontWeight: 700 }}>{x}</div>)}
        {celdas.map(c => {
          const es = porDia[c] || [], fuera = M.deISO(c).getMonth() !== d0.getMonth();
          return <button key={c} onClick={() => setDia(c)} style={{ minHeight: 48, borderRadius: 9, padding: 4, display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
            background: c === dia ? "rgba(212,175,55,.16)" : "var(--card-2)", border: "1px solid " + (c === dia ? ORO : c === hoy ? "#3a3119" : "transparent"), opacity: fuera ? .35 : 1 }}>
            <span style={{ fontSize: 12.5, fontWeight: c === hoy ? 800 : 600, color: c === hoy ? ORO : "var(--text)" }}>{M.deISO(c).getDate()}</span>
            <span style={{ display: "flex", flexWrap: "wrap", gap: 2, justifyContent: "center" }}>{es.slice(0, 6).map(e => <Punto key={e.id} c={e.color} s={5} />)}</span>
          </button>;
        })}
      </div>
    </Caja>
    <Caja>
      <b style={{ fontSize: 15 }}>{M.tituloRango("dia", dia)}</b>
      {(porDia[dia] || []).length ? (porDia[dia] || []).map(e => <FilaEvento key={e.id} e={e} onTocar={() => setEditando({ ...e, vid: e.vid || (e.mdm ? e.id.slice(4) : e.id.slice(e.perfil.length + 1)) })} />)
        : <span style={{ fontSize: 13.5, color: "var(--text-3)" }}>Nada en el calendario este día.</span>}
    </Caja>
    <span style={{ fontSize: 12, color: "var(--text-3)", textAlign: "center" }}>Los calendarios de todos tus perfiles juntos. Toca un vídeo para cambiarlo.</span>
    {editando && <EditarEvento e={editando} toast={toast} onCerrar={() => setEditando(null)} onGuardado={(c) => cambiarUno(editando.id, c)} />}
  </>;
}

// ================================================================== la agenda
const VISTAS = [["dia", "Día"], ["semana", "Semana"], ["mes", "Mes"], ["anio", "Año"]];
function Agenda({ est, cambiar }) {
  const [vista, setVista] = useState("dia"), [f, setF] = useState(M.hoyISO()), [area, setArea] = useState(""), [editando, setEditando] = useState(null);
  const [desde, hasta] = M.rango(vista, f);
  const ps = M.puntosDe(est, desde, hasta, area);
  const c = M.cifras(M.puntosDe(est, desde, hasta));
  const dias = useMemo(() => { const m = new Map(); for (const p of ps) { if (!m.has(p.fecha)) m.set(p.fecha, []); m.get(p.fecha).push(p); } return [...m.entries()].sort((a, b) => a[0] < b[0] ? 1 : -1); }, [ps]);
  return <>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
      {VISTAS.map(([k, n]) => <button key={k} onClick={() => setVista(k)} style={{ padding: "7px 13px", borderRadius: 99, fontSize: 13.5, fontWeight: 700,
        border: "1px solid " + (vista === k ? ORO : "var(--border)"), color: vista === k ? ORO : "var(--text)", background: vista === k ? "rgba(212,175,55,.12)" : "var(--card)" }}>{n}</button>)}
      <span style={{ flex: 1 }} />
      <BotonOro peque onClick={() => setEditando({ nuevo: true, fecha: vista === "dia" ? f : M.hoyISO(), area: "RandomStudio", negocio: "", texto: "", version: "" })}>+ Apuntar</BotonOro>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <Boton peque onClick={() => setF(M.moverRango(vista, f, -1))}>‹</Boton>
      <b style={{ flex: 1, textAlign: "center", fontSize: 16 }}>{M.tituloRango(vista, f)}</b>
      <Boton peque onClick={() => setF(M.moverRango(vista, f, 1))}>›</Boton>
      <Boton peque onClick={() => setF(M.hoyISO())}>Hoy</Boton>
    </div>
    <Resumen vista={vista} c={c} titular={vista === "dia" && est.titulares[f] ? est.titulares[f].texto : ""} area={area} setArea={setArea} />
    {vista === "anio" && <Meses est={est} anio={M.deISO(f).getFullYear()} onMes={(m) => { setVista("mes"); setF(m); }} />}
    {!ps.length && <Caja><span style={{ fontSize: 14, color: "var(--text-3)", textAlign: "center", padding: "14px 0" }}>{vista === "dia" ? "Nada apuntado este día." : "Nada apuntado en este periodo."}</span></Caja>}
    {vista === "dia" ? <PorAreas ps={ps} onTocar={setEditando} />
      : dias.map(([d, lista]) => <Caja key={d} pad={14}>
        <button onClick={() => { setVista("dia"); setF(d); }} style={{ textAlign: "left", display: "flex", flexDirection: "column", gap: 2 }}>
          <b style={{ fontSize: 14.5 }}>{M.tituloRango("dia", d)}</b>
          {est.titulares[d] && <span style={{ fontSize: 13, color: ORO }}>{est.titulares[d].texto}</span>}
        </button>
        <PorAreas ps={lista} onTocar={setEditando} compacto={vista === "anio"} />
      </Caja>)}
    {editando && <EditarPunto p={editando} onCerrar={() => setEditando(null)} cambiar={cambiar} />}
  </>;
}
function Resumen({ vista, c, titular, area, setArea }) {
  const max = c.porArea.length ? c.porArea[0][1] : 1;
  return <Caja>
    {titular && <div style={{ fontSize: 15.5, fontWeight: 700, color: ORO }}>{titular}</div>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
      {[["Cosas hechas", c.total], [vista === "dia" ? "Áreas" : "Días con algo", vista === "dia" ? c.porArea.length : c.dias], ["Versiones", c.versiones]].map(([n, v]) =>
        <div key={n} style={{ background: "var(--card-2)", borderRadius: 12, padding: "10px 8px", textAlign: "center" }}>
          <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 24, color: ORO }}>{v}</div>
          <div style={{ fontSize: 11.5, color: "var(--text-3)", fontWeight: 600 }}>{n}</div></div>)}
    </div>
    {vista !== "dia" && c.porArea.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      {c.porArea.map(([a, n]) => <button key={a} onClick={() => setArea(x => x === a ? "" : a)} style={{ display: "flex", alignItems: "center", gap: 8, opacity: area && area !== a ? .45 : 1 }}>
        <span style={{ width: 118, fontSize: 12.5, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a}</span>
        <span style={{ flex: 1, height: 8, borderRadius: 99, background: "var(--card-2)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: (n / max * 100) + "%", background: M.colorArea(a), borderRadius: 99 }} /></span>
        <span style={{ width: 30, fontSize: 12.5, textAlign: "right", fontWeight: 700 }}>{n}</span></button>)}
      {area && <button onClick={() => setArea("")} style={{ fontSize: 12.5, color: "var(--text-3)", alignSelf: "flex-start" }}>Ver todas las áreas</button>}
    </div>}
    {vista === "anio" && c.total > 0 && <div style={{ fontSize: 13, color: "var(--text-2)", fontStyle: "italic", textAlign: "center", lineHeight: 1.5 }}>«{FRASE}»<br />«{FRASE2}»</div>}
  </Caja>;
}
function Meses({ est, anio, onMes }) {
  const n = Array.from({ length: 12 }, (_, m) => { const [a, b] = M.rango("mes", M.iso(new Date(anio, m, 1))); return M.puntosDe(est, a, b).length; });
  const max = Math.max(1, ...n);
  return <Caja>
    <div style={{ display: "flex", alignItems: "flex-end", gap: 4, height: 110 }}>
      {n.map((v, m) => <button key={m} onClick={() => onMes(M.iso(new Date(anio, m, 1)))} title={M.nombreMes(m) + ": " + v}
        style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4, height: "100%", justifyContent: "flex-end" }}>
        <span style={{ fontSize: 10.5, color: "var(--text-3)" }}>{v || ""}</span>
        <span style={{ width: "100%", height: Math.max(2, v / max * 80), background: v ? ORO : "var(--card-2)", borderRadius: 5 }} />
        <span style={{ fontSize: 10.5, color: "var(--text-2)", fontWeight: 700 }}>{M.nombreMes(m).slice(0, 3)}</span>
      </button>)}
    </div>
  </Caja>;
}
function PorAreas({ ps, onTocar, compacto }) {
  const grupos = useMemo(() => {
    const g = new Map();
    for (const p of ps) { const k = p.area + (p.negocio ? " › " + p.negocio : ""); if (!g.has(k)) g.set(k, { area: p.area, negocio: p.negocio, lista: [] }); g.get(k).lista.push(p); }
    return [...g.values()].sort((a, b) => M.ordenArea(a.area) - M.ordenArea(b.area) || String(a.negocio || "").localeCompare(String(b.negocio || "")));
  }, [ps]);
  return <div style={{ display: "flex", flexDirection: "column", gap: compacto ? 8 : 12 }}>
    {grupos.map(g => <div key={g.area + g.negocio} style={compacto ? {} : { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: "12px 14px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12.5, fontWeight: 800, color: M.colorArea(g.area), textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 5 }}>
        <Punto c={M.colorArea(g.area)} />{g.area}{g.negocio ? <span style={{ color: "var(--text-2)" }}>› {g.negocio}</span> : null}<span style={{ color: "var(--text-3)", fontWeight: 600 }}>· {g.lista.length}</span></div>
      <ul style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 4 }}>
        {g.lista.map(p => <li key={p.id} onClick={() => onTocar({ ...p })} style={{ fontSize: compacto ? 13 : 14, lineHeight: 1.45, cursor: "pointer", color: "var(--text)" }}>
          {p.texto}{p.version && !p.texto.includes(p.version) ? <span style={{ color: "var(--text-3)", fontSize: 12 }}> · {p.version}</span> : null}</li>)}
      </ul>
    </div>)}
  </div>;
}
function EditarPunto({ p, onCerrar, cambiar }) {
  const [x, setX] = useState(p);
  const ok = x.texto.trim().length > 1 && /^\d{4}-\d{2}-\d{2}$/.test(x.fecha);
  const guardar = () => {
    if (!ok) return;
    const ahora = Date.now();
    const id = x.nuevo ? M.nuevoId() : x.id;
    cambiar(e => ({ ...e, puntos: { ...e.puntos, [id]: { ...(e.puntos[id] || { creado: ahora, origen: "manu" }), id, fecha: x.fecha, area: x.area, negocio: x.area === "MDM" && x.negocio.trim() ? x.negocio.trim() : null,
      texto: x.texto.trim().replace(/\s+/g, " ").slice(0, 400), version: (x.version || "").trim() || null, cambio: ahora } } }), x.nuevo ? "Apuntado" : "Guardado");
    onCerrar();
  };
  const borrar = () => { if (!window.confirm("¿Quitar este punto de la agenda?")) return; cambiar(e => ({ ...e, puntos: { ...e.puntos, [x.id]: { ...e.puntos[x.id], borrado: true, cambio: Date.now() } } }), "Quitado"); onCerrar(); };
  return <Ventana titulo={x.nuevo ? "Apuntar algo hecho" : "Editar"} onCerrar={onCerrar}>
    <Campo etiqueta="Qué hiciste" ayuda="En el iPhone puedes dictarlo con el micrófono del teclado.">
      <textarea value={x.texto} onChange={e => setX({ ...x, texto: e.target.value })} rows={3} autoFocus style={{ ...estiloInput, resize: "vertical" }} onKeyDown={e => e.stopPropagation()} /></Campo>
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
      <Campo etiqueta="Día"><Entrada type="date" value={x.fecha} onChange={e => setX({ ...x, fecha: e.target.value })} /></Campo>
      <Campo etiqueta="Área"><Selector value={x.area} onChange={e => setX({ ...x, area: e.target.value })}>{M.AREAS.map(a => <option key={a.id} value={a.id}>{a.id}</option>)}</Selector></Campo>
    </div>
    {x.area === "MDM" && <Campo etiqueta="Negocio"><Entrada value={x.negocio || ""} onChange={e => setX({ ...x, negocio: e.target.value })} placeholder="Carental, Telepizza Jaén…" /></Campo>}
    <div style={{ display: "flex", gap: 8 }}>
      {!x.nuevo && <Boton tipo="rojo" onClick={borrar}>Quitar</Boton>}
      <span style={{ flex: 1 }} />
      <Boton onClick={onCerrar}>Cancelar</Boton><BotonOro disabled={!ok} onClick={guardar}>{x.nuevo ? "Apuntar" : "Guardar"}</BotonOro>
    </div>
  </Ventana>;
}

// ================================================================== hoy
function Hoy({ est, irA }) {
  const hoy = M.hoyISO();
  const { eventos } = useCalendarioTodo();
  const deHoy = eventos.lista.filter(e => e.fecha === hoy);
  const proximos = eventos.lista.filter(e => e.fecha > hoy).slice(0, 6);
  const psHoy = M.puntosDe(est, hoy, hoy);
  const [l] = M.rango("semana", hoy), [m0] = M.rango("mes", hoy), [a0] = M.rango("anio", hoy);
  const sem = M.puntosDe(est, l, hoy).length, mes = M.puntosDe(est, m0, hoy).length, anio = M.puntosDe(est, a0, hoy).length;
  const tit = M.fechaLarga(hoy);
  return <>
    <div><div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 24 }}>{tit.charAt(0).toUpperCase() + tit.slice(1)}</div>
      {est.titulares[hoy] && <div style={{ color: ORO, fontWeight: 700, marginTop: 4 }}>{est.titulares[hoy].texto}</div>}</div>
    <span style={{ fontSize: 12.5, color: "var(--text-3)", fontWeight: 700, marginBottom: -6 }}>Cosas hechas</span>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8 }}>
      {[["Esta semana", sem], ["Este mes", mes], ["Este año", anio]].map(([n, v]) => <button key={n} onClick={() => irA("agenda")}
        style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: "12px 8px", textAlign: "center" }}>
        <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 26, color: ORO }}>{v}</div>
        <div style={{ fontSize: 11.5, color: "var(--text-3)", fontWeight: 600 }}>{n}</div></button>)}
    </div>
    <Caja>
      <div style={{ display: "flex", alignItems: "center" }}><b style={{ flex: 1, fontSize: 15 }}>Hoy en el calendario</b><Boton peque tipo="nada" onClick={() => irA("calendario")}>Ver todo</Boton></div>
      {deHoy.length ? deHoy.map(e => <FilaEvento key={e.id} e={e} />) : <span style={{ fontSize: 13.5, color: "var(--text-3)" }}>Nada programado para hoy.</span>}
      {proximos.length > 0 && <><b style={{ fontSize: 13, color: "var(--text-2)", marginTop: 4 }}>Lo próximo</b>
        {proximos.map(e => <div key={e.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13 }}><span style={{ width: 56, color: "var(--text-3)", flex: "none" }}>{M.fechaCorta(e.fecha)}</span><Punto c={e.color} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.titulo}</span></div>)}</>}
    </Caja>
    <Caja>
      <div style={{ display: "flex", alignItems: "center" }}><b style={{ flex: 1, fontSize: 15 }}>Hecho hoy</b><Boton peque tipo="nada" onClick={() => irA("agenda")}>Agenda</Boton></div>
      {psHoy.length ? <PorAreas ps={psHoy} onTocar={() => irA("agenda")} compacto /> : <span style={{ fontSize: 13.5, color: "var(--text-3)" }}>Todavía nada apuntado hoy. Lo que se haga en las sesiones aparece solo.</span>}
    </Caja>
  </>;
}

// ================================================================== checklists (las de todos los apartados)
// ================================================================== personal: compras y objetivos (18-12)
/* Él: «un apartado de la checklist de personal: ahí voy a añadir compras y objetivos de cara a futuro en los negocios que
   quiero tener» (el primero, el MacBook para viajar). Va cifrado con la agenda (est.personal), no en las checklists de la
   nube, que ven todos los perfiles. */
const VACIO_P = { tipo: "compra", texto: "", precio: "", detalle: "", enlace: "" };
export function Personal({ est, cambiar }) {
  const [form, setForm] = useState(null), [verHechos, setVerHechos] = useState(false);
  const todos = Object.values(est.personal || {}).filter(x => !x.borrado);
  const grupo = (t) => todos.filter(x => x.tipo === t).sort((a, b) => (a.hecho - b.hecho) || (a.creado - b.creado));
  const tocar = (id, cambio, msg) => cambiar(e => ({ ...e, personal: { ...(e.personal || {}), [id]: { ...e.personal[id], ...cambio, cambio: Date.now() } } }), msg);
  const guardarForm = () => {
    const x = M.itemPersonal({ ...form, id: form.id || undefined, creado: form.creado, hecho: form.hecho });
    if (!x) return;
    cambiar(e => ({ ...e, personal: { ...(e.personal || {}), [x.id]: x } }), form.id ? "Cambiado" : (x.tipo === "compra" ? "Compra apuntada" : "Objetivo apuntado"));
    setForm(null);
  };
  const pendCompras = grupo("compra").filter(x => !x.hecho), total = pendCompras.reduce((s, x) => s + (x.precio || 0), 0);
  const Fila = ({ x }) => (
    <div style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 0", borderTop: "1px solid var(--border)", opacity: x.hecho ? .55 : 1 }}>
      <input type="checkbox" checked={!!x.hecho} onChange={() => tocar(x.id, { hecho: !x.hecho, ...(!x.hecho ? { hechoEn: Date.now() } : {}) }, !x.hecho ? (x.tipo === "compra" ? "Comprado" : "Conseguido") : "Vuelve a pendiente")}
        style={{ marginTop: 4, width: 17, height: 17, accentColor: ORO, flex: "none" }} />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 3 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
          <span style={{ fontSize: 14.5, fontWeight: 700, textDecoration: x.hecho ? "line-through" : "none", wordBreak: "break-word" }}>{x.texto}</span>
          {x.precio != null && <span style={{ fontSize: 13.5, fontWeight: 800, color: ORO }}>{M.euros(x.precio)}</span>}
        </div>
        {x.detalle && <span style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.45, whiteSpace: "pre-wrap" }}>{x.detalle}</span>}
        <div style={{ display: "flex", gap: 12, fontSize: 12, color: "var(--text-3)", flexWrap: "wrap" }}>
          {x.enlace && <a href={x.enlace} target="_blank" rel="noopener noreferrer" style={{ color: ORO, fontWeight: 700 }}>Ver enlace</a>}
          <button onClick={() => setForm({ ...x, precio: x.precio ?? "", detalle: x.detalle || "", enlace: x.enlace || "" })} style={{ color: "var(--text-2)", fontWeight: 700 }}>Editar</button>
          <button onClick={() => { if (confirm("¿Quitar «" + x.texto + "»?")) tocar(x.id, { borrado: true }, "Quitado"); }} style={{ color: "var(--text-3)" }}>Quitar</button>
        </div>
      </div>
    </div>);
  const Bloque = ({ t, titulo, vacio }) => {
    const xs = grupo(t).filter(x => verHechos || !x.hecho);
    return <div style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "2px 0 6px" }}>
        <b style={{ fontSize: 13, letterSpacing: ".06em", color: "var(--text-2)" }}>{titulo}</b>
        {t === "compra" && total > 0 && <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{pendCompras.length} pendiente{pendCompras.length === 1 ? "" : "s"} · {M.euros(total)}</span>}
      </div>
      {xs.map(x => <Fila key={x.id} x={x} />)}
      {!xs.length && <span style={{ fontSize: 13, color: "var(--text-3)", padding: "4px 0" }}>{vacio}</span>}
    </div>;
  };
  return <Caja>
    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <b style={{ flex: 1, fontSize: 16 }}>Personal <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-3)" }}>· compras y objetivos (cifrado, solo tú)</span></b>
      <label style={{ display: "flex", gap: 6, fontSize: 13, alignItems: "center" }}><input type="checkbox" checked={verHechos} onChange={e => setVerHechos(e.target.checked)} /> Ver hechos</label>
      <BotonOro peque onClick={() => setForm({ ...VACIO_P })}>+ Añadir</BotonOro>
    </div>
    <Bloque t="compra" titulo="COMPRAS" vacio="Nada que comprar apuntado." />
    <Bloque t="objetivo" titulo="OBJETIVOS" vacio="Ningún objetivo apuntado." />
    {form && <Ventana titulo={form.id ? "Editar" : "Añadir a Personal"} onCerrar={() => setForm(null)}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <Campo etiqueta="Tipo"><Selector value={form.tipo} onChange={e => setForm({ ...form, tipo: e.target.value })}>
          <option value="compra">Compra</option><option value="objetivo">Objetivo</option></Selector></Campo>
        <Campo etiqueta={form.tipo === "compra" ? "Qué" : "Objetivo"}><Entrada autoFocus value={form.texto} onChange={e => setForm({ ...form, texto: e.target.value })}
          placeholder={form.tipo === "compra" ? "MacBook Air 15″ M5" : "Un equipo siempre encendido para RandomHistorias"} /></Campo>
        {form.tipo === "compra" && <Campo etiqueta="Precio (€)"><Entrada inputMode="decimal" value={form.precio} onChange={e => setForm({ ...form, precio: e.target.value })} placeholder="1999" /></Campo>}
        <Campo etiqueta="Detalle" ayuda="Financiación, por qué, cuándo, qué tiene que pasar antes…">
          <textarea value={form.detalle} onChange={e => setForm({ ...form, detalle: e.target.value })} onKeyDown={e => e.stopPropagation()} rows={4} style={{ ...estiloInput, resize: "vertical", fontFamily: "inherit" }} /></Campo>
        <Campo etiqueta="Enlace"><Entrada value={form.enlace} onChange={e => setForm({ ...form, enlace: e.target.value })} placeholder="https://…" /></Campo>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <Boton tipo="nada" onClick={() => setForm(null)}>Cancelar</Boton>
          <BotonOro disabled={!form.texto.trim()} onClick={guardarForm}>{form.id ? "Guardar" : "Añadir"}</BotonOro>
        </div>
      </div>
    </Ventana>}
  </Caja>;
}

function Checklists({ toast }) {
  const [d, setD] = useState(null), [err, setErr] = useState(""), [verHechos, setVerHechos] = useState(false), [abierta, setAbierta] = useState(null);
  const cargar = useCallback(() => N.leerChecklists().then(x => { setD(x || { listas: {}, items: [] }); setErr(""); }).catch(e => setErr(e.message)), []);
  useEffect(() => { cargar(); }, [cargar]);
  const marcar = async (it) => {
    try {
      const fresca = (await N.leerChecklists()) || d;
      const ahora = Date.now();
      const items = (fresca.items || []).map(i => i.id === it.id ? { ...i, hecho: !it.hecho, cambio: ahora, ...(!it.hecho ? { hechoEn: ahora } : {}) } : i);
      const nuevo = { ...fresca, items, guardado: new Date().toISOString() };
      await N.guardarChecklists(nuevo); setD(nuevo);
      toast(!it.hecho ? "Hecho" : "Vuelve a pendiente");
    } catch (e) { toast("No se pudo guardar: " + e.message); }
  };
  if (err) return <Caja><span style={{ color: ROJO, fontSize: 13.5 }}>No se pudieron leer las checklists: {err}</span><Boton onClick={cargar}>Reintentar</Boton></Caja>;
  if (!d) return <span style={{ color: "var(--text-3)", fontSize: 14 }}>Cargando…</span>;
  const vivos = (d.items || []).filter(i => !i.borrado);
  const listas = Object.entries(d.listas || {}).map(([k, l]) => ({ k, ...l, pend: vivos.filter(i => i.apartado === k && !i.hecho), hechos: vivos.filter(i => i.apartado === k && i.hecho) }))
    .filter(l => l.pend.length || l.hechos.length).sort((a, b) => b.pend.length - a.pend.length || (a.orden || 0) - (b.orden || 0));
  const totalPend = listas.reduce((s, l) => s + l.pend.length, 0);
  return <>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <b style={{ flex: 1, fontSize: 15 }}>{totalPend} pendientes en {listas.length} apartados</b>
      <label style={{ display: "flex", gap: 6, fontSize: 13, alignItems: "center" }}><input type="checkbox" checked={verHechos} onChange={e => setVerHechos(e.target.checked)} /> Ver hechos</label>
    </div>
    {listas.map(l => <Caja key={l.k} pad={14}>
      <button onClick={() => setAbierta(a => a === l.k ? null : l.k)} style={{ display: "flex", alignItems: "center", gap: 8, textAlign: "left" }}>
        <b style={{ flex: 1, fontSize: 15 }}>{l.nombre || l.k}</b>
        <span style={{ fontSize: 12.5, color: l.pend.length ? ORO : "var(--text-3)", fontWeight: 700 }}>{l.pend.length} pendientes · {l.hechos.length} hechos</span>
      </button>
      {(abierta === l.k || listas.length <= 3) && <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        {[...l.pend, ...(verHechos ? l.hechos : [])].map(i => <label key={i.id} style={{ display: "flex", gap: 9, alignItems: "flex-start", fontSize: 14, padding: "5px 0", lineHeight: 1.4, opacity: i.hecho ? .55 : 1 }}>
          <input type="checkbox" checked={!!i.hecho} onChange={() => marcar(i)} style={{ marginTop: 3 }} />
          <span style={{ textDecoration: i.hecho ? "line-through" : "none" }}>{i.texto}</span></label>)}
        {!l.pend.length && !verHechos && <span style={{ fontSize: 13, color: "var(--text-3)" }}>Todo hecho.</span>}
      </div>}
    </Caja>)}
  </>;
}

// ================================================================== ajustes
function Ajustes({ cabecera, clave, guardarYa, toast, setFoto, est }) {
  const [puede, setPuede] = useState(null), [activo, setActivo] = useState(() => hayFaceId(HUECO)), [a, setA] = useState(""), [b, setB] = useState("");
  useEffect(() => { puedeFaceId().then(setPuede); }, []);
  const subir = useRef(null);
  const elegir = async (e) => {
    const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return;
    const img = new Image(); img.src = URL.createObjectURL(f);
    await new Promise((ok, ko) => { img.onload = ok; img.onerror = ko; });
    const lado = Math.min(img.width, img.height), c = document.createElement("canvas"); c.width = c.height = 400;
    c.getContext("2d").drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 400, 400);
    const foto = c.toDataURL("image/jpeg", 0.88);
    try { localStorage.setItem("rs_perfil_foto_manu", foto); } catch (x) {}
    setFoto(foto);
    try { await N.guardarFotoManu(foto); toast("Foto cambiada en todos tus equipos"); } catch (x) { toast("Foto cambiada aquí (no se pudo subir: " + x.message + ")"); }
  };
  const total = Object.values(est.puntos || {}).filter(p => !p.borrado).length;
  return <>
    <Caja>
      <b>Tu foto</b>
      <div style={{ display: "flex", gap: 8 }}><Boton onClick={() => subir.current && subir.current.click()}>Cambiar la foto…</Boton></div>
      <input ref={subir} type="file" accept="image/*" style={{ display: "none" }} onChange={elegir} />
    </Caja>
    <Caja>
      <b>Face ID en este dispositivo</b>
      {window.studioFS ? <span style={{ fontSize: 13, color: "var(--text-3)" }}>En el PC se abre con el PIN.</span>
        : puede === false ? <span style={{ fontSize: 13, color: "var(--text-3)" }}>Este dispositivo no lo permite.</span>
        : activo ? <Boton tipo="nada" style={{ alignSelf: "flex-start" }} onClick={() => { quitarFaceId(HUECO); setActivo(false); toast("Face ID quitado de este dispositivo"); }}>Quitar Face ID</Boton>
        : <BotonOro style={{ alignSelf: "flex-start" }} onClick={async () => { try { await activarFaceId(cabecera.current, clave.current, HUECO, "Manu · RandomStudio"); setActivo(true); toast("Face ID activado"); } catch (e) { if (!esCancelado(e)) toast(e.message); } }}>Activar Face ID</BotonOro>}
    </Caja>
    <Caja>
      <b>Cambiar el PIN</b>
      <Entrada type="password" placeholder="PIN nuevo (mínimo 6)" value={a} onChange={e => setA(e.target.value)} autoComplete="new-password" />
      <Entrada type="password" placeholder="Repítelo" value={b} onChange={e => setB(e.target.value)} autoComplete="new-password" />
      <BotonOro style={{ alignSelf: "flex-start" }} disabled={a.length < 6 || a !== b} onClick={async () => { cabecera.current = await cambiarPin(cabecera.current, clave.current, a); setA(""); setB(""); await guardarYa(); quitarFaceId(HUECO); setActivo(false); toast("PIN cambiado"); }}>Cambiar el PIN</BotonOro>
    </Caja>
    <span style={{ fontSize: 12.5, color: "var(--text-3)", textAlign: "center", lineHeight: 1.5 }}>{total} cosas apuntadas en tu agenda. Todo va cifrado con tu PIN: ni la nube ni nadie puede leerlo.</span>
  </>;
}
