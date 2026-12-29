/* (7-12, fase M3 del editor en el MÓVIL) ENCUADRE CON GESTOS, MÁSCARAS, COLOR Y ATRIBUTOS, como en CapCut móvil.
 * Él (7-12): «mete la máxima cantidad de opciones del RandomEditor de PC en el del móvil, adaptándolo a su formato».
 * Solo es la interfaz: la lógica y los campos son los del PC (Transformar.jsx: transform y kf con ponerProp/alternarKf/
 * curvaKf; Mascara.jsx: c.mascara; color.js: c.color y c.filtro; Atributos.jsx: copiarDe/pegarEn), así lo editado aquí
 * se ve y se exporta igual que en el PC.
 * En el visor (CapaGestos): con un clip de vídeo elegido, un dedo lo mueve y dos lo amplían y lo giran (con el mismo imán
 * que el PC: centro y bordes, encajado/llenar y los giros rectos); con la hoja «Máscara» abierta, los gestos mueven,
 * amplían y giran la máscara. Un toque sin mover sigue siendo reproducir/pausa. */
import React from "react";
import { valorEn, largo, fin, TRANS0, CURVAS } from "../editor/modelo";
import { PROPS, ponerProp, kfEn, alternarKf, curvaKf, NOMBRE_CURVA } from "../editor/Transformar";
import { AJUSTES, COLOR0, FILTROS } from "../editor/color";
import { FORMAS, nuevaMascara, CAJA } from "../editor/Mascara";
import { APARTADOS } from "../editor/Atributos";
import { irseDesde, aparecerHasta } from "../editor/Textos";
import { ponerMascara } from "../editor/predefinidos";
import { Hoja, Regulador } from "./hojas_movil";

const { useState, useEffect, useRef } = React;
const tope = (v, a, b) => Math.max(a, Math.min(b, v));
const giroNormal = (g) => { g = ((g + 180) % 360 + 360) % 360 - 180; return g === -180 ? 180 : g; };

const S = (d) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
export const ICONOS3 = {
  encuadre: S(<><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="8" y="8" width="8" height="8" rx="1"/></>),
  color: S(<><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/><path d="M9 14a3 3 0 0 0 3 3"/></>),
  formato: S(<><rect x="3" y="6" width="11" height="12" rx="1.5"/><rect x="16" y="9" width="5" height="9" rx="1"/></>),
  zoom: S(<><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5M11 8v6M8 11h6"/></>),
  pegarAtrib: S(<><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><path d="M9 14l2 2 4-4"/></>),
};

/** el instante de la vara, sin repintar en cada fotograma (como PanelTransformar del PC) */
function useT(reloj) {
  const [t, setT] = useState(reloj.t);
  useEffect(() => {
    let ult = 0, tm = 0;
    const q = reloj.oir((x) => { const a = performance.now(); clearTimeout(tm); if (a - ult > 90) { ult = a; setT(x); } else tm = setTimeout(() => setT(reloj.t), 100); });
    return () => { clearTimeout(tm); q && q(); };
  }, [reloj]);
  return t;
}

/* ---------------- ENCUADRE (escala, posición, giro, opacidad con ◆ y curvas) + EFECTO DE ENTRADA ---------------- */
const ENTRADAS = [["", "Ninguno"], ["golpe", "Golpe con estela"], ["desenfoque", "Desenfoque"]];
const PASO_BOTON = { escala: 0.01, x: 10, y: 10, rot: 1, opacidad: 0.05 };
/** los reguladores con ◆ y sus curvas (del encuadre de un clip y, 29-12, de la animación de un texto) */
export function PropsAnimadas({ c, tRel, dentro, orden, cambiarClip, alGesto }) {
  return (orden ? orden.map(k => PROPS.find(x => x[0] === k)) : PROPS).map(([pr, n, a, b, st, fmt]) => {
    const v = valorEn(c, pr, tRel), k = kfEn(c, pr, tRel), lista = (c.kf || {})[pr] || [], hay = lista.length > 0;
    const poner = (x, g) => cambiarClip(ponerProp(c, pr, +tope(x, a, b).toFixed(4), tRel), g);
    const i = k ? lista.indexOf(k) : -1;
    return (
      <div key={pr} className="em3-prop">
        <Regulador nombre={n} texto={fmt(v)} valor={v} min={a} max={b} paso={st} alGesto={alGesto} onCambio={poner}
          onMenos={() => poner(v - PASO_BOTON[pr])} onMas={() => poner(v + PASO_BOTON[pr])}
          extra={<button className={"em3-rombo" + (k ? " on" : hay ? " algo" : "")} disabled={!dentro} aria-label={k ? "Quitar el punto de la vara" : "Poner un punto en la vara"}
            onClick={() => cambiarClip(alternarKf(c, pr, tRel))}>◆</button>}/>
        {i > 0 && <div className="hm-chips em3-curvas"><span>Curva hasta aquí</span>
          {Object.keys(CURVAS).map((x) => <button key={x} className={"hm-chip" + ((k[2] || "lineal") === x ? " on" : "")} onClick={() => cambiarClip(curvaKf(c, pr, tRel, x))}>{NOMBRE_CURVA[x]}</button>)}
        </div>}
      </div>);
  });
}
/** 29-12: animar un texto en el móvil: irse o aparecer poco a poco, y los ◆ (lo mismo que AnimarTexto del PC) */
export function AnimarTextoMovil({ c, reloj, cambiarClip, cambiarEstilo, alGesto, ir }) {
  const t = useT(reloj), tRel = tope(t - c.en, 0, largo(c)), dentro = t >= c.en - 1e-3 && t <= fin(c) + 1e-3;
  const enMedio = t > c.en + 0.04 && t < fin(c) - 0.04;
  const kfs = [...new Set(Object.values(c.kf || {}).flatMap((l) => (l || []).map((x) => +x[0].toFixed(3))))].sort((a, b) => a - b);
  const saltoKf = (dir) => { const d = dir > 0 ? kfs.find((x) => x > tRel + 0.01) : [...kfs].reverse().find((x) => x < tRel - 0.01); if (d != null) ir(c.en + d); };
  return <>
    <button className="hm-boton" onClick={() => cambiarEstilo(irseDesde(c, enMedio ? t : c.en))}>Irse poco a poco desde la vara</button>
    <button className="hm-boton" onClick={() => cambiarEstilo(aparecerHasta(c, enMedio ? t : fin(c)))}>Aparecer poco a poco hasta la vara</button>
    <div className="tm-sec">Con puntos ◆{dentro ? "" : " (pon la vara sobre el texto)"}</div>
    {kfs.length > 0 && <div className="hm-chips"><button className="hm-chip" onClick={() => saltoKf(-1)} aria-label="Punto anterior">‹ ◆</button>
      <button className="hm-chip" onClick={() => saltoKf(1)} aria-label="Punto siguiente">◆ ›</button>
      <button className="hm-chip" onClick={() => cambiarClip({ ...c, transform: { ...TRANS0 }, kf: {} })}>Quitar los puntos</button></div>}
    <PropsAnimadas c={c} tRel={tRel} dentro={dentro} orden={["opacidad", "escala", "x", "y", "rot"]} cambiarClip={cambiarClip} alGesto={alGesto}/>
  </>;
}
export function HojaEncuadre({ c, reloj, W, H, natural, cambiarClip, alGesto, ir, onCerrar, cara }) {
  const t = useT(reloj);
  const [pest, setPest] = useState("encuadre");
  const tRel = tope(t - c.en, 0, largo(c)), dentro = t >= c.en - 1e-3 && t <= fin(c) + 1e-3;
  const nat = natural() || [W, H], s0 = Math.min(W / nat[0], H / nat[1]), fw = nat[0] * s0, fh = nat[1] * s0;
  const llenar = +Math.max(W / fw, H / fh).toFixed(4);
  const kfs = [...new Set(Object.values(c.kf || {}).flatMap((l) => (l || []).map((x) => +x[0].toFixed(3))))].sort((a, b) => a - b);
  const saltoKf = (dir) => { const d = dir > 0 ? kfs.find((x) => x > tRel + 0.01) : [...kfs].reverse().find((x) => x < tRel - 0.01); if (d != null) ir(c.en + d); };
  const hayAnim = PROPS.some(([pr]) => ((c.kf || {})[pr] || []).length);
  const e = c.entrada || {}, tipoE = e.tipo || "", salto = ((c.kf || {}).escala || []).length > 1;
  const ponerE = (n, g) => { const x = { ...c }; if (n.tipo === "") delete x.entrada; else x.entrada = { ...e, dur: e.dur || 0.12, ...n }; cambiarClip(x, g); };
  const quitarSalto = () => { const kf = { ...(c.kf || {}) }; delete kf.escala; delete kf.y; cambiarClip({ ...c, kf }); };
  return (
    <Hoja titulo="Encuadre" sub={dentro ? null : "pon la vara sobre el clip"} onCerrar={onCerrar}>
      <div className="hm-chips tm-pest">
        <button className={"hm-chip" + (pest === "encuadre" ? " on" : "")} onClick={() => setPest("encuadre")}>Encuadre</button>
        <button className={"hm-chip" + (pest === "entrada" ? " on" : "")} onClick={() => setPest("entrada")}>Efecto de entrada{tipoE ? " ·" : ""}</button>
        {cara && <button className={"hm-chip" + (pest === "cara" ? " on" : "")} onClick={() => setPest("cara")}>Seguir la cara</button>}
      </div>
      {pest === "encuadre" && <>
        <div className="hm-nota">En el vídeo: un dedo lo mueve; dos lo amplían y lo giran. Se pega al centro y a los bordes.</div>
        <div className="hm-chips">
          <button className="hm-chip" onClick={() => cambiarClip(ponerProp(c, "escala", 1, tRel))}>Encajar</button>
          <button className="hm-chip" onClick={() => cambiarClip(ponerProp(c, "escala", llenar, tRel))}>Llenar</button>
          <button className="hm-chip" onClick={() => cambiarClip(ponerProp(ponerProp(c, "x", 0, tRel), "y", 0, tRel))}>Centrar</button>
          {kfs.length > 0 && <button className="hm-chip" onClick={() => saltoKf(-1)} aria-label="Punto anterior">‹ ◆</button>}
          {kfs.length > 0 && <button className="hm-chip" onClick={() => saltoKf(1)} aria-label="Punto siguiente">◆ ›</button>}
        </div>
        <PropsAnimadas c={c} tRel={tRel} dentro={dentro} cambiarClip={cambiarClip} alGesto={alGesto}/>
        <div className="hm-nota">{hayAnim ? "Con ◆ el valor cambia de un punto a otro: mueve la vara y cambia el valor (si no hay punto ahí, se pone solo)."
          : "◆ pone un punto en la vara: mueve la vara, cambia el valor y se anima (como en CapCut)."}</div>
        <button className="hm-boton" onClick={() => { const kf = { ...(c.kf || {}) }; PROPS.forEach(([pr]) => delete kf[pr]); cambiarClip({ ...c, transform: { ...TRANS0 }, kf }); }}>Restablecer el encuadre</button>
      </>}
      {pest === "cara" && cara}
      {pest === "entrada" && <>
        <div className="hm-chips">{ENTRADAS.map(([k, n]) => <button key={k} className={"hm-chip" + (tipoE === k ? " on" : "")} onClick={() => ponerE({ tipo: k })}>{n}</button>)}</div>
        {tipoE && <Regulador nombre="Dura" texto={Math.round((e.dur || 0.12) * 1000) + " ms"} valor={e.dur || 0.12} min={0.04} max={0.6} paso={0.01} alGesto={alGesto}
          onCambio={(x, g) => ponerE({ dur: +tope(x, 0.04, 0.6).toFixed(2) }, g)} onMenos={() => ponerE({ dur: +tope((e.dur || 0.12) - 0.02, 0.04, 0.6).toFixed(2) })}
          onMas={() => ponerE({ dur: +tope((e.dur || 0.12) + 0.02, 0.04, 0.6).toFixed(2) })}/>}
        {salto && <button className="hm-boton" onClick={quitarSalto}>Quitar también el salto de zoom</button>}
        {!tipoE && !salto && <div className="hm-nota">Este clip entra sin efecto.</div>}
      </>}
    </Hoja>);
}

/* ---------------- COLOR: filtros con su intensidad y todos los ajustes ---------------- */
export function HojaColor({ c, cambiarClip, alGesto, onCerrar }) {
  const [pest, setPest] = useState("filtros");
  const e = { ...COLOR0, ...(c.color || {}) }, f = c.filtro || null;
  return (
    <Hoja titulo="Color" onCerrar={onCerrar}>
      <div className="hm-chips tm-pest">
        <button className={"hm-chip" + (pest === "filtros" ? " on" : "")} onClick={() => setPest("filtros")}>Filtros</button>
        <button className={"hm-chip" + (pest === "ajustes" ? " on" : "")} onClick={() => setPest("ajustes")}>Ajustes</button>
      </div>
      {pest === "filtros" && <>
        <div className="em3-rejilla">
          <button className={"hm-chip" + (!f ? " on" : "")} onClick={() => cambiarClip({ ...c, filtro: null })}>Ninguno</button>
          {Object.entries(FILTROS).map(([id, x]) => <button key={id} className={"hm-chip" + (f && f.id === id ? " on" : "")}
            onClick={() => cambiarClip({ ...c, filtro: { id, intensidad: (f && f.intensidad) ?? 1 } })}>{x.nombre}</button>)}
        </div>
        {f && <Regulador nombre="Intensidad" texto={Math.round((f.intensidad ?? 1) * 100) + " %"} valor={f.intensidad ?? 1} min={0} max={2} paso={0.01} alGesto={alGesto}
          onCambio={(x, g) => cambiarClip({ ...c, filtro: { ...f, intensidad: +tope(x, 0, 2).toFixed(2) } }, g)}
          onMenos={() => cambiarClip({ ...c, filtro: { ...f, intensidad: +tope((f.intensidad ?? 1) - 0.1, 0, 2).toFixed(2) } })}
          onMas={() => cambiarClip({ ...c, filtro: { ...f, intensidad: +tope((f.intensidad ?? 1) + 0.1, 0, 2).toFixed(2) } })}/>}
      </>}
      {pest === "ajustes" && AJUSTES.map(([k, n, a, b, st, fmt]) => {
        const poner = (x, g) => cambiarClip({ ...c, color: { ...(c.color || {}), [k]: +tope(x, a, b).toFixed(3) } }, g);
        const pb = (b - a) / 40;
        return <Regulador key={k} nombre={n} texto={fmt ? fmt(e[k]) : Math.round(e[k])} valor={e[k]} min={a} max={b} paso={st} alGesto={alGesto}
          onCambio={poner} onMenos={() => poner(e[k] - pb)} onMas={() => poner(e[k] + pb)}/>;
      })}
      <button className="hm-boton" onClick={() => cambiarClip({ ...c, color: {}, filtro: null })}>Restablecer el color</button>
    </Hoja>);
}

/* ---------------- MÁSCARA: formas, las predefinidas del PC y sus medidas ---------------- */
export function HojaMascara({ c, W, H, predef, cambiarClip, alGesto, onCerrar }) {
  const m = c.mascara && c.mascara.forma ? c.mascara : null;
  const poner = (patch, g) => cambiarClip({ ...c, mascara: { ...m, ...patch } }, g);
  const forma = (id) => cambiarClip({ ...c, mascara: m ? { ...nuevaMascara(id, W, H), x: m.x, y: m.y, w: m.w, h: m.h, rot: m.rot, difuminado: m.difuminado, invertir: m.invertir } : nuevaMascara(id, W, H) });
  const reg = (nombre, campo, a, b, paso, pb, fmt, f) => <Regulador nombre={nombre} texto={fmt(m[campo] ?? 0)} valor={m[campo] ?? 0} min={a} max={b} paso={paso} alGesto={alGesto}
    onCambio={(x, g) => poner({ [campo]: f ? f(x) : x }, g)} onMenos={() => poner({ [campo]: f ? f((m[campo] ?? 0) - pb) : tope((m[campo] ?? 0) - pb, a, b) })}
    onMas={() => poner({ [campo]: f ? f((m[campo] ?? 0) + pb) : tope((m[campo] ?? 0) + pb, a, b) })}/>;
  const px = (v) => Math.round(v) + " px";
  return (
    <Hoja titulo="Máscara" onCerrar={onCerrar}>
      {predef && predef.length > 0 && <>
        <div className="tm-sec">Tus máscaras</div>
        <div className="hm-chips">{predef.map((pre) => <button key={pre.id || pre.nombre} className="hm-chip tm-pre" onClick={() => cambiarClip(ponerMascara(c, pre, W, H))}>{pre.nombre || "Máscara"}</button>)}</div>
      </>}
      <div className="tm-sec">Forma</div>
      <div className="em3-rejilla">
        <button className={"hm-chip" + (!m ? " on" : "")} onClick={() => cambiarClip({ ...c, mascara: null })}>Ninguna</button>
        {FORMAS.map(([id, n]) => <button key={id} className={"hm-chip" + (m && m.forma === id ? " on" : "")} onClick={() => forma(id)}>{n}</button>)}
      </div>
      {m && <>
        <div className="hm-nota">En el vídeo: un dedo mueve la máscara; dos la amplían y la giran.</div>
        {CAJA.has(m.forma) && <div className="hm-chips">
          <button className="hm-chip" onClick={() => poner({ x: 0, y: 0 })}>Centrar</button>
          <button className="hm-chip" onClick={() => poner({ x: 0, w: W })}>Todo el ancho</button>
          <button className="hm-chip" onClick={() => poner({ y: 0, h: H })}>Todo el alto</button>
        </div>}
        {CAJA.has(m.forma) && reg("Ancho", "w", 4, W * 2, 1, 10, px, (x) => Math.round(tope(x, 4, W * 4)))}
        {CAJA.has(m.forma) && reg("Alto", "h", 4, H * 2, 1, 10, px, (x) => Math.round(tope(x, 4, H * 4)))}
        {m.forma === "espejo" && reg("Grosor", "h", 4, H * 2, 1, 10, px, (x) => Math.round(tope(x, 4, H * 4)))}
        {reg("Giro", "rot", -180, 180, 0.5, 1, (v) => (+v).toFixed(1) + "°", (x) => +giroNormal(x).toFixed(1))}
        {m.forma === "redondeado" && reg("Redondeo", "radio", 0, 1, 0.01, 0.05, (v) => Math.round((v ?? 0.25) * 100) + " %", (x) => +tope(x, 0, 1).toFixed(2))}
        {reg("Difuminado del borde", "difuminado", 0, 200, 1, 5, px, (x) => Math.round(tope(x, 0, 400)))}
        <label className="hm-check"><input type="checkbox" checked={!!m.invertir} onChange={(ev) => poner({ invertir: ev.target.checked })}/>
          <span>Invertir<small>Se ve lo de fuera de la forma.</small></span></label>
      </>}
    </Hoja>);
}

/* ---------------- FORMATO DEL LIENZO ---------------- */
export function HojaFormato({ p, ponerFormato, onCerrar }) {
  const f = p.formato || (p.alto > p.ancho ? "vertical" : "horizontal");
  return (
    <Hoja titulo="Formato" onCerrar={onCerrar}>
      <div className="hm-chips">
        <button className={"hm-chip" + (f === "vertical" ? " on" : "")} onClick={() => ponerFormato("vertical")}>9:16 vertical (Shorts)</button>
        <button className={"hm-chip" + (f === "horizontal" ? " on" : "")} onClick={() => ponerFormato("horizontal")}>16:9 horizontal</button>
      </div>
      <div className="hm-nota">Cambia el tamaño del lienzo ({p.ancho}×{p.alto}). Los clips se quedan con su encuadre: ajústalo después si hace falta.</div>
    </Hoja>);
}

/* ---------------- PEGAR ATRIBUTOS (lo copiado de un clip, apartado por apartado) ---------------- */
export function HojaAtributos({ pa, marcados, setMarcados, nElegidos, nPista, onPegar, onOlvidar, onCerrar }) {
  const aps = APARTADOS[pa.clase], alguno = marcados.length > 0;
  return (
    <Hoja titulo="Pegar atributos" sub={"de «" + pa.de + "»"} onCerrar={onCerrar}>
      {aps.length > 1 && <div className="hm-chips">
        <button className="hm-chip" onClick={() => setMarcados(aps.map((a) => a.id))}>Todos</button>
        <button className="hm-chip" onClick={() => setMarcados(pa.con)}>Solo los cambiados</button>
        <button className="hm-chip" onClick={() => setMarcados([])}>Ninguno</button>
      </div>}
      {aps.map((ap) => { const con = pa.con.includes(ap.id), on = marcados.includes(ap.id);
        return <label key={ap.id} className="hm-check"><input type="checkbox" checked={on} onChange={(ev) => setMarcados(ev.target.checked ? [...marcados, ap.id] : marcados.filter((x) => x !== ap.id))}/>
          <span>{ap.nombre}{!con && <small>En el clip copiado está de serie: pegarlo lo deja así (sirve para quitarlo).</small>}</span></label>; })}
      <button className="hm-boton" disabled={!alguno || !nElegidos} onClick={() => onPegar(false)}>Pegar en {nElegidos} elegido{nElegidos !== 1 ? "s" : ""}</button>
      <button className="hm-boton suave" disabled={!alguno || !nPista} onClick={() => onPegar(true)}>Pegar en toda su pista ({nPista})</button>
      <button className="hm-chip" onClick={onOlvidar}>Olvidar lo copiado</button>
    </Hoja>);
}

/* ---------------- LOS GESTOS EN EL VISOR ----------------
 * Una capa transparente encima del vídeo (solo con un clip de vídeo elegido). Con eventos de puntero (dedo o ratón):
 * un dedo mueve; dos amplían y giran (y mueven con su punto medio). Las cuentas son las del Transformador del PC
 * (k = píxeles de pantalla por píxel del lienzo; el imán a 8 px de pantalla) y, para la máscara, las de EditorMascara
 * (el movimiento se pasa al lienzo del clip deshaciendo su escala y su giro). */
export function CapaGestos({ c, modo, W, H, reloj, natural, cambiarClip, alGesto, onEmpezar }) {
  const caja = useRef(null), gv = useRef(null), gh = useRef(null);
  const cRef = useRef(c); cRef.current = c;
  const st = useRef({ ps: new Map(), b: null, movido: false, abierto: false, tragarHasta: 0, ini: null });
  const lienzo = () => caja.current && caja.current.parentElement && caja.current.parentElement.querySelector("[data-lienzo]");
  const media = (pts) => ({ x: pts.reduce((s, q) => s + q.x, 0) / pts.length, y: pts.reduce((s, q) => s + q.y, 0) / pts.length });
  const base = () => {
    const s = st.current, el = lienzo(); if (!el) return null;
    const r = el.getBoundingClientRect(), k = r.width / W, c0 = cRef.current, tRel = tope(reloj.t - c0.en, 0, largo(c0));
    const pts = [...s.ps.values()], mid = media(pts);
    const d = pts.length > 1 ? Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) : 0, a = pts.length > 1 ? Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) : 0;
    const nat = natural() || [W, H], s0 = Math.min(W / nat[0], H / nat[1]);
    return { r, k, c0, tRel, mid, d, a, dos: pts.length > 1, fw: nat[0] * s0, fh: nat[1] * s0,
      x: valorEn(c0, "x", tRel), y: valorEn(c0, "y", tRel), esc: valorEn(c0, "escala", tRel), rot: valorEn(c0, "rot", tRel),
      m: c0.mascara ? JSON.parse(JSON.stringify(c0.mascara)) : null };
  };
  const guias = (b, vs, hs) => {
    const cr = caja.current.getBoundingClientRect();
    if (gv.current) { gv.current.style.display = vs.length ? "block" : "none"; if (vs.length) gv.current.style.left = (b.r.left - cr.left + vs[0] * b.k) + "px"; }
    if (gh.current) { gh.current.style.display = hs.length ? "block" : "none"; if (hs.length) gh.current.style.top = (b.r.top - cr.top + hs[0] * b.k) + "px"; }
  };
  const abajo = (e) => {
    const c0 = cRef.current, t = reloj.t;
    if (!c0 || t < c0.en - 1e-3 || t > fin(c0) + 1e-3) return;          // la vara no está sobre el clip: el toque reproduce
    if (modo === "mascara" && !(c0.mascara && c0.mascara.forma)) return;
    const s = st.current;
    try { caja.current.setPointerCapture(e.pointerId); } catch (x) {}
    if (!s.ps.size) { s.movido = false; s.ini = { x: e.clientX, y: e.clientY }; }
    s.ps.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (s.ps.size > 2) return;
    s.b = base();
  };
  const mover = (e) => {
    const s = st.current; if (!s.ps.has(e.pointerId)) return;
    s.ps.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const b = s.b; if (!b) return;
    if (!s.movido) {
      if (s.ps.size < 2 && Math.hypot(e.clientX - s.ini.x, e.clientY - s.ini.y) < 6) return;
      s.movido = true;
      onEmpezar && onEmpezar();
      if (!s.abierto) { s.abierto = true; alGesto("inicio"); }
    }
    e.preventDefault();
    const pts = [...s.ps.values()].slice(0, 2), mid = media(pts);
    const dosAhora = pts.length > 1 && b.dos && b.d > 0;
    const fac = dosAhora ? Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) / b.d : 1;
    const dA = dosAhora ? (Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x) - b.a) * 180 / Math.PI : 0;
    if (modo === "mascara") {
      const m0 = b.m; if (!m0) return;
      const K = b.k * b.esc, rc = -b.rot * Math.PI / 180, u = (mid.x - b.mid.x) / K, v = (mid.y - b.mid.y) / K;
      const du = u * Math.cos(rc) - v * Math.sin(rc), dv = u * Math.sin(rc) + v * Math.cos(rc);
      const n = { ...m0, x: Math.round((m0.x || 0) + du), y: Math.round((m0.y || 0) + dv) };
      if (dosAhora) {
        if (m0.w != null) n.w = Math.max(4, Math.round(m0.w * fac));
        if (m0.h != null) n.h = Math.max(4, Math.round(m0.h * fac));
        let g = giroNormal((m0.rot || 0) + dA);
        for (const ref of [-180, -90, 0, 90, 180]) if (Math.abs(g - ref) < 4) g = ref;
        n.rot = +giroNormal(g).toFixed(1);
      }
      if (m0.puntos) n.puntos = m0.puntos.map((q) => [Math.round(n.x + (q[0] - (m0.x || 0)) * fac), Math.round(n.y + (q[1] - (m0.y || 0)) * fac)]);
      cambiarClip({ ...b.c0, mascara: n }, true);
      return;
    }
    let nx = b.x + (mid.x - b.mid.x) / b.k, ny = b.y + (mid.y - b.mid.y) / b.k, esc = b.esc, rot = b.rot;
    if (dosAhora) {
      esc = Math.max(0.05, b.esc * fac);
      const llenar = Math.max(W / b.fw, H / b.fh);
      for (const ref of [1, llenar]) if (Math.abs(esc - ref) * Math.max(b.fw, b.fh) * b.k < 8) esc = ref;
      rot = giroNormal(b.rot + dA);
      for (const ref of [-180, -90, 0, 90, 180]) if (Math.abs(rot - ref) < 4) rot = ref;
    }
    const w = b.fw * esc, h = b.fh * esc, um = 8 / b.k, vs = [], hs = [];
    for (const [cand, ref] of [[W / 2 + nx, W / 2], [W / 2 + nx - w / 2, 0], [W / 2 + nx + w / 2, W], [W / 2 + nx - w / 2, W / 2], [W / 2 + nx + w / 2, W / 2]])
      if (Math.abs(cand - ref) < um) { nx += ref - cand; vs.push(ref); break; }
    for (const [cand, ref] of [[H / 2 + ny, H / 2], [H / 2 + ny - h / 2, 0], [H / 2 + ny + h / 2, H], [H / 2 + ny - h / 2, H / 2], [H / 2 + ny + h / 2, H / 2]])
      if (Math.abs(cand - ref) < um) { ny += ref - cand; hs.push(ref); break; }
    guias(b, vs, hs);
    let n = ponerProp(ponerProp(b.c0, "x", Math.round(nx), b.tRel), "y", Math.round(ny), b.tRel);
    if (b.dos) n = ponerProp(ponerProp(n, "escala", +esc.toFixed(4), b.tRel), "rot", +(+rot).toFixed(2), b.tRel);
    cambiarClip(n, true);
  };
  const arriba = (e) => {
    const s = st.current; if (!s.ps.has(e.pointerId)) return;
    s.ps.delete(e.pointerId);
    if (s.ps.size) { s.b = base(); return; }                         // de dos dedos a uno: sigue desde donde está
    s.b = null;
    if (gv.current) gv.current.style.display = "none";
    if (gh.current) gh.current.style.display = "none";
    if (s.abierto) { s.abierto = false; alGesto("fin"); }
    if (s.movido) s.tragarHasta = performance.now() + 450;
  };
  return (
    <div ref={caja} className="em3-gestos" onPointerDown={abajo} onPointerMove={mover} onPointerUp={arriba} onPointerCancel={arriba}
      onClickCapture={(e) => { if (performance.now() < st.current.tragarHasta) { e.stopPropagation(); st.current.tragarHasta = 0; } }}>
      <div ref={gv} className="em3-guia v"/><div ref={gh} className="em3-guia h"/>
    </div>);
}

export const ESTILOS_ENCUADRE = `
.em3-gestos{position:absolute;inset:0;z-index:20;touch-action:none}
.em3-guia{display:none;position:absolute;pointer-events:none}
.em3-guia.v{top:0;bottom:0;border-left:1px solid #f472b6}
.em3-guia.h{left:0;right:0;border-top:1px solid #f472b6}
.em3-prop{display:flex;flex-direction:column;gap:6px}
.em3-rombo{width:44px;height:36px;margin-right:8px;border-radius:8px;border:1px solid var(--border);background:var(--card);color:var(--text-3) !important;font-size:13px;vertical-align:middle}
.em3-rombo.algo{color:#b9a35a !important}
.em3-rombo.on{color:#111 !important;background:var(--gold);border-color:var(--gold)}
.em3-rombo:disabled{opacity:.35}
.em3-curvas{align-items:center}
.em3-curvas span{font-size:13px;color:var(--text-3);margin-right:2px}
.em3-curvas .hm-chip{padding:6px 12px;min-height:40px;font-size:13px}
.em3-rejilla{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
.em3-rejilla .hm-chip{padding:7px 4px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.hm-boton.suave{background:var(--card);border-color:var(--border)}
.hm-boton:disabled{opacity:.45}
`;
