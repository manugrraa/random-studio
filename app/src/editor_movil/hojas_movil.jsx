/* (7-12, fase M1 del editor en el MÓVIL) LAS HOJAS DE PARÁMETROS, como en CapCut móvil: al tocar «Volumen», «Velocidad»,
 * «Pistas»… la barra de abajo se cambia por una hoja con sus reguladores (el vídeo y la línea de tiempo se siguen viendo)
 * y «Listo» vuelve a la barra. Él (7-12): «le faltan muchísimas opciones para poder editar correctamente… mete la máxima
 * cantidad de opciones del RandomEditor de PC en el del móvil, adaptándolo a su formato».
 * Solo es la interfaz: la lógica es la del PC (mismos campos del modelo: vol, kf.vol, fade_in/out, velocidad, tono, flujo,
 * pistas muda/bloqueada/ducking, magnetica), así lo editado aquí se exporta igual. */
import React from "react";
import * as M from "../editor/modelo";
import { largo, vel } from "../editor/modelo";
import { I } from "../editor/iconos";
import { ENTRADAS, SALIDAS, DUR0 } from "../editor/Animacion";

const { useRef } = React;

/** dB legible de un volumen lineal (0…2) */
export const dB = (v) => v <= 0.001 ? "−∞ dB" : ((20 * Math.log10(v) >= 0 ? "+" : "") + (20 * Math.log10(v)).toFixed(1) + " dB");

/** Un regulador grande para el dedo: nombre y valor arriba; −, barra y + debajo. La barra es un gesto (un solo paso
 *  de deshacer por arrastre). */
export function Regulador({ nombre, texto, valor, min, max, paso, onCambio, onMenos, onMas, alGesto, extra, apagado }) {
  const enGesto = useRef(false);
  const ini = () => { if (!enGesto.current) { enGesto.current = true; alGesto && alGesto("inicio"); } };
  const fin = () => { if (enGesto.current) { enGesto.current = false; alGesto && alGesto("fin"); } };
  return (
    <div className={"hm-reg" + (apagado ? " apagado" : "")}>
      <div className="hm-reg-cab"><span>{nombre}</span><span className="hm-reg-val">{extra}{texto}</span></div>
      <div className="hm-reg-fila">
        <button className="hm-mm" onClick={onMenos} aria-label={"Menos " + nombre}>{I.menos}</button>
        <input type="range" min={min} max={max} step={paso} value={valor} disabled={apagado}
          onPointerDown={ini} onPointerUp={fin} onPointerCancel={fin} onTouchEnd={fin} onBlur={fin}
          onChange={e => { ini(); onCambio(Number(e.target.value), true); }}/>
        <button className="hm-mm" onClick={onMas} aria-label={"Más " + nombre}>{I.mas}</button>
      </div>
    </div>);
}

/** El marco de una hoja: título, «Listo» y su contenido desplazable. */
export function Hoja({ titulo, onCerrar, children, sub }) {
  return (
    <div className="hm-hoja">
      <div className="hm-hoja-cab">
        <div><b>{titulo}</b>{sub && <span>{sub}</span>}</div>
        <button className="hm-listo" onClick={onCerrar}>Listo</button>
      </div>
      <div className="hm-hoja-cuerpo">{children}</div>
    </div>);
}

/* ---------------- ANIMACIÓN DE ENTRADA Y SALIDA (22-12) ---------------- */
export function HojaAnimacion({ c, cambiarClip, alGesto, onVer, onCerrar }) {
  const [cual, setCual] = React.useState("entrada");
  const a = c.anim || {}, v = a[cual] || {}, dur = v.dur ?? DUR0, max = Math.max(0.2, Math.min(3, largo(c)));
  const poner = (patch, g) => { const n = { dur: DUR0, ...v, ...patch }, anim = { ...a }; if (n.tipo) anim[cual] = n; else delete anim[cual];
    const x = { ...c }; if (Object.keys(anim).length) x.anim = anim; else delete x.anim; cambiarClip(x, g); };
  const d = (x) => +Math.max(0.1, Math.min(max, x)).toFixed(2);
  return (
    <Hoja titulo="Animación" onCerrar={onCerrar}>
      <div className="hm-chips">{[["entrada", "Al entrar"], ["salida", "Al salir"]].map(([k, n]) => <button key={k} className={"hm-chip" + (cual === k ? " on" : "")} onClick={() => setCual(k)}>{n}</button>)}</div>
      <div className="hm-chips">{(cual === "entrada" ? ENTRADAS : SALIDAS).map(([t, n]) => <button key={t || "no"} className={"hm-chip" + ((v.tipo || "") === t ? " on" : "")} onClick={() => { poner({ tipo: t }); if (t && onVer) setTimeout(() => onVer(cual, dur), 30); }}>{n}</button>)}</div>
      {v.tipo && <Regulador nombre="Duración" texto={dur.toFixed(2) + " s"} valor={Math.min(dur, max)} min={0.1} max={max} paso={0.05} alGesto={alGesto}
        onCambio={(x, g) => poner({ dur: d(x) }, g)} onMenos={() => poner({ dur: d(dur - 0.05) })} onMas={() => poner({ dur: d(dur + 0.05) })}/>}
      {v.tipo && onVer && <button className="hm-boton" onClick={() => onVer(cual, dur)}>Ver la {cual}</button>}
    </Hoja>);
}

/* ---------------- VOLUMEN Y FUNDIDOS ---------------- */
export function HojaVolumen({ elegidos, uno, tRel, ponerVol, alternarKfVol, ponerEnElegidos, alGesto, onCerrar }) {
  const c0 = uno || elegidos[0];
  if (!c0) return <Hoja titulo="Volumen" onCerrar={onCerrar}><div className="hm-nota">Toca un clip con sonido.</div></Hoja>;
  const kf = uno ? ((uno.kf || {}).vol || []) : [];
  const v = uno ? M.volEn(uno, tRel(uno)) : (c0.vol ?? 1);
  const enKf = uno && kf.some(x => Math.abs(x[0] - tRel(uno)) < 0.02);
  const tope = (x) => Math.max(0, Math.min(2, x));
  const poner = (x, g) => uno ? ponerVol(uno, tope(x), g) : ponerEnElegidos("vol", tope(x), g);
  const paso = (d) => v <= 0.001 ? (d > 0 ? Math.pow(10, -40 / 20) : 0) : v * Math.pow(10, d / 20);
  const maxF = uno ? Math.min(5, largo(uno) / 2) : 3;
  const fade = (k) => (c0[k] || 0);
  const ponerFade = (k, x, g) => ponerEnElegidos(k, +Math.max(0, Math.min(maxF, x)).toFixed(2), g);
  return (
    <Hoja titulo="Volumen" sub={elegidos.length > 1 ? elegidos.length + " clips" : null} onCerrar={onCerrar}>
      <Regulador nombre="Volumen" texto={dB(v) + " · " + Math.round(v * 100) + " %"} valor={v} min={0} max={2} paso={0.01} alGesto={alGesto}
        onCambio={poner} onMenos={() => poner(paso(-1))} onMas={() => poner(paso(+1))}/>
      {uno && <div className="hm-kf">
        <button className={"hm-rombo" + (enKf ? " on" : kf.length ? " algo" : "")} onClick={() => alternarKfVol(uno)}>◆</button>
        <span>{enKf ? "Hay un punto de volumen en la vara: tócalo para quitarlo." : kf.length
          ? kf.length + " punto" + (kf.length > 1 ? "s" : "") + " de volumen: la barra cambia el de la vara (si no hay, pone uno)."
          : "Pon un punto en la vara para que el volumen suba o baje en un trozo (mueve la vara y pon otro)."}</span>
      </div>}
      <Regulador nombre="Fundido de entrada" texto={fade("fade_in").toFixed(1) + " s"} valor={fade("fade_in")} min={0} max={maxF} paso={0.05} alGesto={alGesto}
        onCambio={(x, g) => ponerFade("fade_in", x, g)} onMenos={() => ponerFade("fade_in", fade("fade_in") - 0.1)} onMas={() => ponerFade("fade_in", fade("fade_in") + 0.1)}/>
      <Regulador nombre="Fundido de salida" texto={fade("fade_out").toFixed(1) + " s"} valor={fade("fade_out")} min={0} max={maxF} paso={0.05} alGesto={alGesto}
        onCambio={(x, g) => ponerFade("fade_out", x, g)} onMenos={() => ponerFade("fade_out", fade("fade_out") - 0.1)} onMas={() => ponerFade("fade_out", fade("fade_out") + 0.1)}/>
    </Hoja>);
}

/* ---------------- VELOCIDAD ---------------- */
export function HojaVelocidad({ uno, cambiarClip, alGesto, onCerrar }) {
  if (!uno) return <Hoja titulo="Velocidad" onCerrar={onCerrar}><div className="hm-nota">Toca un solo clip de vídeo o de sonido.</div></Hoja>;
  const v = vel(uno);
  const aPos = (x) => Math.log10(x), dePos = (q) => { let x = +Math.pow(10, q).toFixed(2); if (Math.abs(x - 1) < 0.04) x = 1; return x; };
  const poner = (x, g) => cambiarClip({ ...uno, velocidad: Math.max(0.1, Math.min(10, +x.toFixed(2))) }, g);
  return (
    <Hoja titulo="Velocidad" onCerrar={onCerrar}>
      <Regulador nombre="Velocidad" texto={v.toFixed(2) + "x · dura " + largo(uno).toFixed(1) + " s"} valor={aPos(v)} min={-1} max={1} paso={0.005} alGesto={alGesto}
        onCambio={(q, g) => poner(dePos(q), g)} onMenos={() => poner(v / 1.1)} onMas={() => poner(v * 1.1)}/>
      <div className="hm-chips">
        {[0.25, 0.5, 0.75, 1, 1.5, 2, 3].map(x => <button key={x} className={"hm-chip" + (Math.abs(v - x) < 0.01 ? " on" : "")} onClick={() => poner(x)}>{x}x</button>)}
      </div>
      <label className="hm-check"><input type="checkbox" checked={!!uno.tono} onChange={e => cambiarClip({ ...uno, tono: e.target.checked })}/>
        <span>Cambiar el tono con la velocidad<small>Más rápido, más agudo (como CapCut). En el móvil siempre se oye así; al exportar se respeta.</small></span></label>
      <label className={"hm-check" + (v < 1 ? "" : " apagado")}><input type="checkbox" checked={!!uno.flujo} disabled={v >= 1} onChange={e => cambiarClip({ ...uno, flujo: e.target.checked })}/>
        <span>Flujo óptico (cámara lenta suave)<small>Lo hace el PC al exportar: inventa los fotogramas que faltan.</small></span></label>
    </Hoja>);
}

/* ---------------- PISTAS ---------------- */
const CANDADO = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>;
const ABIERTO = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/></svg>;
const NOMBRE_TIPO = { video: "Vídeo", audio: "Sonido", texto: "Texto", subtitulos: "Subtítulos" };
export function HojaPistas({ p, filas, accionPista, cerrarHuecos, ponerMagnetica, onCerrar }) {
  return (
    <Hoja titulo="Pistas" onCerrar={onCerrar}>
      <label className="hm-check"><input type="checkbox" checked={!!p.magnetica} onChange={e => ponerMagnetica(e.target.checked)}/>
        <span>Pista principal magnética<small>Los clips de la principal van siempre pegados, sin huecos.</small></span></label>
      {filas.map(pi => {
        const sonora = pi.tipo === "video" || pi.tipo === "audio";
        return (
          <div key={pi.id} className="hm-pista">
            <div className="hm-pista-nom">{pi.id === "v1" ? "Principal" : (pi.nombre || NOMBRE_TIPO[pi.tipo] || pi.tipo)}<small>{NOMBRE_TIPO[pi.tipo] || ""} · {pi.clips.length} clip{pi.clips.length !== 1 ? "s" : ""}</small></div>
            <div className="hm-pista-bots">
              {sonora && <button className={"hm-pb" + (pi.muda ? " on" : "")} onClick={() => accionPista("muda", pi.id)}>{pi.muda ? I.mudo : I.sonido}<span>{pi.muda ? "Muda" : "Suena"}</span></button>}
              {pi.tipo === "audio" && <button className={"hm-pb" + (pi.ducking ? " on" : "")} onClick={() => accionPista("ducking", pi.id)}><span>Bajar al hablar</span></button>}
              <button className={"hm-pb" + (pi.bloqueada ? " on" : "")} onClick={() => accionPista("bloqueada", pi.id)}>{pi.bloqueada ? CANDADO : ABIERTO}<span>{pi.bloqueada ? "Bloqueada" : "Bloquear"}</span></button>
              {sonora && !(pi.id === "v1" && p.magnetica) && <button className="hm-pb" onClick={() => cerrarHuecos(pi.id)}>{I.magnetica}<span>Cerrar huecos</span></button>}
            </div>
          </div>);
      })}
    </Hoja>);
}

/* ---------------- MARCADORES ---------------- */
const COLORES = ["#D4AF37", "#f87171", "#60a5fa", "#4ade80", "#c084fc"];
export function HojaMarcadores({ p, t, fps, ir, ponerMarcadores, onCerrar }) {
  const ls = (p.marcadores || []).map(m => typeof m === "number" ? { t: m } : m).sort((a, b) => a.t - b.t);
  const aqui = ls.find(m => Math.abs(m.t - t) < 1 / fps + 1e-6);
  const guardar = (n) => ponerMarcadores(n.sort((a, b) => a.t - b.t));
  return (
    <Hoja titulo="Marcadores" onCerrar={onCerrar}>
      <button className="hm-boton" onClick={() => aqui ? guardar(ls.filter(m => m !== aqui)) : guardar([...ls, { t: M.cuantiza(t, fps) }])}>
        {I.marcador}{aqui ? "Quitar el marcador de la vara" : "Poner un marcador en la vara"}</button>
      {!ls.length && <div className="hm-nota">Sin marcadores. Sirven para apuntar momentos y saltar a ellos con ⟨ ⟩ (los mismos que en el PC).</div>}
      {ls.map((m, i) => (
        <div key={i} className="hm-marca">
          <button className="hm-marca-t" onClick={() => ir(m.t)} style={{ color: m.color || COLORES[0] }}>{I.marcador}{M.tcLargo(m.t, fps)}</button>
          <input className="hm-input" value={m.nombre || ""} placeholder="Nombre" onChange={e => guardar(ls.map(x => x === m ? { ...x, nombre: e.target.value } : x))}/>
          <button className="hm-color" style={{ background: m.color || COLORES[0] }} aria-label="Color"
            onClick={() => guardar(ls.map(x => x === m ? { ...x, color: COLORES[(COLORES.indexOf(m.color || COLORES[0]) + 1) % COLORES.length] } : x))}/>
          <button className="hm-x" onClick={() => guardar(ls.filter(x => x !== m))} aria-label="Quitar">{I.cerrar}</button>
        </div>))}
    </Hoja>);
}

export const ESTILOS_HOJAS = `
.hm-hoja{flex:none;display:flex;flex-direction:column;background:var(--bg-2);border-top:1px solid var(--border);max-height:min(46dvh,360px);padding-bottom:env(safe-area-inset-bottom)}
.hm-hoja-cab{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 12px 6px;flex:none}
.hm-hoja-cab b{font-size:15px}
.hm-hoja-cab span{margin-left:8px;font-size:12px;color:var(--text-3)}
.hm-listo{border:none;background:var(--gold);color:#111 !important;font-weight:800;font-size:14px;padding:8px 16px;border-radius:10px;min-height:38px}
.hm-hoja-cuerpo{overflow-y:auto;padding:2px 14px 14px;display:flex;flex-direction:column;gap:12px;-webkit-overflow-scrolling:touch}
.hm-reg-cab{display:flex;justify-content:space-between;align-items:center;font-size:13px;font-weight:650;margin-bottom:4px}
.hm-reg-val{color:var(--text-2);font-weight:500;font-size:12.5px;font-variant-numeric:tabular-nums}
.hm-reg-fila{display:flex;align-items:center;gap:8px}
.hm-reg-fila input[type=range]{flex:1;min-width:0;height:36px;accent-color:var(--gold);touch-action:none}
.hm-reg.apagado{opacity:.4}
.hm-mm{width:40px;height:36px;border-radius:10px;border:1px solid var(--border);background:var(--card);display:grid;place-items:center;flex:none}
.hm-mm:active{background:var(--card-2)}
.hm-kf{display:flex;align-items:center;gap:10px;font-size:12px;color:var(--text-2);line-height:1.35}
.hm-rombo{width:40px;height:36px;border-radius:10px;border:1px solid var(--border);background:var(--card);color:var(--text-3) !important;font-size:17px;flex:none}
.hm-rombo.algo{color:#b9a35a !important}
.hm-rombo.on{color:#111 !important;background:var(--gold);border-color:var(--gold)}
.hm-chips{display:flex;gap:6px;flex-wrap:wrap}
.hm-chip{border:1px solid var(--border);background:var(--card);border-radius:18px;padding:7px 13px;font-size:13px;font-weight:650;min-height:36px}
.hm-chip.on{background:var(--gold);border-color:var(--gold);color:#111 !important}
.hm-check{display:flex;gap:10px;align-items:flex-start;font-size:13.5px;font-weight:600;line-height:1.3}
.hm-check input{width:22px;height:22px;accent-color:var(--gold);flex:none;margin-top:1px}
.hm-check small{display:block;font-weight:400;font-size:11.5px;color:var(--text-3);margin-top:2px}
.hm-check.apagado{opacity:.45}
.hm-nota{font-size:12.5px;color:var(--text-3);line-height:1.4}
.hm-pista{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border:1px solid var(--border);border-radius:12px;background:var(--card)}
.hm-pista-nom{font-size:13.5px;font-weight:700}
.hm-pista-nom small{margin-left:8px;font-weight:400;color:var(--text-3);font-size:11.5px}
.hm-pista-bots{display:flex;gap:6px;flex-wrap:wrap}
.hm-pb{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--border);background:var(--bg-2);border-radius:10px;padding:6px 10px;font-size:12.5px;font-weight:600;min-height:36px}
.hm-pb svg{width:16px;height:16px}
.hm-pb.on{border-color:var(--border-gold);background:var(--gold-soft);color:var(--gold) !important}
.hm-boton{display:flex;align-items:center;justify-content:center;gap:8px;border:1px solid var(--border-gold);background:var(--gold-soft);border-radius:12px;padding:10px;font-weight:700;font-size:14px;min-height:44px}
.hm-marca{display:flex;align-items:center;gap:6px}
.hm-marca-t{display:inline-flex;align-items:center;gap:4px;border:none;background:none;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:12.5px;min-height:36px;flex:none}
.hm-marca-t svg{width:15px;height:15px}
.hm-input{flex:1;min-width:0;height:36px;border-radius:9px;border:1px solid var(--border);background:var(--bg);color:var(--text);padding:0 10px;font-size:16px}
.hm-color{width:30px;height:30px;border-radius:50%;border:2px solid var(--border);flex:none}
.hm-x{width:36px;height:36px;border:none;background:none;display:grid;place-items:center;color:var(--text-3) !important;flex:none}
`;
