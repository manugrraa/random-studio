/* MDM Studio 0.26.0 (22-12-2026): que dos personas trabajen a la vez y que la mala cobertura no pierda nada.
 *  - TIMBRE: cuando alguien cambia algo, el servidor avisa («ha cambiado contenido», sin datos) y esta app vuelve a pedir
 *    solo eso. Antes, lo que hacía Dani no le salía a Manu hasta salir y volver a entrar.
 *  - useCarga: una lista del servidor. Sale al momento con lo último guardado en el dispositivo y luego se pone al día. Si se
 *    cambia algo mientras está cargando, se vuelve a pedir (antes la respuesta vieja deshacía el cambio en pantalla).
 *  - LA COLA DE SUBIDAS: un reporte con su audio y sus fotos se guarda primero en el móvil y se sube por partes. Si se corta la
 *    red o se cierra la app, sigue solo cuando vuelve; cada parte lleva su número, así que nunca se repite. */
import React from "react";
import { getClient } from "../datos";
import { api, DISP, falsa, subirAudio, subirFoto } from "./api";
import { cacheLee, cachePon, subidaPon, subidaQuita, subidasTodas, usarBd } from "./bd";
const { useCallback, useEffect, useRef, useState } = React;

let _usuario = "";
export function fijarUsuario(id) { _usuario = id || ""; usarBd(falsa() ? "rmdm_falsa" : "rmdm"); }

/* ---------------------------------------------------------------- timbre */
export function useTimbre(tema) {
  useEffect(() => {
    if (!tema || falsa()) return;
    const sb = getClient(); if (!sb) return;
    let veces = 0;
    const canal = sb.channel(tema).on("broadcast", { event: "timbre" }, (m) => { const d = (m && m.payload) || {};
      if (d.mdm && d.disp !== DISP) window.dispatchEvent(new CustomEvent("mdm-timbre", { detail: d.mdm })); })
      .subscribe((s) => { if (s === "SUBSCRIBED" && ++veces > 1) window.dispatchEvent(new Event("mdm-recargar")); });   // se cortó y ha vuelto: pudo sonar entretanto
    return () => { try { sb.removeChannel(canal); } catch (e) {} };
  }, [tema]);
}
/** Volver a pedir algo cuando suena su timbre (varios seguidos cuentan como uno). */
export function useAlTimbre(que, cargar) {
  useEffect(() => {
    let t = 0;
    const f = (e) => { if (e.detail !== que) return; clearTimeout(t); t = setTimeout(cargar, 500); };
    window.addEventListener("mdm-timbre", f);
    return () => { clearTimeout(t); window.removeEventListener("mdm-timbre", f); };
  }, [que, cargar]);
}

/* ---------------------------------------------------------------- listas */
export function useCarga(que, pedir) {
  const [st, setSt] = useState({ d: null, error: "", guardado: 0 });   // guardado: la fecha de lo que se enseña si es lo del dispositivo
  const ver = useRef(0), curso = useRef(null), otra = useRef(false), vivo = useRef(true), hay = useRef(false);
  const cargar = useCallback(() => {
    if (curso.current) { otra.current = true; return curso.current; }
    const v = ver.current;
    curso.current = (async () => {
      try {
        const r = await pedir();
        if (!vivo.current) return;
        if (ver.current !== v) otra.current = true;   // se ha cambiado algo mientras llegaba: esta respuesta ya es vieja
        if (ver.current === v || !hay.current) { hay.current = true; setSt({ d: r, error: "", guardado: 0 }); }
      } catch (e) { if (vivo.current) setSt(x => ({ ...x, error: e.message || String(e) })); }
      finally { curso.current = null; if (otra.current && vivo.current) { otra.current = false; cargar(); } }
    })();
    return curso.current;
  }, []);   // eslint-disable-line
  const cambiar = useCallback((fn) => { ver.current++; setSt(x => x.d == null ? x : { ...x, d: fn(x.d) }); if (!hay.current) otra.current = !!curso.current; }, []);
  useEffect(() => {
    vivo.current = true;
    cacheLee(_usuario + ":" + que).then(c => { if (c && c.datos && !hay.current && vivo.current) { hay.current = true; setSt(x => ({ ...x, d: c.datos, guardado: c.fecha })); } });
    cargar();
    const red = () => cargar(); window.addEventListener("online", red);
    return () => { vivo.current = false; window.removeEventListener("online", red); };
  }, []);   // eslint-disable-line
  useEffect(() => { if (st.d != null && !st.guardado) cachePon(_usuario + ":" + que, st.d); }, [st.d, st.guardado]);   // eslint-disable-line
  useAlTimbre(que, cargar);
  return { ...st, cargar, cambiar };
}

/* ---------------------------------------------------------------- la cola de subidas */
const enMarcha = new Set();
const avisarCola = () => window.dispatchEvent(new Event("mdm-cola"));
const azar = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), x => (x % 36).toString(36)).join("");
/** Sube lo que quede de un envío, parte por parte. Lanza si falla (e.red = sin conexión: ya se mandará solo). */
async function subir(x, { paso = () => {}, alReporte = () => {} } = {}) {
  if (enMarcha.has(x.id)) return null;
  enMarcha.add(x.id); avisarCola();
  let rep = null;
  try {
    const total = x.fotos.length;
    if (!x.rid) { paso("Guardando…"); rep = (await api("reporte_guardar", { ...x.datos, nuevo: x.id })).reporte; x.rid = rep.id; await subidaPon(x); alReporte(rep); }
    if (x.audio) {
      paso("Subiendo el audio y pasándolo a texto…");
      try { rep = await subirAudio(x.rid, x.audio.blob, x.audio.seg); alReporte(rep); } catch (e) { if (e.codigo !== 409) throw e; }   // 409: ya había llegado
      x.audio = null; await subidaPon(x);
    }
    while (x.fotos.length) {
      paso(total > 1 ? "Subiendo las fotos (" + (total - x.fotos.length + 1) + " de " + total + ")…" : "Subiendo la foto…");
      rep = await subirFoto(x.rid, x.fotos[0].blob, x.fotos[0].k); alReporte(rep);
      x.fotos = x.fotos.slice(1); await subidaPon(x);
    }
    await subidaQuita(x.id);
    return rep;
  } catch (e) {
    x.error = e.red ? "" : e.message || String(e); x.sesion = !!e.sesion;
    await subidaPon(x); throw e;
  } finally { enMarcha.delete(x.id); avisarCola(); }
}
/** Un reporte nuevo (datos) o más fotos para uno que ya está (rid). fotos: [Blob]. Devuelve { reporte } o { pendiente: true } si no hay red. */
export async function mandarReporte({ datos, rid, audio, fotos = [], paso, alReporte }) {
  const x = { id: azar(12), usuario: _usuario, fecha: Date.now(), datos: datos || null, rid: rid || null, audio: audio || null, fotos: fotos.map(blob => ({ k: azar(10), blob })), error: "" };
  await subidaPon(x);
  try { return { reporte: await subir(x, { paso, alReporte }) }; }
  catch (e) {
    if (e.red || e.sesion) return { pendiente: true };
    if (!x.rid) { await subidaQuita(x.id); avisarCola(); throw e; }   // el servidor no lo quiere (falta algo): se corrige en la ventana
    return { pendiente: true, error: e.message };
  }
}
export async function vaciarCola(alReporte) {
  for (const x of await subidasTodas()) {
    if (x.usuario !== _usuario || enMarcha.has(x.id)) continue;
    try { await subir(x, { alReporte }); } catch (e) { if (e.red || e.sesion) return; }
  }
}
export async function quitarDeCola(id) { await subidaQuita(id); avisarCola(); }
/** Lo que falta por mandar. Se intenta al abrir, al volver la red, al volver a la app y cada minuto mientras quede algo. */
export function useCola(alReporte) {
  const [lista, setLista] = useState([]);
  const ref = useRef(alReporte); ref.current = alReporte;
  useEffect(() => {
    let vivo = true;
    const mirar = async () => { const xs = (await subidasTodas()).filter(x => x.usuario === _usuario); if (vivo) setLista(xs.map(x => ({ id: x.id, fecha: x.fecha, texto: x.datos && (x.datos.titulo || x.datos.texto) || "", nuevo: !!x.datos, audio: !!x.audio, fotos: x.fotos.length, error: x.error, enCurso: enMarcha.has(x.id) }))); };
    const probar = () => vaciarCola(r => ref.current && ref.current(r));
    const vis = () => { if (!document.hidden) probar(); };
    mirar(); probar();
    window.addEventListener("mdm-cola", mirar); window.addEventListener("online", probar); document.addEventListener("visibilitychange", vis);
    const t = setInterval(async () => { if ((await subidasTodas()).some(x => x.usuario === _usuario && !x.error)) probar(); }, 60000);
    return () => { vivo = false; clearInterval(t); window.removeEventListener("mdm-cola", mirar); window.removeEventListener("online", probar); document.removeEventListener("visibilitychange", vis); };
  }, []);
  return { lista, probar: () => vaciarCola(r => ref.current && ref.current(r)), quitar: quitarDeCola };
}
