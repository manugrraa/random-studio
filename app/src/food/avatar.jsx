/* RandomFood (8-12-2026): el avatar. Él: «que tengan avatares… no como los de RandomFit… más graciosos, como caricaturas…
 * que se puedan personalizar». Eligió el estilo «Open Peeps» (Pablo Stanley, licencia CC0) entre 8 de DiceBear.
 * Se dibuja aquí mismo (@dicebear/core + @dicebear/open-peeps), sin pedir nada a ninguna web. Se guarda solo la elección
 * (food_usuarios.avatar): peinado, cara, barba, gafas, colores y fondo. Fuera la mascarilla (no pega). */
import React from "react";
import { createAvatar } from "@dicebear/core";
import * as openPeeps from "@dicebear/open-peeps";
import { Ic, ROJO, Boton, Seg } from "./ui";
const { useMemo, useState } = React;

export const OPCIONES = {
  head: ["short1", "short2", "short3", "short4", "short5", "medium1", "medium2", "medium3", "mediumStraight", "mediumBangs", "mediumBangs2", "mediumBangs3", "long", "longBangs", "longCurly", "longAfro",
    "afro", "bangs", "bangs2", "bun", "bun2", "buns", "bantuKnots", "cornrows", "cornrows2", "dreads1", "dreads2", "flatTop", "flatTopLong", "grayBun", "grayMedium", "grayShort",
    "mohawk", "mohawk2", "pomp", "shaved1", "shaved2", "shaved3", "twists", "twists2", "noHair1", "noHair2", "noHair3", "hatBeanie", "hatHip", "hijab", "turban", "bear"],
  face: ["smile", "smileBig", "smileLOL", "smileTeethGap", "cute", "cheeky", "eatingHappy", "lovingGrin1", "lovingGrin2", "calm", "awe", "explaining", "driven", "serious", "solemn",
    "suspicious", "tired", "eyesClosed", "old", "concerned", "concernedFear", "fear", "hectic", "contempt", "blank", "rage", "veryAngry", "angryWithFang", "monster", "cyclops"],
  facialHair: ["", "chin", "full", "full2", "full3", "full4", "goatee1", "goatee2", "moustache1", "moustache2", "moustache3", "moustache4", "moustache5", "moustache6", "moustache7", "moustache8", "moustache9"],
  accessories: ["", "glasses", "glasses2", "glasses3", "glasses4", "glasses5", "sunglasses", "sunglasses2", "eyepatch"],
  skinColor: ["ffdbb4", "edb98a", "d08b5b", "ae5d29", "694d3d", "614335"],
  headContrastColor: ["2c1b18", "4a312c", "724133", "a55728", "b58143", "d6b370", "e8e1e1", "ecdcbf", "c93305", "f59797", "6c63ff", "3eb489"],
  clothingColor: ["ff4d3d", "e78276", "fdea6b", "ffcf77", "8fa7df", "9ddadb", "78e185", "c28ce6", "f1f1f1", "2c2c2c"],
  backgroundColor: ["ffd5dc", "ffdfbf", "fdf2b0", "c0f2c4", "b6e3f4", "d1d4f9", "c0aede", "f4c6a8", "e4e4e7", "27272a"],
};
const NOMBRES = { galeria: "Galería", head: "Peinado", face: "Cara", facialHair: "Barba", accessories: "Gafas", skinColor: "Piel", headContrastColor: "Pelo", clothingColor: "Ropa", backgroundColor: "Fondo" };
const COLORES = ["skinColor", "headContrastColor", "clothingColor", "backgroundColor"];
const azar = (l) => l[Math.floor(Math.random() * l.length)];
export function avatarAlAzar() {
  return { head: azar(OPCIONES.head.filter(h => !["bear", "hijab", "turban"].includes(h))), face: azar(OPCIONES.face.slice(0, 15)), facialHair: Math.random() < 0.3 ? azar(OPCIONES.facialHair.slice(1)) : "",
    accessories: Math.random() < 0.25 ? azar(OPCIONES.accessories.slice(1, 8)) : "", skinColor: azar(OPCIONES.skinColor), headContrastColor: azar(OPCIONES.headContrastColor.slice(0, 8)),
    clothingColor: azar(OPCIONES.clothingColor), backgroundColor: azar(OPCIONES.backgroundColor.slice(0, 8)) };
}
/** (8-12) Para la galería: más variado y más gracioso que «Al azar» (caras de todo tipo, barbas, gafas, sombreros). */
function avatarVariado() {
  const a = avatarAlAzar();
  if (Math.random() < 0.45) a.face = azar(OPCIONES.face);
  if (Math.random() < 0.15) a.head = azar(OPCIONES.head);
  if (Math.random() < 0.2) a.accessories = azar(OPCIONES.accessories.slice(1));
  if (Math.random() < 0.15) a.headContrastColor = azar(OPCIONES.headContrastColor);
  return a;
}
const lote = (n) => Array.from({ length: n }, avatarVariado);

/** De una semilla (el id de la persona) sale siempre el mismo, para quien aún no ha elegido. */
function deSemilla(s) {
  let h = 0; for (const ch of String(s || "x")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const de = (l, k) => l[(h >>> k) % l.length];
  return { head: de(OPCIONES.head.slice(0, 40), 0), face: de(OPCIONES.face.slice(0, 12), 3), facialHair: "", accessories: "", skinColor: de(OPCIONES.skinColor, 5), headContrastColor: de(OPCIONES.headContrastColor.slice(0, 7), 7),
    clothingColor: de(OPCIONES.clothingColor, 9), backgroundColor: de(OPCIONES.backgroundColor.slice(0, 8), 11) };
}
/* (8-12, 4.65.2) Él: «la cabeza siempre tiene que estar centrada… un poquito más chiquitita para que se vea el accesorio».
 * (10-12, 4.75.0) Él: «el torso… no está centrado… no veo que haya el mismo hueco por la derecha que por la izquierda…
 * situando primero la cabeza en medio y luego… el torso, para que quede centrado». En Open Peeps (lienzo de 704) el cuerpo
 * está de tres cuartos: el cuello cae en x 398, pero los hombros van de 65 a 627 (más hacia la izquierda). Medido píxel a
 * píxel: el centro de masa de la cabeza (calvos, rapados, cortos) también cae en x ≈ 398. Así que EJE = 398 es el eje de la
 * persona: se lleva al centro del lienzo, se dibuja al 80 % y el cuerpo se rehace simétrico (su mitad izquierda, hasta el
 * eje y 3 px más; con máscara y no con recorte, que el recorte deja asomar la piel de debajo de la ropa en la unión, y la misma mitad en espejo a la derecha). La cabeza, la cara, la barba y las gafas no se tocan. Sin «Girar». */
const EJE = 398, ALTO = 372, ESCALA = 0.8;
function montar(svg, largo) {
  const i = svg.indexOf('<g fill-rule="evenodd" clip-rule="evenodd">'), j = svg.indexOf("</g>", i) + 4, fin = svg.lastIndexOf("</g></svg>");
  if (i < 0 || fin < j) return svg;
  const cuerpo = svg.slice(i, j), resto = svg.slice(j, fin);
  // (4.77.0) Él: «los avatares tienen como una raya en medio… dependiendo del tamaño se ve más o menos». En el iPhone
  // (WebKit) cada mitad enmascarada se recorta a píxeles enteros y en el eje quedaba una rendija por la que se veía el
  // fondo. Ahora la mitad en espejo va DEBAJO y pasa 40 unidades del eje; la mitad buena va encima y tapa ese sobrante.
  // Si encima queda una rendija, por ella se ve el espejo, que en el eje es el mismo dibujo: ya no hay raya.
  // (4.80.0) Él: «sigue saliendo la raya… ya solo en la camiseta». Reproducido con el motor WebKit de Playwright: el
  // cuerpo son tres trazos (piel, camiseta, contorno) y la piel va debajo de toda la camiseta. En el borde de la máscara
  // WebKit deja asomar un poco la piel de la mitad de arriba por debajo de su propia camiseta. Ahora las dos mitades se
  // intercalan trazo a trazo: las dos pieles, luego las dos camisetas, luego los dos contornos. En el corte, debajo de
  // la camiseta de arriba solo queda la camiseta del espejo, del mismo color. Comprobado en WebKit de 28 a 300 px.
  const mascara = (id, ancho) => '<mask id="' + id + '" maskUnits="userSpaceOnUse" x="-1000" y="-1000" width="4000" height="4000"><rect x="-400" y="-400" width="' + ancho + '" height="1700" fill="#fff"/></mask>';
  const abre = cuerpo.slice(0, cuerpo.indexOf(">") + 1), trazos = cuerpo.match(/<path[^>]*\/>/g) || [cuerpo];
  const capas = trazos.map(t => '<g transform="translate(' + (2 * EJE) + ' 0) scale(-1 1)"><g mask="url(#rfoEspejo)">' + abre + t + '</g></g></g>'
    + '<g mask="url(#rfoMitad)">' + abre + t + '</g></g>').join("");
  const fuera = svg.slice(0, i) + '<defs>' + mascara("rfoMitad", EJE + 402) + mascara("rfoEspejo", EJE + 412) + '</defs>'
    + '<g transform="translate(352 352) scale(' + ESCALA + ') translate(' + (-EJE) + ' ' + (-ALTO) + ')">'
    + capas + resto + '</g>' + svg.slice(fin);
  // (4.81.0) Para las fotos de grupo: el torso del dibujo sigue por debajo del marco (llega hasta y ≈ 1036), solo lo
  // corta el viewBox. Con «largo» el SVG mide 704×LARGO y el cuerpo baja entero: los de la fila de atrás, aunque estén
  // más arriba, no enseñan un corte recto donde acaba el dibujo.
  return largo ? fuera.replace('viewBox="0 0 704 704"', 'viewBox="0 0 704 ' + LARGO + '"').replace(/(<mask id="viewboxMask">\s*<rect[^>]*?)height="704"/, '$1height="' + LARGO + '"') : fuera;
}
export const LARGO = 1030;
/* (Food 0.17.3) Él: «los pelos no se cambian de color… mi madre se ha puesto un pelo que es negro y se lo quiere poner rubio…
 * debes de hacer que se puedan cambiar todos los pelos de color». En Open Peeps, el «Pelo» (headContrastColor) solo pinta
 * los peinados que traen su zona de color aparte (short4, bangs…). En estos 32 el pelo es negro macizo y va en el MISMO
 * trazo que los contornos, así que no se puede separar a mano. Se pinta encima una capa con el color del pelo hecha con
 * un filtro: se encoge el negro 8 unidades (desaparecen las líneas finas: contornos, mechones) y se vuelve a agrandar 5,
 * así el color queda dentro de lo grueso (el pelo) con un borde negro de 3 alrededor. Comprobado en WebKit con los 32
 * peinados en negro, rubio y morado. Fuera quedan el sombrero (hatHip) y el hiyab (no son pelo) y los que no tienen pelo
 * que pintar (noHair, turban, bear). Si el color es el más oscuro (2c1b18), no hace falta capa. */
const PELO_NEGRO = new Set(["short1", "short2", "short3", "short5", "medium1", "medium2", "medium3", "mediumStraight", "mediumBangs", "mediumBangs3", "long", "longBangs",
  "longCurly", "longAfro", "afro", "bangs2", "bun", "bun2", "buns", "bantuKnots", "cornrows2", "dreads1", "dreads2", "flatTop", "flatTopLong", "pomp", "shaved1", "shaved2", "shaved3",
  "twists", "twists2", "hatBeanie"]);
function pintarPelo(svg, head, color) {
  if (!PELO_NEGRO.has(head) || !/^[0-9a-f]{6}$/i.test(color || "") || color === "2c1b18") return svg;
  const ini = svg.indexOf('<g transform="matrix(.99789 0 0 1 156 62)">'), fin = svg.indexOf('<g transform="translate(315 248)">');
  if (ini < 0 || fin < ini) return svg;
  const cab = svg.slice(ini, fin);
  // lo negro de la cabeza: con fill="#000" o sin fill (van dentro de un <g fill="#000">; ojo, el <svg> lleva fill="none")
  const negros = (cab.match(/<path[^>]*\/>/g) || []).filter(x => /fill="#000"/.test(x) || !/ fill="/.test(x)).join("");
  if (!negros) return svg;
  const capa = '<defs><filter id="rfoPelo" filterUnits="userSpaceOnUse" x="-600" y="-600" width="1900" height="1900" color-interpolation-filters="sRGB">'
    + '<feMorphology in="SourceAlpha" operator="erode" radius="8" result="e"/><feMorphology in="e" operator="dilate" radius="5" result="d"/>'
    + '<feFlood flood-color="#' + color + '"/><feComposite in2="d" operator="in"/></filter></defs><g filter="url(#rfoPelo)" fill="#000">' + negros + '</g>';
  const ult = cab.lastIndexOf("</g>");
  return svg.slice(0, ini) + cab.slice(0, ult) + capa + cab.slice(ult) + svg.slice(fin);
}
// (los dibujos ya hechos se guardan: el editor pinta decenas de miniaturas en cada toque)
const CACHE = new Map();
export function svgAvatar(a, semilla, largo = false) {
  const v = { ...deSemilla(semilla), ...(a || {}) };
  const o = { seed: "x", head: [v.head], face: [v.face], skinColor: [v.skinColor], headContrastColor: [v.headContrastColor], clothingColor: [v.clothingColor], backgroundColor: [v.backgroundColor],
    maskProbability: 0, facialHairProbability: v.facialHair ? 100 : 0, accessoriesProbability: v.accessories ? 100 : 0 };
  if (v.facialHair) o.facialHair = [v.facialHair];
  if (v.accessories) o.accessories = [v.accessories];
  const k = JSON.stringify(o) + (largo ? "L" : "");
  let r = CACHE.get(k);
  if (!r) { r = "data:image/svg+xml;utf8," + encodeURIComponent(montar(pintarPelo(createAvatar(openPeeps, o).toString(), v.head, v.headContrastColor), largo)); if (CACHE.size > 600) CACHE.clear(); CACHE.set(k, r); }
  return r;
}

/** El avatar redondo de una persona (u = { id, avatar }). */
export function Avatar({ u, tam = 36, borde, style, onClick }) {
  const src = useMemo(() => svgAvatar(u && u.avatar, u && u.id), [u && u.id, JSON.stringify(u && u.avatar || null)]);
  return <img src={src} alt="" onClick={onClick} style={{ width: tam, height: tam, borderRadius: "50%", flex: "none", display: "block", objectFit: "cover", border: borde ? "2px solid " + borde : undefined, cursor: onClick ? "pointer" : undefined, ...style }} />;
}
/** Contorno de la insignia: un círculo con 8 ondas suaves, como la de Instagram (el tic va dentro, centrado). */
const ONDAS = (() => {
  const p = [];
  for (let i = 0; i < 96; i++) {
    const t = i / 96 * 2 * Math.PI, r = 10.3 + 0.95 * Math.cos(8 * t);
    p.push((12 + r * Math.sin(t)).toFixed(2) + " " + (12 - r * Math.cos(t)).toFixed(2));
  }
  return "M" + p.join("L") + "Z";
})();
export function Verificado({ tam = 15 }) {
  return <svg width={tam} height={tam} viewBox="0 0 24 24" style={{ flex: "none" }} aria-label="Verificado"><path fill="#0095F6" d={ONDAS} /><path d="M7.5 12.3l3.1 3.1 5.9-6.3" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}
/** El nombre con «…» si no cabe y la insignia de verificado. */
export function Nombre({ u, peso = 800, tam = 14, conUsuario }) {
  if (!u) return <span style={{ color: "var(--text-3)" }}>Alguien</span>;
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, minWidth: 0, maxWidth: "100%" }}>
    <span style={{ fontWeight: peso, fontSize: tam, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.nombre || (u.usuario ? "@" + u.usuario : "Alguien")}</span>
    {u.verificado && <Verificado tam={tam + 1} />}
    {conUsuario && u.usuario && <span style={{ fontWeight: 500, fontSize: tam - 1.5, color: "var(--text-3)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>@{u.usuario}</span>}
  </span>;
}

/** El editor: el avatar grande arriba, la parte que se cambia y una tira de opciones dibujadas. */
export function EditorAvatar({ valor, onCambio, semilla }) {
  const v = useMemo(() => ({ ...deSemilla(semilla), ...(valor || {}) }), [valor, semilla]);
  // (8-12) Él: «crea un montón de avatares y que se puedan personalizar». Se abre en la Galería: se elige uno hecho y luego
  // se retoca parte por parte en las demás pestañas.
  const [parte, setParte] = useState("galeria");
  const [galeria, setGaleria] = useState(() => lote(24));
  const poner = (k, x) => onCambio({ ...v, [k]: x });
  const lista = OPCIONES[parte] || [];
  const igual = (a) => ["head", "face", "facialHair", "accessories", "skinColor", "headContrastColor", "clothingColor", "backgroundColor"].every(k => (a[k] || "") === (v[k] || ""));
  return <div style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14 }}>
      <img src={svgAvatar(v, semilla)} alt="" style={{ width: 132, height: 132, borderRadius: "50%", boxShadow: "0 6px 24px rgba(0,0,0,.35)" }} />
      <Boton peque icono="dado" onClick={() => onCambio(avatarAlAzar())}>Al azar</Boton>
    </div>
    <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2, scrollbarWidth: "none" }}>
      {Object.keys(NOMBRES).map(k => <button key={k} type="button" onClick={() => setParte(k)} style={{ flex: "none", minHeight: 34, padding: "6px 12px", borderRadius: 999, fontSize: 13, fontWeight: 700,
        background: parte === k ? ROJO : "var(--card)", color: parte === k ? "#fff" : "var(--text-2)", border: "1px solid " + (parte === k ? ROJO : "var(--border)") }}>{NOMBRES[k]}</button>)}
    </div>
    {parte === "galeria" ? <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Elige uno que se te parezca y retócalo en las otras pestañas.</span>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))", gridAutoRows: "max-content", alignContent: "start", gap: 8, maxHeight: 300, overflowY: "auto", padding: 2 }}>
          {galeria.map((a, k) => <button key={k} type="button" onClick={() => onCambio(a)} aria-label={"Avatar " + (k + 1)}
            style={{ display: "block", width: "100%", borderRadius: "50%", padding: 0, overflow: "hidden", lineHeight: 0, border: "3px solid " + (igual(a) ? ROJO : "transparent"), background: "transparent" }}>
            <Miniatura v={a} semilla={semilla} redondo /></button>)}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Boton peque icono="dado" onClick={() => setGaleria(lote(24))}>Otros</Boton>
          {galeria.length < 120 && <Boton peque icono="mas" onClick={() => setGaleria(g => [...g, ...lote(24)])}>Más avatares</Boton>}
        </div>
      </div>
    : COLORES.includes(parte)
      ? <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          {lista.map(c => <button key={c} type="button" onClick={() => poner(parte, c)} aria-label={c} style={{ width: 40, height: 40, borderRadius: "50%", background: "#" + c, border: v[parte] === c ? "3px solid #fff" : "2px solid rgba(255,255,255,.15)", boxShadow: v[parte] === c ? "0 0 0 2px " + ROJO : undefined }} />)}
        </div>
      : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(64px, 1fr))", gridAutoRows: "max-content", alignContent: "start", gap: 8, maxHeight: 236, overflowY: "auto", padding: 2 }}>
          {lista.map(x => <button key={x || "nada"} type="button" onClick={() => poner(parte, x)} style={{ aspectRatio: "1", borderRadius: 14, padding: 2, background: "var(--card)", border: "2px solid " + ((v[parte] || "") === x ? ROJO : "var(--border)"), display: "flex", alignItems: "center", justifyContent: "center" }}>
            {x === "" ? <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)" }}>Nada</span> : <Miniatura v={{ ...v, [parte]: x, backgroundColor: "27272a" }} semilla={semilla} />}
          </button>)}
        </div>}
  </div>;
}
function Miniatura({ v, semilla, redondo }) {
  const src = useMemo(() => svgAvatar(v, semilla), [JSON.stringify(v)]);
  return <img src={src} alt="" style={{ width: "100%", height: redondo ? "auto" : "100%", aspectRatio: redondo ? "1" : undefined, borderRadius: redondo ? "50%" : 11, display: "block" }} />;
}
