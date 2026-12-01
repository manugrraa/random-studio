/* v3.40.6: el marcador del uso de Claude (lo gastado del plan en la ventana de 5 h y en la semana), para ir dosificando
 * cuántas historias pedir. En el escritorio lo lee de su Claude (cada 10 min, o al pulsarlo); en el móvil, del estado
 * que publican los equipos (UsoClaude con «uso»). Verde: vas bien · ámbar: con calma · rojo: casi en el límite. */
import React from "react";
import ReactDOM from "react-dom";
import { IaPerfilPanel } from "./modulos";
import { PERFILES, perfilActual } from "./perfiles";
const { useState, useEffect } = React;

const color = (p) => p >= 85 ? "var(--red)" : p >= 60 ? "#F59E0B" : "var(--green)";
function cuando(ms) {
  if (!ms) return "";
  const d = new Date(ms), hoy = new Date();
  const h = d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === hoy.toDateString()) return "hoy a las " + h;
  return d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric" }) + " a las " + h;
}
/** Lo que conviene hacer según lo que queda (para el título al pasar el ratón). */
function consejo(u) {
  const s = (u.semana && u.semana.pct) || 0, c = (u.cinco && u.cinco.pct) || 0;
  if (s >= 90 || c >= 95) return "Casi sin margen: mejor no pedir historias nuevas hasta que se restablezca.";
  if (s >= 70) return "Queda poco de la semana: pide solo las historias que más te importen.";
  if (c >= 80) return "La ventana de 5 h va alta: lo que pidas ahora puede pararse un rato (sigue solo después).";
  return "Hay margen: puedes pedir historias con tranquilidad.";
}

/** En la barra lateral: una fila por ventana, con la barra estirada al ancho que haya (nunca se sale). */
function FilaLateral({ nombre, v }) {
  if (!v) return null;
  return (
    <span style={{ display: "grid", gridTemplateColumns: "44px 1fr 34px", alignItems: "center", gap: 6, width: "100%" }}>
      <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text-3)" }}>{nombre}</span>
      <span style={{ height: 5, borderRadius: 4, background: "var(--border)", overflow: "hidden", display: "block" }}>
        <span style={{ display: "block", height: "100%", width: v.pct + "%", background: color(v.pct), borderRadius: 4 }} />
      </span>
      <span style={{ fontSize: 11, fontWeight: 700, color: color(v.pct), fontVariantNumeric: "tabular-nums", textAlign: "right" }}>{v.pct}%</span>
    </span>);
}

function Barra({ nombre, v }) {
  if (!v) return null;
  return (
    <span style={{ display: "flex", alignItems: "center", gap: 5 }}>
      <span style={{ fontSize: 10.5, fontWeight: 700, color: "var(--text-3)" }}>{nombre}</span>
      <span style={{ width: 34, height: 6, borderRadius: 4, background: "var(--border)", overflow: "hidden", display: "block" }}>
        <span style={{ display: "block", height: "100%", width: v.pct + "%", background: color(v.pct), borderRadius: 4 }} />
      </span>
      <span style={{ fontSize: 11.5, fontWeight: 700, color: color(v.pct), fontVariantNumeric: "tabular-nums" }}>{v.pct}%</span>
    </span>);
}

/** El marcador. Sin «uso», lo lee él solo de este equipo (escritorio). */
export function UsoClaude({ uso, compacto, lateral, toast }) {
  const propio = uso === undefined;
  const [u, setU] = useState(null);
  const [eligiendo, setEligiendo] = useState(false);   // (30-11) el panel de la cuenta de Claude de este perfil
  const [leyendo, setLeyendo] = useState(false);
  const leer = async (forzar) => {
    if (!window.studioFS || !window.studioFS.claudeUso) return;
    setLeyendo(true);
    try { setU(await window.studioFS.claudeUso(forzar)); } catch (e) {} finally { setLeyendo(false); }
  };
  useEffect(() => {
    if (!propio) return;
    leer(false);
    const t = setInterval(() => leer(false), 10 * 60000);
    return () => clearInterval(t);
  }, [propio]);
  const d0 = propio ? u : uso;
  if (!d0 || (!d0.ok && propio && !d0.error)) return null;
  // (30-11, él: «que al pulsar en uso de Claude, en cada perfil, pueda elegir la cuenta de Claude de ese perfil»):
  // en la barra lateral se ve el uso de la cuenta que usa EL PERFIL en el que estás (si este equipo la tiene)
  const perfil = lateral && propio ? (PERFILES.find(x => x.id === perfilActual()) || null) : null;
  const delPerfil = perfil && perfil.ia && d0.cuentas && d0.cuentas[perfil.ia];
  const d = delPerfil && delPerfil.ok ? { ...d0, ok: true, cuenta: perfil.ia, cinco: delPerfil.cinco, semana: delPerfil.semana } : d0;
  const titulo = d.ok
    ? "Uso de Claude" + (d.cuenta ? " (cuenta «" + d.cuenta + "»)" : "") + "\n· 5 horas: " + (d.cinco ? d.cinco.pct + "% (se restablece " + cuando(d.cinco.reinicio) + ")" : "—")
      + "\n· Semana: " + (d.semana ? d.semana.pct + "% (se restablece " + cuando(d.semana.reinicio) + ")" : "—")
      + "\n\n" + consejo(d) + (propio ? (lateral ? "\n\nPulsa para elegir la cuenta de Claude de este perfil." : "\n\nPulsa para actualizar.") : "")
    : "Uso de Claude: " + (d.error || "no disponible");
  if (lateral) {
    // plegada: solo el porcentaje más alto, con su color; desplegada: «Claude» y una fila por ventana
    const max = d.ok ? Math.max((d.cinco && d.cinco.pct) || 0, (d.semana && d.semana.pct) || 0) : null;
    return (<>
      <button onClick={() => { if (propio) { setEligiendo(true); leer(true); } }} title={titulo} className="uso-claude"
        style={{ display: "flex", flexDirection: compacto ? "row" : "column", alignItems: compacto ? "center" : "stretch", gap: 3, width: "100%",
          opacity: leyendo ? 0.6 : 1, cursor: propio ? "pointer" : "default", padding: "3px 6px", margin: "0 -6px", borderRadius: 7 }}>
        {compacto
          ? <span style={{ fontSize: 10.5, fontWeight: 800, color: max == null ? "var(--text-3)" : color(max), margin: "0 auto", fontVariantNumeric: "tabular-nums" }}>{max == null ? "—" : max + "%"}</span>
          : <>
              <span style={{ fontSize: 12, fontWeight: 600, color: "var(--text-2)", textAlign: "left" }}>Uso de Claude{d.cuenta ? <span style={{ color: "var(--text-3)", fontWeight: 500 }}> · {d.cuenta}</span> : null}</span>
              {d.ok ? <><FilaLateral nombre="5 h" v={d.cinco} /><FilaLateral nombre="Semana" v={d.semana} /></>
                : <span style={{ fontSize: 11, color: "var(--text-3)", textAlign: "left" }}>sin datos</span>}
            </>}
      </button>
      {eligiendo && <ElegirClaude uso={d0} perfil={perfil} leyendo={leyendo} onActualizar={() => leer(true)} onCerrar={() => setEligiendo(false)} toast={toast} />}
    </>);
  }
  return (
    <button onClick={() => propio && leer(true)} title={titulo} className="uso-claude"
      style={{ display: "flex", alignItems: "center", gap: 9, background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 11,
            padding: "6px 10px", opacity: leyendo ? 0.6 : 1, cursor: propio ? "pointer" : "default", whiteSpace: "nowrap" }}>
      <span style={{ fontSize: 12, fontWeight: 700, color: "var(--gold)" }}>Claude</span>
      {d.ok ? <><Barra nombre="5h" v={d.cinco} />{!compacto && <Barra nombre="Semana" v={d.semana} />}</>
        : <span style={{ fontSize: 11, color: "var(--text-3)" }}>sin datos</span>}
    </button>);
}

/** (30-11) Al pulsar el marcador de la barra lateral: la cuenta de Claude de ESTE perfil y lo gastado de cada cuenta. */
function ElegirClaude({ uso, perfil, leyendo, onActualizar, onCerrar, toast }) {
  const [, setVuelta] = useState(0);
  const cuentas = Object.entries((uso && uso.cuentas) || {});
  const cap = (n) => n.charAt(0).toUpperCase() + n.slice(1);
  // (1-12) a la raíz de la página: dentro de la barra lateral quedaba atrapado en su capa y lo de la zona principal (botones,
  // porcentajes) se pintaba ENCIMA del recuadro
  return ReactDOM.createPortal(
    <div onClick={onCerrar} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div onClick={e => e.stopPropagation()} style={{ width: "min(460px, 100%)", display: "flex", flexDirection: "column", gap: 14, padding: 18, borderRadius: 16, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <b style={{ fontSize: 15, flex: 1 }}>Claude de {perfil ? perfil.nombre : "este perfil"}</b>
          <button onClick={onCerrar} style={{ fontSize: 16, color: "var(--text-3)" }} title="Cerrar">✕</button>
        </div>
        {perfil ? <IaPerfilPanel key={perfil.id} toast={(t) => { setVuelta(v => v + 1); if (toast) toast(t); }} />
          : <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Entra en un perfil para elegir su cuenta.</div>}
        {cuentas.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, borderTop: "1px solid var(--border)", paddingTop: 12 }}>
            <div style={{ display: "flex", alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)", flex: 1 }}>Lo gastado de cada cuenta</span>
              <button onClick={onActualizar} disabled={leyendo} style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)", opacity: leyendo ? .5 : 1 }}>{leyendo ? "Mirando…" : "↻ Actualizar"}</button>
            </div>
            {cuentas.map(([n, x]) => (
              <div key={n} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700 }}>{cap(n)}{perfil && perfil.ia === n ? <span style={{ color: "var(--gold)" }}> · la de este perfil</span> : null}</span>
                {x.ok ? <><FilaLateral nombre="5 h" v={x.cinco} /><FilaLateral nombre="Semana" v={x.semana} /></>
                  : <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>sin datos{x.error ? ": " + x.error : ""}</span>}
              </div>))}
          </div>)}
      </div>
    </div>, document.body);
}

/** Del estado de los equipos, el uso más reciente (el de la cuenta que se está gastando). */
export function usoDeEquipos(equipos) {
  return (equipos || []).map(e => e.datos && e.datos.claudeUso).filter(u => u && u.ok).sort((a, b) => b.cuando - a.cuando)[0] || null;
}

/** (4.11.0) El uso de CADA cuenta de Claude, juntando lo que publican los equipos (de cada cuenta, el dato más nuevo). */
export function usoPorCuenta(equipos) {
  const m = {};
  for (const e of equipos || []) {
    const u = e.datos && e.datos.claudeUso;
    if (!u || !u.cuentas) continue;
    for (const [n, x] of Object.entries(u.cuentas)) if (!m[n] || (u.cuando || 0) > m[n].cuando) m[n] = { ...x, cuando: u.cuando || 0 };
  }
  return m;
}
export function UsoCuentas({ equipos }) {
  const m = usoPorCuenta(equipos);
  const activas = new Set((equipos || []).map(e => e.datos && e.datos.claudeCuentas && e.datos.claudeCuentas.activa).filter(Boolean));
  const nombres = Object.keys(m).sort();
  if (!nombres.length) return null;
  return (
    <div className="rs-card" style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12 }}>
      <div className="rs-kicker">Cuentas de Claude</div>
      {nombres.map(n => {
        const x = m[n];
        return (
          <div key={n} style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <b style={{ minWidth: 80, color: activas.has(n) ? "var(--gold)" : "var(--text)" }}>{n}</b>
            {x.ok ? <><Barra nombre="5h" v={x.cinco} /><Barra nombre="Semana" v={x.semana} /></> : <span style={{ fontSize: 12, color: "var(--text-3)" }}>sin datos{x.error ? " (" + x.error + ")" : ""}</span>}
            <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>
              {x.limiteHasta > Date.now() ? "en el límite: vuelve " + cuando(x.limiteHasta)
                : x.ok && x.cinco ? "5 h: se restablece " + cuando(x.cinco.reinicio) + (x.semana ? " · semana: " + cuando(x.semana.reinicio) : "") : ""}
            </span>
            {activas.has(n) && <span className="rs-chip" style={{ color: "var(--gold)" }}>en uso</span>}
          </div>);
      })}
    </div>);
}
