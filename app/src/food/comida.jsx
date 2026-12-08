/* RandomFood (8-12-2026): la ficha de una comida.
 *  - Las fotos (se pasan de lado), qué es, dónde, cuándo, precio, etiquetas y notas.
 *  - La nota grande: la MEDIA de todos los que la han puntuado. Debajo, la de cada uno con su avatar, sus barras por
 *    criterio, «¿Lo repetirías?» y su comentario.
 *  - NOTA A CIEGAS: si eres del grupo y aún no has puesto la tuya, no ves las de los demás hasta que la pongas.
 *  - «¡No estáis de acuerdo!» cuando dos notas se separan 3 puntos o más.
 *  - Me gusta y comentarios. Cambiar o borrar (quien la subió; borrar, también un administrador). */
import React from "react";
import { api, borrarFotos, enlaceMapa } from "./api";
import { colorNota, criteriosDe, desacuerdo, fmtNota, repetirDe, tipoDe } from "./criterios";
import { Avatar, Nombre } from "./avatar";
import { Boton, Chip, Entrada, Foto, Ic, NotaGrande, ROJO, Ventana, euros, fechaCorta } from "./ui";
import { PonerNota } from "./subir";
const { useState, useEffect } = React;

export function FichaComida({ id, yo, esAdmin, onCerrar, onCambio, onEditar, onPerfil }) {
  const [d, setD] = useState(null), [error, setError] = useState(""), [notaAbierta, setNotaAbierta] = useState(false);
  const [foto, setFoto] = useState(0), [texto, setTexto] = useState(""), [enviando, setEnviando] = useState(false), [borrar, setBorrar] = useState(false);
  const cargar = () => api("comida", { id }).then(setD).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, [id]);
  const c = d && d.comida, us = (d && d.usuarios) || {};
  const like = async () => {
    const si = !c.megusta;
    setD(x => ({ ...x, comida: { ...x.comida, megusta: si, likes: x.comida.likes + (si ? 1 : -1) } }));
    try { await api("like", { id: c.id, si }); onCambio && onCambio(); } catch (e) { cargar(); }
  };
  const comentar = async () => {
    if (!texto.trim()) return;
    setEnviando(true);
    try { await api("comentar", { id: c.id, texto: texto.trim() }); setTexto(""); await cargar(); onCambio && onCambio(); } catch (e) { setError(e.message); }
    setEnviando(false);
  };
  const quitar = async () => {
    try { const r = await api("comida_borrar", { id: c.id }); borrarFotos(r.fotos); onCambio && onCambio(); onCerrar(); } catch (e) { setError(e.message); }
  };
  const mio = c && c.usuario_id === yo.id;
  return <Ventana titulo={c ? c.plato : "Cargando…"} onCerrar={onCerrar} ancho={560}
    pie={c && <div style={{ display: "flex", gap: 8, width: "100%" }}>
      <Entrada value={texto} maxLength={500} placeholder="Escribe un comentario…" onChange={e => setTexto(e.target.value)} onKeyDown={e => { if (e.key === "Enter") comentar(); }} />
      <Boton tipo="rojo" peque disabled={enviando || !texto.trim()} onClick={comentar} style={{ flex: "none" }}>Enviar</Boton></div>}>
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    {!c ? (!error && <div style={{ color: "var(--text-3)", padding: 20, textAlign: "center" }}>Cargando…</div>) : <>
      <div style={{ position: "relative", margin: "0 -16px" }}>
        <div onScroll={e => setFoto(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} style={{ display: "flex", overflowX: "auto", scrollSnapType: "x mandatory", scrollbarWidth: "none" }}>
          {(c.fotos || []).map(f => <Foto key={f.id} foto={f} style={{ flex: "0 0 100%", width: "100%", aspectRatio: "4 / 5", maxHeight: "62vh", scrollSnapAlign: "center" }} />)}
        </div>
        {(c.fotos || []).length > 1 && <div style={{ position: "absolute", bottom: 10, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 5 }}>
          {c.fotos.map((f, i) => <span key={f.id} style={{ width: 7, height: 7, borderRadius: "50%", background: i === foto ? "#fff" : "rgba(255,255,255,.45)" }} />)}</div>}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <Chip on icono={c.tipo}>{tipoDe(c.tipo).largo}</Chip>
        {c.visibilidad === "yo" && <Chip icono="candado">Solo yo</Chip>}
        {c.visibilidad === "todos" && <Chip icono="mundo">Todos</Chip>}
        <span style={{ fontSize: 13, color: "var(--text-3)" }}>{fechaCorta(c.fecha)}{c.precio != null ? " · " + euros(c.precio) : ""}</span>
      </div>
      {c.sitio && <a href={enlaceMapa(c.sitio) || undefined} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", color: "var(--text)", textDecoration: "none" }}>
        <Ic n="pin" color={ROJO} /><div style={{ minWidth: 0, flex: 1 }}><div style={{ fontWeight: 800 }}>{c.sitio.nombre}</div>
          {(c.sitio.direccion || c.sitio.ciudad) && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{[c.sitio.direccion, c.sitio.ciudad].filter(Boolean).join(" · ")}</div>}</div>
        {enlaceMapa(c.sitio) && <span style={{ fontSize: 12, fontWeight: 700, color: ROJO }}>Mapa</span>}</a>}

      {c.a_ciegas
        ? <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: 18, borderRadius: 16, background: "rgba(255,77,61,.08)", border: "1px dashed rgba(255,77,61,.5)", textAlign: "center" }}>
            <Ic n="ojo" tam={30} color={ROJO} />
            <b style={{ fontSize: 16 }}>Nota a ciegas</b>
            <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>{c.han_puntuado.length ? (c.han_puntuado.length === 1 ? "Ya hay 1 nota" : "Ya hay " + c.han_puntuado.length + " notas") + ". Pon la tuya para verlas (así nadie influye a nadie)." : "Pon tu nota."}</span>
            <Boton tipo="rojo" onClick={() => setNotaAbierta(true)}>Poner mi nota</Boton>
          </div>
        : <>
          <NotaGrande nota={c.nota_media} sub={c.notas.length > 1 ? "Media de " + c.notas.length + " notas" : c.notas.length ? "Una nota" : "Aún sin nota"} />
          {desacuerdo(c.notas) && <div style={{ textAlign: "center", fontWeight: 800, color: "#FBBF24", fontSize: 14 }}>¡No estáis de acuerdo!</div>}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {c.notas.map(n => <NotaDe key={n.usuario_id} n={n} u={us[n.usuario_id]} tipo={c.tipo} yoId={yo.id} onPerfil={onPerfil} />)}
            {c.puntuadores.filter(p => !c.han_puntuado.includes(p)).map(p => <div key={p} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 12, border: "1px dashed var(--border)", color: "var(--text-3)", fontSize: 13.5 }}>
              <Avatar u={us[p]} tam={30} /><Nombre u={us[p]} tam={13.5} /><span style={{ marginLeft: "auto" }}>Falta su nota</span></div>)}
          </div>
          {c.me_toca && <Boton tipo={c.mia ? "normal" : "rojo"} icono="lapiz" onClick={() => setNotaAbierta(true)}>{c.mia ? "Cambiar mi nota" : "Poner mi nota"}</Boton>}
        </>}

      {!!(c.etiquetas || []).length && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{c.etiquetas.map(t => <span key={t} style={{ fontSize: 12.5, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "var(--card)", border: "1px solid var(--border)", color: "var(--text-2)" }}>#{t}</span>)}</div>}
      {c.texto && <div style={{ fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-wrap", color: "var(--text-2)" }}>{c.texto}</div>}
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--text-3)" }}>
        <Avatar u={us[c.usuario_id]} tam={26} onClick={() => onPerfil && onPerfil(c.usuario_id)} /><span>Subida por <Nombre u={us[c.usuario_id]} tam={13} /></span>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Boton peque onClick={like} style={{ color: c.megusta ? ROJO : undefined }}><Ic n="corazon" tam={16} relleno={c.megusta} color={c.megusta ? ROJO : "currentColor"} />{c.likes || ""} Me gusta</Boton>
        {mio && <Boton peque icono="lapiz" onClick={() => onEditar(c)}>Cambiar</Boton>}
        {(mio || esAdmin) && (borrar
          ? <><Boton peque tipo="peligro" onClick={quitar}>Sí, borrar</Boton><Boton peque onClick={() => setBorrar(false)}>No</Boton></>
          : <Boton peque tipo="peligro" icono="basura" onClick={() => setBorrar(true)}>Borrar</Boton>)}
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <b style={{ fontSize: 14 }}>Comentarios{d.comentarios.length ? " (" + d.comentarios.length + ")" : ""}</b>
        {!d.comentarios.length && <span style={{ fontSize: 13, color: "var(--text-3)" }}>Aún no hay comentarios.</span>}
        {d.comentarios.map(m => <div key={m.id} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
          <Avatar u={us[m.usuario_id]} tam={30} />
          <div style={{ minWidth: 0, flex: 1 }}><div style={{ display: "flex", gap: 6, alignItems: "baseline" }}><Nombre u={us[m.usuario_id]} tam={13} /><span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{fechaCorta(m.creado)}</span></div>
            <div style={{ fontSize: 14, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.texto}</div></div>
          {(m.usuario_id === yo.id || esAdmin) && <button type="button" aria-label="Borrar comentario" onClick={async () => { await api("borrar_comentario", { cid: m.id }).catch(() => {}); cargar(); }} style={{ color: "var(--text-3)", padding: 6 }}><Ic n="basura" tam={15} /></button>}
        </div>)}
      </div>
    </>}
    {notaAbierta && c && <PonerNota comida={c} mia={c.mia} onCerrar={() => setNotaAbierta(false)} onHecho={() => { setNotaAbierta(false); cargar(); onCambio && onCambio(); }} />}
  </Ventana>;
}

function NotaDe({ n, u, tipo, yoId, onPerfil }) {
  const r = repetirDe(n.repetir);
  return <div style={{ padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <Avatar u={u} tam={36} onClick={() => onPerfil && u && onPerfil(u.id)} />
      <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}><Nombre u={u} tam={14} />{n.usuario_id === yoId && <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>Tu nota</span>}</div>
      {r && <span style={{ fontSize: 11.5, fontWeight: 900, padding: "4px 8px", borderRadius: 8, border: "1.5px solid " + r.color, color: r.color, transform: "rotate(-4deg)", textTransform: "uppercase", whiteSpace: "nowrap" }}>{r.nombre}</span>}
      <b style={{ fontSize: 26, fontWeight: 900, color: colorNota(n.nota), fontVariantNumeric: "tabular-nums" }}>{fmtNota(n.nota)}</b>
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, auto) minmax(0, 1fr) auto", alignItems: "center", gap: "6px 10px" }}>
      {criteriosDe(tipo).map(k => { const v = n.criterios && n.criterios[k.id]; return <React.Fragment key={k.id}>
        <span style={{ fontSize: 12.5, color: "var(--text-2)", whiteSpace: "nowrap" }}>{k.nombre}</span>
        <span style={{ height: 7, borderRadius: 4, background: "rgba(255,255,255,.08)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: (v == null ? 0 : v * 10) + "%", background: colorNota(v), borderRadius: 4 }} /></span>
        <b style={{ fontSize: 12.5, color: colorNota(v), fontVariantNumeric: "tabular-nums", textAlign: "right" }}>{fmtNota(v)}</b></React.Fragment>; })}
    </div>
    {n.comentario && <div style={{ fontSize: 13.5, color: "var(--text-2)", fontStyle: "italic", lineHeight: 1.45 }}>«{n.comentario}»</div>}
  </div>;
}
