/* RandomFood (8-12-2026): la ficha de una comida.
 *  - Las fotos (se pasan de lado), qué es, dónde, cuándo, precio, etiquetas y notas.
 *  - La nota grande: la MEDIA de todos los que la han puntuado. Debajo, la de cada uno con su avatar, sus barras por
 *    criterio, «¿Lo repetirías?» y su comentario.
 *  - NOTA A CIEGAS: si eres del grupo y aún no has puesto la tuya, no ves las de los demás hasta que la pongas.
 *  - «¡No estáis de acuerdo!» cuando dos notas se separan 3 puntos o más.
 *  - Me gusta y comentarios. Cambiar o borrar (quien la subió; borrar, también un administrador).
 *  - (9-12) A los comentarios se les da me gusta y se responden (un nivel, la respuesta cuelga del comentario). */
import React from "react";
import { BotonGuardar, compartirComida, Aviso } from "./guardados";
import { api, borrarFotos, enlaceMapa } from "./api";
import { colorNota, criteriosDe, desacuerdo, fmtNota, fotosVista, partesDe, repetirDe, tipoDe } from "./criterios";
import { Avatar, Nombre, Verificado } from "./avatar";
import { BolaNota, Boton, Chip, Entrada, Foto, Ic, NotaGrande, ROJO, Ventana, euros, fechaCorta } from "./ui";
import { PonerNota } from "./subir";
import { Denunciar } from "./reportes";
import { TextoConTags, abrirEtiqueta, AZUL_TAG } from "./etiquetas";
import { Visor } from "./feed";
import { CajaModeracion, nombreModeracion } from "./avisos";
const { useState, useEffect, useRef } = React;

/** (9-12) «Hecho por»: la cuenta de quien lo cocinó (con su @) o su nombre si aún no tiene cuenta. `enFoto`: la línea
 *  corta que va encima de la foto en Inicio. */
export function HechoPor({ c, us, onPerfil, enFoto, yoId, onCambio }) {
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  if (!c || (!c.hecho_por_id && !c.hecho_por_nombre)) return null;
  const u = c.hecho_por_id ? us[c.hecho_por_id] : null;
  const ir = u && onPerfil ? (e) => { if (e) e.stopPropagation(); onPerfil(u.id); } : undefined;
  // (9-12) sin aceptar no sale en la foto; en la ficha, quien la subió ve que está pendiente y la persona etiquetada decide
  const pendiente = !!c.hecho_por_id && !c.hecho_por_ok;
  if (enFoto && pendiente) return null;
  const responder = async (si) => { setOcupado(true); setError(""); try { await api("hecho_por_responder", { id: c.id, si }); onCambio && onCambio(); } catch (e) { setError(e.message); setOcupado(false); } };
  const soyYo = yoId && c.hecho_por_id === yoId && c.usuario_id !== yoId;
  if (pendiente) return <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "10px 12px", borderRadius: 12, background: "rgba(250,204,21,.07)", border: "1px dashed rgba(250,204,21,.45)" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <Avatar u={u} tam={30} onClick={ir} />
      <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: 1.4, color: "var(--text-2)" }}>{soyYo
        ? <><b style={{ color: "var(--text)" }}>{(us[c.usuario_id] || {}).nombre || "Alguien"}</b> dice que esto lo hiciste tú. ¿Sales en la foto?</>
        : <>Pendiente: falta que <b style={{ color: "var(--text)" }}>{u ? (u.usuario ? "@" + u.usuario : u.nombre) : "esa persona"}</b> acepte salir como quien lo hizo. Hasta entonces no lo ve nadie más.</>}</span>
    </div>
    {soyYo && <div style={{ display: "flex", gap: 8 }}><Boton peque tipo="rojo" disabled={ocupado} onClick={() => responder(true)}>Aceptar</Boton><Boton peque disabled={ocupado} onClick={() => responder(false)}>No salir</Boton></div>}
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </div>;
  if (enFoto) return <div onClick={ir} style={{ fontSize: 13, opacity: .95, display: "flex", alignItems: "center", gap: 5, marginTop: 3, fontWeight: 700 }}>
    <Ic n="olla" tam={13} />Hecho por {u ? <span style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>{u.usuario ? "@" + u.usuario : u.nombre}{u.verificado && <Verificado tam={14} />}</span> : c.hecho_por_nombre}</div>;
  return <div onClick={ir} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "rgba(250,204,21,.07)", border: "1px solid rgba(250,204,21,.3)", cursor: ir ? "pointer" : "default" }}>
    {u ? <Avatar u={u} tam={34} /> : <span style={{ width: 34, height: 34, flex: "none", borderRadius: "50%", background: "var(--card-2, #1c1c20)", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 900, color: "#FACC15" }}>{String(c.hecho_por_nombre || "?").slice(0, 1).toUpperCase()}</span>}
    <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 12, color: "var(--text-3)" }}>Hecho por</div>
      {u ? <Nombre u={u} tam={14.5} conUsuario /> : <b style={{ fontSize: 14.5 }}>{c.hecho_por_nombre} <span style={{ fontWeight: 400, fontSize: 12, color: "var(--text-3)" }}>(aún sin cuenta)</span></b>}</div>
    {soyYo ? <button type="button" disabled={ocupado} onClick={(e) => { e.stopPropagation(); if (window.confirm("¿Quitarte de este plato? Dejarás de salir como quien lo hizo.")) responder(false); }}
      style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)", padding: "6px 4px", flex: "none" }}>Quitarme</button> : <Ic n="olla" tam={20} color="#FACC15" />}
  </div>;
}

export function FichaComida({ id, yo, esAdmin, onCerrar, onCambio, onEditar, onPerfil, onYo }) {
  const [d, setD] = useState(null), [error, setError] = useState(""), [notaAbierta, setNotaAbierta] = useState(false);
  const [visor, setVisor] = useState(null);
  const [foto, setFoto] = useState(0), [texto, setTexto] = useState(""), [enviando, setEnviando] = useState(false), [borrar, setBorrar] = useState(false), [denunciar, setDenunciar] = useState(false);
  const [respondiendo, setResp] = useState(null);   // el comentario al que se responde
  const [copiado, setCopiado] = useState("");
  const caja = useRef(null);
  const cargar = () => api("comida", { id }).then(setD).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, [id]);
  const c = d && d.comida, us = (d && d.usuarios) || {};
  const like = async () => {
    const si = !c.megusta;
    setD(x => ({ ...x, comida: { ...x.comida, megusta: si, likes: x.comida.likes == null ? null : x.comida.likes + (si ? 1 : -1) } }));
    try { await api("like", { id: c.id, si }); onCambio && onCambio(); } catch (e) { cargar(); }
  };
  const enviandoYa = useRef(false);
  const comentar = async () => {
    if (!texto.trim() || enviandoYa.current) return;   // (Food 0.21.0) dos Intro seguidos mandaban el comentario dos veces
    enviandoYa.current = true; setEnviando(true); setError("");
    try { await api("comentar", { id: c.id, texto: texto.trim(), respuesta_a: respondiendo ? respondiendo.id : undefined }); setTexto(""); setResp(null); await cargar(); onCambio && onCambio(); } catch (e) { setError(e.message); }
    enviandoYa.current = false; setEnviando(false);
  };
  const archivar = async () => {
    try { await api("comida_archivar", { id: c.id, si: !c.archivada }); await cargar(); onCambio && onCambio(); } catch (e) { setError(e.message); }
  };
  const quitar = async () => {
    try { const r = await api("comida_borrar", { id: c.id }); borrarFotos(r.fotos); onCambio && onCambio(); onCerrar(); } catch (e) { setError(e.message); }
  };
  const mio = c && c.usuario_id === yo.id;
  // (4.77.0) Él: «fijar en la cuadrícula del perfil 3 publicaciones… las que tú quieras… tuya, personal… y le das a fijar»
  const fijadas = (yo && yo.fijadas) || [], fijada = !!c && fijadas.includes(c.id);
  const fijar = async () => {
    setError("");
    if (!fijada && fijadas.length >= 3) return setError("Ya tienes 3 fijadas en el perfil: quita una primero (desde su ficha).");
    try { const r = await api("fijar", { ids: fijada ? fijadas.filter(x => x !== c.id) : [...fijadas, c.id] }); onYo && onYo(r.usuario); } catch (e) { setError(e.message); }
  };
  const likeCom = async (m) => {
    const si = !m.megusta;
    setD(x => ({ ...x, comentarios: x.comentarios.map(y => y.id === m.id ? { ...y, megusta: si, likes: (y.likes || 0) + (si ? 1 : -1) } : y) }));
    try { await api("like_comentario", { cid: m.id, si }); } catch (e) { cargar(); }
  };
  const responder = (m) => {
    setResp(m);
    const u = us[m.usuario_id], v = u && u.usuario && !texto.trim() ? "@" + u.usuario + " " : texto;
    setTexto(v);
    // el foco AHORA, dentro del toque (si no, el iPhone no abre el teclado); el cursor al final, detrás de la @mención
    const el = caja.current; if (el) el.focus();
    setTimeout(() => { const e2 = caja.current; if (e2) try { e2.setSelectionRange(e2.value.length, e2.value.length); } catch (e) {} }, 0);
  };
  const borrarCom = async (m) => { setError(""); try { await api("borrar_comentario", { cid: m.id }); } catch (e) { setError("No se ha borrado. " + e.message); } cargar(); };
  const principales = d ? d.comentarios.filter(m => !m.respuesta_a) : [];
  const respuestasDe = (id) => d.comentarios.filter(m => m.respuesta_a === id);
  return <Ventana titulo={c ? c.plato : "Cargando…"} onCerrar={onCerrar} ancho={560}
    pie={c && (!c.puedo_comentar ? <span style={{ fontSize: 13, color: "var(--text-3)", width: "100%", textAlign: "center" }}>{c.comentarios_cerrados ? "Los comentarios están desactivados" : "Solo sus seguidores pueden comentar"}</span> : <div style={{ display: "flex", flexDirection: "column", gap: 6, width: "100%" }}>
      {/* (Food 0.21.0) el error va aquí, siempre a la vista: arriba del todo no se veía al comentar */}
      {error && <span role="alert" style={{ fontSize: 13, color: "#F87171", lineHeight: 1.4 }}>{error}</span>}
      {respondiendo && <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-3)" }}>
        <Ic n="responder" tam={14} /><span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>Respondiendo a <b style={{ color: "var(--text-2)" }}>{(us[respondiendo.usuario_id] || {}).nombre || "un comentario"}</b></span>
        <button type="button" onClick={() => { setResp(null); setTexto(""); }} style={{ color: "var(--text-3)", padding: 4, fontWeight: 700 }}>Cancelar</button></div>}
      <div style={{ display: "flex", gap: 8, width: "100%" }}>
        <input ref={caja} value={texto} maxLength={500} placeholder={respondiendo ? "Escribe tu respuesta…" : "Escribe un comentario…"} onChange={e => setTexto(e.target.value)} onKeyDown={e => { if (e.key === "Enter") comentar(); }}
          style={{ flex: 1, minWidth: 0, height: 42, padding: "0 12px", borderRadius: 12, border: "1px solid var(--border)", background: "var(--card)", color: "var(--text)", fontSize: 16, outline: "none", boxSizing: "border-box" }} />
        <Boton tipo="rojo" peque disabled={enviando || !texto.trim()} onClick={comentar} style={{ flex: "none" }}>Enviar</Boton></div></div>)}>
    {error && !(c && c.puedo_comentar) && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    {!c ? (!error && <div style={{ color: "var(--text-3)", padding: 20, textAlign: "center" }}>Cargando…</div>) : <>
      <div style={{ position: "relative", margin: "0 -16px" }}>
        <div onScroll={e => setFoto(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))} style={{ display: "flex", overflowX: "auto", scrollSnapType: "x mandatory", scrollbarWidth: "none" }}>
          {fotosVista(c).map((v, i) => <div key={i + ":" + (v.foto && v.foto.id)} style={{ position: "relative", flex: "0 0 100%", scrollSnapAlign: "center" }}>
            {/* (4.80.0) tocar la foto la abre a pantalla completa, con zoom */}
            <span role="button" aria-label="Ver la foto entera" onClick={() => setVisor(i)} style={{ display: "block", cursor: "zoom-in" }}><Foto foto={v.foto} style={{ width: "100%", aspectRatio: "4 / 5", maxHeight: "62vh" }} /></span>
            {/* (4.76.0) en un combinado, cada foto lleva el nombre de su comida y su media */}
            {v.parte && <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "34px 14px 26px", background: "linear-gradient(transparent, rgba(0,0,0,.8))", color: "#fff", display: "flex", alignItems: "flex-end", gap: 10 }}>
              <b style={{ flex: 1, minWidth: 0, fontSize: 18, lineHeight: 1.2, textShadow: "0 1px 6px rgba(0,0,0,.5)" }}>{v.parte.titulo}</b>
              {!c.a_ciegas && <BolaNota nota={(c.partes_media || {})[v.parte.id] ?? null} tam={46} />}</div>}
          </div>)}
        </div>
        {fotosVista(c).length > 1 && <div style={{ position: "absolute", bottom: 10, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 5 }}>
          {fotosVista(c).map((v, i) => <span key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: i === foto ? "#fff" : "rgba(255,255,255,.45)" }} />)}</div>}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <Chip on icono={c.tipo}>{tipoDe(c.tipo).largo}</Chip>
        {c.archivada && <Chip icono="candado">Archivada</Chip>}
        {c.moderacion && c.moderacion !== "ok" && <Chip icono={c.moderacion === "parada" ? "escudo" : "reloj"} color={c.moderacion === "parada" ? "#F87171" : "#FBBF24"} on>{nombreModeracion(c.moderacion)}</Chip>}
        {c.aprobada === false && <Chip icono="reloj" color="#FBBF24" on>Por aprobar</Chip>}
        <span style={{ fontSize: 13, color: "var(--text-3)" }}>{fechaCorta(c.fecha)}{c.precio != null ? " · " + euros(c.precio) : ""}</span>
      </div>
      {mio && <CajaModeracion x={c} onCambio={() => { cargar(); onCambio && onCambio(); }} />}
      <HechoPor c={c} us={us} onPerfil={onPerfil} yoId={yo && yo.id} onCambio={() => { cargar(); onCambio && onCambio(); }} />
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
          <NotaGrande nota={c.nota_media} sub={partesDe(c) ? "Media de las " + partesDe(c).length + " comidas" + (c.notas.length ? " · " + (c.notas.length === 1 ? "1 nota" : c.notas.length + " notas") : "") : c.notas.length > 1 ? "Media de " + c.notas.length + " notas" : c.notas.length ? "Una nota" : "Aún sin nota"} />
          {desacuerdo(c.notas) && <div style={{ textAlign: "center", fontWeight: 800, color: "#FBBF24", fontSize: 14 }}>¡No estáis de acuerdo!</div>}
          {partesDe(c) && <DesgloseCombinado c={c} us={us} yoId={yo.id} onPerfil={onPerfil} />}
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {c.notas.map(n => <NotaDe key={n.usuario_id} n={n} u={us[n.usuario_id]} tipo={c.tipo} yoId={yo.id} onPerfil={onPerfil} combinado={partesDe(c)} />)}
            {c.puntuadores.filter(p => !c.han_puntuado.includes(p)).map(p => <div key={p} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 12, border: "1px dashed var(--border)", color: "var(--text-3)", fontSize: 13.5 }}>
              <Avatar u={us[p]} tam={30} /><Nombre u={us[p]} tam={13.5} /><span style={{ marginLeft: "auto" }}>Falta su nota</span></div>)}
          </div>
          {c.me_toca && <Boton tipo={c.mia ? "normal" : "rojo"} icono="lapiz" onClick={() => setNotaAbierta(true)}>{c.mia ? "Cambiar mi nota" : "Poner mi nota"}</Boton>}
          {!c.me_toca && c.grupo_id && <div style={{ fontSize: 12.5, color: "var(--text-3)", textAlign: "center", lineHeight: 1.45 }}>{c.puntuan === "yo" ? "Solo la puntúa quien la subió." : c.puntuan === "elegidos" ? "La puntúan los que eligió quien la subió." : "La puntúa su grupo."} Tú puedes darle me gusta y comentar.</div>}
        </>}

      {!!(c.etiquetas || []).length && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>{c.etiquetas.map(t => <button type="button" key={t} onClick={() => abrirEtiqueta(t)} style={{ fontSize: 12.5, fontWeight: 700, padding: "4px 10px", borderRadius: 999, background: "var(--card)", border: "1px solid var(--border)", color: AZUL_TAG }}>#{t}</button>)}</div>}
      {c.texto && <div style={{ fontSize: 14, lineHeight: 1.55, whiteSpace: "pre-wrap", color: "var(--text-2)" }}><TextoConTags texto={c.texto} /></div>}
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--text-3)" }}>
        <Avatar u={us[c.usuario_id]} tam={26} onClick={() => onPerfil && onPerfil(c.usuario_id)} /><span role="button" onClick={() => onPerfil && onPerfil(c.usuario_id)} style={{ cursor: "pointer", display: "inline-flex", gap: 4, alignItems: "center", minWidth: 0 }}>Subida por <Nombre u={us[c.usuario_id]} tam={13} conUsuario /></span>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Boton peque onClick={like} style={{ color: c.megusta ? ROJO : undefined }}><Ic n="corazon" tam={16} relleno={c.megusta} color={c.megusta ? ROJO : "currentColor"} />{c.likes == null ? "" : c.likes || ""} Me gusta</Boton>
        <BotonGuardar c={c} conTexto onCambio={() => onCambio && onCambio()} />
        <Boton peque icono="enviar" onClick={() => compartirComida(c, setCopiado, us && us[c.usuario_id])}>Compartir</Boton>
        {(mio || esAdmin) && <Boton peque icono="lapiz" onClick={() => onEditar(c)} style={!mio ? { color: ROJO } : undefined}>{mio ? "Editar" : "Editar (admin)"}</Boton>}
        {mio && !c.archivada && c.aprobada !== false && (c.moderacion || "ok") === "ok" && <Boton peque icono="chincheta" onClick={fijar} style={{ color: fijada ? ROJO : undefined }}>{fijada ? "Quitar del perfil" : "Fijar en el perfil"}</Boton>}
        {(mio || esAdmin) && <Boton peque icono="candado" onClick={archivar}>{c.archivada ? "Desarchivar" : "Archivar"}{!mio ? " (admin)" : ""}</Boton>}
        {(mio || esAdmin) && (borrar
          ? <><Boton peque tipo="peligro" onClick={quitar}>Sí, borrar</Boton><Boton peque onClick={() => setBorrar(false)}>No</Boton></>
          : <Boton peque tipo="peligro" icono="basura" onClick={() => setBorrar(true)}>Borrar</Boton>)}
        {!mio && <Boton peque tipo="nada" icono="bandera" onClick={() => setDenunciar(true)} style={{ color: "var(--text-3)" }}>Denunciar</Boton>}
      </div>
      {denunciar && <Denunciar comida={c} onCerrar={() => setDenunciar(false)} />}
      {copiado && <Aviso texto={copiado} onFin={() => setCopiado("")} />}
      {visor != null && <Visor fotos={fotosVista(c).map(v => v.foto)} inicio={visor} titulo={c.plato} onCerrar={() => setVisor(null)} />}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <b style={{ fontSize: 14 }}>Comentarios{d.comentarios.length ? " (" + d.comentarios.length + ")" : ""}</b>
        {!d.comentarios.length && <span style={{ fontSize: 13, color: "var(--text-3)" }}>Aún no hay comentarios.</span>}
        {principales.map(m => <div key={m.id} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <Comentario m={m} u={us[m.usuario_id]} puedeBorrar={m.usuario_id === yo.id || mio || esAdmin} onLike={() => likeCom(m)} onResponder={() => responder(m)} onBorrar={() => borrarCom(m)} onPerfil={onPerfil} />
          {respuestasDe(m.id).map(r => <div key={r.id} style={{ paddingLeft: 40 }}>
            <Comentario m={r} u={us[r.usuario_id]} peque puedeBorrar={r.usuario_id === yo.id || mio || esAdmin} onLike={() => likeCom(r)} onResponder={() => responder(r)} onBorrar={() => borrarCom(r)} onPerfil={onPerfil} /></div>)}
        </div>)}
      </div>
    </>}
    {notaAbierta && c && <PonerNota comida={c} mia={c.mia} onCerrar={() => setNotaAbierta(false)} onHecho={() => { setNotaAbierta(false); cargar(); onCambio && onCambio(); }} />}
  </Ventana>;
}

/** Un comentario: avatar, nombre, texto y debajo «Me gusta» (con cuántos) y «Responder». */
export function Comentario({ m, u, peque, puedeBorrar, onLike, onResponder, onBorrar, onPerfil }) {
  const [seguro, setSeguro] = useState(false);
  return <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
    <Avatar u={u} tam={peque ? 26 : 30} onClick={() => onPerfil && u && onPerfil(u.id)} />
    <div style={{ minWidth: 0, flex: 1 }}>
      <div style={{ display: "flex", gap: 6, alignItems: "baseline", minWidth: 0 }}><Nombre u={u} tam={13} /><span style={{ fontSize: 11.5, color: "var(--text-3)", flex: "none" }}>{fechaCorta(m.creado)}</span></div>
      <div style={{ fontSize: 14, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.texto}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 2 }}>
        <button type="button" onClick={onResponder} className="rfo-toque" style={{ fontSize: 12.5, fontWeight: 800, color: "var(--text-3)", padding: "6px 0", minHeight: 30 }}>Responder</button>
        {puedeBorrar && (seguro
          ? <><button type="button" onClick={onBorrar} className="rfo-toque" style={{ fontSize: 12.5, fontWeight: 800, color: "#F87171", padding: "6px 0" }}>Sí, borrar</button>
              <button type="button" onClick={() => setSeguro(false)} className="rfo-toque" style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-3)", padding: "6px 0" }}>No</button></>
          : <button type="button" onClick={() => setSeguro(true)} className="rfo-toque" style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-3)", padding: "6px 0" }}>Borrar</button>)}
      </div>
    </div>
    <button type="button" onClick={onLike} aria-label={m.megusta ? "Quitar me gusta" : "Me gusta"} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 1, padding: "8px 10px", minWidth: 40, color: m.megusta ? ROJO : "var(--text-3)" }}>
      <Ic n="corazon" tam={16} relleno={m.megusta} color={m.megusta ? ROJO : "currentColor"} />
      {!!m.likes && <span style={{ fontSize: 11, fontWeight: 800 }}>{m.likes}</span>}
    </button>
  </div>;
}

function NotaDe({ n, u, tipo, yoId, onPerfil, combinado }) {
  const r = repetirDe(n.repetir);
  return <div style={{ padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <Avatar u={u} tam={36} onClick={() => onPerfil && u && onPerfil(u.id)} />
      <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}><Nombre u={u} tam={14} />
        {(n.usuario_id === yoId || combinado) && <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{n.usuario_id === yoId ? "Tu nota" : "Su nota"}{combinado ? " · media de " + Object.keys(n.partes || {}).length + " de " + combinado.length + " comidas" : ""}</span>}</div>
      {r && <span style={{ fontSize: 11.5, fontWeight: 900, padding: "4px 8px", borderRadius: 8, border: "1.5px solid " + r.color, color: r.color, transform: "rotate(-4deg)", textTransform: "uppercase", whiteSpace: "nowrap" }}>{r.nombre}</span>}
      <b style={{ fontSize: 26, fontWeight: 900, color: colorNota(n.nota), fontVariantNumeric: "tabular-nums" }}>{fmtNota(n.nota)}</b>
    </div>
    {!combinado && <Barras criterios={n.criterios} tipo={tipo} />}
    {n.comentario && <div style={{ fontSize: 13.5, color: "var(--text-2)", fontStyle: "italic", lineHeight: 1.45 }}>«{n.comentario}»</div>}
  </div>;
}

/** Las barras de cada criterio (sabor, textura…) de una nota. */
export function Barras({ criterios, tipo }) {
  return <div style={{ display: "grid", gridTemplateColumns: "minmax(0, auto) minmax(0, 1fr) auto", alignItems: "center", gap: "6px 10px" }}>
    {criteriosDe(tipo).map(k => { const v = criterios && criterios[k.id]; return <React.Fragment key={k.id}>
      <span style={{ fontSize: 12.5, color: "var(--text-2)", whiteSpace: "nowrap" }}>{k.nombre}</span>
      <span style={{ height: 7, borderRadius: 4, background: "rgba(255,255,255,.08)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: (v == null ? 0 : v * 10) + "%", background: colorNota(v), borderRadius: 4 }} /></span>
      <b style={{ fontSize: 12.5, color: colorNota(v), fontVariantNumeric: "tabular-nums", textAlign: "right" }}>{fmtNota(v)}</b></React.Fragment>; })}
  </div>;
}

/** (4.76.0) El desglose de un PLATO COMBINADO. Él: «todos los platos con cada nota en cada plato y dividido… cada comida
 *  bien diseccionada… bocadillo de salmón y la nota mía; si hay otra de Claudia, en el orden en que se haya puesto la
 *  nota… al lado del título de la comida, la media de ese plato del grupo… visualmente atractivo y bien organizado».
 *  Cada comida en su tarjeta (foto, nombre, media) y debajo la nota de cada uno, en el orden en que la pusieron (el
 *  servidor las manda así). Tocando una nota se ven sus barras, si las hay (la mía siempre; en la ficha, todas). */
export function DesgloseCombinado({ c, us, yoId, onPerfil }) {
  const partes = partesDe(c), medias = c.partes_media || {};
  const [abierta, setAbierta] = useState(null);
  if (!partes) return null;
  const fs = c.fotos || [];
  const criteriosDe_ = (n, pid) => { const cr = n.criterios || (n.usuario_id === yoId && c.mia ? c.mia.criterios : null); return cr && cr.partes ? cr.partes[pid] : null; };
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    {partes.map((p, i) => {
      const m = medias[p.id] ?? null, quien = c.notas.filter(n => n.partes && n.partes[p.id] != null);
      return <div key={p.id} style={{ borderRadius: 16, overflow: "hidden", background: "var(--card)", border: "1px solid " + (m != null && m >= 9 ? "rgba(250,204,21,.45)" : "var(--border)") }}>
        <div style={{ display: "flex", alignItems: "center", gap: 11, padding: "10px 12px" }}>
          <Foto foto={fs.find(f => f.id === p.foto) || fs[0]} peque style={{ width: 48, height: 48, borderRadius: 11, flex: "none" }} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 10.5, fontWeight: 800, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: .5 }}>Comida {i + 1}</div>
            <b style={{ fontSize: 15, lineHeight: 1.25, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", overflowWrap: "anywhere" }}>{p.titulo}</b>
            <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>{quien.length > 1 ? "Media de " + quien.length + " notas" : quien.length ? "Una nota" : "Aún sin nota"}</span>
          </div>
          <BolaNota nota={m} tam={46} sombra={false} />
        </div>
        {quien.length > 0 && <div style={{ display: "flex", flexDirection: "column", borderTop: "1px solid var(--border)" }}>
          {quien.map(n => { const v = n.partes[p.id], cr = criteriosDe_(n, p.id), k = p.id + ":" + n.usuario_id, ab = abierta === k, yo = n.usuario_id === yoId;
            return <div key={n.usuario_id} style={{ background: yo ? "rgba(255,77,61,.06)" : "transparent" }}>
              <button type="button" onClick={() => cr && setAbierta(ab ? null : k)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: "7px 12px", minHeight: 44, color: "var(--text)", textAlign: "left", cursor: cr ? "pointer" : "default" }}>
                <Avatar u={us[n.usuario_id]} tam={26} onClick={onPerfil && us[n.usuario_id] ? (e) => { e && e.stopPropagation && e.stopPropagation(); onPerfil(n.usuario_id); } : undefined} />
                <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6 }}><Nombre u={us[n.usuario_id]} tam={13.5} />{yo && <span style={{ fontSize: 11, fontWeight: 800, color: ROJO, flex: "none" }}>Tú</span>}</span>
                {cr && <Ic n={ab ? "arriba" : "abajo"} tam={15} color="var(--text-3)" />}
                <b style={{ fontSize: 18, fontWeight: 900, color: colorNota(v), fontVariantNumeric: "tabular-nums", minWidth: 34, textAlign: "right" }}>{fmtNota(v)}</b>
              </button>
              {ab && cr && <div style={{ padding: "2px 12px 12px 48px" }}><Barras criterios={cr} tipo={c.tipo} /></div>}
            </div>; })}
        </div>}
      </div>; })}
  </div>;
}
