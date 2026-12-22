/* RandomFood (9-12-2026): la tarjeta del inicio, como Instagram. Él:
 *  «en el feed, que se puedan pasar las fotos… doble toque en la foto para dar like (con un corazón) y el botón de abajo
 *  lo quita o lo pone… los comentarios debajo de la tarjeta, que se desplieguen, muy fáciles de usar y bonitos… al tocar
 *  el círculo de la nota, que salga mi nota y mi comentario (y el desglose)… al tocar la foto, que se abra solo la foto,
 *  que se pueda pasar, con el fondo difuminado y más oscuro… «hecho por @manu» con la @ que se pueda tocar… si es de un
 *  grupo, arriba el nombre y el icono del grupo y debajo «subido por @manu»… la insignia de verificado en las @, una vez». */
import React from "react";
import { createPortal } from "react-dom";
import { BotonGuardar, compartirComida, Aviso } from "./guardados";
import { api, enlaceMapa, urlFoto } from "./api";
import { colorNota, criteriosDe, desacuerdo, esTop, fmtNota, fotosVista, partesDe, repetirDe, tipoDe } from "./criterios";
import { Avatar, Nombre, Verificado } from "./avatar";
import { BolaNota, Boton, Foto, Ic, ROJO, Ventana, fechaCorta } from "./ui";
import { IconoGrupo } from "./icono";
import { LineaEtiquetas, TextoConTags } from "./etiquetas";
import { Comentario, DesgloseCombinado } from "./comida";
const { useState, useEffect, useLayoutEffect, useRef } = React;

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
.rfo-rueda-t{position:absolute;left:0;right:0;bottom:0;font-size:23px;line-height:1.15;color:#fff;transform-origin:left bottom;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;will-change:transform,opacity,filter;text-shadow:0 1px 8px rgba(0,0,0,.55)}
`;

/** (Food 0.18.0) Él: «a la gente que no sigas y te salgan en para ti, al lado del nombre tiene que salir seguir… que tú
 *  le das a seguir y automáticamente lo sigas». Con una cuenta privada queda «Pedido» hasta que acepte. */
function SeguirRapido({ uid, estado, onSeguido, peque }) {
  // (0.18.2) mismo hueco a los dos lados del punto: «Claudia · Siguiendo».
  // (Food 0.18.1) Él: «si ya lo sigues… que salga ya siguiendo, pero que el siguiendo no sea un botón, que sea ya escrito…
  // si lo quieres dejar de seguir, te tendrás que meter en su perfil». Solo «Seguir» es botón.
  const [ocupado, setOcupado] = React.useState(false);
  if (estado !== "no") return <span style={{ flex: "none", padding: 0, fontSize: peque ? 12 : 13, fontWeight: 700, color: "var(--text-3)" }}>{estado === "pendiente" ? "Pedido" : "Siguiendo"}</span>;
  const seguir = async (e) => { e.stopPropagation(); if (ocupado) return; setOcupado(true);
    try { const r = await api("seguir", { id: uid, si: true }); onSeguido && onSeguido(uid, r.estado || "si"); } catch (x) { window.alert(x.message); } setOcupado(false); };
  return <button type="button" onClick={seguir} disabled={ocupado} className="rfo-toque" style={{ flex: "none", padding: 0, fontSize: peque ? 12 : 13, fontWeight: 800, color: ROJO, cursor: "pointer", opacity: ocupado ? .5 : 1 }}>Seguir</button>;
}

export function TarjetaComida({ c, us, grupos, gruposInfo, yo, onAbrir, onPerfil, onGrupo, onPonerNota, esAdmin, sigoA, onSeguido }) {
  const u = us[c.usuario_id];
  const g = c.grupo_id ? ((grupos || []).find(x => x.id === c.grupo_id) || (gruposInfo || {})[c.grupo_id] || { id: c.grupo_id, nombre: "Un grupo" }) : null;
  const [like, setLike] = useState({ si: !!c.megusta, n: c.likes });
  useEffect(() => { setLike({ si: !!c.megusta, n: c.likes }); }, [c.id, c.megusta, c.likes]);
  const [foto, setFoto] = useState(0), [corazon, setCorazon] = useState(0), [visor, setVisor] = useState(null), [hoja, setHoja] = useState(false), [coms, setComs] = useState(false), [latido, setLatido] = useState(0);
  const toques = useRef({ t: 0, timer: null });
  const [copiado, setCopiado] = useState("");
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
  const estado = c.usuario_id === yo.id ? (c.moderacion === "parada" ? "No cumple las normas: archivada, solo la ves tú. Ábrela si quieres apelar" : c.moderacion === "apelada" ? "Apelada: la está revisando un administrador" : c.moderacion && c.moderacion !== "ok" ? "En revisión: la mira un administrador" : c.aprobada === false ? "Esperando a que un administrador del grupo la apruebe" : c.archivada ? "Archivada: solo la ves tú" : null) : (c.aprobada === false ? "Por aprobar: decide un administrador del grupo" : null);
  const fotos = c.fotos || [];
  const puedoSeguir = !!sigoA && !!u && c.usuario_id !== yo.id;
  // (4.76.0) plato combinado: la portada y luego la foto de cada comida (la misma foto puede salir más de una vez)
  const partes = partesDe(c), vista = fotosVista(c), pista = useRef(null);
  // (Food 0.21.0) en un grupo de 4 o más, las notas de cada uno se salían de la tarjeta en el móvil: caben 2 o 3 y «+N»
  const tope = window.innerWidth < 385 ? 2 : window.innerWidth < 620 ? 3 : 5, orden = [...c.puntuadores].sort((a, b) => c.han_puntuado.includes(b) - c.han_puntuado.includes(a));
  const caben = orden.slice(0, orden.length <= tope ? tope : tope === 3 ? 2 : tope);
  const enVista = vista[Math.min(foto, vista.length - 1)] || vista[0];
  const notaBola = partes && enVista && enVista.parte ? ((c.partes_media || {})[enVista.parte.id] ?? null) : c.nota_media;
  const fotosVisor = vista.map(v => v.foto).filter(Boolean);
  const irSitio = (e) => { e.stopPropagation(); const l = enlaceMapa(c.sitio); if (l) window.open(l, "_blank", "noopener"); };
  return <article style={{ borderRadius: 24, overflow: "hidden", background: "linear-gradient(180deg,#17171B,#121215)", border: "1px solid " + (esTop(c.nota_media) ? "rgba(250,204,21,.45)" : "rgba(255,255,255,.08)"), boxShadow: "inset 0 .5px 0 rgba(255,255,255,.07)" }}>
    <style>{CSS_FEED}</style>
    {/* cabecera: la persona, o el grupo con «subido por @x» */}
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px" }}>
      {g ? <IconoGrupo g={g} usuarios={us} tam={36} onClick={() => onGrupo && onGrupo(g.id)} /> : <Avatar u={u} tam={36} onClick={() => onPerfil(c.usuario_id)} />}
      <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}>
        {g ? <>
          <b role="button" onClick={() => onGrupo && onGrupo(g.id)} style={{ fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", cursor: "pointer" }}>{g.nombre}</b>
          <span style={{ fontSize: 12, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 4, minWidth: 0, whiteSpace: "nowrap" }}><span style={{ flex: "none" }}>subido por</span><Arroba u={u} onPerfil={onPerfil} tam={12} color="var(--text-2)" />{puedoSeguir && <><span>·</span><SeguirRapido uid={c.usuario_id} estado={sigoA(c.usuario_id)} onSeguido={onSeguido} peque /></>}</span>
          <span style={{ fontSize: 12, color: "var(--text-3)" }}>{fechaCorta(c.fecha)}</span>
        </> : <>
          <span style={{ minWidth: 0, display: "flex", alignItems: "center" }}><span role="button" onClick={() => onPerfil(c.usuario_id)} style={{ cursor: "pointer", minWidth: 0, display: "flex" }}><Nombre u={u} tam={14} /></span>
            {puedoSeguir && <><span style={{ color: "var(--text-3)", padding: "0 6px", flex: "none" }}>·</span><SeguirRapido uid={c.usuario_id} estado={sigoA(c.usuario_id)} onSeguido={onSeguido} /></>}</span>
          <span style={{ fontSize: 12, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u && u.usuario ? "@" + u.usuario + " · " : ""}{fechaCorta(c.fecha)}</span>
        </>}
        {/* (4.76.0) Él: «las ubicaciones… debajo del nombre de usuario… y que se pueda pinchar». Abre el mapa. */}
        {c.sitio && <span role={enlaceMapa(c.sitio) ? "link" : undefined} onClick={enlaceMapa(c.sitio) ? irSitio : undefined}
          style={{ fontSize: 12, fontWeight: 700, color: "var(--text-2)", display: "flex", alignItems: "center", gap: 3, minWidth: 0, marginTop: 1, cursor: enlaceMapa(c.sitio) ? "pointer" : undefined }}>
          <Ic n="pin" tam={12} color={ROJO} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.sitio.nombre}{c.sitio.ciudad ? " · " + c.sitio.ciudad : ""}</span></span>}
      </div>
      <span style={{ fontSize: 11.5, fontWeight: 800, color: "var(--text-2)", display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 9px", borderRadius: 999, border: "1px solid var(--border)" }}><Ic n={c.tipo} tam={13} />{tipoDe(c.tipo).corto || tipoDe(c.tipo).nombre}</span>
    </div>
    {estado && <div style={{ fontSize: 12.5, fontWeight: 700, color: "#FBBF24", padding: "0 12px 8px", display: "flex", gap: 6, alignItems: "center" }}><Ic n={c.archivada ? "candado" : "reloj"} tam={14} />{estado}</div>}
    {/* las fotos: se pasan de lado; un toque = verla sola; doble toque = me gusta */}
    <div style={{ position: "relative", margin: "0 8px", borderRadius: 18, overflow: "hidden", isolation: "isolate" }}>
      <div ref={pista} className="rfo-carrusel" onScroll={e => setFoto(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
        {vista.map((v, k) => v.foto && <div key={k + ":" + v.foto.id} onClick={() => tocarFoto(k)} style={{ flex: "0 0 100%", scrollSnapAlign: "center", scrollSnapStop: partes ? "always" : undefined, cursor: "pointer" }}>
          <Foto foto={v.foto} style={{ width: "100%", aspectRatio: "4 / 5", maxHeight: "70vh" }} alt={v.parte ? v.parte.titulo : c.plato} /></div>)}
      </div>
      {corazon > 0 && <span key={corazon} style={{ position: "absolute", left: "50%", top: "45%", margin: "-50px 0 0 -50px", pointerEvents: "none", animation: "rfo-corazon .9s ease-out forwards", filter: "drop-shadow(0 4px 16px rgba(0,0,0,.45))" }}>
        <svg width="100" height="100" viewBox="0 0 24 24"><path fill="#fff" d="M12 20s-7-4.4-9.3-8.6C1 8 3 4.5 6.6 4.5c2.1 0 3.5 1.2 4.4 2.6 1-1.4 2.4-2.6 4.4-2.6C19 4.5 21 8 19.3 11.4 17 15.6 12 20 12 20z" /></svg></span>}
      <button type="button" onClick={() => setHoja(true)} aria-label="Ver la nota" style={{ position: "absolute", top: 12, right: 12, padding: 0, background: "none", border: "none", borderRadius: "50%" }}>
        <BolaNota nota={notaBola} tam={62} oculta={c.a_ciegas} /></button>
      {vista.length > 1 && <span style={{ position: "absolute", top: 14, left: 12, fontSize: 11.5, fontWeight: 800, background: "rgba(0,0,0,.6)", color: "#fff", padding: "3px 8px", borderRadius: 8, pointerEvents: "none" }}>{foto + 1}/{vista.length}</span>}
      {partes ? <CapaCombinado c={c} partes={partes} pista={pista} us={us} onPerfil={onPerfil} foto={foto} />
      : <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "40px 14px 12px", background: "linear-gradient(transparent, rgba(0,0,0,.82))", color: "#fff", pointerEvents: "none" }}>
        <div style={{ fontSize: 19, fontWeight: 900, lineHeight: 1.2, textShadow: "0 1px 6px rgba(0,0,0,.5)" }}>{c.plato}</div>
        <HechoPorLinea c={c} us={us} onPerfil={onPerfil} />
        {fotos.length > 1 && <div style={{ display: "flex", justifyContent: "center", gap: 5, marginTop: 8 }}>{fotos.map((f, k) => <span key={f.id} style={{ width: 6, height: 6, borderRadius: "50%", background: k === foto ? "#fff" : "rgba(255,255,255,.4)" }} />)}</div>}
      </div>}
    </div>
    {/* acciones: me gusta, comentarios y las notas de cada uno */}
    <div style={{ display: "flex", alignItems: "center", gap: 4, padding: "6px 6px 0" }}>
      <button type="button" onClick={() => darLike(!like.si)} aria-label={like.si ? "Quitar me gusta" : "Me gusta"} style={{ padding: 8, display: "flex", color: like.si ? ROJO : "var(--text)" }}>
        <span key={latido} style={{ display: "flex", animation: latido ? "rfo-latido .35s ease-out" : "none" }}><Ic n="corazon" tam={26} relleno={like.si} color={like.si ? ROJO : "currentColor"} /></span></button>
      {!c.comentarios_cerrados && <button type="button" onClick={() => setComs(x => !x)} aria-label="Comentarios" style={{ padding: 8, display: "flex", color: coms ? ROJO : "var(--text)" }}><Ic n="comentario" tam={25} /></button>}
      {/* (4.79.0) compartir por enlace (WhatsApp, Instagram, TikTok…) y guardar, como en Instagram */}
      <button type="button" onClick={() => compartirComida(c, setCopiado, us && us[c.usuario_id])} aria-label="Compartir" style={{ padding: 8, display: "flex", color: "var(--text)" }}><Ic n="enviar" tam={24} /></button>
      <BotonGuardar c={c} tam={24} />
      {/* (Food 0.16.0) Él: «la flecha que está al lado del botón de guardar, la quitaría»: la ficha se abre tocando la descripción */}
      {copiado && <Aviso texto={copiado} onFin={() => setCopiado("")} />}
      <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", paddingRight: 6 }}>
        {caben.map(p => { const n = c.notas.find(x => x.usuario_id === p), ya = c.han_puntuado.includes(p);
          return <button type="button" key={p} onClick={() => setHoja(true)} aria-label={"Nota de " + ((us[p] && (us[p].nombre || us[p].usuario)) || "alguien") + ": " + (n ? fmtNota(n.nota) : ya ? "a ciegas" : "aún no ha puntuado")} style={{ display: "flex", alignItems: "center", gap: 3, marginLeft: 8, padding: 0, minHeight: 32 }}>
            <Avatar u={us[p]} tam={22} style={{ opacity: ya ? 1 : .45 }} />
            <b style={{ fontSize: 12.5, color: n ? colorNota(n.nota) : "var(--text-3)", fontVariantNumeric: "tabular-nums" }}>{n ? fmtNota(n.nota) : ya ? "?" : "—"}</b></button>; })}
        {c.puntuadores.length > caben.length && <button type="button" onClick={() => setHoja(true)} aria-label={"Ver las notas de los " + c.puntuadores.length} style={{ marginLeft: 8, padding: 0, minHeight: 32, fontSize: 12.5, fontWeight: 800, color: "var(--text-2)" }}>+{c.puntuadores.length - caben.length}</button>}
      </div>
    </div>
    <div style={{ padding: "0 14px 12px", display: "flex", flexDirection: "column", gap: 5 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", fontSize: 13.5 }}>
        {like.n != null && like.n > 0 && <b>{like.n === 1 ? "1 me gusta" : like.n + " me gusta"}</b>}
        {c.a_ciegas && <button type="button" onClick={() => onPonerNota ? onPonerNota(c) : onAbrir()} className="rfo-toque" style={{ fontSize: 12.5, fontWeight: 800, color: ROJO, padding: 0 }}>Te falta tu nota</button>}
        {!c.a_ciegas && desacuerdo(c.notas) && <span style={{ fontSize: 12.5, fontWeight: 800, color: "#FBBF24" }}>¡No estáis de acuerdo!</span>}
        {r1 && <span style={{ fontSize: 11, fontWeight: 900, padding: "2px 7px", borderRadius: 6, border: "1.5px solid " + r1.color, color: r1.color, textTransform: "uppercase" }}>{r1.nombre}</span>}
      </div>
      {/* (Food 0.16.0) Él: «si se pulsa la descripción, que se abra la pantalla completa». El @ y los #hashtags siguen yendo a lo suyo. */}
      {c.texto && <div role="button" tabIndex={0} onClick={e => { const t = e.target.closest("button,a,[role=button]"); if (!t || t === e.currentTarget) onAbrir(); }} onKeyDown={e => { if (e.key === "Enter") onAbrir(); }} style={{ fontSize: 13.5, lineHeight: 1.45, color: "var(--text-2)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden", cursor: "pointer" }}><Arroba u={u} onPerfil={onPerfil} tam={13.5} color="var(--text)" /> <TextoConTags texto={c.texto} /></div>}
      {/* sin descripción, una línea para abrirla igual (ya no está la flecha) */}
      {!c.texto && <button type="button" onClick={onAbrir} style={{ alignSelf: "flex-start", fontSize: 13, color: "var(--text-3)", padding: "5px 0", textAlign: "left" }}>Ver la publicación completa</button>}
      <LineaEtiquetas tags={c.etiquetas} tam={13} />
      {c.comentarios_cerrados ? <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Comentarios desactivados</span>
        : !coms && <button type="button" onClick={() => setComs(true)} className="rfo-toque" style={{ fontSize: 13, color: "var(--text-3)", padding: "5px 0", textAlign: "left" }}>{c.comentarios ? (c.comentarios === 1 ? "Ver el comentario" : "Ver los " + c.comentarios + " comentarios") : "Añade un comentario…"}</button>}
      {coms && <ComentariosEnLinea c={c} yo={yo} onPerfil={onPerfil} esAdmin={esAdmin} onCerrar={() => setComs(false)} />}
    </div>
    {visor != null && <Visor fotos={fotosVisor} inicio={visor} titulo={c.plato} onCerrar={() => setVisor(null)} />}
    {hoja && <HojaNota c={c} us={us} yo={yo} onCerrar={() => setHoja(false)} onAbrir={() => { setHoja(false); onAbrir(); }} onPonerNota={onPonerNota ? () => { setHoja(false); onPonerNota(c); } : null} />}
  </article>;
}

/** (4.76.0) PLATO COMBINADO en la tarjeta. Él eligió «la B, la de la rueda, pero con notas»:
 *  - En la portada: el título (p. ej. «Buffet libre») y, pegada debajo, la lista de las comidas con su nota: solo las 3
 *    mejores y, si hay más, la 4.ª difuminada (nombre y nota). La portada lleva la media de todo en la bola.
 *  - Al deslizar, los títulos giran como la rueda de la hora del iPhone: el actual en blanco y negrita; el anterior
 *    arriba y el siguiente debajo, pequeños y difuminados. La bola lleva la nota de esa comida.
 *  Se mueve leyendo el desplazamiento del carrusel (sin repintar React en cada fotograma). */
const lim = (x, a, b) => Math.max(a, Math.min(b, x));
function CapaCombinado({ c, partes, pista, us, onPerfil, foto }) {
  const rueda = useRef(null), portada = useRef(null);
  const medias = c.partes_media || {};
  // el top de la portada: por nota (las que aún no tienen nota, al final, en su orden)
  const top = partes.map((p, i) => ({ ...p, i, n: c.a_ciegas ? null : (medias[p.id] ?? null) }))
    .sort((a, b) => (b.n ?? -1) - (a.n ?? -1) || a.i - b.i);
  const titulos = [c.plato, ...partes.map(p => p.titulo)];
  useLayoutEffect(() => {
    // cada título encoge la letra lo justo para caber entero (de 23 px a 14 px como mucho)
    const el = rueda.current; if (!el) return;
    for (const t of el.children) { t.style.fontSize = "23px"; t.style.fontWeight = 800;
      if (t.scrollWidth > t.clientWidth + 1) t.style.fontSize = Math.max(14, Math.floor(23 * t.clientWidth / t.scrollWidth)) + "px"; }
    mover();
  }, [c.id, titulos.join("|")]);
  const mover = () => {
    const ps = pista.current, el = rueda.current; if (!ps || !el) return;
    const p = ps.scrollLeft / Math.max(1, ps.clientWidth);
    const verRueda = lim(p * 1.6, 0, 1);
    [...el.children].forEach((t, i) => {
      const d = i - p, a = Math.abs(d);
      const y = d * 30, rot = -d * 32, s = 1 - 0.22 * Math.min(a, 1.4), b = a * 1.8, w = 800 - 380 * lim(a, 0, 1), col = Math.round(255 - 75 * lim(a, 0, 1));
      const o = lim(1 - a * 0.5, 0, 1) * (a > 2 ? 0 : 1) * verRueda;
      t.style.transform = "translateY(" + y + "px) scale(" + s + ") perspective(300px) rotateX(" + rot + "deg)";
      t.style.opacity = o; t.style.filter = b > 0.05 ? "blur(" + b.toFixed(2) + "px)" : "none";
      t.style.fontWeight = Math.round(w); t.style.color = "rgb(" + col + "," + col + "," + Math.min(255, col + 4) + ")";
    });
    const po = portada.current;
    if (po) { const q = lim(p * 1.8, 0, 1); po.style.opacity = 1 - q; po.style.transform = "translateY(" + (q * 18) + "px)"; po.style.visibility = q >= 1 ? "hidden" : "visible"; }
  };
  useEffect(() => {
    const ps = pista.current; if (!ps) return;
    let pend = 0; const f = () => { cancelAnimationFrame(pend); pend = requestAnimationFrame(mover); };
    ps.addEventListener("scroll", f, { passive: true }); window.addEventListener("resize", f);
    return () => { ps.removeEventListener("scroll", f); window.removeEventListener("resize", f); cancelAnimationFrame(pend); };
  }, [c.id]);
  const fila = (p, borrosa) => <div key={p.id} style={{ display: "flex", alignItems: "baseline", gap: 10, fontSize: 14.5, fontWeight: 700, color: "#E4E4E7", filter: borrosa ? "blur(2.2px)" : "none", opacity: borrosa ? .6 : 1 }}>
    <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.titulo}</span>
    <b style={{ fontSize: 15.5, fontWeight: 900, color: p.n == null ? "#A1A1AA" : colorNota(p.n), fontVariantNumeric: "tabular-nums", flex: "none" }}>{c.a_ciegas ? "?" : fmtNota(p.n)}</b></div>;
  const n = partes.length + 1;
  return <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "58%", background: "linear-gradient(to top, rgba(0,0,0,.88), rgba(0,0,0,.5) 55%, transparent)", color: "#fff", pointerEvents: "none" }}>
    {/* la portada: el título pegado a su lista */}
    <div ref={portada} style={{ position: "absolute", left: 14, right: 14, bottom: 24, display: "flex", flexDirection: "column", gap: 5, willChange: "transform, opacity" }}>
      <div style={{ fontSize: 22, fontWeight: 900, lineHeight: 1.15, marginBottom: 3, textShadow: "0 1px 8px rgba(0,0,0,.55)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</div>
      {top.slice(0, 3).map(p => fila(p, false))}
      {top.length > 3 && fila(top[3], true)}
      <HechoPorLinea c={c} us={us} onPerfil={onPerfil} />
    </div>
    {/* la rueda de títulos */}
    <div ref={rueda} style={{ position: "absolute", left: 16, right: 16, bottom: 52, height: 30 }}>
      {titulos.map((t, i) => <div key={i} className="rfo-rueda-t" style={{ opacity: 0 }}>{t}</div>)}
    </div>
    <div style={{ position: "absolute", bottom: 9, left: 0, right: 0, display: "flex", justifyContent: "center", gap: 5 }}>
      {Array.from({ length: n }, (_, k) => <span key={k} style={{ width: k === foto ? 16 : 6, height: 6, borderRadius: 3, background: k === foto ? "#fff" : "rgba(255,255,255,.4)", transition: "all .2s" }} />)}
    </div>
  </div>;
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
/** (4.80.0) Él: «habilita que la vista completa de las fotos, también de las publicaciones, que se pueda hacer zoom».
 *  Una foto que se amplía: pellizcar (hasta x5, sobre el punto de los dedos), doble toque (x2,5 donde tocas / volver) y,
 *  ampliada, se arrastra con un dedo. Mientras está ampliada no se pasa de foto ni se cierra tirando hacia abajo.
 *  Con escuchas nativas no pasivas: las de React son pasivas y no pueden parar el gesto del navegador. */
function ZoomFoto({ src, alt, onZoom, onFondo }) {
  const caja = useRef(null), img = useRef(null), st = useRef({ s: 1, x: 0, y: 0 }), g = useRef(null), toque = useRef({ t: 0, x: 0, y: 0 });
  useEffect(() => {
    const c = caja.current, el = img.current; if (!c || !el) return;
    const lim = (v, m) => Math.max(-m, Math.min(m, v));
    const poner = (s, x, y, anim) => {
      s = Math.max(1, Math.min(5, s));
      const mx = Math.max(0, (el.offsetWidth * s - c.clientWidth) / 2), my = Math.max(0, (el.offsetHeight * s - c.clientHeight) / 2);
      if (s <= 1.001) { s = 1; x = 0; y = 0; } else { x = lim(x, mx); y = lim(y, my); }
      st.current = { s, x, y };
      el.style.transition = anim ? "transform .22s ease" : "none";
      el.style.transform = "translate(" + x + "px," + y + "px) scale(" + s + ")";
      onZoom && onZoom(s > 1);
    };
    const centro = (t) => { const r = c.getBoundingClientRect(); return { x: t.clientX - r.left - r.width / 2, y: t.clientY - r.top - r.height / 2 }; };
    const medio = (a, b) => ({ clientX: (a.clientX + b.clientX) / 2, clientY: (a.clientY + b.clientY) / 2 });
    const dist = (a, b) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const dobleEn = (p) => { const { s } = st.current; if (s > 1) poner(1, 0, 0, true); else poner(2.5, -1.5 * p.x, -1.5 * p.y, true); };
    const ini = (e) => {
      const ts = e.touches, { s, x, y } = st.current;
      if (ts.length === 2) { g.current = { tipo: "pinza", d0: dist(ts[0], ts[1]) || 1, s0: s, x0: x, y0: y, m0: centro(medio(ts[0], ts[1])) }; e.stopPropagation(); }
      else if (ts.length === 1) {
        g.current = s > 1 ? { tipo: "mover", px: ts[0].clientX, py: ts[0].clientY, x0: x, y0: y } : null;
        toque.current = { ...toque.current, ini: Date.now(), sx: ts[0].clientX, sy: ts[0].clientY, movido: false };
        if (s > 1) e.stopPropagation();
      }
    };
    const mov = (e) => {
      const ts = e.touches, q = g.current, tq = toque.current;
      if (ts.length === 1 && tq.ini && Math.hypot(ts[0].clientX - tq.sx, ts[0].clientY - tq.sy) > 10) tq.movido = true;
      if (!q) return;
      e.preventDefault(); e.stopPropagation();
      if (q.tipo === "pinza" && ts.length === 2) {
        const s = Math.max(0.85, Math.min(5, q.s0 * dist(ts[0], ts[1]) / q.d0)), m = centro(medio(ts[0], ts[1])), k = s / q.s0;
        const x = m.x - (q.m0.x - q.x0) * k, y = m.y - (q.m0.y - q.y0) * k;
        el.style.transition = "none"; st.current = { s, x, y }; el.style.transform = "translate(" + x + "px," + y + "px) scale(" + s + ")"; onZoom && onZoom(true);
      } else if (q.tipo === "mover" && ts.length === 1) poner(st.current.s, q.x0 + ts[0].clientX - q.px, q.y0 + ts[0].clientY - q.py, false);
    };
    const fin = (e) => {
      const q = g.current, tq = toque.current;
      if (q && q.tipo === "pinza") { if (e.touches.length < 2) { g.current = null; const { s, x, y } = st.current; poner(s, x, y, true); } e.stopPropagation(); return; }
      if (q) { g.current = null; e.stopPropagation(); }
      // doble toque
      if (e.changedTouches.length === 1 && tq.ini && !tq.movido && Date.now() - tq.ini < 260) {
        const t = e.changedTouches[0], ahora = Date.now();
        if (ahora - tq.t < 320 && Math.hypot(t.clientX - tq.x, t.clientY - tq.y) < 40) { e.preventDefault(); e.stopPropagation(); dobleEn(centro(t)); tq.t = 0; }
        else { tq.t = ahora; tq.x = t.clientX; tq.y = t.clientY; }
      }
    };
    const dbl = (e) => { e.preventDefault(); dobleEn(centro(e)); };
    const rueda = (e) => { if (!e.ctrlKey && st.current.s === 1) return; e.preventDefault(); const p = centro(e), { s, x, y } = st.current, n = Math.max(1, Math.min(5, s * (e.deltaY < 0 ? 1.15 : 1 / 1.15))), k = n / s; poner(n, p.x - (p.x - x) * k, p.y - (p.y - y) * k, false); };
    c.addEventListener("touchstart", ini, { passive: false }); c.addEventListener("touchmove", mov, { passive: false }); c.addEventListener("touchend", fin, { passive: false }); c.addEventListener("touchcancel", fin, { passive: false });
    c.addEventListener("dblclick", dbl); c.addEventListener("wheel", rueda, { passive: false });
    return () => { c.removeEventListener("touchstart", ini); c.removeEventListener("touchmove", mov); c.removeEventListener("touchend", fin); c.removeEventListener("touchcancel", fin); c.removeEventListener("dblclick", dbl); c.removeEventListener("wheel", rueda); };
  }, []);
  return <div ref={caja} onClick={e => { if (e.target === e.currentTarget && st.current.s === 1 && onFondo) onFondo(); }} style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
    <img ref={img} src={src} alt={alt} draggable={false} onClick={e => e.stopPropagation()} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", boxShadow: "0 10px 50px rgba(0,0,0,.6)", transformOrigin: "50% 50%", willChange: "transform", userSelect: "none", WebkitUserSelect: "none" }} />
  </div>;
}

export function Visor({ fotos, inicio = 0, titulo, onCerrar }) {
  const [k, setK] = useState(inicio), ref = useRef(null), y0 = useRef(null), [dy, setDy] = useState(0), [zoom, setZoom] = useState(false);
  useEffect(() => { const el = ref.current; if (el) el.scrollLeft = inicio * el.clientWidth; }, []);
  useEffect(() => { const t = (e) => { if (e.key === "Escape") onCerrar(); }; window.addEventListener("keydown", t); return () => window.removeEventListener("keydown", t); }, []);
  const f = fotos[k] || fotos[0];
  // (Food 0.16.0) al body: dentro de la tarjeta, un padre con transform/filtro encierra el «fixed» y la X se quedaba fuera de la pantalla
  return createPortal(<div role="dialog" aria-label={titulo || "Foto"} className="rf-fondo-ventana" style={{ position: "fixed", inset: 0, zIndex: 1200, background: "#000", overflow: "hidden", touchAction: zoom ? "none" : "pan-x" }}
    onTouchStart={e => { y0.current = zoom || e.touches.length > 1 ? null : e.touches[0].clientY; }} onTouchMove={e => { if (y0.current != null && !zoom && e.touches.length === 1) setDy(Math.max(0, e.touches[0].clientY - y0.current)); }}
    onTouchEnd={() => { if (dy > 110) onCerrar(); else setDy(0); y0.current = null; }}>
    {f && <img src={f.vista || urlFoto(f, true)} alt="" aria-hidden style={{ position: "absolute", inset: -40, width: "calc(100% + 80px)", height: "calc(100% + 80px)", objectFit: "cover", filter: "blur(28px) brightness(.38) saturate(1.2)", transform: "scale(1.1)" }} />}
    <div style={{ position: "absolute", inset: 0, background: "rgba(0,0,0," + Math.max(0.1, 0.35 - dy / 900) + ")" }} />
    <div ref={ref} className="rfo-carrusel" onScroll={e => setK(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}
      style={{ position: "absolute", inset: 0, overflowX: zoom ? "hidden" : undefined, transform: "translateY(" + dy + "px) scale(" + (1 - dy / 1600) + ")", transition: dy ? "none" : "transform .2s" }}>
      {fotos.map((x, i) => <div key={i + ":" + x.id} onClick={(e) => { if (e.target === e.currentTarget && !zoom) onCerrar(); }} style={{ flex: "0 0 100%", height: "100%", scrollSnapAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", padding: "env(safe-area-inset-top,0px) 0 env(safe-area-inset-bottom,0px)", boxSizing: "border-box" }}>
        <ZoomFoto src={x.vista || urlFoto(x)} alt={titulo || ""} onZoom={i === k ? setZoom : undefined} onFondo={onCerrar} /></div>)}
    </div>
    {/* (4.74.0) X para salir. (Food 0.16.0) Él: «en la esquina superior derecha pon una X… la gente suele ser diestra… el pulgar». Blanca, para que se vea. */}
    <button type="button" onClick={onCerrar} onTouchStart={e => e.stopPropagation()} aria-label="Cerrar" style={{ position: "absolute", zIndex: 2, top: "calc(10px + env(safe-area-inset-top,0px))", right: "calc(12px + env(safe-area-inset-right,0px))", width: 48, height: 48, borderRadius: "50%", background: "#fff", border: "none", color: "#0A0A0C", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 16px rgba(0,0,0,.5)" }}><Ic n="x" tam={24} grueso={2.8} /></button>
    {fotos.length > 1 && <span style={{ position: "absolute", zIndex: 2, top: "calc(20px + env(safe-area-inset-top,0px))", left: "calc(14px + env(safe-area-inset-left,0px))", padding: "5px 11px", borderRadius: 999, background: "rgba(24,24,27,.78)", color: "#fff", fontSize: 13, fontWeight: 800, fontVariantNumeric: "tabular-nums", pointerEvents: "none" }}>{k + 1} / {fotos.length}</span>}
    {fotos.length > 1 && <div style={{ position: "absolute", bottom: "calc(20px + env(safe-area-inset-bottom,0px))", left: 0, right: 0, display: "flex", justifyContent: "center", gap: 6, pointerEvents: "none" }}>
      {fotos.map((x, i) => <span key={i} style={{ width: 7, height: 7, borderRadius: "50%", background: i === k ? "#fff" : "rgba(255,255,255,.4)" }} />)}</div>}
  </div>, document.body);
}

/** Al tocar la bola de la nota: mi nota con su desglose y mi comentario, y la de los demás (si no es a ciegas). */
export function HojaNota({ c, us, yo, onCerrar, onAbrir, onPonerNota }) {
  const mia = c.mia, partes = partesDe(c);
  return <Ventana titulo={c.plato} onCerrar={onCerrar} ancho={460} pie={<><Boton onClick={onAbrir} style={{ flex: 1 }}>Ver la ficha</Boton>
    {c.me_toca && onPonerNota && <Boton tipo={mia ? "normal" : "rojo"} icono="lapiz" onClick={onPonerNota} style={{ flex: 1 }}>{mia ? "Cambiar mi nota" : "Poner mi nota"}</Boton>}</>}>
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <BolaNota nota={c.nota_media} tam={70} oculta={c.a_ciegas} sombra={false} />
      <div style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.45 }}>{c.a_ciegas ? "Nota a ciegas: pon la tuya para ver la de los demás." : partes ? <><b style={{ color: "var(--text)" }}>Media de las {partes.length} comidas</b><br />{c.notas.length > 1 ? c.notas.length + " notas" : c.notas.length ? "Una nota" : "Aún sin nota"}</> : c.notas.length > 1 ? "Media de " + c.notas.length + " notas" : c.notas.length ? "Una nota" : "Aún sin nota"}</div>
    </div>
    {/* (4.76.0) plato combinado: cada comida con su media y la nota de cada uno, en el orden en que la pusieron */}
    {partes ? <>
      {!c.a_ciegas && <DesgloseCombinado c={c} us={us} yoId={yo.id} />}
      {mia && (mia.comentario || repetirDe(mia.repetir)) && <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 14, background: "rgba(255,77,61,.07)", border: "1px solid rgba(255,77,61,.35)" }}>
        <Avatar u={yo} tam={30} /><span style={{ flex: 1, minWidth: 0, fontSize: 13.5, lineHeight: 1.45 }}>{mia.comentario ? "«" + mia.comentario + "»" : "Tu nota"}</span>
        {repetirDe(mia.repetir) && <span style={{ fontSize: 11, fontWeight: 900, padding: "3px 7px", borderRadius: 7, border: "1.5px solid " + repetirDe(mia.repetir).color, color: repetirDe(mia.repetir).color, textTransform: "uppercase", flex: "none" }}>{repetirDe(mia.repetir).nombre}</span>}</div>}
      {!mia && (c.me_toca ? <div style={{ fontSize: 13.5, color: "var(--text-2)" }}>Aún no le has puesto nota.</div> : <div style={{ fontSize: 13, color: "var(--text-3)" }}>Esta la puntúa {c.grupo_id ? "su grupo" : "quien la subió"}.</div>)}
    </> : <>
    {mia ? <div style={{ padding: 12, borderRadius: 14, background: "rgba(255,77,61,.07)", border: "1px solid rgba(255,77,61,.35)", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Avatar u={yo} tam={34} /><b style={{ flex: 1 }}>Tu nota</b>
        {repetirDe(mia.repetir) && <span style={{ fontSize: 11, fontWeight: 900, padding: "3px 7px", borderRadius: 7, border: "1.5px solid " + repetirDe(mia.repetir).color, color: repetirDe(mia.repetir).color, textTransform: "uppercase" }}>{repetirDe(mia.repetir).nombre}</span>}
        <b style={{ fontSize: 28, fontWeight: 900, color: colorNota(mia.nota), fontVariantNumeric: "tabular-nums" }}>{fmtNota(mia.nota)}</b></div>
      <Desglose n={mia} tipo={c.tipo} />
      {mia.comentario ? <div style={{ fontSize: 14, color: "var(--text)", lineHeight: 1.5 }}>«{mia.comentario}»</div> : <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Sin comentario.</span>}
    </div> : c.me_toca ? <div style={{ fontSize: 13.5, color: "var(--text-2)" }}>Aún no le has puesto nota.</div> : <div style={{ fontSize: 13, color: "var(--text-3)" }}>Esta la puntúa {c.grupo_id ? "su grupo" : "quien la subió"}.</div>}
    {/* (4.80.0) Él: «si pulsas la nota, no se pueden ver las especificaciones… solo si te metes en la publicación
        completa… la nota debe verse con su correspondiente característica». Cada nota, con su desglose y su comentario. */}
    {!c.a_ciegas && c.notas.filter(n => n.usuario_id !== yo.id).map(n => <div key={n.usuario_id} style={{ padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Avatar u={us[n.usuario_id]} tam={34} /><span style={{ flex: 1, minWidth: 0 }}><Nombre u={us[n.usuario_id]} tam={14} /></span>
        {repetirDe(n.repetir) && <span style={{ fontSize: 11, fontWeight: 900, padding: "3px 7px", borderRadius: 7, border: "1.5px solid " + repetirDe(n.repetir).color, color: repetirDe(n.repetir).color, textTransform: "uppercase", flex: "none" }}>{repetirDe(n.repetir).nombre}</span>}
        <b style={{ fontSize: 28, fontWeight: 900, color: colorNota(n.nota), fontVariantNumeric: "tabular-nums" }}>{fmtNota(n.nota)}</b></div>
      {n.criterios && Object.keys(n.criterios).length > 0 && <Desglose n={n} tipo={c.tipo} />}
      {n.comentario && <div style={{ fontSize: 14, color: "var(--text)", lineHeight: 1.5 }}>«{n.comentario}»</div>}
    </div>)}
    </>}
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
  const enviandoYa = useRef(false);
  const enviar = async () => {
    if (!texto.trim() || enviandoYa.current) return;   // (Food 0.21.0) dos Intro seguidos mandaban el comentario dos veces
    enviandoYa.current = true; setEnviando(true); setError("");
    try { await api("comentar", { id: c.id, texto: texto.trim(), respuesta_a: resp ? resp.id : undefined }); setTexto(""); setResp(null); setTodos(true); await cargar(); } catch (e) { setError(e.message); }
    enviandoYa.current = false; setEnviando(false);
  };
  const likeCom = async (m) => {
    const si = !m.megusta;
    setD(x => ({ ...x, comentarios: x.comentarios.map(y => y.id === m.id ? { ...y, megusta: si, likes: (y.likes || 0) + (si ? 1 : -1) } : y) }));
    try { await api("like_comentario", { cid: m.id, si }); } catch (e) { cargar(); }
  };
  const responder = (m) => { setResp(m); const u = us[m.usuario_id]; if (u && u.usuario && !texto.trim()) setTexto("@" + u.usuario + " "); const el = caja.current; if (el) el.focus(); };
  const borrar = async (m) => { setError(""); try { await api("borrar_comentario", { cid: m.id }); } catch (e) { setError("No se ha borrado. " + e.message); } cargar(); };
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
