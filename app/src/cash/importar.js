/* RandomCash (30-11): importar los movimientos que se descargan de bbva.es (Excel .xlsx) o cualquier CSV.
 * Sin librerías: un .xlsx es un zip con XML dentro; se descomprime con DecompressionStream y se lee con DOMParser.
 * Se busca sola la fila de cabecera (la que tiene «Fecha» e «Importe») y se adivina qué columna es cada cosa; antes de
 * meter nada se enseña la vista previa y se pueden cambiar las columnas. Los repetidos (ya importados) no se duplican. */
import { adivinarCategoria, aEuros, cent, claveConcepto, diasEntre, enterrado, fechaISO, nuevoId, nuevosArriba } from "./modelo";

// ------------------------------------------------------------------ zip (solo lo necesario para leer un .xlsx)
async function inflar(bytes) {
  const s = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  return new Uint8Array(await new Response(s).arrayBuffer());
}
async function leerZip(buf) {
  const b = new Uint8Array(buf), dv = new DataView(buf);
  let fin = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 70000); i--) if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error("No es un Excel .xlsx válido");
  const n = dv.getUint16(fin + 10, true); let p = dv.getUint32(fin + 16, true);
  const archivos = {};
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true), tam = dv.getUint32(p + 20, true);
    const ln = dv.getUint16(p + 28, true), le = dv.getUint16(p + 30, true), lc = dv.getUint16(p + 32, true), loc = dv.getUint32(p + 42, true);
    const nombre = new TextDecoder().decode(b.subarray(p + 46, p + 46 + ln));
    archivos[nombre] = { metodo, tam, loc };
    p += 46 + ln + le + lc;
  }
  return async (nombre) => {
    const f = archivos[nombre]; if (!f) return null;
    const inicio = f.loc + 30 + dv.getUint16(f.loc + 26, true) + dv.getUint16(f.loc + 28, true);
    const datos = b.subarray(inicio, inicio + f.tam);
    const crudo = f.metodo === 0 ? datos : await inflar(datos);
    return new TextDecoder().decode(crudo);
  };
}
const colNum = (ref) => { const l = String(ref).replace(/\d+/g, ""); let n = 0; for (const c of l) n = n * 26 + (c.charCodeAt(0) - 64); return n - 1; };

/** Filas de la primera hoja de un .xlsx: array de arrays (texto o número). */
export async function filasXlsx(buf) {
  const leer = await leerZip(buf);
  const xml = (t) => new DOMParser().parseFromString(t, "application/xml");
  const comp = [];
  const ss = await leer("xl/sharedStrings.xml");
  if (ss) for (const si of xml(ss).getElementsByTagName("si")) comp.push([...si.getElementsByTagName("t")].map(t => t.textContent).join(""));
  // la primera hoja según el libro (no siempre se llama sheet1)
  let ruta = "xl/worksheets/sheet1.xml";
  try {
    const wb = xml(await leer("xl/workbook.xml")), rels = xml(await leer("xl/_rels/workbook.xml.rels"));
    const h = wb.getElementsByTagName("sheet")[0], rid = h && (h.getAttribute("r:id") || h.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id"));
    const rel = [...rels.getElementsByTagName("Relationship")].find(r => r.getAttribute("Id") === rid);
    if (rel) ruta = "xl/" + rel.getAttribute("Target").replace(/^\/?xl\//, "").replace(/^\//, "");
  } catch (e) {}
  const hoja = await leer(ruta) || await leer("xl/worksheets/sheet1.xml");
  if (!hoja) throw new Error("El Excel no tiene hojas que leer");
  const filas = [];
  for (const row of xml(hoja).getElementsByTagName("row")) {
    const fila = [];
    for (const c of row.getElementsByTagName("c")) {
      const t = c.getAttribute("t"), v = c.getElementsByTagName("v")[0], is = c.getElementsByTagName("is")[0];
      let val = v ? v.textContent : is ? [...is.getElementsByTagName("t")].map(x => x.textContent).join("") : "";
      if (t === "s") val = comp[Number(val)] || ""; else if (t !== "str" && t !== "inlineStr" && val !== "" && !isNaN(val)) val = Number(val);
      const r = c.getAttribute("r"); fila[r ? colNum(r) : fila.length] = val;
    }
    filas.push(Array.from(fila, x => x === undefined ? "" : x));
  }
  return filas;
}

/** Filas de un CSV (separador ; , o tabulador, con comillas). */
export function filasCsv(texto) {
  const t = texto.replace(/^﻿/, "");
  const primera = t.split(/\r?\n/)[0] || "";
  const sep = [";", "\t", ","].sort((a, b) => primera.split(b).length - primera.split(a).length)[0];
  const filas = []; let fila = [], campo = "", comillas = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (comillas) { if (ch === '"' && t[i + 1] === '"') { campo += '"'; i++; } else if (ch === '"') comillas = false; else campo += ch; }
    else if (ch === '"') comillas = true;
    else if (ch === sep) { fila.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; fila.push(campo); filas.push(fila); fila = []; campo = ""; }
    else campo += ch;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter(f => f.some(x => String(x).trim()));
}

export async function leerArchivo(file) {
  const n = file.name.toLowerCase();
  if (n.endsWith(".xls")) throw new Error("Es un Excel antiguo (.xls). En bbva.es descárgalo como .xlsx, o ábrelo y «Guardar como» .xlsx o CSV.");
  if (n.endsWith(".xlsx")) return filasXlsx(await file.arrayBuffer());
  // el banco (y Excel) guardan a veces el CSV en Windows-1252: leído como UTF-8, «Nómina» salía «N�mina»
  const b = await file.arrayBuffer(); let t; try { t = new TextDecoder("utf-8", { fatal: true }).decode(b); } catch (e) { t = new TextDecoder("windows-1252").decode(b); }
  return filasCsv(t);
}

// ------------------------------------------------------------------ entender las columnas
const sinTilde = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
export const CAMPOS = [
  { id: "fecha", nombre: "Fecha" }, { id: "concepto", nombre: "Concepto" }, { id: "detalle", nombre: "Movimiento / detalle" },
  { id: "importe", nombre: "Importe" }, { id: "saldo", nombre: "Saldo (disponible)" }, { id: "nota", nombre: "Observaciones" },
];
/** Busca la cabecera y propone qué columna es cada campo. */
export function entender(filas) {
  let cab = -1;
  for (let i = 0; i < Math.min(filas.length, 40); i++) {
    const f = filas[i].map(sinTilde);
    if (f.some(x => /^f(\.|echa)/.test(x) || x === "fecha") && f.some(x => /importe|cantidad|amount|cargo|abono/.test(x))) { cab = i; break; }
  }
  if (cab < 0) cab = 0;
  const h = filas[cab].map(sinTilde), col = {};
  const busca = (re, no) => h.findIndex((x, i) => re.test(x) && !(no && no.test(x)) && !Object.values(col).includes(i));
  col.fecha = busca(/^fecha$|^fecha oper|^f\.? ?oper|^date/);
  if (col.fecha < 0) col.fecha = busca(/fecha|^f\./, /valor/);
  if (col.fecha < 0) col.fecha = busca(/fecha|^f\./);
  col.concepto = busca(/concepto|descripcion|comercio|description/);
  col.detalle = busca(/^movimiento|tipo/);
  col.importe = busca(/importe|cantidad|amount/);
  col.saldo = busca(/disponible|saldo|balance/);
  col.nota = busca(/observacion|nota|detalle|mas datos/);
  for (const k of Object.keys(col)) if (col[k] < 0) col[k] = null;
  return { cabecera: cab, columnas: col, titulos: filas[cab].map(String) };
}

export const aImporte = aEuros;
export function aFechaISO(v) {
  if (typeof v === "number" && v > 20000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return fechaISO(new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }
  const s = String(v || "").trim();
  let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/);
  if (m) { const a = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]); return fechaISO(new Date(a, Number(m[2]) - 1, Number(m[1]))); }
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return m[1] + "-" + m[2] + "-" + m[3];
  return null;
}

/** De las filas y las columnas elegidas, los movimientos listos (con su huella para no repetir). */
export function aMovimientos(est, filas, info, cuentaId) {
  const c = info.columnas, out = [], vistos = {};
  for (let i = info.cabecera + 1; i < filas.length; i++) {
    const f = filas[i]; if (!f) continue;
    const fecha = c.fecha != null ? aFechaISO(f[c.fecha]) : null;
    const importe = c.importe != null ? aImporte(f[c.importe]) : NaN;
    if (!fecha || !isFinite(importe) || importe === 0) continue;
    const concepto = String((c.concepto != null && f[c.concepto]) || (c.detalle != null && f[c.detalle]) || "Movimiento").trim();
    const detalle = c.detalle != null && c.detalle !== c.concepto ? String(f[c.detalle] || "").trim() : "";
    const saldo = c.saldo != null ? aImporte(f[c.saldo]) : NaN;
    const base = [cuentaId, fecha, importe.toFixed(2), claveConcepto(concepto + " " + detalle), isFinite(saldo) ? saldo.toFixed(2) : ""].join("|");
    vistos[base] = (vistos[base] || 0) + 1;
    const huella = base + "|" + vistos[base];
    const texto = detalle && !concepto.toLowerCase().includes(detalle.toLowerCase()) ? concepto + " · " + detalle : concepto;
    out.push({ id: nuevoId() + i, cuenta: cuentaId, fecha, importe: Math.round(importe * 100) / 100, concepto: texto, nota: c.nota != null ? String(f[c.nota] || "").trim() : "",
      categoria: adivinarCategoria(est, texto, importe), origen: "excel", huella, saldoTras: isFinite(saldo) ? saldo : null, orden: i });
  }
  return out;
}

/** Cuáles de los del Excel son de verdad nuevos: { nuevos, pares: Map(id del Excel → movimiento que ya estaba), repetidos }.
 *  (22-12) No basta con «ya lo importé»: con el BBVA automático, al traer un Excel para tener meses antiguos entraban OTRA VEZ
 *  todos los que ya había leído el banco. Se emparejan por importe y fecha (±3 días con los del banco o los apuntados a mano). */
export function repasar(est, movs, cuentaId) {
  const suyos = est.movs.filter(m => m.cuenta === cuentaId && !m.borrado && !m.pendiente), porHuella = new Map(suyos.filter(m => m.huella).map(m => [m.huella, m]));
  const usados = new Set(), pares = new Map(); let faltan = [], enterrados = 0;
  for (const m of movs) {
    const ya = porHuella.get(m.huella);
    if (ya) { usados.add(ya.id); pares.set(m.id, ya); } else if (enterrado(est, m.huella)) enterrados++; else faltan.push(m);
  }
  for (const dias of [0, 1, 2, 3]) faltan = faltan.filter(m => {
    const x = suyos.find(x => !usados.has(x.id) && Math.abs(x.importe - m.importe) < 0.005 && Math.abs(diasEntre(x.fecha, m.fecha)) === dias
      && (x.origen !== "excel" || (dias === 0 && claveConcepto(x.concepto) === claveConcepto(m.concepto))));
    if (!x) return true; usados.add(x.id); pares.set(m.id, x); return false;
  });
  return { nuevos: faltan, pares, repetidos: movs.length - faltan.length, enterrados };
}
/** Mete los movimientos nuevos (sin los que ya están) y, si el Excel trae el saldo, ajusta el saldo de la cuenta. */
export function meter(est, movs, cuentaId) {
  const ahora = Date.now(), r = repasar(est, movs, cuentaId), nuevos = r.nuevos.map(m => ({ ...m, cambio: ahora }));
  // el que ya estaba (del banco o a mano) se queda con la huella del Excel: la próxima vez se reconoce al momento
  const conHuella = new Map(movs.filter(m => r.pares.has(m.id) && r.pares.get(m.id).huella !== m.huella).map(m => [r.pares.get(m.id).id, m]));
  const antes = est.movs.map(x => { const m = conHuella.get(x.id); if (!m || x.origen === "excel") return x;
    return { ...x, huella: m.huella, ...(String(x.huella || "").startsWith("eb|") ? { huellaBanco: x.huella } : {}), orden: m.orden, cambio: ahora }; });
  const cu = est.cuentas.find(c => c.id === cuentaId) || {};
  let e = { ...est, movs: nuevosArriba([...nuevos, ...antes]) }, ajustado = false;
  const ponSaldo = (saldoInicial) => { e = { ...e, cuentas: e.cuentas.map(c => c.id === cuentaId ? { ...c, saldoInicial: cent(saldoInicial), saldoCambio: ahora } : c) }; };
  // el saldo: el del movimiento más reciente del Excel (en BBVA el primero de la lista es el más nuevo)
  const conSaldo = movs.filter(m => m.saldoTras != null);
  if (cu.banco) {
    // con el BBVA automático manda el saldo del banco: meter meses antiguos no cambia el dinero que tiene hoy
    ponSaldo((Number(cu.saldoInicial) || 0) - nuevos.reduce((a, m) => a + Number(m.importe || 0), 0));
  } else if (conSaldo.length) {
    const masNuevo = conSaldo.slice().sort((a, b) => b.fecha.localeCompare(a.fecha) || a.orden - b.orden)[0];
    const deEste = new Map(movs.map(m => [(r.pares.get(m.id) || m).id, m.orden]));      // la fila de ESTE archivo (un «orden» de otro Excel no sirve)
    const hastaEse = e.movs.filter(m => m.cuenta === cuentaId && !m.borrado && !m.pendiente && (m.fecha < masNuevo.fecha || (m.fecha === masNuevo.fecha && (!deEste.has(m.id) || deEste.get(m.id) >= masNuevo.orden))));
    ponSaldo(masNuevo.saldoTras - hastaEse.reduce((a, m) => a + Number(m.importe || 0), 0));
    ajustado = true;
  }
  return { est: e, nuevos: nuevos.length, repetidos: movs.length - nuevos.length, ajustado };
}
