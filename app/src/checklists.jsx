/* 30-11 (4.22.0), Manu: «una checklist individual para cada apartado: RandomHistorias, RandomCash, RandomStudio,
 * RandomEditor… con sus tareas pendientes y hechas, visible en la app y en la web del móvil; que se puedan añadir puntos
 * desde una sesión de Claude».
 *  - Viven en la nube: UNA copia (MAIN-checklists) para todos los perfiles y equipos, también el móvil.
 *  - Cada cambio se aplica sobre lo que hay AHORA en la nube (dos equipos a la vez no se pisan): por punto, gana el
 *    cambio más reciente; los borrados se quedan marcados (no vuelven).
 *  - Desde una sesión de Claude: <RandomStudio>\checklists\checklist.py (lo pone electron/checklists.cjs); el escritorio
 *    abierto recoge su buzón cada 20 s (iniciarChecklists) y lo sube. */
import React from "react";
import { cloudFecha, cloudLoad, cloudSave, getSyncCode } from "./datos";
const { useState, useEffect, useCallback, useRef } = React;

export const APARTADOS = {
  historias: "RandomHistorias", cash: "RandomCash", fit: "RandomFit", studio: "RandomStudio", editor: "RandomEditor",
  clon: "RandomClon", verso: "RandomVerso", carental: "Carental",
  food: "RandomFood", rderandom: "RDeRandom", mdm: "MDM Studio",   // (15-12) él: «en vez de food, debe poner RandomFood»
};
const codigo = () => String(getSyncCode() || "").slice(0, 36) + "-checklists";
const norm = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9ñ]+/g, " ").trim();
const nuevoId = () => "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const vacio = () => ({ listas: Object.fromEntries(Object.entries(APARTADOS).map(([k, n], i) => [k, { nombre: n, orden: i }])), items: [] });

/** Junta dos copias: listas de las dos; por punto, el de «cambio» más reciente. */
function juntar(a, b) {
  const out = vacio();
  for (const x of [a, b]) if (x && x.listas) for (const [k, l] of Object.entries(x.listas)) out.listas[k] = { ...(out.listas[k] || {}), ...l };
  for (const k of Object.keys(out.listas)) if (APARTADOS[k]) out.listas[k].nombre = APARTADOS[k];   // el nombre bueno manda sobre el que se guardó
  const porId = new Map();
  for (const x of [a, b]) for (const i of (x && x.items) || []) { const p = porId.get(i.id); if (!p || (Number(i.cambio) || 0) > (Number(p.cambio) || 0)) porId.set(i.id, i); }
  out.items = [...porId.values()];
  return out;
}
async function leerNube() { const r = await cloudLoad(codigo()); return r && r.data ? juntar(vacio(), r.data) : null; }

/** Aplica una operación (de la app o de checklist.py). Devuelve true si cambió algo. */
function aplicar(d, op) {
  const ap = norm(op.apartado).replace(/\s+/g, "-").slice(0, 30) || "studio";
  const ahora = Date.now();
  const nuevo = !d.listas[ap];
  if (nuevo) d.listas[ap] = { nombre: APARTADOS[ap] || String(op.apartado).trim().slice(0, 40), orden: Object.keys(d.listas).length };
  if (op.op === "apartado") return nuevo;                 // (22-12) se guarda aunque aún no tenga puntos (antes desaparecía al recargar)
  const vivos = d.items.filter(i => i.apartado === ap && !i.borrado);
  const buscar = () => vivos.find(i => i.id === op.id || i.id === op.texto) || vivos.find(i => norm(i.texto) === norm(op.texto))
    || vivos.find(i => norm(op.texto).length > 3 && norm(i.texto).includes(norm(op.texto)));
  if (op.op === "anadir" || op.op === "añadir") {
    const texto = String(op.texto || "").trim().slice(0, 500);
    if (!texto || vivos.some(i => norm(i.texto) === norm(texto))) return false;
    d.items.push({ id: nuevoId(), apartado: ap, texto, hecho: !!op.hecho, de: String(op.de || "").slice(0, 20), creado: ahora, cambio: ahora, ...(op.hecho ? { hechoEn: ahora } : {}) });
    return true;
  }
  const i = buscar();
  if (!i) return false;
  if (op.op === "hecho") { if (i.hecho) return false; i.hecho = true; i.hechoEn = ahora; }
  else if (op.op === "pendiente") { if (!i.hecho) return false; i.hecho = false; delete i.hechoEn; }
  else if (op.op === "quitar") i.borrado = true;
  else if (op.op === "editar") { const t = String(op.nuevo || "").trim().slice(0, 500); if (!t || t === i.texto) return false; i.texto = t; }
  else return false;
  i.cambio = ahora;
  return true;
}
/** Lee la nube, aplica, guarda (y deja la copia para «checklist.py ver»). */
async function cambiar(ops) {
  const d = (await leerNube()) || vacio();
  let algo = false;
  for (const op of ops) algo = aplicar(d, op) || algo;
  if (algo) await cloudSave(codigo(), { ...d, guardado: new Date().toISOString() });
  try { if (window.studioFS && window.studioFS.checklistsEspejo) window.studioFS.checklistsEspejo(d); } catch (e) {}
  try { window.dispatchEvent(new Event("rs-checklists")); } catch (e) {}
  return d;
}

/** Escritorio: recoge el buzón de checklist.py cada 20 s (con la app abierta, en cualquier perfil). */
let _iniciado = false, _recogiendo = false;
export function iniciarChecklists() {
  if (_iniciado || !window.studioFS || !window.studioFS.checklistsEntrada) return;
  _iniciado = true;
  const vuelta = async () => {
    if (_recogiendo) return;
    _recogiendo = true;
    try {
      const r = await window.studioFS.checklistsEntrada();
      if (r && r.lotes && r.lotes.length) {
        await cambiar(r.lotes.flatMap(l => l.ops));
        await window.studioFS.checklistsHechos(r.lotes.map(l => l.archivo));
      }
    } catch (e) { /* sin nube: se reintenta en la siguiente vuelta (los archivos siguen en el buzón) */ }
    _recogiendo = false;
  };
  setTimeout(vuelta, 8000);
  setInterval(vuelta, 20000);
}

export function ChecklistsView({ toast }) {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [ap, setAp] = useState(() => { try { return localStorage.getItem("rds_checklist_ap") || "historias"; } catch (e) { return "historias"; } });
  const [texto, setTexto] = useState("");
  const [verHechas, setVerHechas] = useState(false);
  const [apNuevo, setApNuevo] = useState(null);   // (22-12) el nombre del apartado que se está creando
  const fecha = useRef(0);
  useEffect(() => { try { localStorage.setItem("rds_checklist_ap", ap); } catch (e) {} }, [ap]);
  const leer = useCallback(async (forzar) => {
    try {
      if (!forzar && fecha.current) { const f = await cloudFecha(codigo()); if (f && f <= fecha.current) return; }
      const r = await cloudLoad(codigo());
      fecha.current = r && r.updated_at ? new Date(r.updated_at).getTime() : Date.now();
      const datos = r && r.data ? juntar(vacio(), r.data) : vacio();
      setD(datos); setError("");
      try { if (window.studioFS && window.studioFS.checklistsEspejo) window.studioFS.checklistsEspejo(datos); } catch (e) {}
    } catch (e) { setError(e.message || String(e)); setD(x => x || vacio()); }
  }, []);
  useEffect(() => {
    leer(true);
    const t = setInterval(() => leer(false), 60000);
    const h = () => leer(true);
    window.addEventListener("rs-checklists", h);
    return () => { clearInterval(t); window.removeEventListener("rs-checklists", h); };
  }, [leer]);
  // (22-12) uno detrás de otro: el segundo punto escrito deprisa se perdía sin avisar (se vaciaba el cuadro y no se guardaba)
  const cola = useRef(Promise.resolve()), pendientes = useRef(0);
  const hacer = (ops, aviso) => {
    setD(x => { const c = juntar(vacio(), x || vacio()); for (const op of ops) aplicar(c, op); return c; });   // al momento en pantalla
    pendientes.current++;
    cola.current = cola.current.then(async () => {
      try { const nuevo = await cambiar(ops); fecha.current = Date.now(); if (pendientes.current === 1) setD(nuevo); if (aviso) toast(aviso); }
      catch (e) { toast("No se pudo guardar: " + (e.message || e)); const q = ops.find(o => o.op === "anadir"); if (q) setTexto(t => t || q.texto); if (pendientes.current === 1) leer(true); }
      pendientes.current--;
    });
    return cola.current;
  };
  const datos = d || vacio();
  const listas = Object.entries(datos.listas).sort((a, b) => (a[1].orden || 0) - (b[1].orden || 0));
  const delAp = datos.items.filter(i => i.apartado === ap && !i.borrado);
  const pend = delAp.filter(i => !i.hecho).sort((a, b) => (a.creado || 0) - (b.creado || 0));
  const hechas = delAp.filter(i => i.hecho).sort((a, b) => (b.hechoEn || b.cambio || 0) - (a.hechoEn || a.cambio || 0));
  const nPend = (k) => datos.items.filter(i => i.apartado === k && !i.borrado && !i.hecho).length;
  const anadir = () => { const t = texto.trim(); if (!t) return; setTexto(""); hacer([{ op: "anadir", apartado: ap, texto: t, de: "manu" }]); };
  const nuevoAp = () => {
    const n = (apNuevo || "").trim();
    setApNuevo(null);
    if (!n) return;
    const k = norm(n).replace(/\s+/g, "-").slice(0, 30);
    setAp(k);
    hacer([{ op: "apartado", apartado: n }]);
  };
  const tarjeta = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 14, padding: 12 };
  const Punto = ({ i }) => (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 10, padding: "9px 10px", borderRadius: 10, background: "var(--card-2)", border: "1px solid var(--border)" }}>
      <input type="checkbox" checked={!!i.hecho} onChange={() => hacer([{ op: i.hecho ? "pendiente" : "hecho", apartado: ap, id: i.id }])}
        style={{ width: 18, height: 18, marginTop: 1, accentColor: "var(--gold)", flex: "none", cursor: "pointer" }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13.5, lineHeight: 1.45, color: i.hecho ? "var(--text-3)" : "var(--text)", textDecoration: i.hecho ? "line-through" : "none", wordBreak: "break-word" }}>{i.texto}</div>
        <div style={{ fontSize: 11, color: "var(--text-3)" }}>{[i.de && i.de !== "manu" ? "de " + i.de.charAt(0).toUpperCase() + i.de.slice(1) : "", new Date(i.hecho ? (i.hechoEn || i.cambio) : i.creado).toLocaleDateString("es-ES", { day: "numeric", month: "short" })].filter(Boolean).join(" · ")}</div>
      </div>
      <button onClick={() => hacer([{ op: "quitar", apartado: ap, id: i.id }], "Punto quitado")} title="Quitar" className="rs-toque" style={{ fontSize: 14, color: "var(--text-3)", flex: "none", padding: "0 4px" }}>✕</button>
    </div>);
  return (
    <div style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
      <nav className="ck-apartados" style={{ ...tarjeta, flex: "1 1 200px", maxWidth: 260, display: "flex", flexDirection: "column", gap: 2, padding: 8 }}>
        <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: ".08em", color: "var(--text-3)", padding: "4px 10px 6px" }}>APARTADOS</div>
        {listas.map(([k, l]) => (
          <button key={k} onClick={() => setAp(k)} style={{ display: "flex", justifyContent: "space-between", gap: 8, textAlign: "left", padding: "8px 10px", borderRadius: 9, fontSize: 13, fontWeight: 700,
            background: ap === k ? "rgba(212,175,55,.12)" : "transparent", color: ap === k ? "var(--gold)" : "var(--text)" }}>
            <span>{l.nombre}</span><span style={{ color: nPend(k) ? "var(--text-2)" : "var(--text-3)", fontWeight: 600 }}>{nPend(k)}</span>
          </button>))}
        {apNuevo === null ? <button onClick={() => setApNuevo("")} style={{ textAlign: "left", padding: "8px 10px", fontSize: 12, fontWeight: 700, color: "var(--text-3)" }}>＋ Nuevo apartado</button>
          : <input autoFocus value={apNuevo} onChange={e => setApNuevo(e.target.value)} onBlur={nuevoAp} onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setApNuevo(null); }}
              placeholder="Nombre e Intro" aria-label="Nombre del apartado nuevo" maxLength={40} style={{ fontSize: 14, padding: "8px 10px", borderRadius: 9, border: "1px solid var(--border-gold)", background: "var(--bg-2)", color: "var(--text)", minWidth: 0 }} />}
      </nav>
      <div style={{ flex: "3 1 420px", minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
          <b style={{ fontFamily: "'Sora'", fontSize: 18 }}>{(datos.listas[ap] || {}).nombre || ap}</b>
          <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{pend.length} pendiente{pend.length === 1 ? "" : "s"} · {hechas.length} hecha{hechas.length === 1 ? "" : "s"}</span>
          {!d && <span style={{ fontSize: 12, color: "var(--text-3)" }}>Cargando…</span>}
          {error && <span style={{ fontSize: 12, color: "var(--red)" }}>Sin conexión con la nube: {error}</span>}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <input value={texto} onChange={e => setTexto(e.target.value)} onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") anadir(); }}
            placeholder="Añadir un punto y pulsar Intro…" style={{ flex: 1, minWidth: 0, fontSize: 13.5, padding: "10px 12px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)" }} />
          <button onClick={anadir} disabled={!texto.trim()} className="grad-gold" style={{ fontSize: 13, fontWeight: 800, borderRadius: 10, padding: "0 14px", color: "#000", opacity: texto.trim() ? 1 : .5 }}>Añadir</button>
        </div>
        {pend.map(i => <Punto key={i.id} i={i} />)}
        {d && !pend.length && <div style={{ fontSize: 13, color: "var(--text-3)", padding: "6px 2px" }}>Nada pendiente aquí.</div>}
        {hechas.length > 0 && <>
          <button onClick={() => setVerHechas(v => !v)} style={{ alignSelf: "flex-start", fontSize: 12.5, fontWeight: 700, color: "var(--text-2)", padding: "4px 0" }}>{verHechas ? "▼" : "▶"} Hechas ({hechas.length})</button>
          {verHechas && hechas.map(i => <Punto key={i.id} i={i} />)}
        </>}
        {window.studioFS && <div style={{ fontSize: 11.5, color: "var(--text-3)", marginTop: 6 }}>Desde una sesión de Claude: <code>python "&lt;RandomStudio&gt;\checklists\checklist.py" anadir {ap} "texto" --de maggi</code> (también <code>hecho</code>, <code>quitar</code> y <code>ver</code>).</div>}
      </div>
    </div>);
}
