/* RandomFood (8-12-2026): subir (o cambiar) una comida y ponerle tu nota.
 *  - Fotos: hasta 4. Se comprimen al elegirlas (api.js › prepararFoto) y se suben al darle a «Subir».
 *  - Tipo: Casa / Bar o restaurante / Calle. Fuera de casa cuenta también la calidad-precio.
 *  - Sitio: buscador de OpenStreetMap o «Estoy aquí» (los bares y restaurantes a 150 m). En casa, un texto libre.
 *  - Quién lo ve: el grupo (por defecto, el último usado), todos o solo yo.
 *  - Tu nota: un deslizador de 0 a 10 por criterio (de medio en medio), con la nota que va saliendo. */
import React from "react";
import { api, borrarFotos, buscarSitios, prepararFoto, sitiosCerca, subirFoto } from "./api";
import { ETIQUETAS, REPETIR, TIPOS, colorNota, criteriosDe, criteriosIniciales, fmtNota, fraseNota, notaDe } from "./criterios";
import { Boton, Campo, Chip, Entrada, Foto, Ic, ROJO, Seg, Ventana, estiloInput, hoyISO, toque } from "./ui";
import { Avatar, Nombre } from "./avatar";
const { useState, useEffect, useRef } = React;

/** Los deslizadores de la nota (también se usan en «Poner mi nota»). */
export function Deslizadores({ tipo, valor, onCambio }) {
  const nota = notaDe(valor, tipo);
  return <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
      <b style={{ fontSize: 34, fontWeight: 900, color: colorNota(nota), fontVariantNumeric: "tabular-nums", minWidth: 64 }}>{fmtNota(nota)}</b>
      <div style={{ display: "flex", flexDirection: "column" }}><span style={{ fontWeight: 800, color: colorNota(nota) }}>{fraseNota(nota)}</span>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>Tu nota (el sabor cuenta el triple)</span></div>
    </div>
    {criteriosDe(tipo).map(c => { const v = valor[c.id] != null ? valor[c.id] : 7; return (
      <div key={c.id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
          <b style={{ fontSize: 14.5 }}>{c.nombre}</b>{c.peso > 1 && <span style={{ fontSize: 11, fontWeight: 800, color: "var(--text-3)" }}>×{String(c.peso).replace(".", ",")}</span>}
          <b style={{ marginLeft: "auto", fontSize: 17, color: colorNota(v), fontVariantNumeric: "tabular-nums" }}>{fmtNota(v)}</b>
        </div>
        <input type="range" min={0} max={10} step={0.5} value={v} onChange={e => onCambio({ ...valor, [c.id]: Number(e.target.value) })} className="rfo-rango"
          style={{ width: "100%", accentColor: colorNota(v), height: 30 }} aria-label={c.nombre} />
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>{c.ayuda}</span>
      </div>); })}
  </div>;
}
export function Repetir({ valor, onCambio }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
    <b style={{ fontSize: 14.5 }}>¿Lo repetirías?</b>
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{REPETIR.map(r => <Chip key={r.id} on={valor === r.id} color={r.color} onClick={() => onCambio(valor === r.id ? null : r.id)}>{r.nombre}</Chip>)}</div>
  </div>;
}

/** Poner o cambiar mi nota de una comida. */
export function PonerNota({ comida, mia, onCerrar, onHecho }) {
  const [cr, setCr] = useState(() => ({ ...criteriosIniciales(comida.tipo), ...((mia && mia.criterios) || {}) }));
  const [repetir, setRepetir] = useState(mia ? mia.repetir : null), [comentario, setComentario] = useState((mia && mia.comentario) || "");
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const guardar = async () => {
    setOcupado(true); setError("");
    try { await api("nota_guardar", { id: comida.id, criterios: cr, repetir, comentario }); onHecho(); }
    catch (e) { setError(e.message || String(e)); setOcupado(false); }
  };
  return <Ventana titulo={(mia ? "Cambiar mi nota · " : "Mi nota · ") + comida.plato} onCerrar={onCerrar} ancho={520}
    pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={ocupado} onClick={guardar} style={{ flex: 2 }}>{ocupado ? "Guardando…" : "Guardar mi nota"}</Boton></>}>
    <Deslizadores tipo={comida.tipo} valor={cr} onCambio={setCr} />
    <Repetir valor={repetir} onCambio={setRepetir} />
    <Campo etiqueta="Un comentario (opcional)"><textarea value={comentario} maxLength={500} rows={2} onChange={e => setComentario(e.target.value)} placeholder="Lo mejor, lo peor…" style={{ ...estiloInput, resize: "vertical" }} /></Campo>
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </Ventana>;
}

/** El buscador de sitios. */
export function BuscarSitio({ valor, onCambio, tipo }) {
  const [texto, setTexto] = useState(""), [res, setRes] = useState([]), [estado, setEstado] = useState(""), [cerca, setCerca] = useState(null);
  const t = useRef(null);
  useEffect(() => {
    clearTimeout(t.current);
    if (texto.trim().length < 3) { setRes([]); return; }
    t.current = setTimeout(async () => {
      setEstado("Buscando…");
      try { const r = await buscarSitios(texto.trim(), cerca); setRes(r); setEstado(r.length ? "" : "No sale nada: escríbelo tal cual y usa «Poner este nombre»."); }
      catch (e) { setEstado(e.message); }
    }, 750);
    return () => clearTimeout(t.current);
  }, [texto]);
  // (9-12) elegir: se cancela la búsqueda en marcha (si no, su resultado podía volver a pintar la lista) y se cierra el teclado
  const elegirSitio = (s) => { clearTimeout(t.current); setRes([]); setTexto(""); setEstado(""); try { document.activeElement && document.activeElement.blur(); } catch (e) {} onCambio(s); };
  const aqui = () => {
    if (!navigator.geolocation) return setEstado("Este dispositivo no deja saber dónde estás");
    setEstado("Mirando dónde estás…");
    navigator.geolocation.getCurrentPosition(async (p) => {
      const c = { lat: p.coords.latitude, lon: p.coords.longitude }; setCerca(c);
      try { const r = await sitiosCerca(c.lat, c.lon); setRes(r); setEstado(r.length ? "Sitios a tu alrededor:" : "No hay bares ni restaurantes apuntados en el mapa a tu lado: búscalo por su nombre."); }
      catch (e) { setEstado(e.message); }
    }, (e) => setEstado(e.code === 1 ? "Sin permiso para saber dónde estás (actívalo en los ajustes del navegador)" : "No se pudo saber dónde estás"), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };
  if (valor) return <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)" }}>
    <Ic n="pin" color={ROJO} />
    <div style={{ minWidth: 0, flex: 1 }}><div style={{ fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{valor.nombre}</div>
      {(valor.direccion || valor.ciudad) && <div style={{ fontSize: 12.5, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{[valor.direccion, valor.ciudad].filter(Boolean).join(" · ")}</div>}</div>
    <Boton peque onClick={() => onCambio(null)}>Cambiar</Boton>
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
  useEffect(() => { if (!otra) return; const t = setTimeout(() => api("gente", { q }).then(r => setGente(r.gente)).catch(() => {}), q ? 350 : 0); return () => clearTimeout(t); }, [q, otra]);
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

/** Subir una comida nueva (o cambiar una mía: `comida`). Con `idea` es «Cocinar idea» (8-12): el plato sale de una idea
 *  apuntada, con su nombre, tipo, sitio y grupo ya puestos; al subirlo la idea queda como hecha. */
export function Subir({ yo, grupos, usuarios = {}, comida, idea, onCerrar, onHecho }) {
  const editar = !!comida;
  if (!comida && idea) comida = { _deIdea: true, tipo: idea.tipo, plato: idea.titulo, sitio: idea.sitio, etiquetas: idea.etiquetas || [], ...(idea.grupo_id ? { visibilidad: "grupo", grupo_id: idea.grupo_id } : {}) };
  const ultimoGrupo = (() => { try { return localStorage.getItem("rfo_grupo") || ""; } catch (e) { return ""; } })();
  const [fotos, setFotos] = useState(() => (comida && comida.fotos) || []);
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
  const [grupo, setGrupo] = useState(comida ? (comida.grupo_id || "") : ((grupos.filter(puedoPublicar).find(g => g.id === ultimoGrupo) || grupos.filter(puedoPublicar)[0] || {}).id || ""));
  const [sinComentarios, setSinComentarios] = useState(!!(comida && comida.sin_comentarios));
  const [hechoPor, setHechoPor] = useState(() => comida && comida.hecho_por_id ? { id: comida.hecho_por_id } : comida && comida.hecho_por_nombre ? { nombre: comida.hecho_por_nombre } : null);
  const [cr, setCr] = useState(crInicial);
  const [conNota, setConNota] = useState(!editar);
  const [repetir, setRepetir] = useState(null);
  const [nueva, setNueva] = useState("");
  const [ocupado, setOcupado] = useState(""), [error, setError] = useState("");
  const input = useRef(null);
  const elegir = async (lista) => {
    setError("");
    const hueco = 4 - fotos.length;
    for (const f of Array.from(lista || []).slice(0, hueco)) {
      try { const p = await prepararFoto(f); setFotos(x => [...x, p]); } catch (e) { setError(e.message); }
    }
    if (input.current) input.current.value = "";
  };
  const subir = async () => {
    setError("");
    if (!fotos.length) return setError("Falta la foto");
    if (!plato.trim()) return setError("Escribe qué es (el plato)");
    const grupoFinal = grupo || null;
    try {
      const listas = [];
      for (let i = 0; i < fotos.length; i++) {
        const f = fotos[i];
        if (f.grande) { setOcupado("Subiendo foto " + (i + 1) + " de " + fotos.length + "…"); listas.push(await subirFoto(f)); }
        else listas.push({ id: f.id, w: f.w, h: f.h });
      }
      setOcupado("Guardando…");
      const r = await api("comida_guardar", { id: editar ? comida.id : undefined, tipo, plato: plato.trim(), sitio, fecha, precio: tipo === "casa" ? null : precio.replace(",", "."), etiquetas, texto, grupo_id: grupoFinal, sin_comentarios: sinComentarios, fotos: listas,
        hecho_por: tipo === "casa" && hechoPor ? hechoPor : null,
        mi_nota: conNota ? { criterios: cr, repetir } : undefined, idea_id: !editar && idea ? idea.id : undefined });
      if (r.quitadas && r.quitadas.length) borrarFotos(r.quitadas);
      try { if (grupoFinal) localStorage.setItem("rfo_grupo", grupoFinal); } catch (e) {}
      if (r.en_revision) window.alert("El filtro de fotos ha parado esta foto. Un administrador la revisará; mientras, solo la ves tú.");
      else if (r.aprobada === false) window.alert("Enviada. En este grupo, un administrador la aprueba antes de que se publique.");
      onHecho(r.id);
    } catch (e) { setError(e.message || String(e)); setOcupado(""); }
  };
  const tags = [...new Set([...ETIQUETAS, ...etiquetas])];
  return <Ventana titulo={editar ? "Cambiar la comida" : idea ? "Cocinar idea" : "Nueva comida"} onCerrar={() => { if (!ocupado) onCerrar(); }} ancho={560}
    pie={<><Boton onClick={onCerrar} disabled={!!ocupado} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={!!ocupado} onClick={subir} style={{ flex: 2 }}>{ocupado || (editar ? "Guardar" : "Subir")}</Boton></>}>
    {idea && !editar && <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 12, background: "rgba(250,204,21,.08)", border: "1px solid rgba(250,204,21,.3)" }}>
      {idea.fotos && idea.fotos[0] ? <Foto foto={idea.fotos[0]} peque style={{ width: 42, height: 42, borderRadius: 9, flex: "none" }} /> : <Ic n="idea" tam={22} color="#FACC15" />}
      <span style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.4 }}>Sube la foto de <b style={{ color: "var(--text)" }}>cómo os ha quedado</b> y ponle nota. La idea quedará como hecha.</span>
    </div>}
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
      {fotos.map((f, i) => <div key={f.id} style={{ position: "relative", aspectRatio: "1", borderRadius: 12, overflow: "hidden" }}>
        <Foto foto={f} peque style={{ width: "100%", height: "100%" }} />
        {i === 0 && <span style={{ position: "absolute", left: 5, bottom: 5, fontSize: 10, fontWeight: 800, background: "rgba(0,0,0,.7)", color: "#fff", padding: "2px 6px", borderRadius: 6 }}>Portada</span>}
        <button type="button" onClick={() => setFotos(x => x.filter(y => y.id !== f.id))} aria-label="Quitar foto" style={{ position: "absolute", top: 4, right: 4, width: 30, height: 30, borderRadius: "50%", background: "rgba(0,0,0,.7)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Ic n="x" tam={15} /></button>
      </div>)}
      {fotos.length < 4 && <button type="button" onClick={() => input.current && input.current.click()} style={{ aspectRatio: "1", borderRadius: 12, border: "2px dashed " + (fotos.length ? "var(--border)" : ROJO), background: fotos.length ? "var(--card)" : "rgba(255,77,61,.08)", color: fotos.length ? "var(--text-2)" : ROJO, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 12, fontWeight: 800 }}>
        <Ic n="camara" tam={24} />{fotos.length ? "Otra" : "Foto"}</button>}
    </div>
    <input ref={input} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={e => elegir(e.target.files)} />
    <Seg opciones={TIPOS.map(t => ({ id: t.id, nombre: t.corto || t.nombre, icono: t.id }))} valor={tipo} onCambio={setTipo} />
    <Campo etiqueta="¿Qué es?"><Entrada value={plato} maxLength={80} placeholder="Hamburguesa doble con cheddar" onChange={e => setPlato(e.target.value)} /></Campo>
    {tipo === "casa" && <Campo etiqueta="¿Quién lo ha hecho? (opcional)"><QuienLoHizo valor={hechoPor} onCambio={setHechoPor} yo={yo} usuarios={usuarios}
      miembros={(grupos.find(g => g.id === grupo) || { miembros: [] }).miembros} /></Campo>}
    <Campo etiqueta={tipo === "casa" ? "¿Dónde? (opcional)" : "Sitio"}><BuscarSitio valor={sitio} onCambio={setSitio} tipo={tipo} /></Campo>
    <div style={{ display: "grid", gridTemplateColumns: tipo === "casa" ? "minmax(0,1fr)" : "minmax(0,1fr) minmax(0,1fr)", gap: 10 }}>
      <Campo etiqueta="Día"><input type="date" value={fecha} max={hoyISO()} onChange={e => setFecha(e.target.value)} style={{ ...estiloInput, WebkitAppearance: "none", appearance: "none", height: 46 }} /></Campo>
      {tipo !== "casa" && <Campo etiqueta="Precio (opcional)"><Entrada value={precio} inputMode="decimal" placeholder="12,50 €" onChange={e => setPrecio(e.target.value.replace(/[^0-9.,]/g, ""))} /></Campo>}
    </div>
    <Campo etiqueta="Etiquetas">
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {tags.map(t => <Chip key={t} on={etiquetas.includes(t)} onClick={() => setEtiquetas(x => x.includes(t) ? x.filter(y => y !== t) : x.length >= 8 ? x : [...x, t])}>{t}</Chip>)}
      </div>
      <div style={{ display: "flex", gap: 8 }}><Entrada value={nueva} maxLength={24} placeholder="Otra etiqueta" onChange={e => setNueva(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && nueva.trim()) { e.preventDefault(); setEtiquetas(x => [...new Set([...x, nueva.trim().toLowerCase()])].slice(0, 8)); setNueva(""); } }} />
        <Boton peque disabled={!nueva.trim()} onClick={() => { setEtiquetas(x => [...new Set([...x, nueva.trim().toLowerCase()])].slice(0, 8)); setNueva(""); }}>Añadir</Boton></div>
    </Campo>
    <Campo etiqueta={tipo === "casa" ? "Receta o notas (opcional)" : "Notas (opcional)"}><textarea value={texto} maxLength={1500} rows={3} onChange={e => setTexto(e.target.value)} placeholder={tipo === "casa" ? "Ingredientes, pasos, lo que cambiaríais…" : "Lo que pedisteis, el servicio…"} style={{ ...estiloInput, resize: "vertical" }} /></Campo>
    <Campo etiqueta="¿Dónde la subes?">
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <Chip on={!grupo} onClick={() => setGrupo("")}>Mi perfil</Chip>
        {grupos.map(g => <Chip key={g.id} on={grupo === g.id} color={g.color || ROJO} onClick={() => puedoPublicar(g) ? setGrupo(g.id) : setError("En «" + g.nombre + "» solo publican los administradores")}>{g.nombre}</Chip>)}</div>
      <span style={{ fontWeight: 400, fontSize: 12, color: "var(--text-3)", lineHeight: 1.45, display: "flex", gap: 6 }}><Ic n={(grupo ? (grupos.find(g => g.id === grupo) || {}).visible === "publico" : !yo.privado) ? "mundo" : "candado"} tam={14} />
        <span>{grupo ? ((grupos.find(g => g.id === grupo) || {}).visible === "publico" ? "Grupo público: la ve todo el mundo. La puntúa el grupo; los demás pueden dar me gusta y comentar." : "Grupo privado: solo la ve el grupo. Cada uno pone su nota y sale la media.")
          : yo.privado ? "Tu perfil es privado: la ven tus seguidores." : "Tu perfil es público: la ve todo el mundo."}
        {conAprobacion(grupos.find(g => g.id === grupo)) ? " Antes la aprueba un administrador del grupo." : ""}</span></span>
    </Campo>
    <Chip on={sinComentarios} icono="comentario" onClick={() => setSinComentarios(!sinComentarios)}>{sinComentarios ? "Comentarios desactivados" : "Desactivar comentarios"}</Chip>
    {!editar && <div style={{ display: "flex", flexDirection: "column", gap: 12, paddingTop: 4, borderTop: "1px solid var(--border)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, paddingTop: 10 }}>
        <b style={{ fontSize: 16, flex: 1 }}>Tu nota</b>
        <Chip on={!conNota} onClick={() => setConNota(!conNota)}>Ponerla luego</Chip>
      </div>
      {conNota && <><Deslizadores tipo={tipo} valor={cr} onCambio={setCr} /><Repetir valor={repetir} onCambio={setRepetir} /></>}
    </div>}
    {error && <div style={{ fontSize: 13.5, color: "#F87171", fontWeight: 600 }}>{error}</div>}
  </Ventana>;
}
