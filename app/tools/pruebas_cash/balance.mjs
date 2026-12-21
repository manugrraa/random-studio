import * as M from "../../src/cash/modelo.js";
let ok = 0, mal = 0;
const t = (n, c, x) => { if (c) ok++; else { mal++; console.log("FALLA:", n, x !== undefined ? JSON.stringify(x) : ""); } };
const D = (n) => M.enDias(n), cerca = (a, b) => Math.abs(a - b) < 0.01;

let e = M.estadoVacio();
e.cuentas = [{ id: "c1", nombre: "BBVA", tipo: "banco", saldoInicial: 500 }];
const mov = (id, f, imp, concepto) => ({ id, cuenta: "c1", fecha: f, importe: imp, concepto, categoria: imp > 0 ? "ingresos" : "otros" });
e.movs = [
  mov("ps5a", D(-31), -14.99, "BIZUM // OTROS // ENVIADO: AMIGO PLAY"),
  mov("ps5b", D(-1), -14.99, "BIZUM // OTROS // ENVIADO: AMIGO PLAY"),
  mov("spo1", D(-28), -11.99, "PAGO CON TARJETA SPOTIFY P3A1B2C3"),
  mov("car1", D(-29), 100, "TRANSFERENCIA CLIENTE UNO"),
  mov("car2", D(-5), 100, "TRANSFERENCIA CLIENTE UNO"),
  mov("tel1", D(-3), 50, "TRANSFERENCIA PIZZERIA DOS"),
  mov("x1", D(-40), -60, "MERCADONA"), mov("x2", D(-70), -80, "MERCADONA"), mov("x3", D(-100), -70, "MERCADONA"),
];
e.subs = [
  { id: "ps5", nombre: "PS5", importe: 14.99, cada: "mes", proximo: D(-1), tipo: "gasto", cuenta: "c1", estado: "activa" },
  { id: "spo", nombre: "Spotify", importe: 11.99, cada: "mes", proximo: D(2), tipo: "gasto", cuenta: "c1", estado: "activa" },
  { id: "car", nombre: "Cliente uno fijo", importe: 100, cada: "mes", proximo: D(-5), tipo: "ingreso", cuenta: "c1", estado: "activa" },
  { id: "tel", nombre: "Pizzeria dos", importe: 50, cada: "mes", proximo: D(-3), tipo: "ingreso", cuenta: "c1", estado: "activa" },
  { id: "pct", nombre: "Cliente uno porcentaje", importe: 600, cada: "trimestre", proximo: D(40), tipo: "ingreso", variable: true, cuenta: "c1", estado: "activa" },
];
const ps5 = e.subs[0], spo = e.subs[1];
let st = M.estadoPago(e, ps5);
t("PS5 sin patrón ni palabra en el Bizum: aún no se ve sola", st.estado !== "pagada", st);
// la enlaza a mano una vez -> aprende el patrón y el mes que viene la ve sola
e = M.enlazarPago(e, ps5, D(-1), e.movs.find(m => m.id === "ps5b"));
st = M.estadoPago(e, e.subs[0]);
t("PS5 pagada tras enlazar", st.estado === "pagada" && st.pago.id === "ps5b", st);
t("aprendió el patrón", !!e.subs[0].patron, e.subs[0]);
t("el mes anterior lo reconoce solo por el patrón", M.pagoDe(e, e.subs[0], D(-31)) && M.pagoDe(e, e.subs[0], D(-31)).id === "ps5a");
st = M.estadoPago(e, spo);
t("Spotify: toca en 2 días (diciembre aún no)", st.estado === "toca" && st.fecha === D(2) && st.anterior && st.anterior.pago.id === "spo1", st);
t("Spotify del mes pasado encontrado por el nombre", M.pagoDe(e, spo, D(-28)) && M.pagoDe(e, spo, D(-28)).id === "spo1");
// llega el cargo de Spotify un día antes -> pagada
e.movs.push(mov("spo2", D(1), -11.99, "PAGO CON TARJETA SPOTIFY P9Z8Y7X6"));
st = M.estadoPago(e, spo);
t("Spotify pagada por adelantado", st.estado === "pagada" && st.pago.id === "spo2", st);
e.movs = e.movs.filter(m => m.id !== "spo2");
// ingresos
t("Cliente uno fijo cobrado", M.estadoPago(e, e.subs[2]).estado === "pagada");
t("Pizzeria dos cobrado (por el nombre)", M.estadoPago(e, e.subs[3]).estado === "pagada");
// marcar a mano sin movimiento
let e2 = M.marcarPagada(e, spo, D(2));
t("marcada a mano", M.estadoPago(e2, e2.subs[1]).estado === "pagada");
e2 = M.desenlazarPago(e2, e2.subs[1], D(2));
t("desmarcada", M.estadoPago(e2, e2.subs[1]).estado !== "pagada");
// balance
const b = M.balance(e);
t("ingresos fijos 150/mes", cerca(b.normal.fijosIn, 150), b.normal);
t("variable 600/trimestre = 200/mes", cerca(b.normal.varIn, 200), b.normal);
t("gastos fijos 26,98", cerca(b.normal.fijosOut, 26.98), b.normal);
t("falta por salir: Spotify", b.faltaSale.some(x => x.s.id === "spo"), b.faltaSale.map(x => x.s.nombre));

t("sobra = entra - sale", cerca(b.normal.sobra, b.normal.entra - b.normal.sale));
t("vencimientos sin arrastrar el 31", M.vencimientos({ proximo: "2026-01-31", cada: "mes" }, "2026-02-01", "2026-04-30").join() === "2026-02-28,2026-03-31,2026-04-30");
t("puedes gastar", cerca(M.puedesGastar(e), M.saldoTotal(e) + b.faltaEntraTotal - b.faltaSaleTotal), [M.puedesGastar(e), M.saldoTotal(e), b.faltaEntraTotal, b.faltaSaleTotal]);
console.log(ok + " bien, " + mal + " mal");

// el variable no se queda con el fijo de 100 aunque compartan palabra
let e5 = M.estadoVacio(); e5.cuentas = [{ id: "c1", nombre: "BBVA", tipo: "banco", saldoInicial: 0 }];
e5.movs = [mov("f1", D(-5), 100, "TRANSFERENCIA CLIENTE UNO")];
e5.subs = [{ id: "fij", nombre: "Cliente uno", importe: 100, cada: "mes", proximo: D(-5), tipo: "ingreso", estado: "activa" },
  { id: "var", nombre: "Cliente uno comisiones", importe: 540, cada: "trimestre", proximo: D(-3), tipo: "ingreso", variable: true, estado: "activa" }];
t("variable no se queda el fijo", !M.pagoDe(e5, e5.subs[1], D(-3)) && M.pagoDe(e5, e5.subs[0], D(-5)).id === "f1");
e5.movs.push(mov("v1", D(-2), 612.4, "TRANSFERENCIA CLIENTE UNO"));
t("y sí coge las comisiones (otro importe)", M.pagoDe(e5, e5.subs[1], D(-3)) && M.pagoDe(e5, e5.subs[1], D(-3)).id === "v1");
console.log("final: " + ok + " bien, " + mal + " mal");