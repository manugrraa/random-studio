/* (29-12) La tarjeta «Banner del canal» de Estadísticas (solo RDeRandom, en el PC) y su vuelta diaria. Apagada de serie: la enciende él. */
import React from "react";
import { fechaISO, ytAnalyticsQuery, ytAuthHeader, ytEnsureToken, ytGetTokens } from "./datos";
import { calcularSubs, dibujarBanner } from "./banner_dibujo";
import { perfilEnUso } from "./perfil_estado";
const { useEffect, useState } = React;
const CANAL = "UCF-3SarqM5bvy3sBT_avssQ", CLAVE = "rds_banner_subs";
const SF = () => window.studioFS;
const leer = () => { try { return { activo: false, base: { fecha: "2026-12-29", subs: 34340 }, ...JSON.parse(localStorage.getItem(CLAVE) || "{}") }; } catch (e) { return { activo: false, base: { fecha: "2026-12-29", subs: 34340 } }; } };
const guardar = (c) => { const n = { ...leer(), ...c }; try { localStorage.setItem(CLAVE, JSON.stringify(n)); } catch (e) {} window.dispatchEvent(new Event("rds-banner")); return n; };
export const hayBanner = () => !!(SF() && SF().bannerPiezas) && perfilEnUso() === "rderandom";
const puntos = (n) => new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format(n);

/** El número de hoy; de paso comprueba que la cuenta conectada es la de RDeRandom y no la de otro canal. */
async function numeroDeHoy() {
  if (!await ytEnsureToken()) throw new Error("Conecta YouTube en este perfil");
  const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=statistics&mine=true", { headers: ytAuthHeader() });
  const d = await r.json().catch(() => ({})), canal = d.items && d.items[0];
  if (!r.ok || !canal) throw new Error("YouTube no contesta (" + r.status + ")");
  if (canal.id !== CANAL) throw new Error("La cuenta de YouTube conectada no es la de RDeRandom");
  const { base } = leer(), hoy = fechaISO(new Date());
  const a = base.fecha < hoy ? await ytAnalyticsQuery({ startDate: base.fecha, endDate: hoy, metrics: "subscribersGained,subscribersLost", dimensions: "day", sort: "day" }) : { rows: [] };
  return calcularSubs(base, a.rows, +canal.statistics.subscriberCount || 0);
}
let _piezas = null;
async function imagen(subs) {
  if (!_piezas) {
    const p = await SF().bannerPiezas(), cargar = (src) => new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error("No se pudo leer el banner")); i.src = src; });
    const letra = new FontFace("LilitaBanner", "url(" + p.letra + ")"); await letra.load(); document.fonts.add(letra);
    _piezas = { fondo: await cargar(p.fondo), barra: await cargar(p.barra), rayas: await cargar(p.rayas) };
  }
  return dibujarBanner(_piezas, subs);
}
/** El banner que YouTube enseña ahora (solo leer). Sirve para comprobar que el nuevo se ha puesto de verdad. */
async function bannerPuesto() {
  const r = await fetch("https://www.googleapis.com/youtube/v3/channels?part=brandingSettings&mine=true", { headers: ytAuthHeader(), cache: "no-store" });
  const d = await r.json().catch(() => ({})), i = d.items && d.items[0];
  return (r.ok && i && i.brandingSettings && i.brandingSettings.image && i.brandingSettings.image.bannerExternalUrl) || "";
}
let _subiendo = false;
/** Sube el banner. En la vuelta diaria, si el número no ha cambiado no se vuelve a subir. */
async function subir(diaria) {
  if (_subiendo) return; _subiendo = true;
  try {
    const { subs } = await numeroDeHoy(), u = leer().ultimo;
    if (!(diaria && u && u.subs === subs)) {
      const c = await imagen(subs), blob = await new Promise(ok => c.toBlob(ok, "image/png"));
      const antes = await bannerPuesto();
      await SF().bannerSubir({ token: (ytGetTokens() || {}).access_token, png: new Uint8Array(await blob.arrayBuffer()), subs });
      let ahora = antes;
      for (let i = 0; i < 5 && ahora === antes; i++) { await new Promise(ok => setTimeout(ok, 4000)); ahora = await bannerPuesto(); }
      if (ahora === antes) { guardar({ error: "YouTube ha recibido la imagen, pero todavía no veo el banner cambiado. Míralo en tu canal.", intento: fechaISO(new Date()) }); return; }
    }
    guardar({ ultimo: { fecha: fechaISO(new Date()), subs }, error: "" });
  } catch (e) { guardar({ error: (e.message === "ANALYTICS_PERMISOS" ? "Falta el permiso de estadísticas: vuelve a conectar Google" : e.message).replace(/^Error invoking.*?Error: /, "") }); }
  finally { _subiendo = false; }
}
/** Una vez al día, con el Studio abierto en RDeRandom (mira cada media hora). */
export function arrancarBanner() {
  const vuelta = () => { const c = leer(); if (hayBanner() && c.activo && c.intento !== fechaISO(new Date()) && (!c.ultimo || c.ultimo.fecha !== fechaISO(new Date()))) subir(true); };
  const a = setTimeout(vuelta, 60000), b = setInterval(vuelta, 30 * 60000);
  return () => { clearTimeout(a); clearInterval(b); };
}

export function TarjetaBanner() {
  const [c, setC] = useState(leer), [vista, setVista] = useState(""), [num, setNum] = useState(null), [mal, setMal] = useState(""), [exacto, setExacto] = useState(""), [ocupado, setOcupado] = useState(false);
  useEffect(() => { const f = () => setC(leer()); window.addEventListener("rds-banner", f); return () => window.removeEventListener("rds-banner", f); }, []);
  useEffect(() => { let vivo = true; (async () => {
    let n = leer().base.subs;
    try { n = (await numeroDeHoy()).subs; if (vivo) setMal(""); } catch (e) { if (vivo) setMal(e.message); }
    try { const l = await imagen(n); if (vivo) { setNum(n); setVista(l.toDataURL("image/png")); } } catch (e) { if (vivo) setMal(e.message); }
  })(); return () => { vivo = false; }; }, [c.base.subs, c.base.fecha]);
  const ir = async () => { setOcupado(true); await subir(false); setOcupado(false); };
  const poner = () => { const n = parseInt(exacto.replace(/\D/g, ""), 10); if (n > 0) { guardar({ base: { fecha: fechaISO(new Date()), subs: n } }); setExacto(""); } };
  const gris = { fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.5 }, error = c.error || mal;
  return (
    <div style={{ background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: 14, padding: 16, marginTop: 14, display: "flex", gap: 16, flexWrap: "wrap" }}>
      <div style={{ flex: "1 1 340px", minWidth: 0 }}>
        {vista ? <img src={vista} alt={"Banner con " + puntos(num) + " suscriptores"} style={{ width: "100%", borderRadius: 10, display: "block" }} /> : <div style={{ ...gris, padding: 30, textAlign: "center" }}>{mal || "Preparando el banner…"}</div>}
      </div>
      <div style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start" }}>
        <b style={{ fontSize: 15, color: "var(--text)" }}>Banner del canal</b>
        <span style={gris}>{c.ultimo ? "Último en YouTube: " + puntos(c.ultimo.subs) + " (" + c.ultimo.fecha.split("-").reverse().slice(0, 2).join("-") + ")" : "Todavía no se ha subido ninguno desde aquí."}</span>
        <button className="rs-btn" onClick={ir} disabled={ocupado || !vista || !!mal}>{ocupado ? "Subiendo…" : "Subir ahora a YouTube"}</button>
        <label style={{ display: "flex", gap: 9, alignItems: "center", fontSize: 13.5, color: "var(--text)", cursor: "pointer", minHeight: 32 }}>
          <input type="checkbox" checked={!!c.activo} onChange={e => guardar({ activo: e.target.checked })} /> Cambiarlo solo cada día</label>
        <span style={gris}>El número suma altas y resta bajas; YouTube las da con unos días de retraso. Si no cuadra, escribe el exacto de YouTube Studio:</span>
        <form onSubmit={e => { e.preventDefault(); poner(); }} style={{ display: "flex", gap: 8 }}>
          <input value={exacto} onChange={e => setExacto(e.target.value)} inputMode="numeric" placeholder={puntos(c.base.subs)} aria-label="Suscriptores exactos" style={{ width: 110, padding: "7px 10px", borderRadius: 9, border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)" }} />
          <button className="rs-btn" type="submit" disabled={!/\d/.test(exacto)}>Corregir</button></form>
        {error && <span role="alert" style={{ ...gris, color: "var(--red)" }}>{error}</span>}
      </div>
    </div>);
}
