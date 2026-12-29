/* (6-12, 4.48.0) EL RANDOMEDITOR EN EL MÓVIL (fase 1: ver, cortar, guardar y exportar).
 * Él: «directamente te mande a ti que montas los vídeos y luego los revise con el móvil y meta 2 cortes y ya está».
 * Muy fácil y a pantalla completa, como el CapCut del móvil: arriba el vídeo, abajo la línea de tiempo con la vara fija en
 * el centro (se arrastra el vídeo por debajo y se pellizca para acercar), y una barra de herramientas grande.
 * El proyecto es el MISMO del PC (las mismas reglas de modelo.js: rejilla de fotogramas, principal magnética, clips
 * conectados) y se ve con el MISMO visor; los archivos son las copias ligeras que el PC subió a Drive. Cada cambio se
 * guarda solo en la nube; el PC lo aplica a su proyecto y, si se pide, lo exporta con el motor de siempre. */
import React from "react";
import * as N from "./nube";
import * as M from "../editor/modelo";
import { fin, largo, vel, tcLargo } from "../editor/modelo";
import { Vista } from "../editor/Vista";
import { crearReloj } from "../editor/reloj";
import { crearMotorAudio } from "../editor/motorAudio";
import { I } from "../editor/iconos";
import { prepararMedios, ponerResolutor, quitarResolutor, proveedorAudio, urlDe, archivo, limpiarCache, guardarEnMovil } from "./medios_movil";
import { HojaVolumen, HojaVelocidad, HojaPistas, HojaMarcadores, HojaAnimacion, ESTILOS_HOJAS } from "./hojas_movil";
import { NuevoVideo, subirVideo, puedeSubir, ESTILOS_NUEVO } from "./nuevo_movil";
import { Teclado, HojaMeterTexto, HojaEstiloTexto, HojaSubtitulos, HojaTarjeta, HojaGuion, PRESETS_BASE, estiloPara, ESTILOS_TEXTOS } from "./textos_movil";
import { plantillaDe } from "../editor/Subtitulos";
import { animaDe } from "../editor/Textos";
import { HojaEncuadre, HojaColor, HojaMascara, HojaFormato, HojaAtributos, CapaGestos, ICONOS3, ESTILOS_ENCUADRE } from "./encuadre_movil";
import { copiarDe, pegarEn, claseDe } from "../editor/Atributos";
import { GenerarSubs, HojaVozIA, HojaBiblioteca, HojaMejorarVoz, SeguirCaraMovil, EsperaPC, ESTILOS_PC } from "./pc_movil";

const { useState, useEffect, useRef, useLayoutEffect, useMemo } = React;
const VACIO = new Set();
const nada = () => {};
const idDe = (ruta) => { const m = /^m:([a-z0-9]+)/.exec(String(ruta || "")); return m ? m[1] : null; };
const aplicadaV = (e) => (e && e.aplicado && e.aplicado.version) || 0;
/** Lo pedido al PC que aún no ha terminado (para seguir esperándolo al volver a entrar). */
const tareaPendiente = (e) => {
  const q = e && e.pide;
  if (!q || !q.id || (e.tarea && e.tarea.pedido === q.id && ["hecho", "error"].includes(e.tarea.estado))) return null;
  return { id: q.id, titulo: TITULO_TAREA[q.que] || "Lo pedido al PC", estado: "pendiente", paso: "Esperando al PC", pedido: true };
};
const TITULO_TAREA = { subtitulos: "Generando los subtítulos", aire: "Quitando el aire", voz: "Mejorando la voz", tts: "Generando la voz", biblio: "Metiendo el sonido", efecto: "Metiendo el efecto", cara: "Siguiendo la cara" };
const uid = () => Math.random().toString(36).slice(2, 10);
const sinAcentos = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const hace = (iso) => {
  const s = (Date.now() - Date.parse(iso || 0)) / 1000;
  if (!(s >= 0)) return "";
  if (s < 60) return "ahora";
  if (s < 3600) return "hace " + Math.round(s / 60) + " min";
  if (s < 86400) return "hace " + Math.round(s / 3600) + " h";
  const d = Math.round(s / 86400); return d === 1 ? "ayer" : "hace " + d + " días";
};
const ultimaDe = (e) => new Date(Math.max(Date.parse(e.fecha || 0) || 0, Date.parse((e.movil || {}).fecha || 0) || 0)).toISOString();
const durTxt = (s) => { s = Math.round(s || 0); return s < 60 ? s + " s" : Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + " min"; };

/** Las llamadas a la nube de un perfil (en las pruebas se cambian por unas de memoria). */
export const apiNube = (perfil, nombrePerfil) => ({
  // (22-12) crear un vídeo con los del carrete
  puedeSubir: () => puedeSubir(perfil),
  subirVideo: (f, nombre, alProg, parar) => subirVideo(perfil, nombrePerfil, f, nombre, alProg, parar),
  crearNuevo: async (nombre, items) => { const id = uid() + uid().slice(0, 2), fecha = new Date().toISOString();
    await N.cambiarIndice(perfil, (i) => { i.nuevos = i.nuevos || {}; i.nuevos[id] = { id, nombre, perfil, items, estado: "pendiente", fecha, act: fecha }; }, true); return id; },
  leerIndice: () => N.leerIndice(perfil),
  fechaIndice: () => N.fecha(perfil, N.codigoIndice(perfil)),
  leerProyecto: (id) => N.leerProyecto(perfil, id),
  cambiarEntrada: (id, f, timbre) => N.cambiarEntrada(perfil, id, f, timbre),
  cambiarProyecto: (id, f, timbre) => N.cambiarProyecto(perfil, id, f, timbre),
  /** (4.48.1) pedir al PC un proyecto (que lo publique, bajando antes de Drive los clips que le falten) */
  pedir: (q) => N.cambiarIndice(perfil, (i) => { i.piden = { ...(i.piden || {}), [q.id]: q }; }, true),
  /** (M4) la biblioteca del PC (voces, música, efectos) sin rutas, y pedírsela si aún no está */
  leerCatalogo: () => N.leer(perfil, N.codigoCatalogo(perfil)),
  pedirCatalogo: () => N.cambiarIndice(perfil, (i) => { i.pideCatalogo = new Date().toISOString(); }, true),
});

/* ============================== la ventana entera ============================== */
export function EditorMovil({ perfil, nombrePerfil, onCerrar, toast, api: apiDada, abrir: abrirDado }) {
  const api = useMemo(() => apiDada || apiNube(perfil, nombrePerfil), [perfil, apiDada]);
  const [abierto, setAbierto] = useState(null);
  const abiertoRef = useRef(null); abiertoRef.current = abierto;
  // el gesto de «atrás» del móvil: del editor a la lista, y de la lista fuera
  useEffect(() => {
    const prev = document.body.style.overflow; document.body.style.overflow = "hidden";
    try { history.pushState({ editorMovil: 1 }, ""); } catch (e) {}
    const atras = () => {
      if (abiertoRef.current) { setAbierto(null); try { history.pushState({ editorMovil: 1 }, ""); } catch (e) {} }
      else onCerrar();
    };
    window.addEventListener("popstate", atras);
    return () => { window.removeEventListener("popstate", atras); document.body.style.overflow = prev; };
  }, []);
  const cerrar = () => { try { history.back(); } catch (e) { onCerrar(); } };
  return (
    <div className="em-raiz">
      <style>{ESTILOS + ESTILOS_HOJAS + ESTILOS_TEXTOS + ESTILOS_ENCUADRE + ESTILOS_PC + ESTILOS_NUEVO}</style>
      {abierto
        ? <Editor key={abierto.id} api={api} id={abierto.id} entrada0={abierto} onVolver={() => setAbierto(null)} toast={toast}/>
        : <Lista toast={toast} api={api} perfil={perfil} nombrePerfil={nombrePerfil} onAbrir={setAbierto} onCerrar={cerrar} buscar0={abrirDado}/>}
    </div>);
}

/* ============================== la lista de proyectos ============================== */
function Lista({ api, toast, perfil, nombrePerfil, onAbrir, onCerrar, buscar0 }) {
  const [ind, setInd] = useState(null), [err, setErr] = useState(""), [minis, setMinis] = useState({});
  const fe = useRef(null);
  const cargar = async () => { try { const i = await api.leerIndice(); setInd(i); setErr(""); } catch (e) { setErr(e.message || String(e)); } };
  // (4.48.1) un proyecto concreto: el de «Editar en el RandomEditor» de Brutos, o uno de la lista al que le faltan vídeos.
  // Si está completo, se abre; si no está (o le faltan vídeos), se le pide al PC que lo montó y se abre solo al llegar.
  const [buscar, setBuscar] = useState(buscar0 && buscar0.nombre ? { ...buscar0 } : null);
  const buscarRef = useRef(buscar); buscarRef.current = buscar;
  useEffect(() => {
    cargar(); limpiarCache();
    let n = 0;
    const iv = setInterval(async () => {
      if (document.hidden) return;
      if (!buscarRef.current && !esperaRef.current && (n++ % 3)) return;                 // (cada 15 s; esperando un proyecto, cada 5 s)
      try { const f = await api.fechaIndice(); if (f !== fe.current) { fe.current = f; cargar(); } } catch (e) {}
    }, 5000);
    return () => clearInterval(iv);
  }, [api]);
  useEffect(() => {
    if (!ind || !buscar || buscar.error) return;
    const e = Object.values(ind.proyectos || {}).find(x => x && x.nombre === buscar.nombre);
    const q = buscar.pedido && (ind.piden || {})[buscar.pedido];
    if (e && !e.faltan && !buscar.pedido) { setBuscar(null); onAbrir(e); return; }
    if (q && q.estado === "hecho") { const e2 = Object.values(ind.proyectos || {}).find(x => x && (x.id === q.proyecto || x.nombre === buscar.nombre)); setBuscar(null); if (e2) onAbrir(e2); return; }
    if (q && q.estado === "error") { setBuscar(b => ({ ...b, error: q.error || "El PC no pudo prepararlo" })); return; }
    if (!buscar.pedido) {
      if (!api.pedir) { setBuscar(b => ({ ...b, error: "Aún no está en el móvil" })); return; }
      const id = "q" + uid();
      const eq = (e && e.equipo && e.equipo.id) || buscar.equipo || null;
      setBuscar(b => ({ ...b, pedido: id, equipo: eq }));
      api.pedir({ id, nombre: buscar.nombre, equipo: eq, bajar: true, estado: "pendiente", fecha: new Date().toISOString() })
        .then(cargar).catch(x => setBuscar(b => ({ ...b, error: "No se pudo pedir al PC: " + (x.message || x) })));
    }
  }, [ind, buscar]);
  // (22-12) el vídeo que se acaba de crear aquí: se abre solo en cuanto el PC lo tiene
  const [creando, setCreando] = useState(false), [busca, setBusca] = useState("");
  const [esperaNuevo, setEsperaNuevo] = useState(() => { try { const x = JSON.parse(localStorage.getItem("em_espera_nuevo") || "null"); return x && x.perfil === perfil && Date.now() - x.t < 6 * 3600000 ? x.id : null; } catch (e) { return null; } });
  const esperar = (id) => { setEsperaNuevo(id); try { if (id) localStorage.setItem("em_espera_nuevo", JSON.stringify({ id, perfil, t: Date.now() })); else localStorage.removeItem("em_espera_nuevo"); } catch (e) {} };
  const esperaRef = useRef(null); esperaRef.current = esperaNuevo;
  useEffect(() => {
    if (!ind || !esperaNuevo) return;
    const n = (ind.nuevos || {})[esperaNuevo]; if (!n) return;
    if (n.estado === "error") { esperar(null); return; }
    const e = n.estado === "listo" && (ind.proyectos || {})[n.proyecto];
    if (e) { esperar(null); onAbrir(e); }
  }, [ind, esperaNuevo]);
  const abrirTarjeta = (e) => { if (e.faltan) setBuscar({ nombre: e.nombre, equipo: e.equipo && e.equipo.id }); else onAbrir(e); };
  useEffect(() => {
    if (!ind) return;
    for (const e of Object.values(ind.proyectos || {})) if (e.mini && !minis[e.mini])
      urlDe(e.mini, "mini_" + e.mini + ".jpg").then(u => setMinis(m => ({ ...m, [e.mini]: u }))).catch(() => {});
  }, [ind]);
  const lista = ind ? Object.values(ind.proyectos || {}).filter(e => e && e.id && e.nombre)
    .sort((a, b) => Date.parse(ultimaDe(b)) - Date.parse(ultimaDe(a))) : [];
  const nuevos = ind ? Object.values(ind.nuevos || {}).filter(n => n && n.estado !== "listo" && Date.now() - Date.parse(n.act || n.fecha || 0) < 3 * 86400000) : [];
  const pcs = ind ? Object.entries(ind.pcs || {}) : [];
  return (
    <div className="em-lista">
      <div className="em-cab">
        <button className="em-ico" onClick={onCerrar} aria-label="Cerrar">{I.cerrar}</button>
        <div className="em-titulo">RandomEditor<span>{nombrePerfil || ""}</span></div>
        <button className="em-ico" onClick={cargar} aria-label="Actualizar">{FLECHA_CIRCULO}</button>
      </div>
      {pcs.length > 0 && <div className="em-pcs">{pcs.map(([id, x]) => <span key={id} className={"em-pc" + (N.pcVivo(ind, id) ? " vivo" : "")}><i/>{x.nombre || "PC"} {N.pcVivo(ind, id) ? "encendido" : "apagado"}</span>)}</div>}
      <div className="em-scroll">
        {err && <div className="em-aviso mal">No se pudo leer la lista: {err}</div>}
        {buscar && (() => {
          const e = ind && Object.values(ind.proyectos || {}).find(x => x && x.nombre === buscar.nombre);
          const eqId = buscar.equipo || (e && e.equipo && e.equipo.id);
          const pc = (ind && ind.pcs && eqId && ind.pcs[eqId]) || null, vivo = !!(ind && eqId && N.pcVivo(ind, eqId));
          const q = ind && buscar.pedido && (ind.piden || {})[buscar.pedido];
          const texto = buscar.error ? buscar.error
            : !ind ? "Buscando «" + buscar.nombre + "»…"
            : eqId && !vivo ? "«" + buscar.nombre + "» lo prepara el PC «" + ((pc && pc.nombre) || "que lo montó") + "», que ahora está apagado. Se abrirá aquí en cuanto se encienda."
            : q && q.estado === "preparando" ? "El PC «" + ((pc && pc.nombre) || "") + "» está preparando «" + buscar.nombre + "»" + (e && e.faltan ? " (bajando de Drive los vídeos que le faltan)" : "") + "… Se abre solo al acabar."
            : "Pidiendo «" + buscar.nombre + "» al PC" + (pc && pc.nombre ? " «" + pc.nombre + "»" : "") + "…";
          return <div className={"em-aviso" + (buscar.error ? " mal" : "")}>
            {texto}
            <div className="em-aviso-bot">
              {e && <button onClick={() => { setBuscar(null); onAbrir(e); }}>{e.faltan ? "Abrir ya (sin " + e.faltan + " vídeos)" : "Abrir"}</button>}
              <button onClick={() => setBuscar(null)}>Cerrar aviso</button>
            </div>
          </div>;
        })()}
        {!ind && !err && <div className="em-vacio">Cargando…</div>}
        {ind && api.subirVideo && <button className="em-nuevo" onClick={() => setCreando(true)}>{I.mas} Nuevo vídeo desde el móvil</button>}
        {creando && <NuevoVideo perfil={perfil} api={api} toast={toast} onCerrar={() => setCreando(false)} onCreado={(id) => { setCreando(false); esperar(id); cargar(); }}/>}
        {lista.length > 6 && <input className="em-buscar" type="search" value={busca} onChange={ev => setBusca(ev.target.value)} placeholder="Buscar un proyecto"/>}
        {nuevos.map(n => <div key={n.id} className="em-aviso">{n.estado === "error" ? "No se pudo preparar «" + n.nombre + "»: " + (n.error || "") : "El PC está preparando «" + n.nombre + "» (" + (n.items || []).length + " clips)…"}</div>)}
        {ind && !lista.length && <div className="em-vacio">
          <b>Aún no hay proyectos</b>
          Aparecen aquí solos cuando se guardan en el RandomEditor del PC o cuando la cola termina de montar un vídeo.
          También puedes elegir clips en Brutos y tocar «Editar en el móvil».
        </div>}
        {lista.filter(e => !busca.trim() || sinAcentos(e.nombre).includes(sinAcentos(busca.trim()))).map(e => {
          const pend = e.movil && e.movil.version > aplicadaV(e);
          const ex = e.exp && e.pedido && e.exp.pedido === e.pedido.id ? e.exp : null;
          const pedidoSinEmpezar = e.pedido && (!e.exp || e.exp.pedido !== e.pedido.id);
          const chips = [];
          if (pedidoSinEmpezar) chips.push(["Exportación pedida", "oro"]);
          if (ex && /preparando|exportando|subiendo/.test(ex.estado)) chips.push(["Exportando " + Math.round((ex.frac || 0) * 100) + " %", "oro"]);
          if (ex && ex.estado === "hecho") chips.push(["Exportado", "verde"]);
          if (ex && ex.estado === "error") chips.push(["Error al exportar", "rojo"]);
          if (pend) chips.push(["Cambios aún sin pasar al PC", ""]);
          else if (e.movil) chips.push(["Editado en el móvil", ""]);
          if (e.faltan) chips.push(["Faltan " + e.faltan + " archivos", "rojo"]);
          if (e.error) chips.push([e.error, "rojo"]);
          const vertical = e.formato !== "horizontal";
          return (
            <button key={e.id} className="em-tarjeta" onClick={() => abrirTarjeta(e)}>
              <div className={"em-mini" + (vertical ? "" : " ancha")} style={minis[e.mini] ? { backgroundImage: "url(" + minis[e.mini] + ")" } : null}/>
              <div className="em-tdatos">
                <div className="em-tnombre">{e.nombre}</div>
                <div className="em-tsub">{durTxt(e.dur)} · {hace(ultimaDe(e))}{e.equipo && e.equipo.nombre ? " · " + e.equipo.nombre : ""}</div>
                {chips.length > 0 && <div className="em-chips">{chips.map(([t, c], k) => <span key={k} className={"em-chip " + c}>{t}</span>)}</div>}
              </div>
            </button>);
        })}
      </div>
    </div>);
}

/* ============================== el editor ============================== */
function Editor({ api, id, entrada0, onVolver, toast }) {
  const [fase, setFase] = useState({ paso: "Abriendo el proyecto", frac: 0 });
  const [listo, setListo] = useState(false);
  const doc = useRef({ version: 0, edV: 0, nombre: entrada0.nombre, subs: null, medios: {}, porId: {} });
  const [ondas, setOndas] = useState({});
  const motor = useRef(null);
  const reloj = useRef(crearReloj()).current;
  const vista = useRef(null);

  // ---- el proyecto y su historial (igual que en el PC)
  const pRef = useRef(null), pasado = useRef([]), futuro = useRef([]), gesto = useRef(null), sucio = useRef(false);
  const [, setVer] = useState(0);
  const repintar = () => setVer(v => v + 1);
  const p = pRef.current;
  const cerrarGesto = () => { const g = gesto.current; if (!g) return; gesto.current = null; if (g !== pRef.current) { pasado.current = [...pasado.current.slice(-100), g]; futuro.current = []; } };
  const poner = (nuevo) => { if (nuevo === pRef.current) return; cerrarGesto(); nuevo = M.quitarVaciadas(pRef.current, nuevo); pasado.current = [...pasado.current.slice(-100), pRef.current]; futuro.current = []; pRef.current = nuevo; sucio.current = true; repintar(); };
  // (22-12) el mismo recorrido que en el PC: aquí faltaba lo de los clips ENLAZADOS («Quitar antes» recortaba el vídeo y no su
  // cámara) y lo de los subtítulos, que siguen a los cortes
  const cambiar = (f) => poner(M.aplicarCambio(pRef.current, f(pRef.current)));
  const deshacer = () => { cerrarGesto(); if (!pasado.current.length) return; futuro.current = [pRef.current, ...futuro.current]; pRef.current = pasado.current.pop(); sucio.current = true; repintar(); };
  const rehacer = () => { cerrarGesto(); if (!futuro.current.length) return; pasado.current = [...pasado.current, pRef.current]; pRef.current = futuro.current.shift(); sucio.current = true; repintar(); };
  const alGesto = (fase, nuevo) => {
    if (fase === "inicio") gesto.current = pRef.current;
    else if (fase === "durante") { pRef.current = gesto.current ? M.aplicarCambio(gesto.current, nuevo) : M.rejilla(M.ordenar(M.rejilla(nuevo))); repintar(); }
    else { const g = gesto.current; gesto.current = null; if (g && g !== pRef.current) { pRef.current = M.quitarVaciadas(g, pRef.current); pasado.current = [...pasado.current.slice(-100), g]; futuro.current = []; sucio.current = true; repintar(); } }
  };

  // ---- abrir: el proyecto de la nube y sus archivos de Drive
  const [aviso, setAviso] = useState("");
  // (M4) recarga = el PC hizo algo pedido desde aquí y mandó el proyecto otra vez: se vuelve a abrir, en el mismo instante
  const [recarga, setRecarga] = useState(null);
  useEffect(() => {
    let vivo = true;
    const re = recarga, t0 = re ? reloj.t : 0;
    if (re) { setListo(false); setFase({ paso: "Trayendo lo nuevo del PC", frac: 0 }); try { motor.current && motor.current.olvidar(); } catch (e) {} }
    (async () => {
      const d = await api.leerProyecto(id);
      if (!d || !d.paquete || !d.paquete.proyecto) throw new Error("El PC aún no ha terminado de mandar este proyecto. Prueba en un momento.");
      const pq = d.paquete, ed = d.edicion;
      const usarEd = !!(ed && ed.proyecto && ed.base === pq.version);
      if (!re && ed && ed.proyecto && ed.base !== pq.version && ed.version > aplicadaV(entrada0))
        setAviso("El PC mandó una versión más nueva de este proyecto. Lo que editaste antes en el móvil se guarda aparte en el PC como «" + pq.nombre + " (móvil)».");
      doc.current = { version: pq.version, edV: (ed && ed.version) || 0, nombre: pq.nombre || entrada0.nombre, subs: pq.subsInfo || null, medios: pq.medios || {}, porId: {}, faltan: pq.faltan || [] };
      const p0 = usarEd ? ed.proyecto : pq.proyecto;
      M.fijarFps(p0.fps || 30);
      const r = await prepararMedios(pq, (x) => vivo && setFase({ paso: "Trayendo los vídeos", frac: x.total ? x.hechos / x.total : 0, mb: x.mb }));
      if (!vivo) return;
      doc.current.porId = r.porId;
      ponerResolutor(r.porId);
      motor.current = crearMotorAudio({ trozo: proveedorAudio(r.audio), sinTempo: true, maxTrozos: 16 });
      setOndas(r.ondas);
      pRef.current = M.alAbrir(p0);
      pasado.current = []; futuro.current = []; sucio.current = false;
      if (r.faltan.length) toast && toast(r.faltan.length + " archivos no se pudieron traer de Drive: " + (r.faltan[0].error || ""));
      setListo(true);
      if (import.meta.env.DEV) window.__editorMovil = { motor: motor.current, p: () => pRef.current, reloj };
      if (re && re.resumen) toast && toast(re.resumen);
      setTimeout(() => { const t = Math.min(t0, M.total(pRef.current)); reloj.poner(t); vista.current && vista.current.sincronizar(t, 0); }, 80);
    })().catch(e => vivo && setFase({ error: e.message || String(e) }));
    return () => { vivo = false; };
  }, [id, recarga]);
  useEffect(() => () => { quitarResolutor(); try { motor.current && motor.current.olvidar(); } catch (e) {} }, []);

  // ---- guardar solo (en la nube; el PC lo aplica a su proyecto)
  const [estG, setEstG] = useState("");
  const guardando = useRef(null);
  /** Guarda lo cambiado (si hay algo). timbre: que el PC se entere al momento (al salir del proyecto). */
  const guardarYa = async (timbre) => {
    if (!pRef.current) return true;
    if (guardando.current) await guardando.current;
    if (!sucio.current) return true;
    const pr = pRef.current, fecha = new Date().toISOString();
    const tam = JSON.stringify(pr).length;
    if (tam > 2800000) { setEstG("error"); toast && toast("El proyecto es demasiado grande para guardarlo desde el móvil"); return false; }
    sucio.current = false; setEstG("guardando");
    const trabajo = (async () => {
      try {
        {
          let v = 0, nuevaVersion = 0;
          await api.cambiarProyecto(id, (d) => {
            nuevaVersion = (d.paquete && d.paquete.version) || 0;
            v = Math.max((d.edicion && d.edicion.version) || 0, doc.current.edV) + 1;
            return { ...d, edicion: { version: v, base: doc.current.version, fecha, proyecto: pr, de: "móvil" } };
          });
          doc.current.edV = v;
          if (nuevaVersion > doc.current.version) setAviso("El PC mandó una versión más nueva de este proyecto mientras editabas: lo de aquí se guardará aparte en el PC como «" + doc.current.nombre + " (móvil)».");
          await api.cambiarEntrada(id, (e) => ({ ...e, movil: { fecha, version: v, base: doc.current.version } }), !!timbre);
        }
        setEstG("guardado");
        return true;
      } catch (e) { sucio.current = true; setEstG("error"); return false; }
    })();
    guardando.current = trabajo;
    const ok = await trabajo;
    guardando.current = null;
    return ok;
  };
  useEffect(() => {
    if (!listo || !sucio.current) return;
    const t = setTimeout(() => guardarYa(false), 2000);
    return () => clearTimeout(t);
  });
  // (si no hubo red, se vuelve a intentar)
  useEffect(() => { if (estG !== "error") return; const t = setTimeout(() => guardarYa(false), 10000); return () => clearTimeout(t); }, [estG]);
  /* 22-12 (reproducido: el gesto de «atrás» del móvil, o cambiar de app, justo después de un corte lo perdía): se guardaba a
     los 2 s de parar y al salir sin tocar «‹» esa espera se cancelaba. Ahora se guarda en el acto al salir y al ocultarse. */
  const guardarRef = useRef(null); guardarRef.current = guardarYa;
  useEffect(() => {
    const oculto = () => { if (document.visibilityState === "hidden") { if (gesto.current) alGesto("fin"); guardarRef.current(true); } };
    document.addEventListener("visibilitychange", oculto); window.addEventListener("pagehide", oculto);
    return () => { document.removeEventListener("visibilitychange", oculto); window.removeEventListener("pagehide", oculto); if (gesto.current) alGesto("fin"); guardarRef.current(true); };
  }, []);
  const volver = async () => { setJugando(0); await guardarYa(true); onVolver(); };
  // (13-12, 4.114.2) «Guardar» a la vista: ya se guardaba solo cada 2 s, pero no se veía y él creyó que no se podía guardar.
  // Al pulsarlo se guarda YA, se avisa al PC al momento (timbre) y se mira cuándo lo ha pasado a su proyecto.
  const [enPC, setEnPC] = useState(() => (entrada0.movil && entrada0.movil.version > 0 && aplicadaV(entrada0) >= entrada0.movil.version) ? ((entrada0.equipo && entrada0.equipo.nombre) || "el PC") : "");
  const mirandoPC = useRef(0);
  const mirarPC = async () => {
    const yo = ++mirandoPC.current;
    for (let n = 0; n < 30 && yo === mirandoPC.current; n++) {
      await new Promise(r => setTimeout(r, n ? 4000 : 1500));
      try {
        const e = (await api.leerIndice()).proyectos[id];
        if (e && aplicadaV(e) >= doc.current.edV) { if (yo === mirandoPC.current) setEnPC((e.equipo && e.equipo.nombre) || "el PC"); return; }
      } catch (er) {}
    }
  };
  useEffect(() => { if (estG === "guardando") setEnPC(""); }, [estG]);
  const guardarAhora = async () => {
    detener();
    sucio.current = true;          // aunque no haya cambios: que el PC lo reciba y lo confirme
    const ok = await guardarYa(true);
    if (!ok) { toast && toast("No se pudo guardar (¿sin conexión?). Se reintenta solo cada 10 s."); return; }
    toast && toast("Guardado. Lo tienes en la nube y el PC lo pasa a su proyecto en unos segundos.");
    mirarPC();
  };

  // ---- reproducir (igual que en el PC: la vara la lleva el sonido)
  const jugandoRef = useRef(0);
  const [jugando, setJugandoE] = useState(0);
  const setJugando = (v) => { jugandoRef.current = v; setJugandoE(v); };
  const fps = (p && p.fps) || 30;
  const ir = (t) => { if (!pRef.current) return; t = Math.max(0, Math.min(M.total(pRef.current), t)); if (!jugandoRef.current) t = M.cuantiza(t, fps); reloj.poner(t); vista.current && vista.current.sincronizar(t, 0); };
  useEffect(() => { if (!listo) return; const t = setTimeout(() => motor.current && motor.current.precargar(pRef.current, reloj.t), 400); return () => clearTimeout(t); }, [p, listo]);
  const pPrograma = useRef(null);
  useEffect(() => {
    if (!jugandoRef.current || !motor.current || !motor.current.disponible) { pPrograma.current = p; return; }
    if (pPrograma.current === p) return; pPrograma.current = p;
    const t = setTimeout(() => motor.current.reprogramar(pRef.current, ondas), 60); return () => clearTimeout(t);
  }, [p]);
  useEffect(() => {
    if (!jugando || !listo) { if (listo && vista.current) vista.current.sincronizar(reloj.t, 0); return; }
    let ant = null, raf;
    if (reloj.t >= M.total(pRef.current) - 0.05) reloj.poner(0);
    const mo = motor.current, conMotor = mo && mo.disponible;
    if (conMotor) { mo.reproducir(pRef.current, reloj.t, 1, ondas); pPrograma.current = pRef.current; }
    const paso = (ahora) => {
      const dt = ant === null ? 0 : Math.max(0, Math.min(0.1, (ahora - ant) / 1000)); ant = ahora;
      let t = conMotor ? (mo.tiempo() ?? reloj.t) : reloj.t + dt;
      const tot = M.total(pRef.current);
      if (t >= tot) { if (conMotor) mo.parar(); setJugando(0); ir(tot); return; }
      const m = vista.current ? vista.current.sincronizar(t, 1) : null;
      if (!conMotor && m != null && Math.abs(m - t) < 0.25 && m >= reloj.t - 0.02) t = m;
      reloj.poner(t);
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    // (4.49.1) si a los 3 s no suena nada, decirlo (antes era mudo y no se sabía por qué)
    const chequeo = conMotor && setTimeout(() => {
      const e = mo.estado ? mo.estado() : null;
      if (!e || !jugandoRef.current) return;
      if (e.contexto && e.contexto !== "running") toast && toast("El móvil no ha dejado arrancar el sonido: pausa y vuelve a tocar Reproducir");
      else if (e.errores) toast && toast("No se pudo cargar el sonido: " + (e.error || "error"));
      else if (!e.listos && !e.cargando) toast && toast("Este proyecto no tiene el sonido en el móvil: pide al PC que lo vuelva a preparar");
    }, 3000);
    return () => { cancelAnimationFrame(raf); clearTimeout(chequeo); if (conMotor) mo.parar(); };
  }, [jugando, listo]);
  const detener = () => {
    if (!jugandoRef.current) return reloj.t;
    const ts = motor.current && motor.current.disponible ? motor.current.parar() : null;
    const t = M.cuantiza(ts != null ? ts : reloj.t, fps);
    setJugando(0); ir(t);
    return t;
  };
  const jugar = () => {
    if (jugandoRef.current) { detener(); return; }
    try { motor.current && motor.current.desbloquear && motor.current.desbloquear(); } catch (e) {}   // (iPhone: el sonido solo arranca con un toque)
    setJugando(1);
  };

  // ---- elegir y operar (sobre lo elegido; sin nada elegido, lo que pisa la vara en la principal)
  const [sel, setSel] = useState(() => new Set());
  const todosC = p ? M.todos(p) : [];
  useEffect(() => { if (!p) return; const ids = new Set(todosC.map(c => c.id)); if ([...sel].some(x => !ids.has(x))) setSel(new Set([...sel].filter(x => ids.has(x)))); }, [p]);
  const pistaDe = (c) => p.pistas.find(x => x.id === c.pista) || {};
  const objetivos = () => {
    const t = reloj.t, bajo = todosC.filter(c => t > c.en + 0.01 && t < fin(c) - 0.01 && !pistaDe(c).bloqueada);
    const e = bajo.filter(c => sel.has(c.id));
    return new Set((e.length ? e : bajo.filter(c => c.pista === "v1")).map(c => c.id));
  };
  const elegidos = todosC.filter(c => sel.has(c.id));
  const conPareja = () => { const s = M.conEnlazados(pRef.current, sel); return todosC.filter(c => s.has(c.id)).sort((a, b) => a.en - b.en); };
  const hayBajo = p ? objetivos().size > 0 : false;
  const op = {
    dividir: () => { detener(); const ids = objetivos(); if (!ids.size) return toast && toast("La vara no está encima de ningún clip"); cambiar(q => M.dividir(q, ids, M.cuantiza(reloj.t, fps))); },
    borrar: () => {
      detener(); if (!sel.size) return toast && toast("Toca primero el clip que quieres borrar");
      const enV1 = new Set(elegidos.filter(c => c.pista === "v1").map(c => c.id)), otros = new Set(elegidos.filter(c => c.pista !== "v1").map(c => c.id));
      cambiar(q => M.eliminar(M.borrarCerrando(q, M.conEnlazados(q, enV1)), otros)); setSel(new Set());
    },
    lado: (izq) => {
      detener(); const ids = objetivos(); if (!ids.size) return toast && toast("La vara no está encima de ningún clip");
      const c0 = todosC.find(c => ids.has(c.id) && c.pista === "v1");
      cambiar(q => M.borrarLado(q, ids, M.cuantiza(reloj.t, fps), izq));
      if (izq && c0 && pRef.current.magnetica) setTimeout(() => ir(c0.en), 0);
    },
    duplicar: () => {
      detener(); if (!sel.size) return toast && toast("Toca primero el clip que quieres duplicar");
      let nuevos = []; cambiar(q => { const [r, n] = M.pegar(q, conPareja(), reloj.t, true); nuevos = n; return r; }); setSel(new Set(nuevos));
    },
    silenciar: () => {
      if (!sel.size) return toast && toast("Toca primero el clip que quieres silenciar");
      const m = elegidos.every(c => c.silencio);
      cambiar(q => ({ ...q, pistas: q.pistas.map(pi => pi.bloqueada ? pi : ({ ...pi, clips: pi.clips.map(c => sel.has(c.id) ? { ...c, silencio: !m } : c) })) }));
    },
    mover: (d) => {
      detener(); const c = elegidos.length === 1 && elegidos[0].pista === "v1" ? elegidos[0] : null;
      if (!c) return toast && toast("Toca un clip de la pista principal para moverlo");
      const v1 = p.pistas.find(x => x.id === "v1"), cs = [...v1.clips].sort((a, b) => a.en - b.en), k = cs.findIndex(x => x.id === c.id), o = cs[k + d];
      if (!o) return;
      // se intercambian de sitio (la principal se vuelve a encadenar; lo que va encima de cada uno se mueve con él)
      cambiar(q => ({ ...q, pistas: q.pistas.map(pi => pi.id !== "v1" ? pi : { ...pi, clips: pi.clips.map(x => x.id === c.id ? { ...x, en: d < 0 ? o.en : o.en + largo(o) - largo(c) } : x.id === o.id ? { ...x, en: d < 0 ? o.en + largo(c) : c.en } : x) }) }));
      setTimeout(() => { const n = M.todos(pRef.current).find(x => x.id === c.id); if (n) ir(n.en); }, 0);
    },
    portada: () => { const t = M.cuantiza(reloj.t, fps); cambiar(q => ({ ...q, portada: t })); toast && toast("Portada en " + tcLargo(t, fps)); },
    // (7-12, M1) lo que faltaba del PC, con su misma lógica
    copiar: (cortar) => {
      if (!sel.size) return toast && toast("Toca primero el clip");
      porta.current = conPareja(); setHayPorta(true);
      if (cortar) { detener(); const enV1 = new Set(elegidos.filter(c => c.pista === "v1").map(c => c.id)), otros = new Set(elegidos.filter(c => c.pista !== "v1").map(c => c.id)); cambiar(q => M.eliminar(M.borrarCerrando(q, M.conEnlazados(q, enV1)), otros)); setSel(new Set()); }
      toast && toast(cortar ? "Cortado: pégalo donde pongas la vara" : "Copiado: pégalo donde pongas la vara");
    },
    pegar: () => {
      if (!porta.current || !porta.current.length) return;
      detener(); let nuevos = []; cambiar(q => { const [r, n] = M.pegar(q, porta.current, M.cuantiza(reloj.t, fps)); nuevos = n; return r; }); setSel(new Set(nuevos));
    },
    extraer: () => {
      const ids = new Set(elegidos.filter(c => pistaDe(c).tipo === "video" && !M.IMAGEN.test(c.ruta || "") && !c.silencio).map(c => c.id));
      if (!ids.size) return toast && toast("Toca un clip de vídeo con sonido");
      cambiar(q => M.extraerAudio(q, ids)); toast && toast("El sonido está ahora en su propia pista");
    },
    saltar: (d) => {
      detener(); const t = reloj.t, ps = M.puntosDeCorte(pRef.current);
      const x = d > 0 ? ps.find(q => q > t + 1e-3) : [...ps].reverse().find(q => q < t - 1e-3);
      ir(x != null ? x : d > 0 ? M.total(pRef.current) : 0);
    },
    elegirBajo: () => {
      const t = reloj.t, bajo = todosC.filter(c => t >= c.en - 1e-6 && t < fin(c) - 1e-6 && !pistaDe(c).bloqueada);
      const c = bajo.find(x => x.pista === "v1") || bajo[0];
      if (!c) return toast && toast("La vara no está encima de ningún clip");
      setSel(new Set([c.id]));
    },
  };

  // ---- cambiar clips con la misma lógica del PC (volumen con ◆, fundidos, velocidad); enGesto: mientras se arrastra una barra
  const porta = useRef(null);
  const [hayPorta, setHayPorta] = useState(false);
  const aplicar = (f, enGesto) => { if (enGesto && gesto.current) alGesto("durante", f(pRef.current)); else cambiar(f); };
  const cambiarClip = (n, enGesto) => { const { pista: _x, ...limpio } = n; aplicar(q => ({ ...q, pistas: q.pistas.map(pi => pi.bloqueada ? pi : ({ ...pi, clips: pi.clips.map(c => c.id === n.id ? limpio : c) })) }), enGesto); };
  const ponerEnElegidos = (campo, v, enGesto) => { const s = sel; aplicar(q => ({ ...q, pistas: q.pistas.map(pi => pi.bloqueada ? pi : ({ ...pi, clips: pi.clips.map(c => s.has(c.id) ? { ...c, [campo]: v } : c) })) }), enGesto); };
  const tRelDe = (c) => Math.max(0, Math.min(largo(c), reloj.t - c.en));
  const ponerVol = (c, v, enGesto) => {
    const kf = (c.kf || {}).vol;
    if (kf && kf.length) {
      const t = +tRelDe(c).toFixed(4), i = kf.findIndex(x => Math.abs(x[0] - t) < 0.02);
      const n = i >= 0 ? kf.map((x, j) => j === i ? [x[0], v, x[2]] : x) : [...kf, [t, v, "lineal"]].sort((a, b) => a[0] - b[0]);
      cambiarClip({ ...c, kf: { ...(c.kf || {}), vol: n } }, enGesto);
    } else cambiarClip({ ...c, vol: v }, enGesto);
  };
  const alternarKfVol = (c) => {
    const kf = (c.kf || {}).vol || [], t = +tRelDe(c).toFixed(4), ya = kf.find(x => Math.abs(x[0] - t) < 0.02);
    const n = ya ? kf.filter(x => x !== ya) : [...kf, [t, M.volEn(c, t), "lineal"]].sort((a, b) => a[0] - b[0]);
    cambiarClip({ ...c, kf: { ...(c.kf || {}), vol: n }, ...(n.length ? {} : { vol: M.volEn(c, t) }) });
  };
  const accionPista = (que, idp) => cambiar(q => ({ ...q, pistas: q.pistas.map(x => x.id === idp ? { ...x, [que]: !x[que] } : x) }));
  const cerrarHuecos = (idp) => { cambiar(q => M.cerrarHuecos(q, [idp])); toast && toast("Huecos cerrados"); };
  const ponerMagnetica = (si) => cambiar(q => ({ ...q, magnetica: si }));
  const ponerMarcadores = (ls) => poner({ ...pRef.current, marcadores: ls });
  const uno = elegidos.length === 1 ? elegidos[0] : null;
  const sonoro = (c) => { const t = pistaDe(c).tipo; return (t === "audio" || t === "video") && c.ruta && !M.IMAGEN.test(c.ruta) && !c.efecto; };

  // ---- (M2) textos, subtítulos y guion, con la lógica del PC (RandomEditor.jsx: meterTexto, cambiarEstilo, cambiarTarjeta…)
  const info = doc.current.subs || null;
  const W = (p && p.ancho) || 1080, H = (p && p.alto) || 1920;
  const esTexto = (c) => c && pistaDe(c).tipo === "texto";
  const esSub = (c) => c && pistaDe(c).tipo === "subtitulos";
  const meterTexto = (cual) => {
    detener();
    const tx = (info && info.textos) || {}, titulo = cual === "titulo";
    const propio = String(cual || "").startsWith("est:") ? (tx.estilos || []).find(x => "est:" + x.id === cual) : null;
    const base = titulo ? (tx.titulo || PRESETS_BASE.titulo) : (tx.normal || PRESETS_BASE.normal);
    const estilo = propio ? { x: W / 2, y: H / 2, ...estiloPara(propio, W, H) } : { ...base, x: W / 2, ...(titulo && H > W ? {} : { y: H / 2 }) };
    const t0 = M.cuantiza(reloj.t, fps), tot = M.total(pRef.current);
    const dur = propio ? M.durTexto(pRef.current, t0, propio.dur > 0.05 ? propio.dur : 3) : titulo && tot - t0 > 1 ? tot - t0 : 3;
    const c = M.nuevoTexto(propio ? (propio.texto || "Texto") : titulo ? "Título del Short" : "Texto", estilo, t0, dur, titulo ? "titulo" : null);
    if (propio && propio.anima) Object.assign(c, animaDe(propio.anima));
    cambiar(q => ({ ...q, pistas: M.colocar(q.pistas, c, null, "texto") }));
    setSel(new Set([c.id])); setHoja("texto"); setEscribiendo(c.id);
  };
  const cambiarEstilo = (patch, enGesto) => {
    const ids = new Set(elegidos.filter(esTexto).map(c => c.id)); if (!ids.size) return;
    aplicar(q => ({ ...q, pistas: q.pistas.map(pi => pi.tipo !== "texto" || pi.bloqueada ? pi : { ...pi, clips: pi.clips.map(c => ids.has(c.id) ? { ...c, estilo: { ...c.estilo, ...patch } } : c) }) }), enGesto);
  };
  // escribir: todo lo que se teclea es un solo paso de deshacer
  const [escribiendo, setEscribiendo] = useState(null);
  const escrito = escribiendo && todosC.find(c => c.id === escribiendo);
  useEffect(() => { if (escribiendo) alGesto("inicio"); }, [escribiendo]);
  const escribir = (v) => {
    const id = escribiendo; if (!id) return;
    alGesto("durante", { ...pRef.current, pistas: pRef.current.pistas.map(pi => pi.tipo === "texto" ? { ...pi, clips: pi.clips.map(c => c.id === id ? { ...c, texto: v, nombre: v.split("\n")[0] || "Texto" } : c) }
      : pi.tipo === "subtitulos" ? { ...pi, clips: pi.clips.map(c => c.id === id ? M.retextoTarjeta(c, v) : c) } : pi) });
  };
  const dejarDeEscribir = () => { alGesto("fin"); setEscribiendo(null); };
  const cambiarPistaSubs = (patch, enGesto) => aplicar(q => ({ ...q, pistas: q.pistas.map(x => x.tipo !== "subtitulos" ? x : { ...x, ...patch(x) }) }), enGesto);
  const posTarjeta = (id, pos, enGesto) => aplicar(q => ({ ...q, pistas: q.pistas.map(pi => pi.tipo !== "subtitulos" ? pi : { ...pi, clips: pi.clips.map(x => { if (x.id !== id) return x; const { pos: _, ...r } = x; return pos ? { ...r, pos } : r; }) }) }), enGesto);
  const colorPalabra = (id, k, col) => cambiar(q => ({ ...q, pistas: q.pistas.map(pi => pi.tipo !== "subtitulos" ? pi : { ...pi, clips: pi.clips.map(x => x.id !== id ? x : { ...x,
    palabras: x.palabras.map((pp, j) => j !== k ? pp : (col ? [pp[0], pp[1], pp[2], col] : [pp[0], pp[1], pp[2]])) }) }) }));
  const quitarSubs = () => { cambiar(q => ({ ...q, pistas: q.pistas.filter(x => x.tipo !== "subtitulos") })); setHoja(null); toast && toast("Subtítulos quitados (deshacer los recupera)"); };
  const posTodas = () => cambiar(q => ({ ...q, pistas: q.pistas.map(pi => pi.tipo !== "subtitulos" ? pi : { ...pi, clips: pi.clips.map(({ pos, ...r }) => r) }) }));
  const guionQuitar = (rangos, aviso) => { detener(); cambiar(q => M.quitarTramos(q, rangos)); toast && toast(aviso + " (deshacer lo recupera)"); };
  const destacar = () => { let n = 0; cambiar(q => { const [r, k] = M.destacarPalabras(q); n = k; return r; }); toast && toast(n < 0 ? "Quitados los colores de las palabras destacadas" : n ? n + " palabras destacadas en amarillo" : "No hay palabras que destacar"); };
  const pistaSubsP = p ? p.pistas.find(x => x.tipo === "subtitulos") : null;
  // ---- (M3) encuadre con gestos, máscara, color, formato, zoom en cortes y atributos (la lógica del PC)
  const visual = (c) => !!(c && pistaDe(c).tipo === "video" && c.ruta && !c.efecto);
  const unoVisual = uno && visual(uno) ? uno : null;
  // el tamaño real del vídeo (para «encajado» y «llenar»): el del reproductor que lo enseña; si no, el del lienzo
  const visorEl = useRef(null);
  const natural = () => {
    const c = unoVisual; if (!c || !visorEl.current) return null;
    const el = [...visorEl.current.querySelectorAll("video, img")].find(x => x.dataset && x.dataset.clip === c.id);
    const w = el && (el.videoWidth || el.naturalWidth), h = el && (el.videoHeight || el.naturalHeight);
    return w && h ? [w, h] : null;
  };
  const ponerFormato = (f) => { const [w, h] = M.LIENZOS[f]; cambiar(q => ({ ...q, formato: f, ancho: w, alto: h })); };
  const zoomCortes = () => { detener(); let n = 0; cambiar(q => { const [r, k] = M.zoomCortes(q); n = k; return r; });
    toast && toast(n < 0 ? "Zoom de los cortes quitado" : n ? "Zoom en " + n + " corte" + (n > 1 ? "s" : "") + " de salto (×1,07, uno sí y otro no). Otra vez: quitarlo" : "No hay cortes de salto (dos trozos seguidos del mismo vídeo)"); };
  const portaAtrib = useRef(null);
  const [marcadosAtrib, setMarcadosAtrib] = useState([]);
  const copiarAtributos = () => {
    const c = elegidos.find(x => claseDe(x)); if (!c) return toast && toast("Toca el clip del que copiar");
    const pa = copiarDe(c); portaAtrib.current = pa;
    setMarcadosAtrib(pa.con.length ? pa.con.filter(x => x !== "velocidad") : []);
    toast && toast("Atributos de «" + pa.de + "» copiados: toca otros clips y «Pegar atributos»");
  };
  const destinosAtrib = (enPista) => { const pa = portaAtrib.current; if (!pa) return 0; const ps = new Set(elegidos.map(c => c.pista));
    return todosC.filter(c => (enPista ? ps.has(c.pista) : sel.has(c.id)) && c.id !== pa.id && claseDe(c) === pa.clase && !pistaDe(c).bloqueada).length; };
  const pegarAtributos = (enPista) => {
    const pa = portaAtrib.current; if (!pa || !marcadosAtrib.length) return;
    const s = sel, ps = new Set(elegidos.map(c => c.pista)); let n = 0;
    cambiar(q => ({ ...q, pistas: q.pistas.map(pi => pi.bloqueada ? pi : ({ ...pi, clips: pi.clips.map(c => {
      if (!(enPista ? ps.has(pi.id) : s.has(c.id)) || c.id === pa.id) return c;
      const x = pegarEn(c, pa, marcadosAtrib); if (!x) return c; n++; return x; }) })) }));
    const que = pa.clase === "sub" ? "subtítulos" : pa.clase === "texto" ? "textos" : "clips";
    toast && toast(n ? "Atributos de «" + pa.de + "» pegados en " + n + " " + (n > 1 ? que : que.slice(0, -1)) : "Elige los " + que + " en los que pegarlo");
    if (n) setHoja(null);
  };
  const hayPegarAtrib = !!(portaAtrib.current && elegidos.some(c => claseDe(c) === portaAtrib.current.clase && c.id !== portaAtrib.current.id));
  // en el vídeo se eligen y arrastran textos y subtítulos; el clip de vídeo elegido enseña su recuadro (o el de su máscara)
  const selVista = useMemo(() => { const s = new Set(elegidos.filter(c => esTexto(c) || esSub(c) || (elegidos.length === 1 && visual(c))).map(c => c.id)); return s.size ? s : VACIO; }, [sel, p]);
  const elegirTexto = React.useCallback((idc) => { detener(); setSel(new Set([idc])); }, []);

  // ---- la barra de abajo en dos niveles (como CapCut): sin nada elegido, la raíz; con un clip, la suya; y las hojas
  const [hoja, setHoja] = useState(null);
  useEffect(() => {
    if (hoja && ["volumen", "velocidad"].includes(hoja) && !sel.size) setHoja(null);
    if (hoja === "mejorar-voz" && !(uno && sonoro(uno))) setHoja(null);
    if (hoja === "texto" && !(uno && esTexto(uno))) setHoja(null);
    if (hoja === "tarjeta" && !(uno && esSub(uno))) setHoja(null);
    if (["encuadre", "color", "mascara", "animacion"].includes(hoja) && !(uno && visual(uno))) setHoja(null);
    if (hoja === "atributos" && !sel.size) setHoja(null);
  }, [sel]);
  const [iman, setIman0] = useState(() => { try { return localStorage.getItem("em_iman") !== "0"; } catch (e) { return true; } });
  const setIman = (v) => { setIman0(v); try { localStorage.setItem("em_iman", v ? "1" : "0"); } catch (e) {} toast && toast(v ? "Imán puesto: al mover y recortar se engancha a los cortes y a la vara" : "Imán quitado"); };
  const [guias, setGuias] = useState(false);
  const [completa, setCompleta] = useState(false);

  const [exportar, setExportar] = useState(false);

  // ---- (M4) lo que solo hace el PC, pedido desde aquí (como la exportación): se guarda, se deja `pide` en la entrada del
  // índice y se espera sin editar (lo de aquí se mezclaría); al terminar, el PC manda el proyecto otra vez y se recarga.
  const [tareaPC, setTareaPC] = useState(() => tareaPendiente(entrada0));
  // (se salió de aquí esperando: al volver a entrar se sigue esperando; el índice de la lista puede ser viejo, se mira otra vez)
  useEffect(() => { api.leerIndice().then(i => { const t = tareaPendiente(i.proyectos[id]); if (t) setTareaPC(x => x || t); }).catch(() => {}); }, [id]);
  const pedirAlPC = async (q, titulo) => {
    detener(); setHoja(null);
    const pid = Date.now().toString(36) + uid().slice(0, 3);
    setTareaPC({ id: pid, titulo, estado: "pendiente", paso: "Guardando lo editado", frac: 0 });
    if (!(await guardarYa(false))) { setTareaPC({ id: pid, titulo, estado: "error", error: "No se pudo guardar lo editado (¿sin conexión?). Prueba otra vez." }); return; }
    try {
      const en = +Math.max(0, reloj.t).toFixed(3);
      await api.cambiarEntrada(id, (e) => ({ ...e, pide: { en, ...q, id: pid, fecha: new Date().toISOString() } }), true);
      setTareaPC(t => t && t.id === pid ? { ...t, paso: "Esperando al PC", pedido: true } : t);
    } catch (e) { setTareaPC({ id: pid, titulo, estado: "error", error: "No se pudo pedir al PC: " + (e.message || e) }); }
  };
  const tareaViva = tareaPC && tareaPC.pedido && !["error", "recargando"].includes(tareaPC.estado) ? tareaPC.id : null;
  useEffect(() => {
    if (!tareaViva) return;
    let vivo = true;
    const yo = (f) => setTareaPC(x => x && x.id === tareaViva ? f(x) : x);
    const mirar = async () => {
      try {
        const i = await api.leerIndice(); if (!vivo) return;
        const e = i.proyectos[id] || {}, t = e.tarea, eq = e.equipo && e.equipo.id;
        if (!t || t.pedido !== tareaViva) { yo(x => ({ ...x, sinPC: !(eq && N.pcVivo(i, eq)) })); return; }
        if (t.estado === "hecho") { yo(x => ({ ...x, estado: "recargando" })); setRecarga({ n: Date.now(), resumen: t.resumen }); return; }
        yo(x => ({ ...x, estado: t.estado === "error" ? "error" : "haciendo", paso: t.paso || x.paso, frac: t.frac, error: t.error, sinPC: false }));
      } catch (er) { /* (sin red: a la próxima) */ }
    };
    mirar();
    const h = setInterval(mirar, 4000);
    return () => { vivo = false; clearInterval(h); };
  }, [tareaViva]);
  useEffect(() => { if (listo && tareaPC && tareaPC.estado === "recargando") setTareaPC(null); }, [listo]);
  /** Cancelar lo pedido, solo si el PC aún no lo ha empezado. */
  const cancelarTarea = async () => {
    const pid = tareaPC && tareaPC.id;
    let empezado = false;
    try {
      await api.cambiarEntrada(id, (e) => {
        if (e.tarea && e.tarea.pedido === pid) { empezado = true; return e; }
        if (e.pide && e.pide.id === pid) { const { pide, ...r } = e; return r; }
        return e;
      }, false);
    } catch (e) { toast && toast("Sin conexión: no se pudo cancelar"); return; }
    if (empezado) { toast && toast("El PC ya lo ha empezado: espera a que termine"); setTareaPC(t => t && { ...t, estado: "haciendo" }); return; }
    setTareaPC(null);
  };
  // la biblioteca del PC (voces, música, efectos): se lee al abrir sus hojas; si no está, se le pide y se mira cada 8 s
  const [cat, setCat] = useState(undefined);
  useEffect(() => {
    if (!["vozia", "biblio", "efectos"].includes(hoja) || cat) return;
    let vivo = true, pedida = false;
    const mirar = async () => {
      try {
        const d = api.leerCatalogo ? await api.leerCatalogo() : null; if (!vivo) return;
        if (d && (d.musica || d.voces)) { setCat(d); return; }
        setCat(null);
        if (!pedida && api.pedirCatalogo) { pedida = true; api.pedirCatalogo().catch(() => {}); }
      } catch (e) { vivo && setCat(null); }
    };
    mirar();
    const h = setInterval(mirar, 8000);
    return () => { vivo = false; clearInterval(h); };
  }, [hoja, !!cat]);
  const quitarAire = () => {
    if (!window.confirm("¿Quitar el aire (los silencios largos) de la pista principal? Lo hace el PC escuchando el audio; se puede deshacer después.")) return;
    pedirAlPC({ que: "aire" }, "Quitando el aire");
  };

  if (fase.error) return (
    <div className="em-centro">
      <div className="em-aviso mal">{fase.error}</div>
      <button className="em-btn" onClick={onVolver}>Volver a la lista</button>
    </div>);
  if (!listo || !p) return (
    <div className="em-centro">
      <div className="em-cargando-nombre">{entrada0.nombre}</div>
      <div className="em-barra"><i style={{ width: Math.round((fase.frac || 0) * 100) + "%" }}/></div>
      <div className="em-cargando-sub">{fase.paso}{fase.mb ? " · " + fase.mb + " MB" : ""}</div>
      <div className="em-cargando-nota">La primera vez se bajan las copias ligeras de Drive; luego ya se abre al momento.</div>
      <button className="em-btn suave" onClick={onVolver}>Cancelar</button>
    </div>);

  const dur = M.total(p);
  const vist = <Vista ref={vista} sinAudio={!!(motor.current && motor.current.disponible)} proyecto={p} guias={guias} proxies={null} reloj={reloj} sel={selVista}
    onElegirTexto={elegirTexto} onGesto={alGesto} cambiarClip={cambiarClip} editarMascara={hoja === "mascara"} subs={doc.current.subs} ondas={ondas} maxPool={4}/>;
  const filasP = filasDe(p);
  const cerrarHoja = () => setHoja(null);
  const todosMudos = elegidos.length && elegidos.every(c => c.silencio);
  // la barra: raíz (nada elegido) o la del clip elegido (con «‹» para volver)
  const barra = hoja === "volumen" ? <HojaVolumen elegidos={elegidos.filter(sonoro)} uno={uno && sonoro(uno) ? uno : null} tRel={tRelDe} ponerVol={ponerVol} alternarKfVol={alternarKfVol} ponerEnElegidos={ponerEnElegidos} alGesto={alGesto} onCerrar={cerrarHoja}/>
    : hoja === "velocidad" ? <HojaVelocidad uno={uno && sonoro(uno) || (uno && pistaDe(uno).tipo === "video") ? uno : null} cambiarClip={cambiarClip} alGesto={alGesto} onCerrar={cerrarHoja}/>
    : hoja === "pistas" ? <HojaPistas p={p} filas={filasP} accionPista={accionPista} cerrarHuecos={cerrarHuecos} ponerMagnetica={ponerMagnetica} onCerrar={cerrarHoja}/>
    : hoja === "meter-texto" ? <HojaMeterTexto info={info} onMeter={meterTexto} onCerrar={cerrarHoja}/>
    : hoja === "texto" && uno && esTexto(uno) ? <HojaEstiloTexto c={uno} reloj={reloj} cambiarClip={cambiarClip} ir={(t) => { detener(); ir(t); }} info={info} W={W} H={H} cambiarEstilo={cambiarEstilo} alGesto={alGesto} onEscribir={() => setEscribiendo(uno.id)} onCerrar={cerrarHoja}/>
    : hoja === "subtitulos" ? <HojaSubtitulos info={info} pista={pistaSubsP} cambiarPistaSubs={cambiarPistaSubs} alGesto={alGesto} onPosTodas={posTodas} onQuitar={quitarSubs} onCerrar={cerrarHoja}
        generar={<GenerarSubs info={info} hay={!!pistaSubsP} plantillaActual={pistaSubsP && pistaSubsP.plantilla} onGenerar={(q) => pedirAlPC(q, "Generando los subtítulos")}/>}/>
    : hoja === "tarjeta" && uno && esSub(uno) ? <HojaTarjeta c={uno} base={(plantillaDe(info, pistaSubsP) || {}).estilo} alGesto={alGesto} onPos={(pos, g) => posTarjeta(uno.id, pos, g)}
        onColor={(k, col) => colorPalabra(uno.id, k, col)} onEscribir={() => setEscribiendo(uno.id)} onCerrar={cerrarHoja}/>
    : hoja === "guion" ? <HojaGuion p={p} reloj={reloj} ir={(t) => { detener(); ir(t); }} onQuitar={guionQuitar} onDestacar={destacar} onCerrar={cerrarHoja}/>
    : hoja === "encuadre" && unoVisual ? <HojaEncuadre c={unoVisual} reloj={reloj} W={W} H={H} natural={natural} cambiarClip={cambiarClip} alGesto={alGesto} ir={(t) => { detener(); ir(t); }} onCerrar={cerrarHoja}
        cara={unoVisual.ruta && !M.IMAGEN.test(unoVisual.ruta) && !unoVisual.efecto ? <SeguirCaraMovil c={unoVisual} onPedir={pedirAlPC}/> : null}/>
    : hoja === "color" && unoVisual ? <HojaColor c={unoVisual} cambiarClip={cambiarClip} alGesto={alGesto} onCerrar={cerrarHoja}/>
    : hoja === "mascara" && unoVisual ? <HojaMascara c={unoVisual} W={W} H={H} predef={info && info.textos && info.textos.mascaras} cambiarClip={cambiarClip} alGesto={alGesto} onCerrar={cerrarHoja}/>
    : hoja === "animacion" && unoVisual ? <HojaAnimacion c={unoVisual} cambiarClip={cambiarClip} alGesto={alGesto} onCerrar={cerrarHoja}
        onVer={(cual, d) => { detener(); ir(cual === "entrada" ? unoVisual.en : Math.max(unoVisual.en, fin(unoVisual) - d - 0.3)); setTimeout(jugar, 60); setTimeout(() => detener(), (d + 0.6) * 1000 + 60); }}/>
    : hoja === "formato" ? <HojaFormato p={p} ponerFormato={ponerFormato} onCerrar={cerrarHoja}/>
    : hoja === "atributos" && portaAtrib.current ? <HojaAtributos pa={portaAtrib.current} marcados={marcadosAtrib} setMarcados={setMarcadosAtrib} nElegidos={destinosAtrib(false)} nPista={destinosAtrib(true)}
        onPegar={pegarAtributos} onOlvidar={() => { portaAtrib.current = null; setHoja(null); }} onCerrar={cerrarHoja}/>
    : hoja === "vozia" ? <HojaVozIA cat={cat} onPedir={pedirAlPC} onCerrar={cerrarHoja}/>
    : hoja === "biblio" || hoja === "efectos" ? <HojaBiblioteca key={hoja} cat={cat} inicial={hoja === "efectos" ? "vfx" : "musica"} onPedir={pedirAlPC} onCerrar={cerrarHoja}/>
    : hoja === "mejorar-voz" && uno && sonoro(uno) ? <HojaMejorarVoz key={uno.id} c={uno} onPedir={pedirAlPC} onQuitar={() => { cambiarClip({ ...uno, voz: null }); toast && toast("Vuelve a sonar el original"); }} onCerrar={cerrarHoja}/>
    : hoja === "marcadores" ? <HojaMarcadores p={p} t={reloj.t} fps={fps} ir={(t) => { detener(); ir(t); }} ponerMarcadores={ponerMarcadores} onCerrar={cerrarHoja}/>
    : sel.size ? (
      <div className="em-herr">
        <button className="em-hb em-volver" onClick={() => setSel(new Set())} aria-label="Volver a la barra">{FLECHA_IZQ}<span>{elegidos.length > 1 ? elegidos.length + " clips" : "Clip"}</span></button>
        {uno && esTexto(uno) && <Boton icono={I.texto} texto="Escribir" onClick={() => setEscribiendo(uno.id)}/>}
        {uno && esTexto(uno) && <Boton icono={I.ajustes} texto="Estilo" onClick={() => setHoja("texto")}/>}
        {uno && esSub(uno) && <Boton icono={I.texto} texto="Corregir" onClick={() => setEscribiendo(uno.id)}/>}
        {uno && esSub(uno) && <Boton icono={I.subs} texto="Palabras y sitio" onClick={() => setHoja("tarjeta")}/>}
        {/* (22-12) lo de cada día, primero y sin deslizar (como en CapCut): dividir, recortar y borrar. Antes «Dividir» era el 6.º y «Borrar» el 10.º */}
        <Boton icono={I.dividir} texto="Dividir" onClick={op.dividir} apagado={!hayBajo}/>
        {!(uno && (esTexto(uno) || esSub(uno))) && <Boton icono={I.izq} texto="Quitar antes" onClick={() => op.lado(true)} apagado={!hayBajo}/>}
        {!(uno && (esTexto(uno) || esSub(uno))) && <Boton icono={I.der} texto="Quitar después" onClick={() => op.lado(false)} apagado={!hayBajo}/>}
        <Boton icono={I.borrar} texto="Borrar" onClick={op.borrar}/>
        {elegidos.some(sonoro) && <Boton icono={I.sonido} texto="Volumen" onClick={() => setHoja("volumen")}/>}
        {uno && (sonoro(uno) || pistaDe(uno).tipo === "video") && !M.IMAGEN.test(uno.ruta || "") && <Boton icono={I.adelante} texto="Velocidad" onClick={() => setHoja("velocidad")}/>}
        {unoVisual && <Boton icono={ICONOS3.encuadre} texto="Encuadre" onClick={() => setHoja("encuadre")}/>}
        {unoVisual && <Boton icono={ANIMACION} texto="Animación" onClick={() => setHoja("animacion")} on={!!unoVisual.anim}/>}
        {unoVisual && <Boton icono={ICONOS3.color} texto="Color" onClick={() => setHoja("color")}/>}
        {unoVisual && <Boton icono={I.mascara} texto="Máscara" onClick={() => setHoja("mascara")}/>}
        {uno && sonoro(uno) && <Boton icono={I.voz} texto="Mejorar voz" onClick={() => setHoja("mejorar-voz")} on={!!(uno.voz && uno.voz.ruta)}/>}
        {uno && (esTexto(uno) || esSub(uno)) && <Boton icono={I.izq} texto="Quitar antes" onClick={() => op.lado(true)} apagado={!hayBajo}/>}
        {uno && (esTexto(uno) || esSub(uno)) && <Boton icono={I.der} texto="Quitar después" onClick={() => op.lado(false)} apagado={!hayBajo}/>}
        <Boton icono={I.duplicar} texto="Duplicar" onClick={op.duplicar}/>
        <Boton icono={I.copiar} texto="Copiar" onClick={() => op.copiar(false)}/>
        <Boton icono={I.cuchilla} texto="Cortar" onClick={() => op.copiar(true)}/>
        {hayPorta && <Boton icono={I.pegar} texto="Pegar en la vara" onClick={op.pegar}/>}
        {uno && claseDe(uno) && <Boton icono={I.copiar} texto="Copiar atributos" onClick={copiarAtributos}/>}
        {hayPegarAtrib && <Boton icono={ICONOS3.pegarAtrib} texto="Pegar atributos" onClick={() => setHoja("atributos")}/>}
        {elegidos.some(c => c.enlace) && <Boton icono={CADENA_ROTA} texto="Desenlazar" onClick={() => { let n = 0; cambiar(q => { const [r, k] = M.desenlazar(q, sel); n = k; return r; }); toast && toast(n ? "Desenlazados: ahora cada uno va por su cuenta" : "No estaba enlazado"); }}/>}
        {elegidos.length > 1 && <Boton icono={CADENA} texto="Enlazar" onClick={() => { let n = 0; cambiar(q => { const [r, k] = M.enlazarElegidos(q, sel); n = k; return r; }); toast && toast(n ? "Enlazados: se cortan, se mueven y se borran juntos" : "No hay nada que enlazar"); }}/>}
        {elegidos.some(c => pistaDe(c).tipo === "video" && sonoro(c) && !c.silencio) && <Boton icono={I.extraer} texto="Extraer sonido" onClick={op.extraer}/>}
        {elegidos.some(sonoro) && <Boton icono={todosMudos ? I.sonido : I.mudo} texto={todosMudos ? "Con sonido" : "Silenciar"} onClick={op.silenciar}/>}
      </div>
    ) : (
      <div className="em-herr">
        <Boton icono={I.seleccion} texto="Editar" onClick={op.elegirBajo} apagado={!todosC.some(c => reloj.t >= c.en - 1e-6 && reloj.t < fin(c) - 1e-6 && !pistaDe(c).bloqueada)}/>
        <Boton icono={I.dividir} texto="Dividir" onClick={op.dividir} apagado={!hayBajo}/>
        <Boton icono={I.izq} texto="Quitar antes" onClick={() => op.lado(true)} apagado={!hayBajo}/>
        <Boton icono={I.der} texto="Quitar después" onClick={() => op.lado(false)} apagado={!hayBajo}/>
        {hayPorta && <Boton icono={I.pegar} texto="Pegar en la vara" onClick={op.pegar}/>}
        <Boton icono={I.texto} texto="Texto" onClick={() => { detener(); setHoja("meter-texto"); }}/>
        <Boton icono={I.subs} texto="Subtítulos" onClick={() => setHoja("subtitulos")}/>
        <Boton icono={I.oir} texto="Música y sonidos" onClick={() => { detener(); setHoja("biblio"); }}/>
        <Boton icono={I.efecto} texto="Efectos" onClick={() => { detener(); setHoja("efectos"); }}/>
        <Boton icono={I.voz} texto="Voz IA" onClick={() => { detener(); setHoja("vozia"); }}/>
        <Boton icono={I.aire} texto="Quitar el aire" onClick={quitarAire}/>
        <Boton icono={I.archivo} texto="Guion" onClick={() => setHoja("guion")}/>
        <Boton icono={ICONOS3.formato} texto={"Formato " + (H > W ? "9:16" : "16:9")} onClick={() => setHoja("formato")}/>
        <Boton icono={ICONOS3.zoom} texto="Zoom en cortes" onClick={zoomCortes}/>
        <Boton icono={I.pista} texto="Pistas" onClick={() => setHoja("pistas")}/>
        <Boton icono={I.marcador} texto="Marcadores" onClick={() => setHoja("marcadores")}/>
        <Boton icono={I.iman} texto={iman ? "Imán: sí" : "Imán: no"} onClick={() => setIman(!iman)} on={iman}/>
        <Boton icono={I.guias} texto="Guías Shorts" onClick={() => setGuias(g => !g)} on={guias}/>
        <Boton icono={I.portada} texto="Portada aquí" onClick={op.portada}/>
      </div>);
  return (
    <div className="em-editor">
      <div className="em-cab">
        <button className="em-ico" onClick={volver} aria-label="Volver">{FLECHA_IZQ}</button>
        <div className="em-titulo pequeno">{doc.current.nombre.replace(/^[^-]{2,24} - /, "")}<span>{estG === "guardando" ? "Guardando…" : estG === "error" ? "Sin conexión"
          : enPC ? "Guardado en el PC" : estG === "guardado" ? "Guardado" : "Se guarda solo"}</span></div>
        <button className="em-guardar" onClick={guardarAhora} disabled={estG === "guardando"}>{estG === "guardando" ? "…" : "Guardar"}</button>
        <button className="em-exportar" onClick={() => { detener(); setExportar(true); }}>Exportar</button>
      </div>
      {aviso && <div className="em-aviso" onClick={() => setAviso("")}>{aviso}</div>}
      <div ref={visorEl} className={"em-visor" + (completa ? " completa" : "")} onClick={jugar}>{vist}
        {unoVisual && !completa && <CapaGestos c={unoVisual} modo={hoja === "mascara" ? "mascara" : "clip"} W={W} H={H} reloj={reloj} natural={natural}
          cambiarClip={cambiarClip} alGesto={alGesto} onEmpezar={detener}/>}
        {completa && <button className="em-salir-completa" onClick={(e) => { e.stopPropagation(); setCompleta(false); }} aria-label="Salir de pantalla completa">{I.cerrar}</button>}</div>
      <div className="em-transporte">
        {/* (22-12) deshacer y rehacer, junto al vídeo (como en CapCut): arriba no dejaban sitio ni para el nombre */}
        <span className="em-tiempos"><Tiempo reloj={reloj} fps={fps}/><span className="em-total">/ {tcLargo(dur, fps).replace(/^00:/, "")}</span></span>
        <button className="em-ico" onClick={() => op.saltar(-1)} aria-label="Corte anterior">{I.atras}</button>
        <button className="em-play" onClick={jugar} aria-label={jugando ? "Pausa" : "Reproducir"}>{jugando ? I.pausa : I.play}</button>
        <button className="em-ico" onClick={() => op.saltar(1)} aria-label="Corte siguiente">{I.adelante}</button>
        <span className="em-hueco"/>
        <button className="em-ico" onClick={deshacer} disabled={!pasado.current.length} aria-label="Deshacer">{I.deshacer}</button>
        <button className="em-ico" onClick={rehacer} disabled={!futuro.current.length} aria-label="Rehacer">{I.rehacer}</button>
        <button className="em-ico" onClick={() => setCompleta(true)} aria-label="Pantalla completa">{I.completa}</button>
      </div>
      <Linea p={p} filas={filasP} reloj={reloj} sel={sel} setSel={setSel} ir={ir} detener={detener} jugandoRef={jugandoRef} porId={doc.current.porId} medios={doc.current.medios}
        ondas={ondas} alGesto={alGesto} fps={fps} iman={iman} toast={toast} baja={!!hoja && hoja !== "marcadores"}
        verEn={(t) => { if (vista.current) vista.current.sincronizar(t, 0); }}/>
      {barra}
      {escrito && <Teclado titulo={esSub(escrito) ? "Corregir el subtítulo" : "Texto"} valor={escrito.texto || ""} onCambio={escribir} onListo={dejarDeEscribir}
        varias={!esSub(escrito)} nota={esSub(escrito) ? "Con las mismas palabras, cada una conserva su momento." : "Entre *asteriscos*, en el color de acento (si lo tiene)."}/>}
      {exportar && <HojaExportar api={api} id={id} nombre={doc.current.nombre} guardarYa={guardarYa} onCerrar={() => setExportar(false)} toast={toast}/>}
      {tareaPC && <EsperaPC t={tareaPC} onCancelar={cancelarTarea} onCerrar={() => setTareaPC(null)} onLista={onVolver}/>}
    </div>);
}

function Boton({ icono, texto, onClick, apagado, on }) {
  return <button className={"em-hb" + (apagado ? " apagado" : "") + (on ? " on" : "")} onClick={onClick}>{icono}<span>{texto}</span></button>;
}
/** Las filas de la línea de tiempo (como en CapCut: textos arriba, la principal en medio, el sonido abajo). */
const filasDe = (p) => !p ? [] : [
  ...p.pistas.filter(pi => pi.tipo === "texto" || pi.tipo === "subtitulos"),
  ...p.pistas.filter(pi => pi.tipo === "video" && pi.id !== "v1"),
  ...p.pistas.filter(pi => pi.id === "v1"),
  ...p.pistas.filter(pi => pi.tipo === "audio"),
].filter(pi => pi.clips.length || pi.id === "v1");
function Tiempo({ reloj, fps }) {
  const el = useRef(null), txt = (t) => tcLargo(t, fps).replace(/^00:/, "");          // (sin las horas: en el móvil no caben)
  useEffect(() => reloj.oir(t => { if (el.current) el.current.textContent = txt(t); }), [reloj, fps]);
  return <span ref={el} className="em-tiempo">{txt(reloj.t)}</span>;
}

/* ============================== la línea de tiempo táctil ============================== */
const ALTO = { texto: 32, subtitulos: 32, video: 36, v1: 56, audio: 32 };   // (22-12: 24 px no se acertaban con el pulgar)
const COLOR = { texto: "#6d4fc2", subtitulos: "#3d6fb8", video: "#2a2a31", v1: "#2a2a31", audio: "#1f4d3a" };
const PASOS = [0.25, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600];

function Linea({ p, filas, reloj, sel, setSel, ir, detener, jugandoRef, porId, medios, ondas, alGesto, fps, iman, toast, baja, verEn }) {
  const caja = useRef(null);
  const [W, setW] = useState(360);
  useLayoutEffect(() => { const el = caja.current; if (!el) return; const ro = new ResizeObserver(() => setW(el.clientWidth || 360)); ro.observe(el); setW(el.clientWidth || 360); return () => ro.disconnect(); }, []);
  const dur = Math.max(0.1, M.total(p));
  const minK = Math.max(1, (W * 0.85) / dur), maxK = 400;
  const [kUser, setK] = useState(null);
  const k = Math.max(minK, Math.min(maxK, kUser || Math.max(minK, Math.min(120, W / 10))));
  const kRef = useRef(k); kRef.current = k;
  const pad = W / 2;
  // lo que se ve (para pintar solo eso: fotogramas y ondas)
  const [vis, setVis] = useState([0, 2000]);
  const ponerVis = () => { const el = caja.current; if (!el) return; const a = Math.floor((el.scrollLeft - 200) / 150) * 150, b = a + W + 550; setVis(v => v[0] === a && v[1] === b ? v : [a, b]); };

  // la vara sigue al reloj (al reproducir) y el arrastre mueve la vara
  const prog = useRef(-1), tocando = useRef(false), quieto = useRef(null);
  const colocar = (t) => { const el = caja.current; if (!el) return; const x = Math.round(t * kRef.current); if (Math.abs(el.scrollLeft - x) >= 1) { prog.current = x; el.scrollLeft = x; } };
  useEffect(() => reloj.oir(t => { if (!tocando.current) colocar(t); }), [reloj]);
  useLayoutEffect(() => { colocar(reloj.t); ponerVis(); }, [k, W]);
  const alScroll = () => {
    const el = caja.current; if (!el) return;
    ponerVis();
    clearTimeout(quieto.current); quieto.current = setTimeout(() => { tocando.current = false; }, 160);
    if (!tocando.current && Math.abs(el.scrollLeft - prog.current) < 1.5) return;   // (lo movió la reproducción)
    if (jugandoRef.current) detener();
    ir(Math.min(dur, Math.max(0, el.scrollLeft / kRef.current)));
  };
  // pellizcar para acercar o alejar (con la vara quieta en su instante)
  useEffect(() => {
    const el = caja.current; if (!el) return;
    let pin = null;
    const dist = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    let lp = null;   // (M1) mantener pulsado un clip ≈0,35 s lo levanta; luego se arrastra a otro sitio u otra pista
    // (los movimientos se escuchan en el propio clip tocado: al pasar a otra pista React lo vuelve a crear y el
    //  toque sigue llegando al de antes, ya fuera de la página, sin subir a la línea)
    const soltarLp = () => {
      if (!lp) return; const l = lp; lp = null; clearTimeout(l.timer);
      l.tgt.removeEventListener("touchmove", movLp); l.tgt.removeEventListener("touchend", finLp); l.tgt.removeEventListener("touchcancel", finLp);
      if (l.alzado) { yo.current.alGesto("fin"); yo.current.setArr(null); tragar.current = Date.now(); }
    };
    const ini = (e) => {
      tocando.current = true; if (jugandoRef.current) detener();
      if (e.touches.length === 2) { soltarLp(); pin = { d: dist(e), k: kRef.current }; return; }
      const cl = e.target.closest && e.target.closest("[data-clip]");
      if (!cl || e.touches.length !== 1) return;
      const t0 = e.touches[0], id = cl.getAttribute("data-clip");
      soltarLp();
      const tgt = e.target;
      tgt.addEventListener("touchmove", movLp, { passive: false }); tgt.addEventListener("touchend", finLp); tgt.addEventListener("touchcancel", finLp);
      lp = { id, tgt, x0: t0.clientX, y0: t0.clientY, sl0: el.scrollLeft, alzado: false, timer: setTimeout(() => {
        if (!lp) return;
        const r = yo.current, pi = r.p.pistas.find(x => x.clips.some(c => c.id === id));
        if (!pi || pi.bloqueada) { soltarLp(); return; }
        lp.alzado = true; lp.p0 = r.p; lp.ultimo = null;
        try { navigator.vibrate && navigator.vibrate(12); } catch (x) {}
        r.alGesto("inicio"); r.setArr(id); r.setSel(new Set([id]));
      }, 350) };
    };
    const mov = (e) => { if (pin && e.touches.length === 2) { e.preventDefault(); const nk = Math.max(minKRef.current, Math.min(maxK, pin.k * dist(e) / pin.d)); setK(nk); } };
    const finLp = (e) => { if (!e.touches.length) soltarLp(); };
    function movLp(e) {
      if (!lp || e.touches.length !== 1) return;
      const t0 = e.touches[0];
      if (!lp.alzado) { if (Math.hypot(t0.clientX - lp.x0, t0.clientY - lp.y0) > 8) soltarLp(); return; }
      e.preventDefault();
      // cerca de los bordes, la línea corre sola para llegar más lejos
      const rc = el.getBoundingClientRect();
      if (t0.clientX < rc.left + 36) el.scrollLeft -= 10; else if (t0.clientX > rc.right - 36) el.scrollLeft += 10;
      const r = yo.current, dt = (t0.clientX - lp.x0 + el.scrollLeft - lp.sl0) / kRef.current;
      const yy = t0.clientY - rc.top + el.scrollTop, fila = r.posFila.find(f => yy >= f.y - 3 && yy <= f.y + f.h + 3);
      const n = r.moverClip(lp.p0, lp.id, dt, fila && fila.pi.id);
      if (n) { lp.ultimo = n; r.alGesto("durante", n); }
    }
    const fin_ = (e) => { if (e.touches.length < 2) pin = null; clearTimeout(quieto.current); quieto.current = setTimeout(() => { tocando.current = false; }, 400); };
    el.addEventListener("touchstart", ini, { passive: true });
    el.addEventListener("touchmove", mov, { passive: false });
    el.addEventListener("touchend", fin_, { passive: true });
    el.addEventListener("touchcancel", fin_, { passive: true });
    return () => { soltarLp(); el.removeEventListener("touchstart", ini); el.removeEventListener("touchmove", mov); el.removeEventListener("touchend", fin_); el.removeEventListener("touchcancel", fin_); };
  }, []);
  const minKRef = useRef(minK); minKRef.current = minK;
  const [arr, setArr] = useState(null);           // el clip levantado
  const tragar = useRef(0);                         // (el toque que suelta el clip no lo vuelve a elegir/quitar)

  const altoDe = (pi) => pi.id === "v1" ? ALTO.v1 : ALTO[pi.tipo] || 30;
  // (M1) el imán: engancha a la vara, a los marcadores y a los bordes de los demás clips (a menos de 12 px)
  const encaje = (t, ignorar) => {
    if (!iman) return t;
    const u = 12 / kRef.current;
    const ps = [reloj.t, ...(p.marcadores || []).map(M.mt), ...p.pistas.flatMap(pi => pi.clips.filter(c => c.id !== ignorar).flatMap(c => [c.en, fin(c)]))];
    let mejor = t, d = u;
    for (const q of ps) if (Math.abs(q - t) < d) { d = Math.abs(q - t); mejor = q; }
    return mejor;
  };

  const tipoDe = (pi) => pi.tipo === "subtitulos" || pi.tipo === "texto" ? pi.tipo : pi.tipo === "audio" ? "audio" : "video";
  const moverClip = (p0, idc, dt, idDestino) => {
    const pi = p0.pistas.find(x => x.clips.some(y => y.id === idc)); if (!pi) return null;
    const c = pi.clips.find(y => y.id === idc), len = largo(c);
    let dest = idDestino ? p0.pistas.find(x => x.id === idDestino) : pi;
    if (!dest || dest.bloqueada || tipoDe(dest) !== tipoDe(pi)) dest = pi;
    let en;
    if (dest.id === "v1" && p0.magnetica) {
      // la principal se reordena sola: pasa al otro lado de un clip cuando su centro cruza el centro de ese clip (como CapCut)
      const otros = dest.clips.filter(x => x.id !== idc).sort((x, y) => x.en - y.en), centro = c.en + dt + len / 2;
      const i = otros.filter(o => o.en + largo(o) / 2 < centro).length;
      en = i === 0 ? -1 : otros[i - 1].en + 1e-4;
    }
    else {
      const raw = Math.max(0, c.en + dt), a = encaje(raw, idc), b = encaje(raw + len, idc) - len;
      const da = Math.abs(a - raw), db = Math.abs(b - raw);
      en = Math.max(0, db > 1e-9 && (da < 1e-9 || db < da) ? b : a);
      en = M.cuantiza(en, fps);
      if (M.solapa(dest, en, len, idc)) return null;
    }
    const nc = { ...c, en };
    if (dest === pi) return { ...p0, pistas: p0.pistas.map(x => x !== pi ? x : { ...x, clips: x.clips.map(y => y.id === idc ? nc : y) }) };
    return { ...p0, pistas: p0.pistas.map(x => x === pi ? { ...x, clips: x.clips.filter(y => y.id !== idc) } : x === dest ? { ...x, clips: [...x.clips, nc] } : x) };
  };

  // recortar arrastrando las asas del clip elegido
  const maxHasta = (c) => { const m = medios[idDe(c.ruta)]; if (m && m.dur) return Math.min(m.dur, c.dur_src && c.dur_src < 1e8 ? c.dur_src : 1e9); return c.dur_src && c.dur_src < 1e8 ? c.dur_src : 1e9; };
  const recortar = (p0, idc, lado, dt) => {
    const pi = p0.pistas.find(x => x.clips.some(y => y.id === idc)); if (!pi) return p0;
    const c = pi.clips.find(y => y.id === idc), v = vel(c), min = 2 / fps, magnet = pi.id === "v1" && p0.magnetica;
    const otros = pi.clips.filter(x => x.id !== idc);
    const sig = otros.filter(x => x.en >= fin(c) - 1e-6).sort((a, b) => a.en - b.en)[0];
    const ant = otros.filter(x => fin(x) <= c.en + 1e-6).sort((a, b) => fin(b) - fin(a))[0];
    let n;
    if (lado === "der") {
      let len = Math.max(min, largo(c) + dt);
      if (!magnet && sig) len = Math.min(len, sig.en - c.en);
      n = { ...c, hasta: Math.min(c.desde + len * v, maxHasta(c)) };
    } else {
      let desde = Math.max(0, Math.min(c.desde + dt * v, c.hasta - min * v));
      let en = magnet ? c.en : c.en + (desde - c.desde) / v;
      if (!magnet && ant && en < fin(ant)) { en = fin(ant); desde = c.desde + (en - c.en) * v; }
      if (!magnet && en < 0) { en = 0; desde = c.desde - c.en * v; }
      const d = (desde - c.desde) / v;
      n = { ...c, desde, en, kf: d > 0 ? M.kfTramo(c, d, 1e9) : c.kf && Object.fromEntries(Object.entries(c.kf).map(([pr, l]) => [pr, (l || []).map(x => [+(x[0] - d).toFixed(4), x[1], x[2]])])) };
    }
    return { ...p0, pistas: p0.pistas.map(x => x !== pi ? x : { ...x, clips: x.clips.map(y => y.id === idc ? n : y) }) };
  };
  const asa = (e, c, lado) => {
    e.stopPropagation(); e.preventDefault();
    if (jugandoRef.current) detener();
    const x0 = e.clientX, p0 = p, dedo = e.pointerId;
    /* 22-12 (reproducido): al recortar un clip que tiene algo encima, lo de encima cambia de fila, la línea se repinta y el asa que se
       estaba tocando se vuelve a crear: el «soltar» no llegaba nunca. El recorte se veía, pero ni se guardaba ni se podía deshacer.
       Ahora se escucha en la ventana, que no se repinta. */
    alGesto("inicio");
    const borde = lado === "der" ? fin(c) : c.en;
    // (22-12, como en CapCut) mientras se recorta, el visor enseña el fotograma por el que se va a cortar; al soltar, vuelve a la vara
    let raf = 0;
    const mover = (ev) => { if (ev.pointerId !== dedo) return; const dt = (ev.clientX - x0) / kRef.current; alGesto("durante", recortar(p0, c.id, lado, encaje(borde + dt, c.id) - borde));
      cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const n = M.todos(yo.current.p).find(x => x.id === c.id); if (n && verEn) verEn(lado === "der" ? Math.max(n.en, fin(n) - 1 / fps) : n.en); }); };
    const soltar = (ev) => { if (ev.pointerId !== dedo) return; cancelAnimationFrame(raf); setTimeout(() => verEn && verEn(reloj.t), 30); for (const q of ["pointerup", "pointercancel"]) window.removeEventListener(q, soltar, true); window.removeEventListener("pointermove", mover, true); alGesto("fin"); };
    window.addEventListener("pointermove", mover, true); for (const q of ["pointerup", "pointercancel"]) window.addEventListener(q, soltar, true);
  };

  // la regla (marcas con la separación justa para el zoom)
  const paso = PASOS.find(s => s * k >= 64) || 600;
  const marcas = [];
  for (let t = Math.max(0, Math.floor((vis[0] - pad) / k / paso) * paso); t <= Math.min(dur + paso, (vis[1] - pad) / k); t += paso) marcas.push(t);
  const etiqueta = (t) => paso < 1 ? t.toFixed(2).replace(/0$/, "") + " s" : t >= 60 ? Math.floor(t / 60) + ":" + String(Math.round(t % 60)).padStart(2, "0") : Math.round(t) + " s";

  const ancho = dur * k + W;
  let y = 24;
  const posFila = filas.map(pi => { const h = altoDe(pi), r = { pi, y, h }; y += h + 5; return r; });
  const yo = useRef(null);
  yo.current = { p, posFila, moverClip, alGesto, setArr, setSel };
  return (
    <div className={"em-linea" + (baja ? " baja" : "")}>
      <div ref={caja} className="em-lcaja" onScroll={alScroll} onClick={() => { if (Date.now() - tragar.current < 400) return; setSel(new Set()); }} onContextMenu={e => e.preventDefault()}>
        <div style={{ position: "relative", width: ancho, height: y + 6 }}>
          <div className="em-regla" style={{ width: ancho }}>
            {marcas.map(t => <span key={t} style={{ left: pad + t * k }}>{etiqueta(t)}</span>)}
            {(p.marcadores || []).map((m, i) => <button key={"m" + i} className="em-marca" style={{ left: pad + M.mt(m) * k, color: (m && m.color) || "#D4AF37" }} aria-label="Ir al marcador"
              onClick={(e) => { e.stopPropagation(); if (jugandoRef.current) detener(); ir(M.mt(m)); }}><i/></button>)}
          </div>
          {posFila.map(({ pi, y, h }) => <React.Fragment key={pi.id}>{pi.clips.map(c => {
            const L = pad + c.en * k, w = Math.max(3, largo(c) * k - 2), elegido = sel.has(c.id);
            const visible = L + w >= vis[0] && L <= vis[1];
            return (
              <React.Fragment key={c.id}>
                <div data-clip={c.id} className={"em-clip" + (elegido ? " sel" : "") + (c.silencio ? " mudo" : "") + (arr === c.id ? " alzado" : "")} style={{ left: L, width: w, top: y, height: h, background: COLOR[pi.id === "v1" ? "v1" : pi.tipo] || "#333" }}
                  onClick={(e) => { e.stopPropagation(); if (pi.bloqueada || Date.now() - tragar.current < 400) return; setSel(s => s.has(c.id) && s.size === 1 ? new Set() : new Set([c.id])); }}>
                  {visible && <Contenido c={c} pi={pi} L={L} w={w} h={h} k={k} vis={vis} porId={porId} medios={medios} ondas={ondas}/>}
                  {c.silencio && <span className="em-mudo">{I.mudo}</span>}
                  {elegido && w > 54 && <span className={"em-dura" + (pi.tipo === "texto" || pi.tipo === "subtitulos" ? " der" : "")}>{largo(c).toFixed(1).replace(".", ",")} s</span>}
                </div>
                {elegido && (pi.tipo === "video" || pi.tipo === "audio" || pi.tipo === "texto") && <>
                  <div className="em-asa izq" style={{ left: L - 16, top: y, height: h }} onPointerDown={e => asa(e, c, "izq")}><i/></div>
                  <div className="em-asa der" style={{ left: L + w - 2, top: y, height: h }} onPointerDown={e => asa(e, c, "der")}><i/></div>
                </>}
              </React.Fragment>);
          })}</React.Fragment>)}
        </div>
      </div>
      <div className="em-vara"/>
    </div>);
}

/** Lo de dentro de un clip: fotogramas (vídeo e imagen), onda (sonido) o el texto. Solo el trozo que se ve. */
function Contenido({ c, pi, L, w, h, k, vis, porId, medios, ondas }) {
  if (pi.tipo === "texto" || pi.tipo === "subtitulos") return <span className="em-ctexto">{c.texto || c.nombre || ""}</span>;
  const id = idDe(c.ruta), m = medios[id] || {}, f = porId[id] || {};
  const a = Math.max(0, vis[0] - L), b = Math.min(w, vis[1] - L);
  if (b <= a) return null;
  if (pi.tipo === "video" && (f.tira || f.img)) {
    const asp = m.ancho && m.alto ? m.ancho / m.alto : 9 / 16, fw = Math.max(h * 0.45, Math.min(h * 1.9, h * asp));
    const i0 = Math.floor(a / fw), i1 = Math.ceil(b / fw), out = [];
    for (let i = i0; i < i1; i++) {
      const x = i * fw;
      if (f.img) { out.push(<i key={i} className="em-cuadro" style={{ left: x, width: fw, backgroundImage: "url(" + f.img + ")", backgroundSize: "cover", backgroundPosition: "center" }}/>); continue; }
      const n = m.tiraN || 1, tl = c.desde + ((x + fw / 2) / k) * vel(c), fi = Math.max(0, Math.min(n - 1, Math.floor(tl / ((m.dur || 1) / n))));
      out.push(<i key={i} className="em-cuadro" style={{ left: x, width: fw, backgroundImage: "url(" + f.tira + ")", backgroundSize: (n * fw) + "px " + h + "px", backgroundPosition: (-fi * fw) + "px 0" }}/>);
    }
    return <>{out}{pi.id === "v1" && <span className="em-cnombre">{m.nombre || c.nombre || ""}</span>}</>;
  }
  const o = ondas[c.voz && c.voz.ruta ? c.voz.ruta : c.ruta];
  if (o && o.p && o.p.length) {
    let d = "";
    for (let x = Math.floor(a / 3) * 3; x < b; x += 3) {
      const t0 = c.desde + (x / k) * vel(c), t1 = c.desde + ((x + 3) / k) * vel(c);
      let mx = 0; for (let j = Math.floor(t0 / o.dt); j <= Math.min(o.p.length - 1, Math.floor(t1 / o.dt)); j++) if (o.p[j] > mx) mx = o.p[j];
      const bh = Math.max(1, Math.min(h - 6, mx * (h - 6) * Math.min(1.6, c.vol ?? 1)));
      d += "M" + (x + 1) + " " + ((h - bh) / 2).toFixed(1) + "v" + bh.toFixed(1);
    }
    return <><svg className="em-onda" width={w} height={h}><path d={d} stroke="rgba(120,230,170,0.85)" strokeWidth="2"/></svg><span className="em-cnombre">{m.nombre || c.nombre || ""}</span></>;
  }
  return <span className="em-cnombre">{m.nombre || c.nombre || ""}</span>;
}

/* ============================== exportar ============================== */
function HojaExportar({ api, id, nombre, guardarYa, onCerrar, toast }) {
  const [ind, setInd] = useState(null), [err, setErr] = useState(""), [pidiendo, setPidiendo] = useState(false);
  const [video, setVideo] = useState(null), [bajando, setBajando] = useState(null);
  const fe = useRef(null);
  const leer = async () => { try { setInd(await api.leerIndice()); setErr(""); } catch (e) { setErr(e.message || String(e)); } };
  useEffect(() => {
    leer();
    const iv = setInterval(async () => { if (document.hidden) return; try { const f = await api.fechaIndice(); if (f !== fe.current) { fe.current = f; leer(); } } catch (e) {} }, 4000);
    return () => clearInterval(iv);
  }, []);
  const e = ind && ind.proyectos && ind.proyectos[id];
  const pc = e && e.equipo, vivo = pc && N.pcVivo(ind, pc.id);
  const ex = e && e.exp && e.pedido && e.exp.pedido === e.pedido.id ? e.exp : null;
  const esperando = e && e.pedido && !ex;
  const enMarcha = ex && /preparando|exportando|subiendo/.test(ex.estado);
  const pedir = async () => {
    setPidiendo(true);
    try {
      const ok = await guardarYa(false);
      if (!ok) throw new Error("No se pudo guardar lo último (¿sin conexión?)");
      const pid = uid(), pedido = { id: pid, que: "exportar", fecha: new Date().toISOString(), de: "móvil" };
      await api.cambiarEntrada(id, (x) => ({ ...x, pedido }), true);
      // (por si otro equipo escribió a la vez y lo pisó: se comprueba y se vuelve a pedir)
      setTimeout(async () => { try { const i = await api.leerIndice(); const x = i.proyectos[id]; if (x && (!x.pedido || x.pedido.id !== pid) && !(x.exp && x.exp.pedido === pid)) await api.cambiarEntrada(id, (y) => ({ ...y, pedido }), true); } catch (er) {} }, 4000);
      setVideo(null);
      await leer();
    } catch (er) { toast && toast(er.message || String(er)); }
    setPidiendo(false);
  };
  const ver = async () => {
    if (!ex || !ex.video) return;
    setBajando(0);
    try { const b = await archivo(ex.video, "exp_" + ex.video + ".mp4", (n, t) => setBajando(t ? n / t : 0)); setVideo({ url: URL.createObjectURL(b), blob: b }); }
    catch (er) { toast && toast("No se pudo traer el vídeo: " + (er.message || er)); }
    setBajando(null);
  };
  const guardar = async () => { try { const r = await guardarEnMovil(video.blob, nombre); if (r === "descargado") toast && toast("Descargado"); } catch (er) { if (er && er.name !== "AbortError") toast && toast(er.message || String(er)); } };
  return (
    <div className="em-hoja-fondo">{/* (22-12, su norma: nada se cierra al tocar fuera; solo con la X o el gesto de atrás) */}
      <div className="em-hoja">
        <div className="em-hoja-cab"><b>Exportar</b><button className="em-ico" onClick={onCerrar} aria-label="Cerrar">{I.cerrar}</button></div>
        {err && <div className="em-aviso mal">{err}</div>}
        {!ind && !err && <div className="em-vacio">Cargando…</div>}
        {e && <>
          <div className="em-hoja-pc"><span className={"em-pc" + (vivo ? " vivo" : "")}><i/>{(pc && pc.nombre) || "El PC"} {vivo ? "encendido" : "apagado"}</span></div>
          <div className="em-hoja-txt">Se exporta en <b>{(pc && pc.nombre) || "el PC"}</b>, que tiene los vídeos originales, con la calidad de siempre. Aquí podrás verlo y guardarlo en el móvil.</div>
          {!vivo && !enMarcha && <div className="em-aviso">Ese PC está apagado: lo exportará en cuanto se encienda el Studio.</div>}
          {esperando && <div className="em-estado">Pedido. Esperando a que el PC empiece…</div>}
          {enMarcha && <div className="em-estado">
            <div>{ex.paso || "Exportando"} · {Math.round((ex.frac || 0) * 100)} %</div>
            <div className="em-barra"><i style={{ width: Math.round((ex.frac || 0) * 100) + "%" }}/></div>
          </div>}
          {ex && ex.estado === "error" && <div className="em-aviso mal">{ex.error || "No se pudo exportar"}</div>}
          {ex && ex.estado === "hecho" && <div className="em-estado">
            <div className="em-ok">Exportado{ex.mb ? " · " + ex.mb + " MB" : ""}</div>
            {ex.salida && <div className="em-hoja-txt">En el PC: {ex.salida}</div>}
            {ex.error && <div className="em-aviso">{ex.error}</div>}
            {video ? <>
              <video className="em-video" src={video.url} controls playsInline/>
              <button className="em-btn" onClick={guardar}>Guardar en el móvil</button>
            </> : ex.video && <button className="em-btn" onClick={ver} disabled={bajando != null}>{bajando != null ? "Trayendo el vídeo… " + Math.round(bajando * 100) + " %" : "Ver el vídeo"}</button>}
          </div>}
          {!enMarcha && !esperando && <button className={"em-btn" + (ex && ex.estado === "hecho" ? " suave" : " oro")} onClick={pedir} disabled={pidiendo}>{pidiendo ? "Pidiendo…" : ex && ex.estado === "hecho" ? "Volver a exportar" : "Exportar en " + ((pc && pc.nombre) || "el PC")}</button>}
        </>}
      </div>
    </div>);
}

/* ============================== iconos y estilos ============================== */
const S = (d) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const FLECHA_IZQ = S(<path d="M15 18l-6-6 6-6"/>);
const FLECHA_DER = S(<path d="M9 18l6-6-6-6"/>);
const CADENA = S(<><path d="M10 13a5 5 0 007.5.5l3-3a5 5 0 00-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 00-7.5-.5l-3 3a5 5 0 007 7l1.7-1.7"/></>);
const CADENA_ROTA = S(<><path d="M12 5.2l1.5-1.7a5 5 0 017 7l-2.2 2.2M12 18.8l-1.5 1.7a5 5 0 01-7-7l2.2-2.2"/><path d="M8 3v3M3 8h3M16 21v-3M21 16h-3"/></>);
const ANIMACION = S(<><rect x="10" y="6" width="11" height="12" rx="2"/><path d="M3 9h4M2 12h5M3 15h4"/></>);
const FLECHA_CIRCULO = S(<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>);

const ESTILOS = `
.em-raiz{position:fixed;inset:0;z-index:3000;background:var(--bg);color:var(--text);display:flex;flex-direction:column;overscroll-behavior:none;
  padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left);font-family:Inter,system-ui,sans-serif;-webkit-user-select:none;user-select:none}
.em-raiz button{font:inherit;color:inherit;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.em-lista,.em-editor{flex:1;display:flex;flex-direction:column;min-height:0}
.em-cab{display:flex;align-items:center;gap:4px;height:56px;padding:0 6px;border-bottom:1px solid var(--border);flex:none;background:var(--bg-2)}
.em-titulo{flex:1;min-width:0;font-weight:800;font-size:17px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 4px}
.em-titulo span{display:block;font-weight:500;font-size:12.5px;color:var(--text-3)}
.em-titulo.pequeno{font-size:15px}
.em-ico{width:44px;height:44px;display:grid;place-items:center;border:none;background:none;border-radius:10px;flex:none}
.em-ico:active{background:var(--card-2)}
.em-ico:disabled{opacity:.3}
.em-guardar{border:1px solid var(--gold);background:transparent;color:var(--gold);font-weight:800;font-size:14px;padding:0 11px;height:44px;border-radius:12px;margin-left:2px;flex:none}
.em-guardar:disabled{opacity:.6}
.em-exportar{border:none;background:var(--gold);color:#111 !important;font-weight:800;font-size:14px;padding:0 13px;height:44px;border-radius:12px;margin-left:4px;flex:none}
.em-pcs{display:flex;gap:8px;flex-wrap:wrap;padding:8px 14px 0}
.em-pc{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--text-2);background:var(--card);border:1px solid var(--border);border-radius:20px;padding:4px 10px}
.em-pc i{width:8px;height:8px;border-radius:50%;background:var(--text-3)}
.em-pc.vivo i{background:var(--green)}
.em-scroll{flex:1;overflow-y:auto;padding:10px 12px calc(20px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}
.em-vacio{color:var(--text-3);font-size:14px;line-height:1.5;text-align:center;padding:40px 18px}
.em-vacio b{display:block;color:var(--text);font-size:16px;margin-bottom:6px}
.em-aviso{background:var(--gold-soft);border:1px solid var(--border-gold);color:var(--text);font-size:14px;line-height:1.4;border-radius:12px;padding:10px 12px;margin:8px 10px}
.em-aviso.mal{background:rgba(248,113,113,.1);border-color:rgba(248,113,113,.4)}
.em-aviso-bot{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
.em-aviso-bot button{background:var(--bg-2);border:1px solid var(--border);color:var(--text);border-radius:11px;padding:0 14px;min-height:44px;font-size:14px;font-weight:650}
.em-tarjeta{display:flex;gap:12px;align-items:center;width:100%;text-align:left;background:var(--card);border:1px solid var(--border);border-radius:14px;padding:10px;margin-bottom:10px}
.em-tarjeta:active{background:var(--card-hover)}
.em-mini{width:54px;height:96px;border-radius:8px;background:#000 center/cover no-repeat;flex:none}
.em-mini.ancha{width:96px;height:54px}
.em-tdatos{min-width:0;flex:1}
.em-tnombre{font-weight:700;font-size:16px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.em-tsub{color:var(--text-3);font-size:13px;margin-top:3px}
.em-chips{display:flex;gap:5px;flex-wrap:wrap;margin-top:6px}
.em-chip{font-size:12px;font-weight:600;padding:3px 9px;border-radius:12px;background:var(--card-2);color:var(--text-2)}
.em-chip.oro{background:var(--gold-soft);color:var(--gold)}
.em-chip.verde{background:rgba(74,222,128,.12);color:var(--green)}
.em-chip.rojo{background:rgba(248,113,113,.12);color:var(--red)}
.em-centro{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px;text-align:center}
.em-cargando-nombre{font-weight:800;font-size:17px}
.em-cargando-sub{color:var(--text-2);font-size:13px}
.em-cargando-nota{color:var(--text-3);font-size:13px;max-width:300px;line-height:1.4}
.em-barra{width:100%;max-width:320px;height:6px;border-radius:4px;background:var(--card-2);overflow:hidden}
.em-barra i{display:block;height:100%;background:var(--gold);transition:width .3s}
.em-btn{border:1px solid var(--border-2);background:var(--card);border-radius:12px;padding:12px 18px;font-weight:700;font-size:15px;width:100%;max-width:340px}
.em-btn.oro{background:var(--gold);border-color:var(--gold);color:#111 !important}
.em-btn.suave{border:none;background:none;color:var(--text-3) !important;font-weight:500}
.em-btn:disabled{opacity:.5}
.em-visor{position:relative;flex:1 1 0;min-height:160px;display:flex;align-items:center;justify-content:center;background:#000;padding:6px 0;overflow:hidden}
.em-transporte{display:flex;align-items:center;gap:0;height:50px;padding:0 8px;flex:none;border-bottom:1px solid var(--border)}
.em-tiempo{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;color:var(--gold)}
.em-total{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12px;color:var(--text-3)}
.em-tiempos{display:flex;flex-direction:column;line-height:1.25;flex:none;min-width:66px}
.em-hueco{flex:1}
.em-transporte .em-ico{width:44px}
@media (max-width:380px){.em-transporte{padding:0 2px}.em-tiempos{min-width:62px;padding-left:4px}.em-cab{gap:0}}
.em-play{width:50px;height:44px;border:none;border-radius:12px;background:var(--card-2);display:grid;place-items:center;margin:0 2px;flex:none}
.em-linea{position:relative;flex:none;height:clamp(190px,34dvh,330px);background:var(--track)}
.em-linea.baja{height:clamp(110px,16dvh,150px)}
.em-lcaja{position:absolute;inset:0;overflow-x:auto;overflow-y:auto;-webkit-overflow-scrolling:touch;scrollbar-width:none}
.em-lcaja::-webkit-scrollbar{display:none}
.em-regla{position:sticky;top:0;height:20px;z-index:3;background:var(--track)}
.em-regla span{position:absolute;top:2px;font-size:11px;color:var(--text-3);transform:translateX(-50%);white-space:nowrap}
.em-regla span::before{content:"";position:absolute;left:50%;top:13px;width:1px;height:4px;background:var(--text-3)}
.em-vara{position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.4);pointer-events:none;z-index:5}
.em-clip{position:absolute;border-radius:7px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)}
.em-clip.sel{box-shadow:inset 0 0 0 2px var(--gold);z-index:2}
.em-clip.mudo{opacity:.55}
.em-clip.alzado{z-index:6;box-shadow:inset 0 0 0 2px #fff,0 6px 18px rgba(0,0,0,.6);transform:scale(1.04);opacity:.92}
.em-lcaja{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.em-marca{position:absolute;top:0;width:22px;height:20px;margin-left:-11px;border:none;background:none;padding:0;z-index:2}
.em-marca i{position:absolute;left:50%;top:2px;width:9px;height:9px;margin-left:-4.5px;background:currentColor;transform:rotate(45deg);border-radius:1px}
.em-hb.on{color:#111 !important;background:var(--gold)}
.em-hb.on:active{background:var(--gold)}
.em-volver{width:auto;min-width:62px;flex-direction:row;gap:4px;padding:7px 8px 7px 4px;border-right:1px solid var(--border);border-radius:12px 0 0 12px;margin-right:4px}
.em-volver span{min-height:0;font-weight:700}
.em-visor.completa{position:fixed;inset:0;z-index:3050;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)}
.em-salir-completa{position:absolute;top:calc(10px + env(safe-area-inset-top));right:10px;width:44px;height:44px;border:none;border-radius:22px;background:rgba(0,0,0,.55);color:#fff !important;display:grid;place-items:center;z-index:2}
.em-cuadro{position:absolute;top:0;bottom:0;background-repeat:no-repeat;border-right:1px solid rgba(0,0,0,.35)}
.em-cnombre{position:absolute;left:5px;bottom:2px;font-size:11px;color:rgba(255,255,255,.85);text-shadow:0 1px 2px #000;white-space:nowrap;pointer-events:none;max-width:calc(100% - 8px);overflow:hidden;text-overflow:ellipsis}
.em-ctexto{position:absolute;left:6px;right:4px;top:50%;transform:translateY(-50%);font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.em-onda{position:absolute;left:0;top:0;pointer-events:none}
.em-mudo{position:absolute;right:4px;top:2px;color:#fff;opacity:.8;transform:scale(.7)}
.em-asa{position:absolute;width:18px;z-index:4;touch-action:none;display:grid;place-items:center;background:var(--gold);border-radius:6px}
.em-asa.izq{border-radius:7px 2px 2px 7px}
.em-asa.der{border-radius:2px 7px 7px 2px}
.em-asa::before{content:"";position:absolute;top:-6px;bottom:-6px;left:-13px;right:-13px}   /* (22-12) 44 px para el dedo, 18 a la vista */
.em-dura{position:absolute;top:3px;left:4px;padding:1px 5px;border-radius:5px;background:rgba(0,0,0,.72);color:#fff;font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;pointer-events:none;z-index:1}
.em-dura.der{left:auto;right:4px;top:50%;transform:translateY(-50%)}
.em-asa i{width:3px;height:40%;border-radius:2px;background:#111}
.em-herr{flex:none;display:flex;gap:2px;overflow-x:auto;padding:6px 6px calc(8px + env(safe-area-inset-bottom));background:var(--bg-2);border-top:1px solid var(--border);scrollbar-width:none}
.em-herr::-webkit-scrollbar{display:none}
.em-hb{flex:none;width:74px;min-height:62px;display:flex;flex-direction:column;align-items:center;gap:4px;border:none;background:none;border-radius:12px;padding:7px 2px;font-size:12px !important;line-height:1.15;color:var(--text) !important}
.em-hb svg{width:24px;height:24px}
.em-hb:active{background:var(--card-2)}
.em-hb.apagado{opacity:.35}
.em-hb span{text-align:center;min-height:2.3em}
.em-hoja-fondo{position:fixed;inset:0;z-index:3100;background:rgba(0,0,0,.55);display:flex;align-items:flex-end}
.em-hoja{width:100%;max-height:88dvh;overflow-y:auto;background:var(--bg-2);border-radius:18px 18px 0 0;padding:6px 16px calc(18px + env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:12px;align-items:center}
.em-hoja-cab{display:flex;align-items:center;justify-content:space-between;width:100%;font-size:17px}
.em-hoja-pc{width:100%}
.em-hoja-txt{font-size:14.5px;color:var(--text-2);line-height:1.45;width:100%}
.em-estado{width:100%;display:flex;flex-direction:column;gap:8px;align-items:center;font-size:14px}
.em-estado .em-barra{max-width:none}
.em-ok{color:var(--green);font-weight:800;font-size:16px}
.em-video{width:100%;max-height:46dvh;border-radius:12px;background:#000}
`;
