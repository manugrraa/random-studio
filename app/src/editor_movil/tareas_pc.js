/* (7-12, fase M4 del editor en el MÓVIL) LO QUE SOLO HACE EL PC, PEDIDO DESDE EL MÓVIL: las cuentas que cambian el
 * proyecto, con la MISMA lógica que el editor del PC (src/editor/RandomEditor.jsx: generarSubs → M.ponerSubtitulos,
 * quitarAire → M.quitarAire, meterVoz, meter (audio), meterEfecto, seguirCara y SeccionVoz). Las usa src/movil_pc.js
 * (la ventana principal del PC, de fondo) después de lanzar el clon; aquí no hay nada de interfaz.
 * Si cambia una de esas funciones del PC, hay que cambiar también su copia de aquí. */
import * as M from "../editor/modelo";

/** Lo mismo que «cambiar» del editor: rejilla, orden y lo conectado a la principal. */
export const normal = (p0, p1) => M.aplicarCambio(p0, p1);           // (22-12: el mismo recorrido, con enlazados y subtítulos)

/** La clave de un sonido de la biblioteca en el catálogo del móvil: por su nombre y carpeta (no por la ruta, que cambia
 *  de un PC a otro). Dos hash de 32 bits juntos: sin choques en unos miles de sonidos. */
export function claveSonido(tipo, m) {
  const s = tipo + "|" + (m.carpeta || "") + "|" + m.nombre;
  let a = 2166136261, b = 5381;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = (Math.imul(b, 33) + c) | 0; }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

/** El catálogo para el móvil (sin rutas): voces, música, efectos de sonido y efectos visuales. */
export function catalogo(biblio, voces, efectos) {
  const b = biblio || {};
  return {
    v: 1,
    voces: voces && voces.disponible ? (voces.voces || []).map(v => ({ id: v.id, nombre: v.nombre, que: v.que, rapida: !!v.rapida })) : [],
    musica: (b.musica || []).map(m => [claveSonido("musica", m), m.nombre, m.categoria || "", Math.round((m.dur || 0) * 10) / 10, m.segura ? 1 : 0]),
    sfx: (b.sfx || []).map(m => [claveSonido("sfx", m), m.nombre, m.categoria || "", Math.round((m.dur || 0) * 100) / 100]),
    generos: b.generos || [], categorias_sfx: b.categorias_sfx || [],
    efectos: ((efectos && efectos.efectos) || []).map(e => ({ id: e.id, nombre: e.nombre, dur: e.dur, desc: e.desc || "", sfx: !!e.sfx })),
  };
}

/** Un audio (voz, música o efecto de sonido) en una pista de audio, en `en` (como meter/meterVoz del PC). */
export function meterAudio(p, m, en, extra) {
  const c = { id: M.uid(), ruta: m.ruta, nombre: m.nombre, desde: 0, hasta: m.dur, dur_src: m.dur, en: Math.max(0, en || 0), vol: 1, silencio: false, ...(extra || {}) };
  return normal(p, { ...p, pistas: M.colocarAudio(p.pistas, c, null) });
}

/** Un efecto visual en la pista «Efectos» (y su sonido aparte, si se quiere), como meterEfecto del PC. */
export function meterEfecto(p, e, r, conSonido, en) {
  const t0 = Math.max(0, en || 0);
  const c = { id: M.uid(), ruta: r.ruta, nombre: e.nombre, efecto: e.id, desde: 0, hasta: r.dur, dur_src: r.dur, en: t0, vol: 0, silencio: true };
  let ps = p.pistas, hay = ps.find(x => x.tipo === "video" && x.nombre === "Efectos"), id;
  if (hay) id = hay.id; else { const n = { ...M.nuevaPistaVideo(ps), nombre: "Efectos" }; const i = ps.findIndex(x => x.tipo === "video"); ps = [...ps.slice(0, i), n, ...ps.slice(i)]; id = n.id; }
  ps = M.colocar(ps, c, id, "video");
  if (conSonido && e.sfx) ps = M.colocarAudio(ps, { id: M.uid(), ruta: e.sfx, nombre: e.sfx_nombre, desde: 0, hasta: e.sfx_dur || 1.5, dur_src: e.sfx_dur || 1.5, en: t0, vol: 1, silencio: false }, null);
  return normal(p, { ...p, pistas: ps });
}

/** Cambiar un clip (por su id) en el proyecto. */
export function cambiarClipEn(p, id, f) {
  return { ...p, pistas: p.pistas.map(pi => !pi.clips.some(c => c.id === id) ? pi : { ...pi, clips: pi.clips.map(c => c.id === id ? f(c) : c) }) };
}

/** Seguir o encuadrar la cara (la cuenta de seguirCara del PC): r = lo que devuelve «redcara». */
export function caraEnClip(c, r, W, H, { px, py, modo, escala }) {
  let ps = r.puntos || [];
  const sw = r.ancho, sh = r.alto;
  if (!sw || !sh) throw new Error("No sé el tamaño de ese vídeo");
  if (!ps.length) throw new Error("No se ve ninguna cara en este clip");
  const f = Math.min(W / sw, H / sh);
  if (modo === "fijo") { const ys = ps.map(x => x[2]).sort((a, b) => a - b), xs = ps.map(x => x[1]).sort((a, b) => a - b);
    ps = [[c.desde, xs[Math.floor(xs.length / 2)], ys[Math.floor(0.65 * (ys.length - 1))]]]; }
  const pos = (xf, yf, S) => { const dw = sw * f * S, dh = sh * f * S;
    const lx = dw >= W - 0.5 ? (dw - W) / 2 : Infinity, ly = dh >= H - 0.5 ? (dh - H) / 2 : Infinity;
    const X = px * W - W / 2 - (xf - 0.5) * dw, Y = py * H - H / 2 - (yf - 0.5) * dh;
    return { X: Math.max(-lx, Math.min(lx, X)), Y: Math.max(-ly, Math.min(ly, Y)), ok: Math.abs(X) <= lx + 1 && Math.abs(Y) <= ly + 1 }; };
  let S = escala;
  if (!S) { S = 1.4; for (let s = 1; s <= 1.4001; s += 0.01) if (ps.filter(([, x, y]) => pos(x, y, s).ok).length >= Math.ceil(0.8 * ps.length)) { S = s; break; } }
  S = +S.toFixed(3);
  const kf = { ...(c.kf || {}) };
  delete kf.escala; delete kf.x; delete kf.y;
  let clip;
  if (ps.length === 1) { const p0 = pos(ps[0][1], ps[0][2], S);
    clip = { ...c, transform: { ...(c.transform || {}), escala: S, x: +p0.X.toFixed(1), y: +p0.Y.toFixed(1) }, kf };
  } else {
    const kx = [], ky = [];
    ps.forEach(([st, x, y]) => { const rel = +((st - c.desde) / M.vel(c)).toFixed(4), p0 = pos(x, y, S);
      kx.push([rel, +p0.X.toFixed(1), "lineal"]); ky.push([rel, +p0.Y.toFixed(1), "lineal"]); });
    clip = { ...c, transform: { ...(c.transform || {}), escala: S }, kf: { ...kf, x: kx, y: ky } };
  }
  const nada = r.vistos < r.pedidos * 0.5;
  return { clip, resumen: (modo === "fijo" ? "Encuadrado" : "Siguiendo la cara") + ": ampliación " + Math.round(S * 100) + " %" + (nada ? " (solo se vio la cara en " + r.vistos + " de " + r.pedidos + " momentos)" : "") };
}
