import React from "react";
import { transformCss } from "./Transformar";
import { valorEn } from "./modelo";
import { I } from "./iconos";
const { useRef, useState } = React;

/* RandomEditor · MÁSCARAS (31/10, él: "que se puedan crear máscaras de todo tipo y muy precisas, aunque
   haya predefinidas: cuadrados, rectángulos..."). Una máscara es un contorno (lista de puntos en píxeles del
   lienzo) que sale de la MISMA función aquí y en clon/mascara.py: lo que se ve es lo que se exporta.
   Va pegada al clip (si lo mueves o lo escalas, la máscara va con él).
   30-11 (4.23, él: «las herramientas para crear y modificar una máscara tienen que ser perfectas, lo más precisas
   posible»): en el visor, asas en los cuatro lados y las cuatro esquinas (cada borde por separado), el giro con su
   asa, imán a los bordes y al centro del lienzo y del vídeo (Alt: sin imán), Shift = movimiento fino y Ctrl = desde
   el centro; en propiedades, cada valor escrito al píxel (centro, ancho, alto y los cuatro bordes) y los puntos de la
   libre uno a uno. Y las PREDEFINIDAS: se guarda la máscara (y si quiere, el sitio y tamaño del clip) y se pone en
   cualquier clip con un clic (src/editor/predefinidos.js). */

export const FORMAS = [["rect","Rectángulo"],["redondeado","Redondeado"],["elipse","Elipse"],["lineal","Lineal"],["espejo","Espejo"],
  ["estrella","Estrella"],["corazon","Corazón"],["libre","Libre"]];
export const nuevaMascara = (forma, W, H) => ({ forma, x:0, y:0, w:Math.round(W*0.6), h:Math.round(H*0.35), rot:0, radio:0.25, difuminado:0, invertir:false,
  puntos: forma === "libre" ? [[-W*0.25,-H*0.12],[W*0.25,-H*0.12],[W*0.25,H*0.12],[-W*0.25,H*0.12]].map(p=>p.map(Math.round)) : undefined });

// el contorno en píxeles del lienzo (desde la esquina de arriba a la izquierda)
export function contorno(m, W, H) {
  const cx = W/2 + (m.x || 0), cy = H/2 + (m.y || 0), w = m.w || W*0.6, h = m.h || H*0.35, L = 4 * Math.max(W, H);
  let ps = [];
  if(m.forma === "elipse") ps = Array.from({length:120}, (_, i)=>{ const a = i / 120 * 2 * Math.PI; return [w/2 * Math.cos(a), h/2 * Math.sin(a)]; });
  else if(m.forma === "redondeado"){
    const r = Math.max(0, Math.min(1, m.radio ?? 0.25)) * Math.min(w, h) / 2, q = 16;
    for(const [ex, ey, a0] of [[w/2 - r, -h/2 + r, -Math.PI/2], [w/2 - r, h/2 - r, 0], [-w/2 + r, h/2 - r, Math.PI/2], [-w/2 + r, -h/2 + r, Math.PI]])
      for(let i = 0; i <= q; i++){ const a = a0 + i / q * Math.PI / 2; ps.push([ex + r * Math.cos(a), ey + r * Math.sin(a)]); }
  }
  else if(m.forma === "lineal") ps = [[-L, 0], [L, 0], [L, L], [-L, L]];                 // lo de debajo de la línea
  else if(m.forma === "espejo") ps = [[-L, -h/2], [L, -h/2], [L, h/2], [-L, h/2]];       // una franja
  else if(m.forma === "estrella") ps = Array.from({length:10}, (_, i)=>{ const a = -Math.PI/2 + i * Math.PI / 5, rr = i % 2 ? 0.4 : 1; return [w/2 * rr * Math.cos(a), h/2 * rr * Math.sin(a)]; });
  else if(m.forma === "corazon") ps = Array.from({length:120}, (_, i)=>{ const t = i / 120 * 2 * Math.PI;
    return [w/2 * Math.pow(Math.sin(t), 3), -h/2 * (13*Math.cos(t) - 5*Math.cos(2*t) - 2*Math.cos(3*t) - Math.cos(4*t)) / 16]; });
  else if(m.forma === "libre") ps = (m.puntos || []).map(p=>[p[0] - (m.x || 0), p[1] - (m.y || 0)]);
  else ps = [[-w/2, -h/2], [w/2, -h/2], [w/2, h/2], [-w/2, h/2]];
  const a = (m.rot || 0) * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
  return ps.map(([x, y])=>[cx + x*co - y*si, cy + x*si + y*co]);
}

// (15-12) la máscara vista en espejo (respecto al centro del lienzo): para un clip volteado
export const espejoMascara = (m, h, v) => ({...m, x: h ? -(m.x || 0) : m.x, y: v ? -(m.y || 0) : m.y, rot: (h !== v) ? -(m.rot || 0) : m.rot,
  puntos: m.puntos ? m.puntos.map(p=>[h ? -p[0] : p[0], v ? -p[1] : p[1]]) : m.puntos});

const cache = new Map();
export function mascaraCss(c, W, H) {
  const m = c && c.mascara; if(!m || !m.forma) return "";
  const k = JSON.stringify([m, W, H]);
  if(cache.has(k)) return cache.get(k);
  const pts = contorno(m, W, H).map(p=>p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
  const f = m.difuminado > 0 ? `<filter id='d' x='-50%' y='-50%' width='200%' height='200%'><feGaussianBlur stdDeviation='${m.difuminado / 2}'/></filter>` : "";
  const fondo = m.invertir ? "white" : "black", forma = m.invertir ? "black" : "white";
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}'>${f}<rect width='${W}' height='${H}' fill='${fondo}'/>`
    + `<polygon points='${pts}' fill='${forma}'${f ? " filter='url(%23d)'" : ""}/></svg>`;
  const css = `url("data:image/svg+xml;utf8,${svg.replace(/"/g, "'").replace(/</g, "%3C").replace(/>/g, "%3E")}")`;
  if(cache.size > 200) cache.clear();
  cache.set(k, css);
  return css;
}

// ---- geometría para editar
export const CAJA = new Set(["rect","redondeado","elipse","estrella","corazon"]);
const rad = g => (g || 0) * Math.PI / 180;
const redondo = v => Math.round(v);
const giroNormal = g => { g = ((g + 180) % 360 + 360) % 360 - 180; return g === -180 ? 180 : g; };
// las líneas a las que se pega (px del lienzo del clip): bordes y centro del lienzo, del vídeo encajado y, si el clip
// está movido o ampliado (sin giro), los del lienzo final vistos desde el clip; en vertical, la línea cámara/juego (738)
function lineasIman(c, tRel, W, H, natural) {
  const esc = valorEn(c, "escala", tRel), tx = valorEn(c, "x", tRel), ty = valorEn(c, "y", tRel), rot = valorEn(c, "rot", tRel);
  const xs = [0, W/2, W], ys = [0, H/2, H];
  if(natural && natural[0] && natural[1]){ const s0 = Math.min(W / natural[0], H / natural[1]), fw = natural[0] * s0, fh = natural[1] * s0;
    xs.push(W/2 - fw/2, W/2 + fw/2); ys.push(H/2 - fh/2, H/2 + fh/2); }
  const conTrans = Math.abs(rot) < 0.01 && (Math.abs(esc - 1) > 1e-4 || tx || ty);
  const desdeFuera = (v, ancho, t) => ancho / 2 + (v - ancho / 2 - t) / esc;
  if(conTrans){ [0, W/2, W].forEach(X=>xs.push(desdeFuera(X, W, tx))); [0, H/2, H].forEach(Y=>ys.push(desdeFuera(Y, H, ty))); }
  if(H > W) ys.push(conTrans ? desdeFuera(738, H, ty) : 738);
  return { xs, ys };
}
const cercano = (v, lista, umbral) => { let b = null; for(const t of lista){ const d = Math.abs(t - v); if(d < umbral && (b == null || d < Math.abs(b - v))) b = t; } return b; };
// las coordenadas que «cuentan» de una máscara para pegarla al moverla
function bordesDe(m, W, H) {
  const cx = W/2 + (m.x || 0), cy = H/2 + (m.y || 0), recto = Math.abs(m.rot || 0) < 0.01;
  if(m.forma === "lineal") return { xs: [], ys: recto ? [cy] : [] };
  if(m.forma === "espejo") return { xs: [], ys: recto ? [cy - (m.h || 0)/2, cy, cy + (m.h || 0)/2] : [] };
  const ps = contorno(m, W, H); if(!ps.length) return { xs: [], ys: [] };
  const xs = ps.map(p=>p[0]), ys = ps.map(p=>p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { xs: [x0, (x0 + x1)/2, x1], ys: [y0, (y0 + y1)/2, y1] };
}
// la distancia de un punto a un segmento (para meter un punto nuevo en el lado más cercano)
const distSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx*dx + dy*dy || 1, t = Math.max(0, Math.min(1, ((p[0]-a[0])*dx + (p[1]-a[1])*dy) / L));
  return Math.hypot(p[0] - a[0] - t*dx, p[1] - a[1] - t*dy); };

// ---- en la previsualización: la máscara con sus asas
export function EditorMascara({ c, tRel, W, H, k, natural, onGesto, cambiarClip }) {
  const caja = useRef(null);
  const [guias, setGuias] = useState({ xs: [], ys: [] });
  const m = c && c.mascara; if(!m || !m.forma) return null;
  const esc = valorEn(c, "escala", tRel), rotC = valorEn(c, "rot", tRel) * Math.PI / 180, K = k * esc;
  // de un movimiento en pantalla a píxeles del lienzo del clip (deshaciendo su escala y su giro)
  const aLienzo = (dx, dy) => { const u = dx / K, v = dy / K; return [u * Math.cos(-rotC) - v * Math.sin(-rotC), u * Math.sin(-rotC) + v * Math.cos(-rotC)]; };
  const enClip = ev => { const r = caja.current.getBoundingClientRect(); const [dx, dy] = aLienzo(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)); return [W/2 + dx, H/2 + dy]; };
  const umbral = 8 / K;                                      // 8 px de pantalla
  const arrastrar = (e, modo, extra) => {
    if(e.button !== 0) return;
    e.preventDefault(); e.stopPropagation();
    const m0 = JSON.parse(JSON.stringify(m)), p0 = enClip(e), iman = lineasIman(c, tRel, W, H, natural);
    const cx0 = W/2 + (m0.x || 0), cy0 = H/2 + (m0.y || 0), a = rad(m0.rot), ux = [Math.cos(a), Math.sin(a)], vx = [-Math.sin(a), Math.cos(a)];
    let movido = false;
    const mover = ev => {
      const p = enClip(ev), fino = ev.shiftKey ? 0.25 : 1, libre = ev.altKey;
      let dx = (p[0] - p0[0]) * fino, dy = (p[1] - p0[1]) * fino;
      if(!movido){ if(Math.hypot(dx, dy) * K < 2) return; movido = true; onGesto("inicio"); }
      const g = { xs: [], ys: [] };
      let n = {...m0};
      if(modo === "mover"){
        if(!libre){ const b = bordesDe(m0, W, H);
          let mejor = null; for(const v of b.xs){ const t = cercano(v + dx, iman.xs, umbral); if(t != null && (mejor == null || Math.abs(t - v - dx) < Math.abs(mejor[0] - mejor[1] - dx))) mejor = [t, v]; }
          if(mejor){ dx = mejor[0] - mejor[1]; g.xs.push(mejor[0]); }
          mejor = null; for(const v of b.ys){ const t = cercano(v + dy, iman.ys, umbral); if(t != null && (mejor == null || Math.abs(t - v - dy) < Math.abs(mejor[0] - mejor[1] - dy))) mejor = [t, v]; }
          if(mejor){ dy = mejor[0] - mejor[1]; g.ys.push(mejor[0]); } }
        // (los BORDES quedan en píxeles enteros; el centro, en medios si el lado es impar)
        if(CAJA.has(m0.forma) && Math.abs(m0.rot || 0) < 0.01){ n.x = Math.round(cx0 - m0.w/2 + dx) + m0.w/2 - W/2; n.y = Math.round(cy0 - m0.h/2 + dy) + m0.h/2 - H/2; }
        else if(m0.forma === "espejo" && Math.abs(m0.rot || 0) < 0.01){ n.x = m0.x || 0; n.y = Math.round(cy0 - m0.h/2 + dy) + m0.h/2 - H/2; }
        else { n.x = redondo((m0.x || 0) + dx); n.y = redondo((m0.y || 0) + dy); }
        if(m0.puntos){ const ddx = n.x - (m0.x || 0), ddy = n.y - (m0.y || 0); n.puntos = m0.puntos.map(q=>[q[0] + ddx, q[1] + ddy]); }
      }
      else if(modo === "lado"){
        const [su, sv] = extra, centro = ev.ctrlKey, recto = Math.abs(m0.rot || 0) < 0.01;
        const du = dx * ux[0] + dy * ux[1], dv = dx * vx[0] + dy * vx[1];
        let w = m0.w, h = m0.h;
        if(su){ w = centro ? m0.w + 2 * su * du : m0.w + su * du;
          if(!libre && recto){ const fijo = cx0 - su * m0.w / 2, borde = centro ? cx0 + su * w / 2 : fijo + su * w, t = cercano(borde, iman.xs, umbral);
            if(t != null){ w = centro ? 2 * su * (t - cx0) : su * (t - fijo); g.xs.push(t); } } }
        if(sv){ h = centro ? m0.h + 2 * sv * dv : m0.h + sv * dv;
          if(!libre && recto){ const fijo = cy0 - sv * m0.h / 2, borde = centro ? cy0 + sv * h / 2 : fijo + sv * h, t = cercano(borde, iman.ys, umbral);
            if(t != null){ h = centro ? 2 * sv * (t - cy0) : sv * (t - fijo); g.ys.push(t); } } }
        // (desde el centro, el borde que se mueve cae en un píxel entero y el de enfrente también)
        const entero = (L, c0, s0) => recto ? (centro ? 2 * s0 * (Math.round(c0 + s0 * L / 2) - c0) : Math.round(L)) : redondo(L);
        w = su ? Math.max(4, entero(w, cx0, su)) : w; h = sv ? Math.max(4, entero(h, cy0, sv)) : h;
        // (sin giro, el lado fijo no se mueve nada y el que se mueve cae en un píxel entero)
        const cu = centro || !su ? 0 : su * (w - m0.w) / 2, cv = centro || !sv ? 0 : sv * (h - m0.h) / 2;
        n.w = w; n.h = h;
        const r2 = v => Math.round(v * 2) / 2;
        n.x = r2((m0.x || 0) + cu * ux[0] + cv * vx[0]); n.y = r2((m0.y || 0) + cu * ux[1] + cv * vx[1]);
      }
      else if(modo === "giro"){
        let g2 = giroNormal(Math.atan2(p[1] - cy0, p[0] - cx0) * 180 / Math.PI + 90);
        if(ev.shiftKey) g2 = Math.round(g2 / 15) * 15;
        else if(!libre){ const t = cercano(g2, [-180, -90, 0, 90, 180], 3); if(t != null) g2 = t; }
        n.rot = +giroNormal(g2).toFixed(1);
      }
      else if(modo === "punto"){
        const q0 = m0.puntos[extra];
        let X = W/2 + q0[0] + dx, Y = H/2 + q0[1] + dy;
        if(!libre){ const otros = m0.puntos.filter((_, j)=>j !== extra);
          const tx = cercano(X, [...iman.xs, ...otros.map(q=>W/2 + q[0])], umbral), ty = cercano(Y, [...iman.ys, ...otros.map(q=>H/2 + q[1])], umbral);
          if(tx != null){ X = tx; g.xs.push(tx); } if(ty != null){ Y = ty; g.ys.push(ty); } }
        n.puntos = m0.puntos.map((q, j)=>j === extra ? [redondo(X - W/2), redondo(Y - H/2)] : q);
      }
      setGuias(g);
      cambiarClip({...c, mascara:n}, true);
    };
    const soltar = () => { window.removeEventListener("mousemove", mover); window.removeEventListener("mouseup", soltar); setGuias({ xs: [], ys: [] }); if(movido) onGesto("fin"); };
    window.addEventListener("mousemove", mover); window.addEventListener("mouseup", soltar);
  };
  // libre: un clic fuera de los puntos mete uno en el lado más cercano
  const anadir = e => {
    if(m.forma !== "libre" || e.button !== 0 || e.target !== e.currentTarget) return;
    e.stopPropagation();
    const p = enClip(e), q = [redondo(p[0] - W/2), redondo(p[1] - H/2)], ps = m.puntos || [];
    let i = ps.length;
    if(ps.length >= 2){ let mejor = Infinity; ps.forEach((a, j)=>{ const b = ps[(j + 1) % ps.length], d = distSeg([q[0], q[1]], a, b); if(d < mejor){ mejor = d; i = j + 1; } }); }
    cambiarClip({...c, mascara:{...m, puntos:[...ps.slice(0, i), q, ...ps.slice(i)]}});
  };
  const pts = contorno(m, W, H), cx = W/2 + (m.x || 0), cy = H/2 + (m.y || 0);
  const a = rad(m.rot), ux = [Math.cos(a), Math.sin(a)], vx = [-Math.sin(a), Math.cos(a)];
  const S = 5.5 / K, trazo = 1.5 / K;
  const sobre = (su, sv) => [cx + ux[0] * su * (m.w || 0) / 2 + vx[0] * sv * (m.h || 0) / 2, cy + ux[1] * su * (m.w || 0) / 2 + vx[1] * sv * (m.h || 0) / 2];
  const cursor = (su, sv) => su && sv ? (su * sv > 0 ? "nwse-resize" : "nesw-resize") : su ? "ew-resize" : "ns-resize";
  const asas = CAJA.has(m.forma) ? [[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]] : m.forma === "espejo" ? [[0,-1],[0,1]] : [];
  // el asa del giro: encima (o debajo, si encima se sale del lienzo)
  const dist = 26 / K, alto = m.forma === "lineal" ? 0 : (m.h || 0) / 2;
  let giro = [cx - vx[0] * (alto + dist), cy - vx[1] * (alto + dist)], base = sobre(0, -1);
  if(giro[1] < 0 || giro[0] < 0 || giro[0] > W){ giro = [cx + vx[0] * (alto + dist), cy + vx[1] * (alto + dist)]; base = sobre(0, 1); }
  if(m.forma === "lineal") base = [cx, cy];
  const caja0 = CAJA.has(m.forma) ? sobre(-1, -1) : null;
  return (
    <div ref={caja} style={{position:"absolute",inset:0,transform:transformCss(c, tRel, k),zIndex:5,pointerEvents:"none"}}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{overflow:"visible",pointerEvents:m.forma === "libre" ? "auto" : "none",cursor:m.forma === "libre" ? "crosshair" : "default"}}
        onMouseDown={anadir} onClick={e=>e.stopPropagation()} onDoubleClick={e=>e.stopPropagation()}>
        <polygon points={pts.map(p=>p.join(",")).join(" ")} fill="rgba(212,175,55,0.08)" stroke="#D4AF37" strokeWidth={trazo} strokeDasharray={`${6/K} ${4/K}`}
          style={{pointerEvents:"auto",cursor:"move"}} onMouseDown={e=>arrastrar(e, "mover")}><title>Arrastra para moverla · Shift: fino · Alt: sin imán</title></polygon>
        {guias.xs.map((x, i)=><line key={"gx" + i} x1={x} x2={x} y1={-H} y2={2 * H} stroke="#f472b6" strokeWidth={trazo}/>)}
        {guias.ys.map((y, i)=><line key={"gy" + i} y1={y} y2={y} x1={-W} x2={2 * W} stroke="#f472b6" strokeWidth={trazo}/>)}
        {m.forma !== "libre" && <>
          <line x1={base[0]} y1={base[1]} x2={giro[0]} y2={giro[1]} stroke="#D4AF37" strokeWidth={trazo}/>
          <circle cx={giro[0]} cy={giro[1]} r={S * 1.1} fill="#D4AF37" stroke="#fff" strokeWidth={trazo} style={{pointerEvents:"auto",cursor:"grab"}}
            onMouseDown={e=>arrastrar(e, "giro")}><title>Girar · se pega a 0°, 90° y 180° (Shift: de 15° en 15°; Alt: libre)</title></circle>
        </>}
        {asas.map(([su, sv])=>{ const [x, y] = sobre(su, sv); return <rect key={su + "," + sv} x={x - S} y={y - S} width={2 * S} height={2 * S} fill="#fff" stroke="#D4AF37" strokeWidth={trazo}
          transform={`rotate(${m.rot || 0} ${x} ${y})`} style={{pointerEvents:"auto",cursor:cursor(su, sv)}} onMouseDown={e=>arrastrar(e, "lado", [su, sv])}>
          <title>{su && sv ? "Esquina" : "Lado"}: el de enfrente se queda fijo · Ctrl: desde el centro · Shift: fino · Alt: sin imán</title></rect>; })}
        {m.forma === "libre" && (m.puntos || []).map((p, i)=><circle key={i} cx={W/2 + p[0]} cy={H/2 + p[1]} r={S} fill="#fff" stroke="#D4AF37" strokeWidth={2/K}
            style={{pointerEvents:"auto",cursor:"grab"}} onMouseDown={e=>arrastrar(e, "punto", i)}
            onDoubleClick={e=>{ e.stopPropagation(); if((m.puntos || []).length > 3) cambiarClip({...c, mascara:{...m, puntos:m.puntos.filter((_, j)=>j !== i)}}); }}>
            <title>Punto {i + 1}: arrástralo (se pega a los bordes y a los otros puntos) · doble clic: quitarlo</title></circle>)}
        {caja0 && <text x={caja0[0] + 8 / K} y={caja0[1] + 18 / K} transform={`rotate(${m.rot || 0} ${caja0[0]} ${caja0[1]})`} fill="#D4AF37" fontSize={11 / K} fontFamily="ui-monospace, Consolas, monospace"
          style={{pointerEvents:"none",paintOrder:"stroke",stroke:"rgba(0,0,0,0.8)",strokeWidth:3 / K}}>{redondo(m.w)} × {redondo(m.h)}</text>}
      </svg>
    </div>);
}

// ---- un número escrito al píxel (Enter o al salir; ↑/↓ suben o bajan un paso, con Shift diez)
export function Num({ v, onCambiar, paso = 1, min, max, dec = 0, ancho = 66, title }) {
  const [txt, setTxt] = useState(null);
  const fmt = x => dec ? Number(x || 0).toFixed(dec) : String(Math.round(x || 0));
  const tope = x => Math.max(min ?? -Infinity, Math.min(max ?? Infinity, x));
  const leer = t => { const x = Number(String(t).replace(",", ".")); return t != null && String(t).trim() !== "" && !isNaN(x) ? x : null; };
  const aplicar = el => { const t = el ? el.value : txt; const x = t === fmt(v) ? null : leer(t); if(x != null) onCambiar(tope(x)); setTxt(null); };
  return <input className="rd-input" value={txt ?? fmt(v)} title={title}
    onChange={e=>setTxt(e.target.value)} onBlur={e=>aplicar(e.target)} onFocus={e=>e.target.select()}
    onKeyDown={e=>{ if(e.key === "Enter"){ aplicar(e.target); setTimeout(()=>e.target.blur(), 0); }
      else if(e.key === "Escape"){ setTxt(null); e.target.blur(); }
      else if(e.key === "ArrowUp" || e.key === "ArrowDown"){ e.preventDefault(); const b = leer(e.target.value) ?? v ?? 0;
        setTxt(null); onCambiar(tope(+(b + (e.key === "ArrowUp" ? 1 : -1) * paso * (e.shiftKey ? 10 : 1)).toFixed(4))); } }}
    style={{width:ancho,boxSizing:"border-box",padding:"3px 6px",fontFamily:"ui-monospace, Consolas, monospace",fontSize:11.5,textAlign:"right"}}/>;
}

// ---- las máscaras guardadas (chips: clic = ponerla; × = quitarla)
export function ChipsMascaras({ lista, onAplicar, onQuitar, nElegidos }) {
  if(!lista || !lista.length) return null;
  return (
    <div style={{display:"flex",flexDirection:"column",gap:5}}>
      <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}>TUS MÁSCARAS{nElegidos > 1 ? ` · se ponen en los ${nElegidos} elegidos` : ""}</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:4}}>
        {lista.map(x=><span key={x.id} style={{display:"inline-flex",alignItems:"center",gap:1}}>
          <button className="rd-chip" onClick={()=>onAplicar(x)} style={{display:"inline-flex",alignItems:"center",gap:5}}
            title={`${(FORMAS.find(f=>f[0] === (x.mascara || {}).forma) || [,"Máscara"])[1]}${x.transform ? " con el sitio y el tamaño del clip" : ""} · hecha en ${x.W}×${x.H}`}>{I.mascara}{x.nombre}</button>
          {onQuitar && <button className="rd-ico" style={{width:18,height:20}} title="Quitar esta máscara guardada"
            onClick={()=>{ if(window.confirm(`¿Quitar la máscara guardada «${x.nombre}»? (los vídeos que ya la llevan no cambian)`)) onQuitar(x.id); }}>{I.cerrar}</button>}
        </span>)}
      </div>
    </div>);
}

// ---- en propiedades: la pestaña Máscara
export function PanelMascara({ c, W, H, alGesto, cambiarClip, predef, onGuardarPredef, onQuitarPredef, onAplicarPredef, nElegidos = 1 }) {
  const m = c.mascara || null;
  const [nombre, setNombre] = useState("");
  const transformado = Object.entries(c.transform || {}).some(([k, v])=>v !== ({escala:1, x:0, y:0, rot:0, opacidad:1})[k]);
  const [conClip, setConClip] = useState(null);
  const conTrans = conClip ?? transformado;
  const poner = patch => cambiarClip({...c, mascara:{...m, ...patch}});
  const fila = { display:"flex", alignItems:"center", justifyContent:"space-between", gap:6 };
  const kicker = t => <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4,marginTop:2}}>{t}</div>;
  const campo = (et, v, f, o = {}) => <label key={et} style={{...fila,fontSize:12}} title={o.title}><span style={{color:"#bbb"}}>{et}</span>
    <span style={{display:"inline-flex",alignItems:"center",gap:4}}><Num v={v} onCambiar={f} paso={o.paso ?? 1} min={o.min} max={o.max} dec={o.dec || 0} ancho={o.ancho}/>
    <span style={{color:"#777",fontSize:10.5,width:16}}>{o.ud ?? "px"}</span></span></label>;
  const desl = (campoK, a, b, st) => <input type="range" min={a} max={b} step={st} value={m[campoK] ?? 0} onPointerDown={()=>alGesto("inicio")} onPointerUp={()=>alGesto("fin")}
    onChange={ev=>cambiarClip({...c, mascara:{...m, [campoK]:Number(ev.target.value)}}, true)}/>;
  // los bordes absolutos (px del lienzo desde arriba a la izquierda), sin contar el giro
  const cx = W/2 + ((m && m.x) || 0), cy = H/2 + ((m && m.y) || 0), w = (m && m.w) || 0, h = (m && m.h) || 0;
  const izq = cx - w/2, der = cx + w/2, arr = cy - h/2, aba = cy + h/2;
  const bordeX = (L, R) => { const a = Math.min(L, R - 4); poner({ w: Math.max(4, R - a), x: (a + R) / 2 - W/2 }); };
  const bordeY = (T, B) => { const a = Math.min(T, B - 4); poner({ h: Math.max(4, B - a), y: (a + B) / 2 - H/2 }); };
  const moverCentro = (nx, ny) => { const dx = nx - cx, dy = ny - cy; poner({ x: (m.x || 0) + dx, y: (m.y || 0) + dy, ...(m.puntos ? { puntos: m.puntos.map(p=>[p[0] + dx, p[1] + dy]) } : {}) }); };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      <ChipsMascaras lista={predef} onAplicar={onAplicarPredef} onQuitar={onQuitarPredef} nElegidos={nElegidos}/>
      {kicker("MÁSCARA")}
      <div style={{display:"grid",gridTemplateColumns:"repeat(3, 1fr)",gap:5}}>
        <button onClick={()=>cambiarClip({...c, mascara:null})} className={"rd-chip"+(!m ? " on" : "")} style={{padding:"6px 2px"}}>Ninguna</button>
        {FORMAS.map(([id, n])=><button key={id} onClick={()=>cambiarClip({...c, mascara: m ? {...nuevaMascara(id, W, H), x:m.x, y:m.y, w:m.w, h:m.h, rot:m.rot, difuminado:m.difuminado, invertir:m.invertir} : nuevaMascara(id, W, H)})}
          className={"rd-chip"+(m && m.forma===id ? " on" : "")} style={{padding:"6px 2px"}}>{n}</button>)}
      </div>
      {m && <>
        <div style={{fontSize:11,color:"#888",lineHeight:1.5}}>{m.forma === "libre"
          ? "En el visor: clic para meter un punto en el lado más cercano, arrastra los puntos (se pegan a los bordes y a los demás puntos) y doble clic en uno para quitarlo."
          : "En el visor: arrastra el contorno para moverla, los cuadrados para mover cada lado o esquina (el de enfrente se queda) y el punto redondo para girarla."}
          {" "}Shift: fino · Ctrl: desde el centro · Alt: sin imán.</div>
        {kicker("SITIO · PX DEL LIENZO, DESDE ARRIBA A LA IZQUIERDA")}
        {m.forma !== "lineal" && m.forma !== "espejo" && campo("Centro X", cx, v=>moverCentro(v, cy))}
        {campo(m.forma === "lineal" ? "Altura de la línea" : "Centro Y", cy, v=>moverCentro(cx, v))}
        {CAJA.has(m.forma) && <>
          {campo("Ancho", w, v=>poner({ w: Math.max(4, v) }), { min: 4 })}
          {campo("Alto", h, v=>poner({ h: Math.max(4, v) }), { min: 4 })}
          <div style={{fontSize:11,color:"#999",marginTop:2}}>Bordes{Math.abs(m.rot || 0) > 0.01 ? " (sin contar el giro)" : ""}</div>
          {campo("Izquierda", izq, v=>bordeX(v, der))}
          {campo("Derecha", der, v=>bordeX(izq, v))}
          {campo("Arriba", arr, v=>bordeY(v, aba))}
          {campo("Abajo", aba, v=>bordeY(arr, v))}
          <div style={{display:"flex",gap:5,flexWrap:"wrap"}}>
            <button className="rd-btn" style={{padding:"4px 8px",fontSize:11.5}} onClick={()=>poner({ x: 0, y: 0 })}>Centrar</button>
            <button className="rd-btn" style={{padding:"4px 8px",fontSize:11.5}} onClick={()=>poner({ x: 0, w: W })} title="De borde a borde en horizontal">Todo el ancho</button>
            <button className="rd-btn" style={{padding:"4px 8px",fontSize:11.5}} onClick={()=>poner({ y: 0, h: H })} title="De arriba abajo">Todo el alto</button>
          </div>
        </>}
        {m.forma === "espejo" && <>
          {campo("Grosor", h, v=>poner({ h: Math.max(4, v) }), { min: 4 })}
          {campo("Borde de arriba", arr, v=>bordeY(v, aba))}
          {campo("Borde de abajo", aba, v=>bordeY(arr, v))}
        </>}
        {m.forma === "libre" && <>
          <div style={{fontSize:11,color:"#999",marginTop:2}}>Puntos ({(m.puntos || []).length})</div>
          <div style={{display:"flex",flexDirection:"column",gap:3,maxHeight:200,overflowY:"auto"}}>
            {(m.puntos || []).map((p, i)=><div key={i} style={{display:"flex",alignItems:"center",gap:4,fontSize:11.5}}>
              <span style={{width:18,color:"#777"}}>{i + 1}</span>
              <Num v={W/2 + p[0]} ancho={62} onCambiar={v=>poner({ puntos: m.puntos.map((q, j)=>j === i ? [v - W/2, q[1]] : q) })} title="X"/>
              <Num v={H/2 + p[1]} ancho={62} onCambiar={v=>poner({ puntos: m.puntos.map((q, j)=>j === i ? [q[0], v - H/2] : q) })} title="Y"/>
              <button className="rd-ico" style={{width:20,height:20}} disabled={m.puntos.length <= 3} title="Quitar este punto"
                onClick={()=>poner({ puntos: m.puntos.filter((_, j)=>j !== i) })}>{I.cerrar}</button>
            </div>)}
          </div>
        </>}
        {kicker("FORMA")}
        {campo("Giro", m.rot || 0, v=>poner({ rot: +giroNormal(v).toFixed(1) }), { paso: 0.5, dec: 1, ud: "°" })}
        {desl("rot", -180, 180, 0.5)}
        {m.forma === "redondeado" && <>{campo("Redondeo", Math.round((m.radio ?? 0.25) * 100), v=>poner({ radio: Math.max(0, Math.min(1, v / 100)) }), { min: 0, max: 100, ud: "%" })}{desl("radio", 0, 1, 0.01)}</>}
        {campo("Difuminado del borde", m.difuminado || 0, v=>poner({ difuminado: Math.max(0, v) }), { min: 0, max: 400, paso: 1 })}
        {desl("difuminado", 0, 200, 1)}
        <label style={{...fila,fontSize:12,cursor:"pointer"}}><span>Invertir (se ve lo de fuera)</span><input type="checkbox" checked={!!m.invertir} onChange={e=>poner({ invertir: e.target.checked })}/></label>
        {onGuardarPredef && <div style={{display:"flex",flexDirection:"column",gap:5,borderTop:"1px solid #262626",paddingTop:8}}>
          {kicker("GUARDAR COMO PREDEFINIDA")}
          <div style={{display:"flex",gap:5}}>
            <input value={nombre} onChange={e=>setNombre(e.target.value)} placeholder="Nombre (p. ej. «Cámara arriba»)" className="rd-input" style={{flex:1,minWidth:0,padding:"4px 7px"}}
              onKeyDown={e=>{ if(e.key === "Enter" && nombre.trim()){ onGuardarPredef(nombre.trim(), conTrans); setNombre(""); } }}/>
            <button className="rd-btn" style={{padding:"4px 8px"}} disabled={!nombre.trim()} onClick={()=>{ onGuardarPredef(nombre.trim(), conTrans); setNombre(""); }}>{I.guardar} Guardar</button>
          </div>
          <label style={{...fila,fontSize:11.5,cursor:"pointer",color:"#bbb"}} title="Además de la máscara, el sitio, el tamaño y el giro del clip (para encuadres como la cámara arriba)">
            <span>Con el sitio y el tamaño del clip</span><input type="checkbox" checked={conTrans} onChange={e=>setConClip(e.target.checked)}/></label>
          <div style={{fontSize:10.5,color:"#777",lineHeight:1.45}}>Sale arriba, en «Tus máscaras», en cualquier vídeo: un clic y se pone. Con el mismo nombre, se reemplaza.</div>
        </div>}
      </>}
    </div>);
}
