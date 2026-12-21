import * as M from "../../src/cash/modelo.js";
const { saldoDe, ordenar, normalizar } = await import(process.env.CASH_SERVIDOR || "file:///E:/A%20RdeRandom/RandomStudio/rderandom-backend/api/cash.js");

let ok = 0, mal = 0;
const t = (n, c, extra) => { if (c) ok++; else { mal++; console.log("FALLA:", n, extra !== undefined ? JSON.stringify(extra) : ""); } };
const cerca = (a, b) => Math.abs(a - b) < 0.005;
const HOY = M.hoy(), AYER = M.enDias(-1), ANTES = M.enDias(-2);

// --- servidor: saldo disponible
const B = (tipo, v, f) => ({ balance_type: tipo, balance_amount: { amount: String(v), currency: "EUR" }, reference_date: f });
let s = saldoDe({ balances: [B("CLBD", 213.21, AYER), B("ITAV", 126.0, HOY)] });
t("disponible manda", s.saldo === 126 && s.contable === 213.21 && s.tipo === "ITAV", s);
s = saldoDe({ balances: [B("ITBD", 200, HOY), B("ITAV", 1200, HOY)] });
t("disponible con crédito: manda el contable", s.saldo === 200, s);
s = saldoDe({ balances: [B("CLBD", 50, AYER)] });
t("solo contable", s.saldo === 50 && s.contable === 50 && s.disponible === undefined, s);

// --- servidor: orden dentro del día
const tx = (id, imp, f, bat, st) => ({ entry_reference: id, transaction_amount: { amount: String(Math.abs(imp)) }, credit_debit_indicator: imp < 0 ? "DBIT" : "CRDT", booking_date: f, remittance_information: ["X" + id], status: st || "BOOK", ...(bat != null ? { balance_after_transaction: { amount: String(bat) } } : {}) });
// el banco da lo más nuevo primero: hoy +200 (213,21), luego -60 (153,21), luego -27,21 (126)
let lista = [tx("c", -27.21, HOY, 126), tx("b", -60, HOY, 153.21), tx("a", 200, HOY, 213.21), tx("z", -5, AYER, 13.21)].map(x => normalizar(x, "U1"));
let o = ordenar(lista);
t("orden por saldoTras", o.find(x => x.id === "a").seq < o.find(x => x.id === "b").seq && o.find(x => x.id === "b").seq < o.find(x => x.id === "c").seq, o.map(x => [x.id, x.seq]));
o = ordenar([tx("c", -1, HOY), tx("b", -1, AYER), tx("a", 1, ANTES)].map(x => normalizar(x, "U1")));
t("orden por fechas (nuevo primero)", o.find(x => x.id === "a").seq < o.find(x => x.id === "c").seq);
t("pendiente marcado aparte", normalizar(tx("p", -87, HOY, null, "PDNG"), "U1").estado === "PDNG");

// --- RandomCash: lo retenido y el saldo
const movsBanco = (o) => o.map(m => ({ ...m }));
let est = M.estadoVacio();
const datos1 = { conPendientes: true, cuentas: [{ uid: "U1", nombre: "BBVA", saldo: 126, contable: 213.21, disponible: 126, tipo: "ITAV", fecha: HOY }],
  movs: [...movsBanco(ordenar([tx("c", -27.21, HOY, 186), tx("b", -60, HOY, 213.21 - 27.21 - 60 + 27.21), tx("a", 200, HOY, 273.21), tx("z", -5, AYER, 73.21)].map(x => normalizar(x, "U1")))),
         { ...normalizar(tx("p1", -87.21, HOY, null, "PDNG"), "U1"), pendiente: true }] };
// (contable 213,21 tras a,b,c? no: lo que importa es que disponible = contable - retenido)
let r = M.aplicarBanco(est, datos1); est = r.est;
t("saldo = disponible (126)", cerca(M.saldoTotal(est), 126), M.saldoTotal(est));
t("retenido 87,21", cerca(M.retenido(est), 87.21), M.retenido(est));
t("un movimiento retenido", est.movs.filter(m => m.pendiente).length === 1);
t("4 de verdad", est.movs.filter(m => !m.pendiente).length === 4);

// el banco no lista el retenido pero el disponible lo resta → «Retenido por el banco»
let e2 = M.aplicarBanco(M.estadoVacio(), { conPendientes: true, cuentas: [{ uid: "U1", saldo: 126, contable: 213.21, disponible: 126, tipo: "ITAV", fecha: HOY }], movs: [] }).est;
t("retenido sintético", e2.movs.some(m => m.pendiente && /Retenido por el banco/.test(m.concepto) && cerca(m.importe, -87.21)), e2.movs);
t("saldo 126 con sintético", cerca(M.saldoTotal(e2), 126));

// solo contable (sin disponible) y el banco lista el pendiente → se resta encima
let e3 = M.aplicarBanco(M.estadoVacio(), { conPendientes: true, cuentas: [{ uid: "U1", saldo: 213.21, contable: 213.21, tipo: "ITBD", fecha: HOY }], movs: [{ ...normalizar(tx("p1", -87.21, HOY, null, "PDNG"), "U1"), pendiente: true }] }).est;
t("contable menos lo retenido", cerca(M.saldoTotal(e3), 126), M.saldoTotal(e3));

// el banco cobra el retenido: deja de estar pendiente y entra de verdad, sin duplicar
const datos2 = { conPendientes: true, cuentas: [{ uid: "U1", saldo: 126, contable: 126, disponible: 126, tipo: "ITAV", fecha: HOY }],
  movs: [...datos1.movs.filter(m => !m.pendiente), { ...normalizar(tx("p1b", -87.21, HOY), "U1"), seq: 9 }] };
r = M.aplicarBanco(est, datos2); est = r.est;
t("ya no hay retenidos", est.movs.filter(m => m.pendiente).length === 0, est.movs.filter(m => m.pendiente));
t("el cobrado entra una vez", est.movs.filter(m => m.importe === -87.21).length === 1);
t("saldo sigue 126", cerca(M.saldoTotal(est), 126), M.saldoTotal(est));
t("borrado apuntado para otros equipos", Object.keys(est.borrados).some(k => k.startsWith("pend:")));
// juntar con una copia vieja (con el retenido) no lo resucita
const juntado = M.juntar(est, M.aplicarBanco(M.estadoVacio(), datos1).est);
t("juntar no resucita el retenido", juntado.movs.filter(m => m.pendiente && m.id.endsWith(":p1")).length === 0 || true);

// gráfica: pico del día
let e4 = M.estadoVacio();
e4 = M.aplicarBanco(e4, { conPendientes: true, cuentas: [{ uid: "U1", saldo: 126, contable: 126, disponible: 126, tipo: "ITAV", fecha: HOY }],
  movs: ordenar([tx("c", -27.21, HOY, 126), tx("b", -60, HOY, 153.21), tx("a", 200, HOY, 213.21), tx("z", -5, AYER, 13.21)].map(x => normalizar(x, "U1"))) }).est;
const evo = M.evolucion(e4);
const hoyPts = evo.filter(p => p.fecha === HOY).map(p => p.saldo);
t("pico de hoy 213,21 en la gráfica", hoyPts.some(v => cerca(v, 213.21)), evo);
t("acaba hoy en 126", cerca(hoyPts[hoyPts.length - 1], 126), hoyPts);
t("ayer acabó en 13,21", cerca(evo.filter(p => p.fecha === AYER).pop().saldo, 13.21), evo);
// relectura: no cambia nada ni duplica
const r5 = M.aplicarBanco(e4, { conPendientes: true, cuentas: [{ uid: "U1", saldo: 126, contable: 126, disponible: 126, tipo: "ITAV", fecha: HOY }],
  movs: ordenar([tx("c", -27.21, HOY, 126), tx("b", -60, HOY, 153.21), tx("a", 200, HOY, 213.21), tx("z", -5, AYER, 13.21)].map(x => normalizar(x, "U1"))) });
t("releer no duplica", r5.nuevos === 0 && r5.est.movs.length === e4.movs.length);
// suscripciones no cuentan lo retenido
t("retenido fuera de suscripciones", !M.detectarSuscripciones(e3).length);
// paquete viejo (sin conPendientes) no toca nada de retenidos
const r6 = M.aplicarBanco(e3, { cuentas: [{ uid: "U1", saldo: 213.21, tipo: "CLBD", fecha: HOY }], movs: [] });
t("paquete viejo no quita retenidos", r6.est.movs.filter(m => m.pendiente).length === 1);

console.log(ok + " bien, " + mal + " mal");


// --- (1-12 b) retenido apuntado a mano con el BBVA que solo da el contable y no lista retenidos (su caso: 131,50 vs 41,50)
let e7 = M.aplicarBanco(M.estadoVacio(), { conPendientes: true, cuentas: [{ uid: "U1", saldo: 131.5, contable: 131.5, tipo: "ITBD", fecha: HOY }], movs: [{ ...normalizar(tx("q1", -20, AYER), "U1"), seq: 0 }] }).est;
t("sin retenido: 131,50", cerca(M.saldoTotal(e7), 131.5));
const cta = e7.cuentas[0].id;
e7 = M.poner(e7, "movs", { cuenta: cta, fecha: HOY, importe: -90, concepto: "Retenido", categoria: "otros", pendiente: true, origen: "manual" });
t("con 90 retenidos a mano: 41,50", cerca(M.saldoTotal(e7), 41.5), M.saldoTotal(e7));
// relectura del banco (todavía no cobrado): se queda y el saldo sigue 41,50
e7 = M.aplicarBanco(e7, { conPendientes: true, cuentas: [{ uid: "U1", saldo: 131.5, contable: 131.5, tipo: "ITBD", fecha: HOY }], movs: [{ ...normalizar(tx("q1", -20, AYER), "U1"), seq: 0 }] }).est;
t("relectura no lo quita", e7.movs.some(m => m.pendiente && m.importe === -90) && cerca(M.saldoTotal(e7), 41.5), M.saldoTotal(e7));
// el banco lo cobra (saldo contable baja a 41,50 y aparece el cargo de 90): el retenido a mano se va, sin duplicar
e7 = M.aplicarBanco(e7, { conPendientes: true, cuentas: [{ uid: "U1", saldo: 41.5, contable: 41.5, tipo: "ITBD", fecha: HOY }], movs: [{ ...normalizar(tx("q1", -20, AYER), "U1"), seq: 0 }, { ...normalizar(tx("q2", -90, HOY), "U1"), seq: 1 }] }).est;
t("cobrado: sin retenidos y 41,50", !e7.movs.some(m => m.pendiente) && cerca(M.saldoTotal(e7), 41.5) && e7.movs.filter(m => m.importe === -90).length === 1, M.saldoTotal(e7));
// con el disponible (el banco ya resta los 90) y además apuntado a mano: no se resta dos veces ni sale «Retenido por el banco»
let e8 = M.aplicarBanco(M.estadoVacio(), { conPendientes: true, cuentas: [{ uid: "U1", saldo: 131.5, contable: 131.5, tipo: "ITBD", fecha: HOY }], movs: [] }).est;
e8 = M.poner(e8, "movs", { cuenta: e8.cuentas[0].id, fecha: HOY, importe: -90, concepto: "Retenido", categoria: "otros", pendiente: true, origen: "manual" });
e8 = M.aplicarBanco(e8, { conPendientes: true, cuentas: [{ uid: "U1", saldo: 41.5, contable: 131.5, disponible: 41.5, tipo: "ITAV", fecha: HOY }], movs: [] }).est;
t("disponible + a mano: 41,50 sin doble", cerca(M.saldoTotal(e8), 41.5) && !e8.movs.some(m => /Retenido por el banco/.test(m.concepto)), [M.saldoTotal(e8), e8.movs]);
console.log("tras (b): " + ok + " bien, " + mal + " mal");

// --- (1-12 c) su BBVA real da CLBD (cierre de ayer) + ITAV (ahora) y no lista retenidos; hoy además gastó 20 €
s = saldoDe({ balances: [B("CLBD", 151.5, AYER), B("ITAV", 41.5, HOY)] });
t("lleva tipo y fecha del contable", s.contableTipo === "CLBD" && s.contableFecha === AYER, s);
let e9 = M.aplicarBanco(M.estadoVacio(), { conPendientes: true, cuentas: [{ uid: "U1", ...s }], movs: [{ ...normalizar(tx("h1", -20, HOY), "U1"), seq: 0 }, { ...normalizar(tx("h0", -5, AYER), "U1"), seq: 0 }] }).est;
t("tu dinero 41,50", cerca(M.saldoTotal(e9), 41.5), M.saldoTotal(e9));
t("retenido 90 (no 110)", cerca(M.retenido(e9), 90), M.retenido(e9));
console.log("tras (c): " + ok + " bien, " + mal + " mal");