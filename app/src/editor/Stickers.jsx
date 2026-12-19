import React from "react";
import { I } from "./iconos";
import { fileUrl } from "./Vista";
import { PanelContadores } from "./Contadores";
import { PanelHorarios } from "./Horarios";
const { useState, useMemo } = React;

/* RandomEditor · STICKERS (17-12, él: «habilita los stickers: la biblioteca de memes del VFX del RandomClon… y el paquete
   de emojis de iPhone, el más actualizado, en PNG»). Dos apartados: Memes (Biblioteca/VFX/Memes con sus subcarpetas;
   «Nuevos (por revisar)» es lo que bajó la investigación de memes y él criba) y Emojis (Biblioteca/VFX/Emojis iPhone, de
   macOS 26 con los de iOS 26.4, buscables en español). Se meten con un clic (en el cabezal, en una pista de stickers encima)
   o arrastrándolos a la línea de tiempo. Favoritos con ☆ (en este PC, como el resto de la biblioteca). */
const norm = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const FAV = "\u2605fav";

function Celda({ m, onMeter, fav, onFav, grande }) {
  const t = grande ? 86 : 50;
  return (
    <div data-medio draggable onDragStart={e=>{ e.dataTransfer.setData("application/x-randomeditor", JSON.stringify({...m, sticker:true})); e.dataTransfer.effectAllowed = "copy"; }}
      onClick={()=>onMeter({...m, sticker:true}, "video")} title={m.nombre + (m.video ? " (vídeo)" : "") + " · clic: en el cabezal · o arrástralo"}
      style={{position:"relative",width:t,height:t,borderRadius:6,background:"#151515",border:"1px solid #242424",cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden",flexShrink:0}}
      className="rd-sticker">
      {m.video ? <video src={fileUrl(m.ruta) + "#t=0.5"} muted preload="metadata" style={{width:"100%",height:"100%",objectFit:"contain"}}
          onMouseEnter={e=>{ e.currentTarget.play().catch(()=>{}); }} onMouseLeave={e=>{ e.currentTarget.pause(); }}/>
        : <img src={fileUrl(m.ruta)} loading="lazy" alt={m.nombre} draggable={false} style={{maxWidth:grande ? "100%" : 40,maxHeight:grande ? "100%" : 40,objectFit:"contain"}}/>}
      {m.video && <span style={{position:"absolute",left:3,bottom:2,fontSize:9,color:"#ddd",background:"rgba(0,0,0,0.6)",borderRadius:3,padding:"0 3px"}}>vídeo</span>}
      <button onClick={e=>{ e.stopPropagation(); onFav(m.ruta); }} onMouseDown={e=>e.stopPropagation()} className={"rd-fav"+(fav?" on":"")}
        style={{position:"absolute",right:1,top:0,background:"none",border:"none",fontSize:12,cursor:"pointer",color:fav ? "var(--gold)" : "rgba(255,255,255,0.35)",padding:2}}
        title={fav ? "Quitar de favoritos" : "Añadir a favoritos"}>{fav ? "\u2605" : "\u2606"}</button>
    </div>);
}

// (18-12) apartados: Memes, Emojis, Armas y Skins (RIVALS Wiki: Armas, Charms y Skins, buscables) y Contadores; (19-12) Horario
const APARTADOS = [["memes", "Memes"], ["emojis", "Emojis"], ["rivals", "Armas y Skins"], ["contadores", "Contadores"], ["horario", "Horario"]];
const SIN_LISTA = new Set(["contadores", "horario"]);
export function Stickers({ stickers, onMeter, favs, onFav, onRecargar, onContador }) {
  const [apartado, setApartado] = useState(()=>{ try { return localStorage.getItem("red_stickers_ap") || "memes"; } catch(e){ return "memes"; } });
  const [cat, setCat] = useState("");
  const [busca, setBusca] = useState("");
  const ir = a => { setApartado(a); setCat(""); try { localStorage.setItem("red_stickers_ap", a); } catch(e){} };
  const lista = stickers ? (apartado === "memes" ? stickers.memes : apartado === "rivals" ? (stickers.rivals || []) : stickers.emojis) : null;
  const cats = useMemo(()=>lista ? [...new Set(lista.map(m=>m.categoria))] : [], [lista]);
  const q = norm(busca.trim());
  const filtrada = useMemo(()=>(lista || []).filter(m=>(cat === FAV ? favs.includes(m.ruta) : !cat || m.categoria === cat)
    && (!q || norm(m.nombre).includes(q) || (m.claves || []).some(k=>norm(k).includes(q)) || m.emoji === busca.trim())), [lista, cat, q, favs, busca]);
  const TOPE = 600;
  return (
    <div style={{display:"flex",flexDirection:"column",gap:6,minHeight:0}}>
      <div style={{display:"flex",gap:4}}>
        {APARTADOS.map(([k, l])=><button key={k} onClick={()=>ir(k)} className={"rd-chip"+(apartado===k?" on":"")} style={{flex:"1 1 40%",padding:"4px 2px"}}>
          {l}{stickers && !SIN_LISTA.has(k) ? " · " + ((k === "memes" ? stickers.memes : k === "rivals" ? stickers.rivals || [] : stickers.emojis).length) : ""}</button>)}
        <button onClick={onRecargar} className="rd-ico" style={{width:26,height:26}} title="Volver a leer las carpetas (si has borrado o añadido memes)">↻</button>
      </div>
      {apartado === "contadores" ? <PanelContadores onMeter={onContador}/> : apartado === "horario" ? <PanelHorarios onMeter={onMeter}/> : <>
      <div style={{display:"flex",gap:6}}><input value={busca} onChange={e=>setBusca(e.target.value)} placeholder={apartado === "emojis" ? "Buscar emoji (risa, fuego, calavera…)" : apartado === "rivals" ? "Buscar arma, charm o skin (AK-47, katana…)" : "Buscar meme…"} className="rd-input" style={{flex:1,minWidth:0}}/>
        <button onClick={()=>setBusca("")} disabled={!busca} className="rd-ico" title="Borrar la búsqueda" style={{opacity:busca ? 1 : 0.35,fontSize:15}}>✕</button></div>
      <div style={{display:"flex",gap:4,flexWrap:"wrap",maxHeight:74,overflowY:"auto"}}>
        <button onClick={()=>setCat(cat === FAV ? "" : FAV)} className={"rd-chip"+(cat===FAV?" on":"")}>{"\u2605"} Favoritos · {(lista || []).filter(m=>favs.includes(m.ruta)).length}</button>
        <button onClick={()=>setCat("")} className={"rd-chip"+(!cat?" on":"")}>Todo</button>
        {cats.map(x=><button key={x} onClick={()=>setCat(x)} className={"rd-chip"+(cat===x?" on":"")}>{x}</button>)}
      </div>
      {!stickers && <div style={{fontSize:12.5,color:"#888",padding:8}}>Cargando los stickers…</div>}
      {stickers && !filtrada.length && <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8,padding:"28px 10px",color:"#777",fontSize:12.5,textAlign:"center"}}>
        <div style={{transform:"scale(1.6)",opacity:0.6}}>{I.sticker}</div>
        {cat === FAV ? "Aún no tienes favoritos aquí. Pulsa \u2606 en los que quieras tener a mano." : q ? "Nada coincide." : "No hay nada en esta carpeta."}</div>}
      <div style={{display:"flex",flexWrap:"wrap",gap:4,alignContent:"flex-start"}}>
        {filtrada.slice(0, TOPE).map(m=><Celda key={m.ruta} m={m} onMeter={onMeter} fav={favs.includes(m.ruta)} onFav={onFav} grande={apartado !== "emojis"}/>)}
      </div>
      {filtrada.length > TOPE && <div style={{fontSize:11,color:"#777",textAlign:"center",padding:6}}>Y {filtrada.length - TOPE} más: busca o elige una categoría.</div>}
      </>}
    </div>);
}
