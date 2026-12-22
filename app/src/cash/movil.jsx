/* RandomCash en el MÓVIL (1.2.0, 22-12). Él: «si es necesario, directamente que diseñes también todo para móvil… a veces lo que está
 * diseñado por ordenador no queda tan bien, aunque sea responsive». Pantallas PROPIAS, no las del PC encogidas: apuntar un gasto con una
 * mano en segundos (teclado de números propio, categorías que más usa y repetir uno de antes), el mes de un vistazo en Inicio, los
 * movimientos en lista y la ficha de cada uno. Mismos datos y mismas funciones que en el PC. Manual: app/manuales/randomcash.md */
import React from "react";
import * as M from "./modelo";
import { Boton, Campo, Cifra, colorImporte, conSigno, Entrada, GraficaSaldo, Pie, ROJO, ROJO_SUAVE, Tarjeta, Vacio, Ventana, VERDE, VERDE_SUAVE } from "./ui";
import { RarosTarjeta, ResumenTarjeta } from "./vistas3";
const { useState, useMemo } = React;
const { euros, hoy } = M;
const AMBAR = "#F59E0B";
const may = (t) => String(t || "").charAt(0).toUpperCase() + String(t || "").slice(1);
const corta = (f) => M.aFecha(f).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
const dia = (f) => { const d = M.diasEntre(f, hoy()); return d === 0 ? "Hoy" : d === 1 ? "Ayer" : may(M.aFecha(f).toLocaleDateString("es-ES", d > 0 && d < 7 ? { weekday: "long", day: "numeric" } : { weekday: "short", day: "numeric", month: "short" })); };
const cuando = (f) => { const d = M.diasEntre(hoy(), f); return d === 0 ? "hoy" : d === 1 ? "mañana" : "en " + d + " días"; };
const soloMes = (m) => M.nombreMes(m, true).replace(/ de \d+$/, "");
const sinNumero = (n) => String(n || "").replace(/ ·+ \d+$/, "");

// ------------------------------------------------------------------ iconos de línea (los de la barra y las acciones)
const TRAZOS = {
  inicio: "M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5",
  lista: "M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01",
  mas: "M12 5v14M5 12h14",
  repetir: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
  rejilla: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  balance: "M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z",
  diana: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  grafico: "M4 20V10M10 20V4M16 20v-7M21 20H3",
  banco: "M3 10l9-6 9 6zM5 10v8M10 10v8M14 10v8M19 10v8M3 21h18",
  ajustes: "M4 7h10M18 7h2M4 17h2M10 17h10M16 4.5v5M8 14.5v5",
  ojo: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  ojoNo: "M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.3 4M6.3 6.4A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.3-1M9.9 9.9a3 3 0 0 0 4.2 4.2",
  candado: "M6 11h12v10H6zM8.5 11V7a3.5 3.5 0 0 1 7 0v4",
  buscar: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5",
  borra: "M21 5H9l-6 7 6 7h12zM17 9.5l-5 5M12 9.5l5 5",
  flecha: "M9 5l7 7-7 7",
  papelera: "M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14",
  lapiz: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
};
export const Icono = ({ n, tam = 24, grosor = 1.9 }) => <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={grosor} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none", display: "block" }}><path d={TRAZOS[n]} /></svg>;

export const ESTILOS_MOVIL = `
@media (max-width: 820px){
  .rc-contenido{padding:14px 14px calc(92px + env(safe-area-inset-bottom,0px))}
  .rc-contenido button,.rc-ventana button,.rc-fuera button{min-height:42px}
  /* las pantallas que son las del PC (Balance, Metas, Informes…) llevan la letra algo mayor en el móvil */
  .rc-letra [style*="font-size: 11px"],.rc-letra [style*="font-size: 11.5px"]{font-size:13px!important}
  .rc-letra [style*="font-size: 12px"],.rc-letra [style*="font-size: 12.5px"]{font-size:13.5px!important}
  .rc-letra [style*="font-size: 13px"],.rc-letra [style*="font-size: 13.5px"],.rc-letra [style*="font-size: 14px"]{font-size:15px!important}
  .rc-letra [style*="font-size: 14.5px"]{font-size:15.5px!important}
  .rc-icono{width:44px;height:44px;display:flex;align-items:center;justify-content:center;border-radius:12px;color:var(--text-2)!important}
  .rc-abajo{padding:4px 6px calc(4px + env(safe-area-inset-bottom,0px));align-items:stretch}
  .rc-abajo button{font-size:11.5px;min-height:54px;justify-content:center;gap:3px}
  .rc-abajo .rc-apuntar{flex:0 0 72px}
  .rc-abajo .rc-apuntar span{width:58px;height:46px;border-radius:17px;background:${VERDE};color:#04150a;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(34,197,94,.35)}
}
.rc-tira{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;margin:0 -18px;padding:0 18px;flex:none}
.rc-tira::-webkit-scrollbar{display:none}
.rc-contenido .rc-tira{margin:0 -14px;padding:0 14px}
.rc-pastilla,.rc-app button.rc-pastilla{flex:none;display:inline-flex;align-items:center;gap:7px;min-height:42px;padding:0 14px;border-radius:99px;border:1px solid var(--border);background:var(--card);color:var(--text);font-size:15px;font-weight:600;white-space:nowrap;position:relative;box-sizing:border-box}
.rc-pastilla.on{border-color:${VERDE};background:${VERDE_SUAVE};color:${VERDE}}
.rc-pastilla select,.rc-pastilla input{position:absolute;inset:0;width:100%;height:100%;opacity:0;font-size:16px;-webkit-appearance:none;appearance:none}
.rc-pastilla:focus-within,.rc-app button:focus-visible{outline:2px solid ${VERDE};outline-offset:2px}
.rc-teclas{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}
.rc-app .rc-teclas button{min-height:52px;border-radius:14px;background:var(--card);font-size:24px;font-weight:600;display:flex;align-items:center;justify-content:center;touch-action:manipulation;user-select:none;-webkit-user-select:none}
.rc-app .rc-teclas button:active{background:var(--card-2)}
.rc-cats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}
.rc-app .rc-cats button{min-height:62px;min-width:0;border-radius:14px;border:1.5px solid transparent;background:var(--card);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:4px 2px;font-size:12px;letter-spacing:-.02em;font-weight:600;line-height:1.1;color:var(--text-2)}
.rc-cats button span:first-child{font-size:20px;line-height:1.15}
.rc-cats button span:last-child{width:100%;text-align:center;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
.rc-app .rc-cats button.on{border-color:${VERDE};background:${VERDE_SUAVE};color:${VERDE}}
@media (max-width: 380px){ .rc-app .rc-cats button{font-size:11px;letter-spacing:-.03em} }
@media (max-height: 760px){ .rc-app .rc-teclas button{min-height:46px} .rc-app .rc-cats button{min-height:54px} }
`;

// ------------------------------------------------------------------ la barra de abajo y «Más»
const PESTANAS = [["inicio", "Inicio", "inicio"], ["movs", "Movs", "lista"], null, ["subs", "Suscrip.", "repetir"], ["mas", "Más", "rejilla"]];
export function BarraMovil({ vista, ir, apuntar, hayCuentas, abrirMas, mas }) {
  const enMas = !["inicio", "movs", "subs"].includes(vista);
  return (
    <nav className="rc-abajo" aria-label="Apartados">
      {PESTANAS.map(p => !p
        ? <button key="+" type="button" className="rc-apuntar" onClick={hayCuentas ? apuntar : () => ir("cuentas")} aria-label="Apuntar un movimiento"><span><Icono n="mas" tam={28} grosor={2.6} /></span></button>
        : <button key={p[0]} type="button" className={(p[0] === "mas" ? mas || enMas : !mas && vista === p[0]) ? "on" : ""} onClick={() => p[0] === "mas" ? abrirMas() : ir(p[0])}><Icono n={p[2]} tam={23} />{p[1]}</button>)}
    </nav>);
}
export function MasMovil({ est, oculto, ir, onCerrar, bloquear }) {
  const b = useMemo(() => M.balance(est), [est]);
  const cu = est.cuentas.filter(c => !c.borrado), hu = (est.huchas || []).filter(h => !h.borrado).length, to = Object.keys(est.presupuestos || {}).length;
  const filas = [
    ["balance", "Balance", "balance", "Acabas el mes con " + conSigno(b.acabaMes, oculto)],
    ["metas", "Metas", "diana", [to ? to + (to === 1 ? " tope" : " topes") + " al mes" : "", hu ? hu + (hu === 1 ? " hucha" : " huchas") : ""].filter(Boolean).join(" · ") || "Topes al mes y huchas"],
    ["informes", "Informes", "grafico", "Mes a mes y en qué se va"],
    ["cuentas", "Cuentas", "banco", cu.slice(0, 2).map(c => sinNumero(c.nombre) + " " + euros(M.saldoCuenta(est, c.id), oculto)).join(" · ") || "BBVA y Excel"],
    ["ajustes", "Ajustes", "ajustes", "Avisos, Face ID, PIN y copias"],
  ];
  return (
    <Ventana titulo="Más" onCerrar={onCerrar}>
      <div style={{ display: "flex", flexDirection: "column", gap: 4, margin: "0 -6px" }}>
        {filas.map(([id, nombre, ic, sub]) => <button key={id} type="button" onClick={() => { onCerrar(); ir(id); }} style={{ display: "flex", alignItems: "center", gap: 14, padding: "9px 8px", minHeight: 62, textAlign: "left", borderRadius: 14 }}>
          <span style={{ width: 42, height: 42, borderRadius: 13, background: "var(--card-2)", color: VERDE, display: "flex", alignItems: "center", justifyContent: "center" }}><Icono n={ic} tam={22} /></span>
          <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 16 }}>{nombre}</b><span style={{ display: "block", fontSize: 13.5, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub}</span></span>
          <span style={{ color: "var(--text-3)" }}><Icono n="flecha" tam={18} /></span></button>)}
      </div>
      <Boton onClick={() => { onCerrar(); bloquear(); }} style={{ minHeight: 48, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}><Icono n="candado" tam={18} />Bloquear</Boton>
    </Ventana>);
}

// ------------------------------------------------------------------ APUNTAR: con una mano y en segundos
/** Las categorías, primero las que más usa (lo apuntado a mano pesa más que lo del banco). */
function porUso(est, signo) {
  const desde = M.enDias(-120), n = {};
  for (const m of est.movs) if (!m.borrado && m.fecha >= desde && Math.sign(m.importe) === signo) n[m.categoria] = (n[m.categoria] || 0) + (m.origen === "manual" ? 4 : 1);
  return est.categorias.filter(c => c.tipo === (signo > 0 ? "ingreso" : "gasto") || c.tipo === "traspaso").map((c, i) => [c, (n[c.id] || 0) - (c.tipo === "traspaso" ? 1e6 : 0) - i / 100]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
}
/** Lo que apunta a mano una y otra vez, para repetirlo con un toque. */
function deSiempre(est, signo) {
  const desde = M.enDias(-120), g = {};
  for (const m of est.movs) {
    if (m.borrado || m.pendiente || m.origen !== "manual" || m.sub || m.fecha < desde || Math.sign(m.importe) !== signo) continue;
    const k = String(m.concepto).trim().toLowerCase(), o = g[k];
    if (!o) g[k] = { m, n: 1 }; else { o.n++; if (m.fecha > o.m.fecha) o.m = m; }
  }
  return Object.values(g).sort((a, b) => b.n - a.n || b.m.fecha.localeCompare(a.m.fecha)).slice(0, 6).map(x => x.m);
}
const aTxt = (n) => n ? Math.abs(n).toFixed(2).replace(".", ",").replace(/,00$/, "") : "";
/** Las siete que más usa, más la elegida si no está entre ellas. */
const recorta = (cats, elegida) => cats.slice(0, 7).concat(cats.slice(7).filter(c => c.id === elegida));
function Categorias({ cats, valor, onCambio }) {
  const [todas, setTodas] = useState(false), ver = todas ? cats : recorta(cats, valor);
  return <div className="rc-cats">
    {ver.map(c => <button key={c.id} type="button" className={valor === c.id ? "on" : ""} aria-pressed={valor === c.id} onClick={() => onCambio(c.id)}><span>{c.emoji}</span><span>{c.nombre}</span></button>)}
    {!todas && cats.length > ver.length && <button type="button" onClick={() => setTodas(true)}><span>···</span><span>Más</span></button>}
  </div>;
}
export function ApuntarMovil({ est, mov, onGuardar, onCerrar, masDetalles }) {
  const cuentas = est.cuentas.filter(c => !c.borrado);
  const [signo, setSigno] = useState(mov.importe > 0 ? 1 : -1), [txt, setTxt] = useState(aTxt(mov.importe)), [cat, setCat] = useState(mov.categoria || ""), [concepto, setConcepto] = useState(mov.concepto || "");
  const [fecha, setFecha] = useState(mov.fecha || hoy()), [escribe, setEscribe] = useState(false);
  const [cuenta, setCuenta] = useState(() => { let u = ""; try { u = localStorage.getItem("rc_cuenta") || ""; } catch (e) {} return mov.cuenta || (mov.pendiente ? cuentas.find(c => c.tipo === "banco") : cuentas.find(c => c.id === u) || cuentas.find(c => c.tipo === "efectivo") || cuentas[0] || {}).id || ""; });
  const cats = useMemo(() => porUso(est, signo), [est, signo]), siempre = useMemo(() => mov.concepto ? [] : deSiempre(est, signo), [est, signo, mov.concepto]);
  const importe = M.cent(M.aEuros(txt)), ok = importe > 0 && !!cuenta, cu = cuentas.find(c => c.id === cuenta);
  const tecla = (k) => setTxt(t => {
    if (k === "<") return t.slice(0, -1);
    if (k === ",") return t.includes(",") ? t : (t || "0") + ",";
    const n = t === "0" ? k : t + k, [e, d] = n.split(",");
    return e.length > 6 || (d || "").length > 2 ? t : n;
  });
  const datos = () => { const nom = concepto.trim(), c = cat || (nom ? M.adivinarCategoria(est, nom, importe * signo) : signo > 0 ? "ingresos" : "otros"); return { ...mov, fecha, cuenta, importe: importe * signo, categoria: c, concepto: nom || M.catDe(est, c).nombre, nota: mov.nota || "", origen: "manual" }; };
  const guardar = () => { if (!ok) return; try { if (!mov.pendiente) localStorage.setItem("rc_cuenta", cuenta); } catch (e) {} onGuardar(datos()); };
  const titulo = mov.pendiente ? "Dinero retenido" : <span role="group" aria-label="Gasto o ingreso" style={{ display: "inline-flex", background: "var(--card)", borderRadius: 12, padding: 3 }}>
    {[[-1, "Gasto", ROJO, ROJO_SUAVE], [1, "Ingreso", VERDE, VERDE_SUAVE]].map(([s, t, c, f]) => <button key={s} type="button" aria-pressed={signo === s} onClick={() => { if (s !== signo) { setSigno(s); setCat(""); } }} style={{ padding: "0 18px", minHeight: 40, borderRadius: 10, fontSize: 15.5, fontWeight: 700, color: signo === s ? c : "var(--text-3)", background: signo === s ? f : "transparent" }}>{t}</button>)}</span>;
  return (
    <Ventana titulo={titulo} nombre="Apuntar" onCerrar={onCerrar}>
      <div aria-live="polite" style={{ textAlign: "center", fontSize: 46, lineHeight: 1.1, fontWeight: 800, letterSpacing: -1.5, fontVariantNumeric: "tabular-nums", color: !txt ? "var(--text-3)" : signo > 0 ? VERDE : "var(--text)" }}>{(txt || "0").replace(/^\d+/, n => n.replace(/\B(?=(\d{3})+$)/g, "."))} €</div>
      {mov.pendiente && <span style={{ fontSize: 14, color: AMBAR, textAlign: "center", lineHeight: 1.45 }}>Ya pagado, pero el banco aún no lo ha cobrado. Se resta ya y se quita solo cuando lo cobre.</span>}
      {siempre.length > 0 && !escribe && <div className="rc-tira">{siempre.map(m => <button key={m.id} type="button" className="rc-pastilla" onClick={() => { setTxt(aTxt(m.importe)); setCat(m.categoria); setConcepto(m.concepto); if (cuentas.some(c => c.id === m.cuenta)) setCuenta(m.cuenta); }}>
        <span>{M.catDe(est, m.categoria).emoji}</span>{m.concepto}<b style={{ color: "var(--text-3)" }}>{aTxt(m.importe)}</b></button>)}</div>}
      {!escribe && <Categorias key={signo} cats={cats} valor={cat} onCambio={id => setCat(c => c === id ? "" : id)} />}
      <div style={{ display: "flex", gap: 8 }}>
        <label className={"rc-pastilla" + (fecha !== hoy() ? " on" : "")} style={{ padding: "0 13px" }}>{dia(fecha)}<input type="date" value={fecha} onChange={e => e.target.value && setFecha(e.target.value)} aria-label="Fecha" /></label>
        {cuentas.length > 1 && <label className="rc-pastilla" style={{ padding: "0 13px", maxWidth: 124 }}><span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{cu ? sinNumero(cu.nombre) : "Cuenta"}</span><select value={cuenta} onChange={e => setCuenta(e.target.value)} aria-label="Cuenta">{cuentas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select></label>}
        <Entrada value={concepto} placeholder="¿Qué es?" aria-label="Concepto (opcional)" enterKeyHint="done" autoCapitalize="sentences" onFocus={() => setEscribe(true)} onBlur={() => setTimeout(() => setEscribe(false), 120)} onKeyDown={e => { if (e.key === "Enter") e.target.blur(); }} onChange={e => setConcepto(e.target.value)} style={{ flex: 1, padding: "0 14px", height: 42, borderRadius: 99 }} />
      </div>
      {!escribe && <div className="rc-teclas">{["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "<"].map(k => <button key={k} type="button" aria-label={k === "<" ? "Borrar" : k === "," ? "Coma" : k} onClick={() => tecla(k)}>{k === "<" ? <Icono n="borra" tam={26} /> : k}</button>)}</div>}
      <Pie>
        <Boton tipo="nada" onClick={() => masDetalles({ ...datos(), concepto: concepto.trim(), categoria: cat, esIngreso: signo > 0 })} style={{ padding: "0 12px" }}>Más datos</Boton>
        <Boton tipo="verde" disabled={!ok} onClick={guardar} style={{ flex: 1, minHeight: 52, fontSize: 17 }}>{ok ? "Apuntar " + euros(importe) : "Pon el importe"}</Boton>
      </Pie>
    </Ventana>);
}

// ------------------------------------------------------------------ la FICHA de un movimiento
export function FichaMovil({ est, mov, oculto, onGuardar, onBorrar, onCerrar, editar }) {
  const m = est.movs.find(x => x.id === mov.id) || mov, cu = est.cuentas.find(c => c.id === m.cuenta), su = m.sub && est.subs.find(s => s.id === m.sub);
  const cats = useMemo(() => porUso(est, m.importe > 0 ? 1 : -1), [est, m.importe]), pend = String(m.id).startsWith("pend:"), corto = M.conceptoCorto(m.concepto);
  return (
    <Ventana titulo="Movimiento" onCerrar={onCerrar}>
      <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 40, lineHeight: 1.15, fontWeight: 800, letterSpacing: -1, color: M.esTraspaso(est, m) ? "var(--text)" : colorImporte(m.importe), fontVariantNumeric: "tabular-nums" }}>{conSigno(m.importe, oculto)}</span>
        <b style={{ fontSize: 17 }}>{corto}</b>
        <span style={{ fontSize: 14.5, color: "var(--text-3)" }}>{dia(m.fecha)}{m.fecha.slice(0, 4) !== hoy().slice(0, 4) ? " " + m.fecha.slice(0, 4) : ""}{cu ? " · " + cu.nombre : ""}</span>
        {corto !== m.concepto && <span style={{ fontSize: 13, color: "var(--text-3)", lineHeight: 1.4, wordBreak: "break-word", userSelect: "text", WebkitUserSelect: "text" }}>{m.concepto}</span>}
        {m.nota && <span style={{ fontSize: 14.5, color: "var(--text-2)" }}>{m.nota}</span>}
        {su && <span style={{ fontSize: 14, color: VERDE }}>Enlazado con {su.nombre}</span>}
        {m.pendiente && <span style={{ fontSize: 14, color: AMBAR, lineHeight: 1.45 }}>Retenido: ya cuenta como gastado y se quita solo cuando lo cobren.</span>}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <b style={{ fontSize: 15 }}>Categoría</b>
        <Categorias cats={cats} valor={m.categoria} onCambio={id => { if (id !== m.categoria) onGuardar({ ...m, categoria: id }, true); }} />
        <span style={{ fontSize: 13.5, color: "var(--text-3)", lineHeight: 1.4 }}>Toca otra para cambiarla: la recuerdo para los próximos de este comercio.</span>
      </div>
      <Pie>
        {!pend && <Boton tipo="rojo" onClick={() => onBorrar(m)} style={{ minHeight: 48, display: "flex", alignItems: "center", gap: 7 }}><Icono n="papelera" tam={18} />Borrar</Boton>}
        <Boton onClick={() => editar(m)} style={{ flex: 1, minHeight: 48, display: "flex", alignItems: "center", justifyContent: "center", gap: 7 }}><Icono n="lapiz" tam={18} />Editar todo</Boton>
      </Pie>
    </Ventana>);
}

// ------------------------------------------------------------------ INICIO: el dinero y el mes de un vistazo
const Fila = ({ onClick, izq, titulo, sub, der }) => <button type="button" onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", width: "100%", minHeight: 56, padding: "6px 0", color: "var(--text)" }}>
  {izq}<span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 15.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{titulo}</span><span style={{ display: "block", fontSize: 13, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub}</span></span>{der}</button>;
const Redondo = ({ k }) => <span style={{ width: 40, height: 40, borderRadius: 12, background: k.color + "22", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 19, flex: "none" }}>{k.emoji}</span>;
export function FilaMovil({ est, m, oculto, onClick, conDia }) {
  const k = M.catDe(est, m.categoria), cu = est.cuentas.find(c => c.id === m.cuenta);
  return <Fila onClick={onClick} izq={<Redondo k={k} />} titulo={M.conceptoCorto(m.concepto)}
    sub={<>{m.pendiente && <b style={{ color: AMBAR }}>Retenido · </b>}{conDia ? dia(m.fecha) + " · " : ""}{k.nombre}{cu && cu.tipo !== "banco" ? " · " + cu.nombre : ""}{m.nota ? " · " + m.nota : ""}</>}
    der={<b style={{ fontSize: 16, color: M.esTraspaso(est, m) ? "var(--text-2)" : m.importe > 0 ? VERDE : "var(--text)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{conSigno(m.importe, oculto)}</b>} />;
}
const Titulo = ({ children, ver, onVer }) => <div style={{ display: "flex", alignItems: "center", minHeight: 30 }}><h2 style={{ margin: 0, flex: 1, fontSize: 17, fontWeight: 800 }}>{children}</h2>{ver && <button type="button" onClick={onVer} style={{ display: "flex", alignItems: "center", gap: 3, fontSize: 14.5, fontWeight: 600, color: VERDE, padding: "0 0 0 16px", margin: "-6px 0" }}>{ver}<Icono n="flecha" tam={15} /></button>}</div>;

function MesMovil({ est, oculto, ir }) {
  const v = useMemo(() => M.vaElMes(est), [est]);
  const base = v.entra || v.antesTotal, pct = base ? v.sale / base * 100 : 0, pasado = v.dia / v.dias * 100;
  const color = pct > 100 ? ROJO : pct > pasado + 12 ? AMBAR : VERDE, dif = M.cent(v.sale - v.antes), antes = soloMes(v.mesAntes);
  return (
    <Tarjeta style={{ gap: 13 }}>
      <Titulo ver="Balance" onVer={() => ir("balance")}>{may(soloMes(v.mes))}</Titulo>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}><Cifra etiqueta="Gastado" valor={euros(v.sale, oculto)} /><Cifra etiqueta="Ha entrado" valor={euros(v.entra, oculto)} color={VERDE} /></div>
      <div>
        <div role="img" aria-label={"Gastado el " + Math.round(pct) + " % " + (v.entra ? "de lo que ha entrado" : "de lo del mes pasado") + "; ha pasado el " + Math.round(pasado) + " % del mes"} style={{ position: "relative", height: 14, borderRadius: 8, background: "var(--card-2)" }}>
          <div style={{ width: Math.min(100, pct) + "%", height: "100%", borderRadius: 8, background: color, transition: "width .3s" }} />
          <span style={{ position: "absolute", left: "calc(" + Math.min(99.5, pasado) + "% - 1px)", top: -4, bottom: -4, width: 2, borderRadius: 2, background: "var(--text)" }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: 13.5, color: "var(--text-3)", marginTop: 9 }}>
          <span>{base ? Math.round(pct) + " % de lo que " + (v.entra ? "ha entrado" : "gastaste en " + antes) : "Aún sin movimientos"}</span><span style={{ whiteSpace: "nowrap" }}>día {v.dia} de {v.dias}</span></div>
      </div>
      {v.antes > 0 && <div style={{ fontSize: 15, lineHeight: 1.4 }}>{Math.abs(dif) < 1 ? <>Vas <b>igual</b> que en {antes} a estas alturas.</> : <>Llevas <b style={{ color: dif > 0 ? ROJO : VERDE }}>{euros(Math.abs(dif), oculto)} {dif > 0 ? "más" : "menos"}</b> que en {antes} a estas alturas.</>}</div>}
      {v.cats.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>{v.cats.slice(0, 3).map(([c, n]) => { const k = M.catDe(est, c); return <div key={c} style={{ display: "flex", alignItems: "center", gap: 9, fontSize: 15 }}><span>{k.emoji}</span><span style={{ width: 112, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{k.nombre}</span>
        <span style={{ flex: 1, height: 7, borderRadius: 5, background: "var(--card-2)" }}><span style={{ display: "block", width: Math.max(4, n / v.cats[0][1] * 100) + "%", height: "100%", borderRadius: 5, background: k.color }} /></span><b style={{ minWidth: 74, textAlign: "right", fontVariantNumeric: "tabular-nums" }}>{euros(n, oculto)}</b></div>; })}</div>}
    </Tarjeta>);
}
const RANGOS = [["1m", "1 mes"], ["3m", "3 meses"], ["6m", "6 meses"], ["1a", "1 año"], ["todo", "Todo"]];
export function InicioMovil({ est, oculto, ir, abrirMov, abrirSub, cambiar, bienvenida }) {
  const [rango, setRango] = useState(() => { try { return localStorage.getItem("rc_rango") || "3m"; } catch (e) { return "3m"; } });
  const evo = useMemo(() => M.evolucion(est), [est]), desde = { "1m": M.enDias(-30), "3m": M.enDias(-91), "6m": M.enDias(-182), "1a": M.enDias(-365), todo: "0000" }[rango];
  const pts = useMemo(() => { const dentro = evo.filter(p => p.fecha >= desde), antes = evo.filter(p => p.fecha < desde).pop(); return antes ? [{ fecha: desde, saldo: antes.saldo }, ...dentro] : dentro; }, [evo, desde]);
  if (!est.cuentas.some(c => !c.borrado)) return bienvenida;
  const total = M.saldoTotal(est), ret = M.retenido(est), puedes = M.puedesGastar(est), quedan = M.diasEntre(hoy(), M.finDeMes()) + 1;
  const avisos = M.avisosSubs(est).filter(a => a.tipo !== "pronto"), proximos = M.cobrosHasta(est, M.enDias(14)).filter(c => !M.cobradoYa(est, c.sub, c.fecha)).slice(0, 4), sug = M.detectarSuscripciones(est).length;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <section style={{ padding: "2px 4px 4px" }}>
        <div style={{ fontSize: 14.5, color: "var(--text-2)", fontWeight: 600 }}>Tu dinero</div>
        <div style={{ fontSize: 44, lineHeight: 1.15, fontWeight: 800, letterSpacing: -1.5, color: total < 0 ? ROJO : "var(--text)", fontVariantNumeric: "tabular-nums" }}>{euros(total, oculto)}</div>
        <div style={{ fontSize: 15.5, lineHeight: 1.45, color: "var(--text-2)", marginTop: 4 }}>{puedes > 0
          ? <>Puedes gastar <b style={{ color: VERDE }}>{euros(puedes, oculto)}</b> hasta fin de mes{quedan > 1 ? <>: unos <b>{oculto ? "•••" : Math.floor(puedes / quedan).toLocaleString("es-ES")} €</b> al día</> : ""}.</>
          : <><b style={{ color: ROJO }}>No llegas</b> a los cobros que quedan este mes: faltan {euros(-puedes, oculto)}.</>}</div>
        {ret > 0.004 && <div style={{ fontSize: 14, color: "var(--text-3)", marginTop: 4 }}>Ya restados <b style={{ color: AMBAR }}>{euros(ret, oculto)}</b> retenidos</div>}
      </section>
      <MesMovil est={est} oculto={oculto} ir={ir} />
      <RarosTarjeta est={est} oculto={oculto} cambiar={cambiar} abrirMov={abrirMov} />
      {avisos.map((a, i) => <button key={i} type="button" onClick={() => abrirSub(a.sub)} style={{ textAlign: "left", display: "flex", gap: 10, alignItems: "center", padding: "12px 14px", borderRadius: 14, background: ROJO_SUAVE, fontSize: 15, lineHeight: 1.4 }}><span style={{ flex: 1 }}>{oculto ? a.sub.nombre : a.texto}</span><Icono n="flecha" tam={16} /></button>)}
      {(proximos.length > 0 || sug > 0) && <Tarjeta style={{ gap: 6 }}>
        <Titulo ver="Todas" onVer={() => ir("subs")}>Lo que viene</Titulo>
        {proximos.map((c, i) => <Fila key={i} onClick={() => abrirSub(c.sub)} izq={<Redondo k={M.catDe(est, c.sub.categoria)} />} titulo={c.sub.nombre} sub={may(cuando(c.fecha)) + " · " + corta(c.fecha)} der={<b style={{ fontSize: 16, color: c.importe > 0 ? VERDE : "var(--text)", whiteSpace: "nowrap" }}>{conSigno(c.importe, oculto)}</b>} />)}
        {sug > 0 && <Boton onClick={() => ir("subs")} style={{ marginTop: 4, whiteSpace: "normal" }}>He encontrado {sug} cobro{sug === 1 ? "" : "s"} que se repite{sug === 1 ? "" : "n"}</Boton>}
      </Tarjeta>}
      <Tarjeta style={{ gap: 6 }}>
        <Titulo ver="Ver todos" onVer={() => ir("movs")}>Últimos movimientos</Titulo>
        {est.movs.filter(m => !m.borrado).slice(0, 5).map(m => <FilaMovil key={m.id} est={est} m={m} oculto={oculto} conDia onClick={() => abrirMov(m)} />)}
        {!est.movs.length && <Vacio emoji="📥" texto="Apunta un gasto con el botón verde de abajo, o conecta el BBVA en Más › Cuentas." />}
      </Tarjeta>
      <Tarjeta>
        <Titulo>Cómo evoluciona</Titulo>
        <GraficaSaldo puntos={pts} oculto={oculto} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5,1fr)", gap: 3, background: "var(--card-2)", borderRadius: 12, padding: 3 }}>{RANGOS.map(([k, t]) => <button key={k} type="button" aria-pressed={rango === k} onClick={() => { setRango(k); try { localStorage.setItem("rc_rango", k); } catch (e) {} }} style={{ borderRadius: 10, fontSize: 13, fontWeight: 700, padding: 0, color: rango === k ? VERDE : "var(--text-2)", background: rango === k ? "var(--card)" : "transparent" }}>{t}</button>)}</div>
      </Tarjeta>
      <ResumenTarjeta est={est} oculto={oculto} />
      <Boton tipo="nada" onClick={() => abrirMov({ pendiente: true, concepto: "Retenido", categoria: "" })} style={{ color: AMBAR }}>Apuntar dinero retenido</Boton>
    </div>);
}

// ------------------------------------------------------------------ MOVIMIENTOS: lista seguida, filtros en una tira
const Filtro = ({ valor, onCambio, nombre, opciones }) => { const o = opciones.find(x => x[0] === valor); return <label className={"rc-pastilla" + (valor ? " on" : "")}>{valor && o ? o[1] : nombre}<svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M2 4l4 4 4-4" /></svg>
  <select value={valor} onChange={e => onCambio(e.target.value)} aria-label={nombre}><option value="">{nombre}: todo</option>{opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>; };
export function MovimientosMovil({ est, oculto, abrirMov, filtrar }) {
  const [q, setQ] = useState(""), [cat, setCat] = useState(""), [cuenta, setCuenta] = useState(""), [mes, setMes] = useState(""), [tipo, setTipo] = useState(""), [cuantos, setCuantos] = useState(120);
  const meses = useMemo(() => [...new Set(est.movs.map(m => M.mesDe(m.fecha)))].sort().reverse(), [est]);
  const lista = useMemo(() => filtrar(est, { q, cat, cuenta, mes, tipo }), [filtrar, est, q, cat, cuenta, mes, tipo]);
  const suma = lista.filter(m => !M.esTraspaso(est, m)).reduce((a, m) => a + m.importe, 0), hay = q || cat || cuenta || mes || tipo, vivas = est.cuentas.filter(c => !c.borrado);
  const dias = []; for (const m of lista.slice(0, cuantos)) { const u = dias[dias.length - 1]; if (u && u.fecha === m.fecha) u.movs.push(m); else dias.push({ fecha: m.fecha, movs: [m] }); }
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ position: "relative" }}><span style={{ position: "absolute", left: 14, top: 12, color: "var(--text-3)" }}><Icono n="buscar" tam={20} /></span>
        <Entrada type="search" enterKeyHint="search" value={q} placeholder="Comercio, nota o importe" aria-label="Buscar" onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter") e.target.blur(); }} style={{ height: 44, padding: "0 14px 0 42px", borderRadius: 14 }} /></div>
      <div className="rc-tira">
        <Filtro valor={mes} onCambio={setMes} nombre="Mes" opciones={meses.map(x => [x, may(M.nombreMes(x, true))])} />
        <Filtro valor={cat} onCambio={setCat} nombre="Categoría" opciones={est.categorias.map(c => [c.id, c.emoji + " " + c.nombre])} />
        <Filtro valor={tipo} onCambio={setTipo} nombre="Tipo" opciones={[["gasto", "Gastos"], ["ingreso", "Ingresos"]]} />
        {vivas.length > 1 && <Filtro valor={cuenta} onCambio={setCuenta} nombre="Cuenta" opciones={vivas.map(c => [c.id, c.nombre])} />}
        {hay && <button type="button" className="rc-pastilla" style={{ color: ROJO }} onClick={() => { setQ(""); setCat(""); setCuenta(""); setMes(""); setTipo(""); }}>Quitar</button>}
      </div>
      {hay && <div style={{ fontSize: 15, color: "var(--text-2)" }}>{lista.length} movimiento{lista.length === 1 ? "" : "s"} · total <b style={{ color: colorImporte(suma) }}>{conSigno(suma, oculto)}</b></div>}
      {dias.map(d => { const t = d.movs.filter(m => !M.esTraspaso(est, m)).reduce((a, m) => a + m.importe, 0); return (
        <section key={d.fecha}>
          <div style={{ display: "flex", alignItems: "baseline", padding: "8px 0 5px", borderBottom: "1px solid var(--border)", fontSize: 14, fontWeight: 700, color: "var(--text-2)" }}><span style={{ flex: 1 }}>{dia(d.fecha)}</span>{d.movs.length > 1 && <span style={{ color: "var(--text-3)", fontVariantNumeric: "tabular-nums" }}>{conSigno(t, oculto)}</span>}</div>
          {d.movs.map(m => <FilaMovil key={m.id} est={est} m={m} oculto={oculto} onClick={() => abrirMov(m)} />)}
        </section>); })}
      {lista.length > cuantos && <Boton onClick={() => setCuantos(c => c + 150)}>Ver más ({lista.length - cuantos})</Boton>}
      {!lista.length && <Vacio emoji="🧾" texto={est.movs.length ? "Nada con esos filtros." : "Aún no hay movimientos. Apunta uno con el botón verde de abajo."} />}
    </div>);
}
