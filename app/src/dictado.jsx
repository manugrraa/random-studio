/* (18-12) DICTADO RÁPIDO para escribir hablando (guiones de las ideas, notas…). Él: «quiero poder dictar los guiones…
   pero que se dicte y lo escriba más rápido, no que… tarde un montón en detectar lo que he dicho».
   Se graba el micro a 16 kHz; cada vez que hace una pausa (~0,7 s) esa frase se manda al dictado del clon
   (clon/dictado_rapido.py, con Whisper ya cargado) y su texto se escribe al momento donde estaba el cursor. Así el
   texto va saliendo mientras habla. Solo en el PC (en el móvil, el teclado ya dicta). */
import { useEffect, useRef, useState } from "react";

export const puedeDictarRapido = () => !!(typeof window !== "undefined" && window.studioFS && window.studioFS.dictadoTrozo && navigator.mediaDevices);

const TROZO_MS = 256;          // lo que dura cada trozo del procesador de audio (4096 muestras a 16 kHz)
const PAUSA_MS = 700;          // silencio que cierra una frase
const MAX_FRASE_S = 22;        // una frase sin pausas se manda igual a los 22 s

/** Prepara el dictado del clon (arranca el modelo) sin esperar: llamarlo al abrir algo dictable. */
let preparadoEn = 0;
export function prepararDictado() {
  if (!puedeDictarRapido() || Date.now() - preparadoEn < 60000) return;
  preparadoEn = Date.now(); window.studioFS.dictadoPreparar().catch(() => {});
}

/** Mete `texto` en `valor` en la posición `pos` con su espacio. Devuelve [nuevo, posDespués]. */
export function meterTexto(valor, pos, texto) {
  const v = String(valor || ""), p = Math.max(0, Math.min(pos == null ? v.length : pos, v.length));
  const antes = v.slice(0, p), despues = v.slice(p);
  const sep = !antes || /[\s(«"¿¡]$/.test(antes) ? "" : " ";
  const tras = despues && !/^[\s.,;:!?)»"]/.test(despues) ? " " : "";
  const n = antes + sep + texto + tras + despues;
  return [n, p + sep.length + texto.length];
}

/** Botón de micro. `alTexto(frase)` recibe cada frase según se oye. `alEstado(grabando)` opcional. */
export function BotonDictar({ alTexto, alEstado, soloIcono, titulo, estilo }) {
  const [estado, setEstado] = useState("listo");   // listo · preparando · grabando · acabando
  const [seg, setSeg] = useState(0), [pend, setPend] = useState(0), [aviso, setAviso] = useState("");
  const r = useRef({}), ultimo = useRef(alTexto);
  ultimo.current = alTexto;   // (las frases llegan después: siempre con el alTexto del último pintado)
  useEffect(() => () => cerrarMicro(), []);
  useEffect(() => { prepararDictado(); }, []);

  const cerrarMicro = () => {
    const x = r.current;
    try { if (x.proc) x.proc.disconnect(); } catch (e) {}
    try { if (x.ctx) x.ctx.close(); } catch (e) {}
    try { if (x.flujo) x.flujo.getTracks().forEach(t => t.stop()); } catch (e) {}
    clearInterval(x.reloj); r.current = { cola: x.cola };
  };
  const mandar = (trozos) => {
    const n = trozos.reduce((s, t) => s + t.length, 0); if (n < 16000 * 0.4) return;
    const pcm = new Int16Array(n); let k = 0;
    for (const t of trozos) for (let i = 0; i < t.length; i++) { const s = Math.max(-1, Math.min(1, t[i])); pcm[k++] = s < 0 ? s * 32768 : s * 32767; }
    setPend(p => p + 1);
    const pedir = async () => {
      let h = await window.studioFS.dictadoTrozo(pcm.buffer);
      if (h && h.error && /no responde/.test(h.error)) { await window.studioFS.dictadoPreparar(); h = await window.studioFS.dictadoTrozo(pcm.buffer); }
      return h;
    };
    r.current.cola = (r.current.cola || Promise.resolve()).then(pedir).then(h => {
      if (h && h.texto) ultimo.current(h.texto); else if (h && h.error) setAviso(h.error);
    }).catch(e => setAviso(e.message)).finally(() => setPend(p => p - 1));
  };
  const empezar = async () => {
    setAviso(""); setEstado("preparando");
    window.studioFS.dictadoPreparar().catch(() => {});
    try {
      const flujo = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
      const ctx = new AudioContext({ sampleRate: 16000 });
      const src = ctx.createMediaStreamSource(flujo), proc = ctx.createScriptProcessor(4096, 1, 1);
      const x = { flujo, ctx, proc, cola: r.current.cola, frase: [], habla: false, silencio: 0, ruido: 0.004 };
      proc.onaudioprocess = (ev) => {
        const d = new Float32Array(ev.inputBuffer.getChannelData(0));
        let e = 0; for (let i = 0; i < d.length; i++) e += d[i] * d[i];
        const rms = Math.sqrt(e / d.length), umbral = Math.max(0.006, x.ruido * 3);
        const voz = rms > umbral;
        if (!voz) x.ruido = x.ruido * 0.9 + rms * 0.1;   // el ruido de fondo se va midiendo en los silencios
        x.frase.push(d);
        if (voz) { x.habla = true; x.silencio = 0; } else x.silencio += TROZO_MS;
        const dur = x.frase.length * TROZO_MS / 1000;
        if (x.habla && (x.silencio >= PAUSA_MS || dur >= MAX_FRASE_S)) { mandar(x.frase); x.frase = []; x.habla = false; x.silencio = 0; }
        else if (!x.habla && x.frase.length > 3) x.frase = x.frase.slice(-2);   // sin voz: solo se guarda medio segundo de antes
      };
      src.connect(proc); proc.connect(ctx.destination);
      const t0 = Date.now(); x.reloj = setInterval(() => setSeg(Math.floor((Date.now() - t0) / 1000)), 250);
      r.current = x; setSeg(0); setEstado("grabando"); if (alEstado) alEstado(true);
    } catch (e) { cerrarMicro(); setEstado("listo"); setAviso("No puedo usar el micrófono: " + e.message); }
  };
  const parar = async () => {
    const x = r.current; if (x.habla && x.frase.length) mandar(x.frase);
    cerrarMicro(); setEstado("acabando");
    try { await r.current.cola; } catch (e) {}
    setEstado("listo"); if (alEstado) alEstado(false);
  };
  if (!puedeDictarRapido()) return null;
  const mm = n => Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  const grabando = estado === "grabando";
  const texto = grabando ? `Parar (${mm(seg)})` : estado === "preparando" ? "Abriendo el micro…" : estado === "acabando" ? "Escribiendo…" : "Dictar";
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
    <button type="button" onClick={grabando ? parar : estado === "listo" ? empezar : undefined} disabled={estado === "preparando" || estado === "acabando"}
      title={titulo || "Dicta: pulsa, habla y el texto se va escribiendo en cada pausa. Vuelve a pulsar para acabar"}
      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: soloIcono ? "6px 8px" : "6px 11px", borderRadius: 9,
        border: "1px solid " + (grabando ? "#ef4444" : "var(--border)"), background: grabando ? "#7f1d1d" : "transparent", color: grabando ? "#fff" : "var(--text)",
        fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", ...estilo }}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0" /><path d="M12 17v4" /></svg>
      {(!soloIcono || grabando) && texto}
      {grabando && pend > 0 && <span style={{ opacity: .75, fontWeight: 400 }}>· escribiendo</span>}
    </button>
    {aviso && <span style={{ fontSize: 12, color: "#F87171" }}>{aviso}</span>}
  </span>;
}

/** Un textarea (o input) que se puede dictar: el texto entra donde estaba el cursor y lo empuja. */
export function TextoDictable({ value, onChange, area = true, style, rows, placeholder, soloIcono, ...resto }) {
  const ref = useRef(null), valor = useRef(value), pos = useRef(null);
  valor.current = value;
  const alTexto = (frase) => {
    const [n, p] = meterTexto(valor.current, pos.current, frase);
    valor.current = n; pos.current = p; onChange(n);
  };
  const alEstado = (g) => { if (g) { const el = ref.current; pos.current = el && document.activeElement === el ? el.selectionEnd : (el && el.dataset.pos != null ? +el.dataset.pos : null); } };
  const recordar = (e) => { e.target.dataset.pos = e.target.selectionEnd; };
  const Comp = area ? "textarea" : "input";
  return <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
    <Comp ref={ref} rows={rows} value={value} placeholder={placeholder} onChange={e => onChange(e.target.value)} onBlur={recordar} onKeyUp={recordar} onClick={recordar} style={style} {...resto} />
    {puedeDictarRapido() && <div style={{ display: "flex", justifyContent: "flex-end" }}><BotonDictar alTexto={alTexto} alEstado={alEstado} soloIcono={soloIcono} /></div>}
  </div>;
}
