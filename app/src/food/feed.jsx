/* RandomFood (9-12-2026): la tarjeta del inicio, como Instagram. Él:
 *  «en el feed, que se puedan pasar las fotos… doble toque en la foto para dar like (con un corazón) y el botón de abajo
 *  lo quita o lo pone… los comentarios debajo de la tarjeta, que se desplieguen, muy fáciles de usar y bonitos… al tocar
 *  el círculo de la nota, que salga mi nota y mi comentario (y el desglose)… al tocar la foto, que se abra solo la foto,
 *  que se pueda pasar, con el fondo difuminado y más oscuro… «hecho por @manu» con la @ que se pueda tocar… si es de un
 *  grupo, arriba el nombre y el icono del grupo y debajo «subido por @manu»… la insignia de verificado en las @, una vez». */
import React from "react";
import { api, urlFoto } from "./api";
import { colorNota, criteriosDe, desacuerdo, esTop, fmtNota, repetirDe, tipoDe } from "./criterios";
import { Avatar, Nombre, Verificado } from "./avatar";
import { BolaNota, Boton, Foto, Ic, ROJO, Ventana, fechaCorta } from "./ui";
import { IconoGrupo } from "./icono";
import { Comentario } from "./comida";
const { useState, useEffect, useRef } = React;

/** «@usuario» con la insignia (una sola vez) y tocable. */
export function Arroba({ u, onPerfil, tam = 13.5, color, peso = 800, nombreSiNoHay }) {
  if (!u) return <span style={{ fontWeight: peso, fontSize: tam }}>{nombreSiNoHay || "alguien"}</span>;
  const t = u.usuario ? "@" + u.usuario : (u.nombre || "alguien");
  return <span role={onPerfil ? "button" : undefined} onClick={onPerfil ? (e) => { e.stopPropagation(); onPerfil(u.id); } : undefined}
    style={{ display: "inline-flex", alignItems: "center", gap: 3, fontWeight: peso, fontSize: tam, color: color || "inherit", cursor: onPerfil ? "pointer" : undefined, minWidth: 0, maxWidth: "100%" }}>
    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t}</span>{u.verificado && <Verificado tam={tam + 1} />}</span>;
}

/** El corazón grande que sale con el doble toque. */
const CSS_FEED = `
@keyframes rfo-corazon{0%{transform:scale(.2);opacity:0}15%{transform:scale(1.15);opacity:1}30%{transform:scale(.95)}45%{transform:scale(1)}80%{opacity:1}100%{transform:scale(1.1);opacity:0}}
@keyframes rfo-latido{0%{transform:scale(1)}40%{transform:scale(1.28)}100%{transform:scale(1)}}
@keyframes rfo-subir{from{transform:translateY(16px);opacity:0}to{transform:none;opacity:1}}
.rfo-carrusel{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-webkit-overflow-scrolling:touch}
.rfo-carrusel::-webkit-scrollbar{display:none}
`;

export function TarjetaComida({ c, us, grupos, gruposInfo, yo, onAbrir, onPerfil, onGrupo, onPonerNota, esAdmin }) {
  const u = us[c.usuario_id];
  const g = c.grupo_id ? ((grupos || []).find(x => x.id === c.grupo_id) || (gruposInfo || {})[c.grupo_id] || { id: c.grupo_id, nombre: "Un grupo" }) : null;
  const [like, setLike] = useState({ si: !!c.megusta, n: c.likes });
  useEffect(() => { setLike({ si: !!c.megusta, n: c.likes }); }, [c.id, c.megusta, c.likes]);
  const [foto, setFoto] = useState(0), [corazon, setCorazon] = useState(0), [visor, setVisor] = useState(null), [hoja, setHoja] = useState(false), [coms, setComs] = useState(false), [latido, setLatido] = useState(0);
  const toques = useRef({ t: 0, timer: null });
  const darLike = async (si) => {
    if (si === like.si) return;
    setLike(l => ({ si, n: l.n == null ? null : l.n + (si ? 1 : -1) })); setLatido(x => x + 1);
    try { const r = await api("like", { id: c.id, si }); setLike({ si: r.megusta, n: r.likes }); } catch (e) { setLike(l => ({ si: !si, n: l.n == null ? null : l.n + (si ? -1 : 1) })); }
  };
  // un toque abre la foto sola; dos seguidos dan me gusta (como Instagram: el doble toque nunca lo quita)
  const tocarFoto = (k) => {
    const r = toques.current, ahora = Date.now();
    if (ahora - r.t < 280) { clearTimeout(r.timer); r.t = 0; setCorazon(x => x + 1); darLike(true); return; }
    r.t = ahora; clearTimeout(r.timer);
    r.timer = setTimeout(() => { r.t = 0; setVisor(k); }, 290);
  };
  const r1 = c.notas.length === 1 ? repetirDe(c.notas[0].repetir) : null;
  const estado = c.usuario_id === yo.id ? (c.moderacion && c.moderacion !== "ok" ? "En revisión: el filtro de fotos la ha parado y la mira un administrador" : c.aprobada === false ? "Esperando a que un administrador del grupo la apruebe" : c.archivada ? "Archivada: solo la ves tú" : null) : (c.aprobada === false ? "Por aprobar: decide un administrador del grupo" : null);
  const fotos = c.fotos || [];
  return <article style={{ borderRadius: 18, overflow: "hidden", background: "var(--card)", border: "1px solid " + (esTop(c.nota_media) ? "rgba(250,204,21,.45)" : "var(--border)") }}>
    <style>{CSS_FEED}</style>
    {/* cabecera: la persona, o el grupo con «subido por @x» */}
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px" }}>
      {g ? <IconoGrupo g={g} usuarios={us} tam={36} onClick={() => onGrupo && onGrupo(g.id)} /> : <Avatar u={u} tam={36} onClick={() => onPerfil(c.usuario_id)} />}
      <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}>
        {g ? <>
          <b role="button" onClick={() => onGrupo && onGrupo(g.id)} style={{ fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", cursor: "pointer" }}>{g.nombre}</b>
          <span style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 4, minWidth: 0 }}>subido por <Arroba u={u} onPerfil={onPerfil} tam={12} color="var(--text-2)" /> · {fechaCorta(c.fecha)}</span>
        </> : <>
          <span role="button" onClick={() => onPerfil(c.usuario_id)} style={{ cursor: "pointer", minWidth: 0, display: "flex" }}><Nombre u={u} tam={14} /></span>
          <span style={{ fontSize: 12, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u && u.usuario ? "@" + u.usuario + " · " : ""}{fechaCorta(c.fecha)}</span>
        </>}
      </div>
      <span style={{ fontSize: 11.5, fontWeight: 800, color: "var(--text-2)", display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 9px", borderRadius: 999, border: "1px solid var(--border)" }}><Ic n={c.tipo} tam={13} />{tipoDe(c.tipo).corto || tipoDe(c.tipo).nombre}</span>
    </div>
    {estado && <div style={{ fontSize: 12.5, fontWeight: 700, color: "#FBBF24", padding: "0 12px 8px", display: "flex", gap: 6, alignItems: "center" }}><Ic n={c.archivada ? "candado" : "reloj"} tam={14} />{estado}</div>}
    {/* las fotos: se pasan de lado; un toque = verla sola; doble toque = me gusta */}
    <div style={{ position: "relative" }}>
      <div className="rfo-carrusel" onScroll={e => setFoto(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {fotos.map((f, k) => <div key={f.id} onClick={() => tocarFoto(k)} style={{ flex: "0 0 100%", scrollSnapAlign: "center", cursor: "pointer" }}>
          <Foto foto={f} style={{ width: "100%", aspectRatio: "4 / 5", maxHeight: "70vh" }} alt={c.plato} /></div>)}
      </div>
      {corazon > 0 && <span key={corazon} style={{ position: "absolute", left: "50%", top: "45%", margin: "-50px 0 0 -50px", pointerEvents: "none", animation: "rfo-corazon .9s ease-out forwards", filter: "drop-shadow(0 4px 16px rgba(0,0,0,.45))" }}>
        <svg width="100" height="100" viewBox="0 0 24 24"><path fill="#fff" d="M12 20s-7-4.4-9.3-8.6C1 8 3 4.5 6.6 4.5c2.1 0 3.5 1.2 4.4 2.6 1-1.4 2.4-2.6 4.4-2.6C19 4.5 21 8 19.3 11.4 17 15.6 12 20 12 20z" /></svg></span>}
      <button type="button" onClick={() => setHoja(true)} aria-label="Ver la nota" style={{ position: "absolute", top: 12, right: 12, padding: 0, background: "none", border: "none", borderRadius: "50%" }}>
        <BolaNota nota={c.nota_media} tam={62} oculta={c.a_ciegas} /></button>
      {fotos.length > 1 && <span style={{ position: "absolute", top: 14, left: 12, fontSize: 11.5, fontWeight: 800, background: "rgba(0,0,0,.6)", color: "#fff", padding: "3px 8px", borderRadius: 8, pointerEvents: "none" }}>{foto + 1}/{fotos.length}</span>}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "40px 14px 12px", background: "linear-gradient(transparent, rgba(0,0,0,.82))", color: "#fff", pointerEvents: "none" }}>
        <div style={{ fontSize: 19, fontWeight: 900, lineHeight: 1.2, textShadow: "0 1px 6px rgba(0,0,0,.5)" }}>{c.plato}</div>
        {c.sitio && <div style={{ fontSize: 13, opacity: .9, display: "flex", alignItems: "center", gap: 5, marginTop: 3 }}><Ic n="pin" tam={13} />{c.sitio.nombre}{c.sitio.ciudad ? " · " + c.sitio.ciudad : ""}</div>}
        <HechoPorLinea c={c} us={us} onPerfil={onPerfil} />
        {fotos.length > 1 && <div style={{ display: "flex", justifyContent: "center", gap: 5, marginTop: 8 }}>{fotos.map((f, k) => <span key={f.id} style={{ width: 6, height: 6, borderRadius: "50%", background: k === foto ? "#fff" : "rgba(255,255,255,.4)" }} />)}</div>}
      </div>
    </div>
    {/* acciones: me gusta, comentarios y las notas de cada uno */}
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 6px 0" }}>
      <button type="button" onClick={() => darLike(!like.si)} aria-label={like.si ? "Quitar me gusta" : "Me gusta"} style={{ padding: 8, display: "flex", color: like.si ? ROJO : "var(--text)" }}>
        <span key={latido} style={{ display: "flex", animation: latido ? "rfo-latido .35s ease-out" : "none" }}><Ic n="corazon" tam={26} relleno={like.si} color={like.si ? ROJO : "currentColor"} /></span></button>
      {!c.comentarios_cerrados && <button type="button" onClick={() => setComs(x => !x)} aria-label="Comentarios" style={{ padding: 8, display: "flex", color: coms ? ROJO : "var(--text)" }}><Ic n="comentario" tam={25} /></button>}
      <button type="button" onClick={onAbrir} aria-label="Abrir la ficha" style={{ padding: 8, display: "flex", color: "var(--text)" }}><Ic n="der" tam={24} /></button>
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", paddingRight: 6 }}>
        {c.puntuadores.slice(0, 5).map(p => { const n = c.notas.find(x => x.usuario_id === p), ya = c.han_puntuado.includes(p);
          return <button type="button" key={p} onClick={() => setHoja(true)} style={{ display: "flex", alignItems: "center", gap: 3, marginLeft: 8, padding: 0 }}>
            <Avatar u={us[p]} tam={22} style={{ opacity: ya ? 1 : .45 }} />
            <b style={{ fontSize: 12.5, color: n ? colorNota(n.nota) : "var(--text-3)", fontVariantNumeric: "tabular-nums" }}>{n ? fmtNota(n.nota) : ya ? "?" : "—"}</b></button>; })}
      </div>
    </div>
    <div style={{ padding: "0 14px 12px", display: "flex", flexDirection: "column", gap: 5 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13.5 }}>
        {like.n != null && like.n > 0 && <b>{like.n === 1 ? "1 me gusta" : like.n + " me gusta"}</b>}
        {c.a_ciegas && <button type="button" onClick={() => onPonerNota ? onPonerNota(c) : onAbrir()} style={{ fontSize: 12.5, fontWeight: 800, color: ROJO, padding: 0 }}>Te falta tu nota</button>}
        {!c.a_ciegas && desacuerdo(c.notas) && <span style={{ fontSize: 12.5, fontWeight: 800, color: "#FBBF24" }}>¡No estáis de acuerdo!</span>}
        {r1 && <span style={{ fontSize: 11, fontWeight: 900, padding: "2px 7px", borderRadius: 6, border: "1.5px solid " + r1.color, color: r1.color, textTransform: "uppercase" }}>{r1.nombre}</span>}
      </div>
      {c.texto && <div style={{ fontSize: 13.5, lineHeight: 1.45, color: "var(--text-2)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}><Arroba u={u} onPerfil={onPerfil} tam={13.5} color="var(--text)" /> {c.texto}</div>}
      {c.comentarios_cerrados ? <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Comentarios desactivados</span>
        : !coms && <button type="button" onClick={() => setComs(true)} style={{ fontSize: 13, color: "var(--text-3)", padding: "2px 0", textAlign: "left" }}>{c.comentarios ? (c.comentarios === 1 ? "Ver el comentario" : "Ver los " + c.comentarios + " comentarios") : "Añade un comentario…"}</button>}
      {coms && <ComentariosEnLinea c={c} yo={yo} onPerfil={onPerfil} esAdmin={esAdmin} onCerrar={() => setComs(false)} />}
    </div>
    {visor != null && <Visor fotos={fotos} inicio={visor} titulo={c.plato} onCerrar={() => setVisor(null)} />}
    {hoja && <HojaNota c={c} us={us} yo={yo} onCerrar={() => setHoja(false)} onAbrir={() => { setHoja(false); onAbrir(); }} onPonerNota={onPonerNota ? () => { setHoja(false); onPonerNota(c); } : null} />}
  </article>;
}

/** «Hecho por @x» encima de la foto (solo si la persona ya aceptó). */
function HechoPorLinea({ c, us, onPerfil }) {
  if (!c.hecho_por_id && !c.hecho_por_nombre) return null;
  if (c.hecho_por_id && !c.hecho_por_ok) return null;
  const h = c.hecho_por_id ? us[c.hecho_por_id] : null;
  return <div style={{ fontSize: 13, opacity: .95, display: "flex", alignItems: "center", gap: 5, marginTop: 3, fontWeight: 700, pointerEvents: "auto" }}>
    <Ic n="olla" tam={13} />Hecho por {h ? <Arroba u={h} onPerfil={onPerfil} tam={13} color="#fff" /> : c.hecho_por_nombre}</div>;
}

/** Solo la foto, a pantalla completa, sobre la misma foto difuminada y oscurecida. Se pasa de lado; se cierra con la X,
 *  tocando fuera o deslizando hacia abajo. */
export function Visor({ fotos, inicio = 0, titulo, onCerrar }) {
  const [k, setK] = useState(inicio), ref = useRef(null), y0 = useRef(null), [dy, setDy] = useState(0);
  useEffect(() => { const el = ref.current; if (el) el.scrollLeft = inicio * el.clientWidth; }, []);
  useEffect(() => { const t = (e) => { if (e.key === "Escape") onCerrar(); }; window.addEventListener("keydown", t); return () => window.removeEventListener("keydown", t); }, []);
  const f = fotos[k] || fotos[0];
  return <div role="dialog" aria-label={titulo || "Foto"} className="rf-fondo-ventana" style={{ position: "fixed", inset: 0, zIndex: 200, background: "#000", overflow: "hidden", touchAction: "pan-x" }}
    onTouchStart={e => { y0.current = e.touches[0].clientY; }} onTouchMove={e => { if (y0.current != null) setDy(Math.max(0, e.touches[0].clientY - y0.current)); }}
    onTouchEnd={() => { if (dy > 110) onCerrar(); else setDy(0); y0.current = null; }}>
    {f && <img src={f.vista || urlFoto(f.id, true)} alt="" aria-hidden style={{ position: "absolute", inset: -40, width: "calc(100% + 80px)", height: "calc(100% + 80px)", objectFit: "cover", filter: "blur(28px) brightness(.38) saturate(1.2)", transform: "scale(1.1)" }} />}
    <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0," + Math.max(0.1, 0.35 - dy / 900) + ")" }} />
    <div ref={ref} className="rfo-carrusel" onScroll={e => setK(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
      style={{ position: "absolute", inset: 0, transform: "translateY(" + dy + "px) scale(" + (1 - dy / 1600) + ")", transition: dy ? "none" : "transform .2s" }}>
      {fotos.map(x => <div key={x.id} onClick={(e) => { if (e.target === e.currentTarget) onCerrar(); }} style={{ flex: "0 0 100%", height: "100%", scrollSnapAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", padding: "env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)", boxSizing: "border-box" }}>
        <img src={x.vista || urlFoto(x.id)} alt={titulo || ""} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", boxShadow: "0 10px 50px rgba(0,0,0,.6)" }} /></div>)}
    </div>
    {/* (4.74.0) Él: «para salirte es poco intuitivo… debería haber arriba a la izquierda una X para salir de la imagen». */}
    <button type="button" onClick={onCerrar} onTouchStart={e => e.stopPropagation()} aria-label="Cerrar" style={{ position: "absolute", zIndex: 2, top: "calc(10px + env(safe-area-inset-top,0px))", left: "calc(12px + env(safe-area-inset-left,0px))", width: 46, height: 46, borderRadius: "50%", background: "rgba(24,24,27,.78)", border: "1px solid rgba(255,255,255,.28)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", boxShadow: "0 4px 16px rgba(0,0,0,.45)" }}><Ic n="x" tam={24} grueso={2.6} /></button>
    {fotos.length > 1 && <span style={{ position: "absolute", zIndex: 2, top: "calc(20px + env(safe-area-inset-top,0px))", right: "calc(14px + env(safe-area-inset-right,0px))", padding: "5px 11px", borderRadius: 999, background: "rgba(24,24,27,.78)", color: "#fff", fontSize: 13, fontWeight: 800, fontVariantNumeric: "tabular-nums", pointerEvents: "none" }}>{k + 1} / {fotos.length}</span>}
    {fotos.length > 1 && <div style={{ position: "absolute", bottom: "calc(20px + env(safe-area-inset-bottom,0px))", left: 0, right: 0, display: "flex", justifyContent: "center", gap: 6, pointerEvents: "none" }}>
      {fotos.map((x, i) => <span key={x.id} style={{ width: 7, height: 7, borderRadius: "50%", background: i === k ? "#fff" : "rgba(255,255,255,.4)" }} />)}</div>}
  </div>;
}

/** Al tocar la bola de la nota: mi nota con su desglose y mi comentario, y la de los demás (si no es a ciegas). */
export function HojaNota({ c, us, yo, onCerrar, onAbrir, onPonerNota }) {
  const mia = c.mia;
  return <Ventana titulo={c.plato} onCerrar={onCerrar} ancho={460} pie={<><Boton onClick={onAbrir} style={{ flex: 1 }}>Ver la ficha</Boton>
    {c.me_toca && onPonerNota && <Boton tipo={mia ? "normal" : "rojo"} icono="lapiz" onClick={onPonerNota} style={{ flex: 1 }}>{mia ? "Cambiar mi nota" : "Poner mi nota"}</Boton>}</>}>
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <BolaNota nota={c.nota_media} tam={70} oculta={c.a_ciegas} sombra={false} />
      <div style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.45 }}>{c.a_ciegas ? "Nota a ciegas: pon la tuya para ver la de los demás." : c.notas.length > 1 ? "Media de " + c.notas.length + " notas" : c.notas.length ? "Una nota" : "Aún sin nota"}</div>
    </div>
    {mia ? <div style={{ padding: 12, borderRadius: 14, background: "rgba(255,77,61,.07)", border: "1px solid rgba(255,77,61,.35)", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Avatar u={yo} tam={34} /><b style={{ flex: 1 }}>Tu nota</b>
        {repetirDe(mia.repetir) && <span style={{ fontSize: 11, fontWeight: 900, padding: "3px 7px", borderRadius: 7, border: "1.5px solid " + repetirDe(mia.repetir).color, color: repetirDe(mia.repetir).color, textTransform: "uppercase" }}>{repetirDe(mia.repetir).nombre}</span>}
        <b style={{ fontSize: 28, fontWeight: 900, color: colorNota(mia.nota), fontVariantNumeric: "tabular-nums" }}>{fmtNota(mia.nota)}</b></div>
      <Desglose n={mia} tipo={c.tipo} />
      {mia.comentario ? <div style={{ fontSize: 14, color: "var(--text)", lineHeight: 1.5 }}>«{mia.comentario}»</div> : <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Sin comentario.</span>}
    </div> : c.me_toca ? <div style={{ fontSize: 13.5, color: "var(--text-2)" }}>Aún no le has puesto nota.</div> : <div style={{ fontSize: 13, color: "var(--text-3)" }}>Esta la puntúa {c.grupo_id ? "su grupo" : "quien la subió"}.</div>}
    {!c.a_ciegas && c.notas.filter(n => n.usuario_id !== yo.id).map(n => <div key={n.usuario_id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)" }}>
      <Avatar u={us[n.usuario_id]} tam={30} /><span style={{ flex: 1, minWidth: 0 }}><Nombre u={us[n.usuario_id]} tam={13.5} /></span>
      <b style={{ fontSize: 20, fontWeight: 900, color: colorNota(n.nota), fontVariantNumeric: "tabular-nums" }}>{fmtNota(n.nota)}</b></div>)}
  </Ventana>;
}
export function Desglose({ n, tipo }) {
  return <div style={{ display: "grid", gridTemplateColumns: "minmax(0, auto) minmax(0, 1fr) auto", alignItems: "center", gap: "6px 10px" }}>
    {criteriosDe(tipo).map(k => { const v = n.criterios && n.criterios[k.id]; return <React.Fragment key={k.id}>
      <span style={{ fontSize: 12.5, color: "var(--text-2)", whiteSpace: "nowrap" }}>{k.nombre}</span>
      <span style={{ height: 7, borderRadius: 4, background: "rgba(255,255,255,.08)", overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: (v == null ? 0 : v * 10) + "%", background: colorNota(v), borderRadius: 4 }} /></span>
      <b style={{ fontSize: 12.5, color: colorNota(v), fontVariantNumeric: "tabular-nums", textAlign: "right" }}>{fmtNota(v)}</b></React.Fragment>; })}
  </div>;
}

/** Los comentarios desplegados debajo de la tarjeta, con su caja para escribir. */
function ComentariosEnLinea({ c, yo, onPerfil, esAdmin, onCerrar }) {
  const [d, setD] = useState(null), [texto, setTexto] = useState(""), [resp, setResp] = useState(null), [enviando, setEnviando] = useState(false), [error, setError] = useState(""), [todos, setTodos] = useState(false);
  const caja = useRef(null);
  const cargar = () => api("comida", { id: c.id }).then(r => setD({ comentarios: r.comentarios, usuarios: r.usuarios, puedo: r.comida.puedo_comentar })).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, [c.id]);
  const us = (d && d.usuarios) || {};
  const enviar = async () => {
    if (!texto.trim()) return;
    setEnviando(true); setError("");
    try { await api("comentar", { id: c.id, texto: texto.trim(), respuesta_a: resp ? resp.id : undefined }); setTexto(""); setResp(null); setTodos(true); await cargar(); } catch (e) { setError(e.message); }
    setEnviando(false);
  };
  const likeCom = async (m) => {
    const si = !m.megusta;
    setD(x => ({ ...x, comentarios: x.comentarios.map(y => y.id === m.id ? { ...y, megusta: si, likes: (y.likes || 0) + (si ? 1 : -1) } : y) }));
    try { await api("like_comentario", { cid: m.id, si }); } catch (e) { cargar(); }
  };
  const responder = (m) => { setResp(m); const u = us[m.usuario_id]; if (u && u.usuario && !texto.trim()) setTexto("@" + u.usuario + " "); const el = caja.current; if (el) el.focus(); };
  const borrar = async (m) => { await api("borrar_comentario", { cid: m.id }).catch(() => {}); cargar(); };
  if (!d) return <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{error || "Cargando comentarios…"}</span>;
  const principales = d.comentarios.filter(m => !m.respuesta_a), visibles = todos ? principales : principales.slice(-3);
  const puedeBorrar = (m) => m.usuario_id === yo.id || c.usuario_id === yo.id || esAdmin;
  return <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 6, animation: "rfo-subir .2s ease-out" }}>
    {principales.length > visibles.length && <button type="button" onClick={() => setTodos(true)} style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-3)", textAlign: "left", padding: 0 }}>Ver los {principales.length - visibles.length} anteriores</button>}
    {visibles.map(m => <div key={m.id} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <Comentario m={m} u={us[m.usuario_id]} puedeBorrar={puedeBorrar(m)} onLike={() => likeCom(m)} onResponder={() => responder(m)} onBorrar={() => borrar(m)} onPerfil={onPerfil} />
      {d.comentarios.filter(r => r.respuesta_a === m.id).map(r => <div key={r.id} style={{ paddingLeft: 40 }}>
        <Comentario m={r} u={us[r.usuario_id]} peque puedeBorrar={puedeBorrar(r)} onLike={() => likeCom(r)} onResponder={() => responder(r)} onBorrar={() => borrar(r)} onPerfil={onPerfil} /></div>)}
    </div>)}
    {!principales.length && <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Sé el primero en comentar.</span>}
    {d.puedo ? <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {resp && <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-3)" }}><Ic n="responder" tam={13} />Respondiendo a <b style={{ color: "var(--text-2)" }}>{(us[resp.usuario_id] || {}).nombre || "un comentario"}</b>
        <button type="button" onClick={() => { setResp(null); setTexto(""); }} style={{ marginLeft: "auto", fontWeight: 700, color: "var(--text-3)", padding: 2 }}>Cancelar</button></div>}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <Avatar u={yo} tam={28} />
        <input ref={caja} value={texto} maxLength={500} placeholder={resp ? "Tu respuesta…" : "Añade un comentario…"} onChange={e => setTexto(e.target.value)} onKeyDown={e => { if (e.key === "Enter") enviar(); }}
          style={{ flex: 1, minWidth: 0, height: 40, padding: "0 14px", borderRadius: 999, border: "1px solid var(--border)", background: "var(--bg, #09090B)", color: "var(--text)", fontSize: 16, outline: "none", boxSizing: "border-box" }} />
        <button type="button" disabled={enviando || !texto.trim()} onClick={enviar} style={{ fontWeight: 800, fontSize: 14, color: texto.trim() ? ROJO : "var(--text-3)", padding: "8px 4px" }}>Publicar</button>
      </div></div>
      : <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Solo sus seguidores pueden comentar.</span>}
    {error && <span style={{ fontSize: 12.5, color: "#F87171" }}>{error}</span>}
    <button type="button" onClick={onCerrar} style={{ fontSize: 12.5, fontWeight: 700, color: "var(--text-3)", alignSelf: "flex-start", padding: 0 }}>Ocultar comentarios</button>
  </div>;
}
