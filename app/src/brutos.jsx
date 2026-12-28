import React from "react";
import { PanelTarea, SelectorModelo, modeloAlDia, useTarea, boton } from "./clon";
import { AccionesDeVista } from "./base";
import { driveConectado, driveConectar, driveCorreo, driveToken } from "./datos";
import { PERFILES, perfilActual } from "./perfiles";
import { esNegocioMdm, marcarMdm, nichoMdm, videosMdm } from "./mdm/studio_puente";
import { tipoPerfil } from "./perfil_estado";
import { aplicarCambio, conDriveCompleto, driveBrutos, driveCarpetas, driveCrearCarpeta, driveNombre, drivePapelera, juntar, nubeGuardar, nubeLeer, nubeLeerSiCambia, resumenBorrado } from "./brutos_drive";
import { salidaGuardar, salidaLeer, subirNuevos, progLeer, progPoner } from "./salida_drive";
import { cloudToken } from "./datos";
import VideoDrive from "./ver_drive";
import { mirarColaYa, miEquipoId } from "./cola_reachit";
import { ColaMontaje } from "./cola_montaje";
import { PASOS, pasoDe, mp4sDe, revisadoYa } from "./montajes_drive";
const { useState, useEffect, useMemo, useRef } = React;

/* ============================ BRUTOS (v3.40, Carental) ============================
   Él: "en el RandomStudio debes detectar automáticamente las carpetas con los vídeos dentro, y yo podré cribar los
   brutos que no nos van a servir y crear carpetas, las cuales serán para juntar varios clips de un mismo vídeo;
   entonces tú usarás esos clips para crear un vídeo con todo el sentido del mundo".
   - Los días: las subcarpetas de la carpeta de brutos del perfil (Configuración → Carpetas). Sus brutos NO se tocan.
   - Cribar (descartar/restaurar) y las «carpetas» de cada vídeo viven en el Studio (brutos/estado.json).
   - «Montar con IA»: el clon (clon/concesionario.py) lo monta como él y deja un proyecto del RandomEditor con TODO
     suelto (cortes, planos, fichas, subtítulos, música y SFX) para retocarlo; el vídeo, a Editados/<perfil>/<mes>/.
   - Si Drive está conectado en el perfil, el vídeo y su miniatura se suben solos a RandomStudio/<perfil>/<mes>/. */

const fileUrl = p => p ? "file:///" + p.replace(/\\/g, "/").split("/").map(encodeURIComponent).join("/").replace(/^([A-Za-z])%3A/, "$1:") : null;
const mmss = s => { s = Math.round(s || 0); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };
const uidC = () => "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const ORDEN_PASO = ["revisar", "error", "sin", "cola", "programado", "subiendo", "subido", "publicado"];
// (18-12, 4.156.0) el programador de subidas: fechas en la hora de este equipo
const aLocal = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
const mananaA = (h) => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(h, 0, 0, 0); return d; };
const cuandoTxt = (iso) => new Date(iso).toLocaleString("es-ES", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const ESTADOS = { "en cola": ["En cola ⏳", "#60a5fa"], nuevo: ["Sin montar", "var(--text-3)"], montando: ["Montando…", "var(--gold)"], montado: ["Montado", "#4ade80"], error: ["Con error", "var(--red)"] };
const ls = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };

/* (5/11) TERMINADOS: los vídeos ya exportados del perfil (su carpeta de salida), para subirlos a Drive de un clic a
   RandomStudio/<perfil> - .Terminados/<nombre del vídeo>/ (el vídeo y su miniatura). */
function Terminados({ toast, drive, perfil, onConectar, negocio, salida, onElegirSalida, onQuitarSalida, excluir }) {
  const [d, setD] = useState(null);
  const [abierto, setAbierto] = useState(() => ls("rds_terminados_abierto", "1") === "1");
  const [subiendo, setSubiendo] = useState({});      // id -> fracción
  const [viendoT, setViendoT] = useState(null);      // (30-11, 4.18.0) terminado que se está viendo (del disco, sin abrir nada fuera)
  // (18-12, 4.157.0) los sueltos de un negocio se suben el día y la hora que él elija
  const [prog, setProg] = useState(() => progLeer(perfilActual()));
  const [progEditando, setProgEditando] = useState(null);   // { nombre, valor }
  useEffect(() => { const h = () => setProg(progLeer(perfilActual())); window.addEventListener("rs-salida-prog", h); return () => window.removeEventListener("rs-salida-prog", h); }, []);
  const programar = (t, valor) => {
    const f = new Date(valor);
    if (isNaN(f)) { toast("Elige el día y la hora"); return; }
    progPoner(perfilActual(), t.nombre, f.toISOString()); setProgEditando(null);
    toast("«" + t.nombre + "» se sube a Drive el " + cuandoTxt(f));
  };
  const leer = async () => { const r = await window.studioFS.terminadosLista(); if (r && r.ok) setD(r); };
  useEffect(() => { if (window.studioFS && window.studioFS.terminadosLista) leer(); }, []);
  useEffect(() => { try { localStorage.setItem("rds_terminados_abierto", abierto ? "1" : "0"); } catch (e) {} }, [abierto]);
  // (30-11, él: «una barrita de carga cuando le doy a subir los vídeos nuevos»): el lote que se está subiendo
  const [lote, setLote] = useState(null);             // { total, hechos, nombre }
  useEffect(() => window.studioFS && window.studioFS.onTerminadosProgreso ? window.studioFS.onTerminadosProgreso(x => {
    if (x.fraccion < 0) { setSubiendo(s => { const n = { ...s }; delete n[x.id]; return n; }); toast("☁️ No se pudo subir: " + (x.error || "error de Drive")); return; }   // (30-11)
    setSubiendo(s => ({ ...s, [x.id]: x.fraccion }));
    if (x.fraccion >= 1) setTimeout(() => setSubiendo(s => { const n = { ...s }; delete n[x.id]; return n; }), 1500);   // (las de fondo no pasan por «subir»)
  }) : undefined, []);
  useEffect(() => { const h = () => leer(); window.addEventListener("rs-salida-subido", h); return () => window.removeEventListener("rs-salida-subido", h); }, []);
  // (30-11) un negocio con carpeta de Drive elegida sube ahí, con la cuenta de la empresa
  const aDestino = !!(negocio && salida && salida.tipo === "drive" && salida.id);
  // (30-11, él: «que detecte si ya están subidos y los dé por subidos»): se mira la carpeta al elegirla y antes de subir
  const [mirando, setMirando] = useState(false);
  const detectar = async (aviso) => {
    if (!aDestino || !window.studioFS.terminadosDetectar) return null;
    setMirando(true);
    try {
      const r = await conDriveCompleto(token => window.studioFS.terminadosDetectar(token, perfil, { id: salida.id, nombre: salida.nombre }));
      if (r && r.error) throw new Error(r.error);
      const partes = [r.detectados ? r.detectados + " ya estaba" + (r.detectados === 1 ? "" : "n") + " en Drive" : "", r.ordenados ? r.ordenados + " archivo" + (r.ordenados === 1 ? "" : "s") + " metido" + (r.ordenados === 1 ? "" : "s") + " en su carpeta" : "",
        r.repetidos ? r.repetidos + " repetido" + (r.repetidos === 1 ? "" : "s") + " a la papelera" : ""].filter(Boolean);
      if (partes.length || aviso) toast("☁️ Drive › " + salida.nombre + ": " + (partes.join(" · ") || "nada nuevo que marcar"));
      await leer();
      return r;
    } catch (e) { if (aviso !== false) toast("Drive: " + e.message); return null; }
    finally { setMirando(false); }
  };
  useEffect(() => { if (aDestino && window.studioFS && window.studioFS.terminadosDetectar) detectar(false); }, [aDestino && salida.id]);
  if (!window.studioFS || !window.studioFS.terminadosLista) return null;
  // (4.114.0) en un negocio, los vídeos de las carpetas de montaje van en «Montajes» con su estado: aquí solo los sueltos
  const lista = ((d && d.lista) || []).filter(t => !excluir || !excluir.has(t.nombre)), sin = lista.filter(t => !t.drive);
  const subir = async (t, aviso = true) => {
    if (!aDestino && !drive) { toast("Conecta Drive primero"); return false; }
    setSubiendo(s => ({ ...s, [t.id]: 0 }));
    try {
      const r = aDestino ? await conDriveCompleto(token => window.studioFS.terminadosSubir(t.id, token, perfil, { id: salida.id, nombre: salida.nombre }))
        : await window.studioFS.terminadosSubir(t.id, await driveToken(), perfil);
      if (r && r.error) throw new Error(r.error);
      progPoner(perfilActual(), t.nombre, null);
      if (aviso) toast("☁️ «" + t.nombre + "» subido a " + (aDestino ? "Drive › " + salida.nombre : "RandomStudio/" + perfil + " - .Terminados"));
      return true;
    } catch (e) { toast("Drive: " + e.message); return false; }
    finally { setSubiendo(s => { const n = { ...s }; delete n[t.id]; return n; }); leer(); }
  };
  const subirTodos = async () => {
    if (lote || mirando) return;          // (30-11) un solo lote a la vez
    let cola = [...sin]; let n = 0;
    if (aDestino) {
      setLote({ total: cola.length, hechos: 0, nombre: "mirando Drive…" });
      const r0 = await detectar(false);
      // (30-11) sin permiso de Drive (o sin conexión) se para aquí: antes salía una ventana de permiso por cada vídeo
      if (!r0) { setLote(null); toast("☁️ No se puede escribir en Drive ahora (falta el permiso o no hay conexión)"); return; }
      const r = await window.studioFS.terminadosLista(); cola = ((r && r.lista) || []).filter(t => !t.drive && !(excluir && excluir.has(t.nombre))); if (!cola.length) { setLote(null); return; } }
    for (let i = 0; i < cola.length; i++) { setLote({ total: cola.length, hechos: i, nombre: cola[i].nombre }); if (await subir(cola[i], false)) n++; }
    setLote(null);
    toast("☁️ " + n + " vídeo" + (n === 1 ? "" : "s") + " subido" + (n === 1 ? "" : "s") + " a Drive"); };
  const cambiarLocal = async () => {
    const r = await window.studioFS.carpetasElegir(d && d.base || null);
    if (!r) return;
    const x = await window.studioFS.carpetasGuardar(perfilActual(), "listos", r);
    if (x && x.error) { toast(x.error); return; }
    toast("Los vídeos terminados se guardan en " + r); leer();
  };
  const abrirCarpeta = async () => { if (aDestino) { window.open("https://drive.google.com/drive/folders/" + salida.id); return; } try { const r = await window.studioFS.terminadosCarpeta(await driveToken(), perfil); if (r && r.url) window.open(r.url); else toast(r.error || "No se pudo abrir"); } catch (e) { toast(e.message); } };
  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 14, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <button onClick={() => setAbierto(a => !a)} style={{ ...boton(false), padding: "4px 9px" }}>{abierto ? "▾" : "▸"}</button>
        <b style={{ fontFamily: "'Sora'", fontSize: 15 }}>{negocio ? "Otros vídeos exportados" : "📤 Terminados"}</b>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>{d ? lista.length + " exportados · " + (sin.length ? sin.length + " sin subir" : "todos en Drive") : "…"}</span>
        <span style={{ flex: 1 }} />
        <button onClick={leer} style={boton(false)}>Actualizar</button>
        {d && d.base && <button onClick={() => window.studioFS.clonAbrir(d.base)} style={boton(false)}>Abrir carpeta</button>}
        {(drive || aDestino) ? <>
            <button onClick={abrirCarpeta} style={boton(false)} title={aDestino ? "Drive › " + salida.nombre : "RandomStudio/" + perfil + " - .Terminados"}>Ver en Drive</button>
            {aDestino && <button onClick={() => detectar(true)} disabled={mirando} style={boton(false)} title="Mira qué vídeos ya están en la carpeta de Drive y los da por subidos (y mete en su carpeta los archivos sueltos)">{mirando ? "Mirando Drive…" : "🔍 Comprobar Drive"}</button>}
            <button disabled={!sin.length || !!lote || mirando || Object.keys(subiendo).length > 0} onClick={subirTodos} style={{ ...boton(true), opacity: sin.length ? 1 : 0.5 }}>☁️ Subir los {sin.length || ""} nuevos</button></>
          : <button onClick={onConectar} style={boton(true)}>Conectar Drive</button>}
      </div>
      {(() => {     // la barra: el lote de «Subir los nuevos» o lo que se esté subiendo solo (vídeo a vídeo)
        const en = Object.entries(subiendo);
        if (!lote && !en.length) return null;
        const fr = en.length ? en.reduce((a, [, f]) => a + (Number(f) || 0), 0) / en.length : 0;
        const total = lote ? lote.total : en.length, hechos = lote ? lote.hechos : 0;
        const pct = Math.max(0, Math.min(100, Math.round(((hechos + fr) / Math.max(1, total)) * 100)));
        const nombre = lote ? lote.nombre : ((lista.find(t => t.id === en[0][0]) || {}).nombre || "");
        return (
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
              <span style={{ width: 10, height: 10, border: "2px solid var(--gold)", borderTopColor: "transparent", borderRadius: 99, animation: "spin 1s linear infinite", flex: "none" }} />
              <b style={{ color: "var(--gold)" }}>Subiendo {total > 1 ? (Math.min(hechos + 1, total)) + " de " + total : ""}</b>
              <span style={{ color: "var(--text-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0, flex: 1 }}>{nombre}</span>
              <b style={{ color: "var(--gold)", fontVariantNumeric: "tabular-nums" }}>{pct} %</b>
            </div>
            <div style={{ height: 6, borderRadius: 99, background: "var(--bg-2)", overflow: "hidden" }}>
              <div style={{ width: pct + "%", height: "100%", borderRadius: 99, background: "linear-gradient(90deg,#D4AF37,#FFD700)", transition: "width .4s ease" }} />
            </div>
          </div>);
      })()}
      {/* (30-11) dónde acaban los vídeos: la carpeta de este PC y, en un negocio, además una carpeta de Drive elegida */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12.5, color: "var(--text-2)" }}>
        <span>💻 Se exportan a <b style={{ color: "var(--text)" }}>{(d && d.base) || "…"}</b></span>
        <button onClick={cambiarLocal} style={{ ...boton(false), padding: "4px 9px", fontSize: 12 }}>Cambiar carpeta</button>
        {negocio && <>
          <span style={{ color: "var(--text-3)" }}>·</span>
          {aDestino
            ? <><span>☁️ y se suben a <b style={{ color: "#4ade80" }}>Drive › {salida.nombre}</b> el día y la hora que programes</span>
                <button onClick={onElegirSalida} style={{ ...boton(false), padding: "4px 9px", fontSize: 12 }}>Cambiar</button>
                <button onClick={onQuitarSalida} style={{ ...boton(false), padding: "4px 9px", fontSize: 12 }} title="Solo en este PC, sin subirlos a Drive">Solo en el PC</button></>
            : <button onClick={onElegirSalida} style={{ ...boton(true), padding: "4px 9px", fontSize: 12 }}>☁️ Subirlos a una carpeta de Drive…</button>}
        </>}
      </div>
      {abierto && (
        <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 360, overflow: "auto" }}>
          {d && !lista.length && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{negocio ? "Nada suelto: los vídeos de las carpetas de montaje están en «Montajes», con su estado." : <>No hay vídeos exportados en {d.base}. Los que exportes del RandomEditor (o los montajes de los brutos) salen aquí.</>}</div>}
          {lista.map(t => {
            const fr = subiendo[t.id];
            return (
              <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 8px", borderRadius: 10, background: "var(--bg-2)" }}>
                <button onClick={() => setViendoT(t)} title="Verlo" style={{ width: 28, height: 28, borderRadius: 99, background: "rgba(0,0,0,0.55)", color: "#fff", fontSize: 11, flex: "none" }}>▶</button>
                {t.miniatura ? <img src={fileUrl(t.miniatura)} alt="" onClick={() => setViendoT(t)} style={{ width: 34, height: 52, objectFit: "cover", borderRadius: 5, flex: "none", cursor: "pointer" }} />
                  : <span style={{ width: 34, height: 52, borderRadius: 5, background: "#111", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>🎬</span>}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={t.video}>{t.nombre}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{new Date(t.fecha).toLocaleDateString("es-ES")} · {(t.tam / 1e6).toFixed(0)} MB{t.miniatura ? " · con miniatura" : " · sin miniatura"}</div>
                </div>
                {fr != null ? <span style={{ fontSize: 12, color: "var(--gold)", fontWeight: 700 }}>Subiendo {Math.round(fr * 100)}%</span>
                  : t.drive ? <a href={t.drive.carpeta} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: "#4ade80", fontWeight: 700 }}>✓ En Drive</a>
                  : aDestino && progEditando && progEditando.nombre === t.nombre
                    ? <span style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
                        <input type="datetime-local" value={progEditando.valor} min={aLocal(new Date())} onChange={e => setProgEditando({ nombre: t.nombre, valor: e.target.value })} aria-label="Día y hora de la subida"
                          style={{ background: "var(--bg)", border: "1px solid rgba(167,139,250,0.6)", borderRadius: 8, padding: "4px 7px", color: "var(--text)", fontSize: 12, colorScheme: "dark" }} />
                        <button onClick={() => programar(t, progEditando.valor)} style={{ ...boton(true), fontSize: 11.5, padding: "5px 8px" }}>Programar</button>
                        <button onClick={() => setProgEditando(null)} style={{ ...boton(false), fontSize: 11.5, padding: "5px 8px" }}>Cancelar</button></span>
                  : <span style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end" }}>
                      {aDestino && prog[t.nombre] && <span style={{ fontSize: 11.5, color: "#A78BFA", fontWeight: 800 }}>Se sube el {cuandoTxt(prog[t.nombre])}</span>}
                      {aDestino && <button onClick={() => setProgEditando({ nombre: t.nombre, valor: aLocal(prog[t.nombre] || mananaA(10)) })} style={{ ...boton(!prog[t.nombre]), fontSize: 11.5, padding: "5px 8px" }}>{prog[t.nombre] ? "Cambiar" : "Programar"}</button>}
                      <button disabled={!drive && !aDestino} onClick={() => subir(t)} style={{ ...boton(false), opacity: drive || aDestino ? 1 : 0.5 }}>{aDestino ? "Subir ya" : "☁️ Subir"}</button></span>}
              </div>);
          })}
        </div>)}
      {viendoT && (
        <div className="rs-visor" onClick={() => setViendoT(null)} style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div onClick={e => e.stopPropagation()} style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
            <video key={viendoT.id} src={fileUrl(viendoT.video)} poster={viendoT.miniatura ? fileUrl(viendoT.miniatura) : undefined} controls autoPlay style={{ maxHeight: "80vh", maxWidth: "90vw", borderRadius: 12, background: "#000" }} />
            <div className="rs-visor-botones" style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <b style={{ marginRight: 8 }}>{viendoT.nombre}</b>
              <button onClick={() => setViendoT(null)} style={boton(false)}>Cerrar</button>
            </div>
          </div>
        </div>)}
    </div>);
}

const selector ={ background: "var(--card-2)", border: "1px solid var(--border)", borderRadius: 9, padding: "7px 10px", color: "var(--text)", fontSize: 12.5, fontWeight: 600, cursor: "pointer" };
export function BrutosView({ toast }) {
  const enPC = !!(window.studioFS && window.studioFS.brutosEstado);
  const [dias, setDias] = useState(null);
  const [raiz, setRaiz] = useState("");
  // (21-12, él: «al editar los vídeos de las empresas que están en el Drive… se ponen todos los clips en el panel de clips,
  // pero no carga ninguno») con los brutos en Drive, `raiz` es el rótulo «Drive · <carpeta>», no una carpeta del PC: los
  // clips se bajan a la carpeta de brutos del perfil EN ESTE PC, y el editor tiene que buscarlos ahí
  const [raizPc, setRaizPc] = useState("");
  const [est, setEst] = useState({ descartados: [], carpetas: [] });
  const [sel, setSel] = useState(new Set());
  const [abierta, setAbierta] = useState(null);           // id de la carpeta abierta a la derecha
  // (29-11, Fase 4) filtros en desplegables: qué grabación y qué clips se ven (antes: «Ver también los descartados»)
  // (30-11, él: «me gustaba como estaba antes: te señalaba en qué carpeta se habían metido, pero no se movían de su grabación»)
  // por defecto se ven TODOS, cada uno en su grabación con «▸ carpeta»; «sin usar» sigue en el desplegable (clave nueva: vuelve a «todos»)
  const [mostrar, setMostrar] = useState(() => ls("rds_brutos_mostrar2", "todos"));
  const [grabacion, setGrabacion] = useState("");
  const [filtroCarpetas, setFiltroCarpetas] = useState("todas");
  const [programando, setProgramando] = useState(null);   // (18-12) { id, valor } de la carpeta cuya subida se programa
  const [repartir, setRepartir] = useState(null);         // (18-12) { desde, cada } para programar varias de golpe
  const [mas, setMas] = useState(false);
  // (29-11, Fase 4) en el móvil: una cosa cada vez, con pestañas (Vídeos · Carpetas · Cola)
  const [estrecho, setEstrecho] = useState(() => window.matchMedia && window.matchMedia("(max-width: 760px)").matches);
  useEffect(() => { if (!window.matchMedia) return; const m = window.matchMedia("(max-width: 760px)"); const h = () => setEstrecho(m.matches); m.addEventListener("change", h); return () => m.removeEventListener("change", h); }, []);
  const [pestana, setPestana] = useState("videos");
  useEffect(() => { try { localStorage.setItem("rds_brutos_mostrar2", mostrar); } catch (e) {} }, [mostrar]);
  const [nombrando, setNombrando] = useState(null);       // nombre de la carpeta nueva que se está escribiendo
  const [plegados, setPlegados] = useState(() => new Set(JSON.parse(ls("rds_brutos_plegados", "[]"))));
  const [viendo, setViendo] = useState(null);             // bruto que se está viendo
  const [cargando, setCargando] = useState(false);
  // (15-12) él: «los vídeos que haga RDeRandom no se van a subir a Drive para nada»: en RDeRandom no hay subida a Drive
  // (ni la automática al acabar de montar, ni el botón, ni el panel de Terminados, ni «Conectar Drive» en ⋯)
  const sinDrive = perfilActual() === "rderandom";
  const [drive0, setDrive] = useState(() => driveConectado());
  const drive = drive0 && !sinDrive;
  const [correo, setCorreo] = useState(() => driveCorreo());
  const [subiendo, setSubiendo] = useState(null);         // { id, fraccion }
  const perfil = (PERFILES.find(p => p.id === perfilActual()) || {}).nombre || "Perfil";

  // 29-11 (ReachIt): en un NEGOCIO el estado vive en la nube (igual en el portátil, el ordenador y el móvil) y los brutos
  // pueden salir de su carpeta de Drive; en el PC se sigue escribiendo estado.json, que es lo que lee el clon al montar
  const negocio = tipoPerfil() === "negocio";
  const mdm = negocio && esNegocioMdm(perfilActual());   // (MDM Studio 0.5) negocio de MDM: sus carpetas son vídeos del plan
  const estRef = useRef(est); estRef.current = est;
  const leerEstado = async () => {
    const local = enPC ? await window.studioFS.brutosEstado() : null;
    if (local && local.raiz) { setRaiz(local.raiz); setRaizPc(local.raiz); }
    if (!negocio) { if (local && local.estado) setEst(local.estado); return local; }
    try {
      const nube = await nubeLeer();
      const junto = juntar(nube, local && local.estado);
      if (!nube || JSON.stringify(junto.carpetas) !== JSON.stringify(nube.carpetas)) await nubeGuardar(junto);   // la 1.ª vez sube lo del PC
      setEst(junto);
      return { ...(local || {}), estado: junto };
    } catch (e) { toast("Nube: " + e.message); if (local && local.estado) setEst(local.estado); return local; }
  };
  // (22-12, 4.177.0) uno detrás de otro: dos «Revisado» seguidos en carpetas distintas leían los dos la nube antes de guardar y el primero
  // se perdía
  const turno = useRef(Promise.resolve());
  const cambiar = (cambio) => { const p = turno.current.catch(() => {}).then(() => cambiarUno(cambio)); turno.current = p; return p; };
  // (22-12, él: «cuando exporto un vídeo, automáticamente tiene que salir como montado») el PC lo apunta al acabar de exportar
  useEffect(() => {
    if (!enPC || !window.studioFS.onBrutosExportado) return;
    return window.studioFS.onBrutosExportado(d => { if (d.perfil && d.perfil !== perfilActual()) return; leerEstado().then(() => toast("«" + d.nombre + "»: montado")).catch(() => {}); });
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const cambiarUno = async (cambio) => {
    if (!negocio) { const r = await window.studioFS.brutosCambiar(cambio); if (r && r.estado) setEst(r.estado); else if (r && r.error) toast(r.error); return r; }
    setEst(aplicarCambio(estRef.current, cambio));              // se ve al momento
    // (30-11) se aplica sobre lo que hay AHORA en la nube: el montador, el móvil u otro PC pudieron cambiarlo
    let nuevo = aplicarCambio(estRef.current, cambio);
    try { const fresca = await nubeLeer(); if (fresca) nuevo = aplicarCambio(fresca, cambio); } catch (e) {}
    estRef.current = nuevo; setEst(nuevo);
    try { await nubeGuardar(nuevo); } catch (e) { toast("No se pudo guardar en la nube: " + e.message); }
    if (enPC && !["drive", "salida", "clasificar", "clasificados"].includes(cambio.tipo)) { const r = await window.studioFS.brutosCambiar(cambio.tipo === "carpeta" ? { ...cambio, carpeta: nuevo.carpetas.find(x => x.id === cambio.carpeta.id) } : cambio); if (r && r.error) toast(r.error); }
    return { ok: true, estado: nuevo };
  };
  const listar = async (drv) => {
    setCargando(true);
    const d = drv !== undefined ? drv : estRef.current.drive;
    if (negocio && d && d.id) {                // desde Drive: no se baja nada, solo la lista con miniaturas
      try { setDias(await driveBrutos(d.id)); setRaiz("Drive · " + d.nombre); }
      catch (e) { toast(e.message); setDias([]); }
      setCargando(false); return;
    }
    if (!enPC) { setDias([]); setCargando(false); return; }
    try {
      const r = await window.studioFS.clonConsultar(["brutos"]);
      const ev = (r.eventos || []).find(e => e.evento === "brutos");
      if (r.error || !ev) throw new Error(r.error || ((r.eventos || []).find(e => e.evento === "error") || {}).mensaje || "No se pudieron leer los brutos");
      setDias(ev.existe ? ev.dias : []); setRaiz(ev.raiz);
    } catch (e) { toast(e.message); setDias([]); }
    setCargando(false);
  };
  useEffect(() => { if (!enPC && !negocio) return; leerEstado().then(r => listar(r && r.estado ? r.estado.drive || null : null)); }, []);
  /* (6-12, 4.47.6, él: «¿y por qué no sale en el portátil? en el móvil sale bien») el estado de un negocio solo se leía al
   * abrir Brutos: en el portátil la cola se quedaba como estaba (el Ordenador «apagado, visto hace 14 min», montadas que
   * seguían «esperando turno»). Ahora se vuelve a leer de la nube cada 20 s mientras se ve, y al volver a la ventana.
   * Solo se LEE, y entera solo si ha cambiado (28-12: se mira antes la fecha), para no gastar la cuota de Supabase. */
  useEffect(() => {
    if (!negocio) return;
    let vivo = true;
    const refrescar = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const nube = await nubeLeerSiCambia();
        if (!vivo || !nube) return;
        const local = enPC ? await window.studioFS.brutosEstado().catch(() => null) : null;
        const junto = juntar(nube, local && local.estado);
        if (JSON.stringify(junto) !== JSON.stringify(estRef.current)) { estRef.current = junto; setEst(junto); }
      } catch (e) {}
    };
    const t = setInterval(refrescar, 20000);
    document.addEventListener("visibilitychange", refrescar);
    window.addEventListener("focus", refrescar);
    return () => { vivo = false; clearInterval(t); document.removeEventListener("visibilitychange", refrescar); window.removeEventListener("focus", refrescar); };
  }, [negocio]);   // eslint-disable-line react-hooks/exhaustive-deps
  // elegir la carpeta de Drive del negocio (navegando por sus carpetas o pegando el enlace)
  const [eligiendoDrive, setEligiendoDrive] = useState(null);   // { ruta: [{id, nombre}], hijas: [...] | null, enlace, modo: "brutos" | "salida", nueva }
  const abrirCarpetaDrive = async (ruta, modo) => {
    setEligiendoDrive(x => ({ ruta, hijas: null, enlace: "", modo: modo || (x && x.modo) || "brutos", nueva: null }));
    try { const h = await driveCarpetas(ruta.length ? ruta[ruta.length - 1].id : "root"); setEligiendoDrive(x => x && { ...x, hijas: h }); }
    catch (e) { toast(e.message); setEligiendoDrive(null); }
  };
  const usarCarpetaDrive = async (c) => {
    if (eligiendoDrive && eligiendoDrive.modo === "salida") { await ponerSalida(c); setEligiendoDrive(null); return; }
    await cambiar({ tipo: "drive", drive: c });
    setEligiendoDrive(null);
    toast("Brutos desde Drive: " + c.nombre);
    listar(c);
  };
  const usarEnlace = async (txt) => {
    const id = (String(txt).match(/folders\/([\w-]{10,})/) || String(txt).match(/^([\w-]{20,})$/) || [])[1];
    if (!id) { toast("Pega el enlace de la carpeta de Drive"); return; }
    try { await usarCarpetaDrive({ id, nombre: await driveNombre(id) }); } catch (e) { toast(e.message); }
  };
  // (30-11) la carpeta de Drive de los TERMINADOS (se guarda en la nube del negocio y en este equipo, que es quien sube)
  const salida = (est && est.salida) || salidaLeer();
  useEffect(() => { if (est && est.salida !== undefined && JSON.stringify(est.salida || null) !== JSON.stringify(salidaLeer())) salidaGuardar(est.salida || null); }, [est && est.salida]);
  const ponerSalida = async (c) => {
    const s = c ? { tipo: "drive", id: c.id, nombre: c.nombre, desde: new Date().toISOString() } : null;
    salidaGuardar(s);
    await cambiar({ tipo: "salida", salida: s });
    toast(s ? "Los vídeos que exportes se subirán solos a Drive › " + s.nombre : "Los vídeos terminados se quedan solo en este PC");
    if (s) subirNuevos();
  };
  // (30-11) borrar en Drive (a su papelera: se recupera durante 30 días) y crear carpetas
  const enDrive = !!(negocio && est.drive && est.drive.id);
  // (30-11, él: «al darle a borrar no sale ningún mensaje de que se está borrando y le di dos veces»)
  const [borrando, setBorrando] = useState(false);
  const borrarClips = async () => {
    const bs = [...sel].map(r => porRel[r]).filter(b => b && b.driveId);
    if (!bs.length || borrando) return;
    if (!window.confirm(`¿Mandar ${bs.length} clip${bs.length === 1 ? "" : "s"} a la papelera de Drive?\n\n${bs.slice(0, 8).map(b => "· " + nom(b)).join("\n")}${bs.length > 8 ? "\n…" : ""}\n\nSe pueden recuperar desde la papelera de drive.google.com durante 30 días.`)) return;
    setBorrando(true); toast("🗑 Borrando " + bs.length + " clip" + (bs.length === 1 ? "" : "s") + " de Drive…");
    try { const r = await drivePapelera(bs.map(b => b.driveId)); setSel(new Set()); toast(resumenBorrado(r, bs.length + " clip" + (bs.length === 1 ? "" : "s"))); listar(); }
    catch (e) { toast(e.message); }
    finally { setBorrando(false); }
  };
  // (15-12, RDeRandom) brutos en este PC: a la Papelera de Windows
  const enLocal = enPC && !enDrive && !!(window.studioFS && window.studioFS.brutosLocalPapelera);
  const papeleraLocal = async (rels, que) => {
    if (!rels.length || borrando) return;
    if (!window.confirm(`¿Mandar ${que} a la Papelera de Windows?\n\nSe puede recuperar desde la Papelera mientras no la vacíes.`)) return;
    setBorrando(true);
    try {
      const r = await window.studioFS.brutosLocalPapelera(rels);
      if (r && r.error) toast(r.error);
      else { toast("🗑 " + (r.n || 0) + " a la Papelera de Windows" + (r.fallos && r.fallos.length ? " · no se pudo con " + r.fallos.length : "")); setSel(new Set()); listar(); }
    } catch (e) { toast(e.message); }
    finally { setBorrando(false); }
  };
  const borrarGrabacion = async (d) => {
    if (!d.driveId) return;
    if (!window.confirm(`¿Mandar la carpeta «${d.nombre}» de Drive a la papelera, con sus ${d.brutos.length} clips?\n\nSe puede recuperar desde la papelera de drive.google.com durante 30 días.`)) return;
    toast("🗑 Borrando «" + d.nombre + "» de Drive…");
    try { const r = await drivePapelera([d.driveId], est.drive && est.drive.id); toast(resumenBorrado(r, "«" + d.nombre + "»")); listar(); }
    catch (e) { toast(e.message); }
  };
  const borrarCarpetaDrive = async (h) => {
    if (!window.confirm(`¿Mandar la carpeta «${h.name}» de Drive a la papelera, con todo lo que tenga dentro?\n\nSe puede recuperar desde la papelera de drive.google.com durante 30 días.`)) return;
    try { const r = await drivePapelera([h.id], eligiendoDrive.ruta.length ? eligiendoDrive.ruta[eligiendoDrive.ruta.length - 1].id : null); toast(resumenBorrado(r, "«" + h.name + "»")); abrirCarpetaDrive(eligiendoDrive.ruta); if (est.drive && est.drive.id) listar(); }
    catch (e) { toast(e.message); }
  };
  const crearCarpetaDrive = async () => {
    const e = eligiendoDrive, nombre = (e && e.nueva || "").trim();
    if (!nombre) return;
    try {
      const c = await driveCrearCarpeta(e.ruta.length ? e.ruta[e.ruta.length - 1].id : "root", nombre);
      toast("📁 Carpeta «" + c.nombre + "» creada en Drive");
      await abrirCarpetaDrive(e.ruta);
      if (est.drive && e.ruta.some(r => r.id === est.drive.id)) listar();
    } catch (x) { toast(x.message); }
  };
  useEffect(() => { const h = () => { setDrive(driveConectado()); setCorreo(driveCorreo()); }; window.addEventListener("rs_drive", h); return () => window.removeEventListener("rs_drive", h); }, []);
  useEffect(() => { try { localStorage.setItem("rds_brutos_plegados", JSON.stringify([...plegados])); } catch (e) {} }, [plegados]);
  useEffect(() => window.studioFS && window.studioFS.onBrutosProgreso ? window.studioFS.onBrutosProgreso(d => setSubiendo(d)) : undefined, []);

  // v3.40.2: el perfil local elige la cuenta de Google cuyo Drive usa (solo permiso de Drive, nada de YouTube)
  const conectarDrive = async () => {
    try { await driveConectar({ elegirCuenta: true }); toast("Drive conectado: los vídeos terminados se subirán solos"); }
    catch (e) { toast(e.message); }
  };
  const carpetaDrive = async () => {
    try {
      const r = await window.studioFS.brutosDriveCarpeta(await driveToken(), perfil);
      if (r.error) throw new Error(r.error);
      window.open(r.url, "_blank");
    } catch (e) { toast(e.message); }
  };
  const subirDrive = async (id, aviso) => {
    try {
      setSubiendo({ id, fraccion: 0 });
      const r = await window.studioFS.brutosDriveSubir(id, await driveToken(), perfil);
      if (r.error) throw new Error(r.error);
      await leerEstado();
      toast("Subido a Drive: RandomStudio/" + perfil);
    } catch (e) { if (aviso !== false) toast("Drive: " + e.message); }
    setSubiendo(null);
  };

  // (MDM Studio 0.5) una carpeta montada (aquí o por la cola de otro equipo) que aún no avisó a MDM Studio: su vídeo pasa a
  // «Montado». Se intenta una vez por sesión y carpeta; si MDM no encuentra su vídeo, no se insiste.
  const avisadasMdm = useRef(new Set());
  useEffect(() => {
    if (!mdm) return;
    for (const c of est.carpetas || []) {
      if (c.estado !== "montado" || !c.resultado || c.mdm_fase || avisadasMdm.current.has(c.id)) continue;
      avisadasMdm.current.add(c.id);
      marcarMdm(perfilActual(), c, "montado").then(vm => { if (vm) cambiar({ tipo: "carpeta", carpeta: { id: c.id, mdm_video: vm.id, mdm_fase: vm.fase } }).catch(() => {}); });
    }
  }, [mdm, est]);
  const [tarea, lanzar, cerrarTarea] = useTarea(async (ev) => {
    if (ev.tarea !== "brutosmontar") return;
    const r = await leerEstado();
    const id = tareaRef.current && tareaRef.current.args && tareaRef.current.args[1];
    const c = r && r.estado && r.estado.carpetas.find(x => x.id === id);
    if (!ev.codigo && c && c.resultado) {
      toast("Vídeo montado: " + c.resultado.titulo);
      if (drive && ls("rds_brutos_drive_auto", "1") === "1") subirDrive(id, false);
    } else if (ev.codigo) toast("El montaje no ha podido acabar: mira el detalle");
  });
  const tareaRef = useRef(null); tareaRef.current = tarea;
  const montando = tarea && !tarea.cerrada && tarea.args[0] === "brutosmontar" ? tarea.args[1] : null;
  const ocupado = !!(tarea && !tarea.cerrada);

  const desc = useMemo(() => new Set(est.descartados), [est]);
  const excluir = useMemo(() => negocio ? mp4sDe(est) : null, [est, negocio]);
  /* (13-12, 4.114.0, él: «no sé qué vídeos están hechos y cuáles faltan… qué está subido y qué falta por subir») cada carpeta
   * de montaje es un vídeo con su paso: Sin montar → En cola → Por revisar → Revisado (subiendo) → Subido (→ Publicado en
   * MDM Studio). El vídeo montado va a Drive solo (montajes_drive.js), así que se ve y se revisa también desde el móvil. */
  const marcarRevisado = async (c, si = true) => {
    // (4.157.0) en un negocio, «Revisado» = `aprobado`; `revisado` lo pone la subida a su hora (ver montajes_drive.js)
    if (negocio) await cambiar({ tipo: "carpeta", carpeta: { id: c.id, aprobado: si ? new Date().toISOString() : null, ...(si ? {} : { revisado: null, subir_en: null }) } });
    else await cambiar({ tipo: "carpeta", carpeta: { id: c.id, revisado: si ? new Date().toISOString() : null } });
    if (si && mdm && !negocio) marcarMdm(perfilActual(), c, "revisado").then(vm => { if (vm) cambiar({ tipo: "carpeta", carpeta: { id: c.id, mdm_video: vm.id, mdm_fase: vm.fase } }).catch(() => {}); });
    if (!si) { toast("«" + c.nombre + "» vuelve a «Por revisar»"); return; }
    // (18-12, 4.156.0) ya no se sube solo: se programa el día y la hora (o «Subir ya»)
    if (negocio) { setProgramando({ id: c.id, valor: aLocal(mananaA(10)) }); toast("«" + c.nombre + "» revisado: elige el día y la hora en que se sube a Drive"); return; }
    toast(salida && salida.id ? "«" + c.nombre + "» revisado: en un minuto pasa a Drive › " + salida.nombre : "Revisado. Elige en «Otros vídeos exportados» la carpeta de Drive de los terminados para que se suba");
    mirarColaYa();
  };
  const programarSubida = async (c, valor) => {
    const t = valor === "ya" ? new Date() : new Date(valor);
    if (isNaN(t)) { toast("Elige el día y la hora"); return; }
    await cambiar({ tipo: "carpeta", carpeta: { id: c.id, subir_en: t.toISOString() } });
    setProgramando(null);
    toast(valor === "ya" || t <= new Date() ? "«" + c.nombre + "» se sube a Drive en un minuto" : "«" + c.nombre + "» se sube el " + cuandoTxt(t));
    if (valor === "ya" || t <= new Date()) mirarColaYa();
  };
  // (18-12) varias de golpe: la primera a «desde» y las siguientes cada «cada» horas, en el orden en que se revisaron
  const repartirSubidas = async () => {
    const t0 = new Date(repartir.desde), cada = Number(repartir.cada) || 24;
    if (isNaN(t0)) { toast("Elige cuándo se sube la primera"); return; }
    const sinHora = est.carpetas.filter(c => pasoDe(c) === "programado" && !c.subir_en).sort((a, b) => Date.parse(a.aprobado || a.revisado || 0) - Date.parse(b.aprobado || b.revisado || 0));
    for (let i = 0; i < sinHora.length; i++) await cambiar({ tipo: "carpeta", carpeta: { id: sinHora[i].id, subir_en: new Date(t0.getTime() + i * cada * 3600000).toISOString() } });
    setRepartir(null);
    toast(sinHora.length + " vídeo(s) programados: el primero el " + cuandoTxt(t0) + ", luego uno cada " + cada + " h");
  };
  const verMontaje = (c) => {
    const r = c.resultado || {};
    if (c.video && c.video.id) setViendo({ driveId: c.video.id, nombre: c.nombre, dur: r.dur });
    else if (window.studioFS && r.mp4) setViendo({ ruta: r.mp4, nombre: c.nombre, dur: r.dur });
    else toast("Aún no está en Drive: el PC que lo montó lo sube en cuanto esté encendido");
  };
  // (16/11) el nombre que le ha puesto él (o el del archivo sin «IMG_»)
  const nom = b => ((est.nombres || {})[b.rel]) || b.nombre.replace(/^IMG_/, "");
  const [renombrando, setRenombrando] = useState(null);   // { rel, nombre } del bruto que se está renombrando
  const renombrar = async () => {
    if (!renombrando) return;
    await cambiar({ tipo: "nombre", rel: renombrando.rel, nombre: renombrando.nombre });
    setRenombrando(null);
  };
  const enCarpeta = useMemo(() => { const m = {}; est.carpetas.forEach(c => c.clips.forEach(r => { (m[r] = m[r] || []).push(c.nombre); })); return m; }, [est]);
  const porRel = useMemo(() => { const m = {}; (dias || []).forEach(d => d.brutos.forEach(b => { m[b.rel] = b; })); return m; }, [dias]);
  const car = est.carpetas.find(c => c.id === abierta) || null;
  const elegir = (rel) => setSel(s => { const n = new Set(s); n.has(rel) ? n.delete(rel) : n.add(rel); return n; });
  // (6-12, 4.48.0) EDITAR EN EL MÓVIL: el PC que monta este negocio baja estos clips (en el orden en que se eligieron),
  // hace un proyecto con ellos seguidos y lo manda al RandomEditor del móvil
  const [paraMovil, setParaMovil] = useState(null);       // nombre del proyecto nuevo que se está escribiendo
  const editarEnMovil = async () => {
    const items = [...sel].map(r => porRel[r]).filter(b => b && b.driveId).map(b => ({ id: b.driveId, rel: b.rel, bytes: b.bytes }));
    if (!items.length) { toast("Esos clips no están en Drive"); return; }
    const nombre = (paraMovil || "").trim() || "Desde el móvil " + new Date().toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" });
    try {
      const N = await import("./editor_movil/nube");
      const id = Math.random().toString(36).slice(2, 12), fecha = new Date().toISOString();
      await N.cambiarIndice(perfilActual(), (i) => { i.nuevos = i.nuevos || {}; i.nuevos[id] = { id, nombre, perfil: perfilActual(), items, estado: "pendiente", fecha, act: fecha }; }, true);
      setParaMovil(null); setSel(new Set());
      toast("El PC está preparando «" + nombre + "»: en unos minutos aparece en RandomEditor");
    } catch (e) { toast("No se pudo pedir: " + (e.message || e)); }
  };

  // v3.43.3: el nombre se escribe en la propia barra (window.prompt no existe en la app de escritorio: devolvía null
  // y la carpeta no se creaba nunca)
  const nuevaCarpeta = async () => {
    const rels = [...sel], n = (nombrando || "").trim();
    const id = uidC();
    const r = await cambiar({ tipo: "carpeta", carpeta: { id, nombre: n || "Vídeo sin nombre", clips: rels } });
    if (!r || r.error) return;
    setNombrando(null); setSel(new Set()); setAbierta(id);
    toast(`Carpeta «${n || "Vídeo sin nombre"}» creada con ${rels.length} clip(s)`);
  };
  // (18-12, MDM Studio 0.14, él: «quitar, añadir y mover clips entre carpetas») si los elegidos ya están en otra carpeta que
  // aún no se mandó a montar, se MUEVEN (salen de ella); de una montada no salen: están en su vídeo
  const editable = (x) => (!x.estado || x.estado === "nuevo" || x.estado === "error") && !(x.cola && x.estado === "en cola");
  const anadirA = async (c) => {
    const rels = [...sel].filter(r => !c.clips.includes(r));
    await cambiar({ tipo: "carpeta", carpeta: { id: c.id, clips: [...c.clips, ...rels] } });
    let movidos = 0;
    for (const o of estRef.current.carpetas.filter(x => x.id !== c.id && editable(x) && x.clips.some(r => rels.includes(r)))) {
      movidos += o.clips.filter(r => rels.includes(r)).length;
      await cambiar({ tipo: "carpeta", carpeta: { id: o.id, clips: o.clips.filter(r => !rels.includes(r)) } });
    }
    setSel(new Set()); setAbierta(c.id);
    toast(movidos ? `${movidos} clip(s) movidos y ${rels.length - movidos} añadidos a «${c.nombre}»` : `${rels.length} clip(s) añadidos a «${c.nombre}»`);
  };
  // (18-12) clasificar solos los clips nuevos (lo hace el equipo que monta: ver cola_reachit.js clasificarNuevos)
  const cf = est.clasificar || {};
  const encenderClasificar = async (on) => {
    await cambiar({ tipo: "clasificar", clasificar: on ? { on: true, desde: new Date().toISOString(), error: null } : { on: false } });
    toast(on ? "Encendido: los clips que subas desde ahora se juntan solos en carpetas" : "Apagado: los clips nuevos ya no se clasifican solos");
    if (on) mirarColaYa();
  };
  const clasificarDia = async (d) => {
    await cambiar({ tipo: "clasificar", clasificar: { pedir: { ...(cf.pedir || {}), [d.rel || ""]: new Date().toISOString() } } });
    toast("«" + d.nombre + "»: el equipo que monta junta sus clips sin carpeta en un par de minutos");
    mirarColaYa();
  };
  const ponerCar = (patch) => car && cambiar({ tipo: "carpeta", carpeta: { id: car.id, ...patch } });
  // 29-11 (Fase 3): a la cola de la nube; la monta el PC montador aunque esté en otro perfil (y avisa al acabar)
  const mandarACola = async (c) => {
    if (!c.clips.length) { toast("La carpeta está vacía"); return; }
    await cambiar({ tipo: "carpeta", carpeta: { id: c.id, estado: "en cola", error: null, cola: { pedido: new Date().toISOString(), desde: navigator.userAgent.includes("Mobile") ? "móvil" : "PC" } } });
    toast("«" + c.nombre + "» en la cola" + (negocio ? "" : ": se monta en este PC, una detrás de otra"));
    if (negocio) mirarColaYa();
  };
  const [preparando, setPreparando] = useState(null);   // (30-11) carpeta cuyos clips se están bajando para montar
  // (4.22.3, RandomVerso: «tengo que marcar yo la carpeta donde quiero ver los vídeos»): elegirla desde Brutos, sin ir a Configuración
  const elegirRaiz = async () => {
    if (!window.studioFS || !window.studioFS.carpetasElegir) return;
    const r = await window.studioFS.carpetasElegir(raiz || null);
    if (!r) return;
    try { await window.studioFS.carpetasGuardar(perfilActual(), "bruto", r); toast("Brutos: " + r); listar(); } catch (e) { toast(e.message || String(e)); }
  };
  // (4.23.1) volver a bajar de Drive los clips de una carpeta ya montada, para editarla en el RandomEditor
  const bajarClips = async (c) => {
    if (!(negocio && est.drive && est.drive.id)) return true;
    const items = c.clips.map(r => porRel[r]).filter(b => b && b.driveId).map(b => ({ id: b.driveId, rel: b.rel, bytes: b.bytes }));
    if (!items.length) { toast("Sus clips ya no están en Drive"); return false; }
    toast(`Bajando ${items.length} clip(s) de Drive para editar «${c.nombre}»…`);
    const r = await window.studioFS.brutosDriveBajar(await cloudToken(), items);
    if (!r || r.error) { toast("Drive: " + ((r && r.error) || "no se pudo bajar")); return false; }
    return true;
  };
  // (6-12, 4.47.7, él: «los vídeos montados de Carental en el ordenador al darle a bajar clips y editar, no salen bien en el
  // RandomEditor») el proyecto de un vídeo que montó OTRO equipo se trae de Drive, con las rutas de este; antes se abría
  // por nombre uno de este PC (otro vídeo viejo con el mismo título) y salía en negro. Devuelve el nombre a abrir o null.
  const traerProyecto = async (c) => {
    const r = c.resultado || {};
    const yo = await miEquipoId();
    const deOtro = c.cola && c.cola.montador && yo && c.cola.montador !== yo;
    if (!deOtro) return r.proyecto;
    if (!r.proyecto_drive || !r.proyecto_drive.id) {
      toast("El proyecto de «" + c.nombre + "» está en el equipo que lo montó: lo sube a Drive solo en cuanto esté encendido (en un par de minutos)");
      return null;
    }
    const x = await window.studioFS.redTraerProyecto(perfilActual(), { id: c.id, clips: c.clips, resultado: r }, await cloudToken());
    if (!x || x.error) { toast("No se pudo traer el proyecto: " + ((x && x.error) || "error")); return null; }
    if (x.sinSitio && x.sinSitio.length) toast("Ojo: " + x.sinSitio.length + " archivo(s) del proyecto no están en este PC");
    else if (x.voces && x.voces.quitadas) toast(x.voces.quitadas + " clip(s) van sin la voz mejorada (no se pudo rehacer aquí)");
    return x.nombre;
  };
  // los clips de una carpeta de montaje, con su ruta en este PC, nombre, duración y miniatura (los que Brutos ya tiene)
  const clipsDeCarpeta = (c) => {
    const base = String(raizPc || raiz || "").replace(/[\\/]+$/, "");
    const archivos = c.clips.map(r => base + "\\" + String(r).replace(/\//g, "\\"));
    const clips = c.clips.map((r, i) => { const b = porRel[r] || {}; return { ruta: archivos[i], nombre: b.nombre || String(r).split("/").pop().replace(/\.[^.]+$/, ""), dur: b.dur, mini: b.mini }; });
    return { archivos, clips };
  };
  // (4.23.2) montarla a mano en el RandomEditor, sin IA: sus clips en orden en un proyecto nuevo (o el suyo, si ya existe)
  const montarEnEditor = async (c) => {
    if (!c.clips.length) { toast("La carpeta está vacía"); return; }
    if (!(raizPc || raiz)) { toast("Elige antes la carpeta de brutos"); return; }
    if (!(await bajarClips(c))) return;
    const { archivos } = clipsDeCarpeta(c);
    const nombre = c.editor || (perfil + " - " + (c.titulo || c.nombre || "Sin título")).replace(/[<>:"/\\|?*]/g, "").trim();
    // (15-12, 4.131.0) él: «no quiero que me exporte todos los clips en orden en el RandomEditor… que se cree una carpeta en
    // Clips… la primera, la carpeta de montaje»: van a una carpeta de Clips (con su duración y miniatura, que Brutos ya
    // tiene: el editor no mide nada) y la línea de tiempo empieza vacía; sin clips en ella, tampoco se hacen proxies
    const { clips } = clipsDeCarpeta(c);
    await window.studioFS.abrirEditor({ archivos, nombre, clips, carpeta: undefined, carpetaClips: c.titulo || c.nombre || "Montaje" });
    if (c.editor !== nombre) cambiar({ tipo: "carpeta", carpeta: { id: c.id, editor: nombre } });
  };
  const montar = async (c) => {
    if (!c.clips.length) { toast("La carpeta está vacía"); return; }
    if (!enPC) { toast("Montar se hace en el PC (en la Fase 3 se podrá mandar a montar desde aquí)"); return; }
    if (preparando) { toast("Ya estoy preparando «" + (c.nombre || "la carpeta") + "»…"); return; }
    setPreparando(c.id);
    try {
      if (negocio && est.drive && est.drive.id) {
        const items = c.clips.map(r => porRel[r]).filter(b => b && b.driveId).map(b => ({ id: b.driveId, rel: b.rel, bytes: b.bytes }));
        if (items.length < c.clips.length) { toast("Hay clips de esta carpeta que ya no están en Drive"); return; }
        toast(`Bajando ${items.length} clip(s) de Drive para montar «${c.nombre}»…`);
        const r = await window.studioFS.brutosDriveBajar(await cloudToken(), items);
        if (!r || r.error) { toast("Drive: " + ((r && r.error) || "no se pudo bajar")); return; }
      }
      await cambiar({ tipo: "carpeta", carpeta: { id: c.id, estado: "montando", error: null } });
      try {
        const tipo = mdm ? await nichoMdm(perfilActual()) : null;   // (4.179.0) la receta de su sector
        await lanzar(["brutosmontar", c.id, "--perfil", perfil, "--modelo", modeloAlDia(ls("rds_modelo_brutos", "claude-opus-5-6")), ...(tipo ? ["--tipo", tipo] : [])]);
      }
      catch (e) { await cambiar({ tipo: "carpeta", carpeta: { id: c.id, estado: "error", error: e.message } }).catch(() => {}); throw e; }   // (30-11) no se queda «montando»
    } catch (e) { toast(e.message); }
    finally { setPreparando(null); }
  };

  // (15-12, RDeRandom) la cola EN LOCAL: con Brutos abierto, este PC monta las carpetas «en cola» de una en una, por orden
  useEffect(() => {
    if (negocio || !enPC || ocupado || preparando) return;
    const sig = (est.carpetas || []).filter(c => c.estado === "en cola" && c.clips.length)
      .sort((a, b) => String((a.cola || {}).pedido || "").localeCompare(String((b.cola || {}).pedido || "")))[0];
    if (sig) { const t = setTimeout(() => montar(sig), 1500); return () => clearTimeout(t); }
  }, [est, ocupado, preparando, negocio]);   // eslint-disable-line react-hooks/exhaustive-deps

  if (!enPC && !negocio) return <div style={{ padding: "18px 20px", border: "1px dashed var(--border)", borderRadius: 14, color: "var(--text-2)", fontSize: 13.5 }}>
    Los brutos se montan en el PC, que es donde están los vídeos y tu Claude. Ábrelo desde RandomStudio de escritorio.</div>;

  const totalBrutos = (dias || []).reduce((a, d) => a + d.brutos.length, 0);
  // (30-11, él: «están en la cola pero no se hace ninguno»): quién monta la cola, a la vista (antes, escondido en «⋯»)
  // (4.22.3) la cola de montaje se ve como la de RandomHistorias (src/cola_montaje.jsx)
  const avisoCola = negocio && <ColaMontaje est={est} negocio={(PERFILES.find(p => p.id === perfilActual()) || {}).nombre || "este negocio"} cambiar={cambiar} mandarACola={mandarACola} toast={toast} enPC={enPC} />;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {avisoCola}
      {/* (18-12, MDM Studio 0.14) clasificar solos los clips nuevos de Drive en carpetas (él revisa; no se mandan a montar solos) */}
      {negocio && est.drive && est.drive.id && <div style={{ border: "1px solid " + (cf.on ? "rgba(96,165,250,0.45)" : "var(--border)"), borderRadius: 12, background: "var(--card-2)", padding: "10px 14px", display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 260px", minWidth: 0, fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.5 }}>
          <b style={{ color: "var(--text)" }}>Clasificar los clips solos: {cf.on ? "encendido" : "apagado"}</b><br />
          {cf.on ? "Los clips que subas a Drive se juntan solos en carpetas, una por vídeo, 20 min después de la última subida. Lo hace el equipo que monta (con todo apagado, espera). No se mandan a montar: las revisas tú y mueves lo que haga falta."
            : "Escucha y mira los clips nuevos y los junta por vídeo como lo haces tú (prueba con Carental: 94-100 % bien colocados). No se mandan a montar solos."}
          {cf.ultimo && <div style={{ color: "var(--text-3)" }}>Última vez: {new Date(cf.ultimo.fecha).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · {cf.ultimo.dia || "sueltos"} · {cf.ultimo.nada ? "nada nuevo" : `${cf.ultimo.creadas} carpeta(s) nuevas${cf.ultimo.anadidos ? ", " + cf.ultimo.anadidos + " clip(s) añadidos" : ""}${cf.ultimo.sin ? ", " + cf.ultimo.sin + " sin carpeta" : ""}`}</div>}
          {cf.error && <div style={{ color: "var(--red)" }}>Falló ({cf.error.dia || "sueltos"}): {cf.error.error}. Se reintenta en 30 min.</div>}
        </div>
        <button onClick={() => encenderClasificar(!cf.on)} style={boton(!cf.on)}>{cf.on ? "Apagar" : "Encender"}</button>
      </div>}
      {/* (29-11, Fase 4) sin título repetido: el título está en la cabecera; aquí sus acciones (portal) y una barra de filtros */}
      <AccionesDeVista>
        {negocio && <button onClick={() => abrirCarpetaDrive([])} title="La carpeta de Drive donde subes los brutos de este negocio (cada subcarpeta = una grabación)"
          style={boton(!(est.drive && est.drive.id))}>{est.drive && est.drive.id ? "📁 " + est.drive.nombre : "Elegir carpeta de Drive"}</button>}
        {enPC && !negocio && <button onClick={elegirRaiz} title={"La carpeta de tus brutos: cada subcarpeta es una grabación" + (raiz ? "\n" + raiz : "")} style={boton(false)}>Elegir carpeta de brutos</button>}
        <button onClick={() => listar()} disabled={cargando} style={boton(false)}>{cargando ? "Buscando…" : "Actualizar"}</button>
        {/* (5-12) en el móvil todo lo de «⋯» es del PC: salía un menú vacío */}
        {enPC && <span style={{ position: "relative" }}>
          <button onClick={() => setMas(m => !m)} aria-label="Más opciones" title="Más opciones" style={{ ...boton(mas), padding: "6px 11px", fontSize: 16, lineHeight: 1 }}>⋯</button>
          {mas && <div onMouseLeave={() => setMas(false)} style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", zIndex: 30, width: 300, background: "var(--bg-2)", border: "1px solid var(--border)",
            borderRadius: 12, padding: 10, boxShadow: "0 18px 50px rgba(0,0,0,.55)", display: "flex", flexDirection: "column", gap: 8 }}>
            {enPC && <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-2)" }}>IA del montaje <span style={{ flex: 1 }} /><SelectorModelo clave="rds_modelo_brutos" /></div>}
            {enPC && !(negocio && est.drive && est.drive.id) && <button onClick={() => raiz && window.studioFS.clonAbrir(raiz)} style={boton(false)}>Abrir la carpeta de brutos</button>}
            {enPC && !sinDrive && (drive
              ? <>
                  <span style={{ fontSize: 12, color: "#4ade80", fontWeight: 700 }}>● Drive de los terminados{correo ? " · " + correo : ""}</span>
                  <div style={{ display: "flex", gap: 6 }}><button onClick={carpetaDrive} style={{ ...boton(false), flex: 1 }}>Carpeta en Drive</button><button onClick={conectarDrive} style={boton(false)}>Cambiar</button></div>
                </>
              : <button onClick={conectarDrive} title="Solo pide permiso para Drive: los vídeos terminados se suben solos a RandomStudio/<perfil>" style={boton(false)}>Conectar Drive de los terminados</button>)}
          </div>}
        </span>}
      </AccionesDeVista>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <select value={grabacion} onChange={e => setGrabacion(e.target.value)} aria-label="Grabación" style={selector}>
          <option value="">Grabación: todas</option>
          {(dias || []).map(d => <option key={d.rel || "_"} value={d.rel || "_"}>{d.nombre}</option>)}
        </select>
        <select value={mostrar} onChange={e => setMostrar(e.target.value)} aria-label="Qué clips se ven" style={selector}>
          <option value="sinusar">Mostrar: sin usar</option>
          <option value="todos">Mostrar: todos (sin descartados)</option>
          <option value="carpeta">Mostrar: los que están en una carpeta</option>
          <option value="descartados">Mostrar: descartados ({est.descartados.length})</option>
        </select>
        {(() => {      // (30-11) elegir TODOS los clips que se ven (con los filtros de arriba)
          const vis = (dias || []).filter(d => !grabacion || (d.rel || "_") === grabacion).flatMap(d => d.brutos.filter(b => mostrar === "descartados" ? desc.has(b.rel) : desc.has(b.rel) ? false
            : mostrar === "sinusar" ? !enCarpeta[b.rel] : mostrar === "carpeta" ? !!enCarpeta[b.rel] : true));
          if (!vis.length) return null;
          const todos = vis.every(b => sel.has(b.rel));
          return <button onClick={() => setSel(todos ? new Set() : new Set(vis.map(b => b.rel)))} style={{ ...boton(todos), fontSize: 12.5 }}
            title={todos ? "Quitar la selección" : "Elegir todos los clips que se ven (luego quita los que no quieras)"}>{todos ? "☑ Quitar selección" : "☐ Elegir todo (" + vis.length + ")"}</button>;
        })()}
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 520 }} title={raiz}>
          {raiz || "…"}{dias ? ` · ${totalBrutos} vídeos · ${est.descartados.length} descartados` : ""}</span>
      </div>

      {eligiendoDrive && (
        <div style={{ border: "1px solid rgba(212,175,55,0.5)", borderRadius: 14, background: "var(--card-2)", padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 13 }}>
            <b>{eligiendoDrive.modo === "salida" ? "Carpeta de Drive de los terminados:" : "Carpeta de Drive:"}</b>
            <button onClick={() => abrirCarpetaDrive([])} style={boton(false)}>Mi unidad</button>
            {eligiendoDrive.ruta.map((c, i) => <React.Fragment key={c.id}><span style={{ color: "var(--text-3)" }}>›</span>
              <button onClick={() => abrirCarpetaDrive(eligiendoDrive.ruta.slice(0, i + 1))} style={boton(false)}>{c.nombre}</button></React.Fragment>)}
            <span style={{ flex: 1 }} />
            {eligiendoDrive.ruta.length > 0 && <button onClick={() => usarCarpetaDrive(eligiendoDrive.ruta[eligiendoDrive.ruta.length - 1])} style={boton(true)}>{eligiendoDrive.modo === "salida" ? "Guardar aquí los terminados" : "Usar"} «{eligiendoDrive.ruta[eligiendoDrive.ruta.length - 1].nombre}»</button>}
            <button onClick={() => setEligiendoDrive(null)} style={boton(false)}>Cerrar</button>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {eligiendoDrive.hijas === null ? <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Leyendo Drive…</span>
              : !eligiendoDrive.hijas.length ? <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>No tiene carpetas dentro.</span>
              : eligiendoDrive.hijas.map(h => <span key={h.id} style={{ display: "inline-flex" }}>
                  <button onClick={() => abrirCarpetaDrive([...eligiendoDrive.ruta, { id: h.id, nombre: h.name }])} style={{ ...boton(false), borderTopRightRadius: 0, borderBottomRightRadius: 0 }}>📁 {h.name}</button>
                  <button onClick={() => borrarCarpetaDrive(h)} title={"Mandar «" + h.name + "» a la papelera de Drive"} style={{ ...boton(false), borderTopLeftRadius: 0, borderBottomLeftRadius: 0, borderLeft: "none", padding: "6px 8px", color: "var(--text-3)" }}>🗑</button>
                </span>)}
            {eligiendoDrive.nueva == null
              ? <button onClick={() => setEligiendoDrive({ ...eligiendoDrive, nueva: "" })} style={{ ...boton(false), borderStyle: "dashed" }}>+ Nueva carpeta aquí</button>
              : <span style={{ display: "inline-flex", gap: 6, flexWrap: "wrap", maxWidth: "100%" }}>
                  <input autoFocus value={eligiendoDrive.nueva} onChange={e => setEligiendoDrive({ ...eligiendoDrive, nueva: e.target.value })}
                    onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") crearCarpetaDrive(); if (e.key === "Escape") setEligiendoDrive({ ...eligiendoDrive, nueva: null }); }}
                    placeholder="Nombre de la carpeta" style={{ width: 200, maxWidth: "100%", background: "var(--bg)", border: "1px solid rgba(212,175,55,0.5)", borderRadius: 8, padding: "6px 9px", color: "var(--text)", fontSize: 12.5 }} />
                  <button onClick={crearCarpetaDrive} style={boton(true)}>Crear</button>
                  <button onClick={() => setEligiendoDrive({ ...eligiendoDrive, nueva: null })} style={boton(false)}>Cancelar</button>
                </span>}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input value={eligiendoDrive.enlace} onChange={e => setEligiendoDrive({ ...eligiendoDrive, enlace: e.target.value })} onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") usarEnlace(eligiendoDrive.enlace); }}
              placeholder="…o pega el enlace de la carpeta de Drive" style={{ flex: 1, minWidth: 0, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, padding: "6px 9px", color: "var(--text)", fontSize: 12.5 }} />
            <button onClick={() => usarEnlace(eligiendoDrive.enlace)} style={boton(false)}>Usar enlace</button>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{eligiendoDrive.modo === "salida" ? "Cada vídeo que exportes del RandomEditor se subirá solo a esta carpeta (con su miniatura, si la tiene)."
            : "Cada subcarpeta (una grabación) sale como un grupo. Nada se descarga hasta que mandas a montar una carpeta: entonces el PC baja solo sus clips."} 🗑 manda una carpeta a la papelera de Drive (se recupera durante 30 días).</div>
        </div>)}
      {subiendo && subiendo.id === "bajando" && <div style={{ fontSize: 12.5, color: "var(--gold)" }}>Bajando de Drive para montar… {Math.round((subiendo.fraccion || 0) * 100)} %</div>}
      {subiendo && subiendo.id === "proyecto" && <div style={{ fontSize: 12.5, color: "var(--gold)" }}>{subiendo.texto || "Preparando el proyecto"}…</div>}

      {tarea && tarea.args[0] === "brutosmontar" && <PanelTarea tarea={tarea} onCerrar={cerrarTarea} />}

      {enPC && !sinDrive && <Terminados toast={toast} drive={drive} perfil={perfil} onConectar={conectarDrive} negocio={negocio} salida={salida} excluir={excluir}
        onElegirSalida={() => abrirCarpetaDrive(est.drive && est.drive.id ? [est.drive] : [], "salida")} onQuitarSalida={() => ponerSalida(null)} />}

      {dias && !dias.length && !cargando && (
        <div style={{ padding: "18px 20px", border: "1px dashed var(--border)", borderRadius: 14, color: "var(--text-2)", fontSize: 13.5, lineHeight: 1.6 }}>
          {enPC ? <>No hay brutos en <b>{raiz}</b>. Elige la carpeta de tus brutos: cada subcarpeta (una grabación) sale aquí con sus vídeos.</>
            : <>No hay brutos todavía. Cuando se elija la carpeta de Drive de los brutos (arriba, o desde el PC), cada grabación saldrá aquí con sus vídeos.</>}
          {enPC && <div style={{ marginTop: 10 }}><button onClick={elegirRaiz} style={boton(true)}>Elegir carpeta de brutos</button></div>}</div>)}

      {estrecho && <div style={{ display: "flex", gap: 6 }}>
        {[["videos", "Brutos"], ["carpetas", "Montajes " + est.carpetas.length], ["cola", "Cola " + est.carpetas.filter(c => c.estado === "en cola" || c.estado === "montando").length]].map(([k, t]) =>
          <button key={k} onClick={() => { setPestana(k); if (k === "cola") setFiltroCarpetas("cola"); else if (k === "carpetas") setFiltroCarpetas("todas"); }}
            style={{ flex: 1, padding: "10px 6px", borderRadius: 10, fontSize: 13, fontWeight: 800, border: pestana === k ? "none" : "1px solid var(--border)",
              background: pestana === k ? "var(--text)" : "var(--card-2)", color: pestana === k ? "var(--bg)" : "var(--text)" }}>{t}</button>)}
      </div>}
      <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap" }}>
        {/* ---- los días y sus brutos ---- */}
        <div style={{ flex: "1 1 520px", minWidth: 0, display: estrecho && pestana !== "videos" ? "none" : "flex", flexDirection: "column", gap: 12 }}>
          {sel.size > 0 && (
            <div className="rs-barra-sel" style={{ position: "sticky", top: 0, zIndex: 3, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", padding: "10px 12px", borderRadius: 12,
              background: "var(--bg-2)", border: "1px solid rgba(212,175,55,0.5)", boxShadow: "0 8px 24px rgba(0,0,0,0.35)" }}>
              <b style={{ fontSize: 13 }}>{sel.size} elegido(s)</b>
              {nombrando == null
                ? <button onClick={() => setNombrando("")} style={boton(true)}>Nueva carpeta con ellos</button>
                : <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", maxWidth: "100%" }}>
                    <input autoFocus value={nombrando} onChange={e => setNombrando(e.target.value)} placeholder="Nombre del vídeo (p. ej. Audi A3 vendido)"
                      onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") nuevaCarpeta(); if (e.key === "Escape") setNombrando(null); }}
                      style={{ width: 230, maxWidth: "100%", background: "var(--bg)", border: "1px solid rgba(212,175,55,0.5)", borderRadius: 8, padding: "6px 9px", color: "var(--text)", fontSize: 12.5 }} />
                    <button onClick={nuevaCarpeta} style={boton(true)}>Crear</button>
                    <button onClick={() => setNombrando(null)} style={boton(false)}>Cancelar</button>
                  </span>}
              {sel.size === 1 && (renombrando
                ? <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", maxWidth: "100%" }}>
                    <input autoFocus value={renombrando.nombre} onChange={e => setRenombrando({ ...renombrando, nombre: e.target.value })} placeholder="Nombre del clip (p. ej. Golf toma buena)"
                      onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") renombrar(); if (e.key === "Escape") setRenombrando(null); }}
                      style={{ width: 210, maxWidth: "100%", background: "var(--bg)", border: "1px solid rgba(212,175,55,0.5)", borderRadius: 8, padding: "6px 9px", color: "var(--text)", fontSize: 12.5 }} />
                    <button onClick={renombrar} style={boton(true)}>Guardar</button>
                    <button onClick={() => setRenombrando(null)} style={boton(false)}>Cancelar</button>
                  </span>
                : <button onClick={() => { const r = [...sel][0]; setRenombrando({ rel: r, nombre: (est.nombres || {})[r] || "" }); }} style={boton(false)}
                    title="Un nombre tuyo para este clip (el archivo no cambia: CapCut y los montajes siguen funcionando)">Renombrar</button>)}
              {est.carpetas.filter(c => c.estado !== "montando").sort((a, b) => editable(b) - editable(a)).slice(0, 14).map(c => { const mover = [...sel].some(r => (enCarpeta[r] || []).length);
                return <button key={c.id} onClick={() => anadirA(c)} style={boton(false)} title={mover ? "Pasarlos a esta carpeta (salen de la otra si aún no se mandó a montar)" : "Añadir a esta carpeta"}>{mover && editable(c) ? "→ " : "+ "}{c.nombre}</button>; })}
              {!window.studioFS && enDrive && (paraMovil == null
                ? <button onClick={() => setParaMovil("")} style={boton(false)} title="El PC hace un proyecto con estos clips seguidos y lo abres en el RandomEditor del móvil">Editar en el móvil</button>
                : <span style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", maxWidth: "100%" }}>
                    <input autoFocus value={paraMovil} onChange={e => setParaMovil(e.target.value)} placeholder="Nombre del vídeo"
                      onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") editarEnMovil(); if (e.key === "Escape") setParaMovil(null); }}
                      style={{ width: 200, maxWidth: "100%", background: "var(--bg)", border: "1px solid rgba(212,175,55,0.5)", borderRadius: 8, padding: "6px 9px", color: "var(--text)", fontSize: 12.5 }} />
                    <button onClick={editarEnMovil} style={boton(true)}>Mandar al PC</button>
                    <button onClick={() => setParaMovil(null)} style={boton(false)}>Cancelar</button>
                  </span>)}
              <button onClick={async () => { await cambiar({ tipo: "descartar", rels: [...sel] }); setSel(new Set()); }} style={boton(false, true)}>Descartar</button>
              {enDrive && <button onClick={borrarClips} disabled={borrando} style={{ ...boton(false, true), opacity: borrando ? .6 : 1 }} title="A la papelera de Drive (se recuperan durante 30 días)">{borrando ? "Borrando…" : "🗑 Borrar de Drive"}</button>}
              {enLocal && <button onClick={() => papeleraLocal([...sel], sel.size === 1 ? "este bruto" : sel.size + " brutos")} disabled={borrando} style={{ ...boton(false, true), opacity: borrando ? .6 : 1 }} title="A la Papelera de Windows (se recuperan desde ella)">{borrando ? "Borrando…" : "🗑 A la papelera"}</button>}
              {[...sel].some(r => desc.has(r)) && <button onClick={async () => { await cambiar({ tipo: "restaurar", rels: [...sel] }); setSel(new Set()); }} style={boton(false)}>Restaurar</button>}
              <button onClick={() => { setSel(new Set()); setNombrando(null); }} style={{ ...boton(false), marginLeft: "auto" }}>Quitar selección</button>
            </div>)}
          {dias === null && <div style={{ color: "var(--text-3)", fontSize: 13 }}>Buscando los brutos…</div>}
          {(dias || []).filter(d => !grabacion || (d.rel || "_") === grabacion).map(d => {
            const visibles = d.brutos.filter(b => mostrar === "descartados" ? desc.has(b.rel) : desc.has(b.rel) ? false
              : mostrar === "sinusar" ? !enCarpeta[b.rel] : mostrar === "carpeta" ? !!enCarpeta[b.rel] : true);
            if (!visibles.length && mostrar !== "todos") return null;
            const plegado = plegados.has(d.rel);
            return (
              <div key={d.rel || "_"} style={{ border: "1px solid var(--border)", borderRadius: 14, background: "var(--card-2)", overflow: "hidden" }}>
                <div className="rs-dia-cab" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", cursor: "pointer" }}
                  onClick={() => setPlegados(s => { const n = new Set(s); n.has(d.rel) ? n.delete(d.rel) : n.add(d.rel); return n; })}>
                  <span style={{ color: "var(--text-3)", transform: plegado ? "rotate(-90deg)" : "none", transition: "transform .15s" }}>▾</span>
                  <b style={{ fontSize: 14.5 }}>{d.nombre}</b>
                  <span style={{ fontSize: 12, color: "var(--text-3)" }}>{d.brutos.length} brutos · {mmss(d.brutos.reduce((a, b) => a + (b.dur || 0), 0))}</span>
                  <span style={{ flex: 1 }} />
                  {negocio && enDrive && est.drive && est.drive.id && d.brutos.some(b => !enCarpeta[b.rel] && !desc.has(b.rel)) && ((cf.pedir || {})[d.rel || ""]
                    ? <span style={{ fontSize: 11.5, color: "var(--gold)" }}>Clasificando…</span>
                    : <button onClick={(e) => { e.stopPropagation(); clasificarDia(d); }} title="Que el equipo que monta escuche y mire sus clips sin carpeta y los junte por vídeo (luego los revisas tú)"
                        style={{ ...boton(false), padding: "4px 10px", fontSize: 12 }}>Clasificar ahora</button>)}
                  {enDrive && d.driveId && <button onClick={(e) => { e.stopPropagation(); borrarGrabacion(d); }} title="Mandar esta carpeta a la papelera de Drive"
                    style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)" }}>🗑</button>}
                  {enLocal && d.rel && <button onClick={(e) => { e.stopPropagation(); papeleraLocal([d.rel], "la carpeta «" + d.nombre + "» con sus " + d.brutos.length + " brutos"); }} title="Mandar esta carpeta a la Papelera de Windows"
                    style={{ fontSize: 12, fontWeight: 600, color: "var(--text-3)" }}>🗑</button>}
                  {/* (30-11, él: «un botón para seleccionar todos los clips de la carpeta y luego deseleccionar los que no quiera») */}
                  {visibles.length > 0 && (() => { const todos = visibles.every(b => sel.has(b.rel)), algunos = visibles.filter(b => sel.has(b.rel)).length;
                    return <button onClick={(e) => { e.stopPropagation(); setSel(s => { const n = new Set(s); visibles.forEach(b => todos ? n.delete(b.rel) : n.add(b.rel)); return n; }); }}
                      title={todos ? "Quitar de la selección los clips de esta carpeta" : "Elegir todos los clips de esta carpeta (luego quita los que no quieras con un clic)"}
                      style={{ ...boton(todos), padding: "4px 10px", fontSize: 12 }}>{todos ? "☑ Quitar todos" : "☐ Elegir todos (" + visibles.length + ")"}{!todos && algunos ? " · " + algunos + " elegidos" : ""}</button>; })()}
                </div>
                {!plegado && (
                  <div className="rs-rejilla-brutos" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(104px, 128px))", gap: 10, padding: "0 14px 14px" }}>
                    {visibles.map(b => {
                      const on = sel.has(b.rel), fuera = desc.has(b.rel), cs = enCarpeta[b.rel];
                      return (
                        <div key={b.rel} onClick={(e) => elegir(b.rel, e)} onDoubleClick={() => setViendo(b)} title={`${nom(b)}${(est.nombres || {})[b.rel] ? " (" + b.nombre + ")" : ""} · ${mmss(b.dur)} · ${b.mb} MB\nClic: elegir · Doble clic: verlo`}
                          style={{ position: "relative", borderRadius: 10, overflow: "hidden", cursor: "pointer", aspectRatio: "9/16", background: "#000",
                            outline: on ? "2px solid var(--gold)" : "1px solid var(--border)", opacity: fuera ? 0.38 : 1 }}>
                          {b.mini && <img src={/^https?:/.test(b.mini) ? b.mini : fileUrl(b.mini)} referrerPolicy="no-referrer" alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "18px 6px 5px", background: "linear-gradient(transparent, rgba(0,0,0,0.85))", fontSize: 11 }}>
                            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{nom(b)}</span><span>{mmss(b.dur)}</span></div>
                            {cs && <div style={{ color: "var(--gold)", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>▸ {cs.join(", ")}</div>}
                            {!cs && !fuera && ((est.clasificados || {})[b.rel] || {}).sin && <div title={"Clasificado sin carpeta: " + est.clasificados[b.rel].sin} style={{ color: "var(--text-3)", fontWeight: 700 }}>sin carpeta</div>}
                          </div>
                          <button onClick={(e) => { e.stopPropagation(); setViendo(b); }} title="Verlo"
                            style={{ position: "absolute", top: 6, right: 6, width: 26, height: 26, borderRadius: 99, background: "rgba(0,0,0,0.6)", color: "#fff", fontSize: 11 }}>▶</button>
                          {on && <span style={{ position: "absolute", top: 6, left: 6, width: 22, height: 22, borderRadius: 99, background: "var(--gold)", color: "#000", fontWeight: 900, fontSize: 13, display: "flex", alignItems: "center", justifyContent: "center" }}>✓</span>}
                        </div>);
                    })}
                    {!visibles.length && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Todos descartados.</div>}
                  </div>)}
              </div>);
          })}

        </div>

        {/* ---- las carpetas (cada una, un vídeo) ---- */}
        <div style={{ flex: estrecho ? "1 1 100%" : "0 1 380px", minWidth: estrecho ? 0 : 300, display: estrecho && pestana === "videos" ? "none" : "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <b style={{ fontFamily: "'Sora'", fontSize: 15 }}>{negocio ? "Montajes" : "Carpetas de montaje"}</b>
            <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>cada carpeta, un vídeo</span>
          </div>
          {/* (4.114.0) por pasos: qué falta y qué está hecho. El número de cada uno es lo que hay en ese paso. */}
          {est.carpetas.length > 0 && (() => {
            const cuenta = (ps) => est.carpetas.filter(c => ps.includes(pasoDe(c))).length;
            const fil = negocio
              ? [["todas", "Todas", est.carpetas.length, null], ["sin", "Sin montar", cuenta(["sin", "error"]), PASOS.sin.c], ["cola", "En cola", cuenta(["cola"]), PASOS.cola.c],
                 ["revisar", "Por revisar", cuenta(["revisar"]), PASOS.revisar.c], ["subir", "Por subir", cuenta(["programado", "subiendo"]), PASOS.programado.c], ["subido", "Subidos", cuenta(["subido", "publicado"]), PASOS.subido.c]]
              : [["todas", "Todas", est.carpetas.length, null], ["cola", "En cola", cuenta(["cola"]), null], ["revisar", "Montadas", est.carpetas.filter(c => c.estado === "montado").length, null], ["sin", "Sin montar", cuenta(["sin", "error"]), null]];
            return <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {fil.map(([k, t, n, col]) => <button key={k} onClick={() => setFiltroCarpetas(k)} style={{ fontSize: 11.5, fontWeight: 800, borderRadius: 99, padding: "5px 10px", display: "inline-flex", alignItems: "center", gap: 5,
                border: filtroCarpetas === k ? "1px solid var(--gold)" : "1px solid var(--border)", background: filtroCarpetas === k ? "var(--gold)" : "transparent", color: filtroCarpetas === k ? "#000" : "var(--text-2)", opacity: n || k === "todas" ? 1 : .55 }}>
                {col && <span style={{ width: 7, height: 7, borderRadius: 99, background: col }} />}{t} {n}</button>)}
            </div>;
          })()}
          {negocio && (() => { const n = est.carpetas.filter(c => pasoDe(c) === "programado" && !c.subir_en).length; if (n < 2 && !repartir) return null;
            return <div style={{ border: "1px solid rgba(167,139,250,0.45)", borderRadius: 12, padding: "8px 12px", display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", fontSize: 12.5 }}>
              {!repartir ? <><span style={{ flex: "1 1 160px" }}>{n} revisados sin día de subida</span>
                  <button onClick={() => setRepartir({ desde: aLocal(mananaA(10)), cada: 24 })} style={{ ...boton(true), fontSize: 11.5, padding: "6px 9px" }}>Repartir las subidas</button></>
                : <><span>La primera</span>
                  <input type="datetime-local" value={repartir.desde} min={aLocal(new Date())} onChange={e => setRepartir({ ...repartir, desde: e.target.value })} aria-label="Cuándo se sube la primera"
                    style={{ background: "var(--bg)", border: "1px solid rgba(167,139,250,0.6)", borderRadius: 8, padding: "5px 8px", color: "var(--text)", fontSize: 12.5, colorScheme: "dark" }} />
                  <span>y luego una cada</span>
                  <select value={repartir.cada} onChange={e => setRepartir({ ...repartir, cada: Number(e.target.value) })} aria-label="Cada cuántas horas" style={{ background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 8, padding: "5px 8px", color: "var(--text)", fontSize: 12.5 }}>
                    {[2, 4, 6, 8, 12, 24, 48].map(h => <option key={h} value={h}>{h < 24 ? h + " h" : h === 24 ? "día" : "2 días"}</option>)}
                  </select>
                  <button onClick={repartirSubidas} style={{ ...boton(true), fontSize: 11.5, padding: "6px 9px" }}>Programar {n}</button>
                  <button onClick={() => setRepartir(null)} style={{ ...boton(false), fontSize: 11.5, padding: "6px 9px" }}>Cancelar</button></>}
            </div>; })()}
          {!est.carpetas.length && <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.6, border: "1px dashed var(--border)", borderRadius: 12, padding: 12 }}>
            Elige los brutos de un mismo vídeo (clic en cada uno) y pulsa <b>Nueva carpeta con ellos</b>. Después, <b>Montar con IA</b>.</div>}
          {est.carpetas.filter(c => { const p = pasoDe(c); return filtroCarpetas === "todas" ? true : filtroCarpetas === "cola" ? p === "cola"
            : filtroCarpetas === "revisar" ? (negocio ? p === "revisar" : c.estado === "montado") : filtroCarpetas === "subir" ? (p === "subiendo" || p === "programado")
            : filtroCarpetas === "subido" ? (p === "subido" || p === "publicado") : (p === "sin" || p === "error"); })
            // (4.114.0) primero lo que te toca: por revisar, con error, sin montar; luego en marcha; lo subido, al final
            .sort((a, b) => !negocio ? 0 : ORDEN_PASO.indexOf(pasoDe(a)) - ORDEN_PASO.indexOf(pasoDe(b)) || (Date.parse(b.subido || (b.cola && b.cola.terminado) || b.creada || 0) - Date.parse(a.subido || (a.cola && a.cola.terminado) || a.creada || 0)))
            .map(c => {
            const [txt, col] = ESTADOS[montando === c.id ? "montando" : (c.estado === "montando" && !montando && !(negocio && c.cola) ? "error" : c.estado)] || ESTADOS.nuevo;
            const abiertaEsta = abierta === c.id;
            return (
              <div key={c.id} style={{ border: "1px solid " + (abiertaEsta ? "rgba(212,175,55,0.6)" : "var(--border)"), borderRadius: 12, background: "var(--card-2)" }}>
                <div onClick={() => setAbierta(a => a === c.id ? null : c.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", cursor: "pointer", flexWrap: "wrap" }}>
                  {c.resultado && c.resultado.miniatura && window.studioFS   /* (4.49.0) la miniatura está en el disco del PC: en el móvil, el recuadro */
                    ? <img src={fileUrl(c.resultado.miniatura)} alt="" style={{ width: 34, height: 60, objectFit: "cover", borderRadius: 6 }} />
                    : <div style={{ width: 34, height: 60, borderRadius: 6, background: "var(--bg-2)", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)" }}>▤</div>}
                  <div style={{ flex: "1 1 150px", minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.nombre}</div>
                    {negocio ? (() => { const p = montando === c.id ? "cola" : pasoDe(c), P = PASOS[p];
                      return <div style={{ fontSize: 11.5, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                        <span style={{ color: P.c, fontWeight: 800, display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 7, height: 7, borderRadius: 99, background: P.c }} />{p === "cola" ? txt : P.n}</span>
                        <span>· {c.clips.length} clip{c.clips.length === 1 ? "" : "s"}</span>
                        {c.auto && <span title={"La hizo el clasificador" + (c.auto.por_que ? ": " + c.auto.por_que : "") + ((c.auto.anadidos || []).length ? "\nAñadidos solos: " + c.auto.anadidos.map(x => x.split("/").pop()).join(", ") : "")} style={{ color: "#60a5fa", fontWeight: 800 }}>· hecha sola</span>}
                        {(p === "subido" || p === "publicado") && c.subido && <span>· {new Date(c.subido).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}</span>}
                        {p === "subiendo" && <span>· {!(salida && salida.id) ? "falta elegir la carpeta de Drive de los terminados"
                          : c.video && c.video.id ? "pasa a Drive en un minuto"
                          : "lo sube " + (((est.equipos || {})[(c.cola || {}).montador] || {}).nombre || "el PC que lo montó") + " cuando esté encendido"}</span>}
                        {p === "revisar" && !(c.video && c.video.id) && <span>· subiéndose a Drive para verlo</span>}
                      </div>; })()
                      : <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{c.clips.length} clip(s) · <span style={{ color: col, fontWeight: 700 }}>{txt}</span>{c.drive ? " · ☁ Drive" : ""}</div>}
                  </div>
                  {negocio && !abiertaEsta && c.estado === "montado" && <div style={{ display: "flex", gap: 6, flex: "none" }} onClick={e => e.stopPropagation()}>
                    <button onClick={() => verMontaje(c)} aria-label={"Ver «" + c.nombre + "»"} title="Ver el vídeo" style={{ ...boton(false), fontSize: 11.5, padding: "6px 9px" }}>▶ Ver</button>
                    {pasoDe(c) === "revisar" && <button onClick={() => marcarRevisado(c)} title="Lo has visto y está bien: luego eliges el día y la hora en que se sube a Drive" style={{ ...boton(true), fontSize: 11.5, padding: "6px 9px" }}>Revisado</button>}
                    {c.video && c.video.en === "terminados" && c.video.carpeta && <button onClick={() => window.open("https://drive.google.com/drive/folders/" + c.video.carpeta, "_blank")} title={"Abrir su carpeta en Drive › " + ((salida && salida.nombre) || "terminados")} style={{ ...boton(false), fontSize: 11.5, padding: "6px 9px" }}>Drive</button>}
                  </div>}
                  {(negocio || enPC) && (!c.estado || c.estado === "nuevo" || c.estado === "error") && c.clips.length > 0 && !abiertaEsta &&
                    <button onClick={(e) => { e.stopPropagation(); mandarACola(c); }} style={{ ...boton(false), fontSize: 11.5, padding: "6px 9px" }}>Mandar a montar</button>}
                </div>
                {/* (18-12, 4.156.0) revisado: cuándo se sube a Drive (el cliente lo ve como recién editado ese día) */}
                {negocio && pasoDe(c) === "programado" && <div onClick={e => e.stopPropagation()} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", padding: "0 12px 10px", fontSize: 12 }}>
                  {programando && programando.id === c.id
                    ? <><input type="datetime-local" value={programando.valor} min={aLocal(new Date())} onChange={e => setProgramando({ id: c.id, valor: e.target.value })} aria-label="Día y hora de la subida"
                          style={{ background: "var(--bg)", border: "1px solid rgba(167,139,250,0.6)", borderRadius: 8, padding: "5px 8px", color: "var(--text)", fontSize: 12.5, colorScheme: "dark" }} />
                        <button onClick={() => programarSubida(c, programando.valor)} style={{ ...boton(true), fontSize: 11.5, padding: "6px 9px" }}>Programar</button>
                        <button onClick={() => setProgramando(null)} style={{ ...boton(false), fontSize: 11.5, padding: "6px 9px" }}>Cancelar</button></>
                    : <><span style={{ color: PASOS.programado.c, fontWeight: 800 }}>{c.subir_en ? "Se sube el " + cuandoTxt(c.subir_en) : "Sin programar: no se sube hasta que elijas cuándo"}</span>
                        <button onClick={() => setProgramando({ id: c.id, valor: aLocal(c.subir_en || mananaA(10)) })} style={{ ...boton(!c.subir_en), fontSize: 11.5, padding: "5px 9px" }}>{c.subir_en ? "Cambiar" : "Programar"}</button></>}
                  <button onClick={() => programarSubida(c, "ya")} title={"Pasarlo ya a Drive › " + ((salida && salida.nombre) || "terminados")} style={{ ...boton(false), fontSize: 11.5, padding: "5px 9px" }}>Subir ya</button>
                </div>}
                {/* (29-11) sus clips en pequeño: se quita uno con su «×» sin abrir la carpeta */}
                {!abiertaEsta && c.clips.length > 0 && c.estado !== "montando" && (!negocio || ["sin", "error"].includes(pasoDe(c))) && <div style={{ display: "flex", gap: 6, padding: "0 12px 10px", flexWrap: "wrap" }}>
                  {c.clips.slice(0, 8).map(r => { const b = porRel[r]; return (
                    <span key={r} title={b ? nom(b) : r} style={{ position: "relative", width: 30, height: 48, borderRadius: 5, background: "#1a1a1a", overflow: "visible", flex: "none" }}>
                      {b && b.mini && <img src={/^https?:/.test(b.mini) ? b.mini : fileUrl(b.mini)} referrerPolicy="no-referrer" alt="" style={{ width: 30, height: 48, objectFit: "cover", borderRadius: 5, display: "block" }} />}
                      <button aria-label="Quitar este clip de la carpeta" title="Quitar de la carpeta" onClick={(e) => { e.stopPropagation(); cambiar({ tipo: "carpeta", carpeta: { id: c.id, clips: c.clips.filter(x => x !== r) } }); }}
                        style={{ position: "absolute", right: -5, top: -5, width: 16, height: 16, borderRadius: 99, background: "#2a2a2a", color: "#fff", fontSize: 10, lineHeight: "16px", padding: 0, border: "1px solid #444" }}>×</button>
                    </span>); })}
                  {c.clips.length > 8 && <span style={{ fontSize: 11, color: "var(--text-3)", alignSelf: "center" }}>+{c.clips.length - 8}</span>}
                </div>}
                {abiertaEsta && <DetalleCarpeta c={c} mdm={mdm} negocio={negocio} salida={salida} marcarRevisado={marcarRevisado} verMontaje={verMontaje} porRel={porRel} montarEnEditor={enPC ? montarEnEditor : null} clipsDeCarpeta={enPC && (raizPc || raiz) ? clipsDeCarpeta : null} bajarClips={negocio && enPC ? bajarClips : null} traerProyecto={negocio && enPC ? traerProyecto : null} toast={toast} nombres={est.nombres || {}} ponerCar={ponerCar} montar={montar} preparando={preparando} aCola={negocio || enPC ? mandarACola : null} enPC={enPC} ocupado={ocupado} montando={montando === c.id}
                  subirDrive={subirDrive} drive={drive} subiendo={subiendo && subiendo.id === c.id ? subiendo : null} setViendo={setViendo}
                  quitar={async () => { if (window.confirm(`¿Quitar la carpeta «${c.nombre}»? Los brutos y el vídeo montado no se borran.`)) { await cambiar({ tipo: "quitar-carpeta", id: c.id }); setAbierta(null); } }} />}
              </div>);
          })}
        </div>
      </div>

      {viendo && (
        <div className="rs-visor" onClick={() => setViendo(null)} style={{ position: "fixed", inset: 0, zIndex: 50, background: "rgba(0,0,0,0.8)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div onClick={e => e.stopPropagation()} style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "center" }}>
            {viendo.driveId
              ? <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                  <VideoDrive driveId={viendo.driveId} poster={viendo.mini ? viendo.mini.replace(/=s\d+$/, "=s1000") : null} />
                  <span style={{ fontSize: 11.5, color: "#bbb" }}>Desde Drive, sin descargarlo · <a href="#" onClick={(e) => { e.preventDefault(); window.open("https://drive.google.com/file/d/" + viendo.driveId + "/view", "_blank"); }} style={{ color: "#bbb" }}>abrir en Drive</a></span>
                </div>
              : <video src={fileUrl(viendo.ruta)} controls autoPlay style={{ maxHeight: "80vh", maxWidth: "90vw", borderRadius: 12, background: "#000" }} />}
            <div className="rs-visor-botones" style={{ display: "flex", gap: 8 }}>
              <b style={{ alignSelf: "center", marginRight: 8 }}>{nom(viendo)} · {mmss(viendo.dur)}</b>
              {viendo.rel && <button onClick={() => { elegir(viendo.rel); setViendo(null); }} style={boton(sel.has(viendo.rel))}>{sel.has(viendo.rel) ? "Elegido ✓" : "Elegir"}</button>}
              {viendo.rel && <button onClick={async () => { await cambiar({ tipo: desc.has(viendo.rel) ? "restaurar" : "descartar", rels: [viendo.rel] }); setViendo(null); }} style={boton(false, !desc.has(viendo.rel))}>{desc.has(viendo.rel) ? "Restaurar" : "Descartar"}</button>}
              <button onClick={() => setViendo(null)} style={boton(false)}>Cerrar</button>
            </div>
          </div>
        </div>)}
    </div>);
}

// (30-11) «preparando» le llega por props: en la 4.19.0 se usaba sin pasarlo y al abrir una carpeta la app se quedaba en negro
function DetalleCarpeta({ c, mdm, negocio, salida, marcarRevisado, verMontaje, porRel, montarEnEditor, clipsDeCarpeta, bajarClips, traerProyecto, toast, ponerCar, montar, preparando, aCola, enPC, ocupado, montando, subirDrive, drive, subiendo, setViendo, quitar, nombres = {} }) {
  const [nota, setNota] = useState(c.nota || "");
  const [tit, setTit] = useState({ titulo: c.titulo || "", blanco: c.titulo_blanco || "", rojo: c.titulo_rojo || "" });
  const [nomC, setNomC] = useState(c.nombre || "");   // (30-11) antes se guardaba en la nube con cada letra
  useEffect(() => { setNota(c.nota || ""); setNomC(c.nombre || ""); setTit({ titulo: c.titulo || "", blanco: c.titulo_blanco || "", rojo: c.titulo_rojo || "" }); }, [c.id]);
  const mover = (k, d) => { const cl = [...c.clips]; const j = k + d; if (j < 0 || j >= cl.length) return; [cl[k], cl[j]] = [cl[j], cl[k]]; ponerCar({ clips: cl }); };
  const modo = c.titulo_modo || "ninguno";   // (7/11, él: «el título lo elijo yo»)
  const campo = { width: "100%", boxSizing: "border-box", background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 9, padding: "8px 10px", color: "var(--text)", fontSize: 13 };
  const r = c.resultado;
  // (4.23.1, él: «los clips no se tienen que borrar del ordenador hasta que yo le dé el visto bueno») cómo están sus clips en este PC
  const [enPc, setEnPc] = useState(null);
  const [bajando, setBajando] = useState(false);
  const mirarPc = () => { if (bajarClips && r && window.studioFS.colaClipsPc) window.studioFS.colaClipsPc(perfilActual(), c.clips).then(setEnPc).catch(() => {}); };
  useEffect(mirarPc, [c.id, !!r, c.clips.length]);
  const editar = async () => {
    // (4.48.1) en el móvil: ese proyecto en el RandomEditor del móvil (lo prepara el PC que lo montó; si le faltan los
    // clips, los vuelve a bajar de Drive). Antes llamaba a algo que solo existe en el PC y no hacía nada.
    if (!window.studioFS) { window.dispatchEvent(new CustomEvent("rs-editor-movil", { detail: { nombre: r.proyecto, equipo: (c.cola && c.cola.montador) || null } })); return; }
    if (bajando) return;
    setBajando(true);
    try {
      // (21-12) se mira ahora, no lo de cuando se abrió la carpeta: tras subirse el vídeo a Drive sus clips se borran del PC
      const ahoraPc = bajarClips && window.studioFS.colaClipsPc ? await window.studioFS.colaClipsPc(perfilActual(), c.clips).catch(() => enPc) : enPc;
      if (ahoraPc && ahoraPc.faltan > 0 && bajarClips) { const ok = await bajarClips(c); mirarPc(); if (!ok) return; }
      const nombre = traerProyecto ? await traerProyecto(c) : r.proyecto;   // (4.47.7) el del equipo que lo montó
      if (!nombre) return;
      // (18-12, él: «cuando le dé a editar una carpeta de montaje, que se cree también la carpeta en Clips con todos los clips
      // que he añadido: a veces faltan clips por meter y los meto yo»): se abre su proyecto montado Y todos los clips de la
      // carpeta en una carpeta de Clips (la primera)
      if (clipsDeCarpeta && c.clips.length) {
        const { archivos, clips } = clipsDeCarpeta(c);
        window.studioFS.abrirEditor({ archivos, nombre, clips, carpetaClips: c.titulo || c.nombre || "Montaje" });
      } else window.studioFS.abrirEditor({ proyecto: nombre });
    } finally { setBajando(false); }
  };
  const vistoBueno = async () => {
    if (!confirm("¿Visto bueno a «" + c.nombre + "»?\n\nSe borran de este PC sus " + enPc.bajados + " clips bajados de Drive (" + enPc.mb + " MB). En Drive siguen. Si luego quieres retocarlo, «Editar en el RandomEditor» los vuelve a bajar.")) return;
    const x = await window.studioFS.colaVistoBueno(perfilActual(), c.nombre, c.clips);
    toast("Borrados del PC " + x.n + " clips (" + x.mb + " MB). En Drive siguen."); mirarPc();
    if (mdm) revisadoMdm(true);
  };
  // (MDM Studio 0.5) qué vídeo del plan de MDM Studio es esta carpeta; con el visto bueno (o el botón) pasa a «Revisado»
  const [vidsMdm, setVidsMdm] = useState(null);
  useEffect(() => { if (mdm) videosMdm(perfilActual()).then(setVidsMdm).catch(e => setVidsMdm({ error: e.message })); }, [mdm, c.id]);
  // (0.7.1) si la carpeta ya está montada, al elegir su vídeo pasa a «Montado» en ese momento (antes esperaba a reabrir Brutos)
  const elegirMdm = async (vid) => {
    ponerCar({ mdm_video: vid, mdm_fase: null });
    if (!vid || c.estado !== "montado") return;
    const vm = await marcarMdm(perfilActual(), { ...c, mdm_video: vid }, "montado");
    if (vm) { ponerCar({ mdm_video: vm.id, mdm_fase: vm.fase }); toast("MDM Studio: vídeo en «" + (vm.fase === "montado" ? "Montado" : vm.fase) + "»"); }
  };
  const revisadoMdm = async (callado) => {
    const vm = await marcarMdm(perfilActual(), c, "revisado");
    if (vm) { ponerCar({ mdm_video: vm.id, mdm_fase: vm.fase }); if (!callado || vm.fase === "revisado") toast("MDM Studio: vídeo en «Revisado»"); }
    else if (!callado) toast("MDM Studio no encuentra su vídeo: elígelo en «Vídeo de MDM Studio»");
  };
  return (
    <div style={{ borderTop: "1px solid var(--border)", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
      <input value={nomC} onChange={e => setNomC(e.target.value)} onBlur={() => { if (nomC.trim() && nomC !== c.nombre) ponerCar({ nombre: nomC.trim() }); }}
        onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); }} style={{ ...campo, fontWeight: 700 }} title="Nombre de la carpeta (Intro para guardar)" />
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {c.clips.map((rel, k) => {
          const b = porRel[rel];
          return (
            <div key={rel} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5 }}>
              {b && b.mini ? <img src={/^https?:/.test(b.mini) ? b.mini : fileUrl(b.mini)} referrerPolicy="no-referrer" alt="" onClick={() => b && setViendo(b)} style={{ width: 22, height: 38, objectFit: "cover", borderRadius: 4, cursor: "pointer" }} /> : <span style={{ width: 22 }}>?</span>}
              <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: b ? "var(--text)" : "var(--red)" }} title={rel}>{b && nombres[rel] ? <><b>{nombres[rel]}</b> <span style={{ color: "var(--text-3)" }}>{rel}</span></> : rel}{b ? ` · ${mmss(b.dur)}` : " (no está)"}</span>
              <button onClick={() => mover(k, -1)} disabled={k === 0} style={{ color: "var(--text-3)", opacity: k === 0 ? .3 : 1 }}>↑</button>
              <button onClick={() => mover(k, 1)} disabled={k === c.clips.length - 1} style={{ color: "var(--text-3)", opacity: k === c.clips.length - 1 ? .3 : 1 }}>↓</button>
              <button onClick={() => ponerCar({ clips: c.clips.filter(x => x !== rel) })} title="Quitar de la carpeta (el bruto no se toca)" style={{ color: "var(--red)" }}>✕</button>
            </div>);
        })}
      </div>
      <label style={{ fontSize: 12, color: "var(--text-2)", display: "flex", flexDirection: "column", gap: 4 }}>Qué quieres en este vídeo (opcional)
        <textarea value={nota} rows={3} onChange={e => setNota(e.target.value)} onBlur={() => nota !== (c.nota || "") && ponerCar({ nota })}
          placeholder="Ej.: presentar el Arteon R-Line; que salga «Único propietario»; tono de humor; acabar con «pasaros por aquí»…" style={{ ...campo, resize: "vertical", fontFamily: "inherit" }} /></label>
      {mdm && <label style={{ fontSize: 12, color: "var(--text-2)", display: "flex", flexDirection: "column", gap: 4 }}>Vídeo de MDM Studio
        {vidsMdm && vidsMdm.error ? <span style={{ color: "var(--red)" }}>{vidsMdm.error}</span> :
          <select value={c.mdm_video || ""} onChange={e => elegirMdm(e.target.value || null)} disabled={!vidsMdm} style={campo}>
            <option value="">{vidsMdm ? "El de su mismo título (o ninguno)" : "Cargando…"}</option>
            {c.mdm_video && vidsMdm && !vidsMdm.some(v => v.id === c.mdm_video) && <option value={c.mdm_video}>(ya revisado o subido)</option>}
            {(Array.isArray(vidsMdm) ? vidsMdm : []).map(v => <option key={v.id} value={v.id}>{v.titulo}{v.fecha_subida ? " · sale el " + v.fecha_subida.slice(8, 10) + "/" + v.fecha_subida.slice(5, 7) : ""} · {v.fase}</option>)}
          </select>}
        <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>Al montarse pasa solo a «Montado»; con el visto bueno, a «Revisado».{c.mdm_fase ? " Ahora: " + c.mdm_fase + "." : ""}</span></label>}
      {/* 1/11, él: "los títulos también quiero poder elegirlos yo" */}
      <label style={{ fontSize: 12, color: "var(--text-2)", display: "flex", flexDirection: "column", gap: 4 }}>Título del vídeo (nombre del archivo)
        <input value={tit.titulo} onChange={e => setTit({ ...tit, titulo: e.target.value })} onBlur={() => tit.titulo !== (c.titulo || "") && ponerCar({ titulo: tit.titulo })}
          placeholder="Lo decide la IA" style={campo} /></label>
      {/* (29-11, él: «que en cada vídeo se pueda seleccionar si se le hace miniatura o no… predeterminadamente que no») */}
      <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-2)", cursor: "pointer" }}>
        <input type="checkbox" checked={!!c.miniatura} onChange={e => ponerCar({ miniatura: e.target.checked })} />
        Hacer miniatura <span style={{ color: "var(--text-3)", fontSize: 11.5 }}>(apagado: el vídeo sale sin portada)</span>
      </label>
      <div style={{ fontSize: 12, color: "var(--text-2)", display: "flex", flexDirection: "column", gap: 6 }}>Título arriba (en el vídeo)
        <div style={{ display: "flex", gap: 6 }}>
          {[["ia", "Lo decide la IA"], ["suyo", "El mío"], ["ninguno", "Sin título"]].map(([m, n]) =>
            <button key={m} onClick={() => ponerCar({ titulo_modo: m })} style={{ ...boton(modo === m), padding: "6px 10px", fontSize: 12 }}>{n}</button>)}
        </div>
        {modo === "suyo" && <>
          <input value={tit.blanco} onChange={e => setTit({ ...tit, blanco: e.target.value })} onBlur={() => ponerCar({ titulo_blanco: tit.blanco })} placeholder="Línea blanca (p. ej. VINO UN CLIENTE)" style={campo} />
          <input value={tit.rojo} onChange={e => setTit({ ...tit, rojo: e.target.value })} onBlur={() => ponerCar({ titulo_rojo: tit.rojo })} placeholder="Línea roja (p. ej. con el coche roto)" style={{ ...campo, color: "#ff5a5a" }} />
        </>}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {aCola && <button onClick={() => aCola(c)} disabled={!c.clips.length || c.estado === "en cola" || c.estado === "montando"} style={{ ...boton(true), opacity: c.estado === "en cola" || c.estado === "montando" ? .5 : 1 }}
          title="La monta el PC montador (el que está siempre encendido) aunque tú estés fuera; te sale aquí cuando esté lista">
          {c.estado === "en cola" ? "En cola ⏳" : c.estado === "montando" ? "Montándose…" : "Mandar a montar"}</button>}
        {enPC && <button onClick={() => montar(c)} disabled={ocupado || preparando === c.id || !c.clips.length} style={{ ...boton(!aCola), opacity: ocupado || preparando === c.id ? .5 : 1 }}
          title="Whisper + Claude: corrige los subtítulos, elige las tomas, corta, pone fichas, música y SFX, y lo exporta. Todo queda editable en el RandomEditor">
          {montando ? "Montando…" : preparando === c.id ? "Bajando los clips…" : r ? "Volver a montar con IA" : aCola ? "Montar aquí ya" : "Montar con IA"}</button>}
        {montarEnEditor && <button onClick={() => montarEnEditor(c)} disabled={!c.clips.length || preparando === c.id} style={{ ...boton(false), opacity: !c.clips.length ? .5 : 1 }}
          title="Sin IA: sus clips, en una carpeta de Clips del RandomEditor (la primera), con la línea de tiempo vacía para montarlo tú en tu orden (si ya lo empezaste, se abre el tuyo)">
          {c.editor ? "Abrir en el RandomEditor" : "Montar en el RandomEditor"}</button>}
        {/* (4.114.0) «Revisado» = lo has visto y está bien: pasa a la carpeta de Drive de los terminados (Subido) y, en MDM, a «Revisado» */}
        {negocio && r && c.estado === "montado" && !revisadoYa(c) && <button onClick={() => marcarRevisado(c)} style={boton(true)} title="Lo has visto y está bien: luego eliges el día y la hora en que se sube a Drive">Revisado</button>}
        {negocio && r && revisadoYa(c) && !(c.video && c.video.en === "terminados") && <button onClick={() => marcarRevisado(c, false)} style={boton(false)} title="Aún no se ha movido a los terminados: vuelve a «Por revisar»">Deshacer revisado</button>}
        {!negocio && mdm && r && c.mdm_fase !== "revisado" && <button onClick={() => revisadoMdm(false)} style={boton(false)} title="Pasa su vídeo de MDM Studio a «Revisado» (sin borrar nada de este PC)">Revisado en MDM</button>}
        <button onClick={quitar} style={boton(false, true)}>Quitar carpeta</button>
      </div>
      {c.estado === "error" && c.error && <div style={{ fontSize: 12, color: "var(--red)", lineHeight: 1.5 }}>✗ {c.error}</div>}
      {r && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: "1px solid var(--border)", paddingTop: 10 }}>
          <div style={{ display: "flex", gap: 10 }}>
            {r.miniatura && window.studioFS && <img src={fileUrl(r.miniatura)} alt="" style={{ width: 70, aspectRatio: "9/16", objectFit: "cover", borderRadius: 8 }} />}
            <div style={{ fontSize: 12.5, lineHeight: 1.5, minWidth: 0 }}>
              <b>{r.titulo}</b> · {mmss(r.dur)}<div style={{ color: "var(--text-3)", fontSize: 11.5 }}>{r.fecha}</div>
              {r.notas && <div style={{ color: "var(--text-2)", marginTop: 4 }}>{r.notas}</div>}
              {/* (7/11, él: «pregúntame» cuando haya otra voz de fondo) lo que el montador NO ha puesto por si acaso */}
              {(r.dudas || []).length > 0 && <div style={{ color: "var(--gold)", marginTop: 6 }}>Duda: no he puesto {r.dudas.map(x => "«" + x + "»").join(", ")} porque suena a otra voz de fondo. Si va, añádelo en el editor.</div>}
            </div>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {negocio ? <button onClick={() => verMontaje(c)} style={{ ...boton(false), padding: "6px 10px", fontSize: 12 }}>▶ Ver vídeo</button>
              : window.studioFS && <button onClick={() => window.studioFS.clonAbrir(r.mp4)} style={{ ...boton(false), padding: "6px 10px", fontSize: 12 }}>Ver vídeo</button>}
            <button onClick={editar} disabled={bajando} style={{ ...boton(true), padding: "6px 10px", fontSize: 12, opacity: bajando ? .6 : 1 }}
              title="Todo suelto en su línea de tiempo: cortes, planos, fichas, subtítulos, música y SFX. «Exportar vídeo» rehace este mismo archivo. Si faltan sus clips en este PC, los baja antes de Drive">
              {bajando ? (enPc && enPc.faltan > 0 ? "Bajando los clips…" : "Preparando el proyecto…") : enPc && enPc.faltan > 0 ? "Bajar los clips y editar" : "Editar en el RandomEditor"}</button>
            {window.studioFS && <button onClick={() => window.studioFS.clonAbrir(r.mp4.replace(/[\\/][^\\/]+$/, ""))} style={{ ...boton(false), padding: "6px 10px", fontSize: 12 }}>Abrir carpeta</button>}
            {!negocio && drive && window.studioFS && <button onClick={() => subirDrive(c.id)} disabled={!!subiendo} style={{ ...boton(false), padding: "6px 10px", fontSize: 12 }}>
              {subiendo ? `Subiendo ${Math.round((subiendo.fraccion || 0) * 100)} %` : c.drive ? "Volver a subir a Drive" : "Subir a Drive"}</button>}
            {negocio && c.video && c.video.carpeta && <a href={"https://drive.google.com/drive/folders/" + c.video.carpeta} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700, color: "var(--gold)", alignSelf: "center" }}>
              {c.video.en === "terminados" ? "En Drive › " + ((salida && salida.nombre) || "terminados") : "En Drive › Por revisar"}</a>}
            {c.drive && c.drive.carpeta && <a href={c.drive.carpeta} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 700, color: "var(--gold)", alignSelf: "center" }}>Ver en Drive</a>}
          </div>
          {enPc && enPc.bajados > 0 && <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12, color: "var(--text-2)" }}>
            <span>Sus {enPc.bajados} clips bajados de Drive siguen en este PC ({enPc.mb} MB) hasta que le des el visto bueno.</span>
            <button onClick={vistoBueno} style={{ ...boton(false), padding: "6px 10px", fontSize: 12 }}>Visto bueno · borrar sus clips del PC</button>
          </div>}
          {enPc && enPc.faltan > 0 && <div style={{ fontSize: 12, color: "var(--text-3)" }}>{enPc.faltan} de sus clips no están en este PC: «Bajar los clips y editar» los trae de Drive.</div>}
        </div>)}
    </div>);
}
