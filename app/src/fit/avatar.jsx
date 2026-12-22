/* RandomFit (2-12): el avatar, la foto de perfil. Él: «en vez de tu maniquí, al elegir la foto de perfil, que sea tu avatar…
 * en un futuro se podrán subir fotos». Un personaje de gimnasio que cada uno se hace: piel, peinado, color de pelo, color de
 * camiseta y un extra. El maniquí de los ejercicios es otra cosa (musculos.jsx): básico, solo cambia el cuerpo (sexo).
 * Se guarda en el perfil (fit_usuarios.maniqui): { sexo, piel, pelo, colorPelo, ropa, extra }. */
import React from "react";
import { NARANJA, NARANJA_SUAVE, tx } from "./ui";

export const COLORES = ["#FF7A1A", "#22C55E", "#3B82F6", "#A855F7", "#EF4444", "#EAB308", "#14B8A6", "#EC4899", "#E5E5E5", "#334155"];
export const PIELES = ["#F6D7C0", "#E8B895", "#C98D63", "#9A6440", "#5E3B24"];
export const COLORES_PELO = ["#1A1410", "#4B2E1C", "#8B5A2B", "#D9B36A", "#B4472C", "#9CA3AF", "#3B82F6"];
export const PELOS = [["corto", "Corto"], ["rapado", "Rapado"], ["cresta", "Cresta"], ["rizado", "Rizado"], ["largo", "Largo"], ["coleta", "Coleta"], ["mono", "Moño"], ["calvo", "Calvo"]];
export const EXTRAS = [["", "Nada"], ["gorra", "Gorra"], ["cinta", "Cinta"], ["gafas", "Gafas"], ["barba", "Barba"], ["cascos", "Auriculares"]];

/** Completa un avatar (también los de antes, que solo tenían color y sexo). */
export function avatarDe(m) {
  m = m || {};
  return { piel: m.piel || PIELES[1], pelo: m.pelo || (m.sexo === "mujer" ? "largo" : "corto"), colorPelo: m.colorPelo || COLORES_PELO[1], ropa: m.ropa || m.color || COLORES[0], extra: m.extra || "", sexo: m.sexo === "mujer" ? "mujer" : "hombre" };
}
/** Uno al azar (para el botón «Otro»). */
export function avatarAlAzar(sexo) {
  const r = (l) => l[Math.floor(Math.random() * l.length)];
  const pelos = sexo === "mujer" ? ["largo", "coleta", "mono", "rizado", "corto"] : ["corto", "rapado", "cresta", "rizado", "calvo", "largo"];
  return { piel: r(PIELES), pelo: r(pelos), colorPelo: r(COLORES_PELO.slice(0, 6)), ropa: r(COLORES), extra: r(["", "", "gorra", "cinta", "gafas", sexo === "mujer" ? "cascos" : "barba", "cascos"]), sexo };
}

const oscuro = (hex, f = 0.72) => { const n = parseInt(String(hex).slice(1), 16); if (isNaN(n)) return hex; const c = (v) => Math.round(v * f); return "rgb(" + c(n >> 16) + "," + c((n >> 8) & 255) + "," + c(n & 255) + ")"; };

let _id = 0;
export function Avatar({ maniqui, tam = 40 }) {
  const a = avatarDe(maniqui), id = React.useMemo(() => "av" + (++_id), []);
  const piel = a.piel, pelo = a.colorPelo, ropa = a.ropa, sombra = oscuro(piel, 0.85);
  const detras = { largo: <path d="M30 40 Q28 14 50 13 Q72 14 70 40 Q74 66 68 80 L32 80 Q26 66 30 40 Z" fill={pelo} />,
    coleta: <path d="M66 30 Q84 34 80 62 Q78 72 72 70 Q76 52 66 42 Z" fill={pelo} /> }[a.pelo];
  const delante = {
    corto: <path d="M32 38 Q30 17 50 16 Q70 17 68 38 Q63 27 50 27 Q38 27 32 38 Z" fill={pelo} />,
    rapado: <path d="M33 34 Q33 19 50 18 Q67 19 67 34 Q61 26 50 26 Q39 26 33 34 Z" fill={pelo} opacity=".75" />,
    cresta: <><path d="M34 36 Q34 24 50 23 Q66 24 66 36 Q60 30 50 30 Q40 30 34 36 Z" fill={pelo} opacity=".45" /><path d="M44 30 Q44 10 50 8 Q56 10 56 30 Z" fill={pelo} /></>,
    rizado: <g fill={pelo}>{[[36, 28], [43, 21], [50, 19], [57, 21], [64, 28], [33, 36], [67, 36]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7.5" />)}</g>,
    largo: <path d="M32 40 Q30 17 50 16 Q70 17 68 40 Q62 25 50 25 Q38 25 32 40 Z" fill={pelo} />,
    coleta: <path d="M32 38 Q30 17 50 16 Q70 17 68 38 Q62 26 50 26 Q38 26 32 38 Z" fill={pelo} />,
    mono: <><circle cx="50" cy="12" r="8" fill={pelo} /><path d="M32 38 Q30 18 50 17 Q70 18 68 38 Q62 26 50 26 Q38 26 32 38 Z" fill={pelo} /></>,
    calvo: null,
  }[a.pelo];
  return (
    <svg width={tam} height={tam} viewBox="0 0 100 100" style={{ flex: "none", display: "block", borderRadius: "50%" }}>
      <defs><clipPath id={id}><circle cx="50" cy="50" r="50" /></clipPath></defs>
      <g clipPath={"url(#" + id + ")"}>
        <rect width="100" height="100" fill="#1d1d23" />
        {detras}
        {/* camiseta */}
        <path d="M12 104 Q14 78 36 72 L64 72 Q86 78 88 104 Z" fill={ropa} />
        <path d="M41 72 L50 84 L59 72 Z" fill={oscuro(ropa)} />
        <rect x="43" y="56" width="14" height="18" rx="6" fill={sombra} />
        <ellipse cx="32.5" cy="44" rx="3.5" ry="5" fill={sombra} /><ellipse cx="67.5" cy="44" rx="3.5" ry="5" fill={sombra} />
        <ellipse cx="50" cy="42" rx="17" ry="20" fill={piel} />
        {/* cara */}
        <ellipse cx="43.5" cy="43" rx="2.2" ry="2.6" fill="#1a1a1a" /><ellipse cx="56.5" cy="43" rx="2.2" ry="2.6" fill="#1a1a1a" />
        <path d="M40 37.5 Q43.5 35.5 47 37.5 M53 37.5 Q56.5 35.5 60 37.5" stroke={a.pelo === "calvo" ? oscuro(piel, .6) : pelo} strokeWidth="1.8" fill="none" strokeLinecap="round" />
        <path d="M44 51 Q50 56 56 51" stroke="#5b2b20" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        {a.sexo === "mujer" && <path d="M44 51 Q50 56 56 51" stroke="#b4473f" strokeWidth="2.4" fill="none" strokeLinecap="round" opacity=".6" />}
        {a.extra === "barba" && <path d="M33 46 Q34 64 50 66 Q66 64 67 46 Q64 56 58 57 Q50 60 42 57 Q36 56 33 46 Z M44 52 Q50 55 56 52 Q50 50 44 52 Z" fill={pelo} />}
        {delante}
        {a.extra === "cinta" && <path d="M33 31 Q50 24 67 31 L67 36 Q50 29 33 36 Z" fill={ropa === "#EF4444" ? "#F5F5F5" : "#EF4444"} />}
        {a.extra === "gafas" && <g fill="none" stroke="#111" strokeWidth="2"><circle cx="43.5" cy="43" r="5.2" /><circle cx="56.5" cy="43" r="5.2" /><path d="M48.7 43 L51.3 43" /></g>}
        {a.extra === "gorra" && <><path d="M31 34 Q31 14 50 14 Q69 14 69 34 Z" fill={oscuro(ropa, .9)} /><path d="M31 33 Q50 30 76 36 Q74 40 66 38 Q50 34 31 36 Z" fill={oscuro(ropa, .7)} /></>}
        {a.extra === "cascos" && <g><path d="M30 42 Q30 16 50 16 Q70 16 70 42" fill="none" stroke="#111" strokeWidth="4" /><rect x="25" y="38" width="9" height="14" rx="4" fill="#111" /><rect x="66" y="38" width="9" height="14" rx="4" fill="#111" /></g>}
      </g>
    </svg>);
}

/** Hacerse el avatar: vista previa, «Otro» al azar y cada parte por separado. */
export function EditorAvatar({ valor, onCambio }) {
  const a = avatarDe(valor);
  const pon = (k, v) => onCambio({ ...a, [k]: v });
  const fila = (titulo, hijos) => <div><div style={{ fontSize: tx(13), fontWeight: 700, color: "var(--text-2)", margin: "4px 0 6px" }}>{titulo}</div><div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{hijos}</div></div>;
  const circulo = (col, on, fn) => <button key={col} className="rf-color" type="button" onClick={fn} style={{ width: 36, height: 36, borderRadius: 99, background: col, border: on ? "3px solid #fff" : "3px solid transparent", boxShadow: "0 0 0 1px var(--border)" }} />;
  const opcion = (k, [v, nombre]) => { const on = a[k] === v; return <button key={v || "n"} type="button" onClick={() => pon(k, v)} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: 6, borderRadius: 12, border: "1.5px solid " + (on ? NARANJA : "var(--border)"), background: on ? NARANJA_SUAVE : "var(--card)", color: on ? NARANJA : "var(--text-2)", fontSize: tx(11), fontWeight: 700 }}>
    <Avatar maniqui={{ ...a, [k]: v }} tam={46} />{nombre}</button>; };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 14 }}>
        <Avatar maniqui={a} tam={120} />
        <button className="rf-peque" type="button" onClick={() => onCambio(avatarAlAzar(a.sexo))} style={{ padding: "10px 14px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--card-2)", color: "var(--text)", fontWeight: 700 }}>Otro al azar</button>
      </div>
      {fila("Piel", PIELES.map(c => circulo(c, a.piel === c, () => pon("piel", c))))}
      {fila("Peinado", PELOS.map(p => opcion("pelo", p)))}
      {fila("Color de pelo", COLORES_PELO.map(c => circulo(c, a.colorPelo === c, () => pon("colorPelo", c))))}
      {fila("Camiseta", COLORES.map(c => circulo(c, a.ropa === c, () => pon("ropa", c))))}
      {fila("Extra", EXTRAS.map(p => opcion("extra", p)))}
    </div>);
}

/** (2-12) la insignia de verificado, como la de Instagram: él la pone a quien quiera desde el panel de administrador. */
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
  return <svg width={tam} height={tam} viewBox="0 0 24 24" style={{ flex: "none", display: "inline-block", verticalAlign: "-0.15em" }} aria-label="Verificado">
    <title>Verificado</title>
    <path fill="#0095F6" d={ONDAS} />
    <path d="M7.5 12.3l3.1 3.1 5.9-6.3" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}
/** El nombre con su insignia si está verificado. */
export function Nombre({ u, estilo }) {
  const n = (u && (u.nombre || u.usuario)) || "Alguien";
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, minWidth: 0, maxWidth: "100%", ...estilo }}>
    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", minWidth: 0 }}>{n}</span>{u && u.verificado && <Verificado tam={(estilo && estilo.fontSize) ? Math.round(estilo.fontSize * 1.05) : 15} />}</span>;
}
