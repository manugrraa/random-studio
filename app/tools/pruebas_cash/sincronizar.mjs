// Sincronización, cifrado, banco, Excel, fechas y céntimos, con datos INVENTADOS:  TZ=Europe/Madrid node tools/pruebas_cash/sincronizar.mjs
import { dispositivo, nubeFalsa, t, fin } from "./arnes.mjs";
process.env.TZ = "Europe/Madrid";
const cerca = (a, b) => Math.abs(a - b) < 0.005;
const nb = nubeFalsa(); const A = await dispositivo(nb), B = await dispositivo(nb); const M = A.M, C = A.C;
const caja = await C.crearCaja("123456"); const k = caja.clave; let cabA = caja.cabecera;
const D = M.enDias, H = M.hoy();
const mov = (id, f, i, c, extra) => ({ id, cuenta: "c1", fecha: f, importe: i, concepto: c, categoria: "otros", cambio: Date.now(), ...extra });
const base = { ...M.estadoVacio(), cuentas: [{ id: "c1", nombre: "BBVA", tipo: "banco", saldoInicial: 0, cambio: 1 }] };
// 1) reloj del móvil adelantado 10 min respecto al servidor: lo del PC se pierde
nb.reloj = () => Date.now() - 600000;      // el servidor va 10 min por detrás del móvil
await A.N.guardar(cabA, k, base); await B.N.cargarDoc(); await B.N.guardar(cabA, k, base); await A.N.cargarDoc();
await A.N.guardar(cabA, k, { ...base, movs: [mov("pc", H, -10, "DEL PC")] });
await B.N.guardar(cabA, k, { ...base, movs: [mov("movil", H, -5, "DEL MOVIL")] });
let e = await C.descifrarDatos(k, nb.doc.datos); t("reloj desajustado: no se pierde lo del otro equipo", e.movs.length === 2, e.movs.map(m => m.id)); nb.reloj = () => Date.now();
// 2) la consulta de fecha falla pero guardar funciona
await A.N.guardar(cabA, k, { ...base, movs: [mov("a1", H, -1, "UNO")] }); await new Promise(r => setTimeout(r, 5));
nb.falla.fecha = true; await B.N.guardar(cabA, k, { ...base, movs: [mov("b1", H, -2, "DOS")] }); nb.falla.fecha = false;
e = await C.descifrarDatos(k, nb.doc.datos); t("fallo de red a medias: no pisa la nube", e.movs.some(m => m.id === "a1"), e.movs.map(m => m.id));
// 3) dos equipos meten el mismo paquete del banco
const pq = { conPendientes: true, cuentas: [{ uid: "U1", iban: "···· 1234", saldo: 80, tipo: "ITAV" }], movs: [{ id: "R1", cuenta: "U1", fecha: H, importe: -20, concepto: "MERCADONA", seq: 0 }, { id: "R2", cuenta: "U1", fecha: H, importe: 100, concepto: "NOMINA", seq: 1 }] };
const a = M.aplicarBanco(base, pq).est, b = M.aplicarBanco(base, pq).est; e = M.juntar(a, b);
t("dos equipos leen el BBVA a la vez: sin duplicar", e.movs.length === 2, e.movs.length);
t("  y el dinero sigue siendo 80", cerca(M.saldoTotal(e), 80), M.saldoTotal(e));
const v = M.juntar(M.aplicarBanco(M.estadoVacio(), pq).est, M.aplicarBanco(M.estadoVacio(), pq).est); t("  ni crea dos cuentas BBVA", v.cuentas.length === 1 && cerca(M.saldoTotal(v), 80), [v.cuentas.length, M.saldoTotal(v)]);
// 4) borrar un movimiento del banco: ¿vuelve en la siguiente lectura?
const quitar = M.borrarMov || ((x, id) => M.borrar(x, "movs", id)); const id1 = a.movs.find(m => m.importe === -20).id;
e = M.aplicarBanco(quitar(a, id1), pq).est; t("lo borrado no vuelve al leer el banco", !e.movs.some(m => m.importe === -20));
// 5) renovar el permiso del BBVA (cambia el uid)
const pq2 = { ...pq, cuentas: [{ ...pq.cuentas[0], uid: "U2" }], movs: pq.movs.map(m => ({ ...m, cuenta: "U2" })) };
e = M.aplicarBanco(a, pq2).est; t("renovar el BBVA: misma cuenta, sin duplicar", e.cuentas.length === 1 && e.movs.length === 2 && cerca(M.saldoTotal(e), 80), [e.cuentas.length, e.movs.length, M.saldoTotal(e)]);
// 6) Excel después del banco
const filas = [["Fecha", "Concepto", "Importe", "Disponible"], [H.split("-").reverse().join("/"), "Mercadona", "-20,00", "80,00"], [H.split("-").reverse().join("/"), "Nómina", "100,00", "100,00"], [D(-40).split("-").reverse().join("/"), "Lidl", "-7,00", "0,00"]];
const imp = (x) => A.I.meter(x, A.I.aMovimientos(x, filas, A.I.entender(filas), "c1"), "c1");
let r = imp(a); t("Excel con el BBVA automático: solo entra lo que falta", r.nuevos === 1 && r.est.movs.length === 3, [r.nuevos, r.est.movs.length]); t("  y el dinero no cambia", cerca(M.saldoTotal(r.est), 80), M.saldoTotal(r.est));
r = imp(r.est); t("importar el mismo Excel dos veces: 0 nuevos", r.nuevos === 0, r.nuevos);
// 7) dos cafés iguales el mismo día sin referencia del banco
const idc = [H, "1.20", "CAFE"].join("|"); e = M.aplicarBanco(base, { cuentas: [{ uid: "U1", saldo: 10 }], movs: [0, 1].map(i => ({ id: idc, cuenta: "U1", fecha: H, importe: -1.2, concepto: "CAFE", seq: i })) }).est; t("dos pagos iguales el mismo día cuentan los dos", e.movs.length === 2, e.movs.length);
// 8) fechas
const RealDate = Date; const conHoy = (iso, fn) => { const ms = new RealDate(iso).getTime(); globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(ms); } static now() { return ms; } }; try { return fn(); } finally { globalThis.Date = RealDate; } };
t("avisos con el cambio de hora de marzo: 3 días justos", conHoy("2027-03-20T08:00:00", () => M.recordatorios({ ...M.estadoVacio(), ajustes: { avisoDias: 3 }, subs: [{ id: "s", nombre: "X", importe: 5, cada: "mes", proximo: "2027-03-30", tipo: "gasto" }] })[0].dia) === "2027-03-27", conHoy("2027-03-20T08:00:00", () => M.recordatorios({ ...M.estadoVacio(), ajustes: { avisoDias: 3 }, subs: [{ id: "s", nombre: "X", importe: 5, cada: "mes", proximo: "2027-03-30", tipo: "gasto" }] })[0].dia));
const fs = conHoy("2027-02-10T08:00:00", () => M.cobrosHasta({ ...M.estadoVacio(), subs: [{ id: "s", nombre: "X", importe: 5, cada: "mes", proximo: "2027-01-31", tipo: "gasto" }] }, "2027-04-30").map(c => c.fecha)); t("suscripción del día 31: 28 feb, 31 mar, 30 abr", fs.join() === "2027-02-28,2027-03-31,2027-04-30", fs);
const yaP = { ...base, subs: [{ id: "s", nombre: "Spotify", importe: 12, cada: "mes", proximo: D(2), tipo: "gasto" }], movs: [mov("p", H, -12, "SPOTIFY")] };
t("lo ya cobrado no se vuelve a avisar ni a restar", M.recordatorios(yaP).every(x => x.dia > D(3)) && cerca(M.prevision(yaP, 10), M.saldoTotal(yaP)), [M.recordatorios(yaP).map(x => x.dia), M.prevision(yaP, 10), M.saldoTotal(yaP)]);
// 9) importes
t("«1.234» en un CSV español son 1234 €", A.I.aImporte("1.234") === 1234, A.I.aImporte("1.234")); t("menos largo «−50,00»", A.I.aImporte("−50,00") === -50, String(A.I.aImporte("−50,00")));
const teclado = M.aEuros ? M.aEuros("12.50") : Number(String("12.50").replace(/\./g, "").replace(",", ".")); t("teclear 12.50 en el PC son 12,50 €", teclado === 12.5, teclado);
const cent = { ...base, movs: Array.from({ length: 10 }, (_, i) => mov("x" + i, H, 0.1, "x")) }; t("céntimos sin restos (0,1 × 10 = 1)", M.saldoTotal(cent) === 1, M.saldoTotal(cent));
t("«Olvidar lo aprendido» no vuelve de la nube", (() => { const con = { ...base, reglas: [{ patron: "lidl", categoria: "super", cambio: 5 }] }; const sin = M.olvidarReglas ? M.olvidarReglas(con) : { ...con, reglas: [] }; return M.juntar(sin, con).reglas.length === 0; })());
t("leer el banco no pisa lo que cambiaste en otro equipo", (() => { const movil = { ...a, movs: a.movs.map(m => m.importe === -20 ? { ...m, categoria: "ocio", aMano: true, cambio: m.cambio + 1 } : m) }; const t0 = Date.now(); while (Date.now() < t0 + 5); const pc = M.aplicarBanco(a, { ...pq, movs: [{ id: "R9", cuenta: "U1", fecha: D(-1), importe: -1, concepto: "OTRO", seq: 0 }, ...pq.movs.map(m => ({ ...m, seq: m.seq + 1 }))] }).est; return M.juntar(pc, movil).movs.find(m => m.importe === -20).categoria === "ocio"; })());
if (process.env.VIEJO) fin();

if (!process.env.VIEJO) {
  const nube = async () => C.descifrarDatos(k, nb.doc.datos);
  // dos equipos guardan a la vez (la nube se queda con el último): el otro lo repone al mirar
  const A2 = await dispositivo(nb), B2 = await dispositivo(nb);
  await A2.N.guardar(cabA, k, base); await B2.N.cargarDoc();
  const ea = { ...base, movs: [mov("deA", H, -1, "A")] }, eb = { ...base, movs: [mov("deB", H, -2, "B")] };
  const lento = nb.fecha; nb.fecha = async () => { const f = await lento(); await new Promise(r => setTimeout(r, 30)); return f; };
  await Promise.all([A2.N.guardar(cabA, k, ea), B2.N.guardar(cabA, k, eb)]); nb.fecha = lento;
  t("(guardar a la vez: la nube se quedó con uno solo)", (await nube()).movs.length === 1);
  const pierde = (await nube()).movs[0].id === "deA" ? [B2, eb] : [A2, ea];
  t("  el otro se entera de que la nube cambió", !!(await pierde[0].N.hayNuevoEnNube()));
  const tr = await pierde[0].N.traerNube(k, cabA), junto = M.juntar(pierde[1], tr.estado); t("  y sabe que a la nube le falta lo suyo", M.firma(junto) !== M.firma(tr.estado));
  await pierde[0].N.guardar(cabA, k, junto); t("  al final están los dos", (await nube()).movs.length === 2);
  // con el servidor nuevo («base»): tres equipos a la vez y no se pierde nada ni un momento
  nb.conBase = true; const C2 = await dispositivo(nb); for (const X of [A2, B2, C2]) await X.N.cargarDoc(); const ahoraN = await nube();
  await Promise.all([[A2, "x1"], [B2, "x2"], [C2, "x3"]].map(([X, id]) => X.N.guardar(cabA, k, { ...ahoraN, movs: [mov(id, H, -1, id), ...ahoraN.movs] }))); const _n = (await nube()).movs.map(m => m.id); t("servidor con «base»: tres guardando a la vez, están los tres", ["x1", "x2", "x3"].every(id => _n.includes(id)) , _n);
  nb.conBase = false;
  // y si lo cerró antes de enterarse: al abrir se junta lo de aquí
  nb.doc = { ...nb.doc, datos: await C.cifrarDatos(k, { ...base, movs: [mov("otro", H, -3, "O")] }), cambio: 5 };
  const car = await A2.N.cargarDoc(), ab = await A2.N.abrirDatos(k, car); t("al abrir se junta la copia de aquí con la nube, sin perder nada", ab.subir && ab.estado.movs.some(m => m.id === "otro") && ab.estado.movs.some(m => m.id === "deA"), ab.estado.movs.map(m => m.id));
  await A2.N.guardar(cabA, k, ab.estado); const car2 = await A2.N.cargarDoc(); const g0 = nb.guardados; t("abrir sin cambios no vuelve a subir", !(await A2.N.abrirDatos(k, car2)).subir && nb.guardados === g0);
  // cambio de PIN en el móvil con el PC abierto
  const pinN = await C.cambiarPin(cabA, k, "nuevo-pin-9"); await A2.N.guardar(pinN, k, ab.estado);
  const rB = await B2.N.guardar(cabA, k, ab.estado); await B2.N.guardar(rB.cabecera, k, ab.estado);
  t("cambiar el PIN en un equipo no lo deshace el otro", await C.abrirCaja(nb.doc.cabecera, "nuevo-pin-9").then(() => true, () => false));
  t("  el PIN viejo ya no abre", await C.abrirCaja(nb.doc.cabecera, "123456").then(() => false, () => true));
  t("  y los datos se leen con la clave del PIN nuevo", (await C.descifrarDatos(await C.abrirCaja(nb.doc.cabecera, "nuevo-pin-9"), nb.doc.datos)).movs.length === ab.estado.movs.length);
  t("  el código de recuperación de siempre sigue valiendo", await C.abrirCaja(nb.doc.cabecera, caja.recuperacion, true).then(() => true, () => false));
  const nc = await C.cambiarCodigo(nb.doc.cabecera, k); t("código nuevo: abre el nuevo y no el viejo", await C.abrirCaja(nc.cabecera, nc.recuperacion.toLowerCase(), true).then(() => true, () => false) && await C.abrirCaja(nc.cabecera, caja.recuperacion, true).then(() => false, () => true) && await C.abrirCaja(nc.cabecera, "nuevo-pin-9").then(() => true, () => false));
  // lo guardado por la versión ANTERIOR se abre igual
  t("formato compatible: cabecera v1 y mismos campos", Object.keys(nb.doc).sort().join() === "cabecera,cambio,datos" && nb.doc.cabecera.v === 1);
  // otra caja en la nube: no se pisa
  const otra = await C.crearCaja("654321"); const antes = nb.doc; nb.doc = { cabecera: otra.cabecera, datos: await C.cifrarDatos(otra.clave, base), cambio: 1 }; await nb.save(nb.doc);
  const x = await A2.N.guardar(cabA, k, ab.estado); t("otra caja en la nube: no la pisa", x.otraCaja && !x.ok && nb.doc.cabecera.creada === otra.cabecera.creada);
  nb.doc = antes; await nb.save(antes); await A2.N.guardar(pinN, k, ab.estado);
  // nube dañada
  nb.doc = { ...nb.doc, datos: { ...nb.doc.datos, ct: "AAAA" + nb.doc.datos.ct.slice(4) } }; const c3 = await A2.N.cargarDoc(), d3 = await A2.N.abrirDatos(k, c3); t("nube dañada: se abre la de aquí y se repone", d3.subir && d3.estado.movs.length === ab.estado.movs.length);
  // sin red: se guarda aquí y luego sube
  nb.sinRed = true; const sr = await A2.N.guardar(pinN, k, { ...ab.estado, movs: [...ab.estado.movs, mov("sinred", H, -4, "SR")] }); t("sin red: queda aquí y pendiente", !sr.ok && sr.aqui && A2.N.hayPendiente()); nb.sinRed = false;
  const c4 = await A2.N.cargarDoc(), d4 = await A2.N.abrirDatos(k, c4); t("  al volver la red se sube", d4.subir && d4.estado.movs.some(m => m.id === "sinred"));
  A2.ls.lleno = true; nb.sinRed = true; t("sin sitio ni red: avisa", (await A2.N.guardar(pinN, k, base)).aqui === false); A2.ls.lleno = false; nb.sinRed = false;
  t("nada en claro en el dispositivo", !/MERCADONA|"SR"|deA|importe/.test(JSON.stringify(A2.mem)));
  // de una en una con el servidor
  const orden = []; nb.banco = async (b) => { orden.push("ini " + b.accion); await new Promise(r => setTimeout(r, b.accion === "estado" ? 40 : 1)); orden.push("fin " + b.accion); return {}; };
  await Promise.all([A2.N.bancoApi({ accion: "estado" }), A2.N.bancoApi({ accion: "recordatorios" })]); t("banco y avisos, de uno en uno", orden.join() === "ini estado,fin estado,ini recordatorios,fin recordatorios", orden);
  // copias y restaurar
  const buena = r.est, rota = { ...M.borrarMov(M.borrarMov(buena, buena.movs[0].id), buena.movs[1].id) }; const rr = M.restaurar(rota, buena);
  t("recuperar: vuelve lo borrado y el dinero de hoy no cambia", rr.n === 2 && rr.est.movs.length === buena.movs.length && cerca(M.saldoTotal(rr.est), M.saldoTotal(rota)), [rr.n, rr.est.movs.length, M.saldoTotal(rr.est), M.saldoTotal(rota)]);
  t("borrar uno del banco no cambia el dinero", cerca(M.saldoTotal(M.borrarMov(a, id1)), 80), M.saldoTotal(M.borrarMov(a, id1)));
  const man = { ...base, cuentas: [{ id: "c1", nombre: "Efectivo", tipo: "efectivo", saldoInicial: 50 }], movs: [mov("g", H, -8, "PAN")] }; t("en una cuenta a mano sí: borrar y recuperar un gasto", cerca(M.saldoTotal(M.borrarMov(man, "g")), 50) && cerca(M.saldoTotal(M.restaurar(M.borrarMov(man, "g"), man).est), 42));
  t("  y no se vuelve a quitar al juntar con otro equipo", M.juntar(rota, rr.est).movs.length === buena.movs.length);
  t("  recuperar dos veces no repite", M.restaurar(rr.est, buena).n === 0);
  // huchas en dos equipos, nombre de la cuenta contra saldo del banco
  const hu = { ...base, huchas: [{ id: "h", nombre: "Moto", meta: 100, aportes: [{ id: "1", fecha: H, importe: 10 }], cambio: 1 }] }; const h1 = M.poner(hu, "huchas", { ...hu.huchas[0], aportes: [...hu.huchas[0].aportes, { id: "2", fecha: H, importe: 5 }] }), h2 = M.poner(hu, "huchas", { ...hu.huchas[0], aportes: [...hu.huchas[0].aportes, { id: "3", fecha: H, importe: 7 }] });
  t("apartar en una hucha desde dos equipos suma los dos", M.estadoHucha(M.juntar(h1, h2).huchas[0]).ahorrado === 22);
  const nom = { ...a, cuentas: a.cuentas.map(c => ({ ...c, nombre: "Mi BBVA", cambio: Date.now() + 5 })) }, sal = M.aplicarBanco(a, { ...pq, cuentas: [{ ...pq.cuentas[0], saldo: 70 }] }).est; const nj = M.juntar(sal, nom); t("cambiar el nombre de la cuenta y leer el banco a la vez", nj.cuentas[0].nombre === "Mi BBVA" && cerca(M.saldoTotal(nj), 70), [nj.cuentas[0].nombre, M.saldoTotal(nj)]);
  // doblados que YA tuviera (de la versión anterior) se arreglan solos, e igual en los dos equipos
  const dob = { ...base, cuentas: [{ ...base.cuentas[0], banco: "U1", saldoInicial: 0 }], movs: [mov("aa", H, -20, "MERCADONA", { huella: "eb|U1|R1", categoria: "super", cambio: 5 }), mov("bb", H, -20, "MERCADONA", { huella: "eb|U1|R1", nota: "mía", categoria: "ocio", cambio: 9 })] };
  const s1 = M.juntar(dob, null) || dob, z1 = M.sinRepetidos(dob), z2 = M.sinRepetidos({ ...dob, movs: dob.movs.slice().reverse() }); t("los doblados de antes se juntan, con lo último que tocaste", z1.movs.length === 1 && z1.movs[0].id === "aa" && z1.movs[0].categoria === "ocio" && M.firma(z1) === M.firma(z2)); t("  y no resucitan", M.juntar(z1, dob).movs.length === 1);
  // reconectar: lo borrado tampoco vuelve; dos bancos iguales no se mezclan
  t("tras renovar el banco, lo borrado sigue borrado", !M.aplicarBanco(M.borrarMov(a, id1), pq2).est.movs.some(m => m.importe === -20));
  t("releer el mismo paquete no cambia nada", M.firma(M.aplicarBanco(a, pq).est) === M.firma(a));
  const min = (h) => { const R = Date; const ms = new R(H + "T" + h).getTime(); globalThis.Date = class extends R { constructor(...z) { z.length ? super(...z) : super(ms); } static now() { return ms; } }; try { return M.recordatorios({ ...M.estadoVacio(), ajustes: { avisoDias: 3 }, subs: [{ id: "s", nombre: "X", importe: 5, cada: "año", proximo: D(2), tipo: "gasto" }] })[0].dia; } finally { globalThis.Date = R; } };
  t("aviso que ya no llega a las 9:00 de hoy sale mañana", min("08:30:00") === H && min("10:00:00") === D(1), [min("08:30:00"), min("10:00:00")]);
  t("categorías: «Salsa bar», «media», «consumo» no engañan", M.adivinarCategoria(base, "SALSA Y PICANTE", -5) === "otros" && M.adivinarCategoria(base, "MEDIA HORA", -5) === "otros" && M.adivinarCategoria(base, "DIA RETAIL ESPAÑA", -5) === "super" && M.adivinarCategoria(base, "BAR PEPE", -5) === "comida");
  for (const [q, v] of [["1.234,56", 1234.56], ["1,234.56", 1234.56], ["12,5", 12.5], ["12.5", 12.5], ["1.234.567", 1234567], ["0.500", 0.5], ["-3,20", -3.2], ["(5)", -5], ["7-", -7], ["9 €", 9], ["1 234,50", 1234.5], [".5", .5], ["100", 100]]) if (M.aEuros(q) !== v) t("aEuros " + q, false, M.aEuros(q));
  for (const [c, q] of [["PAGO CON TARJETA MERCADONA JAEN", "Mercadona Jaen"], ["BIZUM // OTROS // ENVIADO: ANA CINE", "Bizum a Ana Cine"], ["BIZUM // RECIBIDO DE: LUIS", "Bizum de Luis"], ["PAGO CON TARJETA EN COMERCIO // 4940000000000000 REPSOL SUR", "Repsol Sur"], ["TRANSFERENCIA RECIBIDA DE EMPRESA SL", "Empresa Sl"], ["Kebab", "Kebab"], ["PAGO CON TARJETA", "Pago Con Tarjeta"], ["", "Movimiento"]]) t("concepto corto: " + (c || "(vacío)"), M.conceptoCorto(c) === q, M.conceptoCorto(c));
  { const R = Date, en = (iso, fn) => { const ms = new R(iso + "T12:00:00").getTime(); globalThis.Date = class extends R { constructor(...z) { z.length ? super(...z) : super(ms); } static now() { return ms; } }; try { return fn(); } finally { globalThis.Date = R; } };
    const g = { ...base, movs: [mov("1", "2027-01-05", -10, "a"), mov("2", "2027-01-31", -40, "b"), mov("3", "2027-02-04", -7, "c"), mov("4", "2027-02-06", 100, "d")] };
    const v1 = en("2027-02-10", () => M.vaElMes(g)), v2 = en("2027-02-28", () => M.vaElMes(g)); t("el mes a estas alturas: día 10 compara con 10 días; el último día, con el mes entero", v1.antes === 10 && v1.sale === 7 && v1.entra === 100 && v2.antes === 50, [v1.antes, v2.antes]); }
  { const mm = [0, 1, 2].map(i => mov("sp" + i, D(-3 - 30 * i), -11.99, "SPOTIFY AB")); t("no propone una suscripción que ya apuntó a mano", M.detectarSuscripciones({ ...base, movs: mm }).length === 1 && M.detectarSuscripciones({ ...base, movs: mm, subs: [{ id: "s", nombre: "Spotify", importe: 11.99, cada: "mes", proximo: D(5), tipo: "gasto" }] }).length === 0); }
  t("importes raros → no es un número", [ "abc", "", "1,2,3.4.5", "12a"].every(q => Number.isNaN(M.aEuros(q))), ["abc", "", "1,2,3.4.5", "12a"].map(q => String(M.aEuros(q))));
  fin();
}
