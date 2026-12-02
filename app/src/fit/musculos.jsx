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
// (2-12, él: «hazlos visualmente agradables, fluidos, conectados entre sí… no habrá huecos en el cuerpo sin músculos»)
// Cada músculo es una ZONA más grande de lo que se ve, recortada por la silueta (la del brazo o la del cuerpo): así los
// músculos encajan unos con otros sin huecos y las líneas de separación salen limpias. Lo que no es músculo: la cabeza,
// las manos y los pies. Al estar recortadas, las mismas zonas valen para el maniquí de hombre y el de mujer (él: «las
// mujeres también se tienen que sentir representadas»): solo cambia la silueta.
const SIL = {
  hombre: {
    cuerpo: "M100 44 L93 44 Q92 54 89 57 Q79 59 69 62 Q57 65 53 76 Q50 90 54 104 L67 110 Q71 130 74 152 Q73 168 72 180 Q67 198 69 224 Q70 250 75 278 Q73 292 75 304 Q75 326 78 346 Q80 356 79 362 Q73 368 77 373 L93 373 Q94 362 92 352 Q94 330 94 306 Q95 294 95 284 Q98 256 98 228 Q99 214 100 206 Z",
    brazo: "M54 96 Q49 108 49 122 Q46 138 46 152 Q43 172 43 188 Q42 198 46 204 Q52 207 55 199 Q57 183 60 167 Q62 151 64 139 Q66 123 67 110 Z",
  },
  mujer: {
    cuerpo: "M100 46 L94 46 Q93 55 90 58 Q81 60 73 63 Q62 66 59 77 Q57 90 60 104 L69 110 Q72 124 75 140 Q76 152 73 162 Q66 182 66 204 Q66 232 72 262 Q73 278 75 290 Q73 302 75 314 Q76 332 79 348 Q80 357 79 362 Q74 368 78 373 L93 373 Q94 362 92 352 Q94 332 94 312 Q95 298 95 288 Q98 262 98 232 Q99 216 100 208 Z",
    brazo: "M59 96 Q54 108 54 122 Q52 138 51 152 Q49 172 49 188 Q48 198 52 204 Q57 206 60 199 Q61 183 63 167 Q65 151 66 139 Q68 123 69 110 Z",
    pecho: "M98 84 Q86 82 76 88 Q70 96 72 106 Q78 114 90 112 Q97 110 99 104",
  },
};
// [cabeza, zona, "b" = recortada por el brazo]; el orden importa: lo de después tapa lo de antes
const DELANTE = [
  ["esterno", "M86 36 L100 36 L100 70 L92 70 Q89 56 86 36 Z"],
  ["trap_sup", "M92 42 Q76 52 56 58 L54 72 Q72 70 94 66 Z"],
  ["oblicuo", "M56 96 L95 98 L95 208 Q78 198 58 178 Z"],
  ["serrato", "M64 100 L86 104 L86 138 L81 136 L78 129 L74 131 L71 123 L66 125 Z"],
  ["pec_sup", "M100 60 L60 62 Q58 76 64 86 Q82 84 100 88 Z"],
  ["pec_med", "M100 86 Q82 82 62 86 Q58 100 66 110 Q82 118 100 116 Z"],
  ["abs", "M100 114 L88 114 Q87 121 88 129 L100 129 Z"],
  ["abs", "M100 129 L88 129 Q87 136 88 144 L100 144 Z"],
  ["abs", "M100 144 L88 144 Q87 151 88 159 L100 159 Z"],
  ["abs", "M100 159 L88 159 Q87 182 92 198 L100 206 Z"],
  ["tensor", "M54 166 Q72 178 87 202 L84 228 Q68 220 54 216 Z"],
  ["aductores", "M100 190 Q92 194 88 206 Q86 240 90 272 L100 270 Z"],
  ["vasto_lat", "M52 196 Q70 206 80 228 Q82 268 84 306 L56 306 Z"],
  ["recto_fem", "M78 198 Q90 198 95 216 Q98 254 92 300 Q86 304 82 300 Q78 258 76 224 Q75 208 78 198 Z"],
  ["vasto_med", "M100 232 Q95 238 93 254 Q92 278 86 302 Q92 308 100 306 Z"],
  ["tibial", "M54 298 Q72 290 90 296 L90 360 L54 360 Z"],
  ["gem_med", "M86 294 Q96 292 100 297 L100 358 Q92 356 89 340 Q86 316 86 294 Z"],
  ["braquiorradial", "M32 140 Q46 146 58 148 Q56 172 52 194 Q42 196 32 194 Z", "b"],
  ["flexores", "M56 146 Q66 144 78 140 L78 194 L50 194 Z", "b"],
  ["braquial", "M34 124 Q46 132 52 154 L34 154 Z", "b"],
  ["bic_larga", "M36 88 L61.5 88 L61 152 Q50 150 36 140 Z", "b"],
  ["bic_corta", "M60.5 88 L78 88 L78 140 Q70 152 60 152 Z", "b"],
  ["delt_lat", "M68 58 Q46 60 42 84 Q42 102 52 116 Q61 98 63 82 Z"],
  ["delt_ant", "M74 60 Q62 64 60 82 Q58 100 52 116 Q68 108 73 92 Q78 76 78 64 Z"],
];
const DETRAS = [
  ["dorsal", "M54 90 L97 94 L97 178 Q80 180 66 170 Q58 152 56 130 Z"],
  ["erectores", "M100 100 L90 104 Q88 140 90 184 L100 188 Z"],
  ["infra", "M58 68 Q76 64 91 74 L90 102 Q74 104 60 100 Z"],
  ["redondo", "M56 94 Q60 106 70 108 Q78 104 84 100 Q78 94 72 94 Z"],
  ["romboides", "M100 68 L86 72 Q83 90 84 106 L100 114 Z"],
  ["trap_inf", "M100 82 L92 82 Q93 104 100 126 Z"],
  ["trap_med", "M100 60 L56 62 Q60 70 64 74 Q82 82 100 88 Z"],
  ["trap_sup", "M100 36 L91 40 Q89 54 79 58 L54 62 Q78 64 100 66 Z"],
  ["glut_med", "M52 162 Q76 152 98 166 L96 200 Q74 200 52 206 Z"],
  ["bic_fem", "M52 210 Q70 222 88 220 Q86 262 88 306 L54 306 Z"],
  ["semitend", "M100 214 Q90 216 86 224 Q84 262 88 306 L100 306 Z"],
  ["glut_may", "M100 176 Q92 178 88 182 Q72 184 60 192 Q58 216 80 228 Q96 230 100 222 Z"],
  ["soleo", "M54 330 L100 330 L100 360 L54 360 Z"],
  ["gem_lat", "M54 298 Q70 288 86 292 L86 344 Q72 340 60 326 Z"],
  ["gem_med", "M86 292 Q96 290 100 296 L100 344 Q94 352 86 344 Z"],
  ["extensores", "M32 144 Q46 148 58 150 Q56 172 52 194 Q42 196 32 194 Z", "b"],
  ["flexores", "M56 148 Q66 146 78 142 L78 194 L50 194 Z", "b"],
  ["tri_med", "M58 132 Q68 138 78 132 L76 156 Q64 158 56 152 Z", "b"],
  ["tri_lat", "M36 88 L58.5 88 L58 144 Q46 142 36 134 Z", "b"],
  ["tri_larga", "M57.5 88 L78 88 L78 138 Q68 146 58 144 Z", "b"],
  ["delt_post", "M68 58 Q46 60 42 84 Q42 102 52 116 Q66 104 72 86 Q78 70 78 62 Z"],
];

let _n = 0;
function Cuerpo({ formas, color, etiqueta, sexo, delante }) {
  const id = React.useMemo(() => "rfm" + (++_n), []);
  const sil = SIL[sexo] || SIL.hombre;
  const mitad = (espejo) => <g transform={espejo ? "translate(200,0) scale(-1,1)" : undefined}>
    {/* el fondo es del color del músculo (si dos zonas no encajan al milímetro, no se ve hueco); manos y pies, aparte */}
    <path d={sil.cuerpo} fill={INACTIVO} stroke={BORDE} strokeWidth="1.2" />
    <path d={sil.brazo} fill={INACTIVO} stroke={BORDE} strokeWidth="1.2" />
    {formas.map(([m, d, b], i) => <path key={i} d={d} fill={color(m)} stroke={BORDE} strokeWidth="1.1" strokeLinejoin="round" clipPath={"url(#" + id + (b ? "b" : "c") + ")"} />)}
    <path d="M28 194 L82 194 L82 214 L28 214 Z" fill={BASE} stroke={BORDE} strokeWidth="1.1" clipPath={"url(#" + id + "b)"} />
    <path d="M50 358 L102 358 L102 380 L50 380 Z" fill={BASE} stroke={BORDE} strokeWidth="1.1" clipPath={"url(#" + id + "c)"} />
    {sexo === "mujer" && delante && <path d={sil.pecho} fill="none" stroke={BORDE} strokeWidth="1.3" strokeLinecap="round" />}
    <path d={sil.cuerpo} fill="none" stroke={BORDE} strokeWidth="1.4" /><path d={sil.brazo} fill="none" stroke={BORDE} strokeWidth="1.4" />
  </g>;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, flex: 1, minWidth: 0 }}>
      <svg viewBox="36 4 128 374" style={{ width: "100%", maxWidth: 160, height: "auto", display: "block" }}>
        <defs><clipPath id={id + "c"}><path d={sil.cuerpo} /></clipPath><clipPath id={id + "b"}><path d={sil.brazo} /></clipPath></defs>
        <ellipse cx="100" cy="25" rx={sexo === "mujer" ? 14 : 15} ry="19" fill={BASE} stroke={BORDE} strokeWidth="1.2" />
        {sexo === "mujer" && <path d="M86 22 Q86 2 100 4 Q114 2 114 22 Q118 40 112 50 L110 34 Q100 26 90 34 L88 50 Q82 40 86 22 Z" fill="#1e1e23" stroke={BORDE} strokeWidth="1" />}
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
export function Maniqui({ ej, leyenda = true, sexo = "hombre" }) {
  const { p, s } = cabezasDe(ej);
  const color = (m) => p.includes(m) ? ROJO_F : s.includes(m) ? ROJO_S : INACTIVO;
  const nada = !p.length;
  const nombres = (l) => l.map(x => (CABEZAS[x] || [x])[0]).join(", ");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", gap: 8, justifyContent: "center", filter: nada ? "grayscale(1)" : "none" }}>
        <Cuerpo formas={DELANTE} color={color} etiqueta="Delante" sexo={sexo} delante />
        <Cuerpo formas={DETRAS} color={color} etiqueta="Detrás" sexo={sexo} />
      </div>
      {leyenda && (nada ? <div style={{ fontSize: 12.5, color: "var(--text-3)", textAlign: "center" }}>Cardio: trabaja el corazón, no un músculo en concreto.</div>
        : <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.4 }}>
          <span style={{ display: "flex", gap: 8 }}><i style={{ width: 11, height: 11, borderRadius: 3, background: ROJO_F, display: "inline-block", flex: "none", marginTop: 3 }} /><span><b style={{ color: "var(--text)" }}>Trabaja: </b>{nombres(p)}</span></span>
          {s.length > 0 && <span style={{ display: "flex", gap: 8 }}><i style={{ width: 11, height: 11, borderRadius: 3, background: ROJO_S, display: "inline-block", flex: "none", marginTop: 3 }} /><span><b style={{ color: "var(--text)" }}>Ayudan: </b>{nombres(s)}</span></span>}
        </div>)}
    </div>);
}
