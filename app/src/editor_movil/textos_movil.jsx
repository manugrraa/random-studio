/* (7-12, fase M2 del editor en el MÓVIL) TEXTOS, SUBTÍTULOS Y GUION, como en CapCut móvil.
 * Él (7-12): «mete la máxima cantidad de opciones del RandomEditor de PC en el del móvil, adaptándolo a su formato».
 * Solo es la interfaz: los campos del modelo son los del PC (estilo de los textos, plantilla/estilo de la pista de
 * subtítulos, `pos` y colores por palabra de cada tarjeta, M.quitarTramos, M.muletillas, M.destacarPalabras), así lo
 * hecho aquí se exporta igual en el PC.
 * - Escribir: el teclado del iPhone tapa la mitad de abajo, así que el cuadro de texto va en una capa propia pegada
 *   ENCIMA del teclado (visualViewport), con «Listo», como el de CapCut.
 * - Lo que solo hace el PC (generar subtítulos con Whisper, las 200 fuentes instaladas) llega en la fase M4. */
import React from "react";
import * as M from "../editor/modelo";
import { fin, largo } from "../editor/modelo";
import { I } from "../editor/iconos";
import { familiaCss, ANIMS_TEXTO } from "../editor/Textos";
import { estiloPx, plantillaDe } from "../editor/Subtitulos";
import { Regulador, Hoja } from "./hojas_movil";
import { AnimarTextoMovil } from "./encuadre_movil";

const { useState, useEffect, useRef, useMemo, useLayoutEffect } = React;

// los estilos de partida de los textos (los mismos que clon/textos.py TITULO y NORMAL), por si el paquete del PC no
// trae los suyos (un PC con una versión de antes de la 4.51.0)
const SEGOE = "C:\\Windows\\Fonts\\seguibl.ttf";
export const PRESETS_BASE = {
  titulo: { fuente: SEGOE, tam: 96, color: "#ffffff", borde: 10, color_borde: "#000000", sombra: true, x: 540, y: 738, max_ancho: 880, una_linea: true },
  normal: { fuente: SEGOE, tam: 72, color: "#ffffff", borde: 8, color_borde: "#000000", sombra: false, x: 540, y: 960, max_ancho: 960, una_linea: false },
};
const COLORES = ["#ffffff", "#000000", "#FFD23F", "#F8FF00", "#ff0000", "#00ff1d", "#3b82f6", "#ff7a00", "#e040fb"];

/** Un predefinido hecho en otro lienzo, pasado a este (como estiloTextoPara del PC). */
export function estiloPara(pre, W, H) {
  const e = { ...(pre.estilo || {}) }, w0 = pre.W || 1080, h0 = pre.H || 1920;
  if (w0 === W && h0 === H) return e;
  const k = Math.min(W / w0, H / h0);
  if (e.x != null) e.x = e.x * W / w0;
  if (e.y != null) e.y = e.y * H / h0;
  for (const c of ["tam", "borde", "max_ancho"]) if (e[c] != null) e[c] = e[c] * k;
  return e;
}

/* ---------------- ESCRIBIR, encima del teclado ---------------- */
export function Teclado({ titulo, valor, onCambio, onListo, varias = true, nota }) {
  const [vv, setVv] = useState(() => ({ top: 0, h: window.innerHeight }));
  const ta = useRef(null);
  useEffect(() => {
    const v = window.visualViewport;
    const poner = () => setVv(v ? { top: v.offsetTop, h: v.height } : { top: 0, h: window.innerHeight });
    poner();
    if (!v) return;
    v.addEventListener("resize", poner); v.addEventListener("scroll", poner);
    return () => { v.removeEventListener("resize", poner); v.removeEventListener("scroll", poner); };
  }, []);
  useLayoutEffect(() => { const el = ta.current; if (el) { el.focus(); try { el.setSelectionRange(0, el.value.length); } catch (e) {} } }, []);
  return (
    <div className="tm-teclado" style={{ top: vv.top, height: vv.h }} onClick={onListo}>
      <div className="tm-tec-caja" onClick={e => e.stopPropagation()}>
        <div className="tm-tec-cab"><b>{titulo}</b><button className="hm-listo" onClick={onListo}>Listo</button></div>
        <textarea ref={ta} className="tm-tec-ta" value={valor} rows={varias ? 3 : 2} onChange={e => onCambio(e.target.value)}
          onKeyDown={e => { if (!varias && e.key === "Enter") { e.preventDefault(); onListo(); } }} enterKeyHint={varias ? "enter" : "done"}/>
        {nota && <div className="hm-nota">{nota}</div>}
      </div>
    </div>);
}

/* ---------------- METER UN TEXTO ---------------- */
export function HojaMeterTexto({ info, onMeter, onCerrar }) {
  const tx = (info && info.textos) || {};
  const estilos = tx.estilos || [];
  return (
    <Hoja titulo="Texto" sub="se mete en la vara" onCerrar={onCerrar}>
      <div className="tm-meter">
        <button className="tm-tipo" onClick={() => onMeter("titulo")}>
          <span className="tm-muestra" style={{ fontFamily: familiaCss(((tx.titulo || PRESETS_BASE.titulo).fuente)), WebkitTextStroke: "3px #000", paintOrder: "stroke fill" }}>Título</span>
          <small>Arriba, en la línea del título, todo el vídeo</small></button>
        <button className="tm-tipo" onClick={() => onMeter("normal")}>
          <span className="tm-muestra" style={{ fontFamily: familiaCss(((tx.normal || PRESETS_BASE.normal).fuente)), fontSize: 20, WebkitTextStroke: "2px #000", paintOrder: "stroke fill" }}>Texto</span>
          <small>En el centro, 3 segundos</small></button>
      </div>
      {!!estilos.length && <>
        <div className="tm-sec">Tus textos predefinidos</div>
        <div className="hm-chips">
          {estilos.map(x => <button key={x.id} className="hm-chip tm-pre" onClick={() => onMeter("est:" + x.id)}
            style={{ fontFamily: familiaCss((x.estilo || {}).fuente), color: (x.estilo || {}).color || "#fff" }}>{x.nombre}</button>)}
        </div>
      </>}
      {!tx.titulo && <div className="hm-nota">Las fuentes y tus predefinidos llegan cuando el PC vuelva a mandar el proyecto (desde la 4.51.0).</div>}
    </Hoja>);
}

/* ---------------- EL ESTILO DE UN TEXTO ---------------- */
export function HojaEstiloTexto({ c, info, W, H, cambiarEstilo, alGesto, onEscribir, onCerrar, reloj, cambiarClip, ir }) {
  const e = c.estilo || {};
  const [pest, setPest] = useState("estilo");
  const tx = (info && info.textos) || {}, estilos = tx.estilos || [];
  const presTit = tx.titulo || PRESETS_BASE.titulo;
  const reg = (n, campo, a, b, st, fmt, pasoBoton) => (
    <Regulador nombre={n} texto={fmt(e[campo] ?? 0)} valor={e[campo] ?? 0} min={a} max={b} paso={st} alGesto={alGesto}
      onCambio={(v, g) => cambiarEstilo({ [campo]: v }, g)}
      onMenos={() => cambiarEstilo({ [campo]: Math.max(a, (e[campo] ?? 0) - pasoBoton) })} onMas={() => cambiarEstilo({ [campo]: Math.min(b, (e[campo] ?? 0) + pasoBoton) })}/>);
  const colores = (campo, def) => (
    <div className="tm-colores">
      {COLORES.map(col => <button key={col} className={"tm-col" + ((e[campo] || def).toLowerCase() === col.toLowerCase() ? " on" : "")} style={{ background: col }} onClick={() => cambiarEstilo({ [campo]: col })} aria-label={col}/>)}
      <label className="tm-col tm-col-mas" aria-label="Otro color"><input type="color" value={e[campo] || def} onChange={ev => cambiarEstilo({ [campo]: ev.target.value })}/>+</label>
    </div>);
  const ai = e.anim_in || {}, ao = e.anim_out || {};
  return (
    <Hoja titulo="Texto" onCerrar={onCerrar}>
      <button className="tm-escribir" onClick={onEscribir}>
        <span>{String(c.texto || "").split("\n")[0] || "Escribe el texto…"}</span>{I.texto}</button>
      <div className="hm-chips tm-pest">
        {[["estilo", "Estilo"], ["sitio", "Sitio"], ["anim", "Animación"], ["pre", "Predefinidos"]].map(([k, n]) =>
          <button key={k} className={"hm-chip" + (pest === k ? " on" : "")} onClick={() => setPest(k)}>{n}</button>)}
      </div>
      {pest === "estilo" && <>
        {reg("Tamaño", "tam", 12, 300, 1, v => Math.round(v) + " px", 4)}
        <div className="tm-sec">Color</div>{colores("color", "#ffffff")}
        {reg("Contorno", "borde", 0, 40, 1, v => Math.round(v) + " px", 1)}
        <div className="tm-sec">Color del contorno</div>{colores("color_borde", "#000000")}
        <label className="hm-check"><input type="checkbox" checked={!!e.sombra} onChange={ev => cambiarEstilo({ sombra: ev.target.checked })}/><span>Sombra<small>La de los títulos</small></span></label>
        <label className="hm-check"><input type="checkbox" checked={!!(e.sombras && e.sombras.length)} onChange={ev => cambiarEstilo({ sombras: ev.target.checked ? [{ alpha: 0.4, angle: 0, distance: 0, feather: 0.0333, color: "#000000" }] : null })}/>
          <span>Sombra suave (halo)<small>La de las fichas de Carental</small></span></label>
        <label className="hm-check"><input type="checkbox" checked={!!e.acento} onChange={ev => cambiarEstilo({ acento: ev.target.checked ? "#ff0000" : null })}/>
          <span>Color de acento<small>Lo que escribas entre *asteriscos* sale en este color (como «148.000 *Km*»)</small></span></label>
        {e.acento && colores("acento", "#ff0000")}
      </>}
      {pest === "sitio" && <>
        <div className="hm-chips">
          <button className="hm-chip" onClick={() => cambiarEstilo({ x: W / 2 })}>Centrar</button>
          {H > W && <button className="hm-chip" onClick={() => cambiarEstilo({ x: W / 2, y: 738 })}>A la línea del título</button>}
          <button className="hm-chip" onClick={() => cambiarEstilo({ ...presTit })}>Estilo de título</button>
        </div>
        <div className="hm-nota">También puedes arrastrarlo con el dedo en el vídeo: se engancha al centro y a la línea del título.</div>
        {reg("Horizontal", "x", 0, W, 1, v => Math.round(v) + " px", 10)}
        {reg("Altura", "y", 0, H, 1, v => Math.round(v) + " px", 10)}
        {reg("Ancho máximo", "max_ancho", 100, W, 10, v => Math.round(v) + " px", 20)}
      </>}
      {pest === "anim" && <>
        <div className="tm-sec">Entrada</div>
        <div className="hm-chips">{ANIMS_TEXTO.map(([v, n]) => <button key={v || "no"} className={"hm-chip" + ((ai.tipo || "") === v ? " on" : "")}
          onClick={() => cambiarEstilo({ anim_in: v ? { tipo: v, dur: ai.dur || (v === "izquierda" || v === "derecha" ? 0.3 : 0.2) } : null })}>{n}</button>)}</div>
        {ai.tipo && <Regulador nombre="Duración de la entrada" texto={(ai.dur ?? 0.3).toFixed(2) + " s"} valor={ai.dur ?? 0.3} min={0.05} max={Math.max(3, +largo(c).toFixed(2))} paso={0.05} alGesto={alGesto}
          onCambio={(v, g) => cambiarEstilo({ anim_in: { ...ai, dur: v } }, g)} onMenos={() => cambiarEstilo({ anim_in: { ...ai, dur: Math.max(0.05, +((ai.dur ?? 0.3) - 0.05).toFixed(2)) } })}
          onMas={() => cambiarEstilo({ anim_in: { ...ai, dur: Math.min(Math.max(3, largo(c)), +((ai.dur ?? 0.3) + 0.05).toFixed(2)) } })}/>}
        <div className="tm-sec">Salida</div>
        <div className="hm-chips">{[["", "Sin animación"], ["fundido", "Fundido"]].map(([v, n]) => <button key={v || "no"} className={"hm-chip" + ((ao.tipo || "") === v ? " on" : "")}
          onClick={() => cambiarEstilo({ anim_out: v ? { tipo: "fundido", dur: ao.dur || 0.3 } : null })}>{n}</button>)}</div>
        {ao.tipo && <Regulador nombre="Duración de la salida" texto={(ao.dur ?? 0.3).toFixed(2) + " s"} valor={ao.dur ?? 0.3} min={0.05} max={Math.max(3, +largo(c).toFixed(2))} paso={0.05} alGesto={alGesto}
          onCambio={(v, g) => cambiarEstilo({ anim_out: { ...ao, dur: v } }, g)} onMenos={() => cambiarEstilo({ anim_out: { ...ao, dur: Math.max(0.05, +((ao.dur ?? 0.3) - 0.05).toFixed(2)) } })}
          onMas={() => cambiarEstilo({ anim_out: { ...ao, dur: Math.min(Math.max(3, largo(c)), +((ao.dur ?? 0.3) + 0.05).toFixed(2)) } })}/>}
        <AnimarTextoMovil c={c} reloj={reloj} cambiarClip={cambiarClip} cambiarEstilo={cambiarEstilo} alGesto={alGesto} ir={ir}/>
      </>}
      {pest === "pre" && <>
        <div className="hm-nota">Toca uno para ponerle su estilo a este texto (fuente, tamaño, color, contorno, sombras, sitio y animación).</div>
        <div className="hm-chips">
          <button className="hm-chip" onClick={() => cambiarEstilo({ ...presTit })}>Título de los Shorts</button>
          <button className="hm-chip" onClick={() => cambiarEstilo({ ...(tx.normal || PRESETS_BASE.normal), x: W / 2, y: H / 2 })}>Texto normal</button>
          {estilos.map(x => <button key={x.id} className="hm-chip tm-pre" onClick={() => cambiarEstilo({ ...estiloPara(x, W, H) })}
            style={{ fontFamily: familiaCss((x.estilo || {}).fuente), color: (x.estilo || {}).color || "#fff" }}>{x.nombre}</button>)}
        </div>
        {!estilos.length && <div className="hm-nota">Tus predefinidos se guardan en el PC (Inspector › Textos predefinidos) y llegan aquí con el proyecto.</div>}
      </>}
    </Hoja>);
}

/* ---------------- LOS SUBTÍTULOS (la pista entera) ---------------- */
function Muestra({ pl, info }) {
  const p = estiloPx(pl.estilo, info), k = 24 / p.px, e = pl.estilo;
  return <span style={{ fontFamily: familiaCss(e.fuente), fontSize: 24, color: e.color, whiteSpace: "nowrap", display: "inline-block",
    WebkitTextStroke: p.borde ? `${Math.max(1.5, p.borde * 2 * k)}px ${e.color_contorno || "#000"}` : undefined, paintOrder: "stroke fill",
    transform: e.cursiva ? `skewX(${-e.cursiva}deg)` : undefined }}>{pl.modo === "palabra" ? "palabra" : "una frase"}</span>;
}
export function HojaSubtitulos({ info, pista, cambiarPistaSubs, alGesto, onPosTodas, onQuitar, onCerrar, generar }) {
  const [pest, setPest] = useState("plantillas");
  // (M4) generarlos (o volver a generarlos) se le pide al PC: `generar` es esa parte (pc_movil.jsx › GenerarSubs)
  if (!pista) return (
    <Hoja titulo="Subtítulos" onCerrar={onCerrar}>
      <div className="hm-nota">Este proyecto aún no tiene subtítulos.</div>
      {generar}
    </Hoja>);
  const pls = (info && info.plantillas) || [];
  const actual = plantillaDe(info, pista);
  const e = actual ? actual.estilo : (pista.estilo || {});
  const onEstilo = (patch, g) => cambiarPistaSubs(x => ({ estilo: { ...(x.estilo || {}), ...patch } }), g);
  const reg = (n, campo, a, b, st, fmt, pb) => (
    <Regulador nombre={n} texto={fmt(e[campo] ?? 0)} valor={e[campo] ?? 0} min={a} max={b} paso={st} alGesto={alGesto}
      onCambio={(v, g) => onEstilo({ [campo]: v }, g)}
      onMenos={() => onEstilo({ [campo]: +Math.max(a, (e[campo] ?? 0) - pb).toFixed(3) })} onMas={() => onEstilo({ [campo]: +Math.min(b, (e[campo] ?? 0) + pb).toFixed(3) })}/>);
  const propios = pista.clips.filter(c => c.pos).length;
  return (
    <Hoja titulo="Subtítulos" sub={pista.clips.length + " tarjetas"} onCerrar={onCerrar}>
      <div className="hm-chips tm-pest">
        {[["plantillas", "Plantilla"], ["estilo", "Estilo"], ["sitio", "Sitio"], ...(generar ? [["generar", "Generar"]] : [])].map(([k, n]) =>
          <button key={k} className={"hm-chip" + (pest === k ? " on" : "")} onClick={() => setPest(k)}>{n}</button>)}
      </div>
      {pest === "generar" && generar}
      {pest === "plantillas" && <>
        {!pls.length && <div className="hm-nota">El PC no mandó las plantillas con este proyecto.</div>}
        <div className="tm-plantillas">
          {pls.map(pl => <button key={pl.id} className={"tm-pl" + (pista.plantilla === pl.id ? " on" : "")} onClick={() => cambiarPistaSubs(() => ({ plantilla: pl.id, estilo: {} }))}>
            <div className="tm-pl-muestra"><Muestra pl={pl} info={info}/></div><span>{pl.nombre}</span></button>)}
        </div>
        <div className="hm-nota">Al elegir otra, el estilo vuelve al de esa plantilla.</div>
      </>}
      {pest === "estilo" && <>
        <div className="tm-sec">Color</div>
        <div className="tm-colores">
          {COLORES.map(col => <button key={col} className={"tm-col" + (String(e.color || "").toLowerCase() === col.toLowerCase() ? " on" : "")} style={{ background: col }} onClick={() => onEstilo({ color: col })} aria-label={col}/>)}
          <label className="tm-col tm-col-mas" aria-label="Otro color"><input type="color" value={e.color || "#ffffff"} onChange={ev => onEstilo({ color: ev.target.value })}/>+</label>
        </div>
        {reg("Tamaño", "tam", 6, 40, 0.5, v => Number(v).toFixed(1), 0.5)}
        {reg("Contorno", "contorno", 0, 0.3, 0.005, v => Number(v).toFixed(3), 0.01)}
        <div className="tm-sec">Color del contorno</div>
        <div className="tm-colores">
          {["#000000", "#ffffff", "#FFD23F", "#ff0000"].map(col => <button key={col} className={"tm-col" + (String(e.color_contorno || "#000000").toLowerCase() === col.toLowerCase() ? " on" : "")} style={{ background: col }} onClick={() => onEstilo({ color_contorno: col })} aria-label={col}/>)}
        </div>
        <label className="hm-check"><input type="checkbox" checked={!!e.sombra} onChange={ev => onEstilo({ sombra: ev.target.checked })}/><span>Sombra</span></label>
        {reg("Cursiva", "cursiva", 0, 20, 1, v => v ? v + "°" : "no", 1)}
        <div className="hm-chips">
          <button className="hm-chip" onClick={() => cambiarPistaSubs(x => ({ plantilla: x.plantilla, estilo: {} }))}>Restablecer el estilo</button>
          <button className="hm-chip" onClick={onQuitar}>Quitar los subtítulos</button>
        </div>
      </>}
      {pest === "sitio" && <>
        <div className="hm-nota">También se arrastran con el dedo en el vídeo: sin elegir ninguno se mueven todos; con una tarjeta elegida, solo esa.</div>
        {reg("Horizontal", "x", -0.9, 0.9, 0.005, v => Number(v).toFixed(3), 0.02)}
        {reg("Altura", "y", -0.9, 0.9, 0.005, v => Number(v).toFixed(3), 0.02)}
        {!!propios && <button className="hm-boton" onClick={onPosTodas}>Todas a este sitio ({propios} con sitio propio)</button>}
      </>}
    </Hoja>);
}

/* ---------------- UNA TARJETA DE SUBTÍTULOS ---------------- */
const COLORES_PALABRA = [[null, "Normal", "#bbbbbb"], ["#00ff1d", "Verde", "#00ff1d"], ["#ff0000", "Rojo", "#ff0000"], ["#ffdd00", "Amarillo", "#ffdd00"]];
export function HojaTarjeta({ c, base, alGesto, onPos, onColor, onEscribir, onCerrar }) {
  const e = { ...(base || {}), ...(c.pos || {}) };
  const [pal, setPal] = useState(null);
  const reg = (n, k, a, b, st, fmt, pb) => (
    <Regulador nombre={n} texto={fmt(e[k] || 0)} valor={e[k] || 0} min={a} max={b} paso={st} alGesto={alGesto}
      onCambio={(v, g) => onPos({ x: e.x || 0, y: e.y || 0, tam: e.tam, [k]: v }, g)}
      onMenos={() => onPos({ x: e.x || 0, y: e.y || 0, tam: e.tam, [k]: +Math.max(a, (e[k] || 0) - pb).toFixed(3) })}
      onMas={() => onPos({ x: e.x || 0, y: e.y || 0, tam: e.tam, [k]: +Math.min(b, (e[k] || 0) + pb).toFixed(3) })}/>);
  return (
    <Hoja titulo="Subtítulo" sub={c.pos ? "con sitio propio" : "como todos"} onCerrar={onCerrar}>
      <button className="tm-escribir" onClick={onEscribir}><span>{c.texto || "…"}</span>{I.texto}</button>
      <div className="hm-nota">Corrige lo que se oyó mal. Con las mismas palabras, cada una conserva su momento; si cambias cuántas son, se reparten por igual.</div>
      <div className="tm-sec">Color de cada palabra</div>
      <div className="tm-palabras">
        {(c.palabras || []).map((p, k) => <button key={k} className={"tm-palabra" + (pal === k ? " on" : "")} style={{ color: p[3] || undefined }} onClick={() => setPal(pal === k ? null : k)}>{p[2]}</button>)}
      </div>
      {pal != null && c.palabras && c.palabras[pal] && <div className="hm-chips">
        {COLORES_PALABRA.map(([col, n, vis]) => <button key={n} className={"hm-chip" + ((c.palabras[pal][3] || null) === col ? " on" : "")} onClick={() => onColor(pal, col)}>
          <i className="tm-punto" style={{ background: vis }}/>{n}</button>)}
      </div>}
      <div className="tm-sec">Sitio de este subtítulo</div>
      {reg("Horizontal", "x", -0.9, 0.9, 0.005, v => Number(v).toFixed(3), 0.02)}
      {reg("Altura", "y", -0.9, 0.9, 0.005, v => Number(v).toFixed(3), 0.02)}
      {reg("Tamaño", "tam", 6, 40, 0.5, v => Number(v).toFixed(1), 0.5)}
      {c.pos && <button className="hm-boton" onClick={() => onPos(null)}>Como todos</button>}
    </Hoja>);
}

/* ---------------- GUION: lo que se dice, como un texto ---------------- */
export function HojaGuion({ p, reloj, ir, onQuitar, onDestacar, onCerrar }) {
  const ws = useMemo(() => M.palabrasLinea(p), [p]);
  const mul = useMemo(() => M.muletillas(p), [p]);
  const [sel, setSel] = useState(null);           // [i, j]
  const [varias, setVarias] = useState(false);
  const caja = useRef(null);
  useEffect(() => { setSel(null); }, [ws.length]);
  // la palabra que suena, sin repintar React
  useEffect(() => {
    let ant = -1;
    return reloj.oir(t => {
      const el = caja.current; if (!el) return;
      let k = -1; for (let i = 0; i < ws.length; i++) { if (ws[i].a <= t + 0.01) k = i; else break; }
      if (k >= 0 && t > ws[k].b + 0.4) k = -1;
      if (k === ant) return;
      if (ant >= 0 && el.children[ant]) el.children[ant].classList.remove("ya");
      if (k >= 0 && el.children[k]) { el.children[k].classList.add("ya"); const r = el.children[k].getBoundingClientRect(), rc = el.getBoundingClientRect(); if (r.top < rc.top || r.bottom > rc.bottom) el.children[k].scrollIntoView({ block: "nearest" }); }
      ant = k;
    });
  }, [reloj, ws]);
  if (!ws.length) return (
    <Hoja titulo="Guion" onCerrar={onCerrar}>
      <div className="hm-nota">Aquí sale todo lo que se dice en el vídeo, como un texto: borras frases y se borran del vídeo. Hacen falta los subtítulos (se generan en el PC).</div>
    </Hoja>);
  const [i0, j0] = sel ? [Math.min(...sel), Math.max(...sel)] : [-1, -1];
  const tocar = (k) => {
    if (varias && sel) { setSel([sel[0], k]); return; }
    setSel([k, k]); ir(ws[k].a);
  };
  const quitar = () => {
    if (!sel) return;
    const a = Math.max(ws[i0].a - 0.04, i0 > 0 ? ws[i0 - 1].b : 0), b = Math.min(ws[j0].b + 0.04, j0 + 1 < ws.length ? ws[j0 + 1].a : 1e9);
    onQuitar([[a, b]], `${j0 - i0 + 1} palabra${j0 > i0 ? "s" : ""} quitada${j0 > i0 ? "s" : ""} del vídeo`);
    setSel(null); setVarias(false);
  };
  return (
    <Hoja titulo="Guion" sub={sel ? `${j0 - i0 + 1} elegida${j0 > i0 ? "s" : ""} · ${M.tc(ws[j0].b - ws[i0].a)}` : ws.length + " palabras"} onCerrar={onCerrar}>
      <div className="hm-chips">
        <button className={"hm-chip" + (varias ? " on" : "")} onClick={() => setVarias(v => !v)}>Elegir varias</button>
        <button className="hm-chip" disabled={!sel} onClick={quitar}>Quitar lo elegido</button>
        <button className="hm-chip" disabled={!mul.length} onClick={() => onQuitar(mul, `${mul.length} muletilla${mul.length > 1 ? "s" : ""} quitada${mul.length > 1 ? "s" : ""}`)}>Quitar muletillas ({mul.length})</button>
        <button className="hm-chip" onClick={onDestacar}>Destacar palabras</button>
      </div>
      <div className="hm-nota">{varias ? "Toca la primera palabra y luego la última: se elige todo lo de en medio." : "Toca una palabra para ir ahí. Con «Elegir varias», un trozo entero."} En rojo, las muletillas.</div>
      <div ref={caja} className="tm-guion">
        {ws.map((x, k) => {
          const esMul = mul.some(([a, b]) => x.a >= a - 0.01 && x.b <= b + 0.01);
          const pausa = k > 0 && x.a - ws[k - 1].b > 0.6;
          return <span key={x.id} className={"tm-g" + (k >= i0 && k <= j0 ? " sel" : "") + (esMul ? " mul" : "")} style={pausa ? { marginLeft: 10 } : null} onClick={() => tocar(k)}>{x.w} </span>;
        })}
      </div>
    </Hoja>);
}

/** El texto de una tarjeta/texto que se está escribiendo (lo usa el editor para la capa del teclado). */
export const primeraLinea = (s) => String(s || "").split("\n")[0] || "Texto";
export const finDe = fin;

export const ESTILOS_TEXTOS = `
.tm-teclado{position:fixed;left:0;right:0;z-index:3200;display:flex;flex-direction:column;justify-content:flex-end;background:rgba(0,0,0,.35)}
.tm-tec-caja{background:var(--bg-2);border-top:1px solid var(--border);padding:8px 12px 10px;display:flex;flex-direction:column;gap:8px}
.tm-tec-cab{display:flex;align-items:center;justify-content:space-between}
.tm-tec-cab b{font-size:15px}
.tm-tec-ta{width:100%;box-sizing:border-box;border-radius:10px;border:1px solid var(--border-gold);background:var(--bg);color:var(--text);padding:9px 11px;font-size:16px;line-height:1.35;resize:none;font-family:inherit}
.tm-meter{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.tm-tipo{display:flex;flex-direction:column;align-items:center;gap:6px;border:1px solid var(--border);background:var(--card);border-radius:14px;padding:12px 8px;min-height:96px}
.tm-tipo:active{background:var(--card-2)}
.tm-tipo small{font-size:12px;color:var(--text-3);text-align:center;line-height:1.3}
.tm-muestra{font-size:24px;color:#fff;line-height:1.1}
.tm-sec{font-size:12px;font-weight:800;letter-spacing:.4px;color:var(--text-3);text-transform:uppercase;margin-bottom:-4px}
.tm-pre{max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tm-escribir{display:flex;align-items:center;gap:10px;justify-content:space-between;width:100%;border:1px solid var(--border-gold);background:var(--gold-soft);border-radius:12px;padding:10px 12px;font-size:15px;font-weight:700;min-height:46px;text-align:left}
.tm-escribir span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tm-escribir svg{width:18px;height:18px;flex:none}
.tm-pest{position:sticky;top:-2px;z-index:1;background:var(--bg-2);padding:4px 0}
.tm-colores{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.tm-col{width:40px;height:40px;border-radius:50%;border:2px solid var(--border);padding:0;flex:none;position:relative}
.tm-col.on{border-color:var(--gold);box-shadow:0 0 0 2px var(--gold)}
.tm-col-mas{display:grid;place-items:center;background:conic-gradient(red,yellow,lime,cyan,blue,magenta,red);color:#fff;font-weight:900;font-size:18px;text-shadow:0 1px 2px #000;overflow:hidden}
.tm-col-mas input{position:absolute;inset:0;opacity:0;width:100%;height:100%}
.tm-plantillas{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tm-pl{display:flex;flex-direction:column;gap:5px;border:1px solid var(--border);background:var(--card);border-radius:12px;padding:6px;font-size:13px;font-weight:650;text-align:left}
.tm-pl.on{border-color:var(--gold);background:var(--gold-soft);color:var(--gold) !important}
.tm-pl-muestra{height:46px;border-radius:8px;background:repeating-linear-gradient(45deg,#1b1b1b 0 10px,#222 10px 20px);display:grid;place-items:center;overflow:hidden}
.tm-palabras{display:flex;flex-wrap:wrap;gap:6px}
.tm-palabra{border:1px solid var(--border);background:var(--card);border-radius:9px;padding:6px 13px;font-size:15px;font-weight:700;min-height:44px}
.tm-palabra.on{border-color:var(--gold);box-shadow:0 0 0 1px var(--gold)}
.tm-punto{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:6px;vertical-align:-1px}
.tm-guion{font-size:16px;line-height:2;color:var(--text-2);user-select:none;-webkit-user-select:none;max-height:30dvh;overflow-y:auto;padding-bottom:6px}
.tm-g{padding:3px 2px;border-radius:4px}
.tm-g.sel{background:rgba(212,175,55,.4);color:#fff}
.tm-g.mul{color:#f87171;text-decoration:underline dotted}
.tm-g.ya{background:rgba(96,165,250,.35)}
.hm-chip:disabled{opacity:.4}
`;
