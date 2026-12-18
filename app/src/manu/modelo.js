/* (10-12-2026) El perfil «Manu»: el modelo de la agenda (lo que va cifrado en MAIN-manu).
 *   estado = { v, puntos: { id: { id, fecha, area, negocio, texto, version, origen, creado, cambio, borrado? } },
 *              titulares: { fecha: { texto, cambio } }, buzonVisto: { idLote: fecha } }
 * Juntar dos copias: por punto y por titular gana el «cambio» más reciente; lo borrado queda marcado (no vuelve). */

export const AREAS = [
  { id: "RandomStudio", color: "#D4AF37" },
  { id: "RandomEditor", color: "#A78BFA" },
  { id: "RandomHistorias", color: "#F472B6" },
  { id: "RandomClon", color: "#38BDF8" },
  { id: "Canal R de Random", color: "#EF4444" },
  { id: "MDM", color: "#3B82F6" },
  { id: "MDM Studio", color: "#F6D365" },
  { id: "RandomFood", color: "#F97316" },
  { id: "RandomCash", color: "#22C55E" },
  { id: "RandomFit", color: "#FF7A1A" },
  { id: "Webs", color: "#14B8A6" },
  { id: "RandomVerso", color: "#8B5CF6" },
  { id: "Equipos", color: "#94A3B8" },
  { id: "Otros", color: "#737373" },
];
export const colorArea = (a) => (AREAS.find(x => x.id === a) || AREAS[AREAS.length - 1]).color;
export const ordenArea = (a) => { const i = AREAS.findIndex(x => x.id === a); return i < 0 ? 99 : i; };

/* (18-12, él: «un apartado personal en la checklist: compras y objetivos de cara a futuro en los negocios», p. ej. el
   MacBook para viajar) va CIFRADO con la agenda: `personal` = { id: { id, tipo: compra|objetivo, texto, precio, detalle,
   enlace, hecho, hechoEn, creado, cambio, borrado } } */
export const estadoVacio = () => ({ v: 1, puntos: {}, titulares: {}, buzonVisto: {}, personal: {} });

export function juntar(a, b) {
  const out = estadoVacio();
  for (const x of [a, b]) {
    if (!x) continue;
    for (const [id, p] of Object.entries(x.puntos || {})) { const q = out.puntos[id]; if (!q || (Number(p.cambio) || 0) > (Number(q.cambio) || 0)) out.puntos[id] = p; }
    for (const [f, t] of Object.entries(x.titulares || {})) { const q = out.titulares[f]; if (!q || (Number(t.cambio) || 0) > (Number(q.cambio) || 0)) out.titulares[f] = t; }
    for (const [id, p] of Object.entries(x.personal || {})) { const q = out.personal[id]; if (!q || (Number(p.cambio) || 0) > (Number(q.cambio) || 0)) out.personal[id] = p; }
    Object.assign(out.buzonVisto, x.buzonVisto || {});
  }
  return out;
}

const limpio = (t, n) => String(t || "").replace(/\s+/g, " ").trim().slice(0, n);
export const nuevoId = () => "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** Mete un lote del buzón ({ dias: [{ fecha, titular?, puntos: [...] }] }). Lo que ya está (mismo id) no se toca:
 *  si él lo editó o lo borró, manda lo suyo. */
export function meterLote(est, lote, idLote) {
  const e = { ...est, puntos: { ...est.puntos }, titulares: { ...est.titulares }, buzonVisto: { ...(est.buzonVisto || {}) }, personal: { ...(est.personal || {}) } };
  const ahora = Date.now();
  for (const d of (lote && lote.dias) || []) {
    const f = String(d.fecha || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f)) continue;
    if (d.titular && !e.titulares[f]) e.titulares[f] = { texto: limpio(d.titular, 140), cambio: ahora };
    for (const p of d.puntos || []) {
      const texto = limpio(p.texto, 400);
      if (!texto) continue;
      const id = limpio(p.id, 40) || nuevoId();
      if (e.puntos[id]) continue;
      e.puntos[id] = { id, fecha: f, area: limpio(p.area, 40) || "Otros", negocio: p.negocio ? limpio(p.negocio, 40) : null, texto,
        version: p.version ? limpio(p.version, 20) : null, origen: limpio(p.origen, 20) || "claude", creado: ahora, cambio: ahora };
    }
  }
  for (const p of (lote && lote.personal) || []) {
    const x = itemPersonal(p, ahora);
    if (x && !e.personal[x.id]) e.personal[x.id] = x;
  }
  if (idLote) e.buzonVisto[idLote] = new Date().toISOString().slice(0, 10);
  return e;
}

/** Un punto de «Personal» limpio (de la app o del buzón). null si no tiene texto. */
export function itemPersonal(p, ahora = Date.now()) {
  const texto = limpio(p && p.texto, 300);
  if (!texto) return null;
  const precio = Number(String(p.precio ?? "").replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  const enlace = limpio(p.enlace, 600);
  return { id: limpio(p.id, 40) || nuevoId(), tipo: p.tipo === "objetivo" ? "objetivo" : "compra", texto,
    precio: Number.isFinite(precio) && precio > 0 ? Math.round(precio * 100) / 100 : null, detalle: limpio(p.detalle, 600) || null,
    enlace: /^https?:\/\//i.test(enlace) ? enlace : null, hecho: !!p.hecho, ...(p.hecho ? { hechoEn: ahora } : {}),
    origen: limpio(p.origen, 20) || "manu", creado: Number(p.creado) || ahora, cambio: ahora };
}
export const euros = (n) => n == null ? "" : n.toLocaleString("es-ES", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2, useGrouping: "always" }) + " €";

// ------------------------------------------------------------------ fechas (siempre «AAAA-MM-DD» de aquí)
export const hoyISO = () => { const d = new Date(); return iso(d); };
export const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
export const deISO = (s) => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const sumarDias = (s, n) => { const d = deISO(s); d.setDate(d.getDate() + n); return iso(d); };
export const lunesDe = (s) => { const d = deISO(s); const w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return iso(d); };
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
export const nombreMes = (m) => MESES[m];
export const fechaLarga = (s) => { const d = deISO(s); return DIAS[d.getDay()] + ", " + d.getDate() + " de " + MESES[d.getMonth()]; };
export const fechaCorta = (s) => { const d = deISO(s); return d.getDate() + " " + MESES[d.getMonth()].slice(0, 3); };

/** El rango [desde, hasta] (incluidos) de una vista: dia | semana | mes | anio, alrededor de la fecha «f». */
export function rango(vista, f) {
  if (vista === "semana") { const l = lunesDe(f); return [l, sumarDias(l, 6)]; }
  if (vista === "mes") { const d = deISO(f); return [iso(new Date(d.getFullYear(), d.getMonth(), 1)), iso(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; }
  if (vista === "anio") { const y = deISO(f).getFullYear(); return [y + "-01-01", y + "-12-31"]; }
  return [f, f];
}
export function moverRango(vista, f, n) {
  const d = deISO(f);
  if (vista === "semana") return sumarDias(f, 7 * n);
  if (vista === "mes") return iso(new Date(d.getFullYear(), d.getMonth() + n, 1));
  if (vista === "anio") return iso(new Date(d.getFullYear() + n, 0, 1));
  return sumarDias(f, n);
}
export function tituloRango(vista, f) {
  const d = deISO(f);
  if (vista === "semana") { const [a, b] = rango("semana", f); return "Semana del " + fechaCorta(a) + " al " + fechaCorta(b); }
  if (vista === "mes") return MESES[d.getMonth()].charAt(0).toUpperCase() + MESES[d.getMonth()].slice(1) + " de " + d.getFullYear();
  if (vista === "anio") return "Año " + d.getFullYear();
  const t = fechaLarga(f); return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Los puntos vivos de un rango, ordenados por fecha y área. */
export function puntosDe(est, desde, hasta, area) {
  return Object.values((est && est.puntos) || {}).filter(p => !p.borrado && p.fecha >= desde && p.fecha <= hasta && (!area || p.area === area))
    .sort((a, b) => a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : ordenArea(a.area) - ordenArea(b.area) || (a.creado || 0) - (b.creado || 0));
}
/** Cifras de un rango: puntos, días con algo, versiones distintas, por área. */
export function cifras(ps) {
  const porArea = {}; const dias = new Set(), versiones = new Set();
  for (const p of ps) { porArea[p.area] = (porArea[p.area] || 0) + 1; dias.add(p.fecha); if (p.version) versiones.add(p.version); }
  return { total: ps.length, dias: dias.size, versiones: versiones.size, porArea: Object.entries(porArea).sort((a, b) => b[1] - a[1]) };
}
