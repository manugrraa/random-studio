/* MDM Studio 0.11.0 (16-12-2026), Manu: «en la ficha de cada negocio… cada red social que sea un apartado: TikTok, Instagram…
 * y la opción de añadir más redes, como Facebook, Snapchat… En cada red, los seguidores que tiene y la media de visualizaciones:
 * eso se lo hago yo». Va igual en la ficha de un cliente (Negocios) y en la de un negocio por captar (Captación).
 * Se guarda en `redes` (jsonb): [{ red, nombre?, enlace, seguidores, media, fecha }]. Instagram y TikTok siguen copiándose
 * a sus columnas de siempre (los atajos y el resto de la app los leen de ahí). */
import { useState } from "react";
import { Ic, Entrada, Campo, Boton, Grupo, ENLACE_TXT } from "./ui";

export const REDES = [
  { id: "instagram", n: "Instagram", ic: "instagram", ej: "@usuario o su enlace" },
  { id: "tiktok", n: "TikTok", ic: "tiktok", ej: "@usuario o su enlace" },
  { id: "facebook", n: "Facebook", ic: "facebook", ej: "Su página o su enlace" },
  { id: "youtube", n: "YouTube", ic: "youtube", ej: "@canal o su enlace" },
  { id: "snapchat", n: "Snapchat", ic: "globo", ej: "Usuario o su enlace" },
  { id: "x", n: "X (Twitter)", ic: "x", ej: "@usuario o su enlace" },
  { id: "linkedin", n: "LinkedIn", ic: "linkedin", ej: "Su página o su enlace" },
  { id: "threads", n: "Threads", ic: "globo", ej: "@usuario o su enlace" },
  { id: "otra", n: "Otra", ic: "globo", ej: "Su enlace" },
];
export const redDe = (id) => REDES.find(r => r.id === id) || REDES[REDES.length - 1];
export const nombreRed = (x) => x.red === "otra" ? (x.nombre || "Otra red") : redDe(x.red).n;

/** «12.500», «12,5K», «1,2 M», «12 mil» → 12500 (o null). */
export function cifra(v) {
  if (v == null || v === "") return null;
  if (typeof v === "number") return Number.isFinite(v) ? Math.round(v) : null;
  const s = String(v).toLowerCase().replace(/\s+/g, "");
  const m = s.match(/^([\d.,]+)(k|mil|m|mill|millones|millon|millón)?$/);
  if (!m) return null;
  const mult = !m[2] ? 1 : /^(k|mil)$/.test(m[2]) ? 1e3 : 1e6;
  const n = mult === 1 ? parseInt(m[1].replace(/[.,]/g, ""), 10) : parseFloat(m[1].replace(/\./g, "").replace(",", ".")) || parseFloat(m[1]);
  return Number.isFinite(n) ? Math.round(n * mult) : null;
}
export const verCifra = (n) => n == null || n === "" || !Number.isFinite(Number(n)) ? "" : String(Math.round(Number(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
/** Corto, para las fichas: 12.500 → «12,5 mil», 1.200.000 → «1,2 M». */
export const cifraCorta = (n) => n == null ? "" : n >= 1e6 ? (n / 1e6).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " M" : n >= 1e4 ? (n / 1e3).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " mil" : verCifra(n);

/** Las redes de una ficha (si aún no tiene la lista nueva, salen de sus campos de Instagram y TikTok). */
export function redesIniciales(x) {
  if (Array.isArray(x.redes) && x.redes.length) return x.redes.map(r => ({ ...r, seguidores: verCifra(r.seguidores), media: verCifra(r.media) }));
  return [["instagram", x.instagram], ["tiktok", x.tiktok]].filter(([, v]) => v).map(([red, enlace]) => ({ red, enlace, seguidores: "", media: "" }));
}
/** Para mandar al servidor: cifras como números y la fecha de cuando cambian. */
export function redesParaGuardar(lista, antes = []) {
  const hoy = new Date().toISOString().slice(0, 10);
  return lista.filter(r => r.red && (r.enlace || r.seguidores || r.media || r.red !== "otra" || r.nombre)).map((r) => {
    const seg = cifra(r.seguidores), med = cifra(r.media), v = antes.find(a => a.red === r.red && (r.red !== "otra" || a.nombre === r.nombre)) || {};
    const cambio = seg !== (v.seguidores ?? null) || med !== (v.media ?? null);
    return { red: r.red, nombre: r.red === "otra" ? String(r.nombre || "").trim() : undefined, enlace: String(r.enlace || "").trim(), seguidores: seg, media: med, fecha: cambio && (seg != null || med != null) ? hoy : (v.fecha || r.fecha || null) };
  });
}
/** Añade una red con su enlace si aún no está (p. ej. lo que sale de su web en Captación). */
export const ponRedSiFalta = (lista, red, enlace) => !enlace || lista.some(r => r.red === red && r.enlace) ? lista
  : lista.some(r => r.red === red) ? lista.map(r => r.red === red ? { ...r, enlace } : r) : [...lista, { red, enlace, seguidores: "", media: "" }];
/** Instagram y TikTok también a sus columnas de siempre. */
export const columnasDeRedes = (lista) => ({ instagram: (lista.find(r => r.red === "instagram") || {}).enlace || "", tiktok: (lista.find(r => r.red === "tiktok") || {}).enlace || "" });

const fechaCorta = (f) => f ? f.slice(8, 10) + "-" + f.slice(5, 7) + "-" + f.slice(0, 4) : "";

/** Editor: cada red es un apartado con su enlace, sus seguidores y su media de visualizaciones. */
export function RedesSociales({ lista, onCambio }) {
  const [eligiendo, setEligiendo] = useState(false);
  const cambia = (i, k, v) => onCambio(l => l.map((r, j) => j === i ? { ...r, [k]: v } : r));
  const quita = (i) => onCambio(l => l.filter((_, j) => j !== i));
  const pon = (id) => { onCambio(l => [...l, { red: id, enlace: "", seguidores: "", media: "", nombre: "" }]); setEligiendo(false); };
  const puestas = new Set(lista.map(r => r.red));
  const libres = REDES.filter(r => r.id === "otra" || !puestas.has(r.id));
  return <Grupo etiqueta="Redes sociales" ayuda={lista.length ? "Seguidores y media de visualizaciones de sus últimos vídeos: los pones tú (vale «12.500», «12,5K» o «1,2M»)." : null}>
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {!lista.length && <div style={{ fontSize: 13, fontWeight: 400, color: "var(--text-3)" }}>Todavía no tiene ninguna red puesta.</div>}
      {lista.map((r, i) => { const d = redDe(r.red);
        return <div key={i} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: "10px 12px 12px", background: "rgba(255,255,255,.025)", display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Ic n={d.ic} tam={17} />
            {r.red === "otra"
              ? <Entrada value={r.nombre || ""} onChange={e => cambia(i, "nombre", e.target.value)} placeholder="Nombre de la red (Pinterest, Twitch…)" style={{ flex: 1, minWidth: 0 }} />
              : <b style={{ flex: 1, fontSize: 14.5 }}>{d.n}</b>}
            {r.fecha && <span style={{ fontSize: 11.5, color: "var(--text-3)", fontWeight: 400 }}>{fechaCorta(r.fecha)}</span>}
            <button type="button" onClick={() => quita(i)} aria-label={"Quitar " + nombreRed(r)} style={{ background: "none", border: "none", color: "var(--text-3)", cursor: "pointer", width: 36, height: 36, display: "grid", placeItems: "center", margin: "-6px -8px -6px 0" }}><Ic n="x" tam={16} /></button>
          </div>
          <Entrada value={r.enlace || ""} onChange={e => cambia(i, "enlace", e.target.value)} placeholder={d.ej} autoCapitalize="none" autoCorrect="off" />
          <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)", gap: 10, alignItems: "end" }}>
            <Campo etiqueta="Seguidores"><Entrada value={r.seguidores ?? ""} onChange={e => cambia(i, "seguidores", e.target.value)} inputMode="decimal" placeholder="0" /></Campo>
            <Campo etiqueta="Media de visualizaciones"><Entrada value={r.media ?? ""} onChange={e => cambia(i, "media", e.target.value)} inputMode="decimal" placeholder="0" /></Campo>
          </div>
        </div>; })}
      {eligiendo
        ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {libres.map(r => <Boton key={r.id} peque icono={r.ic} onClick={() => pon(r.id)}>{r.n}</Boton>)}
            <button type="button" onClick={() => setEligiendo(false)} style={ENLACE_TXT}>Cancelar</button></div>
        : <div><Boton peque icono="mas" onClick={() => setEligiendo(true)}>Añadir red</Boton></div>}
    </div>
  </Grupo>;
}

/** Solo para leer (quien no puede editar la ficha): una línea por red. */
export function RedesLectura({ lista }) {
  if (!lista || !lista.length) return null;
  return <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    {lista.map((r, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14 }}>
      <Ic n={redDe(r.red).ic} tam={16} /><b>{nombreRed(r)}</b>
      <span style={{ color: "var(--text-2)" }}>{[r.seguidores != null && r.seguidores !== "" ? cifraCorta(cifra(r.seguidores)) + " seguidores" : "", r.media != null && r.media !== "" ? cifraCorta(cifra(r.media)) + " de media" : ""].filter(Boolean).join(" · ")}</span>
    </div>)}
  </div>;
}
