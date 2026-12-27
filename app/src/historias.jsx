import React from "react";
const { useState, useEffect, useCallback, useRef, useMemo } = React;
import { Icons } from "./base";
import { bajarTerminada, borrarHistoria, borrarTerminadas, capituloSerie, esSerieIdea, pedidosApi, remotoApi, sincronizarTerminadas, terminadasEstado } from "./remoto";
import { BotonDisponible, BotonPararTodo, ColaTrabajo, NuevaPeticion } from "./cola";
import { cloudFecha, cloudLoad, cloudSave, driveConectado, driveConectar, driveDesconectar, driveToken, getSyncCode } from "./datos";
import { cambiarIdeasNube, fechaIdeasNube, leerIdeasNube, sincronizarIdeas } from "./ideas_nube";
import { esAdmin, useRolEquipo } from "./admin";
import { UsoClaude, UsoCuentas, usoDeEquipos } from "./uso_claude";
import { alTimbre } from "./timbre";
import { analizarCompetencia } from "./competencia";
import { AccionesDeVista } from "./base";
import { ImagenDrive, VideoDrive } from "./drive_video";
import { Recopilaciones } from "./recopilaciones";
import { ProgramarShort } from "./redes";
import { AjustesYoutube, ProgramarHistorias, detectarSubidos, subidoYt, urlVideo } from "./programar_historias";
import { lecturaCanalYt } from "./yt_horario";
import { tipoIdeaBase } from "./yt_categorias";
import { EstiloMovil, HojaMovil } from "./historias_movil";

/* ============================ HISTORIAS (v3.21; v3.30 estudio completo) ============================
 * Todo el proceso de RandomHistorias dentro del Studio, con una «carpeta» por historia:
 *   Ideas (Claude propone, tú eliges y se guardan) → Guion → Voces y efectos → Escena 3D → Animatic → Render →
 *   Montaje y entrega → miniatura (sugerida y elegible) → nota final opcional.
 * Guion, voces y escena los hace Claude Code en el portátil; el resto, la cadena de siempre (electron/historias.cjs).
 * Revisión manual de guion, voces y animatic con un interruptor cada una (Ajustes) y nota de cambios.
 * Se ve en todo momento qué se está haciendo: lo que Claude escribe, Roblox Studio, el render plano a plano con su barra.
 */

const PASOS = {
  sincronizar: "Voz", revisar: "Revisor", fotos: "Fotos", mezclar: "Mezcla", subtitulos: "Subtítulos",
  animatic: "Animatic", render: "Render", montar: "Montaje", miniatura: "Miniatura", entregar: "Entrega",
};
const ETAPA_ICONO = { guion: "📝", voces: "🎙️", escribir: "✍️", escena: "🧱", animatic: "🎞️", render: "🎬", montaje: "📦" };
const ETAPA_NOMBRE = { guion: "Guion", voces: "Voces y efectos", escribir: "Escribir escena", escena: "Escena 3D", animatic: "Animatic", render: "Render", montaje: "Montaje y entrega", recopilacion: "Intro y outro de la recopilación" };
// (26-12) los capítulos de «SIN GUION» (electron/serie.cjs): las mismas etapas con otro contenido
const ETAPA_SERIE = { guion: "Guion", voces: "Voces", escribir: "Modelos y planos", escena: "Pruebas en Roblox", render: "Rodaje", animatic: "Vídeo y miniaturas", montaje: "Entrega" };
const nomEt = (h, id) => (h && h.serie ? ETAPA_SERIE : ETAPA_NOMBRE)[id];
const SF = () => window.studioFS;

const tarjeta = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: 16 };
const botonSec = { fontSize: 12.5, fontWeight: 600, color: "var(--text)", border: "1px solid var(--border)", borderRadius: 10, padding: "8px 12px", background: "var(--card-2)" };
const botonOro = { fontSize: 12.5, fontWeight: 700, color: "#000", borderRadius: 10, padding: "8px 14px" };

const CSS = `
.rh-desliza { scrollbar-width: none } .rh-desliza::-webkit-scrollbar { display: none }
@keyframes rh-rayas { from { background-position: 0 0 } to { background-position: 40px 0 } }
@keyframes rh-ida { 0% { left: -35% } 100% { left: 100% } }
@keyframes rh-pulso { 0%,100% { box-shadow: 0 0 0 0 rgba(212,175,55,.55) } 50% { box-shadow: 0 0 0 7px rgba(212,175,55,0) } }
@keyframes rh-entra { from { transform: translateY(6px) } to { transform: none } }
.rh-rayas { background-image: linear-gradient(45deg, rgba(0,0,0,.18) 25%, transparent 25%, transparent 50%, rgba(0,0,0,.18) 50%, rgba(0,0,0,.18) 75%, transparent 75%, transparent);
  background-size: 40px 40px; animation: rh-rayas .9s linear infinite; }
`;

function mmss(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return h ? `${h} h ${m} min` : m ? `${m} min ${String(x).padStart(2, "0")} s` : `${x} s`;
}

/** Barra de progreso: con valor, se llena y lleva rayas en movimiento; sin valor, un tramo que va y viene (cargando). */
function Barra({ valor, alto = 10 }) {
  const fijo = typeof valor === "number";
  return (
    <div style={{ position: "relative", height: alto, borderRadius: 9, background: "var(--track)", overflow: "hidden", border: "1px solid var(--border)" }}>
      {fijo
        ? <div className="grad-gold rh-rayas" style={{ height: "100%", width: `${Math.round(Math.max(0.02, Math.min(1, valor)) * 100)}%`, transition: "width .6s ease" }} />
        : <div className="grad-gold rh-rayas" style={{ position: "absolute", top: 0, bottom: 0, width: "35%", animation: "rh-rayas .9s linear infinite, rh-ida 1.6s ease-in-out infinite" }} />}
    </div>);
}

// ------------------------------------------------------------------ las etapas de una historia
/** (22-12) por dónde va: igual que electron/progreso_historias.cjs › avance (el total sale de las etapas: ponía «/6» y son 7) */
function avanceDe(etapas) {
  const l = etapas || [], i = l.findIndex(e => e.estado !== "hecho");
  return { hechas: l.filter(e => e.estado === "hecho").length, total: l.length || 7, siguiente: i < 0 ? null : l[i].id, falta: i >= 0 && l.slice(i + 1).some(e => e.estado === "hecho") };
}
function Etapas({ etapas, onElegir, sel }) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {etapas.map((e, i) => {
        const col = { hecho: "var(--green)", revisar: "#F59E0B", trabajando: "var(--gold)", pendiente: "var(--text-3)" }[e.estado];
        const txt = { hecho: "hecho", revisar: "te toca revisar", trabajando: "trabajando…", pendiente: e.bloqueada ? "en espera" : "siguiente" }[e.estado];
        return (
          <button key={e.id} onClick={() => onElegir && onElegir(e.id)}
            style={{ flex: "1 1 120px", textAlign: "left", padding: "9px 11px", borderRadius: 12, border: `1px solid ${sel === e.id ? "var(--gold)" : e.estado === "pendiente" ? "var(--border)" : col}`,
              background: e.estado === "trabajando" ? "rgba(212,175,55,.10)" : e.estado === "revisar" ? "rgba(245,158,11,.08)" : e.estado === "hecho" ? "rgba(74,222,128,.05)" : "transparent",
              animation: e.estado === "trabajando" ? "rh-pulso 1.8s infinite" : "none", opacity: e.bloqueada && e.estado === "pendiente" ? 0.55 : 1 }}>
            <div style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700 }}>{i + 1} · {ETAPA_ICONO[e.id]}</div>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text)", marginTop: 2 }}>{e.nombre}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: col, marginTop: 2 }}>{e.estado === "hecho" ? "✓ " : ""}{txt}{e.pideRevision && e.estado === "pendiente" ? " · la revisas tú" : ""}</div>
          </button>);
      })}
    </div>);
}

// ------------------------------------------------------------------ tarea en marcha
/* (v3.50) lo que Claude hace en paralelo sin Roblox Studio (guion, voces, escribir la escena): una línea por historia */
function EnParalelo({ ligeras, ahora, lista, onParar }) {
  if (!ligeras || !ligeras.length) return null;
  return (
    <div style={{ ...tarjeta, padding: "10px 14px" }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-2)", letterSpacing: ".04em", marginBottom: 6 }}>EN PARALELO · {ligeras.length}</div>
      {ligeras.map(t => (
        <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "5px 0", borderTop: "1px solid var(--border)", fontSize: 12.5 }}>
          <span style={{ width: 8, height: 8, borderRadius: 9, background: "var(--gold)", animation: "rh-pulso 1.4s infinite", flex: "none" }} />
          <b style={{ whiteSpace: "nowrap" }}>Historia {t.id.split("_")[0]}</b>
          <span style={{ color: "var(--text-2)", whiteSpace: "nowrap" }}>{ETAPA_NOMBRE[t.etapa] || t.etapa}</span>
          <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: "var(--text-2)" }}
            title={((lista || []).find(h => h.id === t.id) || {}).titulo || ""}>{t.accion || "Pensando…"}</span>
          <span style={{ color: "var(--text-2)", whiteSpace: "nowrap" }}>{mmss(ahora - (t.inicio || ahora))}</span>
          <button onClick={() => onParar(t.id)} style={{ ...botonSec, padding: "3px 10px", color: "var(--red)", borderColor: "rgba(248,113,113,0.35)" }}>Parar</button>
        </div>))}
    </div>);
}

function TareaEnMarcha({ tarea, ahora, onCancelar, titulo }) {
  const [verLog, setVerLog] = useState(false);
  const r = tarea.render;
  const esAgente = tarea.tipo === "agente";
  const fraccionPlanos = r && r.total ? (r.total - r.quedan) / r.total : null;
  const etaMs = r ? r.minutos * 60000 - (ahora - r.en) : null;
  const etapa = tarea.etapa ? ETAPA_NOMBRE[tarea.etapa] : (tarea.paso ? PASOS[tarea.paso.nombre] : "");
  const que = esAgente ? (tarea.accion || "Pensando…")
    : r ? `Renderizando el plano ${r.plano}` : tarea.paso ? `Paso ${tarea.paso.n}/${tarea.paso.de}: ${PASOS[tarea.paso.nombre] || tarea.paso.nombre}` : "Arrancando…";
  return (
    <div style={{ ...tarjeta, borderColor: "var(--border-gold)", background: "linear-gradient(135deg,rgba(212,175,55,0.10),rgba(212,175,55,0.02))", animation: "rh-entra .3s ease both" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <span style={{ width: 10, height: 10, borderRadius: 9, background: "var(--gold)", animation: "rh-pulso 1.4s infinite" }} />
        <div style={{ fontFamily: "'Sora'", fontWeight: 700, fontSize: 15 }}>
          {/^R\d{2}$/.test(tarea.id) ? "Recopilación " + tarea.id.slice(1) : "Historia " + tarea.id.split("_")[0]}{titulo ? " · " + titulo : ""}{etapa ? " · " + etapa : ""}
        </div>
        {esAgente && <span style={{ fontSize: 11, fontWeight: 700, color: "var(--gold)", border: "1px solid var(--border-gold)", borderRadius: 99, padding: "2px 8px" }}>CLAUDE TRABAJANDO</span>}
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: "var(--text-2)" }}>desde hace {mmss(ahora - tarea.inicio)}</span>
        <button onClick={onCancelar} style={{ ...botonSec, color: "var(--red)", borderColor: "rgba(248,113,113,0.35)" }}>Parar</button>
      </div>
      <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: 14, fontWeight: 700, color: "var(--text)" }}>{que}</div>
        <Barra valor={fraccionPlanos != null ? fraccionPlanos : undefined} alto={12} />
        {r && (
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", fontSize: 12.5, color: "var(--text-2)" }}>
            <span>Plano <b style={{ color: "var(--text)" }}>{r.plano}</b>{r.total ? ` · ${r.total - r.quedan} de ${r.total}` : ""}</span>
            <span>Quedan <b style={{ color: "var(--gold)" }}>{etaMs > 60000 ? "~" + Math.ceil(etaMs / 60000) + " min" : etaMs > 0 ? "menos de 1 min" : "casi listo"}</b></span>
          </div>)}
        {esAgente && (tarea.acciones || []).length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 3, maxHeight: 130, overflow: "auto" }}>
            {(tarea.acciones || []).slice(-6).reverse().map((a, i) => (
              <div key={a.t + "" + i} style={{ fontSize: 12, color: i ? "var(--text-3)" : "var(--text-2)" }}>{i ? "✓" : "›"} {a.a}</div>))}
          </div>)}
        <button onClick={() => setVerLog(v => !v)} style={{ alignSelf: "flex-start", fontSize: 11.5, color: "var(--text-3)", fontWeight: 600 }}>
          {verLog ? "Ocultar detalles" : "Ver detalles"}
        </button>
        {verLog && (
          <pre style={{ margin: 0, maxHeight: 240, overflow: "auto", fontSize: 11, lineHeight: 1.45, color: "var(--text-2)", background: "var(--bg-2)",
            border: "1px solid var(--border)", borderRadius: 10, padding: 10, whiteSpace: "pre-wrap" }}>{(tarea.lineas || []).slice(-60).join("\n")}</pre>)}
      </div>
    </div>);
}

// ------------------------------------------------------------------ revisar una etapa
/* (26-12) las miniaturas de un capítulo de «SIN GUION»: se elige una al aprobar el vídeo. En el móvil llegan por Drive (m.id). */
function ElegirDeSerie({ minis, sel, setSel }) {
  return (
    <div style={{ marginTop: 12 }}>
      <b style={{ fontSize: 13.5 }}>Miniatura</b>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
        {minis.map(m => (
          <button key={m.n} onClick={() => setSel(m.n)} aria-pressed={sel === m.n} style={{ borderRadius: 10, overflow: "hidden", border: "2px solid " + (sel === m.n ? "var(--gold)" : "var(--border)"), padding: m.img || m.id ? 0 : "10px 18px", ...(m.id ? { width: "calc((100% - 16px) / 3)", maxWidth: 150 } : {}), fontWeight: 800, color: sel === m.n ? "var(--gold)" : "var(--text-2)", background: "var(--card-2)" }}>
            {m.img ? <img src={m.img} alt={"Miniatura " + m.n} style={{ width: 120, display: "block" }} />
              : m.id ? <><ImagenDrive id={m.id} alt={"Miniatura " + m.n} style={{ width: "100%" }} /><div style={{ padding: "6px 0" }}>{m.n}</div></> : m.n}</button>))}
      </div>
    </div>);
}
function Revision({ id, etapa, mat, onAprobar, onCambios, ocupado, cambiosOcupado }) {
  const [nota, setNota] = useState("");
  const [verGuion, setVerGuion] = useState(false);
  const minis = (mat.serie && etapa === "animatic" && mat.miniaturas) || [];
  const [mini, setMini] = useState(minis.length === 1 ? minis[0].n : "");
  const textos = { guion: "Lee el guion. Si está bien, apruébalo y Claude sigue con las voces.",
    voces: "Escucha la voz con los efectos. Si está bien, apruébalo y Claude monta la escena 3D.",
    animatic: "Mira el animatic (fotos + voz + subtítulos). Si está bien, apruébalo y empieza el render." };
  const inf = mat.informes && mat.informes[etapa === "animatic" ? "escena" : etapa];
  return (
    <div style={{ ...tarjeta, borderColor: "rgba(245,158,11,.55)", background: "linear-gradient(135deg,rgba(245,158,11,0.10),rgba(245,158,11,0.02))", animation: "rh-entra .3s ease both" }}>
      <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 16 }}>Te toca revisar: {mat.serie ? "el capítulo " + Number(mat.serie) : ETAPA_NOMBRE[etapa]}</div>
      <div style={{ fontSize: 12.5, color: "var(--text-2)", margin: "4px 0 12px" }}>{mat.serie ? "Este es el vídeo acabado. Si está bien, elige la miniatura y apruébalo: se guarda con tus Shorts." : textos[etapa]}</div>
      {etapa === "guion" && (
        <div>
          <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 15, marginBottom: 8 }}>{mat.titulo}</div>
          <div style={{ fontSize: 13.5, lineHeight: 1.7, whiteSpace: "pre-wrap", background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 12, padding: 14, maxHeight: 360, overflow: "auto" }}>{mat.narracion}</div>
          {mat.guion && <button onClick={() => setVerGuion(v => !v)} style={{ fontSize: 12, color: "var(--gold)", fontWeight: 700, marginTop: 8 }}>{verGuion ? "Ocultar el guion completo" : "Ver el guion completo (planos, modelos nuevos…)"}</button>}
          {verGuion && <pre style={{ fontSize: 12, lineHeight: 1.55, whiteSpace: "pre-wrap", background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 12, padding: 12, maxHeight: 360, overflow: "auto", marginTop: 8 }}>{mat.guion}</pre>}
        </div>)}
      {etapa === "voces" && (mat.audio ? <audio controls src={mat.audio} style={{ width: "100%" }} /> : <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Aún no hay mezcla.</div>)}
      {etapa === "animatic" && (mat.animatic
        ? <video controls src={mat.animatic} style={{ width: "100%", maxWidth: 340, borderRadius: 12, border: "1px solid var(--border)", display: "block", background: "#000" }} />
        : (mat.driveRevision || {}).animatic ? <VideoDrive link={mat.driveRevision.animatic} />
        : <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Aún no hay {mat.serie ? "vídeo" : "animatic"}.</div>)}
      {minis.length > 0 && <ElegirDeSerie minis={minis} sel={mini} setSel={setMini} />}
      {etapa === "animatic" && id && !mat.serie && <EstiloCifras id={id} />}
      {inf && inf.texto && <details style={{ marginTop: 10 }}><summary style={{ fontSize: 12, color: "var(--text-3)", cursor: "pointer" }}>Lo que dice Claude de su trabajo</summary>
        <div style={{ fontSize: 12.5, color: "var(--text-2)", whiteSpace: "pre-wrap", marginTop: 6, lineHeight: 1.55 }}>{inf.texto}</div></details>}
      <textarea value={nota} onChange={e => setNota(e.target.value)} rows={3} placeholder="Si quieres cambios, escríbelos aquí (qué cambiar y cómo). Si está bien, deja esto vacío y aprueba."
        style={{ width: "100%", marginTop: 12, fontSize: 13, lineHeight: 1.5, padding: 10, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)", resize: "vertical" }} />
      <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
        <button disabled={ocupado || !!nota.trim() || (minis.length > 0 && !mini)} onClick={() => onAprobar(mini)} title={minis.length > 0 && !mini ? "Elige antes la miniatura" : ""} className="grad-gold" style={{ ...botonOro, opacity: (ocupado || nota.trim() || (minis.length > 0 && !mini)) ? 0.5 : 1 }}>✓ Está bien, seguir</button>
        <button disabled={ocupado || cambiosOcupado || !nota.trim()} title={cambiosOcupado ? "Espera a que termine lo que está en marcha" : ""} onClick={() => onCambios(nota.trim())} style={{ ...botonSec, color: "#F59E0B", borderColor: "rgba(245,158,11,.45)", opacity: (ocupado || cambiosOcupado || !nota.trim()) ? 0.5 : 1 }}>Pedir estos cambios</button>
      </div>
    </div>);
}

/* 3-11 PASO 8: si la historia lleva cifras (contadores.py), sus 4 estilos sobre el mismo plano para elegir; si no lleva,
 * no sale nada. La elección la aplica el montaje a todas las cifras (sin volver a rodar). */
function EstiloCifras({ id }) {
  const [h, setH] = useState(null);
  const [puesto, setPuesto] = useState(null);
  useEffect(() => { let vivo = true; if (SF().estudioEstilosCifras) SF().estudioEstilosCifras(id).then(r => vivo && setH(r)).catch(() => {}); return () => { vivo = false; }; }, [id]);
  if (!h || !h.cifras) return null;
  if (!h.ok || !h.imagen) return <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 10 }}>Cifras: {h.error || "no pude preparar la hoja de estilos"}</div>;
  const elegido = puesto || (h.elegido && h.elegido.forma);
  return (
    <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
      <b style={{ fontSize: 13.5 }}>Estilo de las cifras</b>
      <div style={{ fontSize: 12, color: "var(--text-3)" }}>El mismo plano ({h.plano}) con los cuatro estilos. Elige uno: el montaje lo pone en todas las cifras.{!elegido ? " Si no eliges, se queda el de contadores.py." : ""}</div>
      <img src={h.imagen} style={{ width: "100%", borderRadius: 10, border: "1px solid var(--border)" }} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {h.opciones.map(o => (
          <button key={o.letra} onClick={async () => { const r = await SF().estudioEstiloCifrasPoner(id, o); if (r && r.ok) setPuesto(o.forma); }}
            className={elegido === o.forma ? "grad-gold" : ""} style={elegido === o.forma ? botonOro : botonSec}>{o.letra} · {o.nombre}{elegido === o.forma ? " ✓" : ""}</button>))}
      </div>
    </div>);
}

// v3.43.3: el animatic de la historia, siempre a mano (del disco si está aquí; si no, de Drive)
function VerAnimatic({ mat, abierto }) {
  const [ver, setVer] = useState(!!abierto);
  return (
    <div style={{ ...tarjeta, padding: 12 }}>
      <button onClick={() => setVer(v => !v)} style={{ fontSize: 13, fontWeight: 700, color: "var(--gold)" }}>{ver ? "Ocultar el animatic" : "Ver el animatic"}</button>
      {ver && <div style={{ marginTop: 10 }}>{mat.animatic
        ? <video controls src={mat.animatic} style={{ width: "100%", maxWidth: 340, borderRadius: 12, border: "1px solid var(--border)", display: "block", background: "#000" }} />
        : <VideoDrive link={mat.driveRevision.animatic} />}</div>}
    </div>);
}

// ------------------------------------------------------------------ elegir miniatura
function ElegirMiniatura({ det, toast, onHecha }) {
  const [sel, setSel] = useState(null);
  const [t, setT] = useState(0.8);
  const [haciendo, setHaciendo] = useState(false);
  const [vista, setVista] = useState(det.miniatura);
  const conFoto = det.planos.filter(p => p.foto);
  // (17-11, Manu: «no me deja seleccionar la miniatura que yo quiera») el fotograma exacto, parando el Short final
  const [video, setVideo] = useState(null);
  const vid = useRef(null);
  useEffect(() => {
    let vivo = true;
    // (del vídeo final o, si lo montó el otro equipo, del Short entregado)
    if (det.final || det.entregada) SF().historiasFinalVideo(det.id).then(r => vivo && setVideo(r.video)).catch(() => {});
    else setVideo(null);
    return () => { vivo = false; };
  }, [det.id, det.final, det.entregada]);
  const puedeUsar = !!(det.final || video);
  const usarFotograma = async () => {
    if (!vid.current) return;
    setHaciendo(true);
    try {
      const r = await SF().historiasMiniaturaFinal(det.id, vid.current.currentTime);
      setVista(r.miniatura); setSel(null);
      toast(det.entregada ? "Miniatura cambiada y entregada de nuevo" : "Miniatura cambiada");
      onHecha && onHecha();
    } catch (e) { toast("No se pudo: " + String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "")); }
    setHaciendo(false);
  };
  const usar = async () => {
    if (!sel) return;
    setHaciendo(true);
    try {
      const r = await SF().historiasMiniatura(det.id, sel, t);
      setVista(r.miniatura);
      toast(det.entregada ? "Miniatura cambiada y entregada de nuevo" : "Miniatura cambiada");
      onHecha && onHecha();
    } catch (e) { toast("No se pudo: " + (e.message || e)); }
    setHaciendo(false);
  };
  return (
    <div style={{ ...tarjeta }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, flexWrap: "wrap" }}>
        <span style={{ display: "flex", color: "var(--gold)" }}>{Icons.camera}</span>
        <div style={{ fontFamily: "'Sora'", fontWeight: 700, fontSize: 14.5 }}>Miniatura</div>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>la sugerida sale sola al montar; si prefieres otra, elige el plano y el momento</span>
      </div>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ width: 150, flexShrink: 0 }}>
          <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 6 }}>{sel ? "Actual" : "Sugerida / actual"}</div>
          {vista ? <img src={vista} style={{ width: 150, borderRadius: 12, border: "1px solid var(--border-gold)", display: "block" }} />
            : <div style={{ width: 150, height: 266, borderRadius: 12, border: "1px dashed var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11.5, color: "var(--text-3)", textAlign: "center", padding: 8 }}>Sale sola al montar el Short</div>}
        </div>
        {video && <div style={{ display: "flex", flexDirection: "column", gap: 8, flexShrink: 0 }}>
          <div style={{ fontSize: 11, color: "var(--text-3)" }}>Para el Short donde quieras</div>
          <video ref={vid} src={video} controls preload="metadata" style={{ width: 170, aspectRatio: "9/16", background: "#000", borderRadius: 12, border: "1px solid var(--border)" }} />
          <button onClick={usarFotograma} disabled={haciendo} className="grad-gold" style={{ ...botonOro, opacity: haciendo ? 0.6 : 1 }}>{haciendo ? "Guardando…" : "Usar este fotograma"}</button>
        </div>}
        <div style={{ flex: 1, minWidth: 260 }}>
          {video && conFoto.length > 0 && <div style={{ fontSize: 11, color: "var(--text-3)", marginBottom: 6 }}>…o elige un plano y su momento</div>}
          {conFoto.length === 0 && video ? null : conFoto.length === 0
            ? (det.entregada && det.carpetaEntrega
                ? <ElegirMiniaturaShort nombre={String(det.carpetaEntrega).split(/[\\/]/).pop()} toast={toast} />
                : <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Las fotos de los planos aparecen tras la escena 3D.</div>)
            : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(74px,1fr))", gap: 8, maxHeight: 330, overflowY: "auto", paddingRight: 4 }}>
                {conFoto.map(p => (
                  <button key={p.id} onClick={() => setSel(p.id)} title={p.texto}
                    style={{ position: "relative", padding: 0, borderRadius: 10, overflow: "hidden", aspectRatio: "9/16",
                      border: sel === p.id ? "2px solid var(--gold)" : "1px solid var(--border)",
                      boxShadow: sel === p.id ? "0 0 0 3px rgba(212,175,55,0.25)" : "none", transition: "transform .12s",
                      transform: sel === p.id ? "scale(1.03)" : "none" }}>
                    <img src={p.foto} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                    <span style={{ position: "absolute", left: 4, top: 4, fontSize: 10, fontWeight: 700, color: "#fff", background: "rgba(0,0,0,0.55)", borderRadius: 6, padding: "1px 5px" }}>{p.id}</span>
                  </button>))}
              </div>}
          {sel && (
            <div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>«{(det.planos.find(p => p.id === sel) || {}).texto}»</div>
              <label style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12, color: "var(--text-2)" }}>
                Momento del plano
                <input type="range" min="0.1" max="0.9" step="0.05" value={t} onChange={e => setT(+e.target.value)} style={{ flex: 1, accentColor: "#D4AF37" }} />
                <b style={{ color: "var(--text)", width: 36, textAlign: "right" }}>{Math.round(t * 100)}%</b>
              </label>
              <button onClick={usar} disabled={haciendo || !puedeUsar} className="grad-gold" style={{ ...botonOro, alignSelf: "flex-start", opacity: (haciendo || !puedeUsar) ? 0.6 : 1 }}>
                {haciendo ? "Haciendo la miniatura…" : puedeUsar ? `Usar ${sel} como miniatura` : "Hace falta el vídeo final"}
              </button>
            </div>)}
        </div>
      </div>
    </div>);
}

/* (5-11, Manu) elegir la miniatura en el Short ENTREGADO: vale para cualquier historia que esté en este equipo, aunque la
 * hiciera el ordenador (sin fotos de sus planos aquí). Paras el vídeo en el fotograma que quieras y se usa ese. */
function ElegirMiniaturaShort({ nombre, toast, plegado, onHecha }) {
  const [abierto, setAbierto] = useState(!plegado);
  const [d, setD] = useState(null);
  const [haciendo, setHaciendo] = useState(false);
  const vid = useRef(null);
  useEffect(() => {
    if (!abierto || !nombre || !SF() || !SF().historiasEntregaVideo) return;   // (4.49.0) en el móvil no hay vídeo local
    let vivo = true;
    SF().historiasEntregaVideo(nombre).then(r => vivo && setD(r)).catch(() => vivo && setD({ video: null }));
    return () => { vivo = false; };
  }, [abierto, nombre]);
  const avisar = (m) => (toast ? toast(m) : alert(m));
  const usar = async () => {
    if (!vid.current) return;
    setHaciendo(true);
    try {
      const r = await SF().historiasMiniaturaEntrega(nombre, vid.current.currentTime);
      setD(x => ({ ...x, miniatura: r.miniatura }));
      avisar("Miniatura cambiada: " + nombre + " - miniatura.png");
      onHecha && onHecha();
    } catch (e) { avisar("No se pudo: " + String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "")); }
    setHaciendo(false);
  };
  if (!abierto) return <button onClick={() => setAbierto(true)} style={{ ...botonSec, alignSelf: "flex-start" }}>{Icons.camera} Elegir la miniatura en el Short</button>;
  return (
    <div style={{ ...tarjeta, padding: 12 }}>
      <div style={{ fontSize: 12, color: "var(--text-3)", marginBottom: 10 }}>Para el Short en el fotograma que quieras y pulsa «Usar este fotograma» (sale con su subtítulo, como las de Gelo).</div>
      {!d ? <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Buscando el Short…</div>
        : !d.video ? <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>El Short todavía no está en este equipo: se baja solo de Drive al terminarse.</div>
        : <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
            <video ref={vid} src={d.video} controls preload="metadata" style={{ width: 200, aspectRatio: "9/16", background: "#000", borderRadius: 12, border: "1px solid var(--border)" }} />
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <div style={{ fontSize: 11, color: "var(--text-3)" }}>Actual</div>
              {d.miniatura ? <img src={d.miniatura} style={{ width: 120, borderRadius: 10, border: "1px solid var(--border-gold)" }} /> : <div style={{ fontSize: 12, color: "var(--text-3)" }}>(sin miniatura)</div>}
              <button onClick={usar} disabled={haciendo} className="grad-gold" style={{ ...botonOro, opacity: haciendo ? 0.6 : 1 }}>{haciendo ? "Guardando…" : "Usar este fotograma"}</button>
            </div>
          </div>}
    </div>);
}

// ------------------------------------------------------------------ terminadas (20-11): la MISMA lista en todos los equipos
/* (20-11-2026, Manu: «que se sincronicen las historias terminadas en todos los equipos… era una lista interminable…
 * que las que estén en una recopilación ya hecha tengan una marca para borrarlas sin miedo») su propia pestaña: la lista
 * compartida del perfil (remoto.js, sincronizarTerminadas), en cuadrícula con su miniatura, agrupada por recopilación, con
 * buscador y filtros. Abrir una: verla, elegir su miniatura y programarla; si el vídeo no está en este equipo, se baja de
 * Drive. Borrar la quita de TODOS los equipos (la copia de Drive se queda). */
const recopLista = (r) => !!r && (r.estado === "montada" || r.estado === "publicada");
const fechaCorta = (x) => { const t = Date.parse(x || ""); return t ? new Date(t).toLocaleDateString("es-ES", { day: "numeric", month: "short" }) : ""; };
const sinAcentos = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
function MarcaRecop({ r, grande }) {
  const lista = recopLista(r);
  const txt = !r ? "SIN RECOPILACIÓN" : lista ? (grande ? "EN LA RECOPILACIÓN " + r.nn + " (" + (r.estado === "publicada" ? "PUBLICADA" : "YA MONTADA") + ") · SE PUEDE BORRAR" : "RECOP. " + r.nn + " · SE PUEDE BORRAR")
    : (grande ? "EN LA RECOPILACIÓN " + r.nn + " · TODAVÍA SIN MONTAR" : "RECOP. " + r.nn + " · SIN MONTAR");
  const c = !r ? ["var(--text-3)", "var(--card-2)", "var(--border)"] : lista ? ["#4ADE80", "rgba(74,222,128,.14)", "rgba(74,222,128,.5)"] : ["#F59E0B", "rgba(245,158,11,.14)", "rgba(245,158,11,.5)"];
  return <span style={{ display: "inline-block", fontSize: grande ? 11 : 9.5, fontWeight: 800, letterSpacing: ".03em", color: c[0], background: c[1], border: "1px solid " + c[2], borderRadius: 999, padding: grande ? "4px 10px" : "2px 7px", lineHeight: 1.35 }}>{txt}</span>;
}
/* (4-12, Manu: «que se vea cuáles están ya subidos») subido al canal: con su fecha; programado: la hora a la que sale */
function MarcaYt({ yt, grande }) {
  if (!subidoYt(yt)) return null;
  const t = Date.parse(yt.cuando || "") || 0, prog = yt.estado === "programado" && t > Date.now();
  const txt = (prog ? "PROGRAMADO" : "SUBIDO") + (t ? " · " + fechaCorta(yt.cuando).toUpperCase() + (prog ? " " + new Date(t).toTimeString().slice(0, 5) : "") : "");
  const c = prog ? ["var(--green)", "rgba(74,222,128,.12)", "rgba(74,222,128,.45)"] : ["#60a5fa", "rgba(96,165,250,.14)", "rgba(96,165,250,.5)"];
  return <span style={{ display: "inline-block", alignSelf: "flex-start", fontSize: grande ? 11 : 9.5, fontWeight: 800, letterSpacing: ".03em", color: c[0], background: c[1], border: "1px solid " + c[2], borderRadius: 999, padding: grande ? "4px 10px" : "2px 7px", lineHeight: 1.35 }}>{txt}</span>;
}
function TerminadasVista({ toast, abrirHistoria, alCambiar }) {
  const [est, setEst] = useState(() => terminadasEstado());
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState("todas");
  const [filtroYt, setFiltroYt] = useState("todas");
  const [orden, setOrden] = useState("nuevas");
  const [elegir, setElegir] = useState(false);
  const [sel, setSel] = useState(() => new Set());
  const [abierta, setAbierta] = useState(null);
  const [ocupado, setOcupado] = useState("");
  const estrecho = useEstrecho();
  useEffect(() => {
    const f = () => setEst(terminadasEstado());
    window.addEventListener("rs-terminadas", f);
    sincronizarTerminadas(true).then(f).catch(() => {});
    detectarSubidos(true).then(n => n && f()).catch(() => {});
    return () => window.removeEventListener("rs-terminadas", f);
  }, []);
  // la lista del servidor, con lo que hay de cada una en este equipo (sin servidor, solo lo de aquí)
  const usarServidor = !est.sinServidor && est.filas.length > 0;
  const loc = new Map(est.locales.map(l => [l.nombre, l]));
  const items = (usarServidor ? est.filas : est.locales).map(f => {
    const l = loc.get(f.nombre) || {};
    const hid = f.historia_id || l.historia_id || "";
    return { nombre: f.nombre, fecha: f.fecha || l.fecha, mini: f.mini || l.mini, recop: usarServidor ? f.recop || null : l.recop || null, numero: hid.split("_")[0],
      equipo: (est.equipos || {})[f.equipo] || "", enDrive: !!((f.drive || l.drive || {}).archivos || []).length, local: !!l.local, propia: l.historia_id || null,
      archivos: (f.drive || l.drive || {}).archivos || [], yt: (usarServidor && f.yt) || null };
  });
  const cuenta = { todas: items.length, sin: items.filter(i => !i.recop).length, sinMontar: items.filter(i => i.recop && !recopLista(i.recop)).length, borrables: items.filter(i => recopLista(i.recop)).length };
  const cuentaYt = { todas: items.length, subidos: items.filter(i => subidoYt(i.yt)).length, sinSubir: items.filter(i => !subidoYt(i.yt)).length };
  const pasa = (i) => (filtro === "todas" || (filtro === "sin" && !i.recop) || (filtro === "sinMontar" && i.recop && !recopLista(i.recop)) || (filtro === "borrables" && recopLista(i.recop)))
    && (filtroYt === "todas" || (filtroYt === "subidos") === subidoYt(i.yt))
    && (!q.trim() || sinAcentos(i.nombre).includes(sinAcentos(q.trim())) || i.numero === q.trim());
  const vista = items.filter(pasa).sort((a, b) => (orden === "nuevas" ? -1 : 1) * ((Date.parse(a.fecha || "") || 0) - (Date.parse(b.fecha || "") || 0)));
  // por grupos: primero las que no están en ninguna recopilación, luego cada recopilación (la más nueva antes)
  const grupos = [];
  const sinR = vista.filter(i => !i.recop);
  if (sinR.length) grupos.push({ clave: "sin", titulo: "Sin recopilación", items: sinR });
  for (const nn of [...new Set(vista.filter(i => i.recop).map(i => i.recop.nn))].sort().reverse()) {
    const its = vista.filter(i => i.recop && i.recop.nn === nn), r = its[0].recop;
    grupos.push({ clave: nn, titulo: "Recopilación " + nn + " · " + (recopLista(r) ? (r.estado === "publicada" ? "publicada" : "ya montada") + ": se pueden borrar sin perder nada" : "todavía sin montar"), lista: recopLista(r), items: its });
  }
  const borrar = async (nombres) => {
    if (!nombres.length) return;
    const noListas = nombres.filter(n => !recopLista((items.find(i => i.nombre === n) || {}).recop)).length;
    if (!confirm("¿Borrar " + (nombres.length === 1 ? "«" + nombres[0] + "»" : nombres.length + " terminadas") + "?\n\n"
      + "Se quitan de Terminadas en TODOS los equipos y se borran su Short y su carpeta de trabajo en todos (los que estén apagados, al encenderse). La copia de Drive se queda."
      + (noListas ? "\n\nOjo: " + (noListas === 1 ? "una no está" : noListas + " no están") + " en ninguna recopilación montada." : ""))) return;
    setOcupado("Borrando…");
    try { const r = await borrarTerminadas(nombres); toast(r.ok ? "Borradas en todos los equipos: " + r.borradas : "❌ " + r.error); }
    catch (e) { toast("❌ No se pudo: " + (e.message || e)); }
    setOcupado(""); setSel(new Set()); setElegir(false); setAbierta(null); setEst(terminadasEstado()); alCambiar && alCambiar();
  };
  const actual = abierta && items.find(i => i.nombre === abierta);
  const chip = (k, t) => <button key={k} onClick={() => setFiltro(k)} className={filtro === k ? "on" : ""}>{t} · {cuenta[k]}</button>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ ...tarjeta, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 18 }}>Terminadas · {items.length}</div>
          <div style={{ fontSize: 12, color: "var(--text-3)", flex: 1, minWidth: estrecho ? 0 : 220 }}>{estrecho ? "" : "La misma lista en todos los equipos. Si el vídeo no está en este equipo, se baja de Drive al abrirlo."}</div>
          <button onClick={() => { setOcupado("Mirando…"); sincronizarTerminadas(true).finally(() => { setOcupado(""); setEst(terminadasEstado()); }); }} style={{ ...botonSec, padding: "6px 10px" }}>Actualizar</button>
        </div>
        {/* (22-12) en el móvil, buscar primero y los filtros en desplegables: antes ocupaban media pantalla y se cortaban */}
        {estrecho && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
          <input type="search" enterKeyHint="search" value={q} onChange={e => setQ(e.target.value)} placeholder="Título o número…"
            style={{ gridColumn: "1 / -1", minWidth: 0, padding: "8px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)" }} />
          <select aria-label="Recopilación" value={filtro} onChange={e => setFiltro(e.target.value)} style={{ ...botonSec, minWidth: 0 }}>
            {[["todas", "Todas"], ["sin", "Sin recopilación"], ["sinMontar", "Recopilación sin montar"], ["borrables", "Se pueden borrar"]].map(([k, t]) => <option key={k} value={k}>{t} · {cuenta[k]}</option>)}</select>
          {usarServidor && <select aria-label="YouTube" value={filtroYt} onChange={e => setFiltroYt(e.target.value)} style={{ ...botonSec, minWidth: 0 }}>
            <option value="todas">YouTube: todas</option><option value="subidos">Subidos · {cuentaYt.subidos}</option>
            <option value="sinSubir">Sin subir{(lecturaCanalYt() || {}).completo === false ? " (sin comprobar)" : ""} · {cuentaYt.sinSubir}</option></select>}
          <select aria-label="Orden" value={orden} onChange={e => setOrden(e.target.value)} style={{ ...botonSec, minWidth: 0 }}>
            <option value="nuevas">Más nuevas</option><option value="antiguas">Más antiguas</option></select>
          {!elegir && <button onClick={() => setElegir(true)} style={botonSec}>Elegir para borrar</button>}
        </div>}
        {!estrecho && <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <div className="rs-seg rh-desliza" style={{ maxWidth: "100%" }}>{chip("todas", "Todas")}{chip("sin", "Sin recopilación")}{chip("sinMontar", "Recopilación sin montar")}{chip("borrables", "Se pueden borrar")}</div>
          {usarServidor && <div className="rs-seg">{[["todas", "YouTube: todas"], ["subidos", "Subidos"], ["sinSubir", (lecturaCanalYt() || {}).completo === false ? "Sin subir (sin comprobar)" : "Sin subir"]].map(([k, t]) =>
            <button key={k} onClick={() => setFiltroYt(k)} className={filtroYt === k ? "on" : ""}>{t}{k !== "todas" ? " · " + cuentaYt[k] : ""}</button>)}</div>}
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por título o número…"
            style={{ flex: 1, minWidth: 180, fontSize: 13, padding: "8px 10px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)" }} />
          <select value={orden} onChange={e => setOrden(e.target.value)} style={{ ...botonSec, padding: "7px 8px" }}>
            <option value="nuevas">Más nuevas primero</option><option value="antiguas">Más antiguas primero</option></select>
        </div>}
        <div className={elegir ? "rh-barra-elegir" : ""} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          {!elegir ? !estrecho && <button onClick={() => setElegir(true)} style={{ ...botonSec, padding: "6px 10px" }}>{Icons.trash} Elegir para borrar</button> : <>
            <button onClick={() => setSel(new Set(items.filter(i => recopLista(i.recop)).map(i => i.nombre)))} style={{ ...botonSec, padding: "6px 10px", color: "var(--green)" }}>Elegir las que se pueden borrar ({cuenta.borrables})</button>
            <button onClick={() => setSel(sel.size ? new Set() : new Set(vista.map(i => i.nombre)))} style={{ ...botonSec, padding: "6px 10px" }}>{sel.size ? "Ninguna" : "Todas las de la vista"}</button>
            <button disabled={!sel.size || !!ocupado} onClick={() => borrar([...sel])} style={{ ...botonSec, padding: "6px 10px", color: "var(--red)", opacity: sel.size ? 1 : .5 }}>Borrar {sel.size || ""}</button>
            <button onClick={() => { setElegir(false); setSel(new Set()); }} style={{ ...botonSec, padding: "6px 10px" }}>Cancelar</button>
          </>}
          {ocupado && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{ocupado}</span>}
          {est.error && <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>(sin conexión con la lista compartida: {String(est.error).slice(0, 80)})</span>}
          {est.sinServidor && <span style={{ fontSize: 11.5, color: "#F59E0B" }}>El servidor aún no tiene la lista compartida: se ven solo las de este equipo.</span>}
          {est.bajando && <span style={{ fontSize: 11.5, color: "var(--gold)", fontWeight: 700 }}>Bajando de Drive {est.bajando.hechas + 1}/{est.bajando.total}: «{est.bajando.nombre}»</span>}
        </div>
      </div>
      {!vista.length && <div style={{ ...tarjeta, fontSize: 13, color: "var(--text-3)" }}>{items.length ? "Ninguna con ese filtro." : "Todavía no hay terminadas."}</div>}
      {grupos.map(g => (
        <div key={g.clave} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".06em", color: g.lista ? "#4ADE80" : g.clave === "sin" ? "var(--text-3)" : "#F59E0B" }}>{g.titulo.toUpperCase()} · {g.items.length}</div>
            {elegir && <button onClick={() => setSel(s => { const n = new Set(s); const todas = g.items.every(i => n.has(i.nombre)); g.items.forEach(i => todas ? n.delete(i.nombre) : n.add(i.nombre)); return n; })} style={{ ...botonSec, padding: "3px 8px", fontSize: 11 }}>
              {g.items.every(i => sel.has(i.nombre)) ? "Quitar el grupo" : "Elegir el grupo"}</button>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(132px, 1fr))", gap: 10 }}>
            {g.items.map(i => {
              const on = sel.has(i.nombre);
              return (
                <button key={i.nombre} onClick={() => elegir ? setSel(s => { const n = new Set(s); n.has(i.nombre) ? n.delete(i.nombre) : n.add(i.nombre); return n; }) : setAbierta(i.nombre)}
                  title={i.nombre} style={{ display: "flex", flexDirection: "column", gap: 6, textAlign: "left", padding: 6, borderRadius: 12, position: "relative",
                    border: "1px solid " + (on ? "var(--red)" : recopLista(i.recop) ? "rgba(74,222,128,.45)" : "var(--border)"), background: on ? "rgba(239,68,68,.08)" : "var(--card)" }}>
                  <div style={{ width: "100%", aspectRatio: "9/16", borderRadius: 8, overflow: "hidden", background: "var(--card-2)", position: "relative" }}>
                    {i.mini && <img src={i.mini} loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
                    {i.numero && <span style={{ position: "absolute", top: 5, left: 5, fontSize: 10, fontWeight: 800, color: "#fff", background: "rgba(0,0,0,.6)", borderRadius: 6, padding: "1px 5px" }}>{i.numero}</span>}
                    {elegir && <span style={{ position: "absolute", top: 5, right: 5, width: 18, height: 18, borderRadius: 5, border: "2px solid " + (on ? "var(--red)" : "#fff"), background: on ? "var(--red)" : "rgba(0,0,0,.35)" }} />}
                  </div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", minHeight: 30 }}>{i.nombre}</div>
                  <div style={{ fontSize: 10, color: "var(--text-3)" }}>{[i.equipo, fechaCorta(i.fecha)].filter(Boolean).join(" · ")}{!i.local && i.enDrive ? " · en Drive" : ""}</div>
                  {i.recop && <MarcaRecop r={i.recop} />}
                  <MarcaYt yt={i.yt} />
                </button>);
            })}
          </div>
        </div>))}
      {actual && <>
        <div onClick={() => setAbierta(null)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.5)", zIndex: 1000 }} />
        <div style={{ position: "fixed", top: 0, right: 0, bottom: 0, width: "min(560px, 100vw)", background: "var(--bg-2)", borderLeft: "1px solid var(--border)", zIndex: 1001, overflowY: "auto", padding: "calc(20px + env(safe-area-inset-top, 0px)) 20px calc(20px + env(safe-area-inset-bottom, 0px))", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", letterSpacing: ".06em" }}>{[actual.numero && "HISTORIA " + actual.numero, actual.equipo && "LA HIZO " + actual.equipo.toUpperCase(), fechaCorta(actual.fecha)].filter(Boolean).join(" · ")}</div>
              <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 19, margin: "4px 0 8px", lineHeight: 1.25 }}>{actual.nombre}</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                <MarcaRecop r={actual.recop} grande /><MarcaYt yt={actual.yt} grande />
              </div>
            </div>
            <button onClick={() => setAbierta(null)} style={{ ...botonSec, padding: "6px 10px" }}>Cerrar</button>
          </div>
          <div style={{ fontSize: 12, color: "var(--text-2)" }}>{est.web ? (actual.enDrive ? "Está en tu Drive." : "Todavía no está en Drive: solo en el equipo que la hizo (el portátil se la pide sola).")
            : actual.local ? "El vídeo está en este equipo." : actual.enDrive ? "El vídeo no está en este equipo: está en Drive." : "El vídeo solo está en el equipo que la hizo (no se subió a Drive)."}</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {subidoYt(actual.yt) && <a href={urlVideo(actual.yt.videoId)} target="_blank" rel="noopener" style={{ ...botonSec, textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 6 }}>{Icons.youtube} Ver en YouTube</a>}
            {actual.local && !subidoYt(actual.yt) && <BotonProgramar nombre={actual.nombre} toast={toast} />}
            {/* (1-12) en el móvil no hay disco: se abre en Drive */}
            {est.web && actual.enDrive && (actual.archivos || []).filter(a => /\.(mp4|png)$/i.test(a.nombre) && !/_sin_interfaz/i.test(a.nombre)).map(a =>
              <a key={a.id} href={"https://drive.google.com/file/d/" + a.id + "/view"} target="_blank" rel="noopener" className={/\.mp4$/i.test(a.nombre) ? "grad-gold" : ""}
                style={{ ...(/\.mp4$/i.test(a.nombre) ? botonOro : botonSec), textDecoration: "none" }}>{/\.mp4$/i.test(a.nombre) ? "Ver el Short en Drive" : "Miniatura"}</a>)}
            {!est.web && !actual.local && actual.enDrive && <button disabled={!!ocupado} onClick={async () => {
              setOcupado("Bajando el vídeo de Drive…");
              try { const r = await bajarTerminada(actual.nombre); toast(r && r.ok ? "Ya está en este equipo" : "❌ " + ((r && r.error) || "No se pudo bajar")); }
              catch (e) { toast("❌ " + (e.message || e)); }
              setOcupado(""); setEst(terminadasEstado());
            }} className="grad-gold" style={botonOro}>{Icons.download} Bajar el vídeo a este equipo</button>}
            {actual.propia && <button onClick={() => abrirHistoria(actual.propia)} style={botonSec}>Ver la historia</button>}
            {actual.propia && actual.local && <button onClick={() => SF().historiasAbrir(actual.propia, "entrega")} style={botonSec}>Abrir la carpeta del Short</button>}
            <button disabled={!!ocupado} onClick={() => borrar([actual.nombre])} style={{ ...botonSec, color: "var(--red)" }}>{Icons.trash} Borrar</button>
          </div>
          {ocupado && <div style={{ fontSize: 12, color: "var(--text-3)" }}>{ocupado}</div>}
          {actual.local && <ElegirMiniaturaShort key={actual.nombre} nombre={actual.nombre} toast={toast} onHecha={() => sincronizarTerminadas(true).then(() => setEst(terminadasEstado()))} />}
        </div>
      </>}
    </div>);
}

/* (10-11, Manu: «programar los Shorts de las historias desde el Studio») el mismo cuadro del calendario de redes, con
 * el día y la red elegidos aquí; la miniatura sale sola (la de la carpeta del Short) */
function BotonProgramar({ nombre, toast }) {
  const [ruta, setRuta] = useState(null);
  const abrir = async () => {
    try {
      const r = await SF().historiasEntregaVideo(nombre);
      if (!r || !r.ruta) return toast("El Short todavía no está en este equipo");
      setRuta(r.ruta);
    } catch (e) { toast("No se pudo: " + (e.message || e)); }
  };
  return <>
    <button onClick={abrir} className="grad-gold" style={botonOro}>📅 Programar</button>
    {ruta && <ProgramarShort ruta={ruta} nombre={nombre} toast={toast} onCerrar={() => setRuta(null)} />}
  </>;
}
const nombreEntrega = (det) => det && det.carpetaEntrega ? String(det.carpetaEntrega).split(/[\\/]/).pop() : "";

// ------------------------------------------------------------------ Short terminado + nota
function Terminado({ det, mat, toast, onGuardada }) {
  const [nota, setNota] = useState(mat.nota_final ? mat.nota_final.texto : "");
  const guardar = async () => {
    await SF().estudioNotaFinal(det.id, nota);
    toast(nota.trim() ? "Nota guardada: Claude la tendrá en cuenta en las próximas" : "Sin nota: perfecto");
    onGuardada && onGuardada();
  };
  return (
    <div style={{ ...tarjeta, borderColor: "rgba(74,222,128,.4)" }}>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "flex-start" }}>
        {mat.video && <video controls src={mat.video} style={{ width: 260, borderRadius: 12, border: "1px solid var(--border)", background: "#000", display: "block" }} />}
        <div style={{ flex: 1, minWidth: 240 }}>
          <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 16, color: "var(--green)" }}>✓ Short listo</div>
          <div style={{ fontSize: 12.5, color: "var(--text-2)", margin: "4px 0 12px", lineHeight: 1.55 }}>
            Míralo entero. Si ves algún fallo, apúntalo aquí para mejorarlo en las próximas historias. Si no escribes nada, es que está perfecto.</div>
          <textarea value={nota} onChange={e => setNota(e.target.value)} rows={4} placeholder="(opcional) Qué fallo has visto…"
            style={{ width: "100%", fontSize: 13, lineHeight: 1.5, padding: 10, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)", resize: "vertical" }} />
          <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
            <button onClick={guardar} className="grad-gold" style={botonOro}>{nota.trim() ? "Guardar la nota" : "Está perfecto"}</button>
            {det.entregada && nombreEntrega(det) && <BotonProgramar nombre={nombreEntrega(det)} toast={toast} />}
            {det.entregada && det.entregaAqui !== false && <button onClick={() => SF().historiasAbrir(det.id, "entrega")} style={botonSec}>Abrir la carpeta del Short</button>}
          </div>
          {mat.nota_final && <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 8 }}>Nota guardada el {new Date(mat.nota_final.fecha).toLocaleDateString("es-ES")}</div>}
        </div>
      </div>
    </div>);
}

// ------------------------------------------------------------------ ideas
/* (19-11, Manu: «las de anime quiero que me las marques mucho mejor») el tipo de cada idea, bien a la vista: 2 de anime,
 * 2 de miedo y 1 aleatoria por tanda. Las ideas de antes no tienen tipo: si hablan de un anime, se marcan como anime. */
const TIPOS_IDEA = {
  anime: { txt: "ANIME", color: "#F472B6", fondo: "rgba(244,114,182,.14)" },
  miedo: { txt: "MIEDO", color: "#A78BFA", fondo: "rgba(167,139,250,.14)" },
  aleatoria: { txt: "LIBRE", color: "#38BDF8", fondo: "rgba(56,189,248,.12)" },
};
const tipoIdea = tipoIdeaBase;   // (5-12) en yt_categorias.js: el calendario reparte los Shorts con el mismo tipo
function TipoIdea({ i, grande }) {
  const k = tipoIdea(i), t = TIPOS_IDEA[k];
  if (!t) return null;
  return <span style={{ alignSelf: "flex-start", fontSize: grande ? 12 : 10.5, fontWeight: 800, letterSpacing: ".06em", color: t.color, background: t.fondo,
    border: "1px solid " + t.color, borderRadius: 99, padding: grande ? "3px 10px" : "2px 8px", whiteSpace: "nowrap" }}>{t.txt}{k === "anime" && i.anime ? " · " + i.anime : ""}</span>;
}
/* (22-12) lo nuevo de cada idea: el gancho literal, por qué se quedan, el giro, el final, con qué viral se compara y lo más
 * flojo. Las ideas de antes no lo llevan: no se pinta nada. */
function FichaIdea({ i }) {
  const c = i.comparable && typeof i.comparable === "object" ? i.comparable : null, url = c && /^https?:\/\//.test(c.url || "") ? c.url : null;
  const f = (t, x) => x ? <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.55 }}><b style={{ color: "var(--text)" }}>{t}: </b>{x}</div> : null;
  if (!i.giro && !i.se_quedan && !c) return null;
  return <>
    {i.gancho && f("Los 2 primeros segundos", (/[«"]/.test(i.gancho) ? i.gancho : "«" + i.gancho + "»") + (i.primer_plano ? " · " + i.primer_plano : ""))}
    {f("Por qué se quedan", i.se_quedan)}{f("Giro", i.giro)}{f("Final", i.final)}
    {c && c.cifras && f("Se compara con", <>{url ? <a href={url} target="_blank" rel="noreferrer" style={{ color: "var(--gold)" }}>{c.titulo || "el vídeo"}</a> : c.titulo || ""}{(c.titulo || url ? " · " : "") + c.cifras}{c.mecanismo ? " · " + c.mecanismo : ""}</>)}
    {f("Lo más flojo", i.flojo)}
    {(i.formato || i.duracion || i.puntos) && <div style={{ fontSize: 12, color: "var(--text-3)" }}>{[i.formato, i.duracion, i.puntos ? "nota de Claude: " + i.puntos + " de 10" : ""].filter(Boolean).join(" · ")}</div>}
  </>;
}
// el nombre del anime sin la explicación entre paréntesis: «Tokyo Ghoul (máscara con cremallera…)» → «Tokyo Ghoul»
const animeCorto = (i) => String(i.anime || "").replace(/\s*\(.*$/, "").trim() || "Anime";
const bordeTipo = (i) => { const t = TIPOS_IDEA[tipoIdea(i)]; return t ? t.color : null; };

/* (1-12) pantalla estrecha (el móvil): las categorías pasan de barra lateral a fila de chips, los filtros a dos columnas y
 * los botones de cada idea bajan a su propia línea */
function useEstrecho(px = 760) {
  const q = "(max-width: " + px + "px)";
  const [e, setE] = useState(() => !!(window.matchMedia && window.matchMedia(q).matches));
  useEffect(() => {
    if (!window.matchMedia) return;
    const m = window.matchMedia(q), h = () => setE(m.matches);
    h(); m.addEventListener("change", h);
    return () => m.removeEventListener("change", h);
  }, [q]);
  return e;
}

/* (30-11, Manu/Maggi) La lista «Virales»: lo viral sano de todas las plataformas que analiza Maggi lunes y jueves
 * (tools/estudio/mandar_viral.py). Cada uno se despliega (qué es, por qué está de moda, plataforma, fuente, fecha);
 * «Crear idea» pide a Claude una idea completa sobre él (sale en Ideas y sigue el proceso normal); «Descartar» lo aparta. */
function ListaVirales({ virales, ideas, cola, carpeta, enviando, onMontar, onCrear, onPoner, estrecho }) {
  const [abiertos, setAbiertos] = useState({});
  const [ver, setVer] = useState("nuevo");
  const lista = (virales || []).filter(v => ver === "todos" ? true : (v.estado || "nuevo") === ver);
  const btn = (prim) => ({ fontSize: 12, fontWeight: 700, borderRadius: 8, padding: "6px 10px", border: "1px solid " + (prim ? "var(--gold)" : "var(--border)"), color: prim ? "var(--gold)" : "var(--text-2)" });
  /* (4-12, él: «pone con idea, pero no me deja hacer el vídeo… tengo 10 ideas de los virales y no puedo montar») cada viral
   * enseña SU idea (la que tiene su viralId) con Montar, como las de anime; si la idea no llegó, se puede volver a crear */
  const ideaDe = (v) => {
    const suyas = (ideas || []).filter(i => i.viralId === v.id || (!i.viralId && i.viral && i.viral === v.titulo));
    const rango = (i) => carpeta(i) === "hechas" ? 3 : carpeta(i) === "marcha" ? 2 : i.estado === "descartada" ? 0 : 1;
    return suyas.sort((a, b) => rango(b) - rango(a))[0] || null;
  };
  const pensandoDe = (v) => [...((cola && cola.pensando) || []), ...((cola && cola.esperan) || [])].some(x => String(x.titulo || "").includes(String(v.titulo).slice(0, 40)));
  const botones = (v) => {
    const i = v.estado === "usado" ? ideaDe(v) : null, c = i ? carpeta(i) : "";
    if (v.estado === "usado" && i && c) return <span style={{ fontSize: 11.5, fontWeight: 700, color: c === "hechas" ? "var(--green)" : "var(--gold)" }}>{c === "hechas" ? "Vídeo terminado" : "Haciéndose"}</span>;
    if (v.estado === "usado" && i && i.estado !== "descartada") return <button disabled={!!(enviando || {})[i.id]} onClick={(e) => { e.stopPropagation(); onMontar(i); }} className="grad-gold"
      style={{ ...botonOro, padding: "6px 12px", fontSize: 12, opacity: (enviando || {})[i.id] ? .6 : 1, flex: estrecho ? 1 : "none", justifyContent: "center" }} title={"Montar el vídeo de la idea «" + i.titulo + "»"}>{(enviando || {})[i.id] ? "Añadiendo…" : "Montar"}</button>;
    if (v.estado === "usado" && pensandoDe(v)) return <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--gold)" }}>Pensando la idea…</span>;
    return <>
    {v.estado === "usado" && <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{i ? "Idea descartada" : "La idea no llegó"}</span>}
    {v.estado === "descartado" ? null : <button onClick={(e) => { e.stopPropagation(); onCrear(v); }} style={{ ...btn(true), flex: estrecho ? 1 : "none" }} title="Claude crea una idea completa sobre este viral (sale en Ideas). Si ya está pensando otras, se pone en la cola">{Icons.sparkles} {v.estado === "usado" ? "Crear otra vez" : "Crear idea"}</button>}
    {v.estado === "descartado"
      ? <button onClick={(e) => { e.stopPropagation(); onPoner(v, "nuevo"); }} style={btn(false)}>Recuperar</button>
      : v.estado !== "usado" && <button onClick={(e) => { e.stopPropagation(); onPoner(v, "descartado"); }} style={btn(false)}>Descartar</button>}
  </>;
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: estrecho ? "nowrap" : "wrap", overflowX: estrecho ? "auto" : "visible", scrollbarWidth: "none", fontSize: 12, color: "var(--text-3)", paddingBottom: estrecho ? 2 : 0 }}>
        {[["nuevo", "Por mirar"], ["usado", "Con idea"], ["descartado", "Descartados"], ["todos", "Todos"]].map(([k, t]) =>
          <button key={k} onClick={() => setVer(k)} style={{ ...btn(ver === k), padding: "5px 10px", whiteSpace: "nowrap", flexShrink: 0 }}>{t} ({(virales || []).filter(v => k === "todos" || (v.estado || "nuevo") === k).length})</button>)}
        {!estrecho && <><span style={{ flex: 1 }} /><span>Los manda Maggi (lunes y jueves) con <code>tools/estudio/mandar_viral.py</code></span></>}
      </div>
      {!lista.length && <div style={{ fontSize: 13, color: "var(--text-3)" }}>{ver === "nuevo" ? "No hay virales por mirar." : "Nada por aquí."}</div>}
      <div style={{ ...tarjeta, padding: 0, overflow: "hidden" }}>
        {lista.map((v, n) => {
          const ab = !!abiertos[v.id];
          return (
            <div key={v.id} style={{ borderTop: n ? "1px solid var(--border)" : "none", borderLeft: "3px solid #fb923c", opacity: v.estado === "descartado" ? .6 : 1, background: ab ? "rgba(255,255,255,.025)" : "transparent" }}>
              <div role="button" aria-expanded={ab} onClick={() => setAbiertos(x => ({ ...x, [v.id]: !x[v.id] }))}
                style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", cursor: "pointer", flexWrap: "wrap" }}>
                <span style={{ color: "var(--text-3)", fontSize: 11, width: 10, transform: ab ? "rotate(90deg)" : "none", transition: "transform .15s" }}>▶</span>
                <span style={{ fontSize: 11, fontWeight: 800, color: "#fb923c", flex: "none" }}>{v.plataforma || "Viral"}</span>
                <b style={{ fontSize: 13.5, flex: "1 1 200px", minWidth: 0, ...(estrecho ? {} : { overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }) }}>{v.titulo}</b>
                {!estrecho && <span style={{ fontSize: 11.5, color: "var(--text-3)", flex: "none" }}>{v.fecha || ""}</span>}
                <div onClick={e => e.stopPropagation()} style={{ display: "flex", gap: 6, alignItems: "center", flexShrink: 0, ...(estrecho ? { flexBasis: "100%", paddingLeft: 18 } : {}) }}>{botones(v)}</div>
              </div>
              {ab && <div style={{ padding: estrecho ? "0 14px 12px 30px" : "0 14px 12px 32px", fontSize: 13, color: "var(--text-2)", lineHeight: 1.55, display: "flex", flexDirection: "column", gap: 6, animation: "rh-entra .2s ease both" }}>
                {(() => { const i = v.estado === "usado" ? ideaDe(v) : null; return i && <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "8px 10px", background: "var(--card-2)" }}>
                  <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".06em", color: "var(--gold)" }}>LA IDEA</div>
                  <div style={{ fontFamily: "'Sora'", fontWeight: 800, color: "var(--text)" }}>{i.titulo}</div>
                  {i.regla && <div style={{ color: "var(--gold)", fontWeight: 600, fontSize: 12.5 }}>{i.regla}</div>}
                  {i.resumen && <div style={{ fontSize: 12.5 }}>{i.resumen}</div>}
                </div>; })()}
                {v.resumen && <div><b style={{ color: "var(--text)" }}>Qué es: </b>{v.resumen}</div>}
                {v.por_que && <div><b style={{ color: "var(--text)" }}>Por qué está de moda: </b>{v.por_que}</div>}
                <div style={{ fontSize: 12, color: "var(--text-3)" }}>{[v.plataforma, v.fecha, v.de ? "lo mandó " + v.de : ""].filter(Boolean).join(" · ")}
                  {v.fuente && <> · <a href={/^https?:/.test(v.fuente) ? v.fuente : undefined} target="_blank" rel="noreferrer" style={{ color: "var(--gold)" }}>{/^https?:/.test(v.fuente) ? "fuente" : v.fuente}</a></>}</div>
              </div>}
            </div>);
        })}
      </div>
    </div>);
}

/* (4-12, Manu: «que se pueda mandar ideas y se pongan en cola… y que se vayan haciendo») lo que Claude está pensando y lo
 * que espera detrás, con una × para quitar lo que aún no ha empezado. cola = { pensando: [{ id, titulo, detalle }],
 * esperan: [{ id, titulo }], espera (hasta cuándo para el límite de Claude), onQuitar(id) } */
function ColaIdeas({ cola }) {
  const pensando = cola.pensando || [], esperan = cola.esperan || [];
  const hora = (ms) => new Date(ms).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  return (
    <div style={{ flexBasis: "100%", display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
      {cola.espera > 0 && <div style={{ fontSize: 12.5, fontWeight: 700, color: "#F59E0B" }}>Límite de Claude: la cola sigue sola a las {hora(cola.espera)}</div>}
      {pensando.map(x => <div key={x.id} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Claude está pensando: <b style={{ color: "var(--gold)" }}>{x.titulo}</b>{x.detalle ? <span style={{ color: "var(--text-3)" }}> · {x.detalle}</span> : null}</div>
        <Barra />
      </div>)}
      {esperan.length > 0 && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", fontSize: 12, color: "var(--text-3)" }}>
        <span style={{ fontWeight: 700 }}>En cola ({esperan.length}):</span>
        {esperan.map((x, n) => <span key={x.id} style={{ display: "inline-flex", alignItems: "center", gap: 6, border: "1px solid var(--border)", borderRadius: 99, padding: "3px 4px 3px 10px", color: "var(--text-2)", background: "var(--card-2)", maxWidth: "100%" }}>
          <span style={{ color: "var(--text-3)", fontWeight: 700 }}>{n + 1}</span>
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.titulo}</span>
          {cola.onQuitar && <button onClick={() => cola.onQuitar(x.id)} title="Quitar de la cola" aria-label={"Quitar «" + x.titulo + "» de la cola"}
            style={{ width: 20, height: 20, borderRadius: 99, color: "var(--text-3)", fontSize: 14, lineHeight: 1, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>×</button>}
        </span>)}
      </div>}
    </div>);
}

/* (4-12, Manu: «las ideas que ya estén hechas y que los vídeos estén hechos deben irse a una carpeta Hechas… si no se
 * acumulan y es difícil navegar») qué Shorts están terminados (la lista compartida de Terminadas), para separar las ideas */
function useTerminadasIdeas() {
  const [est, setEst] = useState(() => terminadasEstado());
  useEffect(() => {
    const f = () => setEst(terminadasEstado());
    window.addEventListener("rs-terminadas", f);
    Promise.resolve(sincronizarTerminadas()).catch(() => {}).finally(f);
    return () => window.removeEventListener("rs-terminadas", f);
  }, []);
  return useMemo(() => {
    const ids = new Set(), titulos = new Set();
    for (const f of [...(est.filas || []), ...(est.locales || [])]) {
      if (f.historia_id) { ids.add(f.historia_id); const sl = f.historia_id.slice(3); if (sl && sl !== "historia") ids.add("~" + sl); }
      const t = norm(String(f.nombre || "").replace(/^\d+\s*[-_.]\s*/, "")); if (t) titulos.add(t);
    }
    return { ids, titulos };
  }, [est]);
}

/* (29-11, Fase 5; 1-12 también en el móvil) LA PANTALLA DE IDEAS, igual en el PC y en el móvil: categorías (y dentro de
 * Anime, un apartado por anime), estado, orden, la lista desplegable y los botones de pedir 2 ideas por tipo. Los datos y
 * las acciones los pone quien la usa: el PC con su disco (Ideas) y el móvil con la nube y la cola (IdeasRemotas). */
/** (26-12) dentro de un capítulo propuesto: su guion entero y «Rehacer» con lo que Manu quiere cambiar. */
function CapituloIdea({ i, onRehacer }) {
  const [ver, setVer] = useState(false);
  const [nota, setNota] = useState("");
  const [enviando, setEnviando] = useState(false);
  const enviar = async () => { setEnviando(true); if (await onRehacer(i, nota.trim())) setNota(""); setEnviando(false); };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 4 }}>
      {i.guion && <button onClick={() => setVer(v => !v)} aria-expanded={ver} style={{ ...botonSec, alignSelf: "flex-start" }}>{ver ? "Ocultar el guion" : "Leer el guion"}</button>}
      {ver && <div style={{ fontSize: 13, lineHeight: 1.65, whiteSpace: "pre-wrap", background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 12, padding: 14, maxHeight: 460, overflow: "auto" }}>{String(i.guion).replace(/\*\*/g, "").replace(/^#+ */gm, "")}</div>}
      {i.rehecha && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Rehecho con tu comentario: «{String(i.rehecha.nota).slice(0, 200)}»</div>}
      {i.estado !== "usada" && i.estado !== "en_cola" && <>
        <textarea value={nota} onChange={e => setNota(e.target.value)} rows={2} placeholder="¿No te convence? Escribe qué cambiarías y pulsa Rehacer"
          style={{ width: "100%", fontSize: 13, lineHeight: 1.5, padding: 10, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)", resize: "vertical" }} />
        <button disabled={!nota.trim() || enviando} onClick={enviar} style={{ ...botonSec, alignSelf: "flex-start", color: "#F59E0B", opacity: !nota.trim() || enviando ? .5 : 1 }}>{enviando ? "Enviando…" : "Rehacer"}</button></>}
    </div>);
}
const rehacerSerie = async (toast, i, nota) => { try { toast(avisoSerie(await capituloSerie(i.id, "rehacer", nota), "rehacer", i)); return true; } catch (e) { toast("❌ " + e.message); return false; } };
const avisoSerie = (como, accion, i) => como === "apagado" ? "El Portátil está apagado: empezará cuando se encienda" : accion === "rehacer" ? "Claude está rehaciendo «" + i.titulo + "»" : "Empieza el capítulo «" + i.titulo + "»";

function IdeasUI({ ideas, virales, cola, pista, setPista, onGenerar, onCrear, onPoner, onCrearViral, onPonerViral, enviando, info, extra, onRehacer }) {
  const estrecho = useEstrecho();
  const [filtro, setFiltro] = useState("todas");
  const [tipoF, setTipoF] = useState(() => { try { return localStorage.getItem("rds_ideas_vista") || "*"; } catch (e) { return "*"; } });
  const [animeF, setAnimeF] = useState("");
  const [orden, setOrden] = useState("nuevas");
  const [abiertas, setAbiertas] = useState({});
  useEffect(() => { try { localStorage.setItem("rds_ideas_vista", tipoF); } catch (e) {} }, [tipoF]);
  const lista = ideas || [];
  // (4-12) las que ya tienen historia van a «En marcha» y, con el vídeo terminado, a «Hechas»; fuera de las categorías.
  // La copia «p123» que hacían los pedidos de la cola y la idea de verdad «En la cola» se juntan por el título.
  const term = useTerminadasIdeas();
  const historiaPorTitulo = {};
  for (const i of lista) if (i.historia && i.titulo) historiaPorTitulo[norm(i.titulo)] = i.historia;
  const historiaDe = (i) => i.historia || historiaPorTitulo[norm(i.titulo)] || "";
  const carpeta = (i) => {
    if (i.estado !== "usada" && i.estado !== "en_cola") return "";
    const h = historiaDe(i);
    const hecha = (h && (term.ids.has(h) || term.ids.has("~" + h.slice(3)))) || term.titulos.has(norm(i.titulo));
    return hecha ? "hechas" : "marcha";
  };
  const deCarpeta = (k) => {
    const vistas = new Map();
    for (const i of lista) {
      if (carpeta(i) !== k) continue;
      const t = norm(i.titulo), y = vistas.get(t);
      if (!y || (!y.historia && i.historia)) vistas.set(t, i);
    }
    return [...vistas.values()];
  };
  const enMarcha = deCarpeta("marcha"), hechas = deCarpeta("hechas");
  const deEstado = (i) => filtro === "todas" ? !["descartada", "usada", "en_cola"].includes(i.estado) : i.estado === filtro;
  // (30-11, él: «hay dos Attack on Titan y dos Dragon Ball»): Claude pone el anime con una explicación distinta entre
  // paréntesis en cada idea; se agrupan por el nombre sin paréntesis y sin mirar mayúsculas (se enseña el primero que sale)
  const canon = {};
  for (const i of lista) { const c = String(i.anime || "").replace(/\s*\(.*$/, "").trim(); if (c && !canon[c.toLowerCase()]) canon[c.toLowerCase()] = c; }
  const nombreAnime = (i) => canon[String(i.anime || "").replace(/\s*\(.*$/, "").trim().toLowerCase()] || "Otros animes";
  const cuenta = (f) => lista.filter(i => deEstado(i) && f(i)).length;
  const animes = [...new Set(lista.filter(i => tipoIdea(i) === "anime").map(nombreAnime))]
    .filter(a => a === animeF || cuenta(i => tipoIdea(i) === "anime" && nombreAnime(i) === a) > 0)   // (los que no tienen ninguna por mirar, fuera)
    .sort((a, b) => a === "Otros animes" ? 1 : b === "Otros animes" ? -1 : a.localeCompare(b, "es"));
  const enCarpeta = tipoF === "marcha" || tipoF === "hechas";
  const vis = enCarpeta ? (tipoF === "marcha" ? enMarcha : hechas).slice().sort((a, b) => (Number(b.cambio) || Date.parse(b.fecha) || 0) - (Number(a.cambio) || Date.parse(a.fecha) || 0))
    : lista.filter(i => deEstado(i) && (tipoF === "*" || (tipoF === "" ? !tipoIdea(i) : tipoIdea(i) === tipoF)) && (tipoF !== "anime" || !animeF || nombreAnime(i) === animeF))
    .slice().sort((a, b) => orden === "viejas" ? String(a.fecha).localeCompare(String(b.fecha)) : orden === "guardadas" ? (b.estado === "guardada") - (a.estado === "guardada") || String(b.fecha).localeCompare(String(a.fecha)) : String(b.fecha).localeCompare(String(a.fecha)));
  // las categorías: en el PC, barra lateral; en el móvil, una fila de chips que se desliza
  const cats = [
    ["*", "Todas", cuenta(() => true), null],      // (22-12) la primera: ahora son pocas ideas y todas distintas
    ["anime", "Anime", cuenta(i => tipoIdea(i) === "anime"), TIPOS_IDEA.anime.color],
    ...Object.entries(TIPOS_IDEA).filter(([k]) => k !== "anime").map(([k, t]) => [k, t.txt.charAt(0) + t.txt.slice(1).toLowerCase(), cuenta(i => tipoIdea(i) === k), t.color]),
    ...(lista.some(i => !tipoIdea(i)) ? [["", "Sin categoría", cuenta(i => !tipoIdea(i)), null]] : []),
    ["virales", "Virales", (virales || []).filter(v => (v.estado || "nuevo") === "nuevo").length, "#fb923c"],
    ["marcha", "En marcha", enMarcha.length, "var(--gold)"],
    ["hechas", "Hechas", hechas.length, "var(--green)"],
  ];
  const apartado = (k, txt, n, color, sub) => (
    <button key={k + (sub || "")} onClick={() => { setTipoF(k); setAnimeF(sub || ""); }}
      style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, width: "100%", textAlign: "left", borderRadius: 9,
        padding: sub !== undefined ? "6px 10px 6px 22px" : "9px 10px", fontSize: sub !== undefined ? 12.5 : 13.5, fontWeight: sub !== undefined ? 600 : 800,
        background: tipoF === k && (sub === undefined ? !animeF || k !== "anime" : animeF === sub) ? (sub !== undefined || k !== "anime" || !animeF ? "rgba(212,175,55,.12)" : "transparent") : "transparent",
        color: sub !== undefined ? "var(--text-2)" : (color || "var(--text)") }}>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{txt}</span><span style={{ color: "var(--text-3)", fontWeight: 600 }}>{n}</span>
    </button>);
  const selIdeas = { background: "var(--card-2)", border: "1px solid var(--border)", borderRadius: 9, padding: "8px 10px", color: "var(--text)", fontSize: 12.5, fontWeight: 600, minWidth: 0 };
  const tituloVista = tipoF === "virales" ? "Virales" : tipoF === "marcha" ? "En marcha" : tipoF === "hechas" ? "Hechas" : tipoF === "*" ? "Todas" : tipoF === "" ? "Sin categoría" : tipoF === "anime" && animeF ? animeF : (TIPOS_IDEA[tipoF] || { txt: "" }).txt.charAt(0) + (TIPOS_IDEA[tipoF] || { txt: "" }).txt.slice(1).toLowerCase();
  const filtros = tipoF !== "virales" && !enCarpeta && <>
    <select value={filtro} onChange={e => setFiltro(e.target.value)} aria-label="Estado de las ideas" style={selIdeas}>
      <option value="todas">Estado: por mirar</option>
      <option value="guardada">Estado: guardadas</option>
      <option value="descartada">Estado: descartadas</option>
    </select>
    <select value={orden} onChange={e => setOrden(e.target.value)} aria-label="Orden" style={selIdeas}>
      <option value="nuevas">Orden: más nuevas</option>
      <option value="viejas">Orden: más antiguas</option>
      <option value="guardadas">Orden: guardadas primero</option>
    </select></>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: estrecho ? 12 : 14 }}>
      <div style={{ ...tarjeta, display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", ...(estrecho ? { padding: 12 } : {}) }}>
        <input value={pista} onChange={e => setPista(e.target.value)} placeholder={estrecho ? "(opcional) Una pista: tema, un anime…" : "(opcional) Una pista: tema, fiesta, un anime, algo que quieras probar…"}
          style={{ flex: "1 1 280px", minWidth: 0, fontSize: 13, padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)" }} />
        <div style={{ display: estrecho ? "grid" : "flex", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, ...(estrecho ? { flexBasis: "100%" } : {}) }}>
          {[["", "2 nuevas"], ["anime", "2 de anime"], ["miedo", "2 de miedo"]].map(([t, txt]) =>
            <button key={t} onClick={() => onGenerar(t)} className="grad-gold" style={{ ...botonOro, ...(estrecho ? { padding: "10px 6px", fontSize: 12.5, justifyContent: "center" } : {}) }} title={"Pide a Claude 2 ideas " + (t ? "de " + t : "de cualquier clase") + ". Si ya está pensando otras, se pone en la cola"}>{txt}</button>)}
        </div>
        {extra}
        {cola && ((cola.pensando || []).length > 0 || (cola.esperan || []).length > 0 || cola.espera > 0) && <ColaIdeas cola={cola} />}
        {info && <div style={{ flexBasis: "100%", fontSize: 11.5, color: "var(--text-3)", lineHeight: 1.5 }}>{info}</div>}
      </div>
      <div style={{ display: "flex", gap: 14, alignItems: "flex-start", flexDirection: estrecho ? "column" : "row" }}>
        {estrecho ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, width: "100%", minWidth: 0 }}>
            <div className="rh-desliza" style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2, margin: "0 -2px" }}>
              {cats.map(([k, txt, n, color]) => {
                const on = tipoF === k;
                return <button key={k || "sin"} onClick={() => { setTipoF(k); setAnimeF(""); }}
                  style={{ flexShrink: 0, whiteSpace: "nowrap", fontSize: 12.5, fontWeight: 700, padding: "7px 12px", borderRadius: 99,
                    border: "1px solid " + (on ? (color || "var(--gold)") : "var(--border)"), background: on ? "rgba(212,175,55,.12)" : "var(--card)", color: on ? (color || "var(--gold)") : "var(--text-2)" }}>
                  {txt} <span style={{ color: "var(--text-3)", fontWeight: 600 }}>{n}</span></button>;
              })}
            </div>
            {tipoF === "anime" && animes.length > 0 && (
              <select value={animeF} onChange={e => setAnimeF(e.target.value)} aria-label="Anime" style={{ ...selIdeas, width: "100%" }}>
                <option value="">Todos los animes ({cuenta(i => tipoIdea(i) === "anime")})</option>
                {animes.map(a => <option key={a} value={a}>{a} ({cuenta(i => tipoIdea(i) === "anime" && nombreAnime(i) === a)})</option>)}
              </select>)}
          </div>
        ) : (
          <nav style={{ flex: "0 0 220px", display: "flex", flexDirection: "column", gap: 1, ...tarjeta, padding: 8 }}>
            <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: ".08em", color: "var(--text-3)", padding: "4px 10px 6px" }}>CATEGORÍAS</div>
            {apartado("*", "Todas", cuenta(() => true), null)}
            {apartado("anime", "Anime", cuenta(i => tipoIdea(i) === "anime"), TIPOS_IDEA.anime.color)}
            {tipoF === "anime" && animes.map(a => apartado("anime", a, cuenta(i => tipoIdea(i) === "anime" && nombreAnime(i) === a), null, a))}
            {cats.filter(([k]) => !["*", "anime", "virales", "marcha", "hechas"].includes(k)).map(([k, txt, n, color]) => apartado(k, txt, n, color))}
            <div style={{ height: 1, background: "var(--border)", margin: "6px 4px" }} />
            {apartado("virales", "Virales", (virales || []).filter(v => (v.estado || "nuevo") === "nuevo").length, "#fb923c")}
            <div style={{ height: 1, background: "var(--border)", margin: "6px 4px" }} />
            {apartado("marcha", "En marcha", enMarcha.length, "var(--gold)")}
            {apartado("hechas", "Hechas", hechas.length, "var(--green)")}
          </nav>)}
        <div style={{ flex: "1 1 480px", minWidth: 0, width: estrecho ? "100%" : undefined, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <b style={{ fontFamily: "'Sora'", fontSize: 17 }}>{tituloVista}</b>
            {tipoF !== "virales" && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{vis.length} {vis.length === 1 ? "idea" : "ideas"}</span>}
            {!estrecho && <><span style={{ flex: 1 }} />{filtros}</>}
          </div>
          {estrecho && filtros && <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>{filtros}</div>}
          {!ideas && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Cargando…</div>}
          {tipoF === "virales" && <ListaVirales virales={virales} ideas={lista} cola={cola} carpeta={carpeta} enviando={enviando} onMontar={onCrear} onCrear={onCrearViral} onPoner={onPonerViral} estrecho={estrecho} />}
          {ideas && !vis.length && tipoF !== "virales" && <div style={{ fontSize: 13, color: "var(--text-3)" }}>{tipoF === "hechas" ? "Aquí llegan las ideas cuando su vídeo está terminado." : tipoF === "marcha" ? "Ninguna idea se está haciendo ahora." : "Nada por aquí todavía."}</div>}
          {/* (30-11, él: «las ideas en una lista, que se puedan desplegar para leer la trama; si no, solo el anime y el título,
              y los tres botones») — cerrada: categoría/anime + título + Montar · Guardar · Descartar; al pulsarla se despliega la trama */}
          {tipoF !== "virales" && vis.length > 0 && <div style={{ ...tarjeta, padding: 0, overflow: "hidden" }}>
            {vis.map((i, n) => {
              const abierta = !!abiertas[i.id], color = bordeTipo(i) || "var(--border)";
              const etiqueta = tipoIdea(i) === "anime" ? animeCorto(i) : (TIPOS_IDEA[tipoIdea(i)] || { txt: "" }).txt;
              const bt = { ...botonSec, padding: "7px 10px", fontSize: 12 };
              return (
                <div key={i.id} style={{ borderTop: n ? "1px solid var(--border)" : "none", borderLeft: "3px solid " + color, background: abierta ? "rgba(255,255,255,.025)" : "transparent" }}>
                  <div onClick={() => setAbiertas(x => ({ ...x, [i.id]: !x[i.id] }))} role="button" aria-expanded={abierta}
                    style={{ display: "flex", alignItems: "center", gap: estrecho ? 8 : 10, padding: estrecho ? "11px 12px" : "10px 12px", cursor: "pointer", flexWrap: "wrap" }}>
                    <span style={{ color: "var(--text-3)", fontSize: 11, width: 10, transform: abierta ? "rotate(90deg)" : "none", transition: "transform .15s" }}>▶</span>
                    {etiqueta && <span style={{ fontSize: 11, fontWeight: 800, color: TIPOS_IDEA[tipoIdea(i)]?.color, maxWidth: estrecho ? 130 : 160, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flexShrink: 0 }}>{etiqueta}</span>}
                    {(i.viralId || i.viral) && <span title={i.viral ? "Del viral «" + i.viral + "»" : "De un viral"} style={{ fontSize: 10, fontWeight: 800, letterSpacing: ".06em", color: "#fb923c", border: "1px solid rgba(251,146,60,.6)", borderRadius: 99, padding: "1px 7px", flexShrink: 0 }}>VIRAL</span>}
                    {i.estado === "guardada" && <span title="Guardada" style={{ color: "var(--gold)", display: "inline-flex" }}>★</span>}
                    <span style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 13.5, flex: estrecho ? "1 1 100%" : "1 1 140px", minWidth: 0, lineHeight: 1.3, ...(estrecho ? { paddingLeft: 18 } : {}) }}>{i.titulo}</span>
                    {i.temporada && <span style={{ fontSize: 10.5, fontWeight: 700, color: "#F59E0B", border: "1px solid rgba(245,158,11,.5)", borderRadius: 99, padding: "2px 8px", whiteSpace: "nowrap" }}>{i.temporada}</span>}
                    {carpeta(i) === "hechas" ? <span style={{ fontSize: 12, color: "var(--green)", fontWeight: 700, flexShrink: 0, ...(estrecho ? { paddingLeft: 18 } : {}) }}>{historiaDe(i) ? "Historia " + historiaDe(i).split("_")[0] + " · " : ""}Vídeo terminado</span>
                    : carpeta(i) === "marcha" && historiaDe(i) ? <span style={{ fontSize: 12, color: "var(--gold)", fontWeight: 700, flexShrink: 0, ...(estrecho ? { paddingLeft: 18 } : {}) }}>Historia {historiaDe(i).split("_")[0]} · haciéndose</span>
                    : i.estado !== "usada" ? (
                      <div onClick={e => e.stopPropagation()} style={{ display: "flex", gap: 6, flexShrink: 0, ...(estrecho ? { flexBasis: "100%", paddingLeft: 18 } : {}) }}>
                        {i.estado === "en_cola" ? <span style={{ fontSize: 12, fontWeight: 700, color: "var(--gold)", padding: "6px 4px", flex: estrecho ? 1 : "none" }}>En la cola</span>
                          : <button disabled={!!enviando[i.id]} onClick={() => onCrear(i)} className="grad-gold" style={{ ...botonOro, padding: "7px 12px", fontSize: 12, opacity: enviando[i.id] ? .6 : 1, flex: estrecho ? 1 : "none", justifyContent: "center" }}>{enviando[i.id] ? "Añadiendo…" : "Montar"}</button>}
                        <button onClick={() => onPoner(i, i.estado === "guardada" ? "nueva" : "guardada")} style={bt} title={i.estado === "guardada" ? "Quitar de guardadas" : "Guardar"}>{i.estado === "guardada" ? "Quitar de guardadas" : "Guardar"}</button>
                        {i.estado !== "descartada" ? <button onClick={() => onPoner(i, "descartada")} style={{ ...bt, color: "var(--text-3)" }}>Descartar</button>
                          : <button onClick={() => onPoner(i, "nueva")} style={bt}>Recuperar</button>}
                      </div>)
                      : i.historia && <span style={{ fontSize: 12, color: "var(--green)", fontWeight: 700 }}>Historia {i.historia.split("_")[0]}</span>}
                  </div>
                  {abierta && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 7, padding: estrecho ? "0 14px 14px 30px" : "0 14px 14px 34px", animation: "rh-entra .2s ease both" }}>
                      {tipoIdea(i) === "anime" && i.anime && <TipoIdea i={i} />}
                      {i.regla && <div style={{ fontSize: 12.5, color: "var(--gold)", fontWeight: 600 }}>{i.regla}</div>}
                      <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.6 }}>{i.resumen}</div>
                      <FichaIdea i={i} />
                      {esSerieIdea(i) && onRehacer && <CapituloIdea i={i} onRehacer={onRehacer} />}
                      {i.visual && <div style={{ fontSize: 12, color: "var(--text-3)" }}><b style={{ color: "var(--text-2)" }}>Se ve: </b>{i.visual}</div>}
                      {i.fundamento && <div style={{ fontSize: 12, color: "var(--text-3)" }}><b style={{ color: "var(--text-2)" }}>Por qué funciona: </b>{i.fundamento}</div>}
                      {i.de && <div style={{ fontSize: 12, color: "#60A5FA", fontWeight: 600 }}>Idea de @{i.de}{i.comentario ? ": «" + String(i.comentario).slice(0, 160) + "»" : ""}</div>}
                      {i.historia && <div style={{ fontSize: 12, color: "var(--green)", fontWeight: 700 }}>Creada: historia {i.historia.split("_")[0]}</div>}
                    </div>)}
                </div>); })}
          </div>}
        </div>
      </div>
    </div>);
}

// ------------------------------------------------------------------ Ideas en el PC (con el disco del estudio)
function Ideas({ toast, onCreada }) {
  const [ideas, setIdeas] = useState(null);
  const [colaEst, setColaEst] = useState(null);     // (4-12) la cola de tandas de ideas de este equipo
  const [pista, setPista] = useState("");
  const [virales, setVirales] = useState([]);       // (30-11) lista «Virales» (la manda Maggi con mandar_viral.py)
  // (29-11) análisis semanal de la competencia (Gelo y Custerk): se rehace solo al abrir Ideas si tiene más de 7 días
  const [comp, setComp] = useState(null);
  const [analizando, setAnalizando] = useState(false);
  const analizar = async (forzar) => {
    setAnalizando(true);
    try { const c = await analizarCompetencia(forzar); setComp(c); if (forzar && c) toast("Análisis de la competencia al día: " + c.canales.map(k => k.nombre + " " + k.videos.length).join(" · ")); }
    catch (e) { if (forzar) toast(e.message); }
    setAnalizando(false);
  };
  useEffect(() => { analizar(false); }, []);
  // (30-11, él: «en el ordenador no se sincroniza») las ideas se juntan con la copia de la nube al abrir Ideas, tras cada
  // cambio y cada 90 s si la nube tiene algo más nuevo. (1-12) Lo hace ideas_nube.js, que además sigue de fondo cada 2 min.
  const sincronizar = useCallback(async (forzar) => {
    const x = await sincronizarIdeas(forzar);
    if (x) { setIdeas(x.ideas); setVirales(x.virales || []); }
  }, []);
  const cargar = useCallback(async (yaSubir) => { const r = await SF().estudioIdeas(); setIdeas(r.ideas); setColaEst({ actual: r.actual || null, cola: r.cola || [], espera: r.espera || 0 });
    if (SF().estudioVirales) { const v = await SF().estudioVirales().catch(() => null); if (v && v.virales) setVirales(v.virales); }
    sincronizar(yaSubir === true); }, [sincronizar]);
  useEffect(() => { const t = setInterval(() => sincronizar(false), 90000); return () => clearInterval(t); }, [sincronizar]);
  useEffect(() => {
    cargar(true);
    const off = SF().onEstudioIdeas(d => {
      if (!d.quitada) toast(d.ok ? `💡 ${d.n} ideas nuevas${d.titulo ? " (" + d.titulo + ")" : ""}` : d.limite ? "Límite de Claude: las ideas siguen solas cuando se restablezca" : "No se pudieron generar: " + d.error);
      cargar(true);
    });
    const offCola = SF().onEstudioIdeasCola ? SF().onEstudioIdeasCola(d => setColaEst(d)) : null;
    // (lo que trae la vuelta de fondo, sin volver a preguntar a la nube)
    const alCambiar = () => { SF().estudioIdeas().then(r => setIdeas(r.ideas)).catch(() => {}); if (SF().estudioVirales) SF().estudioVirales().then(v => v && v.virales && setVirales(v.virales)).catch(() => {}); };
    window.addEventListener("rs-ideas", alCambiar);
    return () => { off && off(); offCola && offCola(); window.removeEventListener("rs-ideas", alCambiar); };
  }, [cargar, toast]);
  // (30-11, Manu: «elegir el tipo… cada pulsación pide SOLO 2 ideas de ese tipo, para gastar menos uso de Claude»)
  // (4-12) cada pulsación entra en la cola: si Claude ya está pensando, se hace después
  const avisoCola = (r) => toast(r.enCola ? "En la cola: «" + r.titulo + "» (" + r.enCola + " por delante)" : "Claude está pensando «" + r.titulo + "»");
  const generar = async (tipo) => {
    const r = await SF().estudioIdeasGenerar(2, pista.trim(), null, { tipo });
    if (!r.ok) return toast(r.error);
    avisoCola(r);
  };
  // (30-11) «Crear idea» de un viral: UNA idea completa sobre él; el viral queda «usado»
  const ideaDeViral = async (v) => {
    const r = await SF().estudioIdeasGenerar(1, "", null, { viral: v });
    if (!r.ok) return toast(r.error);
    const x = await SF().estudioViralPoner(v.id, { estado: "usado" }).catch(() => null);
    if (x && x.virales) setVirales(x.virales);
    toast(r.enCola ? "En la cola: la idea de «" + v.titulo + "» (" + r.enCola + " por delante)" : "Claude está creando la idea de «" + v.titulo + "»: saldrá en su categoría");
    sincronizar(true);
  };
  const ponerViral = async (v, estado) => { const x = await SF().estudioViralPoner(v.id, { estado }); if (x && x.virales) setVirales(x.virales); sincronizar(true); };
  const poner = async (i, estado) => { await SF().estudioIdeaPoner(i.id, { estado }); cargar(true); };
  // v3.33: las historias nuevas van a la cola compartida; la coge el primer equipo disponible (el portátil, si está libre)
  // v3.37.5: un solo envío por idea (el botón se bloquea al momento; el servidor además rechaza las repetidas)
  const [enviando, setEnviando] = useState({});
  const crear = async (i) => {
    if (enviando[i.id]) return;
    setEnviando(x => ({ ...x, [i.id]: true }));
    if (esSerieIdea(i)) {      // (26-12) un capítulo: lo hace el Portátil con el sistema de la serie, sin pasar por la cola
      try { toast(avisoSerie(await capituloSerie(i.id, "montar"), "montar", i)); setTimeout(() => cargar(true), 1500); } catch (e) { toast("❌ " + e.message); }
      return setEnviando(x => { const y = { ...x }; delete y[i.id]; return y; });
    }
    const { id, estado, historia, fecha, ...idea } = i;
    try {
      await pedidosApi("POST", { accion: "crear", tipo: "historia", titulo: i.titulo, args: { idea, ideaId: i.id } });
      await SF().estudioIdeaPoner(i.id, { estado: "en_cola" });
      toast("📋 «" + i.titulo + "» añadida a la cola");
      cargar(true); onCreada && onCreada();
    } catch (e) {
      if (/ya está/.test(e.message)) { await SF().estudioIdeaPoner(i.id, { estado: "en_cola" }).catch(() => {}); cargar(); }
      toast((/ya está/.test(e.message) ? "📋 " : "❌ ") + e.message);
    }
    setEnviando(x => { const y = { ...x }; delete y[i.id]; return y; });
  };
  const usadas = (ideas || []).filter(i => i.estado === "usada" || i.estado === "en_cola").length;
  const info = <>Cada botón pide 2 ideas; Claude piensa más, las puntúa y solo enseña las que llegan a 8 de 10. Nunca repite una idea del registro de usadas ({usadas}) ni las historias que ya existen.
    {" "}Competencia (Gelo y Custerk): {analizando ? "analizando…" : comp ? `${comp.canales.reduce((a, k) => a + k.videos.length, 0)} vídeos, mirados ${(() => { const d = Math.floor((Date.now() - new Date(comp.fecha).getTime()) / 86400000); return d <= 0 ? "hoy" : d === 1 ? "ayer" : "hace " + d + " días"; })()}` : "sin analizar"}
    {" "}<button onClick={() => analizar(true)} disabled={analizando} style={{ fontSize: 11.5, fontWeight: 700, color: "var(--gold)" }}>{analizando ? "…" : "Analizar ahora"}</button></>;
  const quitarDeCola = async (id) => { const r = await SF().estudioIdeasColaQuitar(id).catch(e => ({ ok: false, error: e.message })); if (r && r.ok) setColaEst(r); else toast((r && r.error) || "No se pudo quitar"); };
  const cola = colaEst && { pensando: colaEst.actual ? [colaEst.actual] : [], esperan: colaEst.cola || [], espera: colaEst.espera || 0, onQuitar: quitarDeCola };
  return <IdeasUI ideas={ideas} virales={virales} cola={cola} pista={pista} setPista={setPista} onGenerar={generar} onCrear={crear} onPoner={poner}
    onCrearViral={ideaDeViral} onPonerViral={ponerViral} enviando={enviando} info={info} onRehacer={(i, nota) => rehacerSerie(toast, i, nota)} />;
}

// ------------------------------------------------------------------ Ideas en el móvil (con la nube y la cola)
/* (1-12, él: «en el móvil las ideas se ven horrorosas, como antiguamente en el ordenador: sin filtros ni orden») la misma
 * pantalla que en el PC. Lee la copia de ideas de la nube (y junta las nuevas que publiquen los equipos y aún no estén en
 * ella); lo que se cambia aquí se escribe en esa copia y los PC lo recogen solos. Pedir ideas = un pedido a la cola: lo
 * hace el primer equipo libre. */
function IdeasRemotas({ toast, equipos, pedidosIdeas, pedido }) {
  const [nube, setNube] = useState(null);
  const [error, setError] = useState("");
  const [pista, setPista] = useState("");
  const [enviando, setEnviando] = useState({});
  const nubeRef = useRef(null);
  const cargar = useCallback(async (forzar) => {
    try {
      if (!forzar && nubeRef.current) { const f = await fechaIdeasNube(); if (f && f === nubeRef.current.fecha) return; }
      const n = await leerIdeasNube(); nubeRef.current = n; setNube(n); setError("");
    } catch (e) { setError(e.message || String(e)); }
  }, []);
  useEffect(() => {
    cargar(true);
    const t = setInterval(() => { if (document.visibilityState === "visible") cargar(false); }, 60000);
    return () => clearInterval(t);
  }, [cargar]);
  // las de la nube + las que los equipos ya publican y aún no han llegado a la nube
  const ideas = useMemo(() => {
    if (!nube) return null;
    const porId = new Map(nube.ideas.map(i => [i.id, i]));
    for (const e of equipos || []) for (const i of (e.datos.ideas || [])) if (i && i.id && !porId.has(i.id)) porId.set(i.id, { ...i, fecha: i.fecha || "" });
    return [...porId.values()];
  }, [nube, equipos]);
  const cambiar = async (cambios) => {
    // al momento en pantalla; luego en la nube (con lo último que haya)
    const ap = (l, c) => (l || []).map(x => c && c[x.id] ? { ...x, ...c[x.id] } : x);
    setNube(n => n && { ...n, ideas: ap(n.ideas, cambios.ideas), virales: ap(n.virales, cambios.virales) });
    try {
      // una idea que solo publicaba un equipo (aún no en la nube) entra con su cambio
      const faltan = Object.keys(cambios.ideas || {}).filter(id => !(nubeRef.current && nubeRef.current.ideas.some(i => i.id === id))).map(id => (ideas || []).find(i => i.id === id)).filter(Boolean);
      const x = await cambiarIdeasNube(cambios, faltan.map(({ e, ...i }) => i));
      const f = await fechaIdeasNube().catch(() => 0);
      nubeRef.current = { ideas: x.ideas, virales: x.virales, fecha: f }; setNube(nubeRef.current);
    } catch (e) { toast("❌ No se pudo guardar: " + (e.message || e)); cargar(true); }
  };
  const generar = (tipo) => pedido({ accion: "crear", tipo: "ideas", titulo: "2 ideas " + (tipo ? "de " + tipo : "nuevas"), args: { n: 2, tipo, pista: pista.trim() } },
    "En la cola: 2 ideas " + (tipo ? "de " + tipo : "nuevas") + " (las hace el primer equipo libre)");
  const crear = async (i) => {
    if (enviando[i.id]) return;
    setEnviando(x => ({ ...x, [i.id]: true }));
    if (esSerieIdea(i)) {      // (26-12) un capítulo: lo hace el Portátil con el sistema de la serie, sin pasar por la cola
      try { toast(avisoSerie(await capituloSerie(i.id, "montar"), "montar", i)); setTimeout(() => cargar(true), 1500); } catch (e) { toast("❌ " + e.message); }
      return setEnviando(x => { const y = { ...x }; delete y[i.id]; return y; });
    }
    const { id, estado, historia, fecha, e, cambio, ...idea } = i;
    try { await pedidosApi("POST", { accion: "crear", tipo: "historia", titulo: i.titulo, args: { idea, ideaId: i.id } }); toast("📋 «" + i.titulo + "» añadida a la cola"); await cambiar({ ideas: { [i.id]: { estado: "en_cola" } } }); }
    catch (x) { if (/ya está/.test(x.message)) await cambiar({ ideas: { [i.id]: { estado: "en_cola" } } }); toast((/ya está/.test(x.message) ? "📋 " : "❌ ") + x.message); }
    setEnviando(x => { const y = { ...x }; delete y[i.id]; return y; });
  };
  const crearViral = async (v) => {
    await pedido({ accion: "crear", tipo: "ideas", titulo: "Idea del viral «" + String(v.titulo).slice(0, 80) + "»", args: { n: 1, viral: { id: v.id, titulo: v.titulo, resumen: v.resumen, por_que: v.por_que, plataforma: v.plataforma } } },
      "Claude creará la idea de «" + v.titulo + "»: saldrá en su categoría");
    cambiar({ virales: { [v.id]: { estado: "usado" } } });
  };
  const usadas = (ideas || []).filter(i => i.estado === "usada" || i.estado === "en_cola").length;
  if (error && !nube) return <div style={{ ...tarjeta, fontSize: 13, color: "var(--red)" }}>No se pudieron leer las ideas: {error}</div>;
  // (4-12) los pedidos de ideas de la cola compartida: los que se están pensando y los que esperan (con × para quitarlos)
  const pi = pedidosIdeas || [];
  const cola = { pensando: pi.filter(p => p.estado !== "en_cola").map(p => ({ id: p.id, titulo: p.titulo || "Ideas", detalle: p.equipo_nombre ? "en " + p.equipo_nombre : "" })),
    esperan: pi.filter(p => p.estado === "en_cola").map(p => ({ id: p.id, titulo: p.titulo || "Ideas" })),
    onQuitar: (id) => pedido({ accion: "cancelar", id }, "Quitado de la cola") };
  return <IdeasUI ideas={ideas} virales={nube ? nube.virales : []} cola={cola} pista={pista} setPista={setPista} onGenerar={generar} onCrear={crear}
    onPoner={(i, estado) => cambiar({ ideas: { [i.id]: { estado } } })} onCrearViral={crearViral} onPonerViral={(v, estado) => cambiar({ virales: { [v.id]: { estado } } })} enviando={enviando} onRehacer={(i, nota) => rehacerSerie(toast, i, nota)}
    info={<>Cada botón pide 2 ideas (solo se enseñan las que llegan a 8 de 10); las piensa el primer equipo libre. Nunca repite las usadas ({usadas}).</>}
    extra={<button onClick={() => pedido({ accion: "crear", tipo: "ideas", titulo: "Ideas de los comentarios", args: { n: 5, comentarios: true } }, "En la cola: ideas de los comentarios")}
      style={botonSec}>Ideas de los comentarios</button>} />;
}

// ------------------------------------------------------------------ Claude: estado real y permiso de larga duración
/* (4.11.0) VARIAS CUENTAS DE CLAUDE en este equipo: una fila por cuenta (probar, renombrar, quitar) y el formulario para
 * añadir otra (nombre + permiso de «claude setup-token»). Cuál se gasta se elige en el panel (Historias → Equipos), para
 * todos los equipos a la vez. Los permisos se quedan cifrados aquí: nunca van al servidor. */
function ClaudeEstado({ a, toast, recargar }) {
  const [token, setToken] = useState("");
  const [nombre, setNombre] = useState("");
  const [probando, setProbando] = useState("");
  const cc = a.claudeCuentas || { cuentas: [] };
  const hay = (cc.cuentas || []).length > 0;
  const nuevas = SF().claudeCuentaGuardar;
  const tras = (r, ok) => { toast(r && r.ok ? ok : "❌ " + ((r && r.error) || "No se pudo")); recargar(); };
  const probar = async (c) => {
    setProbando(c === undefined ? "*" : c);
    try { tras(c === undefined ? await SF().claudeComprobar(true) : await SF().claudeCuentaProbar(c), "✅ Claude funciona" + (c ? " con «" + c + "»" : " en este equipo")); }
    catch (e) { toast("❌ " + e.message); }
    setProbando("");
  };
  const guardar = async () => {
    const n = nombre.trim().toLowerCase() || (hay ? "" : "maggi");
    if (!n) return toast("Ponle nombre a la cuenta (p. ej. «claudie»)");
    setProbando("+");
    try {
      const r = nuevas ? await SF().claudeCuentaGuardar(n, token) : await SF().claudeToken(token);
      tras(r, "✅ Cuenta «" + n + "» guardada" + (r && r.error ? " (" + r.error + ")" : " y funciona"));
      if (r && r.ok) { setToken(""); setNombre(""); }
    } catch (e) { toast("❌ " + e.message); }
    setProbando("");
  };
  const quitar = async (c) => {
    if (!confirm("¿Quitar de ESTE equipo el permiso de la cuenta «" + c + "»?\n\nLa cuenta de Claude no se toca: solo deja de usarse aquí. Para volver a ponerla hay que pegar otra vez su permiso.")) return;
    tras(await SF().claudeCuentaGuardar(c, ""), "Quitada «" + c + "» de este equipo");
  };
  const renombrar = async (c) => {
    const y = prompt("Nuevo nombre para la cuenta «" + c + "» (p. ej. maggi, claudie):", c);
    if (!y || y === c) return;
    tras(await SF().claudeCuentaRenombrar(c, y), "La cuenta se llama ahora «" + y.trim().toLowerCase() + "»");
  };
  const color = !a.claudeInstalado ? "var(--red)" : a.claudeOk === false ? "var(--red)" : a.claudeOk ? "var(--green)" : "var(--text-2)";
  const hora = (ms) => new Date(ms).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 6 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 13, fontWeight: 600, color }}>
          {!a.claudeInstalado ? "● No encuentro Claude Code en este equipo" : a.claudeOk === false ? "● Claude Code no puede trabajar: " + a.claudeError : a.claudeOk ? "● Claude Code funciona en este equipo" : "○ Comprobando Claude Code…"}</span>
        <span style={{ flex: 1 }} />
        <button disabled={!!probando} onClick={() => probar()} className="rs-btn sm">{probando === "*" ? "Probando…" : "Probar"}</button>
      </div>
      {nuevas && hay && (
        <div className="rs-card flat" style={{ display: "flex", flexDirection: "column", gap: 6, padding: 10 }}>
          <div style={{ fontSize: 12, color: "var(--text-2)" }}>
            Se gasta de: <b style={{ color: "var(--gold)" }}>{cc.activa || "—"}</b>
            {" · elegida: " + (cc.elegida === "auto" ? "automática (la de más margen)" : "«" + cc.elegida + "»")}
            {cc.activa && cc.motivo && cc.motivo !== "elegida" ? " · " + cc.motivo : ""}
          </div>
          {/* (4.11.1) la cuenta de ESTE equipo (también se cambia desde el panel, en su tarjeta de Equipos) */}
          {SF().claudeElegir && (
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-2)" }}>
              Este equipo gasta de
              <select value={cc.elegida || "auto"} onChange={async ev => { const v = ev.target.value; tras(await SF().claudeElegir(v, Date.now()), "Este equipo: Claude " + (v === "auto" ? "automática" : "de «" + v + "»")); }}
                className="rs-input" style={{ padding: "4px 8px", width: "auto" }}>
                <option value="auto">automática (la de más margen)</option>
                {(cc.cuentas || []).map(c => <option key={c.nombre} value={c.nombre}>{c.nombre}</option>)}
              </select>
            </label>)}
          {(cc.cuentas || []).map(c => (
            <div key={c.nombre} style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <span className="rs-chip" style={{ fontWeight: 700, color: c.nombre === cc.activa ? "var(--gold)" : "var(--text)" }}>{c.nombre}</span>
              {c.limiteHasta > 0 && <span style={{ fontSize: 12, color: "#F59E0B" }}>sin límite hasta las {hora(c.limiteHasta)}</span>}
              {cc.migrada === c.nombre && <span style={{ fontSize: 12, color: "var(--text-3)" }}>(el permiso que ya había; renómbrala si no es de {c.nombre})</span>}
              <span style={{ flex: 1 }} />
              <button disabled={!!probando} onClick={() => probar(c.nombre)} className="rs-btn sm ghost">{probando === c.nombre ? "Probando…" : "Probar"}</button>
              <button onClick={() => renombrar(c.nombre)} className="rs-btn sm ghost">Renombrar</button>
              <button onClick={() => quitar(c.nombre)} className="rs-btn sm ghost">Quitar</button>
            </div>))}
        </div>)}
      {a.claudeInstalado && (!hay || a.claudeOk !== true || nuevas) && (
        <div style={{ fontSize: 12, color: "var(--text-2)", lineHeight: 1.6, background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 10, padding: 10 }}>
          {hay ? "Añadir otra cuenta de Claude: " : "Para que Claude trabaje aquí sin caducar: "}abre una terminal, escribe <code style={{ color: "var(--gold)" }}>claude setup-token</code>, entra
          en el navegador con esa cuenta de Claude y pega aquí el permiso que te da (empieza por <code>sk-ant-</code>). Se guarda cifrado en este equipo
          y nunca sale de él. Con el mismo nombre, se sustituye.
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            {nuevas && <input value={nombre} onChange={e => setNombre(e.target.value)} placeholder={hay ? "nombre (claudie…)" : "maggi"} autoComplete="off" className="rs-input" style={{ width: 150 }} />}
            <input type="password" value={token} onChange={e => setToken(e.target.value)} placeholder="sk-ant-…" autoComplete="off" className="rs-input" style={{ flex: 1, minWidth: 160 }} />
            <button disabled={!token.trim() || !!probando} onClick={guardar} className="rs-btn primary">{probando === "+" ? "Probando…" : "Guardar y probar"}</button>
          </div>
        </div>)}
    </div>);
}

// ------------------------------------------------------------------ ajustes del estudio
// 3-11: el registro de este equipo (todo lo que hace RandomStudio, por día: electron/registro.cjs)
function RegistroEquipo({ toast }) {
  const [r, setR] = useState(null);
  const [ambito, setAmbito] = useState("");
  const cargar = useCallback(() => SF().registroLeer && SF().registroLeer(120, ambito || null).then(setR).catch(() => setR(null)), [ambito]);
  useEffect(() => { cargar(); const t = setInterval(cargar, 10000); return () => clearInterval(t); }, [cargar]);
  if (!SF().registroLeer) return null;
  const col = (l) => /FALLA|NO se pud|CONFLICTO|error|excepci/i.test(l) ? "var(--red)" : /empieza|termina|subid|instalad|recibid/i.test(l) ? "var(--text)" : "var(--text-2)";
  return (
    <div style={{ ...tarjeta }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginBottom: 8 }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--gold)", textTransform: "uppercase", letterSpacing: ".07em", flex: 1 }}>Registro de este equipo</div>
        <select value={ambito} onChange={e => setAmbito(e.target.value)} style={{ fontSize: 12, padding: "4px 8px", borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg)", color: "var(--text)" }}>
          <option value="">Todo</option><option value="historias">Historias</option><option value="claude">Claude</option><option value="kit">Kit</option><option value="relevo">Relevos</option><option value="orden">Órdenes</option><option value="version">Versiones</option><option value="error">Errores</option>
        </select>
        <button onClick={cargar} style={botonSec}>Actualizar</button>
        <button onClick={async () => { const x = await SF().registroAbrir(); if (x && !x.ok) toast(x.error); }} style={botonSec}>Abrir la carpeta</button>
      </div>
      <div style={{ fontSize: 11.5, color: "var(--text-3)", marginBottom: 6 }}>Cada cosa que hace la app (etapas, Claude, kit entre equipos, relevos, órdenes, versiones y errores), con su hora. Se guardan 30 días{r && r.proyecto ? "; lo del estudio también en " + r.proyecto : ""}.</div>
      <pre style={{ fontSize: 11.5, lineHeight: 1.45, maxHeight: 320, overflow: "auto", background: "var(--bg-2)", borderRadius: 10, padding: 10, margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
        {!r ? "Cargando…" : !(r.lineas || []).length ? "Todavía no hay nada apuntado." : r.lineas.map((l, i) => <div key={i} style={{ color: col(l) }}>{l}</div>)}
      </pre>
    </div>);
}

function AjustesEstudio({ toast }) {
  const [a, setA] = useState(null);
  const [clave, setClave] = useState("");
  const [claveFish, setClaveFish] = useState("");
  const [probandoFish, setProbandoFish] = useState(false);
  const [drive, setDrive] = useState(null);
  const cargar = useCallback(async () => setA(await SF().estudioAjustes()), []);
  const mirarDrive = useCallback(() => {
    if (!driveConectado()) return setDrive({ ok: false, sin: true });
    driveToken().then(t => SF().driveEspacio(t)).then(setDrive).catch(e => setDrive({ ok: false, error: e.message }));
  }, []);
  useEffect(() => { cargar(); mirarDrive(); }, [cargar, mirarDrive]);
  if (!a) return <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Cargando…</div>;
  const poner = async (nuevos, txt) => { setA(await SF().estudioAjustes(nuevos)); toast(txt); };
  const Interruptor = ({ on, onClick, titulo, ayuda }) => (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", padding: "12px 14px", borderRadius: 12, border: "1px solid " + (on ? "var(--border-gold)" : "var(--border)"), background: on ? "rgba(212,175,55,.06)" : "var(--card-2)" }}>
      <div style={{ flex: 1 }}><div style={{ fontSize: 13.5, fontWeight: 700 }}>{titulo}</div><div style={{ fontSize: 12, color: "var(--text-3)", marginTop: 2 }}>{ayuda}</div></div>
      <span style={{ width: 40, height: 22, borderRadius: 20, position: "relative", background: on ? "var(--gold)" : "var(--border)", flexShrink: 0 }}>
        <span style={{ position: "absolute", top: 3, left: on ? 21 : 3, width: 16, height: 16, borderRadius: 20, background: "#fff", transition: "left .15s" }} /></span>
    </button>);
  const r = a.ajustes.revisar;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 760 }}>
      <AjustesYoutube toast={toast} />
      <div style={{ ...tarjeta, display: "flex", flexDirection: "column", gap: 8 }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--gold)", textTransform: "uppercase", letterSpacing: ".07em", marginBottom: 4 }}>Revisión manual</div>
        <Interruptor on={r.guion} titulo="Revisar los guiones" ayuda="Se para tras el guion hasta que lo apruebes o pidas cambios." onClick={() => poner({ revisar: { guion: !r.guion } }, r.guion ? "Los guiones ya no se paran" : "Revisarás los guiones")} />
        <Interruptor on={r.voces} titulo="Revisar las voces y efectos" ayuda="Se para tras la mezcla de voz y efectos." onClick={() => poner({ revisar: { voces: !r.voces } }, r.voces ? "Las voces ya no se paran" : "Revisarás las voces")} />
        <Interruptor on={r.animatic} titulo="Revisar el animatic" ayuda="Se para antes del render largo." onClick={() => poner({ revisar: { animatic: !r.animatic } }, r.animatic ? "El animatic ya no se para" : "Revisarás el animatic")} />
        <Interruptor on={a.ajustes.driveAuto} titulo="Subir cada Short a Drive" ayuda="Al entregarlo, se sube entero (vídeo, miniatura y texto) y se comprueba que la copia es idéntica." onClick={() => poner({ driveAuto: !a.ajustes.driveAuto }, "Hecho")} />
        {!a.origen && <Interruptor on={a.ajustes.equipoDePaso} titulo="Este equipo no guarda los Shorts" ayuda="Para el ordenador: cuando un Short ya está en Drive (y la copia es idéntica), borra de aquí los vídeos pesados. Los guiones y el audio se quedan." onClick={() => poner({ equipoDePaso: !a.ajustes.equipoDePaso }, a.ajustes.equipoDePaso ? "Este equipo guardará los Shorts" : "Este equipo borrará lo pesado al subirlo a Drive")} />}
        <Interruptor on={a.ajustes.avanzarSolo} titulo="Seguir solo" ayuda="Al terminar una etapa empieza la siguiente sin esperar (salvo las que revisas)." onClick={() => poner({ avanzarSolo: !a.ajustes.avanzarSolo }, "Hecho")} />
      </div>
      <div style={{ ...tarjeta }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--gold)", textTransform: "uppercase", letterSpacing: ".07em", marginBottom: 8 }}>Herramientas</div>
        <ClaudeEstado a={a} toast={toast} recargar={cargar} />
        <div style={{ fontSize: 13, fontWeight: 600, marginTop: 8, color: a.blender ? "var(--green)" : "var(--red)" }}>{a.blender ? "● Roblox Studio está listo" : "● Falta Roblox Studio con su conector (sin él no se hacen escenas ni render)"}</div>
        <div style={{ fontSize: 13, fontWeight: 600, marginTop: 8, color: a.proyecto ? "var(--green)" : "var(--red)" }}>{a.proyecto ? "● El proyecto de historias está en este equipo" : "● Falta el proyecto de historias (Configuración → Carpetas)"}</div>
        <div style={{ fontSize: 13, fontWeight: 600, marginTop: 8, color: a.eleven ? "var(--green)" : "#F59E0B" }}>{a.eleven ? "● Clave de ElevenLabs guardada (cifrada en este equipo)" : "● Sin clave de ElevenLabs (solo para frases de personajes y efectos nuevos)"}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input type="password" value={clave} onChange={e => setClave(e.target.value)} placeholder={a.eleven ? "Cambiar la clave…" : "Pega aquí tu clave de ElevenLabs"} autoComplete="off"
            style={{ flex: 1, fontSize: 13, padding: "9px 11px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)" }} />
          <button onClick={async () => { const x = await SF().estudioClaveEleven(clave); setClave(""); toast(x.eleven ? "Clave guardada" : "Clave borrada"); cargar(); }} className="grad-gold" style={botonOro}>{clave ? "Guardar" : a.eleven ? "Borrar" : "Guardar"}</button>
        </div>
        <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 6 }}>La sacas de elevenlabs.io → Developers → API Keys. Se guarda cifrada en este equipo y no sale de él (cada equipo necesita la suya).</div>
        <div style={{ fontSize: 13, fontWeight: 600, marginTop: 14, color: a.fish ? "var(--green)" : "var(--red)" }}>{a.fish ? "● Clave de fish.audio guardada (cifrada en este equipo): la voz del narrador «Esqueleto»" : a.fishError ? "● " + a.fishError : "● Sin clave de fish.audio (solo hace falta para el narrador «esqueleto»)"}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <input type="password" value={claveFish} onChange={e => setClaveFish(e.target.value)} placeholder={a.fish ? "Cambiar la clave…" : "Pega aquí tu clave de fish.audio"} autoComplete="off"
            style={{ flex: 1, fontSize: 13, padding: "9px 11px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)" }} />
          <button onClick={async () => { const x = await SF().estudioClaveFish(claveFish); setClaveFish(""); toast(x.fish ? "Clave guardada" : "Clave borrada"); cargar(); }} className="grad-gold" style={botonOro}>{claveFish ? "Guardar" : a.fish ? "Borrar" : "Guardar"}</button>
          {a.fish && !claveFish && <button disabled={probandoFish} onClick={async () => { setProbandoFish(true); try { const x = await SF().estudioPruebaFish(); toast("Prueba lista en " + x.historia + "/audio_eleven"); } catch (e) { toast(String(e.message || e).replace(/^Error invoking remote method '[^']+': (Error: )?/, "")); } setProbandoFish(false); }}
            className="grad-gold" style={botonOro}>{probandoFish ? "Generando…" : "Probar la voz"}</button>}
        </div>
        <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 6 }}>La sacas de fish.audio → Desarrollador → API Keys. Se guarda cifrada en este equipo y no sale de él.</div>
      </div>
      <div style={{ ...tarjeta }}>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--gold)", textTransform: "uppercase", letterSpacing: ".07em", marginBottom: 8 }}>Google Drive</div>
        {!drive && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Mirando tu espacio…</div>}
        {drive && !drive.ok && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span style={{ fontSize: 12.5, color: "#F59E0B" }}>{drive.sin ? "Drive sin conectar: los Shorts no se suben todavía." : "No se pudo leer Drive: " + drive.error}</span>
            <button onClick={async () => { try { await driveConectar(); toast("☁️ Drive conectado"); mirarDrive(); } catch (e) { toast(e.message); } }} className="grad-gold" style={botonOro}>Conectar Drive</button>
          </div>)}
        {drive && drive.ok && (<>
          <div style={{ fontSize: 13, fontWeight: 700 }}>{(drive.usado / 1e9).toFixed(1)} GB usados de {drive.limite ? (drive.limite / 1e9).toFixed(0) + " GB" : "sin límite"}</div>
          {drive.limite > 0 && <div style={{ marginTop: 6 }}><Barra valor={drive.usado / drive.limite} alto={8} /></div>}
          <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 6, lineHeight: 1.5 }}>Todo va a «RandomStudio / {"<perfil>"} / Historias». Desde el móvil se descarga desde ahí aunque el portátil esté apagado.
            {" "}<button onClick={() => { driveDesconectar(); mirarDrive(); toast("Drive desconectado"); }} style={{ fontSize: 11.5, color: "var(--text-3)", textDecoration: "underline" }}>Desconectar</button></div>
        </>)}
      </div>
      <RegistroEquipo toast={toast} />
    </div>);
}

// ------------------------------------------------------------------ vista
export function HistoriasView({ toast }) {
  const escritorio = !!(SF() && SF().historiasLista && SF().estudioEtapas);
  const [pestana, setPestana] = useState("proyectos");
  const admin = esAdmin(useRolEquipo());
  const [lista, setLista] = useState(null);
  const [error, setError] = useState("");
  const [selId, setSelId] = useState(null);
  const [det, setDet] = useState(null);
  const [etapas, setEtapas] = useState(null);
  const [mat, setMat] = useState(null);
  const [tarea, setTarea] = useState(null);
  const [ahora, setAhora] = useState(Date.now());
  const [informe, setInforme] = useState(null);
  const elegirLocal = (id) => setSelId(id);
  const listaRef = useRef([]);
  // «Historia 07 · TÍTULO» (mientras no hay guion, el título de la idea)
  const nombreDe = (id) => { if (/^R\d{2}$/.test(id)) return "Recopilación " + id.slice(1); const h = (listaRef.current || []).find(x => x.id === id); return "Historia " + id.split("_")[0] + (h && h.titulo ? " · «" + h.titulo + "»" : ""); };

  const cargar = useCallback(async () => {
    try {
      const r = await SF().historiasLista();
      if (!r.ok) { setError(r.error); return; }
      setLista(r.historias); listaRef.current = r.historias; setError("");
      // (si la elegida se borró o se renumeró, se elige otra)
      setSelId(s => (s && r.historias.some(h => h.id === s)) ? s : (r.historias[0] && r.historias[0].id));
    } catch (e) { setError(e.message || String(e)); }
  }, []);

  const cargarDet = useCallback(async (id) => {
    if (!id) return;
    try {
      const [d, et, m] = await Promise.all([SF().historiasDetalle(id), SF().estudioEtapas(id), SF().estudioMaterial(id)]);
      setDet(d); setEtapas(et.etapas); setMat(m);
    } catch (e) { setDet(null); toast("No se pudo abrir: " + (e.message || e)); }
  }, [toast]);

  const [ligeras, setLigeras] = useState([]);
  const selRef = useRef(selId); selRef.current = selId;
  useEffect(() => {
    if (!escritorio) return;
    cargar();
    // (1-12) al entrar en RandomHistorias, mirar ya si otro equipo terminó algo (el portátil lo baja solo de Drive)
    sincronizarTerminadas(true);
    SF().historiasTareaEstado().then(st => { if (st.activa) setTarea({ ...st }); setLigeras(st.ligeras || []); }).catch(() => {});
    const off = SF().onHistoriasProgreso((d) => {
      if (d.tipo === "espera") { toast(`📋 ${nombreDe(d.id)}: te toca revisar ${ETAPA_NOMBRE[d.etapa] || ""}`); cargar(); if (d.id === selRef.current) cargarDet(d.id); return; }
      if (d.tipo === "terminado") { toast(`🎉 ${nombreDe(d.id)} terminada`); cargar(); if (d.id === selRef.current) cargarDet(d.id); return; }
      // (v3.49.3) solo los avisos de trabajo abren tarjeta: uno suelto después de terminar (p. ej. «subido a Drive») dejaba
      // una tarjeta «Arrancando…» que no se cerraba nunca
      if (!["paso", "plano", "linea", "agente", "agenteTexto", "fin"].includes(d.tipo)) { if (d.tipo === "driveListo") cargar(); return; }
      // (v3.50) las que van en paralelo tienen su propia lista (no se mezclan con la tarjeta de la tarea principal)
      if (d.ligera) {
        if (d.tipo === "fin") {
          setLigeras(prev => prev.filter(x => x.id !== d.id));
          if (!d.ok && d.limite) toast(`⏸ ${nombreDe(d.id)}: se acabó el límite de Claude. Sigue sola a las ${new Date(d.limite).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`);
          else if (!d.ok && !d.cancelada) { toast(`${nombreDe(d.id)}: se paró (mira los detalles)`); setInforme({ id: d.id, etapa: d.etapa, texto: d.informe, titulo: ((listaRef.current || []).find(x => x.id === d.id) || {}).titulo }); }
          setTimeout(() => { cargar(); if (d.id === selRef.current) cargarDet(d.id); }, 400);
        } else if (d.tipo === "agente") {
          setLigeras(prev => { const o = prev.find(x => x.id === d.id); return o ? prev.map(x => x.id === d.id ? { ...x, accion: d.accion } : x) : [...prev, { id: d.id, etapa: d.etapa, inicio: Date.now(), accion: d.accion }]; });
        }
        return;
      }
      setTarea(prev => {
        if (d.tipo === "fin" && !(prev && prev.id === d.id) && d.ok) return prev;
        const t = prev && prev.id === d.id ? { ...prev } : { id: d.id, inicio: Date.now(), lineas: [], acciones: [] };
        if (d.tipo === "paso") { t.tipo = t.tipo || "cadena"; t.paso = d.paso; t.render = null; }
        else if (d.tipo === "plano") t.render = d.render;
        else if (d.tipo === "linea") t.lineas = [...(t.lineas || []).slice(-200), d.linea];
        else if (d.tipo === "agente") { t.tipo = "agente"; t.accion = d.accion; t.acciones = [...(t.acciones || []).slice(-60), { t: Date.now(), a: d.accion }]; }
        else if (d.tipo === "agenteTexto") { t.tipo = "agente"; t.lineas = [...(t.lineas || []).slice(-200), d.texto]; }
        else if (d.tipo === "fin") {
          // v3.40.4: si fue el límite de Claude no es un fallo: sigue sola cuando se restablezca (lo lleva remoto.js)
          if (!d.ok && d.limite) toast(`⏸ ${nombreDe(d.id)}: se acabó el límite de Claude. Sigue sola a las ${new Date(d.limite).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`);
          else if (!d.ok) { toast(`${nombreDe(d.id)}: se paró (mira los detalles)`); setInforme({ id: d.id, etapa: d.etapa, texto: d.informe, titulo: ((listaRef.current || []).find(x => x.id === d.id) || {}).titulo }); }
          setTimeout(() => { cargar(); if (d.id === selRef.current) cargarDet(d.id); }, 400);
          // (6-11) si no había tarjeta de esa historia (p. ej. las voces se pararon antes de empezar), basta con el aviso:
          // antes se creaba una tarjeta «Arrancando…» que parecía una tarea en marcha
          if (!(prev && prev.id === d.id)) return prev;
          return d.ok ? null : { ...t, terminado: true, fallo: true };
        }
        return t;
      });
    });
    const tic = setInterval(() => setAhora(Date.now()), 1000);
    // (v3.49.3) cada 10 s: si de verdad no hay nada en marcha (ni de fondo), fuera la tarjeta que se haya quedado colgada
    const repaso = setInterval(() => {
      SF().historiasTareaEstado().then(st => {
        setLigeras(st.ligeras || []);
        if (st.activa) return;
        setTarea(prev => (!prev || prev.terminado || (st.fondo && st.fondo.id === prev.id)) ? prev : null);
      }).catch(() => {});
    }, 10000);
    return () => { off && off(); clearInterval(tic); clearInterval(repaso); };
  }, [escritorio, cargar, cargarDet, toast]);

  useEffect(() => { if (escritorio) cargarDet(selId); }, [selId, escritorio, cargarDet]);
  // con algo en marcha en la historia abierta, sus etapas se refrescan cada 5 s
  useEffect(() => {
    if (!escritorio || !tarea || tarea.terminado) return;
    const t = setInterval(() => { if (tarea.id === selRef.current) SF().estudioEtapas(tarea.id).then(r => setEtapas(r.etapas)).catch(() => {}); }, 5000);
    return () => clearInterval(t);
  }, [escritorio, tarea && tarea.id, tarea && tarea.terminado]);

  if (!escritorio) return <HistoriasRemoto toast={toast} />;

  const enMarcha = tarea && !tarea.terminado;
  const trabajaAqui = (hid) => !!((enMarcha && tarea.id === hid) || ligeras.some(x => x.id === hid));
  const accion = async (fn, ok) => {
    try { const r = await fn(); if (r && r.ok === false) return toast(r.error); if (r && r.cola) toast("⏳ " + r.mensaje); else if (ok) toast(ok); setTimeout(() => { cargar(); cargarDet(selId); }, 300); }
    catch (e) { toast(e.message || String(e)); }
  };
  const espera = etapas && etapas.find(e => e.estado === "revisar");
  const siguiente = etapas && etapas.find(e => e.estado === "pendiente");
  const terminada = etapas && etapas.every(e => e.estado === "hecho");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 1180, margin: "0 auto", width: "100%" }}>
      <style>{CSS}</style>
      {/* v3.43: el título ya está en la cabecera de la app; aquí solo las pestañas, y los botones del equipo arriba a la derecha */}
      <AccionesDeVista><BotonPararTodo toast={toast} /><BotonDisponible /></AccionesDeVista>
      <div className="rs-seg" style={{ alignSelf: "flex-start" }}>
        {[...(admin ? [["todo", "Todos los equipos", Icons.cloud]] : []), ["proyectos", "Historias", Icons.camera], ["terminadas", "Terminadas", Icons.check], ["youtube", "YouTube", Icons.youtube], ["recop", "Recopilaciones", Icons.largo], ["cola", "Cola", Icons.tasks], ["ideas", "Ideas", Icons.sparkle], ["ajustes", "Ajustes", Icons.gear]].map(([k, t, ic]) => (
          <button key={k} onClick={() => setPestana(k)} className={pestana === k ? "on" : ""}>{ic}{t}</button>))}
      </div>

      {error && <div style={{ ...tarjeta, color: "var(--red)", fontSize: 13 }}>{error}</div>}
      {tarea && <TareaEnMarcha tarea={tarea} ahora={ahora} titulo={(lista || []).find(h => h.id === tarea.id)?.titulo}
        onCancelar={() => { if (tarea.terminado) setTarea(null); else SF().historiasCancelar(tarea.id).then(() => toast("Parando…")); }} />}
      <EnParalelo ligeras={ligeras} ahora={ahora} lista={lista} onParar={(id) => SF().historiasCancelar(id).then(() => toast("Parando la historia " + id.split("_")[0] + "…"))} />
      {informe && (
        <div style={{ ...tarjeta, borderColor: "rgba(248,113,113,.4)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <b style={{ color: "var(--red)" }}>Historia {informe.id.split("_")[0]}{informe.titulo ? " · " + informe.titulo : ""} · {ETAPA_NOMBRE[informe.etapa] || "tarea"}: se paró</b>
            <span style={{ flex: 1 }} /><button onClick={() => { setInforme(null); setTarea(null); }} style={botonSec}>Cerrar</button>
          </div>
          {informe.texto && <div style={{ fontSize: 12.5, color: "var(--text-2)", whiteSpace: "pre-wrap", marginTop: 8, lineHeight: 1.55 }}>{informe.texto}</div>}
        </div>)}

      {/* v3.40.1: el panel unificado del móvil también en los equipos administradores (organizar desde cualquier lado) */}
      {pestana === "todo" && admin && <HistoriasRemoto toast={toast} incrustado />}
      {pestana === "ideas" && <Ideas toast={toast} onCreada={() => cargar()} />}
      {pestana === "cola" && <ColaTrabajo toast={toast} />}
      {pestana === "recop" && <Recopilaciones toast={toast} />}
      {pestana === "terminadas" && <TerminadasVista toast={toast} abrirHistoria={(id) => { setPestana("proyectos"); setSelId(id); }} alCambiar={cargar} />}
      {pestana === "ajustes" && <AjustesEstudio toast={toast} />}
      {pestana === "youtube" && <ProgramarHistorias toast={toast} />}

      {pestana === "proyectos" && (
        <div style={{ display: "grid", gridTemplateColumns: "minmax(250px,320px) 1fr", gap: 16, alignItems: "start" }} className="historias-grid">
          {/* carpetas */}
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <button onClick={() => setPestana("ideas")} style={{ ...botonSec, borderStyle: "dashed", padding: 12, color: "var(--gold)" }}>+ Nueva historia desde una idea</button>
            {!lista && !error && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Cargando…</div>}
            {(lista || []).filter(h => !h.entregada).map(h => {
              const activa = h.id === selId, et = h.etapas || [];
              const av = avanceDe(et), rev = et.find(x => x.estado === "revisar"), trab = trabajaAqui(h.id);
              return (
                <button key={h.id} onClick={() => elegirLocal(h.id)}
                  style={{ display: "flex", gap: 10, alignItems: "center", textAlign: "left", padding: 8, borderRadius: 14,
                    border: `1px solid ${activa ? "var(--border-gold)" : rev ? "rgba(245,158,11,.5)" : "var(--border)"}`,
                    background: activa ? "linear-gradient(135deg,rgba(212,175,55,0.14),rgba(212,175,55,0.03))" : "var(--card)" }}>
                  <div style={{ width: 44, height: 78, borderRadius: 8, overflow: "hidden", flexShrink: 0, background: "var(--card-2)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20 }}>
                    {h.miniatura ? <img src={h.miniatura} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : "📁"}
                  </div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, color: "var(--text-3)", letterSpacing: ".06em" }}>HISTORIA {h.id.split("_")[0]}</div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: activa ? "var(--gold)" : "var(--text)", lineHeight: 1.3, margin: "2px 0 6px",
                      overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{h.titulo || "(escribiendo el guion…)"}</div>
                    {h.entregada ? <span style={{ fontSize: 10.5, fontWeight: 700, color: "var(--green)" }}>● Entregada</span>
                      : trab ? <span style={{ fontSize: 10.5, fontWeight: 700, color: "var(--gold)" }}>● Trabajando…</span>
                      : rev ? <span style={{ fontSize: 10.5, fontWeight: 700, color: "#F59E0B" }}>● Revisa: {nomEt(h, rev.id)}</span>
                      : <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}><div style={{ flex: 1 }}><Barra valor={av.hechas / av.total} alto={6} /></div>
                            <span style={{ fontSize: 10.5, color: "var(--text-3)" }}>{av.hechas}/{av.total}</span></div>
                          {av.siguiente && <div style={{ fontSize: 10.5, fontWeight: 600, marginTop: 4, color: av.falta ? "#F59E0B" : "var(--text-3)" }}>{av.falta ? "Falta: " : "Siguiente: "}{nomEt(h, av.siguiente) || av.siguiente}</div>}</div>}
                  </div>
                </button>);
            })}
            {/* 3-11: las terminadas, solo aquí (plegadas), para elegir y borrar las que quieras y liberar espacio */}
            {/* (20-11) las terminadas tienen su pestaña: la misma lista en todos los equipos */}
            <button onClick={() => setPestana("terminadas")} style={{ ...botonSec, display: "flex", justifyContent: "space-between", alignItems: "center", color: "var(--green)", marginTop: 6 }}>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}>{Icons.check}Terminadas (de todos los equipos)</span><span>›</span></button>
          </div>

          {/* detalle */}
          {det && etapas && mat && (
            <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
              <div style={{ ...tarjeta }}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", letterSpacing: ".06em" }}>HISTORIA {det.id.split("_")[0]}{det.nPlanos ? " · " + det.nPlanos + " PLANOS" : ""}</div>
                    <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 19, margin: "4px 0 4px", lineHeight: 1.25 }}>{det.titulo || (mat.idea && mat.idea.titulo) || det.id}</div>
                    {mat.idea && <div style={{ marginBottom: 6 }}><TipoIdea i={mat.idea} /></div>}
                    {mat.idea && <div style={{ fontSize: 12.5, color: "var(--text-3)", marginBottom: 10 }}>{mat.idea.regla}</div>}
                  </div>
                  {det.entregada && <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--green)", border: "1px solid rgba(74,222,128,0.3)", borderRadius: 999, padding: "4px 10px" }}>Entregada</span>}
                </div>
                <Etapas etapas={etapas} />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 14, alignItems: "center" }}>
                  {mat.legado && <span style={{ fontSize: 12, color: "var(--text-3)" }}>Hecha antes del estudio: aquí se ve, se elige la miniatura y se apunta la nota.</span>}
                  {!mat.legado && !trabajaAqui(det.id) && siguiente && !espera && (
                    <button onClick={() => accion(() => SF().estudioAvanzar(det.id), enMarcha ? "En cola: empezará al terminar lo que está en marcha" : "En marcha: " + nomEt(mat, siguiente.id))} className="grad-gold"
                      style={{ ...botonOro, display: "flex", alignItems: "center", gap: 6 }}>▶ {siguiente.estado === "pendiente" && etapas.some(e => e.estado === "hecho") ? "Seguir" : "Empezar"}: {nomEt(mat, siguiente.id)}</button>)}
                  {!mat.legado && <select disabled={!!enMarcha} value="" onChange={e => { const v = e.target.value; if (!v) return; const nota = prompt("¿Qué quieres que cambie al rehacer «" + nomEt(mat, v) + "»? (puedes dejarlo vacío)", ""); if (nota === null) return; accion(() => SF().estudioRehacer(det.id, v, nota), "Rehaciendo " + nomEt(mat, v)); }}
                    style={{ ...botonSec, appearance: "auto", paddingRight: 8, opacity: enMarcha ? 0.5 : 1 }}>
                    <option value="">Rehacer una etapa…</option>
                    {etapas.filter(e => e.estado !== "pendiente").map(e => <option key={e.id} value={e.id}>{nomEt(mat, e.id)}</option>)}
                  </select>}
                  <span style={{ flex: 1 }} />
                  <button onClick={() => SF().historiasAbrir(det.id, "carpeta")} style={botonSec}>Carpeta</button>
                  {det.final && <button onClick={() => SF().historiasAbrir(det.id, "video")} style={botonSec}>Abrir vídeo</button>}
                  {!mat.legado && !trabajaAqui(det.id) && (
                    <button onClick={async () => {
                      if (!confirm(det.entregada
                        ? "¿Borrar «" + (det.titulo || det.id) + "» para liberar espacio?\n\nSe borra DEL TODO su carpeta de trabajo (planos, renders, audio). El Short, su miniatura y la copia de Drive no se tocan."
                        : "¿Borrar «" + (det.titulo || det.id) + "»?\n\nSe mueve a la papelera de este equipo (se puede recuperar desde ahí). Las historias de detrás se renumeran solas.")) return;
                      try { const r = await borrarHistoria(det.id); if (!r.ok) return toast("❌ " + r.error); toast(r.liberado ? "🗑 Borrada: " + (r.liberado / 1e9).toFixed(2) + " GB liberados (el Short sigue a salvo)" : "🗑 Historia borrada (está en la papelera)"); setSelId(null); cargar(); }
                      catch (e) { toast("❌ " + e.message); }
                    }} style={{ ...botonSec, color: "var(--red)" }}>🗑 Borrar</button>)}
                </div>
              </div>

              {espera && !trabajaAqui(det.id) && <Revision key={det.id + espera.id} id={det.id} etapa={espera.id} mat={mat} ocupado={false} cambiosOcupado={!!enMarcha}
                onAprobar={(mini) => accion(() => SF().estudioRevisar(det.id, espera.id, true, mini ? "miniatura " + mini : ""), "✓ Aprobado: seguimos")}
                onCambios={(nota) => accion(() => SF().estudioRevisar(det.id, espera.id, false, nota), "Claude está aplicando tus cambios")} />}

              {!(espera && espera.id === "animatic") && (mat.animatic || (mat.driveRevision || {}).animatic) && <VerAnimatic key={"a" + det.id} mat={mat} />}
              {(terminada || (mat.legado && det.final)) && <Terminado key={det.id} det={det} mat={mat} toast={toast} onGuardada={() => cargarDet(det.id)} />}
              {!mat.serie && etapas.find(e => e.id === "escena" && e.estado === "hecho") && <ElegirMiniatura key={"m" + det.id} det={det} toast={toast} onHecha={() => { cargar(); cargarDet(det.id); }} />}
            </div>)}
        </div>)}
    </div>);
}

// ------------------------------------------------------------------ desde el móvil (o cualquier equipo sin el proyecto)
/** Ve el portátil en vivo y le manda órdenes (api/remoto). Las descargas van por Drive: funcionan aunque el portátil esté apagado. */
/* v3.38: el panel del móvil, UNIFICADO. Todas las historias juntas (las de los dos equipos y las que esperan en la cola),
 * ordenadas por lo que necesita tu atención; el equipo es solo una etiqueta pequeña en cada tarjeta. Desde aquí se lanzan,
 * se reordenan, se revisan y se paran, sin pensar en qué equipo está cada una. Las órdenes van solas a su equipo. */
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const icoEquipo = (e) => (e && e.rol === "dueno") ? "💻" : "🖥️";
const corto = (n) => String(n || "").replace(/\s*\(.*\)\s*$/, "");

function EtiquetaEquipo({ e }) {
  if (!e) return null;
  return <span style={{ fontSize: 10.5, fontWeight: 600, color: "var(--text-3)", whiteSpace: "nowrap" }}>{icoEquipo(e)} {corto(e.nombre)}</span>;
}

function BarraEtapas({ etapas }) {
  const n = (etapas || []).length || 7;
  return (
    <div style={{ display: "flex", gap: 3 }}>
      {Array.from({ length: n }).map((_, i) => {
        const e = (etapas || [])[i] || {};
        const c = e.estado === "hecho" ? "var(--green)" : e.estado === "revisar" ? "#F59E0B" : e.estado === "trabajando" ? "var(--gold)" : "var(--border)";
        return <span key={i} style={{ flex: 1, height: 4, borderRadius: 3, background: c }} />;
      })}
    </div>);
}

export function HistoriasRemoto({ toast, incrustado }) {
  const [r, setR] = useState(null);
  const [cola, setCola] = useState(null);
  const [error, setError] = useState("");
  const [abierta, setAbierta] = useState(null);         // clave de la tarjeta abierta
  const [elegirH, setElegirH] = useState(false);        // 3-11: elegir terminadas para borrar
  const [selH, setSelH] = useState(() => new Set());
  const [pestana, setPestana] = useState("historias");
  const [filtro, setFiltro] = useState("todas");
  const [enviandoIdea, setEnviandoIdea] = useState({});
  const estrecho = useEstrecho();
  const [mandos, setMandos] = useState(false);          // (22-12) en el móvil, los mandos de los equipos en una hoja
  const [ahora, setAhora] = useState(Date.now());
  const cargar = useCallback(async (que) => {
    if (que !== "cola") { try { setR(await remotoApi("GET")); setError(""); } catch (e) { setError(e.message); } }
    if (que !== "equipos") { try { setCola(await pedidosApi("GET")); } catch (e) {} }
  }, []);
  useEffect(() => {
    cargar();
    /* v3.41: con el timbre, lo que cambia en cualquier equipo se ve al instante. (10-11, menos tráfico: Vercel pausó el
     * servidor) solo se recarga lo que cambió (equipos o cola), juntando los avisos de 2 s, y la vuelta de respaldo es cada
     * minuto y solo con la ventana a la vista */
    let pronto = null, pend = new Set();
    const off = alTimbre((d) => {
      pend.add(d && d.que === "pedidos" ? "cola" : "equipos");
      clearTimeout(pronto);
      pronto = setTimeout(() => { const q = pend; pend = new Set(); cargar(q.size > 1 ? undefined : [...q][0]); }, 2000);
    });
    const t = setInterval(() => { if (document.visibilityState === "visible") cargar(); }, 60000);
    const a = setInterval(() => setAhora(Date.now()), 1000);
    return () => { off(); clearTimeout(pronto); clearInterval(t); clearInterval(a); };
  }, [cargar]);

  const equipos = (r && r.equipos || []).filter(e => e.datos && e.datos.historias);
  equipos.sort((a, b) => (b.en_linea - a.en_linea) || ((b.rol === "dueno") - (a.rol === "dueno")));
  const ordenA = async (para, que, args, ok) => {
    if (!para) return toast("Ese equipo no está conectado");
    try { await remotoApi("POST", { accion: "orden", para: para.id, que, args }); toast(ok || "Orden enviada"); setTimeout(cargar, 1500); }
    catch (e) { toast("❌ " + e.message); }
  };
  const pedido = async (cuerpo, ok) => { try { await pedidosApi("POST", cuerpo); if (ok) toast(ok); cargar(); } catch (e) { toast("❌ " + e.message); } };
  // 3-11: borrar terminadas de cualquier equipo: UNA orden por equipo con todas las suyas (el Short sigue en Editados y Drive)
  const borrarHechas = async (lista) => {
    if (!lista.length) return;
    if (!confirm("¿Borrar " + (lista.length === 1 ? "esta historia terminada" : "estas " + lista.length + " historias terminadas") + " para liberar espacio?\n\nSe borra DEL TODO su carpeta de trabajo en el equipo que la tiene (planos, renders, audio). Los Shorts entregados, sus miniaturas y las copias de Drive no se tocan.")) return;
    const porEquipo = new Map();
    for (const x of lista) if (x.e && x.h) { if (!porEquipo.has(x.e)) porEquipo.set(x.e, []); porEquipo.get(x.e).push(x.h.id); }
    for (const [e, ids] of porEquipo) await ordenA(e, "borrar", { ids }, "🗑 Borrando " + ids.length + " en " + corto(e.nombre) + "…");
    setElegirH(false); setSelH(new Set());
  };

  if (!r) return <div style={{ ...tarjeta, margin: "30px auto", maxWidth: 520, fontSize: 13, color: error ? "var(--red)" : "var(--text-3)" }}>{error || "Conectando con los equipos…"}</div>;

  // ---------------------------------------------------------------- todas las historias, juntas
  const pedidos = (cola && cola.pedidos) || [];
  const pedidoDe = (hid) => pedidos.find(p => p.historia_id === hid);
  const items = [];
  // v3.41.2: una historia preparada en un equipo y animada en otro está en los dos: se enseña la del equipo que la lleva
  // (o, si nadie la lleva ahora, la más avanzada)
  const avance = (h) => (h.etapas || []).filter(x => x.estado === "hecho").length;
  const quien = {};
  for (const e of equipos) for (const h of (e.datos.historias || [])) {
    const p = pedidoDe(h.id), q = quien[h.id];
    const mejor = !q || (p && p.equipo === e.id) || (!(p && p.equipo === q.e.id) && avance(h) > avance(q.h));
    if (mejor) quien[h.id] = { e, h };
  }
  for (const e of equipos) for (const h of (e.datos.historias || [])) {
    if (h.legado || quien[h.id].e !== e) continue;
    const t = (e.datos.tarea && e.datos.tarea.id === h.id ? e.datos.tarea : null) || (e.datos.fondo && e.datos.fondo.id === h.id ? { ...e.datos.fondo, tipo: "cadena" } : null)
      || (((e.datos.ligeras || []).find(x => x.id === h.id)) ? { ...(e.datos.ligeras.find(x => x.id === h.id)), tipo: "agente" } : null);
    const rev = (h.etapas || []).find(x => x.estado === "revisar");
    const p = pedidoDe(h.id);
    const grupo = rev ? "revisar" : t ? "marcha" : h.entregada ? "hechas" : (p && p.estado === "cancelado") ? "paradas"
      : (h.etapas || []).some(x => x.estado === "fallo" || x.estado === "error") || (p && p.estado === "fallido") ? "paradas" : "marcha_pausa";
    items.push({ clave: "h" + h.id, tipo: "historia", h, e, t, rev, p, grupo, nn: h.id.split("_")[0], titulo: h.titulo });
  }
  // (v3.41.9) en pleno traspaso entre equipos ningún equipo la lista todavía: se enseña desde el pedido
  pedidos.filter(p => p.tipo === "historia" && p.historia_id && !quien[p.historia_id] && ["asignado", "trabajando", "revision", "por_animar"].includes(p.estado))
    .forEach(p => items.push({ clave: "p" + p.id, tipo: "pedido", p, grupo: "marcha_pausa", titulo: p.titulo, nn: p.numero ? String(p.numero).padStart(2, "0") : null }));
  const enCola = pedidos.filter(p => p.tipo === "historia" && ["en_cola", "asignado"].includes(p.estado) && !p.historia_id);
  enCola.forEach((p, i) => items.push({ clave: "p" + p.id, tipo: "pedido", p, grupo: "cola", pos: i, titulo: p.titulo, nn: p.numero ? String(p.numero).padStart(2, "0") : null }));
  pedidos.filter(p => p.tipo === "historia" && p.estado === "fallido" && !p.historia_id)
    .forEach(p => items.push({ clave: "p" + p.id, tipo: "pedido", p, grupo: "paradas", titulo: p.titulo }));
  const ideasEnMarcha = pedidos.filter(p => p.tipo === "ideas" && ["en_cola", "asignado", "trabajando"].includes(p.estado));

  const GRUPOS = [
    ["revisar", "📋 Te toca revisar", "#F59E0B"],
    ["marcha", "⚡ En marcha ahora", "var(--gold)"],
    ["cola", "⏳ En la cola", "var(--text-2)"],
    ["marcha_pausa", "⏸ A medias", "var(--text-2)"],
    ["paradas", "⚠️ Paradas", "var(--red)"],
    ["hechas", "✅ Terminadas", "var(--green)"],
  ];
  const FILTROS = [["todas", "Todas"], ["revisar", "📋 Te toca"], ["marcha", "⚡ En marcha"], ["cola", "⏳ En cola"], ["hechas", "✅ Hechas"]];
  const cuenta = (g) => items.filter(x => x.grupo === g).length;
  // 3-11: las terminadas solo salen en «Hechas» (en «Todas» ya no: él, para no tener la lista llena de historias acabadas)
  const visibles = (g) => (filtro === "todas" && g !== "hechas") || filtro === g || (filtro === "marcha" && g === "marcha_pausa");

  // ---------------------------------------------------------------- ideas de todos los equipos, juntas
  const ideasVistas = new Set(), ideas = [];
  for (const e of equipos) for (const i of (e.datos.ideas || [])) {
    if (i.estado === "usada" || i.estado === "descartada" || ideasVistas.has(norm(i.titulo))) continue;
    ideasVistas.add(norm(i.titulo)); ideas.push({ ...i, e });
  }
  const pensando = equipos.some(e => e.datos.generandoIdeas) || ideasEnMarcha.length > 0;

  // (una función y no un componente: así la nota que estés escribiendo no se borra cuando se refresca cada 4 s)
  const tarjetaDe = (it) => {
    const abiertaYa = abierta === it.clave;
    const h = it.h, e = it.e;
    let estado, color;
    if (it.tipo === "pedido") {
      estado = it.grupo === "paradas" ? "No se pudo empezar" + (it.p.detalle ? ": " + it.p.detalle : "")
        : it.p.estado === "por_animar" ? (it.p.detalle || "Preparada: espera al portátil para animarla")
        : it.grupo === "marcha_pausa" ? "Cambiando de equipo… (" + (it.p.detalle || it.p.estado) + ")"
        : it.p.estado === "asignado" ? "Empezando en " + (it.p.equipo_nombre || "un equipo") + "…" : it.pos === 0 ? "La siguiente en empezar" : "Esperando · puesto " + (it.pos + 1);
      color = it.grupo === "paradas" ? "var(--red)" : it.p.estado === "por_animar" ? "#60A5FA" : "var(--text-3)";
    } else if (it.rev) { estado = "Revisa: " + nomEt(h, it.rev.id); color = "#F59E0B"; }
    else if (it.t) {
      estado = (nomEt(h, it.t.etapa) || "Trabajando") + (it.t.render ? " · plano " + it.t.render.plano + (it.t.render.total ? " (" + it.t.render.hechos + "/" + it.t.render.total + ")" : "") : it.t.accion ? " · " + String(it.t.accion).slice(0, 60) : "");
      color = "var(--gold)";
    } else if (h.entregada) { estado = h.drive ? "Lista y en tu Drive" : "Lista"; color = "var(--green)"; }
    else if (it.grupo === "paradas") { estado = "Parada" + (it.p && it.p.detalle ? ": " + it.p.detalle : ""); color = "var(--red)"; }
    else if (it.p && it.p.estado === "por_animar") { estado = "Preparada: espera al portátil para animarla"; color = "#60A5FA"; }
    else { const s = (h.etapas || []).find(x => x.estado === "pendiente"); estado = s ? "Siguiente: " + nomEt(h, s.id) : "A medias"; color = "var(--text-2)"; }
    const siguiente = h && (h.etapas || []).find(x => x.estado === "pendiente");
    return (
      <div key={it.clave} style={{ ...tarjeta, padding: 12, borderColor: it.grupo === "revisar" ? "rgba(245,158,11,.5)" : it.grupo === "marcha" ? "var(--border-gold)" : "var(--border)" }}>
        <div role="button" onClick={() => setAbierta(abiertaYa ? null : it.clave)} style={{ display: "flex", flexDirection: "column", gap: 6, cursor: "pointer" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
            {it.nn && <span style={{ fontSize: 11, fontWeight: 800, color: "var(--text-3)" }}>{it.nn}</span>}
            <b style={{ fontSize: 13.5, lineHeight: 1.3, flex: 1, minWidth: 0 }}>{it.titulo || "(escribiendo el título…)"}</b>
            <EtiquetaEquipo e={e || (it.p && it.p.equipo ? equipos.find(x => x.id === it.p.equipo) : null)} />
          </div>
          <div style={{ fontSize: 11.5, fontWeight: 700, color }}>{it.grupo === "marcha" && <span style={{ display: "inline-block", width: 7, height: 7, borderRadius: 9, background: "var(--gold)", marginRight: 6, animation: "rh-pulso 1.4s infinite" }} />}{estado}</div>
          {h && <BarraEtapas etapas={h.etapas} />}
        </div>
        {/* acciones rápidas sin abrir */}
        {it.tipo === "pedido" && it.grupo === "cola" && (
          <div style={{ display: "flex", gap: 6, marginTop: 8, flexWrap: "wrap" }}>
            <button disabled={it.pos === 0} onClick={() => pedido({ accion: "mover", id: it.p.id, al_principio: true }, "Será la siguiente")} style={{ ...botonSec, padding: "6px 10px", opacity: it.pos === 0 ? .4 : 1 }}>⤒ Primera</button>
            <button disabled={it.pos === 0} onClick={() => pedido({ accion: "mover", id: it.p.id, antes_de: enCola[it.pos - 1].id })} style={{ ...botonSec, padding: "6px 10px", opacity: it.pos === 0 ? .4 : 1 }}>↑</button>
            <button disabled={it.pos === enCola.length - 1} onClick={() => pedido({ accion: "mover", id: it.p.id, antes_de: enCola[it.pos + 2] ? enCola[it.pos + 2].id : undefined, al_final: !enCola[it.pos + 2] })} style={{ ...botonSec, padding: "6px 10px", opacity: it.pos === enCola.length - 1 ? .4 : 1 }}>↓</button>
            <span style={{ flex: 1 }} />
            <button onClick={() => { if (confirm("¿Quitar «" + it.titulo + "» de la cola?")) pedido({ accion: "cancelar", id: it.p.id }, "Quitada de la cola"); }} style={{ ...botonSec, padding: "6px 10px", color: "var(--red)" }}>Quitar</button>
          </div>)}
        {it.tipo === "pedido" && it.grupo === "paradas" && (
          <button onClick={() => pedido({ accion: "reintentar", id: it.p.id }, "De vuelta en la cola")} style={{ ...botonSec, marginTop: 8 }}>↻ Volver a intentarlo</button>)}
        {abiertaYa && h && (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
            {it.t && <TareaEnMarcha tarea={{ ...it.t, lineas: [] }} ahora={ahora} titulo={h.titulo}
              onCancelar={() => { if (confirm("¿Parar «" + (h.titulo || h.id) + "»?")) ordenA(e, "cancelar", {}, "Parando…"); }} />}
            {/* (22-12) en el móvil, lo que te toca revisar va antes que la rejilla de etapas (la barra de arriba ya dice por dónde va) */}
            {estrecho && it.rev && <RevisionRemota h={h} e={e} etapa={it.rev.id} onOrden={(q, a, ok) => ordenA(e, q, a, ok)} />}
            {!(estrecho && it.rev) && <Etapas etapas={(h.etapas || []).map(x => ({ ...x, nombre: h.serie ? ETAPA_SERIE[x.id] : ETAPA_NOMBRE[x.id] }))} />}
            {!it.t && !it.rev && siguiente && !h.entregada && (
              <button disabled={!e.en_linea || !!e.datos.tarea} onClick={() => ordenA(e, "avanzar", { id: h.id }, "▶ En marcha")} className="grad-gold"
                style={{ ...botonOro, alignSelf: "flex-start", opacity: (!e.en_linea || e.datos.tarea) ? .5 : 1 }}>
                ▶ Seguir: {nomEt(h, siguiente.id)}{e.datos.tarea ? " (cuando " + e.nombre + " acabe lo que hace)" : !e.en_linea ? " (" + e.nombre + " apagado)" : ""}</button>)}
            {/* (3/11) elegir en qué equipo sigue: escena, animatic o render (el montaje necesita los planos y son 4 min) */}
            {!it.rev && !h.entregada && e.en_linea && ["escena", "animatic", "render"].includes((it.t && it.t.etapa) || (siguiente && siguiente.id)) && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                {equipos.filter(o => o.id !== e.id && o.en_linea && o.datos.capacidad && o.datos.capacidad.blender && o.datos.capacidad.proyecto).map(o => (
                  <button key={o.id} onClick={() => {
                    if (!confirm("¿Seguir «" + (h.titulo || h.id) + "» en " + o.nombre + "?\n\n" + (it.t ? e.nombre + " para lo que está haciendo con ella (" + (ETAPA_NOMBRE[it.t.etapa] || "") + ") y " : e.nombre + " ") + "sube su copia a Drive, con los planos ya hechos. " + o.nombre + " la coge en cuanto quede libre.")) return;
                    ordenA(e, "pasar", { id: h.id, a: o.id }, "➡️ Pasando a " + o.nombre + "…");
                  }} style={{ ...botonSec, padding: "6px 12px" }}>➡️ Seguir en {corto(o.nombre)}</button>))}
              </div>)}
            {!estrecho && it.rev && <RevisionRemota h={h} e={e} etapa={it.rev.id} onOrden={(q, a, ok) => ordenA(e, q, a, ok)} />}
            {!(it.rev && it.rev.id === "animatic") && (h.driveRevision || {}).animatic && <AnimaticRemoto link={h.driveRevision.animatic} />}
            {h.drive && (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <span style={{ fontSize: 12.5, color: "var(--green)", fontWeight: 700 }}>☁️ En tu Drive{h.drive.archivos && h.drive.archivos.every(a => a.verificado) ? " · copia idéntica" : ""}</span>
                {(h.drive.archivos || []).map(a => <a key={a.nombre} href={a.ver} target="_blank" rel="noopener" style={{ ...botonSec, textDecoration: "none" }}>⬇ {/\.mp4$/i.test(a.nombre) ? "Short" : /\.png$/i.test(a.nombre) ? "Miniatura" : a.nombre}</a>)}
                <a href={h.drive.carpeta} target="_blank" rel="noopener" style={{ ...botonSec, textDecoration: "none" }}>Carpeta</a>
              </div>)}
            {/* (4.49.0) en el móvil dejaba la app en blanco: elegir el fotograma necesita el vídeo del PC */}
            {window.studioFS && h.drive && h.drive.nombreCarpeta && <ElegirMiniaturaShort nombre={h.drive.nombreCarpeta} plegado />}
            {h.entregada && h.entregaAqui !== false && !h.drive && <button onClick={() => ordenA(e, "drive_subir", { id: h.id, que: "short" }, "☁️ Subiendo a Drive")} style={{ ...botonSec, alignSelf: "flex-start" }}>☁️ Subir a Drive</button>}
            {h.entregada && <NotaRemota h={h} onOrden={(q, a, ok) => ordenA(e, q, a, ok)} />}
            {!it.t && (
              <button onClick={() => { if (confirm("¿Borrar «" + (h.titulo || h.id) + "»?\n\nSe mueve a la papelera de " + corto(e.nombre) + " (se puede recuperar). Las de detrás se renumeran solas.")) ordenA(e, "borrar", { id: h.id }, "🗑 Borrando en " + corto(e.nombre) + "…"); }}
                style={{ ...botonSec, alignSelf: "flex-start", color: "var(--red)" }}>🗑 Borrar historia</button>)}
            {it.p && ["asignado", "trabajando", "revision"].includes(it.p.estado) && (
              <button onClick={() => { if (confirm("¿Cancelar «" + (h.titulo || h.id) + "»? Lo hecho se queda en " + e.nombre + ".")) pedido({ accion: "cancelar", id: it.p.id }, "Cancelada"); }}
                style={{ ...botonSec, alignSelf: "flex-start", color: "var(--red)" }}>Cancelar esta historia</button>)}
          </div>)}
      </div>);
  };

  const estadoEquipo = (e) => {
    const t = e.datos.tarea, cap = e.datos.capacidad || {};
    return !e.en_linea ? ["var(--red)", "apagado"] : t ? ["var(--gold)", "trabajando"] : e.datos.disponible === false ? ["var(--text-3)", "no disponible"]
      : cap.claude === false ? ["#F59E0B", "le falta Claude"] : e.datos.generandoIdeas ? ["var(--gold)", "pensando ideas"] : ["var(--green)", "libre"];
  };
  const panelEquipos = (
      <div className="rh-mandos" style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {equipos.some(e => e.en_linea && (e.datos.tarea || e.datos.disponible !== false)) && (
          <button onClick={() => {
            if (!confirm("¿Parar todo en todos los equipos?\n\nDejan de coger trabajo y paran lo que estén haciendo. Lo hecho se queda: cuando vuelvan a estar disponibles, siguen solos.")) return;
            equipos.filter(e => e.en_linea).forEach(e => ordenA(e, "parar_todo", {}, "⏹ Parando " + corto(e.nombre) + "…"));
          }} style={{ ...botonSec, padding: "6px 10px", fontSize: 12, color: "var(--red)", borderColor: "rgba(248,113,113,.4)" }}>⏹ Parar todo</button>)}
        {/* v3.43.1: y para volver a ponerlos a trabajar (p. ej. por la mañana) */}
        {equipos.some(e => e.en_linea && !e.datos.tarea && e.datos.disponible === false) && (
          <button onClick={() => { const q = equipos.filter(e => e.en_linea && e.datos.disponible === false); if (!confirm("¿Reanudar " + q.map(e => corto(e.nombre)).join(" y ") + "?\n\nPara reanudar solo uno, hazlo desde su tarjeta en «Equipos».")) return; q.forEach(e => ordenA(e, "reanudar_todo", {}, "▶ Reanudando " + corto(e.nombre) + "…")); }}
            style={{ ...botonSec, padding: "6px 10px", fontSize: 12, color: "var(--green)", borderColor: "rgba(74,222,128,.45)" }}>▶ Reanudar todo</button>)}
        {/* (v3.51) hasta qué etapa se trabaja hoy, en TODOS los equipos (Manu: «para los días que solo quiera hacer hasta las voces») */}
        {equipos.some(e => e.datos && e.datos.historias) && (() => {
          const conAj = equipos.filter(e => e.datos && e.datos.historias && e.datos.ajustes);
          const valor = ((conAj.find(e => e.en_linea) || conAj[0] || { datos: { ajustes: {} } }).datos.ajustes.hasta) || "";
          return (
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-2)" }}>
              Trabajar hasta
              <select value={valor} onChange={ev => {
                const v = ev.target.value;
                equipos.filter(e => e.datos && e.datos.historias).forEach(e => ordenA(e, "ajustes", { nuevos: { hasta: v } }, v ? "Hoy se trabaja hasta «" + (ETAPA_NOMBRE[v] || v) + "»" : "Se trabaja hasta el final"));
              }} style={{ ...botonSec, padding: "5px 8px", fontSize: 12, appearance: "auto" }}>
                <option value="">el final (todo)</option>
                {["guion", "voces", "escribir", "escena", "animatic", "render"].map(k => <option key={k} value={k}>{ETAPA_NOMBRE[k] || k}</option>)}
              </select>
            </label>);
        })()}
        {/* (4.11.0) de qué cuenta de Claude se gasta en TODOS los equipos a la vez. (4.11.1) Cada equipo elige la suya en su
            tarjeta de Equipos; esto los pone todos iguales. Si no coinciden, sale «cada equipo la suya». */}
        {(() => {
          const cc = equipos.map(e => e.datos.claudeCuentas).filter(Boolean);
          if (!cc.length) return null;
          const distintas = new Set(cc.map(c => c.elegida || "auto"));
          const valor = distintas.size === 1 ? [...distintas][0] : "";
          const nombres = [...new Set(cc.flatMap(c => (c.cuentas || []).map(x => x.nombre)).concat(valor && valor !== "auto" ? [valor] : []))].sort();
          // (23-11) interruptor para todos: si la cuenta elegida se queda sin límite, ¿pasa a otra o espera? (apagado = espera)
          const pasoTodos = cc.every(c => c.paso === true);
          return (<>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-2)" }} title="Si la cuenta elegida se queda sin límite: encendido = sigue con otra cuenta; apagado = espera a que se renueve (no gasta de otra)">
              <input type="checkbox" checked={pasoTodos} onChange={ev => {
                const p = ev.target.checked, cuando = Date.now();
                equipos.filter(e => e.datos && e.datos.claudeCuentas).forEach(e => ordenA(e, "ajustes", { nuevos: { claudeCuenta: { cuenta: e.datos.claudeCuentas.elegida || "auto", cuando, paso: p } } },
                  p ? "Si se acaba el límite, sigue con otra cuenta" : "Si se acaba el límite, espera (no gasta de otra cuenta)"));
              }} style={{ accentColor: "#D4AF37" }} />
              Si se acaba, pasar a otra cuenta
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-2)" }}>
              Claude en todos
              <select value={valor} onChange={ev => {
                const v = ev.target.value, cuando = Date.now();
                if (!v) return;
                equipos.filter(e => e.datos && e.datos.historias).forEach(e => ordenA(e, "ajustes", { nuevos: { claudeCuenta: { cuenta: v, cuando, paso: pasoTodos } } }, v === "auto" ? "Claude: la cuenta con más margen" : "Claude: se gasta de «" + v + "»"));
              }} style={{ ...botonSec, padding: "5px 8px", fontSize: 12, appearance: "auto" }}>
                {!valor && <option value="">cada equipo la suya</option>}
                <option value="auto">automática (más margen)</option>
                {nombres.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </label></>);
        })()}
        {equipos.length === 0 && <span style={{ fontSize: 12.5, color: "#F59E0B", fontWeight: 600 }}>Ningún equipo conectado: lo que pidas espera en la cola.</span>}
        {equipos.map(e => {
          const [c, txt] = estadoEquipo(e);
          return <button key={e.id} onClick={() => { setPestana("equipos"); setMandos(false); }} style={{ ...botonSec, padding: "6px 10px", fontSize: 12 }}>{icoEquipo(e)} {corto(e.nombre)} <b style={{ color: c }}>● {txt}</b></button>;
        })}
      </div>);
  return (
    <div className="rh-app" style={{ display: "flex", flexDirection: "column", gap: 14, maxWidth: 900, margin: "0 auto", width: "100%" }}>
      <style>{CSS}</style><EstiloMovil />
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        {/* (29-11, Fase 4) sin título repetido: ya está en la cabecera */}
        {!incrustado && usoDeEquipos(equipos) && <UsoClaude uso={usoDeEquipos(equipos)} />}
        <span style={{ flex: 1 }} />
      </div>
      {/* (1-12) las mismas pestañas que en el PC (Terminadas y Cola también en el móvil); en el móvil se deslizan */}
      <div>
        <div className={"rs-seg rh-desliza" + (incrustado ? "" : " rh-nav")} style={{ maxWidth: "100%" }}>
          {[["historias", "Historias", Icons.camera], ...(incrustado ? [] : [["terminadas", "Terminadas", Icons.check], ["youtube", "YouTube", Icons.youtube], ["cola", "Cola", Icons.tasks]]), ["ideas", "Ideas", Icons.sparkle], ["equipos", "Equipos", Icons.cloud]].map(([k, t, ic]) =>
            <button key={k} onClick={() => setPestana(k)} className={pestana === k ? "on" : ""}>{ic}{t}</button>)}
        </div>
      </div>

      {/* los equipos de un vistazo: una línea cada uno, y «Parar todo» para todos a la vez (p. ej. antes de dormir) */}
      {!estrecho ? panelEquipos : <>
        <button onClick={() => setMandos(true)} aria-label="Mandos de los equipos" style={{ ...botonSec, display: "flex", alignItems: "center", gap: 12, textAlign: "left", width: "100%" }}>
          <span style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", gap: "2px 14px" }}>
            {equipos.length ? equipos.map(e => { const [c, txt] = estadoEquipo(e); return <span key={e.id}>{corto(e.nombre)} <b style={{ color: c }}>{txt}</b></span>; })
              : <span style={{ color: "#F59E0B" }}>Ningún equipo conectado: lo que pidas espera en la cola.</span>}</span>
          <b style={{ color: "var(--gold)", flex: "none" }}>Mandos</b>
        </button>
        {mandos && <HojaMovil titulo="Mandos de los equipos" onCerrar={() => setMandos(false)}>{panelEquipos}</HojaMovil>}
      </>}

      {pestana === "historias" && (<>
        <NuevaPeticion toast={toast} alHacer={cargar} />
        <div className="rh-desliza" style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2 }}>
          {FILTROS.map(([k, t]) => {
            const n = k === "todas" ? items.length - cuenta("hechas") : k === "marcha" ? cuenta("marcha") + cuenta("marcha_pausa") : cuenta(k);
            return <button key={k} onClick={() => setFiltro(k)} className={"rh-tab" + (filtro === k ? " on" : "")} style={{ whiteSpace: "nowrap" }}>{t}{n ? " · " + n : ""}</button>;
          })}
        </div>
        {GRUPOS.filter(([g]) => visibles(g) && cuenta(g)).map(([g, t, c]) => (
          <div key={g} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: c, textTransform: "uppercase", letterSpacing: ".05em", flex: 1 }}>{t} · {cuenta(g)}</div>
              {g === "hechas" && (!elegirH
                ? <><button onClick={() => setElegirH(true)} style={{ ...botonSec, padding: "5px 10px" }}>Elegir para borrar</button>
                    <button onClick={() => borrarHechas(items.filter(x => x.grupo === "hechas"))} style={{ ...botonSec, padding: "5px 10px", color: "var(--red)" }}>🗑 Borrar todas</button></>
                : <><button disabled={!selH.size} onClick={() => borrarHechas(items.filter(x => x.grupo === "hechas" && selH.has(x.clave)))} style={{ ...botonSec, padding: "5px 10px", color: "var(--red)", opacity: selH.size ? 1 : .5 }}>🗑 Borrar {selH.size || ""}</button>
                    <button onClick={() => { const todas = items.filter(x => x.grupo === "hechas"); setSelH(selH.size === todas.length ? new Set() : new Set(todas.map(x => x.clave))); }} style={{ ...botonSec, padding: "5px 10px" }}>Todas</button>
                    <button onClick={() => { setElegirH(false); setSelH(new Set()); }} style={{ ...botonSec, padding: "5px 10px" }}>Cancelar</button></>)}
            </div>
            {items.filter(x => x.grupo === g).map(x => g === "hechas" && elegirH
              ? <div key={x.clave} onClick={() => setSelH(s => { const n = new Set(s); n.has(x.clave) ? n.delete(x.clave) : n.add(x.clave); return n; })}
                  style={{ ...tarjeta, padding: 10, display: "flex", gap: 10, alignItems: "center", cursor: "pointer", borderColor: selH.has(x.clave) ? "var(--red)" : "var(--border)" }}>
                  <span style={{ width: 16, height: 16, borderRadius: 4, border: "2px solid " + (selH.has(x.clave) ? "var(--red)" : "var(--border)"), background: selH.has(x.clave) ? "var(--red)" : "transparent", flexShrink: 0 }} />
                  <span style={{ fontSize: 11, fontWeight: 800, color: "var(--text-3)" }}>{x.nn}</span><b style={{ fontSize: 13, flex: 1 }}>{x.titulo}</b><EtiquetaEquipo e={x.e} /></div>
              : tarjetaDe(x))}
          </div>))}
        {!items.length && <div style={{ ...tarjeta, fontSize: 13, color: "var(--text-3)" }}>Aún no hay historias. Pide una arriba o lanza una idea desde 💡 Ideas.</div>}
      </>)}

      {/* (1-12) la misma pantalla de Ideas que en el PC (filtros, orden, desplegables, 2 por tipo y Virales) */}
      {pestana === "ideas" && <IdeasRemotas toast={toast} equipos={equipos} pedidosIdeas={ideasEnMarcha} pedido={pedido} />}
      {pestana === "terminadas" && <TerminadasVista toast={toast} abrirHistoria={() => setPestana("historias")} />}
      {pestana === "youtube" && <ProgramarHistorias toast={toast} equipos={equipos} />}
      {pestana === "cola" && <ColaTrabajo toast={toast} />}

      {pestana === "equipos" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <UsoCuentas equipos={equipos} />
          {equipos.map(e => {
            const t = e.datos.tarea;
            return (
              <div key={e.id} style={{ ...tarjeta, display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <b style={{ fontFamily: "'Sora'", fontSize: 15 }}>{icoEquipo(e)} {corto(e.nombre)}</b>
                  <span style={{ fontSize: 12, fontWeight: 700, color: e.en_linea ? "var(--green)" : "var(--red)" }}>● {e.en_linea ? "en línea" : "sin conexión desde " + new Date(e.actualizado).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</span>
                  {e.datos.version && <span style={{ fontSize: 11, color: "var(--text-3)" }}>v{e.datos.version}</span>}
                  {/* (4.44.0) para qué perfiles trabaja (desplegable; se cambia desde aquí también en otro equipo) */}
                  {e.datos.tipo === "escritorio" ? <BotonDisponible equipo={e} ordenar={ordenA} compacto />
                    : <span style={{ fontSize: 12, color: e.datos.disponible === false ? "var(--text-3)" : "var(--green)" }}>{e.datos.disponible === false ? "· no disponible" : "· disponible"}</span>}
                  <span style={{ flex: 1 }} />
                  {/* (v3.51) solo este equipo: «Parar/Reanudar todo» actúa sobre todos */}
                  {e.en_linea && (e.datos.disponible === false
                    ? <button onClick={() => ordenA(e, "reanudar_todo", {}, "▶ " + corto(e.nombre) + " vuelve a trabajar")} style={{ ...botonSec, padding: "4px 10px", fontSize: 12, color: "var(--green)" }}>Reanudar este equipo</button>
                    : <button onClick={() => { if (confirm("¿Pausar solo " + corto(e.nombre) + "?\n\nDeja de coger trabajo y para lo que esté haciendo (lo hecho se queda). Los demás equipos siguen.")) ordenA(e, "parar_todo", {}, "⏸ " + corto(e.nombre) + " en pausa"); }} style={{ ...botonSec, padding: "4px 10px", fontSize: 12 }}>Pausar este equipo</button>)}
                </div>
                {e.datos.claudeCuentas && (() => {
                  const c = e.datos.claudeCuentas, tiene = (c.cuentas || []).map(x => x.nombre);
                  const falta = c.elegida && c.elegida !== "auto" && !tiene.includes(c.elegida);
                  // (4.11.1) la cuenta de ESTE equipo: las suyas y las de los demás (si elige una que no tiene, avisa)
                  const todas = [...new Set(equipos.flatMap(x => ((x.datos.claudeCuentas || {}).cuentas || []).map(y => y.nombre)))].sort();
                  return (
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 12.5, color: falta ? "#F59E0B" : "var(--text-2)" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        Claude de
                        <select value={c.elegida || "auto"} disabled={!e.en_linea} onChange={ev => {
                          const v = ev.target.value;
                          ordenA(e, "ajustes", { nuevos: { claudeCuenta: { cuenta: v, cuando: Date.now() } } }, corto(e.nombre) + ": Claude " + (v === "auto" ? "automática" : "de «" + v + "»"));
                        }} style={{ ...botonSec, padding: "4px 8px", fontSize: 12, appearance: "auto" }}>
                          <option value="auto">automática (más margen)</option>
                          {todas.map(n => <option key={n} value={n}>{n}{tiene.includes(n) ? "" : " (no la tiene)"}</option>)}
                        </select>
                      </label>
                      <span>{c.activa ? <>gasta de <b style={{ color: "var(--gold)" }}>{c.activa}</b></> : "sin cuentas guardadas (usa la sesión de Claude Code)"}
                        {tiene.length ? " · tiene: " + tiene.join(", ") : ""}
                        {falta ? " · NO tiene el permiso de «" + c.elegida + "»: pégalo en sus Ajustes de RandomHistorias" : c.activa && c.motivo && c.motivo !== "elegida" ? " · " + c.motivo : ""}</span>
                    </div>);
                })()}
                <SaludEquipo e={e} ultima={equipos.map(x => x.datos.version).filter(Boolean).sort((a, b) => numV(b) - numV(a))[0]}
                  onCuda={() => { if (confirm("¿Instalar en " + corto(e.nombre) + " las librerías de CUDA para que Whisper use su gráfica?\n\nSon ~1 GB (pip, solo para ese usuario). Tarda unos minutos.")) ordenA(e, "instalar_cuda", {}, "Instalando CUDA en " + corto(e.nombre) + "…"); }}
                  onGit={() => { if (confirm("¿Instalar Git para Windows en " + corto(e.nombre) + "?\n\nSe instala solo para ese usuario (winget, sin pedir permisos de administrador). Con Git Bash, Claude trabaja allí tan rápido como en el portátil.")) ordenA(e, "instalar_git", {}, "Instalando Git en " + corto(e.nombre) + "… (tarda un par de minutos)"); }} />
                {t ? <TareaEnMarcha tarea={{ ...t, lineas: [] }} ahora={ahora} titulo={t.titulo}
                  onCancelar={() => { if (confirm("¿Parar la tarea en " + e.nombre + "?")) ordenA(e, "cancelar", {}, "Parando en " + e.nombre + "…"); }} />
                  : <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{e.datos.generandoIdeas ? "Pensando ideas…" : e.datos.fondo ? "Libre para guiones y voces mientras graba." : "Sin tarea ahora mismo."}</div>}
                {/* v3.48: el render de fondo (Roblox Studio) mientras el equipo hace otra cosa */}
                {e.datos.fondo && <TareaEnMarcha tarea={{ ...e.datos.fondo, tipo: "cadena", lineas: [] }} ahora={ahora} titulo={"De fondo · " + (e.datos.fondo.titulo || e.datos.fondo.id)}
                  onCancelar={() => { if (confirm("¿Parar el render de fondo en " + e.nombre + "?")) ordenA(e, "cancelar", { historia: e.datos.fondo.id }, "Parando en " + e.nombre + "…"); }} />}
              </div>);
          })}
        </div>)}
    </div>);
}

/* v3.41: la salud de un equipo: qué le falta para trabajar bien y cómo se arregla. Solo enseña los problemas; si no hay,
 * una línea en verde. (Los equipos con una versión anterior no mandan todos los datos: lo que no llega no se juzga.) */
const numV = (v) => String(v || "0").split(".").map(Number).reduce((a, n) => a * 1000 + (n || 0), 0);
function SaludEquipo({ e, ultima, onGit, onCuda }) {
  const cap = e.datos.capacidad || {};
  const p = [];
  if (!cap.proyecto) p.push(["Le falta el proyecto de historias", "Ábrelo en ese equipo: RandomHistorias → Ajustes."]);
  if (cap.claude === false) p.push([cap.claudeError || "Claude no funciona", "Pega el permiso de larga duración en RandomHistorias → Ajustes de ese equipo."]);
  // (1-12) las voces son de fish.audio (narrador «Esqueleto»); ElevenLabs solo para personajes, efectos nuevos y plan B
  if (cap.fishError) p.push([cap.fishError, "No podrá hacer las voces del narrador: ponla en RandomHistorias → Ajustes de ese equipo."]);
  if (cap.eleven === false) p.push([/no se puede leer/.test(cap.elevenError || "") ? cap.elevenError : "Sin clave de ElevenLabs", "Solo afecta a frases de personajes y efectos nuevos (el narrador es de fish.audio)."]);
  else if (cap.elevenError) p.push(["ElevenLabs no funciona: " + cap.elevenError, "Solo afecta a frases de personajes y efectos nuevos."]);
  if (cap.blender === false) p.push(["Sin Roblox Studio", "No podrá hacer la escena ni el render: instala Roblox Studio y activa su conector (Asistente › Servidores)."]);
  if (cap.bash === false) p.push(["Sin Git Bash: Claude trabaja con PowerShell (mucho más lento)", null, "git"]);
  if (cap.drive === false) p.push(["Sin Drive conectado", "No sube los Shorts ni puede hacer relevos: conéctalo en RandomHistorias → Ajustes."]);
  if (typeof cap.disco === "number" && cap.disco < 25) p.push(["Queda poco disco: " + cap.disco + " GB libres", "Las historias necesitan unos 0,5 GB cada una."]);
  if (ultima && e.datos.version && numV(e.datos.version) < numV(ultima)) p.push(["Versión antigua (v" + e.datos.version + ")", "Pulsa «Actualizar ahora» en ese equipo."]);
  if (cap.esperandoLimite > 0) p.push(["Espera al límite de Claude", cap.esperandoLimite + " tarea(s) seguirán solas cuando se restablezca."]);
  if (cap.whisper && cap.whisper.dispositivo === "cpu") p.push(["Whisper va por el procesador (" + (cap.whisper.modelo || "") + ")" + (cap.gpu ? ": su gráfica " + cap.gpu + " no se usa" : "") + (cap.whisper.error_cuda ? " · error de la gráfica: " + cap.whisper.error_cuda : ""),
    cap.gpu ? "Instala las librerías de CUDA y irá varias veces más rápido." : "Sin gráfica NVIDIA: usa el modelo turbo, que ya es rápido.", cap.gpu ? "cuda" : null]);
  // v3.45.3: módulos del kit que usaban sus historias y faltaban (los borraba el kit del portátil)
  const rk = cap.rescateKit;
  if (rk && (rk.faltan || []).length) p.push(["Le faltan módulos del kit: " + rk.faltan.map(n => n + ".py").join(", "), "Sus historias no se pueden renderizar: hay que rehacer su escena."]);
  if (rk && (rk.restaurados || []).length) p.push(["Kit recuperado: " + rk.restaurados.map(r => r.nombre + ".py" + (r.aviso ? " (" + r.aviso + ")" : "")).join(", "), null]);
  // 3-11: el kit compartido: cambios de ese equipo que aún no han salido hacia los demás (salen al momento; si esperan, es que está ocupado o sin Drive)
  const kc = cap.kitCompartido;
  if (kc && !kc.origen && kc.pendientes > 0) p.push(["Kit: " + kc.pendientes + " cambio(s) de este equipo esperando a compartirse", kc.ultimaSubida ? "Lo último salió a las " + new Date(kc.ultimaSubida).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) + "." : "Salen solos en cuanto tenga Drive y quede libre."]);
  const uf = e.datos.ultimoFallo;
  if (uf && Date.now() - uf.fecha < 12 * 3600000) p.push(["Último fallo: historia " + String(uf.id).split("_")[0] + " · " + uf.etapa + " (" + new Date(uf.fecha).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) + ")", uf.texto ? "«" + uf.texto.slice(-260) + "»" : null]);
  if (!p.length) return <div style={{ fontSize: 12, color: "var(--green)", fontWeight: 600 }}>✓ Todo en orden{cap.bash ? " · Bash" : ""}{cap.drive ? " · Drive" : ""}{typeof cap.disco === "number" ? " · " + cap.disco + " GB libres" : ""}</div>;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      {p.map(([q, como, boton], i) => (
        <div key={i} style={{ fontSize: 12, lineHeight: 1.45, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ color: "#F59E0B", fontWeight: 700 }}>⚠️ {q}</span>
          {como && <span style={{ color: "var(--text-3)" }}>{como}</span>}
          {boton === "git" && e.en_linea && <button onClick={onGit} style={{ ...botonSec, padding: "4px 10px", fontSize: 11.5 }}>Instalar Git</button>}
          {boton === "cuda" && e.en_linea && <button onClick={onCuda} style={{ ...botonSec, padding: "4px 10px", fontSize: 11.5 }}>Usar la gráfica</button>}
        </div>))}
    </div>);
}

function RevisionRemota({ h, e, etapa, onOrden }) {
  const [nota, setNota] = useState("");
  const link = (h.driveRevision || {})[etapa];
  const [mini, setMini] = useState("");
  const minis = h.serie && etapa === "animatic" ? ((link && link.minis) || Array.from({ length: h.minis || 0 }, (_, i) => ({ n: String(i + 1) }))) : [];
  const grande = minis.find(m => m.n === mini && m.id);
  const equipo = (e && e.nombre) || "el equipo";
  return (
    <div style={{ border: "1px solid rgba(245,158,11,.5)", borderRadius: 12, padding: 12, background: "rgba(245,158,11,.06)", display: "flex", flexDirection: "column", gap: 8 }}>
      <b>Te toca revisar: {h.serie ? "el capítulo " + Number(h.serie) : ETAPA_NOMBRE[etapa]}</b>
      {etapa === "guion" && <div style={{ fontSize: 13.5, lineHeight: 1.7, whiteSpace: "pre-wrap", maxHeight: 340, overflow: "auto", background: "var(--bg-2)", borderRadius: 10, padding: 12 }}>{h.narracion || "(cargando el texto…)"}</div>}
      {etapa !== "guion" && (link ? <VideoDrive link={link} audio={etapa === "voces"} />
        : <div style={{ fontSize: 12.5, color: "var(--text-3)", display: "flex", flexDirection: "column", gap: 8, alignItems: "flex-start" }}>
          <span>{e && !e.en_linea ? "Lo verás aquí cuando se encienda " + equipo + " y lo suba a Drive."
            : h.driveFallo ? "No se pudo subir a Drive. Se vuelve a intentar a las " + new Date(h.driveFallo).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) + "."
            : "Subiéndolo a Drive para que lo veas (menos de un minuto)…"}</span>
          {h.driveFallo && !(e && !e.en_linea) && <button onClick={() => onOrden("drive_subir", { id: h.id, que: etapa }, "Subiéndolo otra vez…")} style={botonSec}>Subirlo ahora</button>}</div>)}
      {minis.length > 0 && <div>{!minis[0].id && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Las miniaturas salen numeradas al final del vídeo.</div>}<ElegirDeSerie minis={minis} sel={mini} setSel={setMini} />
        {grande && <ImagenDrive id={grande.id} alt={"Miniatura " + grande.n + " en grande"} style={{ width: "100%", maxWidth: 340, borderRadius: 12, marginTop: 10 }} />}</div>}
      <textarea value={nota} onChange={e => setNota(e.target.value)} rows={3} placeholder="Cambios (vacío si está bien)"
        style={{ width: "100%", fontSize: 13, padding: 10, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)" }} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button disabled={!!nota.trim() || (minis.length > 0 && !mini)} onClick={() => onOrden("revisar", { id: h.id, etapa, ok: true, ...(mini ? { nota: "miniatura " + mini } : {}) }, "✓ Aprobado")} className="grad-gold" style={{ ...botonOro, opacity: nota.trim() || (minis.length > 0 && !mini) ? .5 : 1 }}>✓ Está bien, seguir</button>
        <button disabled={!nota.trim()} onClick={() => onOrden("revisar", { id: h.id, etapa, ok: false, nota: nota.trim() }, "Cambios enviados")} style={{ ...botonSec, color: "#F59E0B", opacity: nota.trim() ? 1 : .5 }}>Pedir estos cambios</button>
      </div>
    </div>);
}

function AnimaticRemoto({ link }) {
  const [ver, setVer] = useState(false);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <button onClick={() => setVer(v => !v)} style={{ ...botonSec, alignSelf: "flex-start" }}>{ver ? "Ocultar el animatic" : "Ver el animatic"}</button>
      {ver && <VideoDrive link={link} />}
    </div>);
}

function NotaRemota({ h, onOrden }) {
  const [nota, setNota] = useState("");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <textarea value={nota} onChange={e => setNota(e.target.value)} rows={2} placeholder="(opcional) ¿Algún fallo en este Short?"
        style={{ width: "100%", fontSize: 13, padding: 10, borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)" }} />
      {nota.trim() && <button onClick={() => { onOrden("nota", { id: h.id, texto: nota.trim() }, "Nota guardada en el portátil"); setNota(""); }} style={{ ...botonSec, alignSelf: "flex-start" }}>Guardar la nota</button>}
    </div>);
}
