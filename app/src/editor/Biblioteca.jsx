import React from "react";
import { I } from "./iconos";
import { fileUrl } from "./Vista";
import { corto } from "./modelo";
import { familiaCss } from "./Textos";
import { Stickers } from "./Stickers";
const { useState, useRef, useEffect, useCallback, memo } = React;

/* RandomEditor · la biblioteca: sus Clips Recortados (las recopilaciones arriba, como carpetas),
   la Música por género, los SFX por categoría, los TEXTOS (normal y el de los títulos) y, preparados
   para lo que venga, Stickers y Efectos. Lo de audio se escucha antes de meterlo; todo se mete con ＋
   o arrastrándolo a la línea de tiempo, justo donde se suelta. */
// 28/10, él: "que se puedan poner favoritos en todos los apartados del editor y que salgan en un subapartado
// como «Logos y animaciones», «Impactos»… pero el primero". Se guardan en este PC: { pestaña: [clave, …] }
const FAV = "\u2605fav";                 // el «subapartado» Favoritos (va antes de Todo y de las categorías)
const CLAVE_FAV = "red_favoritos";
const leerFavs = () => { try { return JSON.parse(localStorage.getItem(CLAVE_FAV)) || {}; } catch(e){ return {}; } };
export function Estrella({ on, onClick, style }) {
  return <button onClick={e=>{ e.stopPropagation(); onClick(); }} onMouseDown={e=>e.stopPropagation()} className={"rd-ico rd-fav"+(on?" on":"")}
    style={{width:24,height:24,fontSize:14,...style}} title={on ? "Quitar de favoritos" : "Añadir a favoritos"}>{on ? "\u2605" : "\u2606"}</button>;
}

const PESTANAS = [["clips","Clips",I.archivo],["musica","Música",I.oir],["sfx","SFX",I.sonido],["texto","Texto",I.texto],["subtitulos","Subtítulos",I.subs],["guion","Guion",I.texto],["voces","Voces",I.voz],["stickers","Stickers",I.sticker],["efectos","Efectos",I.efecto]];

const Fila = memo(function Fila({ m, pestana, oyendo, onOir, onMeter, cat, fav, onFav }) {
  return (
    <div data-medio draggable onDragStart={e=>{ e.dataTransfer.setData("application/x-randomeditor", JSON.stringify(m)); e.dataTransfer.effectAllowed = "copy"; }}
      className="rd-medio" title="Arrástralo a la línea de tiempo o pulsa ＋">
      {pestana==="clips" ? <div style={{width:30,height:52,borderRadius:4,background:m.mini?`#111 url("${fileUrl(m.mini)}") center/cover`:"#111",flexShrink:0}}/>
        : <button onClick={()=>onOir(m)} className={"rd-ico"+(oyendo?" on":"")} style={{width:26,height:26}} title="Escuchar">{oyendo ? I.parar : I.oir}</button>}
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:12,fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{m.nombre}</div>
        <div style={{fontSize:10.5,color:"#8a8a8a",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
          {m.dur!=null ? corto(m.dur) : ""}{m.bpm ? ` · ${Math.round(m.bpm)} bpm` : ""}{m.animo ? ` · ${m.animo}` : ""}{pestana==="musica" && m.segura ? " · sin copyright" : ""}{pestana==="sfx" && (!cat || cat===FAV) ? ` · ${m.categoria}` : ""}</div>
      </div>
      <Estrella on={fav} onClick={()=>onFav(pestana, m.ruta)}/>
      <button onClick={()=>onMeter(m, pestana==="clips"?"video":"audio")} className="rd-ico" style={{width:28,height:28}} title={pestana==="clips"?"Al final de la pista principal":"En el cabezal"}>{I.mas}</button>
    </div>);
});

// una recopilación: una carpeta (como en el explorador); se abre para ver sus clips
function Carpeta({ r, onAbrir, fav, onFav }) {
  return (
    <div role="button" tabIndex={0} onClick={()=>onAbrir(r)} onKeyDown={e=>{ if(e.key==="Enter" && e.target===e.currentTarget) onAbrir(r); }} className="rd-medio"
      style={{textAlign:"left",cursor:"pointer",width:"100%"}} title="Abrir la recopilación">
      <div style={{width:30,height:30,display:"flex",alignItems:"center",justifyContent:"center",color:"var(--gold)",flexShrink:0}}>{I.carpeta}</div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:12,fontWeight:650,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap",color:"#eee"}}>{r.n} · {r.nombre}</div>
        <div style={{fontSize:10.5,color:"#8a8a8a"}}>{r.clips.length} clip{r.clips.length!==1?"s":""} · {corto(r.clips.reduce((a,c)=>a+(c.dur||0),0))}</div>
      </div>
      <Estrella on={fav} onClick={()=>onFav("recops", r.carpeta)}/>
      <span style={{color:"#777",fontSize:16,paddingRight:4}}>›</span>
    </div>);
}

// los textos que se pueden meter: el normal y el de los títulos de los Shorts
function Textos({ presets, onTexto, favs, onFav, soloFavs, vacio, estilos = [], onQuitar }) {
  if(!presets) return <div style={{fontSize:12.5,color:"#888",padding:8}}>Cargando…</div>;
  const todos = [
    { id:"titulo", nombre:"Título", ayuda:"Como los títulos de los Shorts: en la línea cámara/juego, una línea, contorno y sombra", estilo:presets.titulo, muestra:"Título del Short 😭" },
    { id:"normal", nombre:"Texto", ayuda:"Un texto normal en el centro (cámbiale lo que quieras)", estilo:presets.normal, muestra:"Texto" },
    // (8/11, fase 3) los estilos que guardaste tú, desde las propiedades de un texto
    // (30-11, 4.23) los textos predefinidos: con su texto y lo que dura
    ...estilos.map(x=>({ id:"est:" + x.id, propio:x, nombre:x.nombre, ayuda:`Tu texto predefinido${x.dur ? ` · ${(+x.dur).toFixed(1)} s` : ""}${x.texto ? "" : " (solo el estilo)"}`,
      estilo:{color_borde:"#000", borde:0, ...x.estilo}, muestra:String(x.texto || x.nombre).split("\n")[0].slice(0, 24) })),
  ];
  const items = soloFavs ? todos.filter(it=>favs.includes(it.id)) : todos;
  if(!items.length) return vacio;
  return <>
    {!soloFavs && !estilos.length && <div style={{fontSize:11,color:"#888",lineHeight:1.5,padding:"2px 2px 4px"}}>Tus textos predefinidos salen aquí. Para crear uno: elige un texto en la línea de tiempo y, en Propiedades, «Textos predefinidos» › Guardar.</div>}
    {items.map(it=>(
    <div key={it.id} data-medio draggable onDragStart={e=>{ e.dataTransfer.setData("application/x-randomeditor", JSON.stringify({texto:it.id, nombre:it.nombre})); e.dataTransfer.effectAllowed = "copy"; }}
      className="rd-medio" title={it.ayuda} style={{flexDirection:"column",alignItems:"stretch",padding:8,gap:6}}>
      <div style={{height:58,borderRadius:6,background:"repeating-linear-gradient(45deg,#1b1b1b 0 10px,#202020 10px 20px)",display:"flex",alignItems:"center",justifyContent:"center",overflow:"hidden"}}>
        <span style={{fontFamily:familiaCss(it.estilo.fuente),fontSize:it.id==="titulo"?22:24,color:it.estilo.color,whiteSpace:"nowrap",
          WebkitTextStroke:`${Math.max(2, (it.estilo.borde || 0)/4)}px ${it.estilo.color_borde || "#000"}`,paintOrder:"stroke fill",filter:it.estilo.sombra?"drop-shadow(1px 2px 0 rgba(0,0,0,.6))":undefined}}>{it.muestra}</span>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:6}}>
        <div style={{flex:1,minWidth:0}}><div style={{fontSize:12,fontWeight:650}}>{it.nombre}</div><div style={{fontSize:10.5,color:"#8a8a8a",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{it.ayuda}</div></div>
        <Estrella on={favs.includes(it.id)} onClick={()=>onFav("texto", it.id)}/>
        {it.propio && onQuitar && <button onClick={()=>{ if(window.confirm(`¿Quitar el texto predefinido «${it.nombre}»?`)) onQuitar(it.propio.id); }} className="rd-ico" style={{width:24,height:28}} title="Quitar este predefinido">{I.cerrar}</button>}
        <button onClick={()=>onTexto(it.id)} className="rd-ico" style={{width:28,height:28}} title="En el cabezal (Ctrl+T: texto normal)">{I.mas}</button>
      </div>
    </div>))}
  </>;
}

// 31/10: los EFECTOS (reluciente, destellos...): solo el efecto o el efecto y su sonido, cada uno en su pista
function Efectos({ efectos, onEfecto }) {
  if(!efectos) return <div style={{fontSize:12.5,color:"#888",padding:8}}>Cargando los efectos…</div>;
  return efectos.map(e=>(
    <div key={e.id} data-medio draggable onDragStart={ev=>{ ev.dataTransfer.setData("application/x-randomeditor", JSON.stringify({efecto:e.id, nombre:e.nombre})); ev.dataTransfer.effectAllowed = "copy"; }}
      className="rd-medio" title={e.desc + " · arrástralo a una pista de vídeo"} style={{padding:8}}>
      <div style={{width:30,height:30,display:"flex",alignItems:"center",justifyContent:"center",color:"var(--gold)",flexShrink:0}}>{I.efecto}</div>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontSize:12,fontWeight:650}}>{e.nombre} <span style={{fontWeight:400,color:"#888",fontSize:10.5}}>· {e.dur} s</span></div>
        <div style={{fontSize:10.5,color:"#8a8a8a",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{e.sfx_nombre ? "♪ " + e.sfx_nombre : "sin sonido"}</div>
      </div>
      <button onClick={()=>onEfecto(e, false)} className="rd-ico" style={{width:28,height:28}} title="Solo el efecto, en el cabezal">{I.mas}</button>
      {e.sfx && <button onClick={()=>onEfecto(e, true)} className="rd-ico" style={{width:34,height:28,fontSize:11}} title={"El efecto y su sonido (" + e.sfx_nombre + "), cada uno en su pista"}>＋♪</button>}
    </div>));
}

/* 8/11 (optimización: al arrastrar o recortar, la biblioteca entera se volvía a pintar en cada movimiento) solo se repinta
   si cambia algo suyo. Los paneles (Voces, Subtítulos, Guion) se comparan por lo que llevan; el Guion, solo si se está viendo. */
const mismoPanel = (a, b) => {
  if(a === b) return true;
  if(!a || !b || a.type !== b.type) return false;
  const pa = a.props, pb = b.props, ks = Object.keys(pa);
  return ks.length === Object.keys(pb).length && ks.every(k=>pa[k] === pb[k] || (typeof pa[k] === "function" && typeof pb[k] === "function"));
};
const igualBiblio = (a, b) => Object.keys(b).every(k=>{
  if(a[k] === b[k]) return true;
  if(k === "panelGuion"){ let tab = ""; try { tab = localStorage.getItem("red_pestana"); } catch(e){} return tab !== "guion" || mismoPanel(a[k], b[k]); }
  if(k.startsWith("panel")) return mismoPanel(a[k], b[k]);
  return false;
});
export const Biblioteca = React.memo(BibliotecaBase, igualBiblio);
function BibliotecaBase({ carpetaProyecto, medios, biblio, presets, onMeter, onArchivos, onTexto, onMeterTodos, panelSubs, panelVoces, panelGuion, efectos, onEfecto, estilosTexto, onQuitarTexto, stickers, onRecargarStickers, onContador }) {
  const [pestana, setPestana] = useState(()=>{ try { return localStorage.getItem("red_pestana") || "clips"; } catch(e){ return "clips"; } });
  const [cat, setCat] = useState("");
  const [busca, setBusca] = useState("");
  const [oyendo, setOyendo] = useState(null);
  const [recop, setRecop] = useState(null);         // la recopilación abierta
  const [favs, setFavs] = useState(leerFavs);
  useEffect(()=>{ try { localStorage.setItem(CLAVE_FAV, JSON.stringify(favs)); } catch(e){} },[favs]);
  // (estable: las filas no se repintan por esto)
  const alternarFav = useCallback((donde, clave)=>setFavs(f=>{
    const l = f[donde] || [];
    return {...f, [donde]: l.includes(clave) ? l.filter(x=>x!==clave) : [...l, clave]};
  }),[]);
  const favDe = donde => favs[donde] || [];
  const oido = useRef(null);
  useEffect(()=>()=>{ if(oido.current) oido.current.pause(); },[]);
  useEffect(()=>{ try { localStorage.setItem("red_pestana", pestana); } catch(e){} },[pestana]);
  const oir = m => {
    if(!oido.current) oido.current = new Audio();
    const a = oido.current;
    if(oyendo===m.ruta){ a.pause(); setOyendo(null); return; }
    a.src = fileUrl(m.ruta); a.currentTime = 0; a.volume = 0.8; a.play().catch(()=>{}); setOyendo(m.ruta);
    a.onended = () => setOyendo(null);
  };
  const deAudio = pestana==="musica" || pestana==="sfx";
  const soloFavs = cat === FAV;
  const favsAqui = favDe(pestana);
  // en Favoritos de Clips (fuera de una recopilación) salen también los clips favoritos que están DENTRO de las recopilaciones
  const clipsTodos = medios ? [...medios.clips, ...(medios.recopilaciones || []).flatMap(r=>r.clips)].filter((m, i, a)=>a.findIndex(x=>x.ruta===m.ruta)===i) : null;
  const lista = pestana==="clips" ? (medios ? (recop ? recop.clips : soloFavs ? clipsTodos : medios.clips) : null) : deAudio ? (biblio ? (pestana==="musica" ? biblio.musica : biblio.sfx) : null) : [];
  const cats = pestana==="sfx" ? (biblio ? biblio.categorias_sfx : []) : pestana==="musica" ? (biblio ? biblio.generos : []) : [];
  const q = busca.trim().toLowerCase();
  const filtrada = (lista||[]).filter(m=>(soloFavs ? favsAqui.includes(m.ruta) : (!cat || m.categoria===cat)) && (!q || m.nombre.toLowerCase().includes(q)));
  // (15-12, 4.131.0) la carpeta de montaje que mandó Brutos va la PRIMERA (es la de este proyecto)
  const delProyecto = carpetaProyecto && carpetaProyecto.clips && carpetaProyecto.clips.length
    ? { carpeta: "\u0000proyecto", n: "Montaje", nombre: carpetaProyecto.nombre || "Montaje", clips: carpetaProyecto.clips, proyecto: true } : null;
  const carpetas = pestana==="clips" && !recop && (medios || delProyecto) ? [...(delProyecto ? [delProyecto] : []), ...((medios && medios.recopilaciones) || [])].filter(r=>(!soloFavs || favDe("recops").includes(r.carpeta))
    && (!q || r.nombre.toLowerCase().includes(q) || r.clips.some(c=>c.nombre.toLowerCase().includes(q)))) : [];
  const vacio = (icono, txt) => <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:10,padding:"36px 12px",color:"#777",fontSize:12.5,textAlign:"center"}}>
    <div style={{transform:"scale(1.8)",opacity:0.6}}>{icono}</div>{txt}</div>;
  const sinFavs = <div style={{fontSize:12.5,color:"#888",padding:"14px 8px",textAlign:"center"}}>Aún no tienes favoritos aquí. Pulsa {"\u2606"} en lo que quieras tener a mano.</div>;
  // cuántos favoritos hay en esta pestaña (en Clips, también las recopilaciones)
  const nFavs = pestana==="clips" ? (recop ? recop.clips.filter(m=>favsAqui.includes(m.ruta)).length : favsAqui.length + (recop ? 0 : favDe("recops").length)) : favsAqui.length;
  const conFavs = ["clips","musica","sfx","texto","subtitulos"].includes(pestana);
  return (
    <div className="rd-panel" style={{display:"flex",flexDirection:"column",minHeight:0,height:"100%"}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(7, 1fr)",gap:2,padding:6,borderBottom:"1px solid #2a2a2a"}}>
        {PESTANAS.map(([k,l,ic])=><button key={k} onClick={()=>{ setPestana(k); setCat(""); setRecop(null); }} className={"rd-tab"+(pestana===k?" on":"")} title={l}
          style={{display:"flex",flexDirection:"column",alignItems:"center",gap:2,padding:"5px 0",fontSize:9.5,minWidth:0}}>{ic}<span style={{maxWidth:"100%",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{l}</span></button>)}
      </div>
      {(pestana==="clips" || deAudio) && <div style={{display:"flex",gap:6,padding:"8px 8px 4px"}}>
        <input value={busca} onChange={e=>setBusca(e.target.value)} placeholder="Buscar…" className="rd-input" style={{flex:1,minWidth:0}}/>
        {/* (17-12, él: «al lado de meter archivos, una X para borrar lo escrito») */}
        <button onClick={()=>setBusca("")} disabled={!busca} className="rd-ico" title="Borrar la búsqueda" style={{opacity:busca ? 1 : 0.35,fontSize:15}}>✕</button>
        <button onClick={onArchivos} className="rd-ico" title="Meter archivos del disco (Ctrl+I)">{I.archivo}</button>
      </div>}
      {recop && <div style={{display:"flex",gap:6,margin:"4px 8px"}}>
        <button onClick={()=>setRecop(null)} className="rd-btn" style={{flex:1,minWidth:0,justifyContent:"flex-start",overflow:"hidden"}} title="Volver a todos los clips">‹ {recop.n} · {recop.nombre}</button>
        <button onClick={()=>onMeterTodos(recop)} className="rd-btn primario" title="Todos los momentos, seguidos y en tu orden, al final de la pista principal">Meter todos en orden</button>
      </div>}
      {conFavs && <div style={{display:"flex",gap:4,flexWrap:"wrap",padding:"4px 8px",maxHeight:96,overflowY:"auto"}}>
        <button onClick={()=>setCat(soloFavs ? "" : FAV)} className={"rd-chip"+(soloFavs?" on":"")} title="Lo que has marcado con la estrella">{"\u2605"} Favoritos · {nFavs}</button>
        <button onClick={()=>setCat("")} className={"rd-chip"+(!cat?" on":"")}>Todo</button>
        {cats.map(x=><button key={x} onClick={()=>setCat(x)} className={"rd-chip"+(cat===x?" on":"")}>{x} · {(lista||[]).filter(m=>m.categoria===x).length}</button>)}
      </div>}
      <div style={{overflowY:"auto",flex:1,padding:"4px 8px 8px",display:"flex",flexDirection:"column",gap:4}}>
        {pestana==="texto" && <Textos presets={presets} onTexto={onTexto} favs={favsAqui} onFav={alternarFav} soloFavs={soloFavs} vacio={sinFavs} estilos={estilosTexto} onQuitar={onQuitarTexto}/>}
        {pestana==="subtitulos" && panelSubs && React.cloneElement(panelSubs, { favs: favsAqui, onFav: id=>alternarFav("subtitulos", id), soloFavs, vacioFavs: sinFavs })}
        {pestana==="voces" && panelVoces}
        {pestana==="guion" && panelGuion}
        {pestana==="stickers" && <Stickers stickers={stickers} onMeter={onMeter} favs={favDe("stickers")} onFav={r=>alternarFav("stickers", r)} onRecargar={onRecargarStickers} onContador={onContador}/>}
        {pestana==="efectos" && <Efectos efectos={efectos} onEfecto={onEfecto}/>}
        {(pestana==="clips" || deAudio) && lista===null && <div style={{fontSize:12.5,color:"#888",padding:8}}>{pestana==="clips" ? "Cargando los clips…" : "Ordenando la biblioteca…"}</div>}
        {carpetas.length>0 && <>
          <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4,padding:"4px 2px 0"}}>{carpetas[0].proyecto ? "CARPETAS" : "RECOPILACIONES"}</div>
          {carpetas.map(r=><Carpeta key={r.carpeta} r={r} fav={favDe("recops").includes(r.carpeta)} onFav={alternarFav} onAbrir={x=>{ setRecop(x); setBusca(""); setCat(""); }}/>)}
          <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4,padding:"8px 2px 0"}}>CLIPS</div>
        </>}
        {(pestana==="clips" || deAudio) && filtrada.slice(0,400).map(m=><Fila key={m.ruta} m={m} pestana={pestana==="clips"?"clips":pestana} oyendo={oyendo===m.ruta} onOir={oir} onMeter={onMeter} cat={cat}
          fav={favsAqui.includes(m.ruta)} onFav={alternarFav}/>)}
        {(pestana==="clips" || deAudio) && lista && !filtrada.length && !carpetas.length && (soloFavs && !q ? sinFavs : <div style={{fontSize:12.5,color:"#888",padding:8}}>Nada coincide.</div>)}
      </div>
    </div>);
}
