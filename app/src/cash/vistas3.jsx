/* RandomCash fase 3 (30-11): metas (presupuestos y huchas), inteligencia (resumen, gastos raros, preguntar a Claude) y
 * avisos al móvil. Él: «con cálculos, y que también podamos usar Claude para consultar y analizar más concretamente todo
 * si lo solicito». Los cálculos son en el dispositivo; a Claude solo va lo que él pregunte, cuando lo pregunte (en el PC). */
import React from "react";
import * as M from "./modelo";
import { bancoApi } from "./nube";
import { Boton, Campo, Chips, Cifra, Entrada, ROJO, ROJO_SUAVE, Selector, Tarjeta, Vacio, Ventana, VERDE, VERDE_SUAVE } from "./ui";
const { useState, useEffect } = React;
const { euros, hoy } = M;
const may = (t) => String(t || "").charAt(0).toUpperCase() + String(t || "").slice(1);
const aNum = (t) => M.cent(M.aEuros(t));

function Barra({ pct, color }) {
  return <div style={{ height: 8, borderRadius: 6, background: "var(--card-2)", overflow: "hidden" }}>
    <div style={{ width: Math.min(100, pct) + "%", height: "100%", borderRadius: 6, background: color, transition: "width .3s" }} /></div>;
}
const colorPct = (p) => p >= 100 ? ROJO : p >= 80 ? "#F59E0B" : VERDE;

// ================================================================== METAS
export function Metas({ est, oculto, cambiar }) {
  const [editPres, setEditPres] = useState(false), [hucha, setHucha] = useState(null), [aportar, setAportar] = useState(null);
  const pres = M.presupuestosMes(est);
  const huchas = (est.huchas || []).filter(h => !h.borrado);
  const totalTope = pres.reduce((a, p) => a + p.tope, 0), totalGastado = pres.reduce((a, p) => a + p.gastado, 0);
  const diaMes = M.aFecha(hoy()).getDate(), diasMes = M.aFecha(M.finDeMes()).getDate();
  return (
    <div className="rc-rejilla">
      <Tarjeta titulo={"Presupuestos de " + M.nombreMes(hoy().slice(0, 7), true)} style={{ gridColumn: "1 / -1" }} accion={<Boton peque onClick={() => setEditPres(true)}>{pres.length ? "Cambiar" : "+ Poner topes"}</Boton>}>
        {pres.length > 0 && <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
          <Cifra etiqueta="Gastado de lo presupuestado" valor={euros(totalGastado, oculto) + " / " + euros(totalTope, oculto)} peque color={colorPct(totalGastado / totalTope * 100)} />
          <Cifra etiqueta="Del mes ha pasado" valor={Math.round(diaMes / diasMes * 100) + " %"} peque nota="si vas por debajo de esto, vas bien" />
        </div>}
        {pres.map(p => { const k = M.catDe(est, p.cat); return (
          <div key={p.cat} style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <div style={{ display: "flex", fontSize: 14 }}><span style={{ flex: 1 }}>{k.emoji} {k.nombre}</span>
              <b style={{ color: colorPct(p.pct) }}>{euros(p.gastado, oculto)}</b><span style={{ color: "var(--text-3)" }}>&nbsp;/ {euros(p.tope, oculto)}</span></div>
            <Barra pct={p.pct} color={colorPct(p.pct)} />
            <span style={{ fontSize: 11.5, color: p.pct >= 100 ? ROJO : "var(--text-3)" }}>{p.pct >= 100 ? "Te has pasado " + euros(p.gastado - p.tope, oculto) : "Te quedan " + euros(p.tope - p.gastado, oculto)}</span>
          </div>); })}
        {!pres.length && <Vacio emoji="🎯" texto="Pon un tope al mes por categoría (comida, ocio, suscripciones…). Verás la barra y te aviso al llegar al 80 %." />}
      </Tarjeta>

      <Tarjeta titulo="Huchas" style={{ gridColumn: "1 / -1" }} accion={<Boton peque tipo="verde" onClick={() => setHucha({})}>+ Hucha</Boton>}>
        {huchas.map(h => { const e = M.estadoHucha(h); return (
          <div key={h.id} style={{ display: "flex", flexDirection: "column", gap: 6, padding: "6px 0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 24 }}>{h.emoji || "🐷"}</span>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ fontSize: 15 }}>{h.nombre}</b>
                <span style={{ display: "block", fontSize: 12, color: "var(--text-3)" }}>{euros(e.ahorrado, oculto)} de {euros(h.meta, oculto)}{h.fecha ? " · para el " + M.aFecha(h.fecha).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" }) : ""}</span></span>
              <Boton peque onClick={() => setAportar(h)}>+ Apartar</Boton>
              <Boton peque tipo="nada" onClick={() => setHucha(h)}>✎</Boton>
            </div>
            <Barra pct={e.pct} color={e.hecha ? VERDE : "#60a5fa"} />
            <span style={{ fontSize: 12, color: e.hecha ? VERDE : "var(--text-3)" }}>{e.hecha ? "🎉 ¡Conseguido!" : e.alMes ? "Aparta " + euros(e.alMes, oculto) + " al mes durante " + e.meses + " mes" + (e.meses === 1 ? "" : "es") + " para llegar a tiempo" : "Faltan " + euros(e.falta, oculto)}</span>
          </div>); })}
        {!huchas.length && <Vacio emoji="🐷" texto="Una hucha por cada cosa para la que ahorras (moto, viaje, equipo…). Te digo cuánto apartar al mes para llegar a la fecha." />}
      </Tarjeta>
      {editPres && <EditarPresupuestos est={est} cambiar={cambiar} onCerrar={() => setEditPres(false)} />}
      {hucha && <EditarHucha hucha={hucha} cambiar={cambiar} onCerrar={() => setHucha(null)} />}
      {aportar && <Aportar hucha={aportar} cambiar={cambiar} onCerrar={() => setAportar(null)} />}
    </div>);
}

function EditarPresupuestos({ est, cambiar, onCerrar }) {
  const cats = est.categorias.filter(c => c.tipo === "gasto");
  // lo gastado de media en los 3 meses anteriores, para orientar
  const meses = M.mesesAtras(4).slice(0, 3), media = {};
  for (const m of meses) { const r = M.resumenMes(est, m); for (const [c, v] of Object.entries(r.porCat)) media[c] = (media[c] || 0) + v / 3; }
  const [v, setV] = useState(() => Object.fromEntries(cats.map(c => [c.id, est.presupuestos && est.presupuestos[c.id] ? String(est.presupuestos[c.id]).replace(".", ",") : ""])));
  const guardar = () => {
    const p = {}; for (const [k, t] of Object.entries(v)) { const n = aNum(t); if (n > 0) p[k] = n; }
    cambiar(e => ({ ...e, presupuestos: p, presupuestosCambio: Date.now() }), "🎯 Presupuestos guardados"); onCerrar();
  };
  return (
    <Ventana titulo="Topes al mes" onCerrar={onCerrar}>
      <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Deja vacío lo que no quieras controlar. Entre paréntesis, lo que gastas de media.</span>
      {cats.map(c => <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <span style={{ flex: 1, fontSize: 14 }}>{c.emoji} {c.nombre} {media[c.id] ? <span style={{ color: "var(--text-3)", fontSize: 12 }}>({euros(media[c.id])})</span> : null}</span>
        <Entrada inputMode="decimal" placeholder="—" value={v[c.id]} onChange={e => setV(x => ({ ...x, [c.id]: e.target.value.replace(/[^\d.,]/g, "") }))} style={{ width: 110, textAlign: "right" }} />
      </div>)}
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}><Boton onClick={onCerrar}>Cancelar</Boton><Boton tipo="verde" onClick={guardar}>Guardar</Boton></div>
    </Ventana>);
}

function EditarHucha({ hucha, cambiar, onCerrar }) {
  const nueva = !hucha.id;
  const [f, setF] = useState({ nombre: "", emoji: "🐷", fecha: "", ...hucha, metaTxt: hucha.meta ? String(hucha.meta).replace(".", ",") : "" });
  const poner = (k, x) => setF(o => ({ ...o, [k]: x }));
  const guardar = () => { const { metaTxt, ...r } = f; cambiar(e => M.poner(e, "huchas", { ...r, nombre: f.nombre.trim(), meta: aNum(metaTxt), aportes: ((e.huchas || []).find(x => x.id === hucha.id) || f).aportes || [] }), nueva ? "🐷 Hucha creada" : "Hucha guardada"); onCerrar(); };
  return (
    <Ventana titulo={nueva ? "Nueva hucha" : f.nombre} onCerrar={onCerrar}>
      <Campo etiqueta="Para qué"><Entrada autoFocus={nueva} value={f.nombre} placeholder="Moto, viaje, ordenador…" onChange={e => poner("nombre", e.target.value)} /></Campo>
      <Campo etiqueta="Icono"><Chips opciones={["🐷", "🏍️", "✈️", "💻", "🎮", "🚗", "🏠", "🎁", "📈", "🧾"].map(x => ({ id: x, nombre: x }))} valor={f.emoji} onCambio={x => poner("emoji", x)} /></Campo>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Campo etiqueta="Cuánto (€)"><Entrada inputMode="decimal" value={f.metaTxt} onChange={e => poner("metaTxt", e.target.value.replace(/[^\d.,]/g, ""))} /></Campo>
        <Campo etiqueta="Para cuándo (opcional)"><Entrada type="date" value={f.fecha || ""} onChange={e => poner("fecha", e.target.value)} /></Campo>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        {!nueva && <Boton tipo="rojo" onClick={() => { if (window.confirm("¿Borrar la hucha «" + f.nombre + "»?")) { cambiar(e => M.borrar(e, "huchas", hucha.id), "Hucha borrada"); onCerrar(); } }}>Borrar</Boton>}
        <span style={{ flex: 1 }} /><Boton onClick={onCerrar}>Cancelar</Boton><Boton tipo="verde" disabled={!f.nombre.trim() || !(aNum(f.metaTxt) > 0)} onClick={guardar}>Guardar</Boton>
      </div>
    </Ventana>);
}

function Aportar({ hucha, cambiar, onCerrar }) {
  const [t, setT] = useState(""), [sacar, setSacar] = useState(false);
  const ok = aNum(t) > 0;
  const guardar = () => { cambiar(e => { const h = (e.huchas || []).find(x => x.id === hucha.id) || hucha; return M.poner(e, "huchas", { ...h, aportes: [...(h.aportes || []), { id: M.nuevoId(), fecha: hoy(), importe: sacar ? -aNum(t) : aNum(t) }] }); }, sacar ? "Sacado de la hucha" : "🐷 Apartado en «" + hucha.nombre + "»"); onCerrar(); };
  return (
    <Ventana titulo={hucha.emoji + " " + hucha.nombre} onCerrar={onCerrar}>
      <div style={{ display: "flex", gap: 8 }}><Boton tipo={!sacar ? "verde" : "normal"} style={{ flex: 1 }} onClick={() => setSacar(false)}>Apartar</Boton><Boton tipo={sacar ? "rojo" : "normal"} style={{ flex: 1 }} onClick={() => setSacar(true)}>Sacar</Boton></div>
      <Campo etiqueta="Importe (€)" ayuda="Es solo para llevar la cuenta: no mueve dinero de ningún sitio."><Entrada autoFocus inputMode="decimal" value={t} onChange={e => setT(e.target.value.replace(/[^\d.,]/g, ""))} style={{ fontSize: 22, fontWeight: 800 }} /></Campo>
      <Boton tipo="verde" disabled={!ok} onClick={guardar}>Guardar</Boton>
    </Ventana>);
}

// ================================================================== INTELIGENCIA (en Inicio)
export function ResumenTarjeta({ est, oculto }) {
  const r = M.resumenInteligente(est);
  if (!r.frases.length) return null;
  return (
    <Tarjeta titulo={(r.pasado ? "🧠 Cómo fue " : "🧠 Cómo va ") + M.nombreMes(r.mes, true)} style={{ gridColumn: "1 / -1" }}>
      {r.frases.map((f, i) => <div key={i} style={{ fontSize: 14, lineHeight: 1.45, display: "flex", gap: 8 }}>
        <span style={{ color: f.malo ? ROJO : f.bueno ? VERDE : "var(--text-3)" }}>●</span><span>{oculto ? f.t.replace(/[\d.,]+\s?€/g, "••• €") : f.t}</span></div>)}
    </Tarjeta>);
}
export function RarosTarjeta({ est, oculto, cambiar, abrirMov }) {
  const raros = M.gastosRaros(est);
  const pres = M.presupuestosMes(est).filter(p => p.pct >= 80);
  if (!raros.length && !pres.length) return null;
  return (
    <Tarjeta titulo="👀 Ojo con esto" style={{ gridColumn: "1 / -1" }}>
      {pres.map(p => { const k = M.catDe(est, p.cat); return <div key={p.cat} style={{ fontSize: 13.5, padding: "8px 11px", borderRadius: 11, background: p.pct >= 100 ? ROJO_SUAVE : "rgba(245,158,11,.12)" }}>
        {k.emoji} {k.nombre}: llevas el <b>{p.pct} %</b> del presupuesto ({euros(p.gastado, oculto)} de {euros(p.tope, oculto)})</div>; })}
      {raros.map(x => <div key={x.mov.id} style={{ display: "flex", gap: 8, alignItems: "center", padding: "8px 11px", borderRadius: 11, background: "var(--card-2)", flexWrap: "wrap" }}>
        <button onClick={() => abrirMov(x.mov)} style={{ flex: "1 1 180px", textAlign: "left", color: "var(--text)", fontSize: 13.5 }}>
          <b>{x.mov.concepto}</b>: {euros(-x.mov.importe, oculto)}<span style={{ display: "block", fontSize: 12, color: "var(--text-3)" }}>
            {x.normal ? (x.porComercio ? "Ahí sueles gastar " : "En esa categoría sueles gastar ") + euros(x.normal, oculto) + " (×" + x.veces + ")" : "Un gasto grande"} · {M.aFecha(x.mov.fecha).toLocaleDateString("es-ES", { day: "numeric", month: "short" })}</span></button>
        <Boton peque tipo="nada" onClick={() => cambiar(e => M.poner(e, "movs", { ...x.mov, revisado: true }), "Vale, ya no lo marco")}>Está bien</Boton>
      </div>)}
    </Tarjeta>);
}

// ================================================================== PREGUNTAR A CLAUDE (en Informes)
const SISTEMA = "Eres el analista de RandomCash, la app de cuentas personales de Manu (España, euros). Respondes en español, claro y breve, "
  + "con cifras concretas sacadas SOLO de los datos que te paso (si algo no está, dilo). Usa listas cortas cuando ayuden. Puedes señalar "
  + "gastos que se repiten, suscripciones que pesan mucho y formas de ahorrar. No des recomendaciones de inversión ni de productos "
  + "financieros concretos, ni asesoramiento fiscal definitivo: si hace falta, di que lo consulte. RandomCash no puede mover dinero.";
const SUGERENCIAS = ["¿En qué gasto más y qué podría recortar?", "¿Cuánto me gasté en gasolina este año?", "¿Qué suscripciones podría quitar?", "Compara este mes con el anterior", "¿Cuánto puedo ahorrar al mes de forma realista?"];
export function PreguntarClaude({ est }) {
  const [q, setQ] = useState(""), [resp, setResp] = useState(""), [pensando, setPensando] = useState(false), [error, setError] = useState("");
  const enPC = !!(window.studioFS && window.studioFS.claude);
  const preguntar = async (pregunta) => {
    const p = (pregunta || q).trim(); if (!p || pensando) return;
    setQ(p); setPensando(true); setError(""); setResp("");
    try {
      const r = await window.studioFS.claude("PREGUNTA DE MANU: " + p + "\n\nSUS DATOS DE RANDOMCASH:\n" + M.datosParaClaude(est), { sistema: SISTEMA });
      if (!r || !r.ok) throw new Error((r && r.error) || "Claude no respondió");
      setResp(r.texto);
    } catch (e) { setError(e.message); }
    setPensando(false);
  };
  return (
    <Tarjeta titulo="🤖 Pregúntale a Claude" style={{ gridColumn: "1 / -1" }}>
      {!enPC ? <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.55 }}>Claude responde desde el PC (RandomCash en el Studio), con tu cuenta de Claude. En el móvil tienes el resumen y los avisos, que se calculan aquí mismo.</span> : <>
        <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Solo cuando preguntas se le pasan a Claude tus cifras de RandomCash (último año). Gasta uso de tu cuenta de Claude.</span>
        <div style={{ display: "flex", gap: 8 }}>
          <Entrada placeholder="Pregunta lo que quieras de tu dinero…" value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter") preguntar(); }} style={{ minWidth: 0, flex: 1 }} />
          <Boton tipo="verde" disabled={!q.trim() || pensando} onClick={() => preguntar()}>{pensando ? "Pensando…" : "Preguntar"}</Boton>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{SUGERENCIAS.map(s => <button key={s} disabled={pensando} onClick={() => preguntar(s)} style={{ fontSize: 12.5, padding: "5px 10px", borderRadius: 99, border: "1px solid var(--border)", color: "var(--text-2)" }}>{s}</button>)}</div>
        {error && <span style={{ color: ROJO, fontSize: 13 }}>{error}</span>}
        {resp && <div style={{ fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap", background: "var(--card-2)", borderRadius: 12, padding: 14 }}>{resp}</div>}
      </>}
    </Tarjeta>);
}

// ================================================================== AVISOS AL MÓVIL (en Ajustes)
const b64aBytes = (b64) => { const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const posible = () => location.protocol === "https:" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const esIphone = () => /iPhone|iPad/i.test(navigator.userAgent);
const standalone = () => window.matchMedia && (window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true);
export function AvisosTarjeta({ est, cambiar, toast }) {
  const [activos, setActivos] = useState(null), [ocupado, setOcupado] = useState(false);
  const dias = (est.ajustes && est.ajustes.avisoDias) || 3;
  useEffect(() => { (async () => { if (!posible()) return setActivos(false); const reg = await navigator.serviceWorker.getRegistration(); setActivos(!!(reg && await reg.pushManager.getSubscription())); })().catch(() => setActivos(false)); }, []);
  const activar = async () => {
    setOcupado(true);
    try {
      if (!posible()) throw new Error(esIphone() && !standalone() ? "Primero añade RandomCash a la pantalla de inicio (Compartir → Añadir a pantalla de inicio) y ábrelo desde ese icono" : "Este navegador no admite avisos");
      if ((await Notification.requestPermission()) !== "granted") throw new Error("No has dado permiso para los avisos");
      const reg = (await navigator.serviceWorker.register("sw.js")) || await navigator.serviceWorker.ready;
      await navigator.serviceWorker.ready;
      const { clave } = await (await fetch("https://rderandom-backend.randomstudio.workers.dev/api/avisos?clave=1")).json();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aBytes(clave) });
      await bancoApi({ accion: "avisos-suscribir", sub: sub.toJSON() });
      await bancoApi({ accion: "recordatorios", lista: M.recordatorios(est) });
      await bancoApi({ accion: "avisos-probar" });
      setActivos(true); toast("🔔 Avisos activados: te ha llegado uno de prueba");
    } catch (e) { toast("❌ " + e.message); }
    setOcupado(false);
  };
  const proximos = M.recordatorios(est).slice(0, 4);
  return (
    <Tarjeta titulo="🔔 Avisos de cobros">
      <Campo etiqueta={"Avisarme " + dias + " día" + (dias === 1 ? "" : "s") + " antes de cada cobro (a las 9:00)"}>
        <input type="range" min="1" max="10" value={dias} onChange={e => cambiar(x => ({ ...x, ajustes: { ...x.ajustes, avisoDias: Number(e.target.value), cambio: Date.now() } }))} style={{ accentColor: VERDE }} />
      </Campo>
      <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.55 }}>El aviso te llega al móvil aunque no abras nada: qué te cobran, cuánto y cuándo (y si según la previsión no te llega). Para eso el servidor sabe solo eso de los próximos cobros; tus movimientos y saldos siguen cifrados.</span>
      {activos ? <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><span style={{ color: VERDE, fontWeight: 700, fontSize: 13.5 }}>✅ Este dispositivo recibe los avisos</span>
          <Boton peque tipo="nada" onClick={() => bancoApi({ accion: "avisos-probar" }).then(() => toast("Enviado")).catch(e => toast("❌ " + e.message))}>Probar</Boton></div>
        : <Boton tipo="verde" disabled={ocupado || activos === null} onClick={activar}>{ocupado ? "Activando…" : "Activar avisos en este móvil"}</Boton>}
      {proximos.length > 0 && <Campo etiqueta="Próximos avisos">
        {proximos.map(r => <div key={r.id} style={{ fontSize: 12.5, color: "var(--text-2)" }}><b>{may(M.aFecha(r.dia).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" }))}</b> · {r.titulo.replace(/^💳 /, "")}</div>)}
      </Campo>}
    </Tarjeta>);
}
