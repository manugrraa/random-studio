/* RandomCash (30-11): los datos y sus cuentas (saldo, mes, previsión), las categorías que aprenden y la detección de
 * suscripciones. Todo trabaja sobre el estado YA descifrado; nada de aquí sale del dispositivo.
 *
 * Estado: { v, cuentas[], movs[], subs[], reglas[], categorias[], ajustes{}, borrados{id: ms} }
 *  - mov:   { id, cuenta, fecha "AAAA-MM-DD", importe (− gasto, + ingreso), concepto, categoria, nota, origen, huella, haciaCuenta?, cambio }
 *  - sub:   { id, nombre, importe (positivo), tipo "gasto"|"ingreso", cada "mes"|"año"|"semana"|"trimestre", proximo "AAAA-MM-DD",
 *             cuenta, categoria, patron, estado "activa"|"quitar"|"cancelada", url, nota, cambio }
 *  - Cada cosa lleva «cambio» (ms): al juntar dos copias gana la más nueva; lo borrado queda en «borrados». */

export const CATEGORIAS = [
  { id: "super", nombre: "Supermercado", emoji: "🛒", color: "#4ade80", tipo: "gasto" },
  { id: "comida", nombre: "Comer fuera", emoji: "🍔", color: "#fb923c", tipo: "gasto" },
  { id: "subs", nombre: "Suscripciones", emoji: "🔁", color: "#a78bfa", tipo: "gasto" },
  { id: "transporte", nombre: "Transporte", emoji: "⛽", color: "#60a5fa", tipo: "gasto" },
  { id: "casa", nombre: "Casa y recibos", emoji: "🏠", color: "#f59e0b", tipo: "gasto" },
  { id: "compras", nombre: "Compras", emoji: "🛍️", color: "#ec4899", tipo: "gasto" },
  { id: "ocio", nombre: "Ocio", emoji: "🎮", color: "#22d3ee", tipo: "gasto" },
  { id: "trabajo", nombre: "Trabajo y equipo", emoji: "💻", color: "#94a3b8", tipo: "gasto" },
  { id: "salud", nombre: "Salud", emoji: "💊", color: "#f87171", tipo: "gasto" },
  { id: "efectivo", nombre: "Retirada de efectivo", emoji: "🏧", color: "#a3a3a8", tipo: "gasto" },
  { id: "comisiones", nombre: "Comisiones del banco", emoji: "🏦", color: "#ef4444", tipo: "gasto" },
  { id: "otros", nombre: "Otros gastos", emoji: "📦", color: "#6e6e75", tipo: "gasto" },
  { id: "youtube", nombre: "YouTube", emoji: "▶️", color: "#ef4444", tipo: "ingreso" },
  { id: "mdm", nombre: "MDM y clientes", emoji: "💼", color: "#4ade80", tipo: "ingreso" },
  { id: "bizum", nombre: "Bizum recibido", emoji: "📲", color: "#22d3ee", tipo: "ingreso" },
  { id: "ingresos", nombre: "Otros ingresos", emoji: "💶", color: "#86efac", tipo: "ingreso" },
  { id: "traspaso", nombre: "Entre mis cuentas", emoji: "🔄", color: "#6e6e75", tipo: "traspaso" },
];

/* Lo que se reconoce solo (la primera vez): palabras del concepto → categoría. Lo que él corrija se aprende (reglas). */
const SABIDAS = [
  [/netflix|spotify|disney|hbo|\bmax\b|prime video|amazon prime|dazn|movistar\+|apple\.com|icloud|google (one|storage|play)|youtube (premium|music)|adobe|canva|capcut|notion|dropbox|chatgpt|openai|anthropic|claude\.ai|midjourney|github|cloudflare|vercel|supabase|patreon|twitch|xbox|playstation|nintendo|steam|microsoft|office 365|discord|elevenlabs|vidiq|tubebuddy|epidemic/i, "subs"],
  [/mercadona|carrefour|lidl|\baldi\b|\bdia\b|eroski|alcampo|hipercor|\bconsum\b|supermercado|ahorramas|bonarea|\bspar\b/i, "super"],
  [/mcdonald|burger|kfc|telepizza|domino|glovo|just eat|uber ?eats|deliveroo|restaurante|\bbar\b|cafeteria|starbucks|taco bell|five guys|goiko|vips/i, "comida"],
  [/repsol|cepsa|\bgalp\b|\bbp\b|shell|gasolinera|petronor|renfe|\bmetro\b|\bemt\b|cabify|\buber\b|\bbolt\b|blablacar|aparcamiento|parking|peaje|\balsa\b|vueling|ryanair|iberia/i, "transporte"],
  [/endesa|iberdrola|naturgy|holaluz|\baguas?\b|canal de isabel|alquiler|comunidad|vodafone|orange|movistar|\bdigi\b|simyo|pepephone|\blowi\b|masmovil|jazztel|\bo2\b|seguro|mapfre|mutua/i, "casa"],
  [/amazon|aliexpress|shein|zara|primark|decathlon|el corte ingles|mediamarkt|pccomponentes|fnac|ikea|temu|wallapop/i, "compras"],
  [/farmacia|clinica|dentista|hospital|optica|fisio/i, "salud"],
  [/cajero|reintegro|retirada|disposicion efectivo|\batm\b/i, "efectivo"],
  [/comision|mantenimiento cuenta|cuota tarjeta|intereses deudores/i, "comisiones"],
  [/\bcines?\b|yelmo|cinesa|kinepolis|entradas|ticketmaster|gimnasio|gym|basic ?fit|mcfit|holmes place|padel|fifa|steam/i, "ocio"],
];

export const hoy = () => fechaISO(new Date());
export function fechaISO(d) { const p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); }
export const aFecha = (s) => { const [a, m, d] = String(s).split("-").map(Number); return new Date(a, (m || 1) - 1, d || 1); };
export const diasEntre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 86400000);
/** n días después (o antes) de una fecha, por calendario: con 86.400.000 ms el cambio de hora de marzo se comía un día. */
export function masDias(f, n) { const d = aFecha(f); d.setDate(d.getDate() + n); return fechaISO(d); }
/** A céntimos justos: sumar 0,1 diez veces da 0,9999999 y sin esto salían «−0,00 €» y huchas llenas que no lo estaban. */
export const cent = (n) => { const x = Math.round((Number(n) || 0) * 100) / 100; return x === 0 ? 0 : x; };
/** Un importe escrito por él o que viene en un CSV → número (NaN si no lo es). Vale «1.234,56», «1,234.56», «12.50» (el punto
 *  del teclado del PC: antes se leía 1250 €), «1.234» (mil doscientos), «−5», «5-», «(5)» y «5 €». */
export function aEuros(v) {
  if (typeof v === "number") return v;
  let t = String(v == null ? "" : v).replace(/[\u2212\u2013\u2014]/g, "-").replace(/[€\s\u00a0\u202f'’]|EUR/gi, "");
  if (!t) return NaN;
  const neg = /^\(.*\)$/.test(t) || /^-|-$/.test(t); t = t.replace(/[()+-]/g, "");
  const c = t.lastIndexOf(","), p = t.lastIndexOf(".");
  if (c >= 0 && p >= 0) t = c > p ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (c >= 0) t = t.indexOf(",") === c ? t.replace(",", ".") : t.replace(/,/g, "");
  else if (p >= 0 && (t.indexOf(".") !== p || /^[1-9]\d{0,2}\.\d{3}$/.test(t))) t = t.replace(/\./g, "");
  const n = /^\d*\.?\d*$/.test(t) && /\d/.test(t) ? Number(t) : NaN;
  return neg ? -n : n;
}
/** Huella corta (53 bits) para identificadores que salen iguales en todos sus equipos. */
export function corta(t) {
  let a = 0xdeadbeef, b = 0x41c6ce57; const s = String(t);
  for (let i = 0; i < s.length; i++) { const ch = s.charCodeAt(i); a = Math.imul(a ^ ch, 2654435761); b = Math.imul(b ^ ch, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
export const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
export const euros = (n, oculto) => oculto ? "•••• €" : (Number(n) || 0).toLocaleString("es-ES", { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const eurosCorto = (n, oculto) => oculto ? "•••" : (Math.abs(n) >= 1000 ? (n / 1000).toLocaleString("es-ES", { maximumFractionDigits: 1 }) + " k€" : Math.round(n).toLocaleString("es-ES") + " €");

export function estadoVacio() {
  return { v: 1, cuentas: [], movs: [], subs: [], reglas: [], categorias: CATEGORIAS.map(c => ({ ...c })), ajustes: { creada: hoy(), avisoDias: 3 }, borrados: {} };
}

/** El «nombre» de un comercio para agrupar y aprender: sin fechas, números de tarjeta, referencias ni palabras de relleno. */
export function claveConcepto(t) {
  return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\b(pago|compra|cargo|recibo|adeudo|transferencia|en|de|del|la|el|con|tarj(eta)?|card|ref(erencia)?|n[oº]|num|sepa|cuota|bizum|enviado|recibido|a favor|devolucion)\b/g, " ")
    .replace(/\d{2}[\/.-]\d{2}([\/.-]\d{2,4})?/g, " ").replace(/\*+\d+|\d{4,}|x{4,}\d*/g, " ")
    .replace(/\b(?=\w*\d)[a-z0-9]{4,}\b/g, " ")          // referencias con letras y números (P2F3A1B2C3)
    .replace(/[^a-z ]+/g, " ").replace(/\s+/g, " ").trim().split(" ").filter(w => w.length > 1).slice(0, 3).join(" ");
}

/** El concepto como se lee: «PAGO CON TARJETA MERCADONA JAEN» → «Mercadona Jaen», «BIZUM // OTROS // ENVIADO: ANA CINE» → «Bizum a Ana
 *  Cine». Lo que escribió él se queda tal cual. En la ficha se ve siempre el concepto entero. */
export function conceptoCorto(t) {
  const c = String(t || "").replace(/\s+/g, " ").trim(); if (!c) return "Movimiento";
  if (c !== c.toUpperCase()) return c;
  const bonito = (x) => x.toLowerCase().replace(/(^|[\s(&/-])([a-zñáéíóúü])/g, (m, a, b) => a + b.toUpperCase());
  const p = c.split(/\s*\/\/\s*/).filter(Boolean), ult = p[p.length - 1];
  if (/^BIZUM/.test(c)) { const m = ult.match(/^(ENVIADO|RECIBIDO)(?: (?:A|DE))?\s*:?\s*(.*)$/); return m ? "Bizum " + (m[1] === "ENVIADO" ? "a " : "de ") + (bonito(m[2]) || "alguien") : p.length > 1 ? "Bizum · " + bonito(ult) : bonito(c); }
  const PREF = /^(PAGO CON TARJETA|COMPRA CON TARJETA|COMPRA TARJ\w*|PAGO TARJ\w*|TRANSFERENCIA (RECIBIDA|REALIZADA|EMITIDA|INMEDIATA)|TRANSFERENCIA|ADEUDO|RECIBO|CARGO|COMPRA|PAGO)\b\s*(DE|DEL|EN|A|POR)?\b\s*:?\s*/;
  const x = (p.length > 1 && PREF.test(p[0]) ? ult : c).replace(PREF, "").replace(/\b[\dX*]{6,}\b/g, "").replace(/\s+/g, " ").trim();
  return bonito(x.length >= 3 ? x : c);
}

/** Categoría para un movimiento nuevo: primero lo que él enseñó (reglas), luego lo sabido, luego por el signo. */
export function adivinarCategoria(est, concepto, importe) {
  const k = claveConcepto(concepto);
  const r = k && (est.reglas || []).find(x => x.patron === k);
  if (r) return r.categoria;
  const t = String(concepto || "");
  if (/bizum/i.test(t)) return importe >= 0 ? "bizum" : "otros";
  if (/traspaso|transferencia entre|a mi cuenta|de mi cuenta/i.test(t)) return "traspaso";
  if (importe > 0) return /google|youtube|adsense/i.test(t) ? "youtube" : "ingresos";
  for (const [re, c] of SABIDAS) if (re.test(t)) return c;
  return "otros";
}

/** Él corrigió la categoría de un movimiento: se aprende para los que vengan (y se aplica a los iguales sin tocar a mano). */
export function aprender(est, mov, categoria) {
  const k = claveConcepto(mov.concepto);
  const ahora = Date.now();
  const reglas = k ? [...(est.reglas || []).filter(r => r.patron !== k), { patron: k, categoria, cambio: ahora }] : est.reglas;
  const movs = est.movs.map(m => m.id === mov.id ? { ...m, categoria, aMano: true, cambio: ahora }
    : (k && !m.aMano && claveConcepto(m.concepto) === k && m.categoria !== categoria ? { ...m, categoria, cambio: ahora } : m));
  return { ...est, reglas, movs };
}

export const catDe = (est, id) => (est.categorias || CATEGORIAS).find(c => c.id === id) || CATEGORIAS.find(c => c.id === "otros");
export const esTraspaso = (est, m) => m.categoria === "traspaso" || !!m.haciaCuenta;

// ------------------------------------------------------------------ saldos y meses
const vivos = (l) => (l || []).filter(x => !x.borrado);
export function saldoCuenta(est, cuentaId) {
  const c = est.cuentas.find(x => x.id === cuentaId);
  return cent((Number(c && c.saldoInicial) || 0) + vivos(est.movs).filter(m => m.cuenta === cuentaId).reduce((a, m) => a + Number(m.importe || 0), 0));
}
export const saldoTotal = (est) => cent(vivos(est.cuentas).filter(c => !c.fuera).reduce((a, c) => a + saldoCuenta(est, c.id), 0));

/** Lo que entró y salió en un mes («AAAA-MM»), sin contar lo que pasa entre sus cuentas. */
export function resumenMes(est, mes) {
  let entra = 0, sale = 0; const porCat = {};
  for (const m of vivos(est.movs)) {
    if (!m.fecha.startsWith(mes) || esTraspaso(est, m)) continue;
    const v = Number(m.importe) || 0;
    if (v >= 0) entra += v; else { sale += -v; porCat[m.categoria] = (porCat[m.categoria] || 0) - v; }
  }
  for (const k of Object.keys(porCat)) porCat[k] = cent(porCat[k]);
  return { entra: cent(entra), sale: cent(sale), neto: cent(entra - sale), porCat };
}
export const mesDe = (f) => String(f).slice(0, 7);
export function mesesAtras(n) { const out = []; const d = new Date(); d.setDate(1); for (let i = n - 1; i >= 0; i--) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(fechaISO(x).slice(0, 7)); } return out; }
export const nombreMes = (mes, largo) => aFecha(mes + "-01").toLocaleDateString("es-ES", largo ? { month: "long", year: "numeric" } : { month: "short" });

/** Orden de verdad: por fecha y, dentro del día, como lo dio el banco (seq); lo retenido, al final del día. */
export const ordenReal = (a, b) => a.fecha.localeCompare(b.fecha) || ((a.pendiente ? 1 : 0) - (b.pendiente ? 1 : 0)) || ((Number(a.seq) || 0) - (Number(b.seq) || 0));
/** La evolución del dinero total para la gráfica: un punto por MOVIMIENTO (varios el mismo día), así se ven los picos de
 *  dentro del día (cobras y gastas por la tarde: el pico sale). El último del día es como acabó. */
export function evolucion(est) {
  const ms = vivos(est.movs).filter(m => { const c = est.cuentas.find(x => x.id === m.cuenta); return c && !c.fuera && !c.borrado; }).sort(ordenReal);
  let s = vivos(est.cuentas).filter(c => !c.fuera).reduce((a, c) => a + (Number(c.saldoInicial) || 0), 0);
  if (!ms.length) return [{ fecha: hoy(), saldo: s }];
  const pts = [{ fecha: masDias(ms[0].fecha, -1), saldo: s }];
  for (const m of ms) { s += Number(m.importe) || 0; pts.push({ fecha: m.fecha, saldo: Math.round(s * 100) / 100 }); }
  if (pts[pts.length - 1].fecha !== hoy()) pts.push({ fecha: hoy(), saldo: Math.round(s * 100) / 100 });
  return pts;
}
/** Lo retenido ahora (pagos con tarjeta aún sin cobrar): ya cuenta como gastado. */
export const retenido = (est) => cent(vivos(est.movs).filter(m => m.pendiente).reduce((a, m) => a - (Number(m.importe) || 0), 0));
/** La lista como se enseña: lo más nuevo arriba, y dentro del día en el orden de verdad. */
export const nuevosArriba = (l) => l.slice().sort((a, b) => ordenReal(b, a));

// ------------------------------------------------------------------ suscripciones y lo que viene
const PASOS = { semana: { d: 7 }, mes: { m: 1 }, trimestre: { m: 3 }, año: { m: 12 } };
export function siguiente(fecha, cada) {
  const p = PASOS[cada] || PASOS.mes, d = aFecha(fecha);
  if (p.d) d.setDate(d.getDate() + p.d);
  else { const dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + p.m); const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(dia, ult)); }
  return fechaISO(d);
}
export const alMes = (s) => ({ semana: 52 / 12, mes: 1, trimestre: 1 / 3, año: 1 / 12 }[s.cada] || 1) * (Number(s.importe) || 0);
export const subsActivas = (est) => vivos(est.subs).filter(s => s.estado !== "cancelada");

/** Pone al día la fecha del próximo cobro de cada suscripción (si ya pasó, salta a la siguiente). */
export function proximoReal(s) { const base = s.proximo || hoy(), h = hoy(); for (let k = 0; k < 1500; k++) { const f = vencimientoK(base, s.cada, k); if (f >= h) return f; } return h; }

/** Los cobros y cobros que vienen entre hoy y «hasta» (incluido), de las suscripciones y fijos. */
export function cobrosHasta(est, hasta) {
  const out = [];
  for (const s of subsActivas(est)) {
    const base = s.proximo || hoy(), h = hoy();
    for (let k = 0; k < 1500; k++) { const f = vencimientoK(base, s.cada, k); if (f > hasta) break; if (f >= h) out.push({ fecha: f, sub: s, importe: s.tipo === "ingreso" ? Number(s.importe) : -Number(s.importe) }); }
  }
  return out.sort((a, b) => a.fecha.localeCompare(b.fecha));
}
export function finDeMes() { const d = new Date(); return fechaISO(new Date(d.getFullYear(), d.getMonth() + 1, 0)); }
export function enDias(n) { const d = new Date(); d.setDate(d.getDate() + n); return fechaISO(d); }

/** «Puedes gastar»: el saldo menos lo que aún se va a cobrar este mes (y más lo que aún va a entrar de fijo). */
export function puedesGastar(est) {
  const pend = cobrosHasta(est, finDeMes()).filter(c => !cobradoYa(est, c.sub, c.fecha));
  return cent(saldoTotal(est) + pend.reduce((a, c) => a + c.importe, 0));
}
/** ¿Ese cobro de la suscripción (o ese ingreso) ya está hecho? Ver `pagoDe`. */
export function cobradoYa(est, s, fecha) { return !!pagoDe(est, s, fecha); }
export function prevision(est, dias) {
  const fin = enDias(dias);
  return cent(saldoTotal(est) + cobrosHasta(est, fin).filter(c => !cobradoYa(est, c.sub, c.fecha)).reduce((a, c) => a + c.importe, 0));
}

/** Busca entre los movimientos los cobros que se repiten (mensual, anual, semanal…) y aún no son suscripción. */
export function detectarSuscripciones(est) {
  const yaPatron = new Set(vivos(est.subs).map(s => s.patron).filter(Boolean));
  const descartadas = new Set((est.ajustes && est.ajustes.noSubs) || []);
  const grupos = {};
  for (const m of vivos(est.movs)) {
    if (m.importe >= 0 || m.pendiente || esTraspaso(est, m) || m.categoria === "efectivo") continue;
    const k = claveConcepto(m.concepto); if (!k || k.length < 3) continue;
    (grupos[k] = grupos[k] || []).push(m);
  }
  // las que apuntó a mano (sin patrón) también cuentan: no se le vuelve a proponer Spotify si ya la tiene
  const aMano = vivos(est.subs).filter(s => !s.patron && s.tipo !== "ingreso").map(s => ({ imp: Number(s.importe) || 0, pal: palabrasDe(s.nombre) })), textoDe = (m) => " " + normTxt(m.concepto) + " ";
  const out = [];
  for (const [k, ms] of Object.entries(grupos)) {
    if (ms.length < 2 || yaPatron.has(k) || descartadas.has(k)) continue;
    if (aMano.some(s => ms.some(m => s.pal.some(p => textoDe(m).includes(" " + p + " ")) && Math.abs(-m.importe - s.imp) <= Math.max(1, s.imp * 0.25)))) continue;
    ms.sort((a, b) => a.fecha.localeCompare(b.fecha));
    const saltos = ms.slice(1).map((m, i) => diasEntre(ms[i].fecha, m.fecha)).filter(d => d > 2);
    if (!saltos.length) continue;
    const med = saltos.slice().sort((a, b) => a - b)[Math.floor(saltos.length / 2)];
    const cada = med >= 6 && med <= 8 ? "semana" : med >= 26 && med <= 35 ? "mes" : med >= 85 && med <= 95 ? "trimestre" : med >= 350 && med <= 380 ? "año" : null;
    if (!cada) continue;
    const imps = ms.map(m => -m.importe), ult = ms[ms.length - 1];
    const parecidos = imps.filter(v => Math.abs(v - imps[imps.length - 1]) <= Math.max(1.5, imps[imps.length - 1] * 0.2)).length;
    if (parecidos < Math.max(2, Math.ceil(ms.length * 0.6))) continue;
    const sabida = SABIDAS[0][0].test(ult.concepto);
    out.push({ patron: k, nombre: nombreBonito(ult.concepto), importe: -ult.importe, cada, ultimo: ult.fecha, proximo: siguiente(ult.fecha, cada), cuenta: ult.cuenta,
      categoria: sabida ? "subs" : ult.categoria, veces: ms.length, confianza: sabida ? "alta" : ms.length >= 3 ? "alta" : "media" });
  }
  return out.sort((a, b) => (b.confianza === "alta") - (a.confianza === "alta") || b.importe - a.importe);
}
export function nombreBonito(concepto) {
  const k0 = claveConcepto(concepto) || String(concepto || "").slice(0, 24);
  const k = k0.split(" ").filter(w => !/^(com|es|net|spain|espana|sl|sa|sau|subscription|suscripcion|payment|eu|ltd|inc|telecom|services?)$/.test(w)).join(" ") || k0;
  return k.split(" ").map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

/** Avisos de las suscripciones: subida de precio, cobro repetido, cobro cerca. */
export function avisosSubs(est) {
  const out = [];
  for (const s of subsActivas(est)) {
    if (!s.patron) continue;
    const ms = vivos(est.movs).filter(m => m.importe < 0 && claveConcepto(m.concepto) === s.patron).sort((a, b) => a.fecha.localeCompare(b.fecha));
    if (ms.length >= 2) {
      const a = -ms[ms.length - 2].importe, b = -ms[ms.length - 1].importe;
      if (b > a * 1.02 && b - a >= 0.5) out.push({ tipo: "sube", sub: s, texto: s.nombre + " ha subido de " + euros(a) + " a " + euros(b) });
      const [x, y] = ms.slice(-2);
      if (diasEntre(x.fecha, y.fecha) <= 5 && Math.abs(x.importe - y.importe) < 0.01 && s.cada !== "semana") out.push({ tipo: "doble", sub: s, texto: s.nombre + ": dos cobros iguales en " + diasEntre(x.fecha, y.fecha) + " días (¿cobro repetido?)" });
    }
    const p = proximoReal(s), dias = diasEntre(hoy(), p);
    if (s.tipo !== "ingreso" && dias >= 0 && dias <= ((est.ajustes && est.ajustes.avisoDias) || 3) && !cobradoYa(est, s, p)) out.push({ tipo: "pronto", sub: s, texto: s.nombre + " cobra " + (dias === 0 ? "hoy" : dias === 1 ? "mañana" : "en " + dias + " días") + ": " + euros(s.importe) });
    if (s.prueba && s.prueba >= hoy() && diasEntre(hoy(), s.prueba) <= 5) out.push({ tipo: "prueba", sub: s, texto: "La prueba gratis de " + s.nombre + " acaba " + (diasEntre(hoy(), s.prueba) === 0 ? "hoy" : "en " + diasEntre(hoy(), s.prueba) + " días") });
  }
  return out;
}

// ------------------------------------------------------------------ juntar dos copias (este dispositivo y la nube)
export function juntar(a, b) {
  if (!a) return b; if (!b) return a;
  const borrados = { ...(a.borrados || {}), ...(b.borrados || {}) };
  for (const [k, v] of Object.entries(b.borrados || {})) borrados[k] = Math.max(v, (a.borrados || {})[k] || 0);
  const lista = (x, y, mezcla) => {
    const m = new Map();
    for (const it of [...(x || []), ...(y || [])]) { const k = it.id || it.patron; const o = m.get(k); const g = !o || (it.cambio || 0) > (o.cambio || 0) ? it : o; m.set(k, o && mezcla ? mezcla(g, g === it ? o : it) : g); }
    return [...m.values()].filter(it => !(borrados[it.id || it.patron] && borrados[it.id || it.patron] >= (it.cambio || 0)));
  };
  // el dinero de partida de una cuenta lo cambia el banco solo: gana el último, sin llevarse por delante el nombre que él puso en otro equipo
  const deSaldo = (c) => c.saldoCambio || 0;
  const cuenta = (gana, otra) => deSaldo(otra) > deSaldo(gana) ? { ...gana, saldoInicial: otra.saldoInicial, saldoCambio: deSaldo(otra) } : gana;
  // lo apartado en una hucha desde el móvil y desde el PC se suma (cada aporte con su id)
  const hucha = (gana, otra) => { const ids = new Set((gana.aportes || []).map(x => x.id)); const mas = (otra.aportes || []).filter(x => x.id && !ids.has(x.id)); return mas.length ? { ...gana, aportes: [...(gana.aportes || []), ...mas].sort((p, q) => String(p.fecha).localeCompare(String(q.fecha)) || String(p.id).localeCompare(String(q.id))) } : gana; };
  const cats = lista(a.categorias, b.categorias);
  return sinRepetidos({ ...b, ...a, v: 1, cuentas: lista(a.cuentas, b.cuentas, cuenta), movs: lista(a.movs, b.movs), subs: lista(a.subs, b.subs),
    reglas: lista((a.reglas || []).map(r => ({ ...r, id: "r:" + r.patron })), (b.reglas || []).map(r => ({ ...r, id: "r:" + r.patron }))).map(({ id, ...r }) => r),
    categorias: cats.length ? cats : CATEGORIAS.map(c => ({ ...c })),
    ajustes: (a.ajustes && b.ajustes) ? ((a.ajustes.cambio || 0) >= (b.ajustes.cambio || 0) ? a.ajustes : b.ajustes) : (a.ajustes || b.ajustes), borrados,
    // (fase 3) huchas por id; presupuestos enteros, gana la copia que los cambió la última
    huchas: lista(a.huchas, b.huchas, hucha),
    ...((a.presupuestosCambio || 0) >= (b.presupuestosCambio || 0) ? { presupuestos: a.presupuestos || {}, presupuestosCambio: a.presupuestosCambio || 0 } : { presupuestos: b.presupuestos || {}, presupuestosCambio: b.presupuestosCambio || 0 }) });
}
/** (22-12) El móvil y el PC abiertos a la vez leían el mismo paquete del BBVA y cada uno apuntaba los movimientos con su id: al
 *  juntarse salían DOBLES. Lo mismo del banco (misma referencia) o del mismo Excel es un solo movimiento; se queda el id más
 *  antiguo con lo último que él cambió. Sale igual en todos los equipos. Con las cuentas del banco, igual. */
export function sinRepetidos(est) {
  let cuentas = est.cuentas || [], movs = est.movs || [], subs = est.subs || []; const borrados = { ...(est.borrados || {}) };
  const porUid = {}, cambia = {};
  for (const c of cuentas.filter(x => x.banco && !x.borrado).sort((p, q) => String(p.id).localeCompare(String(q.id)))) { const o = porUid[c.banco]; if (!o) porUid[c.banco] = c; else { cambia[c.id] = o.id; borrados[c.id] = Math.max(borrados[c.id] || 0, c.cambio || 0, 1); } }
  const hayCuentas = Object.keys(cambia).length > 0;
  if (hayCuentas) {
    const mover = (l) => l.map(x => cambia[x.cuenta] ? { ...x, cuenta: cambia[x.cuenta], cambio: (x.cambio || 0) + 1 } : x);
    cuentas = cuentas.filter(c => !cambia[c.id]); movs = mover(movs); subs = mover(subs);
  }
  const claves = (m) => [m.huellaBanco, m.huella].filter(Boolean), duenio = new Map(), quita = new Set(), nuevo = new Map();
  for (const m of movs.filter(x => !x.borrado && !x.pendiente && (x.huella || x.huellaBanco)).sort((p, q) => String(p.id).localeCompare(String(q.id)))) {
    const ks = claves(m), k = ks.find(x => duenio.has(x));
    if (!k) { for (const x of ks) duenio.set(x, m.id); nuevo.set(m.id, m); continue; }
    const o = nuevo.get(duenio.get(k)), gana = (m.cambio || 0) > (o.cambio || 0) ? m : o, otro = gana === m ? o : m, cambio = Math.max(m.cambio || 0, o.cambio || 0) + 1;
    const huella = [o.huella, m.huella].find(h => h && !h.startsWith("eb|")) || o.huella || m.huella, hb = [o.huellaBanco, m.huellaBanco, o.huella, m.huella].find(h => h && h.startsWith("eb|"));
    const x = { ...otro, ...gana, id: o.id, huella, ...(hb && hb !== huella ? { huellaBanco: hb } : {}), cambio };
    nuevo.set(o.id, x); quita.add(m.id); borrados[m.id] = Math.max(borrados[m.id] || 0, cambio); for (const h of claves(x)) duenio.set(h, o.id);
  }
  if (quita.size) movs = movs.filter(m => !quita.has(m.id)).map(m => nuevo.get(m.id) || m);
  if (!hayCuentas && !quita.size) return { ...est, movs: nuevosArriba(movs) };
  return { ...est, cuentas, subs, movs: nuevosArriba(movs), borrados };
}
/** Lo que distingue dos copias (qué hay y cuándo cambió): si es igual, no hace falta volver a subir nada. */
export function firma(est) {
  const l = (x) => (x || []).map(i => (i.id || i.patron) + ":" + (i.cambio || 0) + (i.saldoCambio ? "s" + i.saldoCambio : "") + (i.aportes ? "a" + i.aportes.length : "")).sort().join(",");
  return [l(est.cuentas), l(est.movs), l(est.subs), l(est.reglas), l(est.categorias), l(est.huchas), (est.ajustes && est.ajustes.cambio) || 0, est.presupuestosCambio || 0, Object.entries(est.borrados || {}).map(([k, v]) => k + ":" + v).sort().join(",")].join("|");
}
export function borrar(est, clave, id) {
  return { ...est, [clave]: (est[clave] || []).filter(x => x.id !== id), borrados: { ...(est.borrados || {}), [id]: Date.now() } };
}
// (la del banco, solo por su referencia: el identificador de la cuenta cambia al renovar el permiso)
const lapida = (huella) => "h:" + corta(String(huella).startsWith("eb|") ? "eb|" + huella.slice(huella.indexOf("|", 3) + 1) : huella);
export const enterrado = (est, huella) => !!(est.borrados || {})[lapida(huella)];
/** Borra un movimiento y apunta su huella: el banco se relee 10 días atrás y, sin esto, lo borrado volvía a las horas. */
export function borrarMov(est, id) {
  const m = (est.movs || []).find(x => x.id === id), e = borrar(est, "movs", id), ahora = Date.now();
  const hs = m && !m.pendiente ? [m.huella, m.huellaBanco].filter(Boolean) : [];
  for (const h of hs) e.borrados[lapida(h)] = ahora;
  // el dinero de una cuenta del BBVA lo dice el banco: quitar de la lista un movimiento suyo no lo cambia
  if (hs.some(h => h.startsWith("eb|"))) e.cuentas = e.cuentas.map(c => c.id === m.cuenta && c.banco ? { ...c, saldoInicial: cent((Number(c.saldoInicial) || 0) + Number(m.importe || 0)), saldoCambio: ahora } : c);
  return e;
}
export function olvidarReglas(est) {
  const borrados = { ...(est.borrados || {}) }, ahora = Date.now();
  for (const r of est.reglas || []) borrados["r:" + r.patron] = ahora;
  return { ...est, reglas: [], borrados };
}
/** Recupera de una copia antigua lo que ahora falta (aunque se borrara) sin tocar lo que hay: { est, n }. */
export function restaurar(est, copia) {
  const borrados = { ...(est.borrados || {}) }, ahora = Date.now(); let n = 0; const e = { ...est };
  for (const k of ["cuentas", "movs", "subs", "huchas"]) {
    const hay = new Set((est[k] || []).map(x => x.id)), huellas = k === "movs" ? new Set((est.movs || []).flatMap(m => [m.huella, m.huellaBanco]).filter(Boolean)) : null;
    const vuelven = (copia[k] || []).filter(x => !x.borrado && !x.pendiente && !hay.has(x.id) && !(huellas && [x.huella, x.huellaBanco].some(h => h && huellas.has(h))) && !(k === "cuentas" && x.banco && (est.cuentas || []).some(c => c.banco === x.banco)));
    for (const x of vuelven) { delete borrados[x.id]; for (const h of [x.huella, x.huellaBanco]) if (h) delete borrados[lapida(h)]; }
    n += vuelven.length; e[k] = [...(est[k] || []), ...vuelven.map(x => ({ ...x, cambio: Math.max(ahora, ((est.borrados || {})[x.id] || 0) + 1) }))];
  }
  // un movimiento de una cuenta del banco que ya existía con otro id: a la cuenta de ahora
  const vivas = new Set(e.cuentas.map(c => c.id)), aCual = {}; for (const c of copia.cuentas || []) if (!vivas.has(c.id) && c.banco) { const o = e.cuentas.find(x => x.banco === c.banco); if (o) aCual[c.id] = o.id; }
  e.movs = nuevosArriba(e.movs.map(m => aCual[m.cuenta] ? { ...m, cuenta: aCual[m.cuenta] } : m));
  // en una cuenta del banco, recuperar movimientos no cambia el dinero de hoy (lo dice el banco)
  e.cuentas = e.cuentas.map(c => { const antes = (est.cuentas || []).find(x => x.id === c.id); if (!antes || !c.banco) return c; const dif = cent(saldoCuenta(e, c.id) - saldoCuenta(est, c.id)); return dif ? { ...c, saldoInicial: cent((Number(c.saldoInicial) || 0) - dif), saldoCambio: ahora } : c; });
  return { est: { ...e, borrados }, n };
}
export function poner(est, clave, obj) {
  const it = { ...obj, id: obj.id || nuevoId(), cambio: Date.now() };
  const l = est[clave] || [], hay = l.some(x => x.id === it.id);
  return { ...est, [clave]: hay ? l.map(x => x.id === it.id ? it : x) : [it, ...l] };
}

// ------------------------------------------------------------------ (fase 2) lo que llega del BBVA por el servidor
/** Mete lo leído del banco: cada cuenta del banco con su cuenta de RandomCash (la enlaza la primera vez), los movimientos
 *  nuevos (sin repetir los que ya entraron por el Excel o a mano: misma cuenta, mismo importe y ±3 días) y el saldo del banco. */
export function aplicarBanco(est, datos) {
  let e = { ...est, cuentas: est.cuentas.slice(), movs: est.movs.slice() };
  let nuevos = 0, emparejados = 0;
  const ahora = Date.now(), uids = new Set((datos.cuentas || []).map(x => x.uid));
  const ponCuenta = (c) => { e.cuentas = e.cuentas.map(x => x.id === c.id ? c : x); return c; };
  for (const bc of datos.cuentas || []) {
    let c = e.cuentas.find(x => !x.borrado && x.banco === bc.uid);
    if (!c) {
      // (22-12) al renovar el permiso (cada 180 días) o reconectar, el banco da OTRO identificador a la misma cuenta: se
      // reconoce por el final del IBAN (o porque es la única) en vez de crear otra «BBVA» con todo repetido
      const sueltas = e.cuentas.filter(x => !x.borrado && x.banco && !uids.has(x.banco)), fin4 = String(bc.iban || "").replace(/\D/g, "").slice(-4);
      const misma = fin4 ? sueltas.find(x => String(x.iban || "").replace(/\D/g, "").slice(-4) === fin4) || sueltas.find(x => !x.iban && String(x.nombre).includes(fin4)) : null;
      c = misma || (sueltas.length === 1 && !sueltas[0].iban && (datos.cuentas || []).length === 1 ? sueltas[0] : null);
      if (!c) {
        // la primera vez: la cuenta «BBVA» que ya tenga (sin enlazar); si no, una nueva
        const libres = e.cuentas.filter(x => !x.borrado && !x.banco && x.tipo === "banco");
        c = libres.find(x => /bbva/i.test(x.nombre)) || (libres.length === 1 ? libres[0] : null);
      }
      if (c) c = ponCuenta({ ...c, banco: bc.uid, cambio: ahora });
      else { c = { id: "cta:" + corta(bc.uid), nombre: "BBVA" + (bc.iban ? " " + bc.iban : ""), tipo: "banco", color: "#22C55E", saldoInicial: 0, banco: bc.uid, cambio: ahora }; e.cuentas = [c, ...e.cuentas.filter(x => x.id !== c.id)]; }
    }
    if (bc.iban && c.iban !== bc.iban) c = ponCuenta({ ...c, iban: bc.iban, cambio: ahora });
    // lo que ya está del banco en esta cuenta, por su referencia (vale aunque el identificador de la cuenta haya cambiado)
    const deBanco = (x) => [x.huella, x.huellaBanco].find(h => String(h || "").startsWith("eb|")), ref = (h) => h.slice(h.indexOf("|", 3) + 1);
    const yaEsta = new Map(), poner1 = (x) => yaEsta.set(ref(deBanco(x)), x.id); for (const x of e.movs) if (x.cuenta === c.id && !x.borrado && deBanco(x)) poner1(x);
    const suyos = (datos.movs || []).filter(x => x.cuenta === bc.uid && !x.pendiente);
    // dos pagos iguales el mismo día sin referencia del banco (dos cafés): son dos, no uno repetido
    const veces = {}, deDia = {}; const lista = suyos.slice().sort((p, q) => p.fecha.localeCompare(q.fecha) || (Number(p.seq) || 0) - (Number(q.seq) || 0)).map(m => {
      const v = String(m.id).startsWith(m.fecha + "|") ? (veces[m.id] = (veces[m.id] || 0) + 1) : 1, seq = m.seq != null ? (deDia[m.fecha] = (deDia[m.fecha] || 0) + 1) : null;
      return { ...m, id: v > 1 ? m.id + "|" + v : String(m.id), seq }; });
    const usados = new Set(), emparejar = new Map();
    // ¿ya estaba (del Excel, apuntado a mano o leído con una sesión anterior del banco)? se empareja con el más cercano en fecha
    const candidatos = e.movs.filter(x => !x.borrado && !x.pendiente && x.cuenta === c.id && !(deBanco(x) || "").startsWith("eb|" + bc.uid + "|"));
    const idsDelPaquete = new Set(lista.map(m => m.id));
    for (const dias of [0, 1, 2, 3]) for (const m of lista) {
      if (yaEsta.has(m.id) || emparejar.has(m.id) || enterrado(est, "eb|" + bc.uid + "|" + m.id)) continue;
      const igual = candidatos.find(x => !usados.has(x.id) && Math.abs(x.importe - m.importe) < 0.005 && Math.abs(diasEntre(x.fecha, m.fecha)) === dias
        && (!deBanco(x) || (dias === 0 && !idsDelPaquete.has(ref(deBanco(x))) && claveConcepto(x.concepto) === claveConcepto(m.concepto))));
      if (igual) { usados.add(igual.id); emparejar.set(m.id, igual.id); }
    }
    for (const m of lista) {
      const huella = "eb|" + bc.uid + "|" + m.id, extra = { ...(m.seq != null ? { seq: m.seq } : {}), ...(m.saldoTras != null ? { saldoTras: m.saldoTras } : {}) };
      const ya = yaEsta.get(m.id);
      // ya estaba: solo el orden del día. Sin tocar «cambio»: antes cada lectura pisaba lo que él hubiera cambiado en otro equipo
      if (ya) { const i = e.movs.findIndex(x => x.id === ya), x = e.movs[i]; if (Object.keys(extra).some(k => x[k] !== extra[k])) e.movs[i] = { ...x, ...extra }; continue; }
      if (enterrado(est, huella)) continue;        // lo borró él
      const par = emparejar.get(m.id);
      if (par) { e.movs = e.movs.map(x => x.id === par ? { ...x, huellaBanco: huella, ...extra, cambio: ahora } : x); emparejados++; continue; }
      // (1-12) un retenido apuntado A MANO se va solo cuando el banco cobra ese mismo importe (hasta 15 días después)
      const mano = e.movs.find(x => x.pendiente && !String(x.id).startsWith("pend:") && x.cuenta === c.id && Math.abs(x.importe - m.importe) < 0.005 && diasEntre(x.fecha, m.fecha) >= -2 && diasEntre(x.fecha, m.fecha) <= 15);
      if (mano) { e.movs = e.movs.filter(x => x.id !== mano.id); e.borrados = { ...(e.borrados || {}), [mano.id]: ahora }; }
      const texto = m.contraparte && !m.concepto.toLowerCase().includes(m.contraparte.toLowerCase()) ? m.concepto + " · " + m.contraparte : m.concepto;
      const cat = adivinarCategoria(e, texto, m.importe);
      const n = { id: "eb:" + corta(huella), cuenta: c.id, fecha: m.fecha, importe: m.importe, concepto: texto, nota: (mano && mano.nota) || "", categoria: cat === "otros" && mano && mano.categoria ? mano.categoria : cat, origen: "banco", huella,
        ...(mano && mano.sub ? { sub: mano.sub, subFecha: mano.subFecha } : {}), ...extra, cambio: ahora };
      e.movs.push(n); poner1(n);
      nuevos++;
    }
    // (1-12) LO RETENIDO: lo que el banco tiene pendiente de cobrar ya está gastado. Se apunta como movimiento «retenido» y,
    // cuando el banco lo cobra de verdad, deja de estar pendiente y se quita (entra el movimiento de verdad). Si el banco
    // retiene más de lo que lista, la diferencia va en un «Retenido por el banco».
    if (datos.conPendientes) {
      const quiero = new Map();
      for (const m of (datos.movs || []).filter(x => x.cuenta === bc.uid && x.pendiente)) {
        const texto = m.contraparte && !m.concepto.toLowerCase().includes(m.contraparte.toLowerCase()) ? m.concepto + " · " + m.contraparte : m.concepto;
        quiero.set("pend:" + c.id + ":" + m.id, { fecha: m.fecha, importe: m.importe, concepto: texto });
      }
      const aMano = e.movs.filter(x => x.cuenta === c.id && x.pendiente && !String(x.id).startsWith("pend:")).reduce((a, m) => a - Number(m.importe || 0), 0);
      const listado = [...quiero.values()].reduce((a, m) => a - m.importe, 0) + aMano;
      // el BBVA da el contable del CIERRE de ayer (CLBD) y el disponible de AHORA (ITAV): para saber lo retenido, al contable
      // se le suma lo anotado después de su fecha (si no, lo gastado hoy saldría como «retenido»)
      const trasCierre = /^CL/.test(String(bc.contableTipo || "")) && bc.contableFecha
        ? e.movs.filter(x => x.cuenta === c.id && !x.borrado && !x.pendiente && x.fecha > bc.contableFecha).reduce((a, x) => a + Number(x.importe || 0), 0) : 0;
      const ret = Number.isFinite(bc.contable) && Number.isFinite(bc.saldo) ? Math.round((bc.contable + trasCierre - bc.saldo) * 100) / 100 : 0;
      if (ret - listado >= 0.5) quiero.set("pend:" + c.id + ":banco", { fecha: hoy(), importe: -Math.round((ret - listado) * 100) / 100, concepto: "Retenido por el banco (pagos con tarjeta aún sin cobrar)" });
      const borr = { ...(e.borrados || {}) }; let cambiado = false;
      e.movs = e.movs.filter(x => { if (x.cuenta === c.id && x.pendiente && String(x.id).startsWith("pend:") && !quiero.has(x.id)) { borr[x.id] = ahora; cambiado = true; return false; } return true; });
      for (const [id, m] of quiero) {
        const ya = e.movs.find(x => x.id === id);
        if (ya && ya.importe === m.importe && ya.fecha === m.fecha) continue;
        const nuevo = { id, cuenta: c.id, fecha: m.fecha, importe: m.importe, concepto: m.concepto, nota: ya ? ya.nota || "" : "", categoria: ya ? ya.categoria : adivinarCategoria(e, m.concepto, m.importe),
          origen: "banco", pendiente: true, seq: 1e6, cambio: ahora + 1 };
        e.movs = ya ? e.movs.map(x => x.id === id ? nuevo : x) : [...e.movs, nuevo];
        cambiado = true;
      }
      if (cambiado) e.borrados = borr;
    }
    // el saldo, el que dice el banco. Si es el DISPONIBLE, ya resta lo retenido (los «retenidos» cuentan para cuadrarlo); si
    // es el contable, no (y lo retenido se resta encima). Si es el cierre de un día anterior, solo cuentan los movimientos
    // hasta ese día.
    if (typeof bc.saldo === "number" && isFinite(bc.saldo)) {
      const hasta = /^CL/.test(String(bc.tipo || "")) && bc.fecha && bc.fecha < hoy() ? bc.fecha : null;
      const esDisp = Number.isFinite(bc.disponible) && Math.abs(bc.saldo - bc.disponible) < 0.005;
      const suma = e.movs.filter(x => x.cuenta === c.id && !x.borrado && (x.pendiente ? esDisp : (!hasta || x.fecha <= hasta))).reduce((a, x) => a + Number(x.importe || 0), 0);
      const si = cent(bc.saldo - suma);
      if (Math.abs((Number(c.saldoInicial) || 0) - si) >= 0.005) ponCuenta({ ...c, saldoInicial: si, saldoCambio: ahora });
    }
  }
  e.movs = nuevosArriba(e.movs);
  return { est: e, nuevos, emparejados };
}

// ------------------------------------------------------------------ (fase 3) presupuestos y huchas
/** Presupuestos del mes: { cat, tope, gastado, pct } de cada categoría con tope (est.presupuestos = { cat: tope }). */
export function presupuestosMes(est, mes = hoy().slice(0, 7)) {
  const r = resumenMes(est, mes);
  return Object.entries(est.presupuestos || {}).filter(([, t]) => Number(t) > 0)
    .map(([cat, tope]) => { const g = r.porCat[cat] || 0; return { cat, tope: Number(tope), gastado: g, pct: Math.round(g / Number(tope) * 100) }; })
    .sort((a, b) => b.pct - a.pct);
}
/** Lo ahorrado en una hucha y lo que conviene apartar al mes para llegar a tiempo. */
export function estadoHucha(h) {
  const ahorrado = cent((h.aportes || []).reduce((a, x) => a + Number(x.importe || 0), 0));
  const falta = Math.max(0, cent(Number(h.meta || 0) - ahorrado));
  let alMesH = null, meses = null;
  if (h.fecha && falta > 0) { meses = Math.max(1, Math.round(diasEntre(hoy(), h.fecha) / 30.44)); alMesH = Math.ceil(falta / meses * 100) / 100; }
  return { ahorrado, falta, pct: h.meta ? Math.max(0, Math.min(100, Math.round(ahorrado / h.meta * 100))) : 0, alMes: alMesH, meses, hecha: falta <= 0 && Number(h.meta) > 0 };
}

// ------------------------------------------------------------------ (fase 3) inteligencia con cálculos (nada sale del dispositivo)
const mediana = (l) => { const s = l.slice().sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
/** Gastos fuera de lo normal de los últimos 30 días: muy por encima de lo que suele costar ese comercio o esa categoría. */
export function gastosRaros(est) {
  const desde = enDias(-30), out = [];
  const gastos = (est.movs || []).filter(m => !m.borrado && !m.pendiente && m.importe < 0 && !esTraspaso(est, m) && m.categoria !== "efectivo");
  for (const m of gastos.filter(x => x.fecha >= desde)) {
    if (m.revisado) continue;
    const v = -m.importe, k = claveConcepto(m.concepto);
    const mismos = gastos.filter(x => x.id !== m.id && claveConcepto(x.concepto) === k).map(x => -x.importe);
    const cat = gastos.filter(x => x.id !== m.id && x.categoria === m.categoria).map(x => -x.importe);
    const ref = mismos.length >= 2 ? mediana(mismos) : cat.length >= 4 ? mediana(cat) : null;
    if (ref != null && v >= 25 && v > ref * 2.5) out.push({ mov: m, normal: ref, veces: Math.round(v / ref * 10) / 10, porComercio: mismos.length >= 2 });
    else if (ref == null && v >= 150) out.push({ mov: m, normal: null, veces: null });
  }
  return out.sort((a, b) => a.mov.importe - b.mov.importe).slice(0, 5);
}
/** Resumen del mes en frases cortas (el mes pasado los primeros 5 días; si no, cómo va este). */
export function resumenInteligente(est) {
  const d = aFecha(hoy()), pasado = d.getDate() <= 5;
  const mes = pasado ? fechaISO(new Date(d.getFullYear(), d.getMonth() - 1, 1)).slice(0, 7) : hoy().slice(0, 7);
  const antD = aFecha(mes + "-01"); antD.setMonth(antD.getMonth() - 1);
  const r = resumenMes(est, mes), a = resumenMes(est, fechaISO(antD).slice(0, 7));
  const frases = [];
  if (!r.sale && !r.entra) return { mes, pasado, frases };
  if (a.sale > 0) {
    const p = Math.round((r.sale - a.sale) / a.sale * 100);
    frases.push({ t: (pasado ? "Gastaste " : "Llevas gastado ") + euros(r.sale) + (Math.abs(p) >= 3 ? (p > 0 ? ", un " + p + " % más" : ", un " + -p + " % menos") + " que el mes anterior" + (pasado ? "" : " entero") : ", como el mes anterior"), malo: p > 10 && pasado });
  } else frases.push({ t: (pasado ? "Gastaste " : "Llevas gastado ") + euros(r.sale) });
  if (r.entra) frases.push({ t: "Entraron " + euros(r.entra) + (r.entra >= r.sale ? " y sobraron " + euros(r.entra - r.sale) : " y faltaron " + euros(r.sale - r.entra)), malo: r.entra < r.sale, bueno: r.entra >= r.sale });
  const cambios = Object.keys({ ...r.porCat, ...a.porCat }).map(c => ({ c, dif: (r.porCat[c] || 0) - (a.porCat[c] || 0) })).filter(x => Math.abs(x.dif) >= 15).sort((x, y) => Math.abs(y.dif) - Math.abs(x.dif));
  if (pasado && cambios[0]) { const k = catDe(est, cambios[0].c); frases.push({ t: k.emoji + " " + k.nombre + ": " + (cambios[0].dif > 0 ? "+" : "−") + euros(Math.abs(cambios[0].dif)) + " que el mes anterior", malo: cambios[0].dif > 0, bueno: cambios[0].dif < 0 }); }
  const top = Object.entries(r.porCat).sort((x, y) => y[1] - x[1])[0];
  if (top && r.sale) { const k = catDe(est, top[0]); frases.push({ t: "Donde más: " + k.emoji + " " + k.nombre + " (" + euros(top[1]) + ", " + Math.round(top[1] / r.sale * 100) + " %)" }); }
  const subsMes = subsActivas(est).filter(s => s.tipo !== "ingreso").reduce((x, s) => x + alMes(s), 0);
  if (subsMes && r.entra) frases.push({ t: "Las suscripciones se llevan el " + Math.round(subsMes / r.entra * 100) + " % de lo que entra", malo: subsMes / r.entra > 0.3 });
  for (const p of presupuestosMes(est, mes).filter(p => p.pct >= 100)) { const k = catDe(est, p.cat); frases.push({ t: k.emoji + " " + k.nombre + ": te pasaste del presupuesto (" + euros(p.gastado) + " de " + euros(p.tope) + ")", malo: true }); }
  return { mes, pasado, frases };
}

// ------------------------------------------------------------------ (fase 3) avisos al móvil: lo que se deja saber al servidor
/** Los avisos de los próximos 40 días (él eligió que el servidor sepa fecha, nombre e importe de los cobros, nada más).
 *  Un aviso por día (a las 9:00 de España) que junta los cobros que toca avisar ese día. */
export function recordatorios(est) {
  const diasAntes = (est.ajustes && est.ajustes.avisoDias) || 3;
  const porDia = {}, quedan = cobrosHasta(est, enDias(40 + diasAntes)).filter(c => !cobradoYa(est, c.sub, c.fecha));     // lo ya cobrado (llegó antes) no se avisa
  // los avisos salen a las 9:00: lo que ya no da tiempo entra en el siguiente que salga (el de hoy si aún no son las 9; si no, mañana)
  const primero = new Date().getHours() < 9 ? hoy() : enDias(1);
  for (const c of quedan) {
    if (c.importe >= 0) continue;
    let aviso = masDias(c.fecha, -diasAntes);
    if (aviso < primero) { if (c.fecha < primero) continue; aviso = primero; }
    (porDia[aviso] = porDia[aviso] || []).push(c);
  }
  const out = [];
  for (const [dia, cs] of Object.entries(porDia)) {
    const total = cs.reduce((a, c) => a - c.importe, 0);
    const cuando = (f) => { const n = diasEntre(dia, f); return n === 0 ? "hoy" : n === 1 ? "mañana" : "el " + aFecha(f).toLocaleDateString("es-ES", { weekday: "long", day: "numeric" }); };
    const ultimo = cs[cs.length - 1].fecha;
    const prevSaldo = cent(saldoTotal(est) + quedan.filter(x => x.fecha <= ultimo).reduce((a, x) => a + x.importe, 0));
    const titulo = cs.length === 1 ? "💳 " + cs[0].sub.nombre + " te cobra " + cuando(cs[0].fecha) : "💳 " + cs.length + " cobros en los próximos días";
    const cuerpo = cs.map(c => c.sub.nombre + ": " + euros(-c.importe) + " (" + cuando(c.fecha) + ")").join(" · ") + (cs.length > 1 ? " · Total " + euros(total) : "")
      + (prevSaldo < 0 ? " · ⚠️ Según la previsión no te llega: faltan " + euros(-prevSaldo) : "");
    out.push({ id: dia, dia, titulo: titulo.slice(0, 80), cuerpo: cuerpo.slice(0, 240) });
  }
  return out.sort((a, b) => a.dia.localeCompare(b.dia)).slice(0, 40);
}

// ------------------------------------------------------------------ (fase 3) lo que se le pasa a Claude cuando él pregunta
export function datosParaClaude(est) {
  const desde = enDias(-400);
  const cuentas = est.cuentas.filter(c => !c.borrado).map(c => c.nombre + ": " + euros(saldoCuenta(est, c.id))).join("; ");
  const subs = subsActivas(est).map(s => s.nombre + " " + euros(s.importe) + " " + s.cada + (s.tipo === "ingreso" ? " (ingreso)" : "") + (s.estado === "quitar" ? " (quiere quitarla)" : "")).join("; ");
  const pres = presupuestosMes(est).map(p => catDe(est, p.cat).nombre + " " + euros(p.gastado) + " de " + euros(p.tope)).join("; ");
  const huchas = (est.huchas || []).filter(h => !h.borrado).map(h => { const e = estadoHucha(h); return h.nombre + ": " + euros(e.ahorrado) + " de " + euros(h.meta) + (h.fecha ? " para " + h.fecha : ""); }).join("; ");
  const movs = (est.movs || []).filter(m => !m.borrado && m.fecha >= desde).sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map(m => [m.fecha, m.importe.toFixed(2), catDe(est, m.categoria).nombre, String(m.concepto).replace(/[;\n]/g, " ").slice(0, 60)].join(";")).join("\n");
  return "Hoy es " + hoy() + ". Dinero total: " + euros(saldoTotal(est)) + ". Cuentas: " + (cuentas || "—") + ".\nSuscripciones y fijos: " + (subs || "—") + ".\nPresupuestos de este mes: " + (pres || "—")
    + ".\nHuchas: " + (huchas || "—") + ".\n\nMovimientos (fecha;importe en €, negativo = gasto;categoría;concepto):\n" + movs;
}


// ------------------------------------------------------------------ (1-12) pagos enlazados y BALANCE
// Cada suscripción (gasto) o ingreso fijo/variable tiene vencimientos (cada mes, trimestre…). Un vencimiento está «hecho»
// cuando hay un movimiento que lo paga: enlazado a mano (m.sub + m.subFecha), marcado a mano sin movimiento (s.pagadas),
// o encontrado solo (mismo patrón de concepto o el nombre dentro del concepto, importe parecido —cualquiera si es variable—
// y fecha cerca). Al enlazar a mano se aprende el patrón para los siguientes (así un Bizum que se repite se reconoce solo).
const MARGEN = { semana: 2, mes: 6, trimestre: 15, año: 20 };
export const margenDe = (s) => MARGEN[s.cada] || 6;
const PASO_MES = { mes: 1, trimestre: 3, año: 12 };
/** El vencimiento número k contando desde la fecha base (sin ir arrastrando el día: 31 → 30 → 31). */
function vencimientoK(base, cada, k) {
  const d = aFecha(base);
  if (cada === "semana") { d.setDate(d.getDate() + 7 * k); return fechaISO(d); }
  const dia = d.getDate(), m = d.getMonth() + k * (PASO_MES[cada] || 1);
  const x = new Date(d.getFullYear(), m, 1), ult = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
  x.setDate(Math.min(dia, ult)); return fechaISO(x);
}
/** Los vencimientos de s entre dos fechas (incluidas). */
export function vencimientos(s, desde, hasta) {
  const base = s.proximo || hoy(), out = [];
  const lim = s.cada === "semana" ? 260 : 120;
  for (let k = -lim; k <= lim; k++) { const f = vencimientoK(base, s.cada, k); if (f > hasta) break; if (f >= desde) out.push(f); }
  return out;
}
const normTxt = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const GENERICAS = new Set(["pago", "pagos", "tarjeta", "cuota", "recibo", "bizum", "enviado", "recibido", "otros", "con", "del", "los", "las", "para", "por", "mes", "suscripcion", "plan", "premium", "fijo"]);
export const palabrasDe = (nombre) => normTxt(nombre).split(" ").filter(w => w.length >= 3 && !GENERICAS.has(w));
/** El movimiento (o la marca a mano) que hace el vencimiento «fecha» de s; null si aún no está. */
export function pagoDe(est, s, fecha) {
  const sig = s.tipo === "ingreso" ? 1 : -1, w = margenDe(s);
  const movs = vivos(est.movs).filter(m => !m.pendiente || sig < 0);
  const enlazado = movs.find(m => m.sub === s.id && m.subFecha === fecha);
  if (enlazado) return enlazado;
  if (s.pagadas && s.pagadas[fecha]) return { id: null, aMano: true, fecha: s.pagadas[fecha] === true ? fecha : s.pagadas[fecha], importe: sig * Number(s.importe || 0), concepto: "Marcada a mano" };
  const imp = Number(s.importe) || 0;
  // un variable (comisiones de Carental) no se queda con lo que es claramente de otro fijo (lo fijo de cada mes)
  const fijos = s.variable ? vivos(est.subs).filter(o => o.id !== s.id && o.tipo === s.tipo && !o.variable && o.estado !== "cancelada") : [];
  const deOtroFijo = (m) => fijos.some(o => { const oi = Number(o.importe) || 0; if (Math.abs(Math.abs(m.importe) - oi) > Math.max(1, oi * 0.2)) return false;
    if (o.patron && claveConcepto(m.concepto) === o.patron) return true; const t = " " + normTxt(m.concepto) + " "; return palabrasDe(o.nombre).some(p => t.includes(" " + p + " ")); });
  const cerca = movs.filter(m => Math.sign(m.importe) === sig && !m.sub && !esTraspaso(est, m) && Math.abs(diasEntre(fecha, m.fecha)) <= w
    && (s.variable ? !deOtroFijo(m) : Math.abs(Math.abs(m.importe) - imp) <= Math.max(1, imp * 0.2)));
  const orden = (a, b) => Math.abs(diasEntre(fecha, a.fecha)) - Math.abs(diasEntre(fecha, b.fecha)) || Math.abs(Math.abs(a.importe) - imp) - Math.abs(Math.abs(b.importe) - imp);
  let m = s.patron ? cerca.filter(x => claveConcepto(x.concepto) === s.patron).sort(orden)[0] : null;
  if (m) return m;
  const pal = palabrasDe(s.nombre);
  if (pal.length) m = cerca.filter(x => { const t = " " + normTxt(x.concepto) + " "; return pal.some(p => t.includes(" " + p + " ") || (p.length >= 5 && t.includes(p))); }).sort(orden)[0];
  return m || null;
}
/** Cómo va el periodo de ahora: pagada | toca | sinver | proxima (con la fecha que toca, la próxima y el pago). */
export function estadoPago(est, s) {
  const w = margenDe(s), h = hoy();
  const atras = vencimientos(s, enDias(-(w + 400)), h);
  const actual = atras[atras.length - 1] || null;
  const prox = vencimientos(s, enDias(1), enDias(800))[0] || proximoReal(s);
  const anterior = actual ? pagoDe(est, s, actual) : null;
  // el de ahora está al caer: o ya llegó (por adelantado) o toca en pocos días
  if (diasEntre(h, prox) <= w) {
    const p = pagoDe(est, s, prox);
    if (p) return { estado: "pagada", fecha: prox, pago: p, proxima: vencimientos(s, enDias(diasEntre(h, prox) + 1), enDias(900))[0] || prox };
    if (!actual || anterior || diasEntre(actual, h) > w) return { estado: "toca", fecha: prox, proxima: prox, anterior: anterior ? { fecha: actual, pago: anterior } : null };
  }
  if (actual) {
    const p = pagoDe(est, s, actual);
    if (p) return { estado: "pagada", fecha: actual, pago: p, proxima: prox };
    const d = diasEntre(actual, h);
    if (d <= w) return { estado: "toca", fecha: actual, proxima: prox };
    // ¿se le ha pasado? solo si hay movimientos de esa cuenta después (si no, simplemente no tenemos los datos)
    const hayDatos = vivos(est.movs).some(m => (!s.cuenta || m.cuenta === s.cuenta) && m.fecha > actual);
    if (d <= 40 && hayDatos) return { estado: "sinver", fecha: actual, proxima: prox };
  }
  return { estado: "proxima", fecha: prox, proxima: prox };
}
/** Los movimientos que podrían ser el pago de ese vencimiento (para enlazarlo a mano): mismo signo, ±20 días. */
export function candidatosPago(est, s, fecha) {
  const sig = s.tipo === "ingreso" ? 1 : -1, imp = Number(s.importe) || 0;
  return vivos(est.movs).filter(m => Math.sign(m.importe) === sig && (!m.sub || m.sub === s.id) && !esTraspaso(est, m) && Math.abs(diasEntre(fecha, m.fecha)) <= 20)
    .sort((a, b) => Math.abs(Math.abs(a.importe) - imp) - Math.abs(Math.abs(b.importe) - imp) || Math.abs(diasEntre(fecha, a.fecha)) - Math.abs(diasEntre(fecha, b.fecha)))
    .slice(0, 12);
}
/** Enlaza a mano el movimiento m con el vencimiento «fecha» de s (y aprende su patrón si no tenía). */
export function enlazarPago(est, s, fecha, m) {
  const ahora = Date.now();
  const movs = est.movs.map(x => x.id === m.id ? { ...x, sub: s.id, subFecha: fecha, cambio: ahora } : (x.sub === s.id && x.subFecha === fecha ? { ...x, sub: null, subFecha: null, cambio: ahora } : x));
  const subs = est.subs.map(x => x.id === s.id && !x.patron ? { ...x, patron: claveConcepto(m.concepto) || undefined, cambio: ahora } : x);
  return { ...est, movs, subs };
}
export function desenlazarPago(est, s, fecha) {
  const ahora = Date.now();
  return { ...est, movs: est.movs.map(x => x.sub === s.id && x.subFecha === fecha ? { ...x, sub: null, subFecha: null, cambio: ahora } : x),
    subs: est.subs.map(x => x.id === s.id && x.pagadas && x.pagadas[fecha] ? { ...x, pagadas: Object.fromEntries(Object.entries(x.pagadas).filter(([k]) => k !== fecha)), cambio: ahora } : x) };
}
export function marcarPagada(est, s, fecha) {
  const ahora = Date.now();
  return { ...est, subs: est.subs.map(x => x.id === s.id ? { ...x, pagadas: { ...(x.pagadas || {}), [fecha]: hoy() }, cambio: ahora } : x) };
}
/** Lo que pagaron (o cobraron) en un mes las suscripciones e ingresos que encajan: { gastosFijos, ingresosFuentes, porFuente }. */
function enlazadoEnMes(est, mes) {
  const desde = mes + "-01", hasta = fechaISO(new Date(aFecha(desde).getFullYear(), aFecha(desde).getMonth() + 1, 0));
  let gastosFijos = 0, ingresosFuentes = 0; const porFuente = {};
  for (const s of vivos(est.subs)) {
    const d0 = aFecha(desde), d1 = aFecha(hasta); d0.setDate(d0.getDate() - 20); d1.setDate(d1.getDate() + 20);
    for (const f of vencimientos(s, fechaISO(d0), fechaISO(d1))) {
      const p = pagoDe(est, s, f); if (!p || !p.fecha || !String(p.fecha).startsWith(mes)) continue;
      const v = Math.abs(Number(p.importe) || 0);
      if (s.tipo === "ingreso") { ingresosFuentes += v; porFuente[s.id] = (porFuente[s.id] || 0) + v; } else gastosFijos += v;
    }
  }
  return { gastosFijos, ingresosFuentes, porFuente };
}
/** El BALANCE: este mes (lo que entró, lo que falta por entrar, lo que salió, lo que falta por salir) y el «mes normal». */
export function balance(est) {
  const h = hoy(), mes = h.slice(0, 7), fin = finDeMes();
  const act = subsActivas(est), ingresos = act.filter(s => s.tipo === "ingreso"), gastos = act.filter(s => s.tipo !== "ingreso");
  const r = resumenMes(est, mes);
  const falta = (lista) => lista.flatMap(s => vencimientos(s, mes + "-01", fin).filter(f => (f >= h || diasEntre(f, h) <= margenDe(s)) && !pagoDe(est, s, f)).map(f => ({ s, fecha: f, importe: Number(s.importe) || 0 })));
  const faltaEntra = falta(ingresos), faltaSale = falta(gastos);
  const sum = (l) => l.reduce((a, x) => a + x.importe, 0);
  // el mes normal: lo fijo (al mes) y la media de los 3 meses completos anteriores para lo demás
  const fijosIn = ingresos.filter(s => !s.variable).reduce((a, s) => a + alMes(s), 0);
  const varIn = ingresos.filter(s => s.variable).reduce((a, s) => a + alMes(s), 0);
  const fijosOut = gastos.reduce((a, s) => a + alMes(s), 0);
  const prev = mesesAtras(4).slice(0, 3);
  const conDatos = prev.filter(m => vivos(est.movs).some(x => x.fecha.startsWith(m)));
  let diaADia = 0, otrosIn = 0;
  for (const m of conDatos) { const rm = resumenMes(est, m), en = enlazadoEnMes(est, m); diaADia += Math.max(0, rm.sale - en.gastosFijos); otrosIn += Math.max(0, rm.entra - en.ingresosFuentes); }
  if (conDatos.length) { diaADia /= conDatos.length; otrosIn /= conDatos.length; }
  const entraMes = fijosIn + varIn + otrosIn, saleMes = fijosOut + diaADia;
  return { mes, entro: r.entra, salio: r.sale, faltaEntra, faltaSale, faltaEntraTotal: sum(faltaEntra), faltaSaleTotal: sum(faltaSale),
    acabaMes: r.entra + sum(faltaEntra) - r.sale - sum(faltaSale),
    normal: { fijosIn, varIn, otrosIn, entra: entraMes, fijosOut, diaADia, sale: saleMes, sobra: entraMes - saleMes, meses: conDatos.length } };
}
/** Cómo va el mes, de un vistazo: lo gastado y lo que entró hasta hoy, y lo que llevaba el mes pasado A ESTAS ALTURAS. */
export function vaElMes(est) {
  const h = hoy(), mes = h.slice(0, 7), d = aFecha(h), mesAntes = fechaISO(new Date(d.getFullYear(), d.getMonth() - 1, 1)).slice(0, 7);
  const dias = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), diasAntes = new Date(d.getFullYear(), d.getMonth(), 0).getDate(), dia = d.getDate();
  // el último día de un mes se compara con el mes pasado entero (el 28 de febrero, con todo enero)
  const tope = mesAntes + "-" + String(dia === dias ? diasAntes : Math.min(dia, diasAntes)).padStart(2, "0");
  const r = resumenMes(est, mes), antesTotal = resumenMes(est, mesAntes).sale, antes = resumenMes({ ...est, movs: est.movs.filter(m => m.fecha <= tope) }, mesAntes).sale;
  return { mes, mesAntes, dia, dias, entra: r.entra, sale: r.sale, antes, antesTotal, cats: Object.entries(r.porCat).sort((a, b) => b[1] - a[1]) };
}
/** Mes a mes (los últimos n): entró, salió y lo que quedó. */
export function mesAMes(est, n = 6) {
  return mesesAtras(n).map(m => { const r = resumenMes(est, m); return { mes: m, entra: r.entra, sale: r.sale, neto: r.entra - r.sale }; });
}
