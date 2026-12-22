/* RandomCash (30-11): las pantallas. Cada una recibe el estado descifrado (est) y «cambiar(nuevo, aviso)». */
import React from "react";
import * as M from "./modelo";
import { aMovimientos, CAMPOS, entender, leerArchivo, meter, repasar } from "./importar";
import { PreguntarClaude, RarosTarjeta, ResumenTarjeta } from "./vistas3";
import { LineaEstado, PagoPanel } from "./vistas4";
import { BarrasMeses, Boton, Campo, Chips, Cifra, colorImporte, conSigno, Dona, Entrada, GraficaSaldo, guardarArchivo, Pie, ROJO, ROJO_SUAVE, Selector, Tarjeta, Vacio, Ventana, useMovil, VERDE, VERDE_SUAVE } from "./ui";
const { useState, useMemo, useRef } = React;
const { euros, hoy } = M;

const may = (t) => String(t || "").charAt(0).toUpperCase() + String(t || "").slice(1);
const fechaCorta = (f) => M.aFecha(f).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
const fechaLarga = (f) => { const d = M.diasEntre(f, hoy()); return d === 0 ? "Hoy" : d === 1 ? "Ayer" : M.aFecha(f).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" }); };
const CADA = { semana: "cada semana", mes: "al mes", trimestre: "cada 3 meses", año: "al año" };
const CADA_OPC = [{ id: "semana", nombre: "Semanal" }, { id: "mes", nombre: "Mensual" }, { id: "trimestre", nombre: "Trimestral" }, { id: "año", nombre: "Anual" }];
const enDiasTxt = (f) => { const d = M.diasEntre(hoy(), f); return d === 0 ? "hoy" : d === 1 ? "mañana" : d < 0 ? "hace " + -d + " días" : "en " + d + " días"; };

// ================================================================== INICIO
export function Inicio({ est, oculto, ir, abrirMov, abrirSub, cambiar }) {
  const [rango, setRango] = useState(() => { try { return localStorage.getItem("rc_rango") || "6m"; } catch (e) { return "6m"; } });
  const total = M.saldoTotal(est), mes = M.resumenMes(est, hoy().slice(0, 7)), ret = M.retenido(est);
  const puedes = M.puedesGastar(est), p30 = M.prevision(est, 30), p90 = M.prevision(est, 90);
  const evo = useMemo(() => M.evolucion(est), [est]);
  const desde = { "1m": M.enDias(-30), "3m": M.enDias(-91), "6m": M.enDias(-182), "1a": M.enDias(-365), todo: "0000" }[rango];
  const pts = useMemo(() => { const dentro = evo.filter(p => p.fecha >= desde); const antes = evo.filter(p => p.fecha < desde).pop(); return antes ? [{ fecha: desde, saldo: antes.saldo }, ...dentro] : dentro; }, [evo, desde]);
  const avisos = M.avisosSubs(est);
  const proximos = M.cobrosHasta(est, M.enDias(14)).slice(0, 6);
  const sugeridas = M.detectarSuscripciones(est);
  const cats = Object.entries(mes.porCat).sort((a, b) => b[1] - a[1]);
  if (!est.cuentas.filter(c => !c.borrado).length) return <Bienvenida ir={ir} />;
  const cambioRango = (r) => { setRango(r); try { localStorage.setItem("rc_rango", r); } catch (e) {} };
  return (
    <div className="rc-rejilla">
      <Tarjeta style={{ gridColumn: "1 / -1", background: "linear-gradient(135deg, rgba(34,197,94,.10), var(--card) 60%)" }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 18, alignItems: "flex-end" }}>
          <div style={{ flex: "1 1 220px", minWidth: 0 }}>
            <div style={{ fontSize: 13, color: "var(--text-2)", fontWeight: 600 }}>Tu dinero</div>
            <div style={{ fontSize: 38, fontWeight: 800, letterSpacing: -1, color: total < 0 ? ROJO : "var(--text)", fontVariantNumeric: "tabular-nums" }}>{euros(total, oculto)}</div>
            {ret > 0.004 && <div style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: 2 }}>Ya restados <b style={{ color: "#F59E0B" }}>{euros(ret, oculto)}</b> retenidos (pagos con tarjeta que aún no se han cobrado)</div>}
            <button onClick={() => abrirMov({ pendiente: true, concepto: "Retenido", categoria: "" })} style={{ marginTop: 6, fontSize: 12.5, fontWeight: 700, color: "#F59E0B", padding: 0 }}>＋ Apuntar dinero retenido</button>
          </div>
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
            <Cifra etiqueta={"Entró en " + M.nombreMes(hoy().slice(0, 7))} valor={conSigno(mes.entra, oculto)} color={VERDE} peque />
            <Cifra etiqueta="Salió" valor={conSigno(-mes.sale, oculto)} color={ROJO} peque />
            <Cifra etiqueta="Puedes gastar hasta fin de mes" valor={euros(puedes, oculto)} color={puedes < 0 ? ROJO : VERDE} peque nota="ya restados los cobros que quedan" />
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {[["1m", "1 mes"], ["3m", "3 meses"], ["6m", "6 meses"], ["1a", "1 año"], ["todo", "Todo"]].map(([k, t]) =>
            <button key={k} onClick={() => cambioRango(k)} style={{ fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 99, border: "1px solid " + (rango === k ? VERDE : "var(--border)"), color: rango === k ? VERDE : "var(--text-2)", background: rango === k ? VERDE_SUAVE : "transparent" }}>{t}</button>)}
        </div>
        <GraficaSaldo puntos={pts} oculto={oculto} />
      </Tarjeta>

      <RarosTarjeta est={est} oculto={oculto} cambiar={cambiar} abrirMov={abrirMov} />
      {avisos.length > 0 && <Tarjeta titulo="Avisos" style={{ gridColumn: "1 / -1" }}>
        {avisos.map((a, i) => <button key={i} onClick={() => abrirSub(a.sub)} style={{ textAlign: "left", display: "flex", gap: 10, alignItems: "center", padding: "9px 11px", borderRadius: 11,
          background: a.tipo === "pronto" ? "var(--card-2)" : ROJO_SUAVE, color: "var(--text)", fontSize: 13.5 }}>
          <span>{{ sube: "📈", doble: "⚠️", pronto: "⏰", prueba: "🎁" }[a.tipo]}</span><span style={{ flex: 1 }}>{oculto ? a.sub.nombre : a.texto}</span></button>)}
      </Tarjeta>}

      <Tarjeta titulo="Lo que viene" accion={<Boton peque tipo="nada" onClick={() => ir("subs")}>Suscripciones ›</Boton>}>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
          <Cifra etiqueta="Dentro de 30 días" valor={euros(p30, oculto)} color={p30 < 0 ? ROJO : undefined} peque />
          <Cifra etiqueta="Dentro de 90 días" valor={euros(p90, oculto)} color={p90 < 0 ? ROJO : undefined} peque />
        </div>
        {proximos.length ? proximos.map((c, i) => (
          <button key={i} onClick={() => abrirSub(c.sub)} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", padding: "4px 0", color: "var(--text)" }}>
            <span style={{ width: 54, fontSize: 12, color: "var(--text-3)" }}>{fechaCorta(c.fecha)}</span>
            <span style={{ flex: 1, fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.sub.nombre}</span>
            <span style={{ fontSize: 14, fontWeight: 700, color: colorImporte(c.importe) }}>{conSigno(c.importe, oculto)}</span></button>))
          : <span style={{ fontSize: 13, color: "var(--text-3)" }}>Nada en las próximas 2 semanas.</span>}
        {sugeridas.length > 0 && <Boton peque onClick={() => ir("subs")} style={{ alignSelf: "flex-start" }}>🔍 He encontrado {sugeridas.length} cobro{sugeridas.length === 1 ? "" : "s"} que se repite{sugeridas.length === 1 ? "" : "n"}</Boton>}
      </Tarjeta>

      <Tarjeta titulo={"Gastos de " + M.nombreMes(hoy().slice(0, 7), true)} accion={<Boton peque tipo="nada" onClick={() => ir("informes")}>Informes ›</Boton>}>
        {cats.length ? <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <Dona partes={cats.map(([c, v]) => ({ valor: v, color: M.catDe(est, c).color }))} oculto={oculto} tam={130} />
          <div style={{ flex: 1, minWidth: 150, display: "flex", flexDirection: "column", gap: 6 }}>
            {cats.slice(0, 5).map(([c, v]) => { const k = M.catDe(est, c); return <div key={c} style={{ display: "flex", gap: 8, fontSize: 13.5, alignItems: "center" }}>
              <span style={{ width: 9, height: 9, borderRadius: 3, background: k.color, flex: "none" }} /><span style={{ flex: 1 }}>{k.emoji} {k.nombre}</span><b>{euros(v, oculto)}</b></div>; })}
          </div></div> : <span style={{ fontSize: 13, color: "var(--text-3)" }}>Aún no hay gastos este mes.</span>}
      </Tarjeta>

      <ResumenTarjeta est={est} oculto={oculto} />
      <Tarjeta titulo="Últimos movimientos" style={{ gridColumn: "1 / -1" }} accion={<Boton peque tipo="nada" onClick={() => ir("movs")}>Ver todos ›</Boton>}>
        {est.movs.filter(m => !m.borrado).slice(0, 6).map(m => <FilaMov key={m.id} est={est} m={m} oculto={oculto} onClick={() => abrirMov(m)} />)}
        {!est.movs.length && <Vacio emoji="📥" texto="Importa el Excel de movimientos del BBVA o apunta uno con el botón +."><Boton tipo="verde" onClick={() => ir("cuentas")}>Importar Excel</Boton></Vacio>}
      </Tarjeta>
    </div>);
}

export function Bienvenida({ ir }) {
  return <Tarjeta style={{ maxWidth: 560, margin: "20px auto" }}>
    <Vacio emoji="👋" texto="Conecta tu BBVA y RandomCash crea la cuenta sola, con su saldo y tus movimientos. Si prefieres, créala a mano e importa el Excel de bbva.es.">
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
        <Boton tipo="verde" onClick={() => ir("cuentas")}>🏦 Conectar mi BBVA</Boton>
        <Boton onClick={() => ir("cuentas", { nueva: true })}>Crear a mano</Boton>
      </div>
    </Vacio>
  </Tarjeta>;
}

export function FilaMov({ est, m, oculto, onClick }) {
  const k = M.catDe(est, m.categoria), cu = est.cuentas.find(c => c.id === m.cuenta);
  return (
    <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 11, textAlign: "left", padding: "6px 0", color: "var(--text)", width: "100%" }}>
      <span style={{ width: 36, height: 36, borderRadius: 11, background: k.color + "22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, flex: "none" }}>{k.emoji}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.concepto}</span>
        <span style={{ display: "block", fontSize: 12, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.pendiente && <b style={{ color: "#F59E0B" }}>⏳ Retenido · </b>}{k.nombre}{cu && est.cuentas.length > 1 ? " · " + cu.nombre : ""}{m.nota ? " · " + m.nota : ""}</span>
      </span>
      <span style={{ fontSize: 15, fontWeight: 700, color: M.esTraspaso(est, m) ? "var(--text-2)" : colorImporte(m.importe), fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{conSigno(m.importe, oculto)}</span>
    </button>);
}

// ================================================================== MOVIMIENTOS
const sinTilde = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
/** Los movimientos que pasan los filtros (el PC y el móvil usan el mismo). */
export function filtrarMovs(est, { q, cat, cuenta, mes, tipo }) {
  const qq = sinTilde(q).trim(), qn = /^[-+]?[\d.,]+\s*€?$/.test(qq) ? qq.replace(/[-+€\s.]/g, "") : null;      // «12,5» encuentra 12,50 €
  return est.movs.filter(m => !m.borrado && (!cat || m.categoria === cat) && (!cuenta || m.cuenta === cuenta) && (!mes || m.fecha.startsWith(mes))
    && (!tipo || (tipo === "gasto" ? m.importe < 0 : m.importe > 0)) && (!qq || sinTilde(m.concepto + " " + (m.nota || "")).includes(qq) || String(Math.abs(m.importe)).includes(qq) || (qn && Math.abs(m.importe).toFixed(2).replace(".", ",").startsWith(qn))));
}
export function Movimientos({ est, oculto, abrirMov }) {
  const [q, setQ] = useState(""), [cat, setCat] = useState(""), [cuenta, setCuenta] = useState(""), [mes, setMes] = useState(""), [tipo, setTipo] = useState("");
  const [cuantos, setCuantos] = useState(150);
  const meses = [...new Set(est.movs.map(m => M.mesDe(m.fecha)))].sort().reverse();
  const lista = filtrarMovs(est, { q, cat, cuenta, mes, tipo });
  const suma = lista.filter(m => !M.esTraspaso(est, m)).reduce((a, m) => a + m.importe, 0);
  const dias = []; for (const m of lista.slice(0, cuantos)) { const u = dias[dias.length - 1]; if (u && u.fecha === m.fecha) u.movs.push(m); else dias.push({ fecha: m.fecha, movs: [m] }); }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <Tarjeta pad={12}>
        <Entrada placeholder="🔍 Buscar (comercio, nota o importe)" value={q} onChange={e => setQ(e.target.value)} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8 }}>
          <Selector value={mes} onChange={e => setMes(e.target.value)}><option value="">Todos los meses</option>{meses.map(x => <option key={x} value={x}>{M.nombreMes(x, true)}</option>)}</Selector>
          <Selector value={cat} onChange={e => setCat(e.target.value)}><option value="">Todas las categorías</option>{est.categorias.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>)}</Selector>
          <Selector value={tipo} onChange={e => setTipo(e.target.value)}><option value="">Gastos e ingresos</option><option value="gasto">Solo gastos</option><option value="ingreso">Solo ingresos</option></Selector>
          {est.cuentas.length > 1 && <Selector value={cuenta} onChange={e => setCuenta(e.target.value)}><option value="">Todas las cuentas</option>{est.cuentas.filter(c => !c.borrado).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</Selector>}
        </div>
        <div style={{ fontSize: 13, color: "var(--text-2)" }}>{lista.length} movimiento{lista.length === 1 ? "" : "s"} · total <b style={{ color: colorImporte(suma) }}>{conSigno(suma, oculto)}</b></div>
      </Tarjeta>
      {dias.map(d => { const t = d.movs.filter(m => !M.esTraspaso(est, m)).reduce((a, m) => a + m.importe, 0); return (
        <Tarjeta key={d.fecha} pad={12} titulo={may(fechaLarga(d.fecha))} accion={<span style={{ fontSize: 13, fontWeight: 700, color: colorImporte(t) }}>{conSigno(t, oculto)}</span>}>
          {d.movs.map(m => <FilaMov key={m.id} est={est} m={m} oculto={oculto} onClick={() => abrirMov(m)} />)}
        </Tarjeta>); })}
      {lista.length > cuantos && <Boton onClick={() => setCuantos(c => c + 200)}>Ver más ({lista.length - cuantos})</Boton>}
      {!lista.length && <Vacio emoji="🧾" texto={est.movs.length ? "Nada con esos filtros." : "Aún no hay movimientos. Importa el Excel del BBVA desde Cuentas o apunta uno con +."} />}
    </div>);
}

export function EditarMov({ est, mov, onGuardar, onBorrar, onCerrar }) {
  const nuevo = !mov.id;
  const [f, setF] = useState(() => ({ fecha: hoy(), concepto: "", nota: "", cuenta: (est.cuentas.find(c => !c.borrado) || {}).id || "", categoria: "", ...mov,
    signo: mov.importe > 0 || mov.esIngreso ? 1 : -1, cantidad: mov.importe ? String(Math.abs(mov.importe)).replace(".", ",") : "" }));
  const poner = (k, v) => setF(x => ({ ...x, [k]: v }));
  const cats = est.categorias.filter(c => f.signo > 0 ? c.tipo !== "gasto" : c.tipo !== "ingreso");
  const importe = M.cent(M.aEuros(f.cantidad)) * f.signo;
  const ok = f.concepto.trim() && f.fecha && isFinite(importe) && importe !== 0 && f.cuenta;
  const guardar = () => {
    const cat = f.categoria || M.adivinarCategoria(est, f.concepto, importe);
    const { signo, cantidad, esIngreso, ...resto } = f;
    onGuardar({ ...resto, concepto: f.concepto.trim(), importe, categoria: cat, origen: f.origen || "manual" }, !nuevo && mov.categoria !== cat);
  };
  return (
    <Ventana titulo={nuevo ? "Nuevo movimiento" : "Movimiento"} onCerrar={onCerrar}>
      <div style={{ display: "flex", gap: 8 }}>
        <Boton tipo={f.signo < 0 ? "rojo" : "normal"} style={{ flex: 1 }} onClick={() => poner("signo", -1)}>− Gasto</Boton>
        <Boton tipo={f.signo > 0 ? "verde" : "normal"} style={{ flex: 1 }} onClick={() => poner("signo", 1)}>+ Ingreso</Boton>
      </div>
      <Campo etiqueta="Importe (€)"><Entrada inputMode="decimal" autoFocus={nuevo} placeholder="0,00" value={f.cantidad} onChange={e => poner("cantidad", e.target.value.replace(/[^\d.,]/g, ""))} style={{ fontSize: 24, fontWeight: 800, color: f.signo > 0 ? VERDE : ROJO }} /></Campo>
      <Campo etiqueta="Concepto"><Entrada placeholder="Mercadona, Netflix, cliente…" value={f.concepto} onChange={e => poner("concepto", e.target.value)} /></Campo>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Campo etiqueta="Fecha"><Entrada type="date" value={f.fecha} onChange={e => poner("fecha", e.target.value)} /></Campo>
        <Campo etiqueta="Cuenta"><Selector value={f.cuenta} onChange={e => poner("cuenta", e.target.value)}>{est.cuentas.filter(c => !c.borrado).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</Selector></Campo>
      </div>
      <Campo etiqueta="Categoría" ayuda={!nuevo ? "Si la cambias, la aprendo para los próximos de este comercio." : "Si no eliges, la pongo yo."}><Chips opciones={cats} valor={f.categoria} onCambio={v => poner("categoria", v)} /></Campo>
      <Campo etiqueta="Nota"><Entrada placeholder="Opcional" value={f.nota || ""} onChange={e => poner("nota", e.target.value)} /></Campo>
      {f.signo < 0 && (String(f.id || "").startsWith("pend:")
        ? <span style={{ fontSize: 12.5, color: "#F59E0B", lineHeight: 1.5 }}>⏳ Retenido por el banco: ya cuenta como gastado y se quitará solo cuando el comercio lo cobre.</span>
        : <label style={{ display: "flex", gap: 9, alignItems: "flex-start", fontSize: 13.5, lineHeight: 1.45, cursor: "pointer" }}>
            <input type="checkbox" checked={!!f.pendiente} onChange={e => poner("pendiente", e.target.checked)} style={{ marginTop: 3 }} />
            <span><b style={{ color: "#F59E0B" }}>⏳ Retenido</b>: lo has pagado pero el banco aún no lo ha cobrado. Se resta ya de tu dinero y se quita solo cuando el banco cobre ese mismo importe.</span>
          </label>)}
      <Pie>
        {!nuevo && <Boton tipo="rojo" onClick={() => onBorrar(mov)}>Borrar</Boton>}
        <span style={{ flex: 1 }} />
        <Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton tipo="verde" disabled={!ok} onClick={guardar}>Guardar</Boton>
      </Pie>
    </Ventana>);
}

// ================================================================== SUSCRIPCIONES
export function Suscripciones({ est, oculto, abrirSub, cambiar, ir }) {
  const act = M.subsActivas(est).filter(s => s.tipo !== "ingreso");
  const ingresos = M.subsActivas(est).filter(s => s.tipo === "ingreso");
  const alMes = act.reduce((a, s) => a + M.alMes(s), 0);
  const sug = M.detectarSuscripciones(est), movil = useMovil(), [verSug, setVerSug] = useState(false), [diaCal, setDiaCal] = useState(null);
  const canceladas = est.subs.filter(s => !s.borrado && s.estado === "cancelada");
  const ahorro = canceladas.reduce((a, s) => a + M.alMes(s), 0);
  const ordenadas = act.slice().sort((a, b) => M.proximoReal(a).localeCompare(M.proximoReal(b)));
  const calendario = M.cobrosHasta(est, M.enDias(31)).filter(c => c.importe < 0);
  const anadir = (s) => cambiar(e => M.poner(e, "subs", { nombre: s.nombre, importe: s.importe, tipo: "gasto", cada: s.cada, proximo: s.proximo, cuenta: s.cuenta, categoria: s.categoria === "otros" ? "subs" : s.categoria, patron: s.patron, estado: "activa" }), "🔁 «" + s.nombre + "» añadida");
  const noEs = (s) => cambiar(e => ({ ...e, ajustes: { ...e.ajustes, noSubs: [...((e.ajustes && e.ajustes.noSubs) || []), s.patron], cambio: Date.now() } }), "Vale, no la vuelvo a proponer");
  return (
    <div className="rc-rejilla">
      <Tarjeta style={{ gridColumn: "1 / -1" }}>
        <div style={{ display: "flex", gap: 22, flexWrap: "wrap", alignItems: "flex-end" }}>
          <Cifra etiqueta="Se va al mes" valor={euros(alMes, oculto)} color={ROJO} />
          <Cifra etiqueta="Al año" valor={euros(alMes * 12, oculto)} color={ROJO} peque />
          <Cifra etiqueta="Suscripciones" valor={act.length} peque />
          {ahorro > 0 && <Cifra etiqueta="Ahorras al mes (canceladas)" valor={euros(ahorro, oculto)} color={VERDE} peque />}
          <span style={{ flex: 1 }} />
          <Boton tipo="verde" onClick={() => abrirSub({})}>+ Añadir</Boton>
        </div>
      </Tarjeta>

      {sug.length > 0 && <Tarjeta titulo="🔍 Cobros que se repiten" style={{ gridColumn: "1 / -1", border: "1px solid rgba(34,197,94,.35)", order: movil ? 3 : 0 }}>
        <span style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: -6 }}>Los he encontrado en tus movimientos. ¿Son suscripciones o recibos fijos?</span>
        {sug.slice(0, movil && !verSug ? 3 : 12).map(s => (
          <div key={s.patron} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <span style={{ flex: "1 1 160px", minWidth: 0 }}><b style={{ fontSize: 14 }}>{s.nombre}</b>
              <span style={{ display: "block", fontSize: 12, color: "var(--text-3)" }}>{euros(s.importe, oculto)} {CADA[s.cada]} · {s.veces} cobros · el último {fechaCorta(s.ultimo)}</span></span>
            <Boton peque tipo="verde" onClick={() => anadir(s)}>Sí, añadir</Boton>
            <Boton peque tipo="nada" onClick={() => noEs(s)}>No es</Boton>
          </div>))}
        {movil && !verSug && sug.length > 3 && <Boton onClick={() => setVerSug(true)}>Ver las {Math.min(12, sug.length)}</Boton>}
      </Tarjeta>}

      <Tarjeta titulo="Tus suscripciones" style={{ gridColumn: "1 / -1" }}>
        {ordenadas.map(s => { const p = M.proximoReal(s), d = M.diasEntre(hoy(), p), k = M.catDe(est, s.categoria); return (
          <button key={s.id} onClick={() => abrirSub(s)} style={{ display: "flex", alignItems: "center", gap: 11, textAlign: "left", padding: "7px 0", color: "var(--text)", width: "100%" }}>
            <span style={{ width: 38, height: 38, borderRadius: 11, background: k.color + "22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flex: "none" }}>{k.emoji}</span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: "flex", gap: 6, alignItems: "center" }}><b style={{ fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.nombre}</b>
                {s.estado === "quitar" && <span style={{ fontSize: 10.5, fontWeight: 800, color: ROJO, background: ROJO_SUAVE, borderRadius: 6, padding: "1px 6px" }}>QUITAR</span>}</span>
              <LineaEstado est={est} s={s} />
            </span>
            <span style={{ textAlign: "right" }}><b style={{ fontSize: 15, color: ROJO }}>{euros(s.importe, oculto)}</b>
              {s.cada !== "mes" && <span style={{ display: "block", fontSize: 11, color: "var(--text-3)" }}>{euros(M.alMes(s), oculto)}/mes</span>}</span>
          </button>); })}
        {!ordenadas.length && <Vacio emoji="🔁" texto="Aún no hay suscripciones. Añádelas a mano o importa tus movimientos y te propongo las que encuentre." />}
      </Tarjeta>

      {calendario.length > 0 && <Tarjeta titulo="Calendario de cobros (30 días)" style={{ order: movil ? 2 : 0 }}>
        <Calendario cobros={calendario} oculto={oculto} elegido={diaCal} onElegir={f => setDiaCal(d => d === f ? null : f)} />
        {diaCal && calendario.filter(c => c.fecha === diaCal).map((c, i) => <button key={i} type="button" onClick={() => abrirSub(c.sub)} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14.5, textAlign: "left", color: "var(--text)", padding: "4px 0" }}><span style={{ color: "var(--text-3)" }}>{fechaCorta(c.fecha)}</span><b style={{ flex: 1 }}>{c.sub.nombre}</b><b style={{ color: ROJO }}>{euros(-c.importe, oculto)}</b></button>)}
      </Tarjeta>}

      <Tarjeta titulo="💶 Ingresos" style={{ order: movil ? 4 : 0 }}>
        <span style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.5 }}>Lo que te entra (fijo y variable) está en <b>Balance</b>, junto con todos los gastos.{ingresos.length ? " Tienes " + ingresos.length + "." : ""}</span>
        {ir && <Boton peque style={{ alignSelf: "flex-start" }} onClick={() => ir("balance")}>Ir a Balance →</Boton>}
      </Tarjeta>

      {canceladas.length > 0 && <Tarjeta titulo="Canceladas" style={{ order: movil ? 5 : 0 }}>
        {canceladas.map(s => <button key={s.id} onClick={() => abrirSub(s)} style={{ display: "flex", gap: 10, padding: "4px 0", color: "var(--text-3)", textAlign: "left", textDecoration: "line-through" }}>
          <span style={{ flex: 1 }}>{s.nombre}</span><span>{euros(s.importe, oculto)}</span></button>)}
      </Tarjeta>}
    </div>);
}

function Calendario({ cobros, oculto, elegido, onElegir }) {
  const ini = M.aFecha(hoy()), dias = [];
  for (let i = 0; i < 35; i++) { const d = new Date(ini); d.setDate(ini.getDate() - ((ini.getDay() + 6) % 7) + i); dias.push(M.fechaISO(d)); }
  const por = {}; for (const c of cobros) (por[c.fecha] = por[c.fecha] || []).push(c);
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 4 }}>
      {["L", "M", "X", "J", "V", "S", "D"].map(d => <span key={d} style={{ fontSize: 11, color: "var(--text-3)", textAlign: "center" }}>{d}</span>)}
      {dias.map(f => { const cs = por[f] || [], t = cs.reduce((a, c) => a - c.importe, 0), pasado = f < hoy(); return (
        <div key={f} onClick={cs.length ? () => onElegir(f) : undefined} role={cs.length ? "button" : undefined} title={cs.map(c => c.sub.nombre + ": " + euros(-c.importe, oculto)).join("\n")}
          style={{ minHeight: 44, borderRadius: 8, padding: 3, background: cs.length ? ROJO_SUAVE : "var(--card-2)", opacity: pasado ? .35 : 1, cursor: cs.length ? "pointer" : "default", outline: f === elegido ? "1.5px solid " + ROJO : f === hoy() ? "1.5px solid " + VERDE : "none", display: "flex", flexDirection: "column", alignItems: "center", gap: 1 }}>
          <span style={{ fontSize: 11, color: "var(--text-2)" }}>{M.aFecha(f).getDate()}</span>
          {cs.length > 0 && <span style={{ fontSize: 10, fontWeight: 800, color: ROJO }}>{oculto ? "•" : Math.round(t) + "€"}</span>}
        </div>); })}
    </div>);
}

export function EditarSub({ est, sub, onGuardar, onBorrar, onCerrar, cambiar, oculto }) {
  const nuevo = !sub.id;
  const [f, setF] = useState(() => ({ nombre: "", importe: "", tipo: "gasto", cada: "mes", proximo: hoy(), cuenta: (est.cuentas.find(c => !c.borrado) || {}).id || "", categoria: "subs", estado: "activa", url: "", nota: "", prueba: "", ...sub,
    importeTxt: sub.importe ? String(sub.importe).replace(".", ",") : "" }));
  const poner = (k, v) => setF(x => ({ ...x, [k]: v }));
  const importe = M.cent(M.aEuros(f.importeTxt));
  // lo que se aprende mientras está abierta (patrón al enlazar un pago, pagos marcados a mano) no se pisa al guardar
  const vivo = !nuevo ? (est.subs || []).find(x => x.id === sub.id) : null;
  const guardar = () => { const { importeTxt, ...r } = f; onGuardar({ ...r, patron: (vivo && vivo.patron) || f.patron, pagadas: (vivo && vivo.pagadas) || f.pagadas, nombre: f.nombre.trim(), importe, proximo: f.proximo || hoy() }); };
  const ing = f.tipo === "ingreso";
  return (
    <Ventana titulo={nuevo ? (ing ? "Nuevo ingreso" : "Nueva suscripción") : f.nombre || (ing ? "Ingreso" : "Suscripción")} onCerrar={onCerrar}>
      <div style={{ display: "flex", gap: 8 }}>
        <Boton tipo={f.tipo === "gasto" ? "rojo" : "normal"} style={{ flex: 1 }} onClick={() => { poner("tipo", "gasto"); poner("categoria", "subs"); }}>Me cobran</Boton>
        <Boton tipo={f.tipo === "ingreso" ? "verde" : "normal"} style={{ flex: 1 }} onClick={() => { poner("tipo", "ingreso"); poner("categoria", "ingresos"); }}>Me pagan</Boton>
      </div>
      {ing && <Campo etiqueta="¿Es siempre lo mismo?" ayuda={f.variable ? "Pon lo que calculas (p. ej. tu parte de las comisiones de 3 meses). Cuando llegue lo enlazo y se ve lo real." : "Lo mismo cada vez (una cuota, un sueldo, un cliente fijo)."}>
        <Chips opciones={[{ id: "fijo", nombre: "Fijo" }, { id: "variable", nombre: "Variable (cambia)" }]} valor={f.variable ? "variable" : "fijo"} onCambio={v => poner("variable", v === "variable")} /></Campo>}
      <Campo etiqueta="Nombre"><Entrada autoFocus={nuevo} placeholder={ing ? "Carental, Telepizza Jaén, web de…" : "Netflix, Spotify, alquiler…"} value={f.nombre} onChange={e => poner("nombre", e.target.value)} /></Campo>
      {!nuevo && vivo && cambiar && <PagoPanel est={est} s={vivo} cambiar={cambiar} oculto={oculto} />}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Campo etiqueta={ing && f.variable ? "Importe aproximado (€)" : "Importe (€)"}><Entrada inputMode="decimal" value={f.importeTxt} onChange={e => poner("importeTxt", e.target.value.replace(/[^\d.,]/g, ""))} /></Campo>
        <Campo etiqueta={ing ? "Próximo pago" : "Próximo cobro"}><Entrada type="date" value={f.proximo} onChange={e => poner("proximo", e.target.value)} /></Campo>
      </div>
      <Campo etiqueta="Cada cuánto"><Chips opciones={CADA_OPC} valor={f.cada} onCambio={v => poner("cada", v)} /></Campo>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <Campo etiqueta="Cuenta"><Selector value={f.cuenta} onChange={e => poner("cuenta", e.target.value)}>{est.cuentas.filter(c => !c.borrado).map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</Selector></Campo>
        <Campo etiqueta="Categoría"><Selector value={f.categoria} onChange={e => poner("categoria", e.target.value)}>{est.categorias.map(c => <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>)}</Selector></Campo>
      </div>
      {f.tipo === "gasto" && <>
        <Campo etiqueta="Estado"><Chips opciones={[{ id: "activa", nombre: "Activa" }, { id: "quitar", nombre: "Quiero quitarla" }, { id: "cancelada", nombre: "Cancelada" }]} valor={f.estado} onCambio={v => poner("estado", v)} /></Campo>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Campo etiqueta="Prueba gratis hasta" ayuda="Te aviso antes de que empiece a cobrar."><Entrada type="date" value={f.prueba || ""} onChange={e => poner("prueba", e.target.value)} /></Campo>
          <Campo etiqueta="Enlace para darse de baja"><Entrada placeholder="https://…" value={f.url || ""} onChange={e => poner("url", e.target.value)} /></Campo>
        </div>
        {f.url && /^https?:\/\//.test(f.url) && <a href={f.url} target="_blank" rel="noreferrer" style={{ color: VERDE, fontSize: 13, fontWeight: 700 }}>Abrir la página para darte de baja ↗</a>}
      </>}
      <Campo etiqueta="Nota"><Entrada value={f.nota || ""} onChange={e => poner("nota", e.target.value)} /></Campo>

      <Pie>
        {!nuevo && <Boton tipo="rojo" onClick={() => onBorrar(sub)}>Borrar</Boton>}
        <span style={{ flex: 1 }} />
        <Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton tipo="verde" disabled={!f.nombre.trim() || !(importe > 0)} onClick={guardar}>Guardar</Boton>
      </Pie>
    </Ventana>);
}

// ================================================================== INFORMES
export function Informes({ est, oculto }) {
  const [mes, setMes] = useState(hoy().slice(0, 7));
  const meses = M.mesesAtras(12), movil = useMovil();
  const datos = meses.slice(movil ? -6 : 0).map(m => ({ mes: m, etiqueta: M.nombreMes(m), ...M.resumenMes(est, m) }));
  const r = M.resumenMes(est, mes);
  const ant = (() => { const d = M.aFecha(mes + "-01"); d.setMonth(d.getMonth() - 1); return M.resumenMes(est, M.fechaISO(d).slice(0, 7)); })();
  const cats = Object.entries(r.porCat).sort((a, b) => b[1] - a[1]);
  const tasa = r.entra > 0 ? Math.round((r.entra - r.sale) / r.entra * 100) : null;
  const año = hoy().slice(0, 4), ra = meses.filter(m => m.startsWith(año)).reduce((a, m) => { const x = M.resumenMes(est, m); return { entra: a.entra + x.entra, sale: a.sale + x.sale }; }, { entra: 0, sale: 0 });
  const ingresosPorCat = {}; for (const m of est.movs) if (!m.borrado && m.fecha.startsWith(mes) && m.importe > 0 && !M.esTraspaso(est, m)) ingresosPorCat[m.categoria] = (ingresosPorCat[m.categoria] || 0) + m.importe;
  const exportar = () => {
    const filas = [["Fecha", "Concepto", "Importe", "Categoría", "Cuenta", "Nota"], ...est.movs.filter(m => !m.borrado).map(m => [m.fecha, m.concepto, String(m.importe).replace(".", ","), M.catDe(est, m.categoria).nombre, (est.cuentas.find(c => c.id === m.cuenta) || {}).nombre || "", m.nota || ""])];
    const csv = "﻿" + filas.map(f => f.map(x => '"' + String(x).replace(/"/g, '""') + '"').join(";")).join("\r\n");
    guardarArchivo(new File([csv], "RandomCash movimientos " + hoy() + ".csv", { type: "text/csv" })).catch(() => {});
  };
  return (
    <div className="rc-rejilla">
      <div style={{ gridColumn: "1 / -1", minWidth: 0, order: movil ? 9 : 0 }}><PreguntarClaude est={est} /></div>
      <Tarjeta titulo="Mes a mes" style={{ gridColumn: "1 / -1" }} accion={<Boton peque onClick={exportar}>Exportar a Excel</Boton>}>
        <BarrasMeses datos={datos} oculto={oculto} elegido={mes} onElegir={setMes} />
        <div style={{ display: "flex", gap: 14, fontSize: 12, color: "var(--text-3)" }}><span><b style={{ color: VERDE }}>■</b> entró</span><span><b style={{ color: ROJO }}>■</b> salió</span><span>Toca un mes para verlo</span></div>
      </Tarjeta>
      <Tarjeta titulo={may(M.nombreMes(mes, true))}>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
          <Cifra etiqueta="Entró" valor={conSigno(r.entra, oculto)} color={VERDE} peque nota={ant.entra && Math.abs(r.entra - ant.entra) >= 0.01 ? (r.entra >= ant.entra ? "▲ " : "▼ ") + euros(Math.abs(r.entra - ant.entra), oculto) + " vs mes anterior" : ant.entra ? "igual que el mes anterior" : null} />
          <Cifra etiqueta="Salió" valor={conSigno(-r.sale, oculto)} color={ROJO} peque nota={ant.sale && Math.abs(r.sale - ant.sale) >= 0.01 ? (r.sale >= ant.sale ? "▲ " : "▼ ") + euros(Math.abs(r.sale - ant.sale), oculto) + " vs mes anterior" : ant.sale ? "igual que el mes anterior" : null} />
          <Cifra etiqueta="Balance" valor={conSigno(r.neto, oculto)} color={colorImporte(r.neto)} peque nota={tasa == null ? null : tasa >= 0 ? "Ahorras el " + tasa + " % de lo que entra" : "Salió un " + (-tasa) + " % más de lo que entró"} />
        </div>
      </Tarjeta>
      <Tarjeta titulo="En qué se fue">
        {cats.length ? <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
          <Dona partes={cats.map(([c, v]) => ({ valor: v, color: M.catDe(est, c).color }))} oculto={oculto} />
          <div style={{ flex: 1, minWidth: 170, display: "flex", flexDirection: "column", gap: 7 }}>
            {cats.map(([c, v]) => { const k = M.catDe(est, c), a = ant.porCat[c] || 0, dif = v - a; return <div key={c} style={{ fontSize: 13.5 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}><span style={{ width: 9, height: 9, borderRadius: 3, background: k.color }} /><span style={{ flex: 1 }}>{k.emoji} {k.nombre}</span><b>{euros(v, oculto)}</b></div>
              {a > 0 && Math.abs(dif) >= 1 && <div style={{ fontSize: 11.5, color: dif > 0 ? ROJO : VERDE, paddingLeft: 17 }}>{dif > 0 ? "▲ +" : "▼ −"}{oculto ? "••" : euros(Math.abs(dif))} que el mes anterior</div>}
            </div>; })}
          </div></div> : <span style={{ fontSize: 13, color: "var(--text-3)" }}>Sin gastos este mes.</span>}
      </Tarjeta>
      <Tarjeta titulo="De dónde vino">
        {Object.keys(ingresosPorCat).length ? Object.entries(ingresosPorCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => { const k = M.catDe(est, c); return <div key={c} style={{ display: "flex", gap: 8, fontSize: 14 }}><span style={{ flex: 1 }}>{k.emoji} {k.nombre}</span><b style={{ color: VERDE }}>+{euros(v, oculto)}</b></div>; })
          : <span style={{ fontSize: 13, color: "var(--text-3)" }}>Sin ingresos este mes.</span>}
      </Tarjeta>
      <Tarjeta titulo={"Año " + año}>
        <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
          <Cifra etiqueta="Entró" valor={conSigno(ra.entra, oculto)} color={VERDE} peque />
          <Cifra etiqueta="Salió" valor={conSigno(-ra.sale, oculto)} color={ROJO} peque />
          <Cifra etiqueta="Balance" valor={conSigno(ra.entra - ra.sale, oculto)} color={colorImporte(ra.entra - ra.sale)} peque />
        </div>
      </Tarjeta>
    </div>);
}

// ================================================================== CUENTAS (e importar)
export function Cuentas({ est, oculto, cambiar, toast, inicial, banco }) {
  const [editando, setEditando] = useState(inicial && inicial.nueva ? {} : null);
  const [importando, setImportando] = useState(null);
  const vivas = est.cuentas.filter(c => !c.borrado), movil = useMovil();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <Tarjeta titulo="Tus cuentas" accion={<Boton peque tipo="verde" onClick={() => setEditando({})}>+ Cuenta</Boton>}>
        {vivas.map(c => (
          <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "6px 0" }}>
            <span style={{ width: 38, height: 38, borderRadius: 11, background: (c.color || VERDE) + "22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18 }}>{{ banco: "🏦", efectivo: "💶", ahorro: "🐷", otro: "💳" }[c.tipo] || "🏦"}</span>
            <span style={{ flex: "1 1 120px", minWidth: 0 }}><b style={{ fontSize: 15 }}>{c.nombre}</b>
              <span style={{ display: "block", fontSize: 12, color: "var(--text-3)" }}>{est.movs.filter(m => m.cuenta === c.id && !m.borrado).length} movimientos{c.fuera ? " · no cuenta en el total" : ""}</span></span>
            <b style={{ fontSize: 17, color: colorImporte(M.saldoCuenta(est, c.id)) }}>{euros(M.saldoCuenta(est, c.id), oculto)}</b>
            <span style={{ display: "flex", gap: 6, width: "100%" }}>
              <Boton peque onClick={() => setImportando(c)}>📥 Importar Excel</Boton>
              <Boton peque tipo="nada" onClick={() => setEditando(c)}>Editar</Boton>
            </span>
          </div>))}
        {!vivas.length && <Vacio emoji="🏦" texto="Crea tu cuenta del BBVA (y si quieres una de efectivo) con el dinero que tienes hoy." />}
      </Tarjeta>
      {banco && <BancoTarjeta {...banco} />}
      <Tarjeta>
        <details open={!movil}><summary style={{ fontSize: 14, fontWeight: 700, color: "var(--text-2)", cursor: "pointer", lineHeight: movil ? "42px" : "28px" }}>Cómo bajar el Excel del BBVA</summary>
        <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.7 }}>
          <li>Entra en <b>bbva.es</b> desde el ordenador (en la app del móvil no siempre deja).</li>
          <li>Abre tu cuenta → <b>Movimientos</b> y elige las fechas (cuantas más, mejor detecto las suscripciones).</li>
          <li>Pulsa <b>Descargar</b> o el icono de Excel y guarda el archivo.</li>
          <li>Aquí: <b>📥 Importar Excel</b> en tu cuenta. Los que ya estén no se repiten.</li>
        </ol>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>Con el BBVA automático (arriba) no hace falta: sirve para traer meses antiguos.</span></details>
      </Tarjeta>
      {editando && <EditarCuenta est={est} cuenta={editando} onCerrar={() => setEditando(null)} cambiar={cambiar} />}
      {importando && <Importar est={est} cuenta={importando} onCerrar={() => setImportando(null)} cambiar={cambiar} toast={toast} />}
    </div>);
}

function EditarCuenta({ est, cuenta, onCerrar, cambiar }) {
  const nueva = !cuenta.id, saldoDe = (id) => String(M.saldoCuenta(est, id)).replace(".", ",");
  const [f, setF] = useState(() => ({ nombre: nueva && !est.cuentas.length ? "BBVA" : "", tipo: "banco", color: VERDE, fuera: false, ...cuenta,
    saldoTxt: nueva ? "" : saldoDe(cuenta.id) }));
  const poner = (k, v) => setF(x => ({ ...x, [k]: v }));
  const guardar = () => {
    const saldo = M.cent(M.aEuros(f.saldoTxt)), { saldoTxt, saldoInicial, saldoCambio, ...r } = f;
    // el dinero solo se toca si él lo cambió: antes, cambiar el nombre mientras entraba una lectura del banco dejaba el saldo viejo
    const tocado = nueva || saldoTxt !== saldoDe(cuenta.id);
    cambiar(e => {
      const c = e.cuentas.find(x => x.id === cuenta.id) || {}, suma = nueva ? 0 : M.saldoCuenta(e, cuenta.id) - (Number(c.saldoInicial) || 0);
      return M.poner(e, "cuentas", { ...c, ...r, nombre: f.nombre.trim(), ...(tocado ? { saldoInicial: M.cent(saldo - suma), saldoCambio: Date.now() } : {}) });
    }, nueva ? "🏦 Cuenta creada" : "Cuenta guardada");
    onCerrar();
  };
  const borrar = () => {
    if (est.movs.some(m => m.cuenta === cuenta.id && !m.borrado) && !window.confirm("Esta cuenta tiene movimientos. ¿Borrarla con todos sus movimientos?")) return;
    cambiar(e => { let x = M.borrar(e, "cuentas", cuenta.id); for (const m of e.movs.filter(m => m.cuenta === cuenta.id)) x = M.borrar(x, "movs", m.id); return x; }, "Cuenta borrada"); onCerrar();
  };
  return (
    <Ventana titulo={nueva ? "Nueva cuenta" : "Cuenta"} onCerrar={onCerrar}>
      <Campo etiqueta="Nombre"><Entrada autoFocus value={f.nombre} placeholder="BBVA, Efectivo, Ahorro…" onChange={e => poner("nombre", e.target.value)} /></Campo>
      <Campo etiqueta="Tipo"><Chips opciones={[{ id: "banco", nombre: "Banco", emoji: "🏦" }, { id: "efectivo", nombre: "Efectivo", emoji: "💶" }, { id: "ahorro", nombre: "Ahorro", emoji: "🐷" }, { id: "otro", nombre: "Otra", emoji: "💳" }]} valor={f.tipo} onCambio={v => poner("tipo", v)} /></Campo>
      <Campo etiqueta="Dinero que tiene HOY (€)" ayuda={nueva ? "Con esto empieza la gráfica de tu dinero." : "Si no cuadra con el banco, pon aquí lo que dice el banco y lo ajusto."}>
        <Entrada inputMode="decimal" value={f.saldoTxt} placeholder="0,00" onChange={e => poner("saldoTxt", e.target.value.replace(/[^\d.,-]/g, ""))} style={{ fontSize: 20, fontWeight: 800 }} /></Campo>
      <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13.5 }}><input type="checkbox" checked={!!f.fuera} onChange={e => poner("fuera", e.target.checked)} /> No contarla en «Tu dinero»</label>
      <Pie>
        {!nueva && <Boton tipo="rojo" onClick={borrar}>Borrar</Boton>}<span style={{ flex: 1 }} />
        <Boton onClick={onCerrar}>Cancelar</Boton><Boton tipo="verde" disabled={!f.nombre.trim()} onClick={guardar}>Guardar</Boton>
      </Pie>
    </Ventana>);
}

function Importar({ est, cuenta, onCerrar, cambiar, toast }) {
  const [filas, setFilas] = useState(null), [info, setInfo] = useState(null), [error, setError] = useState(""), [nombre, setNombre] = useState("");
  const inp = useRef(null);
  const elegir = async (file) => {
    if (!file) return; setError(""); setNombre(file.name);
    try { const f = await leerArchivo(file); if (!f.length) throw new Error("El archivo está vacío"); setFilas(f); setInfo(entender(f)); }
    catch (e) { setError(e.message || String(e)); setFilas(null); }
  };
  const movs = useMemo(() => filas && info ? aMovimientos(est, filas, info, cuenta.id) : [], [est, filas, info, cuenta.id]);
  const { nuevos } = useMemo(() => repasar(est, movs, cuenta.id), [est, movs, cuenta.id]);
  const sonNuevos = new Set(nuevos.map(m => m.id));
  const confirmar = () => {
    let r = null;
    cambiar(e => { r = meter(e, movs, cuenta.id); return r.est; }, null);
    setTimeout(() => toast("📥 " + (r ? r.nuevos : nuevos.length) + " movimientos nuevos" + (r && r.repetidos ? " (" + r.repetidos + " ya estaban)" : "") + (r && r.ajustado ? " · saldo ajustado al del banco" : "")), 50);
    onCerrar();
  };
  return (
    <Ventana titulo={"Importar en " + cuenta.nombre} onCerrar={onCerrar} ancho={760}>
      <input ref={inp} type="file" accept=".xlsx,.csv,.txt" style={{ display: "none" }} onChange={e => elegir(e.target.files[0])} />
      <div onClick={() => inp.current.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); elegir(e.dataTransfer.files[0]); }}
        style={{ border: "2px dashed var(--border-2)", borderRadius: 14, padding: 22, textAlign: "center", cursor: "pointer", color: "var(--text-2)", fontSize: 14 }}>
        {nombre ? <>📄 <b>{nombre}</b> · toca para elegir otro</> : <>📥 Toca para elegir el Excel (.xlsx) o CSV del BBVA<br /><span style={{ fontSize: 12, color: "var(--text-3)" }}>o arrástralo aquí</span></>}
      </div>
      {error && <div style={{ color: ROJO, fontSize: 13.5 }}>{error}</div>}
      {info && <>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 8 }}>
          {CAMPOS.map(c => <Campo key={c.id} etiqueta={c.nombre}><Selector value={info.columnas[c.id] ?? ""} onChange={e => setInfo(x => ({ ...x, columnas: { ...x.columnas, [c.id]: e.target.value === "" ? null : Number(e.target.value) } }))}>
            <option value="">—</option>{info.titulos.map((t, i) => <option key={i} value={i}>{t || "Columna " + (i + 1)}</option>)}</Selector></Campo>)}
        </div>
        <div style={{ fontSize: 13.5 }}><b style={{ color: VERDE }}>{nuevos.length} nuevo{nuevos.length === 1 ? "" : "s"}</b>{movs.length - nuevos.length ? " · " + (movs.length - nuevos.length) + " ya estaban" : ""} · de {movs.length} encontrados</div>
        <div style={{ maxHeight: 260, overflow: "auto", border: "1px solid var(--border)", borderRadius: 10, padding: "4px 10px" }}>
          {movs.slice(0, 40).map(m => <div key={m.huella} style={{ display: "flex", gap: 10, fontSize: 13, padding: "4px 0", opacity: sonNuevos.has(m.id) ? 1 : .4 }}>
            <span style={{ width: 70, color: "var(--text-3)" }}>{fechaCorta(m.fecha)}</span>
            <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{M.catDe(est, m.categoria).emoji} {m.concepto}</span>
            <b style={{ color: colorImporte(m.importe) }}>{conSigno(m.importe)}</b></div>)}
          {!movs.length && <div style={{ fontSize: 13, color: "var(--text-3)", padding: 8 }}>No encuentro movimientos: revisa qué columna es la fecha y cuál el importe.</div>}
        </div>
      </>}
      <Pie><span style={{ flex: 1 }} />
        <Boton onClick={onCerrar}>Cancelar</Boton>
        <Boton tipo="verde" disabled={!movs.length} onClick={confirmar}>Importar {nuevos.length || ""}</Boton>
      </Pie>
    </Ventana>);
}

// ================================================================== (fase 2) EL BBVA AUTOMÁTICO
const haceTxt = (iso) => { if (!iso) return "nunca"; const m = Math.round((Date.now() - Date.parse(iso)) / 60000); return m < 1 ? "ahora mismo" : m < 60 ? "hace " + m + " min" : m < 1440 ? "hace " + Math.round(m / 60) + " h" : "hace " + Math.round(m / 1440) + " días"; };
export function BancoTarjeta({ estado, error, ocupado, conectar, leer, desconectar, esperando, urlBanco }) {
  const e = estado;
  const quedan = e && e.validaHasta ? Math.ceil((Date.parse(e.validaHasta) - Date.now()) / 86400000) : null;
  const pedirDesconectar = () => { if (window.confirm("¿Desconectar el BBVA? Lo ya leído se queda; dejarán de entrar movimientos nuevos.")) desconectar(); };
  return (
    <Tarjeta titulo="🏦 BBVA automático" style={{ border: "1px solid rgba(34,197,94,.35)" }}>
      {!e && !error && <span style={{ fontSize: 13, color: "var(--text-3)" }}>Comprobando…</span>}
      {!e && error && <span style={{ fontSize: 13, color: ROJO }}>No pude preguntar al servidor: {error}</span>}
      {e && !e.configurado && <>
        <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.6 }}>Para que el servidor lea tu BBVA solo (4 veces al día, aunque los PCs estén apagados) falta <b>un paso tuyo, una sola vez</b>: darte de alta gratis en Enable Banking y poner su clave en el servidor. La guía paso a paso está en el manual de RandomCash.</span>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>Es de solo lectura (PSD2): ni Enable Banking ni RandomCash pueden mover dinero.</span>
      </>}
      {e && e.configurado && !e.conectado && <>
        <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.6 }}>{e.caducada ? "El permiso del BBVA caducó (dura unos 180 días). Vuelve a conectarlo: es un momento." : "Conecta tu BBVA en solo lectura. Se abrirá la página del BBVA: entra y confírmalo con la app del BBVA. Luego vuelve aquí."}</span>
        {urlBanco
          ? <a href={urlBanco} target="_blank" rel="noopener noreferrer" style={{ display: "block", textAlign: "center", background: VERDE, color: "#04150a", fontWeight: 800, fontSize: 15, padding: "12px 14px", borderRadius: 11, textDecoration: "none" }}>Abrir el BBVA →</a>
          : <Boton tipo="verde" disabled={ocupado || esperando} onClick={conectar}>{esperando ? "Esperando al BBVA…" : ocupado ? "Preparando…" : "Conectar con el BBVA"}</Boton>}
        {esperando && <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.55 }}>{urlBanco ? "Toca «Abrir el BBVA», entra y confírmalo con la app del BBVA. Cuando te diga que está hecho, cierra esa página y vuelve aquí: se actualiza solo." : "Cuando el BBVA te diga que está hecho, esto se actualiza solo."}</span>}
      </>}
      {e && e.conectado && <>
        {(e.cuentas || []).map(c => <div key={c.uid} style={{ display: "flex", gap: 8, fontSize: 14 }}><span>✅</span><span style={{ flex: 1 }}>{c.nombre} {c.iban}</span></div>)}
        <div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.6 }}>
          Última lectura: <b style={{ color: "var(--text-2)" }}>{haceTxt(e.ultima)}</b> · se lee sola 4 veces al día y cada vez que abres RandomCash.<br />
          {quedan != null && <>Permiso del banco: <b style={{ color: quedan <= 14 ? "#F59E0B" : "var(--text-2)" }}>{quedan > 0 ? "quedan " + quedan + " días" : "caducado"}</b>{quedan <= 14 && quedan > 0 ? " · renuévalo pronto (Desconectar y Conectar)" : ""}</>}
        </div>
        {e.error && <span style={{ fontSize: 12.5, color: "#F59E0B" }}>Último aviso del banco: {e.error}</span>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Boton peque disabled={ocupado} onClick={leer}>{ocupado ? "Leyendo…" : "🔄 Leer ahora"}</Boton>
          <Boton peque tipo="nada" disabled={ocupado} onClick={pedirDesconectar}>Desconectar</Boton>
        </div>
      </>}
    </Tarjeta>);
}
