/* RandomCash (1-12): el BALANCE (lo que entra y lo que sale, este mes y en un mes normal) y el estado de cada suscripción o
 * ingreso («pagada», «toca», «no la veo») con el enlace a mano de un movimiento a su cobro. Lógica en modelo.js
 * (pagoDe, estadoPago, balance, mesAMes). Manual: app/manuales/randomcash.md */
import React from "react";
import * as M from "./modelo";
import { Boton, Cifra, Tarjeta, Vacio, VERDE, ROJO } from "./ui";
const { useMemo, useState } = React;
const { euros, hoy } = M;
const AMBAR = "#F59E0B";
const CADA = { semana: "cada semana", mes: "al mes", trimestre: "cada 3 meses", año: "al año" };
const corta = (f) => M.aFecha(f).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
const enDias = (f) => { const d = M.diasEntre(hoy(), f); return d === 0 ? "hoy" : d === 1 ? "mañana" : d < 0 ? "hace " + -d + " días" : "en " + d + " días"; };
const may = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/** El texto del estado de una suscripción o ingreso. */
export function textoEstado(st, s) {
  const ing = s.tipo === "ingreso";
  if (st.estado === "pagada") return { ic: "✅", color: VERDE, txt: (ing ? "Cobrado el " : "Pagada el ") + corta(st.pago.fecha) + " · la próxima " + corta(st.proxima) };
  if (st.estado === "toca") {
    const d = M.diasEntre(hoy(), st.fecha);
    return { ic: "⏳", color: AMBAR, txt: d > 0 ? (ing ? "Llega " : "Te cobran ") + enDias(st.fecha) + " (" + corta(st.fecha) + ")" + (st.anterior ? " · la anterior, hecha" : "")
      : d === 0 ? (ing ? "Llega hoy" : "Te la cobran hoy") : "Tocaba el " + corta(st.fecha) + ": aún no la veo" };
  }
  if (st.estado === "sinver") return { ic: "⚠️", color: ROJO, txt: "No veo el " + (ing ? "cobro" : "pago") + " del " + corta(st.fecha) + " · ábrela para enlazarlo" };
  return { ic: "📅", color: "var(--text-3)", txt: (ing ? "Llega " : "Te cobran ") + enDias(st.fecha) + " (" + corta(st.fecha) + ")" };
}
export function LineaEstado({ est, s }) {
  const t = textoEstado(M.estadoPago(est, s), s);
  return <span style={{ display: "block", fontSize: 12, color: t.color, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.ic} {t.txt}</span>;
}

/** Dentro de una suscripción o ingreso: cómo va este periodo, con qué movimiento se pagó y enlazar otro a mano. */
export function PagoPanel({ est, s, cambiar, oculto }) {
  const st = M.estadoPago(est, s);
  const [elegir, setElegir] = useState(false);
  const fecha = st.fecha, ing = s.tipo === "ingreso";
  const t = textoEstado(st, s);
  // la lista para enlazar sale sola si ya tocaba (o no se ve); si aún no toca, tras un botón
  const yaTocaba = st.estado === "sinver" || (st.estado === "toca" && M.diasEntre(hoy(), fecha) <= 0);
  const cands = (elegir || yaTocaba) ? M.candidatosPago(est, s, fecha) : [];
  const ultimos = M.vencimientos(s, M.enDias(-200), hoy()).slice(-6).reverse().map(f => ({ f, p: M.pagoDe(est, s, f) }));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 12, background: "var(--card-2)" }}>
      <b style={{ fontSize: 13.5, color: t.color }}>{t.ic} {t.txt}</b>
      {st.estado === "pagada" && st.pago && <span style={{ fontSize: 12.5, color: "var(--text-2)" }}>
        {st.pago.aMano ? "Marcada a mano como hecha." : <>Con: <b>{st.pago.concepto}</b> · {corta(st.pago.fecha)} · {euros(Math.abs(st.pago.importe), oculto)}</>}
        {(st.pago.aMano || st.pago.sub === s.id) && <button type="button" onClick={() => cambiar(e => M.desenlazarPago(e, s, fecha), "Quitado")} style={{ marginLeft: 8, color: ROJO, fontSize: 12, fontWeight: 700, padding: 0 }}>Quitar</button>}
        {!elegir && <button type="button" onClick={() => setElegir(true)} style={{ marginLeft: 8, color: "var(--text-3)", fontSize: 12, fontWeight: 700, padding: 0 }}>No es este</button>}
      </span>}
      {cands.length > 0 && <>
        <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{st.estado === "pagada" ? "Elige el bueno:" : "¿Ya está hecho? Toca el movimiento con el que " + (ing ? "te pagaron" : "la pagaste") + " (lo recordaré para las siguientes):"}</span>
        <div style={{ display: "flex", flexDirection: "column", gap: 2, maxHeight: 220, overflowY: "auto" }}>
          {cands.map(m => <button key={m.id} type="button" onClick={() => { cambiar(e => M.enlazarPago(e, s, fecha, m), ing ? "✅ Cobro enlazado" : "✅ Pago enlazado"); setElegir(false); }}
            style={{ display: "flex", gap: 8, alignItems: "center", textAlign: "left", padding: "7px 8px", borderRadius: 9, background: "var(--card)", color: "var(--text)", fontSize: 13 }}>
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.concepto}</span>
            <span style={{ color: "var(--text-3)", fontSize: 12, whiteSpace: "nowrap" }}>{corta(m.fecha)}</span>
            <b style={{ color: m.importe < 0 ? ROJO : VERDE, whiteSpace: "nowrap" }}>{euros(Math.abs(m.importe), oculto)}</b>
          </button>)}
        </div>
      </>}
      {st.estado !== "pagada" && !yaTocaba && !elegir && <Boton peque tipo="nada" style={{ alignSelf: "flex-start" }} onClick={() => setElegir(true)}>¿Ya está hecho? Enlazar un movimiento</Boton>}
      {st.estado !== "pagada" && (yaTocaba || elegir) && <Boton peque tipo="nada" style={{ alignSelf: "flex-start" }} onClick={() => cambiar(e => M.marcarPagada(e, s, fecha), "Marcada como hecha")}>
        {ing ? "Me lo dieron sin pasar por el banco: marcar cobrado" : "La pagué sin pasar por el banco: marcar pagada"}</Boton>}
      {ultimos.length > 0 && <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
        {ultimos.map(({ f, p }) => <span key={f} title={p ? (p.concepto || "") : "Sin ver"} style={{ fontSize: 11.5, padding: "2px 7px", borderRadius: 99, background: p ? "rgba(34,197,94,.12)" : "rgba(248,113,113,.10)", color: p ? VERDE : "var(--text-3)" }}>
          {p ? "✓" : "·"} {M.aFecha(f).toLocaleDateString("es-ES", { month: "short" })}{p && s.variable ? " " + euros(Math.abs(p.importe), oculto) : ""}</span>)}
      </div>}
    </div>);
}

// ================================================================== BALANCE
export function Balance({ est, oculto, abrirSub, abrirMov }) {
  const b = useMemo(() => M.balance(est), [est]);
  const meses = useMemo(() => M.mesAMes(est, 6), [est]);
  const ingresos = M.subsActivas(est).filter(s => s.tipo === "ingreso").sort((a, c) => M.alMes(c) - M.alMes(a));
  const n = b.normal, mesTxt = may(M.nombreMes(b.mes, true));
  const mx = Math.max(1, ...meses.flatMap(m => [m.entra, m.sale]));
  const fila = (etq, v, color, peso, nota) => (
    <div style={{ display: "flex", alignItems: "baseline", gap: 8, padding: "5px 0", borderTop: peso ? "1px solid var(--border)" : "none" }}>
      <span style={{ flex: 1, fontSize: peso ? 14.5 : 13.5, fontWeight: peso ? 800 : 500, color: peso ? "var(--text)" : "var(--text-2)" }}>{etq}{nota && <span style={{ display: "block", fontSize: 11.5, color: "var(--text-3)", fontWeight: 500 }}>{nota}</span>}</span>
      <b style={{ fontSize: peso ? 16 : 14, color, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{v}</b>
    </div>);
  const signo = (v) => (v >= 0 ? "+" : "−") + euros(Math.abs(v), oculto);
  return (
    <div className="rc-rejilla">
      <Tarjeta titulo={"🗓️ " + mesTxt} style={{ gridColumn: "1 / -1" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 12 }}>
          <Cifra etiqueta="Ha entrado" valor={"+" + euros(b.entro, oculto)} color={VERDE} peque nota={b.faltaEntraTotal > 0 ? "y faltan " + euros(b.faltaEntraTotal, oculto) + " por llegar" : "no falta nada fijo por llegar"} />
          <Cifra etiqueta="Ha salido" valor={"−" + euros(b.salio, oculto)} color={ROJO} peque nota={b.faltaSaleTotal > 0 ? "y faltan " + euros(b.faltaSaleTotal, oculto) + " de cobros fijos" : "no falta ningún cobro fijo"} />
        </div>
        <div style={{ padding: "10px 12px", borderRadius: 12, background: b.acabaMes >= 0 ? "rgba(34,197,94,.10)" : "rgba(248,113,113,.10)" }}>
          <span style={{ fontSize: 12.5, color: "var(--text-2)" }}>Si no hay más gastos, acabas {M.nombreMes(b.mes)} con</span>
          <div style={{ fontSize: 26, fontWeight: 800, color: b.acabaMes >= 0 ? VERDE : ROJO }}>{signo(b.acabaMes)}</div>
          <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>lo que entra en el mes menos lo que sale (no es tu saldo: eso está en Inicio)</span>
        </div>
        {(b.faltaEntra.length > 0 || b.faltaSale.length > 0) && <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {[...b.faltaEntra, ...b.faltaSale].sort((x, y) => x.fecha.localeCompare(y.fecha)).map((x, i) =>
            <button key={i} type="button" onClick={() => abrirSub(x.s)} style={{ display: "flex", gap: 8, fontSize: 13, color: "var(--text-2)", textAlign: "left", padding: "2px 0" }}>
              <span style={{ width: 52, color: "var(--text-3)" }}>{corta(x.fecha)}</span><span style={{ flex: 1 }}>{x.s.nombre}{x.s.variable ? " (aprox.)" : ""}</span>
              <b style={{ color: x.s.tipo === "ingreso" ? VERDE : ROJO }}>{x.s.tipo === "ingreso" ? "+" : "−"}{euros(x.importe, oculto)}</b></button>)}
        </div>}
      </Tarjeta>

      <Tarjeta titulo="⚖️ Tu mes normal">
        <span style={{ fontSize: 12.5, color: "var(--text-3)", marginTop: -6 }}>Lo fijo, al mes; lo demás, la media de {n.meses ? "tus últimos " + n.meses + " meses" : "tus meses (aún no hay)"}.</span>
        {fila("Ingresos fijos", "+" + euros(n.fijosIn, oculto), VERDE)}
        {fila("Ingresos variables", "+" + euros(n.varIn, oculto), VERDE, false, "lo que calculas (comisiones…), repartido por meses")}
        {fila("Otros ingresos", "+" + euros(n.otrosIn, oculto), VERDE, false, "Bizums y lo que no es de una fuente (media)")}
        {fila("Entra al mes", "+" + euros(n.entra, oculto), VERDE, true)}
        {fila("Suscripciones y recibos", "−" + euros(n.fijosOut, oculto), ROJO)}
        {fila("Gastos del día a día", "−" + euros(n.diaADia, oculto), ROJO, false, "media de lo que gastas fuera de lo fijo")}
        {fila("Sale al mes", "−" + euros(n.sale, oculto), ROJO, true)}
        <div style={{ padding: "10px 12px", borderRadius: 12, background: n.sobra >= 0 ? "rgba(34,197,94,.10)" : "rgba(248,113,113,.10)", marginTop: 4 }}>
          <span style={{ fontSize: 12.5, color: "var(--text-2)" }}>{n.sobra >= 0 ? "Te sobra al mes" : "Te falta al mes"}</span>
          <div style={{ fontSize: 26, fontWeight: 800, color: n.sobra >= 0 ? VERDE : ROJO }}>{euros(Math.abs(n.sobra), oculto)}</div>
          <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{euros(Math.abs(n.sobra) * 12, oculto)} al año a este ritmo</span>
        </div>
      </Tarjeta>

      <Tarjeta titulo="💶 Tus ingresos" accion={<Boton peque tipo="verde" onClick={() => abrirSub({ tipo: "ingreso", categoria: "ingresos" })}>+ Ingreso</Boton>}>
        {!ingresos.length && <Vacio emoji="💶" texto="Apunta lo que te entra: lo fijo (Carental, Telepizza…) y lo variable (comisiones cada 3 meses) con lo que calcules. Cuando llegue al banco lo enlazo solo." />}
        {ingresos.map(s => (
          <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" onClick={() => abrirSub(s)} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, textAlign: "left", padding: "6px 0", color: "var(--text)" }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "flex", gap: 6, alignItems: "center" }}><b style={{ fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.nombre}</b>
                  <span style={{ fontSize: 10.5, fontWeight: 800, borderRadius: 6, padding: "1px 6px", color: s.variable ? AMBAR : VERDE, background: s.variable ? "rgba(245,158,11,.12)" : "rgba(34,197,94,.12)" }}>{s.variable ? "VARIABLE" : "FIJO"}</span></span>
                <LineaEstado est={est} s={s} />
              </span>
              <span style={{ textAlign: "right" }}><b style={{ color: VERDE, whiteSpace: "nowrap" }}>{s.variable ? "≈" : "+"}{euros(s.importe, oculto)}</b>
                <span style={{ display: "block", fontSize: 11, color: "var(--text-3)" }}>{s.cada === "mes" ? CADA.mes : CADA[s.cada] + " · " + euros(M.alMes(s), oculto) + "/mes"}</span></span>
            </button>
            {s.variable && <Boton peque tipo="nada" title="Apuntar lo que te han pagado" onClick={() => abrirMov({ importe: Number(s.importe) || 0, concepto: s.nombre, categoria: "ingresos", sub: s.id, subFecha: M.estadoPago(est, s).fecha })}>Apuntar</Boton>}
          </div>))}
      </Tarjeta>

      <Tarjeta titulo="📆 Mes a mes" style={{ gridColumn: "1 / -1" }}>
        {meses.map(m => (
          <div key={m.mes} style={{ display: "grid", gridTemplateColumns: "48px 1fr auto", gap: 10, alignItems: "center" }}>
            <span style={{ fontSize: 12.5, color: "var(--text-2)", fontWeight: 700 }}>{may(M.nombreMes(m.mes))}</span>
            <span style={{ display: "flex", flexDirection: "column", gap: 3 }}>
              <span style={{ height: 7, borderRadius: 4, background: VERDE, width: Math.max(2, m.entra / mx * 100) + "%" }} title={"Entró " + euros(m.entra, oculto)} />
              <span style={{ height: 7, borderRadius: 4, background: ROJO, width: Math.max(2, m.sale / mx * 100) + "%" }} title={"Salió " + euros(m.sale, oculto)} />
            </span>
            <b style={{ fontSize: 13.5, color: m.neto >= 0 ? VERDE : ROJO, textAlign: "right", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{signo(m.neto)}</b>
          </div>))}
        <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>Verde lo que entró, rojo lo que salió; a la derecha, lo que te quedó (sin contar lo que pasas entre tus cuentas).</span>
      </Tarjeta>
    </div>);
}
