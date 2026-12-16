import React from "react";
import { fileUrl } from "./Vista";
const { useState } = React;

/* RandomEditor · IGUALAR EL VOLUMEN (16-12, él: «seleccionar varios clips y estabilizar el volumen del audio… que suenen
   igual, no que los ponga a todos a 14 dB; que lo pueda regular para que suenen más o menos; y en referencia al clip que
   yo seleccione»). Se mide lo que SUENA de cada clip (su voz mejorada si la tiene; clon.py redsonoridad, LUFS) y a cada
   uno se le pone el volumen que lo deja sonando como el de referencia (con el volumen que este ya tenga). Después,
   «−1 dB / +1 dB» sube o baja todos a la vez sin perder lo igualados que están.
   16-12 (él: «sale un montón de clips en la lista y no sé cuál es la referencia; que le dé a un botón y el próximo clip que
   pulse sea la referencia»): la referencia se ELIGE EN LA LÍNEA DE TIEMPO (botón → clic en el clip), puede ser cualquier
   clip con sonido (esté elegido o no) y queda marcada en verde («REFERENCIA») en la línea de tiempo. */
const dB = v => v <= 0.0001 ? "−∞" : ((20 * Math.log10(v) >= 0 ? "+" : "") + (20 * Math.log10(v)).toFixed(1));
const conSonido = c => c && c.ruta && !c.imagen && !c.efecto;

export function IgualarVolumen({ elegidos, refClip, eligiendo, onElegir, onQuitarRef, onIrRef, nombreDe, medir, aplicar, toast }) {
  const [midiendo, setMidiendo] = useState(false);
  const destino = elegidos.filter(c=>conSonido(c) && (!refClip || c.id !== refClip.id));
  if(!elegidos.some(conSonido)) return null;
  const igualar = async () => {
    if(!refClip){ toast("Primero elige el clip de referencia"); return; }
    if(!destino.length){ toast("Elige en la línea de tiempo los clips que quieres igualar (además de la referencia)"); return; }
    setMidiendo(true);
    try {
      const son = await medir([refClip, ...destino]);
      const lr = son[refClip.id] && son[refClip.id].lufs;
      if(lr == null){ toast("El clip de referencia no suena (está mudo): elige otro"); return; }
      const objetivo = lr + 20 * Math.log10(Math.max(1e-4, refClip.vol ?? 1));     // cómo suena AHORA la referencia
      const vols = {}, topes = [], mudos = [];
      for(const c of destino){
        const l = son[c.id] && son[c.id].lufs;
        if(l == null){ mudos.push(nombreDe(c)); continue; }
        let v = Math.pow(10, (objetivo - l) / 20);
        if(v > 4){ topes.push(nombreDe(c)); v = 4; }
        vols[c.id] = +v.toFixed(4);
      }
      const n = aplicar(vols);
      toast(`${n} clip${n !== 1 ? "s" : ""} igualado${n !== 1 ? "s" : ""} a la referencia (suena a ${objetivo.toFixed(1)} LUFS)`
        + (topes.length ? ` · ${topes.length} no llega${topes.length > 1 ? "n" : ""} (muy flojo${topes.length > 1 ? "s" : ""}: quedan a +12 dB)` : "")
        + (mudos.length ? ` · ${mudos.length} sin sonido` : "") + " · Ctrl+Z para deshacer");
    } catch(e){ toast("No se pudo medir el volumen: " + e.message); }
    finally { setMidiendo(false); }
  };
  const mover = d => { const todos = [...destino, ...(refClip && elegidos.some(c=>c.id === refClip.id) ? [refClip] : [])], vols = {};
    for(const c of todos) vols[c.id] = +Math.min(4, (c.vol ?? 1) * Math.pow(10, d / 20)).toFixed(4);
    aplicar(vols, true); };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:7,border:"1px solid #262626",borderRadius:8,padding:8}}>
      <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}>IGUALAR EL VOLUMEN</div>
      <div style={{fontSize:11,color:"#888",lineHeight:1.45}}>1. Elige el clip que suena bien (la referencia). 2. Elige en la línea de tiempo los que quieres igualar. 3. «Igualar».</div>
      {refClip ? <div style={{display:"flex",alignItems:"center",gap:7,padding:6,borderRadius:7,background:"rgba(74,222,128,0.08)",border:"1px solid rgba(74,222,128,0.35)"}}>
          {refClip.mini && <img src={fileUrl(refClip.mini)} alt="" style={{width:34,height:34,objectFit:"cover",borderRadius:5,flexShrink:0}}/>}
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:10,fontWeight:800,color:"#4ade80"}}>REFERENCIA</div>
            <div style={{fontSize:12,whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis"}}>{nombreDe(refClip)}</div>
            <div style={{fontSize:10.5,color:"#999"}}>a {dB(refClip.vol ?? 1)} dB</div></div>
          <button className="rd-btn" style={{padding:"3px 7px",fontSize:11}} onClick={onIrRef} title="Lleva el cabezal a la referencia (para escucharla)">Ir</button>
          <button className="rd-btn" style={{padding:"3px 7px",fontSize:11}} onClick={onElegir} title="Elegir otra referencia en la línea de tiempo">Cambiar</button>
        </div>
        : <button className={"rd-btn" + (eligiendo ? " on" : "")} style={{justifyContent:"center"}} onClick={onElegir}>
            {eligiendo ? "Pulsa el clip de referencia en la línea de tiempo…" : "Elegir la referencia en la línea de tiempo"}</button>}
      {refClip && eligiendo && <div style={{fontSize:11,color:"#4ade80"}}>Pulsa el nuevo clip de referencia en la línea de tiempo (Esc para cancelar)</div>}
      <button className="rd-btn primario" style={{justifyContent:"center"}} disabled={midiendo || !refClip || !destino.length} onClick={igualar}
        title="Mide cuánto suena cada clip (su voz mejorada si la tiene) y le pone el volumen que lo deja sonando como la referencia">
        {midiendo ? "Midiendo…" : `Igualar ${destino.length} clip${destino.length !== 1 ? "s" : ""} a la referencia`}</button>
      <div style={{display:"flex",alignItems:"center",gap:6,fontSize:12}}>
        <span style={{flex:1,color:"#bbb"}}>Los elegidos, a la vez</span>
        <button className="rd-btn" style={{padding:"3px 10px"}} onClick={()=>mover(-1)} title="Baja todos 1 dB (siguen igualados)">−1 dB</button>
        <button className="rd-btn" style={{padding:"3px 10px"}} onClick={()=>mover(1)} title="Sube todos 1 dB (siguen igualados)">+1 dB</button>
      </div>
      {refClip && <button className="rd-ico" style={{alignSelf:"flex-end",width:"auto",padding:"0 6px",fontSize:11}} onClick={onQuitarRef}>Quitar la referencia</button>}
    </div>);
}
