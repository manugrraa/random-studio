import React from "react";
const { useState, useEffect, useRef } = React;
import { PERFILES, perfilActual } from "./perfiles";

/* ============================ APARTADOS (Ajustes, v3.29; v3.33 con orden) ============================
 * Qué apartados salen en la barra de cada perfil y en qué orden. Por defecto salen todos y en el orden de siempre;
 * aquí solo se guarda lo que cambias, en el almacén del perfil (perfiles.jsx separa el localStorage por perfil).
 * Configuración, Administración y Papelera siempre están, abajo.
 */
const K = "rds_modulos_off", K_ORDEN = "rds_modulos_orden";
const EVENTO = "rs-modulos";
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k) || "null") || def; } catch (e) { return def; } };
const avisar = () => window.dispatchEvent(new Event(EVENTO));

/* 29-11 (ReachIt): en una EMPRESA y sus NEGOCIOS los apartados van en la nube (iguales en el portátil, el ordenador y el
 * móvil). Los de la empresa los heredan todos sus negocios; un negocio puede encender («on») o apagar («off») alguno más.
 * De partida, una empresa solo lleva Brutos, RandomEditor y Convertidor (más Configuración, Administración y Papelera). */
const OFF_EMPRESA = ["calendar", "kanban", "tasks", "scheduled", "stats", "directos", "clips", "ranking", "historias", "randomchat", "agent"];
const perfilYEmpresa = () => {
  const p = PERFILES.find(x => x.id === perfilActual());
  if (!p || (p.tipo !== "empresa" && p.tipo !== "negocio")) return null;
  const e = p.tipo === "empresa" ? p : PERFILES.find(x => x.id === p.padre);
  return e ? { p, e } : null;
};
const offEmpresa = (e) => new Set((e.apartados && e.apartados.off) || OFF_EMPRESA);
/* (22-12, 4.181.0, Manu: «cada vídeo de cada perfil en su calendario correspondiente») lo que hereda un NEGOCIO: lo de su empresa,
 * pero con el Calendario puesto (estaba apagado de fábrica y no se veía). Si en la empresa se han elegido apartados, mandan esos. */
const offDeSerie = (pe) => { const off = offEmpresa(pe.e); if (pe.p !== pe.e && !(pe.e.apartados && pe.e.apartados.off)) off.delete("calendar"); return off; };
/* (15-12, 4.127.0) LIMPIEZA. Él: «limpiar los apartados que sobran (por ejemplo Ideas y tablero)». Eligió quitar Tablero,
 * Agente y RandomHistorias, y «en todos» sus perfiles de canal. Se apagan UNA vez por perfil y equipo (marca K_LIMPIEZA);
 * si los vuelve a encender en Configuración › Apartados, se quedan encendidos. En el perfil de RandomHistorias su propio
 * apartado no se toca (es lo suyo). Los locales y las empresas/negocios ya tienen sus propios apartados. */
const K_LIMPIEZA = "rds_limpieza_4127";
const esDeHistorias = () => { const id = String(perfilActual() || ""); const p = PERFILES.find(x => x.id === id); return /historias/i.test(id) || /historias/i.test((p && p.nombre) || ""); };
function limpiezaUnaVez() {
  try {
    const id = String(perfilActual() || "");
    if (!id || /^local-/.test(id) || localStorage.getItem(K_LIMPIEZA)) return;
    const off = new Set(leer(K, []));
    ["kanban", "agent", ...(esDeHistorias() ? [] : ["historias"])].forEach(x => off.add(x));
    localStorage.setItem(K, JSON.stringify([...off]));
    localStorage.setItem(K_LIMPIEZA, "1");
  } catch (e) {}
}
// (16-12, 4.144.0) Ideas (con series y «vídeo detectado») está en todos los perfiles, pero solo tiene sentido con Calendario:
// donde el Calendario está apagado (empresas, locales sin tocar), Ideas también.
export const modulosOff = () => { const off = modulosOffBase(); if (off.has("calendar")) off.add("ideasrdr"); return off; };
const modulosOffBase = () => {
  const pe = perfilYEmpresa();
  if (!pe) limpiezaUnaVez();
  // (30-11, 4.22.3, RandomVerso) un perfil LOCAL sin nada guardado sale como un negocio: Brutos, RandomEditor y Convertidor
  if (!pe) return new Set(leer(K, /^local-/.test(String(perfilActual() || "")) ? OFF_EMPRESA : []));
  const off = offDeSerie(pe);
  if (pe.p !== pe.e && pe.p.apartados) { for (const x of pe.p.apartados.off || []) off.add(x); for (const x of pe.p.apartados.on || []) off.delete(x); }
  return off;
};
async function guardarEnNube(perfil, apartados) {
  perfil.apartados = apartados;
  avisar();
  try {
    const [{ cloudToken, YT_BACKEND }, { accesoApi }] = await Promise.all([import("./datos"), import("./seguridad")]);
    const pe = perfilYEmpresa();
    const token = await cloudToken();
    await accesoApi(YT_BACKEND, "negocio", token, { que: "editar", id: perfil.id, apartados }, pe.e.id);
  } catch (e) { window.dispatchEvent(new CustomEvent("rs-toast", { detail: "No se pudieron guardar los apartados en la nube: " + (e.message || e) })); }
}
export function ponerModulo(id, encendido) {
  const pe = perfilYEmpresa();
  if (pe) {
    const a = { off: [], on: [], orden: [], ...(pe.p.apartados || {}) };
    if (pe.p === pe.e) {
      const off = offEmpresa(pe.e); encendido ? off.delete(id) : off.add(id);
      return void guardarEnNube(pe.p, { ...a, off: [...off] });
    }
    const deEmpresa = offDeSerie(pe).has(id);   // el negocio solo guarda lo que cambia respecto a su empresa
    const on = new Set(a.on), off = new Set(a.off);
    on.delete(id); off.delete(id);
    if (encendido && deEmpresa) on.add(id);
    if (!encendido && !deEmpresa) off.add(id);
    return void guardarEnNube(pe.p, { ...a, on: [...on], off: [...off] });
  }
  const off = modulosOffBase();   // (sin el «Ideas apagado» que se deduce del Calendario: eso no se guarda)
  encendido ? off.delete(id) : off.add(id);
  try { localStorage.setItem(K, JSON.stringify([...off])); } catch (e) {}
  avisar();
}
export const ordenModulos = () => {
  const pe = perfilYEmpresa();
  if (!pe) return leer(K_ORDEN, []);
  return (pe.p.apartados && pe.p.apartados.orden && pe.p.apartados.orden.length ? pe.p.apartados.orden : (pe.e.apartados && pe.e.apartados.orden)) || [];
};
export function ponerOrden(ids) {
  const pe = perfilYEmpresa();
  if (pe) return void guardarEnNube(pe.p, { off: [], on: [], ...(pe.p.apartados || {}), orden: ids || [] });
  try { ids ? localStorage.setItem(K_ORDEN, JSON.stringify(ids)) : localStorage.removeItem(K_ORDEN); } catch (e) {} avisar();
}

function useEvento(leerFn) {
  const [v, setV] = useState(leerFn);
  useEffect(() => { const h = () => setV(leerFn()); window.addEventListener(EVENTO, h); return () => window.removeEventListener(EVENTO, h); }, []);
  return v;
}
export const useModulosOff = () => useEvento(modulosOff);
export const useOrdenModulos = () => useEvento(ordenModulos);

/** Ordena las pestañas según lo elegido (las que no están en la lista, detrás y en su orden de siempre). */
export function ordenarTabs(tabs, orden) {
  const pos = (t, i) => { const k = (orden || []).indexOf(t.id); return t.grupo === "abajo" ? 1e6 + i : k < 0 ? 1e3 + i : k; };
  return tabs.map((t, i) => ({ t, p: pos(t, i) })).sort((a, b) => a.p - b.p).map(x => x.t);
}

const GRUPOS = { suelto: "Arriba", plan: "Planificación", canal: "Canal", produccion: "Producción", directos: "Directos", asistente: "Asistente" };

export function ModulosPanel({ modulos, toast, Fila }) {
  const off = useModulosOff();
  const orden = useOrdenModulos();
  const [arrastrando, setArrastrando] = useState(null);
  const [sobre, setSobre] = useState(null);
  const nombre = (PERFILES.find(p => p.id === perfilActual()) || PERFILES[0] || {}).nombre;
  const lista = ordenarTabs((modulos || []).filter(m => m.grupo !== "abajo"), orden);
  const encendidos = lista.filter(m => !off.has(m.id)).length;

  const cambiar = (m) => {
    const enc = off.has(m.id);
    if (!enc && encendidos <= 1) { toast("Deja al menos un apartado encendido"); return; }
    ponerModulo(m.id, enc);
  };
  // mover dentro de su grupo (la barra va agrupada)
  const mover = (m, destinoId) => {
    const ids = lista.map(x => x.id);
    const de = ids.indexOf(m.id);
    ids.splice(de, 1);
    const a = destinoId == null ? ids.length : ids.indexOf(destinoId);
    ids.splice(a < 0 ? ids.length : a, 0, m.id);
    ponerOrden(ids);
  };
  // ↑ / ↓: cambia el sitio con el de al lado (dentro del grupo)
  const paso = (m, d) => {
    const ids = lista.map(x => x.id), mismos = lista.filter(x => x.grupo === m.grupo).map(x => x.id);
    const j = mismos.indexOf(m.id) + d;
    if (j < 0 || j >= mismos.length) return;
    const a = ids.indexOf(m.id), b = ids.indexOf(mismos[j]);
    [ids[a], ids[b]] = [ids[b], ids[a]];
    ponerOrden(ids);
  };

  const grupos = [];
  lista.forEach(m => { let g = grupos.find(x => x.id === m.grupo); if (!g) grupos.push(g = { id: m.grupo, items: [] }); g.items.push(m); });
  const flecha = { width: 28, height: 28, borderRadius: 8, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text-2)", fontSize: 13, fontWeight: 800 };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>
          {(() => { const pe = perfilYEmpresa(); return pe ? (pe.p === pe.e
            ? <>Los apartados de <b style={{ color: "var(--text)" }}>todos los negocios de {nombre}</b> (cada negocio puede cambiar alguno en su propia Configuración). Se guardan en la nube.</>
            : <>Los apartados de <b style={{ color: "var(--text)" }}>{nombre}</b>: de partida, los de {pe.e.nombre}; lo que cambies aquí vale solo para este negocio. Se guardan en la nube.</>)
            : <>Cambia el orden (arrastrando o con las flechas) y apaga lo que no uses en <b style={{ color: "var(--text)" }}>{nombre}</b>. No se borra nada.</>; })()}
          <span style={{ color: "var(--gold)", fontWeight: 700 }}> {encendidos} de {lista.length} activados.</span>
        </div>
        <span style={{ flex: 1 }} />
        {orden.length > 0 && <button onClick={() => { ponerOrden(null); toast("Orden de siempre"); }} style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)", border: "1px solid var(--border)", borderRadius: 9, padding: "6px 11px" }}>Orden de siempre</button>}
      </div>
      {grupos.map(g => (
        <div key={g.id}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".08em", margin: "0 0 7px 2px" }}>{GRUPOS[g.id] || g.id}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {g.items.map((m, i) => {
              const enc = !off.has(m.id);
              return (
                <div key={m.id} draggable
                  onDragStart={(e) => { setArrastrando(m.id); e.dataTransfer.effectAllowed = "move"; }}
                  onDragOver={(e) => { const a = lista.find(x => x.id === arrastrando); if (a && a.grupo === m.grupo) { e.preventDefault(); setSobre(m.id); } }}
                  onDragLeave={() => setSobre(s => s === m.id ? null : s)}
                  onDrop={(e) => { e.preventDefault(); const a = lista.find(x => x.id === arrastrando); if (a && a.id !== m.id) mover(a, m.id); setArrastrando(null); setSobre(null); }}
                  onDragEnd={() => { setArrastrando(null); setSobre(null); }}
                  style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", borderRadius: 12, cursor: "grab",
                    background: enc ? "var(--card-2)" : "transparent", border: "1px solid " + (sobre === m.id ? "var(--gold)" : "var(--border)"),
                    opacity: arrastrando === m.id ? 0.4 : enc ? 1 : 0.6, transition: "border-color .12s, opacity .12s" }}>
                  <span style={{ color: "var(--text-3)", fontSize: 15, letterSpacing: -2, userSelect: "none" }} title="Arrastra para mover">⋮⋮</span>
                  <span style={{ display: "flex", color: enc ? "var(--gold)" : "var(--text-3)" }}>{m.icon}</span>
                  <span style={{ flex: 1, fontSize: 13.5, fontWeight: 700, color: enc ? "var(--text)" : "var(--text-3)" }}>{m.label}</span>
                  <button onClick={() => paso(m, -1)} disabled={i === 0} title="Subir" style={{ ...flecha, opacity: i === 0 ? .35 : 1 }}>↑</button>
                  <button onClick={() => paso(m, 1)} disabled={i === g.items.length - 1} title="Bajar" style={{ ...flecha, opacity: i === g.items.length - 1 ? .35 : 1 }}>↓</button>
                  <button onClick={() => cambiar(m)} role="switch" aria-checked={enc} title={enc ? "Ocultar" : "Mostrar"}
                    style={{ width: 40, height: 22, borderRadius: 20, position: "relative", background: enc ? "var(--gold)" : "var(--border)", flexShrink: 0, transition: "background .15s" }}>
                    <span style={{ position: "absolute", top: 3, left: enc ? 21 : 3, width: 16, height: 16, borderRadius: 20, background: "#fff", transition: "left .15s" }} />
                  </button>
                </div>);
            })}
          </div>
        </div>))}
    </div>);
}


/* 29-11 (ReachIt): los negocios de la empresa (solo dentro del perfil de la empresa): crear y renombrar. */
export function NegociosPanel({ toast }) {
  const pe = perfilYEmpresa();
  const [, rep] = useState(0);
  const [nuevo, setNuevo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  if (!pe || pe.p !== pe.e) return null;
  const negocios = PERFILES.filter(x => x.padre === pe.e.id);
  const llamar = async (cuerpo) => {
    const [{ cloudToken, YT_BACKEND }, { accesoApi }] = await Promise.all([import("./datos"), import("./seguridad")]);
    const token = await cloudToken();
    return accesoApi(YT_BACKEND, "negocio", token, cuerpo, pe.e.id);
  };
  const crear = async () => {
    const nombre = nuevo.trim();
    if (nombre.length < 2 || ocupado) return;
    setOcupado(true);
    try {
      const j = await llamar({ que: "crear", nombre });
      PERFILES.push({ ...j.perfil, activo: true, lema: "Negocio", avatar: null });
      setNuevo(""); toast("Negocio «" + nombre + "» creado: sale en la pantalla de perfiles, dentro de " + pe.e.nombre); rep(n => n + 1);
    } catch (e) { toast(e.message || String(e)); }
    setOcupado(false);
  };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: 12.5, color: "var(--text-2)" }}>Cada negocio tiene sus brutos, sus carpetas y sus vídeos. Todos entran con la cuenta de Google de {pe.e.nombre} y usan su permiso en cada equipo.</div>
      {negocios.map(n => <FilaNegocio key={n.id} n={n} llamar={llamar} toast={toast} />)}
      {!negocios.length && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Todavía no hay negocios.</div>}
      <div style={{ display: "flex", gap: 8 }}>
        <input value={nuevo} onChange={e => setNuevo(e.target.value)} onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") crear(); }} placeholder="Nombre del negocio (p. ej. Carental)"
          style={{ flex: 1, minWidth: 0, background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 9, padding: "9px 11px", color: "var(--text)", fontSize: 13 }} />
        <button onClick={crear} disabled={ocupado || nuevo.trim().length < 2} style={{ fontSize: 12.5, fontWeight: 800, color: "#000", background: "var(--gold)", borderRadius: 9, padding: "8px 14px", opacity: ocupado || nuevo.trim().length < 2 ? .5 : 1 }}>{ocupado ? "Creando…" : "Crear negocio"}</button>
      </div>
    </div>);
}
/* (5-12, él: «a MDM le vamos a dar unas credenciales… desde el móvil no me deja meterme en MDM») el usuario y la contraseña
 * de la EMPRESA: con ellos, otro equipo (el móvil) entra en ella y en todos sus negocios sin su cuenta de Google. Se
 * guardan desde aquí, dentro de la empresa, con la sesión de Google de este equipo (el servidor la guarda cifrada y
 * comprueba que es la de la empresa). La contraseña la eliges tú: el servidor solo guarda su huella. */
export function CredencialesPanel({ toast }) {
  const pe = perfilYEmpresa();
  const [estado, setEstado] = useState(undefined);     // undefined = mirando; null = sin credenciales; { usuario, actualizado }
  const [form, setForm] = useState(null);              // { usuario, clave, otra }
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState("");
  const llamar = async (cuerpo) => {
    const [{ cloudToken, YT_BACKEND }, { accesoApi }] = await Promise.all([import("./datos"), import("./seguridad")]);
    const token = await cloudToken();
    return accesoApi(YT_BACKEND, "credenciales", token, cuerpo, pe.e.id);
  };
  useEffect(() => { if (pe && pe.p === pe.e) llamar({ que: "ver" }).then(j => setEstado(j.credenciales || null)).catch(e => { setEstado(null); setError(e.message || String(e)); }); }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!pe || pe.p !== pe.e) return null;
  const guardar = async () => {
    setError("");
    const usuario = (form.usuario || "").trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,30}$/.test(usuario)) { setError("El usuario: de 3 a 30 letras o números, sin espacios (vale . _ -)"); return; }
    if ((form.clave || "").length < 10) { setError("La contraseña tiene que tener al menos 10 caracteres"); return; }
    if (form.clave !== form.otra) { setError("Las dos contraseñas no coinciden"); return; }
    setOcupado(true);
    try {
      const { ytGetTokens, ytEnsureToken } = await import("./datos");
      await ytEnsureToken();
      const t = ytGetTokens();
      if (!t || !t.refresh_token) throw new Error("La sesión de Google de este equipo no se puede compartir: en Configuración → Cuenta, desconecta Google y vuelve a conectarlo con la cuenta de " + pe.e.nombre);
      const j = await llamar({ que: "poner", usuario, clave: form.clave, refresh_token: t.refresh_token });
      setEstado(j.credenciales); setForm(null);
      toast("Credenciales guardadas: entra en " + pe.e.nombre + " desde cualquier equipo con «" + usuario + "»");
    } catch (e) { setError(e.message || String(e)); }
    setOcupado(false);
  };
  const quitar = async () => {
    if (!window.confirm("¿Quitar el usuario y la contraseña de " + pe.e.nombre + "?\n\nYa no se podrá entrar con ellos. Los equipos que ya entraron siguen dentro: para echarlos, recházalos en Administración → Equipos.")) return;
    setOcupado(true);
    try { await llamar({ que: "quitar" }); setEstado(null); toast("Credenciales quitadas"); } catch (e) { setError(e.message || String(e)); }
    setOcupado(false);
  };
  const campo = { background: "var(--bg)", border: "1px solid var(--border)", borderRadius: 9, padding: "9px 11px", color: "var(--text)", fontSize: 13, minWidth: 0 };
  const boton = { fontSize: 12.5, fontWeight: 800, borderRadius: 9, padding: "8px 14px" };
  const fecha = estado && estado.actualizado ? new Date(estado.actualizado).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }) : "";
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: 13.5, fontWeight: 800 }}>Entrar con usuario y contraseña</div>
      <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.5 }}>
        Para entrar en {pe.e.nombre} y en todos sus negocios desde un equipo que no tiene su cuenta de Google (el móvil): en la pantalla de perfiles, «+» → «Empresa con usuario y contraseña». Ese equipo entra al momento, sin esperar al portátil, y te llega un aviso cada vez que alguien entra así.</div>
      {estado === undefined && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Mirando…</div>}
      {estado === null && !form && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Todavía no tiene usuario ni contraseña.</div>}
      {estado && !form && <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--card-2)", flexWrap: "wrap" }}>
        <span style={{ fontSize: 13 }}>Usuario <b>{estado.usuario}</b>{fecha ? <span style={{ color: "var(--text-3)" }}> · desde el {fecha}</span> : null}</span>
      </div>}
      {estado !== undefined && !form && <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button onClick={() => { setError(""); setForm({ usuario: estado ? estado.usuario : "", clave: "", otra: "" }); }} disabled={ocupado} style={{ ...boton, color: "#000", background: "var(--gold)" }}>{estado ? "Cambiar la contraseña" : "Crear usuario y contraseña"}</button>
        {estado && <button onClick={quitar} disabled={ocupado} style={{ ...boton, color: "var(--red)", border: "1px solid var(--border)", background: "var(--card-2)" }}>Quitar</button>}
      </div>}
      {form && <form onSubmit={e => { e.preventDefault(); guardar(); }} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <input name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} value={form.usuario} onChange={e => setForm({ ...form, usuario: e.target.value })} onKeyDown={e => e.stopPropagation()} placeholder="Usuario (p. ej. mdm)" style={campo} />
        <input type="password" autoComplete="new-password" value={form.clave} onChange={e => setForm({ ...form, clave: e.target.value })} onKeyDown={e => e.stopPropagation()} placeholder="Contraseña (mínimo 10 caracteres)" style={campo} />
        <input type="password" autoComplete="new-password" value={form.otra} onChange={e => setForm({ ...form, otra: e.target.value })} onKeyDown={e => e.stopPropagation()} placeholder="Repite la contraseña" style={campo} />
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button type="button" onClick={() => { setForm(null); setError(""); }} style={{ ...boton, color: "var(--text)", border: "1px solid var(--border)", background: "var(--card-2)" }}>Cancelar</button>
          <button type="submit" disabled={ocupado} style={{ ...boton, color: "#000", background: "var(--gold)", opacity: ocupado ? .6 : 1 }}>{ocupado ? "Guardando…" : "Guardar"}</button>
        </div>
      </form>}
      {error && <div style={{ fontSize: 12.5, color: "var(--red)" }}>{error}</div>}
    </div>);
}
function FilaNegocio({ n, llamar, toast }) {
  const [nombre, setNombre] = useState(n.nombre);
  const guardar = async () => {
    const v = nombre.trim();
    if (v.length < 2 || v === n.nombre) { setNombre(n.nombre); return; }
    try { await llamar({ que: "editar", id: n.id, nombre: v }); n.nombre = v; toast("Nombre cambiado"); } catch (e) { toast(e.message || String(e)); setNombre(n.nombre); }
  };
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--card-2)" }}>
      <span style={{ width: 28, height: 28, borderRadius: 8, background: "var(--bg-2)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, color: "var(--gold)" }}>{(n.nombre || "?")[0].toUpperCase()}</span>
      <input value={nombre} onChange={e => setNombre(e.target.value)} onBlur={guardar} onKeyDown={e => { e.stopPropagation(); if (e.key === "Enter") e.currentTarget.blur(); }}
        title="Cambia el nombre y pulsa Intro" style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", color: "var(--text)", fontSize: 13.5, fontWeight: 700 }} />
    </div>);
}


/* 29-11 (él: «que el uso de Claude funcione por perfiles… y que se pueda cambiar en el momento»): la cuenta de Claude de
 * ESTE perfil. Se guarda en la nube y llega a todos los equipos (también se cambia desde el móvil). «La del equipo» = la
 * elección de siempre de cada equipo (Administración → Claude). */
export function IaPerfilPanel({ toast }) {
  const p = PERFILES.find(x => x.id === perfilActual()) || {};
  const [ia, setIa] = useState(p.ia || "auto");
  const [aqui, setAqui] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  useEffect(() => { if (window.studioFS && window.studioFS.claudeCuentas) window.studioFS.claudeCuentas().then(r => setAqui((r && r.cuentas || []).map(c => c.nombre))).catch(() => setAqui([])); else setAqui(null); }, []);
  const nombres = [...new Set(["maggi", "claudie", ...(aqui || []), ...PERFILES.map(x => x.ia).filter(Boolean)])];
  const poner = async (v) => {
    if (ocupado) return;
    setOcupado(true);
    try {
      const [{ YT_BACKEND }, { accesoApi }] = await Promise.all([import("./datos"), import("./seguridad")]);
      await accesoApi(YT_BACKEND, "ia", null, { perfil: p.id, ia: v });
      p.ia = v === "auto" ? null : v; setIa(v);
      try { if (window.studioFS && window.studioFS.claudePorPerfil) window.studioFS.claudePorPerfil(Object.fromEntries(PERFILES.filter(x => x.ia).map(x => [x.id, x.ia]))); } catch (e) {}
      toast(v === "auto" ? "Este perfil usa la cuenta de cada equipo" : "Este perfil usa la cuenta de Claude «" + v + "» en todos los equipos");
    } catch (e) { toast(e.message || String(e)); }
    setOcupado(false);
  };
  const cap = (n) => n.charAt(0).toUpperCase() + n.slice(1);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.5 }}>Con qué cuenta de Claude trabaja <b style={{ color: "var(--text)" }}>{p.nombre || "este perfil"}</b> (guiones, montajes, subtítulos…) en todos los equipos. Cámbiala cuando una cuenta vaya más gastada que la otra.</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {["auto", ...nombres].map(n => {
          const on = ia === n, falta = n !== "auto" && aqui && !aqui.includes(n);
          return <button key={n} onClick={() => poner(n)} disabled={ocupado}
            title={falta ? "Este equipo todavía no tiene el permiso de esta cuenta: aquí se usará la del equipo hasta que lo añadas (Administración → Claude)" : ""}
            style={{ fontSize: 13, fontWeight: 800, borderRadius: 10, padding: "9px 14px", border: "1px solid " + (on ? "var(--gold)" : "var(--border)"),
              background: on ? "var(--gold)" : "var(--card-2)", color: on ? "#000" : "var(--text)", opacity: ocupado ? .6 : 1 }}>
            {n === "auto" ? "La del equipo" : cap(n)}{falta ? " ⚠" : ""}</button>;
        })}
      </div>
      {aqui && aqui.length === 0 && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Este equipo no tiene ninguna cuenta de Claude guardada (Administración → Claude).</div>}
    </div>);
}
