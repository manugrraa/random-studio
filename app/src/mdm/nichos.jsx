/* MDM Studio 0.27.0 (22-12-2026): LA FICHA DE CADA NICHO. MDM ha cogido negocios de otros sectores (reformas, pisos vacacionales)
 * y cada uno se graba distinto. La ficha dice qué tipo de vídeos le van, qué no puede faltar en cada visita y con qué hay que
 * tener cuidado. { resumen, tipos: [{ n, d }], visita: [texto], cuidado: [texto] } en mdm_nichos.ficha.
 *  - La cambia un admin en Negocios › Nichos; la ve todo el equipo.
 *  - Sale en la ficha del negocio («Qué grabar») y en la hoja de rodaje, para ir tachando (los tics son de este dispositivo). */
import React from "react";
import { api } from "./api";
import { AMARILLO, Aviso, Boton, Campo, Entrada, Ic, Plegable, Ventana, VERDE, useBorradorDe, Recuperado } from "./ui";
const { useState } = React;

export const fichaDe = (datos, nichoId) => { const n = (datos.nichos || []).find(x => x.id === nichoId); return (n && n.ficha) || null; };
export const tiposDe = (datos, nichoId) => ((fichaDe(datos, nichoId) || {}).tipos || []).map(t => t.n);

/** «Qué no puede faltar hoy»: lista para tachar. `clave` = de qué visita son los tics. */
export function QueGrabar({ ficha, clave, abierto = false }) {
  const k = "rmdm_visita_" + clave;
  const [hechos, setHechos] = useState(() => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch (e) { return []; } });
  const xs = (ficha && ficha.visita) || [], cuidado = (ficha && ficha.cuidado) || [];
  if (!xs.length && !cuidado.length) return null;
  const alterna = (t) => { const n = hechos.includes(t) ? hechos.filter(x => x !== t) : [...hechos, t]; setHechos(n); try { localStorage.setItem(k, JSON.stringify(n)); } catch (e) {} };
  const van = xs.filter(x => hechos.includes(x)).length;
  return <Plegable titulo="Qué no puede faltar" nota={van ? van + " de " + xs.length : xs.length + " planos"} abierto={abierto}>
    <div style={{ display: "flex", flexDirection: "column" }}>
      {xs.map((t, i) => { const on = hechos.includes(t);
        return <button key={i} type="button" role="checkbox" aria-checked={on} onClick={() => alterna(t)} style={{ display: "flex", gap: 12, alignItems: "flex-start", textAlign: "left", minHeight: 46, padding: "11px 2px", border: "none", borderTop: i ? "1px solid var(--border)" : "none",
          background: "none", color: "var(--text)", cursor: "pointer", fontFamily: "inherit" }}>
          <span style={{ width: 22, height: 22, flex: "none", borderRadius: 7, border: "2px solid " + (on ? VERDE : "var(--text-3)"), background: on ? VERDE : "transparent", display: "grid", placeItems: "center" }}>{on && <Ic n="check" tam={14} color="#06120a" grueso={3} />}</span>
          <span style={{ fontSize: 15, lineHeight: 1.4, color: on ? "var(--text-3)" : "var(--text)", textDecoration: on ? "line-through" : "none" }}>{t}</span></button>; })}
    </div>
    {cuidado.length > 0 && <div style={{ marginTop: 10, padding: "11px 13px", borderRadius: 12, border: "1px solid rgba(250,204,21,.35)", background: "rgba(250,204,21,.07)" }}>
      <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 5, color: AMARILLO }}>Cuidado con</div>
      {cuidado.map((t, i) => <div key={i} style={{ fontSize: 14, lineHeight: 1.45, color: "var(--text-2)", padding: "3px 0" }}>{t}</div>)}</div>}
  </Plegable>;
}
/** Los tipos de vídeo que le van a un nicho. */
export function TiposVideo({ ficha, abierto }) {
  const xs = (ficha && ficha.tipos) || [];
  if (!xs.length) return null;
  return <Plegable titulo="Vídeos que le van" nota={xs.length + ""} abierto={abierto}>
    <div style={{ display: "flex", flexDirection: "column" }}>{xs.map((t, i) => <div key={i} style={{ padding: "9px 2px", borderTop: i ? "1px solid var(--border)" : "none" }}>
      <div style={{ fontWeight: 700, fontSize: 15 }}>{t.n}</div>{t.d && <div style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.45, marginTop: 2 }}>{t.d}</div>}</div>)}</div></Plegable>;
}
/** «Qué grabar» en la ficha de un negocio. */
export function QueGrabarNegocio({ neg, datos }) {
  const ficha = fichaDe(datos, neg.nicho);
  if (!ficha) return <div style={{ fontSize: 14, color: "var(--text-3)", lineHeight: 1.5 }}>{neg.nicho ? "Este nicho todavía no tiene su ficha (Negocios › Nichos)." : "Ponle un nicho en «Datos» y aquí saldrá qué grabar en cada visita."}</div>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    {ficha.resumen && <div style={{ fontSize: 14.5, lineHeight: 1.5, color: "var(--text-2)" }}>{ficha.resumen}</div>}
    <QueGrabar ficha={ficha} clave={"neg_" + neg.id} abierto />
    <TiposVideo ficha={ficha} /></div>;
}

/** Ver y (admin) cambiar la ficha de un nicho. */
export function FichaNicho({ nicho, admin, datos, setDatos, aviso, onCerrar }) {
  const [editar, setEditar] = useState(false), fi = nicho.ficha || {};
  const aTexto = (x) => ({ nombre: nicho.nombre, resumen: x.resumen || "", tipos: (x.tipos || []).map(t => t.n + (t.d ? ": " + t.d : "")).join("\n"), visita: (x.visita || []).join("\n"), cuidado: (x.cuidado || []).join("\n") });
  const [f, setF] = useState(() => aTexto(fi)), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const borr = useBorradorDe("rmdm_borrador_nicho_" + nicho.id, f, setF, { alRecuperar: () => setEditar(true) });
  const lineas = (t) => t.split("\n").map(x => x.trim()).filter(Boolean);
  const guardar = async () => {
    setOcupado(true); setError("");
    try {
      const tipos = lineas(f.tipos).map(t => { const i = t.search(/:\s/); return i > 0 ? { n: t.slice(0, i).trim(), d: t.slice(i + 1).trim() } : { n: t, d: "" }; });
      const r = await api("nicho_editar", { id: nicho.id, nombre: f.nombre, ficha: { resumen: f.resumen, tipos, visita: lineas(f.visita), cuidado: lineas(f.cuidado) } });
      borr.limpiar(); setDatos({ ...datos, nichos: r.nichos }); aviso("Guardado"); setEditar(false);
    } catch (e) { setError(e.message); }
    setOcupado(false);
  };
  const area = (k, etiqueta, ayuda, filas) => <Campo etiqueta={etiqueta} ayuda={ayuda}><textarea rows={filas} value={f[k]} onChange={e => setF(x => ({ ...x, [k]: e.target.value }))}
    style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, lineHeight: 1.45, width: "100%", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" }} /></Campo>;
  const vacia = !(fi.resumen || (fi.tipos || []).length || (fi.visita || []).length || (fi.cuidado || []).length);
  return <Ventana titulo={nicho.nombre} onCerrar={onCerrar} ancho={620}
    pie={!admin ? null : editar ? <><Boton onClick={() => { borr.limpiar(); setF(aTexto(fi)); setEditar(false); }} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="amarillo" disabled={ocupado} onClick={guardar} style={{ flex: 2 }}>{ocupado ? "Guardando…" : "Guardar"}</Boton></>
      : <Boton icono="lapiz" onClick={() => setEditar(true)} style={{ width: "100%" }}>{vacia ? "Escribir su ficha" : "Cambiar"}</Boton>}>
    <Recuperado borr={borr} />
    {editar ? <>
      <Campo etiqueta="Nombre"><Entrada value={f.nombre} onChange={e => setF(x => ({ ...x, nombre: e.target.value }))} /></Campo>
      {area("resumen", "De qué va", "", 3)}
      {area("tipos", "Vídeos que le van", "Uno por línea. Después de dos puntos, la explicación.", 9)}
      {area("visita", "Qué no puede faltar en cada visita", "Uno por línea: sale en la hoja de rodaje para ir tachando.", 9)}
      {area("cuidado", "Cuidado con", "Uno por línea.", 4)}
    </> : vacia ? <div style={{ fontSize: 14, color: "var(--text-3)", lineHeight: 1.5 }}>Todavía no tiene ficha: qué vídeos le van y qué hay que grabar en cada visita.</div>
      : <>{fi.resumen && <div style={{ fontSize: 14.5, lineHeight: 1.5, color: "var(--text-2)" }}>{fi.resumen}</div>}<TiposVideo ficha={fi} abierto /><QueGrabar ficha={fi} clave={"nicho_" + nicho.id} abierto /></>}
    {error && <Aviso tipo="error">{error}</Aviso>}
  </Ventana>;
}
