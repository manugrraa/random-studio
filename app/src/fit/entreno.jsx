/* RandomFit (1-12): el entreno en marcha. Pensado para el móvil entre serie y serie: botones grandes, una mano, casi sin
 * escribir. Cada toque se guarda en este dispositivo (nube.guardarEnCurso): si Safari recarga, sigue donde iba.
 *  - «Anterior»: lo que hizo la última vez en esa misma serie.
 *  - Check: si no escribió reps, se apunta el objetivo (o lo de la última vez) y arranca el descanso de ese ejercicio.
 *  - Descanso: barra abajo con −15 / +15 / Saltar; al acabar, pitido y vibración (donde se pueda).
 *  - Pantalla encendida mientras dura (Wake Lock, si el navegador lo deja). */
import React from "react";
import * as M from "./modelo";
import { AMARILLO, Boton, Entrada, EntradaNum, HojaMenu, Ic, mmss, NARANJA, NARANJA_SUAVE, Pregunta, ROJO, VERDE, VERDE_SUAVE, Ventana, miles, useMovil, tx } from "./ui";
import { EligeEjercicio, InfoEjercicio, NotasEjercicio } from "./vistas";
import { avisarDescanso, limpiarAvisos } from "./aviso_descanso";
const { useState, useEffect, useRef } = React;

let _ctx = null;
function pitar() {
  try {
    _ctx = _ctx || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = _ctx.currentTime;
    [0, 0.22, 0.44].forEach((d, i) => { const o = _ctx.createOscillator(), g = _ctx.createGain(); o.frequency.value = i === 2 ? 1180 : 880; o.connect(g); g.connect(_ctx.destination);
      g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.35, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.18); o.start(t0 + d); o.stop(t0 + d + 0.2); });
  } catch (e) {}
  try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {}
}
const despertarAudio = () => { try { _ctx = _ctx || new (window.AudioContext || window.webkitAudioContext)(); if (_ctx.state !== "running") _ctx.resume(); } catch (e) {} };

const ETIQ = { a: "A", f: "F", d: "D" };
const SIG = { n: "a", a: "f", f: "d", d: "n" };
const QUE_TIPO = { n: "Serie normal", a: "Aproximación: no cuenta", f: "Al fallo", d: "Drop: bajas el peso y sigues" };
const COLOR_T = { a: AMARILLO, f: ROJO, d: "#A78BFA" };
const TONO = { sube: VERDE, ojo: AMARILLO, baja: AMARILLO, nuevo: "var(--text-3)", neutro: "var(--text-2)" };

/** (22-12) Vigila el final del descanso aunque el entreno esté minimizado (vive en FitApp mientras hay entreno). Al volver tarde
 *  (el móvil bloqueado: ya avisó la notificación) no pita fuera de tiempo, solo quita la barra. */
export function VigiaDescanso({ en, cambiar, toast }) {
  const d = en && en.desc, fin = d ? d.fin : 0;
  useEffect(() => {
    if (!fin) return;
    let t = null;
    const mirar = () => {
      clearTimeout(t);
      const q = fin - Date.now();
      if (q > 0) { t = setTimeout(mirar, Math.min(q, 60000)); return; }
      cambiar(p => (p && p.desc && p.desc.fin === fin ? { ...p, desc: null } : p));
      if (q < -10000) return;
      pitar(); setTimeout(limpiarAvisos, 4000); toast(d.etiqueta === "Temporizador" ? "Tiempo" : "Descanso terminado: a por la siguiente serie");
    };
    mirar();
    const vis = () => { if (document.visibilityState === "visible") mirar(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearTimeout(t); document.removeEventListener("visibilitychange", vis); };
  }, [fin]);   // eslint-disable-line
  return null;
}

export function EntrenoEnMarcha({ est, en, cambiar, cambiarEst, onTerminar, onDescartar, onMinimizar, toast }) {
  const [, tic] = useState(0);
  // { fin, total, ej, etiqueta }: el descanso o el temporizador. (22-12) Va dentro del entreno en marcha: al minimizarlo o si
  // Safari recargaba la página se perdían la cuenta atrás y el cronómetro
  const descanso = en.desc || null, setDescanso = (d) => cambiar(p => ({ ...p, desc: typeof d === "function" ? d(p.desc) : d }));
  const [notas, setNotas] = useState(null);            // ejercicio cuyas notas se editan (altura del asiento…)
  const [taquilla, setTaquilla] = useState(false);     // cambiar el número de taquilla
  const [crono, setCrono] = useState(false);           // la ventana del cronómetro / temporizador
  const cronoEst = en.crono || { corre: false, desde: 0, acum: 0 }, setCronoEst = (c) => cambiar(p => ({ ...p, crono: typeof c === "function" ? c(p.crono || cronoEst) : c }));   // el cronómetro (cuenta hacia arriba)
  const [descansoDe, setDescansoDe] = useState(null);  // ejercicio cuyo descanso se cambia
  const [elegir, setElegir] = useState(null);          // null | "nuevo" | id del ejercicio a sustituir
  const [info, setInfo] = useState(null);
  const [menu, setMenu] = useState(null);
  const [terminar, setTerminar] = useState(false);
  const movil = useMovil();
  const [foco, setFoco] = useState(null);              // (22-12) el ejercicio que está haciendo: la barra de abajo propone su siguiente serie
  const [escribiendo, setEscribiendo] = useState(false);   // con el teclado abierto la barra de abajo se quita
  const tEscribe = useRef(null);                       // la barra vuelve un pelín después: si no, aparecía justo debajo del dedo
  useEffect(() => () => clearTimeout(tEscribe.current), []);
  const [ultMarca, setUltMarca] = useState(null);      // la última serie marcada desde la barra, para deshacerla
  useEffect(() => { const t = setInterval(() => tic(n => n + 1), 1000); return () => clearInterval(t); }, []);
  // pantalla encendida mientras dura el entreno
  useEffect(() => {
    let lock = null, vivo = true;
    const pedir = async () => { try { if (navigator.wakeLock && document.visibilityState === "visible") lock = await navigator.wakeLock.request("screen"); } catch (e) {} };
    pedir(); limpiarAvisos(); const vis = () => { if (vivo && document.visibilityState === "visible") { pedir(); limpiarAvisos(); } };
    document.addEventListener("visibilitychange", vis);
    return () => { vivo = false; document.removeEventListener("visibilitychange", vis); try { lock && lock.release(); } catch (e) {} };
  }, []);
  const cronoSeg = Math.floor((cronoEst.acum + (cronoEst.corre ? Date.now() - cronoEst.desde : 0)) / 1000);

  // cada cambio se aplica sobre el último estado (dos toques seguidos no se pisan)
  const ponEj = (i, fn) => cambiar(p => ({ ...p, ejercicios: p.ejercicios.map((x, j) => j === i ? fn(x) : x) }));
  const ponSerie = (i, k, cambios) => ponEj(i, x => ({ ...x, series: x.series.map((s, j) => j === k ? { ...s, ...cambios } : s) }));
  const anteriores = useRef({});
  const anteriorDe = (ej) => { if (!(ej in anteriores.current)) anteriores.current[ej] = M.ultimaSesion(est, ej, en.inicio); return anteriores.current[ej]; };

  /** Lo que apunta el OK en una serie: solo lo que falta por escribir (c). falta = lo que no se puede suponer. */
  const relleno = (i, k) => {
    const x = en.ejercicios[i], s = x.series[k], e = M.ejercicio(est, x.ej), c = {};
    const ult = anteriorDe(x.ej), idxN = x.series.slice(0, k).filter(y => y.t !== "a").length, prev = ult && s.t !== "a" ? (ult.normales[idxN] || ult.normales[ult.normales.length - 1]) : null;
    if (e.tipo === "cardio") { if (!s.min) c.min = prev && prev.min || 15; return { c }; }
    if (e.tipo === "tiempo") { if (!s.seg) c.seg = prev && prev.seg || 30; return { c }; }
    // (15-12) él: «si le das a OK, que se rellene con el peso y las repeticiones que están puestas del día anterior»:
    // lo que sale en gris en la casilla (kgGuia/repsGuia); si no hay, lo de la serie de arriba o la última vez
    let falta = "";
    if (s.reps == null || s.reps === "") { const r = s.repsGuia || s.objetivo || (prev && prev.reps) || (x.rango ? x.rango[0] : null); if (r) c.reps = r; else falta = "Escribe las repeticiones"; }
    if (s.kg == null || s.kg === "") {
      const arriba = x.series.slice(0, k).reverse().find(y => y.kg != null && y.kg !== "" && y.t !== "a");
      // (22-12) también la ayuda de las asistidas y el lastre: el gris se veía pero el OK no lo apuntaba
      const kg = s.kgGuia != null ? s.kgGuia : arriba && e.tipo !== "corporal" ? arriba.kg : prev && prev.kg ? prev.kg : null;
      if (kg != null) c.kg = Number(kg); else if (e.tipo === "peso") falta = falta || "Escribe el peso de esta serie";
    }
    return { c, falta };
  };
  const marcar = (i, k) => {
    despertarAudio();
    const x = en.ejercicios[i], s = x.series[k], e = M.ejercicio(est, x.ej);
    setFoco(x.id);
    if (s.hecha) {
      ponSerie(i, k, { hecha: false });
      if (descanso && descanso.de === x.id + ":" + k) { setDescanso(null); avisarDescanso(null); }   // (22-12) si la marcó sin querer, tampoco descansa
      return;
    }
    const { c, falta } = relleno(i, k);
    if (falta) { toast(falta); return false; }
    c.hecha = true;
    if (e.tipo === "peso" || e.tipo === "asistido" || e.tipo === "corporal") {
      // (22-12) un cero de más (800 por 80) se quedaba para siempre como récord: se avisa, sin impedirlo
      const kgS = c.kg != null ? c.kg : Number(s.kg) || 0;
      if (e.tipo === "peso" && s.t !== "a") { const max = M.records(est, x.ej, en.inicio).peso; if (max > 0 && kgS > max * 1.6 && kgS - max >= 15) toast("¿" + M.kgTxt(kgS) + " kg? Tu máximo era " + M.kgTxt(max) + ". Si es un error, corrígelo en la casilla"); }
    }
    ponSerie(i, k, c); cambiar(p => ({ ...p, ultima: Date.now() }));
    const seg = x.descanso != null ? x.descanso : (est.ajustes && est.ajustes.descansoDefecto) || 90;
    if (seg > 0 && e.tipo !== "cardio") { const fin = Date.now() + seg * 1000; setDescanso({ fin, total: seg, ej: e.nombre, de: x.id + ":" + k }); avisarDescanso(fin, e.nombre); }
    return true;
  };
  const masTiempo = (sg) => { const fin = Math.max(Date.now() + 50, descanso.fin + sg * 1000); setDescanso(d => ({ ...d, fin, total: sg > 0 ? d.total + sg : d.total })); avisarDescanso(fin, descanso.ej, descanso.etiqueta === "Temporizador"); };
  const saltar = () => { setDescanso(null); avisarDescanso(null); };
  const toca = serieQueToca(en.ejercicios, foco);
  const verFila = (id, k) => setTimeout(() => { const f = document.querySelector('[data-fila="' + id + ":" + k + '"]'); f && f.scrollIntoView({ behavior: "smooth", block: "center" }); }, 60);
  const anadirSerie = (i) => ponEj(i, x => { const u = x.series[x.series.length - 1] || {}; const ll = (v) => v != null && v !== "";
    return { ...x, series: [...x.series, { t: "n", kg: null, reps: null, kgGuia: ll(u.kg) ? u.kg : ll(u.kgGuia) ? u.kgGuia : null, repsGuia: ll(u.reps) ? u.reps : u.repsGuia || null, min: null, km: null, seg: null, hecha: false }] }; });
  const quitarSerie = (i, k) => ponEj(i, x => ({ ...x, series: x.series.filter((_, j) => j !== k) }));
  const mover = (i, d) => cambiar(p => { const l = p.ejercicios.slice(); const j = i + d; if (j < 0 || j >= l.length) return p; [l[i], l[j]] = [l[j], l[i]]; return { ...p, ejercicios: l }; });
  // (22-12) con series ya hechas, quitarlo las borra: se pregunta
  const quitarEj = (i) => { const h = en.ejercicios[i].series.filter(s => s.hecha).length; if (h && !confirm("¿Quitar este ejercicio? " + (h === 1 ? "La serie que ya hiciste se borra." : "Las " + h + " series que ya hiciste se borran."))) return; cambiar(p => ({ ...p, ejercicios: p.ejercicios.filter((_, j) => j !== i) })); };

  const seg = Math.floor((Date.now() - en.inicio) / 1000);
  const hechas = en.ejercicios.reduce((a, x) => a + x.series.filter(M.cuenta).length, 0), total = en.ejercicios.reduce((a, x) => a + x.series.filter(s => s.t !== "a").length, 0);
  const vol = M.volumenEntreno(est, en);

  return (
    <div className="rf-entreno" onPointerDown={despertarAudio} onFocus={ev => { if (ev.target.matches && ev.target.matches("input,textarea")) { clearTimeout(tEscribe.current); setEscribiendo(true); } }} onBlur={() => { clearTimeout(tEscribe.current); tEscribe.current = setTimeout(() => setEscribiendo(false), 250); }}>
      <header style={{ position: "sticky", top: 0, zIndex: 5, background: "var(--header-bg)", backdropFilter: "blur(14px)", borderBottom: "1px solid var(--border)", padding: "calc(10px + env(safe-area-inset-top,0px)) 14px 10px", display: "flex", alignItems: "center", gap: 10 }}>
        <button onClick={onMinimizar} title="Minimizar (el entreno sigue)" style={{ color: "var(--text-2)", padding: 4 }}><Ic n="minimizar" tam={22} /></button>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 800, fontSize: tx(15), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{en.nombre}</div>
          <div className="rf-linea" style={{ fontSize: tx(12), color: "var(--text-3)", fontVariantNumeric: "tabular-nums" }}>{mmss(seg)} · {hechas}/{total} series · {miles(vol)} kg</div>
        </div>
        <button onClick={() => setCrono(true)} title="Cronómetro y temporizador" style={{ color: cronoEst.corre ? NARANJA : "var(--text-2)", padding: 4, display: "flex", alignItems: "center", gap: 4, fontSize: tx(12.5), fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
          <Ic n="reloj" tam={21} />{cronoEst.corre || cronoEst.acum ? mmss(cronoSeg) : ""}</button>
        <Boton tipo="naranja" peque onClick={() => setTerminar(true)}>Terminar</Boton>
      </header>

      <div style={{ padding: "12px 12px calc(" + (movil ? 300 : 120) + "px + env(safe-area-inset-bottom,0px))", display: "flex", flexDirection: "column", gap: 12, maxWidth: 760, margin: "0 auto", width: "100%", boxSizing: "border-box" }}>
        {/* (2-12) él: «que te aparezca el número de taquilla para que no se te olvide» */}
        <button onClick={() => setTaquilla(true)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderRadius: 12, textAlign: "left",
          background: en.taquilla ? NARANJA_SUAVE : "var(--card)", border: "1px solid " + (en.taquilla ? "rgba(255,122,26,.35)" : "var(--border)"), color: en.taquilla ? NARANJA : "var(--text-3)" }}>
          <Ic n="llave" tam={19} /><span style={{ flex: 1, fontWeight: 800, fontSize: tx(14.5) }}>{en.taquilla ? "Taquilla " + en.taquilla : "Apuntar el número de taquilla"}</span><Ic n="lapiz" tam={15} /></button>
        {en.ejercicios.map((x, i) => {
          const e = M.ejercicio(est, x.ej), ult = anteriorDe(x.ej);
          const cols = e.tipo === "cardio" ? ["min", "km"] : e.tipo === "tiempo" ? ["seg"] : e.tipo === "corporal" ? ["kg", "reps"] : ["kg", "reps"];
          const rot = { kg: e.tipo === "asistido" ? "ayuda" : e.tipo === "corporal" ? "+kg" : "kg", reps: "reps", min: "min", km: "km", seg: "seg" };
          let n = 0;
          return (
            <section key={x.id} id={"rf-ej-" + x.id} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: "12px 10px 10px" }}>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8, padding: "0 4px" }}>
                <button onClick={() => setInfo(x.ej)} style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
                  <div style={{ fontWeight: 800, fontSize: tx(15.5), color: NARANJA }}>{e.nombre}</div>
                  <div style={{ fontSize: tx(12), color: "var(--text-3)", marginTop: 2 }}>{x.rango ? x.rango[0] + "-" + x.rango[1] + " reps · " : ""}descanso {mmss(x.descanso || 0)}</div>
                </button>
                <button onClick={() => setMenu(menu === i ? null : i)} style={{ padding: "2px 6px", color: "var(--text-2)", fontSize: 20, lineHeight: 1 }} title="Opciones">⋯</button>
              </div>
              {movil && menu === i && <HojaMenu titulo={e.nombre} onCerrar={() => setMenu(null)} opciones={[
                { ic: "copiar", nombre: "Alternativas", nota: "si no está la máquina", hacer: () => setElegir(x.id) },
                { ic: "info", nombre: "Cómo se hace", hacer: () => setInfo(x.ej) },
                { ic: "reloj", nombre: "Descanso", nota: mmss(x.descanso || 0), hacer: () => setDescansoDe(i) },
                { ic: "nota", nombre: "Notas y asiento", hacer: () => setNotas(x.ej) },
                i > 0 && { ic: "arriba", nombre: "Subir", hacer: () => mover(i, -1) },
                i < en.ejercicios.length - 1 && { ic: "abajo", nombre: "Bajar", hacer: () => mover(i, 1) },
                { ic: "basura", nombre: "Quitar", rojo: true, hacer: () => quitarEj(i) }]} />}
              {!movil && menu === i && <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "8px 4px 0" }}>
                <Boton peque icono="arriba" onClick={() => { mover(i, -1); setMenu(null); }}>Subir</Boton>
                <Boton peque icono="abajo" onClick={() => { mover(i, 1); setMenu(null); }}>Bajar</Boton>
                <Boton peque icono="copiar" onClick={() => { setElegir(x.id); setMenu(null); }}>Alternativas</Boton>
                <Boton peque icono="reloj" onClick={() => { setDescansoDe(i); setMenu(null); }}>Descanso</Boton>
                <Boton peque icono="nota" onClick={() => { setNotas(x.ej); setMenu(null); }}>Notas</Boton>
                <Boton peque tipo="rojo" icono="basura" onClick={() => { quitarEj(i); setMenu(null); }}>Quitar</Boton>
              </div>}
              {x.consejo && <div style={{ margin: "8px 4px 0", fontSize: tx(12.5), lineHeight: 1.45, color: TONO[x.tono] || "var(--text-2)", display: "flex", gap: 6 }}><span style={{ marginTop: 1 }}><Ic n="entrenador" tam={13} /></span><span>{x.consejo}</span></div>}
              {x.nota && <div style={{ margin: "6px 4px 0", fontSize: tx(12.5), color: "var(--text-3)" }}>{x.nota}</div>}
              {(() => { const nt = M.notasDe(est, x.ej); return (
                <button className="rf-notas" onClick={() => setNotas(x.ej)} style={{ margin: "8px 4px 0", display: "flex", alignItems: "center", gap: 6, fontSize: tx(12.5), textAlign: "left", color: nt.asiento || nt.nota ? "var(--text-2)" : "var(--text-3)" }}>
                  <Ic n="nota" tam={14} /><span style={{ flex: 1, minWidth: 0 }}>{nt.asiento ? <><b style={{ color: "var(--text)" }}>Asiento {nt.asiento}</b>{nt.nota ? " · " : ""}</> : null}{nt.nota || (!nt.asiento ? "Notas (altura del asiento…)" : "")}</span></button>); })()}
              <div className="rf-tabla" style={{ marginTop: 10 }}>
                <div className="rf-fila rf-cab"><span>Serie</span><span>Anterior</span>{cols.map(c => <span key={c}>{rot[c]}</span>)}{cols.length === 1 && <span />}<span>RIR</span><span /></div>
                {x.series.map((s, k) => {
                  const num = s.t === "a" ? null : ++n;
                  const prev = ult && s.t !== "a" ? ult.normales[num - 1] : null;
                  const prevTxt = !prev ? "—" : e.tipo === "cardio" ? (prev.min || 0) + " min" : e.tipo === "tiempo" ? (prev.seg || 0) + " s" : (prev.kg ? M.kgTxt(prev.kg) + " × " : "") + (prev.reps || 0);
                  const ph = { kg: s.kgGuia != null ? M.kgTxt(s.kgGuia) : prev && prev.kg ? M.kgTxt(prev.kg) : "", reps: s.repsGuia ? String(s.repsGuia) : s.objetivo ? String(s.objetivo) : prev ? String(prev.reps || "") : "", min: prev && prev.min ? String(prev.min) : "", km: "", seg: prev && prev.seg ? String(prev.seg) : "" };
                  return (
                    <div key={k} data-fila={x.id + ":" + k} className={"rf-fila" + (s.hecha ? " hecha" : movil && i === toca.i && k === x.series.findIndex(y => !y.hecha) ? " toca" : "")}>
                      <button onClick={() => { const t = SIG[s.t || "n"]; ponSerie(i, k, { t }); if (movil) toast(QUE_TIPO[t]); }} title="Tipo de serie: normal, aproximación (A), al fallo (F), drop (D)"
                        style={{ fontWeight: 800, color: COLOR_T[s.t] || "var(--text)", borderRadius: 8, padding: "6px 0" }}>{ETIQ[s.t] || num}</button>
                      <span style={{ color: "var(--text-3)", fontSize: tx(12.5), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{prevTxt}</span>
                      {cols.map(c => <EntradaNum key={c} data-casilla={x.id + ":" + k + ":" + c} tipo={c} valor={s[c] === "" ? null : s[c]} placeholder={ph[c]} aria-label={rot[c] + " de la serie " + (num || "de aproximación")} onCambio={v => ponSerie(i, k, { [c]: v })} />)}
                      {cols.length === 1 && <span />}
                      <input inputMode="numeric" value={s.rir == null ? "" : s.rir} placeholder="–" onChange={ev => { const v = ev.target.value; ponSerie(i, k, { rir: v === "" ? null : isNaN(+v) ? s.rir : Math.max(0, Math.min(10, +v)) }); }} className="rf-num rf-rir" />
                      <button onClick={() => marcar(i, k)} className="rf-check" title={s.hecha ? "Desmarcar" : "Serie hecha"} style={{ background: s.hecha ? VERDE : "var(--card-2)", color: s.hecha ? "#04150a" : "var(--text-3)" }}><Ic n="check" tam={18} grueso={3} /></button>
                    </div>);
                })}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <Boton peque icono="mas" onClick={() => anadirSerie(i)} style={{ flex: 1 }}>Añadir serie</Boton>
                {x.series.length > 1 && <Boton peque tipo="nada" onClick={() => quitarSerie(i, x.series.length - 1)}>Quitar la última</Boton>}
              </div>
            </section>);
        })}
        <Boton icono="mas" onClick={() => setElegir("nuevo")} style={{ background: NARANJA_SUAVE, color: NARANJA, border: "1px solid rgba(255,122,26,.35)" }}>Añadir ejercicio</Boton>
        <textarea value={en.nota || ""} onChange={ev => { const v = ev.target.value; cambiar(p => ({ ...p, nota: v })); }} placeholder="Notas del entreno (cómo te has sentido, molestias, la máquina que no había…)"
          style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 12, color: "var(--text)", fontSize: tx(15), minHeight: 70, fontFamily: "inherit", resize: "vertical" }} />
        <Boton tipo="rojo" onClick={() => setTerminar("cancelar")}>Cancelar entreno</Boton>
      </div>

      {movil && !escribiendo && <BarraSerie est={est} en={en} foco={foco} setFoco={setFoco} relleno={relleno} ponSerie={ponSerie} verFila={verFila} ultMarca={ultMarca}
        hacer={(i, k) => { if (marcar(i, k)) setUltMarca({ id: en.ejercicios[i].id, k }); }} deshacer={(i, k) => { marcar(i, k); setUltMarca(null); }}
        descanso={descanso} masTiempo={masTiempo} saltar={saltar} onTerminar={() => setTerminar(true)} onAnadir={() => setElegir("nuevo")} anteriorDe={anteriorDe} />}
      {descanso && !movil && (() => { const q = Math.max(0, (descanso.fin - Date.now()) / 1000); return (
        <div className="rf-descanso">
          <div style={{ position: "absolute", left: 0, top: 0, height: 3, width: (100 - q / descanso.total * 100) + "%", background: NARANJA, transition: "width 1s linear" }} />
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: tx(11.5), color: "var(--text-3)", fontWeight: 700, textTransform: "uppercase" }}>{descanso.etiqueta || "Descanso"}</div><div style={{ fontSize: 26, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{mmss(q)}</div></div>
          <Boton peque onClick={() => masTiempo(-15)}>−15</Boton>
          <Boton peque onClick={() => masTiempo(15)}>+15</Boton>
          <Boton peque tipo="naranja" onClick={saltar}>Saltar</Boton>
        </div>); })()}

      {elegir && <EligeEjercicio est={est} parecidoA={elegir !== "nuevo" ? ((en.ejercicios || []).find(y => y.id === elegir) || {}).ej : null} onCerrar={() => setElegir(null)} onElegir={(id) => {
        const nuevo = M.ejercicioParaEntreno(est, id);
        if (elegir === "nuevo") cambiar(p => ({ ...p, ejercicios: [...p.ejercicios, nuevo] }));
        else cambiar(p => ({ ...p, ejercicios: p.ejercicios.flatMap(x => {
          if (x.id !== elegir) return [x];
          const tipo = M.ejercicio(est, id).tipo, mismo = tipo === M.ejercicio(est, x.ej).tipo, hechas = x.series.filter(s => s.hecha), quedan = Math.max(1, x.series.length - hechas.length);
          const series = nuevo.series.length >= quedan ? (hechas.length ? nuevo.series.slice(0, quedan) : nuevo.series) : x.series.slice(-quedan).map(s => ({ t: s.t, kg: null, reps: null, kgGuia: null, repsGuia: null, hecha: false }));
          const otro = { ...nuevo, re: x.re, rango: mismo ? x.rango || nuevo.rango : nuevo.rango, descanso: mismo ? x.descanso : nuevo.descanso, series };
          // (22-12) si ya habías hecho series del primero (se ocupó la máquina a mitad), se quedan apuntadas: antes se borraban
          return hechas.length ? [{ ...x, series: hechas }, { ...otro, re: undefined }] : [otro];
        }) }));
        setElegir(null);
      }} />}
      {info && <InfoEjercicio est={est} id={info} onCerrar={() => setInfo(null)} cambiarEst={cambiarEst} />}
      {notas && <NotasEjercicio est={est} id={notas} cambiarEst={cambiarEst} onCerrar={() => setNotas(null)} />}
      {taquilla && <Pregunta titulo="Número de taquilla" texto="Te lo recuerdo al terminar." inicial={en.taquilla || ""} numerico placeholder="23"
        onCerrar={() => setTaquilla(false)} onAceptar={(v) => { cambiar(p => ({ ...p, taquilla: v })); setTaquilla(false); }} />}
      {descansoDe != null && en.ejercicios[descansoDe] && <ElegirTiempo titulo={"Descanso · " + M.ejercicio(est, en.ejercicios[descansoDe].ej).nombre} inicial={en.ejercicios[descansoDe].descanso || 90}
        aceptar="Guardar" onCerrar={() => setDescansoDe(null)} onElegir={(sg) => { ponEj(descansoDe, y => ({ ...y, descanso: sg })); setDescansoDe(null); }} />}
      {crono && <Ventana titulo="Cronómetro" onCerrar={() => setCrono(false)} ancho={440}>
        <div style={{ textAlign: "center", fontSize: 48, fontWeight: 800, fontVariantNumeric: "tabular-nums", color: cronoEst.corre ? NARANJA : "var(--text)" }}>{mmss(cronoSeg)}</div>
        <div style={{ display: "flex", gap: 8 }}>
          <Boton tipo="naranja" icono={cronoEst.corre ? "pausa" : "play"} style={{ flex: 1 }} onClick={() => { despertarAudio(); setCronoEst(c => c.corre ? { corre: false, desde: 0, acum: c.acum + Date.now() - c.desde } : { ...c, corre: true, desde: Date.now() }); }}>{cronoEst.corre ? "Pausar" : cronoSeg ? "Seguir" : "Empezar"}</Boton>
          <Boton style={{ flex: 1 }} onClick={() => setCronoEst({ corre: false, desde: 0, acum: 0 })} disabled={!cronoSeg && !cronoEst.corre}>Poner a cero</Boton>
        </div>
        <div style={{ borderTop: "1px solid var(--border)", paddingTop: 12, fontSize: tx(13), fontWeight: 700, color: "var(--text-2)" }}>Temporizador (cuenta atrás, con pitido al acabar)</div>
        <SelectorTiempo inicial={60} boton="Empezar" onElegir={(sg) => { despertarAudio(); const fin = Date.now() + sg * 1000; setDescanso({ fin, total: sg, ej: "", etiqueta: "Temporizador" }); avisarDescanso(fin, null, true); setCrono(false); }} />
      </Ventana>}
      {/* (1-12) él: «que se pueda cancelar un entrenamiento sin necesidad de guardarlo… debería poner cancelar entreno».
          La ventana de Terminar lleva también «Cancelar entreno», con un segundo paso para no borrarlo sin querer. */}
      {terminar === true && <Ventana titulo="¿Terminar el entreno?" onCerrar={() => setTerminar(false)} pie={<>
        <Boton onClick={() => setTerminar(false)} style={{ flex: 1 }}>Seguir</Boton>
        <Boton tipo="naranja" onClick={() => { setTerminar(false); avisarDescanso(null); onTerminar(); }} style={{ flex: 1 }} disabled={!hechas}>Terminar y guardar</Boton></>}>
        {en.taquilla && <Recordatorio taquilla={en.taquilla} />}
        <div style={{ fontSize: tx(14), color: "var(--text-2)", lineHeight: 1.5 }}>
          {hechas ? <>Llevas <b style={{ color: "var(--text)" }}>{hechas}</b> {hechas === 1 ? "serie hecha" : "series hechas"} en {mmss((M.finDe(en) - en.inicio) / 1000)}{Date.now() - M.finDe(en) > 60000 ? " (se cuenta hasta tu última serie)" : ""}.{hechas < total ? " Las " + (total - hechas) + " que no marcaste no se guardan." : ""}</> : "No has marcado ninguna serie: márcalas con el check para que cuenten."}
        </div>
        <Boton tipo="rojo" icono="basura" onClick={() => setTerminar("cancelar")} style={{ width: "100%", marginTop: 14 }}>Cancelar entreno sin guardar</Boton>
      </Ventana>}
      {terminar === "cancelar" && <Ventana titulo="¿Cancelar el entreno?" onCerrar={() => setTerminar(false)} pie={<>
        <Boton onClick={() => setTerminar(false)} style={{ flex: 1 }}>Seguir entrenando</Boton>
        <Boton tipo="rojo" onClick={() => { setTerminar(false); avisarDescanso(null); onDescartar(); }} style={{ flex: 1 }}>Sí, cancelar</Boton></>}>
        <div style={{ fontSize: tx(14), color: "var(--text-2)", lineHeight: 1.5 }}>
          No se guarda nada de este entreno{hechas ? <> (las <b style={{ color: "var(--text)" }}>{hechas}</b> series marcadas también se borran)</> : ""}. Ni el historial, ni el progreso, ni los récords lo verán.
        </div>
      </Ventana>}
    </div>);
}

/** Un número con − y + a los lados. Mantener pulsado sigue sumando; tocar el número abre el teclado en su casilla de la lista. */
function Pasos({ valor, nombre, paso, max, onCambio, onEscribir }) {
  const ref = useRef({}); ref.current.valor = valor; ref.current.poner = (d) => { if (d < 0 && ref.current.valor == null) return; const v = ref.current.valor || 0, p = typeof paso === "function" ? paso(v, d) : paso; const n = Math.max(0, Math.min(max, Math.round((v + d * p) * 100) / 100)); ref.current.valor = n; onCambio(n); };
  const parar = () => { clearTimeout(ref.current.t); clearInterval(ref.current.i); };
  useEffect(() => parar, []);
  const boton = (d) => <button type="button" className="rf-mas" aria-label={(d > 0 ? "Más " : "Menos ") + nombre} onContextMenu={e => e.preventDefault()}
    onPointerDown={() => { parar(); ref.current.largo = false; ref.current.t = setTimeout(() => { ref.current.largo = true; ref.current.i = setInterval(() => ref.current.poner(d), 110); }, 420); }}
    onPointerUp={parar} onPointerLeave={parar} onPointerCancel={parar} onClick={() => { if (ref.current.largo) { ref.current.largo = false; return; } ref.current.poner(d); }}><Ic n={d > 0 ? "mas" : "menos"} tam={22} grueso={2.6} /></button>;
  return <div className="rf-pasos">{boton(-1)}
    <button type="button" onClick={onEscribir} aria-label={"Escribir " + nombre} className="rf-pasos-n"><b>{valor == null ? "—" : M.kgTxt(valor) || "0"}</b><span>{nombre}</span></button>{boton(1)}</div>;
}

/** Qué ejercicio va ahora: el que está haciendo; si ya lo acabó, el siguiente con series; al abrir, el último que empezó. */
function serieQueToca(ejs, foco) {
  const pend = ejs.map((x, i) => i).filter(i => ejs[i].series.some(s => !s.hecha));
  let base = ejs.findIndex(x => x.id === foco);
  if (base < 0) { ejs.forEach((x, i) => { if (x.series.some(s => s.hecha)) base = i; }); if (base < 0) base = 0; }
  const sig = pend.find(j => j > base);
  return { pend, i: !pend.length ? -1 : pend.includes(base) ? base : sig != null ? sig : pend[0] };
}

/** (22-12) El móvil en una mano, entre serie y serie: abajo, al alcance del pulgar, la serie que toca con lo de la última vez ya
 *  puesto. Un toque la apunta y empieza el descanso; los kilos y las repeticiones se cambian con − y +. Es la misma serie que la
 *  de la lista (que sigue igual): lo que se toca aquí se ve allí. En el PC no sale. */
function BarraSerie({ est, en, foco, setFoco, relleno, ponSerie, hacer, deshacer, ultMarca, verFila, descanso, masTiempo, saltar, onTerminar, onAnadir, anteriorDe }) {
  const ultimoToque = useRef(0), mover = useRef(false);
  const ejs = en.ejercicios, { i, pend } = serieQueToca(ejs, foco);
  const x = i >= 0 ? ejs[i] : null, k = x ? x.series.findIndex(s => !s.hecha) : -1, s = x ? x.series[k] : null, e = x ? M.ejercicio(est, x.ej) : null;
  useEffect(() => { if (mover.current && x) { mover.current = false; verFila(x.id, k); } }, [x && x.id, k]);   // eslint-disable-line
  const salta = (d) => { const p = pend.indexOf(i), j = pend[(p + d + pend.length) % pend.length]; mover.current = true; setFoco(ejs[j].id); };
  const im = ultMarca ? ejs.findIndex(y => y.id === ultMarca.id) : -1, sePuede = im >= 0 && ejs[im].series[ultMarca.k] && ejs[im].series[ultMarca.k].hecha;
  const q = descanso ? Math.max(0, (descanso.fin - Date.now()) / 1000) : 0;
  const filaDescanso = descanso && <div className="rf-barra-descanso">
    <div style={{ position: "absolute", left: 0, top: 0, height: 3, width: (100 - q / descanso.total * 100) + "%", background: NARANJA, transition: "width 1s linear" }} />
    <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "baseline", gap: 8 }}><b style={{ fontSize: 26, fontVariantNumeric: "tabular-nums", color: NARANJA }}>{mmss(q)}</b><span style={{ fontSize: tx(13), color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis" }}>{descanso.etiqueta === "Temporizador" ? "tiempo" : "descanso"}</span></span>
    <button type="button" onClick={() => masTiempo(-15)} aria-label="15 segundos menos">−15</button><button type="button" onClick={() => masTiempo(15)} aria-label="15 segundos más">+15</button><button type="button" onClick={saltar} style={{ color: NARANJA }}>Saltar</button></div>;
  const botonDeshacer = sePuede && <button type="button" className="rf-deshacer" onClick={() => { mover.current = true; deshacer(im, ultMarca.k); }} title="Deshacer la última serie" aria-label="Deshacer la última serie"><Ic n="deshacer" tam={22} /></button>;
  if (!x) return <div className="rf-barra">{filaDescanso}
    <div className="rf-barra-fila">{botonDeshacer}{ejs.length ? <button type="button" className="rf-hecha" onClick={onTerminar}><Ic n="check" tam={22} grueso={3} />Todo hecho: terminar</button>
      : <button type="button" className="rf-hecha" onClick={onAnadir}><Ic n="mas" tam={22} grueso={3} />Añadir el primer ejercicio</button>}</div></div>;
  const { c, falta } = relleno(i, k), v = { ...s, ...c }, num = (n) => (n == null || n === "" ? null : Number(n));
  const normales = x.series.filter(y => y.t !== "a").length, nS = x.series.slice(0, k + 1).filter(y => y.t !== "a").length;
  const ult = anteriorDe(x.ej), prev = ult && s.t !== "a" ? ult.normales[nS - 1] : null;
  const escribir = (col) => { const el = document.querySelector('[data-casilla="' + x.id + ":" + k + ":" + col + '"]'); if (el) { el.focus(); el.select && el.select(); } };
  const pasoKg = (n, d) => (n < 20 || (n === 20 && d < 0) ? 1 : 2.5);
  const pon = (col) => (n) => ponSerie(i, k, { [col]: n });
  const conKg = e.tipo === "peso" || e.tipo === "asistido" || (e.tipo === "corporal" && num(v.kg) > 0);
  const campos = e.tipo === "cardio" ? [["min", "min", 1, 600]] : e.tipo === "tiempo" ? [["seg", "segundos", 5, 3600]] : [...(conKg ? [["kg", e.tipo === "asistido" ? "kg de ayuda" : e.tipo === "corporal" ? "kg de lastre" : "kg", pasoKg, 999]] : []), ["reps", "reps", 1, 200]];
  return <div className="rf-barra">
    {filaDescanso}
    <div className="rf-barra-fila" style={{ gap: 4 }}>
      {pend.length > 1 && <button type="button" className="rf-ir" onClick={() => salta(-1)} aria-label="Ejercicio anterior"><Ic n="izq" tam={22} /></button>}
      <button type="button" onClick={() => verFila(x.id, k)} style={{ flex: 1, minWidth: 0, textAlign: pend.length > 1 ? "center" : "left", minHeight: 44 }}>
        <div style={{ fontWeight: 800, fontSize: tx(15), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.nombre}</div>
        <div style={{ fontSize: tx(13), color: "var(--text-2)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.t === "a" ? "Aproximación" : "Serie " + nS + " de " + normales}{prev && (e.tipo === "peso" || e.tipo === "asistido" || e.tipo === "corporal") ? " · última vez " + (prev.kg ? M.kgTxt(prev.kg) + " × " : "") + (prev.reps || 0) : ""}</div></button>
      {pend.length > 1 && <button type="button" className="rf-ir" onClick={() => salta(1)} aria-label="Ejercicio siguiente"><Ic n="der" tam={22} /></button>}
    </div>
    <div className="rf-barra-fila">{campos.map(([col, nombre, paso, max]) => <Pasos key={x.id + k + col} valor={num(v[col])} nombre={nombre} paso={paso} max={max} onCambio={pon(col)} onEscribir={() => escribir(col)} />)}</div>
    <div className="rf-barra-fila">{botonDeshacer}
      <button type="button" className="rf-hecha" onClick={() => {
        // dos toques seguidos (la mano mojada, el móvil lento) no apuntan dos series
        const t = Date.now(); if (t - ultimoToque.current < 700) return; ultimoToque.current = t;
        if (falta) { escribir(falta.includes("peso") ? "kg" : "reps"); return; }
        mover.current = true; hacer(i, k); }}><Ic n="check" tam={22} grueso={3} />{falta ? (falta.includes("peso") ? "Pon el peso" : "Pon las repeticiones") : "Serie hecha"}</button></div>
  </div>;
}

/** (2-12) el aviso de la taquilla al terminar: grande, para que no se olvide. */
export function Recordatorio({ taquilla }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 12, background: NARANJA_SUAVE, border: "1px solid rgba(255,122,26,.4)", color: NARANJA }}>
    <Ic n="llave" tam={26} /><div><div style={{ fontSize: tx(12), fontWeight: 700, textTransform: "uppercase", letterSpacing: ".04em" }}>No te olvides</div><div style={{ fontSize: 22, fontWeight: 800 }}>Taquilla {taquilla}</div></div></div>;
}

const TIEMPOS = [30, 45, 60, 90, 120, 150, 180, 240, 300];
const soloDigitos = (t) => String(t).split("").filter(c => c >= "0" && c <= "9").join("");
/** Elegir un tiempo: botones rápidos o minutos y segundos a mano. */
function SelectorTiempo({ inicial = 90, boton = "Empezar", onElegir }) {
  const [m, setM] = useState(String(Math.floor(inicial / 60))), [sg, setSg] = useState(String(inicial % 60));
  const total = (Number(m) || 0) * 60 + (Number(sg) || 0);
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 6 }}>
      {TIEMPOS.map(t => <Boton key={t} peque onClick={() => onElegir(t)} style={{ padding: "10px 0", fontSize: tx(14) }}>{mmss(t)}</Boton>)}
    </div>
    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
      <Entrada inputMode="numeric" value={m} onChange={e => setM(soloDigitos(e.target.value))} style={{ textAlign: "center" }} /><span style={{ color: "var(--text-3)" }}>min</span>
      <Entrada inputMode="numeric" value={sg} onChange={e => setSg(soloDigitos(e.target.value))} style={{ textAlign: "center" }} /><span style={{ color: "var(--text-3)" }}>s</span>
      <Boton tipo="naranja" disabled={total <= 0} onClick={() => onElegir(total)}>{boton}</Boton>
    </div>
  </div>;
}
function ElegirTiempo({ titulo, inicial, onElegir, onCerrar, aceptar }) {
  return <Ventana titulo={titulo} onCerrar={onCerrar} ancho={440}>
    <div style={{ fontSize: tx(13), color: "var(--text-2)" }}>Ahora: <b style={{ color: "var(--text)" }}>{mmss(inicial)}</b>. Se queda para el resto de este entreno.</div>
    <SelectorTiempo inicial={inicial} boton={aceptar} onElegir={onElegir} />
  </Ventana>;
}

/** La tarjeta del final: duración, volumen, récords y lo que vio el entrenador. */
export function ResumenEntreno({ est, en, onCerrar }) {
  const recs = M.recordsNuevos(est, en), notas = M.analisisEntreno(est, en);
  return (
    <Ventana titulo="Entreno guardado" onCerrar={onCerrar} pie={<Boton tipo="naranja" onClick={onCerrar} style={{ flex: 1 }}>Listo</Boton>}>
      {en.taquilla && <Recordatorio taquilla={en.taquilla} />}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
        {[["Duración", M.duracionMin(en) + " min"], ["Volumen", miles(M.volumenEntreno(est, en)) + " kg"], ["Series", M.seriesEntreno(en)]].map(([a, b]) =>
          <div key={a} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 10 }}><div style={{ fontSize: tx(11), color: "var(--text-3)", fontWeight: 700, textTransform: "uppercase" }}>{a}</div><div style={{ fontSize: 19, fontWeight: 800 }}>{b}</div></div>)}
      </div>
      {recs.length > 0 && <div style={{ background: VERDE_SUAVE, border: "1px solid rgba(34,197,94,.35)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 6 }}>
        <b style={{ color: VERDE, display: "flex", gap: 6, alignItems: "center" }}><Ic n="trofeo" tam={16} /> {recs.length === 1 ? "Récord nuevo" : recs.length + " récords nuevos"}</b>
        {recs.map(r => <div key={r.ej} style={{ fontSize: tx(13.5) }}><b>{r.nombre}</b>: {r.que.join(", ")}</div>)}
      </div>}
      {notas.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <b style={{ fontSize: tx(13), color: "var(--text-2)" }}>Lo que ha visto tu entrenador</b>
        {notas.map((t, i) => <div key={i} style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.45 }}>· {t}</div>)}
      </div>}
      {!recs.length && !notas.length && <div style={{ fontSize: tx(14), color: "var(--text-2)" }}>Apuntado. La próxima vez, al empezar, cada ejercicio te dirá qué peso poner.</div>}
    </Ventana>);
}
