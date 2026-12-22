/* RandomFood (8-12-2026): subir (o cambiar) una comida y ponerle tu nota.
 *  - Fotos: hasta 4. Se comprimen al elegirlas (api.js › prepararFoto) y se suben al darle a «Subir».
 *  - Tipo: Casa / Bar o restaurante / Calle. Fuera de casa cuenta también la calidad-precio.
 *  - Sitio: buscador de OpenStreetMap o «Estoy aquí» (los bares y restaurantes a 150 m). En casa, un texto libre.
 *  - Quién lo ve: el grupo (por defecto, el último usado), todos o solo yo.
 *  - Tu nota: un deslizador de 0 a 10 por criterio (de medio en medio), con la nota que va saliendo. */
import React from "react";
import { api, borrarFotos, buscarSitios, idPublicacion, prepararFoto, sitiosCerca, subirFoto } from "./api";
import { ETIQUETAS, MAX_ETIQUETAS, SUPERS, hashtagsDe, limpiaEtiqueta, REPETIR, TIPOS, TITULO_COMBINADO, colorNota, criteriosDe, criteriosIniciales, fmtNota, fraseNota, notaDe, notaFila, partesDe } from "./criterios";
import { Boton, Campo, Chip, Entrada, Foto, Ic, ROJO, Seg, Ventana, estiloInput, hoyISO, toque, useMovil, Pie } from "./ui";
import { Avatar, Nombre } from "./avatar";
import { IconoGrupo } from "./icono";
const { useState, useEffect, useRef } = React;

/** (Food 0.21.0) Lo común de los formularios con fotos (Subir y EditarIdea):
 *  - `fotos` con ponFotos(): siempre se parte de lo que hay AHORA (quitar una foto mientras se preparaba otra la devolvía).
 *  - `preparando`: mientras se comprimen, no se puede subir (se subía sin las que faltaban).
 *  - `cerrar()`: si hay algo escrito, pregunta antes; y si se cierra sin guardar, borra del servidor las fotos ya subidas.
 *  - `subirTodas()`: las sube con el avance en el botón y con reintentos. */
export function useFotos({ iniciales, sucio, pregunta, onCerrar }) {
  const [fotos, set] = useState(iniciales), ahora = useRef(fotos), [preparando, setPreparando] = useState(0);
  const vistas = useRef([]), subidas = useRef(new Set()), intento = useRef(false), vivo = useRef(true);
  useEffect(() => { vivo.current = true; return () => { vivo.current = false; vistas.current.forEach(v => URL.revokeObjectURL(v)); }; }, []);
  const ponFotos = (v) => { const n = typeof v === "function" ? v(ahora.current) : v; ahora.current = n; set(n); return n; };
  /** Prepara los archivos de uno en uno y llama a `poner(foto)` con cada uno. Devuelve el último error (o ""). */
  const preparar = async (archivos, poner) => {
    let error = "";
    setPreparando(n => n + archivos.length);
    for (const a of archivos) {
      try { const p = await prepararFoto(a); if (vivo.current) { vistas.current.push(p.vista); poner(p); } else URL.revokeObjectURL(p.vista); } catch (e) { error = e.message || String(e); }
      setPreparando(n => n - 1);
    }
    return error;
  };
  const subirTodas = async (lista, onTexto) => {
    const listas = [];
    for (let i = 0; i < lista.length; i++) {
      const f = lista[i], t = "Subiendo foto" + (lista.length > 1 ? " " + (i + 1) + " de " + lista.length : "") + "…";
      if (!f.grande) { listas.push({ id: f.id, w: f.w, h: f.h }); continue; }
      onTexto(t); subidas.current.add(f.id);
      listas.push(await subirFoto(f, () => onTexto("Mala cobertura, reintentando…")));
    }
    return listas;
  };
  /** Desde aquí puede estar guardada aunque se corte: ya no se borra ninguna foto al cerrar. */
  const vaAGuardar = () => { intento.current = true; };
  const guardada = (listas) => { const usa = new Set(listas.map(f => f.id)), sobran = [...subidas.current].filter(id => !usa.has(id)); if (sobran.length) borrarFotos(sobran); };
  const cerrar = () => {
    if (sucio(ahora.current) && !window.confirm(pregunta)) return;
    if (!intento.current && subidas.current.size) borrarFotos([...subidas.current]);
    onCerrar();
  };
  return { fotos, ahora, ponFotos, preparando, preparar, subirTodas, vaAGuardar, guardada, cerrar };
}
/** (Food 0.21.0) El precio como se escribe aquí: «12,50», «12.50», «1.250» o «1.250,50». null = vacío, NaN = no se entiende. */
export function leerPrecio(t) {
  let s = String(t || "").trim().replace(/\s|€/g, "");
  if (!s) return null;
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  else s = s.replace(",", ".");
  return /^\d*\.?\d*$/.test(s) && /\d/.test(s) ? Number(s) : NaN;
}

/** Los deslizadores de la nota (también se usan en «Poner mi nota»). */
export function Deslizadores({ tipo, valor, onCambio, sinCabecera }) {
  // (Food 0.22.0) en el móvil, − y + a los lados: media nota con el dedo no depende del pulso (y en el iPhone tocar la raya no mueve nada)
  const nota = notaDe(valor, tipo), movil = useMovil();
  return <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
    {!sinCabecera && <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", ...(movil ? { position: "sticky", top: -6, zIndex: 2, background: "linear-gradient(var(--card), var(--card)), var(--bg-2)" } : {}) }}>
      <b style={{ fontSize: 34, fontWeight: 900, color: colorNota(nota), fontVariantNumeric: "tabular-nums", minWidth: 64 }}>{fmtNota(nota)}</b>
      <div style={{ display: "flex", flexDirection: "column" }}><span style={{ fontWeight: 800, color: colorNota(nota) }}>{fraseNota(nota)}</span>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>Tu nota (el sabor cuenta el triple)</span></div>
    </div>}
    {criteriosDe(tipo).map(c => { const v = valor[c.id] != null ? valor[c.id] : 7; return (
      <div key={c.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <b style={{ fontSize: 14.5 }}>{c.nombre}</b>{c.peso > 1 && <span style={{ fontSize: 11, fontWeight: 800, color: "var(--text-3)" }}>×{String(c.peso).replace(".", ",")}</span>}
          <b style={{ marginLeft: "auto", fontSize: 17, color: colorNota(v), fontVariantNumeric: "tabular-nums" }}>{fmtNota(v)}</b>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {movil && <PasoNota signo="−" nombre={"Bajar " + c.nombre} tope={v <= 0} onClick={() => onCambio({ ...valor, [c.id]: Math.max(0, v - 0.5) })} />}
          <input type="range" min={0} max={10} step={0.5} value={v} onChange={e => onCambio({ ...valor, [c.id]: Number(e.target.value) })} className="rfo-rango"
            style={{ width: "100%", minWidth: 0, flex: 1, accentColor: colorNota(v), height: movil ? 44 : 30 }} aria-label={c.nombre} />
          {movil && <PasoNota signo="+" nombre={"Subir " + c.nombre} tope={v >= 10} onClick={() => onCambio({ ...valor, [c.id]: Math.min(10, v + 0.5) })} />}
        </div>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>{c.ayuda}</span>
      </div>); })}
  </div>;
}
const PasoNota = ({ signo, nombre, tope, onClick }) => <button type="button" onClick={onClick} disabled={tope} aria-label={nombre}
  style={{ width: 44, height: 44, flex: "none", borderRadius: "50%", border: "1px solid rgba(255,255,255,.1)", background: "rgba(255,255,255,.06)", color: "var(--text)", fontSize: 22, fontWeight: 700, lineHeight: 1, opacity: tope ? .35 : 1, touchAction: "manipulation" }}>{signo}</button>;
export function Repetir({ valor, onCambio }) {
  const movil = useMovil();
  return <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    <b style={{ fontSize: 14.5 }}>¿Lo repetirías?</b>
    {movil ? <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>{REPETIR.map(r => { const on = valor === r.id;
      return <button key={r.id} type="button" aria-pressed={on} onClick={() => onCambio(on ? null : r.id)} style={{ minHeight: 46, borderRadius: 999, fontSize: 14.5, fontWeight: 800, border: "1px solid " + (on ? r.color + "73" : "rgba(255,255,255,.1)"), background: on ? r.color + "24" : "rgba(255,255,255,.05)", color: on ? r.color : "var(--text-2)" }}>{r.nombre}</button>; })}</div>
    : <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{REPETIR.map(r => <Chip key={r.id} on={valor === r.id} color={r.color} onClick={() => onCambio(valor === r.id ? null : r.id)}>{r.nombre}</Chip>)}</div>}
  </div>;
}

/** (4.76.0) La nota de un PLATO COMBINADO: cada comida con sus deslizadores. Se toca una comida para puntuarla; «No la
 *  probé» la deja sin nota (no cuenta). Arriba, la tuya: la media de las comidas que puntúas.
 *  valor = { idComida: criterios }. `fotoDe(p)` da la foto de cada comida. */
export function NotasPorComida({ tipo, partes, fotoDe, valor, onCambio, abrirPrimera }) {
  const [abierta, setAbierta] = useState(null);
  const abrir = (p) => {
    if (abierta === p.id) return setAbierta(null);
    setAbierta(p.id);
    if (!valor[p.id]) onCambio({ ...valor, [p.id]: criteriosIniciales(tipo) });
  };
  useEffect(() => { if (abrirPrimera && partes[0]) abrir(partes[0]); }, []);
  const media = notaFila({ partes: valor }, tipo, partes), n = partes.filter(p => valor[p.id]).length;
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
      <b style={{ fontSize: 34, fontWeight: 900, color: colorNota(media), fontVariantNumeric: "tabular-nums", minWidth: 64 }}>{fmtNota(media)}</b>
      <div style={{ display: "flex", flexDirection: "column" }}><span style={{ fontWeight: 800, color: colorNota(media) }}>{media == null ? "Toca una comida para puntuarla" : fraseNota(media)}</span>
        <span style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.4 }}>Tu nota: la media de {n === 1 ? "la comida que puntúas" : "las " + (n || "") + " comidas que puntúas"}</span></div>
    </div>
    {partes.map((p, i) => { const cr = valor[p.id], v = cr ? notaDe(cr, tipo) : null, ab = abierta === p.id;
      return <div key={p.id} style={{ borderRadius: 14, background: "var(--card)", border: "1px solid " + (ab ? "rgba(255,77,61,.5)" : "var(--border)"), overflow: "hidden" }}>
        <button type="button" onClick={() => abrir(p)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "8px 12px 8px 8px", minHeight: 58, textAlign: "left", color: "var(--text)", touchAction: "manipulation" }}>
          <Foto foto={fotoDe(p)} peque style={{ width: 42, height: 42, borderRadius: 10, flex: "none" }} />
          <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
            <b style={{ fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.titulo || "Comida " + (i + 1)}</b>
            <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{cr ? (ab ? "Puntuando" : "Toca para cambiarla") : "Sin nota · toca para puntuarla"}</span></span>
          <b style={{ fontSize: 21, fontWeight: 900, color: cr ? colorNota(v) : "var(--text-3)", fontVariantNumeric: "tabular-nums" }}>{cr ? fmtNota(v) : "—"}</b>
          <Ic n={ab ? "arriba" : "abajo"} tam={18} color="var(--text-3)" />
        </button>
        {ab && cr && <div style={{ padding: "4px 14px 14px", display: "flex", flexDirection: "column", gap: 12 }}>
          <Deslizadores tipo={tipo} valor={cr} onCambio={(x) => onCambio({ ...valor, [p.id]: x })} sinCabecera />
          <button type="button" onClick={() => { const o = { ...valor }; delete o[p.id]; onCambio(o); setAbierta(null); }}
            style={{ alignSelf: "flex-start", fontSize: 13, fontWeight: 700, color: "var(--text-3)", padding: "6px 0" }}>No la probé (dejarla sin nota)</button>
        </div>}
      </div>; })}
  </div>;
}

/** Poner o cambiar mi nota de una comida. */
export function PonerNota({ comida, mia, onCerrar, onHecho }) {
  const partes = partesDe(comida);
  const [crP, setCrP] = useState(() => { const o = {}, cp = (mia && mia.criterios && mia.criterios.partes) || {}; for (const p of partes || []) if (cp[p.id]) o[p.id] = { ...criteriosIniciales(comida.tipo), ...cp[p.id] }; return o; });
  const [cr, setCr] = useState(() => ({ ...criteriosIniciales(comida.tipo), ...((mia && mia.criterios) || {}) }));
  const [repetir, setRepetir] = useState(mia ? mia.repetir : null), [comentario, setComentario] = useState((mia && mia.comentario) || "");
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const cerrar = () => { if (!ocupado && (comentario.trim() === ((mia && mia.comentario) || "").trim() || window.confirm("¿Salir sin guardar tu nota? Se pierde lo que has escrito."))) onCerrar(); };
  const guardar = async () => {
    setOcupado(true); setError("");
    if (partes && !Object.keys(crP).length) { setOcupado(false); return setError("Pon la nota de al menos una de las comidas"); }
    try { await api("nota_guardar", partes ? { id: comida.id, partes: crP, repetir, comentario } : { id: comida.id, criterios: cr, repetir, comentario }); onHecho(); }
    catch (e) { setError(e.message || String(e)); setOcupado(false); }
  };
  return <Ventana titulo={(mia ? "Cambiar mi nota · " : "Mi nota · ") + comida.plato} onCerrar={cerrar} ancho={520}
    pie={<Pie error={error}><Boton disabled={ocupado} onClick={cerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={ocupado} onClick={guardar} style={{ flex: 2 }}>{ocupado ? "Guardando…" : "Guardar mi nota"}</Boton></Pie>}>
    {partes ? <NotasPorComida tipo={comida.tipo} partes={partes} valor={crP} onCambio={setCrP} abrirPrimera={!mia}
        fotoDe={(p) => (comida.fotos || []).find(f => f.id === p.foto) || (comida.fotos || [])[0]} />
      : <Deslizadores tipo={comida.tipo} valor={cr} onCambio={setCr} />}
    <Repetir valor={repetir} onCambio={setRepetir} />
    <Campo etiqueta="Un comentario (opcional)"><textarea value={comentario} maxLength={500} rows={2} onChange={e => setComentario(e.target.value)} placeholder="Lo mejor, lo peor…" style={{ ...estiloInput, resize: "vertical" }} /></Campo>
  </Ventana>;
}

/** El buscador de sitios. */
const estiloSuper = { display: "inline-flex", alignItems: "center", gap: 6, minHeight: 38, padding: "6px 13px", borderRadius: 999, fontSize: 13.5, fontWeight: 700, whiteSpace: "nowrap",
  border: "1px solid rgba(255,255,255,.1)", background: "rgba(255,255,255,.05)", color: "var(--text-2)", touchAction: "manipulation", WebkitTapHighlightColor: "transparent" };
export function BuscarSitio({ valor, onCambio, tipo }) {
  const [texto, setTexto] = useState(""), [res, setRes] = useState([]), [estado, setEstado] = useState(""), [cerca, setCerca] = useState(null);
  const t = useRef(null), turno = useRef(0);   // (Food 0.21.0) una búsqueda que contesta tarde no pisa a la nueva ni a lo elegido
  useEffect(() => {
    clearTimeout(t.current); const n = ++turno.current;
    if (tipo === "super" || texto.trim().length < 3) { setRes([]); setEstado(""); return; }
    t.current = setTimeout(async () => {
      setEstado("Buscando…");
      try { const r = await buscarSitios(texto.trim(), cerca); if (n !== turno.current) return; setRes(r); setEstado(r.length ? "" : "No sale nada: escríbelo tal cual y usa «Poner este nombre»."); }
      catch (e) { if (n === turno.current) setEstado("El buscador de sitios no responde: escribe el nombre y dale a «Poner»."); }
    }, 750);
    return () => clearTimeout(t.current);
  }, [texto]);
  // (9-12) elegir: se cancela la búsqueda en marcha (si no, su resultado podía volver a pintar la lista) y se cierra el teclado
  // (Food 0.16.1) el click que llega justo después de elegir cae en «Cambiar» (aparece en el mismo sitio) y lo deshacía
  const elegidoEn = useRef(0);
  const elegirSitio = (s) => { elegidoEn.current = Date.now(); clearTimeout(t.current); turno.current++; setRes([]); setTexto(""); setEstado(""); try { document.activeElement && document.activeElement.blur(); } catch (e) {} onCambio(s); };
  const aqui = () => {
    if (!navigator.geolocation) return setEstado("Este dispositivo no deja saber dónde estás");
    clearTimeout(t.current); const n = ++turno.current;
    setEstado("Mirando dónde estás…");
    navigator.geolocation.getCurrentPosition(async (p) => {
      const c = { lat: p.coords.latitude, lon: p.coords.longitude }; setCerca(c);
      if (n !== turno.current) return;
      try { const r = await sitiosCerca(c.lat, c.lon); if (n !== turno.current) return; setRes(r); setEstado(r.length ? "Sitios a tu alrededor:" : "No hay bares ni restaurantes apuntados en el mapa a tu lado: búscalo por su nombre."); }
      catch (e) { if (n === turno.current) setEstado("Ahora no se pueden buscar los sitios de alrededor: escribe el nombre."); }
    }, (e) => n === turno.current && setEstado(e.code === 1 ? "Sin permiso para saber dónde estás (actívalo en los ajustes del navegador)" : "No se pudo saber dónde estás"), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };
  if (valor) return <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)" }}>
    <Ic n={tipo === "super" ? "super" : "pin"} color={ROJO} />
    <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{valor.nombre}</div>
      {(valor.direccion || valor.ciudad) && <div style={{ fontSize: 12.5, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{[valor.direccion, valor.ciudad].filter(Boolean).join(" · ")}</div>}</div>
    <Boton peque onClick={() => { if (Date.now() - elegidoEn.current > 600) onCambio(null); }}>Cambiar</Boton>
  </div>;
  // (Food 0.16.0) Él: «no quiero poner la ubicación… da igual de qué Mercadona sea… simplemente el supermercado».
  // En súper solo se elige la cadena (o se escribe), sin buscar en el mapa ni «Estoy aquí».
  if (tipo === "super") return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    {/* (Food 0.16.1) Él: «clico en Mercadona y no hace nada… escrito Mercadona, le da a poner y no se pone». En el iPhone,
        con el teclado abierto, el toque cierra el teclado, la ventana se recoloca y el click se pierde: con toque() se
        elige al levantar el dedo (como los sitios de la búsqueda). */}
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{SUPERS.map(n => <button key={n} type="button" {...toque(() => elegirSitio({ nombre: n }))} style={estiloSuper}><Ic n="super" tam={14} />{n}</button>)}</div>
    <div style={{ display: "flex", gap: 8 }}>
      <Entrada value={texto} placeholder="Otro súper (escríbelo)" maxLength={60} enterKeyHint="done" onChange={e => setTexto(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && texto.trim()) { e.preventDefault(); elegirSitio({ nombre: texto.trim() }); } }} />
      <button type="button" {...toque(() => { const t = (texto || "").trim(); if (t) elegirSitio({ nombre: t }); })} style={{ ...estiloSuper, flex: "none", minHeight: 44, padding: "0 16px", fontWeight: 800, color: texto.trim() ? "#fff" : "var(--text-3)", background: texto.trim() ? ROJO : "rgba(255,255,255,.05)", border: "none" }}>Poner</button>
    </div>
  </div>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <div style={{ display: "flex", gap: 8 }}>
      <Entrada value={texto} placeholder={tipo === "casa" ? "Casa de… (o búscalo)" : "Nombre del sitio"} onChange={e => setTexto(e.target.value)} />
      {tipo !== "casa" && <Boton peque icono="gps" onClick={aqui} style={{ flex: "none" }}>Estoy aquí</Boton>}
    </div>
    {estado && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{estado}</div>}
    {res.map(s => <button key={s.osm + s.nombre} type="button" {...toque(() => elegirSitio(s))} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 10px", borderRadius: 10, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", minHeight: 48, touchAction: "manipulation", width: "100%", color: "var(--text)" }}>
      <Ic n="pin" tam={16} color="var(--text-3)" /><div style={{ minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: 14 }}>{s.nombre}</div>
        <div style={{ fontSize: 12, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{[s.direccion, s.ciudad].filter(Boolean).join(" · ")}</div></div></button>)}
    {texto.trim().length >= 2 && <button type="button" {...toque(() => elegirSitio({ nombre: texto.trim(), ...(cerca || {}) }))} style={{ alignSelf: "flex-start", minHeight: 40, padding: "8px 14px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", color: "var(--text)", fontWeight: 700, fontSize: 13.5, touchAction: "manipulation" }}>Poner «{texto.trim().slice(0, 30)}»</button>}
  </div>;
}

/** (9-12) ¿Quién lo ha hecho? Él: «que se pueda poner por quién está hecho… el @ del usuario… el pollo lo ha hecho José,
 *  que no tiene cuenta; cuando tenga, lo podré etiquetar». Yo, alguien del grupo, otra cuenta (buscándola) o un nombre
 *  suelto. valor = { id } | { nombre } | null. */
function QuienLoHizo({ valor, onCambio, yo, miembros, usuarios }) {
  const [otra, setOtra] = useState(false), [q, setQ] = useState(""), [gente, setGente] = useState([]), [extra, setExtra] = useState({});
  useEffect(() => { if (!otra) return; let vale = true; const t = setTimeout(() => api("gente", { q }).then(r => vale && setGente(r.gente)).catch(() => {}), q ? 350 : 0); return () => { vale = false; clearTimeout(t); }; }, [q, otra]);
  const us = { ...usuarios, ...extra, [yo.id]: yo };
  const fijos = [yo.id, ...miembros.filter(x => x !== yo.id)];
  const esFijo = valor && valor.id && fijos.includes(valor.id);
  const poner = (v) => { onCambio(v); setOtra(false); setQ(""); };
  const nombreDe = (u) => u ? (u.id === yo.id ? "Yo" : u.nombre || "@" + u.usuario) : "";
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {fijos.map(id => { const u = us[id]; if (!u) return null; const on = !!(valor && valor.id === id);
        return <Chip key={id} on={on} color="#FACC15" onClick={() => poner(on ? null : { id })}><Avatar u={u} tam={20} />{nombreDe(u)}</Chip>; })}
      {valor && !esFijo && <Chip on color="#FACC15" onClick={() => poner(null)}>{valor.id ? <><Avatar u={us[valor.id]} tam={20} />{nombreDe(us[valor.id]) || "Otra cuenta"}</> : valor.nombre}<Ic n="x" tam={13} /></Chip>}
      <Chip on={otra} onClick={() => setOtra(!otra)} icono="buscar">Otra persona</Chip>
    </div>
    {otra && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <Entrada value={q} autoFocus placeholder="Nombre o @usuario" autoCapitalize="words" onChange={e => setQ(e.target.value)} />
      {gente.filter(p => !fijos.includes(p.id)).slice(0, 6).map(p => <button key={p.id} type="button" {...toque(() => { setExtra(x => ({ ...x, [p.id]: p })); poner({ id: p.id }); })}
        style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", minHeight: 46, borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)", touchAction: "manipulation", width: "100%" }}>
        <Avatar u={p} tam={30} /><Nombre u={p} tam={14} conUsuario /></button>)}
      {q.trim().replace(/^@/, "").length >= 2 && <button type="button" {...toque(() => poner({ nombre: q.trim().replace(/^@/, "") }))}
        style={{ alignSelf: "flex-start", minHeight: 40, padding: "8px 14px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", color: "var(--text)", fontWeight: 700, fontSize: 13.5, touchAction: "manipulation" }}>
        Poner «{q.trim().replace(/^@/, "").slice(0, 30)}» (aún no tiene cuenta)</button>}
    </div>}
    <span style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.45 }}>{valor && valor.id && valor.id !== yo.id
      ? "Le llegará un aviso y tiene que aceptar: hasta entonces no sale en la foto ni en su perfil."
      : "Sale en la foto como «Hecho por…» y en su perfil. Si aún no tiene cuenta, pon su nombre; cuando entre, cambia la comida y etiquétalo (tendrá que aceptar)."}</span>
  </div>;
}

/** (4.76.0) Las comidas de un plato combinado: la portada (se puede cambiar) y cada comida con su foto y su nombre,
 *  en el orden que quieras (flechas) o por nota. */
function ComidasDelCombinado({ fotos, partes, fotoDe, onPartes, onPedirFoto, onElegir, onMover, onQuitar, hayNotas, onOrdenar, lleno }) {
  const botonPeque = { width: 34, height: 30, borderRadius: 9, display: "flex", alignItems: "center", justifyContent: "center", background: "var(--card)", border: "1px solid var(--border)", color: "var(--text-2)", touchAction: "manipulation" };
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    {/* la portada */}
    {fotos.length ? <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 8, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
      <Foto foto={fotos[0]} peque onClick={() => onElegir("portada")} style={{ width: 76, height: 76, borderRadius: 12, flex: "none", cursor: "pointer" }} />
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
        <b style={{ fontSize: 14.5 }}>Portada</b>
        <span style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.4 }}>La primera foto. Lleva el nombre, la nota media y las 3 mejores comidas.</span>
        <Boton peque icono="camara" onClick={() => onElegir("portada")} style={{ alignSelf: "flex-start" }}>Cambiar portada</Boton>
      </div>
    </div> : <button type="button" onClick={() => onPedirFoto(null)} style={{ minHeight: 120, borderRadius: 14, border: "2px dashed " + ROJO, background: "rgba(255,77,61,.08)", color: ROJO, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 13.5, fontWeight: 800 }}>
      <Ic n="camara" tam={28} />Foto de portada (con todo el plato)</button>}
    {/* las comidas */}
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <b style={{ fontSize: 14.5, flex: 1 }}>Comidas ({partes.length})</b>
      {hayNotas && <Chip icono="ordenar" onClick={onOrdenar}>Ordenar por nota</Chip>}
    </div>
    {partes.map((p, i) => <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: 6, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
      <button type="button" onClick={() => fotos.length ? onElegir(p.id) : onPedirFoto(null)} aria-label="Cambiar la foto" style={{ position: "relative", width: 56, height: 56, borderRadius: 11, overflow: "hidden", padding: 0, flex: "none" }}>
        <Foto foto={fotoDe(p)} peque style={{ width: "100%", height: "100%" }} />
        <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, fontSize: 9.5, fontWeight: 800, background: "rgba(0,0,0,.65)", color: "#fff", padding: "2px 0", textAlign: "center" }}>{!p.foto || (fotos[0] && p.foto === fotos[0].id) ? "Portada" : "Cambiar"}</span>
      </button>
      <input value={p.titulo} maxLength={80} placeholder={"Comida " + (i + 1) + ": su nombre"} onChange={e => { const t = e.target.value; onPartes(ps => ps.map(x => x.id === p.id ? { ...x, titulo: t } : x)); }}
        style={{ ...estiloInput, flex: 1, minWidth: 0, height: 44, padding: "0 10px" }} />
      <div style={{ display: "flex", flexDirection: "column", gap: 4, flex: "none" }}>
        <button type="button" disabled={i === 0} onClick={() => onMover(i, -1)} aria-label="Subir" style={{ ...botonPeque, width: 40, height: 32, opacity: i === 0 ? .35 : 1 }}><Ic n="arriba" tam={16} /></button>
        <button type="button" disabled={i === partes.length - 1} onClick={() => onMover(i, 1)} aria-label="Bajar" style={{ ...botonPeque, width: 40, height: 32, opacity: i === partes.length - 1 ? .35 : 1 }}><Ic n="abajo" tam={16} /></button>
      </div>
      <button type="button" onClick={() => onQuitar(p.id)} aria-label="Quitar comida" style={{ ...botonPeque, width: 34, height: 44, border: "none", background: "transparent", color: "var(--text-3)" }}><Ic n="x" tam={17} /></button>
    </div>)}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      {partes.length < 12 && !lleno && <Boton peque icono="camara" onClick={() => onPedirFoto("nueva")}>Añadir comidas con foto</Boton>}
      {partes.length < 12 && <Boton peque icono="mas" onClick={() => onPartes(ps => [...ps, { id: Math.random().toString(36).slice(2, 10).padEnd(8, "0"), titulo: "", foto: null }])}>Añadir sin foto</Boton>}
    </div>
    <span style={{ fontSize: 12, color: "var(--text-3)", lineHeight: 1.45 }}>Al pasar las fotos sale cada comida con su nota. Toca una foto para cambiarla; si no tiene foto propia, usa la portada.</span>
  </div>;
}

/** Subir una comida nueva (o cambiar una mía: `comida`). Con `idea` es «Cocinar idea» (8-12): el plato sale de una idea
 *  apuntada, con su nombre, tipo, sitio y grupo ya puestos; al subirlo la idea queda como hecha. */
export function Subir({ yo, grupos, usuarios = {}, comida, idea, onCerrar, onHecho }) {
  const editar = !!comida;
  if (!comida && idea) comida = { _deIdea: true, tipo: idea.tipo, plato: idea.titulo, sitio: idea.sitio, etiquetas: idea.etiquetas || [], ...(idea.grupo_id ? { visibilidad: "grupo", grupo_id: idea.grupo_id } : {}) };
  const [nuevoId] = useState(idPublicacion);
  const [tipo, setTipo] = useState((comida && comida.tipo) || "bar");
  const [crInicial] = useState(() => criteriosIniciales((comida && comida.tipo) || "bar"));
  const [plato, setPlato] = useState((comida && comida.plato) || "");
  const [sitio, setSitio] = useState((comida && comida.sitio) || null);
  const [fecha, setFecha] = useState((comida && comida.fecha) || hoyISO());
  const [precio, setPrecio] = useState(comida && comida.precio != null ? String(comida.precio).replace(".", ",") : "");
  const [etiquetas, setEtiquetas] = useState((comida && comida.etiquetas) || []);
  const [texto, setTexto] = useState((comida && comida.texto) || "");
  // (9-12) él: «aunque se suba en el grupo, se debe poder elegir que esa foto la vea todo el mundo y la nota que le
  // hemos dado entre los dos… pero nadie más puede opinar a no ser que esté en el grupo». Dos preguntas aparte:
  // de qué grupo es (el grupo la puntúa) y quién la ve (solo el grupo o todos). Sin grupo: todos o solo yo.
  // (9-12) ya no se elige quién lo ve foto a foto: él: «grupo público: todas sus fotos son públicas; grupo privado:
  // privadas… perfil público: todas tus fotos públicas; privado: solo tus seguidores». Lo decide el grupo o tu perfil.
  const puedoPublicar = (g) => !g.permisos || g.permisos.publicar !== "admins" || (g.admins || []).includes(yo.id) || g.creado_por === yo.id;
  const conAprobacion = (g) => g && g.permisos && g.permisos.publicar === "aprobacion" && !(g.admins || []).includes(yo.id) && g.creado_por !== yo.id;
  // (Food 0.15.0) Él: «predeterminadamente a la hora de subir una foto, que esté marcado mi perfil, no ningún grupo».
  // (Una idea de un grupo, o editar, siguen en su grupo.)
  const [grupo, setGrupo0] = useState(comida ? (comida.grupo_id || "") : "");
  // (Food 0.16.0) quién la puntúa (solo en un grupo). Él: «solo puede puntuarlo él, otra… a quien elija, y otra que
  // puntúa todo el mundo» (todo el grupo). Por defecto: grupo privado → todo el grupo; público → solo yo.
  const porDefecto = (gid) => { const g = grupos.find(x => x.id === gid); return g && g.visible === "publico" ? "yo" : "grupo"; };
  const [puntuan, setPuntuan] = useState(comida && comida.grupo_id && !comida._deIdea ? (comida.puntuan || "grupo") : porDefecto(comida && comida.grupo_id));
  const [puntuanIds, setPuntuanIds] = useState((comida && comida.puntuan_ids) || []);
  const setGrupo = (gid) => { setGrupo0(gid); if (!editar || gid !== (comida && comida.grupo_id)) { setPuntuan(porDefecto(gid)); setPuntuanIds([]); } };
  const [sinComentarios, setSinComentarios] = useState(!!(comida && comida.sin_comentarios));
  const [hechoPor, setHechoPor] = useState(() => comida && comida.hecho_por_id ? { id: comida.hecho_por_id } : comida && comida.hecho_por_nombre ? { nombre: comida.hecho_por_nombre } : null);
  const [cr, setCr] = useState(crInicial);
  const [conNota0, setConNota] = useState(!editar), conNota = conNota0;
  // (Food 0.22.0) En el móvil, dos pasos para subirla en la mesa: «el plato» (foto, qué es, sitio y dónde se sube) y «tu nota».
  // Lo que casi nunca hace falta en el momento (día, precio, etiquetas, notas…) va recogido en «Más detalles».
  // En el PC, y al cambiar una publicación, todo sigue en una sola hoja.
  const movil = useMovil() && !editar;
  const [paso, setPaso] = useState("plato"), [detalles, setDetalles] = useState(false), arriba = useRef(null);
  useEffect(() => { const x = arriba.current && arriba.current.parentElement; if (x) x.scrollTop = 0; }, [paso]);
  useEffect(() => { setError(""); }, [plato, precio]);   // lo que se acaba de corregir ya no sigue en rojo
  const [repetir, setRepetir] = useState(null);
  const [nueva, setNueva] = useState("");
  const [masTags, setMasTags] = useState(false);
  const crearEtiqueta = () => { const t = limpiaEtiqueta(nueva); if (!t) return; setEtiquetas(x => [...new Set([...x, t])].slice(0, MAX_ETIQUETAS)); setNueva(""); };
  const [ocupado, setOcupado] = useState(""), [error, setError] = useState("");
  // (4.76.0) PLATO COMBINADO. Él: «una foto con varias comidas… se llamará plato combinado (podrás cambiarlo: buffet
  // libre…)… para cada comida una foto con su título… el orden será el que el usuario quiera… manualmente o por nota…
  // las fotos las puedas ordenar y cambiar… si quieres cambiar la portada, la cambias». fotos[0] es la portada; cada
  // comida apunta a una de las fotos (o a ninguna = usa la portada). Las fotos que no usa nadie se quitan solas.
  const combinadoAntes = !!partesDe(comida);
  const [combinado, setCombinado] = useState(combinadoAntes);
  const [partes, setPartes0] = useState(() => (partesDe(comida) || []).map(p => ({ ...p }))), partesAhora = useRef(partes);
  const setPartes = (v) => { const n = typeof v === "function" ? v(partesAhora.current) : v; partesAhora.current = n; setPartes0(n); };
  const [crP, setCrP] = useState({});
  // lo escrito, para preguntar antes de cerrar (el tipo, el día y el grupo no cuentan: no cuesta nada volver a ponerlos)
  const huella = (fs) => JSON.stringify([fs.map(f => f.id), plato.trim(), sitio, precio, texto.trim(), etiquetas, hechoPor, partes.map(p => [p.titulo, p.foto])]);
  const deInicio = useRef(null);
  const F = useFotos({ iniciales: () => (comida && comida.fotos) || [], sucio: (fs) => deInicio.current !== huella(fs), onCerrar,
    pregunta: editar ? "¿Salir sin guardar? Se pierden los cambios." : "¿Salir sin subirla? Se pierde lo que has puesto." });
  const { fotos, ponFotos: setFotos, preparando } = F;
  if (deInicio.current == null) deInicio.current = huella(fotos);
  const [eligiendo, setEligiendo] = useState(null);   // "portada" | id de una comida: la ventana para elegir su foto
  const destino = useRef(null);                       // para qué es la foto que se está eligiendo en el móvil
  const input = useRef(null);
  const idParte = () => Math.random().toString(36).slice(2, 10).padEnd(8, "0");
  const maxFotos = combinado ? 13 : 4;
  /** Deja la portada y las fotos que usa alguna comida. */
  const podar = (fs, ps) => fs.filter((f, i) => i === 0 || ps.some(p => p.foto === f.id));
  const fotoDe = (p) => fotos.find(f => f.id === p.foto) || fotos[0];
  const asignar = (dst, foto, fs0, ps0) => {
    // fs0 / ps0: el estado con las fotos nuevas ya añadidas (si no, el de ahora)
    let fs = fs0 || fotos, ps = ps0 || partes;
    if (dst === "portada") fs = [foto, ...fs.filter(f => f.id !== foto.id)];
    else if (dst === "nueva") ps = [...ps, { id: idParte(), titulo: "", foto: foto.id }];
    else ps = ps.map(p => p.id === dst ? { ...p, foto: foto.id } : p);
    setPartes(ps); setFotos(podar(fs, ps));
  };
  const elegir = async (lista) => {
    setError("");
    const dst = destino.current; destino.current = null;
    const usadas = (combinado ? podar(fotos, partes).length : fotos.length) + preparando;
    const hueco = Math.max(0, maxFotos - usadas);
    const archivos = Array.from(lista || []).slice(0, dst && dst !== "nueva" ? 1 : hueco);
    if (input.current) input.current.value = "";
    if (lista && lista.length > archivos.length) setError(combinado ? "Caben 13 fotos como mucho (la portada y 12 comidas)" : "Caben 4 fotos como mucho");
    const mal = await F.preparar(archivos, (p) => {
      if (!combinado) { setFotos(x => [...x, p]); return; }
      let ps = partesAhora.current, fs = podar(F.ahora.current, ps);
      if (!fs.length) { setFotos([p]); return; }   // la primera es la portada
      fs = [...fs, p];
      if (dst === "portada") fs = [p, ...fs.slice(0, -1)];
      else if (dst && dst !== "nueva") ps = ps.map(x => x.id === dst ? { ...x, foto: p.id } : x);
      else { const hueca = ps.find(x => !x.foto);   // primero, las comidas que aún no tienen foto
        ps = hueca ? ps.map(x => x === hueca ? { ...x, foto: p.id } : x) : [...ps, { id: idParte(), titulo: "", foto: p.id }]; }
      setFotos(podar(fs, ps)); setPartes(ps);
    });
    if (mal) setError(mal);
  };
  const pedirFoto = (dst) => { destino.current = dst; setEligiendo(null); if (input.current) { input.current.multiple = !dst || dst === "nueva"; input.current.click(); } };
  const ponerCombinado = (si) => {
    if (si === combinado || preparando) return;
    setError("");
    if (si) {
      const ps = fotos.slice(1).map(f => ({ id: idParte(), titulo: "", foto: f.id }));
      while (ps.length < 2) ps.push({ id: idParte(), titulo: "", foto: null });
      setPartes(ps);
      if (!plato.trim()) setPlato(TITULO_COMBINADO);
    } else {
      setFotos(fs => fs.slice(0, 4)); setPartes([]);
      if (plato.trim() === TITULO_COMBINADO) setPlato("");
    }
    setCombinado(si);
  };
  const moverParte = (i, d) => setPartes(ps => { const j = i + d; if (j < 0 || j >= ps.length) return ps; const o = [...ps]; [o[i], o[j]] = [o[j], o[i]]; return o; });
  // ordenar por nota: al subir, por la tuya; al cambiarla, por la media de cada comida (la portada nunca se mueve)
  const notaParte = (p) => editar ? (((comida && comida.partes_media) || {})[p.id] ?? null) : (conNota && crP[p.id] ? notaDe(crP[p.id], tipo) : null);
  const hayNotas = combinado && partes.some(p => notaParte(p) != null);
  const ordenarPorNota = () => setPartes(ps => ps.map((p, i) => ({ p, i, n: notaParte(p) })).sort((a, b) => (b.n ?? -1) - (a.n ?? -1) || a.i - b.i).map(x => x.p));
  const precioN = tipo === "casa" ? null : leerPrecio(precio);
  /** Lo que falta del plato, o null. En el móvil se mira ya al pasar a la nota. */
  const faltaAlgo = () => {
    if (!fotos.length) return combinado ? "Falta la foto de portada" : "Falta la foto";
    if (!plato.trim()) return combinado ? "Ponle un nombre (por ejemplo, «Plato combinado» o «Buffet libre»)" : "Escribe qué es (el plato)";
    if (combinado && partes.length < 2) return "Un plato combinado lleva al menos 2 comidas";
    if (combinado && partes.some(p => !String(p.titulo || "").trim())) return "Ponle nombre a cada comida";
    if (Number.isNaN(precioN)) { setDetalles(true); return "El precio no se entiende: escríbelo como 12,50"; }
    if (grupo && puntuan === "elegidos" && !puntuanIds.length) return "Elige quién la puntúa (o pon «Solo yo»)";
    return null;
  };
  const irANota = () => { const f = preparando ? null : faltaAlgo(); setError(f || ""); if (!f && !preparando) setPaso("nota"); };
  const subir = async (sinNota) => {
    setError("");
    if (preparando) return;
    const falta = faltaAlgo(); if (falta) return setError(falta);
    const conNota = conNota0 && !sinNota;
    const ps = combinado ? partes.map(p => ({ id: p.id, titulo: String(p.titulo || "").trim().slice(0, 80), foto: fotos.some(f => f.id === p.foto) ? p.foto : fotos[0].id })) : null;
    const crFinal = ps ? Object.fromEntries(Object.entries(crP).filter(([k]) => ps.some(p => p.id === k))) : null;
    if (ps && conNota && !Object.keys(crFinal).length) return setError(movil ? "Pon la nota de al menos una comida" : "Pon la nota de al menos una comida (o elige «Ponerla luego»)");
    if (editar && combinado !== combinadoAntes && (comida.n_notas || (comida.notas || []).length) &&
      !window.confirm(combinado ? "Al hacerlo plato combinado se borran las notas que ya tiene (cada comida lleva la suya). ¿Seguir?" : "Al dejar de ser plato combinado se borran las notas que ya tiene. ¿Seguir?")) return;
    const grupoFinal = grupo || null;
    // al cerrar quién la puntúa, las notas de quien ya no puede se quitan: se avisa antes
    if (editar && grupoFinal && grupoFinal === comida.grupo_id) {
      const vale = new Set([comida.usuario_id, ...(puntuan === "yo" ? [] : puntuan === "elegidos" ? puntuanIds : (grupos.find(g => g.id === grupoFinal) || { miembros: [] }).miembros)]);
      const fuera = (comida.han_puntuado || []).filter(x => !vale.has(x)).length;
      if (fuera && !window.confirm(fuera === 1 ? "Una persona que ya la puntuó deja de poder puntuarla y se quita su nota. ¿Seguir?" : fuera + " personas que ya la puntuaron dejan de poder puntuarla y se quitan sus notas. ¿Seguir?")) return;
    }
    const fotosFinal = combinado ? podar(fotos, ps) : fotos;
    try {
      setOcupado("Subiendo…");
      const listas = await F.subirTodas(fotosFinal, setOcupado);
      setOcupado("Guardando…"); F.vaAGuardar();
      const r = await api("comida_guardar", { id: editar ? comida.id : undefined, nuevo_id: editar ? undefined : nuevoId, tipo, plato: plato.trim(), sitio, fecha, precio: precioN, etiquetas: [...new Set([...etiquetas, ...hashtagsDe(texto)])].slice(0, MAX_ETIQUETAS), texto, grupo_id: grupoFinal, sin_comentarios: sinComentarios, fotos: listas,
        partes: ps || [],
        puntuan: grupoFinal && puntuan !== "grupo" ? puntuan : null, puntuan_ids: grupoFinal && puntuan === "elegidos" ? puntuanIds : null,
        hecho_por: (tipo === "casa" || tipo === "super") && hechoPor ? hechoPor : null,
        mi_nota: conNota ? (ps ? { partes: crFinal, repetir } : { criterios: cr, repetir }) : undefined, idea_id: !editar && idea ? idea.id : undefined });
      F.guardada(listas);   // las que se quitan de la publicación las borra el servidor; aquí, las subidas que al final no van
      try { if (grupoFinal) localStorage.setItem("rfo_grupo", grupoFinal); } catch (e) {}
      // (Food 0.20.0) si el filtro la para, no hay aviso aquí: se abre su ficha, que lo explica y tiene el botón Apelar
      if (!r.en_revision && !r.parada && r.aprobada === false) window.alert("Enviada. En este grupo, un administrador la aprueba antes de que se publique.");
      onHecho(r.id);
    } catch (e) { setError(e.message || String(e)); setOcupado(""); }
  };
  // (Food 0.21.0) en el móvil las 20 etiquetas alejaban la nota: salen 7 y las que lleves puestas; el resto, con «Ver más»
  const tags = [...new Set([...ETIQUETAS, ...etiquetas])], tagsAVista = masTags ? tags : tags.filter((t, i) => i < 7 || etiquetas.includes(t));
  const bIdea = <>
    {idea && !editar && <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 12, background: "rgba(250,204,21,.08)", border: "1px solid rgba(250,204,21,.3)" }}>
      {idea.fotos && idea.fotos[0] ? <Foto foto={idea.fotos[0]} peque style={{ width: 42, height: 42, borderRadius: 9, flex: "none" }} /> : <Ic n="idea" tam={22} color="#FACC15" />}
      <span style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.4 }}>Sube la foto de <b style={{ color: "var(--text)" }}>cómo os ha quedado</b> y ponle nota. La idea quedará como hecha.</span>
    </div>}
  </>;
  const bModo = <>
    <Seg opciones={[{ id: "uno", nombre: "Un plato" }, { id: "combinado", nombre: "Plato combinado" }]} valor={combinado ? "combinado" : "uno"} onCambio={(v) => ponerCombinado(v === "combinado")} />
  </>;
  const bFoto = <>
    {combinado ? <ComidasDelCombinado fotos={fotos} partes={partes} fotoDe={fotoDe} onPartes={setPartes} onPedirFoto={pedirFoto} onElegir={setEligiendo}
        onMover={moverParte} onQuitar={(id) => { const ps = partes.filter(p => p.id !== id); setPartes(ps); setFotos(fs => podar(fs, ps)); }}
        hayNotas={hayNotas} onOrdenar={ordenarPorNota} lleno={podar(fotos, partes).length >= 13} />
    : <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
      {fotos.map((f, i) => <div key={f.id} style={{ position: "relative", aspectRatio: "1", borderRadius: 12, overflow: "hidden" }}>
        <Foto foto={f} peque style={{ width: "100%", height: "100%" }} />
        {i === 0 && <span style={{ position: "absolute", left: 5, bottom: 5, fontSize: 10, fontWeight: 800, background: "rgba(0,0,0,.7)", color: "#fff", padding: "2px 6px", borderRadius: 6 }}>Portada</span>}
        <button type="button" onClick={() => setFotos(x => x.filter(y => y.id !== f.id))} aria-label="Quitar foto" style={{ position: "absolute", top: 4, right: 4, width: 30, height: 30, borderRadius: "50%", background: "rgba(0,0,0,.7)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Ic n="x" tam={15} /></button>
      </div>)}
      {movil && !fotos.length ? <button type="button" onClick={() => pedirFoto(null)} style={{ gridColumn: "1 / -1", minHeight: 150, borderRadius: 16, border: "2px dashed " + ROJO, background: "rgba(255,77,61,.08)", color: ROJO, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, fontSize: 15.5, fontWeight: 800 }}>
        <Ic n="camara" tam={36} />Haz la foto o elígela</button>
      : fotos.length < 4 && <button type="button" onClick={() => pedirFoto(null)} style={{ aspectRatio: "1", borderRadius: 12, border: "2px dashed " + (fotos.length ? "var(--border)" : ROJO), background: fotos.length ? "var(--card)" : "rgba(255,77,61,.08)", color: fotos.length ? "var(--text-2)" : ROJO, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 12, fontWeight: 800 }}>
        <Ic n="camara" tam={24} />{fotos.length ? "Otra" : "Foto"}</button>}
    </div>}
  </>;
  const bVentanas = <>
    {eligiendo && <Ventana titulo={eligiendo === "portada" ? "Foto de portada" : "Foto de la comida"} onCerrar={() => setEligiendo(null)} ancho={460}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
        {fotos.map((f, i) => <button key={f.id} type="button" onClick={() => { asignar(eligiendo, f); setEligiendo(null); }} style={{ position: "relative", aspectRatio: "1", borderRadius: 12, overflow: "hidden", padding: 0 }}>
          <Foto foto={f} peque style={{ width: "100%", height: "100%" }} />
          {i === 0 && <span style={{ position: "absolute", left: 5, bottom: 5, fontSize: 10, fontWeight: 800, background: "rgba(0,0,0,.7)", color: "#fff", padding: "2px 6px", borderRadius: 6 }}>Portada</span>}</button>)}
        <button type="button" onClick={() => pedirFoto(eligiendo)} style={{ aspectRatio: "1", borderRadius: 12, border: "2px dashed var(--border)", background: "var(--card)", color: "var(--text-2)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 12, fontWeight: 800 }}>
          <Ic n="camara" tam={24} />Subir otra</button>
      </div>
    </Ventana>}
    <input ref={input} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={e => elegir(e.target.files)} />
  </>;
  const bTipo = <>
    <Seg opciones={TIPOS.map(t => ({ id: t.id, nombre: t.corto || t.nombre, icono: t.id }))} valor={tipo} onCambio={(t) => { if ((t === "super") !== (tipo === "super")) setSitio(null); setTipo(t); }} />
  </>;
  const bNombre = <>
    <Campo etiqueta={combinado ? "Nombre del plato (sale en la portada)" : "¿Qué es?"}><Entrada value={plato} maxLength={80} placeholder={combinado ? "Plato combinado, Buffet libre, Menú del día…" : "Hamburguesa doble con cheddar"} onChange={e => setPlato(e.target.value)} /></Campo>
  </>;
  const bQuien = <>
    {/* (Food 0.18.1) también en el súper (algo comprado allí pero hecho por alguien concreto) */}
    {(tipo === "casa" || tipo === "super") && <Campo etiqueta="¿Quién lo ha hecho? (opcional)"><QuienLoHizo valor={hechoPor} onCambio={setHechoPor} yo={yo} usuarios={usuarios}
      miembros={(grupos.find(g => g.id === grupo) || { miembros: [] }).miembros} /></Campo>}
  </>;
  const bSitio = <>
    <Campo etiqueta={tipo === "casa" ? "¿Dónde? (opcional)" : tipo === "super" ? "¿En qué súper la compraste? (opcional)" : "Sitio (opcional)"}><BuscarSitio valor={sitio} onCambio={setSitio} tipo={tipo} /></Campo>
  </>;
  const bDia = <>
    <div style={{ display: "grid", gridTemplateColumns: tipo === "casa" ? "minmax(0,1fr)" : "minmax(0,1fr) minmax(0,1fr)", gap: 10 }}>
      <Campo etiqueta="Día"><input type="date" value={fecha} max={hoyISO()} onChange={e => setFecha(e.target.value)} style={{ ...estiloInput, WebkitAppearance: "none", appearance: "none", height: 46 }} /></Campo>
      {tipo !== "casa" && <Campo etiqueta="Precio (opcional)"><Entrada value={precio} inputMode="decimal" placeholder="12,50 €" onChange={e => setPrecio(e.target.value.replace(/[^0-9.,]/g, ""))} /></Campo>}
    </div>
  </>;
  const bEtiquetas = <>
    {/* (4.80.0) Él: «que se puedan crear hashtags también». Se eligen o se crean (con o sin «#»), y los #hashtags que
        escribas en las notas también cuentan al guardar. Al tocarlas en una publicación se abre su página. */}
    <Campo etiqueta={"Etiquetas" + (etiquetas.length ? " (" + etiquetas.length + "/" + MAX_ETIQUETAS + ")" : "")} ayuda="Elige o crea las tuyas. Los #hashtags que escribas en las notas también cuentan.">
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {tagsAVista.map(t => <Chip key={t} on={etiquetas.includes(t)} onClick={() => setEtiquetas(x => x.includes(t) ? x.filter(y => y !== t) : x.length >= MAX_ETIQUETAS ? x : [...x, t])}>#{t}</Chip>)}
        {!masTags && <Chip icono="mas" onClick={() => setMasTags(true)}>Ver más</Chip>}
      </div>
      <div style={{ display: "flex", gap: 8 }}><Entrada value={nueva} maxLength={25} placeholder="#nueva" onChange={e => setNueva(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && limpiaEtiqueta(nueva)) { e.preventDefault(); crearEtiqueta(); } }} />
        <Boton peque disabled={!limpiaEtiqueta(nueva)} onClick={crearEtiqueta}>Crear</Boton></div>
    </Campo>
  </>;
  const bTexto = <>
    <Campo etiqueta={tipo === "casa" ? "Receta o notas (opcional)" : "Notas (opcional)"}><textarea value={texto} maxLength={1500} rows={3} onChange={e => setTexto(e.target.value)} placeholder={tipo === "casa" ? "Ingredientes, pasos, lo que cambiaríais…" : "Lo que pedisteis, el servicio…"} style={{ ...estiloInput, resize: "vertical" }} /></Campo>
  </>;
  const bDestino = <>
    {/* (4.79.0) el modo admin cambia una publicación de otra persona: sigue donde estaba (su grupo o su perfil) */}
    {editar && comida.usuario_id && comida.usuario_id !== yo.id ? <div style={{ fontSize: 12.5, color: ROJO, display: "flex", gap: 6, alignItems: "center" }}><Ic n="escudo" tam={14} />Modo admin: cambias la publicación de otra persona. Sigue siendo suya y en el mismo sitio.</div> : <Campo etiqueta="¿Dónde la subes?">
      {/* (Food 0.15.0) Él: «en los grupos… que salga de otro color, del color del grupo y con… la foto de perfil de grupo…
          para que no sea mi perfil… que se puedan diferenciar». Mi perfil va en blanco con tu avatar; cada grupo, con su
          color siempre (más fuerte si está elegido) y su icono. */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Destino on={!grupo} color="#E4E4E7" icono={<Avatar u={yo} tam={24} />} onClick={() => setGrupo("")}>Mi perfil</Destino>
        {grupos.map(g => <Destino key={g.id} on={grupo === g.id} color={/^#[0-9a-f]{6}$/i.test(g.color || "") ? g.color : ROJO} icono={<IconoGrupo g={g} tam={24} usuarios={usuarios} />}
          onClick={() => puedoPublicar(g) ? setGrupo(g.id) : setError("En «" + g.nombre + "» solo publican los administradores")}>{g.nombre}</Destino>)}</div>
      <span style={{ fontWeight: 400, fontSize: 12, color: "var(--text-3)", lineHeight: 1.45, display: "flex", gap: 6 }}><Ic n={(grupo ? (grupos.find(g => g.id === grupo) || {}).visible === "publico" : !yo.privado) ? "mundo" : "candado"} tam={14} />
        <span>{grupo ? ((grupos.find(g => g.id === grupo) || {}).visible === "publico" ? "Grupo público: la ve todo el mundo. Los de fuera pueden dar me gusta y comentar." : "Grupo privado: solo la ve el grupo.")
          : yo.privado ? "Tu perfil es privado: la ven tus seguidores." : "Tu perfil es público: la ve todo el mundo."}
        {conAprobacion(grupos.find(g => g.id === grupo)) ? " Antes la aprueba un administrador del grupo." : ""}</span></span>
    </Campo>}
    {grupo && <QuienPuntua g={grupos.find(x => x.id === grupo)} yo={yo} usuarios={usuarios} valor={puntuan} onValor={setPuntuan} ids={puntuanIds} onIds={setPuntuanIds} />}
  </>;
  const bComentarios = <>
    <Chip on={sinComentarios} icono="comentario" onClick={() => setSinComentarios(!sinComentarios)}>{sinComentarios ? "Comentarios desactivados" : "Desactivar comentarios"}</Chip>
  </>;
  const cerrar = () => { if (!ocupado) F.cerrar(); }, espera = ocupado || (preparando > 0 && (preparando === 1 ? "Preparando la foto…" : "Preparando fotos…"));
  if (movil) {
    const enNota = paso === "nota", puestos = [fecha !== hoyISO() && "otro día", precio.trim() && tipo !== "casa" && precio + " €", etiquetas.length && (etiquetas.length === 1 ? "1 etiqueta" : etiquetas.length + " etiquetas"), texto.trim() && "notas", hechoPor && "hecho por", sinComentarios && "sin comentarios"].filter(Boolean);
    return <Ventana titulo={enNota ? "Tu nota · " + plato.trim() : idea ? "Cocinar idea" : "Nueva comida"} onCerrar={cerrar} ancho={560}
      pie={<Pie error={error}>{enNota
        ? <><Boton onClick={() => { setError(""); setPaso("plato"); }} disabled={!!ocupado} style={{ flex: 1, minHeight: 48 }}>Atrás</Boton><Boton tipo="rojo" disabled={!!espera} onClick={() => subir()} style={{ flex: 2, minHeight: 48 }}>{espera || "Subir"}</Boton></>
        : espera ? <Boton tipo="rojo" disabled style={{ flex: 1, minHeight: 48 }}>{espera}</Boton>
        : <><Boton onClick={() => subir(true)} style={{ flex: 1, minHeight: 48 }}>Subir sin nota</Boton><Boton tipo="rojo" onClick={irANota} style={{ flex: 1, minHeight: 48 }}>Poner mi nota</Boton></>}</Pie>}>
      <span ref={arriba} style={{ display: "none" }} />
      {enNota ? <>
        {combinado ? <NotasPorComida tipo={tipo} partes={partes} fotoDe={fotoDe} valor={crP} onCambio={setCrP} abrirPrimera /> : <Deslizadores tipo={tipo} valor={cr} onCambio={setCr} />}
        <Repetir valor={repetir} onCambio={setRepetir} />
      </> : <>
        {bIdea}{bModo}{bFoto}{bNombre}{bTipo}{bSitio}{bDestino}
        <div style={{ borderRadius: 14, border: "1px solid var(--border)", background: "var(--card)" }}>
          <button type="button" aria-expanded={detalles} onClick={() => setDetalles(!detalles)} style={{ width: "100%", minHeight: 54, padding: "8px 14px", display: "flex", alignItems: "center", gap: 10, textAlign: "left", color: "var(--text)" }}>
            <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 }}><b style={{ fontSize: 14.5 }}>Más detalles</b>
              <span style={{ fontSize: 12.5, color: puestos.length ? ROJO : "var(--text-3)", lineHeight: 1.35 }}>{puestos.length ? puestos.join(" · ") : (tipo === "casa" ? "Quién lo ha hecho, receta" : tipo === "super" ? "Quién lo ha hecho, precio" : "Precio, notas") + ", día, etiquetas…"}</span></span>
            <Ic n={detalles ? "arriba" : "abajo"} tam={18} color="var(--text-3)" /></button>
          {detalles && <div style={{ padding: "4px 14px 14px", display: "flex", flexDirection: "column", gap: 14 }}>{bQuien}{bDia}{bEtiquetas}{bTexto}{bComentarios}</div>}
        </div>
      </>}
      {bVentanas}
    </Ventana>;
  }
  return <Ventana titulo={editar ? "Cambiar la comida" : idea ? "Cocinar idea" : "Nueva comida"} onCerrar={cerrar} ancho={560}
    pie={<Pie error={error}><Boton onClick={F.cerrar} disabled={!!ocupado} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={!!espera} onClick={() => subir()} style={{ flex: 2 }}>{espera || (editar ? "Guardar" : "Subir")}</Boton></Pie>}>
    {bIdea}{bModo}{bFoto}{bVentanas}{bTipo}{bNombre}{bQuien}{bSitio}{bDia}{bEtiquetas}{bTexto}{bDestino}{bComentarios}
    {!editar && <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 4, borderTop: "1px solid var(--border)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 10 }}>
        <b style={{ fontSize: 16, flex: 1 }}>Tu nota</b>
        <Chip on={!conNota} onClick={() => setConNota(!conNota)}>Ponerla luego</Chip>
      </div>
      {conNota && <>{combinado ? <NotasPorComida tipo={tipo} partes={partes} fotoDe={fotoDe} valor={crP} onCambio={setCrP} /> : <Deslizadores tipo={tipo} valor={cr} onCambio={setCr} />}
        <Repetir valor={repetir} onCambio={setRepetir} /></>}
    </div>}
  </Ventana>;
}

/** (Food 0.15.0) Dónde se sube: una pastilla con la foto (tu avatar o el icono del grupo), el nombre y el color de cada uno. */
function Destino({ on, color, icono, children, onClick }) {
  return <button type="button" onClick={onClick} aria-pressed={!!on} style={{ display: "inline-flex", alignItems: "center", gap: 8, minHeight: 40, padding: "4px 14px 4px 5px", borderRadius: 999, maxWidth: "100%",
    fontSize: 13.5, fontWeight: 800, border: (on ? "1.5px solid " + color : "1px solid " + color + "4D"), background: color + (on ? "2E" : "0F"), color: on ? color : color + "CC" }}>
    <span style={{ display: "flex", flex: "none", borderRadius: "50%", overflow: "hidden" }}>{icono}</span>
    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{children}</span>
    {on && <Ic n="check" tam={15} />}</button>;
}

/** (Food 0.16.0) ¿Quién la puntúa? Solo yo / los que elija (del grupo) / todo el grupo. Él: «en los grupos públicos y
 *  abiertos… todo el mundo puede puntuar sobre la comida y realmente no lo han probado». */
function QuienPuntua({ g, yo, usuarios, valor, onValor, ids, onIds }) {
  if (!g) return null;
  const otros = g.miembros.filter(x => x !== yo.id);
  const ayuda = valor === "yo" ? "Solo tu nota cuenta. Los demás la ven, dan me gusta y comentan."
    : valor === "elegidos" ? "Puntúan los que marques (por ejemplo, los que comisteis juntos). Sale la media."
    : "Todos los del grupo la puntúan y sale la media.";
  return <Campo etiqueta="¿Quién la puntúa?">
    <Seg opciones={[{ id: "yo", nombre: "Solo yo" }, { id: "elegidos", nombre: "Los que elija" }, { id: "grupo", nombre: "Todo el grupo" }]} valor={valor} onCambio={onValor} />
    <span style={{ fontWeight: 400, fontSize: 12, color: "var(--text-3)", lineHeight: 1.45 }}>{ayuda}</span>
    {valor === "elegidos" && (otros.length ? <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      {otros.map(uid => { const on = ids.includes(uid), u = usuarios[uid] || {};
        return <button key={uid} type="button" aria-pressed={on} onClick={() => onIds(on ? ids.filter(x => x !== uid) : [...ids, uid])} style={{ display: "inline-flex", alignItems: "center", gap: 7, minHeight: 38, padding: "3px 12px 3px 4px", borderRadius: 999, fontSize: 13, fontWeight: 800,
          border: on ? "1.5px solid " + ROJO : "1px solid var(--border)", background: on ? "rgba(255,77,61,.14)" : "rgba(255,255,255,.04)", color: on ? "#fff" : "var(--text-2)" }}>
          <Avatar u={u} tam={28} /><span>{u.nombre || (u.usuario ? "@" + u.usuario : "·")}</span>{on && <Ic n="check" tam={14} color={ROJO} />}</button>; })}
    </div> : <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Aún no hay nadie más en el grupo.</span>)}
  </Campo>;
}
