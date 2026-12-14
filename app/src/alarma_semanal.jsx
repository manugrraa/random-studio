/* (14-12) LA REVISIÓN SEMANAL DE RANDOMHISTORIAS. Él: «los lunes por la mañana un aviso al móvil… hasta que no le dé a
 * hecho, no se puede quitar la notificación». El servidor (cron de 15 min) manda el aviso cada hora desde el lunes a las
 * 9:00 hasta que se pulsa «Hecho». En iPhone los avisos no llevan botones: al tocarlo se abre el Studio (?semanal=1) y
 * aquí está la ficha fija con «Hecho». En Android el botón del aviso abre ?r=hecho y se marca sola. */
import React, { useEffect, useState } from "react";
import { revisionSemanal } from "./avisos";

export function AlarmaSemanal({ toast }) {
  const [pend, setPend] = useState(false);
  const [marcando, setMarcando] = useState(false);
  const marcar = async () => {
    setMarcando(true);
    try { await revisionSemanal(true); setPend(false); toast && toast("Revisión semanal hecha. Hasta el lunes que viene."); }
    catch (e) { toast && toast("No se pudo marcar: " + (e.message || e)); }
    setMarcando(false);
  };
  useEffect(() => {
    let vivo = true;
    const q = new URLSearchParams(location.search);
    const hechoDelAviso = q.get("r") === "hecho";
    const delAviso = q.get("semanal") === "1" || hechoDelAviso;
    if (delAviso) { q.delete("semanal"); if (q.get("r") === "hecho") q.delete("r"); history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash); }
    const mirar = async () => { try { const r = await revisionSemanal(); if (vivo) setPend(!!r.pendiente); } catch (e) {} };
    if (delAviso && hechoDelAviso) marcar(); else mirar();
    const iv = setInterval(() => { if (!document.hidden) mirar(); }, 5 * 60000);
    const vis = () => { if (!document.hidden) mirar(); };
    document.addEventListener("visibilitychange", vis);
    // (los avisos que llegan con la app abierta: el service worker manda { aviso: url })
    const msg = (e) => { const u = e.data && e.data.aviso; if (u && /r=hecho/.test(u)) marcar(); else if (u && /semanal=1/.test(u)) mirar(); };
    if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", msg);
    return () => { vivo = false; clearInterval(iv); document.removeEventListener("visibilitychange", vis); if (navigator.serviceWorker) navigator.serviceWorker.removeEventListener("message", msg); };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!pend) return null;
  return (
    <div role="alert" style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", margin: "10px 14px 0", padding: "12px 14px", borderRadius: 14,
      background: "rgba(248,113,113,.12)", border: "1px solid rgba(248,113,113,.5)" }}>
      <div style={{ flex: "1 1 200px", minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 15 }}>Revisión semanal de RandomHistorias</div>
        <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>El aviso se repite cada hora hasta que la marques como hecha.</div>
      </div>
      <button onClick={marcar} disabled={marcando} style={{ border: "none", borderRadius: 10, padding: "10px 18px", fontWeight: 800, fontSize: 14,
        background: "#F87171", color: "#111", cursor: "pointer", flex: "none" }}>{marcando ? "Un momento…" : "Hecho"}</button>
    </div>);
}
