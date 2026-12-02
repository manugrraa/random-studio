/* RandomFit (2-12): el maniquí con los músculos marcados, POR CABEZAS. Él: «maniquíes realistas con los músculos bien
 * divididos, no orientativos… divídelo por sus cabezas, porque la espalda no solo tiene 2 cabezas».
 * Delante y detrás. Rojo fuerte = lo que más trabaja el ejercicio; rojo suave = lo que ayuda; gris = no trabaja (el cardio,
 * todo gris). Las formas son de la mitad izquierda del dibujo y se reflejan (el cuerpo es simétrico).
 * Cada ejercicio dice sus cabezas en ejercicios.js (z: { p, s }); si no, salen de sus músculos (CABEZAS_DE). */
import React from "react";

const BASE = "#2a2a30", INACTIVO = "#45454e", BORDE = "#111115", ROJO_F = "#EF4444", ROJO_S = "#8a3434";

/** Cada cabeza: su nombre y el grupo grande al que pertenece (el de las series por semana). */
export const CABEZAS = {
  esterno: ["Esternocleidomastoideo", "cuello"], trap_sup: ["Trapecio superior", "trapecio"], trap_med: ["Trapecio medio", "espalda_media"],
  trap_inf: ["Trapecio inferior", "espalda_media"], romboides: ["Romboides", "espalda_media"], dorsal: ["Dorsal ancho", "dorsal"],
  redondo: ["Redondo mayor", "dorsal"], infra: ["Infraespinoso", "hombro_post"], erectores: ["Erectores (lumbar)", "lumbar"],
  delt_ant: ["Deltoides anterior", "hombro_ant"], delt_lat: ["Deltoides lateral", "hombro_lat"], delt_post: ["Deltoides posterior", "hombro_post"],
  pec_sup: ["Pectoral superior (clavicular)", "pecho"], pec_med: ["Pectoral medio e inferior", "pecho"], serrato: ["Serrato anterior", "pecho"],
  bic_larga: ["Bíceps, cabeza larga", "biceps"], bic_corta: ["Bíceps, cabeza corta", "biceps"], braquial: ["Braquial", "biceps"],
  tri_larga: ["Tríceps, cabeza larga", "triceps"], tri_lat: ["Tríceps, cabeza lateral", "triceps"], tri_med: ["Tríceps, cabeza medial", "triceps"],
  braquiorradial: ["Braquiorradial", "antebrazo"], flexores: ["Flexores del antebrazo", "antebrazo"], extensores: ["Extensores del antebrazo", "antebrazo"],
  abs: ["Recto abdominal", "abdomen"], oblicuo: ["Oblicuos", "abdomen"],
  glut_may: ["Glúteo mayor", "gluteo"], glut_med: ["Glúteo medio", "abductores"], tensor: ["Tensor de la fascia lata", "abductores"],
  recto_fem: ["Cuádriceps, recto femoral", "cuadriceps"], vasto_lat: ["Cuádriceps, vasto lateral", "cuadriceps"], vasto_med: ["Cuádriceps, vasto medial", "cuadriceps"],
  aductores: ["Aductores", "aductores"], bic_fem: ["Isquios, bíceps femoral", "isquios"], semitend: ["Isquios, semitendinoso", "isquios"],
  gem_med: ["Gemelo interno", "gemelos"], gem_lat: ["Gemelo externo", "gemelos"], soleo: ["Sóleo", "gemelos"], tibial: ["Tibial anterior", "tibial"],
};
/** Si un ejercicio no dice sus cabezas, salen de sus músculos. */
export const CABEZAS_DE = {
  pecho: ["pec_sup", "pec_med"], dorsal: ["dorsal", "redondo"], espalda_media: ["trap_med", "romboides", "trap_inf"], trapecio: ["trap_sup", "trap_med"],
  lumbar: ["erectores"], hombro_ant: ["delt_ant"], hombro_lat: ["delt_lat"], hombro_post: ["delt_post", "infra"],
  biceps: ["bic_larga", "bic_corta", "braquial"], triceps: ["tri_larga", "tri_lat", "tri_med"], antebrazo: ["braquiorradial", "flexores", "extensores"],
  cuadriceps: ["recto_fem", "vasto_lat", "vasto_med"], isquios: ["bic_fem", "semitend"], gluteo: ["glut_may"], abductores: ["glut_med", "tensor"],
  aductores: ["aductores"], gemelos: ["gem_med", "gem_lat", "soleo"], abdomen: ["abs", "oblicuo"],
};

// ------------------------------------------------------------------ el dibujo (mitad izquierda; el centro es x = 100)
const SILUETA = "M100 48 L93 48 Q92 56 90 58 Q78 60 68 63 Q56 66 53 78 Q50 92 51 104 Q48 120 48 134 Q46 148 46 158 Q44 174 44 188 Q43 198 47 204 Q53 206 55 198 Q56 184 59 168 Q61 152 63 140 Q65 124 67 108 L70 120 Q72 140 74 156 Q72 170 72 182 Q68 200 70 226 Q71 252 76 278 Q74 292 76 304 Q76 326 79 346 Q80 356 79 362 Q74 368 78 372 L93 372 Q94 362 92 352 Q94 330 94 306 Q95 294 95 284 Q98 256 98 228 Q99 214 100 206 Z";

const DELANTE = [
  ["esterno", "M91 44 Q93 54 98 64 L100 63 Q97 52 94 43 Z"],
  ["trap_sup", "M90 52 Q80 58 70 63 Q80 64 90 61 Q94 58 95 56 Z"],
  ["delt_lat", "M68 63 Q57 65 54 76 Q52 90 55 104 Q59 96 60 84 Q61 72 70 64 Z"],
  ["delt_ant", "M71 64 Q62 70 61 84 Q60 96 56 104 Q66 98 71 88 Q75 78 76 68 Z"],
  ["pec_sup", "M99 64 Q88 64 80 66 Q74 70 72 80 L99 82 Z"],
  ["pec_med", "M99 82 L72 82 Q70 94 74 104 Q84 112 99 110 Z"],
  ["serrato", "M73 106 Q70 112 72 118 L76 116 Q73 122 75 127 L79 124 Q77 130 80 134 L82 112 Z"],
  ["oblicuo", "M84 112 Q78 128 80 148 Q80 166 86 182 L89 180 Q88 160 89 140 Q89 124 88 112 Z"],
  ["abs", "M99 113 L90 113 Q89 118 90 124 L99 124 Z"],
  ["abs", "M99 126 L90 126 Q89 132 90 138 L99 138 Z"],
  ["abs", "M99 140 L90 140 Q89 146 90 152 L99 152 Z"],
  ["abs", "M99 154 L90 154 Q89 170 92 186 Q96 192 99 194 Z"],
  ["bic_larga", "M57 100 Q51 116 52 132 Q54 142 60 145 Q60 124 61.5 102 Z"],
  ["bic_corta", "M62.5 102 Q61.5 124 61 145 Q67 142 68 130 Q69 112 66.5 102 Z"],
  ["braquial", "M54 134 Q52 142 55 150 L59 146 Q57 140 57 136 Z"],
  ["braquiorradial", "M53 150 Q48 164 47 180 L51 182 Q55 166 58 152 Z"],
  ["flexores", "M58 152 Q55 168 52 184 L57 186 Q62 170 64 150 Q61 148 58 152 Z"],
  ["tensor", "M76 182 Q72 192 72 204 L77 206 Q79 194 82 184 Z"],
  ["vasto_lat", "M78 206 Q71 230 73 256 Q75 272 80 282 Q81 262 83 240 Q85 220 85 204 Z"],
  ["recto_fem", "M86 200 Q83 222 83 246 Q84 264 88 278 Q92 262 92 240 Q93 218 92 200 Z"],
  ["vasto_med", "M93 248 Q97 260 96 278 Q91 284 88 280 Q92 266 93 248 Z"],
  ["aductores", "M99 206 L94 204 Q93 226 93 246 Q97 236 99 226 Z"],
  ["tibial", "M79 298 Q75 322 79 348 L85 348 Q87 322 85 298 Z"],
  ["gem_med", "M87 296 Q96 314 92 342 L86 340 Q87 316 87 296 Z"],
];
const DETRAS = [
  ["trap_sup", "M100 46 L93 48 Q90 58 82 60 Q76 62 70 63 L86 66 L100 66 Z"],
  ["trap_med", "M100 66 L86 66 L74 68 Q80 76 88 80 L100 84 Z"],
  ["trap_inf", "M100 84 L93 82 Q94 100 100 118 Z"],
  ["romboides", "M93 82 L88 79 Q85 90 86 100 L96 108 Q94 96 93 82 Z"],
  ["delt_post", "M70 63 Q58 65 55 78 Q53 92 57 104 Q63 94 68 84 Q72 74 74 67 Z"],
  ["infra", "M75 69 Q69 78 70 92 L84 96 Q86 86 86 78 Q81 74 75 69 Z"],
  ["dorsal", "M84 97 L70 94 L68 105 Q66 120 70 136 Q76 150 88 160 L94 152 Q90 128 90 110 L86 98 Z"],
  ["redondo", "M70 92 Q64 96 66 104 Q73 104 80 97 L84 96 Z"],
  ["erectores", "M100 118 L95 112 Q91 136 91 160 Q93 172 100 176 Z"],
  ["tri_lat", "M56 102 Q50 118 52 134 L58 139 Q58 120 60.5 102 Z"],
  ["tri_larga", "M61.5 102 Q60 120 59 139 L66.5 138 Q69 120 66.5 102 Z"],
  ["tri_med", "M57 139 Q57 146 60 149 L66 145 L66 139 Z"],
  ["extensores", "M53 150 Q48 166 48 182 L53 184 Q58 168 59 150 Z"],
  ["flexores", "M60 150 Q60 168 56 184 L60 186 Q65 170 65 150 Z"],
  ["glut_med", "M76 172 Q72 182 74 192 L88 186 L90 172 Q82 168 76 172 Z"],
  ["glut_may", "M100 180 L90 184 L74 194 Q72 212 86 220 Q96 222 100 214 Z"],
  ["bic_fem", "M78 224 Q72 250 76 280 L84 282 Q84 254 87 226 Z"],
  ["semitend", "M89 224 Q88 254 87 282 L93 280 Q98 254 97 226 Z"],
  ["aductores", "M100 220 L97 224 L97 246 Z"],
  ["gem_lat", "M78 296 Q72 314 76 338 L85 336 Q85 316 85 298 Z"],
  ["gem_med", "M87 296 Q97 314 93 340 L85 336 Q87 316 87 296 Z"],
  ["soleo", "M78 340 Q79 352 83 358 L90 358 Q93 348 92 342 L85 338 Z"],
];

function Cuerpo({ formas, color, etiqueta }) {
  const mitad = (espejo) => <g transform={espejo ? "translate(200,0) scale(-1,1)" : undefined}>
    <path d={SILUETA} fill={BASE} stroke={BORDE} strokeWidth="1" />
    {formas.map(([m, d], i) => <path key={i} d={d} fill={color(m)} stroke={BORDE} strokeWidth="1.1" strokeLinejoin="round" />)}
  </g>;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, flex: 1, minWidth: 0 }}>
      <svg viewBox="38 6 124 372" style={{ width: "100%", maxWidth: 160, height: "auto", display: "block" }}>
        <ellipse cx="100" cy="27" rx="15" ry="19" fill={BASE} stroke={BORDE} strokeWidth="1" />
        {mitad(false)}{mitad(true)}
      </svg>
      <span style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".05em" }}>{etiqueta}</span>
    </div>);
}

/** Las cabezas que trabaja un ejercicio: { p: principales, s: secundarias }. */
export function cabezasDe(e) {
  if (!e || e.m === "cardio") return { p: [], s: [] };
  if (e.z) return { p: e.z.p || [], s: (e.z.s || []).filter(x => !(e.z.p || []).includes(x)) };
  const p = CABEZAS_DE[e.m] || [];
  const s = [...new Set((e.s || []).flatMap(m => CABEZAS_DE[m] || []))].filter(x => !p.includes(x));
  return { p, s };
}

/** El maniquí de un ejercicio. */
export function Maniqui({ ej, leyenda = true }) {
  const { p, s } = cabezasDe(ej);
  const color = (m) => p.includes(m) ? ROJO_F : s.includes(m) ? ROJO_S : INACTIVO;
  const nada = !p.length;
  const nombres = (l) => l.map(x => (CABEZAS[x] || [x])[0]).join(", ");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 8, justifyContent: "center", filter: nada ? "grayscale(1)" : "none" }}>
        <Cuerpo formas={DELANTE} color={color} etiqueta="Delante" />
        <Cuerpo formas={DETRAS} color={color} etiqueta="Detrás" />
      </div>
      {leyenda && (nada ? <div style={{ fontSize: 12.5, color: "var(--text-3)", textAlign: "center" }}>Cardio: trabaja el corazón, no un músculo en concreto.</div>
        : <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.4 }}>
          <span style={{ display: "flex", gap: 8 }}><i style={{ width: 11, height: 11, borderRadius: 3, background: ROJO_F, display: "inline-block", flex: "none", marginTop: 3 }} /><span><b style={{ color: "var(--text)" }}>Trabaja: </b>{nombres(p)}</span></span>
          {s.length > 0 && <span style={{ display: "flex", gap: 8 }}><i style={{ width: 11, height: 11, borderRadius: 3, background: ROJO_S, display: "inline-block", flex: "none", marginTop: 3 }} /><span><b style={{ color: "var(--text)" }}>Ayudan: </b>{nombres(s)}</span></span>}
        </div>)}
    </div>);
}
