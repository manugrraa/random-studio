/* (7-12, fase M4 del editor en el MÓVIL) LO QUE SOLO HACE EL PC, PEDIDO DESDE AQUÍ (como la exportación): generar los
 * subtítulos (Whisper), quitar el aire, la voz de texto a voz, mejorar o aislar la voz de un clip, seguir la cara y meter
 * música, efectos de sonido y efectos visuales de su biblioteca. Él (7-12): «lo que solo hace el PC, pedírselo al PC».
 * El móvil guarda, deja el encargo en su entrada del índice (`pide`) y espera sin editar (EsperaPC); el PC lo hace con su
 * motor de siempre (src/movil_pc.js › hacerTarea) y vuelve a mandar el proyecto, que aquí se recarga.
 * La biblioteca y las voces llegan en un catálogo aparte (sin rutas) que el PC deja en la nube (codigoCatalogo). */
import React from "react";
import { Hoja, Regulador } from "./hojas_movil";

const { useState, useMemo } = React;
const lsLeer = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const lsPoner = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
const durTxt = (s) => { s = Math.round(s || 0); return s < 60 ? s + " s" : Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

/** Mientras el catálogo no llega. */
function SinCatalogo({ cat }) {
  if (cat === undefined) return <div className="hm-nota">Cargando la biblioteca del PC…</div>;
  return <div className="hm-nota">El PC aún no ha mandado su biblioteca. Se la he pedido: en cuanto esté encendido llega (tarda un minuto).</div>;
}

/* ---------------- SUBTÍTULOS: generarlos en el PC ---------------- */
export function GenerarSubs({ info, hay, plantillaActual, onGenerar }) {
  const pls = (info && info.plantillas) || [];
  const [pl, setPl] = useState(() => plantillaActual || (info && info.elegida) || (pls[0] && pls[0].id) || "shorts");
  const [ia, setIa0] = useState(() => lsLeer("em_subs_ia", true));
  const [ctx, setCtx0] = useState(() => lsLeer("em_subs_ctx", ""));
  const setIa = (v) => { setIa0(v); lsPoner("em_subs_ia", v); };
  const setCtx = (v) => { setCtx0(v); lsPoner("em_subs_ctx", v); };
  const generar = () => {
    if (hay && !window.confirm("Ya hay subtítulos. ¿Volver a generarlos? Lo que cambiaste a mano en sus tarjetas se pierde.")) return;
    onGenerar({ que: "subtitulos", plantilla: pl, ia, contexto: ctx.trim() });
  };
  return <>
    {!hay && pls.length > 0 && <>
      <div className="tm-sec">Plantilla</div>
      <div className="hm-chips">{pls.map(x => <button key={x.id} className={"hm-chip" + (pl === x.id ? " on" : "")} onClick={() => setPl(x.id)}>{x.nombre}</button>)}</div>
    </>}
    <label className="hm-check"><input type="checkbox" checked={ia} onChange={e => setIa(e.target.checked)}/>
      <span>Corregir con la IA<small>Arregla nombres y palabras mal oídas (tarda un poco más).</small></span></label>
    {ia && <input className="hm-input" value={ctx} onChange={e => setCtx(e.target.value)} placeholder="Contexto para la IA (nombres, juego, marca…)"/>}
    <button className="hm-boton" onClick={generar}>{hay ? "Volver a generarlos en el PC" : "Generar los subtítulos en el PC"}</button>
    <div className="hm-nota">Los escucha el PC (Whisper) en la pista principal o en la que elegiste en el PC. Mientras, el móvil espera.</div>
  </>;
}

/* ---------------- VOZ IA (texto a voz) ---------------- */
export function HojaVozIA({ cat, onPedir, onCerrar }) {
  const [texto, setTexto0] = useState(() => lsLeer("em_tts_texto", ""));
  const [voz, setVoz0] = useState(() => lsLeer("em_tts_voz", "alex"));
  const [velocidad, setVelocidad] = useState(1.2);
  const [tono, setTono] = useState(false);
  const setTexto = (v) => { setTexto0(v); lsPoner("em_tts_texto", v); };
  const setVoz = (v) => { setVoz0(v); lsPoner("em_tts_voz", v); };
  const voces = (cat && cat.voces) || [];
  const v = voces.find(x => x.id === voz) || voces[0];
  return (
    <Hoja titulo="Voz IA" onCerrar={onCerrar}>
      {!cat ? <SinCatalogo cat={cat}/> : !voces.length ? <div className="hm-nota">El PC no tiene los modelos de voz.</div> : <>
        <textarea className="hm-input pc-ta" value={texto} onChange={e => setTexto(e.target.value)} rows={3} maxLength={1500} placeholder="Escribe lo que tiene que decir la voz…"/>
        <div className="tm-sec">Voz</div>
        <div className="pc-lista">
          {voces.map(x => <button key={x.id} className={"pc-fila" + (v && v.id === x.id ? " on" : "")} onClick={() => setVoz(x.id)}>
            <b>{x.nombre}</b><small>{x.que}</small></button>)}
        </div>
        <Regulador nombre="Velocidad" texto={velocidad.toFixed(2) + "x"} valor={velocidad} min={0.5} max={2} paso={0.05}
          onCambio={(x) => setVelocidad(+x.toFixed(2))} onMenos={() => setVelocidad(+Math.max(0.5, velocidad - 0.05).toFixed(2))} onMas={() => setVelocidad(+Math.min(2, velocidad + 0.05).toFixed(2))}/>
        <div className="hm-chips">{[0.8, 1, 1.2, 1.5].map(x => <button key={x} className={"hm-chip" + (Math.abs(velocidad - x) < 0.01 ? " on" : "")} onClick={() => setVelocidad(x)}>{x}x</button>)}</div>
        <label className="hm-check"><input type="checkbox" checked={tono} onChange={e => setTono(e.target.checked)}/>
          <span>Cambiar el tono con la velocidad<small>Como en CapCut: más rápido, más agudo.</small></span></label>
        <button className="hm-boton" disabled={!texto.trim() || !v} onClick={() => onPedir({ que: "tts", voz: v.id, nombreVoz: v.nombre, texto: texto.trim(), velocidad, tono }, "Generando la voz de " + v.nombre)}>
          Generarla en el PC y meterla en la vara</button>
        <div className="hm-nota">{v && !v.rapida ? "Esta voz es de las animadas: el PC tarda unos 10 s por frase." : "La genera el PC y entra en una pista de audio, en la vara."}</div>
      </>}
    </Hoja>);
}

/* ---------------- MÚSICA, SONIDOS Y EFECTOS (la biblioteca del PC) ---------------- */
export function HojaBiblioteca({ cat, inicial, onPedir, onCerrar }) {
  const [pest, setPest] = useState(inicial || "musica");
  const [busca, setBusca] = useState("");
  const [catSel, setCatSel] = useState("");
  const lista = !cat ? [] : pest === "musica" ? cat.musica || [] : pest === "sfx" ? cat.sfx || [] : [];
  const cats = !cat ? [] : pest === "musica" ? cat.generos || [] : pest === "sfx" ? cat.categorias_sfx || [] : [];
  const q = busca.trim().toLowerCase();
  const filtrada = useMemo(() => lista.filter(m => (!catSel || m[2] === catSel) && (!q || String(m[1]).toLowerCase().includes(q))), [lista, catSel, q]);
  const efectos = (cat && cat.efectos) || [];
  return (
    <Hoja titulo="Música y sonidos" onCerrar={onCerrar}>
      <div className="hm-chips tm-pest">
        {[["musica", "Música"], ["sfx", "Efectos de sonido"], ["vfx", "Efectos visuales"]].map(([k, n]) =>
          <button key={k} className={"hm-chip" + (pest === k ? " on" : "")} onClick={() => { setPest(k); setCatSel(""); }}>{n}</button>)}
      </div>
      {!cat ? <SinCatalogo cat={cat}/> : pest === "vfx" ? <>
        {!efectos.length && <div className="hm-nota">El PC no tiene efectos visuales.</div>}
        {efectos.map(e => <div key={e.id} className="pc-son">
          <div><b>{e.nombre}</b><small>{e.desc || durTxt(e.dur)}</small></div>
          <button className="hm-chip" onClick={() => onPedir({ que: "efecto", efecto: e.id, conSonido: false }, "Metiendo el efecto «" + e.nombre + "»")}>Meter</button>
          {e.sfx && <button className="hm-chip" onClick={() => onPedir({ que: "efecto", efecto: e.id, conSonido: true }, "Metiendo el efecto «" + e.nombre + "» con su sonido")}>Con sonido</button>}
        </div>)}
      </> : <>
        <input className="hm-input" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar…"/>
        {cats.length > 0 && <div className="hm-chips pc-cats">
          <button className={"hm-chip" + (!catSel ? " on" : "")} onClick={() => setCatSel("")}>Todo</button>
          {cats.map(x => <button key={x} className={"hm-chip" + (catSel === x ? " on" : "")} onClick={() => setCatSel(x)}>{x}</button>)}
        </div>}
        {filtrada.slice(0, 150).map(m => <div key={m[0]} className="pc-son">
          <div><b>{m[1]}</b><small>{m[2]}{m[2] ? " · " : ""}{durTxt(m[3])}{pest === "musica" && m[4] ? " · sin copyright" : ""}</small></div>
          <button className="hm-chip" onClick={() => onPedir({ que: "biblio", clave: m[0] }, "Metiendo «" + m[1] + "»")}>Meter</button>
        </div>)}
        {!filtrada.length && <div className="hm-nota">Nada coincide.</div>}
        {filtrada.length > 150 && <div className="hm-nota">Y {filtrada.length - 150} más: busca para afinar.</div>}
        <div className="hm-nota">Entra en la vara, en una pista de audio. Aquí no se puede escuchar antes: lo trae el PC.</div>
      </>}
    </Hoja>);
}

/* ---------------- MEJORAR O AISLAR LA VOZ DE UN CLIP ---------------- */
export function HojaMejorarVoz({ c, onPedir, onQuitar, onCerrar }) {
  const v = c.voz || null;
  const [mejorar, setMejorar] = useState((v && v.mejorar) ?? 60);
  const [aislar, setAislar] = useState(!!(v && v.aislar));
  const aplicado = !!(v && v.ruta);
  const cambio = !aplicado || v.mejorar !== mejorar || !!v.aislar !== aislar;
  return (
    <Hoja titulo="Mejorar voz" sub={aplicado ? "aplicada" : null} onCerrar={onCerrar}>
      <Regulador nombre="Mejorar voz" texto={mejorar ? String(mejorar) : "no"} valor={mejorar} min={0} max={100} paso={5}
        onCambio={(x) => setMejorar(Math.round(x))} onMenos={() => setMejorar(Math.max(0, mejorar - 5))} onMas={() => setMejorar(Math.min(100, mejorar + 5))}/>
      <div className="hm-nota">Quita ruido y barro, da presencia, suaviza las eses y comprime (como «Mejorar voz» de CapCut).</div>
      <label className="hm-check"><input type="checkbox" checked={aislar} onChange={e => setAislar(e.target.checked)}/>
        <span>Aislar la voz<small>Quita la música, el juego y el ruido (tarda un poco).</small></span></label>
      <button className="hm-boton" disabled={!cambio || (!mejorar && !aislar)}
        onClick={() => onPedir({ que: "voz", clip: c.id, mejorar, aislar }, aislar ? "Aislando la voz" : "Mejorando la voz")}>{aplicado ? "Aplicar los cambios en el PC" : "Aplicar en el PC"}</button>
      {aplicado && <button className="hm-boton suave" onClick={onQuitar}>Quitar (volver al sonido original)</button>}
    </Hoja>);
}

/* ---------------- SEGUIR LA CARA (dentro de Encuadre) ---------------- */
const PUNTOS_CARA = [["Ojos a un tercio", 50, 31], ["Centro", 50, 50], ["Más arriba", 50, 24]];
export function SeguirCaraMovil({ c, onPedir }) {
  const [o, setO] = useState(() => lsLeer("em_cara", { x: 50, y: 31, modo: "seguir", auto: true, escala: 120 }));
  const poner = (n) => { const v = { ...o, ...n }; setO(v); lsPoner("em_cara", v); };
  return <>
    <div className="hm-nota">El PC busca la cara de quien sale en el clip y la deja en el punto que elijas.</div>
    <div className="tm-sec">Dónde quedan los ojos</div>
    <div className="hm-chips">{PUNTOS_CARA.map(([n, x, y]) => <button key={n} className={"hm-chip" + (o.x === x && o.y === y ? " on" : "")} onClick={() => poner({ x, y })}>{n}</button>)}</div>
    <Regulador nombre="Ojos: de lado" texto={o.x + " %"} valor={o.x} min={0} max={100} paso={1} onCambio={(x) => poner({ x: Math.round(x) })} onMenos={() => poner({ x: Math.max(0, o.x - 1) })} onMas={() => poner({ x: Math.min(100, o.x + 1) })}/>
    <Regulador nombre="Ojos: de alto" texto={o.y + " %"} valor={o.y} min={0} max={100} paso={1} onCambio={(y) => poner({ y: Math.round(y) })} onMenos={() => poner({ y: Math.max(0, o.y - 1) })} onMas={() => poner({ y: Math.min(100, o.y + 1) })}/>
    <div className="hm-chips">
      <button className={"hm-chip" + (o.modo === "seguir" ? " on" : "")} onClick={() => poner({ modo: "seguir" })}>Seguirla</button>
      <button className={"hm-chip" + (o.modo === "fijo" ? " on" : "")} onClick={() => poner({ modo: "fijo" })}>Encuadre fijo</button>
    </div>
    <label className="hm-check"><input type="checkbox" checked={o.auto} onChange={e => poner({ auto: e.target.checked })}/>
      <span>Ampliación justa<small>La menor con la que no asoma borde.</small></span></label>
    {!o.auto && <Regulador nombre="Ampliación" texto={o.escala + " %"} valor={o.escala} min={100} max={300} paso={5} onCambio={(x) => poner({ escala: Math.round(x) })}
      onMenos={() => poner({ escala: Math.max(100, o.escala - 5) })} onMas={() => poner({ escala: Math.min(300, o.escala + 5) })}/>}
    <button className="hm-boton" onClick={() => onPedir({ que: "cara", clip: c.id, px: o.x / 100, py: o.y / 100, modo: o.modo, escala: o.auto ? null : o.escala / 100 },
      o.modo === "seguir" ? "Siguiendo la cara" : "Encuadrando la cara")}>{o.modo === "seguir" ? "Seguir la cara en el PC" : "Encuadrar la cara en el PC"}</button>
  </>;
}

/* ---------------- LA ESPERA MIENTRAS EL PC LO HACE ---------------- */
export function EsperaPC({ t, onCancelar, onCerrar, onLista }) {
  const fin = t.estado === "error";
  const pendiente = t.estado === "pendiente";
  return (
    <div className="pc-espera">
      <div className="pc-caja">
        <b>{t.titulo}</b>
        <div className="pc-paso">{fin ? t.error : t.estado === "recargando" ? "Trayendo lo nuevo del PC…" : t.paso || "Esperando al PC"}</div>
        {!fin && <div className="em-barra"><i style={{ width: Math.round((t.frac || (pendiente ? 0.02 : 0.05)) * 100) + "%" }}/></div>}
        {pendiente && t.sinPC && <div className="hm-nota">El PC no está encendido (o no tiene abierto el Studio). Se hará en cuanto se encienda.</div>}
        {!fin && !pendiente && <div className="hm-nota">Lo está haciendo el PC. Mientras, no se puede editar aquí (lo de ahora se mezclaría).</div>}
        <div className="pc-bots">
          {pendiente && t.pedido && <button className="hm-boton suave" onClick={onCancelar}>Cancelar</button>}
          {!pendiente && !fin && <button className="hm-boton suave" onClick={onLista}>Volver a la lista</button>}
          {fin && <button className="hm-boton" onClick={onCerrar}>Entendido</button>}
        </div>
      </div>
    </div>);
}

export const ESTILOS_PC = `
.pc-espera{position:fixed;inset:0;z-index:3200;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:20px}
.pc-caja{width:100%;max-width:360px;background:var(--bg-2);border:1px solid var(--border);border-radius:16px;padding:16px;display:flex;flex-direction:column;gap:10px}
.pc-caja b{font-size:16px}
.pc-paso{font-size:13.5px;color:var(--text-2);line-height:1.35}
.pc-bots{display:flex;flex-direction:column;gap:8px}
.pc-ta{height:auto;min-height:76px;padding:8px 10px;resize:vertical;font-family:inherit;line-height:1.35}
.pc-lista{display:flex;flex-direction:column;gap:6px}
.pc-fila{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;border:1px solid var(--border);background:var(--card);border-radius:12px;padding:8px 12px;min-height:44px}
.pc-fila b{font-size:14px}
.pc-fila small{font-size:12px;color:var(--text-3)}
.pc-fila.on{border-color:var(--gold);background:var(--gold-soft)}
.pc-cats{max-height:88px;overflow-y:auto}
.pc-son{display:flex;align-items:center;gap:8px;border-bottom:1px solid var(--border);padding:6px 0}
.pc-son>div{flex:1;min-width:0;display:flex;flex-direction:column}
.pc-son b{font-size:13.5px;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc-son small{font-size:11.5px;color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pc-son .hm-chip{flex:none;padding:6px 11px;min-height:34px;font-size:12.5px}
`;
