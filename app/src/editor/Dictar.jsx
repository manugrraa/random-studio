/* 17-12 · DICTAR (él: «a la hora de escribir los textos o los subtítulos, que haya una opción para dictarlo… sería mucho
   más fácil que escribirlo a mano»). Un botón con micro: un clic graba, otro clic para; el clon lo pasa por Whisper
   large-v3 (`clon.py reddictar`) y el texto vuelve por `onTexto`. Solo en el PC (en el móvil, el teclado ya dicta). */
import { useEffect, useRef, useState } from "react";

export const puedeDictar = () => !!(window.studioFS && window.studioFS.redDictado && navigator.mediaDevices && window.MediaRecorder);

export function Dictar({ transcribir, onTexto, contexto, titulo, ancho }) {
  const [estado, setEstado] = useState("listo");            // listo · grabando · escuchando
  const [seg, setSeg] = useState(0);
  const rec = useRef(null), trozos = useRef([]), reloj = useRef(0), flujo = useRef(null);
  useEffect(()=>()=>{ clearInterval(reloj.current); if(flujo.current) flujo.current.getTracks().forEach(t=>t.stop()); }, []);
  if(!puedeDictar()) return null;
  const empezar = async () => {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      flujo.current = s; trozos.current = [];
      const r = new MediaRecorder(s, { mimeType: "audio/webm;codecs=opus" });
      r.ondataavailable = e=>{ if(e.data && e.data.size) trozos.current.push(e.data); };
      r.onstop = async ()=>{
        s.getTracks().forEach(t=>t.stop()); flujo.current = null; clearInterval(reloj.current);
        const blob = new Blob(trozos.current, { type: "audio/webm" });
        if(blob.size < 2000){ setEstado("listo"); return; }
        setEstado("escuchando");
        try { const texto = await transcribir(new Uint8Array(await blob.arrayBuffer()), contexto || ""); if(texto) onTexto(texto); }
        finally { setEstado("listo"); }
      };
      rec.current = r; r.start(500); setSeg(0); setEstado("grabando");
      const t0 = Date.now(); reloj.current = setInterval(()=>setSeg(Math.floor((Date.now() - t0) / 1000)), 250);
    } catch(e){ setEstado("listo"); onTexto(null, "No puedo usar el micrófono: " + e.message); }
  };
  const parar = () => { if(rec.current && rec.current.state !== "inactive") rec.current.stop(); };
  const mm = n => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  return (
    <button className={"rd-btn" + (estado === "grabando" ? " on" : "")} disabled={estado === "escuchando"}
      onClick={estado === "grabando" ? parar : empezar}
      title={titulo || "Dicta el texto: pulsa, habla claro y vuelve a pulsar para acabar"}
      style={{justifyContent:"center", gap:6, width: ancho, ...(estado === "grabando" ? {background:"#7f1d1d", borderColor:"#ef4444", color:"#fff"} : {})}}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 17v4"/></svg>
      {estado === "grabando" ? `Parar (${mm(seg)})` : estado === "escuchando" ? "Escuchando…" : "Dictar"}
    </button>);
}
