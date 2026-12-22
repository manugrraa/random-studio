// (4.116.0) La demostración animada de cada ejercicio: los vídeos 3D de RandomFit\Animaciones, una repetición por
// vista que se repite sola. Están en el repo (fit-videos/, los deja scripts/exportar_app.py) y se sirven desde Pages,
// así valen igual en el móvil y en el escritorio. Solo se enseña lo que está en fit-videos/indice.json: si un ejercicio
// aún no tiene vídeo, no sale nada (y debajo sigue el maniquí de los músculos).
// (16-12, 4.134.1) Él: «tardan muchísimo en cargar… algunas veces ni cargan». Antes cada ficha pedía el índice y el
// vídeo de cero al abrirse y, si el móvil no dejaba reproducir solo (ahorro de batería o de datos), quedaba un recuadro
// negro. Ahora: el índice se pide al arrancar la app; cada vídeo se guarda en el móvil (Cache Storage, «rf-demos-<v>»)
// y se enseña desde ahí (al instante desde la segunda vez, también sin red); los de la rutina de hoy se bajan antes de
// abrirlos (precargarDemos); mientras llega se ve «Cargando», si falla se reintenta, y si no arranca solo, un botón.
import React, { useEffect, useRef, useState } from "react";
import { Seg, tx } from "./ui";

const BASE = "https://manugrraa.github.io/random-studio/fit-videos/";
let indice = null, version = "0", pidiendo = null;
function cargarIndice() {
  if (indice) return Promise.resolve(indice);
  if (!pidiendo) pidiendo = fetch(BASE + "indice.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : { videos: {} })
    .then(j => { version = String(j.v || "0"); limpiarViejas(); return (indice = j.videos || {}); })
    .catch(() => { pidiendo = null; return {}; });
  return pidiendo;
}
cargarIndice();   // al cargar la app, no al abrir la primera ficha

// ---- los vídeos, guardados en el móvil ----
const conCache = () => typeof caches !== "undefined" && location.protocol === "https:";
const nombreCache = () => "rf-demos-" + version;
function limpiarViejas() {   // un índice nuevo (vídeos rehechos) estrena caché y borra las de antes
  if (!conCache()) return;
  caches.keys().then(ks => ks.forEach(k => k.startsWith("rf-demos-") && k !== nombreCache() && caches.delete(k))).catch(() => {});
}
const urls = new Map();   // src → Promise<url para el <video>> (blob: ya descargado entero)
function bajar(src, intento = 0) {
  const traer = () => fetch(src, intento ? { cache: "reload" } : undefined).then(r => { if (!r.ok) throw new Error(r.status); return r; });
  const p = (conCache()
    ? caches.open(nombreCache()).then(c => c.match(src).then(hit => hit || traer().then(r => c.put(src, r.clone()).catch(() => {}).then(() => r))))
    : traer())
    .then(r => r.blob()).then(b => URL.createObjectURL(b))
    .catch(() => { urls.delete(src); if (intento < 2) return new Promise(ok => setTimeout(ok, 800 * (intento + 1))).then(() => bajar(src, intento + 1)); return src; });
  urls.set(src, p); return p;
}
const urlDe = (src) => urls.get(src) || bajar(src);

/** Las variantes (agarres) de un ejercicio para un sexo: [{ ag, clave, vistas }]. */
function variantes(ind, id, sexo) {
  const out = [];
  for (const [k, vistas] of Object.entries(ind)) {
    if (!k.endsWith("_" + sexo)) continue;
    const n = k.slice(0, -sexo.length - 1);
    if (n === id) out.push({ ag: "", clave: k, vistas });
    else if (n.startsWith(id + "__")) out.push({ ag: n.slice(id.length + 2), clave: k, vistas });
  }
  return out;
}
function variantesPara(ind, id, sexo) {   // la mujer ve las suyas; mientras no estén, las del hombre
  const vs = variantes(ind, id, sexo);
  return vs.length || sexo === "hombre" ? vs : variantes(ind, id, "hombre");
}

/** (4.134.1) Baja de antemano los vídeos de esos ejercicios (la primera vista de cada agarre), de uno en uno y sin
 *  estorbar: se llama con la rutina de hoy al abrir la app. Con «ahorro de datos» no se baja nada antes de tiempo. */
export function precargarDemos(ids, sexo = "hombre") {
  const con = typeof navigator !== "undefined" && navigator.connection;
  if (con && (con.saveData || /2g/.test(con.effectiveType || ""))) return;
  cargarIndice().then(ind => {
    const srcs = [];
    for (const id of new Set(ids)) for (const v of variantesPara(ind, id, sexo)) srcs.push(BASE + v.clave + "_" + v.vistas[0] + ".mp4");
    srcs.reduce((cola, src) => cola.then(() => urlDe(src)).catch(() => {}), new Promise(ok => setTimeout(ok, 1500)));
  });
}

const VISTAS = { lado: "De lado", frente: "De frente", tres_cuartos: "Tres cuartos", detras: "Detrás" };
const AGARRES = {
  prono: "Prono", supino: "Supino", neutro: "Neutro", v: "Mango en V", paralelo: "Paralelo", barra: "Barra",
  cuerda: "Cuerda", medio: "Medio", estrecho: "Estrecho", una: "Una mano", alterno: "Alterno", simultaneo: "A la vez",
  erguido: "Erguido", inclinado: "Inclinado", normal: "Normal", altos: "Pies altos", delante: "Por delante",
  detras: "Por detrás", alterna: "Alterna", en_el_sitio: "En el sitio", dos: "Dos piernas",
};
const AGARRES_EJ = { "elevacion_talones:una": "Una pierna" };

function Video({ src }) {
  const [url, setUrl] = useState(null), [listo, setListo] = useState(false), [parado, setParado] = useState(false);
  const ref = useRef(null);
  useEffect(() => { let vivo = true; setUrl(null); setListo(false); setParado(false); urlDe(src).then(u => vivo && setUrl(u)); return () => { vivo = false; }; }, [src]);
  const reproducir = () => { const v = ref.current; if (v) v.play().then(() => setParado(false)).catch(() => setParado(true)); };
  return (<>
    {url && <video ref={ref} key={url} src={url} autoPlay muted loop playsInline preload="auto" disablePictureInPicture
      onLoadedData={() => { setListo(true); reproducir(); }} onPlaying={() => setParado(false)}
      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
    {!listo && <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-3)", fontSize: tx(13) }}>Cargando…</div>}
    {listo && parado && <button onClick={reproducir} aria-label="Ver la demostración"
      style={{ position: "absolute", inset: 0, margin: "auto", width: 64, height: 64, borderRadius: "50%", border: "none", background: "rgba(0,0,0,.55)", color: "#fff", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg></button>}
  </>);
}

export function DemoEjercicio({ id, sexo = "hombre" }) {
  const [ind, setInd] = useState(indice);
  const [ag, setAg] = useState(null), [vista, setVista] = useState(null);
  useEffect(() => { let vivo = true; cargarIndice().then(j => vivo && setInd(j)); return () => { vivo = false; }; }, []);
  const vs = ind ? variantesPara(ind, id, sexo) : [];
  // abierta la ficha, el resto de vistas y agarres de este ejercicio se bajan detrás (cambiar de vista ya no espera)
  useEffect(() => { for (const x of vs) for (const w of x.vistas) urlDe(BASE + x.clave + "_" + w + ".mp4"); }, [ind, id, sexo]);   // eslint-disable-line
  if (!ind || !vs.length) return null;
  const v = vs.find(x => x.ag === ag) || vs[0];
  const vi = v.vistas.includes(vista) ? vista : v.vistas[0];
  const src = BASE + v.clave + "_" + vi + ".mp4";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ position: "relative", width: "100%", maxWidth: 360, alignSelf: "center", aspectRatio: "3 / 4", borderRadius: 14, overflow: "hidden", background: "#1d1e22" }}>
        <Video src={src} />
      </div>
      {vs.length > 1 && <Seg valor={v.ag} onCambio={setAg} envolver
        opciones={vs.map(x => ({ id: x.ag, nombre: AGARRES_EJ[id + ":" + x.ag] || AGARRES[x.ag] || x.ag }))} />}
      {v.vistas.length > 1 && <Seg valor={vi} onCambio={setVista}
        opciones={v.vistas.map(x => ({ id: x, nombre: VISTAS[x] || x }))} />}
    </div>);
}
