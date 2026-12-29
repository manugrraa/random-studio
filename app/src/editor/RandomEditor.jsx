import React from "react";
import { createPortal } from "react-dom";
import { useTarea, PanelTarea } from "../clon";
import * as M from "./modelo";
import { crearReloj } from "./reloj";
import { crearMotorAudio } from "./motorAudio";
import { Vista, fileUrl } from "./Vista";
import { ZonaLienzo, BotonesZoomLienzo, restablecerLienzo } from "./ZoomLienzo";
import { LineaTiempo } from "./LineaTiempo";
import { Biblioteca } from "./Biblioteca";
import { I } from "./iconos";
import { Fps, Medidor, AjustesEditor, useAjuste } from "./Rendimiento";
import { InspectorTexto, animaDe } from "./Textos";
import { PanelTransformar, PanelVelocidad } from "./Transformar";
import { PanelColor } from "./PanelColor";
import { PanelFx } from "./Fx";
import { PanelAnim } from "./Animacion";
import { PestanaRedes } from "./VistaRedes";
import { nuevoContador, InspectorContador } from "./Contadores";
import { InspectorHorario } from "./Horarios";
import { IgualarVolumen } from "./Volumen";
import { Num } from "./Mascara";
import { PanelMascara, ChipsMascaras } from "./Mascara";
import { PanelAtributos, copiarDe, pegarEn, claseDe } from "./Atributos";
import { VERSION_EDITOR, HISTORIAL as HISTORIAL_EDITOR } from "./version";
import { usePredefinidos, idNuevo, copia as copiaP, ponerMascara, estiloTextoPara } from "./predefinidos";
import { PanelVoces, SeccionVoz } from "./Voz";
import { PanelSubtitulos, InspectorSub, plantillaDe } from "./Subtitulos";
import { Dictar } from "./Dictar";
import { RecorteAudio } from "./RecorteAudio";
import { PanelGuion } from "./Guion";

export { ATAJOS_EDITOR } from "./atajos";
import { remapear } from "./atajos";
const { useState, useEffect, useRef, useMemo } = React;
const { fin, largo, tc, tcLargo } = M;
const VACIO = [];

/* ===================================== RandomEditor (v3.14) =====================================
   28/10, él: "quiero una copia de CapCut de PC; toma referencia de lo mejor de cada editor, que sea
   nuestro editor supremo (no un Frankenstein)... no se pueden hacer cortes precisos... al arrastrar
   selecciona lo que pasa por encima... el Alt saca un menú... que la vara se una a los bordes... como
   una ventana aparte del Studio, fluida y con buen rendimiento".
   Es su PROPIA VENTANA (proceso aparte, Electron). Lo que se tomó y de dónde:
     CapCut PC   — la distribución, la pista principal magnética, Ctrl+B / Q / W, extraer audio, fundidos
     Premiere    — J/K/L, herramientas Selección (V) y Cuchilla (B), tiempos con fotogramas
     Final Cut   — la línea del ratón con su tiempo exacto (cortar justo donde se mira)
     DaVinci     — el imán también para el cabezal, el zoom hasta el fotograma, centrado en el ratón
     Shorts      — las guías de lo que tapa la interfaz de YouTube Shorts
   Rendimiento: el tiempo vive en un reloj (no en React), la línea de tiempo se pinta en lienzos y
   solo lo visible, y dos reproductores se pasan el relevo en cada corte. */

async function consultar(args) {
  const r = await window.studioFS.clonConsultar(args);
  if (r.error) throw new Error(r.error);
  return r.eventos || [];
}

// un tiempo editable al fotograma (segundos con dos decimales; se escribe y Enter o al salir)
function NumTiempo({ v, fps, onCambiar }) {
  const [txt, setTxt] = useState(null);
  const aplicar = () => { if(txt == null) return; const x = Number(String(txt).replace(",", ".")); if(!isNaN(x)) onCambiar(Math.round(x * fps) / fps); setTxt(null); };
  return <input value={txt ?? v.toFixed(2)} onChange={e=>setTxt(e.target.value)} onBlur={aplicar} onKeyDown={e=>{ if(e.key==="Enter"){ aplicar(); e.target.blur(); } }}
    className="rd-input" style={{padding:"3px 6px",fontFamily:"ui-monospace, Consolas, monospace",fontSize:11.5,width:"100%",boxSizing:"border-box"}} title="Segundos (se ajusta al fotograma)"/>;
}

function Contador({ reloj, fps }) {
  const el = useRef(null);
  useEffect(()=>reloj.oir(t=>{ if(el.current) el.current.textContent = tcLargo(t, fps); }),[reloj, fps]);
  return <span ref={el} style={{fontFamily:"ui-monospace, Consolas, monospace",fontSize:13,color:"var(--gold)",minWidth:92,display:"inline-block"}}>{tcLargo(reloj.t, fps)}</span>;
}

// el nombre tal como queda en el disco (= redNombre de electron/main.cjs)
const nombreSeguro = n => String(n || "").replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);

const leerBorradores = () => { try { return (JSON.parse(localStorage.getItem("red_borradores")) || []).filter(b=>b && b.p && Date.now() - b.t < 30 * 86400000 && (b.p.pistas || []).some(pi=>(pi.clips || []).length)); } catch(e){ return []; } };

export function RandomEditor({ toast }) {
  // ---- el proyecto y su historial (en refs: cada cambio entra UNA vez, también los arrastres)
  const pRef = useRef(M.nuevoProyecto());
  const pasado = useRef([]), futuro = useRef([]), sucio = useRef(false), gesto = useRef(null);
  const [, repintar] = useState(0);
  const p = pRef.current;
  // (8/11, fallo: escribir un texto y luego pulsar un botón desordenaba el deshacer) un gesto abierto se cierra antes
  const cerrarGesto = () => { const g = gesto.current; if(!g) return; gesto.current = null; if(g !== pRef.current){ pasado.current = [...pasado.current.slice(-150), g]; futuro.current = []; } };
  const horas = useRef(new WeakMap());      // (8/11, historial) cuándo se llegó a cada estado
  const poner = nuevo => { if(nuevo === pRef.current) return; cerrarGesto(); nuevo = M.quitarVaciadas(pRef.current, nuevo); horas.current.set(nuevo, Date.now()); pasado.current = [...pasado.current.slice(-150), pRef.current]; futuro.current = []; pRef.current = nuevo; sucio.current = true; repintar(x=>x+1); };
  // (8/11, fase 2: clips CONECTADOS, Final Cut) lo que hay encima de un clip de la principal se mueve con él
  const conectadosRef = useRef(true);
  // (17-12) antes de los conectados: los ENLAZADOS hacen lo mismo que su pareja y los SUBTÍTULOS siguen a los cortes de
  // la principal (las dos cosas siempre, con «Conectados» o sin él); 16/11: todo pasa por la REJILLA de fotogramas
  // (22-12) todo ese recorrido, en M.aplicarCambio: el mismo en el PC, en el móvil y en lo que el PC hace para el móvil
  const cambiar = f => { const a = pRef.current; poner(M.aplicarCambio(a, f(a), conectadosRef.current)); };
  const deshacer = () => { cerrarGesto(); if(!pasado.current.length) return; futuro.current = [pRef.current, ...futuro.current]; pRef.current = pasado.current.pop(); sucio.current = true; repintar(x=>x+1); };
  // (8/11, fase 2: HISTORIAL visible, como DaVinci) volver de golpe a cualquier punto (y volver adelante)
  const [menuHist, setMenuHist] = useState(false);
  const irAHistorial = j => { cerrarGesto(); const todosE = [...pasado.current, pRef.current, ...futuro.current];
    if(j < 0 || j >= todosE.length) return; pasado.current = todosE.slice(0, j); pRef.current = todosE[j]; futuro.current = todosE.slice(j + 1); sucio.current = true; repintar(x=>x+1); };
  const rehacer = () => { cerrarGesto(); if(!futuro.current.length) return; pasado.current = [...pasado.current, pRef.current]; pRef.current = futuro.current.shift(); sucio.current = true; repintar(x=>x+1); };
  const alGesto = (fase, nuevo) => {
    if(fase === "inicio") gesto.current = pRef.current;
    else if(fase === "durante"){ pRef.current = gesto.current ? M.aplicarCambio(gesto.current, nuevo, conectadosRef.current) : M.seguirVoz(pRef.current, M.rejilla(M.ordenar(M.rejilla(nuevo)))); sucio.current = true; repintar(x=>x+1); }
    else { const g = gesto.current; gesto.current = null; if(g && g !== pRef.current){ pRef.current = M.quitarVaciadas(g, pRef.current); horas.current.set(pRef.current, Date.now()); pasado.current = [...pasado.current.slice(-150), g]; futuro.current = []; repintar(x=>x+1); } }
  };

  const reloj = useRef(crearReloj()).current;
  // (8/11, optimización) funciones que no cambian de identidad entre repintados (para que el visor no se repinte de más)
  const fijas = useRef({});
  const estable = (k, f) => { fijas.current["_" + k] = f; return fijas.current[k] || (fijas.current[k] = (...a)=>fijas.current["_" + k](...a)); };
  const vista = useRef(null);
  const jugandoRef = useRef(0);
  const [jugando, setJugandoE] = useState(0);
  const [sel, setSel] = useState(()=>new Set());
  const [porta, setPorta] = useState([]);
  const [zoom, setZoom] = useState(40);
  const [iman, setIman] = useState(true);
  // (17-12, él: «un botón para que el zoom se haga a la barra del timeline (el cabezal); desactivado, donde esté el ratón»)
  const [zoomCabezal, setZoomCabezal] = useState(()=>{ try { return localStorage.getItem("red_zoom_cabezal") === "1"; } catch(e){ return false; } });
  useEffect(()=>{ try { localStorage.setItem("red_zoom_cabezal", zoomCabezal ? "1" : "0"); } catch(e){} },[zoomCabezal]);
  const [herramienta, setHerramienta] = useState("sel");
  const [skim, setSkim] = useAjuste("red_skim", false);
  // (8/11, él: «que se puedan hacer más chicos los clips y los audios en el timeline») el alto de las pistas, a medida
  const [altoPistas, setAltoPistas] = useAjuste("red_alto_pistas", 0.7);
  const [conectadosOn, setConectados] = useAjuste("red_conectados", true);
  // (30-11, 4.23) las predefinidas (máscaras y textos) en un archivo: src/editor/predefinidos.js
  const [predef, ponerPredef] = usePredefinidos(toast);
  const estilosTexto = predef.textos || VACIO;
  const setEstilosTexto = l => ponerPredef("textos", l);
  conectadosRef.current = conectadosOn;
  const [guias, setGuias] = useState(false);
  const [completa, setCompleta] = useState(false);
  const [medios, setMedios] = useState(null);
  const [biblio, setBiblio] = useState(null);
  // (17-12) los stickers: sus memes y los emojis de iPhone (↻ en el panel los vuelve a leer)
  /* 17-12 (él: «que se pueda mover cada parte del RandomEditor, como en DaVinci: propiedades más chico o más grande, el
     panel del medio… deslizando los bordes»). Los anchos de la biblioteca y de propiedades y el alto de la fila de arriba,
     en píxeles, se guardan en este PC; doble clic en un borde lo devuelve a como estaba. */
  const [paneles, setPaneles] = useState(()=>{ try { return JSON.parse(localStorage.getItem("red_paneles")) || {}; } catch(e){ return {}; } });
  useEffect(()=>{ try { localStorage.setItem("red_paneles", JSON.stringify(paneles)); } catch(e){} },[paneles]);
  const filaRef = useRef(null);
  const arrastrarBorde = (e, cual) => {
    if(e.button !== 0) return;
    e.preventDefault();
    const fila = filaRef.current; if(!fila) return;
    const r = fila.getBoundingClientRect(), hijos = fila.children;
    const izq0 = hijos[0].getBoundingClientRect().width, der0 = hijos[hijos.length - 1].getBoundingClientRect().width, alto0 = r.height;
    const x0 = e.clientX, y0 = e.clientY;
    document.body.style.cursor = cual === "alto" ? "row-resize" : "col-resize";
    const mover = ev => {
      if(cual === "izq") setPaneles(p=>({...p, izq: Math.round(Math.max(200, Math.min(r.width * 0.5, izq0 + ev.clientX - x0)))}));
      else if(cual === "der") setPaneles(p=>({...p, der: Math.round(Math.max(200, Math.min(r.width * 0.5, der0 - (ev.clientX - x0))))}));
      else setPaneles(p=>({...p, alto: Math.round(Math.max(200, Math.min(window.innerHeight - 220, alto0 + ev.clientY - y0)))}));
    };
    const soltar = () => { document.body.style.cursor = ""; window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); };
    window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar);
  };
  const quitarBorde = cual => setPaneles(p=>{ const n = {...p}; delete n[cual]; return n; });
  const borde = (cual, vertical) => <div className={"rd-borde" + (vertical ? " v" : " h")} onPointerDown={e=>arrastrarBorde(e, cual)} onDoubleClick={()=>quitarBorde(cual)}
    title="Arrastra para cambiar el tamaño · doble clic: como estaba"/>;
  const [stickers, setStickers] = useState(null);
  const cargarStickers = () => consultar(["redstickers"]).then(ev=>{ const h = ev.find(e=>e.evento==="hecho"); if(h) setStickers({memes: h.memes || [], emojis: h.emojis || [], rivals: h.rivals || []}); }).catch(e=>toast(e.message));
  const [tiras, setTiras] = useState({});
  const [ondas, setOndas] = useState({});
  const ondasRef = useRef(ondas); ondasRef.current = ondas;
  /* (16/11, fase 1 del motor nuevo) el SONIDO lo lleva un único reloj (Web Audio) y la vara va con él: lo que se oye es
     lo que se ve, al milisegundo, y parar corta en el acto. Si no se puede (sin Web Audio), como antes. */
  const motor = useRef(null); if(!motor.current) motor.current = crearMotorAudio();
  const [proyectos, setProyectos] = useState([]);
  const [menu, setMenu] = useState(null);
  // v3.14.1: proxies (copias ligeras para previsualizar), contador de FPS, medidor y ajustes
  const [proxies, setProxies] = useState({});
  const [usarProxies, setUsarProxies] = useAjuste("red_proxies", true);
  const [verFps, setVerFps] = useAjuste("red_fps", true);
  const [verMedidor, setVerMedidor] = useAjuste("red_medidor", true);
  const [ajustesAb, setAjustesAb] = useState(false);
  // 28/10: los textos (las fuentes instaladas y sus dos estilos: el de los títulos y el normal)
  const [fuentes, setFuentes] = useState(null);
  const [presets, setPresets] = useState(null);
  const [menuExp, setMenuExp] = useState(false);
  const [efectos, setEfectos] = useState(null);
  const [voces, setVoces] = useState(null);
  const [menuPortada, setMenuPortada] = useState(false);
  const [eligiendoMini, setEligiendoMini] = useState(null);
  const [yaExiste, setYaExiste] = useState(null);
  const [exportado, setExportado] = useState(null);       // (8/11) el último vídeo exportado: «Programar en redes»         // (8/11) ya hay un vídeo con ese nombre: reemplazar o copia     // (4/11) «listos», «ruta» o «destino» mientras elige la miniatura
  const [pestInsp, setPestInsp] = useAjuste("red_pest_insp", "basico");
  // 28/10: los subtítulos (las plantillas, la elegida y cuántas palabras por tarjeta)
  const [subsInfo, setSubsInfo] = useState(null);
  const [subsPid, setSubsPid] = useAjuste("red_subs_plantilla", "shorts");
  const [subsMax, setSubsMax] = useAjuste("red_subs_palabras", 3);
  // v3.40: Claude corrige lo que Whisper oye mal (acentos, nombres, marcas), con lo que le cuentes del vídeo
  const [subsIa, setSubsIa] = useAjuste("red_subs_ia", true);
  const [subsCtx, setSubsCtx] = useAjuste("red_subs_contexto", "");
  const colaProxy = useRef({ pedidos:new Set(), cola:[], activos:0 });
  const pedidos = useRef(new Set());
  const est = useRef({}); est.current = { sel, porta, zoom, iman, herramienta };
  const guardandoClip = useRef(null);              // (el estado exacto que se está guardando en el clip)
  // 22-12: cada proyecto abierto tiene su clave: lo que tarda (subtítulos, exportar) se aplica al proyecto que lo pidió
  const claveProy = useRef(M.uid()), tareaDe = useRef(null), ultimoFin = useRef(null);
  // (el resultado de la tarea se apunta en cuanto llega: el aviso de «ha terminado» podía ganar al repintado y se perdía)
  useEffect(()=>window.studioFS.onClonProgreso && window.studioFS.onClonProgreso(ev=>{ if(ev.evento === "inicio") ultimoFin.current = null; else if(ev.evento === "fin") ultimoFin.current = ev; }),[]);
  // las tareas del clon se oyen en las dos ventanas: aquí solo cuentan las del editor
  const [tareaClon, lanzar, cerrarTarea] = useTarea(ev=>{
    if(!["exportar","guardarclip","redsubs"].includes(ev.tarea)) return;
    const f = ultimoFin.current; ultimoFin.current = null;
    if(ev.tarea === "redsubs"){
      const de = tareaDe.current; tareaDe.current = null;
      if(!ev.codigo && f && f.clips && de && de.clave !== claveProy.current){ subsAOtro(de, f); return; }
      if(!ev.codigo && f && f.clips){ cambiar(q=>M.ponerSubtitulos(q, f.clips, f.plantilla)); /* (al rehacerlos se queda su estilo) */ toast(`${f.clips.length} tarjetas de subtítulos (${f.palabras} palabras)${f.corregidas != null ? ` · la IA corrigió ${f.corregidas} tramo(s)` : ""}`); }
      else if(ev.codigo) toast("No se pudieron generar los subtítulos");
      return;
    }
    if(guardandoClip.current){
      const estado = guardandoClip.current; guardandoClip.current = null;
      // (22-12: solo está todo guardado si no se ha tocado nada mientras se rehacía)
      if(!ev.codigo){ if(pRef.current === estado) { sucio.current = false; borradorQuitar(); } repintar(x=>x+1); toast("Cambios guardados en el clip: el montaje del clon ya usa esta versión"); }
      vista.current && vista.current.sincronizar(reloj.t, 0);
      return;
    }
    if(!ev.codigo){ toast("Exportado" + (f && f.salida ? ": " + f.salida : "")); if(f && f.salida) setExportado(f.salida); mirarFondos(); }
  });
  /* 29-12 (él: «mandar a la papelera los fondos que ya estén usados… no quiero que usemos dos veces el mismo»): al exportar un vídeo de
     RDeRandom se le pregunta por los fondos que lleva (electron/fondos.cjs). Si cierra sin contestar, se le vuelve a preguntar al abrir. */
  const [fondos, setFondos] = useState([]), [quitandoFondos, setQuitandoFondos] = useState(false);
  const mirarFondos = async () => { try { const r = await window.studioFS.fondosEstado(); setFondos((r && r.pendientes) || []); } catch(e){} };
  useEffect(()=>{ mirarFondos(); },[]);
  const decidirFondos = async que => {
    setQuitandoFondos(true);
    try {
      const r = await window.studioFS.fondosDecidir(fondos.map(x=>x.ruta), que);
      if(r.error || (r.fallos || []).length) toast("No se pudo: " + (r.error || r.fallos.join(" · ")));
      else if(que === "papelera") toast(r.n === 1 ? "Fondo en la papelera de Windows" : r.n + " fondos en la papelera de Windows");
    } catch(e){ toast("No se pudo: " + e.message); }
    setQuitandoFondos(false); mirarFondos();
  };
  const avisarSiUsado = async ruta => { try { const u = ((await window.studioFS.fondosEstado()).usados || []).find(x=>x.ruta.toLowerCase() === String(ruta || "").toLowerCase());
    const de = u && u.usos.filter(x=>x.proyecto !== pRef.current.nombre).pop(); if(de) toast(`Ojo: «${u.nombre}» ya se usó en «${de.proyecto}»`); } catch(e){} };

  // (22-12, fallo: si abrías otro proyecto mientras escuchaba, los subtítulos caían en el que estuviera abierto) a SU proyecto
  const subsAOtro = async (de, f) => {
    const r = de.nombre ? await window.studioFS.redAbrir(de.nombre) : null;
    if(!r || !r.proyecto){ toast("Los subtítulos eran de un proyecto que ya no está abierto y no estaba guardado: vuelve a generarlos en él"); return; }
    const q0 = M.alAbrir(r.proyecto), g = await window.studioFS.redGuardar(M.aplicarCambio(q0, M.ponerSubtitulos(q0, f.clips, f.plantilla)));
    M.fijarFps(pRef.current.fps || 30);
    toast(g && g.ok ? `Subtítulos puestos en «${de.nombre}» (${f.clips.length} tarjetas): los verás al abrirlo` : "No se pudieron guardar los subtítulos en «" + de.nombre + "»");
  };
  const tarea = tareaClon && ["exportar","guardarclip","redsubs"].includes(tareaClon.args[0]) ? tareaClon : null;
  const dur = M.total(p);
  const v1 = p.pistas.find(x=>x.id==="v1");
  const todos = useMemo(()=>M.todos(p),[p]);
  const fps = p.fps || 30;
  const fpsRef = useRef(fps); fpsRef.current = fps;

  // ---- al abrir: biblioteca, proyectos y lo que pida el Studio («Editar el clip»)
  useEffect(()=>{
    consultar(["redmedios"]).then(ev=>setMedios(ev.find(e=>e.evento==="hecho"))).catch(e=>toast(e.message));
    consultar(["redbiblio"]).then(ev=>setBiblio(ev.find(e=>e.evento==="hecho"))).catch(e=>toast(e.message));
    consultar(["redvoces"]).then(ev=>setVoces(ev.find(e=>e.evento==="hecho") || null)).catch(()=>{});
    consultar(["redefectos"]).then(ev=>setEfectos((ev.find(e=>e.evento==="hecho") || {}).efectos || [])).catch(()=>{});
    cargarStickers();
    consultar(["redsubsplant"]).then(ev=>setSubsInfo(ev.find(e=>e.evento==="hecho") || null)).catch(()=>{});
    consultar(["redfuentes"]).then(ev=>{ const h = ev.find(e=>e.evento==="hecho"); if(h){ setFuentes(h.fuentes); setPresets({titulo:h.titulo, normal:h.normal}); } }).catch(()=>{});
    window.studioFS.redLista().then(r=>setProyectos(r.lista||[]));
    const quitar = window.studioFS.onEditorPeticion && window.studioFS.onEditorPeticion(req=>{ if(req && req.recopilacion) abrirRecopilacion(req.recopilacion); else if(req && req.carpeta) abrirClip(req.carpeta, req.archivo); else if(req && req.proyecto) abrir(req.proyecto); else if(req && req.archivos) abrirArchivos(req.archivos, req.nombre, req.clips, req.carpetaClips); });
    window.studioFS.editorListo && window.studioFS.editorListo();
    return ()=>{ quitar && quitar(); };
  },[]);
  // guardado automático cada 45 s (proyectos con nombre; un clip no: guardarlo rehace el vídeo)
  // (17-12, él: «casi me lo vuela»: autoguardado cada 10 s en vez de 45, y al cerrar o actualizar se guarda antes)
  useEffect(()=>{ const iv = setInterval(()=>{ if(!sucio.current || gesto.current) return; if(pRef.current.nombre.trim() && !pRef.current.clip && !escribiendoNombre.current) fijas.current.guardarAuto(true).then(r=>{ if(!r && sucio.current) fijas.current.borradorAuto(); }); else fijas.current.borradorAuto(); }, 10000); return ()=>clearInterval(iv); },[]);
  useEffect(()=>{ const q = window.studioFS && window.studioFS.onEditorGuardarYa && window.studioFS.onEditorGuardarYa(async ()=>{
    let ok = false; escribiendoNombre.current = false; if(gesto.current) alGesto("fin"); try { if(!sucio.current) ok = true; else if(pRef.current.nombre.trim() && !pRef.current.clip) ok = !!(await fijas.current.guardarAuto(true)) && !sucio.current; } catch(e){}
    if(!ok) fijas.current.borradorAuto();
    window.studioFS.editorGuardadoYa(ok); }); return ()=>{ q && q(); }; },[]);
  // (22-12) lo que se quedó sin guardar la última vez (proyecto sin nombre, un clip, un cierre a la fuerza)
  useEffect(()=>{ setBorrador(leerBorradores()[0] || null); },[]);
  // el título de la ventana
  const avisado = useRef(null);
  useEffect(()=>{
    document.title = `${sucio.current ? "• " : ""}${p.nombre || "Sin título"} — RandomEditor`;
    // el cierre de la ventana pregunta si hay cambios sin guardar
    if(avisado.current !== sucio.current){ avisado.current = sucio.current; window.studioFS.editorSucio && window.studioFS.editorSucio(sucio.current); }
  });
  // fotogramas y ondas de lo que hay en la línea de tiempo
  useEffect(()=>{
    p.pistas.forEach(pi=>pi.clips.forEach(c=>{
      if(!c.ruta || pedidos.current.has(c.ruta)) return;
      pedidos.current.add(c.ruta);
      consultar(["redonda", c.ruta]).then(ev=>{ const h = ev.find(e=>e.evento==="hecho"); setOndas(o=>({...o, [c.ruta]: h ? { p: h.picos || [], dt: h.dt, inicio: h.inicio || 0 } : { p: [] } })); }).catch(()=>{});
      // (17-12) una imagen (sticker, foto) se ve en su clip tal cual: su «tira» es ella misma, un solo fotograma
      if(pi.tipo==="video" && M.IMAGEN.test(c.ruta)){ const img = new Image();
        img.onload = () => setTiras(t=>({...t, [c.ruta]:{ img, fw: img.naturalWidth, fh: img.naturalHeight, n: 1, dur: 1 }})); img.src = fileUrl(c.ruta); return; }
      if(pi.tipo==="video" && !c.efecto) consultar(["redtira", c.ruta]).then(ev=>{
        const h = (ev.find(e=>e.evento==="hecho")||{}).tira; if(!h) return;
        const img = new Image(); img.onload = () => setTiras(t=>({...t, [c.ruta]:{...h, img}})); img.src = fileUrl(h.jpg);
      }).catch(()=>{});
    }));
  });

  // proxies de los vídeos, de uno en uno (la gráfica los hace en segundos) y en caché
  // (14-11) de TODAS las pistas de vídeo: los planos de encima se leían del original y daban tirones con varias capas
  const rutasVideo = [...new Set(p.pistas.filter(pi=>pi.tipo==="video").flatMap(pi=>pi.clips).map(c=>c.ruta).filter(r=>r && !M.IMAGEN.test(r) && !/\.webm$/i.test(r)))];   // (15-12: los efectos .webm sin proxy: el mp4 perdía la transparencia)
  useEffect(()=>{
    if(!usarProxies) return;
    const q = colaProxy.current;
    rutasVideo.forEach(r=>{ if(!q.pedidos.has(r)){ q.pedidos.add(r); q.cola.push(r); } });
    const siguiente = () => {
      if(q.activos >= 1 || !q.cola.length) return;
      const r = q.cola.shift(); q.activos++;
      consultar(["redproxy", r]).then(ev=>{ const h = ev.find(e=>e.evento==="hecho"); if(h && h.proxy) setProxies(x=>({...x, [r]: h.proxy})); })
        .catch(e=>console.log("proxy", e.message)).finally(()=>{ q.activos--; siguiente(); });
    };
    siguiente();
  });
  const proxiesVista = usarProxies ? proxies : null;
  useEffect(()=>{ if(!jugandoRef.current && vista.current) vista.current.sincronizar(reloj.t, 0); },[proxiesVista]);
  const proxiesListos = rutasVideo.filter(r=>proxies[r]).length;

  // ---- reproducción
  // (16/11, fase 2) la vara PARADA siempre en un fotograma exacto (reproduciendo va continua, con el sonido)
  const ir = t => { t = Math.max(0, Math.min(M.total(pRef.current), t)); if(!jugandoRef.current) t = M.cuantiza(t, fpsRef.current); reloj.poner(t); vista.current && vista.current.sincronizar(t, 0); };
  // los trozos de sonido que usa el proyecto, preparados de antemano (al abrirlo y al cambiarlo, sin esperar)
  useEffect(()=>{ const id = setTimeout(()=>motor.current.precargar(pRef.current, reloj.t), 400); return ()=>clearTimeout(id); },[p]);
  // cambió el proyecto mientras suena (mover, recortar, volumen…): se vuelve a programar desde donde va
  const pPrograma = useRef(null);
  useEffect(()=>{ if(!jugandoRef.current || !motor.current.disponible){ pPrograma.current = p; return; }
    if(pPrograma.current === p) return; pPrograma.current = p;
    const id = setTimeout(()=>motor.current.reprogramar(pRef.current, ondasRef.current), 60); return ()=>clearTimeout(id); },[p]);
  useEffect(()=>()=>motor.current.olvidar(),[]);
  const setJugando = v => { const n = typeof v === "function" ? v(jugandoRef.current) : v; jugandoRef.current = n; setJugandoE(n); };
  useEffect(()=>{
    if(!jugando){ vista.current && vista.current.sincronizar(reloj.t, 0); return; }
    let ant = null, raf;
    if(jugando > 0 && reloj.t >= M.total(pRef.current) - 0.05) reloj.poner(0);
    const mo = motor.current, conMotor = mo.disponible;
    if(conMotor){ mo.reproducir(pRef.current, reloj.t, jugando, ondasRef.current); pPrograma.current = pRef.current; }
    const paso = ahora => {
      const dt = ant === null ? 0 : Math.max(0, Math.min(0.1, (ahora - ant) / 1000)); ant = ahora;
      // (16/11) con el motor de audio, la vara es el instante que ESTÁ SONANDO; sin él, el reloj de siempre
      let t = conMotor ? (mo.tiempo() ?? reloj.t) : reloj.t + dt * jugandoRef.current;
      const tot = M.total(pRef.current);
      if((jugandoRef.current > 0 && t >= tot) || (jugandoRef.current < 0 && t <= 0)){ mo.parar(); ir(Math.max(0, Math.min(tot, t))); setJugando(0); return; }
      const m = vista.current ? vista.current.sincronizar(t, jugandoRef.current) : null;
      if(!conMotor && m != null && Math.abs(m - t) < 0.25 && m >= reloj.t - 0.02) t = m;     // manda el fotograma que se ve
      reloj.poner(t);
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return ()=>{ cancelAnimationFrame(raf); if(conMotor) mo.parar(); };
  },[jugando]);
  /* parar: la vara se queda EXACTAMENTE en el fotograma que se estaba viendo (y la imagen no se mueve),
     en la rejilla de fotogramas del vídeo. Devuelve ese tiempo (las flechas cuentan desde él). */
  const detener = () => {
    if(!jugandoRef.current) return reloj.t;
    // (16/11) con el motor: el instante que sonaba al pulsar (el sonido se corta en el acto); sin él, el fotograma que se veía
    const ts = motor.current.disponible ? motor.current.parar() : null;
    const m = ts == null && vista.current && vista.current.mostrado ? vista.current.mostrado() : null;
    const t = M.cuantiza(ts != null ? ts : (m != null && Math.abs(m - reloj.t) < 0.5 ? m : reloj.t), fpsRef.current);
    setJugando(0); ir(t);
    return t;
  };
  const jugar = () => { if(jugandoRef.current) detener(); else setJugando(1); };
  // (16/11) gancho para las pruebas automáticas (modo de pruebas del Studio): medir sincronía y parada sin tocar la pantalla
  useEffect(()=>{ window.__redPrueba = { M, abrir: n => abrir(n), ir: t => { setJugando(0); ir(t); }, zoom: setZoom, gesto: alGesto, elegir: ids => setSel(new Set(ids)), jugar: v => setJugando(v || 1), detener, t: () => reloj.t, motor: motor.current, vista, p: () => pRef.current }; });
  // (29-12) a pantalla completa (y al volver) el visor se crea de nuevo: en pausa salía en negro hasta darle a reproducir
  useEffect(()=>{ if(!jugandoRef.current && vista.current) vista.current.sincronizar(reloj.t, 0); },[completa]);
  // 8/11 (skimming): el visor enseña otro instante sin mover el cabezal (null = vuelve al cabezal); uno por fotograma
  const skimPend = useRef(null);
  const verEn = t => { const prim = skimPend.current === null; skimPend.current = t == null ? -1 : t; if(!prim) return;
    requestAnimationFrame(()=>{ const x = skimPend.current; skimPend.current = null; if(!vista.current || jugandoRef.current) return; vista.current.sincronizar(x < 0 ? reloj.t : x, 0); }); };

  // ---- meter medios
  const durDe = async m => {
    if(m.dur != null) return {dur:m.dur, video:m.video};
    const ev = await consultar(["redinfo", m.ruta]); const a = (ev.find(e=>e.evento==="hecho")||{}).archivos[0];
    return {dur:a.dur, video:a.video};
  };
  const meter = async (m, tipo, en, pistaId) => {
    let info; try { info = await durDe(m); } catch(e){ toast(e.message); return; }
    if(info.video === false) tipo = "audio";
    avisarSiUsado(m.ruta);
    const imagen = M.IMAGEN.test(m.ruta || "");
    if(imagen || m.sticker) tipo = "video";       // (8/11, fallo: soltada en una pista de audio quedaba muerta)
    let c = imagen ? { id:M.uid(), ruta:m.ruta, nombre:m.nombre, mini:m.ruta, desde:M.TEXTO0, hasta:M.TEXTO0 + 3, dur_src:1e9, en:0, vol:0, silencio:true, imagen:true }
                     : { id:M.uid(), ruta:m.ruta, nombre:m.nombre, mini:m.mini, desde:0, hasta:info.dur, dur_src:info.dur, en:0, vol:1, silencio:false };
    /* (17-12) un STICKER va a su propia pista encima (nunca a la principal ni a la de la cámara), más pequeño que la
       pantalla: un emoji a ~300 px de ancho y 2 s; un meme a un 60 % y, si es foto, 2 s */
    if(m.sticker){
      const esEmoji = /Emojis iPhone/i.test(m.ruta);
      c = {...c, sticker:true, ...(imagen ? {hasta: c.desde + 2} : {}), transform:{...M.TRANS0, escala: esEmoji ? 0.28 : 0.6}};
      // (19-12) un HORARIO (Stickers › Horario): se queda con su configuración, 4 s y casi a lo ancho
      if(m.horario) c = {...c, horario: m.horario, hasta: c.desde + 4, transform:{...M.TRANS0, escala: 0.8}};
    }
    // 31/10: las IMÁGENES y lo que se suelta en una pista de vídeo superpuesta van a una superpuesta (encima)
    const destino = pistaId && pistaId !== "v1" && (pRef.current.pistas.find(x=>x.id===pistaId) || {}).tipo === "video" ? pistaId : null;
    if(tipo === "video" && (imagen || destino || m.sticker)){
      cambiar(prev=>{
        let ps = prev.pistas, id = destino;
        /* (17-12, él: «el sticker se ha puesto en el canal 2, debajo de la cámara; si hay un canal libre, en el libre, y si no,
           uno POR ENCIMA, no por debajo») la pista libre más alta en ese instante (nunca la principal, la de efectos ni una
           con clips enlazados, como la de la cámara); si no hay ninguna, una nueva ENCIMA de todas */
        const t0 = Math.max(0, en == null ? reloj.t : en);
        /* (17-12, 2.º aviso, él: «cuanto más V, más por encima de todo: el emoji salía DETRÁS») solo valen las pistas que
           están por ENCIMA de todo lo que se ve en ese tramo (la libre más cercana a lo de debajo); si no hay, una nueva arriba */
        if(!id){ const vs = ps.filter(x=>x.tipo==="video"), L = M.largo(c);
          const tope = vs.findIndex(x=>x.id==="v1" || (x.nombre!=="Efectos" && M.solapa(x, t0, L)));
          const hay = vs.slice(0, tope < 0 ? vs.length : tope).reverse().find(x=>x.id!=="v1" && x.nombre!=="Efectos" && !x.bloqueada && !M.solapa(x, t0, L));
          if(hay) id = hay.id;
          else { const n = M.nuevaPistaVideo(ps); const i = Math.max(0, ps.findIndex(x=>x.tipo==="video")); ps = [...ps.slice(0, i), {...n, ...(m.sticker ? {nombre: "Stickers"} : {})}, ...ps.slice(i)]; id = n.id; } }
        return {...prev, pistas: M.colocar(ps, {...c, en: Math.max(0, en == null ? reloj.t : en)}, id, "video")};
      });
      return;
    }
    // (16-12) los fps ya no los fija el primer vídeo (los del iPhone dejaban el proyecto a 46 o 120): se eligen arriba, 60 de serie
    const fpsNuevo = null;
    if(tipo === "video"){
      cambiar(prev=>({...prev, ...(fpsNuevo ? {fps: fpsNuevo} : {}), pistas: prev.pistas.map(pi=>pi.id!=="v1" ? pi : {...pi, clips:[...pi.clips, prev.magnetica ? {...c, en: en==null ? Math.max(0,...pi.clips.map(fin)) : en - 0.0005} : M.sinPisar(pi, {...c, en: en==null ? Math.max(0,...pi.clips.map(fin)) : Math.max(0, en)})]})}));
    } else {
      cambiar(prev=>({...prev, pistas: M.colocarAudio(prev.pistas, {...c, en: en==null ? reloj.t : Math.max(0, en)}, pistaId)}));
    }
  };
  // 28/10: meter un texto (el de los títulos dura todo lo que hay; el normal, 3 s) en el cabezal
  const meterTexto = (cual, en, pistaId) => {
    if(!presets){ toast("Cargando los estilos de texto…"); return; }
    const titulo = cual === "titulo";
    const W = pRef.current.ancho || 1080, H = pRef.current.alto || 1920;
    const propio = String(cual || "").startsWith("est:") ? estilosTexto.find(x=>"est:" + x.id === cual) : null;
    // (30-11, 4.23) un texto predefinido trae su estilo (pasado a este lienzo), su texto y lo que dura; antes salía su NOMBRE como texto
    const estilo = propio ? {x: W / 2, y: H / 2, ...estiloTextoPara(propio, W, H)} : {...(titulo ? presets.titulo : presets.normal), x: W / 2, ...(titulo && H > W ? {} : {y: H / 2})};
    const t0 = M.cuantiza(en == null ? reloj.t : en, fps);
    const tot = M.total(pRef.current);
    const dur = propio ? M.durTexto(pRef.current, t0, propio.dur > 0.05 ? propio.dur : 3) : titulo && tot - t0 > 1 ? tot - t0 : 3;
    const c = M.nuevoTexto(propio ? (propio.texto || "Texto") : titulo ? "Título del Short" : "Texto", estilo, t0, dur, titulo ? "titulo" : null);
    if(propio && propio.anima) Object.assign(c, animaDe(propio.anima));
    cambiar(q=>({...q, pistas: M.colocar(q.pistas, c, pistaId, "texto")}));
    setSel(new Set([c.id]));
    setTimeout(()=>{ const ta = document.querySelector(".rd-insp textarea"); if(ta){ ta.focus(); ta.select(); } }, 80);
  };
  // (18-12) un CONTADOR (cronómetro, temporizador o reloj) en el cabezal, en una pista de texto; se cambia en Propiedades
  const meterContador = (modo, estilo, en, pistaId) => {
    const W = pRef.current.ancho || 1080, H = pRef.current.alto || 1920;
    const c = nuevoContador(modo || "sube", estilo || "dorado", M.cuantiza(en == null ? reloj.t : en, fps), W, H);
    cambiar(q=>({...q, pistas: M.colocar(q.pistas, c, pistaId, "texto")}));
    setSel(new Set([c.id]));
    toast(`${c.nombre} en el cabezal (10 s): su duración, lo que se ve y el estilo, en Propiedades`);
  };
  const meterRef = useRef(null); meterRef.current = meter;
  const meterFijo = React.useCallback((m, tipo)=>meterRef.current(m, tipo),[]);
  const textosElegidos = () => todos.filter(c=>est.current.sel.has(c.id) && c.tipo === "texto");
  const cambiarEstilo = (patch, gesto) => {
    const ids = new Set(textosElegidos().map(c=>c.id)); if(!ids.size) return;
    const f = q => ({...q, pistas: q.pistas.map(pi=>pi.tipo!=="texto" || pi.bloqueada ? pi : {...pi, clips: pi.clips.map(c=>ids.has(c.id) ? {...c, estilo:{...c.estilo, ...patch}} : c)})});
    if(gesto) alGesto("durante", f(pRef.current)); else cambiar(f);
  };
  const cambiarTexto = v => {
    const ids = new Set(textosElegidos().map(c=>c.id)); if(!ids.size) return;
    if(!gesto.current) alGesto("inicio");
    alGesto("durante", {...pRef.current, pistas: pRef.current.pistas.map(pi=>pi.tipo!=="texto" ? pi : {...pi, clips: pi.clips.map(c=>ids.has(c.id) ? {...c, texto:v, nombre:v.split("\n")[0] || "Texto"} : c)})});
  };
  const pistaSubs = p.pistas.find(x=>x.tipo==="subtitulos");
  // (17/11, él: "pone que la pista principal está vacía, pero no es verdad"): la biblioteca no se redibuja de más y su panel
  // se quedaba con este botón de cuando el proyecto aún estaba vacío; ahora va por estable() y lee el proyecto actual
  const generarSubs = async () => {
    // (4.25) la pista que se escucha: la elegida en el panel (p.subs_pista) o la principal
    const pistaSubs = pRef.current.pistas.find(x=>x.tipo==="subtitulos"), oidas = pistasEscuchadas(pRef.current);
    if(!oidas.some(pi=>pi.clips.some(c=>c.ruta && !c.imagen && !c.efecto))){ toast((oidas.length === 1 ? etiquetaPista(pRef.current, oidas[0]) + " está vacía" : "Las pistas elegidas están vacías") + ": no hay nada que escuchar. Elige otra en «Escuchar»"); return; }
    if(pistaSubs && !window.confirm("Ya hay subtítulos. ¿Volver a generarlos? (los cambios a mano en sus tarjetas se pierden; Ctrl+Z los recupera)")) return;
    const r = await window.studioFS.redGuardarTmp({...pRef.current, nombre: pRef.current.nombre || "Sin título"}); if(r.error){ toast(r.error); return; }
    tareaDe.current = { clave: claveProy.current, nombre: enDisco.current };
    try { await lanzar(["redsubs", r.ruta, (pistaSubs && pistaSubs.plantilla) || subsPid, String(subsMax), ...(subsIa ? ["--ia", ...(subsCtx.trim() ? ["--contexto", subsCtx.trim()] : [])] : [])]); } catch(e){ toast(e.message); }
  };
  /* 30-11 (4.25, él: «que en los subtítulos se pueda seleccionar la pista a la que le quieras hacer los subtítulos»: su
     cara y su voz van en V2 y el fondo en V1). Se guarda en el proyecto (p.subs_pista); sin elegir, la principal. */
  /* 15-12 (él: «que haya una opción de escuchar todas, o elegir varias pistas: en el V1 el audio normal y en el V2 voz en
     off; quiero que los subtítulos salgan de los dos»): subs_pista = un id, una lista de ids o "*" (todas las que suenan) */
  const pistasEscuchadas = q => { const sp = q.subs_pista, so = q.pistas.filter(x=>x.tipo==="video" || x.tipo==="audio");
    const l = sp === "*" ? so.filter(x=>!x.muda && x.clips.some(c=>c.ruta && !c.imagen && !c.efecto)) : so.filter(x=>(Array.isArray(sp) ? sp : [sp]).includes(x.id));
    return l.length ? l : q.pistas.filter(x=>x.id==="v1"); };
  const idsOir = q => q.subs_pista === "*" ? "*" : pistasEscuchadas(q).map(x=>x.id);
  const etiquetaPista = (q, pi) => { const de = q.pistas.filter(x=>x.tipo===pi.tipo), i = de.indexOf(pi);
    return (pi.tipo==="video" ? "V" + (de.length - i) : "A" + (i + 1)) + (pi.id==="v1" ? " (principal)" : pi.nombre && !/^(Vídeo|Audio) \d+$/.test(pi.nombre) ? " · " + pi.nombre : ""); };
  // (memorizada: la Biblioteca solo se repinta si cambian las pistas, no en cada arrastre)
  const firmaOir = p.pistas.filter(x=>x.tipo==="video" || x.tipo==="audio").map(x=>x.id + ":" + x.nombre + ":" + x.clips.filter(c=>c.ruta && !c.imagen && !c.efecto).length).join("|");
  const pistasEscuchables = useMemo(()=>p.pistas.filter(x=>(x.tipo==="video" || x.tipo==="audio") && (x.clips.some(c=>c.ruta && !c.imagen && !c.efecto) || x.id==="v1"))
    .map(x=>({ id: x.id, et: (n => etiquetaPista(p, x) + " · " + n + (n === 1 ? " clip" : " clips"))(x.clips.filter(c=>c.ruta && !c.imagen && !c.efecto).length) })), [firmaOir]);
  // (lo elegido, estable entre repintados para no repintar la Biblioteca)
  const oirFirma = JSON.stringify(idsOir(p)), oirActual = useMemo(()=>JSON.parse(oirFirma), [oirFirma]);
  const cambiarPistaSubs = (patch, gesto) => {
    const f = q => ({...q, pistas: q.pistas.map(x=>x.tipo!=="subtitulos" ? x : {...x, ...patch(x)})});
    if(gesto) alGesto("durante", f(pRef.current)); else cambiar(f);
  };
  /* (30-11, 4.23, él: «ajusté un subtítulo y no pude guardarlo como predefinido») la plantilla se guarda con el estilo de la
     pista y, si se guarda desde una tarjeta, con el sitio y tamaño propios de esa tarjeta encima. Queda como la elegida:
     los próximos subtítulos se generan ya así. */
  const guardarPlantillaSubs = async (nombre, extra, idTarjeta) => {
    const ps = pRef.current.pistas.find(x=>x.tipo==="subtitulos"); if(!ps){ toast("No hay subtítulos"); return; }
    const estilo = {...(ps.estilo || {}), ...(extra || {})};
    try { const h = await deHecho(["redsubsguardar", nombre, ps.plantilla || subsPid, JSON.stringify(estilo), String(subsMax)]);
      setSubsInfo(h); setSubsPid(h.id);
      cambiar(q=>({...q, pistas: q.pistas.map(x=>x.tipo!=="subtitulos" ? x : {...x, plantilla:h.id, estilo:{},
        clips: idTarjeta ? x.clips.map(c=>{ if(c.id!==idTarjeta) return c; const { pos, ...r } = c; return r; }) : x.clips})}));
      toast(`Plantilla «${nombre}» guardada y elegida: los próximos subtítulos se generan ya así`); } catch(e){}
  };
  const cambiarTarjeta = v => {
    const s = est.current.sel;
    if(!gesto.current) alGesto("inicio");
    alGesto("durante", {...pRef.current, pistas: pRef.current.pistas.map(pi=>pi.tipo!=="subtitulos" ? pi : {...pi, clips: pi.clips.map(c=>s.has(c.id) ? M.retextoTarjeta(c, v) : c)})});
  };
  const meterArchivos = async () => {
    for(const r of await window.studioFS.redElegirArchivos()){
      try { const ev = await consultar(["redinfo", r]); const a = (ev.find(e=>e.evento==="hecho")||{}).archivos[0];
            await meter({ruta:r, nombre:a.nombre, dur:a.dur, video:a.video}, a.video ? "video" : "audio"); }
      catch(e){ toast(e.message); }
    }
  };

  // ---- operaciones (sobre lo elegido; sin selección, lo que pisa el cabezal en la principal)
  const objetivos = () => {
    const t = reloj.t, bajo = todos.filter(c=>t > c.en + 0.01 && t < fin(c) - 0.01 && !pRef.current.pistas.find(x=>x.id===c.pista).bloqueada);
    const e = bajo.filter(c=>est.current.sel.has(c.id));
    return new Set((e.length ? e : bajo.filter(c=>c.pista==="v1")).map(c=>c.id));
  };
  const dividir = () => { const ids = objetivos(); if(ids.size) cambiar(q=>M.dividir(q, ids, M.cuantiza(reloj.t, fps))); };
  const dividirEn = (id, t) => cambiar(q=>M.dividir(q, new Set([id]), t));
  const borrarLado = izq => {
    const ids = objetivos(); if(!ids.size) return;
    const c0 = todos.find(c=>ids.has(c.id) && c.pista==="v1");
    cambiar(q=>M.borrarLado(q, ids, M.cuantiza(reloj.t, fps), izq));
    if(izq && c0 && pRef.current.magnetica) setTimeout(()=>ir(c0.en), 0);
  };
  // 17-12 (él: «el clip de la cámara tiene que ir enlazado con el clip entero»): Ctrl+L enlaza, Ctrl+Shift+L desenlaza
  const enlazarSel = () => { const s = est.current.sel; if(s.size < 2){ toast("Elige los clips que quieres enlazar (la cámara y el vídeo de debajo, o todos con Ctrl+A)"); return; }
    let n = 0; cambiar(q=>{ const [r, k] = M.enlazarElegidos(q, s); n = k; return r; });
    toast(n > 1 ? `${n} parejas enlazadas: cada trozo se corta, se recorta, se mueve y se borra con su pareja (Ctrl+Shift+L para desenlazar)` : n ? "Enlazados: se cortan, se recortan, se mueven y se borran juntos (Ctrl+Shift+L para desenlazar)" : "No hay nada que enlazar"); };
  const desenlazarSel = () => { const s = est.current.sel; let n = 0; cambiar(q=>{ const [r, k] = M.desenlazar(q, s); n = k; return r; }); toast(n ? "Desenlazados: ahora cada uno va por su cuenta" : "Lo elegido no estaba enlazado"); };
  // (17-12) con «Conectados» encendido, borrar un clip de la principal se lleva sus subtítulos y efectos de sonido
  const conSusConectados = s => { if(!conectadosRef.current) return s; const c = M.conectadosDe(pRef.current, s);
    if(c.size){ const nS = todos.filter(x=>c.has(x.id) && x.tipo==="sub").length; toast(`Borrados también ${nS ? nS + " subtítulo" + (nS > 1 ? "s" : "") : ""}${nS && c.size - nS ? " y " : ""}${c.size - nS ? (c.size - nS) + " efecto" + (c.size - nS > 1 ? "s" : "") + " de sonido" : ""} que tenía encima (Ctrl+Z para deshacer)`); }
    return new Set([...s, ...c]); };
  const eliminar = () => { const s = est.current.sel; if(!s.size) return; const s2 = conSusConectados(s); cambiar(q=>M.eliminar(q, s2)); setSel(new Set()); };
  // 8/11 (Premiere «Ripple Delete», CapCut): borrar y cerrar el hueco (Shift+Supr) · cerrar los huecos de una pista
  const eliminarCerrando = () => { const s = est.current.sel; if(!s.size) return; const s2 = conSusConectados(s); cambiar(q=>M.borrarCerrando(q, s2)); setSel(new Set()); };
  const cerrarHuecos = ids => { cambiar(q=>M.cerrarHuecos(q, ids)); toast("Huecos cerrados (Ctrl+Z para deshacer)"); };
  // 8/11 (Premiere «Track Select Forward», A): todo lo que hay del cabezal a la derecha, para correrlo de golpe
  const elegirDesdeAqui = t => { const n = M.desdeAqui(pRef.current, t); setSel(n); toast(n.size + " elementos del cabezal en adelante: arrástralos" + (pRef.current.magnetica ? " (la principal magnética se queda)" : "")); };
  // (22-12) el clip enlazado se copia y se duplica CON su pareja (antes salía el vídeo sin su cámara)
  const copiar = cortar => { if(!est.current.sel.size) return; const s = M.conEnlazados(pRef.current, est.current.sel); setPorta(todos.filter(c=>s.has(c.id)).sort((a,b)=>a.en-b.en)); if(cortar) eliminar(); };
  const pegar = (cs, tras) => { cs = cs || est.current.porta; if(!cs.length) return; let nuevos = []; cambiar(q=>{ const [r, n] = M.pegar(q, cs, reloj.t, tras); nuevos = n; return r; }); setSel(new Set(nuevos)); };
  const duplicar = () => { const s = M.conEnlazados(pRef.current, est.current.sel); if(s.size) pegar(todos.filter(c=>s.has(c.id)).sort((a,b)=>a.en-b.en), true); };
  const silenciar = () => { const s = est.current.sel; if(!s.size) return; const m = todos.filter(c=>s.has(c.id)).every(c=>c.silencio);
    cambiar(q=>({...q, pistas: q.pistas.map(pi=>pi.bloqueada ? pi : ({...pi, clips: pi.clips.map(c=>s.has(c.id) ? {...c, silencio:!m} : c)}))})); };
  const extraer = () => { const s = est.current.sel; if(s.size) { cambiar(q=>M.extraerAudio(q, s)); toast("Audio extraído a una pista (el vídeo se queda mudo)"); } };
  // v3.14.1: Alt+← / Alt+→ empujan lo elegido de las pistas de audio un fotograma (Shift: 10), para cuadrar un SFX
  const empujar = d => {
    const s = est.current.sel; if(!s.size) return;
    const q0 = pRef.current;
    // (8/11, fallo: dos SFX elegidos y pegados se separaban) se comprueba solo contra los que NO se mueven
    let cambio = false, choca = false;
    const nuevo = {...q0, pistas: q0.pistas.map(pi=>pi.id==="v1" || pi.bloqueada ? pi : {...pi, clips: pi.clips.map(c=>{
      if(!s.has(c.id)) return c;
      const en = Math.max(0, M.cuantiza(c.en + d, fps));
      if(M.solapa({clips: pi.clips.filter(x=>!s.has(x.id))}, en, largo(c))) choca = true;
      if(en !== c.en) cambio = true;
      return {...c, en};
    })})};
    if(!cambio || choca) return;
    cambiar(()=>nuevo);
  };
  const marcador = () => { const t = M.cuantiza(reloj.t, fps), ms = pRef.current.marcadores||[], cerca = ms.find(m=>Math.abs(M.mt(m)-t) < 0.05);
    cambiar(q=>({...q, marcadores: cerca!=null ? ms.filter(m=>m!==cerca) : [...ms, {t, nombre:"", color:"#60a5fa"}].sort((a,b)=>M.mt(a)-M.mt(b))})); };
  // (8/11) el nombre y el color de un marcador (desde la lista de Propiedades)
  const cambiarMarcador = (k, patch, enGesto) => { const f = q => ({...q, marcadores:(q.marcadores||[]).map((m, j)=>j!==k ? m : {...(typeof m === "number" ? {t:m, nombre:"", color:"#60a5fa"} : m), ...patch})});
    if(enGesto){ if(!gesto.current) alGesto("inicio"); alGesto("durante", f(pRef.current)); } else cambiar(f); };
  const accionPista = (que, id) => que === "principal"
    ? (cambiar(q=>M.hacerPrincipal(q, id)), setTimeout(()=>{ if(!jugandoRef.current) ir(reloj.t); }, 60), toast("Esta es ahora la pista principal: la que se exporta como base, la que escuchan los subtítulos (si no eliges otra) y a la que van pegados los clips conectados. Ctrl+Z para deshacer"))
    : cambiar(q=>({...q, pistas: que==="quitar" ? q.pistas.filter(x=>x.id!==id) : q.pistas.map(x=>x.id===id ? {...x, [que]:!x[que]} : x)}));
  // 31/10: un EFECTO (vídeo con transparencia) en una pista superpuesta «Efectos» de arriba; con su sonido,
  // además, su SFX en una pista de audio (cada uno por su lado: se mueven y se borran por separado)
  // 31/10: la VOZ (texto a voz) en una pista de audio, en el cabezal, con su velocidad y tono; y el sonido
  // de un clip con la voz mejorada y/o aislada (clon/locucion.py)
  const deHecho = async args => { try { return (await consultar(args)).find(e=>e.evento==="hecho") || {}; } catch(e){ toast(e.message); throw e; } };
  const generarVoz = (voz, texto) => deHecho(["redtts", voz, texto]);
  /* 17-12 · DICTAR: lo grabado va a un archivo, el clon lo pasa por Whisper y Claude lo corrige con el contexto (como el
     dictado de Claude). En subtítulos, el texto dictado manda y cada palabra conserva su momento (M.repartirDictado) */
  const transcribir = async (bytes, ctx) => {
    const g = await window.studioFS.redDictado(bytes); if(!g || g.error){ toast((g && g.error) || "No se pudo guardar lo grabado"); return null; }
    toast("Escuchando lo que has dictado…");
    try { const h = await deHecho(["reddictar", g.ruta, JSON.stringify(ctx)]);
      if(!h.texto) toast("No he oído nada: prueba otra vez más cerca del micro"); return h.texto || null; } catch(e){ return null; }
  };
  const ctxDe = (cs, tipo) => { const antes = cs.map(c=>c.texto || "").join(" ").slice(-1500);
    const oido = tipo === "texto" ? M.palabrasLinea(pRef.current).filter(w=>cs.some(c=>w.a >= c.en - 0.3 && w.a < fin(c) + 0.3)).map(w=>w.w).join(" ").slice(-1500) : "";
    return { antes, oido, tipo, ia: true }; };
  const dictarSubs = (ids, texto) => { const t = M.textoParaSubs(texto); let n = 0;
    cambiar(q=>{ const [r, k] = M.repartirDictado(q, ids, t); n = k; return r; });
    toast(`Dictado puesto: ${t.split(/\s+/).filter(Boolean).length} palabras, ${n} en su momento exacto y el resto repartidas entre ellas (Ctrl+Z para deshacer)`); };
  const botonDictar = (cs, tipo, poner) => <Dictar transcribir={transcribir} contexto={ctxDe(cs, tipo)}
    onTexto={(t, err)=>{ if(err){ toast(err); return; } if(t) poner(t); }}/>;
  const procesarVoz = (ruta, mejorar, aislar) => deHecho(["redvozproc", ruta, String(mejorar), aislar ? "si" : "no"]);
  const meterVoz = (m, velocidad, tono, aviso) => {
    const c = { id:M.uid(), ruta:m.ruta, nombre:m.nombre, desde:0, hasta:m.dur, dur_src:m.dur, en:reloj.t, vol:1, silencio:false,
                ...(Math.abs(velocidad - 1) > 0.001 ? {velocidad} : {}), ...(tono ? {tono:true} : {}) };
    cambiar(prev=>({...prev, pistas: M.colocarAudio(prev.pistas, c, null)}));
    toast(aviso || "Voz añadida en el cabezal");
  };
  const meterEfecto = async (e, conSonido, en, pistaId) => {
    const t0 = M.cuantiza(en == null ? reloj.t : en, fps);
    let r;
    try { toast(`Preparando «${e.nombre}»…`); const ev = await consultar(["redefecto", e.id, String(pRef.current.ancho || 1080), String(pRef.current.alto || 1920)]); r = ev.find(x=>x.evento==="hecho"); }
    catch(x){ toast(x.message); return; }
    const c = { id:M.uid(), ruta:r.ruta, nombre:e.nombre, efecto:e.id, desde:0, hasta:r.dur, dur_src:r.dur, en:t0, vol:0, silencio:true };
    cambiar(q=>{
      let ps = q.pistas, id = pistaId && (ps.find(x=>x.id===pistaId) || {}).tipo === "video" && pistaId !== "v1" ? pistaId : null;
      if(!id){ const hay = ps.find(x=>x.tipo==="video" && x.nombre==="Efectos"); if(hay) id = hay.id; else { const n = {...M.nuevaPistaVideo(ps), nombre:"Efectos"}; const i = ps.findIndex(x=>x.tipo==="video"); ps = [...ps.slice(0, i), n, ...ps.slice(i)]; id = n.id; } }
      ps = M.colocar(ps, c, id, "video");
      if(conSonido && e.sfx) ps = M.colocarAudio(ps, { id:M.uid(), ruta:e.sfx, nombre:e.sfx_nombre, desde:0, hasta:e.sfx_dur || 1.5, dur_src:e.sfx_dur || 1.5, en:t0, vol:1, silencio:false }, null);
      return {...q, pistas: ps};
    });
  };
  const anadirPista = () => cambiar(q=>({...q, pistas:[...q.pistas, M.nuevaPistaAudio(q.pistas)]}));
  // (17-12) la pista nueva, encima de todas
  const anadirPistaVideo = () => cambiar(q=>{ const i = Math.max(0, q.pistas.findIndex(x=>x.tipo==="video")); return {...q, pistas:[...q.pistas.slice(0, i), M.nuevaPistaVideo(q.pistas), ...q.pistas.slice(i)]}; });
  const quitarAire = async () => {
    const cs = v1 ? v1.clips : []; if(!cs.length) return;
    const aires = {};
    try { for(const r of [...new Set(cs.map(c=>c.ruta))]){ const ev = await consultar(["redaire", r]); aires[r] = (ev.find(e=>e.evento==="hecho")||{}).aire || []; } }
    catch(e){ toast(e.message); return; }
    let n = 0; cambiar(q=>{ const [r, k] = M.quitarAire(q, aires); n = k; return r; });
    toast(n ? `Aire quitado en ${n} sitio${n!==1?"s":""} (Ctrl+Z para deshacer)` : "No hay silencios largos que quitar");
  };
  // 31/10: cambiar UN clip entero (transformar, velocidad, tiempos); con `gesto`, dentro de un arrastre
  // (8/11) cambiar tiempos desde las propiedades: tampoco puede quedar encima de otro de su pista
  const cambiarTiempos = n => { const pi = pRef.current.pistas.find(x=>x.clips.some(c=>c.id===n.id));
    if(pi && !(pi.id==="v1" && pRef.current.magnetica) && M.solapa(pi, n.en, largo(n), n.id)){ toast("Ahí se monta encima de otro clip de su pista"); repintar(x=>x+1); return; }
    cambiarClip(n); };
  /* 17-12: los EFECTOS de un clip enlazado van también en su pareja (él: «que tiemble la pantalla»: el juego y su cámara
     a la vez, con el mismo temblor, que sale igual porque empiezan en el mismo sitio) */
  const cambiarClipFx = (n, gesto) => {
    const f = q => { const ids = new Set(n.enlace ? M.todos(q).filter(x=>x.enlace===n.enlace && x.id!==n.id && Math.abs(x.en - n.en) < 0.02).map(x=>x.id) : []);
      const fxKf = Object.fromEntries(Object.entries(n.kf || {}).filter(([k])=>k.startsWith("fx_")));
      return {...q, pistas: q.pistas.map(pi=>pi.bloqueada ? pi : {...pi, clips: pi.clips.map(c=>{
        if(c.id === n.id){ const x = {...n}; delete x.pista; return x; }
        if(!ids.has(c.id)) return c;
        const kf = Object.fromEntries(Object.entries(c.kf || {}).filter(([k])=>!k.startsWith("fx_")));
        const y = {...c, kf: {...kf, ...fxKf}}; if(n.fx) y.fx = {...n.fx}; else delete y.fx; return y; })})}; };
    if(gesto) alGesto("durante", f(pRef.current)); else cambiar(f);
  };
  const cambiarClip = (n, gesto) => {
    const f = q => ({...q, pistas: q.pistas.map(pi=>!pi.bloqueada && pi.clips.some(c=>c.id===n.id) ? {...pi, clips: pi.clips.map(c=>{ if(c.id!==n.id) return c; const x = {...n}; delete x.pista; return x; })} : pi)});
    if(gesto) alGesto("durante", f(pRef.current)); else cambiar(f);
  };
  /* 8/11 (fase 3, RASTREO de movimiento, After Effects/DaVinci): un clip superpuesto (logo, imagen, vídeo) sigue lo que
     tiene debajo en la principal: se pone encima de la cosa al principio del clip y se pulsa «Seguir lo de debajo»; sus
     fotogramas clave de posición (x, y) salen del rastreo (clon/rastreo.py). */
  const [rastreando, setRastreando] = useState(false);
  // (16-12) «Igualar el volumen»: el clip de referencia y si se está eligiendo en la línea de tiempo
  const [refVol, setRefVol] = useState(null);
  const [eligiendoRef, setEligiendoRef] = useState(false);
  const rastrear = async c => {
    const q = pRef.current, W = q.ancho || 1080, H = q.alto || 1920, v1p = q.pistas.find(x=>x.id==="v1");
    const cv = v1p && v1p.clips.find(x=>c.en >= x.en - 0.01 && c.en < fin(x) - 0.05);
    if(!cv || cv.imagen){ toast("Al principio de este clip no hay vídeo en la pista principal que seguir"); return; }
    let info; try { info = ((await consultar(["redinfo", cv.ruta])).find(e=>e.evento==="hecho") || {}).archivos[0]; } catch(e){ toast(e.message); return; }
    const sw = info && info.ancho, sh = info && info.alto; if(!sw || !sh){ toast("No sé el tamaño de ese vídeo"); return; }
    const base = tRelV => { const f = Math.min(W / sw, H / sh) * M.valorEn(cv, "escala", tRelV); return { f, ox: W / 2 + M.valorEn(cv, "x", tRelV), oy: H / 2 + M.valorEn(cv, "y", tRelV) }; };
    const tA = c.en, tB = Math.min(fin(c), fin(cv)), b0 = base(tA - cv.en);
    const sx = (W / 2 + M.valorEn(c, "x", 0) - b0.ox) / b0.f + sw / 2, sy = (H / 2 + M.valorEn(c, "y", 0) - b0.oy) / b0.f + sh / 2;
    if(sx < 0 || sy < 0 || sx > sw || sy > sh){ toast("El centro del clip está fuera del vídeo de debajo: ponlo encima de lo que quieras seguir"); return; }
    setRastreando(true); toast("Siguiendo el movimiento…");
    try {
      const r = await deHecho(["redrastreo", cv.ruta, String(M.local(cv, tA)), String(M.local(cv, tB)), String(sx), String(sy)]);
      const kx = [], ky = [], ps = r.puntos || [];
      ps.forEach(([st, px, py], i)=>{ if(i % 2 && i !== ps.length - 1) return;            // (unos 7 por segundo: de sobra y editable)
        const t = cv.en + (st - cv.desde) / M.vel(cv), b = base(t - cv.en), rel = +(t - c.en).toFixed(4);
        kx.push([rel, +(b.ox + (px - sw / 2) * b.f - W / 2).toFixed(1), "lineal"]); ky.push([rel, +(b.oy + (py - sh / 2) * b.f - H / 2).toFixed(1), "lineal"]); });
      const ya = M.todos(pRef.current).find(x=>x.id===c.id);
      if(ya && kx.length > 1){ cambiarClip({...ya, kf:{...(ya.kf || {}), x:kx, y:ky}}); const flojos = ps.filter(x=>x[3] < 0.5).length;
        toast(`Rastreo hecho: ${kx.length} puntos de posición${flojos ? ` (en ${flojos} momentos se perdió y se quedó quieto; retócalo en la curva)` : ""}. Ctrl+Z para deshacer`); }
    } catch(e){} finally { setRastreando(false); }
  };
  /* 8/11 (él: «una opción para seguir la cara y colocarla siempre en el punto que el usuario elija»): los ojos de quien
     sale en el clip (clon/cara.py, cada 0,2 s y suavizados) quedan en el punto elegido del lienzo. «Seguir»: fotogramas
     clave de x/y; «fijo»: un solo encuadre (con el percentil 65 de la altura de los ojos, como el montaje de Carental).
     La ampliación, la justa para que no asome borde (o la que él diga). */
  const [haciendoCara, setHaciendoCara] = useState(false);
  const seguirCara = async (c, { px, py, modo, escala }) => {
    const q = pRef.current, W = q.ancho || 1080, H = q.alto || 1920;
    setHaciendoCara(true); toast("Buscando la cara…");
    try {
      const r = await deHecho(["redcara", c.ruta, String(c.desde), String(c.hasta)]);
      let ps = r.puntos || [];
      // (el tamaño tal como se ve, con el giro del móvil: redinfo da el del archivo, 1920×1080 en un vertical)
      const sw = r.ancho, sh = r.alto; if(!sw || !sh){ toast("No sé el tamaño de ese vídeo"); return; }
      if(!ps.length){ toast("No se ve ninguna cara en este clip"); return; }
      const f = Math.min(W / sw, H / sh);
      if(modo === "fijo"){ const ys = ps.map(x=>x[2]).sort((a,b)=>a-b), xs = ps.map(x=>x[1]).sort((a,b)=>a-b);
        ps = [[c.desde, xs[Math.floor(xs.length / 2)], ys[Math.floor(0.65 * (ys.length - 1))]]]; }
      // posición para que el punto (xf, yf) del vídeo quede en (px, py) con ampliación S, sin que asome borde
      const pos = (xf, yf, S) => { const dw = sw * f * S, dh = sh * f * S;
        const lx = dw >= W - 0.5 ? (dw - W) / 2 : Infinity, ly = dh >= H - 0.5 ? (dh - H) / 2 : Infinity;
        const X = px * W - W / 2 - (xf - 0.5) * dw, Y = py * H - H / 2 - (yf - 0.5) * dh;
        return { X: Math.max(-lx, Math.min(lx, X)), Y: Math.max(-ly, Math.min(ly, Y)), ok: Math.abs(X) <= lx + 1 && Math.abs(Y) <= ly + 1 }; };
      // la ampliación justa: la menor con la que el 80 % de los momentos quedan en su sitio (como mucho 140 %; si se
      // mueve mucho de lado a lado, en los extremos la cara llega hasta el borde y ahí se queda)
      let S = escala;
      if(!S){ S = 1.4; for(let s = 1; s <= 1.4001; s += 0.01) if(ps.filter(([, x, y])=>pos(x, y, s).ok).length >= Math.ceil(0.8 * ps.length)){ S = s; break; } }
      S = +S.toFixed(3);
      const ya = M.todos(pRef.current).find(x=>x.id===c.id) || c, kf = {...(ya.kf || {})};
      delete kf.escala; delete kf.x; delete kf.y;
      if(ps.length === 1){ const p0 = pos(ps[0][1], ps[0][2], S);
        cambiarClip({...ya, transform:{...(ya.transform || {}), escala:S, x:+p0.X.toFixed(1), y:+p0.Y.toFixed(1)}, kf});
      } else {
        const kx = [], ky = [];
        ps.forEach(([st, x, y])=>{ const rel = +((st - c.desde) / M.vel(c)).toFixed(4), p0 = pos(x, y, S);
          kx.push([rel, +p0.X.toFixed(1), "lineal"]); ky.push([rel, +p0.Y.toFixed(1), "lineal"]); });
        cambiarClip({...ya, transform:{...(ya.transform || {}), escala:S}, kf:{...kf, x:kx, y:ky}});
      }
      const nada = r.vistos < r.pedidos * 0.5;
      toast(`${modo === "fijo" ? "Encuadrado" : "Siguiendo la cara"}: ampliación ${Math.round(S * 100)} %${nada ? ` (solo se vio la cara en ${r.vistos} de ${r.pedidos} momentos)` : ""}. Ctrl+Z para deshacer`);
    } catch(e){} finally { setHaciendoCara(false); }
  };
  // ---- copiar y pegar atributos (Ctrl+Alt+C / Ctrl+Alt+V)
  /* (8/11) también de textos y (19/11) del sitio de un subtítulo. 30-11 (4.23, él: «ahora se copian apartado por apartado y
     clip por clip, y es un auténtico coñazo»): se copia el clip ENTERO y se pega de una vez en todos los elegidos (o en toda
     su pista), eligiendo los apartados en el recuadro de Propiedades (src/editor/Atributos.jsx). Ctrl+Alt+V pega los
     marcados; Ctrl+Alt+Shift+V, solo el sitio y el tamaño. */
  const portaAtrib = useRef(null);
  const [marcadosAtrib, setMarcadosAtrib] = useState([]);
  const copiarAtributos = () => {
    const s = est.current.sel, c = M.todos(pRef.current).find(x=>s.has(x.id) && claseDe(x));
    if(!c){ toast("Elige el clip del que copiar"); return; }
    const pa = copiarDe(c); portaAtrib.current = pa;
    setMarcadosAtrib(pa.con.length ? pa.con.filter(x=>x !== "velocidad") : []);
    toast(`Atributos de «${pa.de}» copiados${pa.con.length ? "" : " (los tiene todos de serie)"}: elige los clips y pulsa «Pegar» en Propiedades (Ctrl+Alt+V)`);
    repintar(x=>x+1);
  };
  const pegarAtributos = (solo, enPista, ids) => {
    const pa = portaAtrib.current, s = est.current.sel;
    if(!pa){ toast("Primero copia los atributos de un clip (Ctrl+Alt+C o clic derecho)"); return; }
    const aps = ids || (solo ? (pa.clase === "clip" ? ["transformar"] : pa.clase === "texto" ? ["sitio"] : ["pos"]) : marcadosAtrib);
    if(!aps.length){ toast("Marca algún apartado que pegar"); return; }
    const pistasSel = new Set(M.todos(pRef.current).filter(c=>s.has(c.id)).map(c=>c.pista));
    let n = 0;
    cambiar(q=>({...q, pistas: q.pistas.map(pi=>pi.bloqueada ? pi : ({...pi, clips: pi.clips.map(c=>{
      if(!(enPista ? pistasSel.has(pi.id) : s.has(c.id)) || c.id === pa.id) return c;
      const x = pegarEn(c, pa, aps); if(!x) return c;
      n++; return x;
    })}))}));
    const que = pa.clase === "sub" ? "subtítulos" : pa.clase === "texto" ? "textos" : "clips";
    toast(n ? `${solo ? "Sitio y tamaño" : "Atributos"} de «${pa.de}» pegados en ${n} ${n > 1 ? que : que.slice(0, -1)}` : `Elige los ${que} en los que pegarlo`);
  };
  // cuántos reciben lo copiado: los elegidos y los de su pista
  const destinosAtrib = enPista => { const pa = portaAtrib.current; if(!pa) return 0; const ts = M.todos(p), s = sel;
    const pistasSel = new Set(ts.filter(c=>s.has(c.id)).map(c=>c.pista));
    return ts.filter(c=>(enPista ? pistasSel.has(c.pista) : s.has(c.id)) && c.id !== pa.id && claseDe(c) === pa.clase && !(p.pistas.find(x=>x.id===c.pista) || {}).bloqueada).length; };
  // ---- máscaras predefinidas (30-11, 4.23): guardar la del clip y ponerla con un clic en los elegidos
  const guardarMascaraPredef = (c, nombre, conTrans) => {
    if(!c.mascara){ toast("Este clip no tiene máscara"); return; }
    const W = pRef.current.ancho || 1080, H = pRef.current.alto || 1920, t = c.transform || {};
    const pre = { id: idNuevo(), nombre, W, H, mascara: copiaP(c.mascara),
      ...(conTrans ? { transform: { escala: t.escala ?? 1, x: t.x || 0, y: t.y || 0, rot: t.rot || 0 } } : {}) };
    const ya = (predef.mascaras || []).some(x=>x.nombre === nombre);
    ponerPredef("mascaras", [...(predef.mascaras || []).filter(x=>x.nombre !== nombre), pre]);
    toast(`Máscara «${nombre}» ${ya ? "reemplazada" : "guardada"}: sale en «Tus máscaras» en cualquier vídeo`);
  };
  const aplicarMascaraPredef = pre => {
    const s = est.current.sel, W = pRef.current.ancho || 1080, H = pRef.current.alto || 1920;
    let n = 0;
    cambiar(q=>({...q, pistas: q.pistas.map(pi=>pi.tipo !== "video" || pi.bloqueada ? pi : {...pi, clips: pi.clips.map(c=>{ if(!s.has(c.id) || !c.ruta || c.efecto) return c; n++; return ponerMascara(c, pre, W, H); })})}));
    toast(n ? `Máscara «${pre.nombre}» puesta en ${n} clip${n > 1 ? "s" : ""}${pre.transform ? " (con su sitio y tamaño)" : ""} · Ctrl+Z para deshacer` : "Elige los clips de vídeo en los que ponerla");
    if(n) setPestInsp("mascara");
  };
  const quitarMascaraPredef = id => ponerPredef("mascaras", (predef.mascaras || []).filter(x=>x.id !== id));
  // ---- el volumen con puntos clave (◆): con puntos, mover la barra cambia el del cabezal (o pone uno)
  const tRelDe = c => Math.max(0, Math.min(M.largo(c), reloj.t - c.en));
  const ponerVol = (c, v, gesto) => {
    const kf = (c.kf || {}).vol;
    if(kf && kf.length){
      const t = +tRelDe(c).toFixed(4), i = kf.findIndex(x=>Math.abs(x[0] - t) < 0.02);
      const n = i >= 0 ? kf.map((x, j)=>j === i ? [x[0], v, x[2]] : x) : [...kf, [t, v, "lineal"]].sort((a,b)=>a[0]-b[0]);
      cambiarClip({...c, kf:{...(c.kf || {}), vol:n}}, gesto);
    } else cambiarClip({...c, vol:v}, gesto);
  };
  const alternarKfVol = c => {
    const kf = (c.kf || {}).vol || [], t = +tRelDe(c).toFixed(4), ya = kf.find(x=>Math.abs(x[0] - t) < 0.02);
    const n = ya ? kf.filter(x=>x !== ya) : [...kf, [t, M.volEn(c, t), "lineal"]].sort((a,b)=>a[0]-b[0]);
    cambiarClip({...c, kf:{...(c.kf || {}), vol:n}, ...(n.length ? {} : { vol: M.volEn(c, t) })});
  };
  // (16-12) con varios elegidos, −/+ del volumen sube o baja CADA UNO 1 dB (no los pone a todos igual)
  const volRelativo = d => { const s = est.current.sel; cambiar(q=>({...q, pistas: q.pistas.map(pi=>pi.bloqueada ? pi : {...pi, clips: pi.clips.map(c=>!s.has(c.id) || !c.ruta || c.imagen ? c
    : {...c, vol: +Math.min(4, (c.vol ?? 1) * Math.pow(10, d / 20)).toFixed(4)})})})); };
  const ponerEnElegidos = (campo, v, enGesto) => { const s = est.current.sel;
    const f = q => ({...q, pistas: q.pistas.map(pi=>pi.bloqueada ? pi : ({...pi, clips: pi.clips.map(c=>s.has(c.id) ? {...c, [campo]:v} : c)}))});
    if(enGesto && gesto.current) alGesto("durante", f(pRef.current)); else cambiar(f); };

  // ---- guardar / abrir / exportar / modo clip
  /* 22-12 (repaso entero): tres formas de perder trabajo al guardar, las tres reproducidas y arregladas:
     - lo que se cambiaba MIENTRAS se guardaba quedaba como «guardado» y no volvía a escribirse;
     - el autoguardado escribía con el nombre a medio teclear (de ahí «Balón de» junto a «Balón de baloncesto»);
     - ponerle a un proyecto el nombre de OTRO lo pisaba a los 10 s sin decir nada.
     Y los errores del autoguardado (disco lleno, sin permiso) ya se dicen, una vez. */
  const enDisco = useRef("");                    // el nombre con el que este proyecto está guardado («» = nunca)
  const escribiendoNombre = useRef(false), falloAviso = useRef(false), guardandoP = useRef(null);
  const guardarUno = async callado => {
    const nombre = nombreSeguro(pRef.current.nombre);
    if(!nombre){ if(!callado) toast("Ponle un nombre al proyecto (arriba)"); return null; }
    if(nombre.toLowerCase() !== enDisco.current.toLowerCase()){
      if(callado && escribiendoNombre.current) return null;
      const l = ((await window.studioFS.redLista()) || {}).lista || [];
      if(l.some(x=>x.nombre.toLowerCase() === nombre.toLowerCase())){
        if(callado){ if(!falloAviso.current){ falloAviso.current = true; toast(`Ya hay un proyecto «${nombre}»: este no se está guardando solo. Cámbiale el nombre o pulsa Guardar para decidir`); } return null; }
        if(!window.confirm(`Ya hay OTRO proyecto que se llama «${nombre}».\n\nAceptar: reemplazarlo por este.\nCancelar: no guardar (cámbiale el nombre a este).`)) return null;
      }
    }
    const pr = pRef.current;                     // (lo último, ya decidido el nombre)
    const r = await window.studioFS.redGuardar(pr);
    if(!r || r.error){ if(!callado || !falloAviso.current) toast("No se pudo guardar: " + ((r && r.error) || "sin respuesta")); if(callado) falloAviso.current = true; return null; }
    enDisco.current = r.nombre || nombre; falloAviso.current = false;
    if(pRef.current === pr){ sucio.current = false; borradorQuitar(); }
    repintar(x=>x+1);
    window.studioFS.redLista().then(x=>setProyectos(x.lista||[]));
    if(!callado) toast("Proyecto guardado");
    return r.ruta;
  };
  // (de uno en uno: el autoguardado y Ctrl+S a la vez no se cruzan)
  const guardar = async callado => { while(guardandoP.current) await guardandoP.current; const t = guardarUno(callado); guardandoP.current = t.catch(()=>{}).then(()=>{ guardandoP.current = null; }); return t; };
  /* 22-12: un proyecto SIN nombre (o un clip abierto) no se autoguarda en ningún sitio: si se iba la luz o se cerraba la
     ventana, se perdía entero. Ahora hay un borrador en este equipo, cada 10 s, y al volver a abrir el editor se ofrece. */
  // (uno por proyecto empezado, los 4 últimos: empezar otro no se lleva por delante el que aún no has recuperado)
  const [borrador, setBorrador] = useState(null);
  const borradorPoner = () => { const q = pRef.current; if(!q.pistas.some(pi=>pi.clips.length)) return;
    const l = [{ id: claveProy.current, t: Date.now(), p: q }, ...leerBorradores().filter(x=>x.id !== claveProy.current)].slice(0, 4);
    while(l.length){ try { localStorage.setItem("red_borradores", JSON.stringify(l)); return; } catch(e){ l.pop(); } } };
  const borradorQuitar = id => { try { localStorage.setItem("red_borradores", JSON.stringify(leerBorradores().filter(x=>x.id !== (id || claveProy.current)))); } catch(e){} };
  estable("guardarAuto", guardar); estable("borradorAuto", borradorPoner);
  // antes de abrir otra cosa: lo que tiene nombre se guarda solo; solo se pregunta si no se ha podido
  const antesDeCambiar = async que => {
    if(gesto.current) alGesto("fin");
    if(!sucio.current) return true;
    if(!pRef.current.clip && pRef.current.nombre.trim() && await guardar(true)) return true;
    borradorPoner();
    return window.confirm("Hay cambios sin guardar. ¿" + que + " igualmente?");
  };
  // (17-12: la cámara de los montajes de RDeRandom se enlaza a su vídeo al abrir; M.alAbrir)
  // guardadoComo: el nombre con el que está en el disco (sin él, es nuevo y el primer guardado mira si ese nombre ya existe)
  const cargarProyecto = (pr, guardadoComo) => { claveProy.current = M.uid(); enDisco.current = guardadoComo || ""; falloAviso.current = false;
    pRef.current = M.alAbrir(pr); pasado.current = []; futuro.current = []; gesto.current = null; sucio.current = false; setExportado(null); setYaExiste(null); setEligiendoMini(null);
    setSel(new Set()); repintar(x=>x+1); setTimeout(()=>{ ir(0); ajustar(); }, 60); };
  const abrir = async nombre => {
    if(!(await antesDeCambiar("Abrir otro proyecto"))) return;
    const r = await window.studioFS.redAbrir(nombre); if(r.error){ toast(r.error); return; } cargarProyecto(r.proyecto, nombre);
  };
  const nuevo = async () => { if(!(await antesDeCambiar("Empezar uno nuevo"))) return; cargarProyecto(M.nuevoProyecto()); };
  /* (6-12, 4.48.0) LO EDITADO EN EL MÓVIL llega a un proyecto de este equipo (lo aplica la ventana principal). Si es el que
     está abierto aquí y no hay nada sin guardar, se recarga solo; si hay cambios sin guardar, se avisa (guardar aquí
     pisaría lo del móvil). Si el PC también lo había tocado, lo del móvil va aparte como «… (móvil)». */
  useEffect(()=>{
    const f = window.studioFS && window.studioFS.onEditorMovilCambio; if(!f) return;
    return f(async d=>{
      if(!d || !d.nombre) return;
      window.studioFS.redLista().then(x=>setProyectos(x.lista||[])).catch(()=>{});
      const actual = pRef.current.nombre;
      if(d.copia){ if(actual && d.nombre.indexOf(actual) === 0) toast("Lo editado en el móvil está aparte, en «" + d.nombre + "» (este también se había tocado aquí)"); return; }
      if(!actual || d.nombre.toLowerCase() !== nombreSeguro(actual).toLowerCase()) return;
      /* (22-12, fallo: decía «si guardas aquí, pisarás esos cambios»… y el autoguardado los pisaba solo a los 10 s) con
         cambios sin guardar aquí, lo del móvil se aparta en «… (móvil)» antes de que el autoguardado escriba encima */
      if(sucio.current){
        const r = await window.studioFS.redAbrir(d.nombre);
        if(r && r.proyecto){ const { id_movil, ...m } = r.proyecto, nom = nombreSeguro(d.nombre.slice(0, 66) + " (móvil)");
          const g = await window.studioFS.redGuardar({...m, nombre: nom});
          toast(g && g.ok ? "Has editado «" + actual + "» en el móvil y aquí a la vez: lo del móvil queda aparte, en «" + nom + "», y aquí sigues con lo tuyo" : "Has editado «" + actual + "» en el móvil y no he podido guardar aparte esa versión: guarda esto con otro nombre");
          window.studioFS.redLista().then(x=>setProyectos(x.lista||[])).catch(()=>{}); }
        return; }
      const t = reloj.t, r = await window.studioFS.redAbrir(d.nombre);
      if(r && !r.error && r.proyecto){ cargarProyecto(r.proyecto, d.nombre); setTimeout(()=>ir(t), 120); toast("Cambios del móvil cargados en «" + actual + "»"); }
    });
  },[]);
  // (4.23.2, él: «dame la opción de montarlo sin IA… montar con IA o montar en RandomEditor») los clips de una carpeta de
  // Brutos, en su orden, en un proyecto nuevo con el nombre de la carpeta (y guardado). Si ya existe, se abre el suyo.
  /* (15-12, 4.131.0) LA CARPETA DE MONTAJE DE BRUTOS, EN CLIPS. Él: «no quiero que me exporte todos los clips en orden…
     quiero que en el RandomEditor se cree una carpeta en Clips… la primera… está cargando una barbaridad… hacerle los
     proxies tarda mucho… y al final los voy a borrar todos porque no quiero que estén en ese orden». Los clips van a
     `carpeta_clips` del proyecto (sale la primera en Clips) y la línea de tiempo empieza vacía. Si el proyecto ya existe,
     se abre el suyo tal cual y, si no tenía la carpeta, se le pone. */
  const abrirArchivos = async (rutas, nombre, clips, carpetaClips) => {
    if(!(await antesDeCambiar("Abrir la carpeta"))) return;
    nombre = String(nombre || "").trim();
    if(carpetaClips){
      const lista = (Array.isArray(clips) && clips.length ? clips : rutas.map(r=>({ ruta:r, nombre:r.split(/[\\/]/).pop().replace(/\.[^.]+$/, "") })))
        .filter(m=>m && m.ruta).map(m=>({ ruta:m.ruta, nombre:m.nombre, ...(m.dur != null ? {dur:m.dur} : {}), ...(m.mini ? {mini:m.mini} : {}) }));
      const carpeta = { nombre: String(carpetaClips), clips: lista };
      let r = null; if(nombre){ r = await window.studioFS.redAbrir(nombre); }
      const hay = r && !r.error && r.proyecto;
      cargarProyecto(hay ? {...r.proyecto, carpeta_clips: carpeta} : {...M.nuevoProyecto(), nombre, carpeta_clips: carpeta}, hay ? nombre : "");
      try { localStorage.setItem("red_pestana", "clips"); } catch(e){}
      setTimeout(async ()=>{ if(nombre) await guardar(true);
        toast(hay ? "«" + nombre + "»: tu proyecto; sus " + lista.length + " clips, en la carpeta «" + carpeta.nombre + "» de Clips"
                  : lista.length + " clips en la carpeta «" + carpeta.nombre + "» de Clips: mete los que quieras, en tu orden"); }, 120);
      return;
    }
    if(nombre){ const r = await window.studioFS.redAbrir(nombre); if(r && !r.error && r.proyecto){ cargarProyecto(r.proyecto, nombre); toast("«" + nombre + "»: tu proyecto de esta carpeta"); return; } }
    cargarProyecto({...M.nuevoProyecto(), nombre});
    let n = 0;
    for(const ruta of rutas){
      try { const ev = await consultar(["redinfo", ruta]); const a = (ev.find(e=>e.evento==="hecho")||{}).archivos[0];
            await meter({ruta, nombre:a.nombre, dur:a.dur, video:a.video}, a.video ? "video" : "audio"); n++; }
      catch(e){ toast("No se pudo meter " + ruta.split(/[\\/]/).pop() + ": " + e.message); }
    }
    setTimeout(async ()=>{ if(nombre) await guardar(true); ir(0); ajustar(); toast(n + " clip(s) en la línea de tiempo, en el orden de la carpeta"); }, 120);
  };
  // 4/11, él: "que antes de exportarlo me deje seleccionar la miniatura": antes de exportar un vídeo (no un clip) se
  // elige la portada con el cabezal; se exporta en su carpeta, «Nombre\Nombre.mp4» + «Nombre - Miniatura.jpg»
  const avisoPrincipal = () => { const vs = pRef.current.pistas.filter(x=>x.tipo==="video"), i = vs.findIndex(x=>x.id==="v1");
    toast(`La pista principal (V${vs.length - i}) está vacía: en la pista de vídeo que quieras, pulsa el botón de «Hacer principal» (a la izquierda de la pista)`); };
  const exportar = como => {
    setMenuExp(false);
    if(!v1 || !v1.clips.length){ avisoPrincipal(); return; }
    if(como === "clip"){ exportarYa(como); return; }
    setJugando(0);
    if(pRef.current.portada != null) ir(pRef.current.portada);
    setEligiendoMini(como);
  };
  const exportarYa = async (como, decision) => {        // (decision: «--reemplazar» / «--copia», ya elegida)
    setMenuExp(false);
    if(!v1 || !v1.clips.length){ avisoPrincipal(); return; }
    let destino = null;
    if(como === "ruta"){
      destino = await window.studioFS.redElegirDestino((pRef.current.nombre || "Sin título").replace(/^\d+ - /, ""));
      if(!destino) return;
    }
    // (con un clip abierto, o sin nombre, el proyecto va a un temporal: no se guarda en la lista)
    let ruta;
    if(pRef.current.clip || !pRef.current.nombre.trim()){
      const r = await window.studioFS.redGuardarTmp({...pRef.current, nombre: pRef.current.nombre.trim() || "Sin título"}); if(r.error){ toast(r.error); return; } ruta = r.ruta;
    } else { ruta = await guardar(); if(!ruta) return; }
    const args = ["exportar", ruta, como, ...(como==="clip" ? [pRef.current.nombre] : como==="ruta" ? [destino] : []), ...(decision ? [decision] : [])];
    // 8/11, él: «al exportar un vídeo con el mismo nombre que otro, que dé la opción de reemplazarlo» (en «Exportar en…»
    // ya lo pregunta Windows al elegir el archivo)
    if(!decision && (como === "listos" || como === "destino")){
      try { const h = (await consultar(["redsalida", ruta, como])).find(e=>e.evento==="hecho") || {};
        if(h.existe){ setYaExiste({ salida: h.salida, como }); return; } } catch(e){}
    }
    lanzarExport(args);
  };
  const lanzarExport = async args => { try { await lanzar(args); } catch(e){ toast(e.message); } };
  const abrirClip = async (carpeta, archivo) => {
    if(!(await antesDeCambiar("Abrir el clip"))) return;
    try { const ev = await consultar(["redabrirclip", carpeta, archivo]); cargarProyecto(ev.find(e=>e.evento==="hecho").proyecto); }
    catch(e){ toast(e.message); }
  };
  // 28/10: una recopilación entera (cada momento seguido, en su orden) como proyecto nuevo, listo para
  // meterle lo que falte. Si ya hay un proyecto suyo guardado, se pregunta cuál abrir
  const abrirRecopilacion = async carpeta => {
    if(!(await antesDeCambiar("Abrir la recopilación"))) return;
    try {
      const ev = await consultar(["redrecop", carpeta]); const pr = ev.find(e=>e.evento==="hecho").proyecto;
      if(pr.existe && window.confirm(`Ya tienes un proyecto «${pr.nombre}».

Aceptar: abrir ese proyecto (con lo que ya le pusiste).
Cancelar: empezar de nuevo con los clips de la recopilación.`)){
        const r = await window.studioFS.redAbrir(pr.nombre); if(!r.error){ cargarProyecto(r.proyecto, pr.nombre); return; }
      }
      const { existe, ...limpio } = pr;
      cargarProyecto(limpio); sucio.current = true; repintar(x=>x+1);
      toast(`${limpio.pistas[0].clips.length} momentos en la pista principal, en tu orden`);
    } catch(e){ toast(e.message); }
  };
  const guardarCambios = async () => {
    const c = pRef.current.clip; if(!c) return;
    if(!v1 || !v1.clips.length){ toast("La pista principal está vacía: para quitarlo entero, descarta el clip en Clips"); return; }
    setJugando(0); await vista.current.soltar();
    const estado = pRef.current, r = await window.studioFS.redGuardarTmp(estado); if(r.error){ toast(r.error); return; }
    guardandoClip.current = estado;
    try { await lanzar(["guardarclip", r.ruta, c.carpeta, c.archivo]); } catch(e){ guardandoClip.current = null; toast(e.message); }
  };
  const volverAlOriginal = async () => {
    const c = pRef.current.clip; if(!c || !window.confirm("¿Volver al clip original? Se pierden los cambios guardados de este clip.")) return;
    await vista.current.soltar();
    try { await consultar(["original", c.carpeta, c.archivo]); sucio.current = false; toast("Clip original recuperado"); await abrirClip(c.carpeta, c.archivo); } catch(e){ toast(e.message); }
  };
  /* 22-12: VOLVER A UN GUARDADO ANTERIOR (el historial se pierde al cerrar; los guardados, no). Se abre como un cambio más:
     Ctrl+Z vuelve a lo de ahora. Sin el permiso «redversiones» en el Studio, el botón no sale. */
  const [versiones, setVersiones] = useState(null);
  useEffect(()=>{ if(!menuHist) return; setVersiones(null); const n = enDisco.current; if(!n) return; let vivo = true;
    consultar(["redversiones", n]).then(ev=>{ const h = ev.find(e=>e.evento==="hecho"); if(vivo && h) setVersiones(h.versiones || []); }).catch(()=>{}); return ()=>{ vivo = false; }; },[menuHist]);
  const volverAVersion = async v => {
    try { const h = (await consultar(["redversiones", enDisco.current, v.id])).find(e=>e.evento==="hecho"); if(!h || !h.proyecto) return;
      setMenuHist(false); setJugando(0); poner(M.alAbrir({...h.proyecto, nombre: pRef.current.nombre})); setSel(new Set());
      toast(`Así estaba el ${new Date(v.t).toLocaleString("es-ES", {day:"numeric", month:"long", hour:"2-digit", minute:"2-digit"})}. Ctrl+Z para volver a lo de ahora`);
    } catch(e){ toast(e.message); } };
  const formato = f => { const [w,h] = M.LIENZOS[f]; cambiar(q=>({...q, formato:f, ancho:w, alto:h})); };
  const ajustar = () => { const w = (document.querySelector(".rd-linea")||{}).clientWidth || 1000; setZoom(Math.max(0.5, Math.min(2000, (w - 140) / Math.max(5, M.total(pRef.current))))); };

  // ---- atajos (CapCut PC + lo mejor de los demás)
  useEffect(()=>{
    const h = e0 => {
      const e = remapear(e0);          // (8/11, fase 3) tus atajos propios
      const ae = document.activeElement;
      if(ae && (ae.tagName==="TEXTAREA" || ae.tagName==="SELECT" || (ae.tagName==="INPUT" && !["range","checkbox","button"].includes(ae.type)))) return;
      if(ae && ae !== document.body && (ae.tagName==="INPUT" || ae.tagName==="BUTTON")) ae.blur();
      const k = e.key, ctrl = e.ctrlKey || e.metaKey, K = k.length===1 ? k.toLowerCase() : k;
      const para = ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(k) || (K==="k" && !ctrl);
      const t = para ? detener() : reloj.t;
      const ok = () => { e.preventDefault(); e.stopImmediatePropagation(); };
      const puntos = M.puntosDeCorte(pRef.current);
      if(k===" "){ ok(); jugar(); }
      else if(ctrl && e.shiftKey && K==="z"){ ok(); rehacer(); }
      else if(ctrl && K==="y"){ ok(); rehacer(); }
      else if(ctrl && K==="z"){ ok(); deshacer(); }
      else if(ctrl && e.shiftKey && K==="s"){ ok(); extraer(); }
      else if(ctrl && e.shiftKey && K==="f"){ ok(); setCompleta(x=>!x); }
      else if(ctrl && K==="b"){ ok(); dividir(); }
      else if(ctrl && e.shiftKey && K==="l"){ ok(); desenlazarSel(); }
      else if(ctrl && K==="l"){ ok(); enlazarSel(); }
      else if(ctrl && e.altKey && K==="c"){ ok(); copiarAtributos(); }
      else if(ctrl && e.altKey && e.shiftKey && K==="v"){ ok(); pegarAtributos(true); }
      else if(ctrl && e.altKey && K==="v"){ ok(); pegarAtributos(); }
      else if(ctrl && K==="c"){ ok(); copiar(false); }
      else if(ctrl && K==="x"){ ok(); copiar(true); }
      else if(ctrl && K==="v"){ ok(); pegar(); }
      else if(ctrl && K==="d"){ ok(); duplicar(); }
      else if(ctrl && K==="a"){ ok(); setSel(new Set(todos.filter(c=>!(pRef.current.pistas.find(x=>x.id===c.pista) || {}).bloqueada).map(c=>c.id))); }
      else if(ctrl && K==="s"){ ok(); pRef.current.clip ? guardarCambios() : guardar(); }
      else if(ctrl && e.shiftKey && K==="e"){ ok(); exportar("ruta"); }
      else if(ctrl && K==="e"){ ok(); exportar(pRef.current.destino ? "destino" : "listos"); }
      else if(ctrl && K==="i"){ ok(); meterArchivos(); }
      else if(ctrl && K==="t"){ ok(); meterTexto("normal"); }
      else if(ctrl && (k==="+"||k==="=")){ ok(); setZoom(z=>Math.min(2000, z*1.4)); }
      else if(ctrl && (k==="-"||k==="_")){ ok(); setZoom(z=>Math.max(0.5, z/1.4)); }
      else if(ctrl && k==="0"){ ok(); restablecerLienzo(); }
      else if(ctrl && k==="ArrowLeft"){ ok(); ir([...puntos].reverse().find(x=>x < t - 0.01) ?? 0); }
      else if(ctrl && k==="ArrowRight"){ ok(); ir(puntos.find(x=>x > t + 0.01) ?? M.total(pRef.current)); }
      else if(ctrl) return;
      else if(e.shiftKey && (k==="Delete"||k==="Backspace")){ ok(); eliminarCerrando(); }
      else if(k==="Delete"||k==="Backspace"){ ok(); eliminar(); }
      else if(K==="a" && !e.altKey){ ok(); elegirDesdeAqui(t); }
      else if(K==="s" && !e.altKey){ ok(); const on = !skim; setSkim(on); if(!on) verEn(null); toast(on ? "Previsualizar al pasar el ratón: encendido (S)" : "Previsualizar al pasar el ratón: apagado"); }
      else if(K==="h" && !e.altKey){ ok(); setAltoPistas(x=>x > 0.5 ? 0.4 : 0.7); }
      else if(e.shiftKey && K==="z"){ ok(); ajustar(); }
      else if(e.shiftKey && K==="m"){ ok(); silenciar(); }
      else if(K==="q"){ ok(); borrarLado(true); }
      else if(K==="w"){ ok(); borrarLado(false); }
      else if(K==="m"){ ok(); marcador(); }
      else if(K==="n"){ ok(); setIman(x=>!x); }
      else if(K==="g"){ ok(); setGuias(x=>!x); }
      else if(K==="v"){ ok(); setHerramienta("sel"); }
      else if(K==="b"){ ok(); setHerramienta("cuchilla"); }
      else if(K==="y" && !e.altKey){ ok(); setHerramienta("deslizar"); }
      else if(K==="r" && !e.altKey){ ok(); setHerramienta("rodillo"); }
      else if(K==="k"){ ok(); }
      else if(K==="l"){ ok(); setJugando(j=>j>0 ? Math.min(4, j*2) : 1); }
      else if(K==="j"){ ok(); setJugando(j=>j<0 ? Math.max(-4, j*2) : -1); }
      else if(k==="Escape"){ ok(); if(eligiendoRef) setEligiendoRef(false); else if(menu) setMenu(null); else if(completa) setCompleta(false); else { setSel(new Set()); setHerramienta("sel"); } }
      else if(e.altKey && (k==="ArrowLeft" || k==="ArrowRight")){ ok(); empujar((k==="ArrowLeft" ? -1 : 1) * (e.shiftKey ? 10 : 1) / fps); }
      else if(k==="ArrowLeft"){ ok(); ir(M.cuantiza(t, fps) - (e.shiftKey ? 1 : 1/fps)); }
      else if(k==="ArrowRight"){ ok(); ir(M.cuantiza(t, fps) + (e.shiftKey ? 1 : 1/fps)); }
      else if(k==="ArrowUp"){ ok(); ir([...puntos].reverse().find(x=>x < t - 0.01) ?? 0); }
      else if(k==="ArrowDown"){ ok(); ir(puntos.find(x=>x > t + 0.01) ?? M.total(pRef.current)); }
      else if(k==="Home"){ ok(); ir(0); }
      else if(k==="End"){ ok(); ir(M.total(pRef.current)); }
    };
    const arriba = e => { if(e.key===" " && !(document.activeElement?.tagName==="INPUT" && document.activeElement.type==="text")) e.preventDefault(); };
    window.addEventListener("keydown", h, true); window.addEventListener("keyup", arriba, true);
    return ()=>{ window.removeEventListener("keydown", h, true); window.removeEventListener("keyup", arriba, true); };
  });

  const ocupado = !!(tarea && !tarea.cerrada);
  const elegidos = todos.filter(c=>sel.has(c.id));
  const uno = elegidos.length === 1 ? elegidos[0] : null;
  const esVideo = !!(uno && (p.pistas.find(x=>x.id===uno.pista) || {}).tipo === "video");
  // (18-12) vista previa de redes: el nombre de la cuenta (de serie, el del perfil: «RDeRandom - …») y la descripción
  const [vRedes, setVRedes] = useAjuste("red_vista_redes", { abierta:false, red:null, op:0.55 });
  const nomProy = String(p.nombre || ""), iGuion = nomProy.indexOf(" - ");
  const nombreRed = iGuion > 0 ? nomProy.slice(0, iGuion).replace(/\s+/g, "").toLowerCase() : "tucanal";
  const descRed = iGuion > 0 ? nomProy.slice(iGuion + 3) : nomProy;
  const redesVista = useMemo(()=>vRedes.red ? { red: vRedes.red, op: vRedes.op, nombre: vRedes.nombre || nombreRed, desc: vRedes.desc || descRed } : null,
    [vRedes.red, vRedes.op, vRedes.nombre, vRedes.desc, nombreRed, descRed]);
  const vistaEl = <Vista redes={redesVista} ref={vista} sinAudio={motor.current.disponible} proyecto={p} guias={guias} proxies={proxiesVista} reloj={reloj} sel={sel}
    onElegirTexto={estable("eleg", id=>setSel(new Set([id])))} onGesto={estable("gesto", alGesto)} subs={subsInfo} cambiarClip={estable("cc", cambiarClip)} editarMascara={pestInsp==="mascara"} ondas={ondas}/>;
  const menuEl = menu && createPortal(
    <div onMouseDown={()=>setMenu(null)} style={{position:"fixed",inset:0,zIndex:2000}}>
      <div className="rd-menu" onMouseDown={e=>e.stopPropagation()} style={{left:Math.min(menu.x, window.innerWidth-230), top:Math.min(menu.y, window.innerHeight-300)}}>
        {[["Dividir en el cabezal","Ctrl+B",dividir],["Copiar","Ctrl+C",()=>copiar(false)],["Cortar","Ctrl+X",()=>copiar(true)],["Duplicar","Ctrl+D",duplicar],
          ...(elegidos.some(c=>c.pista==="v1") ? [["Extraer audio","Ctrl+Shift+S",extraer]] : []),
          [elegidos.every(c=>c.silencio) ? "Devolver el sonido" : "Silenciar","Shift+M",silenciar],["Eliminar","Supr",eliminar],
          ["Eliminar y cerrar el hueco","Shift+Supr",eliminarCerrando],
          ...(elegidos.some(c=>c.enlace) ? [["Desenlazar","Ctrl+Shift+L",desenlazarSel]] : []),
          ...(elegidos.length > 1 ? [["Enlazar","Ctrl+L",enlazarSel]] : []),["Cerrar los huecos de esta pista","",()=>cerrarHuecos(new Set([menu.pista]))],
          ["Elegir todo del cabezal en adelante","A",()=>elegirDesdeAqui(reloj.t)],
          ["Copiar atributos","Ctrl+Alt+C",copiarAtributos],
          ...(portaAtrib.current ? [["Pegar atributos de «" + portaAtrib.current.de + "»","Ctrl+Alt+V",()=>pegarAtributos()],["Pegar atributos en toda su pista","",()=>pegarAtributos(false, true)],["Pegar solo tamaño y posición","Ctrl+Alt+Shift+V",()=>pegarAtributos(true)]] : []),
          ...(elegidos.filter(c=>c.ruta && !c.imagen && !c.efecto).length > 1 ? [["Juntar como tomas (audición)","",()=>{ let n = 0; cambiar(q=>{ const [r, k] = M.juntarTomas(q, est.current.sel); n = k; return r; }); toast(n ? `Audición con ${n} tomas: cámbialas en Propiedades` : "Elige 2 o más clips de vídeo o audio"); setSel(new Set([elegidos.slice().sort((a,b)=>a.en-b.en)[0].id])); }]] : [])].map(([n,k,f])=>
          <button key={n} onClick={()=>{ setMenu(null); f(); }}><span>{n}</span><kbd>{k}</kbd></button>)}
      </div>
    </div>, document.body);

  return (
    <div className="rd-app" onMouseDownCapture={e=>{ if(e.target.closest && e.target.closest("button")) e.preventDefault(); }}
      onPointerUpCapture={e=>{ if(e.target.tagName==="INPUT" && e.target.type==="range") setTimeout(()=>e.target.blur(), 0); }}>
      <style>{CSS}</style>
      {/* barra de arriba */}
      {/* (6-12, 4.48.0, él: «en la pantalla del portátil… exportar vídeo y programar en redes pasa abajo») la barra ya no se
          parte en dos filas: a la izquierda lo de siempre (en pantallas estrechas sin los textos largos y, si aun así no cabe,
          se desliza) y a la derecha, FIJO, exportar y programar */}
      <div className="rd-barra">
       <div className="rd-barra-izq">
        <span className="rd-logo" style={{fontFamily:"'Sora',sans-serif",fontWeight:800,fontSize:15,marginRight:6}}>Random<span style={{color:"var(--gold)"}}>Editor</span>
          <span title={HISTORIAL_EDITOR.slice(0, 5).map(h=>h.v + " · " + h.que).join("\n")} style={{fontFamily:"ui-monospace, Consolas, monospace",fontWeight:500,fontSize:10.5,color:"#777",marginLeft:6}}>{VERSION_EDITOR}</span></span>
        {p.clip && <span className="rd-etiqueta" style={{display:"inline-flex",alignItems:"center",gap:5}}>{I.cuchilla} Clip</span>}
        <input value={p.nombre} readOnly={!!p.clip} onFocus={()=>{ escribiendoNombre.current = true; }} onBlur={()=>{ escribiendoNombre.current = false; falloAviso.current = false; }}
          onKeyDown={e=>{ if(e.key === "Enter") e.target.blur(); }} onChange={e=>{ pRef.current = {...pRef.current, nombre:e.target.value}; sucio.current = true; repintar(x=>x+1); }}
          placeholder="Nombre del proyecto" className="rd-input rd-nombre" style={{fontWeight:650}} title={p.nombre}/>
        <span className="rd-estado" style={{fontSize:11.5,color:sucio.current?"var(--gold)":"#777"}}>{sucio.current ? "sin guardar" : (p.nombre ? "guardado" : "")}</span>
        <button onClick={nuevo} className="rd-btn">Nuevo</button>
        <select value="" onChange={e=>e.target.value && abrir(e.target.value)} className="rd-btn" style={{width:96}}>{/* (22-12: con un nombre largo en la lista ocupaba media barra y escondía «Quitar el aire», «Portada»…) */}<option value="">Abrir…</option>{proyectos.map(x=><option key={x.nombre} value={x.nombre}>{x.nombre}</option>)}</select>
        {!p.clip && <button onClick={()=>guardar()} className="rd-btn" title="Ctrl+S">Guardar</button>}
        <span className="rd-sep"/>
        {Object.entries(M.LIENZOS).map(([k,[w,h,et]])=><button key={k} onClick={()=>formato(k)} className={"rd-btn"+(p.formato===k?" on":"")}>{et}</button>)}
        {/* 16-12: la resolución y los fps de ESTA línea de tiempo (1080p a 60 de serie) */}
        <select value={p.resolucion || Math.min(p.ancho || 1080, p.alto || 1920)} onChange={e=>{ const v = Number(e.target.value); cambiar(q=>({...q, resolucion: v})); toast(`Se exportará a ${v}p (${p.formato === "horizontal" ? Math.round(v * 16 / 9) + "×" + v : v + "×" + Math.round(v * 16 / 9)})`); }}
          className="rd-btn" title="Resolución del vídeo exportado (se edita siempre en 1080; las posiciones no cambian)">
          {M.RESOLUCIONES.map(([v, n])=><option key={v} value={v}>{n}</option>)}</select>
        <select value={fps} onChange={e=>{ const v = Number(e.target.value); cambiar(q=>({...q, fps: v})); toast(`Esta línea de tiempo va a ${v} fps (los cortes se ajustan a sus fotogramas)`); }}
          className="rd-btn" title="Fotogramas por segundo de esta línea de tiempo y del vídeo exportado">
          {[...new Set([...M.FPS_OPCIONES, fps])].sort((a, b)=>a - b).map(v=><option key={v} value={v}>{v} fps{M.FPS_OPCIONES.includes(v) ? "" : " (raro)"}</option>)}</select>
        <span style={{flex:1}}/>
        <button onClick={()=>setAjustesAb(x=>!x)} className={"rd-ico"+(ajustesAb?" on":"")} title="Rendimiento, proxies y contador de FPS">{I.ajustes}</button>
        <button onClick={()=>{ let n = 0; cambiar(q=>{ const [r, k] = M.zoomCortes(q); n = k; return r; });
            toast(n < 0 ? "Zoom de los cortes quitado" : n ? `Zoom en ${n} corte${n > 1 ? "s" : ""} de salto (×1,07, uno sí y otro no). Otra vez: quitarlo` : "No hay cortes de salto (dos trozos seguidos del mismo vídeo)"); }}
          className="rd-btn" title="Zoom en cortes. Cortes de salto: el trozo que sigue entra un poco más cerca y el siguiente vuelve (tapa el salto, sin zoom constante)">Zoom<span className="rd-opc"> en cortes</span></button>
        <button onClick={quitarAire} className="rd-btn" title="Quitar el aire: quita los silencios largos de la pista principal (Ctrl+Z para deshacer)">{I.aire}<span className="rd-opc"> Quitar el aire</span></button>
        {/* 31/10, él: "que se pueda seleccionar la miniatura del timeline, como en CapCut": la PORTADA */}
        <div style={{position:"relative"}}>
          <button onClick={()=>setMenuPortada(x=>!x)} className={"rd-btn"+(p.portada != null ? " on" : "")} title={p.portada != null ? `Portada en ${tc(p.portada, fps)}: al exportar se guarda como «… - Miniatura.jpg»` : "Elegir la portada (la miniatura) del vídeo"}>{I.portada}<span className="rd-opc"> Portada</span></button>
          {menuPortada && createPortal(<div onMouseDown={()=>setMenuPortada(false)} style={{position:"fixed",inset:0,zIndex:2000}}>
            <div className="rd-menu" onMouseDown={e=>e.stopPropagation()} style={{right:220,top:44}}>
              <button onClick={()=>{ setMenuPortada(false); cambiar(q=>({...q, portada: M.cuantiza(reloj.t, fps)})); toast("Portada: el fotograma del cabezal (con sus textos). Sale al exportar como «… - Miniatura.jpg»"); }}><span>Usar el fotograma del cabezal</span><kbd>{tc(reloj.t, fps)}</kbd></button>
              {p.portada != null && <button onClick={()=>{ setMenuPortada(false); setJugando(0); ir(p.portada); }}><span>Ir a la portada</span><kbd>{tc(p.portada, fps)}</kbd></button>}
              {p.portada != null && <button onClick={()=>{ setMenuPortada(false); cambiar(q=>({...q, portada:null})); }}><span>Quitar la portada</span><kbd></kbd></button>}
            </div></div>, document.body)}
        </div>
       </div>
       <div className="rd-barra-der">
        {p.clip && <button onClick={volverAlOriginal} disabled={ocupado} className="rd-btn">Volver al original</button>}
        <div style={{position:"relative",display:"flex"}}>
          <button onClick={()=>exportar(p.destino ? "destino" : "listos")} disabled={ocupado} className={"rd-btn"+(p.clip ? "" : " primario")} style={{borderTopRightRadius:0,borderBottomRightRadius:0}}
            title={p.destino ? "Ctrl+E · rehace su vídeo en su sitio: " + p.destino : "Ctrl+E · elige la miniatura y exporta a su carpeta en Editados (el vídeo y su miniatura juntos)"}>{I.exportar} Exportar<span className="rd-opc2"> vídeo</span></button>
          <button onClick={()=>setMenuExp(x=>!x)} disabled={ocupado} className={"rd-btn"+(p.clip ? "" : " primario")} style={{borderTopLeftRadius:0,borderBottomLeftRadius:0,borderLeft:"1px solid rgba(0,0,0,0.25)",padding:"6px 7px"}} title="Más formas de exportar">▾</button>
          {menuExp && createPortal(<div onMouseDown={()=>setMenuExp(false)} style={{position:"fixed",inset:0,zIndex:2000}}>
            <div className="rd-menu" onMouseDown={e=>e.stopPropagation()} style={{right:p.clip ? 150 : 12,top:44}}>
              {p.destino && <button onClick={()=>exportar("destino")}><span>Rehacer su vídeo (Editados)</span><kbd>Ctrl+E</kbd></button>}
              <button onClick={()=>exportar("listos")}><span>Exportar vídeo a Editados (en su carpeta)</span><kbd>{p.destino ? "" : "Ctrl+E"}</kbd></button>
              <button onClick={()=>exportar("ruta")}><span>Exportar vídeo en…</span><kbd>Ctrl+Shift+E</kbd></button>
              <button onClick={()=>exportar("clip")}><span>Exportar como clip recortado nuevo</span><kbd></kbd></button>
              <button onClick={()=>{ cambiar(q=>({...q, lufs:!q.lufs})); }} title="Toda la mezcla a −14 LUFS (lo que pide YouTube): ningún vídeo suena más flojo o más fuerte que los demás">
                <span>{p.lufs ? "✓ " : ""}Volumen de YouTube (−14 LUFS)</span><kbd>{p.lufs ? "sí" : "no"}</kbd></button>
            </div></div>, document.body)}
        </div>
        {exportado && !p.clip && <button className="rd-btn on" title={"Abre el programador de RandomStudio con «" + exportado.split(/[\\/]/).pop() + "» resaltado: arrástralo al día y la red"}
          onClick={()=>{ window.studioFS.editorProgramar && window.studioFS.editorProgramar(exportado); }}>{I.programar} Programar<span className="rd-opc2"> en redes</span></button>}
        {p.clip && <button onClick={guardarCambios} disabled={ocupado} className="rd-btn primario" title="Ctrl+S · rehace el clip con estos cambios, en su sitio">Guardar cambios</button>}
       </div>
      </div>
      {tarea && <div style={{padding:"0 10px"}}><PanelTarea tarea={tarea} onCerrar={cerrarTarea}/></div>}
      {/* biblioteca · previsualización · propiedades */}
      <div className="rd-medio-fila" ref={filaRef} style={{gridTemplateColumns:`${paneles.izq ? paneles.izq + "px" : "minmax(250px, 22%)"} 6px minmax(0,1fr) 6px ${paneles.der ? paneles.der + "px" : "minmax(220px, 18%)"}`,
        ...(paneles.alto ? {height: paneles.alto, minHeight: 200} : {})}}>
        <Biblioteca carpetaProyecto={p.carpeta_clips || null} medios={medios} biblio={biblio} presets={presets} onMeter={meterFijo} stickers={stickers} onRecargarStickers={estable("stick", cargarStickers)} onContador={estable("cont", (modo, estilo)=>meterContador(modo, estilo))} onArchivos={estable("arch", meterArchivos)} onTexto={estable("tex", cual=>meterTexto(cual))}
          efectos={efectos} onEfecto={estable("efe", (e, s)=>meterEfecto(e, s))} estilosTexto={estilosTexto}
          onQuitarTexto={estable("quitex", id=>setEstilosTexto(estilosTexto.filter(x=>x.id!==id)))}
          panelVoces={<PanelVoces info={voces} generar={estable("genvoz", generarVoz)} onMeter={estable("metvoz", meterVoz)}/>}
          panelGuion={<PanelGuion proyecto={p} reloj={reloj} onIr={t=>{ setJugando(0); ir(t); }}
            onQuitar={(rangos, aviso)=>{ setJugando(0); cambiar(q=>M.quitarTramos(q, rangos)); toast(aviso + " (Ctrl+Z para deshacer)"); }}
            onDestacar={()=>{ let n = 0; cambiar(q=>{ const [r, k] = M.destacarPalabras(q); n = k; return r; }); toast(n < 0 ? "Colores de las palabras destacadas quitados" : `${n} palabra${n !== 1 ? "s" : ""} destacada${n !== 1 ? "s" : ""} en los subtítulos`); }}/>}
          panelSubs={<PanelSubtitulos pistasOir={pistasEscuchables} pistaOir={oirActual} siguenVoz={!p.subs_libres}
            setSiguenVoz={estable("siguen", v=>cambiar(q=>{ const r = {...q}; if(v) delete r.subs_libres; else r.subs_libres = true; return r; }))}
            setPistaOir={estable("pistaoir", v=>cambiar(q=>{ const n = v === "*" ? "*" : (v || []).filter(Boolean);
              const r = {...q}; if(n === "*" || n.length > 1) r.subs_pista = n; else if(n.length === 1 && n[0] !== "v1") r.subs_pista = n[0]; else delete r.subs_pista; return r; }))}
            onPosTodas={estable("postodas", ()=>cambiar(q=>({...q, pistas: q.pistas.map(pi=>pi.tipo!=="subtitulos" ? pi : {...pi, clips: pi.clips.map(({ pos, ...r })=>r)})})))} info={subsInfo} pista={pistaSubs} elegida={subsPid} setElegida={setSubsPid} maxPal={subsMax} setMaxPal={setSubsMax}
            onGenerar={estable("gensubs", generarSubs)} ocupado={ocupado} generando={!!(tarea && !tarea.cerrada && tarea.args[0]==="redsubs")} alGesto={alGesto} fuentes={fuentes}
            ia={subsIa} setIa={setSubsIa} contexto={subsCtx} setContexto={setSubsCtx}
            onPlantilla={pid=>cambiarPistaSubs(()=>({plantilla:pid, estilo:{}}))} onEstilo={(patch, g)=>cambiarPistaSubs(x=>({estilo:{...(x.estilo||{}), ...patch}}), g)}
            onQuitar={()=>{ cambiar(q=>({...q, pistas: q.pistas.filter(x=>x.tipo!=="subtitulos")})); toast("Subtítulos quitados (Ctrl+Z para recuperarlos)"); }}
            onGuardarPlantilla={estable("guardplant", nombre=>guardarPlantillaSubs(nombre))}
            onBorrarPlantilla={async id=>{ try { setSubsInfo(await deHecho(["redsubsborrar", id])); toast("Plantilla quitada"); } catch(e){} }}/>}
          onMeterTodos={estable("todos", async r=>{ for(const m of r.clips) await meter(m, "video"); toast(`${r.clips.length} momentos al final de la principal, en tu orden`); })}/>
        {borde("izq", true)}
        <div className="rd-panel" style={{display:"flex",flexDirection:"column",minWidth:0,background:"#0b0b0b"}}>
          <div style={{position:"relative",flex:1,minHeight:0,display:"flex",alignItems:"stretch",justifyContent:"center",padding:10,gap:6}}>
            {verFps && <Fps vista={vista} jugando={jugando}/>}
            {usarProxies && rutasVideo.length > proxiesListos && <div style={{position:"absolute",right:10,top:8,zIndex:2,fontSize:11,fontWeight:700,padding:"2px 7px",borderRadius:5,background:"rgba(0,0,0,0.6)",color:"#bbb"}}
              title="Copias ligeras para previsualizar: mientras se hacen, se ve el original">Preparando la previsualización fluida… {proxiesListos}/{rutasVideo.length}</div>}
            <ZonaLienzo onClick={jugar} onDoubleClick={()=>{ setJugando(0); setCompleta(true); }}>
              {completa ? createPortal(<div style={{position:"fixed",inset:0,zIndex:1500,background:"#000",display:"flex",alignItems:"center",justifyContent:"center"}} onDoubleClick={()=>setCompleta(false)}>{vistaEl}
                {/* (5/11, él: "que pueda salir de la vista ampliada con una X en la esquina, a parte de pulsando Esc") */}
                <button onClick={e=>{ e.stopPropagation(); setCompleta(false); }} onDoubleClick={e=>e.stopPropagation()} title="Salir de la vista ampliada (Esc)"
                  style={{position:"fixed",top:16,right:16,zIndex:1501,width:42,height:42,borderRadius:"50%",border:"1px solid rgba(255,255,255,0.35)",
                    background:"rgba(20,20,20,0.75)",color:"#fff",fontSize:22,lineHeight:"40px",cursor:"pointer",boxShadow:"0 4px 14px rgba(0,0,0,0.5)"}}>✕</button>
              </div>, document.body) : vistaEl}
            </ZonaLienzo>
            {verMedidor && <Medidor reloj={reloj} proyecto={p} ondas={ondas} motor={motor.current}/>}
            <PestanaRedes ajuste={vRedes} setAjuste={setVRedes} nombreDe={"@" + nombreRed} descDe={descRed} vertical={(p.alto || 1920) > (p.ancho || 1080)} derecha={verMedidor ? 78 : 4}/>
          </div>
          <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",justifyContent:"center",gap:6,padding:"6px 10px",borderTop:"1px solid #222"}}>
            <button onClick={()=>ir(0)} className="rd-ico" title="Al principio (Inicio)">{I.inicio}</button>
            <button onClick={()=>{ setJugando(0); ir([...M.puntosDeCorte(p)].reverse().find(x=>x < reloj.t - 0.01) ?? 0); }} className="rd-ico" title="Corte anterior (↑)">{I.atras}</button>
            <button onClick={jugar} className={"rd-ico grande"+(jugando?" on":"")} title="Reproducir / pausar (Espacio · J/K/L)">{jugando ? I.pausa : I.play}</button>
            <button onClick={()=>{ setJugando(0); ir(M.puntosDeCorte(p).find(x=>x > reloj.t + 0.01) ?? dur); }} className="rd-ico" title="Corte siguiente (↓)">{I.adelante}</button>
            <button onClick={()=>ir(dur)} className="rd-ico" title="Al final (Fin)">{I.final}</button>
            <span style={{width:12}}/><Contador reloj={reloj} fps={fps}/><span style={{color:"#777",fontFamily:"ui-monospace, Consolas, monospace",fontSize:13}}>/ {tcLargo(dur, fps)}</span>
            {Math.abs(jugando)>1 && <span style={{fontSize:11,color:"var(--gold)"}}>×{jugando}</span>}
            <span style={{flex:1}}/>
            <BotonesZoomLienzo/><span style={{width:6}}/>
            <button onClick={()=>setGuias(x=>!x)} className={"rd-ico"+(guias?" on":"")} title="Guías de YouTube Shorts (G)">{I.guias}</button>
            <button onClick={()=>setCompleta(true)} className="rd-ico" title="Pantalla completa (Ctrl+Shift+F)">{I.completa}</button>
          </div>
        </div>
        {borde("der", true)}
        <div className="rd-panel rd-insp" style={{padding:12,display:"flex",flexDirection:"column",gap:10,fontSize:12.5,overflowY:"auto"}}>
          <div style={{display:"flex",alignItems:"center",gap:6}}>
            <b style={{fontSize:13,flex:1,minWidth:0,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{elegidos.length ? (uno ? uno.nombre : `${elegidos.length} elegidos`) : "Propiedades"}</b>
            {uno && claseDe(uno) && <button onClick={copiarAtributos} className="rd-btn" style={{padding:"3px 8px",fontSize:11.5}}
              title="Copia todo lo de este clip (posición y tamaño, máscara, color, audio, voz…) para pegarlo de una vez en otros (Ctrl+Alt+C)">{I.copiar} Copiar atributos</button>}
          </div>
          {/* 30-11 (4.23): lo copiado, con sus apartados, para pegarlo en todos los elegidos o en toda su pista */}
          {portaAtrib.current && elegidos.length > 0 && <PanelAtributos pa={portaAtrib.current} marcados={marcadosAtrib} setMarcados={setMarcadosAtrib}
            nElegidos={destinosAtrib(false)} nPista={destinosAtrib(true)} onPegar={enPista=>pegarAtributos(false, enPista)}
            onCerrar={()=>{ portaAtrib.current = null; repintar(x=>x+1); }}/>}
          {!uno && elegidos.some(c=>c.ruta && !c.efecto && (p.pistas.find(x=>x.id===c.pista) || {}).tipo === "video") &&
            <ChipsMascaras lista={predef.mascaras} onAplicar={aplicarMascaraPredef} onQuitar={quitarMascaraPredef}
              nElegidos={elegidos.filter(c=>c.ruta && !c.efecto && (p.pistas.find(x=>x.id===c.pista) || {}).tipo === "video").length}/>}
          {!elegidos.length && <div style={{color:"#888",lineHeight:1.6}}>Elige un clip para ver y cambiar sus propiedades.<br/>Todos los atajos, en Configuración del Studio.</div>}
          {!elegidos.length && <div style={{display:"flex",flexDirection:"column",gap:6,borderTop:"1px solid #222",paddingTop:8}}>
            <b style={{fontSize:12.5}}>Marcadores <span style={{color:"#777",fontWeight:400}}>· M pone uno en el cabezal</span></b>
            {!(p.marcadores||[]).length && <span style={{color:"#777",fontSize:11.5}}>Aún no hay. Úsalos para apuntar momentos («aquí va el SFX», «cortar»…).</span>}
            {(p.marcadores||[]).map((m, k)=>{ const mm = typeof m === "number" ? {t:m, nombre:"", color:"#60a5fa"} : m;
              return <div key={k} style={{display:"flex",gap:5,alignItems:"center"}}>
                <button className="rd-btn" style={{padding:"3px 6px",fontFamily:"ui-monospace, Consolas, monospace",fontSize:11}} onClick={()=>{ setJugando(0); ir(mm.t); }} title="Ir al marcador">{tc(mm.t, fps)}</button>
                <input className="rd-input" value={mm.nombre || ""} placeholder="Nombre" style={{flex:1,minWidth:0,padding:"3px 6px"}}
                  onChange={e=>cambiarMarcador(k, {nombre:e.target.value}, true)} onBlur={()=>alGesto("fin")}/>
                {["#60a5fa","#f87171","#4ade80","#facc15","#c084fc"].map(col=><span key={col} onClick={()=>cambiarMarcador(k, {color:col})}
                  style={{width:12,height:12,borderRadius:3,background:col,cursor:"pointer",outline: mm.color===col ? "2px solid #fff" : "none"}}/>)}
                <button className="rd-ico peligro" style={{width:22,height:22}} title="Quitar" onClick={()=>cambiar(q=>({...q, marcadores:(q.marcadores||[]).filter((x, j)=>j!==k)}))}>×</button>
              </div>; })}
          </div>}
          {/* 17-12: varios subtítulos elegidos: dictar el guion de todos de una vez */}
          {elegidos.length > 1 && elegidos.every(c=>c.tipo === "sub") && <div style={{display:"flex",flexDirection:"column",gap:8}}>
            <div style={{fontSize:12,fontWeight:700}}>{elegidos.length} subtítulos elegidos</div>
            {botonDictar(elegidos.slice().sort((a, b)=>a.en - b.en), "sub", t=>dictarSubs(new Set(elegidos.map(c=>c.id)), t))}
            <div style={{fontSize:11.5,color:"#888",lineHeight:1.5}}>Dicta todo lo que dices en estos subtítulos, claro y de corrido. Lo que dictes manda: las palabras que coinciden se quedan en su momento exacto y las nuevas se reparten entre ellas.</div>
          </div>}
          {uno && uno.tipo === "sub" && <InspectorSub c={uno} alGesto={alGesto} cambiar={cambiarTarjeta}
            dictar={botonDictar([uno], "sub", t=>dictarSubs(new Set([uno.id]), t))}
            base={(plantillaDe(subsInfo, pistaSubs) || {}).estilo}
            onPos={pos=>cambiar(q=>({...q, pistas: q.pistas.map(pi=>pi.tipo!=="subtitulos" ? pi : {...pi, clips: pi.clips.map(x=>{ if(x.id!==uno.id) return x;
              const { pos: _, ...r } = x; return pos ? {...r, pos} : r; })})}))}
            onGuardarPlantilla={(nombre, estilo)=>guardarPlantillaSubs(nombre, estilo, uno.id)}
            onColor={(k, col)=>cambiar(q=>({...q, pistas: q.pistas.map(pi=>pi.tipo!=="subtitulos" ? pi : {...pi, clips: pi.clips.map(x=>x.id!==uno.id ? x : {...x,
              palabras: x.palabras.map((pp, j)=>j!==k ? pp : (col ? [pp[0], pp[1], pp[2], col] : [pp[0], pp[1], pp[2]]))})})}))}/>}
          {uno && uno.horario && !["transformar","anim","velocidad","color","fx","mascara"].includes(pestInsp) && <InspectorHorario c={uno} cambiarClip={cambiarClip} toast={toast}/>}
          {uno && uno.tipo === "contador" && <InspectorContador c={uno} W={p.ancho} cambiarClip={cambiarClip}
            onDuracion={d=>cambiarTiempos({...uno, hasta: +(uno.desde + M.cuantiza(d, fps)).toFixed(4)})}/>}
          {uno && uno.tipo === "texto" && <InspectorTexto c={uno} reloj={reloj} cambiarClip={cambiarClip} ir={t=>{ setJugando(0); ir(t); }} fuentes={fuentes} presets={presets} alGesto={alGesto} cambiarEstilo={cambiarEstilo} cambiarTexto={cambiarTexto} W={p.ancho} H={p.alto}
            dictar={botonDictar([uno], "texto", t=>{ cambiarTexto(t); alGesto("fin"); toast("Dictado puesto (Ctrl+Z para deshacer)"); })}
            estilos={estilosTexto} setEstilos={setEstilosTexto}/>}
          {/* 31/10 (v3.18): propiedades por pestañas, como CapCut: Básico · Transformar · Velocidad */}
          {uno && uno.ruta && <div style={{display:"flex",gap:3,flexWrap:"wrap"}}>
            {[["basico","Básico"], ...(esVideo ? [["transformar","Transformar"],["anim","Animación"],["color","Color"],["fx","Efectos"],["mascara","Máscara"]] : []), ...(uno.imagen ? [] : [["velocidad","Velocidad"]])].map(([k2, l])=>
              <button key={k2} onClick={()=>setPestInsp(k2)} className={"rd-tab"+(pestInsp===k2 || (!["transformar","anim","velocidad","color","fx","mascara"].includes(pestInsp) && k2==="basico") ? " on" : "")} style={{fontSize:11.5,padding:"5px 0"}}>{l}</button>)}
          </div>}
          {uno && uno.tomas && uno.tomas.length > 1 && <div style={{display:"flex",flexDirection:"column",gap:5,border:"1px solid rgba(212,175,55,0.35)",borderRadius:7,padding:7}}>
            <b style={{fontSize:12}}>Audición · {uno.tomas.length} tomas</b>
            <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
              {uno.tomas.map((t, k)=><span key={k} style={{display:"inline-flex",alignItems:"center",gap:2}}>
                <button className={"rd-chip"+((uno.toma || 0)===k ? " on" : "")} title={t.nombre} onClick={()=>cambiar(q=>M.elegirToma(q, uno.id, k))}>Toma {k + 1}</button>
                {(uno.toma || 0)!==k && <button className="rd-ico" style={{width:16,height:18,fontSize:11}} title="Quitar esta toma de la audición" onClick={()=>cambiar(q=>M.quitarToma(q, uno.id, k))}>×</button>}</span>)}
            </div>
            <span style={{fontSize:10.5,color:"#888"}}>{(uno.tomas[uno.toma || 0] || {}).nombre} · al exportar sale la elegida</span>
          </div>}
          {uno && uno.ruta && pestInsp==="transformar" && esVideo && <PanelTransformar c={uno} reloj={reloj} alGesto={alGesto} cambiarClip={cambiarClip} ir={t=>{ setJugando(0); ir(t); }}
            onRastrear={uno.pista !== "v1" ? ()=>rastrear(uno) : null} rastreando={rastreando}
            onCara={uno.imagen ? null : o=>seguirCara(uno, o)} haciendoCara={haciendoCara}/>}
          {uno && uno.ruta && pestInsp==="velocidad" && <PanelVelocidad c={uno} alGesto={alGesto} cambiarClip={cambiarClip}/>}
          {uno && uno.ruta && pestInsp==="color" && esVideo && <PanelColor c={uno} alGesto={alGesto} cambiarClip={cambiarClip} reloj={reloj}/>}
          {uno && uno.ruta && pestInsp==="anim" && esVideo && <PanelAnim c={uno} cambiarClip={cambiarClip}
            onVer={(cual, d)=>{ setJugando(0); const t0 = cual === "entrada" ? uno.en : Math.max(uno.en, fin(uno) - d - 0.3); ir(t0); setTimeout(()=>setJugando(1), 60);
              setTimeout(()=>{ if(jugandoRef.current) detener(); }, (d + 0.5) * 1000 + 60); }}/>}
          {uno && uno.ruta && pestInsp==="fx" && esVideo && <PanelFx c={uno} alGesto={alGesto} cambiarClip={cambiarClipFx} reloj={reloj}/>}
          {uno && uno.ruta && pestInsp==="mascara" && esVideo && <PanelMascara c={uno} W={p.ancho} H={p.alto} alGesto={alGesto} cambiarClip={cambiarClip}
            predef={predef.mascaras} onAplicarPredef={aplicarMascaraPredef} onQuitarPredef={quitarMascaraPredef} onGuardarPredef={(n, t)=>guardarMascaraPredef(uno, n, t)}/>}
          {(!uno || !uno.ruta || !["transformar","anim","velocidad","color","fx","mascara"].includes(pestInsp) || (["transformar","anim","color","fx","mascara"].includes(pestInsp) && !esVideo) || (pestInsp==="velocidad" && uno.imagen)) && <>
          {uno && <div style={{color:"#aaa",lineHeight:1.7,fontFamily:"ui-monospace, Consolas, monospace",fontSize:11.5}}>
            {uno.ruta ? <div style={{display:"grid",gridTemplateColumns:"auto 1fr",gap:"4px 8px",alignItems:"center",fontFamily:"system-ui",fontSize:12,color:"#ccc"}}>
              {/* 31/10, él: "modificar los atributos de la música y los SFX, desde dónde empiezan y dónde acaban, o su volumen (como DaVinci)" */}
              <span>Empieza en la línea</span><NumTiempo v={uno.en} fps={fps} onCambiar={x=>cambiarTiempos({...uno, en:Math.max(0, x)})}/>
              <span>Desde (archivo)</span><NumTiempo v={uno.desde} fps={fps} onCambiar={x=>cambiarTiempos({...uno, desde:Math.max(0, Math.min(uno.hasta - 1/fps, x))})}/>
              <span>Hasta (archivo)</span><NumTiempo v={uno.hasta} fps={fps} onCambiar={x=>cambiarTiempos({...uno, hasta:Math.max(uno.desde + 1/fps, Math.min(uno.dur_src ?? 1e9, x))})}/>
              <span style={{color:"#888"}}>Dura</span><span style={{fontFamily:"ui-monospace, Consolas, monospace",color:"#999"}}>{tc(largo(uno), fps)}</span>
            </div> : <>
            <div>Línea · {tc(uno.en, fps)} → {tc(fin(uno), fps)}</div>
            <div>Dura · {tc(largo(uno), fps)}</div></>}
          </div>}
          {elegidos.length>0 && !elegidos.every(c=>c.tipo==="texto" || c.tipo==="contador" || c.tipo==="sub" || c.imagen || c.efecto) && <>
            {[["Volumen","vol",0,4,0.01,v=>(v <= 0.001 ? "−∞" : (20*Math.log10(v) >= 0 ? "+" : "") + (20*Math.log10(v)).toFixed(1)) + " dB · " + Math.round(v*100)+"%"],["Fundido de entrada","fade_in",0,3,0.05,v=>v.toFixed(2)+" s"],["Fundido de salida","fade_out",0,3,0.05,v=>v.toFixed(2)+" s"]].map(([n,campo,a,b,st,fmt])=>{
              const conKf = campo==="vol" && uno && ((uno.kf || {}).vol || []).length > 0;
              const v = campo==="vol" && uno ? M.volEn(uno, tRelDe(uno)) : (elegidos[0][campo] ?? (campo==="vol" ? 1 : 0));
              const tope = x => Math.max(a, Math.min(x, campo==="vol" ? 4 : (uno ? largo(uno)/2 : 3)));     // (16-12: hasta +12 dB)
              const poner = (x, gesto) => campo==="vol" && uno ? ponerVol(uno, tope(x), gesto) : ponerEnElegidos(campo, tope(x), gesto);
              // (5/11, él: "que en las propiedades haya botones para subir o bajar las características, a parte de la barra"):
              // el volumen de 1 dB en 1 dB, los fundidos de 0,1 s en 0,1 s
              const paso = d => campo==="vol" ? (v <= 0.001 ? (d > 0 ? Math.pow(10, -40/20) : 0) : v * Math.pow(10, d/20)) : Math.round((v + d * 0.1) * 100) / 100;
              const enKf = conKf && ((uno.kf.vol || []).some(x=>Math.abs(x[0] - tRelDe(uno)) < 0.02));
              const bt = { padding:"0 8px", height:24, borderRadius:6, border:"1px solid #333", background:"#1a1a1a", color:"#ddd", cursor:"pointer", fontSize:14, lineHeight:"22px" };
              return <div key={campo} style={{display:"flex",flexDirection:"column",gap:4}}><span style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>{n}
                  <span style={{display:"flex",gap:6,alignItems:"center"}}><span style={{color:"#999"}}>{fmt(v)}</span>
                    {campo==="vol" && uno && <button onClick={()=>alternarKfVol(uno)} title={enKf ? "Quitar el punto del cabezal" : "Poner un punto de volumen en el cabezal (para que suba o baje en un trozo)"}
                      style={{...bt, height:20, lineHeight:"18px", padding:"0 6px", color: enKf ? "#D4AF37" : conKf ? "#b9a35a" : "#888", fontSize:12}}>◆</button>}</span></span>
                <span style={{display:"flex",gap:6,alignItems:"center"}}>
                  <button style={bt} onClick={()=>campo==="vol" && !uno ? volRelativo(-1) : poner(paso(-1))} title={campo==="vol" ? (uno ? "−1 dB" : "−1 dB a cada uno (siguen igual de igualados)") : "−0,1 s"}>−</button>
                  <input type="range" min={a} max={b} step={st} value={v} style={{flex:1,minWidth:0}} onPointerDown={()=>alGesto("inicio")} onPointerUp={()=>alGesto("fin")}
                    onChange={e=>poner(Number(e.target.value), true)}/>
                  <button style={bt} onClick={()=>campo==="vol" && !uno ? volRelativo(1) : poner(paso(+1))} title={campo==="vol" ? (uno ? "+1 dB" : "+1 dB a cada uno (siguen igual de igualados)") : "+0,1 s"}>+</button>
                  {campo==="vol" && uno && <Num v={v <= 0.0001 ? -60 : +(20 * Math.log10(v)).toFixed(1)} dec={1} paso={0.5} min={-60} max={12} ancho={56}
                    title="Volumen en dB (escríbelo exacto; −60 = mudo, hasta +12)" onCambiar={x=>poner(x <= -59.9 ? 0 : Math.pow(10, x / 20))}/>}
                </span>
                {campo==="vol" && conKf && <span style={{fontSize:11,color:"#9a8a4a"}}>◆ {uno.kf.vol.length} punto{uno.kf.vol.length > 1 ? "s" : ""}: la barra cambia el volumen en el cabezal</span>}
              </div>;
            })}
            {/* (16-12) igualar el volumen: la referencia se elige en la línea de tiempo y queda marcada */}
            <IgualarVolumen elegidos={elegidos} refClip={todos.find(c=>c.id===refVol) || null} eligiendo={eligiendoRef} toast={toast}
              nombreDe={c=>(c.nombre || "clip") + " · " + tc(c.en, fps)}
              onElegir={()=>{ setEligiendoRef(x=>!x); }} onQuitarRef={()=>{ setRefVol(null); setEligiendoRef(false); }}
              onIrRef={()=>{ const r = todos.find(c=>c.id===refVol); if(r){ setJugando(0); ir(r.en); } }}
              medir={async cs=>{ const h = await deHecho(["redsonoridad", JSON.stringify(cs.map(c=>({ id:c.id, ruta:c.ruta, desde:c.desde, hasta:c.hasta, voz:c.voz || null })))]); return h.sonoridad || {}; }}
              aplicar={(vols, rel)=>{ let n = 0; cambiar(q=>({...q, pistas: q.pistas.map(pi=>pi.bloqueada ? pi : {...pi, clips: pi.clips.map(c=>{
                if(vols[c.id] == null) return c; n++; const viejo = c.vol ?? 1, nuevo = vols[c.id];
                // (con puntos de volumen, se escalan todos lo mismo)
                const kv = (c.kf || {}).vol; const kf = kv && kv.length ? {...c.kf, vol: kv.map(k=>[k[0], +Math.min(4, k[1] * (viejo > 1e-4 ? nuevo / viejo : 1)).toFixed(4), ...k.slice(2)])} : c.kf;
                return {...c, vol: nuevo, ...(kf ? {kf} : {})}; })})})); if(rel) toast("Volumen de los elegidos cambiado (siguen igualados)"); return n; }}/>
            {uno && uno.ruta && !uno.imagen && (uno.pista !== "v1") && !(todos.find(x=>x.id===uno.id) || {}).efecto &&
              p.pistas.some(pi=>pi.tipo==="audio" && pi.clips.some(x=>x.id===uno.id)) &&
              <RecorteAudio c={uno} onda={ondas[uno.ruta]} fps={fps} alGesto={alGesto} cambiarClip={cambiarClip}/>}
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              <button onClick={silenciar} className={"rd-ico"+(elegidos.every(c=>c.silencio)?" on":"")} title="Silenciar (Shift+M)">{elegidos.every(c=>c.silencio) ? I.mudo : I.sonido}</button>
              {elegidos.some(c=>c.pista==="v1") && <button onClick={extraer} className="rd-ico" title="Extraer el audio a una pista (Ctrl+Shift+S)">{I.extraer}</button>}
              <button onClick={dividir} className="rd-ico" title="Dividir (Ctrl+B)">{I.dividir}</button>
              <button onClick={duplicar} className="rd-ico" title="Duplicar (Ctrl+D)">{I.duplicar}</button>
              <button onClick={eliminar} className="rd-ico peligro" title="Eliminar (Supr)">{I.borrar}</button>
            </div>
            {uno && uno.ruta && !uno.imagen && !uno.efecto && <SeccionVoz c={uno} procesar={procesarVoz} toast={toast}
              cambiarClip={n=>{ const ya = M.todos(pRef.current).find(x=>x.id===n.id); if(ya) cambiarClip({...ya, voz:n.voz}); }}/>}
          </>}
          </>}
        </div>
      </div>
      {borde("alto", false)}
      {/* barra de la línea de tiempo */}
      <div className="rd-herr">
        <button onClick={()=>setHerramienta("sel")} className={"rd-ico"+(herramienta==="sel"?" on":"")} title="Selección (V)">{I.seleccion}</button>
        <button onClick={()=>setHerramienta("cuchilla")} className={"rd-ico"+(herramienta==="cuchilla"?" on":"")} title="Cuchilla: clic en un clip = cortar ahí (B)">{I.cuchilla}</button>
        <button onClick={()=>setHerramienta("deslizar")} className={"rd-ico"+(herramienta==="deslizar"?" on":"")} style={{fontSize:15}} title="Deslizar (Y): arrastrar un clip cambia qué trozo del archivo enseña, sin moverlo ni cambiar su largo">⇆</button>
        <button onClick={()=>setHerramienta("rodillo")} className={"rd-ico"+(herramienta==="rodillo"?" on":"")} style={{fontSize:15}} title="Rodillo (R): arrastrar el borde entre dos clips seguidos mueve el corte (uno crece, el otro encoge)">⇹</button>
        <span className="rd-sep"/>
        <button onClick={deshacer} disabled={!pasado.current.length} className="rd-ico" title="Deshacer (Ctrl+Z)">{I.deshacer}</button>
        <button onClick={rehacer} disabled={!futuro.current.length} className="rd-ico" title="Rehacer (Ctrl+Shift+Z)">{I.rehacer}</button>
        <button onClick={()=>setMenuHist(x=>!x)} disabled={!pasado.current.length && !futuro.current.length} className={"rd-ico"+(menuHist?" on":"")} title="Historial: vuelve a cualquier paso" style={{fontSize:15}}>☰</button>
        {menuHist && createPortal(<div onMouseDown={()=>setMenuHist(false)} style={{position:"fixed",inset:0,zIndex:2000}}>
          <div className="rd-menu" onMouseDown={e=>e.stopPropagation()} style={{left:120,bottom:window.innerHeight - (document.querySelector(".rd-herr") || {getBoundingClientRect:()=>({top:400})}).getBoundingClientRect().top + 4,maxHeight:"60vh",overflowY:"auto",minWidth:300}}>
            {(()=>{ const todosE = [...pasado.current, pRef.current, ...futuro.current], ahora = pasado.current.length, filas = [];
              for(let j = todosE.length - 1; j >= Math.max(0, todosE.length - 80); j--){
                const h = horas.current.get(todosE[j]);
                filas.push(<button key={j} onClick={()=>{ irAHistorial(j); }} style={{opacity: j > ahora ? 0.45 : 1, fontWeight: j === ahora ? 800 : 500, color: j === ahora ? "var(--gold)" : undefined}}>
                  <span>{j === 0 ? "Al abrir" : M.resumenCambio(todosE[j - 1], todosE[j])}</span>
                  <kbd>{j === ahora ? "ahora" : h ? new Date(h).toLocaleTimeString().slice(0, 8) : ""}</kbd></button>);
              }
              return filas; })()}
            {versiones && versiones.length > 0 && <div style={{borderTop:"1px solid #333",marginTop:4,paddingTop:4}}>
              <div style={{padding:"4px 10px",fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}>GUARDADOS ANTERIORES</div>
              {versiones.map(v=><button key={v.id} onClick={()=>volverAVersion(v)}><span>{v.original ? "La primera versión" : new Date(v.t).toLocaleDateString("es-ES", {weekday:"long", day:"numeric", month:"long"})}</span>
                <kbd>{new Date(v.t).toLocaleTimeString().slice(0, 5)}</kbd></button>)}
            </div>}
          </div></div>, document.body)}
        <span className="rd-sep"/>
        <button onClick={dividir} className="rd-ico" title="Dividir en el cabezal (Ctrl+B)">{I.dividir}</button>
        <button onClick={()=>borrarLado(true)} className="rd-ico" title="Borrar a la izquierda (Q)">{I.izq}</button>
        <button onClick={()=>borrarLado(false)} className="rd-ico" title="Borrar a la derecha (W)">{I.der}</button>
        <button onClick={eliminar} disabled={!sel.size} className="rd-ico peligro" title="Eliminar (Supr)">{I.borrar}</button>
        <span className="rd-sep"/>
        <button onClick={()=>copiar(false)} disabled={!sel.size} className="rd-ico" title="Copiar (Ctrl+C)">{I.copiar}</button>
        <button onClick={()=>pegar()} disabled={!porta.length} className="rd-ico" title="Pegar en el cabezal (Ctrl+V)">{I.pegar}</button>
        <button onClick={duplicar} disabled={!sel.size} className="rd-ico" title="Duplicar (Ctrl+D)">{I.duplicar}</button>
        <button onClick={extraer} disabled={!elegidos.some(c=>c.pista==="v1")} className="rd-ico" title="Extraer audio (Ctrl+Shift+S)">{I.extraer}</button>
        <span className="rd-sep"/>
        <button onClick={marcador} className="rd-ico" title="Marcador (M)">{I.marcador}</button>
        <button onClick={()=>setIman(x=>!x)} className={"rd-ico"+(iman?" on":"")} title="Imán: se pega a los bordes al arrastrar (N)">{I.iman}</button>
        <button onClick={()=>setZoomCabezal(x=>!x)} className={"rd-ico"+(zoomCabezal?" on":"")}
          title={zoomCabezal ? "Zoom al cabezal: Ctrl+rueda acerca y aleja alrededor del cabezal (pulsa para hacerlo donde esté el ratón)" : "Zoom donde está el ratón (pulsa para que el zoom sea alrededor del cabezal)"}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="10" cy="10" r="6"/><path d="M14.5 14.5 20 20"/><path d="M10 2v16" strokeWidth="1.6"/><path d="M7.5 2h5l-2.5 3z" fill="currentColor" strokeWidth="1"/></svg></button>
        <button onClick={()=>cambiar(q=>({...q, magnetica: !q.magnetica}))} className={"rd-ico"+(p.magnetica?" on":"")}
          title={p.magnetica ? "Pista principal magnética: los clips se juntan solos (pulsa para moverlos libres)" : "Pista principal libre: cada clip donde lo sueltes (pulsa para que se junten solos)"}>{I.magnetica}</button>
        <button onClick={anadirPistaVideo} className="rd-ico" title="Pista de vídeo encima de la principal (superposición: vídeo dentro de vídeo, imágenes, máscaras)">{I.capa}</button>
        <button onClick={anadirPista} className="rd-ico" title="Pista de audio nueva">{I.pista}</button>
        <span className="rd-sep"/>
        <button onClick={()=>{ if(skim) verEn(null); setSkim(x=>!x); }} className={"rd-btn"+(skim?" on":"")} style={{padding:"4px 8px",fontSize:11.5}} title="Previsualizar al pasar el ratón por la línea de tiempo, sin mover el cabezal (S)">Ver al pasar</button>
        <button onClick={()=>setConectados(x=>!x)} className={"rd-btn"+(conectadosOn?" on":"")} style={{padding:"4px 8px",fontSize:11.5}} title="Clips conectados: al mover o quitar un clip de la principal, los SFX, textos y subtítulos que tiene encima van con él">Conectados</button>
        <span className="rd-alto" title="Alto de las pistas (H: bajas / normales)" style={{display:"inline-flex",alignItems:"center",gap:4,fontSize:11,color:"#aaa"}}>Alto
          <input type="range" min={0.3} max={1.2} step={0.05} value={altoPistas} onChange={e=>setAltoPistas(Number(e.target.value))} style={{width:70}}/></span>
        <span style={{flex:1}}/>
        <button onClick={()=>setZoom(z=>Math.max(0.5,z/1.4))} className="rd-ico" title="Alejar (Ctrl+-)">{I.menos}</button>
        <input type="range" min={0} max={1} step={0.001} value={Math.log(zoom/0.5)/Math.log(4000)} onChange={e=>setZoom(0.5*Math.pow(4000, Number(e.target.value)))} className="rd-zoom" style={{width:150}}/>
        <button onClick={()=>setZoom(z=>Math.min(2000,z*1.4))} className="rd-ico" title="Acercar (Ctrl++)">{I.mas}</button>
        <button onClick={ajustar} className="rd-ico" title="Ver todo (Shift+Z)">{I.ajustar}</button>
      </div>
      {eligiendoMini && (
        <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",padding:"8px 12px",background:"rgba(212,175,55,0.14)",borderTop:"1px solid #D4AF37",borderBottom:"1px solid #D4AF37",fontSize:12.5}}>
          <span><b>Elige la miniatura:</b> mueve el cabezal al fotograma que quieras (se ve en el visor, con sus textos) y pulsa «Usar este fotograma».</span>
          <span style={{flex:1}}/>
          {/* (6/11, él: «el final es el final, no hay más»): sin elegir nada; se exporta lo que hay en el timeline */}
          <button className="rd-btn primario" onClick={()=>{ const c = eligiendoMini; cambiar(q=>({...q, portada: M.cuantiza(reloj.t, fps)})); setEligiendoMini(null); exportarYa(c); }}>
            Usar este fotograma y exportar <kbd>{tc(reloj.t, fps)}</kbd></button>
          <button className="rd-btn" onClick={()=>{ const c = eligiendoMini; cambiar(q=>({...q, portada: null})); setEligiendoMini(null); exportarYa(c); }}>Sin miniatura</button>
          <button className="rd-btn" onClick={()=>setEligiendoMini(null)}>Cancelar</button>
        </div>)}
      {eligiendoRef && (
        <div style={{display:"flex",alignItems:"center",gap:8,padding:"8px 12px",background:"rgba(74,222,128,0.12)",borderTop:"1px solid #4ade80",borderBottom:"1px solid #4ade80",fontSize:12.5}}>
          <span><b>Igualar el volumen:</b> pulsa en la línea de tiempo el clip que suena bien (la referencia).</span>
          <span style={{flex:1}}/>
          <button className="rd-btn" onClick={()=>setEligiendoRef(false)}>Cancelar (Esc)</button>
        </div>)}
      {/* (22-12) lo que se quedó sin guardar la última vez */}
      {borrador && (
        <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",padding:"8px 12px",background:"rgba(212,175,55,0.14)",borderTop:"1px solid #D4AF37",borderBottom:"1px solid #D4AF37",fontSize:12.5}}>
          <span><b>Hay trabajo sin guardar</b> del {new Date(borrador.t).toLocaleString("es-ES", {day:"numeric", month:"long", hour:"2-digit", minute:"2-digit"})}: {borrador.p.nombre ? "«" + borrador.p.nombre + "»" : "un proyecto sin nombre"}, {tc(M.total(borrador.p), borrador.p.fps || 30)} de vídeo.</span>
          <span style={{flex:1}}/>
          <button className="rd-btn primario" onClick={async ()=>{ const b = borrador; if(!(await antesDeCambiar("Recuperar lo que no se guardó"))) return; setBorrador(null); cargarProyecto(b.p, "");
            claveProy.current = b.id; sucio.current = true; repintar(x=>x+1); toast(b.p.nombre ? "Recuperado: revisa el nombre y guárdalo" : "Recuperado: ponle un nombre arriba y se guardará solo"); }}>Recuperar</button>
          <button className="rd-btn" onClick={()=>setBorrador(null)}>Luego</button>
          <button className="rd-btn" onClick={()=>{ if(window.confirm("¿Borrar ese trabajo sin guardar? No se puede recuperar.")){ borradorQuitar(borrador.id); setBorrador(leerBorradores()[0] || null); } }}>Borrarlo</button>
        </div>)}
      {fondos.length > 0 && (
        <div className="rd-fondos" style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",padding:"8px 12px",background:"rgba(212,175,55,0.14)",borderTop:"1px solid #D4AF37",borderBottom:"1px solid #D4AF37",fontSize:12.5}}>
          <span style={{flex:"1 1 380px"}}><b>{fondos.length === 1 ? "Fondo ya usado:" : "Fondos ya usados:"}</b> {fondos.map(x=>`${x.nombre} (${((x.usos[x.usos.length - 1] || {}).proyecto || "").replace(/^RDeRandom - /, "")})`).join(", ")}. ¿{fondos.length === 1 ? "Lo mando" : "Los mando"} a la papelera?
            {" "}<span style={{color:"#bbb"}}>Si luego quieres corregir el vídeo, tendrás que recuperar{fondos.length === 1 ? "lo" : "los"} de ella.</span>
            {fondos.some(x=>x.otros.length) && <b style={{color:"#f87171"}}> También {fondos.length === 1 ? "está puesto" : "están puestos"} en: {[...new Set(fondos.flatMap(x=>x.otros))].map(n=>"«" + n.replace(/^RDeRandom - /, "") + "»").join(", ")}.</b>}</span>
          <button className="rd-btn primario" disabled={quitandoFondos || ocupado} onClick={()=>decidirFondos("papelera")}>A la papelera</button>
          <button className="rd-btn" disabled={quitandoFondos} onClick={()=>decidirFondos("dejar")}>{fondos.length === 1 ? "Dejarlo" : "Dejarlos"}</button>
        </div>)}
      {yaExiste && (
        <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",padding:"8px 12px",background:"rgba(248,113,113,0.12)",borderTop:"1px solid #f87171",borderBottom:"1px solid #f87171",fontSize:12.5}}>
          <span>Ya hay un vídeo con ese nombre: <b>{yaExiste.salida.split(/[\\/]/).slice(-2).join(" / ")}</b></span>
          <span style={{flex:1}}/>
          <button className="rd-btn primario" onClick={()=>{ const c = yaExiste.como; setYaExiste(null); exportarYa(c, "--reemplazar"); }}>Reemplazarlo</button>
          <button className="rd-btn" onClick={()=>{ const c = yaExiste.como; setYaExiste(null); exportarYa(c, "--copia"); }}>Guardar una copia (2)</button>
          <button className="rd-btn" onClick={()=>setYaExiste(null)}>Cancelar</button>
        </div>)}
      <div className="rd-linea">
        <LineaTiempo proyecto={p} zoom={zoom} setZoom={setZoom} sel={sel} setSel={setSel} herramienta={herramienta} iman={iman} zoomCabezal={zoomCabezal}
          reloj={reloj} jugando={jugandoRef} tiras={tiras} ondas={ondas}
          onIr={t=>{ setJugando(0); ir(t); }} onGesto={alGesto} onDividirEn={dividirEn}
          onSoltarMedio={(m, pi, t)=>m.contador ? meterContador(m.contador.modo, m.contador.estilo, t, pi.tipo==="texto" ? pi.id : null) : m.efecto ? meterEfecto((efectos || []).find(x=>x.id===m.efecto) || {id:m.efecto, nombre:m.nombre}, false, t, pi.id) : m.texto ? meterTexto(m.texto, t, pi.tipo==="texto" ? pi.id : null) : meter(m, pi.tipo==="video" ? "video" : "audio", t, pi.id)}
          onMenu={(e, c, pi)=>{ e.preventDefault(); if(!sel.has(c.id)) setSel(new Set([c.id])); setMenu({x:e.clientX, y:e.clientY, pista:pi.id}); }}
          escalaAlto={altoPistas} skim={skim} onSkim={verEn} refId={refVol} onVerKf={c=>cambiarClip({...c, verKf: c.verKf !== true})}
          elegirClip={eligiendoRef ? (c=>{ if(!c.ruta || c.imagen || c.efecto){ toast("Ese clip no tiene sonido: elige otro"); return; }
            setRefVol(c.id); setEligiendoRef(false); toast(`Referencia: «${c.nombre || "clip"}» (${tc(c.en, fps)}). Ahora elige los clips a igualar y pulsa «Igualar»`); }) : null}
          onDoble={(e, c, pi)=>{ setSel(new Set([c.id])); setJugando(0); if(pi.tipo==="texto" || pi.tipo==="subtitulos") setTimeout(()=>{ const ta = document.querySelector(".rd-insp textarea"); if(ta){ ta.focus(); ta.select(); } }, 60); else ir(Math.min(Math.max(reloj.t, c.en), fin(c) - 1/fps)); }}
          onPista={accionPista}/>
      </div>
      {menuEl}
      <AjustesEditor abierto={ajustesAb} onCerrar={()=>setAjustesAb(false)} usarProxies={usarProxies} setUsarProxies={setUsarProxies}
        verFps={verFps} setVerFps={setVerFps} verMedidor={verMedidor} setVerMedidor={setVerMedidor}
        proxiesListos={proxiesListos} proxiesTotal={rutasVideo.length} toast={toast}/>
    </div>);
}

const CSS = `
.rd-app { position:fixed; inset:0; display:flex; flex-direction:column; background:#0e0e0e; color:#eaeaea; font-family:system-ui,-apple-system,"Segoe UI",sans-serif; user-select:none; }
.rd-barra { display:flex; align-items:center; gap:8px; padding:8px 12px; border-bottom:1px solid #222; background:#141414; flex-wrap:nowrap; }
.rd-barra-izq { display:flex; align-items:center; gap:8px; flex:1 1 auto; min-width:0; overflow-x:auto; overflow-y:hidden; scrollbar-width:none; }
.rd-barra-izq::-webkit-scrollbar { display:none; }
.rd-barra-izq > * { flex-shrink:0; }
.rd-barra-izq .rd-nombre { flex:0 1 260px; width:260px; min-width:130px; }
.rd-barra-der { display:flex; align-items:center; gap:8px; flex:none; }
.rd-herr { overflow-x:auto; overflow-y:hidden; scrollbar-width:none; }
.rd-herr::-webkit-scrollbar { display:none; }
.rd-herr > * { flex-shrink:0; }
@media (max-width:1700px) { .rd-opc { display:none; } }
@media (max-width:1450px) { .rd-logo { display:none !important; } .rd-opc2 { display:none; } .rd-herr .rd-alto { display:none !important; } .rd-herr .rd-zoom { width:90px !important; } }
@media (max-width:1150px) { .rd-estado { display:none !important; } .rd-barra-izq .rd-nombre { flex-basis:170px; } }
.rd-medio-fila { display:grid; grid-template-columns: minmax(250px, 22%) 6px minmax(0,1fr) 6px minmax(220px, 18%); gap:0; padding:6px; height:52vh; min-height:300px; }
.rd-borde { position:relative; z-index:5; }
.rd-borde.v { cursor:col-resize; }
.rd-borde.h { cursor:row-resize; height:6px; margin:-3px 6px -3px; flex-shrink:0; }
.rd-borde::after { content:""; position:absolute; border-radius:2px; background:transparent; transition:background .12s; }
.rd-borde.v::after { left:2px; width:2px; top:30%; bottom:30%; }
.rd-borde.h::after { top:2px; height:2px; left:40%; right:40%; }
.rd-borde:hover::after, .rd-borde:active::after { background:var(--gold); }
.rd-panel { background:#151515; border:1px solid #232323; border-radius:8px; min-height:0; overflow:hidden; contain:layout paint; }
.rd-herr { display:flex; align-items:center; gap:4px; padding:5px 10px; border-top:1px solid #222; border-bottom:1px solid #222; background:#141414; }
.rd-linea { flex:1; min-height:0; display:flex; overflow:hidden; contain:layout paint; }
.rd-ico { display:inline-flex; align-items:center; justify-content:center; width:32px; height:30px; border-radius:6px; border:1px solid transparent; color:#cfcfcf; background:transparent; cursor:pointer; flex-shrink:0; font-size:12px; }
.rd-ico:hover:not(:disabled) { background:#252525; color:#fff; }
.rd-ico.on { background:rgba(212,175,55,0.18); color:var(--gold); border-color:rgba(212,175,55,0.45); }
.rd-ico.grande { width:40px; height:34px; }
.rd-ico.peligro:hover:not(:disabled) { color:#f87171; }
.rd-ico:disabled { opacity:.3; cursor:default; }
.rd-btn { display:inline-flex; align-items:center; gap:6px; font-size:12.5px; font-weight:600; padding:6px 11px; border-radius:7px; border:1px solid #2c2c2c; color:#d6d6d6; background:#1b1b1b; cursor:pointer; white-space:nowrap; }
.rd-btn:hover:not(:disabled) { background:#242424; }
.rd-btn.on { border-color:rgba(212,175,55,0.55); color:var(--gold); }
.rd-btn.primario { background:var(--gold); color:#000; border-color:var(--gold); }
.rd-btn:disabled { opacity:.45; cursor:default; }
.rd-input { font-size:12.5px; padding:6px 9px; border-radius:7px; border:1px solid #2c2c2c; background:#0f0f0f; color:#eee; user-select:text; }
.rd-tab { flex:1; font-size:12.5px; font-weight:600; padding:6px 0; border-radius:6px; border:1px solid #2a2a2a; color:#bbb; background:transparent; cursor:pointer; }
.rd-tab.on { background:#262626; color:#fff; border-color:#3a3a3a; }
.rd-chip { font-size:11px; padding:3px 8px; border-radius:999px; border:1px solid #2c2c2c; color:#bbb; background:transparent; cursor:pointer; }
.rd-chip.on { background:rgba(212,175,55,0.16); color:var(--gold); border-color:rgba(212,175,55,0.45); }
.rd-medio { display:flex; gap:7px; align-items:center; padding:4px 5px; border-radius:7px; border:1px solid #232323; cursor:grab; background:#181818; }
.rd-medio:hover { border-color:#3a3a3a; background:#1d1d1d; }
.rd-sep { width:1px; height:20px; background:#2c2c2c; margin:0 4px; }
.rd-etiqueta { font-size:12px; font-weight:700; padding:4px 9px; border-radius:6px; background:rgba(212,175,55,0.15); color:var(--gold); }
.rd-menu { position:fixed; min-width:220px; background:#1c1c1c; border:1px solid #333; border-radius:8px; padding:4px; box-shadow:0 12px 32px rgba(0,0,0,0.6); }
.rd-menu button { display:flex; justify-content:space-between; gap:16px; width:100%; padding:7px 10px; border-radius:5px; font-size:12.5px; color:#e5e5e5; background:transparent; border:0; cursor:pointer; text-align:left; }
.rd-menu button:hover { background:#2a2a2a; }
.rd-menu kbd { font-size:11px; color:#888; font-family:ui-monospace, Consolas, monospace; }
.rd-fuente { display:block; width:100%; text-align:left; padding:5px 9px; border:0; cursor:pointer; font-size:15px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.rd-fuente:hover { background:#1f1f1f !important; }
.rd-app input[type=range] { accent-color: var(--gold); }
`;
