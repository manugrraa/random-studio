/* MDM Studio 0.32.0 (23-12-2026): AÑADIR VÍDEO GRABADO. Dani: «ayer grabé y a veces improvisamos y hacemos vídeo nuevo… que ponga
 * añadir vídeo y añada un vídeo con toda su característica, la idea principal, el guion… indicaciones al editor… en negocios, cuando
 * me meta en la ficha del negocio y la semana de hoy, poner los vídeos que hemos grabado hoy y añadirlo manualmente».
 * Entra ya «Grabado» en la semana que se mira y su idea queda en el carrete (acción video_grabado). Aquí no hay IA: solo dictado. */
import React from "react";
import { api } from "./api";
import { fechaCorta } from "./contenido";
import { semanaTxt } from "./ideas_negocio";
import { useDictado } from "./trabajo";
import { AMARILLO, Aviso, Boton, Entrada, Recuperado, Ventana, useBorradorDe } from "./ui";
const { useRef, useState } = React;

const VACIO = { titulo: "", principal: "", caracteristicas: "", guion: "", indicaciones: "" };
// los topes, los mismos que en el servidor
const CAMPOS = [
  { k: "titulo", n: "Título", tope: 120, ej: "Ej.: El Audi que nadie quería" },
  { k: "principal", n: "Idea principal", tope: 1000, filas: 2, ej: "De qué va el vídeo" },
  { k: "caracteristicas", n: "Características", tope: 2000, filas: 3, ej: "Lo que se enseña: coche, precio, detalles…" },
  { k: "guion", n: "Guion", tope: 10000, filas: 5, ej: "Lo que se dice, más o menos" },
  { k: "indicaciones", n: "Indicaciones para el editor", tope: 2000, filas: 3, ej: "Ej.: empezar por el plano del motor y poner el precio al final" }];
const caja = (on) => ({ background: "var(--card)", border: "1px solid " + (on ? AMARILLO : "var(--border)"), borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, lineHeight: 1.45, width: "100%", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" });
const juntar = (a, b) => (a ? a.replace(/\s+$/, "") + " " : "") + b;

export function VideoGrabado({ neg, semana, cont, aviso, onCerrar }) {
  const [f, setF] = useState(VACIO), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const borr = useBorradorDe("rmdm_borrador_grabado_" + neg.id, f, setF);
  // un solo dictado: escribe en el campo cuyo micro se ha tocado
  const [campo, setCampo] = useState(null), destino = useRef(null);
  const dic = useDictado((s) => { const c = CAMPOS.find(x => x.k === destino.current); if (c) setF(x => ({ ...x, [c.k]: juntar(x[c.k], s).slice(0, c.tope) })); });
  const dictar = (k) => { destino.current = k; setCampo(k); dic.empezar(); };
  const guardar = async () => {
    setOcupado(true); setError("");
    try {
      const r = await api("video_grabado", { negocio: neg.id, semana, ...f });
      borr.limpiar(); if (r.idea) cont.ponIdea(r.idea); cont.ponVideo(r.video);
      aviso("Añadido como grabado: " + (r.video.fecha_subida ? "sale el " + fechaCorta(r.video.fecha_subida) : semanaTxt(semana, cont.hoy).toLowerCase() + ", sin día de subida")); onCerrar();
    } catch (e) { setError(e.message); setOcupado(false); }
  };
  return <Ventana titulo="Añadir vídeo grabado" onCerrar={onCerrar} ancho={560}
    pie={<Boton tipo="amarillo" disabled={ocupado || dic.on || f.titulo.trim().length < 2} onClick={guardar} style={{ width: "100%" }}>{ocupado ? "Guardando…" : dic.on ? "Para el dictado para guardar" : "Guardar como grabado"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ fontSize: 14, color: "var(--text-2)", lineHeight: 1.45 }}>{neg.nombre} · {semanaTxt(semana, cont.hoy)}. Para lo que habéis improvisado grabando. Solo hace falta el título.</div>
      <Recuperado borr={borr} />
      {CAMPOS.map(c => { const on = dic.on && campo === c.k, id = "grabado_" + c.k, valor = on && dic.parcial ? juntar(f[c.k], dic.parcial) : f[c.k];
        const p = { id, value: valor, maxLength: c.tope, readOnly: on || ocupado, placeholder: c.ej, onChange: e => { const v = e.target.value; setF(x => ({ ...x, [c.k]: v })); } };
        return <div key={c.k} style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 36 }}>
            <label htmlFor={id} style={{ flex: 1, fontSize: 14, fontWeight: 700, color: "var(--text-2)" }}>{c.n}</label>
            {dic.puede && <Boton peque icono={on ? "parar" : "micro"} tipo={on ? "amarillo" : "nada"} disabled={ocupado || (dic.on && !on)} aria-label={(on ? "Parar el dictado: " : "Dictar: ") + c.n} onClick={on ? dic.parar : () => dictar(c.k)}>{on ? "Parar" : "Dictar"}</Boton>}</div>
          {c.filas ? <textarea rows={c.filas} {...p} style={caja(on)} /> : <Entrada {...p} style={on ? { borderColor: AMARILLO } : undefined} />}
        </div>; })}
      {dic.error && <Aviso tipo="error">{dic.error}</Aviso>}
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}
