/* (5-12-2026, Manu: «si tengo 4 de anime, 4 virales, 4 de miedo y 4 aleatorios, que se repartan para que no coincidan en
 * la misma categoría en el mismo día; si hay muchos de una y se tienen que repetir, no pasa nada»)
 * LA CATEGORÍA DE CADA SHORT DE RANDOMHISTORIAS, para repartir los propuestos del calendario (planYt).
 *  - Sale de su idea (la copia de ideas de la nube, la misma en el PC y en el móvil): por la historia (`historia_id` de
 *    Terminadas = `idea.historia`; si no, por el nombre sin el número) o, si no, por el título.
 *  - Dos niveles: `p` (la categoría que se reparte: viral, anime, miedo o aleatoria; las que vienen de un viral son
 *    «viral») y `t` (el tipo de su idea: anime, miedo o aleatoria, también en las virales). Sin idea: p = t = "".
 *  - Se guarda en este equipo (rh_yt_cats) y se refresca al abrir YouTube / Calendario (como mucho cada 10 min, y solo
 *    se baja la copia si cambió su fecha). */
import { fechaIdeasNube, leerIdeasNube } from "./ideas_nube";

export const CATS_YT = {
  viral: { txt: "Viral", color: "#fb923c" },
  anime: { txt: "Anime", color: "#F472B6" },
  miedo: { txt: "Miedo", color: "#A78BFA" },
  aleatoria: { txt: "Aleatoria", color: "#38BDF8" },
};
const TIPOS = ["anime", "miedo", "aleatoria"];
/** El tipo de una idea (las de antes no lo llevan: si hablan de un anime, son anime). Lo usa también historias.jsx. */
export const tipoIdeaBase = (i) => (i && TIPOS.includes(i.tipo)) ? i.tipo
  : (/\banime\b|naruto|dragon ball|one piece|demon slayer|jujutsu|titan|death note|pok[eé]mon/i.test([i && i.fundamento, i && i.resumen, i && i.visual].join(" ")) ? "anime" : "");

const K = "rh_yt_cats";
const norm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/^\d+\s*[-_.]\s*/, "").replace(/[^a-z0-9]+/g, " ").trim();
const slug = (h) => String(h || "").replace(/^\d+_/, "");
const leer = () => { try { const j = JSON.parse(localStorage.getItem(K) || "null"); if (j && j.h && j.n) return j; } catch (e) {} return { h: {}, s: {}, n: {}, fecha: 0, mirado: 0 }; };
let _m = leer(), _corre = null;
const NADA = Object.freeze({ p: "", t: "" });

/** La categoría de una fila de Terminadas: { p, t }. */
export function categoriaShort(fila) {
  if (!fila) return NADA;
  const v = (fila.historia_id && (_m.h[fila.historia_id] || _m.s[slug(fila.historia_id)])) || _m.n[norm(fila.nombre)];
  return v ? { p: v[0], t: v[1] } : NADA;
}
export const hayCategoriasYt = () => Object.keys(_m.h).length + Object.keys(_m.n).length > 0;

/** Rehace el mapa con la lista de ideas. Devuelve true si cambió algo. */
export function ponerIdeasCategorias(ideas, fecha) {
  const h = {}, s = {}, n = {};
  for (const i of ideas || []) {
    if (!i) continue;
    const t = tipoIdeaBase(i), p = (i.viralId || i.viral) ? "viral" : t;
    if (!p) continue;
    const v = [p, t];
    if (i.historia) { h[i.historia] = v; if (slug(i.historia) && !s[slug(i.historia)]) s[slug(i.historia)] = v; }
    if (i.titulo && !n[norm(i.titulo)]) n[norm(i.titulo)] = v;
  }
  const antes = JSON.stringify([_m.h, _m.s, _m.n]), nuevo = { h, s, n, fecha: fecha || Date.now(), mirado: Date.now() };
  const cambio = antes !== JSON.stringify([h, s, n]);
  _m = nuevo;
  try { localStorage.setItem(K, JSON.stringify(_m)); } catch (e) {}
  if (cambio) { try { window.dispatchEvent(new Event("rs-yt-cats")); } catch (e) {} }
  return cambio;
}

/** Trae las categorías de la copia de ideas de la nube. Sin `forzar`, como mucho cada 10 min y solo si cambió su fecha. */
export function refrescarCategoriasYt(forzar) {
  if (_corre) return _corre;
  if (!forzar && Date.now() - (_m.mirado || 0) < 10 * 60000) return Promise.resolve(false);
  _corre = (async () => {
    if (!forzar && _m.fecha) {
      const f = await fechaIdeasNube().catch(() => 0);
      if (f && f === _m.fecha) { _m.mirado = Date.now(); try { localStorage.setItem(K, JSON.stringify(_m)); } catch (e) {} return false; }
    }
    const nube = await leerIdeasNube();
    return ponerIdeasCategorias(nube.ideas, nube.fecha);
  })().catch(() => false).finally(() => { _corre = null; });
  return _corre;
}

/* EL REPARTO (planYt): los Shorts sin hora, hueco a hueco en orden, eligiendo para cada hueco el que menos repite:
 *   1) su categoría (p) en ese mismo día (contando lo ya programado/publicado ese día y lo movido a mano),
 *   2) su tipo (t) en ese día (un viral de anime y un anime el mismo día, mejor no),
 *   3) la categoría del hueco anterior (para no encadenar dos iguales de un día al siguiente);
 * a igualdad, la categoría a la que le quedan más (así la que abunda se reparte un día por cada uno y no se amontona al
 * final) y luego el más antiguo. Si hay muchos de una, se repiten: el coste solo ordena, nunca deja un hueco vacío. */
export function repartirPorCategoria(sinHora, libres, fijos, diaDe, catDe) {
  const usos = new Map();
  const uso = (t) => { const k = diaDe(t); if (!usos.has(k)) usos.set(k, { p: {}, t: {} }); return usos.get(k); };
  const apuntar = (c, t) => { const u = uso(t); u.p[c.p] = (u.p[c.p] || 0) + 1; if (c.t) u.t[c.t] = (u.t[c.t] || 0) + 1; };
  const marcas = [];                                         // [t, p] de lo que ya tiene hora (para «el hueco anterior»)
  for (const f of fijos) { const c = catDe(f); apuntar(c, f.cuando); marcas.push([f.cuando, c.p]); }
  const quedan = sinHora.slice(), resto = {};
  for (const i of quedan) { const p = catDe(i).p; resto[p] = (resto[p] || 0) + 1; }
  const out = [];
  for (const t of libres) {
    if (!quedan.length) break;
    let previa = null, tp = -Infinity;
    for (const [m, p] of marcas) if (m < t && m > tp) { tp = m; previa = p; }
    const u = uso(t);
    let mejor = 0, mc = null;
    for (let k = 0; k < quedan.length; k++) {
      const c = catDe(quedan[k]);
      const coste = (u.p[c.p] || 0) * 100 + (c.t ? (u.t[c.t] || 0) : 0) * 10 + (previa !== null && previa === c.p ? 1 : 0);
      if (!mc || coste < mc[0] || (coste === mc[0] && resto[c.p] > mc[1])) { mc = [coste, resto[c.p]]; mejor = k; }
    }
    const i = quedan.splice(mejor, 1)[0], c = catDe(i);
    apuntar(c, t); marcas.push([t, c.p]); resto[c.p]--;
    out.push([i, t]);
  }
  /* 2.ª pasada: el hueco a hueco gasta pronto las variadas y deja la que abunda amontonada al final (8 de miedo + 2 + 2:
   * los días 3 y 4 con 3 de miedo). Se cambian de día dos propuestos mientras baje la cuenta de repetidos (la suma, por
   * día, de categoría² ×100 y tipo² ×10): así quedan 2 de miedo cada día. Solo cambios que mejoran: siempre termina, y lo
   * que ya estaba bien no se mueve (el orden por antigüedad se queda). */
  const coste = (u) => { let s = 0; for (const k in u.p) s += u.p[k] * u.p[k] * 100; for (const k in u.t) s += u.t[k] * u.t[k] * 10; return s; };
  const sumar = (u, c, d) => { u.p[c.p] = (u.p[c.p] || 0) + d; if (c.t) u.t[c.t] = (u.t[c.t] || 0) + d; };
  for (let pasada = 0, mejoro = true; mejoro && pasada < 40; pasada++) {
    mejoro = false;
    for (let a = 0; a < out.length; a++) for (let b = a + 1; b < out.length; b++) {
      const [ia, ta] = out[a], [ib, tb] = out[b], ka = diaDe(ta), kb = diaDe(tb);
      if (ka === kb) continue;
      const ca = catDe(ia), cb = catDe(ib);
      if (ca.p === cb.p && ca.t === cb.t) continue;
      const ua = usos.get(ka), ub = usos.get(kb), antes = coste(ua) + coste(ub);
      sumar(ua, ca, -1); sumar(ua, cb, 1); sumar(ub, cb, -1); sumar(ub, ca, 1);
      if (coste(ua) + coste(ub) < antes) { out[a] = [ib, ta]; out[b] = [ia, tb]; mejoro = true; }
      else { sumar(ua, cb, -1); sumar(ua, ca, 1); sumar(ub, ca, -1); sumar(ub, cb, 1); }
    }
  }
  /* 3.º dentro de cada día, que no vayan dos iguales seguidos («miedo, anime, miedo» mejor que «miedo, miedo, anime»):
   * se recolocan los propuestos de ese día en sus mismas horas, mirando también lo que ya tiene hora justo antes. */
  const fijosT = fijos.map(f => [f.cuando, catDe(f).p]);
  const porDia = new Map();
  for (const x of out) { const k = diaDe(x[1]); if (!porDia.has(k)) porDia.set(k, []); porDia.get(k).push(x); }
  const final = [];
  for (const l of porDia.values()) {
    const horas = l.map(x => x[1]).sort((a, b) => a - b), cola = l.slice().sort((a, b) => a[1] - b[1]).map(x => x[0]);
    let previa = null;
    for (const t of horas) {
      // (solo cuenta lo de ESE día: de las 23:10 a las 17:10 del día siguiente da igual repetir)
      let tp = -Infinity, pf = null;
      for (const [m, p] of fijosT) if (m < t && m > tp && diaDe(m) === diaDe(t)) { tp = m; pf = p; }
      const ult = final.length && final[final.length - 1][1] > tp && final[final.length - 1][1] < t && diaDe(final[final.length - 1][1]) === diaDe(t) ? catDe(final[final.length - 1][0]).p : pf;
      previa = ult !== null ? ult : previa;
      const cuenta = {}; for (const i of cola) cuenta[catDe(i).p] = (cuenta[catDe(i).p] || 0) + 1;
      let k = -1;
      for (let j = 0; j < cola.length; j++) { const p = catDe(cola[j]).p; if (p !== previa && (k < 0 || cuenta[p] > cuenta[catDe(cola[k]).p])) k = j; }
      if (k < 0) k = 0;
      const i = cola.splice(k, 1)[0];
      final.push([i, t]); previa = catDe(i).p;
    }
  }
  return final.sort((a, b) => a[1] - b[1]);
}
