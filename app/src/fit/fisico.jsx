/* RandomFit (16-12): el FÍSICO del perfil. Él: «después de elegir si eres hombre o mujer… dos filas de 5 físicos, de
 * complexión delgada a gorda: una con formas de gimnasio y otra normal y corriente, sin músculos… se quedará guardado en
 * el perfil… se tiene que poder cambiar». Las imágenes (maniquí blanco, estilo A que eligió) salen de
 * RandomFit/Animaciones/scripts/fisicos.py y están en fit-fisicos/ del repo (las sirve Pages). */
import React from "react";
import * as M from "./modelo";
import { FILAS_FISICO, fisicoDe } from "./pautas";
import { Boton, NARANJA, Ventana, tx } from "./ui";

const { useState } = React;

export function ElegirFisico({ sexo, valor, onCambio }) {
  const elegido = fisicoDe(valor, sexo);
  return <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
    {FILAS_FISICO.map(f => <div key={f.id}>
      <div style={{ fontSize: tx(14.5), fontWeight: 800 }}>{f.nombre}</div>
      <div style={{ fontSize: tx(12.5), color: "var(--text-3)", margin: "2px 0 7px" }}>{f.desc}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6 }}>
        {[1, 2, 3, 4, 5].map(n => {
          const x = fisicoDe(f.id + n, sexo), on = valor === x.id;
          return <button key={n} type="button" onClick={() => onCambio(x.id)} aria-label={x.nombre} title={x.nombre}
            style={{ padding: 0, border: "2px solid " + (on ? NARANJA : "var(--borde, #2a2b30)"), borderRadius: 10, overflow: "hidden", background: "#15161a", cursor: "pointer",
              boxShadow: on ? "0 0 0 3px rgba(255,122,26,.25)" : "none", position: "relative", aspectRatio: "1 / 2" }}>
            <img src={x.img} alt="" loading="lazy" draggable={false} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, fontSize: tx(11), fontWeight: 800, padding: "2px 0", color: on ? "#fff" : "var(--text-2)", background: on ? NARANJA : "rgba(0,0,0,.55)" }}>{n}</span>
          </button>;
        })}
      </div>
    </div>)}
    <div style={{ fontSize: tx(12.5), color: "var(--text-3)", marginTop: -4 }}>De izquierda a derecha, de más delgado a con más grasa.</div>
    {elegido && <div style={{ fontSize: tx(14), color: "var(--text-2)" }}>Has elegido: <b style={{ color: "var(--text)" }}>{elegido.nombre}</b> ({elegido.fila === "gym" ? "con músculo" : "sin músculo marcado"})</div>}
  </div>;
}

/** En Ajustes › Tu perfil: el físico elegido y «Cambiar». */
export function FilaFisico({ est, cambiar }) {
  const p = est.perfil || {}, f = fisicoDe(p.fisico, p.sexo);
  const [abierto, setAbierto] = useState(false);
  return <>
    <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
      {f ? <img src={f.img} alt="" style={{ width: 38, height: 76, objectFit: "cover", borderRadius: 8, background: "#15161a", flexShrink: 0 }} />
        : <div style={{ width: 38, height: 76, borderRadius: 8, background: "var(--card-2)", flexShrink: 0 }} />}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: tx(13), fontWeight: 700, color: "var(--text-2)" }}>Tu físico</div>
        <div style={{ fontSize: tx(14.5), fontWeight: 700 }}>{f ? f.nombre : "Sin elegir"}</div>
        <div style={{ fontSize: tx(12), color: "var(--text-3)" }}>Ajusta tu rutina y la asesoría. Solo lo ves tú.</div>
      </div>
      <Boton tipo="nada" onClick={() => setAbierto(true)}>{f ? "Cambiar" : "Elegir"}</Boton>
    </div>
    {abierto && <Ventana titulo="Tu físico" onCerrar={() => setAbierto(false)} pie={<Boton tipo="naranja" onClick={() => setAbierto(false)} style={{ flex: 1 }}>Hecho</Boton>}>
      <div style={{ fontSize: tx(14), color: "var(--text-2)", marginBottom: 12 }}>Elige el cuerpo que más se parece al tuyo ahora.</div>
      <ElegirFisico sexo={p.sexo} valor={p.fisico} onCambio={v => cambiar(x => M.ponerObjeto(x, "perfil", { fisico: v }), "Físico guardado")} />
    </Ventana>}
  </>;
}
