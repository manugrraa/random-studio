import React from "react";
const { useState, useEffect } = React;
import { APP_VERSION } from "./base";
import { YT_BACKEND } from "./datos";
import { cabecerasEquipo } from "./seguridad";
import { perfilActual, esSegundaVentana } from "./perfiles";
import { disponible, ponerDisponible } from "./remoto";
import { Icons } from "./base";

/* ============================ ACTUALIZACIONES (v3.32) ============================
 * El portátil publica su versión (Administración → «Publicar esta versión»). Los demás equipos de escritorio lo
 * ven al arrancar (y cada 30 min) con un aviso: «Hay una versión nueva · Actualizar ahora». Se baja solo el código
 * (~13 MB), se comprueba que es idéntico al publicado y la app se reinicia sola.
 */
const SF = () => window.studioFS;
const num = (v) => String(v || "0.0.0").split(".").map(Number).reduce((a, n) => a * 1000 + (n || 0), 0);

export async function actualizacionApi(metodo, cuerpo) {
  const r = await fetch(YT_BACKEND + "/api/actualizacion", {
    method: metodo,
    headers: { "Content-Type": "application/json", ...(await cabecerasEquipo(metodo, "/api/actualizacion")) },
    body: metodo === "GET" ? undefined : JSON.stringify(cuerpo || {}),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.success) throw new Error(j.error || ("Error " + r.status));
  return j;
}

/** v3.34.1: el portátil publica su versión NADA MÁS ABRIRSE (también en la pantalla de cuentas, sin entrar en ningún perfil):
 * así cada versión nueva llega al ordenador aunque se instale con la app cerrada. En los demás equipos no hace nada. */
let _publicando = false;
let _mirada = 0;            // (10-11) última vez que se preguntó al servidor por versiones nuevas
/* (4.11.0, publicar desde cualquier equipo) el motivo si el SERVIDOR no dejó publicar (p. ej. «solo el portátil»): entonces
 * la versión preparada aquí se instala igual en este equipo (antes se quedaba reintentando la subida cada minuto para siempre).
 * Un fallo de red no cuenta: se reintenta. */
let _rechazo = "";
const anotarVersion = (t) => { try { SF().registro && SF().registro("version", t); } catch (e) {} };
/** (4.47.3) la carpeta de brutos que este PC está montando ahora (cola.cjs), o null. */
async function montajeBrutos() {
  try { const m = SF() && SF().colaOcupada ? await SF().colaOcupada() : null; return (m && m.montando) || null; } catch (e) { return null; }
}
/** (22-12) lo demás que una actualización cortaría: exportar, montar, descargar o subir (electron/hijos.cjs). «» = nada. */
async function otraCosa() { try { const l = SF() && SF().appOcupada ? await SF().appOcupada() : []; return (l && l[0]) || ""; } catch (e) { return ""; } }
/** (22-12) ¿está él escribiendo o con algo abierto? Reiniciar ahora le borraría lo que tiene a medias. */
let _tecla = 0;
if (typeof window !== "undefined") for (const x of ["keydown", "pointerdown"]) window.addEventListener(x, () => { _tecla = Date.now(); }, { capture: true, passive: true });
export const aMedias = () => {
  const a = document.activeElement, escribe = a && (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) || a.isContentEditable);
  return !!(document.querySelector(".modal-overlay") || (escribe && Date.now() - _tecla < 10 * 60000) || (document.hasFocus() && Date.now() - _tecla < 20000));
};
export async function publicarSiToca() {
  if (_publicando || !SF() || !SF().actInfo) return;
  _publicando = true;
  try {
    const [v, yo] = await Promise.all([actualizacionApi("GET"), SF().actInfo()]);
    const pend = await pendientePublicable(v);
    const que = pend || (yo.ok && yo.empaquetada && (!v.version || num(yo.version) > num(v.version)) ? yo : null);
    if (que) {
      try { await publicarVersion(que, "", pend ? "pendiente" : undefined); _rechazo = ""; anotarVersion("publicada la versión " + que.version + " para todos los equipos"); }
      catch (e) {
        const m = e.message || String(e);
        if (!/fetch|network|red|timeout|5\d\d/i.test(m)) { if (_rechazo !== m) anotarVersion("el servidor NO deja publicar la " + que.version + " desde este equipo: " + m); _rechazo = m; }
      }
    }
  } catch (e) {} finally { _publicando = false; }
}
/** v3.40.3: la versión preparada en el portátil (npm run instalar con la app abierta), si es más nueva que la publicada:
 * se publica ya para todos los equipos, sin esperar a que el portátil pulse «Actualizar ahora». */
async function pendientePublicable(v) {
  if (!SF().actInfoPendiente) return null;
  try { const p = await SF().actInfoPendiente(); return p.ok && (!v.version || num(p.version) > num(v.version)) ? p : null; } catch (e) { return null; }
}

/** Aviso arriba en la app cuando hay una versión más nueva publicada por el portátil. */
export function AvisoActualizacion() {
  const [nueva, setNueva] = useState(null);
  const [estado, setEstado] = useState("");
  const [oculto, setOculto] = useState(false);
  const [espera, setEspera] = useState(null);     // v3.41.4: lo que está en marcha y hay que dejar terminar
  useEffect(() => {
    if (!SF() || !SF().actInstalar || esSegundaVentana()) return;    // (4.44.0) el aviso solo en la principal (reinicia el Studio entero)
    const mirar = async (forzar) => {
      // 1) el portátil: versión ya preparada al lado (npm run instalar con la app abierta); además se publica ya para los demás
      try {
        const l = await SF().actLocal();
        if (l.ok && num(l.version) > num(APP_VERSION)) { setNueva({ version: l.version, local: true }); publicarSiToca(); return; }
      } catch (e) {}
      // (10-11, menos tráfico) al servidor, como mucho cada 5 min (y al volver a la ventana)
      if (Date.now() - _mirada < (forzar === true ? 60000 : 5 * 60000)) return;
      _mirada = Date.now();
      try {
        const [v, yo] = await Promise.all([actualizacionApi("GET"), SF().actInfo()]);
        // 2) el portátil publica solo su versión si es más nueva que la publicada (el servidor solo se lo deja al dueño)
        // (10-11) por publicarSiToca: con la red lenta, antes empezaba otra subida cada minuto encima de la anterior
        if (yo.ok && yo.empaquetada && (!v.version || num(yo.version) > num(v.version))) { publicarSiToca(); return; }
        // 3) los demás equipos: hay una más nueva publicada por el portátil
        // (y nunca si es justo el mismo código que ya lleva este equipo)
        if (v.version && num(v.version) > num(APP_VERSION) && num(v.version) > num(yo.version) && v.sha256 !== yo.sha256) setNueva({ ...v, otroElectron: v.electron && yo.electron && v.electron.split(".")[0] !== yo.electron.split(".")[0] });
        else setNueva(null);
      } catch (e) {}
    };
    mirar(true);
    // cada minuto lo de este equipo (al servidor, cada 5 min), al volver a la ventana y al momento si aparece una versión
    // preparada en el portátil
    const t = setInterval(() => mirar(false), 60 * 1000);
    const alFoco = () => mirar(true);
    window.addEventListener("focus", alFoco);
    const off = SF().onActCambio ? SF().onActCambio(() => mirar(true)) : null;
    return () => { clearInterval(t); window.removeEventListener("focus", alFoco); off && off(); };
  }, []);
  // v3.41.4: esperando a que termine la tarea en marcha; en cuanto el equipo queda libre, se actualiza solo
  useEffect(() => {
    if (!espera) return;
    const iv = setInterval(async () => {
      // (v3.48) también espera al render de fondo (Roblox Studio): reiniciar lo cortaría a medias
      try { const t = await SF().historiasTareaEstado(); if (!t.activa && !t.fondo && !(t.ligeras || []).length && !(await montajeBrutos()) && !(await otraCosa())) { clearInterval(iv); setEspera(null); aplicar(); } } catch (e) {}
    }, 10000);
    return () => clearInterval(iv);
  }, [espera]);
  /* (10-11, Manu: «hay que activar las actualizaciones automáticas, porque al ordenador no puedo acceder») cada versión
   * nueva se instala SOLA al minuto (si hay algo en marcha, espera a que acabe, sin cortarlo). En el portátil, la que se
   * prepara aquí solo cuando ya está publicada: reiniciar a mitad de la subida la cortaba y no llegaba al ordenador. */
  const instalarRef = React.useRef(null), pausadoAqui = React.useRef(false), soltarRef = React.useRef(null);
  // (22-12) «Cancelar» en el aviso de cambios sin guardar del editor: el Studio sigue como estaba
  useEffect(() => SF() && SF().onActCancelado ? SF().onActCancelado(() => { setEstado(""); setAplazada(Date.now() + 10 * 60000); if (soltarRef.current) soltarRef.current(); }) : undefined, []);
  const [cuenta, setCuenta] = useState(null);
  const [aplazada, setAplazada] = useState(0);
  useEffect(() => {
    if (!nueva || nueva.otroElectron || estado || espera || Date.now() < aplazada) { setCuenta(null); return; }
    let vivo = true, t = 60;
    setCuenta(t);
    const iv = setInterval(async () => {
      t -= 1; if (vivo) setCuenta(Math.max(0, t));
      if (t > 0) return;
      // (22-12) con una ficha abierta o escribiendo, espera (se perdía lo que tuviera a medias)
      if (aMedias()) { t = 20; if (vivo) setCuenta(null); return; }
      clearInterval(iv);
      if (nueva.local) {
        // (portátil) primero que quede publicada para los demás
        // (14-11) con el servidor caído no hay subida que cortar: se instala igual (al arrancar la publica cuando vuelva)
        // (4.11.0) si el servidor la rechazó (este equipo no puede publicar), se instala aquí igual
        try { const v = await actualizacionApi("GET"); if (num(v.version) < num(nueva.version)) { await publicarSiToca(); if (!_rechazo) { if (vivo) setAplazada(Date.now() + 60000); return; } } }
        catch (e) { /* sin servidor: sigue e instala */ }
      }
      if (vivo && instalarRef.current) instalarRef.current();
    }, 1000);
    return () => { vivo = false; clearInterval(iv); };
  }, [nueva && nueva.version, estado, espera, aplazada]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!aplazada) return; const t = setTimeout(() => { setAplazada(0); setOculto(false); }, Math.max(0, aplazada - Date.now()) + 500); return () => clearTimeout(t); }, [aplazada]);
  if (!nueva || oculto) return null;
  /* v3.41.4: «Actualizar ahora» con algo en marcha (un render, unas voces…) ya no lo corta: este equipo deja de coger
   * trabajo, no encadena la etapa siguiente y se actualiza en cuanto termina la que está haciendo. */
  const instalar = async () => {
    let t = null;
    try { t = SF().historiasTareaEstado ? await SF().historiasTareaEstado() : null; } catch (e) {}
    // (v3.50) y a las que van en paralelo (guion, voces, escribir la escena): reiniciar las cortaría
    // (5-12, 4.47.3) y al montaje de los brutos de un negocio (cola.cjs): antes la actualización lo cortaba a medias
    const mb = await montajeBrutos(), oc = await otraCosa();
    if (oc && !mb && !(t && (t.activa || t.fondo || (t.ligeras || []).length))) { window.__rsActualizacionEsperando = true; setEspera({ id: "", etapa: "«" + oc + "»" }); return; }
    if ((t && (t.activa || t.fondo || (t.ligeras || []).length)) || mb) {
      if (SF().historiasPausarEncadenado) SF().historiasPausarEncadenado(true);
      pausadoAqui.current = disponible();             // (22-12) si ya estaba parado a mano, no se vuelve a encender al acabar
      ponerDisponible(false);
      window.__rsActualizacionEsperando = true;
      setEspera(t && (t.activa || t.fondo || (t.ligeras || []).length)
        ? { id: t.id || (t.fondo && t.fondo.id) || ((t.ligeras || [])[0] || {}).id || "", etapa: t.etapa || (t.fondo && "render") || "la tarea" }
        : { id: "", etapa: "el montaje de «" + (mb.nombre || "la carpeta") + "»" });
      return;
    }
    aplicar();
  };
  instalarRef.current = instalar;
  const soltar = () => { window.__rsActualizacionEsperando = false; if (SF().historiasPausarEncadenado) SF().historiasPausarEncadenado(false); if (pausadoAqui.current) ponerDisponible(true); pausadoAqui.current = false; };
  soltarRef.current = soltar;
  const cancelarEspera = () => { setEspera(null); soltar(); };
  const aplicar = async () => {
    setEstado(nueva.local ? "Guardando todo y reiniciando…" : "Bajando la versión " + nueva.version + " (unos segundos)… luego se reinicia sola");
    try { if (perfilActual()) localStorage.setItem("rs_perfil_volver", localStorage.getItem("rs_perfil") || ""); } catch (e) {}
    try {
      if (nueva.local) await SF().actLocalAplicar();
      else { const v = await actualizacionApi("GET"); await SF().actInstalar(v.url, v.sha256, v.version); }   // enlace recién firmado
    } catch (e) {
      // (22-12) si la descarga falla, este equipo sigue trabajando y lo intenta otra vez en 5 min. Antes se quedaba en «no se pudo»: el
      // Ordenador no cogía historias ni montaba nada hasta que alguien pulsaba «Reintentar»
      anotarVersion("no se pudo actualizar a la " + nueva.version + ": " + e.message);
      soltar();
      setEstado("No se pudo actualizar (" + e.message + "). Se vuelve a intentar sola en 5 min");
      setTimeout(() => { setEstado(""); setAplazada(Date.now() + 1000); }, 5 * 60000);
    }
  };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "8px 16px", background: "var(--gold-soft)",
      borderBottom: "1px solid var(--border-gold)", fontSize: 12.5 }}>
      <span style={{ display: "flex", color: "var(--gold)" }}>{Icons.upload}</span>
      <span><b>Versión nueva: {nueva.version}</b>{nueva.notas ? " · " + nueva.notas : ""}</span>
      <span style={{ flex: 1 }} />
      {nueva.otroElectron
        ? <span style={{ color: "#F59E0B", fontWeight: 600 }}>Esta necesita el paquete completo: pídeselo al portátil.</span>
        : espera ? <><span style={{ fontWeight: 600 }}>⏳ Se actualizará solo al terminar {espera.etapa}{espera.id ? " de la historia " + String(espera.id).split("_")[0] : ""} (sin cortarlo)</span>
            <button onClick={() => { setEspera(null); aplicar(); }} className="rs-btn sm ghost">Actualizar ya</button>
            <button onClick={cancelarEspera} className="rs-btn sm ghost">Cancelar</button></>
        : estado ? <><span style={{ fontWeight: 600 }}>{estado}</span>
            {estado.startsWith("No se pudo") && <button onClick={instalar} className="rs-btn sm primary">Reintentar</button>}</>
        : <>{cuenta != null && <span style={{ fontWeight: 600 }}>Se actualiza sola en {cuenta} s</span>}
            <button onClick={instalar} className="rs-btn sm primary">Actualizar ahora</button></>}
      {!estado && !espera && <button onClick={() => { setOculto(true); setAplazada(Date.now() + 30 * 60000); }} className="rs-btn sm ghost" title="Vuelve a intentarlo sola en 30 min">Luego</button>}
    </div>);
}

/** Sube el código de esta versión y la deja publicada (solo lo acepta el servidor si este equipo es el portátil). */
async function publicarVersion(info, notas, cual) {
  const datos = { version: info.version, sha256: info.sha256, tam: info.tam, electron: info.electron, notas: notas || "" };
  const p = await actualizacionApi("POST", { accion: "preparar", ...datos });
  await SF().actSubir(p.url, cual);
  await actualizacionApi("POST", { accion: "confirmar", ...datos });
}

/** Administración (solo el portátil): publicar la versión instalada para que los demás se actualicen. */
export function PublicarVersion({ toast }) {
  const [info, setInfo] = useState(null);
  const [publicada, setPublicada] = useState(null);
  const [notas, setNotas] = useState("");
  const [haciendo, setHaciendo] = useState(false);
  const cargar = async () => {
    try { setInfo(await SF().actInfo()); } catch (e) {}
    try { setPublicada(await actualizacionApi("GET")); } catch (e) { setPublicada({ error: e.message }); }
  };
  useEffect(() => { if (SF() && SF().actInfo) cargar(); }, []);
  if (!SF() || !SF().actInfo) return null;
  const yaEsta = publicada && publicada.version && info && publicada.sha256 === info.sha256;
  const publicar = async () => {
    if (!info || !info.sha256) return;
    setHaciendo(true);
    try {
      await publicarVersion(info, notas.trim());
      toast("⬆️ Versión " + info.version + " publicada: los demás equipos verán el aviso");
      setNotas(""); cargar();
    } catch (e) { toast("❌ " + e.message); }
    setHaciendo(false);
  };
  return (
    <div style={{ background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 14, padding: 18 }}>
      <div style={{ fontSize: 11.5, fontWeight: 700, color: "var(--gold)", textTransform: "uppercase", letterSpacing: ".07em", marginBottom: 10 }}>Actualizar los demás equipos</div>
      <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.55 }}>
        Este portátil tiene la <b style={{ color: "var(--text)" }}>{info ? info.version : "…"}</b>. Publicada para los demás: <b style={{ color: "var(--text)" }}>{publicada && publicada.version ? publicada.version : "ninguna"}</b>
        {yaEsta && <span style={{ color: "var(--green)", fontWeight: 700 }}> · al día</span>}
      </div>
      {!yaEsta && info && info.empaquetada && (
        <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
          <input value={notas} onChange={e => setNotas(e.target.value)} placeholder="(opcional) Qué trae de nuevo"
            style={{ flex: "1 1 240px", fontSize: 12.5, padding: "8px 10px", borderRadius: 9, border: "1px solid var(--border)", background: "var(--card-2)", color: "var(--text)" }} />
          <button disabled={haciendo} onClick={publicar} className="grad-gold" style={{ fontSize: 12.5, fontWeight: 700, color: "#000", borderRadius: 9, padding: "8px 14px", opacity: haciendo ? .6 : 1 }}>
            {haciendo ? "Publicando…" : "Publicar esta versión"}</button>
        </div>)}
      <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 8 }}>Los demás equipos aprobados verán «Hay una versión nueva · Actualizar ahora» y se reiniciarán solos. El archivo se comprueba antes de instalarlo.</div>
    </div>);
}
