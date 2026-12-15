// (4.116.0) La demostración animada de cada ejercicio: los vídeos 3D de RandomFit\Animaciones, una repetición por
// vista que se repite sola. Están en el repo (fit-videos/, los deja scripts/exportar_app.py) y se sirven desde Pages,
// así valen igual en el móvil y en el escritorio. Solo se enseña lo que está en fit-videos/indice.json: si un ejercicio
// aún no tiene vídeo, no sale nada (y debajo sigue el maniquí de los músculos).
import React, { useEffect, useState } from "react";
import { Seg } from "./ui";

const BASE = "https://manugrraa.github.io/random-studio/fit-videos/";
let indice = null, pidiendo = null;
function cargarIndice() {
  if (indice) return Promise.resolve(indice);
  if (!pidiendo) pidiendo = fetch(BASE + "indice.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : { videos: {} })
    .then(j => (indice = j.videos || {})).catch(() => { pidiendo = null; return {}; });
  return pidiendo;
}

const VISTAS = { lado: "De lado", frente: "De frente", tres_cuartos: "Tres cuartos", detras: "Detrás" };
const AGARRES = {
  prono: "Prono", supino: "Supino", neutro: "Neutro", v: "Mango en V", paralelo: "Paralelo", barra: "Barra",
  cuerda: "Cuerda", medio: "Medio", estrecho: "Estrecho", una: "Una mano", alterno: "Alterno", simultaneo: "A la vez",
  erguido: "Erguido", inclinado: "Inclinado", normal: "Normal", altos: "Pies altos", delante: "Por delante",
  detras: "Por detrás", alterna: "Alterna", en_el_sitio: "En el sitio", dos: "Dos piernas",
};
const AGARRES_EJ = { "elevacion_talones:una": "Una pierna" };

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

export function DemoEjercicio({ id, sexo = "hombre" }) {
  const [ind, setInd] = useState(indice);
  const [ag, setAg] = useState(null), [vista, setVista] = useState(null);
  useEffect(() => { let vivo = true; cargarIndice().then(j => vivo && setInd(j)); return () => { vivo = false; }; }, []);
  if (!ind) return null;
  // la mujer ve las suyas; mientras no estén, las del hombre
  let vs = variantes(ind, id, sexo);
  if (!vs.length && sexo !== "hombre") vs = variantes(ind, id, "hombre");
  if (!vs.length) return null;
  const v = vs.find(x => x.ag === ag) || vs[0];
  const vi = v.vistas.includes(vista) ? vista : v.vistas[0];
  const src = BASE + v.clave + "_" + vi + ".mp4";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ position: "relative", width: "100%", maxWidth: 360, alignSelf: "center", aspectRatio: "3 / 4", borderRadius: 14, overflow: "hidden", background: "#1d1e22" }}>
        <video key={src} src={src} autoPlay muted loop playsInline preload="auto" disablePictureInPicture
          style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
      </div>
      {vs.length > 1 && <Seg valor={v.ag} onCambio={setAg} envolver
        opciones={vs.map(x => ({ id: x.ag, nombre: AGARRES_EJ[id + ":" + x.ag] || AGARRES[x.ag] || x.ag }))} />}
      {v.vistas.length > 1 && <Seg valor={vi} onCambio={setVista}
        opciones={v.vistas.map(x => ({ id: x, nombre: VISTAS[x] || x }))} />}
    </div>);
}
