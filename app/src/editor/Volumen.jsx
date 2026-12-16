import React from "react";
const { useState } = React;

/* RandomEditor · IGUALAR EL VOLUMEN (16-12, él: «seleccionar varios clips y estabilizar el volumen del audio… que suenen
   igual, no que los ponga a todos a 14 dB; que lo pueda regular para que suenen más o menos; y en referencia al clip que
   yo seleccione»). Se mide lo que SUENA de cada clip elegido (su voz mejorada si la tiene; clon.py redsonoridad, LUFS) y a
   cada uno se le pone el volumen que lo deja sonando como el de referencia (con el volumen que este ya tenga). Después,
   «−1 dB / +1 dB» sube o baja todos a la vez sin perder lo igualados que están. */
const dB = v => v <= 0.0001 ? "−∞" : ((20 * Math.log10(v) >= 0 ? "+" : "") + (20 * Math.log10(v)).toFixed(1));

export function IgualarVolumen({ elegidos, nombreDe, medir, aplicar, toast }) {
  const conSonido = elegidos.filter(c=>c.ruta && !c.imagen && !c.efecto);
  const [ref, setRef] = useState(null);
  const [midiendo, setMidiendo] = useState(false);
  if(conSonido.length < 2) return null;
  const refId = conSonido.some(c=>c.id === ref) ? ref : conSonido[0].id;
  const igualar = async () => {
    setMidiendo(true);
    try {
      const son = await medir(conSonido);
      const r = conSonido.find(c=>c.id === refId), lr = son[refId] && son[refId].lufs;
      if(lr == null){ toast("El clip de referencia no suena (está mudo): elige otro"); return; }
      const objetivo = lr + 20 * Math.log10(Math.max(1e-4, r.vol ?? 1));     // cómo suena AHORA la referencia
      const vols = {}, topes = [], mudos = [];
      for(const c of conSonido){
        if(c.id === refId) continue;
        const l = son[c.id] && son[c.id].lufs;
        if(l == null){ mudos.push(nombreDe(c)); continue; }
        let v = Math.pow(10, (objetivo - l) / 20);
        if(v > 4){ topes.push(nombreDe(c)); v = 4; }
        vols[c.id] = +v.toFixed(4);
      }
      const n = aplicar(vols);
      toast(`${n} clip${n !== 1 ? "s" : ""} igualado${n !== 1 ? "s" : ""} a «${nombreDe(r)}» (${lr.toFixed(1)} LUFS a ${dB(r.vol ?? 1)} dB)`
        + (topes.length ? ` · ${topes.length} no llega${topes.length > 1 ? "n" : ""} (suena${topes.length > 1 ? "n" : ""} muy flojo: quedan a +12 dB)` : "")
        + (mudos.length ? ` · ${mudos.length} sin sonido` : "") + " · Ctrl+Z para deshacer");
    } catch(e){ toast("No se pudo medir el volumen: " + e.message); }
    finally { setMidiendo(false); }
  };
  const mover = d => { const vols = {}; for(const c of conSonido) vols[c.id] = +Math.min(4, (c.vol ?? 1) * Math.pow(10, d / 20)).toFixed(4);
    aplicar(vols, true); };
  return (
    <div style={{display:"flex",flexDirection:"column",gap:6,border:"1px solid #262626",borderRadius:8,padding:8}}>
      <div style={{fontSize:10.5,fontWeight:700,color:"#888",letterSpacing:0.4}}>IGUALAR EL VOLUMEN · {conSonido.length} CLIPS</div>
      <label style={{display:"flex",flexDirection:"column",gap:3,fontSize:12}}>Que suenen como
        <select className="rd-input" value={refId} onChange={e=>setRef(e.target.value)} title="El clip de referencia: los demás se ajustan para sonar igual que él">
          {conSonido.map(c=><option key={c.id} value={c.id}>{nombreDe(c)} · {dB(c.vol ?? 1)} dB</option>)}</select></label>
      <button className="rd-btn primario" style={{justifyContent:"center"}} disabled={midiendo} onClick={igualar}
        title="Mide cuánto suena cada clip (su voz mejorada si la tiene) y le pone el volumen que lo deja sonando como el de referencia">
        {midiendo ? "Midiendo…" : "Igualar al de referencia"}</button>
      <div style={{display:"flex",alignItems:"center",gap:6,fontSize:12}}>
        <span style={{flex:1,color:"#bbb"}}>Todos a la vez</span>
        <button className="rd-btn" style={{padding:"3px 10px"}} onClick={()=>mover(-1)} title="Baja todos 1 dB (siguen igualados)">−1 dB</button>
        <button className="rd-btn" style={{padding:"3px 10px"}} onClick={()=>mover(1)} title="Sube todos 1 dB (siguen igualados)">+1 dB</button>
      </div>
    </div>);
}
