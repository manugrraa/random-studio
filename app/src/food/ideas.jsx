/* RandomFood (8-12-2026): IDEAS. Él: «que se puedan añadir ideas… una captura o una foto de lo que tú quieras y poner una
 * descripción para en un futuro… se podrán adjuntar enlaces… si estoy en Instagram y me sale un plato… ponerlo como idea
 * para cocinarlo en un futuro, y luego esa idea puedes pasarla a plato real… un botón… cocinar idea… le puedas poner la
 * foto de cómo te ha quedado, y ya… se convierte otra vez en poner la puntuación».
 *  - Personales (en tu Perfil, solo las ves tú) o de un grupo (las ve y las puede cocinar todo el grupo).
 *  - Foto o captura (hasta 4, opcional), nombre, tipo (casa = para cocinar; bar o calle = para ir a probar), sitio y una
 *    descripción en la que los enlaces se pueden tocar.
 *  - «Cocinar idea» (o «Ir a probarla») abre Subir con todo puesto; al subir la foto y la nota, la idea queda hecha y
 *    enseña su nota. Si se borra la comida, la idea vuelve a estar pendiente. */
import React from "react";
import { api, borrarFotos, idPublicacion } from "./api";
import { TIPOS, colorNota, fmtNota } from "./criterios";
import { Avatar } from "./avatar";
import { Boton, Campo, Chip, Entrada, Foto, Ic, ROJO, Seg, Vacio, Ventana, estiloInput, fechaCorta, Pie } from "./ui";
import { BuscarSitio, useFotos } from "./subir";
import { CajaModeracion, nombreModeracion } from "./avisos";
const { useState, useRef, useMemo } = React;

const AMARILLO = "#FACC15";
const verbo = (tipo) => tipo === "casa" ? "Cocinar idea" : tipo === "super" ? "Comprarla" : "Ir a probarla";

/** Texto con los enlaces que se pueden tocar (y los saltos de línea). */
export function TextoConEnlaces({ texto, style }) {
  if (!texto) return null;
  const trozos = String(texto).split(/(https?:\/\/[^\s<>"']+|www\.[^\s<>"']+)/gi);
  return <div style={{ fontSize: 14.5, lineHeight: 1.55, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: "var(--text)", ...style }}>
    {trozos.map((t, i) => {
      if (i % 2 === 0) return <React.Fragment key={i}>{t}</React.Fragment>;
      const limpio = t.replace(/[).,;:!?]+$/, ""), resto = t.slice(limpio.length);
      const url = /^www\./i.test(limpio) ? "https://" + limpio : limpio;
      let corto = limpio; try { const u = new URL(url); corto = u.hostname.replace(/^www\./, "") + (u.pathname.length > 1 ? u.pathname.slice(0, 22) + (u.pathname.length > 22 ? "…" : "") : ""); } catch (e) {}
      return <React.Fragment key={i}><a href={url} target="_blank" rel="noopener noreferrer" style={{ color: ROJO, fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 2 }}>{corto}</a>{resto}</React.Fragment>;
    })}
  </div>;
}

/** La lista de ideas (en el Perfil o en un grupo), con su filtro y el botón de apuntar una. */
export function Ideas({ ideas, usuarios, titulo, vacio, onNueva, onAbrir }) {
  const [filtro, setFiltro] = useState("pendientes");
  const pend = ideas.filter(i => !i.comida_id), hechas = ideas.filter(i => i.comida_id);
  const lista = filtro === "pendientes" ? pend : filtro === "hechas" ? hechas : ideas;
  return <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <Ic n="idea" tam={20} color={AMARILLO} />
      <b style={{ fontSize: 16, flex: 1 }}>{titulo}</b>
      {/* (Food 0.21.0) en un grupo donde solo apuntan los administradores, el botón estaba y no hacía nada */}
      {onNueva && <Boton peque icono="mas" onClick={onNueva}>Apuntar idea</Boton>}
    </div>
    {ideas.length > 0 && <Seg opciones={[{ id: "pendientes", nombre: "Por hacer · " + pend.length }, { id: "hechas", nombre: "Hechas · " + hechas.length }, { id: "todas", nombre: "Todas" }]} valor={filtro} onCambio={setFiltro} />}
    {!ideas.length && !onNueva ? <div style={{ fontSize: 13, color: "var(--text-3)", padding: "6px 2px" }}>Aún no hay ideas. En este grupo las apuntan los administradores.</div>
      : !ideas.length
      ? <button type="button" onClick={onNueva} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px", borderRadius: 14, border: "1px dashed rgba(250,204,21,.4)", background: "rgba(250,204,21,.05)", textAlign: "left", color: "var(--text-2)", fontSize: 13.5, lineHeight: 1.45 }}>
          <Ic n="idea" tam={26} color={AMARILLO} />{vacio}</button>
      : !lista.length ? <div style={{ fontSize: 13, color: "var(--text-3)", padding: "6px 2px" }}>{filtro === "hechas" ? "Aún no habéis hecho ninguna." : "Todas hechas. ¡Apuntad más!"}</div>
      : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
          {lista.map(i => <TarjetaIdea key={i.id} i={i} u={usuarios[i.usuario_id]} onClick={() => onAbrir(i)} />)}
        </div>}
  </div>;
}

function TarjetaIdea({ i, u, onClick }) {
  const hecha = !!i.comida_id, nota = i.comida && i.comida.nota_media;
  return <button type="button" onClick={onClick} style={{ position: "relative", display: "flex", flexDirection: "column", borderRadius: 14, overflow: "hidden", background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", padding: 0, minWidth: 0 }}>
    {i.fotos && i.fotos[0]
      ? <Foto foto={i.fotos[0]} peque style={{ width: "100%", aspectRatio: "4 / 3", filter: hecha ? "saturate(.6)" : undefined }} />
      : <div style={{ width: "100%", aspectRatio: "4 / 3", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, rgba(250,204,21,.16), rgba(255,77,61,.1))" }}><Ic n="idea" tam={34} color={AMARILLO} grueso={1.6} /></div>}
    {(i.moderacion || "ok") !== "ok" && <span style={{ position: "absolute", top: 6, left: 6, padding: "3px 8px", borderRadius: 999, background: "rgba(0,0,0,.75)", fontSize: 11, fontWeight: 800, color: i.moderacion === "parada" ? "#F87171" : "#FBBF24" }}>{nombreModeracion(i.moderacion)}</span>}
    {hecha && <span style={{ position: "absolute", top: 6, right: 6, display: "flex", alignItems: "center", gap: 4, padding: "3px 8px", borderRadius: 999, background: "rgba(0,0,0,.75)", fontSize: 11.5, fontWeight: 900, color: nota != null ? colorNota(nota) : "#4ADE80" }}>
      <Ic n="check" tam={12} grueso={3} />{nota != null ? fmtNota(nota) : "Hecha"}</span>}
    <div style={{ padding: "8px 10px", display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
      <b style={{ fontSize: 13.5, lineHeight: 1.3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{i.titulo}</b>
      <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11.5, color: "var(--text-3)", minWidth: 0 }}>
        <Ic n={i.tipo} tam={12} />{u && <Avatar u={u} tam={16} />}<span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.sitio ? i.sitio.nombre : fechaCorta(i.creado)}</span></span>
    </div>
  </button>;
}

/** La ficha de una idea: fotos, descripción con enlaces y el botón de cocinarla. */
export function FichaIdea({ idea, usuarios, yo, esAdmin, grupos, onCerrar, onEditar, onBorrada, onCocinar, onVerComida }) {
  const [foto, setFoto] = useState(0), [borrar, setBorrar] = useState(false), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const i = idea, u = usuarios[i.usuario_id], hecha = !!i.comida_id, mia = i.usuario_id === yo.id;
  const g = i.grupo_id && grupos.find(x => x.id === i.grupo_id);
  const quien = i.cocinada_por && usuarios[i.cocinada_por];
  const quitar = async () => {
    setOcupado(true);
    try { const r = await api("idea_borrar", { id: i.id }); if (r.fotos && r.fotos.length) borrarFotos(r.fotos); onBorrada(); }
    catch (e) { setError(e.message || String(e)); setOcupado(false); }
  };
  return <Ventana titulo="Idea" onCerrar={onCerrar} ancho={560}
    pie={hecha
      ? <Boton tipo="rojo" icono="der" onClick={() => onVerComida(i.comida_id)} style={{ flex: 1 }}>Ver cómo quedó</Boton>
      : <Boton tipo="rojo" icono={i.tipo === "casa" ? "olla" : i.tipo === "super" ? "super" : "pin"} onClick={() => onCocinar(i)} style={{ flex: 1 }}>{verbo(i.tipo)}</Boton>}>
    {i.fotos && i.fotos.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <Foto foto={i.fotos[foto] || i.fotos[0]} style={{ width: "100%", maxHeight: "52vh", objectFit: "contain", borderRadius: 14, background: "#000" }} />
      {i.fotos.length > 1 && <div style={{ display: "flex", gap: 6 }}>{i.fotos.map((f, k) => <button key={f.id} type="button" onClick={() => setFoto(k)} style={{ width: 54, height: 54, padding: 0, borderRadius: 10, overflow: "hidden", border: "2px solid " + (k === foto ? ROJO : "transparent") }}>
        <Foto foto={f} peque style={{ width: "100%", height: "100%" }} /></button>)}</div>}
    </div>}
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <b style={{ fontSize: 20, lineHeight: 1.25 }}>{i.titulo}</b>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <Chip icono={i.tipo}>{(TIPOS.find(t => t.id === i.tipo) || {}).nombre}</Chip>
        <Chip icono={g ? "grupos" : "candado"} color={g ? g.color || ROJO : undefined} on={!!g}>{g ? g.nombre : "Solo mía"}</Chip>
        {hecha && <Chip on color="#4ADE80" icono="check">{i.comida && i.comida.a_ciegas ? "Hecha · te falta tu nota" : i.comida && i.comida.nota_media != null ? "Hecha · " + fmtNota(i.comida.nota_media) : "Hecha"}</Chip>}
      </div>
    </div>
    {mia && <CajaModeracion x={i} idea />}
    {i.sitio && <a href={"https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([i.sitio.nombre, i.sitio.direccion, i.sitio.ciudad].filter(Boolean).join(", "))} target="_blank" rel="noopener noreferrer"
      style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", color: "var(--text)", textDecoration: "none" }}>
      <Ic n="pin" color={ROJO} /><div style={{ minWidth: 0, flex: 1 }}><div style={{ fontWeight: 800 }}>{i.sitio.nombre}</div>
        {(i.sitio.direccion || i.sitio.ciudad) && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>{[i.sitio.direccion, i.sitio.ciudad].filter(Boolean).join(" · ")}</div>}</div>
      <span style={{ fontSize: 12.5, fontWeight: 800, color: ROJO }}>Mapa</span></a>}
    {i.texto ? <TextoConEnlaces texto={i.texto} style={{ padding: "12px 14px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)" }} />
      : <span style={{ fontSize: 13, color: "var(--text-3)" }}>Sin descripción.</span>}
    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "var(--text-3)", flexWrap: "wrap" }}>
      {u && <Avatar u={u} tam={22} />}<span>Apuntada por <b style={{ color: "var(--text-2)" }}>{u ? u.nombre : "alguien"}</b> · {fechaCorta(i.creado)}</span>
      {hecha && quien && <span>· la hizo <b style={{ color: "var(--text-2)" }}>{quien.nombre}</b></span>}
    </div>
    {(mia || esAdmin) && <div style={{ display: "flex", gap: 8 }}>
      {mia && <Boton peque icono="lapiz" onClick={() => onEditar(i)}>Cambiar</Boton>}
      <Boton peque tipo="peligro" icono="basura" onClick={() => setBorrar(true)}>Borrar</Boton>
    </div>}
    {borrar && <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 12, background: "rgba(248,113,113,.08)", border: "1px solid rgba(248,113,113,.3)" }}>
      <span style={{ fontSize: 13.5 }}>¿Borrar esta idea?{hecha ? " La comida que salió de ella se queda." : ""}</span>
      <div style={{ display: "flex", gap: 8 }}><Boton peque onClick={() => setBorrar(false)}>No</Boton><Boton peque tipo="peligro" disabled={ocupado} onClick={quitar}>{ocupado ? "Borrando…" : "Sí, borrar"}</Boton></div>
    </div>}
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </Ventana>;
}

/** Apuntar (o cambiar) una idea. `grupoInicial`: null = personal; un id = de ese grupo. */
export function EditarIdea({ idea, grupos, grupoInicial, onCerrar, onHecho }) {
  const editar = !!idea;
  const [nuevoId] = useState(idPublicacion);
  const [titulo, setTitulo] = useState((idea && idea.titulo) || "");
  const [tipo, setTipo] = useState((idea && idea.tipo) || "casa");
  const [sitio, setSitio] = useState((idea && idea.sitio) || null);
  const [texto, setTexto] = useState((idea && idea.texto) || "");
  const [grupo, setGrupo] = useState(editar ? idea.grupo_id || "" : grupoInicial || "");
  const [ocupado, setOcupado] = useState(""), [error, setError] = useState("");
  const input = useRef(null), deInicio = useRef(null);
  const huella = (fs) => JSON.stringify([fs.map(f => f.id), titulo.trim(), texto.trim(), sitio]);
  const F = useFotos({ iniciales: () => (idea && idea.fotos) || [], sucio: (fs) => deInicio.current !== huella(fs), onCerrar,
    pregunta: editar ? "¿Salir sin guardar? Se pierden los cambios." : "¿Salir sin apuntarla? Se pierde lo que has puesto." });
  const { fotos, ponFotos: setFotos, preparando } = F;
  if (deInicio.current == null) deInicio.current = huella(fotos);
  const puedePegar = typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.readText;
  const elegir = async (lista) => {
    setError("");
    const todas = Array.from(lista || []), archivos = todas.slice(0, Math.max(0, 4 - fotos.length - preparando));
    if (input.current) input.current.value = "";
    if (todas.length > archivos.length) setError("Caben 4 fotos como mucho");
    const mal = await F.preparar(archivos, (p) => setFotos(x => [...x, p]));
    if (mal) setError(mal);
  };
  const pegar = async () => {
    try {
      const t = (await navigator.clipboard.readText() || "").trim();
      if (!t) return setError("No hay nada copiado");
      setTexto(x => (x.trim() ? x.trimEnd() + "\n" : "") + t);
    } catch (e) { setError("El navegador no deja leer lo copiado: mantén pulsado el cuadro y dale a Pegar"); }
  };
  const guardar = async () => {
    setError("");
    if (preparando) return;
    if (!titulo.trim()) return setError("Ponle un nombre a la idea");
    try {
      setOcupado("Guardando…");
      const listas = await F.subirTodas(fotos, setOcupado);
      setOcupado("Guardando…"); F.vaAGuardar();
      const r = await api("idea_guardar", { id: editar ? idea.id : undefined, nuevo_id: editar ? undefined : nuevoId, titulo: titulo.trim(), tipo, sitio: tipo === "casa" ? null : sitio, texto, fotos: listas, grupo_id: grupo || null });
      F.guardada(listas);
      onHecho(r.id);
    } catch (e) { setError(e.message || String(e)); setOcupado(""); }
  };
  return <Ventana titulo={editar ? "Cambiar la idea" : "Nueva idea"} onCerrar={() => { if (!ocupado) F.cerrar(); }} ancho={540}
    pie={<Pie error={error}><Boton onClick={F.cerrar} disabled={!!ocupado} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={!!ocupado || preparando > 0} onClick={guardar} style={{ flex: 2 }}>{ocupado || (preparando > 0 && "Preparando fotos…") || (editar ? "Guardar" : "Apuntar")}</Boton></Pie>}>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
      {fotos.map(f => <div key={f.id} style={{ position: "relative", aspectRatio: "1", borderRadius: 12, overflow: "hidden" }}>
        <Foto foto={f} peque style={{ width: "100%", height: "100%" }} />
        <button type="button" onClick={() => setFotos(x => x.filter(y => y.id !== f.id))} aria-label="Quitar foto" style={{ position: "absolute", top: 4, right: 4, width: 30, height: 30, borderRadius: "50%", background: "rgba(0,0,0,.7)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center" }}><Ic n="x" tam={15} /></button>
      </div>)}
      {fotos.length < 4 && <button type="button" onClick={() => input.current && input.current.click()} style={{ aspectRatio: "1", borderRadius: 12, border: "2px dashed rgba(250,204,21,.45)", background: "rgba(250,204,21,.06)", color: AMARILLO, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4, fontSize: 11.5, fontWeight: 800, textAlign: "center", padding: 4 }}>
        <Ic n="camara" tam={22} />{fotos.length ? "Otra" : "Foto o captura"}</button>}
    </div>
    <input ref={input} type="file" accept="image/*" multiple style={{ display: "none" }} onChange={e => elegir(e.target.files)} />
    <Campo etiqueta="¿Qué es?"><Entrada value={titulo} maxLength={80} placeholder="Lasaña de berenjena, el ramen de…" onChange={e => setTitulo(e.target.value)} /></Campo>
    <Campo etiqueta="Para…">
      <Seg opciones={[{ id: "casa", nombre: "Cocinar", icono: "casa" }, { id: "bar", nombre: "Bar", icono: "bar" }, { id: "calle", nombre: "Calle", icono: "calle" }, { id: "super", nombre: "Súper", icono: "super" }]} valor={tipo} onCambio={setTipo} />
    </Campo>
    {tipo !== "casa" && <Campo etiqueta="Sitio (opcional)"><BuscarSitio valor={sitio} onCambio={setSitio} tipo={tipo} /></Campo>}
    <Campo etiqueta="Descripción y enlaces">
      <textarea value={texto} maxLength={3000} rows={4} onChange={e => setTexto(e.target.value)} placeholder="Pega el enlace del reel de Instagram, la receta, lo que te llamó la atención…" style={{ ...estiloInput, resize: "vertical" }} />
      {puedePegar && <Boton peque icono="enlace" onClick={pegar} style={{ alignSelf: "flex-start" }}>Pegar lo copiado</Boton>}
      {/https?:\/\/|www\./i.test(texto) && <div style={{ padding: "8px 10px", borderRadius: 10, background: "var(--card)", border: "1px solid var(--border)" }}><span style={{ fontSize: 11, fontWeight: 800, color: "var(--text-3)" }}>ASÍ SE VERÁ</span><TextoConEnlaces texto={texto} style={{ fontSize: 13.5 }} /></div>}
    </Campo>
    <Campo etiqueta="¿Dónde la apuntas?">
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        <Chip on={!grupo} icono="candado" onClick={() => setGrupo("")}>Solo mía</Chip>
        {grupos.map(g => <Chip key={g.id} on={grupo === g.id} color={g.color || ROJO} icono="grupos" onClick={() => setGrupo(g.id)}>{g.nombre}</Chip>)}
      </div>
      <span style={{ fontWeight: 400, fontSize: 12, color: "var(--text-3)" }}>{grupo ? "La ve todo el grupo y cualquiera puede cocinarla." : "Solo la ves tú, en tu Perfil."}</span>
    </Campo>
  </Ventana>;
}

/** Lo que sale al tocar el «+» de abajo: subir una comida o apuntar una idea. */
export function ElegirMas({ onComida, onIdea, onCerrar }) {
  const op = (icono, color, t, d, f) => <button type="button" onClick={f} style={{ display: "flex", alignItems: "center", gap: 14, padding: "14px 14px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
    <span style={{ width: 46, height: 46, borderRadius: 13, background: color + "22", color, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Ic n={icono} tam={24} /></span>
    <div style={{ minWidth: 0 }}><b style={{ fontSize: 15.5 }}>{t}</b><div style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.4 }}>{d}</div></div></button>;
  return <Ventana titulo="¿Qué quieres hacer?" onCerrar={onCerrar} ancho={440}>
    {op("camara", ROJO, "Subir una comida", "Foto de lo que has comido y tu nota.", onComida)}
    {op("idea", AMARILLO, "Apuntar una idea", "Algo que quieres cocinar o probar: una captura, un enlace de Instagram…", onIdea)}
  </Ventana>;
}
