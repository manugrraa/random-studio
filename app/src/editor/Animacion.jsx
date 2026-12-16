import React from "react";
import { valorEn, largo } from "./modelo";
import { contorno } from "./Mascara";
import { Num } from "./Mascara";

/* RandomEditor · ANIMACIONES DE ENTRADA Y SALIDA de clips y fotos (16-12, él: «como en CapCut: deslizamiento desde la
   izquierda, desde arriba… que aparezca desde fuera, sin verse, hasta donde yo tenga puesto el clip; un rebote fluido; lo
   mismo para la salida; que yo pueda ajustar la duración; en propiedades y que se copie con copiar atributos»).
   `c.anim = { entrada: {tipo, dur}, salida: {tipo, dur} }`. Los deslizamientos se calculan con la parte que SE VE del
   clip (el vídeo encajado, recortado por su máscara, con su escala, posición y giro, y dentro del lienzo): empieza justo
   fuera del lienzo y llega a su sitio. La misma cuenta está en clon/random_editor.py (_anim_clip) para la exportación. */

export const ENTRADAS = [["", "Ninguna"], ["izquierda", "Desde la izquierda"], ["derecha", "Desde la derecha"], ["arriba", "Desde arriba"],
  ["abajo", "Desde abajo"], ["rebote", "Rebote"], ["zoom", "Zoom"], ["fundido", "Fundido"]];
export const SALIDAS = [["", "Ninguna"], ["izquierda", "Hacia la izquierda"], ["derecha", "Hacia la derecha"], ["arriba", "Hacia arriba"],
  ["abajo", "Hacia abajo"], ["rebote", "Rebote"], ["zoom", "Zoom"], ["fundido", "Fundido"]];
export const DUR0 = 0.5;

// curvas (las mismas fórmulas que la exportación)
const C1 = 1.70158, C3 = C1 + 1;
const salidaCubica = u => 1 - Math.pow(1 - u, 3);          // frena al llegar
const entradaCubica = u => u * u * u;                        // arranca despacio y se va
const rebotaAl = u => 1 + C3 * Math.pow(u - 1, 3) + C1 * Math.pow(u - 1, 2);   // se pasa un poco y vuelve
const rebotaDesde = u => C3 * u * u * u - C1 * u * u;                          // coge impulso y se va

// la caja que SE VE del clip en el lienzo (px), en el instante tRel; null si no se ve nada
export function cajaVisible(c, tRel, W, H, nat) {
  let fw = W, fh = H;
  if(nat && nat[0] > 0 && nat[1] > 0){ const s0 = Math.min(W / nat[0], H / nat[1]); fw = nat[0] * s0; fh = nat[1] * s0; }
  let x0 = W / 2 - fw / 2, x1 = W / 2 + fw / 2, y0 = H / 2 - fh / 2, y1 = H / 2 + fh / 2;
  const m = c.mascara;
  if(m && m.forma && !m.invertir){
    const ps = contorno(m, W, H); if(ps.length){
      x0 = Math.max(x0, Math.min(...ps.map(p=>p[0]))); x1 = Math.min(x1, Math.max(...ps.map(p=>p[0])));
      y0 = Math.max(y0, Math.min(...ps.map(p=>p[1]))); y1 = Math.min(y1, Math.max(...ps.map(p=>p[1]))); }
  }
  if(x1 <= x0 || y1 <= y0) return null;
  const esc = valorEn(c, "escala", tRel), tx = valorEn(c, "x", tRel), ty = valorEn(c, "y", tRel), a = valorEn(c, "rot", tRel) * Math.PI / 180;
  const co = Math.cos(a), si = Math.sin(a);
  const pt = (px, py) => [W / 2 + tx + ((px - W / 2) * co - (py - H / 2) * si) * esc, H / 2 + ty + ((px - W / 2) * si + (py - H / 2) * co) * esc];
  const q = [pt(x0, y0), pt(x1, y0), pt(x1, y1), pt(x0, y1)];
  const b = [Math.max(0, Math.min(...q.map(p=>p[0]))), Math.max(0, Math.min(...q.map(p=>p[1]))), Math.min(W, Math.max(...q.map(p=>p[0]))), Math.min(H, Math.max(...q.map(p=>p[1])))];
  return b[2] > b[0] && b[3] > b[1] ? b : null;
}

// cuánto hay que correrlo para que quede justo fuera del lienzo por ese lado
const fuera = (tipo, b, W, H) => tipo === "izquierda" ? [-b[2] - 2, 0] : tipo === "derecha" ? [W - b[0] + 2, 0]
  : tipo === "arriba" ? [0, -b[3] - 2] : tipo === "abajo" ? [0, H - b[1] + 2] : [0, 0];

/* El estado de la animación en tRel: { dx, dy (px del lienzo), s (escala extra), px, py (punto fijo de esa escala: el
   centro de lo que se ve), op (opacidad extra) }; null si no hay animación en ese instante. */
export function animEnClip(c, tRel, W, H, nat) {
  const a = c.anim; if(!a) return null;
  const L = largo(c), out = { dx:0, dy:0, s:1, px:W / 2, py:H / 2, op:1 }; let algo = false;
  const e = a.entrada, sa = a.salida;
  const dE = e && e.tipo ? Math.min(Math.max(0.05, e.dur ?? DUR0), L) : 0, dS = sa && sa.tipo ? Math.min(Math.max(0.05, sa.dur ?? DUR0), L) : 0;
  const lado = (tipo, u, tRef, curva) => {
    const b = cajaVisible(c, tRef, W, H, nat); if(!b) return;
    out.px = (b[0] + b[2]) / 2; out.py = (b[1] + b[3]) / 2;
    if(["izquierda","derecha","arriba","abajo"].includes(tipo)){ const [fx, fy] = fuera(tipo, b, W, H), k = curva(u); out.dx += fx * k; out.dy += fy * k; }
  };
  if(dE && tRel < dE){
    const u = Math.max(0, tRel / dE); algo = true;
    if(e.tipo === "fundido") out.op *= u;                       // (lineal: igual que el fade de la exportación)
    else if(e.tipo === "rebote") { out.s *= Math.max(0, rebotaAl(u)); out.op *= Math.min(1, u * 4); lado("", u, 0, ()=>0); }
    else if(e.tipo === "zoom") { out.s *= 0.6 + 0.4 * salidaCubica(u); out.op *= u; lado("", u, 0, ()=>0); }
    else lado(e.tipo, u, 0, x=>1 - salidaCubica(x));
  }
  if(dS && tRel > L - dS){
    const u = Math.min(1, (tRel - (L - dS)) / dS); algo = true;
    if(sa.tipo === "fundido") out.op *= 1 - u;
    else if(sa.tipo === "rebote") { out.s *= Math.max(0, 1 - rebotaDesde(u)); out.op *= Math.min(1, (1 - u) * 4); lado("", u, L, ()=>0); }
    else if(sa.tipo === "zoom") { out.s *= 1 - 0.4 * entradaCubica(u); out.op *= 1 - u; lado("", u, L, ()=>0); }
    else lado(sa.tipo, u, L, entradaCubica);
  }
  return algo ? out : null;
}

// el CSS de la animación, delante del transform del clip (k = px de pantalla por px del lienzo; el origen es el centro)
export function animCss(an, W, H, k) {
  if(!an) return "";
  const px = (an.px - W / 2) * k, py = (an.py - H / 2) * k;
  return `translate(${(an.dx * k).toFixed(2)}px, ${(an.dy * k).toFixed(2)}px)` + (Math.abs(an.s - 1) > 1e-4 ? ` translate(${px.toFixed(2)}px, ${py.toFixed(2)}px) scale(${an.s.toFixed(4)}) translate(${(-px).toFixed(2)}px, ${(-py).toFixed(2)}px)` : "") + " ";
}

// ---- en propiedades: la pestaña Animación
export function PanelAnim({ c, cambiarClip, onVer }) {
  const a = c.anim || {}, L = largo(c);
  const poner = (cual, patch) => { const n = {...(a[cual] || { dur: DUR0 }), ...patch};
    const anim = {...a, [cual]: n.tipo ? n : undefined}; Object.keys(anim).forEach(k=>anim[k] === undefined && delete anim[k]);
    const x = {...c}; if(Object.keys(anim).length) x.anim = anim; else delete x.anim; cambiarClip(x); };
  const seccion = (cual, titulo, lista) => { const v = a[cual] || {}, dur = v.dur ?? DUR0;
    return <div style={{display:"flex",flexDirection:"column",gap:6}}>
      <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}>{titulo}</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(2, 1fr)",gap:5}}>
        {lista.map(([t, n])=><button key={t || "no"} className={"rd-chip" + ((v.tipo || "") === t ? " on" : "")} style={{padding:"6px 2px"}} onClick={()=>poner(cual, { tipo: t })}>{n}</button>)}
      </div>
      {v.tipo && <>
        <label style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:6,fontSize:12}}><span>Duración</span>
          <span style={{display:"inline-flex",alignItems:"center",gap:4}}><Num v={dur} dec={2} paso={0.05} min={0.1} max={Math.max(0.1, L)} ancho={58} onCambiar={x=>poner(cual, { dur: +x.toFixed(2) })}/>
            <span style={{color:"#777",fontSize:10.5}}>s</span></span></label>
        <input type="range" min={0.1} max={Math.max(0.2, Math.min(3, L))} step={0.05} value={Math.min(dur, Math.max(0.2, Math.min(3, L)))} onChange={ev=>poner(cual, { dur: Number(ev.target.value) })}/>
        {onVer && <button className="rd-btn" style={{justifyContent:"center"}} onClick={()=>onVer(cual, dur)}>Ver la {cual}</button>}
      </>}
    </div>; };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:10}}>
      <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>Entra y sale sola: desde fuera del lienzo hasta donde tengas el clip (y al revés), sin fotogramas clave. Para ponérsela a otros: «Copiar atributos» › «Animaciones».</div>
      {seccion("entrada", "ENTRADA", ENTRADAS)}
      {seccion("salida", "SALIDA", SALIDAS)}
    </div>);
}
