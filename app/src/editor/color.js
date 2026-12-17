/* RandomEditor · COLOR y FILTROS (31/10, él: "una pestaña en propiedades para ajustar el color del visual,
   con todas las opciones posibles: exposición, saturación, gamma..."; "filtros como los de CapCut: uso
   «Intenso» para el concesionario; busca filtros predefinidos y crea los que veas").
   Las MISMAS fórmulas que clon/color.py (la exportación):
     1) matriz de entrada: exposición (×2^EV), temperatura y tinte (ganancia por canal)
     2) curva de tonos (tabla de 256 por canal): negros, blancos, brillo, gamma, contraste, sombras, luces
     3) matriz de salida: saturación, vivacidad y tono (las de CSS: saturate y hue-rotate)
   En la previsualización es un filtro SVG (lo pinta la gráfica); al exportar, ffmpeg con la misma tabla. */

export const AJUSTES = [
  ["exposicion","Exposición",-3,3,0.05,v=>(v>0?"+":"")+v.toFixed(2)+" EV"], ["brillo","Brillo",-100,100,1], ["contraste","Contraste",-100,100,1],
  ["gamma","Gamma",0.3,3,0.01,v=>v.toFixed(2)], ["luces","Luces",-100,100,1], ["sombras","Sombras",-100,100,1],
  ["blancos","Blancos",-100,100,1], ["negros","Negros",-100,100,1], ["saturacion","Saturación",-100,100,1],
  ["vivacidad","Vivacidad",-100,100,1], ["temperatura","Temperatura",-100,100,1], ["tinte","Tinte",-100,100,1], ["tono","Tono",-180,180,1,v=>v+"°"],
];
export const COLOR0 = { exposicion:0, brillo:0, contraste:0, gamma:1, luces:0, sombras:0, blancos:0, negros:0, saturacion:0, vivacidad:0, temperatura:0, tinte:0, tono:0 };

// los filtros: un juego de ajustes; la intensidad los escala (100 % = tal cual)
export const FILTROS = {
  intenso:   { nombre:"Intenso",      color:{ contraste:22, saturacion:30, vivacidad:20, luces:-10, sombras:8, temperatura:4 } },
  vivo:      { nombre:"Vivo",         color:{ saturacion:40, vivacidad:30, contraste:10, brillo:4 } },
  calido:    { nombre:"Cálido",       color:{ temperatura:35, tinte:6, saturacion:8, brillo:3 } },
  frio:      { nombre:"Frío",         color:{ temperatura:-35, tinte:-4, contraste:6 } },
  cine:      { nombre:"Cine",         color:{ contraste:28, saturacion:-12, temperatura:-8, negros:12, luces:-14, sombras:-6 } },
  dramatico: { nombre:"Dramático",    color:{ contraste:45, saturacion:-25, exposicion:-0.2, luces:-20, sombras:-15 } },
  brillante: { nombre:"Brillante",    color:{ exposicion:0.35, brillo:10, sombras:15, saturacion:10 } },
  noche:     { nombre:"Noche",        color:{ exposicion:-0.5, temperatura:-30, saturacion:-20, contraste:15 } },
  retro:     { nombre:"Retro",        color:{ negros:25, blancos:-12, saturacion:-25, temperatura:22, tinte:8, contraste:-10 } },
  bn:        { nombre:"Blanco y negro", color:{ saturacion:-100, contraste:20 } },
  bn_suave:  { nombre:"B/N suave",    color:{ saturacion:-100, contraste:-10, negros:15 } },
  pastel:    { nombre:"Pastel",       color:{ saturacion:-30, brillo:15, negros:20, contraste:-15 } },
  // 1/11 (Carental): el «Intenso» de CapCut MEDIDO en sus vídeos; intensidad como en CapCut (Carental usa el 50 %).
  // Al exportar va su LUT 3D medida (clon/color.py, CUBOS); esto es la aproximación de la previsualización
  intenso_capcut: { nombre:"Intenso CapCut", color:{ exposicion:0.1, brillo:25.5, contraste:-8.4, luces:-50.1, sombras:-126.7, blancos:-1.8, negros:-25.1, saturacion:31.6, temperatura:-38.2, tinte:-36 } },
};

// el color final de un clip: sus ajustes + su filtro (con su intensidad)
export function colorDe(c) {
  const out = {...COLOR0, ...(c.color || {})};
  const f = c.filtro && FILTROS[c.filtro.id];
  if(f){ const k = c.filtro.intensidad ?? 1; for(const [x, v] of Object.entries(f.color)) out[x] = (out[x] ?? 0) + v * k; }
  return out;
}
export const conColor = c => { const x = colorDe(c); return Object.keys(COLOR0).some(k=>Math.abs(x[k] - COLOR0[k]) > 1e-6); };

const cl = x => Math.max(0, Math.min(1, x));
export function curva(x, e) {
  const lo = -e.negros / 100 * 0.15, hi = 1 - e.blancos / 100 * 0.15;
  x = cl((x - lo) / Math.max(1e-4, hi - lo));
  x = Math.pow(x, Math.pow(2, -e.brillo / 100));
  x = Math.pow(x, 1 / Math.max(0.05, e.gamma));
  x = cl(0.5 + (x - 0.5) * (1 + e.contraste / 100));
  x = cl(x + e.sombras / 100 * 0.5 * Math.pow(1 - x, 2) * x);
  x = cl(x + e.luces / 100 * 0.5 * x * x * (1 - x));
  return x;
}
export const tabla = (e, n = 256) => Array.from({length:n}, (_, i)=>+curva(i / (n - 1), e).toFixed(5));

// matrices 3x3
export function entrada(e) {
  const g = Math.pow(2, e.exposicion), t = e.temperatura / 100, ti = e.tinte / 100;
  return [g * (1 + 0.2 * t), 0, 0,  0, g * (1 - 0.15 * ti), 0,  0, 0, g * (1 - 0.2 * t)];
}
const mul = (a, b) => [0,1,2].flatMap(i=>[0,1,2].map(j=>a[i*3]*b[j] + a[i*3+1]*b[3+j] + a[i*3+2]*b[6+j]));
export function salida(e) {
  const s = Math.max(0, (1 + e.saturacion / 100) * (1 + e.vivacidad / 200));
  const sat = [0.213 + 0.787*s, 0.715 - 0.715*s, 0.072 - 0.072*s,  0.213 - 0.213*s, 0.715 + 0.285*s, 0.072 - 0.072*s,  0.213 - 0.213*s, 0.715 - 0.715*s, 0.072 + 0.928*s];
  const a = e.tono * Math.PI / 180, co = Math.cos(a), si = Math.sin(a);
  const hue = [0.213 + co*0.787 - si*0.213, 0.715 - co*0.715 - si*0.715, 0.072 - co*0.072 + si*0.928,
               0.213 - co*0.213 + si*0.143, 0.715 + co*0.285 + si*0.140, 0.072 - co*0.072 - si*0.283,
               0.213 - co*0.213 - si*0.787, 0.715 - co*0.715 + si*0.715, 0.072 + co*0.928 + si*0.072];
  return mul(hue, sat);
}
const fila = m => [0,1,2].map(i=>`${m[i*3].toFixed(5)} ${m[i*3+1].toFixed(5)} ${m[i*3+2].toFixed(5)} 0 0`).join(" ") + " 0 0 0 1 0";

// el filtro SVG (para la previsualización)
/* (16/11, fase 4: fluidez) en CACHÉ: el perfil de CPU sacó que el visor recalculaba la curva de 256 puntos de cada clip con
   color en cada fotograma al arrastrar o mover la vara (lo que más tiempo se comía). Solo se rehace si cambia su color. */
const CACHE_FILTROS = new Map();
export function svgFiltro(id, c) {
  const e = colorDe(c), k = id + "|" + JSON.stringify(e);
  const ya = CACHE_FILTROS.get(k); if(ya) return ya;
  if(CACHE_FILTROS.size > 2000) CACHE_FILTROS.clear();
  const s = svgFiltroCalc(id, e);
  CACHE_FILTROS.set(k, s);
  return s;
}
function svgFiltroCalc(id, e) {
  const t = tabla(e, 256).join(" ");
  return `<filter id="${id}" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1">`
    + `<feColorMatrix type="matrix" values="${fila(entrada(e))}"/>`
    + `<feComponentTransfer><feFuncR type="table" tableValues="${t}"/><feFuncG type="table" tableValues="${t}"/><feFuncB type="table" tableValues="${t}"/></feComponentTransfer>`
    + `<feColorMatrix type="matrix" values="${fila(salida(e))}"/></filter>`;
}

/* 15-12 (él: «quiero ponerle un filtro de borroso, de desenfoque, a un par de clips, pero no puedo; que crees los filtros»):
   los EFECTOS del clip (`c.fx`): desenfoque (px del lienzo), nitidez, viñeta y grano (0-100) y voltear. Lo mismo al exportar
   (clon/random_editor.py › _fx: gblur, unsharp, noise, vignette, hflip/vflip). Aquí: el desenfoque es un blur() de CSS y la
   nitidez, la viñeta y el grano, un filtro SVG (aproximado: misma ley de la viñeta, cos⁴, que el vignette de ffmpeg). */
export const FX0 = { desenfoque:0, nitidez:0, vineta:0, grano:0, voltear_h:false, voltear_v:false,
  // 17-12: temblor (ver modelo.js › temblorEn) y COLOR animable (él: «que el color también se pueda animar, para el típico
  // efecto de Triggered: se va poniendo más roja la pantalla y va temblando más»)
  temblor:0, temblor_vel:12, brillo:0, contraste:0, saturacion:0, tinte:0, tinte_color:"#ff1e1e" };
// los que se animan con ◆ y van en el filtro SVG
const FX_SVG = ["nitidez","vineta","grano","brillo","contraste","saturacion","tinte"];
/* 17-12: el COLOR de los efectos, igual que ffmpeg al exportar (clon/random_editor.py › _fx):
   brillo, contraste y saturación = el filtro «eq» (Y' = k·(Y−0,5)+0,5+b, U/V × s; Y con los pesos 0,299/0,587/0,114):
   en RGB, R' = s·R + (k−s)·Y + 0,5·(1−k) + b. Brillo ±100 → b ±0,5; contraste ±100 → k 0…2; saturación −100…+200 → s 0…3.
   El TINTE (0-100 y su color) = colorchannelmixer: R' = (1−a)·R + a·rojo·Y (lo mismo en G y B): a 100, la imagen en ese color. */
const PESOS = [0.299, 0.587, 0.114];
export function matrizEq(br, co, sa) {
  const b = br / 200, k = 1 + co / 100, s2 = Math.max(0, 1 + sa / 100), d = k - s2, o = 0.5 * (1 - k) + b;
  return [0,1,2].map(i=>[0,1,2].map(j=>(i === j ? s2 : 0) + d * PESOS[j]).concat([0, o]));
}
export const rgbDe = h => { const m = /^#?([0-9a-f]{6})$/i.exec(h || ""); const n = m ? parseInt(m[1], 16) : 0xff1e1e; return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
export function matrizTinte(cant, hex) {
  const a = Math.max(0, Math.min(1, cant / 100)), col = rgbDe(hex);
  return [0,1,2].map(i=>[0,1,2].map(j=>(i === j ? 1 - a : 0) + a * col[i] * PESOS[j]).concat([0, 0]));
}
const filaM = m => m.map(r=>r.map(x=>x.toFixed(5)).join(" ")).join(" ") + " 0 0 0 1 0";
export const conFx = c => { const f = c && c.fx; return !!(f && Object.keys(FX0).some(k=>f[k] && f[k] !== FX0[k])) || Object.keys((c && c.kf) || {}).some(k=>k.startsWith("fx_")); };
export const conFxSvg = c => { const f = (c && c.fx) || {}, kf = (c && c.kf) || {};
  return FX_SVG.some(k=>Math.abs(f[k] || 0) > 1e-9 || (kf["fx_" + k] || []).length); };
// (16-12) ¿lleva puntos (fotogramas clave) en alguno de los efectos del filtro SVG?
export const fxSvgAnimado = c => { const kf = (c && c.kf) || {}; return FX_SVG.some(k=>(kf["fx_" + k] || []).length); };
export const FX_ANIMABLES = FX_SVG;
const CACHE_FX = new Map();
export function svgFx(id, c, W, H) {
  const f = c.fx || {}, k = id + "|" + JSON.stringify([f.nitidez, f.vineta, f.grano, f.brillo, f.contraste, f.saturacion, f.tinte, f.tinte_color, W, H]);
  const ya = CACHE_FX.get(k); if(ya) return ya;
  if(CACHE_FX.size > 500) CACHE_FX.clear();
  let s = `<filter id="${id}" color-interpolation-filters="sRGB" primitiveUnits="objectBoundingBox" x="0" y="0" width="1" height="1">`, ult = "SourceGraphic";
  // (17-12) el color de los efectos, primero (como al exportar: eq y luego el tinte)
  if(Math.abs(f.brillo || 0) > 1e-9 || Math.abs(f.contraste || 0) > 1e-9 || Math.abs(f.saturacion || 0) > 1e-9){
    s += `<feColorMatrix in="${ult}" type="matrix" values="${filaM(matrizEq(f.brillo || 0, f.contraste || 0, f.saturacion || 0))}" result="eq"/>`; ult = "eq"; }
  if((f.tinte || 0) > 1e-9){ s += `<feColorMatrix in="${ult}" type="matrix" values="${filaM(matrizTinte(f.tinte, f.tinte_color))}" result="ti"/>`; ult = "ti"; }
  const n = (f.nitidez || 0) / 100;
  if(n > 0){ const a = (n * 1.5 / 4).toFixed(4), c0 = (1 + 4 * a).toFixed(4);
    s += `<feConvolveMatrix in="${ult}" order="3" kernelMatrix="0 -${a} 0 -${a} ${c0} -${a} 0 -${a} 0" preserveAlpha="true" result="ni"/>`; ult = "ni"; }
  const g = (f.grano || 0) / 100;
  if(g > 0){ s += `<feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3" result="tu"/>`
    + `<feColorMatrix in="tu" type="matrix" values="0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0.33 0.33 0.33 0 0 0 0 0 0 1" result="tg"/>`
    + `<feComposite in="${ult}" in2="tg" operator="arithmetic" k1="0" k2="1" k3="${(g * 0.6).toFixed(3)}" k4="${(-g * 0.3).toFixed(3)}" result="gr"/>`; ult = "gr"; }
  const v = (f.vineta || 0) / 100;
  if(v > 0){ const ang = v * Math.PI / 2, R = Math.hypot(W / 2, H / 2);
    const stops = Array.from({length:9}, (_, i)=>{ const d = i / 8, fac = Math.pow(Math.max(0, Math.cos(ang * d)), 4); return `<stop offset='${d}' stop-color='black' stop-opacity='${(1 - fac).toFixed(3)}'/>`; }).join("");
    const img = `<svg xmlns='http://www.w3.org/2000/svg' width='${W}' height='${H}' viewBox='0 0 ${W} ${H}' preserveAspectRatio='none'><defs><radialGradient id='g' gradientUnits='userSpaceOnUse' cx='${W/2}' cy='${H/2}' r='${R.toFixed(1)}'>${stops}</radialGradient></defs><rect width='${W}' height='${H}' fill='white'/><rect width='${W}' height='${H}' fill='url(#g)'/></svg>`;
    s += `<feImage href="data:image/svg+xml;utf8,${img.replace(/</g, "%3C").replace(/>/g, "%3E").replace(/#/g, "%23")}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="vi"/>`
      + `<feBlend in="${ult}" in2="vi" mode="multiply" result="vb"/>`; ult = "vb"; }
  s += `<feComposite in="${ult}" in2="SourceGraphic" operator="in"/></filter>`;
  CACHE_FX.set(k, s);
  return s;
}
