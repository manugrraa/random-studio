import React from "react";
const { useState, useEffect, useRef, useMemo, useCallback } = React;
import { logoSvg } from "./marca_apps";
import { AgentView } from "./agente";
import { RankingView } from "./ranking";
import { DirectosView, ClipsView } from "./clon";
import { BrutosView } from "./brutos";
import { esPerfilDeEmpresa, reconectarEmpresa, terminarReconexionEmpresa } from "./brutos_drive";
import { esLocal, perfilActual as perfilDeAhora, esSegundaVentana, PERFILES as PERFILES_TODOS } from "./perfiles";
import { tipoPerfil, empresaDe } from "./perfil_estado";
import { ConvertidorView } from "./convertidor";
import { ConvertidorRedesView } from "./convertidor_redes";
import { HistoriasView } from "./historias";
import { ordenarTabs, useModulosOff, useOrdenModulos } from "./modulos";
import { AdminView, esAdmin, useRolEquipo, useSolicitudesPendientes } from "./admin";
import { iniciarRemotoEscritorio, iniciarTrabajador, terminadasEstado } from "./remoto";
import { videosAbiertos } from "./maggi_videos";
import { iniciarVigilante } from "./vigilante";
import { iniciarCopiaNube } from "./copia_nube";   // (22-12) la copia de seguridad diaria de la base de datos
import { AvisoActualizacion } from "./actualizar";
import { AlarmaSemanal } from "./alarma_semanal";   // (14-12) la revisión semanal de RandomHistorias
import { UsoClaude } from "./uso_claude";
import { ChecklistsView } from "./checklists";
import { EstadoHistoriasLateral } from "./cola";
import { RandomChatView, useSesionChat } from "./randomchat";
import { ConfigView, GlobalSearch } from "./ajustes";
import { BarraLateral, PerfilMovil, ListaAgrupada, CabeceraPerfilMovil } from "./navegacion";
import { abrirEnEditor } from "./random_editor";
import { useCalendarioNegocio } from "./calendario_negocio";   // (22-12) el calendario de cada negocio, con lo suyo de MDM Studio
import { recogerTerminados } from "./terminados_calendario";   // (16-12) los montados, solos al calendario
import { detectar as detectarIdeas, guardarCache as guardarCacheIdeas, leerCache as leerCacheIdeas } from "./ideas_series";   // (4.143.0) vídeo montado ↔ idea
// (6-12, 4.48.0) en el móvil, el RandomEditor del móvil (revisar, cortar y exportar en el PC de casa)
const EditorMovil = React.lazy(() => import("./editor_movil/EditorMovil").then(m => ({ default: m.EditorMovil })));
import { APP_VERSION, DEFAULT_FORMATS, Icons, SEED, STATUSES, arreglarTextos, clone, dnd, makeVideo, uid, useToast } from "./base";
import { DEFAULT_TASK_LISTS, StatStrip, clasificarFormato, clearStore, cloudFecha, cloudLoad, cloudSave, cloudSaveUrgente, completarChecklist, ensureAuth, esFormatosV2, fireNotification, getClient, getSyncCode, loadStore, migrarFormatosV2, normalizarDatos, pruneTombs, registerNotifSW, saveStore, storeSyncCode, ytCaptureAuthFromHash, ytCheckVideos, driveConectado, driveConectar, ytExchangeCode, ytIsConnected, ytPostComment, ytSilentRefresh, ytEnsureToken, ytStartAuth, ytTokenValid, ytUpdateSchedule } from "./datos";
import { aplicarDiferencia, estable, fusionar, huella as huellaDe, lapidasTras, otroOrden } from "./fusion";   // (22-12) juntar los datos de varios equipos
import { ConfirmDialog, SyncModal } from "./dialogos";
import { CalendarView, FormatsModal, KanbanView } from "./planificacion";
const ProgramarShortPerezoso = React.lazy(() => import("./redes").then(m => ({ default: m.ProgramarShort })));
const IdeasRdr = React.lazy(() => import("./ideas_rdr"));
const FichaMdm = React.lazy(() => import("./manu/ManuApp").then(m => ({ default: m.EditarEvento })));   // (22-12) un vídeo de MDM Studio en el calendario de su negocio
const InicioRdr = React.lazy(() => import("./inicio_rdr"));   // (15-12, 4.126.0) el Inicio de RDeRandom, como el de MDM Studio   // (15-12) las ideas de RDeRandom (las de MDM Studio, nicho RIVALS)
import { useMovil } from "./movil/piezas";
import { CalendarioMovil, TableroMovil } from "./movil/calendario";
import { TareasMovil } from "./movil/tareas";
import "./movil/movil.css";
import { TasksView, dailyDayKey, weekKey } from "./tareas";
import { ExpandCtx, VideoModal, YouTubeUploadModal, inputStyle } from "./videos";
import { ScheduledView, StatsView, TrashView } from "./youtube";
import { arrancarBanner } from "./banner";
import { RedStats, RED } from "./redes";
import { CifrasHistorias, esPerfilHistorias } from "./programar_historias";
import { ProtegerVista } from "./proteger_vista";
import { PreguntaAvisos } from "./pregunta_avisos";   // (7-12) «¿activar los avisos?» al entrar desde el móvil
// (5/11, él: "en estadísticas haz un apartado para cada red social"): YouTube, Instagram y TikTok
function EstadisticasRedes({ videos, goals, onConnect, toast }) {
  const [red, setRed] = React.useState(() => { try { return localStorage.getItem("rds_stats_red") || "youtube"; } catch(e){ return "youtube"; } });
  React.useEffect(() => { try { localStorage.setItem("rds_stats_red", red); } catch(e){} }, [red]);
  return (<div style={{display:"flex",flexDirection:"column",gap:14}}>
    <div style={{display:"flex",gap:3,background:"var(--card)",borderRadius:9,padding:3,alignSelf:"flex-start"}}>
      {["youtube","instagram","tiktok"].map(k => <button key={k} onClick={()=>setRed(k)} style={{fontSize:12.5,fontWeight:700,padding:"6px 14px",borderRadius:6,
        background: red===k ? "var(--gold)" : "transparent", color: red===k ? "#000" : "var(--text-2)"}}><span style={{color: red===k ? "#000" : RED[k].color}}>{RED[k].icono}</span> {RED[k].nombre}</button>)}
    </div>
    {red === "youtube" ? <StatsView videos={videos} goals={goals} onConnect={onConnect}/> : <RedStats red={red} toast={toast}/>}
  </div>);
}

export function App() {
  // Cargar UNA vez (antes se re-parseaba todo el JSON en cada render), migrar a formatos v2
  // y normalizar (checklist completa en lo que ya está en YouTube)
  const _initial = useMemo(()=>normalizarDatos(migrarFormatosV2(loadStore())), []);
  const [videos, setVideos] = useState(()=>{
    const base = _initial ? _initial.videos : [];
    // Sellar updatedAt en datos anteriores a esta versión (para que la fusión funcione)
    return (base||[]).map(v=> v.updatedAt ? v : {...v, updatedAt: v.createdAt || 1});
  });
  const [formats, setFormats] = useState(_initial ? _initial.formats : DEFAULT_FORMATS);
  const [trash, setTrash] = useState(_initial && Array.isArray(_initial.trash) ? _initial.trash : []);
  const [tombstones, setTombstones] = useState(_initial && Array.isArray(_initial.tombstones) ? pruneTombs(_initial.tombstones) : []);
  const addTomb = (id, kind) => setTombstones(ts=>[...ts.filter(t=>!(t.id===id && (t.kind||"item")===(kind||"item"))), {id, kind:kind||"item", at:Date.now()}]);
  const [taskLists, setTaskLists] = useState(()=>{
    let base = (_initial && Array.isArray(_initial.taskLists) && _initial.taskLists.length) ? _initial.taskLists : clone(DEFAULT_TASK_LISTS);
    // Sellar updatedAt en listas/tareas anteriores a esta versión (para que la fusión funcione)
    base = base.map(l=>({
      ...l,
      updatedAt: l.updatedAt || 1,
      tasks: (l.tasks||[]).map(t=> t.updatedAt ? t : {...t, updatedAt: t.createdAt || 1})
    }));
    // Garantizar que exista la lista diaria fija (para datos guardados antes de esta versión)
    if(!base.some(l=>l.fixed)){
      base = [{ id:"lst_daily", name:"Tareas diarias", fixed:true, tasks:[], updatedAt:Date.now() }, ...base];
    }
    return base;
  });
  const [saved, setSaved] = useState(false);
  const [ytUpload, setYtUpload] = useState(null); // vídeo que se está subiendo a YouTube
  // Plantillas de etiquetas para YouTube (se sincronizan)
  const [tagTemplates, setTagTemplates] = useState(()=> (_initial && Array.isArray(_initial.tagTemplates)) ? _initial.tagTemplates : []);
  // Archivo semanal de tareas diarias realizadas: { "2026-W28": [{title, doneAt}], ... }
  const [dailyArchive, setDailyArchive] = useState(()=> (_initial && _initial.dailyArchive && typeof _initial.dailyArchive==="object") ? _initial.dailyArchive : {});
  // Historial de suscriptores para la gráfica: [{t: timestamp, s: subs}, ...] (se sincroniza)
  const [subHistory, setSubHistory] = useState(()=> (_initial && Array.isArray(_initial.subHistory)) ? _initial.subHistory : []);
  // Plantillas de prompt para el Agente de IA (se sincronizan)
  const [promptTemplates, setPromptTemplates] = useState(()=> (_initial && Array.isArray(_initial.promptTemplates)) ? _initial.promptTemplates : []);
  // (22-12) formatos y plantillas: cada cambio lleva su hora y lo borrado su lápida. Antes, con dos equipos, un formato borrado
  // volvía (ganaba el que tuviera más) y un cambio de nombre se podía deshacer solo
  const conMarcas = (clave, kind, poner) => (upd) => {
    const antes = stateRef.current[clave] || (kind==="format" ? {} : []);
    const nuevo = typeof upd==="function" ? upd(antes) : upd;
    const ahora = Date.now();
    if(kind==="format"){
      const out = {};
      Object.entries(nuevo||{}).forEach(([k,v])=>{ out[k] = antes[k]===v ? v : {...v, updatedAt:ahora}; });
      Object.keys(antes).filter(k=>!(nuevo||{})[k]).forEach(k=>addTomb(k, kind));
      stateRef.current = {...stateRef.current, [clave]:out}; poner(out);
    } else {
      const out = (nuevo||[]).map(t=> antes.includes(t) ? t : {...t, updatedAt:ahora});
      const quedan = new Set(out.map(t=>t.name));
      antes.filter(t=>t && !quedan.has(t.name)).forEach(t=>addTomb(t.name, kind));
      stateRef.current = {...stateRef.current, [clave]:out}; poner(out);
    }
  };
  const cambiarFormatos = conMarcas("formats", "format", (x)=>setFormats(x));
  const cambiarEtiquetas = conMarcas("tagTemplates", "tag", (x)=>setTagTemplates(x));
  const cambiarPrompts = conMarcas("promptTemplates", "prompt", (x)=>setPromptTemplates(x));
  // Objetivos (dinero → visitas), RPM real e historial diario de visitas/ingresos (se sincroniza)
  const [goals, setGoals] = useState(()=> (_initial && _initial.goals && typeof _initial.goals==="object") ? _initial.goals : null);
  // v3.11: se abre donde lo dejaste
  const chatEnVentana = !!(window.studioFS && window.studioFS.chatVentana);
  const [view, setView0] = useState(()=>{ try { if (perfilDeAhora() === "rderandom") return "inicio";   // (4.126.0) RDeRandom abre siempre en su Inicio, como MDM Studio
    const v = localStorage.getItem("rds_vista")||"calendar"; return v==="editor" ? "clips" : v==="randomchat" && chatEnVentana ? "calendar" : v; } catch(e){ return "calendar"; } });
  // v3.14: el RandomEditor es su propia ventana: «RandomEditor» la abre (o la trae delante) y no cambia de apartado
  // 2/11: el RandomChat igual (su ventana se mueve y se encoge donde él quiera)
  // (5-12, móvil) el RandomEditor solo existe en el PC: en el móvil antes no hacía nada al tocarlo
  // (6-12, 4.48.0) en el móvil abre el RandomEditor del móvil, a pantalla completa
  const [editorMovil, setEditorMovil] = useState(false);
  // (4.48.1, él: «si le doy a editar en el RandomEditor no hace absolutamente nada») en el móvil, «Editar en el
  // RandomEditor» de un vídeo montado (Brutos) abre ESE proyecto en el RandomEditor del móvil
  useEffect(()=>{
    const f = ev => {
      if(window.studioFS) return;
      if(esLocal(perfilDeAhora())){ toast("Los perfiles locales no tienen nube: el RandomEditor del móvil no puede ver sus proyectos"); return; }
      setEditorMovil({ abrir: ev.detail || null });
    };
    window.addEventListener("rs-editor-movil", f);
    return () => window.removeEventListener("rs-editor-movil", f);
  },[]);
  const setView = v => { if(v==="editor"){ if(window.studioFS) abrirEnEditor(); else if(esLocal(perfilDeAhora())) toast("Los perfiles locales no tienen nube: el RandomEditor del móvil no puede ver sus proyectos"); else setEditorMovil(true); return; }
    // 30-11: RandomCash, en su ventana (PC) o en su página (móvil, con su propio icono)
    if(v==="cash"){ if(window.studioFS && window.studioFS.abrirCash) window.studioFS.abrirCash(); else location.href = "cash.html"; return; }
    // 1-12: RandomFit (su gimnasio), igual que RandomCash
    if(v==="fit"){ if(window.studioFS && window.studioFS.abrirFit) window.studioFS.abrirFit(); else location.href = "fit.html"; return; }
    // 10-12: MDM Studio (la organización de MDM), igual: su ventana en el PC y mdm.html en el móvil
    if(v==="mdm"){ if(window.studioFS && window.studioFS.abrirMdm) window.studioFS.abrirMdm(); else location.href = "mdm.html"; return; } if(v==="randomchat" && chatEnVentana){ window.studioFS.chatVentana(); return; } setView0(v); };
  useEffect(()=>{ try { localStorage.setItem("rds_vista", view); } catch(e){} },[view]);
  useEffect(()=>{ if(!import.meta.env.DEV) return; const f = e=>setView0(e.detail); window.addEventListener("rs-ir", f); return ()=>window.removeEventListener("rs-ir", f); },[]);   // (pruebas de la interfaz)
  const [plegada, setPlegada] = useState(()=>{ try { return localStorage.getItem("rds_barra_plegada")==="1"; } catch(e){ return false; } });
  useEffect(()=>{ try { localStorage.setItem("rds_barra_plegada", plegada?"1":"0"); } catch(e){} },[plegada]);
  // Tarjetas contraídas (false) o expandidas (true) en todos los apartados
  const [cardsExpanded, setCardsExpanded] = useState(()=>{ try { return localStorage.getItem("rds_cards_exp")==="1"; } catch(e){ return false; } });
  useEffect(()=>{ try { localStorage.setItem("rds_cards_exp", cardsExpanded?"1":"0"); } catch(e){} },[cardsExpanded]);
  const [calView, setCalView] = useState("week"); // month | week | day
  // 8/11 (fase 3): el editor pide «Programar en redes» → al programador, con ese vídeo resaltado en la bandeja
  useEffect(()=>{ if(!window.studioFS || !window.studioFS.onIrAProgramar) return;
    // (15-12) sin «Redes» en el calendario: se abre el cuadro de programar con ese vídeo
    return window.studioFS.onIrAProgramar(ruta=>{ setView("calendar"); setProgramarRuta(ruta); }); },[]);
  const [programarRuta, setProgramarRuta] = useState(null);
  const [editing, setEditing] = useState(null);
  const [showFormats, setShowFormats] = useState(false);
  const [weekOffset, setWeekOffset] = useState(0);
  const [dragId, setDragId] = useState(null);
  const [search, setSearch] = useState("");
  const [confirm, setConfirm] = useState(null); // {title, message, confirmLabel, danger, onConfirm}
  const [syncStatus, setSyncStatus] = useState("connecting"); // connecting | online | offline | saving
  const [driveLocal, setDriveLocal] = useState(() => driveConectado());
  useEffect(()=>{ const h = ()=>setDriveLocal(driveConectado()); window.addEventListener("rs_drive", h); return ()=>window.removeEventListener("rs_drive", h); },[]);
  const syncStatusRef = useRef("connecting");
  useEffect(()=>{ syncStatusRef.current = syncStatus; },[syncStatus]);
  // (30-11, él: «pone todo el rato Sin conexión, no lo entiendo») el PORQUÉ del último fallo, para decirlo en el aviso
  const [syncErr, setSyncErr] = useState("");
  const [syncFalloA, setSyncFalloA] = useState(0);
  const marcarOffline = (e) => { setSyncErr(String((e && e.message) || e || "")); setSyncFalloA(Date.now()); setSyncStatus("offline"); };
  useEffect(()=>{ if(syncStatus === "online") setSyncErr(""); },[syncStatus]);
  const [showSync, setShowSync] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Modo de sincronización: "auto" (sube y baja solo) o "manual" (solo cuando pulsas el botón)
  const [syncMode, setSyncMode] = useState(()=>{ try { return localStorage.getItem("rds_sync_mode")||"auto"; } catch(e){ return "auto"; } });
  const [pendingChanges, setPendingChanges] = useState(false); // hay cambios locales sin subir (modo manual)
  const syncModeRef = useRef(syncMode);
  useEffect(()=>{
    syncModeRef.current = syncMode;
    try { localStorage.setItem("rds_sync_mode", syncMode); } catch(e){}
  },[syncMode]);

  // TEMA claro/oscuro (preferencia por dispositivo)
  const [theme, setTheme] = useState(()=>{ try { return localStorage.getItem("rds_theme")||"dark"; } catch(e){ return "dark"; } });
  useEffect(()=>{
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("rds_theme", theme); } catch(e){}
    // v3.11: la barra de título de Windows (y el fondo de la ventana) con el mismo tema
    try { window.studioFS?.temaVentana?.(theme); } catch(e){}
  },[theme]);

  // HISTORIAL: deshacer/rehacer los últimos 10 cambios locales
  const historyRef = useRef({past:[], future:[]});
  const prevSnapRef = useRef(null);
  const applyingHistoryRef = useRef(false);
  const [histVersion, setHistVersion] = useState(0);
  // (22-12) se aplica solo lo que cambió, sobre el estado de ahora (fusion.js › aplicarDiferencia). Antes se ponía la foto
  // entera de antes: un vídeo recuperado con Ctrl+Z desaparecía para siempre en la siguiente sincronización
  const mover = (de, a) => {
    const ahora = Date.now(), d = aplicarDiferencia({videos, formats, trash, taskLists}, de, a, ahora);
    applyingHistoryRef.current = true;
    if(d.orden) ordenAtRef.current = ahora;
    setVideos(d.videos); setFormats(d.formats); setTrash(d.trash); setTaskLists(d.taskLists.length?d.taskLists:clone(DEFAULT_TASK_LISTS));
    setTombstones(ts=>lapidasTras(ts, d, ahora));
    setHistVersion(v=>v+1);
  };
  const undo = () => {
    const h = historyRef.current;
    if(!h.past.length){ toast("Nada que deshacer"); return; }
    const c = h.past.pop();
    h.future.push(c); if(h.future.length>10) h.future.shift();
    mover(c.despues, c.antes);
    toast("Cambio deshecho");
  };
  const redo = () => {
    const h = historyRef.current;
    if(!h.future.length){ toast("Nada que rehacer"); return; }
    const c = h.future.pop();
    h.past.push(c); if(h.past.length>10) h.past.shift();
    mover(c.antes, c.despues);
    toast("Cambio rehecho");
  };
  // Atajos: Ctrl/Cmd+Z deshace, Ctrl+Y o Ctrl/Cmd+Shift+Z rehace
  const undoRef = useRef(undo), redoRef = useRef(redo);
  useEffect(()=>{ undoRef.current = undo; redoRef.current = redo; });
  useEffect(()=>{
    const onKey = (e)=>{
      const tag = (e.target && e.target.tagName || "").toLowerCase();
      if(tag==="input" || tag==="textarea" || e.target.isContentEditable) return;
      const mod = e.ctrlKey || e.metaKey;
      if(mod && !e.shiftKey && e.key.toLowerCase()==="z"){ e.preventDefault(); undoRef.current(); }
      else if((mod && e.key.toLowerCase()==="y") || (mod && e.shiftKey && e.key.toLowerCase()==="z")){ e.preventDefault(); redoRef.current(); }
    };
    window.addEventListener("keydown", onKey);
    return ()=>window.removeEventListener("keydown", onKey);
  },[]);
  const [syncCode, setSyncCodeState] = useState(()=>getSyncCode());
  const [toast, toastNode] = useToast();
  // (22-12, Manu: «cada vídeo de cada perfil en su calendario correspondiente») en un negocio, su calendario es el de MDM Studio
  const negCal = useCalendarioNegocio({ perfil: perfilDeAhora(), perfilNombre: ((PERFILES_TODOS||[]).find(p=>p.id===perfilDeAhora())||{}).nombre || "", videos, setVideos, toast, pausa: !!editing });
  const abrirDelCalendario = (v) => v && v.mdm ? negCal.abrir(v) : setEditing(v);
  // (5-12) la cabecera del móvil llega hasta arriba (bajo la hora): solo con la app abierta, no en la pantalla de cuentas
  useEffect(()=>{ document.documentElement.classList.add("rs-con-app"); return ()=>document.documentElement.classList.remove("rs-con-app"); },[]);
  useEffect(() => { const h = (e) => toast(e.detail); window.addEventListener("rs-toast", h); return () => window.removeEventListener("rs-toast", h); }, []);   // (30-11) nadie escuchaba estos avisos
  // v3.30: el escritorio publica cómo va y atiende las órdenes del móvil (y sube los Shorts a Drive)
  // (4.44.0) la segunda ventana no arranca nada de fondo: el equipo ya trabaja desde la principal (si no, todo iría doble)
  useEffect(()=>{ if (esSegundaVentana()) return; iniciarRemotoEscritorio(toast); iniciarTrabajador(toast); iniciarVigilante(); iniciarCopiaNube(); },[]);
  useEffect(()=>{ if (!esSegundaVentana()) videosAbiertos(perfilDeAhora(), videos); },[videos]);   // (28-12) las tareas del día de Maggi
  useEffect(()=>{ if (!esSegundaVentana()) return arrancarBanner(); },[]);   // (29-12) el banner con los suscriptores, una vez al día (si él lo enciende)
  useSesionChat(toast, esSegundaVentana());   // v3.8.2: la sesión de YouTube llega al RandomChat esté donde esté

  const lastSyncedRef = useRef(null); // huella de los últimos datos sincronizados (para ignorar ecos)
  const lastRemoteTsRef = useRef(0);  // fecha de la última versión de la nube que hemos integrado
  const nubeRef = useRef("");         // (22-12) la misma, tal cual la da el servidor: al subir, si ya no es esa, no se pisa nada
  const ordenAtRef = useRef((_initial && _initial.ordenAt) || 0);   // (22-12) cuándo se ordenaron las tarjetas aquí por última vez
  const localEditedAtRef = useRef((_initial && _initial.savedAt) ? _initial.savedAt : 0); // última edición local
  const stateRef = useRef({videos, formats, trash, taskLists, tombstones, dailyArchive, tagTemplates, subHistory, promptTemplates, goals}); // estado vivo para los manejadores async
  const pullingRef = useRef(false);
  const saveTimer = useRef(null);
  const [rtKey, setRtKey] = useState(0); // al aumentar, se recrea el canal de tiempo real

  // Espejo del estado actual (para leerlo dentro de callbacks asíncronos sin datos obsoletos)
  useEffect(()=>{ stateRef.current = {videos, formats, trash, taskLists, tombstones, dailyArchive, tagTemplates, subHistory, promptTemplates, goals}; },[videos, formats, trash, taskLists, tombstones, dailyArchive, tagTemplates, subHistory, promptTemplates, goals]);

  // Huella del estado sincronizable. Con caché: si las referencias de los 8 campos no
  // han cambiado desde la última llamada, devuelve la huella anterior sin re-serializar
  // (JSON.stringify de todo el estado es costoso y fp se llama muy a menudo).
  const fpCacheRef = useRef({ parts:null, out:"" });
  const fp = (s) => {
    const parts = [s.videos, s.formats, s.trash||null, s.taskLists||null, s.dailyArchive||null, s.tagTemplates||null, s.subHistory||null, s.promptTemplates||null, s.goals||null, s.ordenAt!==undefined ? s.ordenAt : ordenAtRef.current];
    const cache = fpCacheRef.current;
    if(cache.parts && cache.parts.every((p,i)=>p===parts[i])) return cache.out;
    const out = huellaDe({...s, ordenAt: parts[9]});
    fpCacheRef.current = { parts, out };
    return out;
  };

  // FUSIÓN NO DESTRUCTIVA: combina remoto + local por elementos, quedándose SIEMPRE con la
  // versión de updatedAt más alto de cada vídeo/tarea. Un dispositivo que suba datos viejos
  // NO puede hacer retroceder los tuyos: sus elementos viejos pierden frente a los nuevos.
  // Devuelve {state, changed}: changed=true solo si el resultado difiere de lo que ya tenías.
  const computeMerge = (r) => {
    const s = {...stateRef.current, ordenAt: ordenAtRef.current};
    // Vídeos que llegan de un dispositivo sin migrar (formato antiguo o tipo "largo"):
    // se reclasifican aquí mismo para que todos converjan al mismo resultado
    const arreglar = (v0, formatos) => {
      const v = arreglarTextos(v0);
      if(!esFormatosV2(formatos)) return completarChecklist(v);
      const type = v.type==="largo" ? "video" : (v.type||"short");
      const fmtDesconocido = v.format && !formatos[v.format];
      if(type===v.type && !fmtDesconocido) return completarChecklist(v);
      const cual = fmtDesconocido ? clasificarFormato(v.title, type) : v.format;
      return completarChecklist({...v, type, format: formatos[cual] ? cual : "", updatedAt:Date.now()});
    };
    const merged = fusionar(s, {...r, formats: arreglarTextos(r.formats)}, { esV2: esFormatosV2, arreglar });
    const changed = fp(merged) !== fp(s);
    return { merged, changed };
  };
  // Aplica un estado fusionado a la app
  const applyMerged = (merged) => {
    const s = stateRef.current;
    // Actualizar SOLO lo que cambió de verdad. Si un array/objeto es idéntico (misma huella),
    // no llamamos a su setter → React no re-renderiza esas tarjetas → sin parpadeo ni re-animación.
    const j = estable;   // (la base de datos reordena las claves: sin esto parecía distinto lo que es igual)
    ordenAtRef.current = merged.ordenAt || 0;
    if(j(merged.videos)!==j(s.videos)) setVideos(merged.videos);
    if(j(merged.formats)!==j(s.formats)) setFormats(merged.formats);
    if(j(merged.trash)!==j(s.trash)) setTrash(merged.trash);
    const nextTasks = merged.taskLists.length?merged.taskLists:clone(DEFAULT_TASK_LISTS);
    if(j(nextTasks)!==j(s.taskLists)) setTaskLists(nextTasks);
    if(j(merged.tombstones)!==j(s.tombstones)) setTombstones(merged.tombstones);
    if(merged.dailyArchive && j(merged.dailyArchive)!==j(s.dailyArchive)) setDailyArchive(merged.dailyArchive);
    if(merged.tagTemplates && j(merged.tagTemplates)!==j(s.tagTemplates)) setTagTemplates(merged.tagTemplates);
    if(merged.subHistory && j(merged.subHistory)!==j(s.subHistory)) setSubHistory(merged.subHistory);
    if(merged.promptTemplates && j(merged.promptTemplates)!==j(s.promptTemplates)) setPromptTemplates(merged.promptTemplates);
    if(merged.goals && j(merged.goals)!==j(s.goals)) setGoals(merged.goals);
    stateRef.current = {...s, ...merged, taskLists: nextTasks};
    lastSyncedRef.current = fp(merged);
  };

  // Sube el estado actual a la nube
  // (30-11) UNA subida a la vez: el sondeo y el autoguardado podían mandar el estado entero dos veces seguidas
  const subidaRef = useRef(null);
  const paraNube = (s) => ({ videos:s.videos, formats:s.formats, trash:s.trash||[], taskLists:s.taskLists, tombstones:pruneTombs(s.tombstones), dailyArchive:s.dailyArchive||{}, tagTemplates:s.tagTemplates||[], subHistory:s.subHistory||[], promptTemplates:s.promptTemplates||[], goals:s.goals||null, ordenAt:ordenAtRef.current, savedAt: Date.now() });
  const nubeEs = (iso) => { if(iso){ nubeRef.current = iso; lastRemoteTsRef.current = new Date(iso).getTime(); } };   // (22-12) con la hora del SERVIDOR: con el reloj del equipo adelantado se ignoraban cambios de otros
  const pushLocal = () => subidaRef.current || (subidaRef.current = subir().finally(() => { subidaRef.current = null; }));
  // (22-12) sube hasta que no quede nada: lo cambiado MIENTRAS se subía se quedaba sin subir y ponía «Sincronizado». Y si otro
  // equipo guardó entre medias, primero se junta con lo suyo (antes se pisaba)
  const subir = async () => {
    setSyncStatus("saving");
    for(let i=0; i<6; i++){
      const s = stateRef.current, huella = fp(s);
      try { nubeEs(await cloudSave(syncCode, paraNube(s), nubeRef.current)); }
      catch(e){
        if(!e.conflicto || i===5) throw e;
        nubeEs(e.conflicto.updated_at);
        if(e.conflicto.data){ const { merged, changed } = computeMerge(e.conflicto.data); if(changed) applyMerged(merged); }
        continue;
      }
      lastSyncedRef.current = huella;
      if(fp(stateRef.current) === huella) break;
    }
    setPendingChanges(false);
    setSyncStatus(fp(stateRef.current) === lastSyncedRef.current ? "online" : "saving");
  };

  // Integra datos remotos SIN hacer retroceder lo local. Devuelve true si algo cambió aquí.
  // - Si la fusión no aporta nada nuevo respecto a lo local → no toca la app (no hay "cambio fantasma").
  // - Si aporta algo (otro dispositivo añadió/editó algo genuino) → lo integra y lo sube fusionado.
  const integrateRemote = async (r, silent) => {
    const { merged, changed } = computeMerge(r);
    if(!changed){
      // La fusión no aporta nada nuevo a lo que YA tenemos aquí.
      // ¿El remoto está desactualizado respecto a lo nuestro? Solo entonces subimos.
      const localHuella = fp(merged);           // = fp(local), porque no cambió
      const remoteHuella = huellaDe(r);
      if(localHuella !== remoteHuella){
        // Nosotros tenemos algo que el remoto no → subir lo nuestro (sin tocar la UI)
        try { await pushLocal(); } catch(e){ marcarOffline(e); }
      } else {
        // Idénticos: solo marcamos como sincronizado, sin tocar nada
        lastSyncedRef.current = localHuella;
        setSyncStatus("online");
      }
      return false;
    }
    // Hay novedades reales de otro dispositivo → integrarlas (sin perder lo tuyo) y republicar
    applyMerged(merged);
    // (22-12) si lo juntado es justo lo de la nube (solo venían cambios de otro), no hay nada que subir
    if(fp(merged) === huellaDe(r)) setSyncStatus("online");
    else { try { await pushLocal(); } catch(e){ marcarOffline(e); } }
    if(!silent) toast("Cambios de otro dispositivo integrados");
    return true;
  };

  // RECONCILIACIÓN al abrir / despertar / periódicamente: baja la nube y la integra sin retroceder.
  const pullFromCloud = async (silent) => {
    if(pullingRef.current) return;
    pullingRef.current = true;
    const vigia = setTimeout(() => { pullingRef.current = false; }, 60000);   // (30-11) nunca bloqueada más de 1 min
    try {
      if(!silent) setSyncStatus("connecting");
      // v3: en el sondeo, primero solo la fecha; se baja todo solo si hay algo nuevo
      if(silent && lastRemoteTsRef.current){
        const f = await cloudFecha(syncCode);
        // (30-11, él: «para sincronizarlo le tengo que dar a reintentar yo») la nube ha contestado: si estábamos sin
        // conexión o con algo a medio subir, se sube ya; si no, solo se quita el aviso
        if(f && f <= lastRemoteTsRef.current){
          // (22-12) sea cual sea el estado que ponga: si hay algo sin subir, se sube
          if(fp(stateRef.current) !== lastSyncedRef.current) await pushLocal();
          else if(syncStatusRef.current !== "online") setSyncStatus("online");
          return;
        }
      }
      const remote = await cloudLoad(syncCode);
      if(remote && remote.updated_at) nubeEs(remote.updated_at);
      if(remote && remote.data) {
        await integrateRemote(remote.data, silent);
      } else {
        await pushLocal(); // nube vacía → sembrarla con lo local
      }
      // En modo silencioso no forzamos "online" para no pisar un "saving" en curso;
      // integrateRemote/pushLocal ya dejan el estado correcto.
      if(!silent && syncStatusRef.current !== "offline") setSyncStatus(fp(stateRef.current) === lastSyncedRef.current ? "online" : "saving");
    } catch(e) {
      marcarOffline(e);
    } finally {
      clearTimeout(vigia);
      pullingRef.current = false;
    }
  };
  const pullRef = useRef(pullFromCloud);
  useEffect(()=>{ pullRef.current = pullFromCloud; });

  // Carga inicial
  const didInit = useRef(false);
  useEffect(()=>{
    if(didInit.current) return; didInit.current = true;
    pullRef.current(false);
  },[]);

  // RE-SINCRONIZACIÓN AUTOMÁTICA: al volver a la app, al recuperar internet y cada 60s.
  // (iOS corta la conexión en segundo plano; esto la revive y trae lo que haya pasado mientras tanto.)
  useEffect(()=>{
    let ultimoWake = 0;
    const onWake = () => {
      if(document.visibilityState === "hidden") return;
      if(Date.now() - ultimoWake < 30000) return;   // (30-11) con dos pantallas, cada clic en la ventana pedía a la nube
      ultimoWake = Date.now();
      pullRef.current(true);
      setRtKey(k=>k+1); // recrear el canal de tiempo real por si murió en segundo plano
    };
    const onOnline = () => { pullRef.current(true); setRtKey(k=>k+1); };
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("focus", onWake);
    window.addEventListener("online", onOnline);
    window.addEventListener("pageshow", onWake);
    return ()=>{
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("focus", onWake);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("pageshow", onWake);
    };
  },[]);

  // GUARDADO URGENTE: sube al instante aunque la app se esté cerrando o pasando a segundo plano.
  // fetch con keepalive sobrevive al cierre de la pestaña/app (el guardado normal con retardo no).
  const flushNow = () => {
    if(syncModeRef.current === "manual") return; // en manual no subimos automáticamente
    const s = stateRef.current;
    const huella = fp(s);
    if(huella === lastSyncedRef.current) return; // nada pendiente
    // v3: por el backend protegido (la clave pública de Supabase ya no entra)
    cloudSaveUrgente(syncCode, paraNube(s), nubeRef.current);
  };
  const flushRef = useRef(flushNow);
  useEffect(()=>{ flushRef.current = flushNow; });

  // Al ocultar la app (cambiar de app en iPhone, cerrar pestaña, bloquear pantalla) → subir ya
  useEffect(()=>{
    const onHide = () => { if(document.visibilityState === "hidden") flushRef.current(); };
    const onPageHide = () => flushRef.current();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onPageHide);
    return ()=>{ document.removeEventListener("visibilitychange", onHide); window.removeEventListener("pagehide", onPageHide); };
  },[]);

  // Sincronización manual inmediata (botón "Sincronizar ahora")
  const [manualSyncing, setManualSyncing] = useState(false);
  const syncNow = async () => {
    if(manualSyncing) return;
    setManualSyncing(true);
    try {
      // Fusiona con la nube (sin pisar cambios de otro dispositivo) y sube el resultado.
      const remote = await cloudLoad(syncCode);
      if(remote && remote.data){
        nubeEs(remote.updated_at);
        applyMerged(computeMerge(remote.data).merged);
      }
      await pushLocal();
      setPendingChanges(false);
      toast("✅ Sincronización completada");
    } catch(e){
      marcarOffline(e);
      toast("❌ No se pudo sincronizar: " + ((e && e.message) || "sin respuesta"));
    } finally { setManualSyncing(false); }
  };

  // Suscripción en tiempo real: si otro dispositivo cambia algo, lo recibimos al instante
  const rtOkRef = useRef(false); // true si Realtime está funcionando
  // v3: sin Supabase Realtime (la tabla está cerrada con RLS): los cambios de otro
  // dispositivo llegan por el sondeo periódico (rtOkRef queda en false)

  // Sondeo adaptativo que SOLO corre con la pestaña visible.
  // Si la app está oculta (otra app, pantalla bloqueada, pestaña en segundo plano),
  // no hace ninguna petición: cero carga en el servidor y cero gasto de batería.
  useEffect(()=>{
    let timer = null;
    let stopped = false;
    let failures = 0; // fallos seguidos → freno exponencial
    const schedule = () => {
      if(stopped) return;
      // Con Realtime activo, los cambios llegan al instante por el canal: el sondeo es solo
      // un respaldo poco frecuente. Sin Realtime, sondeamos más a menudo pero con mesura.
      let delay = rtOkRef.current ? 60000 : 20000;
      // FRENO: si Supabase está fallando, esperar cada vez más (30s → 1m → 2m → 4m → máx 5m)
      // para no martillear un servidor caído (eso agrava el agotamiento de recursos).
      if(failures > 0) delay = Math.min(30000 * Math.pow(2, failures-1), 300000);
      // (30-11) en el ESCRITORIO también con la ventana minimizada o detrás (el ordenador trabaja solo), pero más despacio
      else if(document.visibilityState !== "visible") delay = 120000;
      if(timer) clearTimeout(timer);
      timer = setTimeout(run, delay);
    };
    const run = async () => {
      timer = null;     // (30-11) si no, al minimizar a mitad de una vuelta el sondeo se quedaba parado para siempre
      if(stopped) return;
      // En modo manual no bajamos datos automáticamente (cero carga al servidor).
      if(syncModeRef.current === "manual"){ schedule(); return; }
      if(document.visibilityState === "visible" || window.studioFS){
        try {
          await pullRef.current(true);
          failures = 0;
        } catch(e){ failures++; }
        // pullFromCloud captura sus propios errores; usamos el estado para detectar fallo
        if(syncStatusRef.current === "offline") failures = Math.max(failures, 1);
        else failures = 0;
        schedule();
      }
      // Si no está visible, no reprogramamos; se reanudará al volver a la app.
    };
    const onVis = () => {
      if(document.visibilityState === "visible"){
        // Al volver: traer cambios enseguida (solo en modo auto) y reanudar el sondeo
        if(syncModeRef.current !== "manual") pullRef.current(true).catch(()=>{});
        if(!timer) schedule();
      } else if(!window.studioFS){
        // Al ocultar (web y móvil): cancelar cualquier sondeo pendiente; en el escritorio sigue, más despacio
        if(timer){ clearTimeout(timer); timer = null; }
      }
    };
    document.addEventListener("visibilitychange", onVis);
    if(document.visibilityState === "visible" || window.studioFS) schedule();
    return ()=>{ stopped = true; if(timer) clearTimeout(timer); document.removeEventListener("visibilitychange", onVis); };
  },[]);

  // Vincular este dispositivo a otro código de sincronización
  // Exportar todos los datos a un archivo JSON descargable
  const exportData = () => {
    const payload = { app:"RandomStudio", version:2, exportedAt:new Date().toISOString(), videos, formats, trash, taskLists, tombstones, dailyArchive, tagTemplates, subHistory, promptTemplates, goals };   // (22-12) todo: faltaban historial, objetivos y plantillas
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type:"application/json"});
    const d = new Date();
    const nombreArchivo = `RDeRandom_datos_${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}.json`;
    // (4.49.0) En el móvil (sobre todo iPhone), «descargar» abría el JSON en la pestaña o no hacía nada: se comparte el archivo
    try {
      const file = new File([blob], nombreArchivo, {type:"application/json"});
      if(!window.studioFS && navigator.canShare && navigator.canShare({files:[file]})){
        navigator.share({files:[file], title:nombreArchivo}).then(()=>toast("Datos exportados")).catch(()=>{});
        return;
      }
    } catch(e) {}
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombreArchivo;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(url), 2000);
    toast("Datos exportados · revisa tus descargas");
  };

  // Importar datos desde un archivo JSON (reemplaza lo actual, con confirmación)
  const importData = (file) => {
    if(!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed = null;
      try { parsed = JSON.parse(reader.result); } catch(e){ toast("El archivo no es un JSON válido"); return; }
      const inVideos = Array.isArray(parsed?.videos) ? parsed.videos : null;
      const inFormats = (parsed?.formats && typeof parsed.formats==="object" && !Array.isArray(parsed.formats)) ? parsed.formats : null;
      const inTrash = Array.isArray(parsed?.trash) ? parsed.trash : [];
      const inTasks = Array.isArray(parsed?.taskLists) ? parsed.taskLists : null;
      if(!inVideos || !inFormats){ toast("El archivo no tiene el formato esperado de RandomStudio"); return; }
      setConfirm({
        title: "Importar datos",
        message: `Se importarán ${inVideos.length} vídeo${inVideos.length!==1?"s":""}, ${Object.keys(inFormats).length} formato${Object.keys(inFormats).length!==1?"s":""} y ${inTrash.length} elemento${inTrash.length!==1?"s":""} de la papelera. Esto reemplazará TODOS los datos actuales de este organizador (y se sincronizará a la nube). ¿Continuar?`,
        confirmLabel: "Importar",
        danger: true,
        onConfirm: () => {
          // (22-12) todo lo importado con la hora de ahora y sin sus lápidas; lo que no venga, con la suya. Antes, lo que se
          // hubiera borrado después de hacer la copia desaparecía al sincronizar
          const ahora = Date.now(), d = {};
          const listas = inTasks && inTasks.length ? inTasks : inTasks ? clone(DEFAULT_TASK_LISTS) : taskLists;
          const quita = (arr, nuevo, kind) => (arr||[]).filter(x=>!(nuevo||[]).some(y=>y.id===x.id)).map(x=>({id:x.id, kind}));
          d.fuera = [...quita(videos, inVideos, "video"), ...quita(trash, inTrash, "trash"), ...quita(taskLists, listas, "list"), ...Object.keys(formats).filter(k=>!inFormats[k]).map(id=>({id, kind:"format"}))];
          d.dentro = [...inVideos.map(x=>({id:x.id, kind:"video"})), ...inTrash.map(x=>({id:x.id, kind:"trash"})), ...listas.flatMap(l=>[{id:l.id, kind:"list"}, ...(l.tasks||[]).map(t=>({id:t.id, kind:"task"}))]), ...Object.keys(inFormats).map(id=>({id, kind:"format"}))];
          setTombstones(ts=>lapidasTras(ts, d, ahora));
          setVideos(inVideos.map(v=>({...v, updatedAt:ahora})));
          setFormats(Object.fromEntries(Object.entries(inFormats).map(([k,v])=>[k,{...v, updatedAt:ahora}])));
          setTrash(inTrash.map(v=>({...v, deletedAt:ahora})));
          if(inTasks) setTaskLists(listas.map(l=>({...l, updatedAt:ahora, tasks:(l.tasks||[]).map(t=>({...t, updatedAt:ahora}))})));
          if(parsed.dailyArchive && typeof parsed.dailyArchive==="object") setDailyArchive(parsed.dailyArchive);
          if(Array.isArray(parsed.tagTemplates)) cambiarEtiquetas(parsed.tagTemplates);
          if(Array.isArray(parsed.promptTemplates)) cambiarPrompts(parsed.promptTemplates);
          if(Array.isArray(parsed.subHistory)) setSubHistory(parsed.subHistory);
          if(parsed.goals && typeof parsed.goals==="object") setGoals(parsed.goals);
          ordenAtRef.current = ahora;
          setConfirm(null);
          setShowSync(false);
          toast("Datos importados correctamente");
        }
      });
    };
    reader.readAsText(file);
  };

  const linkToCode = async (code) => {
    code = (code||"").trim();
    if(!code){ toast("Introduce un código de sincronización"); return; }
    storeSyncCode(code);
    setSyncCodeState(code);
    setSyncStatus("connecting");
    try {
      const remote = await cloudLoad(code);
      if(remote && remote.data){
        // Vinculación explícita: adoptar los datos de ese código tal cual
        const r = remote.data;
        if(Array.isArray(r.videos)) setVideos(r.videos);
        if(r.formats && typeof r.formats==="object") setFormats(r.formats);
        if(Array.isArray(r.trash)) setTrash(r.trash);
        if(Array.isArray(r.taskLists)) setTaskLists(r.taskLists.length?r.taskLists:clone(DEFAULT_TASK_LISTS));
        if(Array.isArray(r.tombstones)) setTombstones(pruneTombs(r.tombstones));
        ordenAtRef.current = r.ordenAt || 0;
        lastSyncedRef.current = huellaDe(r);
        nubeEs(remote.updated_at);
        toast("Vinculado · datos descargados de la nube");
      } else {
        const s = stateRef.current;
        nubeRef.current = "";
        nubeEs(await cloudSave(code, paraNube(s), ""));
        lastSyncedRef.current = fp(s);
        toast("Vinculado · se subieron tus datos actuales");
      }
      setSyncStatus("online");
      setShowSync(false);
    } catch(e) {
      marcarOffline(e);
      toast("No se pudo conectar con ese código");
    }
  };

  // Auto-guardado: local al instante + nube según el modo (auto = debounce, manual = solo local)
  const firstRun = useRef(true);
  const sinSitioRef = useRef(false);   // (22-12) avisado de que no cabe (antes no se decía nada y sin red se perdía al cerrar)
  useEffect(()=>{
    if(firstRun.current){ firstRun.current=false; prevSnapRef.current = {videos, formats, trash, taskLists}; return; }
    // Guardado local (siempre; es barato e instantáneo)
    const ok = saveStore(videos, formats, trash, taskLists, tombstones, dailyArchive, tagTemplates, subHistory, promptTemplates, goals, ordenAtRef.current);
    if(ok){ setSaved(true); setTimeout(()=>setSaved(false), 1600); }
    else if(!sinSitioRef.current){ sinSitioRef.current = true; toast("Este dispositivo no tiene sitio para guardar: lo que hagas solo queda en la nube"); }

    // (22-12) ¿se han ordenado las tarjetas a mano? Se apunta cuándo: el último que ordena manda en todos los equipos
    const antes = prevSnapRef.current;
    if(antes && !applyingHistoryRef.current && fp(stateRef.current) !== lastSyncedRef.current
      && (otroOrden(antes.videos, videos) || otroOrden(antes.taskLists, taskLists))) ordenAtRef.current = Date.now();
    // Huella COMPLETA del estado actual
    const huella = fp(stateRef.current);
    const hayCambioReal = huella !== lastSyncedRef.current;

    // Solo si hay un cambio real registramos historial y (en modo auto) programamos subida.
    if(hayCambioReal){
      localEditedAtRef.current = Date.now();
      if(!applyingHistoryRef.current && prevSnapRef.current){
        historyRef.current.past.push({ antes: prevSnapRef.current, despues: {videos, formats, trash, taskLists} });
        if(historyRef.current.past.length>10) historyRef.current.past.shift();
        historyRef.current.future = [];
        setHistVersion(v=>v+1);
      }
      applyingHistoryRef.current = false;

      if(syncModeRef.current === "manual"){
        // MODO MANUAL: no tocamos el servidor. Solo marcamos que hay cambios pendientes.
        setPendingChanges(true);
      } else {
        // MODO AUTO: subimos tras un pequeño retardo (debounce)
        setSyncStatus("saving");
        if(saveTimer.current) clearTimeout(saveTimer.current);
        saveTimer.current = setTimeout(async ()=>{
          if(fp(stateRef.current) === lastSyncedRef.current){ setSyncStatus("online"); return; }
          try { await pushLocal(); }
          catch(e) { marcarOffline(e); }
        }, 700);
      }
    }
    prevSnapRef.current = {videos, formats, trash, taskLists};
  },[videos, formats, trash, taskLists, tombstones, dailyArchive, tagTemplates, subHistory, promptTemplates, goals]);

  const resetAll = () => {
    setConfirm({
      title: "Restablecer datos",
      message: "Esto borrará todos tus vídeos, formatos y la papelera, y restaurará el contenido de ejemplo. Esta acción no se puede deshacer.",
      confirmLabel: "Restablecer",
      danger: true,
      onConfirm: () => {
        clearStore();
        const freshFormats = clone(DEFAULT_FORMATS);
        const freshVideos = clone(SEED);
        setFormats(freshFormats);
        setVideos(freshVideos);
        setTrash([]);
        const freshTasks = clone(DEFAULT_TASK_LISTS);
        setTaskLists(freshTasks);
        setTombstones([]);
        setConfirm(null);
        // Reflejar el restablecimiento también en la nube
        lastSyncedRef.current = null;
        cloudSave(syncCode, { videos:freshVideos, formats:freshFormats, trash:[], taskLists:freshTasks, tombstones:[], savedAt:Date.now() }).then(nubeEs).catch(()=>{});
        toast("Datos restablecidos");
      }
    });
  };

  // Si se borra un formato en uso, reasignar al primero disponible
  // (22-12) los que no tienen formato se quedan «Sin formato»: al volver a abrir pasaban todos al primero («Combates»)
  useEffect(()=>{
    const keys = Object.keys(formats);
    if(keys.length===0) return;
    setVideos(vs=>vs.some(v=>v.format && !formats[v.format]) ? vs.map(v=> !v.format || formats[v.format] ? v : {...v, format:keys[0], updatedAt:Date.now()}) : vs);
  },[formats]);

  const onDragStart = useCallback((e,v) => { setDragId(v.id); dnd.dragId = v.id; e.dataTransfer.effectAllowed="move"; if(e.currentTarget.classList) e.currentTarget.classList.add("dragging"); },[]);
  const onDragEnd = useCallback(e => { setDragId(null); dnd.dragId = null; if(e.currentTarget.classList) e.currentTarget.classList.remove("dragging"); },[]);

  // Reordenar: inserta el vídeo arrastrado justo antes del vídeo objetivo.
  // Si el objetivo está en otro día o estado, además lo adopta.
  const moveBefore = (id, targetId, ctx) => {
    if(!id || !targetId || id===targetId) return;
    // (22-12) con uno de MDM Studio por medio no hay orden que guardar: el que se arrastra coge el día del otro
    if(negCal.es(id) || negCal.es(targetId)){ const t = negCal.lista.find(v=>v.id===targetId); if(t){ if(t.date) moveToDate(id, t.date); else moveToUnassign(id); } return; }
    setVideos(vs=>{
      const dragged = vs.find(v=>v.id===id);
      const target = vs.find(v=>v.id===targetId);
      if(!dragged || !target) return vs;
      const rest = vs.filter(v=>v.id!==id);
      const idx = rest.findIndex(v=>v.id===targetId);
      // (4.49.0) En el tablero (ctx.status): adopta la columna y NO toca la fecha (antes copiaba la de la otra tarjeta o la borraba)
      if(ctx && ctx.status) return [...rest.slice(0,idx), {...dragged, status: ctx.status, updatedAt: Date.now()}, ...rest.slice(idx)];
      const adopted = {...dragged, date: target.date, updatedAt: Date.now()};
      // Cambia de día y era una idea → pasa a programado
      if(dragged.date !== target.date && target.date && adopted.status==="idea") adopted.status = "programado";
      // Mismo día pero distinta columna del tablero → adopta la columna del objetivo
      if(dragged.date === target.date && dragged.status !== target.status) adopted.status = target.status;
      const next = [...rest.slice(0,idx), adopted, ...rest.slice(idx)];
      return next;
    });
    toast("Reordenado");
  };

  // Movimientos con id explícito (los usan tanto el ratón como el dedo)
  // Si el vídeo está PROGRAMADO en YouTube y aquí cambia su fecha/hora, se reprograma también allí
  const reprogramarEnYT = async (v, fecha, hora) => {
    if(!v || !v.youtubeId || v.youtubeStatus!=="scheduled" || !ytIsConnected()) return;
    if(!fecha){ toast("⚠ Sigue programado en YouTube con su fecha anterior"); return; }
    const cuando = new Date(fecha+"T"+(hora||v.time||"22:00"));
    if(cuando.getTime() < Date.now()+60000){ toast("⚠ No se reprogramó en YouTube: esa fecha ya pasó"); return; }
    try {
      await ytUpdateSchedule(v.youtubeId, cuando.toISOString());
      toast("📅 Reprogramado también en YouTube: "+cuando.toLocaleString("es-ES",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}));
    } catch(e){ toast("⚠ Cambiado aquí, pero YouTube respondió: "+e.message); }
  };

  const moveToDate = (id, date) => {
    if(!id) return;
    if(negCal.es(id)){ negCal.mover(id, date); return; }   // (22-12) uno de MDM Studio: se guarda allí
    const previo = (stateRef.current.videos||[]).find(x=>x.id===id);
    setVideos(vs=>vs.map(v=>v.id===id?{...v,date,status: v.status==="idea"?"programado":v.status, updatedAt:Date.now()}:v));
    toast(`Reprogramado para el ${new Date(date+"T00:00").toLocaleDateString("es-ES",{day:"numeric",month:"short"})}`);
    if(previo && previo.date!==date) reprogramarEnYT(previo, date, previo.time);
  };
  const moveToStatus = (id, status) => {
    if(!id) return;
    if(negCal.es(id)){ negCal.estado(id, status); return; }
    setVideos(vs=>vs.map(v=>v.id===id?{...v,status, updatedAt:Date.now()}:v));
    toast(`Movido a «${STATUSES[status].label}»`);
  };
  const moveToUnassign = (id) => {
    if(!id) return;
    if(negCal.es(id)){ negCal.mover(id, null); return; }
    setVideos(vs=>{
      const v = vs.find(x=>x.id===id);
      if(!v || !v.date) return vs; // ya estaba sin asignar
      toast("Vídeo movido a «Sin asignar»");
      return vs.map(x=>x.id===id?{...x, date:null, status: x.status==="programado"?"idea":x.status, updatedAt:Date.now()}:x);
    });
  };

  // Conectar el puente de arrastre táctil con estas acciones
  useEffect(()=>{
    dnd.moveToDate = moveToDate;
    dnd.moveToStatus = moveToStatus;
    dnd.moveToUnassign = moveToUnassign;
    dnd.moveBefore = moveBefore;
  });

  // Versiones para el ratón (escritorio): usan el vídeo que se está arrastrando
  // (22-12) el móvil no arrastra: mueve con el menú de cada vídeo (src/movil/piezas.jsx › MenuVideo)
  const movil = useMovil(), moverMovil = { moverADia: moveToDate, quitarDia: moveToUnassign, moverAEstado: moveToStatus };
  const [avisoNubeAbierto, setAvisoNubeAbierto] = useState(false);
  const dropOnDate = (date) => moveToDate(dragId, date);
  const dropOnStatus = (status) => moveToStatus(dragId, status);
  const unassignVideo = () => moveToUnassign(dragId);

  // (22-12) la ficha devuelve su borrador y cómo estaba al abrirla («base»): se guarda SOLO lo que se ha tocado. Antes, abrirla y
  // cerrarla escribía la copia entera: si mientras se publicaba o se cambiaba en otro equipo, volvía a lo de antes en todos
  const saveVideo = (draft, base) => {
    const previo = (stateRef.current.videos||[]).find(x=>x.id===draft.id);
    const cambios = {};
    Object.keys({...(base||{}), ...draft}).forEach(k=>{ if(k!=="updatedAt" && (!base || estable(base[k])!==estable(draft[k]))) cambios[k] = draft[k]; });
    if(!Object.keys(cambios).length) return;
    setVideos(vs=>vs.map(v=>v.id===draft.id?{...v, ...cambios, updatedAt: Date.now()}:v));
    // Fecha u hora cambiadas en la ficha de un vídeo programado → reprogramar en YouTube
    if(previo && previo.youtubeId && previo.youtubeStatus==="scheduled" && ("date" in cambios || "time" in cambios)){
      const v = {...previo, ...cambios};
      reprogramarEnYT(v, v.date, v.time);
    }
  };

  // Mover a la papelera (no borra del todo)
  const deleteVideo = (id) => {
    setVideos(vs=>{
      const v = vs.find(x=>x.id===id);
      if(v) setTrash(t=>[{...v, deletedAt: Date.now()}, ...t]);
      return vs.filter(x=>x.id!==id);
    });
    addTomb(id, "video"); // que no reaparezca desde el otro dispositivo
    toast("Vídeo movido a la papelera");
  };
  // (4.143.0) lo mismo sin aviso: la tarjeta «Idea» que sobra cuando su vídeo montado ya está en el calendario (Ideas › «Sí, es este»)
  const quitarVideoCallado = (id) => {
    setVideos(vs=>{ const v = vs.find(x=>x.id===id); if(v) setTrash(t=>[{...v, deletedAt: Date.now()}, ...t]); return vs.filter(x=>x.id!==id); });
    addTomb(id, "video");
  };
  // Restaurar un vídeo desde la papelera
  const restoreVideo = (id) => {
    setTrash(t=>{
      const v = t.find(x=>x.id===id);
      if(v){ const { deletedAt, ...rest } = v; setVideos(vs=>[...vs, {...rest, updatedAt: Date.now()}]); }
      return t.filter(x=>x.id!==id);
    });
    setTombstones(ts=>ts.filter(t=>t.id!==id)); // deja de estar "borrado"
    toast("Vídeo restaurado");
  };
  // Vaciar la papelera (con aviso de seguridad)
  const emptyTrash = () => {
    if(trash.length===0){ toast("La papelera ya está vacía"); return; }
    setConfirm({
      title: "Vaciar papelera",
      message: `Se eliminarán definitivamente ${trash.length} vídeo${trash.length!==1?"s":""}. Esta acción no se puede deshacer.`,
      confirmLabel: "Vaciar papelera",
      danger: true,
      onConfirm: () => { const at = Date.now(); setTombstones(ts=>pruneTombs([...ts, ...trash.map(v=>({id:v.id, kind:"trash", at}))])); setTrash([]); setConfirm(null); toast("Papelera vaciada"); }
    });
  };
  // Borrar un único vídeo de la papelera de forma permanente
  const deleteForever = (id) => {
    const v = trash.find(x=>x.id===id);
    setConfirm({
      title: "Eliminar para siempre",
      message: `«${v?v.title:"Este vídeo"}» se eliminará permanentemente. Esta acción no se puede deshacer.`,
      confirmLabel: "Eliminar",
      danger: true,
      onConfirm: () => { addTomb(id, "trash"); setTrash(t=>t.filter(x=>x.id!==id)); setConfirm(null); toast("Vídeo eliminado permanentemente"); }
    });
  };

  const duplicateVideo = (v) => {
    const copy = {...clone(v), id:uid(), title:v.title+" (copia)", status:"idea", date:null, createdAt:Date.now(), updatedAt:Date.now(),
      youtubeId:null, youtubeStatus:null, youtubeUrl:null, pinnedCommentPosted:false, importedFromYT:false,   // (22-12) la copia no es el vídeo de YouTube del original
      archivoLocal:null, miniaturaLocal:null, terminado:null};   // (28-12) ni su archivo: es una idea nueva y se podía subir el vídeo del original
    setVideos(vs=>[...vs, copy]);
    setEditing(copy);
    toast("Vídeo duplicado");
  };

  const quickAdd = (date) => {
    const v = makeVideo({date, status: date?"programado":"idea", title:"Nueva idea"}, formats);
    setVideos(vs=>[...vs, v]);
    setEditing(v);
  };

  const modulosOff = useModulosOff();
  // (16-12, 4.143.0) el puntito rojo de «Ideas» (RDeRandom): vídeos montados del calendario que parecen una idea aceptada.
  // Las ideas, de la copia que deja Ideas en este equipo (ideas_series.js › guardarCache); se renuevan al entrar un montado.
  const [ideasCacheV, setIdeasCacheV] = useState(0);
  useEffect(()=>{ const f = ()=>setIdeasCacheV(n=>n+1); window.addEventListener("rds-ideas-cache", f); return ()=>window.removeEventListener("rds-ideas-cache", f); },[]);
  const ideasDetectadas = useMemo(()=> detectarIdeas(leerCacheIdeas(perfilDeAhora()), videos).length, [videos, ideasCacheV]);   // eslint-disable-line react-hooks/exhaustive-deps
  const ordenMods = useOrdenModulos();
  // v3.30: el panel de administración solo sale en el portátil y en los equipos a los que dé ese poder
  const rolEquipo = useRolEquipo();
  const solicitudes = useSolicitudesPendientes(esAdmin(rolEquipo));
  const todasTabsBase = [
    // (15-12, 4.126.0) él eligió para RDeRandom «Como MDM Studio»: un Inicio con el resumen del canal y el menú plano
    ...(perfilDeAhora() === "rderandom" ? [{id:"inicio", desc:"Lo de hoy y esta semana", label:"Inicio", icon:Icons.home, primary:true, grupo:"suelto"}] : []),
    {id:"calendar", desc:"Qué sale y cuándo", label:"Calendario", icon:Icons.calendar, primary:true, grupo:"plan"},
    // (15-12) en RDeRandom, sus ideas (aceptar las de Claude, editarlas, añadir las suyas y meterlas en el calendario)
    // (16-12, 4.144.0, él: «sí, en todos») Ideas con series y «vídeo detectado» en TODOS los perfiles (ideas_fuente.js)
    {id:"ideasrdr", desc:"Ideas y series; meterlas en el calendario", label:"Ideas", icon:Icons.sparkles, primary:true, grupo:"plan", badge: ideasDetectadas},
    {id:"kanban", desc:"Etapas de producción de cada vídeo", label:"Tablero", icon:Icons.kanban, primary:true, grupo:"plan"},
    {id:"tasks", desc:"Listas y rutinas", label:"Tareas", icon:Icons.tasks, grupo:"plan", badge: taskLists.reduce((a,l)=>{
      if(l.fixed){
        // Diarias: vencidas si no se hicieron hoy y pasó su hora límite
        const tk = dailyDayKey();
        return a + l.tasks.filter(t=>t.lastDone!==tk && t.limitTime && (()=>{ const [h,m]=t.limitTime.split(":").map(Number); const lim=new Date();lim.setHours(h||0,m||0,0,0); return Date.now()>lim.getTime(); })()).length;
      }
      return a + l.tasks.filter(t=>!t.done && t.due && new Date(t.due).getTime()<Date.now()).length;
    },0)},
    {id:"scheduled", desc:"Subidos y programados en el canal", label:"YouTube", icon:Icons.youtube, primary:true, grupo:"canal"},
    {id:"stats", desc:"Rendimiento del canal", label:"Estadísticas", icon:Icons.chart, grupo:"canal"},
    {id:"directos", soloPC:true, desc:"VODs para clipear", label:"Directos", icon:Icons.live, primary:true, grupo:"directos", pc:true},
    {id:"clips", soloPC:true, desc:"Cribar y montar los clips", label:"Clips", icon:Icons.scissors, primary:true, grupo:"directos", pc:true},
    // v3.40 (Carental): los brutos del perfil, para cribarlos, juntarlos en carpetas y que el clon los monte (perfiles locales)
    // 29-11: también en los negocios de una empresa (ReachIt)
    // (15-12) y en RDeRandom: sus brutos verticales EN LOCAL (Vídeos RDR\Sin Editar), montados con su máscara de cámara
    ...(esLocal(perfilDeAhora()) || tipoPerfil(perfilDeAhora()) === "negocio" || perfilDeAhora() === "rderandom" ? [{id:"brutos", desc:"Grabaciones en bruto", label:"Brutos", icon:Icons.camera, primary:true, grupo:"produccion", pc:!(tipoPerfil(perfilDeAhora()) === "negocio"), soloPC: perfilDeAhora() === "rderandom"}] : []),
    {id:"editor", desc: window.studioFS ? "Edición en su propia ventana" : "Revisar, cortar y exportar", label:"RandomEditor", icon:Icons.edit, grupo:"produccion"},
    {id:"ranking", soloPC:true, desc:"Qué Short subir primero", label:"Ranking de Shorts", icon:Icons.chart, primary:true, grupo:"directos", pc:true},
    {id:"historias", desc:"De la idea al Short, con Claude", label:"RandomHistorias", icon:Icons.camera, primary:true, grupo:"produccion"},
    // (8-12, 4.58.0) en MDM › Telepizza Jaén el convertidor baja también Instagram y TikTok (convertidor_redes.jsx; solo ese perfil)
    // (8-12, 4.60.0) en Telepizza Jaén también en el móvil: lo pide ahí y lo baja el Ordenador (convertir_nube.js)
    {id:"convertidor", soloPC: perfilDeAhora() !== "reachit-telepizzajaen", desc: perfilDeAhora() === "reachit-telepizzajaen" ? "YouTube, Instagram y TikTok" : "YouTube a MP4 o MP3", label:"Convertidor", icon:Icons.download, primary:true, grupo:"produccion", pc:true},
    {id:"randomchat", soloPC:true, desc:"El chat de los directos, en su propia ventana", label:"RandomChat", icon:Icons.chat, grupo:"directos", pc:true},
    // (10-12) MDM Studio: ideas, grabaciones y vídeos de MDM, solo en MDM y sus negocios (se abre aparte: mdm.html)
    ...(empresaDe(perfilDeAhora()) === "reachit" ? [{id:"mdm", desc:"Ideas, grabaciones y vídeos de MDM", label:"MDM Studio", icon:Icons.kanban, primary:true, grupo:"produccion"}] : []),
    {id:"agent", desc:"Plantillas para Claude", label:"Agente", icon:Icons.sparkles, grupo:"asistente"},
    // (30-11, 4.22.0) una checklist por apartado (RandomHistorias, RandomCash, RandomStudio…), la misma en todos los perfiles y el móvil
    {id:"checklists", desc:"Lo pendiente de cada apartado", label:"Checklists", icon:Icons.tasks, grupo:"plan"},
    // (1-12, 4.31.0, él: «en ningún perfil tienen que salir los apartados de RandomCash ni RandomFit, no tienen nada que ver
    // con la creación de vídeo») ya no están en la barra: se abren solo con sus enlaces (cash.html y fit.html, src/entrada_app.jsx)
    ...(esAdmin(rolEquipo) ? [{id:"admin", desc:"Equipos, cuentas y accesos", label:"Administración", icon:Icons.shield, grupo:"abajo", badge:solicitudes}] : []),
    {id:"config", desc:"Cuenta, apartados y ajustes", label:"Configuración", icon:Icons.gear, grupo:"abajo"},
    {id:"trash", desc:"Vídeos borrados", label:"Papelera", icon:Icons.trash, badge:trash.length, grupo:"abajo"},
  ];
  // v3.33: y su orden (arrastrando en Configuración → Apartados)
  const todasTabs = ordenarTabs(todasTabsBase, ordenMods);
  // v3.29: cada perfil elige sus apartados (Ajustes → Apartados); por defecto, todos
  // (4.49.0) en el móvil no salen los apartados que solo funcionan en el PC (allí eran solo un aviso «se hace en el PC»)
  const tabs = todasTabs.filter(t=>t.grupo==="abajo" || !modulosOff.has(t.id)).filter(t=>window.studioFS || !t.soloPC);
  // (5-12) nunca a «editor» (es una ventana del PC, no una vista: la página se quedaba en blanco)
  useEffect(()=>{ if(modulosOff.has(view) || view==="editor" || (!window.studioFS && !tabs.some(t=>t.id===view))) setView0((tabs.find(t=>t.id!=="editor")||{}).id || "config"); },[modulosOff, view]);
  // v3.11: Ctrl+1…9 salta a cada apartado (en el orden de la barra)
  tabs.filter(t=>t.grupo!=="abajo").forEach((t,i)=>{ if(i<9) t.atajo = i+1; });
  const vistaActual = tabs.find(t=>t.id===view) || tabs[0];
  const tabsRef = useRef(tabs); tabsRef.current = tabs;
  useEffect(()=>{
    const h = e => {
      if((e.ctrlKey||e.metaKey) && !e.shiftKey && !e.altKey && /^[1-9]$/.test(e.key)){
        const t = tabsRef.current.find(x=>x.atajo===Number(e.key));
        if(t){ e.preventDefault(); setView(t.id); }
      }
    };
    window.addEventListener("keydown", h);
    return ()=>window.removeEventListener("keydown", h);
  },[]);
  // v3: arriba van las principales y, si estás en otra, también esa (resaltada),
  // para que siempre se vea dónde estás
  const primaryTabs = tabs.filter(t=>t.primary || t.id===view);

  // Registro del Service Worker + permiso al arrancar
  // Inicia la conexión con Google desde la vista de YouTube
  const connectGoogle = async (opts) => {
    // (6-12, 4.47.4) en una empresa o un negocio (MDM, Carental): su sesión de Google, no la de un canal de YouTube
    if(esPerfilDeEmpresa()){
      try {
        toast("Recuperando la sesión de Google de la empresa…");
        const r = await reconectarEmpresa(opts);
        if(r && r.ok){ toast("✅ Sesión de Google de la empresa recuperada"); setTimeout(()=>window.location.reload(), 600); }
      } catch(e){ toast("❌ No se pudo recuperar la sesión de la empresa: " + (e.message || e) + ". Vuelve a tocar «Reconectar la empresa» en un momento."); }
      return;
    }
    try { sessionStorage.setItem("rds_yt_return", "scheduled"); } catch(e){}
    ytStartAuth();
  };

  // (4.47.4) en una empresa o un negocio, si la sesión de Google caducó se recupera SOLA la que guardó la empresa (una vez)
  const ERROR_DE_RED = /no est[aá] disponible|no responde|saturad|50[0134]|52\d|fetch|abort|timeout|tiempo|network/i;
  const avisoEmpresa = esPerfilDeEmpresa() && (!ytIsConnected() || (!!syncErr && !ERROR_DE_RED.test(syncErr)));
  const _autoEmpresa = React.useRef(false);
  useEffect(()=>{
    if(_autoEmpresa.current || !syncErr || ERROR_DE_RED.test(syncErr) || !esPerfilDeEmpresa()) return;
    _autoEmpresa.current = true;
    reconectarEmpresa({ soloGuardada: true }).then(r=>{ if(r && r.ok){ toast("✅ Sesión de Google de la empresa recuperada"); setTimeout(()=>window.location.reload(), 600); } }).catch(()=>{});
  },[syncErr]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Registra una lectura de suscriptores en el historial (máx. una cada 30 min)
  const recordSubs = (subs) => {
    setSubHistory(prev=>{
      const list = prev || [];
      const last = list[list.length-1];
      const now = Date.now();
      if(last && (now - last.t) < 30*60*1000 && last.s === subs) return list;
      if(last && last.s === subs && (now - last.t) < 6*60*60*1000) return list;
      const next = [...list, { t: now, s: subs }];
      return next.length > 500 ? next.slice(next.length-500) : next;
    });
  };

  // (16-12, 4.141.0) los vídeos montados (Editados\<perfil>) entran solos en «Sin asignar», y si ya están
  // en YouTube (programados desde YouTube Studio) con su día y su estado — ver terminados_calendario.js
  useEffect(()=>{
    if(!window.studioFS || !window.studioFS.terminadosLista) return;
    let parado = false;
    const pasada = async (forzarYt) => {
      if(parado || document.visibilityState!=="visible") return;
      const perfil = perfilDeAhora();
      const perfilNombre = ((PERFILES_TODOS||[]).find(p=>p.id===perfil)||{}).nombre || "";
      const r = await recogerTerminados({ leer: ()=>stateRef.current, setVideos, formats: stateRef.current.formats, perfil, perfilNombre, forzarYt,
        registro: esPerfilHistorias() ? terminadasEstado().filas : null, quitarFicha: quitarVideoCallado });   // (28-12) RandomHistorias se casa por su registro de subidas, no por la duración
      if(parado || !r) return;
      (r.altas||[]).slice(0,3).forEach(v=>{
        toast(v.youtubeId
          ? "📅 «"+v.title+"» ya estaba en YouTube"+(v.date?" ("+new Date(v.date+"T"+(v.time||"00:00")).toLocaleString("es-ES",{weekday:"short",day:"numeric",hour:"2-digit",minute:"2-digit"})+")":"")+": puesto en su día del calendario"
          : "🎬 «"+v.title+"» está en «Sin asignar» del calendario");
      });
      if(!(r.altas||[]).length && r.casados) toast("📅 "+r.casados+" vídeo(s) montado(s) casado(s) con su programación de YouTube");
      // (4.143.0) ¿alguno de los nuevos es una de sus ideas? Se piden las ideas una vez y sale el puntito rojo (4.144.0: todos los perfiles)
      if((r.altas||[]).length){
        try {
          const { fuenteIdeas } = await import("./ideas_fuente");
          const d = await fuenteIdeas(perfil).leer();
          if(parado || perfilDeAhora()!==perfil) return;
          guardarCacheIdeas(d.ideas||[], perfil);
          const nuevos = new Set(r.altas.map(v=>v.id));
          detectarIdeas(d.ideas||[], stateRef.current.videos).filter(x=>nuevos.has(x.video.id)).slice(0,2)
            .forEach(x=>toast("Vídeo detectado: «"+x.video.title+"» parece la idea «"+x.idea.titulo+"». Confírmalo en Ideas"));
        } catch(e) { /* sin sesión de MDM en este equipo: el puntito saldrá al abrir Ideas */ }
      }
    };
    const t0 = setTimeout(()=>pasada(true), 6000);
    const iv = setInterval(()=>pasada(false), 2*60*1000);
    const alVolver = ()=>{ if(document.visibilityState==="visible") pasada(false); };
    window.addEventListener("focus", alVolver);
    document.addEventListener("visibilitychange", alVolver);
    return ()=>{ parado=true; clearTimeout(t0); clearInterval(iv); window.removeEventListener("focus", alVolver); document.removeEventListener("visibilitychange", alVolver); };
  // eslint-disable-next-line
  },[]);

  // Aviso de publicación: comprueba periódicamente si algún vídeo PROGRAMADO ya se publicó
  // y lanza una notificación. Solo con la app visible y la sesión de Google activa.
  useEffect(()=>{
    let stopped = false;
    const checkPublished = async () => {
      if(stopped || document.visibilityState!=="visible") return;
      if(!ytIsConnected() || !ytTokenValid()) return;
      const s = stateRef.current;
      const scheduled = (s.videos||[]).filter(v=>v.youtubeId && v.youtubeStatus==="scheduled");
      // Comentarios preparados que quedaron pendientes (p. ej. falló el primer intento)
      const comentariosPendientes = (s.videos||[]).filter(v=>v.youtubeId && v.youtubeStatus==="published" && v.pinnedComment && !v.pinnedCommentPosted);
      for(const v of comentariosPendientes){
        try {
          await ytPostComment(v.youtubeId, v.pinnedComment);
          setVideos(vs=>vs.map(x=>x.id===v.id?{...x, pinnedCommentPosted:true, updatedAt:Date.now()}:x));
          toast("💬 Comentario publicado en «"+(v.title||"el vídeo")+"»");
        } catch(e){ /* reintento en el próximo ciclo */ }
      }
      // (15-12) los subidos que en YouTube están ocultos o públicos pasan a Publicado sin avisar (los de Dani Rep, los visualizers…)
      const subidos = (s.videos||[]).filter(v=>v.youtubeId && v.youtubeStatus==="uploaded" && v.status!=="publicado").slice(0, 40);
      if(scheduled.length===0 && subidos.length===0) return;
      try {
        const map = await ytCheckVideos([...scheduled, ...subidos].map(v=>v.youtubeId));
        const ids = new Set(subidos.filter(v=>{ const st = map[v.youtubeId]; return st && st.exists && (st.privacyStatus==="public" || st.privacyStatus==="unlisted"); }).map(v=>v.id));
        if(ids.size) setVideos(vs=>vs.map(x=>ids.has(x.id)?{...x, youtubeStatus:"published", status:"publicado", updatedAt:Date.now()}:x));
        const nowPublished = [];
        scheduled.forEach(v=>{
          const st = map[v.youtubeId];
          if(!st || !st.exists) return;
          if(st.privacyStatus==="public" || st.privacyStatus==="unlisted"){   // (15-12) oculto = publicado
            nowPublished.push(v);
            setVideos(vs=>vs.map(x=>x.id===v.id?{...x, youtubeStatus:"published", status:"publicado", updatedAt:Date.now()}:x));
          } else if(st.publishAt){
            // Reprogramado en YouTube → mover también aquí (fecha y hora locales)
            const wd = new Date(st.publishAt);
            const p2 = n=>String(n).padStart(2,"0");
            const nd = `${wd.getFullYear()}-${p2(wd.getMonth()+1)}-${p2(wd.getDate())}`;
            const nt = `${p2(wd.getHours())}:${p2(wd.getMinutes())}`;
            if(nd!==v.date || nt!==v.time){
              setVideos(vs=>vs.map(x=>x.id===v.id?{...x, date:nd, time:nt, updatedAt:Date.now()}:x));
            }
          }
        });
        for(const v of nowPublished){
          fireNotification("🎉 ¡Vídeo publicado!", "«"+(v.title||"Tu vídeo")+"» ya está disponible en YouTube");
          // Comentario fijado preparado → publicarlo ahora que el vídeo es público
          if(v.pinnedComment && !v.pinnedCommentPosted){
            try {
              await ytPostComment(v.youtubeId, v.pinnedComment);
              setVideos(vs=>vs.map(x=>x.id===v.id?{...x, pinnedCommentPosted:true, updatedAt:Date.now()}:x));
              toast("💬 Comentario publicado en «"+(v.title||"el vídeo")+"»");
            } catch(e){ /* se reintentará en la próxima comprobación */ }
          }
        }
        if(nowPublished.length>0) toast("🎉 "+nowPublished.length+" vídeo(s) recién publicado(s)");
      } catch(e){ /* silencioso */ }
    };
    const iv = setInterval(checkPublished, 5*60*1000); // cada 5 min
    const t0 = setTimeout(checkPublished, 8000);        // una primera pasada al arrancar
    const onVis = ()=>{ if(document.visibilityState==="visible") checkPublished(); };
    document.addEventListener("visibilitychange", onVis);
    return ()=>{ stopped=true; clearInterval(iv); clearTimeout(t0); document.removeEventListener("visibilitychange", onVis); };
  },[]);

  useEffect(()=>{ registerNotifSW(); },[]);

  // Mantener viva la sesión de Google: renovar el token en silencio antes de que caduque.
  useEffect(()=>{
    const check = async () => {
      if(document.visibilityState!=="visible") return;
      if(ytIsConnected() && !ytTokenValid()){
        await ytEnsureToken(); // (30-11) con refresh_token; la silenciosa solo de respaldo (antes borraba el refresh_token)
      }
    };
    check();
    const iv = setInterval(check, 4*60*1000); // cada 4 min
    const onVis = ()=>{ if(document.visibilityState==="visible") check(); };
    document.addEventListener("visibilitychange", onVis);
    return ()=>{ clearInterval(iv); document.removeEventListener("visibilitychange", onVis); };
  },[]);

  // Al volver del login de Google (redirect con #access_token), guardar el token
  // y reabrir el modal de subida del vídeo que estábamos subiendo.
  useEffect(()=>{
    (async ()=>{
      // (4.47.4) vuelta de Google al reconectar una empresa en la web (?state=rs_empresa_rec)
      try {
        const r = await terminarReconexionEmpresa();
        if(r){ toast("✅ Sesión de Google de la empresa recuperada"); setTimeout(()=>window.location.reload(), 600); return; }
      } catch(e){ toast("❌ " + (e.message || e)); return; }
      let captured = ytCaptureAuthFromHash();
      // Flujo nuevo (?code=...): canjear en el backend por tokens permanentes
      if(!captured){
        try {
          const q = new URLSearchParams(window.location.search);
          const code = q.get("code");
          if(code){
            captured = await ytExchangeCode(code);
            history.replaceState(null, "", window.location.pathname);
            if(!captured) toast("❌ No se pudo completar el login de Google");
          }
        } catch(e){}
      }
      if(captured){
        toast("✅ Conectado con Google · la sesión ya no caduca");
        try {
          const pendingId = sessionStorage.getItem("rds_yt_pending");
          const ret = sessionStorage.getItem("rds_yt_return");
          if(pendingId){
            sessionStorage.removeItem("rds_yt_pending");
            setTimeout(()=>{
              const vid = (stateRef.current.videos||[]).find(v=>v.id===pendingId);
              if(vid){ setView("calendar"); setYtUpload(vid); }
            }, 300);
          } else if(ret){
            sessionStorage.removeItem("rds_yt_return");
            setView(ret);
          }
        } catch(e){}
      }
    })();
  },[]);

  // ARCHIVADO DIARIO (corte a las 6:00): mueve las tareas diarias hechas ayer al archivo
  // semanal y marca como "atrasadas" las que quedaron sin hacer. Corre al abrir y cada 5 min.
  // (22-12) lo que pasa al historial se calcula antes de tocar nada: dentro del «set» React lo hacía más tarde y, al abrir por la
  // mañana, las hechas ayer se reiniciaban sin quedar apuntadas
  const rollDailyTasks = () => {
    const today = dailyDayKey(), ahora = Date.now(), hechas = {};
    const rodar = (ls) => {
      let algo = false;
      const next = (ls||[]).map(l=>{
        if(!l.fixed) return l;
        let changed = false;
        const tasks = (l.tasks||[]).map(t=>{
          // Hecha en un día lógico ANTERIOR → archivar y reiniciar (pendiente para hoy)
          if(t.lastDone && t.lastDone < today){
            changed = true;
            const dia = new Date(t.lastDone+"T12:00"), wk = weekKey(dia);
            (hechas[wk] = hechas[wk] || {})[t.id] = { title:t.title, doneAt: t.completedAt || dia.getTime() };
            return {...t, lastDone:null, lastPending: today, completedAt:null, updatedAt:ahora};
          }
          // Sin hacer de un día anterior → queda atrasada (lastPending viejo); si no tenía marca, se le pone
          if(!t.lastDone && !t.lastPending){ changed = true; return {...t, lastPending: today, updatedAt:ahora}; }
          return t;
        });
        if(!changed) return l;
        algo = true; return {...l, tasks};
      });
      return algo ? next : ls;
    };
    if(rodar(stateRef.current.taskLists) === stateRef.current.taskLists) return;
    const nuevas = Object.fromEntries(Object.entries(hechas).map(([wk,o])=>[wk, Object.values(o)]));
    setTaskLists(rodar);
    if(Object.keys(nuevas).length) setDailyArchive(a=>{
      const copy = {...a};
      Object.entries(nuevas).forEach(([wk,items])=>{ copy[wk] = [...(copy[wk]||[]), ...items]; });
      return copy;
    });
  };
  useEffect(()=>{
    rollDailyTasks(); // al abrir
    const iv = setInterval(rollDailyTasks, 5*60*1000); // cada 5 min por si la app queda abierta al cruzar las 6am
    return ()=>clearInterval(iv);
  },[]);

  // PLANIFICADOR DE NOTIFICACIONES
  // Marca "notified" en un registro LOCAL por dispositivo (no se sincroniza, para que cada
  // dispositivo avise una vez y la sincronización no reactive ni silencie avisos).
  const notifiedRef = useRef({});
  useEffect(()=>{
    try { notifiedRef.current = JSON.parse(localStorage.getItem("rds_notified")||"{}"); } catch(e){ notifiedRef.current = {}; }
  },[]);
  const markNotified = (id, dueSnapshot) => {
    notifiedRef.current[id] = { at: Date.now(), due: dueSnapshot };
    try { localStorage.setItem("rds_notified", JSON.stringify(notifiedRef.current)); } catch(e){}
  };
  // ¿Ya se notificó esta tarea CON esta misma hora? Si cambió la hora, se puede volver a avisar.
  const alreadyNotified = (t) => {
    const rec = notifiedRef.current[t.id];
    if(!rec) return false;
    if(typeof rec === "number") return true; // formato antiguo
    return rec.due === (t.due||null);
  };

  useEffect(()=>{
    let timers = [];
    const fireFor = (t, listName) => {
      if(alreadyNotified(t)) return; // ya avisado en este dispositivo con esta hora
      markNotified(t.id, t.due||null);
      const ok = fireNotification("⏰ " + t.title, "Tarea programada" + (listName?" · "+listName:""));
      if(!ok) toast("🔔 " + t.title);
    };
    const scan = () => {
      const now = Date.now();
      const lists = stateRef.current.taskLists || [];
      timers.forEach(clearTimeout); timers = [];
      lists.forEach(l=>{
        (l.tasks||[]).forEach(t=>{
          if(t.done || !t.due) return;
          if(alreadyNotified(t)) return;
          const at = new Date(t.due).getTime();
          if(isNaN(at)) return;
          if(at <= now){
            fireFor(t, l.name); // ya venció → avisar ya
          } else if(at - now <= 65000){
            // Vence en menos de ~1 min → programar timeout exacto
            timers.push(setTimeout(()=>fireFor(t, l.name), at - now));
          }
        });
      });
    };
    scan();
    const iv = setInterval(scan, 15000); // reevaluar cada 15s
    // Limpiar registros de tareas que ya no existen (evita que crezca sin fin)
    const clean = setInterval(()=>{
      const ids = new Set((stateRef.current.taskLists||[]).flatMap(l=>(l.tasks||[]).map(t=>t.id)));
      let changed=false;
      Object.keys(notifiedRef.current).forEach(id=>{ if(!ids.has(id)){ delete notifiedRef.current[id]; changed=true; } });
      if(changed){ try { localStorage.setItem("rds_notified", JSON.stringify(notifiedRef.current)); } catch(e){} }
    }, 120000);
    return ()=>{ clearInterval(iv); clearInterval(clean); timers.forEach(clearTimeout); };
  },[]);

  // v3.43: qué va en la cabecera según la vista (deshacer/rehacer y formatos solo donde hay vídeos)
  const conVideos = ["calendar","kanban","scheduled"].includes(view);
  const conHistorial = conVideos || view==="tasks";
  // v3.43: el estado de ESTE equipo (nube, Claude, tema) vive abajo en la barra lateral, no en la cabecera
  const estadoEquipo = (()=>{
    const manualPending = syncMode==="manual" && pendingChanges;
    const si = {
      connecting:{c:"var(--gold)",t:"Conectando…",pulse:true},
      online:{c:"var(--green)",t:"Sincronizado",pulse:false},
      saving:{c:"var(--gold)",t:"Guardando…",pulse:true},
      offline:{c:"var(--red)",t:"Sin conexión",pulse:false},
    }[syncStatus] || {c:"var(--text-3)",t:"—",pulse:false};
    // (4.23.2, RandomVerso) un perfil LOCAL no va a la nube: no es «Sin conexión», es que vive solo en este equipo
    const disp = esLocal(perfilDeAhora()) ? {c:"var(--text-3)",t:"Perfil local · sin nube",pulse:false}
      : manualPending ? {c:"var(--gold)",t:"Cambios sin subir",pulse:true} : (syncMode==="manual" ? {c:si.c,t:"Manual · al día",pulse:false} : si);
    return (<>
      <div className="fila">
        <button onClick={()=>setShowSync(true)} title={"Nube: " + disp.t + " · abrir la sincronización"}>
          <span className={"sync-dot"+(disp.pulse?" pulsing":"")} style={{background:disp.c}}/>
          {!plegada && <span className="txt">{disp.t}</span>}
        </button>
        {!plegada && <button onClick={syncNow} disabled={manualSyncing} className="rs-icon-btn" style={{width:26,height:24,flex:"0 0 auto",margin:0,padding:0}} title={syncMode==="manual"?"Sincronizar ahora (subir y bajar)":"Sincronizar ahora"}>
          <span className={manualSyncing?"spinning":""} style={{display:"flex"}}>{Icons.refresh}</span></button>}
      </div>
      <EstadoHistoriasLateral plegada={plegada} toast={toast}/>
      {window.studioFS && <div className="fila"><UsoClaude compacto={plegada} lateral toast={toast}/></div>}
    </>);
  })();
  return (
    <div className="app-shell" style={{display:"flex",minHeight:"100vh",background:"var(--bg)"}}>
      <BarraLateral tabs={tabs} view={view} setView={setView} plegada={plegada} setPlegada={setPlegada} version={APP_VERSION} estado={estadoEquipo}
        tema={theme} onTema={()=>setTheme(t=>t==="dark"?"light":"dark")}/>
      <div className="app-col" style={{flex:1,minWidth:0,display:"flex",flexDirection:"column"}}>
      <AvisoActualizacion/>
      <AlarmaSemanal toast={toast}/>
      {/* HEADER (v3.43): dónde estás, las acciones de ESTA vista (portal rs-acciones) y el buscador. Lo demás vive en la barra lateral. */}
      <header className="app-header-wrap">
        <div className="app-header">
          <div className="app-titulo">
            {/* (4.129.0) en el móvil, el perfil (como MDM Studio); en el PC, el apartado */}
            <CabeceraPerfilMovil vista={vistaActual}/>
            <span className="ico titulo-pc">{vistaActual.icon}</span>
            <div className="titulo-pc" style={{minWidth:0}}>
              <h1>{vistaActual.label}</h1>
              {vistaActual.desc && <div className="sub">{vistaActual.desc}</div>}
            </div>
          </div>
          <div className="app-derecha">
            <div id="rs-acciones" className="rs-acciones"/>
            {conHistorial && <div className="rs-grupo undo-group">
              <button className="rs-icon-btn" onClick={undo} disabled={!historyRef.current.past.length} title="Deshacer (Ctrl+Z)">{Icons.undo}</button>
              <button className="rs-icon-btn" onClick={redo} disabled={!historyRef.current.future.length} title="Rehacer (Ctrl+Y)">{Icons.redo}</button>
              {conVideos && <>
                <button className="rs-icon-btn fmt-btn" onClick={()=>setShowFormats(true)} title="Formatos de vídeo">{Icons.tag}</button>
                <button className={"rs-icon-btn"+(cardsExpanded?" activo":"")} onClick={()=>setCardsExpanded(x=>!x)} title={cardsExpanded?"Contraer todas las tarjetas":"Expandir todas las tarjetas"}>
                  <span style={{display:"flex",transform:cardsExpanded?"rotate(180deg)":"none",transition:"transform .18s"}}>{Icons.chevron}</span>
                </button>
              </>}
            </div>}
            {/* Buscador global: encuentra cualquier vídeo y abre su ventana */}
            <GlobalSearch videos={videos} formats={formats} onOpen={setEditing} secciones={tabs} onIr={setView}/>
            {/* (4.129.0) el ☰ a la derecha (antes a la izquierda), solo en el móvil */}
            <button onClick={()=>setMenuOpen(true)} title="Abrir menú" aria-label="Abrir menú" className="menu-btn rs-icon-btn" style={{display:"none",border:"1px solid var(--border)",flexShrink:0}}>{Icons.menu}</button>
          </div>
        </div>
      </header>

      {/* v3.40.2: un perfil local no tiene canal ni nube: su único enlace con Google es el Drive donde suben los vídeos
          terminados (solo ese permiso; pedirle el de YouTube lo bloqueaba Google) */}
      {esLocal(perfilDeAhora()) && !driveLocal && (
        <div className="fade-in" style={{background:"rgba(212,175,55,0.07)",borderBottom:"1px solid rgba(212,175,55,0.25)",padding:"9px 16px",display:"flex",alignItems:"center",justifyContent:"center",gap:9,flexWrap:"wrap"}}>
          <span style={{fontSize:12.5,color:"var(--gold)",fontWeight:600}}>Drive sin conectar</span>
          <span style={{fontSize:12,color:"var(--text-2)"}}>Conecta la cuenta de Google donde quieres los vídeos terminados: se suben solos y compartes la carpeta con tus compañeros.</span>
          <button onClick={async()=>{ try { await driveConectar({ elegirCuenta: true }); toast("Drive conectado: los vídeos terminados se subirán solos"); } catch(e){ toast(e.message); } }}
            style={{fontSize:12,fontWeight:700,color:"var(--gold)",border:"1px solid rgba(212,175,55,0.45)",borderRadius:8,padding:"4px 11px"}}>Conectar Drive</button>
        </div>
      )}

      {/* AVISO DE MODO SIN CONEXIÓN */}
      {/* (12-12) en una empresa, el aviso de la empresa sale con todo lo que no sea un corte de red */}
      {syncStatus==="offline" && !esLocal(perfilDeAhora()) && (
        <div className={"fade-in aviso-nube"+(avisoNubeAbierto?" abierto":"")} style={{background:"rgba(248,113,113,0.08)",borderBottom:"1px solid rgba(248,113,113,0.25)",padding:"9px 16px",display:"flex",alignItems:"center",justifyContent:"center",gap:9,flexWrap:"wrap"}}>
          {/* v3: la nube exige la sesión de Google del canal */}
          <span className="corto" style={{fontSize:12.5,color:"var(--red)",fontWeight:600}}>{ytIsConnected() ? "Sin conexión" : "Nube sin conectar"}</span>
          <span className="largo" onClick={()=>setAvisoNubeAbierto(x=>!x)} style={{fontSize:12,color:"var(--text-2)"}}>{avisoEmpresa
            /* (12-12) en MDM y sus negocios no hay «cuenta del canal»: se usa la sesión que guardó la empresa. Él: «que ponga
               eso en el mensaje, que me ha costado la vida adivinarlo» (lo que le funcionó: Configuración › Reconectar) */
            ? "Toca «Reconectar la empresa» (es lo mismo que Configuración › Cuenta › Reconectar): recupera la sesión de Google de la empresa sin elegir ninguna cuenta. Mientras, todo se guarda en este dispositivo."
            : !ytIsConnected()
            ? "Para sincronizar, conecta tu cuenta de Google del canal. Mientras, todo se guarda en este dispositivo."
            : /caduc|Conecta Google/i.test(syncErr) ? "La sesión de Google ha caducado: vuelve a entrar con Google. Mientras, todo se guarda en este dispositivo."
            : /no est[aá] disponible|no responde|saturad|50\d|52\d|fetch|abort|timeout|tiempo|network/i.test(syncErr) || !syncErr
              ? "El servidor no responde ahora mismo. Tus cambios están guardados aquí y se suben solos en cuanto vuelva (se reintenta cada pocos minutos" + (syncFalloA ? "; último intento " + new Date(syncFalloA).toLocaleTimeString("es-ES",{hour:"2-digit",minute:"2-digit"}) : "") + ")."
              : "No se pudo sincronizar: " + syncErr + ". Tus cambios están guardados aquí."}</span>
          {avisoEmpresa
            ? <button onClick={()=>connectGoogle()} style={{fontSize:12,fontWeight:700,color:"var(--red)",border:"1px solid rgba(248,113,113,0.4)",borderRadius:8,padding:"4px 11px"}}>Reconectar la empresa</button>
            : ytIsConnected() && /caduc|Conecta Google/i.test(syncErr)
            ? <button onClick={()=>connectGoogle()} style={{fontSize:12,fontWeight:700,color:"var(--red)",border:"1px solid rgba(248,113,113,0.4)",borderRadius:8,padding:"4px 11px"}}>Volver a entrar con Google</button>
            : ytIsConnected()
            ? <button onClick={syncNow} style={{fontSize:12,fontWeight:700,color:"var(--red)",border:"1px solid rgba(248,113,113,0.4)",borderRadius:8,padding:"4px 11px"}}>Reintentar ahora</button>
            : <button onClick={()=>connectGoogle()} style={{fontSize:12,fontWeight:700,color:"var(--red)",border:"1px solid rgba(248,113,113,0.4)",borderRadius:8,padding:"4px 11px"}}>Conectar Google</button>}
        </div>
      )}

      {/* (29-11, Fase 4) navegación de abajo en el móvil: los 4 primeros apartados del perfil + el quinto.
          (5-12, él: «en vez de Más… después va a poner Admin»): el quinto es Administración (o Configuración en un equipo
          sin ese poder); el menú con todo lo demás se abre con el botón de arriba a la izquierda */}
      <nav className="nav-movil" aria-label="Apartados">
        {[...tabs.filter(t => t.grupo !== "abajo").slice(0, 4), tabs.find(t => t.id === "admin") || tabs.find(t => t.id === "config")].filter(Boolean).map(t =>
          <button key={t.id} className={view === t.id ? "activo" : ""} onClick={() => setView(t.id)} aria-label={t.label}>
            <span className="ico">{t.icon}</span><span className="txt">{t.id === "admin" ? "Admin" : t.id === "config" ? "Ajustes" : t.label}</span>
            {t.badge > 0 && <b className="cuenta">{t.badge > 99 ? "99+" : t.badge}</b>}</button>)}
      </nav>
      {/* MENÚ LATERAL (móvil) */}
      {menuOpen && (
        <div onClick={()=>setMenuOpen(false)} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.6)",zIndex:900,backdropFilter:"blur(2px)"}}>
          <div onClick={e=>e.stopPropagation()} className="drawer drawer-der" style={{
            position:"absolute",left:0,top:0,bottom:0,width:280,maxWidth:"82vw",
            background:"var(--bg-2)",borderRight:"1px solid var(--border)",display:"flex",flexDirection:"column",
            paddingTop:"calc(env(safe-area-inset-top) + 14px)",paddingBottom:"calc(env(safe-area-inset-bottom) + 14px)",
            boxShadow:"12px 0 40px rgba(0,0,0,0.5)"
          }}>
            <div style={{display:"flex",alignItems:"center",gap:11,padding:"4px 16px 16px",borderBottom:"1px solid var(--border)"}}>
              <div style={{width:34,height:34,flex:"none"}} dangerouslySetInnerHTML={{__html: logoSvg("studio", 34)}} />
              <div>
                <div style={{fontFamily:"'Sora'",fontWeight:700,fontSize:14.5}}>Random<span className="gold-text">Studio</span></div>
                <div style={{fontSize:10,color:"var(--text-3)"}}>Gestor de contenido</div>
              </div>
              <button onClick={()=>setMenuOpen(false)} style={{marginLeft:"auto",color:"var(--text-2)",display:"flex",padding:5}}>{Icons.x}</button>
            </div>
            <PerfilMovil onCerrar={()=>setMenuOpen(false)}/>
            <div style={{display:"flex",flexDirection:"column",gap:4,padding:"14px 12px",flex:1,overflowY:"auto"}}>
              {/* (4.128.0) los mismos grupos desplegables que la barra del PC; Configuración y Papelera, debajo */}
              <ListaAgrupada grande tabs={tabs.filter(t=>t.grupo!=="abajo")} view={view} boton={tb=>(
                <button key={tb.id} onClick={()=>{setView(tb.id); setMenuOpen(false);}} style={{
                  display:"flex",alignItems:"center",gap:12,fontSize:14,fontWeight:600,padding:"12px 14px",borderRadius:11,transition:"all .15s",textAlign:"left",
                  ...(view===tb.id
                    ? {background:"linear-gradient(135deg,rgba(212,175,55,0.18),rgba(212,175,55,0.08))",color:"var(--gold)",boxShadow:"0 0 0 1px rgba(212,175,55,0.25)"}
                    : {color:"var(--text-2)"})
                }}>{tb.icon}<span style={{flex:1}}>{tb.label}</span>
                  {tb.badge>0 && <span style={{
                    fontSize:10,fontWeight:700,minWidth:18,height:18,padding:"0 5px",borderRadius:9,
                    background:"var(--red)",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center"
                  }}>{tb.badge}</span>}
                </button>)}/>
              <div style={{height:1,background:"var(--border)",margin:"6px 4px"}}/>
              {tabs.filter(t=>t.grupo==="abajo").map(tb=>(
                <button key={tb.id} onClick={()=>{setView(tb.id); setMenuOpen(false);}} style={{
                  display:"flex",alignItems:"center",gap:12,fontSize:14,fontWeight:600,padding:"13px 14px",borderRadius:11,transition:"all .15s",textAlign:"left",
                  ...(view===tb.id
                    ? {background:"linear-gradient(135deg,rgba(212,175,55,0.18),rgba(212,175,55,0.08))",color:"var(--gold)",boxShadow:"0 0 0 1px rgba(212,175,55,0.25)"}
                    : {color:"var(--text-2)"})
                }}>{tb.icon}<span style={{flex:1}}>{tb.label}</span>
                  {tb.badge>0 && <span style={{
                    fontSize:10,fontWeight:700,minWidth:18,height:18,padding:"0 5px",borderRadius:9,
                    background:"var(--red)",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center"
                  }}>{tb.badge}</span>}
                </button>
              ))}
              <div style={{height:1,background:"var(--border)",margin:"10px 4px"}}/>
              {/* (5-12) deshacer y formatos solo donde hay vídeos o tareas (en Brutos o Administración no hacen nada) */}
              {conHistorial && <div style={{display:"flex",gap:8,padding:"0 2px"}}>
                <button onClick={undo} disabled={!historyRef.current.past.length} style={{
                  flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:8,fontSize:13,fontWeight:600,padding:"11px",borderRadius:11,
                  color: historyRef.current.past.length?"var(--text-2)":"var(--empty)",border:"1px solid var(--border)",opacity:historyRef.current.past.length?1:0.55
                }}>{Icons.undo} Deshacer</button>
                <button onClick={redo} disabled={!historyRef.current.future.length} style={{
                  flex:1,display:"flex",alignItems:"center",justifyContent:"center",gap:8,fontSize:13,fontWeight:600,padding:"11px",borderRadius:11,
                  color: historyRef.current.future.length?"var(--text-2)":"var(--empty)",border:"1px solid var(--border)",opacity:historyRef.current.future.length?1:0.55
                }}>{Icons.redo} Rehacer</button>
              </div>}
              {conVideos && <button onClick={()=>{setShowFormats(true); setMenuOpen(false);}} style={{
                display:"flex",alignItems:"center",gap:12,fontSize:14,fontWeight:600,padding:"13px 14px",borderRadius:11,color:"var(--text-2)",textAlign:"left"
              }}>{Icons.tag}<span>Formatos</span></button>}
              <button onClick={()=>{setShowSync(true); setMenuOpen(false);}} style={{
                display:"flex",alignItems:"center",gap:12,fontSize:14,fontWeight:600,padding:"13px 14px",borderRadius:11,color:"var(--text-2)",textAlign:"left"
              }}>{Icons.cloud}<span>Sincronización</span></button>
            </div>
            <div style={{padding:"10px 16px 0",borderTop:"1px solid var(--border)",fontSize:10.5,color:"var(--text-3)"}}>
              {syncStatus==="offline" ? "Sin conexión con la nube: los cambios se subirán al volver" : (syncMode==="manual" ? "Sincronización manual" : "Datos sincronizados con la nube")}
            </div>
          </div>
        </div>
      )}

      {/* MAIN */}
      <main className="app-main">
        <ExpandCtx.Provider value={cardsExpanded}>
        {/* (4-12) en RandomHistorias, el Calendario cuenta sus Shorts en YouTube, no las fichas del planificador */}
        {["calendar","kanban","scheduled"].includes(view) && !(movil && view!=="scheduled" && !esPerfilHistorias()) && (view==="calendar" && esPerfilHistorias() ? <CifrasHistorias/> : <StatStrip videos={view==="calendar" ? negCal.lista : videos}/>)}
        {view==="kanban" && (
          <div style={{position:"relative",marginBottom:16,maxWidth:340}}>
            <span style={{position:"absolute",left:13,top:"50%",transform:"translateY(-50%)",color:"var(--text-3)",display:"flex"}}>{Icons.search}</span>
            <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar vídeo por título..." style={{...inputStyle,paddingLeft:38}}/>
          </div>
        )}
        {/* (4.49.0) si un apartado falla al pintarse, solo ese enseña el fallo (antes la app entera en blanco) */}
        <ProtegerVista key={view} nombre={view}>
        {view==="calendar" && negCal.activo && negCal.error && <div style={{fontSize:12.5,color:"var(--text-3)",margin:"0 0 12px"}}>No se pudo leer MDM Studio ({negCal.error}): se ve lo último que se leyó. <button onClick={negCal.cargar} style={{color:"var(--gold)",fontWeight:700,padding:"6px 4px"}}>Reintentar</button></div>}
        {view==="calendar" && movil && !esPerfilHistorias() ? <CalendarioMovil videos={negCal.lista} formats={formats} onOpen={abrirDelCalendario} onQuickAdd={quickAdd} {...moverMovil}/> : view==="calendar" && <CalendarView videos={negCal.lista} onOpen={abrirDelCalendario} onDrop={dropOnDate} onDragStart={onDragStart} onDragEnd={onDragEnd} weekOffset={weekOffset} setWeekOffset={setWeekOffset} calView={calView} setCalView={setCalView} onQuickAdd={quickAdd} onUnassign={unassignVideo} formats={formats} toast={toast}/>}
        {view==="inicio" && <React.Suspense fallback={null}><InicioRdr videos={videos} taskLists={taskLists} setView={setView} onOpen={setEditing} formats={formats} mover={moverMovil}/></React.Suspense>}
        {view==="ideasrdr" && <React.Suspense fallback={null}><IdeasRdr key={perfilDeAhora()} perfil={perfilDeAhora()} perfilNombre={((PERFILES_TODOS||[]).find(p=>p.id===perfilDeAhora())||{}).nombre||""} toast={toast} videos={videos} setVideos={setVideos} quitarVideo={quitarVideoCallado} alCalendario={(o)=>{ const v = makeVideo({ title:o.title, date:o.date, notes:o.notes, status:"idea" }, formats); setVideos(vs=>[...vs, v]); return v; }}/></React.Suspense>}
        {view==="kanban" && movil ? <TableroMovil videos={videos} formats={formats} onOpen={setEditing} onQuickAdd={quickAdd} search={search} {...moverMovil}/> : view==="kanban" && <KanbanView videos={videos} onOpen={setEditing} onDrop={dropOnStatus} onDragStart={onDragStart} onDragEnd={onDragEnd} onQuickAdd={quickAdd} formats={formats} search={search}/>}
        {view==="tasks" && React.createElement(movil ? TareasMovil : TasksView, { taskLists, setTaskLists, dailyArchive, toast, onTaskDeleted:(id)=>addTomb(id,"task"), onListDeleted:(id)=>addTomb(id,"list"), askConfirm:(cfg)=>setConfirm({...cfg, onConfirm:()=>{ cfg.onConfirm(); setConfirm(null); }}) })}
        {view==="stats" && <EstadisticasRedes videos={videos} goals={goals} onConnect={connectGoogle} toast={toast}/>}
        {view==="scheduled" && <ScheduledView videos={videos} trashYtIds={trash.map(t=>t.youtubeId).filter(Boolean)} onOpen={setEditing} onUpdateVideo={(id,patch)=>setVideos(vs=>vs.map(v=>v.id===id?{...v,...patch,updatedAt:Date.now()}:v))} onAddVideos={(nuevos)=>setVideos(vs=>[...vs, ...nuevos])} subHistory={subHistory} onRecordSubs={recordSubs} onConnect={connectGoogle} formats={formats} toast={toast} goals={goals} setGoals={setGoals}/>}
        {view==="checklists" && <ChecklistsView toast={toast}/>}
        {view==="agent" && <AgentView promptTemplates={promptTemplates} setPromptTemplates={cambiarPrompts} toast={toast}/>}
        {view==="directos" && <DirectosView toast={toast}/>}
        {view==="clips" && <ClipsView toast={toast}/>}
        {view==="brutos" && <BrutosView toast={toast}/>}
        {view==="ranking" && <RankingView toast={toast}/>}
        {view==="historias" && <HistoriasView toast={toast}/>}
        {view==="admin" && esAdmin(rolEquipo) && <AdminView toast={toast}/>}
        {view==="convertidor" && (perfilDeAhora() === "reachit-telepizzajaen" ? <ConvertidorRedesView toast={toast}/> : <ConvertidorView toast={toast}/>)}
        {view==="randomchat" && <RandomChatView toast={toast}/>}
        {view==="trash" && <TrashView trash={trash} onRestore={restoreVideo} onDeleteForever={deleteForever} onEmpty={emptyTrash} formats={formats}/>}
        {view==="config" && <ConfigView modulos={todasTabs} goals={goals} setGoals={setGoals} theme={theme} setTheme={setTheme} cardsExpanded={cardsExpanded} setCardsExpanded={setCardsExpanded} onConnect={connectGoogle} onExport={exportData} onImport={importData} onReset={resetAll} toast={toast}/>}
        </ProtegerVista>

        </ExpandCtx.Provider>
      </main>
      </div>

      {negCal.abierto && <div style={{position:"relative",zIndex:1600}}><React.Suspense fallback={null}><FichaMdm e={{ id:negCal.abierto.id, vid:negCal.abierto.mdm.id, perfil:perfilDeAhora(), nombre:negCal.perfilNombre, titulo:negCal.abierto.title, fecha:negCal.abierto.date||"", hora:negCal.abierto.time||"", estado:negCal.abierto.mdm.fase, mdm:true }} toast={toast} onCerrar={negCal.cerrar} onGuardado={(c)=>negCal.guardado(negCal.abierto.mdm.id, c)}/></React.Suspense></div>}
      {editing && <ProtegerVista nombre="ficha" flotante onCerrar={()=>setEditing(null)}><VideoModal v={editing} allVideos={videos} goals={goals} onClose={()=>setEditing(null)} onSave={saveVideo} onDelete={deleteVideo} onDuplicate={duplicateVideo} onUploadYouTube={(draft)=>{ setEditing(null); setYtUpload(draft); }} promptTemplates={promptTemplates} toast={toast} formats={formats}/></ProtegerVista>}
      {programarRuta && <React.Suspense fallback={null}><ProgramarShortPerezoso ruta={programarRuta} nombre={String(programarRuta).split(/[\\/]/).pop().replace(/\.[^.]+$/,"")} toast={toast} onCerrar={()=>setProgramarRuta(null)}/></React.Suspense>}
      {ytUpload && <YouTubeUploadModal video={ytUpload} allVideos={videos} tagTemplates={tagTemplates} setTagTemplates={cambiarEtiquetas} onClose={()=>setYtUpload(null)} onDone={(yt)=>{ setVideos(vs=>vs.map(v=>v.id===ytUpload.id?completarChecklist({...v, ...yt, updatedAt:Date.now()}):v)); }} toast={toast}/>}
      {showFormats && <FormatsModal formats={formats} setFormats={cambiarFormatos} videos={videos} onClose={()=>setShowFormats(false)} toast={toast} askConfirm={(cfg)=>setConfirm({...cfg, onConfirm:()=>{ cfg.onConfirm(); setConfirm(null); }})}/>}
      {showSync && <SyncModal syncCode={syncCode} status={syncStatus} syncMode={syncMode} setSyncMode={setSyncMode} pendingChanges={pendingChanges} onClose={()=>setShowSync(false)} onLink={linkToCode} onExport={exportData} onImport={importData} onSyncNow={syncNow} syncing={manualSyncing} toast={toast}/>}
      <ConfirmDialog
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        danger={confirm?.danger}
        onConfirm={()=>confirm?.onConfirm&&confirm.onConfirm()}
        onCancel={()=>setConfirm(null)}
      />
      {/* BANNER PERSISTENTE DE TAREAS VENCIDAS */}
      {(()=>{
        const overdueList = [];
        taskLists.forEach(l=>l.tasks.forEach(t=>{
          if(!t.done && t.due && new Date(t.due).getTime() < Date.now()) overdueList.push({...t, listName:l.name});
        }));
        if(overdueList.length===0 || view==="tasks") return null;
        const postponeAll = () => {
          const newDue = new Date(Date.now()+60*60*1000);
          const pad = n=>String(n).padStart(2,"0");
          const iso = `${newDue.getFullYear()}-${pad(newDue.getMonth()+1)}-${pad(newDue.getDate())}T${pad(newDue.getHours())}:${pad(newDue.getMinutes())}`;
          setTaskLists(ls=>ls.map(l=>({...l, tasks:l.tasks.map(t=>
            (!t.done && t.due && new Date(t.due).getTime()<Date.now()) ? {...t, due:iso, notified:false} : t
          )})));
          toast("Tareas pospuestas 1 hora");
        };
        return (
          <div className="overdue-banner" style={{
            position:"fixed", bottom:"calc(env(safe-area-inset-bottom) + 16px)", left:"50%", transform:"translateX(-50%)",
            zIndex:850, display:"flex", alignItems:"center", gap:10, flexWrap:"wrap", justifyContent:"center",
            background:"var(--bg-2)", border:"1px solid rgba(248,113,113,0.45)", borderRadius:13,
            padding:"11px 15px", boxShadow:"0 12px 40px rgba(0,0,0,0.5)", maxWidth:"calc(100vw - 24px)"
          }}>
            <span style={{display:"flex",color:"var(--red)"}}>{Icons.bell}</span>
            <span style={{fontSize:12.5,fontWeight:700,color:"var(--red)",whiteSpace:"nowrap"}}>
              {overdueList.length} tarea{overdueList.length!==1?"s":""} vencida{overdueList.length!==1?"s":""}
            </span>
            <span style={{fontSize:12,color:"var(--text-2)",maxWidth:220,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}} className="tab-label">
              {overdueList[0].title}{overdueList.length>1?` y ${overdueList.length-1} más`:""}
            </span>
            <button onClick={()=>setView("tasks")} className="grad-gold" style={{fontSize:12,fontWeight:700,color:"#000",padding:"6px 13px",borderRadius:8,flexShrink:0}}>Ver</button>
            <button onClick={postponeAll} style={{fontSize:12,fontWeight:600,color:"var(--text-2)",padding:"6px 11px",borderRadius:8,border:"1px solid var(--border)",flexShrink:0}}>+1 hora</button>
          </div>
        );
      })()}

      {toastNode}
      <PreguntaAvisos toast={toast}/>
      {editorMovil && <React.Suspense fallback={null}><EditorMovil key={(editorMovil.abrir && editorMovil.abrir.nombre) || "lista"} abrir={editorMovil.abrir || null} perfil={perfilDeAhora()}nombrePerfil={(PERFILES_TODOS.find(x=>x.id===perfilDeAhora())||{}).nombre || ""} onCerrar={()=>setEditorMovil(false)} toast={toast}/></React.Suspense>}

      <style>{`
        /* La pista táctil solo se ve en pantallas pequeñas */
        .hint-touch { display:none; }

        /* ——— Animaciones leves ——— */
        [data-drop="card"] { transition: transform .13s ease, box-shadow .18s ease, background .15s, border-color .15s !important; }
        [data-drop="card"]:hover { transform: translateY(-1px); box-shadow: 0 5px 16px rgba(0,0,0,0.28); }
        .modal-overlay > div, .yt-modal-panel { animation: modalIn .16s ease; }
        @keyframes modalIn { from { opacity:0; transform: translateY(8px) scale(.985); } to { opacity:1; transform:none; } }

        .global-search-lupa { display:none !important; }
        @media (max-width: 760px) {
          /* (4.49.0) escondido pero enfocable: así la lupa lo enfoca en el mismo toque y el iPhone saca el teclado */
          .global-search:not(.abierta) { position:fixed !important; top:-300px; left:0; opacity:0; pointer-events:none; }
          /* (4.49.0) en el móvil, la lupa abre el mismo buscador arriba, a todo el ancho */
          .global-search-lupa { display:inline-flex !important; }
          .global-search.abierta { display:block; position:fixed !important; top:calc(env(safe-area-inset-top, 0px) + 8px); left:10px; right:10px; z-index:1200; }
          .global-search.abierta input { width:100% !important; font-size:16px !important; box-shadow:0 10px 40px rgba(0,0,0,.6); }
          .global-search.abierta > div { width:auto !important; left:0; right:0 !important; max-width:none !important; }
        }

        /* Editor de vídeo: ancho y a dos columnas en escritorio */
        @media (min-width: 900px) {
          .vm-panel { max-width: 980px !important; }
          .vm-cols { display: grid !important; grid-template-columns: 1fr 1.15fr; gap: 22px; align-items: start; }
        }

        @media (max-width: 1100px) {
          .stat-grid { grid-template-columns: repeat(3,1fr) !important; }
        }
        /* v3.11: el título de cada apartado ya va arriba; las explicaciones largas, plegadas */
        .titulo-vista { display:none !important; }
        details.ayuda > summary { cursor:pointer; font-size:12.5px; color:var(--text-3); list-style:none; display:inline-flex; gap:6px; align-items:center; }
        details.ayuda > summary::before { content:"ⓘ"; color:var(--gold); }
        details.ayuda[open] > summary { color:var(--text-2); margin-bottom:4px; }
        @media (max-width: 920px) {
          .tab-label { display:none; }
          .brand-text { display:none; }
          /* En móvil el botón de nube queda visible pero compacto (solo icono) */
          .sync-label { display:none; }
          .sync-btn { padding: 8px 10px !important; }
        }
        @media (max-width: 760px) {
          .cal-grid { grid-template-columns: repeat(2,1fr) !important; }
          .stat-grid { grid-template-columns: repeat(2,1fr) !important; }
          .unassigned-hint { display:none !important; }
          .modal-hint { display:none !important; }
          .hint-desktop { display:none; }
          .hint-touch { display:inline; }
          .app-main { padding: 16px 14px 80px !important; }
          /* En móvil: menú lateral (cajón) en vez de la barra lateral fija */
          .side-nav { display:none !important; }
          .menu-btn { display:flex !important; }
          .titulo-pc { display:none !important; }
          .cab-movil { display:flex !important; }
          .cal-month-grid > div { min-height: 62px !important; padding: 4px !important; }
          .tasks-grid { grid-template-columns: 1fr !important; }
          /* Estadísticas apiladas en móvil */
          .stats-grid { grid-template-columns: 1fr !important; }
          .stats-cards { grid-template-columns: repeat(2,1fr) !important; }
          /* Deshacer/rehacer y formatos viven en el menú lateral en móvil */
          .undo-group { display:none !important; }
          .fmt-btn { display:none !important; }
          /* La lista de vídeos en YouTube se apila para no desbordar */
          .yt-row { flex-direction: column !important; align-items: stretch !important; }
          .yt-row-actions { justify-content: flex-start !important; }
        }
        @media (max-width: 480px) {
          .stat-grid { grid-template-columns: repeat(2,1fr) !important; gap: 8px !important; }
          .cal-grid { grid-template-columns: 1fr !important; }
          .app-main { padding: 14px 11px 24px !important; }   /* (5-12) el hueco de la barra de abajo ya lo deja .app-col */
          /* Modales casi a pantalla completa, respetando el notch */
          .modal-overlay { padding: calc(env(safe-area-inset-top) + 12px) 10px calc(env(safe-area-inset-bottom) + 16px) 10px !important; align-items: flex-start !important; }
          /* El modal de YouTube ocupa casi toda la pantalla y permite scroll cómodo */
          .yt-modal-panel { max-width: 100% !important; padding: 18px !important; }
        }
      `}</style>
    </div>
  );
}
