/* MDM Studio 0.2 (10-12-2026): CAPTACIÓN DE CLIENTES. Él: «un mapa para buscar negocios por nombre y nicho… talleres,
 * concesionarios, compraventas… que salgan en el mapa… marcar a los negocios que ya hayamos hablado con ellos y decidir en
 * qué estado está la negociación… rechazada, en espera de respuesta, cerrada».
 *  - Mapa (Leaflet + OpenStreetMap, como el de RandomFood): busca por tipo en la zona que se ve (Overpass) o por nombre
 *    (Nominatim). Los resultados salen en gris; los guardados, con el color de su estado.
 *  - Añadir a mano: «Añadir aquí» y tocar el mapa (OpenStreetMap no tiene todas las compraventas de España).
 *  - Tablero: los guardados por estado, con el próximo paso y su fecha (en rojo si ya pasó).
 *  - Ficha: estado, quién lo lleva, próximo paso, contacto, notas e historial. «Pasar a cliente» (Manu) lo crea como
 *    negocio de MDM con su nicho y sus días de subida. */
import React from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { api } from "./api";
import { useCarga } from "./vivo";
import { MapaGoogle, ClaveMaps, useClaveMaps, claveMapsActual, BuscarEnGoogle, enlaceIr, enlaceVer } from "./mapa_google";
import { RedesSociales, redesIniciales, redesParaGuardar, columnasDeRedes, ponRedSiFalta } from "./redes";
import { Acciones, contactoDe, esMovil, Plegable, useMovil, useBorrador, useFicha, AvisoChoque, Recuperado, useAlVolver, ErrorCarga, AMARILLO, AMARILLO_SUAVE, Aviso, Boton, Campo, Dias, Entrada, Grupo, Ic, Inicial, ROJO, Selector, Tarjeta, Titulo, Ventana, hace } from "./ui";
const { useEffect, useMemo, useRef, useState, useCallback } = React;

export const ESTADOS = [
  { id: "sin_contactar", n: "Sin contactar", c: "#A1A1AA" }, { id: "contactado", n: "Contactado", c: "#60A5FA" },
  { id: "esperando", n: "Esperando respuesta", c: "#FACC15" }, { id: "reunion", n: "Reunión", c: "#A78BFA" },
  { id: "propuesta", n: "Propuesta enviada", c: "#FB923C" }, { id: "cerrado", n: "Cerrado", c: "#22C55E" }, { id: "rechazado", n: "Rechazado", c: "#F87171" }];
export const estadoDe = (id) => ESTADOS.find(e => e.id === id) || ESTADOS[0];
/** Lo que se puede buscar en el mapa (etiquetas de OpenStreetMap). */
export const TIPOS = [
  { id: "compraventa", n: "Compraventas y concesionarios", q: ['["shop"="car"]'] },
  { id: "taller", n: "Talleres", q: ['["shop"="car_repair"]', '["craft"="car_repair"]'] },
  { id: "motos", n: "Motos", q: ['["shop"="motorcycle"]', '["shop"="motorcycle_repair"]'] },
  { id: "neumaticos", n: "Neumáticos y recambios", q: ['["shop"="tyres"]', '["shop"="car_parts"]'] },
  { id: "lavado", n: "Lavaderos", q: ['["amenity"="car_wash"]'] },
  { id: "alquiler", n: "Alquiler de coches", q: ['["amenity"="car_rental"]'] },
  { id: "gimnasio", n: "Gimnasios", q: ['["leisure"="fitness_centre"]', '["leisure"="sports_centre"]["sport"="fitness"]'] },
  { id: "restaurante", n: "Restaurantes y comida", q: ['["amenity"="restaurant"]', '["amenity"="fast_food"]'] },
  { id: "inmobiliaria", n: "Inmobiliarias", q: ['["office"="estate_agent"]'] },
  { id: "peluqueria", n: "Peluquerías y estética", q: ['["shop"="hairdresser"]', '["shop"="beauty"]'] },
  // (0.27.0, 22-12) MDM ya lleva reformas y pisos vacacionales
  { id: "reformas", n: "Reformas y obras", q: ['["craft"~"^(builder|carpenter|tiler|plasterer|painter|plumber)$"]', '["office"="construction_company"]', '["shop"~"^(kitchen|bathroom_furnishing|tiles)$"]'] },
  { id: "alojamiento", n: "Pisos vacacionales y alojamientos", q: ['["tourism"~"^(apartment|guest_house|chalet)$"]'] },
  { id: "clinica", n: "Clínicas", q: ['["amenity"="dentist"]', '["amenity"="clinic"]', '["healthcare"="physiotherapist"]'] },
];
const nombreTipo = (id) => (TIPOS.find(t => t.id === id) || {}).n || id || "";
const hoyISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
export const vencido = (p) => p.proximo_fecha && p.proximo_fecha <= hoyISO() && !["cerrado", "rechazado"].includes(p.estado);
const fechaBonita = (f) => { if (!f) return ""; const [y, m, d] = f.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }); };

/* ---------------- OpenStreetMap */
/* Los servidores públicos de Overpass fallan a menudo (10-12: el principal vetaba la IP de casa y dos réplicas daban error):
 * se prueban por orden y vale el primero que devuelva JSON con «elements». El último que funcionó va primero la próxima vez. */
const OVERPASS = ["https://overpass-api.de/api/interpreter", "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  "https://overpass.private.coffee/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
async function overpass(q) {
  let bueno = null; try { bueno = localStorage.getItem("rmdm_overpass"); } catch (e) {}
  const orden = bueno && OVERPASS.includes(bueno) ? [bueno, ...OVERPASS.filter(u => u !== bueno)] : OVERPASS;
  let saturado = false;
  for (const u of orden) {
    try {
      const r = await fetch(u, { method: "POST", body: "data=" + encodeURIComponent(q), headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(u === orden[0] ? 15000 : 20000) });
      if (r.status === 429) { saturado = true; continue; }
      if (!r.ok) continue;
      const j = await r.json().catch(() => null);
      if (!j || !Array.isArray(j.elements)) continue;
      try { localStorage.setItem("rmdm_overpass", u); } catch (e) {}
      return j;
    } catch (e) { /* siguiente */ }
  }
  throw new Error(saturado ? "El buscador de mapas está saturado: prueba en un minuto" : "El buscador de mapas no responde ahora. Prueba en un rato o busca por nombre.");
}
/* (0.7.1, 10-12, él: «el mapa es un punto fuerte… ¿por qué tarda tanto?») La búsqueda por tipo la hace el servidor: en
 * España tiene guardados todos los negocios de OpenStreetMap (responde al momento); fuera de España pregunta a Overpass.
 * Si el servidor no contesta, se prueba como antes, directamente contra Overpass desde aquí. */
async function buscarTipo(tipo, b) {
  try {
    const r = await api("osm_buscar", { tipo: tipo.id, caja: [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map(x => +x.toFixed(4)) });
    return r.lugares || [];
  } catch (e) {
    if (e.codigo === 400) throw e;          // «Acerca un poco más el mapa»…
    return await buscarTipoDirecto(tipo, b);
  }
}
async function buscarTipoDirecto(tipo, b) {
  const caja = [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()].map(x => x.toFixed(4)).join(",");
  const q = "[out:json][timeout:25];(" + tipo.q.map(f => "nwr" + f + "[name](" + caja + ");").join("") + ");out center tags 300;";
  const j = await overpass(q);
  return (j.elements || []).map(e => { const t = e.tags || {};
    return { osm: e.type.charAt(0) + e.id, nombre: t.name, tipo: tipo.id, lat: e.lat || (e.center && e.center.lat), lon: e.lon || (e.center && e.center.lon),
      direccion: [t["addr:street"], t["addr:housenumber"]].filter(Boolean).join(" "), ciudad: t["addr:city"] || "", telefono: t.phone || t["contact:phone"] || "",
      web: t.website || t["contact:website"] || "" }; }).filter(x => x.nombre && x.lat);
}
async function buscarNombre(texto, b) {
  const p = new URLSearchParams({ format: "jsonv2", q: texto, limit: "15", "accept-language": "es", addressdetails: "1", extratags: "1" });
  if (b) { p.set("viewbox", [b.getWest(), b.getNorth(), b.getEast(), b.getSouth()].map(x => x.toFixed(4)).join(",")); }
  const r = await fetch("https://nominatim.openstreetmap.org/search?" + p, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("El buscador de sitios no responde");
  return ((await r.json()) || []).map(x => { const a = x.address || {}, t = x.extratags || {};
    return { osm: (x.osm_type || "").charAt(0) + x.osm_id, nombre: x.name || (x.display_name || "").split(",")[0], tipo: "", lat: +x.lat, lon: +x.lon,
      direccion: [a.road, a.house_number].filter(Boolean).join(" "), ciudad: a.city || a.town || a.village || "", telefono: t.phone || "", web: t.website || "" }; }).filter(x => x.nombre);
}

function pin(color, borde, txt) {
  return L.divIcon({ className: "mdm-pin", iconSize: [26, 26], iconAnchor: [13, 13],
    html: `<div style="width:22px;height:22px;margin:2px;border-radius:50%;background:${color};border:2.5px solid ${borde};box-shadow:0 3px 10px rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font:900 10px Inter,sans-serif;color:#111">${txt || ""}</div>` });
}

/** Los prospectos (todo el equipo los comparte). */
export function useProspectos() {
  const { d: lista, error, cargar, cambiar } = useCarga("prospectos", () => api("prospectos").then(r => r.prospectos));
  const setLista = useCallback((xs) => cambiar(() => xs), []);   // eslint-disable-line
  useAlVolver(cargar);
  return { lista, setLista, error, cargar };
}

export function Captacion({ datos, setDatos, yo, admin, aviso, pc }) {
  const { lista, setLista, error, cargar } = useProspectos();
  const gm = useClaveMaps();   // (0.13) con clave, el mapa es el de Google
  const [modo, setModo] = useState(() => { try { return localStorage.getItem("rmdm_capt_modo") || "mapa"; } catch (e) { return "mapa"; } });
  const [abierto, setAbierto] = useState(null), [nuevo, setNuevo] = useState(null);
  const ponModo = (m) => { setModo(m); try { localStorage.setItem("rmdm_capt_modo", m); } catch (e) {} };
  const p = (lista || []).find(x => x.id === abierto);
  const cuenta = (e) => (lista || []).filter(x => x.estado === e).length;
  const zonas = useMemo(() => [...new Set((lista || []).map(x => x.zona).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")), [lista]);
  // (0.8.5) los que faltan por situar (añadidos a mano con dirección) o sin zona: el servidor los completa de pocos en pocos
  const situando = useRef(false);
  useEffect(() => {
    if (!lista || situando.current) return;
    if (!lista.some(x => (x.lat == null && x.direccion) || (x.lat != null && (!x.zona_osm || !x.cp)))) return;
    situando.current = true;
    (async () => { for (let i = 0; i < 8; i++) {
      try { const r = await api("prospectos_situar"); if (r.hechos) setLista(r.prospectos); if (!r.hechos || !r.quedan) break; } catch (e) { break; } } })();
  }, [lista]);
  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    {pc && <Titulo accion={<Boton peque tipo="amarillo" icono="mas" onClick={() => setNuevo({})}>A mano</Boton>}>Captación</Titulo>}
    <div style={{ display: "flex", gap: 8 }}>
    <div style={{ flex: 1, display: "flex", gap: 4, background: "var(--card)", border: "1px solid var(--border)", borderRadius: 11, padding: 3 }}>
      {[["mapa", "Mapa"], ["tablero", "Tablero"]].map(([id, n]) => <button key={id} onClick={() => ponModo(id)} style={{ flex: 1, minHeight: pc ? 38 : 44, borderRadius: 8, padding: "8px 10px", fontSize: pc ? 13.5 : 14.5, fontWeight: 700, border: "none", cursor: "pointer", fontFamily: "inherit",
        background: modo === id ? AMARILLO_SUAVE : "transparent", color: modo === id ? AMARILLO : "var(--text-2)" }}>{n}{id === "tablero" && lista ? " · " + lista.length : ""}</button>)}
    </div>{!pc && <Boton tipo="amarillo" icono="mas" aria-label="Añadir un negocio a mano" onClick={() => setNuevo({})} style={{ width: 52, padding: 0, flex: "none" }} />}</div>
    {error && !lista && <ErrorCarga error={error} onReintentar={cargar} />}
    {modo === "mapa" && gm.clave && gm.rechazada && <div style={{ order: pc ? 0 : 5, display: "flex", flexDirection: "column", gap: 8 }}>
      <Aviso tipo="error">Google ha rechazado la clave del mapa (revisa en Google Cloud que estén activadas «Maps JavaScript API» y «Places API (New)» y que tenga facturación). Mientras, va el mapa de siempre.</Aviso>
      {admin && <ClaveMaps admin cambiar poner={gm.poner} aviso={aviso} />}</div>}
    {modo === "mapa" && gm.clave === "" && <div style={{ order: pc ? 0 : 5 }}><ClaveMaps admin={admin} poner={gm.poner} aviso={aviso} /></div>}
    {modo === "mapa" ? (gm.clave && !gm.rechazada ? <SiFallaGoogle otro={<Mapa yo={yo} lista={lista || []} onAbrir={setAbierto} onNuevo={setNuevo} pc={pc} aviso={aviso} setLista={setLista} />}>
        <MapaGoogle clave={gm.clave} yo={yo} lista={lista || []} datos={datos} onAbrir={setAbierto} onNuevo={setNuevo} pc={pc} aviso={aviso} setLista={setLista} admin={admin} poner={gm.poner} /></SiFallaGoogle>
      : gm.clave == null ? null : <Mapa yo={yo} lista={lista || []} onAbrir={setAbierto} onNuevo={setNuevo} pc={pc} aviso={aviso} setLista={setLista} />)
      : <Tablero lista={lista} datos={datos} onAbrir={setAbierto} pc={pc} cuenta={cuenta} setLista={setLista} aviso={aviso} />}
    {p && <FichaProspecto key={p.id} zonas={zonas} p={p} datos={datos} setDatos={setDatos} yo={yo} admin={admin} aviso={aviso} setLista={setLista} onCerrar={() => setAbierto(null)} />}
    {nuevo && <NuevoProspecto zonas={zonas} base={nuevo} datos={datos} yo={yo} aviso={aviso} setLista={setLista} onCerrar={() => setNuevo(null)} onCreado={(id) => { setNuevo(null); setAbierto(id); }} />}
  </div>;
}

/* (0.13) si el mapa de Google se rompe por lo que sea, no se queda la pantalla en blanco: vuelve el de OpenStreetMap */
class SiFallaGoogle extends React.Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(e) { try { console.error("Mapa de Google:", e); } catch (x) {} }
  render() { return this.state.error ? <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <Aviso tipo="error">El mapa de Google ha fallado ({String(this.state.error.message || this.state.error).slice(0, 120)}). Va el mapa de siempre.</Aviso>{this.props.otro}</div> : this.props.children; }
}
/* ---------------- Mapa en el móvil (0.27.0): el mapa ocupa la pantalla. Antes había cuatro filas de controles encima y se veía media
 * ciudad. Buscar y filtrar salen de abajo; lo que se usa andando (dónde estoy, añadir, ruta) va abajo, a mano. */
export const ALTO_MAPA_MOVIL = "calc(100dvh - 226px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))";
const FLOTA = { background: "rgba(14,14,17,.94)", border: "1px solid rgba(255,255,255,.16)", boxShadow: "0 4px 14px rgba(0,0,0,.45)" };
export function BuscadorMapa({ buscando, listo = true, lista, filtro, setFiltro, onTipo, onNombre, extra }) {
  const [hoja, setHoja] = useState(null), [texto, setTexto] = useState("");
  const est = estadoDe(filtro);
  const nombre = () => { if (texto.trim().length >= 2) { setHoja(null); onNombre(texto.trim()); } };
  return <>
    <div style={{ position: "absolute", left: 10, right: 10, top: 10, zIndex: 600, display: "flex", gap: 8 }}>
      <button type="button" disabled={!listo || buscando} onClick={() => setHoja("buscar")} style={{ flex: 1, minWidth: 0, minHeight: 48, display: "flex", alignItems: "center", gap: 10, padding: "0 15px", borderRadius: 999, color: "var(--text-2)", fontSize: 15.5, fontFamily: "inherit", cursor: "pointer", ...FLOTA }}>
        <Ic n="buscar" tam={18} color={AMARILLO} />{buscando ? "Buscando…" : "Buscar negocios"}</button>
      <button type="button" onClick={() => setHoja("filtro")} style={{ flex: "none", minHeight: 48, maxWidth: 150, padding: "0 15px", borderRadius: 999, color: filtro === "todos" ? "var(--text-2)" : est.c, fontSize: 14.5, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", ...FLOTA }}>
        {filtro === "todos" ? "Todos · " + lista.length : est.n}</button></div>
    {hoja === "buscar" && <Ventana titulo="Buscar negocios" onCerrar={() => setHoja(null)} ancho={480}>
      <form onSubmit={e => { e.preventDefault(); nombre(); }} style={{ display: "flex", gap: 8 }}>
        <Entrada value={texto} onChange={e => setTexto(e.target.value)} type="search" enterKeyHint="search" placeholder="Por su nombre" style={{ flex: 1, minWidth: 0, fontSize: 16 }} />
        <Boton type="submit" tipo="amarillo" disabled={texto.trim().length < 2} style={{ flex: "none" }}>Buscar</Boton></form>
      <Grupo etiqueta="O todos los de un tipo, en lo que se ve del mapa"><div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {TIPOS.map(t => <FiltroChip key={t.id} onClick={() => { setHoja(null); onTipo(t.id); }}>{t.n}</FiltroChip>)}</div></Grupo></Ventana>}
    {hoja === "filtro" && <Ventana titulo="Qué se ve en el mapa" onCerrar={() => setHoja(null)} ancho={480}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}><FiltroChip on={filtro === "todos"} onClick={() => { setFiltro("todos"); setHoja(null); }}>Todos · {lista.length}</FiltroChip>
        {ESTADOS.map(e => { const n = lista.filter(x => x.estado === e.id).length; return n ? <FiltroChip key={e.id} c={e.c} on={filtro === e.id} onClick={() => { setFiltro(e.id); setHoja(null); }}>{e.n} · {n}</FiltroChip> : null; })}</div>
      {extra}</Ventana>}
  </>;
}
/** Los botones del mapa en el móvil, abajo. ops: [{ ic, n, on, onClick }]. */
export function BotonesMapa({ ops, abajo = 12 }) {
  return <div style={{ position: "absolute", left: 10, right: 10, bottom: abajo, zIndex: 600, display: "flex", gap: 8, justifyContent: "center" }}>
    {ops.map(o => <button key={o.n} type="button" onClick={o.onClick} style={{ flex: "0 1 auto", minHeight: 48, display: "inline-flex", alignItems: "center", gap: 7, padding: "0 14px", borderRadius: 999, fontSize: 14, fontWeight: 700, fontFamily: "inherit", cursor: "pointer", whiteSpace: "nowrap", ...FLOTA,
      ...(o.on ? { background: AMARILLO, color: "#111", borderColor: AMARILLO } : { color: "var(--text)" }) }}><Ic n={o.ic} tam={17} />{o.n}</button>)}</div>;
}
/* ---------------- Mapa */
function Mapa({ yo, lista, onAbrir, onNuevo, pc, aviso, setLista }) {
  const caja = useRef(null), mapa = useRef(null), capa = useRef(null), capaRes = useRef(null), ponerRef = useRef(false);
  const [tipo, setTipo] = useState(() => { try { return localStorage.getItem("rmdm_capt_tipo") || "compraventa"; } catch (e) { return "compraventa"; } });
  const [texto, setTexto] = useState(""), [resultados, setResultados] = useState([]), [buscando, setBuscando] = useState(false), [msg, setMsg] = useState("");
  const [elegido, setElegido] = useState(null), [poner, setPoner] = useState(false), [filtro, setFiltro] = useState("todos");
  ponerRef.current = poner;
  const guardadosOsm = useMemo(() => new Map(lista.filter(x => x.osm).map(x => [x.osm, x])), [lista]);
  const visibles = lista.filter(x => x.lat != null && x.lon != null && (filtro === "todos" || x.estado === filtro));
  const sinPunto = lista.filter(x => x.lat == null || x.lon == null);

  useEffect(() => {
    if (!caja.current || mapa.current) return;
    let centro = [37.7796, -3.7849], zoom = 13;   // Jaén
    try { const g = JSON.parse(localStorage.getItem("rmdm_capt_vista") || "null"); if (g) { centro = g.c; zoom = g.z; } } catch (e) {}
    const m = L.map(caja.current, { zoomControl: false }).setView(centro, zoom);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, className: "mdm-teselas",
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(m);
    if (!esMovil()) L.control.zoom({ position: "topright" }).addTo(m);   // en el móvil se acerca con los dedos
    capaRes.current = L.layerGroup().addTo(m);
    capa.current = L.layerGroup().addTo(m);
    m.on("moveend", () => { try { const c = m.getCenter(); localStorage.setItem("rmdm_capt_vista", JSON.stringify({ c: [c.lat, c.lng], z: m.getZoom() })); } catch (e) {} });
    m.on("click", (e) => {
      if (ponerRef.current) { setPoner(false); onNuevo({ lat: e.latlng.lat, lon: e.latlng.lng }); return; }
      setElegido(null);
    });
    mapa.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize()); ro.observe(caja.current);
    return () => { ro.disconnect(); m.remove(); mapa.current = null; };
  }, []);
  // guardados, con el color de su estado
  useEffect(() => {
    const m = mapa.current; if (!m) return;
    capa.current.clearLayers();
    const vistos = new Map();   // (0.8.5) varios en el mismo punto (mismo número del polígono): se abren en abanico para verlos todos
    for (const x of visibles) { const e = estadoDe(x.estado), k = (+x.lat).toFixed(5) + "," + (+x.lon).toFixed(5), n = vistos.get(k) || 0; vistos.set(k, n + 1);
      const ang = n * 2.4, r = n ? 0.00012 * Math.sqrt(n) : 0;
      L.marker([x.lat + r * Math.cos(ang), x.lon + r * Math.sin(ang) * 1.3], { icon: pin(e.c, "#0b0b0e"), zIndexOffset: 500, keyboard: false, title: x.nombre })
        .on("click", (ev) => { L.DomEvent.stopPropagation(ev); setElegido({ guardado: x.id }); }).addTo(capa.current); }
  }, [visibles.map(x => x.id + x.estado + x.lat + x.lon).join("|")]);
  // resultados de la búsqueda (gris; los ya guardados no se repiten)
  useEffect(() => {
    const m = mapa.current; if (!m) return;
    capaRes.current.clearLayers();
    resultados.forEach((x, i) => { if (guardadosOsm.has(x.osm)) return;
      L.marker([x.lat, x.lon], { icon: pin("#E4E4E7", "#52525B"), keyboard: false, title: x.nombre })
        .on("click", (ev) => { L.DomEvent.stopPropagation(ev); setElegido({ res: i }); }).addTo(capaRes.current); });
  }, [resultados, guardadosOsm]);

  const buscar = async (porNombre, tipoB = tipo, textoB = texto) => {   // (0.27.0) tipo y texto: los de la hoja del móvil
    const m = mapa.current; if (!m) return;
    if (!porNombre && m.getZoom() < 11) { setMsg("Acerca más el mapa (una ciudad o un barrio) para buscar por tipo."); return; }
    setBuscando(true); setMsg(porNombre ? "" : "Buscando…"); setElegido(null);
    try {
      const r = porNombre ? await buscarNombre(textoB, m.getBounds()) : await buscarTipo(TIPOS.find(t => t.id === tipoB), m.getBounds());
      setResultados(r);
      const nuevos = r.filter(x => !guardadosOsm.has(x.osm)).length;
      setMsg(!r.length ? "No sale nada aquí. OpenStreetMap no tiene todos los negocios: los que falten, añádelos a mano." : r.length + " encontrados" + (r.length - nuevos ? " (" + (r.length - nuevos) + " ya en captación)" : "") + ".");
      if (porNombre && r.length) m.fitBounds(r.map(x => [x.lat, x.lon]), { padding: [40, 40], maxZoom: 16 });
    } catch (e) { setMsg(e.message); }
    setBuscando(false);
  };
  const aqui = () => { if (!navigator.geolocation || !mapa.current) return;
    navigator.geolocation.getCurrentPosition((p) => mapa.current.setView([p.coords.latitude, p.coords.longitude], 14), () => aviso("No se pudo saber dónde estás"), { timeout: 15000, maximumAge: 60000 }); };
  const [detalles, setDetalles] = React.useState({});
  const guardar = async (x0, estado) => {
    // (0.7.4) si ya se sabe su teléfono o su web por lo público, se guardan con él
    const d = detalles[x0.osm], rd = (d && d.redes) || {};
    const x = d ? { ...x0, telefono: x0.telefono || (d.telefonos || [])[0] || "", web: x0.web || d.web || "", instagram: rd.instagram || "", tiktok: rd.tiktok || "" } : x0;
    try { const r = await api("prospecto_guardar", { ...x, estado, lleva: "" }); setLista(r.prospectos); aviso(r.ya ? "Ya estaba en captación" : x.nombre + ": " + estadoDe(estado).n.toLowerCase()); setElegido({ guardado: r.prospecto.id }); }
    catch (e) { aviso(e.message); }
  };
  const res = elegido && elegido.res != null ? resultados[elegido.res] : null;
  const gua = elegido && elegido.guardado ? lista.find(x => x.id === elegido.guardado) : null;
  const alto = pc ? "min(68vh, 640px)" : ALTO_MAPA_MOVIL;
  const elegirTipo = (id) => { setTipo(id); try { localStorage.setItem("rmdm_capt_tipo", id); } catch (x) {} };

  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <style>{`.mdm-pin{background:none;border:none}.mdm-teselas{filter:invert(1) hue-rotate(180deg) brightness(.9) contrast(.88) saturate(.6)}
.mdm-mapa .leaflet-control-attribution{background:rgba(9,9,11,.75);color:#a1a1aa;font-size:10px}.mdm-mapa .leaflet-control-attribution a{color:#d4d4d8}
.mdm-mapa .leaflet-bar a{background:#18181b;color:#e4e4e7;border-color:#27272a}${poner ? ".mdm-mapa .leaflet-container{cursor:crosshair}" : ""}`}</style>
    {pc && <><div style={{ display: "flex", gap: 6, flexWrap: pc ? "nowrap" : "wrap" }}>
      <Selector value={tipo} onChange={e => { setTipo(e.target.value); try { localStorage.setItem("rmdm_capt_tipo", e.target.value); } catch (x) {} }} style={{ flex: "1 1 200px", padding: "9px 10px", fontSize: 16 }}>
        {TIPOS.map(t => <option key={t.id} value={t.id}>{t.n}</option>)}</Selector>
      <Boton tipo="amarillo" peque disabled={buscando} onClick={() => buscar(false)} style={{ flex: "none" }}>{buscando ? "Buscando…" : "Buscar aquí"}</Boton>
    </div>
    <form onSubmit={e => { e.preventDefault(); if (texto.trim().length >= 2) buscar(true); }} style={{ display: "flex", gap: 6 }}>
      <Entrada value={texto} onChange={e => setTexto(e.target.value)} placeholder="O por nombre: Trasierra Motor, Jaén" style={{ padding: "9px 11px", fontSize: 16 }} />
      <Boton peque type="submit" disabled={buscando || texto.trim().length < 2}>Buscar</Boton>
    </form>
    <div style={{ display: "flex", gap: 5, overflowX: "auto", paddingBottom: 2 }}>
      <FiltroChip on={filtro === "todos"} onClick={() => setFiltro("todos")}>Todos · {lista.length}</FiltroChip>
      {ESTADOS.map(e => { const n = lista.filter(x => x.estado === e.id).length; return n ? <FiltroChip key={e.id} c={e.c} on={filtro === e.id} onClick={() => setFiltro(e.id)}>{e.n} · {n}</FiltroChip> : null; })}
    </div></>}
    {sinPunto.length > 0 && <div style={{ order: pc ? 0 : 2, display: "flex", flexDirection: "column", gap: 7, padding: "10px 12px", borderRadius: 12, border: "1px solid rgba(250,204,21,.35)", background: "rgba(250,204,21,.06)" }}>
      <div style={{ fontSize: 13, lineHeight: 1.45 }}><b>{sinPunto.length === 1 ? "1 negocio no sale" : sinPunto.length + " negocios no salen"} en el mapa</b>: no tienen ubicación. Ábrelo y pon su dirección completa o pega su enlace de Google Maps.</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{sinPunto.slice(0, 12).map(x => <Boton key={x.id} peque onClick={() => onAbrir(x.id)}>{x.nombre}</Boton>)}</div>
    </div>}
    <div className="mdm-mapa" style={{ isolation: "isolate", position: "relative", borderRadius: 16, overflow: "hidden", border: "1px solid var(--border)" }}>
      <div ref={caja} style={{ height: alto, minHeight: 300, background: "#0b0b0e" }} />
      {!pc && <BuscadorMapa buscando={buscando} lista={lista} filtro={filtro} setFiltro={setFiltro} onTipo={(id) => { elegirTipo(id); buscar(false, id); }} onNombre={(t) => { setTexto(t); buscar(true, tipo, t); }} />}
      {!pc && !res && !gua && <BotonesMapa ops={[{ ic: "pin", n: "Dónde estoy", onClick: aqui }, { ic: "mas", n: poner ? "Toca el mapa…" : "Añadir aquí", on: poner, onClick: () => setPoner(!poner) }]} />}
      {pc && <div style={{ position: "absolute", left: 8, top: 8, zIndex: 600, display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
        <Boton peque icono="pin" onClick={aqui} style={{ background: "rgba(14,14,17,.92)" }}>Dónde estoy</Boton>
        <Boton peque icono="mas" onClick={() => setPoner(!poner)} style={poner ? {} : { background: "rgba(14,14,17,.92)" }} tipo={poner ? "amarillo" : "normal"}>{poner ? "Toca el mapa…" : "Añadir aquí"}</Boton>
      </div>}
      {msg && !res && !gua && <div onClick={pc ? undefined : () => setMsg("")} style={{ position: "absolute", left: 8, right: 8, bottom: pc ? 8 : 70, zIndex: 600, padding: "9px 12px", borderRadius: 12, background: "rgba(14,14,17,.95)", border: "1px solid var(--border)", fontSize: 13, color: "var(--text-2)", lineHeight: 1.4 }}>{msg}</div>}
      {res && <Hoja onCerrar={() => setElegido(null)} titulo={res.nombre} sub={[res.direccion, res.ciudad].filter(Boolean).join(", ") || nombreTipo(res.tipo)}>
        <div style={{ fontSize: 12, color: "var(--text-3)", fontWeight: 700 }}>Guardar en captación como:</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {ESTADOS.filter(e => e.id !== "cerrado").map(e => <button key={e.id} onClick={() => guardar(res, e.id)} style={{ padding: "7px 11px", borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
            background: e.c + "1F", color: e.c, border: "1px solid " + e.c + "55" }}>{e.n}</button>)}
        </div>
        <InfoPublica lugar={res} compacto onDetalle={(d) => setDetalles(x => ({ ...x, [res.osm]: d }))} />
      </Hoja>}
      {gua && <Hoja onCerrar={() => setElegido(null)} titulo={gua.nombre} sub={[gua.direccion, gua.ciudad].filter(Boolean).join(", ")} color={estadoDe(gua.estado).c}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <EstadoChip id={gua.estado} />{gua.proximo_fecha && <span style={{ fontSize: 12.5, color: vencido(gua) ? ROJO : "var(--text-2)" }}>{fechaBonita(gua.proximo_fecha)}{gua.proximo_paso ? ": " + gua.proximo_paso : ""}</span>}</div>
        <Boton peque onClick={() => onAbrir(gua.id)} icono="der">Abrir ficha</Boton>
        <InfoPublica lugar={gua} compacto />
      </Hoja>}
    </div>
  </div>;
}
/* ---------------------------------------------------------------- (0.7.4) lo público del negocio
 * Él: «debe haber más información de la empresa que hayamos seleccionado… que salgan los enlaces de su perfil, de su cuenta,
 * su página web, que salga todo lo que tenga en público». El servidor junta OpenStreetMap y su propia web (osm_detalle);
 * aquí se enseña con enlaces que se tocan y, siempre, los atajos para buscarlo en Google, Maps, Instagram y TikTok. */
const DIAS_OSM = { Mo: "L", Tu: "M", We: "X", Th: "J", Fr: "V", Sa: "S", Su: "D", PH: "festivos" };
const horarioBonito = (h) => String(h || "").replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH)\b/g, d => DIAS_OSM[d]).replace(/\boff\b/g, "cerrado").replace(/;\s*/g, " · ").replace(/,/g, ", ");
const REDES_VER = [["instagram", "Instagram"], ["tiktok", "TikTok"], ["facebook", "Facebook"], ["youtube", "YouTube"], ["linkedin", "LinkedIn"], ["x", "X"]];
const cacheDetalle = new Map();
function Enlace({ href, icono, children, c }) {
  return <a href={href} target="_blank" rel="noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 36, padding: "6px 11px", borderRadius: 999, textDecoration: "none",
    fontSize: 13, fontWeight: 700, color: c || "var(--text)", background: "rgba(255,255,255,.05)", border: "1px solid var(--border)", whiteSpace: "nowrap" }}><Ic n={icono} tam={15} />{children}</a>;
}
export function InfoPublica({ lugar, compacto, onDetalle, onUsar, ficha }) {
  const clave = lugar.osm || lugar.web || "";
  const [d, setD] = React.useState(() => cacheDetalle.get(clave)), [cargando, setCargando] = React.useState(false);
  React.useEffect(() => {
    let vivo = true;
    if (!clave) { setD(null); return; }
    if (cacheDetalle.has(clave)) { const x = cacheDetalle.get(clave); setD(x); onDetalle && onDetalle(x); return; }
    setD(undefined); setCargando(true);
    api("osm_detalle", { osm: lugar.osm || "", web: lugar.web || "" }).then(r => { cacheDetalle.set(clave, r.detalle); if (vivo) { setD(r.detalle); onDetalle && onDetalle(r.detalle); } })
      .catch(() => { if (vivo) setD(null); }).finally(() => vivo && setCargando(false));
    return () => { vivo = false; };
  }, [clave]);
  const q = [lugar.nombre, lugar.ciudad].filter(Boolean).join(" ");
  const buscar = <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    <div style={{ fontSize: 11.5, fontWeight: 800, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".04em" }}>Buscarlo en</div>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <Enlace href={"https://www.google.com/search?q=" + encodeURIComponent(q)} icono="buscar">Google</Enlace>
      <Enlace href={enlaceVer(lugar)} icono="pin">Maps y reseñas</Enlace>
      <Enlace href={"https://www.google.com/search?q=" + encodeURIComponent("site:instagram.com " + q)} icono="instagram">Instagram</Enlace>
      <Enlace href={"https://www.tiktok.com/search?q=" + encodeURIComponent(q)} icono="tiktok">TikTok</Enlace>
    </div></div>;
  const det = d || {}, redes = REDES_VER.filter(([k]) => det.redes && det.redes[k]);
  const tels = det.telefonos || [], correos = det.correos || [];
  const hay = d && (det.web || redes.length || tels.length || correos.length || det.horario || det.descripcion || det.whatsapp);
  const rd = det.redes || {};
  const faltan = onUsar && d && ((!lugar.telefono && tels[0]) || (!lugar.web && det.web) || (!lugar.instagram && rd.instagram) || (!lugar.tiktok && rd.tiktok));
  return <div style={{ display: "flex", flexDirection: "column", gap: 10, ...(ficha ? { padding: 12, borderRadius: 12, border: "1px solid var(--border)", background: "rgba(255,255,255,.02)" } : {}) }}>
    {ficha && <div style={{ fontWeight: 800, fontSize: 14 }}>Lo que tiene en público</div>}
    {cargando && <div style={{ fontSize: 13, color: "var(--text-3)" }}>Buscando su web, sus redes y sus teléfonos…</div>}
    {!cargando && d !== undefined && !hay && <div style={{ fontSize: 13, color: "var(--text-3)" }}>{clave ? "No hay nada público guardado de este negocio: búscalo abajo." : "Sin datos del mapa: búscalo abajo."}</div>}
    {hay && <>
      {!compacto && det.imagen && <img src={det.imagen} alt="" loading="lazy" referrerPolicy="no-referrer" onError={e => { e.currentTarget.style.display = "none"; }}
        style={{ width: "100%", maxHeight: 170, objectFit: "cover", borderRadius: 10, border: "1px solid var(--border)", display: "block" }} />}
      {(det.web || redes.length || det.whatsapp) && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {det.web && <Enlace href={det.web} icono="globo" c={AMARILLO}>{det.web.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "")}</Enlace>}
        {redes.map(([k, n]) => <Enlace key={k} href={det.redes[k]} icono={k === "x" ? "x" : k}>{n}</Enlace>)}
        {det.whatsapp && <Enlace href={"https://wa.me/" + det.whatsapp} icono="whatsapp" c="#22C55E">WhatsApp</Enlace>}
      </div>}
      {(tels.length > 0 || correos.length > 0) && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {tels.map(t => <Enlace key={t} href={"tel:" + t.replace(/[^\d+]/g, "")} icono="telefono">{t}</Enlace>)}
        {correos.map(c => <Enlace key={c} href={"mailto:" + c} icono="correo">{c}</Enlace>)}
      </div>}
      {det.horario && <div style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, color: "var(--text-2)", lineHeight: 1.45 }}><span style={{ color: "var(--text-3)", marginTop: 1 }}><Ic n="reloj" tam={15} /></span>{horarioBonito(det.horario)}</div>}
      {det.descripcion && <div style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.45, ...(compacto ? { display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" } : {}) }}>{det.descripcion}</div>}
      {faltan && <div><Boton peque icono="check" onClick={() => onUsar({ telefono: lugar.telefono || tels[0] || "", web: lugar.web || det.web || "", instagram: lugar.instagram || rd.instagram || "", tiktok: lugar.tiktok || rd.tiktok || "" })}>Pasar teléfono, web y redes a la ficha</Boton></div>}
      {!compacto && det.fuentes && det.fuentes.length > 0 && <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Sacado de {det.fuentes.join(" y ")}.</div>}
    </>}
    {buscar}
  </div>;
}

export function Hoja({ titulo, sub, color = AMARILLO, onCerrar, children }) {
  return <div style={{ position: "absolute", left: 8, right: 8, bottom: 8, zIndex: 650, padding: 12, borderRadius: 14, background: "rgba(14,14,17,.97)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 9, maxHeight: "60%", overflowY: "auto" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <span style={{ color }}><Ic n="pin" /></span>
      <div style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{titulo}</b>
        {sub && <span style={{ fontSize: 12, color: "var(--text-3)" }}>{sub}</span>}</div>
      <button type="button" onClick={onCerrar} aria-label="Cerrar" style={{ padding: 11, margin: -5, color: "var(--text-3)", background: "none", border: "none", cursor: "pointer" }}><Ic n="x" tam={18} /></button>
    </div>{children}</div>;
}
export function FiltroChip({ on, c = AMARILLO, onClick, children }) {
  return <button onClick={onClick} style={{ flex: "none", padding: esMovil() ? "8px 14px" : "6px 12px", minHeight: esMovil() ? 44 : 36, boxSizing: "border-box", borderRadius: 999, fontSize: esMovil() ? 14 : 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
    background: on ? c + "26" : "transparent", color: on ? c : "var(--text-2)", border: "1px solid " + (on ? c + "66" : "var(--border)") }}>{children}</button>;
}
export function EstadoChip({ id }) { const e = estadoDe(id);
  return <span style={{ fontSize: 12, fontWeight: 800, padding: "3px 9px", borderRadius: 999, background: e.c + "1F", color: e.c, border: "1px solid " + e.c + "55", whiteSpace: "nowrap" }}>{e.n}</span>; }

/* ---------------- Tablero */
function Tablero({ lista, datos, onAbrir, pc, cuenta, setLista, aviso }) {
  const [estado, setEstado] = useState("abiertos"), [q, setQ] = useState("");
  // (0.8.7) por zonas: cada ciudad es un desplegable con sus zonas y pueblos (una por código postal); en el PC, también por estado
  const [vista, setVista] = useState(() => { try { return localStorage.getItem("rmdm_capt_tablero") || "zonas"; } catch (e) { return "zonas"; } });
  const ponVista = (v) => { setVista(v); try { localStorage.setItem("rmdm_capt_tablero", v); } catch (e) {} };   // (0.26.0) era la misma clave que el sitio del mapa: elegir «Por estado» hacía que el mapa volviera a Jaén
  const [abiertas, setAbiertas] = useState(() => { try { return JSON.parse(localStorage.getItem("rmdm_capt_abiertas") || "null"); } catch (e) { return null; } });
  // (0.12, 16-12) él: «dentro de Córdoba… tiene que ser un desplegable cada uno. No que cuando se despliegue Córdoba salgan
  // todos desplegados». Cada zona o pueblo, plegada (solo su nombre y cuántos hay) hasta que se toca; se recuerda en este dispositivo.
  const [zonasAb, setZonasAb] = useState(() => { try { return JSON.parse(localStorage.getItem("rmdm_capt_zonas") || "[]"); } catch (e) { return []; } });
  const [renombrar, setRenombrar] = useState(null), [nombreZ, setNombreZ] = useState(""), [guardandoZ, setGuardandoZ] = useState(false);
  if (!lista) return <div style={{ color: "var(--text-3)", fontSize: 14 }}>Cargando…</div>;
  const quien = (id) => datos.equipo.find(u => u.id === id);
  const filtra = (x) => !q.trim() || (x.nombre + " " + (x.ciudad || "") + " " + (x.zona || "") + " " + (x.cp || "")).toLowerCase().includes(q.trim().toLowerCase());
  const deEstado = (x) => estado === "abiertos" ? !["cerrado", "rechazado"].includes(x.estado) : estado === "todos" || x.estado === estado;
  const orden = (a, b) => (a.proximo_fecha || "9999") < (b.proximo_fecha || "9999") ? -1 : (a.proximo_fecha || "9999") > (b.proximo_fecha || "9999") ? 1 : (b.actualizado || "").localeCompare(a.actualizado || "");
  const tarjeta = (x, sinZona) => <Tarjeta key={x.id} pad={11} onClick={() => onAbrir(x.id)} style={{ borderLeft: "3px solid " + estadoDe(x.estado).c }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 800, fontSize: pc ? 14.5 : 16, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.nombre}</div>
        <div style={{ fontSize: pc ? 12 : 13.5, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{(sinZona ? [nombreTipo(x.tipo), x.direccion] : [nombreTipo(x.tipo), x.zona, x.ciudad]).filter(Boolean).join(" · ") || "—"}</div></div>
      {x.lleva && quien(x.lleva) ? <Inicial nombre={quien(x.lleva).nombre} color={quien(x.lleva).color} tam={24} />
        : <span title="Lo llevan los dos" style={{ display: "inline-flex" }}>{datos.equipo.filter(u => u.estado === "activo").slice(0, 2).map((u, i) =>   // (0.8.4) sin nadie concreto = los dos
          <span key={u.id} style={{ marginLeft: i ? -8 : 0, borderRadius: "50%", boxShadow: "0 0 0 2px var(--card)" }}><Inicial nombre={u.nombre} color={u.color} tam={24} /></span>)}</span>}
      {!pc && contactoDe(x.telefono).tel && <a href={"tel:" + contactoDe(x.telefono).tel} aria-label={"Llamar a " + x.nombre} onClick={e => e.stopPropagation()} style={{ width: 44, height: 44, flex: "none", margin: "-4px -4px -4px 0", borderRadius: "50%", display: "grid", placeItems: "center", background: "rgba(34,197,94,.14)", border: "1px solid rgba(34,197,94,.4)", color: "#22C55E" }}><Ic n="telefono" tam={18} /></a>}
    </div>
    {(x.proximo_fecha || x.proximo_paso) && <div style={{ fontSize: pc ? 12.5 : 14, marginTop: 6, color: vencido(x) ? ROJO : "var(--text-2)", display: "flex", gap: 6, alignItems: "center" }}>
      <Ic n="reloj" tam={13} />{[x.proximo_fecha && fechaBonita(x.proximo_fecha), x.proximo_paso].filter(Boolean).join(": ")}</div>}
    {(!pc || vista === "zonas") && <div style={{ marginTop: 7 }}><EstadoChip id={x.estado} /></div>}
  </Tarjeta>;
  if (!lista.length) return <Tarjeta><div style={{ color: "var(--text-3)", fontSize: 14, lineHeight: 1.5 }}>Aún no hay negocios en captación. Búscalos en el mapa y guárdalos con su estado, o añádelos a mano.</div></Tarjeta>;
  const buscador = <div style={{ display: "flex", gap: 8 }}>
    <Entrada value={q} onChange={e => setQ(e.target.value)} placeholder={pc ? "Buscar por nombre, zona, ciudad o código postal" : "Buscar por nombre o zona"} style={{ padding: "9px 11px", fontSize: 16, flex: 1, minWidth: 0 }} />
    {pc && <div style={{ display: "flex", gap: 4, padding: 3, borderRadius: 10, background: "rgba(255,255,255,.04)", border: "1px solid var(--border)", flex: "none" }}>
      {[["zonas", "Por zonas"], ["estado", "Por estado"]].map(([id, n]) => <button key={id} onClick={() => ponVista(id)} style={{ minHeight: 36, padding: "6px 12px", borderRadius: 8, border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 700, fontSize: 13,
        background: vista === id ? AMARILLO_SUAVE : "transparent", color: vista === id ? AMARILLO : "var(--text-2)" }}>{n}</button>)}</div>}
  </div>;
  const chips = <div style={{ display: "flex", gap: 5, overflowX: "auto", paddingBottom: 2 }}>
    <FiltroChip on={estado === "abiertos"} onClick={() => setEstado("abiertos")}>En marcha</FiltroChip>
    {ESTADOS.map(e => cuenta(e.id) ? <FiltroChip key={e.id} c={e.c} on={estado === e.id} onClick={() => setEstado(e.id)}>{e.n} · {cuenta(e.id)}</FiltroChip> : null)}
    <FiltroChip on={estado === "todos"} onClick={() => setEstado("todos")}>Todos</FiltroChip>
  </div>;
  if (pc && vista === "estado") return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{buscador}
    <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 8, alignItems: "flex-start" }}>
      {ESTADOS.map(e => { const xs = lista.filter(x => x.estado === e.id && filtra(x)).sort(orden);
        return <div key={e.id} style={{ flex: "0 0 240px", display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 800, fontSize: 13.5, padding: "2px 4px" }}><span style={{ width: 9, height: 9, borderRadius: "50%", background: e.c }} />{e.n}<span style={{ color: "var(--text-3)", fontWeight: 600 }}>{xs.length}</span></div>
          {xs.map(x => tarjeta(x))}</div>; })}
    </div></div>;
  // ciudad (por los dos primeros números del código postal) › zona o pueblo (por el código postal)
  const xs = lista.filter(x => deEstado(x) && filtra(x)).sort(orden);
  const ciudades = new Map();
  for (const x of xs) { const c = x.provincia || (x.cp ? "Otras" : "Sin código postal"), z = x.cp || "-";
    if (!ciudades.has(c)) ciudades.set(c, new Map()); const m = ciudades.get(c); if (!m.has(z)) m.set(z, []); m.get(z).push(x); }
  const orCiudades = [...ciudades.keys()].sort((a, b) => a === "Sin código postal" ? 1 : b === "Sin código postal" ? -1 : a.localeCompare(b, "es"));
  const abierta = (c) => abiertas ? abiertas.includes(c) : orCiudades.length <= 2 || !!q.trim();
  const alternar = (c) => { const ya = orCiudades.filter(abierta), n = ya.includes(c) ? ya.filter(x => x !== c) : [...ya, c]; setAbiertas(n); try { localStorage.setItem("rmdm_capt_abiertas", JSON.stringify(n)); } catch (e) {} };
  const zonaAbierta = (c, cp, unica) => unica || !!q.trim() || zonasAb.includes(c + "|" + cp);
  const alternarZona = (c, cp) => { const k = c + "|" + cp, n = zonasAb.includes(k) ? zonasAb.filter(x => x !== k) : [...zonasAb, k]; setZonasAb(n); try { localStorage.setItem("rmdm_capt_zonas", JSON.stringify(n)); } catch (e) {} };
  const guardarNombre = async (cp, nombre) => {
    setGuardandoZ(true);
    try { const r = await api("zona_nombre", { cp, nombre }); setLista(r.prospectos); setRenombrar(null); aviso(nombre.trim() ? "Zona renombrada" : "Vuelve a su nombre automático"); }
    catch (e) { aviso(e.message); }
    setGuardandoZ(false);
  };
  const cabZona = (cp, ys, c, abZ, unica) => { const x = ys[0], sinCp = cp === "-";
    if (renombrar === cp) return <form onSubmit={e => { e.preventDefault(); guardarNombre(cp, nombreZ); }} style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", padding: "2px 0" }}>
      <Entrada autoFocus value={nombreZ} onChange={e => setNombreZ(e.target.value)} placeholder="Nombre de la zona" style={{ flex: "1 1 180px", minWidth: 0, fontSize: 16, padding: "8px 10px" }} />
      <Boton peque tipo="amarillo" type="submit" disabled={guardandoZ}>{guardandoZ ? "Guardando…" : "Guardar"}</Boton>
      {x.zona_puesta && <Boton peque disabled={guardandoZ} onClick={() => guardarNombre(cp, "")}>Automático</Boton>}
      <Boton peque onClick={() => setRenombrar(null)}>Cancelar</Boton></form>;
    return <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
      <button type="button" onClick={() => !unica && alternarZona(c, cp)} aria-expanded={abZ} disabled={unica}
        style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8, minHeight: 44, padding: "6px 4px", border: "none", background: "transparent", color: "var(--text)", cursor: unica ? "default" : "pointer", fontFamily: "inherit", textAlign: "left" }}>
        {unica ? <Ic n="pin" tam={14} /> : <Ic n={abZ ? "abajo" : "der"} tam={14} />}
        <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "baseline", gap: 7, flexWrap: "wrap" }}>
          <b style={{ fontSize: 14 }}>{sinCp ? "Sin código postal" : x.zona}</b>
          <span style={{ fontSize: 12, color: "var(--text-3)" }}>{sinCp ? "ponlo en su ficha o en la dirección" : (x.pueblo ? "pueblo · " : "") + cp}</span></span>
        <span style={{ fontSize: 12, fontWeight: 800, padding: "2px 9px", borderRadius: 999, background: "rgba(255,255,255,.06)", color: "var(--text-2)", flex: "none" }}>{ys.length}</span>
      </button>
      {!sinCp && abZ && <Boton peque icono="lapiz" onClick={() => { setRenombrar(cp); setNombreZ(x.zona || ""); }} style={{ flex: "none" }}>{pc ? "Cambiar nombre" : "Nombre"}</Boton>}
    </div>; };
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    {buscador}{chips}
    {!xs.length && <div style={{ color: "var(--text-3)", fontSize: 13.5 }}>Nada aquí.</div>}
    {orCiudades.map(c => { const m = ciudades.get(c), n = [...m.values()].reduce((a, ys) => a + ys.length, 0), ab = abierta(c);
      const zonasOrd = [...m.entries()].sort((a, b) => (a[1][0].pueblo ? 1 : 0) - (b[1][0].pueblo ? 1 : 0) || String(a[1][0].zona || a[0]).localeCompare(String(b[1][0].zona || b[0]), "es"));
      return <div key={c} style={{ borderRadius: 14, border: "1px solid var(--border)", background: "rgba(255,255,255,.02)" }}>
        <button onClick={() => alternar(c)} aria-expanded={ab} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 50, padding: "10px 14px", border: "none", background: "transparent", color: "var(--text)", cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
          <Ic n={ab ? "abajo" : "der"} tam={16} />
          <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 15.5 }}>{c}</b>
            <span style={{ display: "block", fontSize: 12, color: "var(--text-3)", marginTop: 1 }}>{m.size === 1 ? "1 zona" : m.size + " zonas y pueblos"}</span></span>
          <span style={{ fontSize: 13, fontWeight: 800, padding: "3px 10px", borderRadius: 999, background: AMARILLO_SUAVE, color: AMARILLO }}>{n}</span>
        </button>
        {ab && <div style={{ display: "flex", flexDirection: "column", gap: 4, padding: "0 12px 10px" }}>
          {zonasOrd.map(([cp, ys], k) => { const unica = zonasOrd.length === 1, abZ = zonaAbierta(c, cp, unica);
            return <div key={cp} style={{ display: "flex", flexDirection: "column", gap: 8, paddingBottom: abZ ? 8 : 0, borderTop: k ? "1px solid var(--border)" : "none" }}>
              {cabZona(cp, ys, c, abZ, unica)}
              {abZ && <div style={pc ? { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 8 } : { display: "flex", flexDirection: "column", gap: 8 }}>{ys.map(x => tarjeta(x, true))}</div>}
            </div>; })}
        </div>}
      </div>; })}
  </div>;
}

/* ---------------- Ficha y alta */
/** (0.8.8) «Ciudad o pueblo» como en RandomFood: escribes y eliges de la lista («La Carlota, Córdoba», «Córdoba (capital)»).
 *  OpenStreetMap (Nominatim), solo ciudades y pueblos de España; espera a que dejes de escribir (1 consulta por segundo como mucho). */
const sinTildes = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
async function buscarPueblos(texto) {
  const p = new URLSearchParams({ format: "jsonv2", q: texto, countrycodes: "es", featureType: "settlement", addressdetails: "1", limit: "8", "accept-language": "es" });
  const r = await fetch("https://nominatim.openstreetmap.org/search?" + p, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error("El buscador de ciudades no responde");
  const vistos = new Set();
  return ((await r.json()) || []).map(x => { const a = x.address || {};
    const nombre = a.city || a.town || a.village || a.hamlet || a.municipality || x.name || "";
    const provincia = String(a.province || a.state_district || a.county || "").replace(/^Provincia de /i, "");
    return { nombre, provincia, capital: !!provincia && sinTildes(nombre) === sinTildes(provincia), cp: /^\d{5}$/.test(a.postcode || "") ? a.postcode : "" };
  }).filter(x => x.nombre && !vistos.has(x.nombre + "|" + x.provincia) && vistos.add(x.nombre + "|" + x.provincia));
}
export function CiudadBuscador({ f, pon, etiqueta = "Ciudad o pueblo" }) {
  const [texto, setTexto] = useState(f.ciudad || ""), [res, setRes] = useState(null), [buscando, setBuscando] = useState(false), [abierto, setAbierto] = useState(false);
  useEffect(() => { if (!abierto) setTexto(f.ciudad || ""); }, [f.ciudad]);
  useEffect(() => {
    if (!abierto || texto.trim().length < 3) { setRes(null); return; }
    let vale = true; setBuscando(true);
    const t = setTimeout(async () => { try { const r = await buscarPueblos(texto.trim()); if (vale) setRes(r); } catch (e) { if (vale) setRes([]); } if (vale) setBuscando(false); }, 700);
    return () => { vale = false; clearTimeout(t); };
  }, [texto, abierto]);
  const elegir = (x) => { pon("ciudad", x.nombre); pon("_provincia", x.provincia); if (!x.capital && x.cp && !f.cp) pon("cp", x.cp); setTexto(x.nombre); setAbierto(false); setRes(null); };
  const prov = f._provincia || f.provincia, ayuda = f.ciudad && prov ? (sinTildes(f.ciudad) === sinTildes(prov) ? f.ciudad + " (capital)" : f.ciudad + ", " + prov) : "";
  return <Grupo etiqueta={etiqueta}>
    <Entrada value={texto} onChange={e => { setTexto(e.target.value); setAbierto(true); pon("ciudad", e.target.value); pon("_provincia", ""); }} onFocus={() => setAbierto(true)} onBlur={() => setTimeout(() => setAbierto(false), 250)}
      placeholder="Escribe y elige: Córdoba, La Carlota…" autoComplete="off" />
    {abierto && texto.trim().length >= 3 && <div style={{ display: "flex", flexDirection: "column", borderRadius: 12, border: "1px solid var(--border)", background: "rgba(255,255,255,.03)", overflow: "hidden" }}>
      {buscando && !res && <div style={{ padding: "11px 12px", fontSize: 13, fontWeight: 400, color: "var(--text-3)" }}>Buscando…</div>}
      {res && !res.length && <div style={{ padding: "11px 12px", fontSize: 13, fontWeight: 400, color: "var(--text-3)" }}>No sale ninguna: se queda como lo has escrito.</div>}
      {(res || []).map((x, i) => <button key={x.nombre + x.provincia} type="button" onClick={() => elegir(x)} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 46, padding: "8px 12px", border: "none", borderTop: i ? "1px solid var(--border)" : "none",
        background: "transparent", color: "var(--text)", cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}>
        <Ic n="pin" tam={15} /><span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 14.5 }}>{x.nombre}</b>
          <span style={{ display: "block", fontSize: 12, fontWeight: 400, color: "var(--text-3)" }}>{x.capital ? "Capital de provincia" : x.provincia ? "Provincia de " + x.provincia : "España"}</span></span></button>)}
    </div>}
    {!abierto && ayuda && <span style={{ fontWeight: 400, fontSize: 12.5, color: "var(--text-3)" }}>{ayuda}</span>}
  </Grupo>;
}
/** (0.8.6) «@usuario», «usuario» o el enlace → el enlace del perfil, para abrirlo. */
export function urlRed(red, v) {
  const t = String(v || "").trim(); if (!t) return null;
  if (/^https?:\/\//i.test(t)) return t;
  if (/(instagram|tiktok)\.com\//i.test(t)) return "https://" + t.replace(/^\/+/, "");
  const u = t.replace(/^@/, "");
  return red === "instagram" ? "https://www.instagram.com/" + u + "/" : "https://www.tiktok.com/@" + u;
}
/** (0.8.5) Dónde está: por su dirección (sale sola al guardar), por su enlace de Google Maps, o tocando el mapa. */
const UBIC = { direccion: "En el mapa, por su dirección.", enlace: "En el mapa, por su enlace de Google Maps.", mapa: "En el mapa, donde se tocó.", osm: "En el mapa (salió al buscar).", google: "En el mapa, en su sitio de Google Maps (exacto)." };
function Ubicacion({ f, setF, aviso, nuevo }) {
  const [enlace, setEnlace] = useState(""), [leyendo, setLeyendo] = useState(false), [err, setErr] = useState(""), [relleno, setRelleno] = useState(null);
  const usar = async () => {
    setLeyendo(true); setErr("");
    try { const r = await api("enlace_maps", { url: enlace });
      setF(x => ({ ...x, lat: r.lat, lon: r.lon, ubic: "enlace", place_id: "", _ubicNueva: true, nombre: x.nombre || r.nombre || "", zona: x.zona || r.zona || "", cp: x.cp || r.cp || "", ciudad: x.ciudad || r.ciudad || "", direccion: x.direccion || r.direccion || "",
        tipo: x.tipo || r.tipo || "", telefono: x.telefono || r.telefono || "", web: x.web || r.web || "" }));   // (0.10.1) tipo, teléfono y web (de OpenStreetMap, si lo tiene)
      // (0.10.1) qué ha salido, para que se vea de un vistazo lo que falta
      const salio = [["nombre", r.nombre], ["dirección", r.direccion], ["código postal", r.cp], ["ciudad", r.ciudad], ["zona", r.zona], ["tipo", r.tipo], ["teléfono", r.telefono], ["web", r.web]];
      const si = salio.filter(([, v]) => v).map(([k]) => k), no = salio.filter(([, v]) => !v).map(([k]) => k);
      setRelleno({ si, no });
      setEnlace(""); aviso(nuevo ? "Datos puestos desde Google Maps" : "Datos puestos: falta darle a Guardar"); }
    catch (e) { setErr(e.message); }
    setLeyendo(false);
  };
  const txt = f.lat == null ? (f.direccion ? "Al guardar se busca en el mapa por su dirección. Si no sale bien, pega su enlace de Google Maps." : "Sin ubicación: escribe su dirección completa o pega su enlace de Google Maps (en Google Maps: Compartir › Copiar enlace).")
    : UBIC[f.ubic] || "En el mapa.";
  const clave = claveMapsActual();
  return <Grupo etiqueta="Ubicación">
    <div style={{ fontSize: 13, fontWeight: 400, lineHeight: 1.45, color: f.lat == null ? AMARILLO : "var(--text-2)" }}>{txt}</div>
    {clave && <BuscarEnGoogle clave={clave} f={f} setF={setF} aviso={aviso} />}
    <div style={{ display: "flex", gap: 8 }}>
      <Entrada value={enlace} onChange={e => setEnlace(e.target.value)} placeholder={f.lat == null ? "Pega el enlace de Google Maps y se rellena solo" : "Cambiarla: pega otro enlace de Google Maps"} autoCapitalize="none" inputMode="url" style={{ flex: 1, minWidth: 0 }} />
      <Boton peque disabled={leyendo || enlace.trim().length < 8} onClick={usar} style={{ flex: "none" }}>{leyendo ? "Leyendo…" : "Usar"}</Boton></div>
    {leyendo && <div style={{ fontSize: 12.5, fontWeight: 400, color: "var(--text-3)" }}>Buscando sus datos (puede tardar unos segundos)…</div>}
    {relleno && !leyendo && <div style={{ fontSize: 12.5, fontWeight: 400, lineHeight: 1.45, color: "var(--text-2)" }}>Puesto: {relleno.si.join(", ") || "solo el punto"}.{relleno.no.length ? " No ha salido: " + relleno.no.join(", ") + " (ponlo a mano)." : ""}</div>}
    {err && <Aviso tipo="error">{err}</Aviso>}
  </Grupo>;
}
const tarea = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, width: "100%", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" };
function CamposProspecto({ f, pon, datos, zonas = [], corto }) {   // corto: sin el próximo paso ni las notas (en el móvil van arriba)
  return <>
    <Campo etiqueta="Nombre"><Entrada value={f.nombre || ""} onChange={e => pon("nombre", e.target.value)} /></Campo>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
      <Campo etiqueta="Tipo"><Selector value={f.tipo || ""} onChange={e => pon("tipo", e.target.value)}><option value="">Otro</option>{TIPOS.map(t => <option key={t.id} value={t.id}>{t.n}</option>)}</Selector></Campo>
      <Campo etiqueta="Quién lo lleva"><Selector value={f.lleva || ""} onChange={e => pon("lleva", e.target.value)}><option value="">Los dos</option>{datos.equipo.filter(u => u.estado === "activo").map(u => <option key={u.id} value={u.id}>{u.nombre}</option>)}</Selector></Campo>
      <Campo etiqueta="Persona de contacto"><Entrada value={f.contacto || ""} onChange={e => pon("contacto", e.target.value)} /></Campo>
      <Campo etiqueta="Teléfono"><Entrada value={f.telefono || ""} onChange={e => pon("telefono", e.target.value)} inputMode="tel" /></Campo>
      <Campo etiqueta="Dirección"><Entrada value={f.direccion || ""} onChange={e => pon("direccion", e.target.value)} /></Campo>
    </div>
    <CiudadBuscador f={f} pon={pon} />
    {/* (0.8.7) la zona va por el código postal: sale sola y su nombre vale para todos los de ese código */}
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0,110px) minmax(0,1fr)", gap: 12 }}>
      <Campo etiqueta="Código postal"><Entrada value={f.cp || ""} onChange={e => pon("cp", e.target.value.replace(/\D/g, "").slice(0, 5))} inputMode="numeric" placeholder="Sale solo" /></Campo>
      <Campo etiqueta="Nombre de la zona"><Entrada value={f.zona || ""} onChange={e => { pon("zona", e.target.value); pon("_zonaTocada", true); }} list="mdm-zonas" placeholder="Sale solo" />
        <datalist id="mdm-zonas">{zonas.map(z => <option key={z} value={z} />)}</datalist></Campo>
    </div>
    {f._zonaTocada && <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: -6 }}>El nombre cambia para todos los negocios {f.cp ? "del " + f.cp : "de su código postal"}. Déjalo vacío para que salga solo.</div>}
    {/* (0.8.6) cada cosa en su hueco */}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12 }}>
      <Campo etiqueta="Página web"><Entrada value={f.web || ""} onChange={e => pon("web", e.target.value)} autoCapitalize="none" autoCorrect="off" inputMode="url" placeholder="ejemplo.com" /></Campo>
    </div>
    <RedesSociales lista={f.redes || []} onCambio={fn => pon("redes", fn(f.redes || []))} />
    {!corto && <><div style={{ display: "grid", gridTemplateColumns: "minmax(0,1fr) minmax(0,1.4fr)", gap: 12 }}>
      <Campo etiqueta="Próximo paso, día"><Entrada type="date" value={f.proximo_fecha || ""} onChange={e => pon("proximo_fecha", e.target.value)} /></Campo>
      <Campo etiqueta="Qué hay que hacer"><Entrada value={f.proximo_paso || ""} onChange={e => pon("proximo_paso", e.target.value)} placeholder="Llamar, pasar por allí…" /></Campo>
    </div>
    <Campo etiqueta="Notas"><textarea value={f.notas || ""} onChange={e => pon("notas", e.target.value)} rows={3} style={tarea} /></Campo></>}
  </>;
}
/** (0.27.0) El próximo paso en el móvil: qué y cuándo, con los días de siempre a un toque. */
function ProximoPaso({ f, pon }) {
  const dia = (k) => { const d = new Date(); d.setDate(d.getDate() + k); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const ops = [["Mañana", dia(1)], ["En 3 días", dia(3)], ["En una semana", dia(7)]], puesto = ops.some(o => o[1] === f.proximo_fecha);
  return <Grupo etiqueta="Próximo paso">
    <Entrada value={f.proximo_paso || ""} onChange={e => pon("proximo_paso", e.target.value)} placeholder="Llamar, pasar por allí…" />
    <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>{ops.map(([n, d]) => <FiltroChip key={n} on={f.proximo_fecha === d} onClick={() => pon("proximo_fecha", f.proximo_fecha === d ? "" : d)}>{n}</FiltroChip>)}</div>
    <Entrada type="date" aria-label="Otro día" value={f.proximo_fecha || ""} onChange={e => pon("proximo_fecha", e.target.value)} style={puesto || !f.proximo_fecha ? undefined : { borderColor: AMARILLO }} /></Grupo>;
}
const TEXTOS_PROS = ["nombre", "contacto", "telefono", "direccion", "ciudad", "cp", "web", "notas", "proximo_paso", "proximo_fecha"];
function NuevoProspecto({ base, datos, yo, aviso, setLista, onCerrar, onCreado, zonas }) {
  const inicial = () => ({ nombre: "", tipo: "", estado: "sin_contactar", lleva: "", redes: [], ...base });
  const [f, setF] = useState(inicial);
  // (0.8.9) borrador: si se cierra sin «Añadir», al volver a abrirlo sigue ahí (el punto del mapa, si se ha tocado uno nuevo, manda)
  const borr = useBorrador("rmdm_borrador_negocio", f, (fn) => setF(x => { const y = fn(x); return base.lat != null ? { ...y, lat: base.lat, lon: base.lon, ubic: base.ubic, _ubicNueva: false } : y; }),
    (x) => !TEXTOS_PROS.some(k => String(x[k] || "").trim()) && !x._ubicNueva && !(x.redes || []).length);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const pon = (k, v) => setF(x => ({ ...x, [k]: v }));
  const crear = async () => {
    setOcupado(true); setError("");
    try { const { _zonaTocada, _ubicNueva, _provincia, redes, ...d } = f; if (_zonaTocada) d.zona_nombre = f.zona;
      d.redes = redesParaGuardar(redes || []); Object.assign(d, columnasDeRedes(d.redes));
      const r = await api("prospecto_guardar", d); borr.limpiar(); setLista(r.prospectos); aviso("Añadido a captación"); onCreado(r.prospecto.id); }
    catch (e) { setError(e.message); }
    setOcupado(false);
  };
  return <Ventana titulo="Negocio por captar" onCerrar={onCerrar} ancho={520}
    pie={<Boton tipo="amarillo" onClick={crear} disabled={ocupado || String(f.nombre || "").trim().length < 2} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Añadir"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={{ ...borr, descartar: () => { borr.limpiar(); setF(inicial()); } }} />
      <Ubicacion f={f} setF={setF} aviso={aviso} nuevo />
      <Grupo etiqueta="Estado"><EstadoSelector valor={f.estado} onCambio={v => pon("estado", v)} /></Grupo>
      <CamposProspecto f={f} pon={pon} datos={datos} zonas={zonas} />
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}
function EstadoSelector({ valor, onCambio }) {
  if (useMovil()) { const e = estadoDe(valor);   // siete botones ocupaban media pantalla
    return <Selector value={valor || "sin_contactar"} onChange={x => onCambio(x.target.value)} style={{ minHeight: 50, fontSize: 16.5, fontWeight: 800, color: e.c, borderColor: e.c + "88", background: e.c + "14" }}>{ESTADOS.map(x => <option key={x.id} value={x.id} style={{ color: "#eee", background: "#18181b" }}>{x.n}</option>)}</Selector>; }
  return <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
    {ESTADOS.map(e => { const on = valor === e.id; return <button key={e.id} type="button" onClick={() => onCambio(e.id)} style={{ padding: "7px 12px", minHeight: 36, boxSizing: "border-box", borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
      background: on ? e.c : e.c + "14", color: on ? "#111" : e.c, border: "1px solid " + e.c + (on ? "" : "55") }}>{e.n}</button>; })}
  </div>;
}
function FichaProspecto({ p, datos, setDatos, yo, admin, aviso, setLista, onCerrar, zonas }) {
  // (0.26.0) solo se manda lo tocado; lo que cambien otros (o el reloj de Google) en lo demás se pone al día en la ficha abierta
  const CAMPOS = ["nombre", "tipo", "estado", "lleva", "contacto", "telefono", "direccion", "ciudad", "cp", "web", "proximo_fecha", "proximo_paso", "notas"];
  const ficha = useFicha("rmdm_borrador_negocio_" + p.id, p, x => ({ ...x, redes: redesIniciales(x), _nota: "" }), { aServidor: (c, f) => {
    const d = {}; for (const k of CAMPOS) if (k in c) d[k] = c[k] == null ? "" : c[k];
    if ("redes" in c) { d.redes = redesParaGuardar(f.redes || [], p.redes || []); Object.assign(d, columnasDeRedes(d.redes)); }   // (0.11.0)
    if (f._ubicNueva) Object.assign(d, { lat: f.lat, lon: f.lon, ubic: f.ubic, place_id: f.place_id || "" });   // (0.8.5) solo si se ha cambiado
    return d; } });
  const { f, setF, borr } = ficha, nota = f._nota || "", setNota = (v) => pon("_nota", v);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState(""), [cliente, setCliente] = useState(null);
  const pon = (k, v) => setF(x => ({ ...x, [k]: v }));
  const quien = (id) => (datos.equipo.find(u => u.id === id) || {}).nombre || "Alguien";
  const tel = String(f.telefono || "").replace(/[^\d+]/g, ""), wa = tel ? (tel.startsWith("+") ? tel.slice(1) : tel.length === 9 ? "34" + tel : tel) : "";
  const maps = enlaceIr(f);   // (0.13) a su ficha de Google si la tiene; si no, al punto fiable o al nombre y la dirección
  const web = f.web ? (/^https?:\/\//.test(f.web) ? f.web : "https://" + f.web) : null;
  const cols = columnasDeRedes(f.redes || []);
  const paraMandar = (forzar) => ({ id: p.id, nota_cambio: nota, ...ficha.paraGuardar(forzar), ...(f._zonaTocada ? { zona_nombre: f.zona } : {}) });
  const guardar = async (forzar) => {
    if (!ficha.hay) { borr.limpiar(); onCerrar(); return; }
    setOcupado(true); setError(""); ficha.sinChoque();
    try { const r = await api("prospecto_guardar", paraMandar(forzar)); borr.limpiar(); setLista(r.prospectos); aviso("Guardado"); onCerrar(); }
    catch (e) { if (!ficha.esChoque(e)) setError(e.message); }
    setOcupado(false);
  };
  const borrar = async () => {
    if (!confirm("¿Quitar «" + p.nombre + "» de captación?")) return;
    try { const r = await api("prospecto_borrar", { id: p.id }); setLista(r.prospectos); aviso("Quitado de captación"); onCerrar(); } catch (e) { setError(e.message); }
  };
  const negocio = p.negocio_id && datos.negocios.find(n => n.id === p.negocio_id);
  const mv = useMovil(), ct = contactoDe(f.telefono);
  // (0.27.0) EN EL MÓVIL: lo que se usa en la puerta del negocio, arriba (ir, llamar, en qué ha quedado, qué toca). Lo demás, plegado.
  if (mv && !cliente) return <Ventana titulo={p.nombre} onCerrar={onCerrar} ancho={560}
    pie={<Boton tipo="amarillo" onClick={() => guardar()} disabled={ocupado} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Guardar"}</Boton>}>
    <Recuperado borr={borr} />
    <EstadoSelector valor={f.estado} onCambio={v => pon("estado", v)} />
    <Acciones ops={[maps && { ic: "pin", n: "Cómo llegar", href: maps }, ct.tel && { ic: "telefono", n: "Llamar", href: "tel:" + ct.tel }, ct.wa && { ic: "whatsapp", n: "WhatsApp", href: "https://wa.me/" + ct.wa }, cols.instagram && { ic: "instagram", n: "Instagram", href: urlRed("instagram", cols.instagram) }]} />
    <Campo etiqueta="¿Qué ha pasado?" ayuda="Queda en el historial."><textarea rows={2} value={nota} onChange={e => setNota(e.target.value)} placeholder="Le ha gustado, quiere verlo con su socio…" style={tarea} /></Campo>
    <ProximoPaso f={f} pon={pon} />
    <Campo etiqueta="Notas"><textarea rows={3} value={f.notas || ""} onChange={e => pon("notas", e.target.value)} style={tarea} /></Campo>
    <Grupo etiqueta="Quién lo lleva"><div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}><FiltroChip on={!f.lleva} onClick={() => pon("lleva", "")}>Los dos</FiltroChip>
      {datos.equipo.filter(u => u.estado === "activo").map(u => <FiltroChip key={u.id} c={u.color || AMARILLO} on={f.lleva === u.id} onClick={() => pon("lleva", u.id)}>{u.nombre}</FiltroChip>)}</div></Grupo>
    {negocio ? <Aviso tipo="ok">Ya es cliente: {negocio.nombre} (en Negocios).</Aviso>
      : admin && ["reunion", "propuesta", "cerrado"].includes(f.estado) && <Boton icono="check" onClick={() => setCliente({ nicho: p.nicho || (datos.nichos[0] ? datos.nichos[0].id : ""), dias: [] })} style={{ width: "100%" }}>Pasar a cliente</Boton>}
    <Plegable titulo="Datos del negocio" nota={[nombreTipo(f.tipo), f.ciudad].filter(Boolean).join(" · ").slice(0, 26)}><CamposProspecto f={f} pon={pon} datos={datos} zonas={zonas} corto /><Ubicacion f={f} setF={setF} aviso={aviso} /></Plegable>
    <Plegable titulo="Lo que tiene en público"><InfoPublica lugar={{ ...p, telefono: f.telefono, web: p.web, instagram: cols.instagram, tiktok: cols.tiktok }} onUsar={(c) => { setF(x => ({ ...x, telefono: x.telefono || c.telefono, web: x.web || c.web, redes: ponRedSiFalta(ponRedSiFalta(x.redes || [], "instagram", c.instagram), "tiktok", c.tiktok) })); aviso("Pasado a la ficha: falta darle a Guardar"); }} /></Plegable>
    <Plegable titulo="Historial" nota={String((p.historial || []).length)}>
      {[...(p.historial || [])].reverse().map((h, i) => <div key={i} style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.45 }}><span style={{ color: "var(--text-3)" }}>{hace(h.fecha)} · {quien(h.quien)}: </span>{h.a && (h.de ? estadoDe(h.de).n + " → " + estadoDe(h.a).n : "añadido como " + estadoDe(h.a).n.toLowerCase())}{h.a && h.nota ? ". " : ""}{h.nota}</div>)}</Plegable>
    {(admin || p.creado_por === yo.id) && <div><Boton peque tipo="peligro" icono="basura" onClick={borrar}>Quitar de captación</Boton></div>}
    <AvisoChoque ficha={ficha} ocupado={ocupado} onMio={() => guardar(true)} />
    {error && <Aviso tipo="error">{error}</Aviso>}
  </Ventana>;
  return <Ventana titulo={p.nombre} onCerrar={onCerrar} ancho={560}
    pie={<Boton tipo="amarillo" onClick={() => guardar()} disabled={ocupado} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Guardar"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <Grupo etiqueta="Estado de la negociación"><EstadoSelector valor={f.estado} onCambio={v => pon("estado", v)} /></Grupo>
      {f.estado !== p.estado && <Campo etiqueta="¿Qué ha pasado? (opcional, queda en el historial)"><Entrada value={nota} onChange={e => setNota(e.target.value)} placeholder="Le ha gustado, quiere verlo con su socio…" /></Campo>}
      {(tel || maps || web || cols.instagram || cols.tiktok) && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {tel && <a href={"tel:" + tel} style={{ textDecoration: "none" }}><Boton peque icono="telefono">Llamar</Boton></a>}
        {wa && <a href={"https://wa.me/" + wa} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="whatsapp">WhatsApp</Boton></a>}
        {maps && <a href={maps} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="pin">Cómo llegar</Boton></a>}
        {web && <a href={web} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="globo">Web</Boton></a>}
        {cols.instagram && <a href={urlRed("instagram", cols.instagram)} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="instagram">Instagram</Boton></a>}
        {cols.tiktok && <a href={urlRed("tiktok", cols.tiktok)} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="tiktok">TikTok</Boton></a>}
      </div>}
      <InfoPublica lugar={{ ...p, telefono: f.telefono, web: p.web, instagram: cols.instagram, tiktok: cols.tiktok }} ficha onUsar={(c) => { setF(x => ({ ...x, telefono: x.telefono || c.telefono, web: x.web || c.web, redes: ponRedSiFalta(ponRedSiFalta(x.redes || [], "instagram", c.instagram), "tiktok", c.tiktok) })); aviso("Pasado a la ficha: falta darle a Guardar"); }} />
      {negocio ? <Aviso tipo="ok">Ya es cliente: {negocio.nombre} (en Negocios).</Aviso>
        : admin && ["reunion", "propuesta", "cerrado"].includes(f.estado) && <div><Boton peque icono="check" onClick={() => setCliente({ nicho: p.nicho || (datos.nichos[0] ? datos.nichos[0].id : ""), dias: [] })}>Pasar a cliente</Boton></div>}
      {cliente && <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 12, borderRadius: 12, border: "1px solid rgba(34,197,94,.35)", background: "rgba(34,197,94,.06)" }}>
        <div style={{ fontWeight: 800, fontSize: 14 }}>Pasar a cliente</div>
        <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.45 }}>Se crea como negocio de MDM (sale también en Brutos del Studio) con su contacto y sus notas. Después decides quién lo ve.</div>
        <Campo etiqueta="Nicho"><Selector value={cliente.nicho} onChange={e => setCliente({ ...cliente, nicho: e.target.value })}><option value="">Sin nicho</option>{datos.nichos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</Selector></Campo>
        <Grupo etiqueta="Días de subida"><Dias dias={cliente.dias} onCambio={v => setCliente({ ...cliente, dias: v })} tam={34} /></Grupo>
        <div style={{ display: "flex", gap: 8 }}>
          <Boton peque tipo="amarillo" disabled={ocupado} onClick={async () => { setOcupado(true); setError("");
            try {
              // (0.8.3) primero se guarda lo escrito en la ficha (teléfono, contacto…): el cliente se crea con ello
              // (0.26.0) con sus redes, sus seguidores y su media: antes lo recién escrito ahí se perdía al pasarlo a cliente
              if (ficha.hay) { await api("prospecto_guardar", paraMandar()); borr.limpiar(); }
              const r = await api("prospecto_cliente", { id: p.id, nicho: cliente.nicho, dias_subida: cliente.dias }); setLista(r.prospectos); setDatos({ ...datos, negocios: r.negocios }); aviso(p.nombre + " ya es cliente de MDM"); onCerrar(); }
            catch (e) { if (!ficha.esChoque(e)) setError(e.message); } setOcupado(false); }}>Crear cliente</Boton>
          <Boton peque tipo="nada" onClick={() => setCliente(null)}>Cancelar</Boton></div>
      </div>}
      <CamposProspecto f={f} pon={pon} datos={datos} zonas={zonas} />
      <Ubicacion f={f} setF={setF} aviso={aviso} />
      {f.estado === p.estado && <Campo etiqueta="Apuntar algo en el historial (opcional)"><Entrada value={nota} onChange={e => setNota(e.target.value)} placeholder="Le he llamado y no lo ha cogido…" /></Campo>}
      <div style={{ display: "flex", flexDirection: "column", gap: 8, paddingTop: 12, borderTop: "1px solid var(--border)" }}>
        <div style={{ fontWeight: 800, fontSize: 14 }}>Historial</div>
        {[...(p.historial || [])].reverse().map((h, i) => <div key={i} style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.45 }}>
          <span style={{ color: "var(--text-3)" }}>{hace(h.fecha)} · {quien(h.quien)}: </span>
          {h.a && (h.de ? estadoDe(h.de).n + " → " + estadoDe(h.a).n : "añadido como " + estadoDe(h.a).n.toLowerCase())}{h.a && h.nota ? ". " : ""}{h.nota}</div>)}
      </div>
      {(admin || p.creado_por === yo.id) && <div><Boton peque tipo="peligro" icono="basura" onClick={borrar}>Quitar de captación</Boton></div>}
      <AvisoChoque ficha={ficha} ocupado={ocupado} onMio={() => guardar(true)} />
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}
