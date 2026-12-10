/* RandomFood (9-12-2026): los iconos de los grupos. Él: «los grupos pueden tener iconos (no avatares), con el mismo estilo
 * gráfico que los avatares… y variantes para elegir». Dos clases, en el estilo de Open Peeps (trazo negro grueso a mano,
 * rellenos planos, fondo de color):
 *  - «comida»: un dibujo de comida (pizza, hamburguesa, ramen, tarta…) sobre un círculo de color.
 *  - «gente»: dos o tres caras Open Peeps de los del grupo, juntas (como una foto de grupo).
 * Se guarda solo la elección (food_grupos.icono = { tipo, dibujo, fondo, semillas }). */
import React from "react";
import { svgAvatar, LARGO } from "./avatar";
import { Boton, ROJO } from "./ui";
const { useMemo, useState } = React;

const T = "#191919";   // el trazo de Open Peeps
const L = { fill: "none", stroke: T, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" };
const R = (fill) => ({ fill, stroke: T, strokeWidth: 2.4, strokeLinejoin: "round", strokeLinecap: "round" });

/** Los dibujos (lienzo 48×48, centrados). */
export const DIBUJOS = {
  pizza: { nombre: "Pizza", d: <><path {...R("#FDE68A")} d="M24 41 9 12c9-5 21-5 30 0z" /><path {...R("#F59E0B")} d="M9 12c9-5 21-5 30 0l-2.2 4.3c-7.8-3.9-17.8-3.9-25.6 0z" />
    <circle {...R("#EF4444")} cx="20" cy="22" r="3" /><circle {...R("#EF4444")} cx="28" cy="27" r="2.6" /><circle {...R("#EF4444")} cx="23" cy="32" r="2.1" /></> },
  burger: { nombre: "Hamburguesa", d: <><path {...R("#FBBF24")} d="M10 21c0-8 6-12 14-12s14 4 14 12z" /><path {...R("#4ADE80")} d="M9 21h30l-3 4H12z" />
    <rect {...R("#7C2D12")} x="9" y="25" width="30" height="6" rx="3" /><path {...R("#FBBF24")} d="M10 31h28c0 5-3 8-8 8H18c-5 0-8-3-8-8z" />
    <path {...L} strokeWidth="1.8" d="M18 14.5h.01M24 13h.01M30 14.5h.01" /></> },
  ramen: { nombre: "Ramen", d: <><path {...L} d="M15 6c-1 3 1 5 0 8M23 5c-1 3 1 5 0 8" /><path {...L} d="M30 4l10 14M36 4 33 19" />
    <path {...R("#FDE68A")} d="M7 22h34c0 10-7 17-17 17S7 32 7 22z" /><path {...L} strokeWidth="2" d="M13 27c3 2 5-2 8 0s5-2 8 0 5-2 7 0" />
    <path {...R("#F87171")} d="M18 39h12l-1 3H19z" /></> },
  sushi: { nombre: "Sushi", d: <><ellipse {...R("#fff")} cx="24" cy="30" rx="15" ry="8" /><path {...R("#fff")} d="M9 30v-5c0-4 7-7 15-7s15 3 15 7v5" />
    <path {...R("#FB923C")} d="M9 25c0-5 7-9 15-9s15 4 15 9c-4-2-9-3-15-3s-11 1-15 3z" /><path {...L} strokeWidth="1.8" d="M17 18l3 4M24 16.5v5M31 18l-3 4" />
    <path {...R("#1F2937")} d="M21 22h6v15h-6z" /></> },
  taco: { nombre: "Taco", d: <><path {...R("#4ADE80")} d="M9 30c2-9 8-15 15-15s13 6 15 15" /><path {...R("#EF4444")} d="M12 28c2-6 6-9 12-9s10 3 12 9" />
    <path {...R("#FCD34D")} d="M7 34c0-10 7-17 17-17s17 7 17 17z" /><path {...L} strokeWidth="1.8" d="M15 28h.01M22 25h.01M30 27h.01M26 30h.01" /></> },
  tarta: { nombre: "Tarta", d: <><path {...R("#FBCFE8")} d="M9 24h30v14H9z" /><path {...R("#fff")} d="M9 24c3 0 3 4 6 4s3-4 6-4 3 4 6 4 3-4 6-4 3 4 6 4V24z" />
    <path {...R("#F9A8D4")} d="M9 20h30v4H9z" /><path {...R("#FDE68A")} d="M24 8v8" /><path {...R("#F59E0B")} d="M24 4c2 2 2 4 0 5-2-1-2-3 0-5z" /><path {...L} d="M17 20v-3M31 20v-3" /></> },
  donut: { nombre: "Dónut", d: <><circle {...R("#FCD34D")} cx="24" cy="25" r="15" /><path {...R("#F472B6")} d="M10 23c1-8 7-13 14-13s13 5 14 13c-2 3-5 3-7 1-3 3-6 3-8 0-2 3-5 3-7 0-2 2-4 2-6-1z" />
    <circle {...R("#191919")} cx="24" cy="25" r="4.5" fill="var(--rfo-icono-fondo, #FFDFBF)" /><path {...L} strokeWidth="2" d="M17 16l1 2M30 15l-1 2M33 21l2 1M14 22l-1 1" /></> },
  cafe: { nombre: "Café", d: <><path {...L} d="M18 5c-1 3 1 4 0 7M25 5c-1 3 1 4 0 7" /><path {...R("#fff")} d="M9 16h26v12c0 7-5 11-13 11S9 35 9 28z" />
    <path {...L} d="M35 20h3a4 4 0 0 1 0 8h-4" /><path {...R("#92400E")} d="M12 18h20v3H12z" /><path {...L} d="M6 42h32" /></> },
  brindis: { nombre: "Brindis", d: <><path {...R("#FCA5A5")} d="M8 10h12l-1.5 10a4.5 4.5 0 0 1-9 0z" transform="rotate(-14 14 20)" /><path {...R("#FDE68A")} d="M28 10h12l-1.5 10a4.5 4.5 0 0 1-9 0z" transform="rotate(14 34 20)" />
    <path {...L} d="M16 26l2 13M13 40h8M32 26l-2 13M27 40h8" /><path {...L} strokeWidth="2" d="M22 5l1 3M26 5l-1 3M24 3v3" /></> },
  aguacate: { nombre: "Aguacate", d: <><path {...R("#65A30D")} d="M24 5c6 0 9 8 11 15 3 9-2 21-11 21S10 29 13 20c2-7 5-15 11-15z" />
    <path {...R("#D9F99D")} d="M24 10c4 0 6 6 8 11 2 7-2 16-8 16s-10-9-8-16c2-5 4-11 8-11z" /><circle {...R("#92400E")} cx="24" cy="27" r="5.5" /></> },
  helado: { nombre: "Helado", d: <><path {...R("#FCD34D")} d="M14 23h20L24 44z" /><path {...L} strokeWidth="1.8" d="M18 27l9 9M22 24l7 7M27 27l-7 9" />
    <circle {...R("#F9A8D4")} cx="18" cy="18" r="7" /><circle {...R("#A7F3D0")} cx="30" cy="18" r="7" /><circle {...R("#FDE68A")} cx="24" cy="11" r="7" /></> },
  chef: { nombre: "Gorro de chef", d: <><path {...R("#fff")} d="M14 26c-4 0-7-3-7-7s3-7 7-7c1-4 5-7 10-7s9 3 10 7c4 0 7 3 7 7s-3 7-7 7v10H14z" />
    <path {...R("#fff")} d="M14 32h20v7H14z" /><path {...L} strokeWidth="2" d="M20 26v6M28 26v6" /></> },
  olla: { nombre: "Olla", d: <><path {...L} d="M17 6c-1 2 1 4 0 6M24 5c-1 2 1 4 0 6M31 6c-1 2 1 4 0 6" /><path {...R("#F87171")} d="M10 18h28v14c0 5-4 8-9 8H19c-5 0-9-3-9-8z" />
    <path {...R("#fff")} d="M8 15h32v4H8z" /><path {...L} d="M10 22H5M38 22h5" /></> },
  cubiertos: { nombre: "Cubiertos", d: <><path {...L} strokeWidth="2.8" d="M14 5v12a4 4 0 0 0 8 0V5M18 17v26M34 5c-4 0-6 5-6 11s2 8 6 8v19" /></> },
  paella: { nombre: "Paella", d: <><ellipse {...R("#FCD34D")} cx="24" cy="27" rx="17" ry="10" /><path {...L} d="M7 27H2M41 27h5" />
    <path {...R("#F97316")} d="M15 24c2-2 5-2 6 0-1 2-4 2-6 0zM27 30c2-2 5-2 6 0-1 2-4 2-6 0z" /><path {...R("#4ADE80")} d="M20 31h.5M31 23h.5" /><path {...R("#fff")} d="M28 21l5-2-1 4z" /><circle {...R("#FDE047")} cx="18" cy="30" r="1.5" /></> },
  palomitas: { nombre: "Palomitas", d: <><path {...R("#fff")} d="M12 18h24l-3 24H15z" /><path {...L} strokeWidth="2" d="M20 18l1 24M28 18l-1 24" /><path {...R("#EF4444")} d="M16 18h4l1 24h-6zM28 18h4l-3 24h-2z" />
    <circle {...R("#FEF3C7")} cx="16" cy="14" r="4.5" /><circle {...R("#FEF3C7")} cx="24" cy="11" r="5" /><circle {...R("#FEF3C7")} cx="32" cy="14" r="4.5" /></> },
};
export const FONDOS = ["#FFD5DC", "#FFDFBF", "#FDF2B0", "#C0F2C4", "#B6E3F4", "#D1D4F9", "#C0AEDE", "#F4C6A8", "#E4E4E7", "#27272A"];
const LISTA = Object.keys(DIBUJOS);

/** Para quien no ha elegido: de una semilla (el id del grupo) sale siempre el mismo. */
function deSemilla(s) {
  let h = 0; for (const ch of String(s || "x")) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return { tipo: "comida", dibujo: LISTA[h % LISTA.length], fondo: FONDOS[(h >>> 5) % 8] };
}

/** Foto de grupo: [desplazamiento x, subida desde el borde de abajo, tamaño], en fracciones del icono; los de detrás primero.
 * (4.81.0) Él: «distribuir bien los avatares en la foto… que haya una armonía». Medido en WebKit con pelos altos y bajos:
 * ninguna cara tapa a otra, la fila de atrás va entera por encima de las cabezas de delante y el grupo llena el icono.
 * 3 = dos detrás y uno delante en el centro; 4 = dos y dos. Los cuerpos son largos (svgAvatar «largo»): nunca hay corte. */
const FOTO = { 1: [[0, 0, 1]], 2: [[-0.21, -0.04, .8], [0.21, -0.04, .8]], 3: [[-0.25, -0.21, .54], [0.25, -0.21, .54], [0, 0, .64]], 4: [[-0.2, -0.3, .48], [0.2, -0.3, .48], [-0.22, 0, .54], [0.22, 0, .54]] };
/** El icono redondo de un grupo (g = { id, icono, miembros }). `usuarios` hace falta para el de «gente». */
export function IconoGrupo({ g, tam = 40, usuarios, style, onClick }) {
  const i = (g && g.icono) || deSemilla(g && g.id);
  const fondo = i.fondo || "#FFDFBF";
  const caras = useMemo(() => {
    if (i.tipo !== "gente") return null;
    const ids = (i.semillas && i.semillas.length ? i.semillas : ((g && g.miembros) || [])).slice(0, 4);
    return ids.map(id => { const u = usuarios && usuarios[id]; return svgAvatar({ ...((u && u.avatar) || {}), backgroundColor: "transparent" }, id, true); });
  }, [i.tipo, JSON.stringify(i.semillas || null), JSON.stringify((g && g.miembros) || []), usuarios]);
  const base = { width: tam, height: tam, borderRadius: "28%", flex: "none", position: "relative", overflow: "hidden", background: fondo, display: "block", cursor: onClick ? "pointer" : undefined, boxShadow: "inset 0 0 0 1.5px rgba(0,0,0,.12)", ...style };
  if (caras) {
    // (4.80.0) Él: «al poner vuestras caras, la parte de abajo del torso no se ve… no sé qué pasará si se meten más
    // personas». Ahora es una foto de grupo: cada cara se apoya en el borde de abajo (el torso sale por él, sin cortarse
    // dentro) y con 3 o 4 los de detrás van más arriba y se pintan primero. Hasta 4 caras.
    const n = Math.min(caras.length, 4) || 1, pos = FOTO[n], orden = n === 3 ? [1, 2, 0] : n === 4 ? [2, 3, 0, 1] : [0, 1];
    return <span onClick={onClick} style={base}>{caras.length > 0 && pos.map((p, k) => <img key={k} src={caras[orden[k]]} alt="" style={{ position: "absolute", width: tam * p[2], height: tam * p[2] * LARGO / 704, left: tam * (0.5 + p[0]) - tam * p[2] / 2, top: tam * (1 + p[1]) - tam * p[2] }} />)}</span>;
  }
  const dib = DIBUJOS[i.dibujo] || DIBUJOS.cubiertos;
  return <span onClick={onClick} style={{ ...base, ["--rfo-icono-fondo"]: fondo }}><svg viewBox="0 0 48 48" width={tam} height={tam} style={{ display: "block", transform: "scale(.86)" }}>{dib.d}</svg></span>;
}

/** El editor: elegir entre dibujos de comida o las caras del grupo, y el color de fondo. Con variantes al azar. */
export function EditorIcono({ valor, onCambio, g, usuarios }) {
  const v = valor || deSemilla(g && g.id);
  const [variantes, setVariantes] = useState(() => lote(v));
  const miembros = (g && g.miembros) || [];
  const poner = (x) => onCambio({ ...v, ...x });
  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 14, justifyContent: "center" }}>
      <IconoGrupo g={{ ...(g || {}), icono: v }} usuarios={usuarios} tam={96} />
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <Boton peque icono="dado" onClick={() => { const n = lote(v); setVariantes(n); onCambio(n[0]); }}>Al azar</Boton>
        {miembros.length > 0 && <Boton peque icono="grupos" onClick={() => poner({ tipo: v.tipo === "gente" ? "comida" : "gente", semillas: miembros.slice(0, 4) })}>{v.tipo === "gente" ? "Un dibujo" : "Vuestras caras"}</Boton>}
      </div>
    </div>
    <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Variantes (toca una):</span>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(52px, 1fr))", gap: 8 }}>
      {variantes.map((x, k) => <button key={k} type="button" onClick={() => onCambio(x)} aria-label={"Variante " + (k + 1)} style={{ padding: 2, borderRadius: 16, border: "2.5px solid " + (JSON.stringify(x) === JSON.stringify(v) ? ROJO : "transparent"), background: "transparent", display: "flex", justifyContent: "center" }}>
        <IconoGrupo g={{ ...(g || {}), icono: x }} usuarios={usuarios} tam={48} /></button>)}
    </div>
    {v.tipo !== "gente" && <><span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Dibujo:</span>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(52px, 1fr))", gap: 8 }}>
        {LISTA.map(k => <button key={k} type="button" onClick={() => poner({ tipo: "comida", dibujo: k })} aria-label={DIBUJOS[k].nombre} title={DIBUJOS[k].nombre} style={{ padding: 2, borderRadius: 16, border: "2.5px solid " + (v.dibujo === k ? ROJO : "transparent"), background: "transparent", display: "flex", justifyContent: "center" }}>
          <IconoGrupo g={{ icono: { tipo: "comida", dibujo: k, fondo: v.fondo } }} tam={48} /></button>)}
      </div></>}
    <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Fondo:</span>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
      {FONDOS.map(c => <button key={c} type="button" aria-label={c} onClick={() => poner({ fondo: c })} style={{ width: 36, height: 36, borderRadius: "30%", background: c, border: v.fondo === c ? "3px solid #fff" : "2px solid rgba(255,255,255,.15)", boxShadow: v.fondo === c ? "0 0 0 2px " + ROJO : undefined }} />)}
    </div>
  </div>;
  function lote(base) {
    const az = (l) => l[Math.floor(Math.random() * l.length)];
    return Array.from({ length: 12 }, (_, k) => k === 0 && base ? base : { tipo: "comida", dibujo: az(LISTA), fondo: az(FONDOS.slice(0, 9)) });
  }
}
