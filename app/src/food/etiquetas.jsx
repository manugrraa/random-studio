/* (4.80.0) Etiquetas. Él: «que al tocar una etiqueta se abran todas las publicaciones con esa etiqueta… muy top… que se
 * puedan crear hashtags también». Desde cualquier sitio (tarjeta del feed, ficha, texto con #hashtags) se llama a
 * `abrirEtiqueta(t)`, que avisa a FoodApp con un evento; FoodApp abre `PaginaEtiqueta` encima de lo que haya.
 * La página: «#etiqueta», cuántas publicaciones, Top / Recientes y la rejilla. Al tocar una, se abre su ficha encima. */
import React from "react";
import { api } from "./api";
import { HASHTAG, limpiaEtiqueta } from "./criterios";
import { BolaNota, Foto, Seg, Vacio, Ventana } from "./ui";
const { useEffect, useMemo, useState } = React;

export const AZUL_TAG = "#8AB4F8";
export const abrirEtiqueta = (t) => { const x = limpiaEtiqueta(t); if (x) window.dispatchEvent(new CustomEvent("rfo-etiqueta", { detail: x })); };

/** Una etiqueta pulsable («#pizza»). */
export function Tag({ t, tam = 13.5 }) {
  return <span role="link" tabIndex={0} onClick={(e) => { e.stopPropagation(); abrirEtiqueta(t); }} onKeyDown={(e) => { if (e.key === "Enter") abrirEtiqueta(t); }}
    style={{ color: AZUL_TAG, fontWeight: 700, fontSize: tam, cursor: "pointer", overflowWrap: "anywhere" }}>#{t}</span>;
}
/** Las etiquetas de una publicación, en una línea («#pizza #casera»). */
export function LineaEtiquetas({ tags, tam = 13.5, style }) {
  if (!tags || !tags.length) return null;
  return <div style={{ display: "flex", flexWrap: "wrap", columnGap: 8, rowGap: 2, ...style }}>{tags.map(t => <Tag key={t} t={t} tam={tam} />)}</div>;
}
/** Un texto con sus #hashtags pulsables (el resto, tal cual). */
export function TextoConTags({ texto }) {
  const s = String(texto || ""), partes = [];
  let i = 0;
  for (const m of s.matchAll(HASHTAG)) {
    if (m.index > i) partes.push(s.slice(i, m.index));
    partes.push(<Tag key={m.index} t={m[1]} tam="inherit" />);
    i = m.index + m[0].length;
  }
  if (i < s.length) partes.push(s.slice(i));
  return <>{partes}</>;
}

const puntos = (c) => (c.likes || 0) + 2 * (c.comentarios || 0) + (c.a_ciegas || c.nota_media == null ? 0 : c.nota_media);

export function PaginaEtiqueta({ t, abrir, onCerrar }) {
  const [r, setR] = useState(null), [error, setError] = useState(""), [orden, setOrden] = useState("top");
  useEffect(() => { setR(null); setError(""); api("etiqueta", { t }).then(setR).catch(e => setError(e.message)); }, [t]);
  const lista = useMemo(() => !r ? [] : orden === "top" ? [...r.comidas].sort((a, b) => puntos(b) - puntos(a)) : r.comidas, [r, orden]);
  const n = r ? r.comidas.length : 0;
  return <Ventana titulo={"#" + t} onCerrar={onCerrar} ancho={620} arrastrable>
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <span style={{ width: 64, height: 64, borderRadius: "50%", flex: "none", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--card)", border: "1px solid var(--border)", fontSize: 30, fontWeight: 900, color: AZUL_TAG }}>#</span>
      <div style={{ minWidth: 0 }}><b style={{ display: "block", fontSize: 19, fontWeight: 900, overflowWrap: "anywhere" }}>#{t}</b>
        <span style={{ fontSize: 13, color: "var(--text-3)" }}>{!r ? (error || "Cargando…") : n === 1 ? "1 publicación" : n + " publicaciones"}</span></div>
    </div>
    {r && n > 1 && <Seg opciones={[{ id: "top", nombre: "Top" }, { id: "recientes", nombre: "Recientes" }]} valor={orden} onCambio={setOrden} />}
    {r && !n && <Vacio icono="buscar" texto={"Aún no hay nada con #" + t + " que puedas ver. Ponla al subir tu próximo plato."} />}
    {n > 0 && <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4 }}>
      {lista.map(c => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", padding: 0 }}>
        <Foto foto={c.fotos[0]} peque style={{ width: "100%", height: "100%" }} alt={c.plato} />
        {(c.a_ciegas || c.nota_media != null) && <span style={{ position: "absolute", top: 4, right: 4 }}><BolaNota nota={c.nota_media} tam={30} oculta={c.a_ciegas} /></span>}
        <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "14px 6px 5px", background: "linear-gradient(transparent, rgba(0,0,0,.8))", color: "#fff", fontSize: 11, fontWeight: 800, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</span>
      </button>)}
    </div>}
  </Ventana>;
}
