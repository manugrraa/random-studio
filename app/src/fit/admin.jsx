/* RandomFit (2-12): el panel de administrador (solo Manu). Él: «mete un panel de administrador… y que yo pueda verificar a las
 * personas: la insignia de verificado, que saldrá al lado del nombre, como el verificado de Instagram».
 *  - Resumen: personas, pendientes, verificadas, publicaciones (y de esta semana), likes y comentarios.
 *  - La gente: buscar, filtrar (Pendientes · Dentro · Rechazados · Todas) y, por persona: aprobar / rechazar / quitar,
 *    poner o quitar el verificado. Rechazar o quitar borra sus publicaciones del feed.
 *  - Moderar el feed: cada tarjeta tiene «Borrar publicación» para el administrador (comunidad.jsx). */
import React from "react";
import { api } from "./social";
import { Avatar, Nombre, Verificado } from "./avatar";
import { Boton, Cifra, Entrada, fechaCorta, ROJO, Seg, Tarjeta, Vacio } from "./ui";
const { useState, useEffect, useCallback } = React;

export function PanelAdmin({ toast, yo, onCambio }) {
  const [lista, setLista] = useState(null), [res, setRes] = useState(null), [error, setError] = useState("");
  const [filtro, setFiltro] = useState("pendiente"), [q, setQ] = useState("");
  const cargar = useCallback(async () => {
    try { const [a, b] = await Promise.all([api("admin_lista"), api("admin_resumen")]); setLista(a.usuarios); setRes(b.resumen); setError(""); onCambio && onCambio(b.resumen.pendientes || 0); }
    catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { if (lista && filtro === "pendiente" && !lista.some(u => u.estado === "pendiente")) setFiltro("aprobado"); }, [lista]);   // eslint-disable-line
  const poner = async (u, estado) => {
    if (estado === "rechazado" && u.estado === "aprobado" && !confirm("¿Quitar a " + (u.nombre || u.email) + "? Se borran sus publicaciones del feed.")) return;
    try { await api("admin_estado", { id: u.id, estado }); toast(estado === "aprobado" ? (u.nombre || u.email || "Esa persona") + " ya puede entrar" : estado === "rechazado" ? "Hecho" : "Vuelve a estar pendiente"); cargar(); }
    catch (e) { toast(e.message); }
  };
  const verificar = async (u, si) => {
    setLista(l => l.map(x => x.id === u.id ? { ...x, verificado: si } : x));
    try { await api("admin_verificar", { id: u.id, si }); toast(si ? (u.nombre || "Esa persona") + " ya tiene el verificado" : "Verificado quitado"); cargar(); }
    catch (e) { toast(e.message); cargar(); }
  };
  if (error) return <Tarjeta titulo="Administración"><div style={{ color: ROJO, fontSize: 14 }}>{error}</div><Boton onClick={cargar} style={{ alignSelf: "flex-start" }}>Reintentar</Boton></Tarjeta>;
  if (!lista) return <div style={{ color: "var(--text-3)" }}>Cargando…</div>;
  const norm = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const cuenta = (e) => lista.filter(u => e === "todas" || u.estado === e).length;
  const vistos = lista.filter(u => (filtro === "todas" || u.estado === filtro) && (!q || [u.nombre, u.usuario, u.email, u.nombre_google].some(x => norm(x).includes(norm(q)))));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      {res && <Tarjeta titulo="Resumen">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 12 }}>
          <Cifra etiqueta="Personas" valor={res.personas} nota={res.aprobadas + " dentro"} />
          <Cifra etiqueta="Pendientes" valor={res.pendientes} color={res.pendientes ? "#FBBF24" : undefined} />
          <Cifra etiqueta="Verificados" valor={res.verificadas} />
          <Cifra etiqueta="Publicaciones" valor={res.publicaciones} nota={res.semana + " esta semana"} />
          <Cifra etiqueta="Likes" valor={res.likes} />
          <Cifra etiqueta="Comentarios" valor={res.comentarios} />
        </div>
      </Tarjeta>}
      <Tarjeta titulo="Gente" accion={<Boton peque onClick={cargar}>Actualizar</Boton>}>
        <Seg envolver valor={filtro} onCambio={setFiltro} opciones={[{ id: "pendiente", nombre: "Pendientes (" + cuenta("pendiente") + ")" }, { id: "aprobado", nombre: "Dentro (" + cuenta("aprobado") + ")" }, { id: "rechazado", nombre: "Rechazados (" + cuenta("rechazado") + ")" }, { id: "todas", nombre: "Todas" }]} />
        <Entrada value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar por nombre, usuario o correo" />
        {!vistos.length && <Vacio icono="entrenador" texto={filtro === "pendiente" ? "Nadie esperando. Cuando alguien entre con su Google en fit.html, saldrá aquí." : "No hay nadie así."} />}
        {vistos.map(u => { const yoMismo = yo && u.id === yo.id; return (
          <div key={u.id} style={{ display: "flex", flexDirection: "column", gap: 10, padding: "12px 0", borderTop: "1px solid var(--border)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
              <Avatar maniqui={u.maniqui} tam={46} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <Nombre u={{ ...u, nombre: u.nombre || u.nombre_google || "Sin nombre" }} estilo={{ fontWeight: 800, fontSize: 15 }} />
                <div style={{ fontSize: 12.5, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.usuario ? "@" + u.usuario : "sin usuario todavía"}{u.email ? " · " + u.email : ""}</div>
                <div style={{ fontSize: 12, color: "var(--text-3)" }}>{u.publicaciones || 0} {u.publicaciones === 1 ? "publicación" : "publicaciones"} · entró el {fechaCorta(String(u.creado).slice(0, 10))}{u.ultimo ? " · visto el " + fechaCorta(String(u.ultimo).slice(0, 10)) : ""}</div>
              </div>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {u.estado === "pendiente" && <><Boton peque tipo="verde" onClick={() => poner(u, "aprobado")}>Aprobar</Boton><Boton peque tipo="rojo" onClick={() => poner(u, "rechazado")}>Rechazar</Boton></>}
              {u.estado === "rechazado" && <Boton peque onClick={() => poner(u, "aprobado")}>Aprobar</Boton>}
              {u.estado === "aprobado" && (u.verificado
                ? <Boton peque onClick={() => verificar(u, false)}>Quitar el verificado</Boton>
                : <Boton peque onClick={() => verificar(u, true)} style={{ color: "#3897F0", border: "1px solid rgba(56,151,240,.4)" }}><Verificado tam={15} /> Verificar</Boton>)}
              {u.estado === "aprobado" && !yoMismo && <Boton peque tipo="nada" onClick={() => poner(u, "rechazado")}>Quitar de RandomFit</Boton>}
            </div>
          </div>); })}
      </Tarjeta>
    </div>);
}
