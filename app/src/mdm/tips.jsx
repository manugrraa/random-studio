/* MDM Studio 0.31.0 (22-12-2026): TIPS. Dani: «añade uno que sea tips, que será los tips que estoy viendo para que los vídeos
 * funcionen mejor, porque así no hay investigación» · «los tips yo a mano… pon un botón… que los apruebe» · «descripción es lo
 * que tiene que llevar» · «pestaña nueva».
 *  - Un tip es solo su descripción, escrita o dictada (el dictado del navegador, como en Reportes). Aquí no hay IA.
 *  - Lo apunta cualquiera y entra en «Por revisar»; con «Aprobar» (cualquiera del equipo, como las ideas) pasa a «Aprobados».
 *  - Cada uno cambia y borra los suyos; un admin, cualquiera. */
import React from "react";
import { api } from "./api";
import { useCarga } from "./vivo";
import { Chip } from "./contenido";
import { useDictado } from "./trabajo";
import { AvisoChoque, Aviso, AMARILLO, Boton, ErrorCarga, Recuperado, Tarjeta, Titulo, VERDE, Ventana, hace, useAlVolver, useBorradorDe, useFicha } from "./ui";
const { useEffect, useState } = React;

const TOPE = 2000;   // letras, lo mismo que en el servidor
export const porRevisar = (tips) => (tips.lista || []).filter(t => t.estado !== "aprobado").length;

export function useTips() {
  const { d: lista, error, cargar, cambiar } = useCarga("tips", () => api("tips").then(r => r.tips));
  useAlVolver(cargar);
  const pon = (t) => t && cambiar(x => x.some(y => y.id === t.id) ? x.map(y => y.id === t.id ? t : y) : [t, ...x]);
  const quita = (id) => cambiar(x => x.filter(y => y.id !== id));
  return { lista, error, cargar, pon, quita };
}

export function Tips({ datos, yo, admin, aviso, pc, tips, crear, setCrear }) {
  const [ver, setVer] = useState("aprobados"), [nuevo, setNuevo] = useState(false), [abierto, setAbierto] = useState(null), [ocupado, setOcupado] = useState(null);
  useEffect(() => { if (crear === "tips") { setNuevo(true); setCrear(null); } }, [crear]);   // desde Inicio › Apuntar
  if (!tips.lista) return <ErrorCarga error={tips.error} onReintentar={tips.cargar} />;
  const pendientes = porRevisar(tips), nombre = (id) => id === yo.id ? "ti" : (datos.equipo.find(u => u.id === id) || {}).nombre || "alguien";
  // lo último, arriba: en Aprobados cuenta cuándo se aprobó
  const lista = tips.lista.filter(t => (t.estado === "aprobado") === (ver === "aprobados"))
    .sort((a, b) => String(b.aprobada_fecha || b.fecha).localeCompare(String(a.aprobada_fecha || a.fecha)));
  const aprobar = async (t) => {
    setOcupado(t.id);
    try { const r = await api("tip_guardar", { id: t.id, estado: "aprobado" }); tips.pon(r.tip); aviso("Aprobado: ya está en «Aprobados»"); }
    catch (e) { aviso(e.message); if (e.codigo === 404) tips.cargar(); } finally { setOcupado(null); }
  };
  const t = abierto && tips.lista.find(x => x.id === abierto);
  return <div style={{ display: "flex", flexDirection: "column", gap: 12, maxWidth: 820 }}>
    <Titulo accion={<Boton peque tipo="amarillo" icono="mas" onClick={() => setNuevo(true)}>Apuntar tip</Boton>}>Tips</Titulo>
    {(pc || !tips.lista.length) && <div style={{ fontSize: 13.5, color: "var(--text-3)", lineHeight: 1.45 }}>Lo que vais viendo que hace que los vídeos funcionen mejor. Se apunta, se revisa y, al aprobarlo, se queda en la lista para todo el equipo.</div>}
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <Chip on={ver === "aprobados"} c={VERDE} onClick={() => setVer("aprobados")}>Aprobados · {tips.lista.length - pendientes}</Chip>
      <Chip on={ver === "revisar"} c={AMARILLO} onClick={() => setVer("revisar")}>Por revisar · {pendientes}</Chip></div>
    {!lista.length && <Tarjeta><div style={{ color: "var(--text-3)", fontSize: 14, lineHeight: 1.45 }}>{ver === "revisar" ? "No queda ningún tip por revisar." : pendientes ? "Todavía no hay tips aprobados. En «Por revisar» " + (pendientes === 1 ? "hay 1 esperando." : "hay " + pendientes + " esperando.") : "Todavía no hay tips. Apunta el primero."}</div></Tarjeta>}
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {lista.map(x => { const puede = admin || x.creada_por === yo.id;
        return <Tarjeta key={x.id} pad={14}>
          <div style={{ fontSize: 15.5, lineHeight: 1.5, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{x.descripcion}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
            <div style={{ flex: x.estado === "aprobado" || pc ? "1 1 150px" : "1 1 100%", minWidth: 0, fontSize: 13, color: "var(--text-3)", lineHeight: 1.4 }}>Apuntado por {nombre(x.creada_por)} {hace(x.fecha)}{x.estado === "aprobado" && x.aprobada_por ? " · aprobado por " + nombre(x.aprobada_por) : ""}</div>
            {puede && <Boton peque icono="lapiz" onClick={() => setAbierto(x.id)}>Editar</Boton>}
            {x.estado !== "aprobado" && <Boton peque tipo="amarillo" icono="check" disabled={ocupado === x.id} onClick={() => aprobar(x)}>Aprobar</Boton>}</div>
        </Tarjeta>; })}</div>
    {nuevo && <NuevoTip aviso={aviso} tips={tips} onCerrar={() => setNuevo(false)} onHecho={() => { setNuevo(false); setVer("revisar"); }} />}
    {t && <FichaTip key={t.id} t={t} aviso={aviso} tips={tips} onCerrar={() => setAbierto(null)} />}
  </div>;
}

/** La descripción, escrita o dictada. `cambiar(fn)` recibe el texto de antes y devuelve el nuevo. */
function CajaTip({ valor, cambiar, dic, ocupado }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <textarea rows={6} maxLength={TOPE} aria-label="El tip" value={valor + (dic.parcial ? (valor ? " " : "") + dic.parcial : "")} onChange={e => { const v = e.target.value; cambiar(() => v); }} readOnly={dic.on || ocupado}
      placeholder="Ej.: enseña el coche en los 3 primeros segundos" style={{ background: "var(--card)", border: "1px solid " + (dic.on ? AMARILLO : "var(--border)"), borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16.5, lineHeight: 1.45, width: "100%", boxSizing: "border-box", fontFamily: "inherit", resize: "vertical" }} />
    {dic.puede && <div><Boton peque icono={dic.on ? "parar" : "micro"} tipo={dic.on ? "amarillo" : "normal"} disabled={ocupado} onClick={dic.on ? dic.parar : dic.empezar}>{dic.on ? "Parar el dictado" : "Dictar"}</Boton></div>}
    {dic.error && <Aviso tipo="error">{dic.error}</Aviso>}
  </div>;
}
const juntar = (a, b) => (a ? a.replace(/\s+$/, "") + " " : "") + b;

function NuevoTip({ aviso, tips, onCerrar, onHecho }) {
  const [f, setF] = useState({ descripcion: "" }), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const borr = useBorradorDe("rmdm_borrador_tip_nuevo", f, setF);
  const cambiar = (fn) => setF(x => ({ ...x, descripcion: fn(x.descripcion) }));
  const dic = useDictado((s) => cambiar(x => juntar(x, s)));
  const entero = (dic.parcial ? juntar(f.descripcion, dic.parcial) : f.descripcion).trim();
  const guardar = async () => {
    if (dic.on) dic.parar();
    setOcupado(true); setError("");
    try { const r = await api("tip_guardar", { descripcion: entero }); borr.limpiar(); tips.pon(r.tip); aviso("Tip apuntado: está en «Por revisar»"); onHecho(); }
    catch (e) { setError(e.message); setOcupado(false); }
  };
  return <Ventana titulo="Apuntar tip" onCerrar={onCerrar} ancho={560}
    pie={<Boton tipo="amarillo" disabled={ocupado || entero.length < 3} onClick={guardar} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Guardar tip"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <CajaTip valor={f.descripcion} cambiar={cambiar} dic={dic} ocupado={ocupado} />
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}

function FichaTip({ t, aviso, tips, onCerrar }) {
  const ficha = useFicha("rmdm_borrador_tip_" + t.id, t, x => ({ descripcion: x.descripcion || "" }));
  const { f, setF, borr } = ficha;
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const cambiar = (fn) => setF(x => ({ ...x, descripcion: fn(x.descripcion) }));
  const dic = useDictado((s) => cambiar(x => juntar(x, s)));
  const guardar = async (forzar) => {
    if (!ficha.hay) { borr.limpiar(); onCerrar(); return; }
    setOcupado(true); setError(""); ficha.sinChoque();
    try { const r = await api("tip_guardar", { id: t.id, ...ficha.paraGuardar(forzar) }); borr.limpiar(); tips.pon(r.tip); onCerrar(); }
    catch (e) { if (!ficha.esChoque(e)) setError(e.message); setOcupado(false); }
  };
  const aRevisar = async () => {
    setOcupado(true); setError("");
    try { const r = await api("tip_guardar", { id: t.id, estado: "propuesta" }); tips.pon(r.tip); aviso("Vuelve a «Por revisar»"); } catch (e) { setError(e.message); }
    setOcupado(false);
  };
  const borrar = async () => {
    if (!confirm("¿Borrar este tip? No se puede deshacer.")) return;
    try { await api("tip_borrar", { id: t.id }); borr.limpiar(); tips.quita(t.id); aviso("Tip borrado"); onCerrar(); } catch (e) { setError(e.message); }
  };
  // con el dictado en marcha primero se para: así lo último que ha oído entra en la caja antes de guardar
  return <Ventana titulo="Tip" onCerrar={onCerrar} ancho={560}
    pie={<Boton tipo="amarillo" disabled={ocupado || dic.on || f.descripcion.trim().length < 3} onClick={() => guardar()} style={{ width: "100%" }}>{ocupado ? "Guardando…" : "Guardar"}</Boton>}>
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <Recuperado borr={borr} />
      <CajaTip valor={f.descripcion} cambiar={cambiar} dic={dic} ocupado={ocupado} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {t.estado === "aprobado" && <Boton peque disabled={ocupado} onClick={aRevisar}>Volver a «Por revisar»</Boton>}
        <Boton peque tipo="peligro" icono="basura" disabled={ocupado} onClick={borrar}>Borrar tip</Boton></div>
      <AvisoChoque ficha={ficha} ocupado={ocupado} onMio={() => guardar(true)} />
      {error && <Aviso tipo="error">{error}</Aviso>}
    </div>
  </Ventana>;
}
