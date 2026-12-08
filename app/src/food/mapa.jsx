/* RandomFood (8-12-2026, fase 3): el MAPA de los sitios. Va dentro del Registro («Fotos | Mapa») y respeta sus filtros.
 *  - Un pin por sitio (las comidas del mismo sitio van juntas), con la media del sitio y su color de nota.
 *  - Al tocarlo sale abajo una tarjeta con lo que habéis comido allí; cada plato abre su ficha.
 *  - Las ideas por hacer que tienen sitio (bar o calle) salen como bombillas amarillas.
 *  - Mapa: Leaflet + las teselas de OpenStreetMap, oscurecidas con un filtro CSS (las de CARTO ya piden clave: salía
 *    «API KEY REQUIRED»). Gratis con su atribución y sin abusar (solo se piden al mirar el mapa). Las comidas de casa
 *    sin sitio no salen (no tienen dónde). */
import React from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { colorNota, fmtNota } from "./criterios";
import { Boton, Chip, Foto, Ic, ROJO, BolaNota, fechaCorta } from "./ui";
const { useEffect, useMemo, useRef, useState } = React;

const AMARILLO = "#FACC15";
const clave = (s) => s.osm || (Math.round(s.lat * 1e4) + "," + Math.round(s.lon * 1e4));
const conSitio = (x) => x.sitio && isFinite(x.sitio.lat) && isFinite(x.sitio.lon) && x.sitio.lat !== null && x.sitio.lon !== null;

function pin(html) { return L.divIcon({ className: "rfo-pin", html, iconSize: [40, 40], iconAnchor: [20, 20] }); }

export function MapaComidas({ comidas, ideas, onAbrir, onAbrirIdea }) {
  const caja = useRef(null), mapa = useRef(null), capa = useRef(null);
  const [verIdeas, setVerIdeas] = useState(true), [elegido, setElegido] = useState(null);
  const sitios = useMemo(() => {
    const m = new Map();
    for (const c of comidas.filter(conSitio)) {
      const k = clave(c.sitio);
      if (!m.has(k)) m.set(k, { k, sitio: c.sitio, comidas: [], ideas: [] });
      m.get(k).comidas.push(c);
    }
    for (const i of (ideas || []).filter(i => !i.comida_id && conSitio(i))) {
      const k = clave(i.sitio);
      if (!m.has(k)) m.set(k, { k, sitio: i.sitio, comidas: [], ideas: [] });
      m.get(k).ideas.push(i);
    }
    return [...m.values()].map(s => {
      const con = s.comidas.filter(c => c.nota_media != null);
      return { ...s, media: con.length ? con.reduce((a, c) => a + c.nota_media, 0) / con.length : null };
    });
  }, [comidas, ideas]);
  const visibles = sitios.filter(s => s.comidas.length || (verIdeas && s.ideas.length));
  const sinSitio = comidas.filter(c => !conSitio(c)).length;

  useEffect(() => {
    if (!caja.current || mapa.current) return;
    const m = L.map(caja.current, { zoomControl: false, attributionControl: true }).setView([40.4168, -3.7038], 6);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, className: "rfo-teselas",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
    L.control.zoom({ position: "topright" }).addTo(m);
    capa.current = L.layerGroup().addTo(m);
    mapa.current = m;
    m.on("click", () => setElegido(null));
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(caja.current);
    return () => { ro.disconnect(); m.remove(); mapa.current = null; };
  }, []);

  useEffect(() => {
    const m = mapa.current; if (!m) return;
    capa.current.clearLayers();
    const puntos = [];
    for (const s of visibles) {
      const ll = [s.sitio.lat, s.sitio.lon]; puntos.push(ll);
      const html = s.comidas.length
        ? `<div class="rfo-pin-nota" style="--c:${s.media != null ? colorNota(s.media) : "#71717A"}">${s.media != null ? fmtNota(s.media) : "?"}${s.comidas.length > 1 ? `<i>${s.comidas.length}</i>` : ""}</div>`
        : `<div class="rfo-pin-idea"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#18181b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/></svg></div>`;
      L.marker(ll, { icon: pin(html), keyboard: false }).on("click", (e) => { L.DomEvent.stopPropagation(e); setElegido(s.k); m.panTo(ll); }).addTo(capa.current);
    }
    if (puntos.length === 1) m.setView(puntos[0], 15);
    else if (puntos.length) m.fitBounds(puntos, { padding: [40, 40], maxZoom: 15 });
  }, [visibles.map(s => s.k + ":" + s.media + ":" + s.comidas.length + ":" + s.ideas.length).join("|")]);

  const sel = elegido && visibles.find(s => s.k === elegido);
  const aqui = () => {
    if (!navigator.geolocation || !mapa.current) return;
    navigator.geolocation.getCurrentPosition((p) => mapa.current.setView([p.coords.latitude, p.coords.longitude], 14), () => {}, { timeout: 15000, maximumAge: 60000 });
  };
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <style>{`.rfo-pin{background:none;border:none}
.rfo-pin-nota{position:relative;width:40px;height:40px;border-radius:50%;background:#0b0b0e;border:3px solid var(--c);color:var(--c);display:flex;align-items:center;justify-content:center;font:900 13px Inter,system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.6)}
.rfo-pin-nota i{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;border-radius:9px;background:${ROJO};color:#fff;font:900 10px/18px Inter,sans-serif;font-style:normal;text-align:center;padding:0 4px}
.rfo-pin-idea{width:34px;height:34px;margin:3px;border-radius:50%;background:${AMARILLO};display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.6)}
.rfo-teselas{filter:invert(1) hue-rotate(180deg) brightness(.9) contrast(.88) saturate(.6)}
.rfo-mapa .leaflet-control-attribution{background:rgba(9,9,11,.75);color:#a1a1aa;font-size:10px}
.rfo-mapa .leaflet-control-attribution a{color:#d4d4d8}
.rfo-mapa .leaflet-bar a{background:#18181b;color:#e4e4e7;border-color:#27272a}`}</style>
    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <Chip on={verIdeas} color={AMARILLO} icono="idea" onClick={() => setVerIdeas(!verIdeas)}>Ideas por probar</Chip>
      <Boton peque icono="gps" onClick={aqui}>Dónde estoy</Boton>
    </div>
    <div className="rfo-mapa" style={{ position: "relative", borderRadius: 16, overflow: "hidden", border: "1px solid var(--border)" }}>
      <div ref={caja} style={{ height: "min(62vh, 560px)", minHeight: 320, background: "#0b0b0e" }} />
      {!visibles.length && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center", pointerEvents: "none", zIndex: 500 }}>
        <span style={{ padding: "10px 14px", borderRadius: 12, background: "rgba(9,9,11,.85)", fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.45 }}>Aún no hay sitios en el mapa. Al subir algo de un bar o de la calle, busca el sitio y saldrá aquí.</span></div>}
      {sel && <div style={{ position: "absolute", left: 8, right: 8, bottom: 8, zIndex: 600, padding: 12, borderRadius: 14, background: "rgba(14,14,17,.97)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 8, maxHeight: "48%", overflowY: "auto" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Ic n="pin" color={ROJO} />
          <div style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sel.sitio.nombre}</b>
            <span style={{ fontSize: 12, color: "var(--text-3)" }}>{[sel.sitio.direccion, sel.sitio.ciudad].filter(Boolean).join(" · ") || "—"}</span></div>
          {sel.media != null && <BolaNota nota={sel.media} tam={40} sombra={false} />}
          <button type="button" onClick={() => setElegido(null)} aria-label="Cerrar" style={{ padding: 6, color: "var(--text-3)" }}><Ic n="x" tam={18} /></button>
        </div>
        {sel.comidas.map(c => <button key={c.id} type="button" onClick={() => onAbrir(c)} style={{ display: "flex", alignItems: "center", gap: 10, padding: 6, borderRadius: 10, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
          <Foto foto={c.fotos[0]} peque style={{ width: 42, height: 42, borderRadius: 8, flex: "none" }} />
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 800, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</div><div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{fechaCorta(c.fecha)}</div></div>
          <BolaNota nota={c.nota_media} tam={34} sombra={false} oculta={c.a_ciegas} /></button>)}
        {sel.ideas.map(i => <button key={i.id} type="button" onClick={() => onAbrirIdea(i)} style={{ display: "flex", alignItems: "center", gap: 10, padding: 6, borderRadius: 10, background: "rgba(250,204,21,.07)", border: "1px solid rgba(250,204,21,.3)", textAlign: "left", color: "var(--text)" }}>
          <Ic n="idea" tam={22} color={AMARILLO} /><div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 800, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.titulo}</div><div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Idea por probar</div></div>
          <Ic n="der" color="var(--text-3)" /></button>)}
      </div>}
    </div>
    {sinSitio > 0 && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{sinSitio === 1 ? "1 comida no sale" : sinSitio + " comidas no salen"} porque no tiene{sinSitio === 1 ? "" : "n"} sitio (lo hecho en casa, normalmente).</span>}
  </div>;
}
