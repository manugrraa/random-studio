/* (MDM Studio 0.12, 16-12-2026) EL GUION POR INTERLOCUTORES de cada idea. Él: «cuando se apruebe una idea o cuando se le
 * dé una idea, que se haga automáticamente el guión… entre dos interlocutores o más, dependiendo del vídeo, o un solo
 * interlocutor», y «lo pones todo bien organizadito, para que no haya pérdida ninguna».
 * Vive en idea.libreto (api/mdm_guion.js): { voces: ["Vendedor", "Cliente"], partes: [{ voz: 0 | null, dice, hace }], origen }
 * o { pendiente: true } mientras la IA lo escribe. El «guion» de texto de siempre no se toca (son los puntos de partida).
 * Sin dependencias de ui.jsx: lo usa también el gestor de ideas de RDeRandom dentro de RandomStudio (ideas_rdr.jsx). */
import { TextoDictable } from "../dictado";   // (18-12) dictar lo que dice cada uno
import React from "react";

export const COLORES_VOZ = ["#FACC15", "#60A5FA", "#F472B6", "#34D399", "#A78BFA"];
export const MAX_VOCES = 5;
export const libretoListo = (l) => !!(l && Array.isArray(l.partes) && l.partes.length);
export const libretoPendiente = (l) => !!(l && l.pendiente);
/** Lleva escribiéndose poco (lo normal: unos segundos). Si pasa de 3 min, lo coge el reloj del servidor. */
export const libretoReciente = (l) => libretoPendiente(l) && Date.now() - Date.parse(l.desde || 0) < 180000;

const nombreVoz = (l, v) => v == null ? "" : (l.voces || [])[v] || "Voz " + (v + 1);

/** En texto (para el calendario del Studio o para copiarlo). */
export function libretoTexto(l) {
  if (!libretoListo(l)) return "";
  return l.partes.map(p => p.voz == null ? "[" + (p.hace || p.dice) + "]" : nombreVoz(l, p.voz).toUpperCase() + ": " + p.dice + (p.hace ? "  (" + p.hace + ")" : "")).join("\n");
}

/** Para leerlo: cada intervención con el nombre de quien habla en su color; los planos y acciones, en gris. */
export function Libreto({ libreto: l, max, tam = 13.5 }) {
  if (!libretoListo(l)) return null;
  const partes = max ? l.partes.slice(0, max) : l.partes;
  return <div style={{ display: "flex", flexDirection: "column", gap: 8, fontWeight: 500 }}>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {(l.voces || []).map((v, i) => <span key={i} style={{ fontSize: 11.5, fontWeight: 800, padding: "2px 8px", borderRadius: 999, color: COLORES_VOZ[i % COLORES_VOZ.length],
        border: "1px solid " + COLORES_VOZ[i % COLORES_VOZ.length] + "66" }}>{v}</span>)}
      <span style={{ fontSize: 11.5, color: "var(--text-3)", alignSelf: "center" }}>{l.voces && l.voces.length === 1 ? "1 interlocutor" : (l.voces || []).length + " interlocutores"}{l.origen === "ia" ? " · escrito con IA" : l.origen === "claude" ? " · de Claude" : ""}</span>
    </div>
    {partes.map((p, k) => p.voz == null
      ? <div key={k} style={{ fontSize: tam - 1, color: "var(--text-3)", fontStyle: "italic", lineHeight: 1.45, paddingLeft: 10, borderLeft: "2px solid var(--border)" }}>{p.hace || p.dice}</div>
      : <div key={k} style={{ display: "flex", flexDirection: "column", gap: 2, paddingLeft: 10, borderLeft: "2px solid " + COLORES_VOZ[p.voz % COLORES_VOZ.length] }}>
        <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", color: COLORES_VOZ[p.voz % COLORES_VOZ.length] }}>{nombreVoz(l, p.voz)}</span>
        <span style={{ fontSize: tam, lineHeight: 1.45, color: "var(--text)", fontWeight: 500 }}>{p.dice}</span>
        {p.hace && <span style={{ fontSize: tam - 1.5, color: "var(--text-3)", fontStyle: "italic", lineHeight: 1.4 }}>{p.hace}</span>}
      </div>)}
    {max && l.partes.length > max && <div style={{ fontSize: 12, color: "var(--text-3)" }}>… y {l.partes.length - max} más</div>}
  </div>;
}

/** Mientras la IA lo escribe, o si no ha podido. */
export function GuionEscribiendose({ libreto: l }) {
  if (!libretoPendiente(l)) return null;
  const fallo = l.intentos > 0 || !libretoReciente(l);
  return <div style={{ fontSize: 13, color: fallo ? "var(--text-3)" : "var(--text-2)", display: "flex", alignItems: "center", gap: 8 }}>
    {!fallo && <span style={{ width: 8, height: 8, borderRadius: "50%", background: COLORES_VOZ[0], animation: "rmdmLatido 1s ease-in-out infinite" }} />}
    {fallo ? "El guion aún no se ha podido escribir; se reintenta solo cada 15 minutos." : "Escribiendo el guion por personajes…"}
    <style>{"@keyframes rmdmLatido{0%,100%{opacity:.25}50%{opacity:1}}"}</style>
  </div>;
}

const campo = { width: "100%", boxSizing: "border-box", background: "rgba(255,255,255,.04)", border: "1px solid var(--border)", borderRadius: 9, padding: "8px 10px",
  color: "var(--text)", fontSize: 16, fontFamily: "inherit", colorScheme: "dark" };
const botonPeque = { minHeight: 34, minWidth: 34, padding: "4px 9px", borderRadius: 8, border: "1px solid var(--border)", background: "transparent", color: "var(--text-2)",
  cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 700 };

export const libretoVacio = () => ({ voces: ["Presentador"], partes: [{ voz: 0, dice: "", hace: "" }], origen: "mano" });

/** Para editarlo a mano: quién habla (hasta 5) y cada intervención (quién, qué dice y qué se ve). */
export function LibretoEditor({ valor, onCambio }) {
  const l = libretoListo(valor) ? valor : libretoVacio();
  const pon = (x) => onCambio({ ...l, ...x, origen: "mano" });
  const ponParte = (k, x) => pon({ partes: l.partes.map((p, i) => i === k ? { ...p, ...x } : p) });
  const mover = (k, d) => { const ps = [...l.partes], j = k + d; if (j < 0 || j >= ps.length) return; [ps[k], ps[j]] = [ps[j], ps[k]]; pon({ partes: ps }); };
  const quitarVoz = (v) => {
    if (l.voces.length < 2) return;
    if (l.partes.some(p => p.voz === v) && !window.confirm("«" + l.voces[v] + "» tiene frases en el guion. ¿Quitarla? Sus frases se quedan como planos.")) return;
    pon({ voces: l.voces.filter((_, i) => i !== v), partes: l.partes.map(p => p.voz === v ? { voz: null, dice: "", hace: [p.dice, p.hace].filter(Boolean).join(" · ") } : p.voz != null && p.voz > v ? { ...p, voz: p.voz - 1 } : p) });
  };
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 12.5, color: "var(--text-3)", fontWeight: 600 }}>Quién habla</span>
      {l.voces.map((v, i) => <div key={i} style={{ display: "flex", gap: 6, alignItems: "center" }}>
        <span style={{ width: 10, height: 10, borderRadius: "50%", flex: "none", background: COLORES_VOZ[i % COLORES_VOZ.length] }} />
        <input value={v} onChange={e => pon({ voces: l.voces.map((x, j) => j === i ? e.target.value : x) })} placeholder="Vendedor, Cliente, Mecánico…" style={{ ...campo, flex: 1, minWidth: 0 }} />
        {l.voces.length > 1 && <button type="button" onClick={() => quitarVoz(i)} title="Quitar" style={botonPeque}>×</button>}
      </div>)}
      {l.voces.length < MAX_VOCES && <div><button type="button" onClick={() => pon({ voces: [...l.voces, ""] })} style={botonPeque}>+ Otra persona</button></div>}
    </div>
    <span style={{ fontSize: 12.5, color: "var(--text-3)", fontWeight: 600 }}>El guion</span>
    {l.partes.map((p, k) => { const c = p.voz == null ? "var(--border)" : COLORES_VOZ[p.voz % COLORES_VOZ.length];
      return <div key={k} style={{ display: "flex", flexDirection: "column", gap: 6, padding: "8px 0 8px 10px", borderLeft: "2px solid " + c }}>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <select value={p.voz == null ? "" : String(p.voz)} onChange={e => ponParte(k, e.target.value === "" ? { voz: null, hace: [p.hace, p.dice].filter(Boolean).join(" · "), dice: "" } : { voz: +e.target.value })}
            style={{ ...campo, flex: 1, minWidth: 0, padding: "6px 8px", fontWeight: 700, color: p.voz == null ? "var(--text-2)" : c, background: "var(--card, #18181b)" }}>
            {l.voces.map((v, i) => <option key={i} value={i}>{v || "Persona " + (i + 1)}</option>)}
            <option value="">Plano o acción (sin hablar)</option>
          </select>
          <button type="button" onClick={() => mover(k, -1)} disabled={!k} title="Subir" style={{ ...botonPeque, opacity: k ? 1 : .35 }}>↑</button>
          <button type="button" onClick={() => mover(k, 1)} disabled={k === l.partes.length - 1} title="Bajar" style={{ ...botonPeque, opacity: k < l.partes.length - 1 ? 1 : .35 }}>↓</button>
          <button type="button" onClick={() => pon({ partes: l.partes.filter((_, i) => i !== k) })} title="Quitar" style={botonPeque}>×</button>
        </div>
        {p.voz != null && <TextoDictable rows={2} value={p.dice} onChange={v => ponParte(k, { dice: v })} placeholder="Lo que dice" soloIcono style={{ ...campo, resize: "vertical", lineHeight: 1.4 }} />}
        <input value={p.hace || ""} onChange={e => ponParte(k, { hace: e.target.value })} placeholder={p.voz == null ? "Qué se ve (plano, acción, texto en pantalla)" : "Qué se ve mientras (opcional)"} style={{ ...campo, fontSize: 14.5 }} />
      </div>; })}
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <button type="button" onClick={() => pon({ partes: [...l.partes, { voz: l.partes.length ? (l.partes[l.partes.length - 1].voz == null ? 0 : (l.partes[l.partes.length - 1].voz + 1) % l.voces.length) : 0, dice: "", hace: "" }] })} style={botonPeque}>+ Frase</button>
      <button type="button" onClick={() => pon({ partes: [...l.partes, { voz: null, dice: "", hace: "" }] })} style={botonPeque}>+ Plano o acción</button>
    </div>
  </div>;
}

/** Lo que se manda al servidor (sin frases vacías ni personas sin nombre). null si no queda nada. */
export function libretoParaGuardar(l) {
  if (!libretoListo(l)) return null;
  const voces = l.voces.map((v, i) => String(v || "").trim() || "Persona " + (i + 1));
  const partes = l.partes.map(p => ({ voz: p.voz, dice: String(p.dice || "").trim(), hace: String(p.hace || "").trim() })).filter(p => p.dice || p.hace);
  return partes.length ? { voces, partes, origen: "mano" } : null;
}
