/* (7-12-2026, Manu: «te debería salir un mensaje de ¿quieres activar las notificaciones? cuando te metes desde el móvil,
 * porque las notificaciones tengo que liarlo más grande para activarlas») LA PREGUNTA DE LOS AVISOS EN EL MÓVIL.
 *  - Solo en la web (el escritorio no recibe avisos: los manda).
 *  - Sin avisos activados y sin haber dicho que no al navegador: una tarjeta abajo con «Activar avisos» / «Ahora no». El
 *    navegador solo deja pedir el permiso al tocar un botón, por eso no se pide solo.
 *  - En iPhone fuera de la pantalla de inicio (ahí Safari no tiene avisos): cómo añadirla.
 *  - Con el permiso ya dado, la suscripción se vuelve a apuntar en el servidor sin preguntar (una vez al día): si el
 *    servidor la borró por caducada, el móvil creía tenerlos activados y no llegaba nada.
 *  - «Ahora no» la esconde 3 días. Lo de siempre sigue en Configuración → Conexiones → «Avisos en este móvil». */
import React from "react";
import { activarAvisos, avisosPosibles, enPantallaInicio, esIphone, estadoAvisos } from "./avisos";
const { useState, useEffect } = React;

const K_NO = "rs_avisos_pregunta_no", K_REAPUNTE = "rs_avisos_reapunte";
const leer = (k) => { try { return Number(localStorage.getItem(k) || 0); } catch (e) { return 0; } };
const poner = (k) => { try { localStorage.setItem(k, String(Date.now())); } catch (e) {} };

export function PreguntaAvisos({ toast }) {
  const [modo, setModo] = useState(null);        // null | "pedir" | "iphone"
  const [activando, setActivando] = useState(false);
  useEffect(() => {
    if (window.studioFS) return undefined;
    const t = setTimeout(async () => {
      try {
        if (Date.now() - leer(K_NO) < 3 * 86400000) return;
        if (esIphone() && !enPantallaInicio()) { setModo("iphone"); return; }
        if (!avisosPosibles()) return;
        const e = await estadoAvisos();
        if (!e.posible || e.permiso === "denied") return;
        if (e.permiso === "granted") {
          // ya dio permiso: se apunta (o se vuelve a apuntar) sin preguntar
          if (!e.activos || Date.now() - leer(K_REAPUNTE) > 86400000) { await activarAvisos(); poner(K_REAPUNTE); }
          return;
        }
        if (!e.activos) setModo("pedir");
      } catch (x) {}
    }, 3000);
    return () => clearTimeout(t);
  }, []);
  if (!modo) return null;
  const cerrar = () => { poner(K_NO); setModo(null); };
  const activar = async () => {
    setActivando(true);
    try { await activarAvisos(); poner(K_REAPUNTE); setModo(null); toast && toast("Avisos activados en este móvil"); }
    catch (e) { toast && toast(e.message || String(e)); if (typeof Notification !== "undefined" && Notification.permission === "denied") setModo(null); }
    setActivando(false);
  };
  return (
    <div role="dialog" aria-label="Activar avisos" style={{ position: "fixed", left: 12, right: 12, bottom: "calc(12px + env(safe-area-inset-bottom, 0px))", zIndex: 4000,
      maxWidth: 460, margin: "0 auto", padding: 14, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border-gold, var(--border))",
      boxShadow: "0 10px 30px rgba(0,0,0,0.45)", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontWeight: 800, fontSize: 15 }}>¿Activar los avisos en este móvil?</div>
      {modo === "iphone"
        ? <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.45 }}>En iPhone los avisos solo funcionan con RandomStudio en la pantalla de inicio: pulsa Compartir, luego «Añadir a pantalla de inicio», y abre RandomStudio desde ese icono. Allí te saldrá esta pregunta para activarlos.</div>
        : <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.45 }}>Te avisa aunque tengas RandomStudio cerrado: Shorts sin programar una hora antes, historias que esperan tu revisión, Shorts listos y fallos.</div>}
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button onClick={cerrar} style={{ fontSize: 13, fontWeight: 600, color: "var(--text-2)", border: "1px solid var(--border)", borderRadius: 10, padding: "9px 14px", background: "var(--card-2)" }}>{modo === "iphone" ? "Entendido" : "Ahora no"}</button>
        {modo === "pedir" && <button disabled={activando} onClick={activar} className="grad-gold" style={{ fontSize: 13, fontWeight: 700, borderRadius: 10, padding: "9px 16px" }}>{activando ? "Activando…" : "Activar avisos"}</button>}
      </div>
    </div>);
}
