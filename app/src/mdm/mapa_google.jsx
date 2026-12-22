/* MDM Studio 0.13 (17-12-2026): EL MAPA DE GOOGLE. Él: «cambia totalmente el mapa… cuando te lleva al Google Maps no te lleva
 * al sitio correcto… quiero que metas el de Google Maps… desde dentro podemos hacer las rutas… ver más fácil las compraventas
 * y los negocios… y que desde el Google Maps podamos añadir los negocios que cliquemos al tablero».
 *  - La clave de Google Maps la pega un administrador (Manu) en la app; el servidor solo la da a los del equipo (maps_clave).
 *  - Mapa de Google (Maps JavaScript API) con los negocios de captación en el color de su estado y los clientes de MDM.
 *  - Tocar cualquier negocio de Google: su ficha (dirección, teléfono, web, nota y reseñas, horario) y «Añadir al tablero».
 *  - Buscar por tipo en la zona que se ve o por nombre (Places API (New), Text Search).
 *  - Cada negocio guarda su place_id: «Cómo llegar» y «Ver en Google Maps» abren justo esa ficha, no un punto aproximado.
 *  - Ruta: se eligen paradas, se ordenan desde donde estás y se navega con Google Maps (hasta 10 paradas).
 *  - Sin clave (o si Google la rechaza) sigue el mapa de OpenStreetMap de antes. */
import React from "react";
import { api } from "./api";
import { ALTO_MAPA_MOVIL, BotonesMapa, BuscadorMapa, ESTADOS, estadoDe, TIPOS, InfoPublica, Hoja, FiltroChip, EstadoChip, vencido } from "./captacion";
import { AMARILLO, AMARILLO_SUAVE, Aviso, Boton, Entrada, Ic, ROJO, Selector, direccionesNeg, textoDir } from "./ui";
const { useEffect, useMemo, useRef, useState } = React;

/* ---------------- enlaces a Google Maps que llevan al sitio exacto (valen también sin clave) */
const UBIC_FIABLE = ["google", "enlace", "mapa", "osm"];   // «direccion» es un punto aproximado sacado de la dirección: no se usa para llegar
export function destinoTexto(p) { return [p.nombre, p.direccion, p.cp, p.ciudad].filter(Boolean).join(", "); }
/** Para la ruta: el sitio de cada parada (place_id > punto fiable > nombre y dirección). */
function parada(p) {
  if (p.place_id) return { q: destinoTexto(p) || (p.lat + "," + p.lon), id: p.place_id };
  if (p.lat != null && UBIC_FIABLE.includes(p.ubic)) return { q: (+p.lat).toFixed(6) + "," + (+p.lon).toFixed(6) };
  return { q: destinoTexto(p) || (p.lat != null ? p.lat + "," + p.lon : "") };
}
export function enlaceVer(p) {
  const d = parada(p); if (!d.q) return null;
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(d.q) + (d.id ? "&query_place_id=" + encodeURIComponent(d.id) : "");
}
export function enlaceIr(p) {
  const d = parada(p); if (!d.q) return null;
  return "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + encodeURIComponent(d.q) + (d.id ? "&destination_place_id=" + encodeURIComponent(d.id) : "");
}
function enlaceRuta(paradas) {
  const ds = paradas.map(parada).filter(d => d.q); if (!ds.length) return null;
  const fin = ds[ds.length - 1], medio = ds.slice(0, -1);
  let u = "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + encodeURIComponent(fin.q) + (fin.id ? "&destination_place_id=" + encodeURIComponent(fin.id) : "");
  if (medio.length) {
    u += "&waypoints=" + encodeURIComponent(medio.map(d => d.q).join("|"));
    if (medio.every(d => d.id)) u += "&waypoint_place_ids=" + encodeURIComponent(medio.map(d => d.id).join("|"));
  }
  return u;
}

/* ---------------- la clave y la carga de Google Maps */
let claveCache = null;
export function useClaveMaps() {
  const [clave, setClave] = useState(() => { if (claveCache != null) return claveCache; try { return localStorage.getItem("rmdm_gm_clave") || null; } catch (e) { return null; } });
  const [rechazada, setRechazada] = useState(() => !!window.__mdmGmFallo);
  useEffect(() => {
    let vivo = true;
    api("maps_clave").then(r => { claveCache = r.clave || ""; try { localStorage.setItem("rmdm_gm_clave", claveCache); } catch (e) {} if (vivo) setClave(claveCache); }).catch(() => { if (vivo && clave == null) setClave(""); });
    const f = () => setRechazada(true); window.addEventListener("mdm-gm-fallo", f);
    return () => { vivo = false; window.removeEventListener("mdm-gm-fallo", f); };
  }, []);
  const poner = async (c) => { const r = await api("maps_clave_poner", { clave: c }); claveCache = r.clave || ""; try { localStorage.setItem("rmdm_gm_clave", claveCache); } catch (e) {}
    if (window.__mdmGmFallo || (cargada && cargada !== claveCache)) { location.reload(); return; } setClave(claveCache); };
  return { clave, rechazada, poner };
}
/** La clave ya leída (para la ficha, sin volver a preguntar al servidor). */
export function claveMapsActual() { if (claveCache != null) return claveCache; try { return localStorage.getItem("rmdm_gm_clave") || ""; } catch (e) { return ""; } }
let cargando = null, cargada = null;
function cargarGoogle(clave) {
  if (cargando) return cargando;
  cargada = clave;
  cargando = new Promise((ok, mal) => {
    window.__mdmGm = () => ok(window.google.maps);
    window.gm_authFailure = () => { window.__mdmGmFallo = true; window.dispatchEvent(new Event("mdm-gm-fallo")); };
    const s = document.createElement("script");
    s.src = "https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(clave) + "&v=weekly&loading=async&language=es&region=ES&callback=__mdmGm";
    s.async = true; s.onerror = () => { cargando = null; s.remove(); mal(new Error("No se pudo cargar Google Maps. ¿Hay conexión?")); };
    document.head.appendChild(s);
  });
  return cargando;
}

/** Lo que ve un administrador cuando aún no hay clave (o la quiere cambiar), y lo que ven los demás. */
export function ClaveMaps({ admin, poner, aviso, cambiar, onCerrar }) {
  const [c, setC] = useState(""), [ocupado, setOcupado] = useState(false), [err, setErr] = useState("");
  const guardar = async () => { setOcupado(true); setErr("");
    try { await poner(c.trim()); aviso(c.trim() ? "Clave de Google Maps puesta" : "Clave quitada"); setC(""); onCerrar && onCerrar(); } catch (e) { setErr(e.message); } setOcupado(false); };
  if (!admin) return <Aviso>El mapa de Google aún no está activado: falta que Manu ponga la clave. Mientras, sigue el mapa de siempre.</Aviso>;
  const paso = (n, t) => <div style={{ display: "flex", gap: 9, fontSize: 13, lineHeight: 1.45, color: "var(--text-2)" }}><b style={{ color: AMARILLO, flex: "none", width: 14 }}>{n}</b><span>{t}</span></div>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 9, padding: "12px 13px", borderRadius: 12, border: "1px solid rgba(250,204,21,.35)", background: "rgba(250,204,21,.06)" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}><b style={{ fontSize: 14, flex: 1 }}>{cambiar ? "Clave de Google Maps" : "Activar el mapa de Google"}</b>
      {onCerrar && <button type="button" onClick={onCerrar} aria-label="Cerrar" style={{ padding: 8, margin: -6, color: "var(--text-3)", background: "none", border: "none", cursor: "pointer" }}><Ic n="x" tam={16} /></button>}</div>
    {!cambiar && <>
      {paso(1, <>Entra en <a href="https://console.cloud.google.com/google/maps-apis/start" target="_blank" rel="noreferrer" style={{ color: AMARILLO }}>Google Cloud (Google Maps Platform)</a> con la cuenta de la empresa y crea un proyecto «MDM Studio».</>)}
      {paso(2, "Pon una tarjeta en Facturación. Google la pide siempre, pero cada mes regala miles de cargas del mapa y de búsquedas: con lo que usamos los dos no se paga nada.")}
      {paso(3, "En APIs y servicios › Biblioteca, activa «Maps JavaScript API» y «Places API (New)».")}
      {paso(4, "En Credenciales › Crear credenciales › Clave de API. En la clave, «Restricciones de API»: deja solo esas dos. Copia la clave (empieza por AIza) y pégala aquí.")}
    </>}
    <form onSubmit={e => { e.preventDefault(); guardar(); }} style={{ display: "flex", gap: 6 }}>
      <Entrada value={c} onChange={e => setC(e.target.value)} placeholder={cambiar ? "Pega la clave nueva (vacío = quitarla)" : "Pega aquí la clave"} autoCapitalize="none" autoCorrect="off" spellCheck={false} style={{ flex: 1, minWidth: 0, fontSize: 16 }} />
      <Boton peque tipo="amarillo" type="submit" disabled={ocupado || (!cambiar && c.trim().length < 20)} style={{ flex: "none" }}>{ocupado ? "…" : "Guardar"}</Boton>
    </form>
    {err && <Aviso tipo="error">{err}</Aviso>}
  </div>;
}

/* ---------------- de Google a nuestro formato */
const CAMPOS_LISTA = ["id", "displayName", "formattedAddress", "location", "addressComponents", "types", "primaryTypeDisplayName", "businessStatus", "googleMapsURI"];
const CAMPOS_FICHA = [...CAMPOS_LISTA, "nationalPhoneNumber", "internationalPhoneNumber", "websiteURI", "rating", "userRatingCount", "regularOpeningHours"];
const TIPO_GOOGLE = [["compraventa", ["car_dealer"]], ["taller", ["car_repair"]], ["lavado", ["car_wash"]], ["alquiler", ["car_rental"]], ["neumaticos", ["auto_parts_store", "tire_shop"]],
  ["gimnasio", ["gym", "fitness_center"]], ["inmobiliaria", ["real_estate_agency"]], ["peluqueria", ["hair_care", "hair_salon", "beauty_salon", "barber_shop", "nail_salon"]],
  ["reformas", ["general_contractor", "painter", "plumber", "electrician", "roofing_contractor"]], ["alojamiento", ["lodging", "guest_house", "bed_and_breakfast", "cottage", "private_guest_room"]],
  ["clinica", ["dentist", "dental_clinic", "physiotherapist", "medical_clinic", "doctor"]], ["restaurante", ["restaurant", "meal_takeaway", "fast_food_restaurant", "bar", "cafe"]]];
const tipoDe = (types = []) => { for (const [id, ts] of TIPO_GOOGLE) if (types.some(t => ts.includes(t) || (id === "restaurante" && /_restaurant$/.test(t)))) return id; return ""; };
/** Lo que se busca en Google por cada tipo del selector (hasta 20 por búsqueda; se juntan). */
const CONSULTAS = { compraventa: ["compraventa de coches", "concesionario de coches"], taller: ["taller mecánico"], motos: ["tienda de motos", "taller de motos"],
  neumaticos: ["neumáticos", "recambios de coche"], lavado: ["lavadero de coches"], alquiler: ["alquiler de coches"], gimnasio: ["gimnasio"], restaurante: ["restaurante"],
  reformas: ["empresa de reformas", "reformas de cocinas y baños"], alojamiento: ["apartamentos turísticos", "casa rural"],
  inmobiliaria: ["inmobiliaria"], peluqueria: ["peluquería", "centro de estética"], clinica: ["clínica dental", "fisioterapia"] };
function lugarDe(pl) {
  const comp = (...ts) => { const c = (pl.addressComponents || []).find(c => ts.some(t => (c.types || []).includes(t))); return c ? c.longText || "" : ""; };
  const calle = comp("route"), num = comp("street_number");
  return { place_id: pl.id, nombre: pl.displayName || "", direccion: calle ? calle + (num ? ", " + num : "") : (pl.formattedAddress || "").split(",")[0],
    cp: comp("postal_code"), ciudad: comp("locality", "postal_town") || comp("administrative_area_level_3", "administrative_area_level_2"), completa: pl.formattedAddress || "",
    lat: pl.location ? pl.location.lat() : null, lon: pl.location ? pl.location.lng() : null, tipo: tipoDe(pl.types), tipoTxt: pl.primaryTypeDisplayName || "",
    url: pl.googleMapsURI || "", cerrado: pl.businessStatus === "CLOSED_PERMANENTLY", temporal: pl.businessStatus === "CLOSED_TEMPORARILY",
    telefono: pl.nationalPhoneNumber || pl.internationalPhoneNumber || "", web: pl.websiteURI || "", nota: pl.rating || null, resenas: pl.userRatingCount || 0,
    horario: (pl.regularOpeningHours && pl.regularOpeningHours.weekdayDescriptions) || null };
}
/* (0.13.1) cada ficha de Google se guarda 7 días en este dispositivo: tocar el mismo sitio otra vez no gasta cupo de Google */
const DIAS_FICHA = 7 * 86400000;
function fichaGuardada(id) { try { const t = JSON.parse(localStorage.getItem("rmdm_gm_fichas") || "{}"); const x = t[id]; return x && Date.now() - x.t < DIAS_FICHA ? x.g : null; } catch (e) { return null; } }
function guardarFicha(id, g) { try { const t = JSON.parse(localStorage.getItem("rmdm_gm_fichas") || "{}"); t[id] = { t: Date.now(), g };
  const ks = Object.keys(t); if (ks.length > 400) ks.sort((a, b) => t[a].t - t[b].t).slice(0, ks.length - 400).forEach(k => delete t[k]);
  localStorage.setItem("rmdm_gm_fichas", JSON.stringify(t)); } catch (e) {} }
const errorGoogle = (e) => /RESOURCE_EXHAUSTED|Quota exceeded|OVER_QUERY_LIMIT/i.test(String(e && e.message || e))
  ? "Se ha gastado el cupo de hoy de Google (se renueva a las 9:00). Para subirlo: Google Cloud › APIs y servicios › Places API (New) › Cuotas."
  : String(e && e.message || e || "error");
async function fichaGoogle(id) {
  const ya = fichaGuardada(id); if (ya) return ya;
  const { Place } = await window.google.maps.importLibrary("places");
  const pl = new Place({ id, requestedLanguage: "es" });
  await pl.fetchFields({ fields: CAMPOS_FICHA });
  const g = lugarDe(pl); guardarFicha(id, g); return g;
}
async function buscarGoogle(texto, { dentro, cerca, max = 20 } = {}) {
  const { Place } = await window.google.maps.importLibrary("places");
  const req = { textQuery: texto, fields: CAMPOS_LISTA, maxResultCount: max, language: "es", region: "es" };
  if (dentro) req.locationRestriction = dentro; else if (cerca) req.locationBias = cerca;
  const { places } = await Place.searchByText(req);
  return (places || []).map(lugarDe).filter(x => x.lat != null);
}
/** (0.13) Para la ficha: busca el negocio en Google por su nombre y dónde está. */
export async function candidatosGoogle(clave, p) {
  await cargarGoogle(clave);
  const { Circle } = await window.google.maps.importLibrary("maps");
  const cerca = p.lat != null ? new Circle({ center: { lat: +p.lat, lng: +p.lon }, radius: 3000 }) : null;
  return buscarGoogle([p.nombre, p.direccion, p.ciudad].filter(Boolean).join(", "), { cerca, max: 5 });
}

const sinTildes = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const palabras = (t) => new Set(sinTildes(t).split(/[^a-z0-9ñ]+/).filter(w => w.length > 2 && !["los", "las", "del", "sl", "s.l", "coches", "automoviles"].includes(w)));
const junto = (t) => sinTildes(t).replace(/[^a-z0-9ñ]+/g, "");
export function parecido(a, b) { const ja = junto(a), jb = junto(b); if (ja.length >= 5 && jb.length >= 5 && (ja.includes(jb) || jb.includes(ja))) return 1;   // «RMwagens» = «RM Wagens»
  const A = palabras(a), B = palabras(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / Math.min(A.size, B.size); }
const distancia = (a, b) => { const R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
/** ¿Ese sitio de Google ya está en el tablero? Por su place_id o, si no lo tiene, por el nombre y estar a menos de 250 m. */
function yaGuardado(lista, g) {
  return lista.find(x => x.place_id && x.place_id === g.place_id)
    || lista.find(x => !x.place_id && x.lat != null && distancia({ lat: +x.lat, lon: +x.lon }, g) < 250 && parecido(x.nombre, g.nombre) >= 0.5);
}

function pinEl(color, borde, txt, cuadrado) {
  const d = document.createElement("div");
  d.style.cssText = `width:${cuadrado ? 24 : 22}px;height:${cuadrado ? 24 : 22}px;border-radius:${cuadrado ? "7px" : "50%"};background:${color};border:2.5px solid ${borde};box-shadow:0 3px 10px rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;font:900 10.5px Inter,sans-serif;color:#111;cursor:pointer;transform:translateY(50%)`;
  d.textContent = txt || ""; return d;
}
const hoyISO = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

/* ---------------------------------------------------------------- el mapa */
export function MapaGoogle({ clave, yo, lista, datos, onAbrir, onNuevo, pc, aviso, setLista, admin, poner }) {
  const caja = useRef(null), mapa = useRef(null), marcas = useRef([]), marcasRes = useRef([]), marcasCli = useRef([]), yoMarca = useRef(null);
  const ponerRef = useRef(false), rutaRef = useRef(null);
  const [listo, setListo] = useState(false), [errCarga, setErrCarga] = useState("");
  const [tipo, setTipo] = useState(() => { try { return localStorage.getItem("rmdm_capt_tipo") || "compraventa"; } catch (e) { return "compraventa"; } });
  const [texto, setTexto] = useState(""), [resultados, setResultados] = useState([]), [buscando, setBuscando] = useState(false), [msg, setMsg] = useState("");
  const [elegido, setElegido] = useState(null), [ficha, setFicha] = useState(null), [cargandoFicha, setCargandoFicha] = useState(false);
  const [ponerAqui, setPonerAqui] = useState(false), [filtro, setFiltro] = useState("todos"), [verClientes, setVerClientes] = useState(true);
  const [ruta, setRuta] = useState(null), [vincular, setVincular] = useState(null), [cambiarClave, setCambiarClave] = useState(false);
  const [dondeYo, setDondeYo] = useState(null), [clientes, setClientes] = useState([]);
  ponerRef.current = ponerAqui; rutaRef.current = ruta;
  const visibles = lista.filter(x => x.lat != null && x.lon != null && (filtro === "todos" || x.estado === filtro));
  const sinPunto = lista.filter(x => x.lat == null || x.lon == null);
  const sinGoogle = lista.filter(x => !x.place_id);

  // carga del mapa
  useEffect(() => {
    let vivo = true;
    cargarGoogle(clave).then(async (gm) => {
      const { Map } = await gm.importLibrary("maps"); await gm.importLibrary("marker"); await gm.importLibrary("places");
      if (!vivo || !caja.current || mapa.current) return;
      let centro = { lat: 37.7796, lng: -3.7849 }, zoom = 13;   // Jaén
      try { const g = JSON.parse(localStorage.getItem("rmdm_capt_vista") || "null"); if (g) { centro = { lat: g.c[0], lng: g.c[1] }; zoom = g.z; } } catch (e) {}
      const m = new Map(caja.current, { center: centro, zoom, mapId: "DEMO_MAP_ID", colorScheme: "DARK", gestureHandling: "greedy", clickableIcons: true,
        mapTypeControl: !!pc, mapTypeControlOptions: { position: gm.ControlPosition.TOP_RIGHT, style: gm.MapTypeControlStyle.DROPDOWN_MENU },
        streetViewControl: !!pc, fullscreenControl: false, zoomControl: !!pc, cameraControl: false });
      m.addListener("idle", () => { try { const c = m.getCenter(); localStorage.setItem("rmdm_capt_vista", JSON.stringify({ c: [c.lat(), c.lng()], z: m.getZoom() })); } catch (e) {} });
      m.addListener("click", (e) => {
        if (e.placeId) { e.stop(); abrirGoogle(e.placeId); return; }   // un negocio de Google: su ficha, no la de Google por encima
        if (ponerRef.current && e.latLng) { setPonerAqui(false); onNuevo({ lat: e.latLng.lat(), lon: e.latLng.lng() }); return; }
        setElegido(null); setFicha(null);
      });
      mapa.current = m; setListo(true);
    }).catch(e => vivo && setErrCarga(e.message));
    return () => { vivo = false; };
  }, [clave]);

  const abrirGoogle = async (id) => {
    setElegido({ google: id }); setFicha(null); setCargandoFicha(true);
    try { const g = await fichaGoogle(id); setFicha(g); } catch (e) { setFicha({ error: "No se pudo leer ese sitio de Google. " + errorGoogle(e) }); }
    setCargandoFicha(false);
  };
  // las chinchetas nuevas de Google (AdvancedMarker); si fallan, las clásicas con un dibujo igual
  const marcar = (pos, el, titulo, z, onClick) => {
    const gm = window.google.maps;
    try { const mk = new gm.marker.AdvancedMarkerElement({ map: mapa.current, position: pos, content: el, title: titulo, zIndex: z }); mk.addListener("click", onClick); return mk; }
    catch (e) {
      try { const cs = el.style, w = parseInt(cs.width) + 5, r = cs.borderRadius === "50%" ? w / 2 : 8;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${w}"><rect x="2" y="2" width="${w - 4}" height="${w - 4}" rx="${r}" fill="${cs.background}" stroke="${cs.borderColor || "#0b0b0e"}" stroke-width="2.5"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" font-family="Arial" font-weight="900" font-size="11" fill="#111">${el.textContent || ""}</text></svg>`;
        const mk = new gm.Marker({ map: mapa.current, position: pos, title: titulo, zIndex: z, icon: { url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg), anchor: new gm.Point(w / 2, w / 2) } });
        mk.addListener("click", onClick); return mk; }
      catch (e2) { return null; }
    }
  };
  const quitar = (ref) => { ref.current.forEach(mk => { try { if (mk.setMap) mk.setMap(null); else mk.map = null; } catch (e) {} }); ref.current = []; };
  const push = (ref, mk) => { if (mk) ref.current.push(mk); };

  // los guardados (en ruta, con su número)
  const clienteDe = (x) => x.negocio_id && datos.negocios.find(n => n.id === x.negocio_id);
  useEffect(() => {
    if (!listo) return; quitar(marcas);
    const vistos = new Map();
    for (const x of visibles) { const e = estadoDe(x.estado), k = (+x.lat).toFixed(5) + "," + (+x.lon).toFixed(5), n = vistos.get(k) || 0; vistos.set(k, n + 1);
      const ang = n * 2.4, r = n ? 0.00012 * Math.sqrt(n) : 0, nr = ruta ? ruta.indexOf(x.id) : -1;
      const el = pinEl(nr >= 0 ? AMARILLO : e.c, nr >= 0 ? "#fff" : "#0b0b0e", nr >= 0 ? String(nr + 1) : clienteDe(x) ? "C" : "", !!clienteDe(x));
      push(marcas, marcar({ lat: +x.lat + r * Math.cos(ang), lng: +x.lon + r * Math.sin(ang) * 1.3 }, el, x.nombre, 500 + (nr >= 0 ? 100 : 0), () => {
        if (rutaRef.current) { setRuta(rs => rs.includes(x.id) ? rs.filter(y => y !== x.id) : rs.length >= 10 ? (aviso("Máximo 10 paradas por ruta"), rs) : [...rs, x.id]); return; }
        setFicha(null); setElegido({ guardado: x.id }); })); }
  }, [listo, visibles.map(x => x.id + x.estado + x.lat + x.lon + x.negocio_id).join("|"), (ruta || []).join(",")]);
  // resultados de búsqueda (gris)
  useEffect(() => {
    if (!listo) return; quitar(marcasRes);
    resultados.forEach((g) => { if (yaGuardado(lista, g)) return;
      push(marcasRes, marcar({ lat: g.lat, lng: g.lon }, pinEl("#E4E4E7", "#52525B"), g.nombre, 300, () => abrirGoogle(g.place_id))); });
  }, [listo, resultados, lista]);
  // (0.13) los clientes de MDM con dirección (los que no vienen ya de captación): se sitúan con Google una vez y se recuerdan
  useEffect(() => {
    if (!listo) return; let vivo = true;
    (async () => {
      let cache = {}; try { cache = JSON.parse(localStorage.getItem("rmdm_gm_clientes") || "{}"); } catch (e) {}
      const deCapt = new Set(lista.filter(x => x.negocio_id).map(x => x.negocio_id)), out = [];
      for (const n of datos.negocios || []) { if (deCapt.has(n.id)) continue;
        for (const d of direccionesNeg(n)) { const t = textoDir(d); if (!t) continue; const k = n.id + "|" + t;
          if (!(k in cache)) { try { const r = await buscarGoogle(n.nombre + ", " + t, { max: 1 }); cache[k] = r[0] ? { lat: r[0].lat, lon: r[0].lon, place_id: r[0].place_id } : null; } catch (e) { continue; } }
          if (cache[k]) out.push({ ...cache[k], id: k, negocio: n, nombre: n.nombre + (d.nombre ? " · " + d.nombre : ""), direccion: d.direccion, ciudad: d.ciudad }); } }
      try { localStorage.setItem("rmdm_gm_clientes", JSON.stringify(cache)); } catch (e) {}
      if (vivo) setClientes(out);
    })();
    return () => { vivo = false; };
  }, [listo, (datos.negocios || []).map(n => n.id + textoDir(n)).join("|")]);
  useEffect(() => {
    if (!listo) return; quitar(marcasCli); if (!verClientes) return;
    clientes.forEach(c => push(marcasCli, marcar({ lat: c.lat, lng: c.lon }, pinEl(AMARILLO, "#0b0b0e", "C", true), "Cliente: " + c.nombre, 450, () => { setFicha(null); setElegido({ cliente: c.id }); })));
  }, [listo, clientes, verClientes]);
  // dónde estoy (punto azul)
  useEffect(() => {
    if (!listo || !dondeYo) return;
    if (yoMarca.current) quitar({ current: [yoMarca.current] });
    const el = document.createElement("div"); el.style.cssText = "width:16px;height:16px;border-radius:50%;background:#3B82F6;border:3px solid #fff;box-shadow:0 0 0 6px rgba(59,130,246,.25);transform:translateY(50%)";
    yoMarca.current = marcar({ lat: dondeYo.lat, lng: dondeYo.lon }, el, "Estás aquí", 900, () => {});
  }, [listo, dondeYo]);

  const aqui = (centrar = true) => new Promise((ok) => { if (!navigator.geolocation) { aviso("Este dispositivo no da la ubicación"); return ok(null); }
    navigator.geolocation.getCurrentPosition((p) => { const y = { lat: p.coords.latitude, lon: p.coords.longitude }; setDondeYo(y);
      if (centrar && mapa.current) { mapa.current.panTo({ lat: y.lat, lng: y.lon }); if (mapa.current.getZoom() < 14) mapa.current.setZoom(14); } ok(y); },
    () => { aviso("No se pudo saber dónde estás"); ok(null); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }); });

  const buscar = async (porNombre, tipoB = tipo, textoB = texto) => {   // (0.27.0) tipo y texto: los de la hoja del móvil
    const m = mapa.current; if (!m) return;
    if (!porNombre && m.getZoom() < 11) { setMsg("Acerca más el mapa (una ciudad o un barrio) para buscar por tipo."); return; }
    setBuscando(true); setMsg(porNombre ? "" : "Buscando…"); setElegido(null); setFicha(null);
    try {
      const b = m.getBounds(), qs = porNombre ? [textoB.trim()] : (CONSULTAS[tipoB] || [TIPOS.find(t => t.id === tipoB).n]);
      const todos = new Map();
      for (const q of qs) for (const g of await buscarGoogle(q, porNombre ? { cerca: b } : { dentro: b })) if (!todos.has(g.place_id)) todos.set(g.place_id, { ...g, tipo: g.tipo || (porNombre ? "" : tipoB) });
      const r = [...todos.values()].filter(g => !g.cerrado);
      setResultados(r);
      const ya = r.filter(g => yaGuardado(lista, g)).length;
      setMsg(!r.length ? "No sale nada aquí. Prueba con otro nombre o mueve el mapa." : r.length + " encontrados" + (ya ? " (" + ya + " ya en el tablero)" : "") + ". Toca uno para ver su ficha y añadirlo.");
      if (porNombre && r.length) { const bb = new window.google.maps.LatLngBounds(); r.forEach(g => bb.extend({ lat: g.lat, lng: g.lon })); m.fitBounds(bb, 60); if (r.length === 1) m.setZoom(17); }
    } catch (e) { setMsg("Google no ha respondido. " + errorGoogle(e)); }
    setBuscando(false);
  };
  const guardar = async (g, estado) => {
    const d = { nombre: g.nombre, tipo: g.tipo || "", lat: g.lat, lon: g.lon, ubic: "google", place_id: g.place_id, direccion: g.direccion, ciudad: g.ciudad, cp: g.cp, telefono: g.telefono, web: g.web, estado, lleva: "" };
    try { const r = await api("prospecto_guardar", d); setLista(r.prospectos); aviso(r.ya ? "Ya estaba en el tablero" : g.nombre + ": " + estadoDe(estado).n.toLowerCase()); setFicha(null); setElegido({ guardado: r.prospecto.id }); }
    catch (e) { aviso(e.message); }
  };
  /** Une un negocio del tablero con su ficha de Google: punto exacto, código postal y lo que le falte. */
  const unir = async (x, g, callado) => {
    const d = { id: x.id, place_id: g.place_id, lat: g.lat, lon: g.lon, ubic: "google" };
    if (g.cp && !x.cp) d.cp = g.cp; if (g.direccion && !x.direccion) d.direccion = g.direccion; if (g.ciudad && !x.ciudad) d.ciudad = g.ciudad;
    if (g.telefono && !x.telefono) d.telefono = g.telefono; if (g.web && !x.web) d.web = g.web;
    const r = await api("prospecto_guardar", d); setLista(r.prospectos); if (!callado) aviso(x.nombre + ": unido con Google Maps"); return r;
  };
  // (0.13) unir de golpe los del tablero que aún no tienen su ficha de Google: solo si el nombre se parece mucho (y está cerca, si tiene punto)
  const unirTodos = async () => {
    const ps = sinGoogle.slice(); setVincular({ hechos: 0, dudosos: [], total: ps.length, va: 0 });
    let hechos = 0; const dudosos = [];
    for (let i = 0; i < ps.length; i++) { const x = ps[i];
      try { const cs = await candidatosGoogle(clave, x); const g = cs[0];
        const cerca = !g || x.lat == null || x.ubic === "direccion" || distancia({ lat: +x.lat, lon: +x.lon }, g) < 1500;
        if (g && parecido(x.nombre, g.nombre) >= 0.6 && cerca) { await unir(x, g, true); hechos++; } else dudosos.push(x); }
      catch (e) { dudosos.push(x); }
      setVincular({ hechos, dudosos: [...dudosos], total: ps.length, va: i + 1 }); }
    aviso(hechos + " unidos con Google Maps" + (dudosos.length ? "; " + dudosos.length + " para revisar a mano" : ""));
  };

  const empezarRuta = () => { setElegido(null); setFicha(null); setRuta([]); setMsg("Toca en el mapa los negocios que quieras visitar (hasta 10)."); };
  const deHoy = () => { const h = lista.filter(x => x.lat != null && vencido(x)).map(x => x.id); setRuta(rs => [...new Set([...(rs || []), ...h])].slice(0, 10)); if (!h.length) aviso("No hay ninguno para hoy"); };
  const ordenar = async () => { const y = await aqui(false); const ps = (ruta || []).map(id => lista.find(x => x.id === id)).filter(Boolean);
    if (!y || ps.length < 2) return; const out = []; let cur = y, resto = ps.slice();
    while (resto.length) { resto.sort((a, b) => distancia(cur, { lat: +a.lat, lon: +a.lon }) - distancia(cur, { lat: +b.lat, lon: +b.lon })); const s = resto.shift(); out.push(s.id); cur = { lat: +s.lat, lon: +s.lon }; }
    setRuta(out); aviso("Ordenada desde donde estás"); };
  const paradasRuta = (ruta || []).map(id => lista.find(x => x.id === id)).filter(Boolean);

  const gua = elegido && elegido.guardado ? lista.find(x => x.id === elegido.guardado) : null;
  const cli = elegido && elegido.cliente ? clientes.find(c => c.id === elegido.cliente) : null;
  const ya = ficha && !ficha.error ? yaGuardado(lista, ficha) : null;
  const alto = pc ? "min(68vh, 640px)" : ALTO_MAPA_MOVIL;
  const elegirTipo = (id) => { setTipo(id); try { localStorage.setItem("rmdm_capt_tipo", id); } catch (x) {} };
  const flotante = { background: "rgba(14,14,17,.92)" };
  const fondoNegro = { position: "absolute", left: 8, right: 8, bottom: 8, zIndex: 5, padding: "9px 12px", borderRadius: 12, background: "rgba(14,14,17,.95)", border: "1px solid var(--border)", fontSize: 13, color: "var(--text-2)", lineHeight: 1.4 };

  if (errCarga) return <Aviso tipo="error">{errCarga}</Aviso>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    {pc && <><div style={{ display: "flex", gap: 6, flexWrap: pc ? "nowrap" : "wrap" }}>
      <Selector value={tipo} onChange={e => { setTipo(e.target.value); try { localStorage.setItem("rmdm_capt_tipo", e.target.value); } catch (x) {} }} style={{ flex: "1 1 200px", padding: "9px 10px", fontSize: 16 }}>
        {TIPOS.map(t => <option key={t.id} value={t.id}>{t.n}</option>)}</Selector>
      <Boton tipo="amarillo" peque disabled={buscando || !listo} onClick={() => buscar(false)} style={{ flex: "none" }}>{buscando ? "Buscando…" : "Buscar aquí"}</Boton>
    </div>
    <form onSubmit={e => { e.preventDefault(); if (texto.trim().length >= 2) buscar(true); }} style={{ display: "flex", gap: 6 }}>
      <Entrada value={texto} onChange={e => setTexto(e.target.value)} placeholder="O por nombre: Trasierra Motor, Jaén" style={{ padding: "9px 11px", fontSize: 16 }} />
      <Boton peque type="submit" disabled={buscando || !listo || texto.trim().length < 2}>Buscar</Boton>
    </form>
    <div style={{ display: "flex", gap: 5, overflowX: "auto", paddingBottom: 2 }}>
      <FiltroChip on={filtro === "todos"} onClick={() => setFiltro("todos")}>Todos · {lista.length}</FiltroChip>
      {clientes.length > 0 && <FiltroChip on={verClientes} onClick={() => setVerClientes(!verClientes)}>Clientes · {clientes.length}</FiltroChip>}
      {ESTADOS.map(e => { const n = lista.filter(x => x.estado === e.id).length; return n ? <FiltroChip key={e.id} c={e.c} on={filtro === e.id} onClick={() => setFiltro(e.id)}>{e.n} · {n}</FiltroChip> : null; })}
    </div></>}
    {sinPunto.length > 0 && <div style={{ order: pc ? 0 : 2, display: "flex", flexDirection: "column", gap: 7, padding: "10px 12px", borderRadius: 12, border: "1px solid rgba(250,204,21,.35)", background: "rgba(250,204,21,.06)" }}>
      <div style={{ fontSize: 13, lineHeight: 1.45 }}><b>{sinPunto.length === 1 ? "1 negocio no sale" : sinPunto.length + " negocios no salen"} en el mapa</b>: ábrelo y dale a «Buscarlo en Google» en Ubicación.</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{sinPunto.slice(0, 12).map(x => <Boton key={x.id} peque onClick={() => onAbrir(x.id)}>{x.nombre}</Boton>)}</div>
    </div>}
    {listo && sinGoogle.length > 0 && !vincular && <div style={{ order: pc ? 0 : 2, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13, color: "var(--text-2)" }}>
      <span style={{ flex: "1 1 220px", lineHeight: 1.4 }}>{sinGoogle.length === 1 ? "1 negocio del tablero no está unido" : sinGoogle.length + " negocios del tablero no están unidos"} a su ficha de Google (sin ella «Cómo llegar» puede fallar).</span>
      <Boton peque icono="google" onClick={unirTodos}>Unirlos con Google</Boton></div>}
    {vincular && <div style={{ order: pc ? 0 : 2, display: "flex", flexDirection: "column", gap: 6, padding: "10px 12px", borderRadius: 12, border: "1px solid var(--border)", background: "rgba(255,255,255,.03)", fontSize: 13, lineHeight: 1.45 }}>
      <div><b>{vincular.va < vincular.total ? "Uniendo con Google… " + vincular.va + " de " + vincular.total : "Hecho: " + vincular.hechos + " unidos."}</b>
        {vincular.va >= vincular.total && vincular.dudosos.length > 0 && " Estos no estaban claros: ábrelos y elige el bueno en «Buscarlo en Google»."}</div>
      {vincular.va >= vincular.total && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{vincular.dudosos.slice(0, 20).map(x => <Boton key={x.id} peque onClick={() => onAbrir(x.id)}>{x.nombre}</Boton>)}
        <Boton peque tipo="nada" onClick={() => setVincular(null)}>Cerrar</Boton></div>}
    </div>}
    <div style={{ isolation: "isolate", position: "relative", borderRadius: 16, overflow: "hidden", border: "1px solid var(--border)" }}>
      <div ref={caja} style={{ height: alto, minHeight: 300, background: "#0b0b0e" }} />
      {!listo && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)", fontSize: 13 }}>Cargando Google Maps…</div>}
      {!pc && <BuscadorMapa buscando={buscando} listo={listo} lista={lista} filtro={filtro} setFiltro={setFiltro} onTipo={(id) => { elegirTipo(id); buscar(false, id); }} onNombre={(t) => { setTexto(t); buscar(true, tipo, t); }}
        extra={clientes.length > 0 && <div><FiltroChip on={verClientes} onClick={() => setVerClientes(!verClientes)}>{verClientes ? "Se ven los clientes" : "Clientes escondidos"} · {clientes.length}</FiltroChip></div>} />}
      {!pc && listo && !elegido && !ruta && <BotonesMapa abajo={30} ops={[{ ic: "pin", n: "Aquí", onClick: () => aqui(true) }, { ic: "mas", n: ponerAqui ? "Toca el mapa…" : "Añadir", on: ponerAqui, onClick: () => setPonerAqui(!ponerAqui) }, { ic: "mapa", n: "Hacer ruta", onClick: empezarRuta }]} />}
      {pc && listo && <div style={{ position: "absolute", left: 8, top: 8, zIndex: 5, display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
        <Boton peque icono="pin" onClick={() => aqui(true)} style={flotante}>Dónde estoy</Boton>
        <Boton peque icono="mas" onClick={() => setPonerAqui(!ponerAqui)} style={ponerAqui ? {} : flotante} tipo={ponerAqui ? "amarillo" : "normal"}>{ponerAqui ? "Toca el mapa…" : "Añadir aquí"}</Boton>
        <Boton peque icono="mapa" onClick={() => ruta ? (setRuta(null), setMsg("")) : empezarRuta()} style={ruta ? {} : flotante} tipo={ruta ? "amarillo" : "normal"}>{ruta ? "Salir de la ruta" : "Hacer ruta"}</Boton>
      </div>}
      {msg && !ruta && !elegido && <div onClick={pc ? undefined : () => setMsg("")} style={pc ? fondoNegro : { ...fondoNegro, bottom: 88 }}>{msg}</div>}
      {ruta && !elegido && <div style={{ ...fondoNegro, display: "flex", flexDirection: "column", gap: 8, color: "var(--text)" }}>
        <div style={{ fontSize: 13, color: "var(--text-2)" }}>{paradasRuta.length ? <><b style={{ color: "var(--text)" }}>{paradasRuta.length} {paradasRuta.length === 1 ? "parada" : "paradas"}:</b> {paradasRuta.map((x, i) => (i + 1) + ". " + x.nombre).join(" · ")}</> : "Toca en el mapa los negocios que quieras visitar (hasta 10). Se numeran en el orden en que vas."}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {paradasRuta.length > 0 && <a href={enlaceRuta(paradasRuta)} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque tipo="amarillo" icono="mapa">Navegar con Google Maps</Boton></a>}
          {paradasRuta.length > 1 && <Boton peque onClick={ordenar}>Ordenar desde donde estoy</Boton>}
          <Boton peque onClick={deHoy}>Añadir los de hoy</Boton>
          {!pc && <Boton peque onClick={() => { setRuta(null); setMsg(""); }}>Salir de la ruta</Boton>}
          {paradasRuta.length > 0 && <Boton peque tipo="nada" onClick={() => setRuta([])}>Vaciar</Boton>}
        </div></div>}
      {elegido && elegido.google && <Hoja onCerrar={() => { setElegido(null); setFicha(null); }} titulo={ficha && !ficha.error ? ficha.nombre : "Negocio de Google"} sub={ficha && !ficha.error ? (ficha.tipoTxt ? ficha.tipoTxt + " · " : "") + ficha.completa : ""} color={ya ? estadoDe(ya.estado).c : "#E4E4E7"}>
        {cargandoFicha && <div style={{ fontSize: 13, color: "var(--text-3)" }}>Leyendo su ficha de Google…</div>}
        {ficha && ficha.error && <Aviso tipo="error">{ficha.error}</Aviso>}
        {ficha && !ficha.error && <FichaGoogle g={ficha} ya={ya} onGuardar={(e) => guardar(ficha, e)} onAbrir={() => onAbrir(ya.id)} onUnir={async () => { try { await unir(ya, ficha); } catch (e) { aviso(e.message); } }} />}
      </Hoja>}
      {gua && <Hoja onCerrar={() => setElegido(null)} titulo={gua.nombre} sub={[gua.direccion, gua.cp, gua.ciudad].filter(Boolean).join(", ")} color={estadoDe(gua.estado).c}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <EstadoChip id={gua.estado} />{clienteDe(gua) && <span style={{ fontSize: 12, fontWeight: 800, color: AMARILLO }}>Cliente</span>}
          {gua.proximo_fecha && <span style={{ fontSize: 12.5, color: vencido(gua) ? ROJO : "var(--text-2)" }}>{gua.proximo_fecha.split("-").reverse().slice(0, 2).join("/")}{gua.proximo_paso ? ": " + gua.proximo_paso : ""}</span>}</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <Boton peque onClick={() => onAbrir(gua.id)} icono="der">Abrir ficha</Boton>
          <a href={enlaceIr(gua)} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="mapa">Cómo llegar</Boton></a>
          {gua.place_id && <Boton peque icono="google" onClick={() => abrirGoogle(gua.place_id)}>Su ficha de Google</Boton>}
          {!ruta && <Boton peque tipo="nada" onClick={() => { setRuta([gua.id]); setElegido(null); }}>Empezar ruta aquí</Boton>}
        </div>
        {!gua.place_id && <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Aún no está unido con Google Maps: toca su negocio en el mapa de Google (el icono de al lado) y dale a «Unir con este», o ábrelo y usa «Buscarlo en Google».</div>}
      </Hoja>}
      {cli && <Hoja onCerrar={() => setElegido(null)} titulo={cli.nombre} sub={[cli.direccion, cli.ciudad].filter(Boolean).join(", ")} color={AMARILLO}>
        <div style={{ fontSize: 12.5, fontWeight: 800, color: AMARILLO }}>Cliente de MDM</div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <a href={enlaceIr(cli)} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="mapa">Cómo llegar</Boton></a>
          {cli.place_id && <Boton peque icono="google" onClick={() => abrirGoogle(cli.place_id)}>Su ficha de Google</Boton>}
        </div>
      </Hoja>}
    </div>
    {admin && <div style={{ order: 3, display: "flex", justifyContent: "flex-end" }}>{cambiarClave ? <div style={{ flex: 1 }}><ClaveMaps admin cambiar poner={poner} aviso={aviso} onCerrar={() => setCambiarClave(false)} /></div>
      : <button type="button" onClick={() => setCambiarClave(true)} style={{ background: "none", border: "none", color: "var(--text-3)", fontSize: 12, cursor: "pointer", fontFamily: "inherit", padding: 6 }}>Clave de Google Maps</button>}</div>}
  </div>;
}

function FichaGoogle({ g, ya, onGuardar, onAbrir, onUnir }) {
  const tel = String(g.telefono || "").replace(/[^\d+]/g, "");
  const [verHorario, setVerHorario] = useState(false);
  return <>
    {(g.cerrado || g.temporal) && <Aviso tipo="error">{g.cerrado ? "Google dice que ha cerrado para siempre." : "Google dice que está cerrado temporalmente."}</Aviso>}
    {g.nota && <div style={{ fontSize: 13, color: "var(--text-2)" }}><b style={{ color: AMARILLO }}>{String(g.nota).replace(".", ",")}</b> de 5 · {g.resenas} {g.resenas === 1 ? "reseña" : "reseñas"}</div>}
    {ya ? <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}><span style={{ fontSize: 13, fontWeight: 700 }}>Ya está en el tablero:</span><EstadoChip id={ya.estado} /></div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}><Boton peque icono="der" onClick={onAbrir}>Abrir su ficha</Boton>
        {ya.place_id !== g.place_id && <Boton peque icono="check" onClick={onUnir}>Unir con este de Google</Boton>}</div>
    </div> : <>
      <div style={{ fontSize: 12, color: "var(--text-3)", fontWeight: 700 }}>Añadir al tablero como:</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {ESTADOS.filter(e => e.id !== "cerrado").map(e => <button key={e.id} onClick={() => onGuardar(e.id)} style={{ padding: "7px 11px", borderRadius: 999, fontSize: 12.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
          background: e.c + "1F", color: e.c, border: "1px solid " + e.c + "55" }}>{e.n}</button>)}
      </div></>}
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <a href={enlaceIr(g)} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="mapa">Cómo llegar</Boton></a>
      {g.url && <a href={g.url} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="google">Ver en Google Maps</Boton></a>}
      {tel && <a href={"tel:" + tel} style={{ textDecoration: "none" }}><Boton peque icono="telefono">{g.telefono}</Boton></a>}
      {g.web && <a href={g.web} target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}><Boton peque icono="globo">{g.web.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "")}</Boton></a>}
    </div>
    {g.horario && <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.5 }}>
      <button type="button" onClick={() => setVerHorario(!verHorario)} style={{ background: "none", border: "none", padding: 0, color: "var(--text-3)", fontWeight: 700, fontSize: 12.5, cursor: "pointer", fontFamily: "inherit" }}>{verHorario ? "Ocultar horario" : "Ver horario"}</button>
      {verHorario && g.horario.map(h => <div key={h}>{h.charAt(0).toUpperCase() + h.slice(1)}</div>)}</div>}
    <InfoPublica lugar={{ nombre: g.nombre, ciudad: g.ciudad, direccion: g.direccion, web: g.web, place_id: g.place_id }} compacto />
  </>;
}

/** (0.13) En la ficha de un negocio: buscarlo en Google y elegir el bueno (punto exacto, código postal y lo que falte). */
export function BuscarEnGoogle({ clave, f, setF, aviso }) {
  const [cs, setCs] = useState(null), [buscando, setBuscando] = useState(false), [err, setErr] = useState("");
  const buscar = async () => { setBuscando(true); setErr("");
    try { const r = await candidatosGoogle(clave, f); setCs(r); if (!r.length) setErr("Google no encuentra nada con ese nombre. Revisa el nombre o la ciudad."); }
    catch (e) { setErr("Google no ha respondido. " + errorGoogle(e)); } setBuscando(false); };
  const elegir = (g) => {
    setF(x => ({ ...x, place_id: g.place_id, lat: g.lat, lon: g.lon, ubic: "google", _ubicNueva: true, nombre: x.nombre || g.nombre, cp: x.cp || g.cp || "", direccion: x.direccion || g.direccion || "",
      ciudad: x.ciudad || g.ciudad || "", tipo: x.tipo || g.tipo || "", telefono: x.telefono || g.telefono || "", web: x.web || g.web || "" }));
    setCs(null); aviso("Unido con Google Maps: falta darle a Guardar");
  };
  return <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    <div><Boton peque icono="google" disabled={buscando || String(f.nombre || "").trim().length < 2} onClick={buscar}>{buscando ? "Buscando en Google…" : f.place_id ? "Cambiar su sitio de Google" : "Buscarlo en Google"}</Boton></div>
    {cs && cs.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <div style={{ fontSize: 12, fontWeight: 400, color: "var(--text-3)" }}>Elige el bueno:</div>
      {cs.map(g => <button key={g.place_id} type="button" onClick={() => elegir(g)} style={{ textAlign: "left", padding: "9px 11px", borderRadius: 10, border: "1px solid var(--border)", background: "rgba(255,255,255,.03)", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
        <b style={{ fontSize: 13.5 }}>{g.nombre}</b><div style={{ fontSize: 12, fontWeight: 400, color: "var(--text-3)" }}>{g.completa}</div></button>)}
      <div><Boton peque tipo="nada" onClick={() => setCs(null)}>Ninguno</Boton></div>
    </div>}
    {err && <Aviso tipo="error">{err}</Aviso>}
  </div>;
}
