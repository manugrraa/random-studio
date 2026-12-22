import React from "react";
import { I } from "./iconos";
import { ACCIONES, combo, comboBonito, leerPropios, ponerPropios } from "./atajos";
import { createPortal } from "react-dom";
import { fin } from "./modelo";
const { useState, useEffect, useRef } = React;

/* RandomEditor · lo que mide cómo va: el contador de FPS, el medidor de volumen y los ajustes de
   rendimiento (28/10, él: "un contador de FPS en la esquina izquierda del reproductor; si va a
   empeorar el rendimiento, no lo hagas"). Ni el contador ni el medidor pasan por React: escriben en
   su elemento directamente, el contador una vez por segundo. */

const leerLS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch(e){ return d; } };
const ponerLS = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} };
export function useAjuste(k, d) {
  const [v, setV] = useState(()=>leerLS(k, d));
  return [v, x => { const n = typeof x === "function" ? x(v) : x; ponerLS(k, n); setV(n); }];
}

// FPS de la interfaz (lo fluida que va la ventana) y, reproduciendo, los del vídeo y los que pierde
export function Fps({ vista, jugando }) {
  const el = useRef(null);
  const jRef = useRef(jugando); jRef.current = jugando;
  useEffect(()=>{
    let n = 0, raf, t0 = performance.now(), antes = null;
    const paso = ahora => {
      n++;
      if(ahora - t0 >= 1000){
        const fps = Math.round(n * 1000 / (ahora - t0)); n = 0; t0 = ahora;
        let txt = `${fps} FPS`, malo = fps < 45;
        const v = vista.current && vista.current.activoV && vista.current.activoV();
        const q = v && v.getVideoPlaybackQuality ? v.getVideoPlaybackQuality() : null;
        if(q && jRef.current && antes && antes.v === v){
          const vid = q.totalVideoFrames - antes.total, perd = q.droppedVideoFrames - antes.perd;
          txt += `  ·  vídeo ${Math.max(0, vid)}${perd > 0 ? `  ·  ${perd} perdidos` : ""}`;
          if(perd > 2) malo = true;
        }
        antes = q ? { v, total: q.totalVideoFrames, perd: q.droppedVideoFrames } : null;
        if(el.current){ el.current.textContent = txt; el.current.style.color = malo ? "#fca5a5" : fps < 55 ? "#fde68a" : "#86efac"; }
      }
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return ()=>cancelAnimationFrame(raf);
  },[vista]);
  return <div ref={el} style={{position:"absolute",left:10,top:8,zIndex:2,fontFamily:"ui-monospace, Consolas, monospace",fontSize:11,fontWeight:700,
    padding:"2px 7px",borderRadius:5,background:"rgba(0,0,0,0.6)",color:"#86efac",pointerEvents:"none",whiteSpace:"nowrap"}}>— FPS</div>;
}

// el medidor de volumen (como el de CapCut, a la derecha del reproductor): sale de las ondas ya
// calculadas, así que no cuesta nada (no hay que analizar el audio en vivo)
/* 18-12 (él: «la barra de sonido, más realista, para detectar si el sonido está bien; me suena bajito, pero a lo mejor
   está perfecto»): mide lo que SUENA de verdad (el motor de audio, antes del volumen de escucha), como los medidores de
   los editores: dos barras de pico en dBFS (izquierda y derecha) con escala, retención del pico y aviso de saturación, y
   la SONORIDAD en LUFS (EBU R128, la que usan YouTube y TikTok): la del momento (400 ms) en grande, la barra de 3 s con la
   franja buena (−16 a −12, objetivo −14) y la integrada de lo que llevas escuchado. Clic: empezar a medir de nuevo.
   Sin motor de audio (raro), la estimación de antes con las ondas. */
const DB_MIN = -60;
const posDb = db => Math.max(0, Math.min(1, (db - DB_MIN) / -DB_MIN));
const aDb = v => v > 1e-9 ? 20 * Math.log10(v) : -120;
const colorLufs = l => l == null || l < -40 ? "#777" : l >= -16 && l <= -12 ? "#22c55e" : l > -12 && l <= -9 ? "#eab308" : l > -9 ? "#ef4444" : l >= -20 ? "#eab308" : "#60a5fa";
export function Medidor({ reloj, proyecto, ondas, motor }) {
  const r = useRef({}), est = useRef({ hist: [], bloques: [], ultBloque: 0, pico: [-120, -120], picoT: [0, 0], sat: 0, sonaba: false });
  const pRef = useRef(proyecto); pRef.current = proyecto;
  const oRef = useRef(ondas); oRef.current = ondas;
  const reiniciar = () => { const e = est.current; e.hist = []; e.bloques = []; e.pico = [-120, -120]; e.sat = 0; pintarNums(null, null, null); };
  const pintarNums = (mom, corto, integ) => {
    const x = r.current;
    if(x.mom){ x.mom.textContent = mom == null || mom < -60 ? "—" : mom.toFixed(1); x.mom.style.color = colorLufs(mom); }
    if(x.int) x.int.textContent = integ == null ? "—" : integ.toFixed(1);
    if(x.lu){ const h = corto == null ? 0 : posDb(corto);    /* (en la misma escala que los números de la izquierda) */ x.lu.style.transform = `scaleY(${h})`; x.lu.style.background = colorLufs(corto); }
  };
  useEffect(()=>{
    let raf;
    const paso = () => {
      raf = requestAnimationFrame(paso);
      const e = est.current, x = r.current, ahora = performance.now();
      const m = motor && motor.medidas ? motor.medidas() : null;
      let picos = null;
      if(m){
        if(!e.sonaba){ e.hist = []; e.bloques = []; e.ultBloque = ahora; }     // (cada vez que empieza a sonar, se mide de nuevo)
        e.sonaba = true;
        picos = [aDb(m.pL), aDb(m.pR)];
        e.hist.push([ahora, m.k]);
        while(e.hist.length && ahora - e.hist[0][0] > 3000) e.hist.shift();
        const media = ms => { const l = e.hist.filter(h=>ahora - h[0] <= ms); return l.length ? l.reduce((a, h)=>a + h[1], 0) / l.length : 0; };
        const lufs = v => v > 1e-12 ? -0.691 + 10 * Math.log10(v) : -120;
        const mom = lufs(media(400)), corto = lufs(media(3000));
        if(ahora - e.ultBloque >= 100){ e.ultBloque = ahora; if(mom > -70) e.bloques.push(media(400)); }
        let integ = null;
        if(e.bloques.length){ const prom = e.bloques.reduce((a, b)=>a + b, 0) / e.bloques.length, rel = lufs(prom) - 10;
          const ok = e.bloques.filter(b=>lufs(b) > rel); if(ok.length) integ = lufs(ok.reduce((a, b)=>a + b, 0) / ok.length); }
        pintarNums(mom, corto, integ);
      } else {
        e.sonaba = false;
        if(!motor || !motor.disponible){
          // (sin motor de audio) la estimación de antes, con las ondas de cada clip
          const t = reloj.t; let s2 = 0;
          pRef.current.pistas.forEach(pi=>{ if(pi.muda) return; const c = pi.clips.find(y=>t >= y.en && t < fin(y)); if(!c || c.silencio) return;
            const o = oRef.current[c.ruta], od = o && (Array.isArray(o) ? o : o.p); if(!od || !od.length) return;
            const dt = (!Array.isArray(o) && o.dt) || (c.dur_src || 1) / od.length, ini = (!Array.isArray(o) && o.inicio) || 0;
            const v = (od[Math.max(0, Math.min(od.length - 1, Math.floor((c.desde + (t - c.en) * (c.velocidad || 1) - ini) / dt)))] || 0) * (c.vol ?? 1); s2 += v * v; });
          const d = aDb(Math.sqrt(s2)); picos = [d, d];
        } else picos = [-120, -120];
      }
      [0, 1].forEach(k=>{
        const d = picos[k];
        if(d >= e.pico[k] || ahora - e.picoT[k] > 1500){ e.pico[k] = d; e.picoT[k] = ahora; }
        if(d >= -0.1) e.sat = ahora;
        const b = x["b" + k], ph = x["p" + k];
        if(b) b.style.clipPath = `inset(${((1 - posDb(d)) * 100).toFixed(2)}% 0 0 0)`;
        if(ph){ ph.style.bottom = (posDb(e.pico[k]) * 100).toFixed(2) + "%"; ph.style.opacity = e.pico[k] > DB_MIN ? 1 : 0; }
      });
      if(x.sat) x.sat.style.background = ahora - e.sat < 3000 ? "#ef4444" : "#3a1a1a";
    };
    raf = requestAnimationFrame(paso);
    return ()=>cancelAnimationFrame(raf);
  },[reloj, motor]);
  const grad = `linear-gradient(to top, #22c55e 0%, #22c55e ${posDb(-18) * 100}%, #eab308 ${posDb(-18) * 100}%, #eab308 ${posDb(-6) * 100}%, #ef4444 ${posDb(-6) * 100}%, #ef4444 100%)`;
  const marcas = [0, -6, -12, -18, -24, -36, -48, -60];
  const barra = k => <div style={{position:"relative",width:7,height:"100%",background:"#141414",borderRadius:2,overflow:"hidden"}}>
    <div style={{position:"absolute",inset:0,background:grad,opacity:0.14}}/>
    <div ref={el=>{ r.current["b" + k] = el; }} style={{position:"absolute",inset:0,background:grad,clipPath:"inset(100% 0 0 0)",willChange:"clip-path"}}/>
    <div ref={el=>{ r.current["p" + k] = el; }} style={{position:"absolute",left:0,right:0,height:2,bottom:0,background:"#fff",opacity:0}}/>
  </div>;
  return (
    <div onClick={e=>{ e.stopPropagation(); reiniciar(); }} title={"Sonido de la mezcla (lo que se exporta, sin el volumen de escucha).\n"
      + "Arriba: sonoridad del momento en LUFS. YouTube, TikTok e Instagram dejan todo a unos −14 LUFS: si el número está en verde (−16 a −12) mientras hablas, está bien aunque a ti te suene bajo.\n"
      + "Barras: picos en dBFS (izquierda y derecha); nunca deben tocar 0 (el piloto rojo de arriba avisa de que satura).\n"
      + "Barra «LU»: sonoridad de los últimos 3 s, con la franja buena. «Int»: la de todo lo que llevas escuchado.\nClic: medir de nuevo."}
      style={{display:"flex",flexDirection:"column",alignItems:"center",gap:4,alignSelf:"stretch",margin:"10px 2px",width:62,flexShrink:0,cursor:"pointer",userSelect:"none"}}>
      <div ref={el=>{ r.current.sat = el; }} style={{width:40,height:4,borderRadius:2,background:"#3a1a1a"}}/>
      <div style={{textAlign:"center",lineHeight:1}}>
        <div ref={el=>{ r.current.mom = el; }} style={{fontFamily:"ui-monospace, Consolas, monospace",fontSize:13,fontWeight:700,color:"#777"}}>—</div>
        <div style={{fontSize:8.5,color:"#777",letterSpacing:0.4,marginTop:2}}>LUFS</div>
      </div>
      <div style={{position:"relative",flex:1,minHeight:60,display:"flex",gap:2,width:"100%",justifyContent:"center"}}>
        <div style={{position:"relative",width:16}}>{marcas.map(m=><span key={m} style={{position:"absolute",right:1,bottom:`calc(${posDb(m) * 100}% - 5px)`,fontSize:8,color:"#6b6b6b",fontFamily:"ui-monospace, Consolas, monospace"}}>{m}</span>)}</div>
        {barra(0)}{barra(1)}
        <div style={{position:"relative",width:9,height:"100%",background:"#141414",borderRadius:2,overflow:"hidden",marginLeft:3}} title="LU">
          <div style={{position:"absolute",left:0,right:0,bottom:`${posDb(-16) * 100}%`,height:`${(posDb(-12) - posDb(-16)) * 100}%`,background:"rgba(34,197,94,0.25)"}}/>
          <div ref={el=>{ r.current.lu = el; }} style={{position:"absolute",inset:0,transformOrigin:"bottom",transform:"scaleY(0)",opacity:0.85,willChange:"transform"}}/>
          <div style={{position:"absolute",left:0,right:0,bottom:`${posDb(-14) * 100}%`,height:1.5,background:"#d4af37"}}/>
        </div>
      </div>
      <div style={{fontSize:8.5,color:"#777",textAlign:"center",lineHeight:1.2}}>Int<br/><span ref={el=>{ r.current.int = el; }} style={{fontFamily:"ui-monospace, Consolas, monospace",fontSize:10.5,color:"#bbb"}}>—</span></div>
    </div>);
}

// los ajustes del editor: rendimiento (gráfica dedicada, etc.), proxies y el contador
// 8/11 (fase 3, Premiere): tus atajos. Pulsa la tecla nueva en el recuadro y elige qué hace (lo mismo que una del editor)
function AtajosPropios() {
  const [prop, setProp] = useState(leerPropios);
  const [nueva, setNueva] = useState("");
  const [accion, setAccion] = useState(ACCIONES[0][0]);
  const guardar = o => { ponerPropios(o); setProp(o); };
  const nombre = c => (ACCIONES.find(a=>a[0]===c) || [c, comboBonito(c)])[1];
  return <div style={{display:"flex",flexDirection:"column",gap:7}}>
    <b style={{fontSize:13.5}}>Atajos propios</b>
    <span style={{fontSize:11,color:"#888"}}>Una tecla tuya que hace lo mismo que otra del editor (la de siempre sigue funcionando).</span>
    {Object.entries(prop).map(([k, v])=><div key={k} style={{display:"flex",alignItems:"center",gap:6,fontSize:12}}>
      <kbd style={{padding:"2px 6px",border:"1px solid #444",borderRadius:4,fontFamily:"ui-monospace, Consolas, monospace"}}>{comboBonito(k)}</kbd>
      <span style={{flex:1,color:"#bbb"}}>→ {nombre(v)}</span>
      <button className="rd-ico peligro" style={{width:22,height:22}} title="Quitar" onClick={()=>{ const o = {...prop}; delete o[k]; guardar(o); }}>×</button></div>)}
    <div style={{display:"flex",gap:5}}>
      <input readOnly value={nueva ? comboBonito(nueva) : ""} placeholder="Pulsa la tecla…" className="rd-input" style={{width:96,padding:"4px 7px"}}
        onKeyDown={e=>{ e.preventDefault(); e.stopPropagation(); if(["Control","Shift","Alt","Meta"].includes(e.key)) return; setNueva(combo(e)); }}/>
      <select value={accion} onChange={e=>setAccion(e.target.value)} className="rd-input" style={{flex:1,minWidth:0,padding:"4px 5px"}}>
        {ACCIONES.map(([c, n])=><option key={c} value={c}>{n} ({comboBonito(c)})</option>)}</select>
      <button className="rd-btn" style={{padding:"4px 8px"}} disabled={!nueva || nueva === accion} onClick={()=>{ guardar({...prop, [nueva]: accion}); setNueva(""); }}>Añadir</button>
    </div>
  </div>;
}

export function AjustesEditor({ abierto, onCerrar, usarProxies, setUsarProxies, verFps, setVerFps, verMedidor, setVerMedidor, proxiesListos, proxiesTotal, toast }) {
  const [r, setR] = useState(null);
  const [cambiado, setCambiado] = useState(false);
  useEffect(()=>{ if(abierto && window.studioFS.rendimientoLeer) window.studioFS.rendimientoLeer().then(setR); },[abierto]);
  if(!abierto) return null;
  const modo = async m => { const x = await window.studioFS.rendimientoPoner(m); if(x.error){ toast(x.error); return; } setR(v=>({...v, modo:m})); setCambiado(true); };
  const fila = { display:"flex", alignItems:"center", justifyContent:"space-between", gap:12 };
  const casilla = (v, set, txt, ayuda) => (
    <label style={{...fila, cursor:"pointer"}}><span>{txt}<div style={{fontSize:11,color:"#888",marginTop:2}}>{ayuda}</div></span>
      <input type="checkbox" checked={v} onChange={e=>set(e.target.checked)} style={{accentColor:"var(--gold)",width:16,height:16}}/></label>);
  return createPortal(
    /* (22-12, su norma: nada se cierra al pulsar fuera) una ventana sin fondo: se cierra con la X o con el botón */
    <div style={{position:"fixed",right:12,top:52,zIndex:2000}}>
      <div className="rd-menu" style={{right:12,top:52,width:340,maxHeight:"calc(100vh - 70px)",overflowY:"auto",padding:14,display:"flex",flexDirection:"column",gap:14,fontSize:12.5}}>
        <div style={fila}><b style={{fontSize:13.5}}>Rendimiento</b><button onClick={onCerrar} className="rd-ico" style={{width:26,height:26}} title="Cerrar">{I.cerrar}</button></div>
        <div style={{display:"flex",gap:6}}>
          {[["equilibrado","Equilibrado"],["alto","Alto"],["maximo","Máximo"]].map(([k,l])=>
            <button key={k} onClick={()=>modo(k)} className={"rd-btn"+(r && r.modo===k ? " on" : "")} style={{flex:1,justifyContent:"center"}}>{l}</button>)}
        </div>
        <div style={{fontSize:11.5,color:"#999",lineHeight:1.55}}>
          <b style={{color:"#ccc"}}>Equilibrado</b>: lo normal de Chromium (en tu portátil, la gráfica Intel).<br/>
          <b style={{color:"#ccc"}}>Alto</b>: la gráfica NVIDIA dibuja el editor; nada forzado. Recomendado.<br/>
          <b style={{color:"#ccc"}}>Máximo</b>: además quita los límites de seguridad de la gráfica y reserva hasta 8 GB de RAM.<br/>
          {r && <>Ahora: {r.gpu || "gráfica sin identificar"} · {r.nucleos} hilos · {r.ram} GB de RAM</>}
        </div>
        {cambiado && <button onClick={()=>window.studioFS.reiniciar()} className="rd-btn primario" style={{justifyContent:"center"}}>Reiniciar RandomStudio para aplicarlo</button>}
        <div style={{height:1,background:"#2a2a2a"}}/>
        {casilla(usarProxies, setUsarProxies, "Previsualizar con proxies",
          proxiesTotal ? `Copias ligeras para que cortar y saltar no dé tirones (${proxiesListos}/${proxiesTotal} listas). Al exportar se usa el original.` : "Copias ligeras para que cortar y saltar no dé tirones. Al exportar se usa el original.")}
        {casilla(verFps, setVerFps, "Contador de FPS", "En la esquina del reproductor. No resta rendimiento: se actualiza una vez por segundo.")}
        {casilla(verMedidor, setVerMedidor, "Medidor de volumen", "A la derecha del reproductor.")}
        <div style={{height:1,background:"#2a2a2a"}}/>
        <AtajosPropios/>
      </div>
    </div>, document.body);
}
