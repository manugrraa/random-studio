/* RandomFit (2-12): el maniquí con los músculos marcados. Él: «un maniquí con todos los músculos marcados de rojo: los que
 * más saca ese ejercicio, más rojo, y menos rojo los que trabaja menos; los que no hace, en blanco y negro como el maniquí».
 * Delante y detrás. Rojo fuerte = músculo principal; rojo suave = secundarios; gris = no trabaja (el cardio, todo gris).
 * Las formas son de la mitad izquierda y se reflejan para la derecha (el cuerpo es simétrico). */
import React from "react";
import { MUSCULOS } from "./ejercicios";

const BASE = "#26262b", INACTIVO = "#3d3d45", BORDE = "#0d0d10", ROJO_F = "#EF4444", ROJO_S = "rgba(239,68,68,.42)";

// [músculo, forma SVG] de la mitad izquierda (vista de frente: el lado izquierdo del dibujo)
const DELANTE = [
  ["trapecio", <path d="M92 60 L80 70 Q86 74 94 72 Z" />],
  ["hombro_ant", <ellipse cx="66" cy="84" rx="9" ry="12" />],
  ["hombro_lat", <ellipse cx="57" cy="86" rx="7" ry="12" />],
  ["pecho", <path d="M99 76 L82 76 Q71 80 72 96 Q75 111 89 112 L99 110 Z" />],
  ["biceps", <ellipse cx="55" cy="119" rx="8.5" ry="19" />],
  ["antebrazo", <ellipse cx="49" cy="163" rx="7.5" ry="22" />],
  ["abdomen", <path d="M99 114 L88 114 Q86 140 88 176 L99 178 Z" />],
  ["abdomen", <path d="M86 116 L76 119 Q73 150 80 178 L86 177 Q84 146 86 116 Z" />],
  ["abductores", <ellipse cx="73" cy="196" rx="7" ry="14" />],
  ["cuadriceps", <path d="M92 198 Q76 196 72 214 Q70 250 78 284 L92 286 Q97 250 94 214 Z" />],
  ["aductores", <path d="M99 200 L94 204 Q96 236 94 262 L99 258 Z" />],
  ["gemelos", <ellipse cx="81" cy="326" rx="8" ry="28" />],
];
const DETRAS = [
  ["trapecio", <path d="M99 56 L78 70 Q88 76 99 98 Z" />],
  ["espalda_media", <path d="M99 100 L89 92 L86 100 L90 136 L99 138 Z" />],
  ["hombro_post", <ellipse cx="64" cy="85" rx="11" ry="12" />],
  ["dorsal", <path d="M86 92 Q70 100 70 124 Q74 146 88 152 L90 136 L88 96 Z" />],
  ["lumbar", <path d="M99 140 L90 140 Q88 158 90 174 L99 174 Z" />],
  ["triceps", <ellipse cx="55" cy="119" rx="8.5" ry="19" />],
  ["antebrazo", <ellipse cx="49" cy="163" rx="7.5" ry="22" />],
  ["abductores", <ellipse cx="74" cy="184" rx="7" ry="10" />],
  ["gluteo", <ellipse cx="88" cy="200" rx="13" ry="16" />],
  ["isquios", <path d="M94 218 Q78 216 76 236 Q74 262 80 286 L94 286 Q98 252 96 220 Z" />],
  ["gemelos", <ellipse cx="83" cy="322" rx="11" ry="28" />],
];
// lo que no es músculo (cabeza, cuello, manos, rodillas, pies, pelvis), siempre del color del maniquí
const NEUTRO_IZQ = [<ellipse key="m" cx="45" cy="193" rx="6.5" ry="8" />, <ellipse key="r" cx="84" cy="292" rx="8" ry="7" />, <path key="p" d="M88 356 L74 356 Q70 366 78 370 L90 368 Z" />];

// la silueta del maniquí (mitad izquierda): los músculos van encima, así no quedan piezas sueltas
const SILUETA = "M100 50 L92 50 L91 62 Q80 64 70 68 Q54 72 50 84 Q46 100 46 116 Q42 138 40 156 Q37 176 37 190 Q36 200 42 203 Q50 204 52 196 Q54 180 58 160 Q62 140 64 126 L68 112 Q71 130 74 150 Q72 170 66 190 Q64 214 68 244 Q70 268 72 290 Q68 310 70 332 Q72 350 74 358 Q66 364 70 370 L92 370 Q92 350 91 332 Q94 310 92 292 Q96 268 96 244 Q97 222 100 208 Z";
function Mitad({ formas, color }) {
  return <>{formas.map(([m, f], i) => React.cloneElement(f, { key: i, fill: color(m), stroke: BORDE, strokeWidth: 1.2 }))}{NEUTRO_IZQ.map(n => React.cloneElement(n, { fill: BASE, stroke: BORDE, strokeWidth: 1.2 }))}</>;
}
function Cuerpo({ formas, color, etiqueta }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, flex: 1, minWidth: 0 }}>
      <svg viewBox="30 10 140 368" style={{ width: "100%", maxWidth: 150, height: "auto", display: "block" }}>
        <circle cx="100" cy="34" r="19" fill={BASE} stroke={BORDE} strokeWidth="1.2" />
        <rect x="92" y="50" width="16" height="14" rx="4" fill={BASE} />
        <path d="M86 176 L114 176 L112 200 L100 206 L88 200 Z" fill={BASE} stroke={BORDE} strokeWidth="1.2" />
        <path d={SILUETA} fill={BASE} /><path d={SILUETA} fill={BASE} transform="translate(200,0) scale(-1,1)" />
        <g><Mitad formas={formas} color={color} /></g>
        <g transform="translate(200,0) scale(-1,1)"><Mitad formas={formas} color={color} /></g>
      </svg>
      <span style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".05em" }}>{etiqueta}</span>
    </div>);
}

/** El maniquí de un ejercicio: principal en rojo fuerte, secundarios en rojo suave, el resto en gris. */
export function Maniqui({ principal, secundarios = [], leyenda = true }) {
  const color = (m) => m === principal ? ROJO_F : secundarios.includes(m) ? ROJO_S : INACTIVO;
  const nada = !principal || principal === "cardio";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", gap: 10, justifyContent: "center", filter: nada ? "grayscale(1)" : "none" }}>
        <Cuerpo formas={DELANTE} color={color} etiqueta="Delante" />
        <Cuerpo formas={DETRAS} color={color} etiqueta="Detrás" />
      </div>
      {leyenda && (nada ? <div style={{ fontSize: 12.5, color: "var(--text-3)", textAlign: "center" }}>Cardio: trabaja el corazón, no un músculo en concreto.</div>
        : <div style={{ display: "flex", gap: 14, justifyContent: "center", flexWrap: "wrap", fontSize: 12.5, color: "var(--text-2)" }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6 }}><i style={{ width: 11, height: 11, borderRadius: 3, background: ROJO_F, display: "inline-block" }} />{MUSCULOS[principal]}</span>
          {secundarios.filter(m => MUSCULOS[m] && m !== principal).length > 0 && <span style={{ display: "flex", alignItems: "center", gap: 6 }}><i style={{ width: 11, height: 11, borderRadius: 3, background: ROJO_S, display: "inline-block" }} />{secundarios.filter(m => MUSCULOS[m] && m !== principal).map(m => MUSCULOS[m]).join(", ")}</span>}
        </div>)}
    </div>);
}
