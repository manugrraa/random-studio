import React from "react";
import { fin, largo } from "./modelo";
import { familiaCss } from "./Textos";
import { Estrella } from "./Biblioteca";
const { useState, useEffect, useLayoutEffect, useRef, useMemo } = React;

/* RandomEditor · los SUBTÍTULOS (28/10, él: "un apartado de subtítulos que use lo que tú usas para
   transcribir, con plantillas que se apliquen al seleccionarlas; la primera, la de todos los Shorts").
   Lo que se oye en la pista principal → Whisper (clon/subtitulos.py) → tarjetas en su pista.
   La previsualización convierte el estilo de la plantilla (unidades de CapCut) a píxeles con la misma
   calibración que el motor de exportación, y anima cada palabra con su muelle (o la frase con su pop). */

// estilo de la plantilla (unidades de CapCut) → píxeles del lienzo
export function estiloPx(e, info, W = 1080, H = 1920) {
  const k = Math.min(W, H) / 1080;
  const px = (e.tam || 18) * (info ? info.px_por_tam : 5.481) * k;
  const sh = info ? info.sombra : { distance: 14.948, angle: -45.267, alpha: 0.36298 };
  const d = sh.distance * (info ? info.sombra_px : 0.975) * k, ang = sh.angle * Math.PI / 180;
  return { px, borde: (e.contorno || 0) * px * (info ? info.contorno : 1.113), cx: W / 2 + (e.x || 0) * W / 2, cy: H / 2 - (e.y || 0) * H / 2 + 0.94,
    sdx: d * Math.cos(ang), sdy: -d * Math.sin(ang), salpha: sh.alpha };
}
export const plantillaDe = (info, pista) => {
  const pl = ((info && info.plantillas) || []).find(x=>x.id === (pista && pista.plantilla)) || ((info && info.plantillas) || [])[0];
  return pl ? { ...pl, estilo: { ...pl.estilo, ...((pista && pista.estilo) || {}) } } : null;
};

// lo que se ve de una tarjeta: palabra a palabra o la frase (como clon/subtitulos.items)
export function itemsDe(c, modo) {
  const dur = largo(c);
  if(modo !== "palabra") return [{ w: c.texto, a: c.en, b: c.en + dur }];
  // (v3.40: [a, b, w, color] = la palabra en otro color, como su «vendido» en verde)
  let ws = (c.palabras || []).filter(p=>String(p[2]).trim()).map(p=>[Math.max(0, p[0]), String(p[2]).trim().replace(/[,.;:…]+$/, ""), p[3] || null]).filter(x=>x[1] && x[0] < dur);
  const out = [];
  for(let k = 0; k < ws.length; k++){
    const [a, w, col] = ws[k], b = k + 1 < ws.length ? ws[k + 1][0] : dur;
    if(b - a < 1 / 30 && k + 1 < ws.length){ ws[k + 1] = [a, w + " " + ws[k + 1][1], col || ws[k + 1][2]]; continue; }
    out.push({ w, a: c.en + a, b: c.en + b, col });
  }
  return out;
}
// 31/10: varias sombras difuminadas (las de los estilos de texto de CapCut) → text-shadow; k = px de pantalla por px del lienzo
export function sombrasCss(e, info, px, k) {
  if(!e.sombras || !e.sombras.length) return undefined;
  const spx = info ? info.sombra_px : 0.975;
  return e.sombras.map(s=>{ const d = s.distance * spx * k, a = s.angle * Math.PI / 180, h = (s.color || "#000000").replace("#", "");
    const rgb = [0, 2, 4].map(i=>parseInt(h.slice(i, i + 2), 16) || 0).join(",");
    return `${(d * Math.cos(a)).toFixed(2)}px ${(-d * Math.sin(a)).toFixed(2)}px ${((s.feather || 0) * px * k * 1.6).toFixed(2)}px rgba(${rgb},${s.alpha})`; }).join(", ");
}
const sesgo = e => e.cursiva ? ` skewX(${-e.cursiva}deg)` : "";
const suave = s => s <= 0 ? 0.9 : s >= 0.25 ? 1 : 0.9 + 0.1 * (1 - Math.pow(1 - s / 0.25, 3));
const muelle = u => u <= 0 ? 0.05 : u >= 1 ? 1 : Math.max(0.05, Math.exp(-7 * u) * Math.sin((u - 0.075) * 2 * Math.PI / 0.3) + 1);
const pop = s => s < 0.0333 ? 0.62 + 0.27 * s / 0.0333 : s < 0.0667 ? 0.89 + 0.09 * (s - 0.0333) / 0.0334 : s < 0.1 ? 0.98 + 0.02 * (s - 0.0667) / 0.0333 : 1;

// ---- en la previsualización: la palabra (o frase) que toca, con su animación, fotograma a fotograma
// 19/11, él: «mover los subtítulos en el eje X y en el eje Y a donde yo quiera… tanto uno solo como copiar los
// atributos y añadírselo a otros»: cada tarjeta puede llevar su `pos` ({x, y, tam}, unidades de CapCut) encima del
// estilo de la pista. Arrastrar el subtítulo en el visor mueve esa tarjeta (o todas las elegidas si es una de ellas).
export const estiloTarjeta = (pl, c) => c && c.pos ? { ...pl.estilo, ...c.pos } : pl.estilo;
export function CapaSubtitulos({ proyecto, reloj, info, sel, onElegir, onGesto }) {
  const caja = useRef(null), el = useRef(null), guia = useRef(null), tocado = useRef(0);
  const [esc, setEsc] = useState(0.3);
  const W = proyecto.ancho || 1080, H = proyecto.alto || 1920;
  useEffect(()=>{ const c = caja.current; if(!c) return; const ro = new ResizeObserver(()=>setEsc(c.clientWidth / W)); ro.observe(c); setEsc(c.clientWidth / W); return ()=>ro.disconnect(); },[W]);
  const pista = proyecto.pistas.find(x=>x.tipo==="subtitulos" && !x.muda);
  const pl = plantillaDe(info, pista);
  const items = useMemo(()=>pista && pl ? pista.clips.flatMap(c=>itemsDe(c, pl.modo).map(it=>({...it, id: c.id, pos: c.pos}))).sort((x, y)=>x.a - y.a) : [],[pista, pl && pl.modo, pl && JSON.stringify(pl.estilo)]);
  const ref = useRef({ items, pl, esc }); ref.current = { items, pl, esc, info, cur: ref.current.cur };
  const pintar = t => {
    const e = el.current; if(!e) return;
    const { items, pl } = ref.current;
    const it = items.find(x=>t >= x.a && t < x.b);
    ref.current.cur = it;
    if(!it){ e.style.visibility = "hidden"; return; }
    if(e.textContent !== it.w) e.textContent = it.w;
    { const es = ref.current.esc, ps = estiloPx(it.pos ? { ...pl.estilo, ...it.pos } : pl.estilo, ref.current.info, W, H);
      e.style.left = ps.cx * es + "px"; e.style.top = ps.cy * es + "px"; e.style.fontSize = ps.px * es + "px";
      e.style.webkitTextStroke = ps.borde ? `${ps.borde * 2 * es}px ${pl.estilo.color_contorno || "#000"}` : ""; }
    e.style.color = it.col || pl.estilo.color;
    const s = pl.anim === "muelle" ? muelle((t - it.a) / Math.max(0.01, it.b - it.a)) : pl.anim === "pop" ? pop(t - it.a) : pl.anim === "suave" ? suave(t - it.a) : 1;
    e.style.transform = `translate(-50%,-50%) scale(${s})${sesgo(pl.estilo)}`;
    e.style.visibility = "visible";
  };
  useEffect(()=>reloj.oir(pintar),[reloj]);
  useLayoutEffect(()=>pintar(reloj.t));
  // (la capa está SIEMPRE, aunque no haya subtítulos: si no, no mide la previsualización y la palabra
  // salía con la escala de partida, fuera de sitio)
  if(!pista || !pl) return <div ref={caja} style={{position:"absolute",inset:0,pointerEvents:"none"}}/>;
  const p = estiloPx(pl.estilo, info, W, H);
  const arrastrar = ev => {
    const it = ref.current.cur;
    if(ev.button !== 0 || !it || !onGesto) return;
    ev.preventDefault(); ev.stopPropagation();
    // (19/11, él eligió) sin elegir ese subtítulo se mueven TODOS (el sitio de la pista, el que se guarda en una
    // plantilla); si está elegido, solo los elegidos (cada uno con su sitio propio)
    const todos = !(sel && sel.has(it.id));
    const ids = todos ? new Set() : new Set(pista.clips.filter(c=>sel.has(c.id)).map(c=>c.id));
    const base = Object.fromEntries(pista.clips.filter(c=>ids.has(c.id)).map(c=>{ const e = estiloTarjeta(pl, c); return [c.id, { x: e.x || 0, y: e.y || 0, tam: e.tam }]; }));
    const comun = { x: pl.estilo.x || 0, y: pl.estilo.y || 0 };
    const propios = Object.fromEntries(pista.clips.filter(c=>c.pos).map(c=>{ const e = estiloTarjeta(pl, c); return [c.id, { x: e.x || 0, y: e.y || 0 }]; }));
    const b0 = todos ? comun : base[it.id], x0 = ev.clientX, y0 = ev.clientY;
    let movido = false;
    const mover = m => {
      const es = ref.current.esc, dx = (m.clientX - x0) / es, dy = (m.clientY - y0) / es;
      if(!movido && Math.hypot(dx, dy) < 3 / es) return;
      if(!movido){ movido = true; onGesto("inicio"); }
      let ux = dx / (W / 2), uy = -dy / (H / 2);
      if(Math.abs(b0.x + ux) < 8 / es / (W / 2)) ux = -b0.x;           // imán al centro
      if(guia.current) guia.current.style.display = Math.abs(b0.x + ux) < 1e-9 ? "block" : "none";
      const r = v => Math.round(v * 1000) / 1000;
      const pr = proyecto;
      // (los que tienen sitio propio se desplazan lo mismo: «todos» se mueven juntos)
      if(todos){ onGesto("durante", {...pr, pistas: pr.pistas.map(pi=>pi.id !== pista.id ? pi : {...pi, estilo: { ...(pi.estilo || {}), x: r(comun.x + ux), y: r(comun.y + uy) },
        clips: pi.clips.map(c=>{ const o = propios[c.id]; return o ? {...c, pos: {...c.pos, x: r(o.x + ux), y: r(o.y + uy)}} : c; })})}); return; }
      onGesto("durante", {...pr, pistas: pr.pistas.map(pi=>pi.id !== pista.id ? pi : {...pi, clips: pi.clips.map(c=>!ids.has(c.id) ? c :
        {...c, pos: { ...(c.pos || {}), x: r(base[c.id].x + ux), y: r(base[c.id].y + uy), ...(c.pos && c.pos.tam != null ? {} : base[c.id].tam != null ? { tam: base[c.id].tam } : {}) }})})});
    };
    // (7-12, M2: con eventos de puntero, para el dedo del móvil; allí tocarlo sin moverlo elige esa tarjeta)
    const tactil = ev.pointerType === "touch";
    if(tactil) tocado.current = Date.now();
    const soltar = () => { window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); window.removeEventListener("pointercancel", soltar);
      if(guia.current) guia.current.style.display = "none"; if(movido) onGesto("fin"); else if(tactil && onElegir) onElegir(it.id); };
    window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar); window.addEventListener("pointercancel", soltar);
  };
  return (
    <div ref={caja} style={{position:"absolute",inset:0,pointerEvents:"none",overflow:"hidden"}}>
      <div ref={guia} style={{display:"none",position:"absolute",left:"50%",top:0,bottom:0,borderLeft:"1px solid #f472b6"}}/>
      <div ref={el} onPointerDown={arrastrar} onClick={ev=>{ if(Date.now() - tocado.current < 800) ev.stopPropagation(); }} title="Arrástralo para moverlos todos (si lo eliges en la línea de tiempo, solo ese)" style={{pointerEvents: onGesto ? "auto" : "none",cursor:"move",touchAction:"none",position:"absolute",left:p.cx * esc,top:p.cy * esc,transform:"translate(-50%,-50%)",whiteSpace:pl.modo === "palabra" ? "nowrap" : "normal",
        width:pl.modo === "palabra" ? undefined : W * 0.82 * esc,textAlign:"center",visibility:"hidden",textShadow:sombrasCss(pl.estilo, info, p.px, esc),
        fontFamily:familiaCss(pl.estilo.fuente),fontSize:p.px * esc,lineHeight:1.15,color:pl.estilo.color,
        WebkitTextStroke: p.borde ? `${p.borde * 2 * esc}px ${pl.estilo.color_contorno || "#000"}` : undefined, paintOrder:"stroke fill",
        filter: pl.estilo.sombra ? `drop-shadow(${p.sdx * esc}px ${p.sdy * esc}px 0 rgba(0,0,0,${p.salpha}))` : undefined}}/>
    </div>);
}

// ---- el apartado de la biblioteca: plantillas, generar y el estilo de los subtítulos
function Muestra({ pl, info }) {
  const p = estiloPx(pl.estilo, info), k = 26 / p.px;
  return <span style={{fontFamily:familiaCss(pl.estilo.fuente),fontSize:26,color:pl.estilo.color,whiteSpace:"nowrap",
    textShadow:sombrasCss(pl.estilo, info, p.px, k),transform:sesgo(pl.estilo) || undefined,display:"inline-block",
    WebkitTextStroke: p.borde ? `${Math.max(1.5, p.borde * 2 * k)}px ${pl.estilo.color_contorno || "#000"}` : undefined, paintOrder:"stroke fill",
    filter: pl.estilo.sombra ? `drop-shadow(${p.sdx * k}px ${p.sdy * k}px 0 rgba(0,0,0,${p.salpha}))` : undefined}}>{pl.modo === "palabra" ? "palabra" : "una frase"}</span>;
}

export function PanelSubtitulos({ onPosTodas, info, pista, elegida, setElegida, maxPal, setMaxPal, onGenerar, ocupado, generando, onPlantilla, onEstilo, alGesto, onQuitar, fuentes,
                                  favs = [], onFav, soloFavs, vacioFavs, onGuardarPlantilla, onBorrarPlantilla, ia, setIa, contexto, setContexto,
                                  pistasOir = [], pistaOir, setPistaOir, siguenVoz, setSiguenVoz }) {
  const [nombrePl, setNombrePl] = useState(null);   // v3.43.3: el nombre de la plantilla nueva (window.prompt no existe en la app)
  if(!info) return <div style={{fontSize:12.5,color:"#888",padding:8}}>Cargando las plantillas…</div>;
  const actual = plantillaDe(info, pista || { plantilla: elegida });
  const e = actual ? actual.estilo : {};
  const fila = { display:"flex", alignItems:"center", justifyContent:"space-between", gap:8 };
  const desl = (n, campo, a, b, st, fmt) => (
    <label style={{display:"flex",flexDirection:"column",gap:4,fontSize:12}}><span style={fila}>{n}<span style={{color:"#999"}}>{fmt(e[campo] ?? 0)}</span></span>
      <input type="range" min={a} max={b} step={st} value={e[campo] ?? 0} onPointerDown={()=>alGesto("inicio")} onPointerUp={()=>alGesto("fin")}
        onChange={ev=>onEstilo({[campo]: Number(ev.target.value)}, true)}/></label>);
  const conocidas = (fuentes || []).filter(f=>/lilita|luckiest|bangers|komika|segoe ui black|impact|arial black|alfa slab|coolvetica/i.test(f.familia + " " + f.estilo));
  return (
    <div style={{display:"flex",flexDirection:"column",gap:10,paddingBottom:6}}>
      <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4,padding:"4px 2px 0"}}>PLANTILLAS</div>
      <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>Clic en una = queda como predeterminada (los próximos subtítulos se generan con ella). Ajusta el estilo abajo o en un subtítulo y «Guardar como plantilla».</div>
      {soloFavs && !info.plantillas.some(pl=>favs.includes(pl.id)) && vacioFavs}
      {info.plantillas.filter(pl=>!soloFavs || favs.includes(pl.id)).map(pl=>{
        const on = (pista ? pista.plantilla : elegida) === pl.id;
        return (
          <div key={pl.id} style={{position:"relative"}}>
          {onFav && <Estrella on={favs.includes(pl.id)} onClick={()=>onFav(pl.id)} style={{position:"absolute",right:6,top:6,zIndex:1,background:"rgba(0,0,0,0.55)"}}/>}
          {pl.propia && onBorrarPlantilla && <button onClick={()=>{ if(window.confirm(`¿Quitar tu plantilla «${pl.nombre}»?`)) onBorrarPlantilla(pl.id); }} className="rd-ico"
            style={{position:"absolute",right:34,top:6,zIndex:1,width:24,height:24,fontSize:12,background:"rgba(0,0,0,0.55)"}} title="Quitar esta plantilla tuya">✕</button>}
          <button onClick={()=>{ setElegida(pl.id); setMaxPal(pl.max_pal); if(pista) onPlantilla(pl.id); }} className="rd-medio"
            style={{width:"100%",flexDirection:"column",alignItems:"stretch",padding:8,gap:6,cursor:"pointer",textAlign:"left",borderColor:on?"rgba(212,175,55,0.7)":undefined,background:on?"rgba(212,175,55,0.08)":undefined}}
            title={pl.ayuda}>
            <div style={{height:50,borderRadius:6,background:"repeating-linear-gradient(45deg,#1b1b1b 0 10px,#202020 10px 20px)",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}><Muestra pl={pl} info={info}/></div>
            <div style={{fontSize:12,fontWeight:650,color:on?"var(--gold)":"#eee",display:"flex",justifyContent:"space-between",gap:6}}>{pl.nombre}
              {elegida === pl.id && <span style={{fontSize:10,fontWeight:600,color:"var(--gold)"}} title="Los subtítulos nuevos se generan con esta">Predeterminada</span>}</div>
            <div style={{fontSize:10.5,color:"#8a8a8a",lineHeight:1.35}}>{pl.ayuda}</div>
          </button>
          </div>);
      })}
      <label style={{display:"flex",flexDirection:"column",gap:4,fontSize:12}}><span style={fila}>Palabras por tarjeta<span style={{color:"#999"}}>{maxPal}</span></span>
        <input type="range" min={1} max={6} step={1} value={maxPal} onChange={ev=>setMaxPal(Number(ev.target.value))}/></label>
      {setIa && <label style={{...fila,cursor:"pointer",fontSize:12}} title="Whisper escucha y después Claude repasa el texto entero y corrige lo que se oyó mal (acentos, nombres, marcas), sin mover el tiempo de cada palabra">
        <span>Corregir con IA lo que se oye mal</span><input type="checkbox" checked={!!ia} onChange={ev=>setIa(ev.target.checked)}/></label>}
      {setIa && ia && <input value={contexto || ""} onChange={ev=>setContexto(ev.target.value)} className="rd-input" placeholder="De qué va (nombres, marcas, sitio…) para que acierte más"
        title="Por ejemplo: «concesionario Carental en La Carlota; salen Dani y Agustín; Audi Q8, TDI»"/>}
      {/* 30-11 (4.25) de qué pista salen: la de su cara y su voz puede no ser la principal. 15-12: una, varias o TODAS a la
          vez (se escuchan juntas, montadas como suenan, en una sola pasada) */}
      {setPistaOir && (()=>{ const todas = pistaOir === "*", sel = todas ? pistasOir.map(x=>x.id) : (Array.isArray(pistaOir) ? pistaOir : [pistaOir || "v1"]);
        return <div style={{display:"flex",flexDirection:"column",gap:4,fontSize:12}} title="Las pistas cuyo sonido se escucha para sacar los subtítulos (se guarda en este proyecto)">
          <span style={fila}>Escuchar<span style={{color:"#888",fontSize:11}}>{todas ? "todas las pistas" : sel.length > 1 ? sel.length + " pistas a la vez" : "una pista"}</span></span>
          <label style={{...fila,justifyContent:"flex-start",gap:7,cursor:"pointer"}}>
            <input type="checkbox" checked={todas} onChange={ev=>setPistaOir(ev.target.checked ? "*" : ["v1"])}/><span>Todas las pistas con sonido</span></label>
          {pistasOir.map(x=><label key={x.id} style={{...fila,justifyContent:"flex-start",gap:7,cursor:todas ? "default" : "pointer",opacity:todas ? 0.55 : 1}}>
            <input type="checkbox" disabled={todas} checked={sel.includes(x.id)}
              onChange={ev=>{ const n = ev.target.checked ? [...sel, x.id] : sel.filter(y=>y !== x.id); setPistaOir(n.length ? n : ["v1"]); }}/><span>{x.et}</span></label>)}
        </div>; })()}
      <button onClick={onGenerar} disabled={ocupado} className="rd-btn primario" style={{justifyContent:"center",padding:"8px 0"}}
        title="Escucha lo que suena en las pistas marcadas en «Escuchar», juntas (Whisper large-v3) y lo pone en tarjetas. Cada archivo se escucha una vez: rehacerlos tras cortar es inmediato">
        {generando ? (ia ? "Escuchando y corrigiendo…" : "Escuchando…") : pista ? "Volver a generar los subtítulos" : "Generar subtítulos"}</button>
      {pista && <>
        <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4,padding:"6px 2px 0"}}>ESTILO · {pista.clips.length} TARJETAS</div>
        <div style={fila}><span style={{fontSize:12}}>Color</span><input type="color" value={e.color || "#ffffff"} onChange={ev=>onEstilo({color:ev.target.value})}/></div>
        {desl("Tamaño", "tam", 6, 40, 0.5, v=>Number(v).toFixed(1))}
        {desl("Horizontal (izquierda ← → derecha)", "x", -0.9, 0.9, 0.005, v=>Number(v).toFixed(3))}
        {desl("Altura (abajo ← → arriba)", "y", -0.9, 0.9, 0.005, v=>Number(v).toFixed(3))}
        {/* 18-12: las tarjetas siguen a su voz al cortar, mover o recortar los clips (modelo.seguirVoz) */}
        {setSiguenVoz && <label style={{...fila,cursor:"pointer",fontSize:12}} title="Si mueves, cortas o recortas el clip de la voz, sus subtítulos van con él (y se quitan las palabras recortadas). Una tarjeta que mueves a mano se queda donde la pones">
          <span>Siguen a la voz al cortar o mover<div style={{fontSize:10.5,color:"#888"}}>{pista.clips.filter(c=>c.fuente).length} de {pista.clips.length} tarjetas enlazadas a su voz</div></span>
          <input type="checkbox" checked={!!siguenVoz} onChange={ev=>setSiguenVoz(ev.target.checked)}/></label>}
        {pista.clips.some(c=>c.pos) && <button onClick={()=>onPosTodas && onPosTodas()} className="rd-btn" style={{justifyContent:"center"}}
          title="Quita el sitio propio de cada tarjeta: vuelven todas a este">Todas a este sitio ({pista.clips.filter(c=>c.pos).length} con sitio propio)</button>}
        {desl("Contorno", "contorno", 0, 0.3, 0.005, v=>Number(v).toFixed(3))}
        <div style={fila}><span style={{fontSize:12}}>Color del contorno</span><input type="color" value={e.color_contorno || "#000000"} onChange={ev=>onEstilo({color_contorno:ev.target.value})}/></div>
        <label style={{...fila,cursor:"pointer",fontSize:12}}><span>Sombra</span><input type="checkbox" checked={!!e.sombra} onChange={ev=>onEstilo({sombra:ev.target.checked})}/></label>
        {desl("Cursiva", "cursiva", 0, 20, 1, v=>v ? v + "°" : "no")}
        {conocidas.length > 0 && <label style={{display:"flex",flexDirection:"column",gap:4,fontSize:12}}>Fuente
          <select value={e.fuente} onChange={ev=>onEstilo({fuente:ev.target.value})} className="rd-input">
            {!conocidas.some(f=>f.archivo===e.fuente) && <option value={e.fuente}>{(e.fuente||"").split(/[\\/]/).pop()}</option>}
            {conocidas.map(f=><option key={f.archivo} value={f.archivo}>{f.familia}{f.estilo !== "Regular" ? " · " + f.estilo : ""}</option>)}
          </select></label>}
        <div style={{display:"flex",gap:6}}>
          <button onClick={()=>onPlantilla(pista.plantilla)} className="rd-btn" style={{flex:1,justifyContent:"center"}} title="Vuelve al estilo de la plantilla">Restablecer estilo</button>
          <button onClick={onQuitar} className="rd-btn" style={{flex:1,justifyContent:"center"}}>Quitar subtítulos</button>
        </div>
        {onGuardarPlantilla && (nombrePl == null
          ? <button onClick={()=>setNombrePl((actual ? actual.nombre : "Mi plantilla") + " (mía)")}
              className="rd-btn primario" style={{justifyContent:"center"}} title="Guarda este estilo como una plantilla más (sale en la lista para los próximos vídeos)">Guardar como plantilla</button>
          : <div style={{display:"flex",gap:6}}>
              <input autoFocus value={nombrePl} onChange={ev=>setNombrePl(ev.target.value)} className="rd-input" style={{flex:1,minWidth:0}} placeholder="Nombre de tu plantilla"
                onKeyDown={ev=>{ ev.stopPropagation(); if(ev.key==="Enter" && nombrePl.trim()){ onGuardarPlantilla(nombrePl.trim()); setNombrePl(null); } if(ev.key==="Escape") setNombrePl(null); }} />
              <button onClick={()=>{ if(nombrePl.trim()){ onGuardarPlantilla(nombrePl.trim()); setNombrePl(null); } }} className="rd-btn primario">Guardar</button>
              <button onClick={()=>setNombrePl(null)} className="rd-ico" title="Cancelar">{"×"}</button>
            </div>)}
      </>}
    </div>);
}

// ---- el inspector de una tarjeta
const COLORES_PALABRA = [[null, "Normal"], ["#00ff1d", "Verde"], ["#ff0000", "Rojo"], ["#ffdd00", "Amarillo"]];
export function InspectorSub({ c, alGesto, cambiar, onColor, base, onPos, onGuardarPlantilla, dictar }) {
  const e = { ...(base || {}), ...(c.pos || {}) };
  const [nombrePl, setNombrePl] = useState(null);
  const desl = (n, k, mn, mx, st, f) => <label style={{display:"flex",flexDirection:"column",gap:2,fontSize:11.5,color:"#aaa"}}>
    <span style={{display:"flex",justifyContent:"space-between"}}>{n}<b style={{color:"#ddd",fontWeight:600}}>{f(e[k] || 0)}</b></span>
    <input type="range" min={mn} max={mx} step={st} value={e[k] || 0} onPointerDown={()=>alGesto("inicio")} onPointerUp={()=>alGesto("fin")}
      onChange={ev=>onPos({ x: e.x || 0, y: e.y || 0, tam: e.tam, [k]: Number(ev.target.value) }, true)}/></label>;
  return (
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      {/* 21-12 (él: «que las cajas donde se escribe estén lo primero en el inspector y después las opciones de transformación») */}
      <textarea value={c.texto} rows={2} className="rd-input" style={{resize:"vertical",fontFamily:"inherit",lineHeight:1.4}}
        onFocus={()=>alGesto("inicio")} onBlur={()=>alGesto("fin")} onChange={ev=>cambiar(ev.target.value)}/>
      {dictar}
      <div style={{fontSize:11.5,color:"#888",lineHeight:1.5}}>Corrige lo que se oyó mal (o díctalo). Con las mismas palabras, cada una conserva su momento; si cambias cuántas son, se reparten por igual. El estilo de todas, en la pestaña Subtítulos.</div>
      {onPos && <div style={{display:"flex",flexDirection:"column",gap:6,padding:8,borderRadius:8,background:"rgba(255,255,255,0.04)"}}>
        <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}>SITIO DE ESTE SUBTÍTULO {c.pos ? "· PROPIO" : "· COMO TODOS"}</div>
        {desl("Horizontal (izquierda ← → derecha)", "x", -0.9, 0.9, 0.005, v=>Number(v).toFixed(3))}
        {desl("Altura (abajo ← → arriba)", "y", -0.9, 0.9, 0.005, v=>Number(v).toFixed(3))}
        {desl("Tamaño", "tam", 6, 40, 0.5, v=>Number(v).toFixed(1))}
        <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>También puedes arrastrarlo en el visor mientras esté elegido (si eliges varios, se mueven juntos). Sin elegir nada, arrastrar mueve todos.</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          {c.pos && <button onClick={()=>onPos(null)} className="rd-btn" style={{flex:1,justifyContent:"center"}} title="Vuelve al sitio y tamaño de todos (los de la pestaña Subtítulos)">Como todos</button>}
        </div>
        {/* 30-11 (4.23, él: «ajusté un subtítulo y no pude guardarlo como predefinido»): este, como plantilla para todos */}
        {onGuardarPlantilla && (nombrePl == null
          ? <button onClick={()=>setNombrePl("Mis subtítulos")} className="rd-btn primario" style={{justifyContent:"center"}}
              title="Guarda el estilo de los subtítulos con el sitio y el tamaño de este como plantilla: todos pasan a verse así y los próximos se generan ya así">Guardar como plantilla</button>
          : <div style={{display:"flex",gap:6}}>
              <input autoFocus value={nombrePl} onChange={ev=>setNombrePl(ev.target.value)} className="rd-input" style={{flex:1,minWidth:0}} placeholder="Nombre de la plantilla"
                onFocus={ev=>ev.target.select()} onKeyDown={ev=>{ ev.stopPropagation(); if(ev.key==="Enter" && nombrePl.trim()){ onGuardarPlantilla(nombrePl.trim(), c.pos || {}); setNombrePl(null); } if(ev.key==="Escape") setNombrePl(null); }}/>
              <button onClick={()=>{ if(nombrePl.trim()){ onGuardarPlantilla(nombrePl.trim(), c.pos || {}); setNombrePl(null); } }} className="rd-btn primario">Guardar</button>
              <button onClick={()=>setNombrePl(null)} className="rd-ico" title="Cancelar">{"×"}</button>
            </div>)}
        <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>Para ponerle este sitio a otros: «Copiar atributos» arriba, elige los demás y «Pegar».</div>
      </div>}
      <div style={{fontFamily:"ui-monospace, Consolas, monospace",fontSize:11,color:"#999",lineHeight:1.6}}>
        {(c.palabras||[]).map((p, k)=><div key={k} style={{display:"flex",alignItems:"center",gap:6}}><span style={{flex:1,color:p[3] || undefined}}>{(c.en + p[0]).toFixed(2)} s · {p[2]}</span>
          {onColor && COLORES_PALABRA.map(([col, n])=><button key={n} onClick={()=>onColor(k, col)} title={"Esta palabra: " + n.toLowerCase()}
            style={{width:14,height:14,borderRadius:4,border:"1px solid " + ((p[3] || null) === col ? "#fff" : "#444"),background:col || "#bbb",padding:0,cursor:"pointer"}}/>)}</div>)}
      </div>
    </div>);
}
