/* RandomFood (8-12-2026): el armazón y los apartados.
 *  Barra de abajo: Inicio · Registro · + (subir) · Grupos · Perfil (+ Admin para los administradores).
 *  - Inicio: lo de tus grupos y lo de todos, por orden (sin algoritmo), con «Te falta tu nota» arriba y la ruleta
 *    «¿Qué comemos hoy?».
 *  - Registro: la cuadrícula de fotos con la nota encima, y los filtros (tipo, orden, grupo, persona, etiqueta, TOP,
 *    sin valorar por mí, buscar).
 *  - Grupos: crear, meter gente, salir; las comidas de cada grupo y su media.
 *  - Perfil: avatar, estadísticas, tus ideas, su top y editar el perfil.
 *  - Ideas (8-12, ideas.jsx): personales en el Perfil y de cada grupo en su ficha; el «+» deja subir comida o apuntar idea.
 *  - Admin: aprobar gente, verificar, dar el panel (igual que RandomFit).
 *  - (9-12, avisos.jsx) La campana de arriba (avisos y push), invitaciones y solicitudes para entrar en un grupo (nadie
 *    entra sin permiso), grupos públicos o privados, «Descubrir grupos» y «Avisarme cuando suba» en cada perfil.
 * Los datos se piden al abrir, al volver a la app y al cambiar algo (sin sondeos: la cuota de Supabase). */
import React from "react";
import { api, cacheGuardar, cacheLeer, ENLACE, salir as salirCuenta, borrarFotos } from "./api";
import { TIPOS, colorNota, desacuerdo, esTop, fmtNota, repetirDe, tipoDe } from "./criterios";
import { Avatar, EditorAvatar, Nombre, Verificado } from "./avatar";
import { BolaNota, Boton, Campo, Chip, Entrada, Foto, Ic, Logo, NotaGrande, ROJO, Seg, Vacio, Ventana, estiloInput, fechaCorta, euros, TirarParaActualizar } from "./ui";
import { MisReportes, AdminReportes } from "./reportes";
import { Subir } from "./subir";
import { FichaComida, HechoPor } from "./comida";
import { Ideas, FichaIdea, EditarIdea, ElegirMas } from "./ideas";
import { MapaComidas } from "./mapa";
import { PanelAvisos, DescubrirGrupos, porResponderDe } from "./avisos";
const { useState, useEffect, useMemo, useCallback } = React;

const VISTAS = [
  { id: "inicio", nombre: "Inicio", icono: "inicio" },
  { id: "registro", nombre: "Registro", icono: "registro" },
  { id: "subir", nombre: "Subir", icono: "mas" },
  { id: "grupos", nombre: "Grupos", icono: "grupos" },
  { id: "perfil", nombre: "Perfil", icono: "perfil" },
  { id: "admin", nombre: "Admin", icono: "escudo", soloAdmin: true },
];
const CSS = `
.rfo-app{min-height:100dvh;background:var(--bg,#09090B);color:var(--text);font-family:Inter,system-ui,sans-serif}
.rfo-cab{position:sticky;top:0;z-index:20;display:flex;align-items:center;gap:10px;padding:calc(10px + env(safe-area-inset-top,0px)) 14px 10px;background:rgba(9,9,11,.9);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--border)}
.rfo-cuerpo{max-width:720px;margin:0 auto;padding:14px 14px calc(96px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:14px;box-sizing:border-box}
.rfo-abajo{position:fixed;left:0;right:0;bottom:0;z-index:30;display:flex;justify-content:space-around;align-items:stretch;background:rgba(14,14,17,.96);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-top:1px solid var(--border);padding:6px 4px max(6px,calc(env(safe-area-inset-bottom,0px) - 12px))}
.rfo-abajo button{flex:1 1 0;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;padding:6px 2px;font-size:10.5px;font-weight:700;color:var(--text-3);position:relative}
.rfo-abajo button.on{color:${ROJO}}
.rfo-abajo .mas{width:46px;height:34px;border-radius:12px;background:${ROJO};color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(255,77,61,.4)}
.rfo-abajo .punto{position:absolute;top:2px;left:calc(50% + 6px);min-width:16px;height:16px;border-radius:8px;background:${ROJO};color:#fff;font-size:10px;font-weight:900;display:flex;align-items:center;justify-content:center;padding:0 4px}
.rfo-rejilla{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
@media(min-width:620px){.rfo-rejilla{grid-template-columns:repeat(4,minmax(0,1fr))}}
.rfo-filtros{display:flex;gap:6px;overflow-x:auto;padding-bottom:2px;scrollbar-width:none}
.rfo-filtros::-webkit-scrollbar{display:none}
input[type=range].rfo-rango{-webkit-appearance:auto}
@keyframes rfo-girar{to{transform:rotate(360deg)}}
`;

export function FoodApp({ yo, onYo, onSalir }) {
  const esAdmin = !!(yo && yo.admin);
  const [vista, setVista] = useState(() => { try { return localStorage.getItem("rfo_vista") || "inicio"; } catch (e) { return "inicio"; } });
  const [datos, setDatos] = useState(() => ({ ideas: [], ...(cacheLeer() || { comidas: [], grupos: [], usuarios: {} }) }));
  const [mas, setMas] = useState(false), [fichaIdea, setFichaIdea] = useState(null), [editIdea, setEditIdea] = useState(null);
  const [cargando, setCargando] = useState(true), [error, setError] = useState("");
  const [ficha, setFicha] = useState(null), [subir, setSubir] = useState(null), [perfilDe, setPerfilDe] = useState(null), [pendientesAdmin, setPendAdmin] = useState(0);
  const [avisos, setAvisos] = useState(false), [grupoIr, setGrupoIr] = useState(null);   // (9-12) la campana; abrir un grupo desde un aviso
  const [refresco, setRefresco] = useState(0);   // (9-12) tirar hacia abajo: las pestañas con datos propios (Perfil, Grupos, Admin) vuelven a cargar
  const cargar = useCallback(async () => {
    try {
      const [r, ri] = await Promise.all([api("comidas"), api("ideas").catch(() => null)]);
      setDatos(prev => { const d = { comidas: r.comidas, grupos: r.grupos, usuarios: { ...(ri ? ri.usuarios : {}), ...r.usuarios }, ideas: ri ? ri.ideas : prev.ideas || [], solicitudes: r.solicitudes || [], sin_leer: r.sin_leer || 0, etiquetas_pendientes: r.etiquetas_pendientes || 0 }; cacheGuardar(d); return d; });
      setError("");
    }
    catch (e) { if (e.sesion) return onSalir(); setError(e.message || String(e)); }
    setCargando(false);
    if (esAdmin) api("admin_resumen").then(r => setPendAdmin((r.resumen.pendientes || 0) + (r.resumen.reportes || 0))).catch(() => {});
  }, [esAdmin]);
  useEffect(() => {
    cargar();
    const v = () => { if (document.visibilityState === "visible") cargar(); };
    document.addEventListener("visibilitychange", v);
    return () => document.removeEventListener("visibilitychange", v);
  }, [cargar]);
  useEffect(() => { try { localStorage.setItem("rfo_vista", vista); } catch (e) {} window.scrollTo(0, 0); }, [vista]);
  // (9-12) al tocar un aviso del móvil: food.html?abrir=c:<comida> | g:<grupo> | avisos (al abrir la app, o con ella ya abierta)
  useEffect(() => {
    const abrirAviso = (url) => {
      let a = null;
      try { a = new URL(url, location.href).searchParams.get("abrir"); } catch (e) {}
      if (!a) return;
      if (a.startsWith("c:")) setFicha(a.slice(2));
      else if (a.startsWith("g:")) { setVista("grupos"); setGrupoIr(a.slice(2)); }
      else if (a === "avisos") setAvisos(true);
      cargar();
    };
    abrirAviso(location.href);
    try { const u = new URL(location.href); if (u.searchParams.has("abrir")) { u.searchParams.delete("abrir"); history.replaceState(null, "", u.pathname + u.search + u.hash); } } catch (e) {}
    const m = (e) => { if (e.data && e.data.aviso) abrirAviso(e.data.aviso); };
    if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", m);
    return () => { if (navigator.serviceWorker) navigator.serviceWorker.removeEventListener("message", m); };
  }, []);
  const ir = (v) => { if (v === "subir") return setMas(true); setVista(v); };
  const yoU = { ...(yo.usuario || {}), ...(datos.usuarios[yo.usuario.id] || {}), ...yo.usuario };
  const pendientes = datos.comidas.filter(c => c.me_toca && !c.mia);
  // (9-12) la campana: en rojo lo que espera tu respuesta (invitaciones, solicitudes y etiquetas); si no hay, los avisos sin leer
  const porResponder = porResponderDe(datos, yo.usuario.id).total + (datos.etiquetas_pendientes || 0);
  const numCampana = porResponder || datos.sin_leer || 0;
  const abrir = (c) => setFicha(c.id);
  const vistas = VISTAS.filter(v => !v.soloAdmin || esAdmin);
  const abrirIdea = (i) => setFichaIdea(i.id), nuevaIdea = (grupo) => setEditIdea({ grupo: grupo || null });
  const comun = { datos, yo: yoU, abrir, ir, setPerfilDe, abrirIdea, nuevaIdea, esAdmin };
  const idea = fichaIdea && (datos.ideas || []).find(i => i.id === fichaIdea);
  const actualizar = useCallback(async () => { setCargando(true); setRefresco(n => n + 1); await cargar(); }, [cargar]);
  return <div className="rfo-app">
    <style>{CSS}</style>
    <header className="rfo-cab">
      <Logo tam={21} />
      <span style={{ flex: 1 }} />
      {cargando && <span style={{ fontSize: 12, color: "var(--text-3)" }}>Actualizando…</span>}
      <button type="button" aria-label="Avisos" onClick={() => setAvisos(true)} style={{ position: "relative", width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text)" }}>
        <Ic n="campana" tam={23} />
        {numCampana > 0 && <span style={{ position: "absolute", top: 3, right: 2, minWidth: 17, height: 17, borderRadius: 9, background: ROJO, color: "#fff", fontSize: 10.5, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px", border: "2px solid #09090B" }}>{numCampana > 9 ? "9+" : numCampana}</span>}
      </button>
      <Avatar u={yoU} tam={32} onClick={() => setVista("perfil")} />
    </header>
    <main className="rfo-cuerpo">
      <TirarParaActualizar onActualizar={actualizar} />
      {error && <div style={{ fontSize: 13, color: "#F87171", padding: "8px 12px", borderRadius: 10, background: "rgba(248,113,113,.1)" }}>{error}</div>}
      <React.Fragment key={refresco}>
      {vista === "inicio" && <Inicio {...comun} pendientes={pendientes} />}
      {vista === "registro" && <Registro {...comun} />}
      {vista === "grupos" && <Grupos {...comun} recargar={cargar} onAbrirAvisos={() => setAvisos(true)} grupoIr={grupoIr} onGrupoIr={() => setGrupoIr(null)} />}
      {vista === "perfil" && <Perfil {...comun} id={yoU.id} propio onYo={(u) => { onYo({ ...yo, usuario: u }); cargar(); }} onSalir={() => { salirCuenta(); onSalir(); }} esAdmin={esAdmin} />}
      {vista === "admin" && esAdmin && <Admin dueno={!!yo.dueno} yoId={yo.usuario.id} onCambio={cargar} />}
      </React.Fragment>
    </main>
    <nav className="rfo-abajo">
      {vistas.map(v => <button key={v.id} type="button" className={vista === v.id ? "on" : ""} onClick={() => ir(v.id)} aria-label={v.nombre}>
        {v.id === "subir" ? <span className="mas"><Ic n="mas" tam={22} grueso={2.6} /></span> : <Ic n={v.icono} tam={22} />}
        {v.id !== "subir" && <span>{v.nombre}</span>}
        {v.id === "inicio" && pendientes.length > 0 && <span className="punto">{pendientes.length}</span>}
        {v.id === "admin" && pendientesAdmin > 0 && <span className="punto">{pendientesAdmin}</span>}
      </button>)}
    </nav>
    {ficha && <FichaComida id={ficha} yo={yoU} esAdmin={esAdmin} onCerrar={() => setFicha(null)} onCambio={cargar} onPerfil={(id) => { setFicha(null); setPerfilDe(id); }}
      onEditar={(c) => { setFicha(null); setSubir({ comida: c }); }} />}
    {mas && <ElegirMas onCerrar={() => setMas(false)} onComida={() => { setMas(false); setSubir({}); }} onIdea={() => { setMas(false); nuevaIdea(null); }} />}
    {idea && <FichaIdea idea={idea} usuarios={datos.usuarios} yo={yoU} esAdmin={esAdmin} grupos={datos.grupos} onCerrar={() => setFichaIdea(null)}
      onEditar={(i) => { setFichaIdea(null); setEditIdea({ idea: i }); }} onBorrada={() => { setFichaIdea(null); cargar(); }}
      onCocinar={(i) => { setFichaIdea(null); setSubir({ idea: i }); }} onVerComida={(id) => { setFichaIdea(null); setFicha(id); }} />}
    {editIdea && <EditarIdea idea={editIdea.idea} grupos={datos.grupos} grupoInicial={editIdea.grupo} onCerrar={() => setEditIdea(null)}
      onHecho={(id) => { setEditIdea(null); cargar().then(() => setFichaIdea(id)); }} />}
    {subir && <Subir yo={yoU} grupos={datos.grupos} usuarios={datos.usuarios} comida={subir.comida} idea={subir.idea} onCerrar={() => setSubir(null)} onHecho={(id) => { setSubir(null); cargar(); setVista("inicio"); if (id) setFicha(id); }} />}
    {avisos && <PanelAvisos yoId={yo.usuario.id} onCerrar={() => setAvisos(false)} onCambio={cargar}
      onComida={(id) => { setAvisos(false); setFicha(id); }} onGrupo={(id) => { setAvisos(false); setVista("grupos"); setGrupoIr(id); }} onPerfil={(id) => { setAvisos(false); setPerfilDe(id); }} />}
    {perfilDe && <Ventana titulo="Perfil" onCerrar={() => setPerfilDe(null)} ancho={620}><Perfil {...comun} id={perfilDe} abrir={(c) => { setPerfilDe(null); abrir(c); }} /></Ventana>}
  </div>;
}

/* ───────────── Inicio ───────────── */
function Inicio({ datos, yo, abrir, ir, pendientes, setPerfilDe }) {
  const [ruleta, setRuleta] = useState(false);
  const lista = datos.comidas;
  if (!lista.length) return <>
    <Vacio texto="Aún no hay comidas. Haz una foto a lo próximo que comas y puntúala.">
      <Boton tipo="rojo" icono="camara" onClick={() => ir("subir")}>Subir la primera</Boton>
      {!datos.grupos.length && <Boton icono="grupos" onClick={() => ir("grupos")}>Crear un grupo</Boton>}
    </Vacio></>;
  return <>
    {pendientes.length > 0 && <button type="button" onClick={() => abrir(pendientes[0])} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 14, background: "rgba(255,77,61,.1)", border: "1px solid rgba(255,77,61,.4)", textAlign: "left", color: "var(--text)" }}>
      <Foto foto={pendientes[0].fotos[0]} peque style={{ width: 46, height: 46, borderRadius: 10, flex: "none" }} />
      <div style={{ flex: 1, minWidth: 0 }}><b style={{ color: ROJO }}>{pendientes.length === 1 ? "Te falta 1 nota" : "Te faltan " + pendientes.length + " notas"}</b>
        <div style={{ fontSize: 13, color: "var(--text-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{pendientes[0].plato}{pendientes.length > 1 ? " y " + (pendientes.length - 1) + " más" : ""}</div></div>
      <Ic n="der" color={ROJO} /></button>}
    <button type="button" onClick={() => setRuleta(true)} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 14, background: "linear-gradient(120deg, rgba(250,204,21,.14), rgba(255,77,61,.12))", border: "1px solid rgba(250,204,21,.35)", textAlign: "left", color: "var(--text)" }}>
      <Ic n="dado" tam={26} color="#FACC15" /><div style={{ flex: 1 }}><b>¿Qué comemos hoy?</b><div style={{ fontSize: 12.5, color: "var(--text-2)" }}>La ruleta elige entre lo mejor que habéis probado</div></div><Ic n="der" /></button>
    {lista.map(c => <TarjetaComida key={c.id} c={c} us={datos.usuarios} grupos={datos.grupos} yo={yo} onAbrir={() => abrir(c)} onPerfil={setPerfilDe} />)}
    {ruleta && <Ruleta comidas={lista} onCerrar={() => setRuleta(false)} onAbrir={(c) => { setRuleta(false); abrir(c); }} />}
  </>;
}
function TarjetaComida({ c, us, grupos, yo, onAbrir, onPerfil }) {
  const u = us[c.usuario_id], g = grupos.find(x => x.id === c.grupo_id), r = c.notas.length === 1 ? repetirDe(c.notas[0].repetir) : null;
  return <article style={{ borderRadius: 18, overflow: "hidden", background: "var(--card)", border: "1px solid " + (esTop(c.nota_media) ? "rgba(250,204,21,.45)" : "var(--border)") }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px" }}>
      <Avatar u={u} tam={34} onClick={() => onPerfil(c.usuario_id)} />
      <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}>
        <Nombre u={u} tam={14} />
        <span style={{ fontSize: 12, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fechaCorta(c.fecha)}{g ? " · " + g.nombre : c.visibilidad === "todos" ? " · Todos" : c.visibilidad === "yo" ? " · Solo yo" : ""}</span>
      </div>
      <span style={{ fontSize: 11.5, fontWeight: 800, color: "var(--text-2)", display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 9px", borderRadius: 999, border: "1px solid var(--border)" }}><Ic n={c.tipo} tam={13} />{tipoDe(c.tipo).corto || tipoDe(c.tipo).nombre}</span>
    </div>
    <div onClick={onAbrir} style={{ position: "relative", cursor: "pointer" }}>
      <Foto foto={c.fotos[0]} style={{ width: "100%", aspectRatio: "4 / 5", maxHeight: "70vh" }} alt={c.plato} />
      <div style={{ position: "absolute", top: 12, right: 12 }}><BolaNota nota={c.nota_media} tam={62} oculta={c.a_ciegas} /></div>
      {c.fotos.length > 1 && <span style={{ position: "absolute", top: 14, left: 12, fontSize: 11.5, fontWeight: 800, background: "rgba(0,0,0,.65)", color: "#fff", padding: "3px 8px", borderRadius: 8 }}>1/{c.fotos.length}</span>}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "40px 14px 12px", background: "linear-gradient(transparent, rgba(0,0,0,.82))", color: "#fff" }}>
        <div style={{ fontSize: 19, fontWeight: 900, lineHeight: 1.2, textShadow: "0 1px 6px rgba(0,0,0,.5)" }}>{c.plato}</div>
        {c.sitio && <div style={{ fontSize: 13, opacity: .9, display: "flex", alignItems: "center", gap: 5, marginTop: 3 }}><Ic n="pin" tam={13} />{c.sitio.nombre}{c.sitio.ciudad ? " · " + c.sitio.ciudad : ""}</div>}
        <HechoPor c={c} us={us} onPerfil={onPerfil} enFoto />
      </div>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 12px", flexWrap: "wrap" }}>
      <div style={{ display: "flex", alignItems: "center" }}>
        {c.puntuadores.slice(0, 5).map((p, i) => { const n = c.notas.find(x => x.usuario_id === p), ya = c.han_puntuado.includes(p);
          return <div key={p} style={{ display: "flex", alignItems: "center", gap: 4, marginRight: 10 }}>
            <Avatar u={us[p]} tam={24} style={{ opacity: ya ? 1 : .45 }} />
            <b style={{ fontSize: 13, color: n ? colorNota(n.nota) : "var(--text-3)", fontVariantNumeric: "tabular-nums" }}>{n ? fmtNota(n.nota) : ya ? "?" : "—"}</b>
          </div>; })}
      </div>
      {c.a_ciegas && <span style={{ fontSize: 12, fontWeight: 800, color: ROJO }}>Te falta tu nota</span>}
      {!c.a_ciegas && desacuerdo(c.notas) && <span style={{ fontSize: 12, fontWeight: 800, color: "#FBBF24" }}>¡No estáis de acuerdo!</span>}
      {r && <span style={{ fontSize: 11, fontWeight: 900, padding: "2px 7px", borderRadius: 6, border: "1.5px solid " + r.color, color: r.color, textTransform: "uppercase" }}>{r.nombre}</span>}
      <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", gap: 12, fontSize: 13, color: "var(--text-3)" }}>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Ic n="corazon" tam={16} relleno={c.megusta} color={c.megusta ? ROJO : "currentColor"} />{c.likes || ""}</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}><Ic n="comentario" tam={16} />{c.comentarios || ""}</span>
      </span>
    </div>
  </article>;
}

/** La ruleta: elige al azar entre lo que tiene buena nota (o lo que «repetiríais»), con filtro de casa / fuera. */
function Ruleta({ comidas, onCerrar, onAbrir }) {
  const [donde, setDonde] = useState("todo"), [minimo, setMinimo] = useState(8), [sale, setSale] = useState(null), [girando, setGirando] = useState(false);
  const bolsa = comidas.filter(c => !c.a_ciegas && c.nota_media != null && c.nota_media >= minimo && (donde === "todo" || (donde === "casa" ? c.tipo === "casa" : c.tipo !== "casa")) && !c.notas.some(n => n.repetir === "no"));
  const girar = () => {
    if (!bolsa.length) return;
    setGirando(true); let i = 0;
    const t = setInterval(() => { setSale(bolsa[Math.floor(Math.random() * bolsa.length)]); if (++i > 14) { clearInterval(t); setGirando(false); } }, 90);
  };
  return <Ventana titulo="¿Qué comemos hoy?" onCerrar={onCerrar} ancho={460} pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cerrar</Boton><Boton tipo="rojo" icono="dado" disabled={!bolsa.length || girando} onClick={girar} style={{ flex: 2 }}>{sale ? "Otra vez" : "Girar"}</Boton></>}>
    <Seg opciones={[{ id: "todo", nombre: "Todo" }, { id: "casa", nombre: "En casa" }, { id: "fuera", nombre: "Fuera" }]} valor={donde} onCambio={(x) => { setDonde(x); setSale(null); }} />
    <Seg opciones={[{ id: 7, nombre: "7 o más" }, { id: 8, nombre: "8 o más" }, { id: 9, nombre: "Solo TOP" }]} valor={minimo} onCambio={(x) => { setMinimo(x); setSale(null); }} />
    <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{bolsa.length ? "Entran " + bolsa.length + " comidas (sin las de «Nunca más»)." : "Con esto no entra ninguna: baja la nota o cambia el filtro."}</span>
    {sale && <button type="button" onClick={() => !girando && onAbrir(sale)} style={{ position: "relative", borderRadius: 16, overflow: "hidden", border: "1px solid var(--border)", padding: 0, color: "#fff", textAlign: "left" }}>
      <Foto foto={sale.fotos[0]} style={{ width: "100%", aspectRatio: "4 / 3", filter: girando ? "blur(2px)" : "none" }} />
      <div style={{ position: "absolute", top: 10, right: 10 }}><BolaNota nota={sale.nota_media} tam={54} /></div>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "30px 12px 10px", background: "linear-gradient(transparent, rgba(0,0,0,.85))" }}>
        <b style={{ fontSize: 18 }}>{sale.plato}</b><div style={{ fontSize: 13, opacity: .9 }}>{sale.sitio ? sale.sitio.nombre : tipoDe(sale.tipo).largo}</div></div>
    </button>}
  </Ventana>;
}

/* ───────────── Registro ───────────── */
const ORDENES = [{ id: "nuevo", nombre: "Lo último" }, { id: "mejor", nombre: "Mejor nota" }, { id: "peor", nombre: "Peor nota" }, { id: "viejo", nombre: "Lo primero" }];
function Registro({ datos, yo, abrir, abrirIdea }) {
  const [f, setF] = useState(() => { try { return JSON.parse(localStorage.getItem("rfo_filtros") || "null") || {}; } catch (e) { return {}; } });
  const poner = (k, v) => setF(x => { const n = { ...x, [k]: v }; try { localStorage.setItem("rfo_filtros", JSON.stringify(n)); } catch (e) {} return n; });
  const tipo = f.tipo || "todo", orden = f.orden || "nuevo";
  const etiquetas = useMemo(() => { const m = {}; datos.comidas.forEach(c => (c.etiquetas || []).forEach(t => { m[t] = (m[t] || 0) + 1; })); return Object.keys(m).sort((a, b) => m[b] - m[a]); }, [datos.comidas]);
  const personas = useMemo(() => [...new Set(datos.comidas.map(c => c.usuario_id))].map(id => datos.usuarios[id]).filter(Boolean), [datos]);
  const texto = (f.q || "").trim().toLowerCase();
  let lista = datos.comidas.filter(c =>
    (tipo === "todo" || c.tipo === tipo) && (!f.grupo || c.grupo_id === f.grupo) && (!f.persona || c.usuario_id === f.persona) && (!f.etiqueta || (c.etiquetas || []).includes(f.etiqueta))
    && (!f.top || esTop(c.nota_media)) && (!f.sinMi || (c.me_toca && !c.mia)) && (!f.mias || c.usuario_id === yo.id)
    && (!texto || (c.plato + " " + (c.sitio ? c.sitio.nombre + " " + (c.sitio.ciudad || "") : "") + " " + (c.etiquetas || []).join(" ")).toLowerCase().includes(texto)));
  const n = (c) => c.nota_media == null ? -1 : c.nota_media;
  lista = [...lista].sort(orden === "mejor" ? (a, b) => n(b) - n(a) : orden === "peor" ? (a, b) => (a.nota_media == null ? 99 : a.nota_media) - (b.nota_media == null ? 99 : b.nota_media)
    : orden === "viejo" ? (a, b) => (a.fecha + a.creado < b.fecha + b.creado ? -1 : 1) : (a, b) => (a.fecha + a.creado < b.fecha + b.creado ? 1 : -1));
  const conNota = lista.filter(c => c.nota_media != null);
  const media = conNota.length ? conNota.reduce((s, c) => s + c.nota_media, 0) / conNota.length : null;
  const algo = f.grupo || f.persona || f.etiqueta || f.top || f.sinMi || f.mias || texto || tipo !== "todo";
  return <>
    <div style={{ display: "flex", gap: 8 }}>
      <div style={{ position: "relative", flex: 1 }}><span style={{ position: "absolute", left: 11, top: 13, color: "var(--text-3)" }}><Ic n="buscar" tam={18} /></span>
        <Entrada value={f.q || ""} placeholder="Buscar plato, sitio o etiqueta" onChange={e => poner("q", e.target.value)} style={{ paddingLeft: 38 }} /></div>
      <select value={orden} onChange={e => poner("orden", e.target.value)} aria-label="Orden" style={{ ...estiloInput, width: "auto", flex: "none", paddingRight: 8 }}>{ORDENES.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}</select>
    </div>
    <Seg opciones={[{ id: "todo", nombre: "Todo" }, ...TIPOS.map(t => ({ id: t.id, nombre: t.corto || t.nombre, icono: t.id }))]} valor={tipo} onCambio={(x) => poner("tipo", x)} />
    <div className="rfo-filtros">
      <Chip on={!!f.top} color="#FACC15" icono="trofeo" onClick={() => poner("top", !f.top)}>TOP</Chip>
      <Chip on={!!f.sinMi} onClick={() => poner("sinMi", !f.sinMi)}>Me falta mi nota</Chip>
      <Chip on={!!f.mias} onClick={() => poner("mias", !f.mias)}>Subidas por mí</Chip>
      {datos.grupos.map(g => <Chip key={g.id} on={f.grupo === g.id} color={g.color || ROJO} icono="grupos" onClick={() => poner("grupo", f.grupo === g.id ? "" : g.id)}>{g.nombre}</Chip>)}
      {personas.length > 1 && personas.map(p => <Chip key={p.id} on={f.persona === p.id} onClick={() => poner("persona", f.persona === p.id ? "" : p.id)}><Avatar u={p} tam={20} />{p.nombre || p.usuario}</Chip>)}
      {etiquetas.map(t => <Chip key={t} on={f.etiqueta === t} onClick={() => poner("etiqueta", f.etiqueta === t ? "" : t)}>#{t}</Chip>)}
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--text-2)" }}>
      <span><b style={{ color: "var(--text)" }}>{lista.length}</b> {lista.length === 1 ? "comida" : "comidas"}</span>
      {media != null && <span>· media <b style={{ color: colorNota(media) }}>{fmtNota(media)}</b></span>}
      <span style={{ marginLeft: "auto", display: "flex", gap: 2, padding: 2, borderRadius: 9, background: "var(--card)", border: "1px solid var(--border)" }}>
        {[["fotos", "registro", "Fotos"], ["mapa", "pin", "Mapa"]].map(([id, ic, t]) => <button key={id} type="button" onClick={() => poner("vista", id)} aria-label={t}
          style={{ display: "flex", alignItems: "center", gap: 5, padding: "5px 9px", borderRadius: 7, fontSize: 12.5, fontWeight: 800, background: (f.vista || "fotos") === id ? "rgba(255,77,61,.14)" : "transparent", color: (f.vista || "fotos") === id ? ROJO : "var(--text-3)" }}><Ic n={ic} tam={14} />{t}</button>)}
      </span>
      {algo && <button type="button" onClick={() => { setF({ orden, vista: f.vista }); try { localStorage.setItem("rfo_filtros", JSON.stringify({ orden, vista: f.vista })); } catch (e) {} }} style={{ color: ROJO, fontWeight: 700, fontSize: 13 }}>Quitar</button>}
    </div>
    {f.vista === "mapa" ? <MapaComidas comidas={lista} ideas={datos.ideas} onAbrir={abrir} onAbrirIdea={abrirIdea} />
      : !lista.length ? <Vacio texto={datos.comidas.length ? "Nada con estos filtros." : "Aún no hay comidas."} icono="filtro" />
      : <div className="rfo-rejilla">{lista.map(c => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", padding: 0, border: esTop(c.nota_media) ? "2px solid #FACC15" : "none" }}>
          <Foto foto={c.fotos[0]} peque style={{ width: "100%", height: "100%" }} alt={c.plato} />
          <span style={{ position: "absolute", top: 5, right: 5 }}><BolaNota nota={c.nota_media} tam={36} oculta={c.a_ciegas} /></span>
          <span style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: "16px 6px 5px", background: "linear-gradient(transparent, rgba(0,0,0,.8))", color: "#fff", fontSize: 11.5, fontWeight: 800, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</span>
        </button>)}</div>}
  </>;
}

/* ───────────── Grupos ───────────── */
const COLORES_GRUPO = ["#FF4D3D", "#FB923C", "#FACC15", "#4ADE80", "#2DD4BF", "#60A5FA", "#A78BFA", "#F472B6"];
function Grupos({ datos, yo, abrir, recargar, setPerfilDe, abrirIdea, nuevaIdea, grupoIr, onGrupoIr, esAdmin, onAbrirAvisos }) {
  const [nuevo, setNuevo] = useState(false), [abierto, setAbierto] = useState(null);
  const pr = porResponderDe(datos, yo.id), porInvitacion = pr.invitaciones.length + pr.quieren.length;   // (9-12) se responden en la campana
  // (9-12) desde un aviso: abrir ese grupo (si ya estás dentro)
  useEffect(() => { if (grupoIr && datos.grupos.some(x => x.id === grupoIr)) { setAbierto(grupoIr); onGrupoIr(); } }, [grupoIr, datos.grupos]);
  const g = abierto && datos.grupos.find(x => x.id === abierto);
  return <>
    {porInvitacion > 0 && <button type="button" onClick={onAbrirAvisos} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", color: "var(--text)", textAlign: "left" }}>
      <Ic n="invitar" tam={20} color={ROJO} /><span style={{ flex: 1, fontSize: 13.5 }}>{porInvitacion === 1 ? "Tienes 1 invitación o solicitud por responder" : "Tienes " + porInvitacion + " invitaciones o solicitudes por responder"}</span><Ic n="der" /></button>}
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}><b style={{ fontSize: 20, flex: 1 }}>Tus grupos</b><Boton tipo="rojo" peque icono="mas" onClick={() => setNuevo(true)}>Nuevo grupo</Boton></div>
    <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>En un grupo, lo que sube uno lo puntúan todos y sale la media. Nadie entra sin permiso: se invita o se pide entrar, y la otra parte acepta.</span>
    {!datos.grupos.length && <Vacio icono="grupos" texto="Aún no estás en ningún grupo."><Boton tipo="rojo" icono="mas" onClick={() => setNuevo(true)}>Crear el primero</Boton></Vacio>}
    {datos.grupos.map(gr => { const cs = datos.comidas.filter(c => c.grupo_id === gr.id && c.visibilidad === "grupo"), con = cs.filter(c => c.nota_media != null), m = con.length ? con.reduce((s, c) => s + c.nota_media, 0) / con.length : null, falta = cs.filter(c => c.me_toca && !c.mia).length;
      const piden = (datos.solicitudes || []).filter(s => s.grupo_id === gr.id && s.tipo === "solicitud").length;
      return <button key={gr.id} type="button" onClick={() => setAbierto(gr.id)} style={{ display: "flex", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, background: "var(--card)", border: "1px solid var(--border)", borderLeft: "5px solid " + (gr.color || ROJO), textAlign: "left", color: "var(--text)" }}>
        <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
          <b style={{ fontSize: 16.5, display: "flex", alignItems: "center", gap: 6 }}>{gr.nombre}<Ic n={gr.publico ? "mundo" : "candado"} tam={13} color="var(--text-3)" /></b>
          <div style={{ display: "flex", alignItems: "center" }}>{gr.miembros.slice(0, 6).map((id, i) => <Avatar key={id} u={datos.usuarios[id]} tam={28} style={{ marginLeft: i ? -8 : 0, border: "2px solid var(--card)" }} />)}
            <span style={{ fontSize: 12.5, color: "var(--text-3)", marginLeft: 8 }}>{cs.length} {cs.length === 1 ? "comida" : "comidas"}{falta ? " · te faltan " + falta : ""}</span></div>
          {piden > 0 && <span style={{ fontSize: 12.5, fontWeight: 800, color: ROJO }}>{piden === 1 ? "1 persona quiere entrar" : piden + " personas quieren entrar"}</span>}
        </div>
        {m != null && <BolaNota nota={m} tam={50} sombra={false} />}
        <Ic n="der" color="var(--text-3)" />
      </button>; })}
    <DescubrirGrupos onCambio={recargar} />
    {nuevo && <EditarGrupo onCerrar={() => setNuevo(false)} onHecho={() => { setNuevo(false); recargar(); }} yo={yo} />}
    {g && <FichaGrupo g={g} datos={datos} yo={yo} esAdmin={esAdmin} abrir={(c) => { setAbierto(null); abrir(c); }} onCerrar={() => setAbierto(null)} recargar={recargar} onPerfil={(id) => { setAbierto(null); setPerfilDe(id); }}
      abrirIdea={(i) => { setAbierto(null); abrirIdea(i); }} nuevaIdea={() => { setAbierto(null); nuevaIdea(g.id); }} />}
  </>;
}
function BuscarGente({ excluir, onElegir, boton = "Invitar" }) {
  const [q, setQ] = useState(""), [gente, setGente] = useState([]);
  useEffect(() => { const t = setTimeout(() => api("gente", { q }).then(r => setGente(r.gente)).catch(() => {}), q ? 350 : 0); return () => clearTimeout(t); }, [q]);
  const lista = gente.filter(p => !excluir.includes(p.id));
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <Entrada value={q} placeholder="Buscar por nombre o @usuario" autoCapitalize="none" onChange={e => setQ(e.target.value)} />
    {lista.slice(0, 8).map(p => <button key={p.id} type="button" onClick={() => onElegir(p)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 10px", minHeight: 48, borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
      <Avatar u={p} tam={32} /><Nombre u={p} tam={14} conUsuario /><span style={{ marginLeft: "auto", color: ROJO, fontWeight: 800, fontSize: 13 }}>{boton}</span></button>)}
    {!lista.length && <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>{q ? "Nadie con ese nombre." : "No hay más gente aprobada todavía."}</span>}
  </div>;
}
function EditarGrupo({ g, onCerrar, onHecho, yo, esAdmin }) {
  const [nombre, setNombre] = useState(g ? g.nombre : ""), [color, setColor] = useState((g && g.color) || COLORES_GRUPO[0]), [miembros, setMiembros] = useState([]);
  const [publico, setPublico] = useState(!!(g && g.publico)), [solicitudes, setSolicitudes] = useState(g ? g.solicitudes !== false : true);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const puedeAcceso = !g || g.creado_por === yo.id || esAdmin;   // (9-12) quién puede entrar: lo decide quien lo creó
  const guardar = async () => {
    setOcupado(true); setError("");
    const acceso = puedeAcceso ? { publico, solicitudes } : {};
    try { if (g) await api("grupo_editar", { id: g.id, nombre, color, ...acceso }); else await api("grupo_crear", { nombre, color, miembros: miembros.map(m => m.id), ...acceso }); onHecho(); }
    catch (e) { setError(e.message); setOcupado(false); }
  };
  return <Ventana titulo={g ? "Cambiar el grupo" : "Nuevo grupo"} onCerrar={onCerrar} ancho={480}
    pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={ocupado || !nombre.trim()} onClick={guardar} style={{ flex: 2 }}>{ocupado ? "Guardando…" : g ? "Guardar" : "Crear grupo"}</Boton></>}>
    <Campo etiqueta="Nombre"><Entrada value={nombre} maxLength={40} placeholder="Manu y Claudia" onChange={e => setNombre(e.target.value)} /></Campo>
    <Campo etiqueta="Color"><div style={{ display: "flex", gap: 6, justifyContent: "space-between" }}>{COLORES_GRUPO.map(c => <button key={c} type="button" aria-label={c} onClick={() => setColor(c)} style={{ width: 34, height: 34, flex: "none", borderRadius: "50%", background: c, border: color === c ? "3px solid #fff" : "2px solid transparent" }} />)}</div></Campo>
    {puedeAcceso && <Campo etiqueta="¿Quién puede entrar?">
      <Seg opciones={[{ id: "privado", nombre: "Privado", icono: "candado" }, { id: "publico", nombre: "Público", icono: "mundo" }]} valor={publico ? "publico" : "privado"} onCambio={(x) => setPublico(x === "publico")} />
      {!publico && <Seg opciones={[{ id: "si", nombre: "Admite solicitudes" }, { id: "no", nombre: "Sin solicitudes" }]} valor={solicitudes ? "si" : "no"} onCambio={(x) => setSolicitudes(x === "si")} />}
      <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>{publico ? "Sale en «Descubrir grupos» y cualquiera puede entrar sin esperar."
        : solicitudes ? "Sale en «Descubrir grupos» y la gente puede pedir entrar; alguien de dentro la acepta." : "No sale en ninguna parte: solo entra quien invitéis."}</span>
    </Campo>}
    {!g && <Campo etiqueta="¿A quién invitas?">
      {miembros.map(m => <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 10 }}><Avatar u={m} tam={30} /><Nombre u={m} tam={14} /><button type="button" onClick={() => setMiembros(x => x.filter(y => y.id !== m.id))} style={{ marginLeft: "auto", color: "var(--text-3)", padding: 6 }}><Ic n="x" tam={16} /></button></div>)}
      <BuscarGente excluir={[yo.id, ...miembros.map(m => m.id)]} onElegir={(p) => setMiembros(x => [...x, p])} />
      <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.45 }}>Les llega una invitación y entran cuando la aceptan.</span>
    </Campo>}
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </Ventana>;
}
function FichaGrupo({ g, datos, yo, abrir, onCerrar, recargar, onPerfil, abrirIdea, nuevaIdea, esAdmin }) {
  const [editar, setEditar] = useState(false), [meter, setMeter] = useState(false), [error, setError] = useState(""), [salir, setSalir] = useState(false), [aviso, setAviso] = useState("");
  const sols = (datos.solicitudes || []).filter(s => s.grupo_id === g.id), piden = sols.filter(s => s.tipo === "solicitud"), invitados = sols.filter(s => s.tipo === "invitacion");
  const responder = async (s, si) => { setError(""); try { await api("solicitud_responder", { sid: s.id, si }); recargar(); } catch (e) { setError(e.message); } };
  const cs = datos.comidas.filter(c => c.grupo_id === g.id && c.visibilidad === "grupo");
  const con = cs.filter(c => c.nota_media != null), m = con.length ? con.reduce((s, c) => s + c.nota_media, 0) / con.length : null;
  const top = [...con].sort((a, b) => b.nota_media - a.nota_media).slice(0, 3);
  const falta = cs.filter(c => c.me_toca && !c.mia);
  const accion = async (a, d) => { setError(""); try { await api(a, { id: g.id, ...d }); recargar(); } catch (e) { setError(e.message); } };
  return <Ventana titulo={g.nombre} onCerrar={onCerrar} ancho={600}>
    <div style={{ display: "flex", alignItems: "center", gap: 16, justifyContent: "center" }}>
      <NotaGrande nota={m} tam={110} sub={con.length ? "Media de " + con.length + (con.length === 1 ? " comida" : " comidas") : "Aún sin notas"} />
    </div>
    {falta.length > 0 && <Boton tipo="rojo" onClick={() => abrir(falta[0])}>{falta.length === 1 ? "Te falta 1 nota" : "Te faltan " + falta.length + " notas"}</Boton>}
    {top.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}><b style={{ fontSize: 14 }}>Vuestro top</b>
      {top.map((c, i) => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ display: "flex", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
        <b style={{ width: 18, color: i === 0 ? "#FACC15" : "var(--text-3)" }}>{i + 1}</b><Foto foto={c.fotos[0]} peque style={{ width: 44, height: 44, borderRadius: 8, flex: "none" }} />
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</div><div style={{ fontSize: 12, color: "var(--text-3)" }}>{c.sitio ? c.sitio.nombre : tipoDe(c.tipo).largo}</div></div>
        <BolaNota nota={c.nota_media} tam={38} sombra={false} /></button>)}</div>}
    <Compatibilidad g={g} cs={cs} usuarios={datos.usuarios} abrir={abrir} />
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center" }}><b style={{ fontSize: 14, flex: 1 }}>Gente ({g.miembros.length})</b><Boton peque icono="invitar" onClick={() => setMeter(!meter)}>Invitar</Boton></div>
      <span style={{ fontSize: 12.5, color: "var(--text-3)", display: "flex", alignItems: "center", gap: 5 }}><Ic n={g.publico ? "mundo" : "candado"} tam={13} />{g.publico ? "Público: cualquiera puede entrar." : g.solicitudes !== false ? "Privado: se puede pedir entrar." : "Privado: solo por invitación."}</span>
      {meter && <BuscarGente excluir={[...g.miembros, ...invitados.map(s => s.usuario_id)]} onElegir={(p) => { setMeter(false); setAviso("Invitación enviada a " + (p.nombre || "@" + p.usuario) + ". Entrará cuando la acepte."); accion("grupo_invitar", { usuario_id: p.id }); }} />}
      {aviso && <span style={{ fontSize: 12.5, color: "#4ADE80" }}>{aviso}</span>}
      {piden.map(s => <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, background: "rgba(255,77,61,.08)", border: "1px solid rgba(255,77,61,.35)" }}>
        <Avatar u={datos.usuarios[s.usuario_id]} tam={34} onClick={() => onPerfil(s.usuario_id)} /><div style={{ minWidth: 0, flex: 1 }}><Nombre u={datos.usuarios[s.usuario_id]} tam={14} /><div style={{ fontSize: 12, color: "var(--text-3)" }}>Quiere entrar</div></div>
        <Boton peque tipo="rojo" onClick={() => responder(s, true)}>Aceptar</Boton><Boton peque tipo="nada" onClick={() => responder(s, false)}>No</Boton></div>)}
      {g.miembros.map(id => { const u = datos.usuarios[id]; return <div key={id} style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Avatar u={u} tam={34} onClick={() => onPerfil(id)} /><div style={{ minWidth: 0, flex: 1 }}><Nombre u={u} tam={14} conUsuario /></div>
        {id === g.creado_por && <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>Lo creó</span>}
        {g.creado_por === yo.id && id !== yo.id && <Boton peque tipo="nada" onClick={() => accion("grupo_sacar", { usuario_id: id })}>Sacar</Boton>}
      </div>; })}
      {invitados.map(s => <div key={s.id} style={{ display: "flex", alignItems: "center", gap: 10, opacity: .75 }}>
        <Avatar u={datos.usuarios[s.usuario_id]} tam={34} onClick={() => onPerfil(s.usuario_id)} /><div style={{ minWidth: 0, flex: 1 }}><Nombre u={datos.usuarios[s.usuario_id]} tam={14} /><div style={{ fontSize: 12, color: "var(--text-3)" }}>Invitación enviada</div></div>
        <Boton peque tipo="nada" onClick={() => responder(s, false)}>Cancelar</Boton></div>)}
    </div>
    <Ideas ideas={(datos.ideas || []).filter(i => i.grupo_id === g.id)} usuarios={datos.usuarios} titulo="Ideas del grupo" onNueva={nuevaIdea} onAbrir={abrirIdea}
      vacio="Apuntad aquí lo que queréis cocinar o probar: una captura, un reel de Instagram, un sitio… y cuando lo hagáis, le dais a «Cocinar idea»." />
    {cs.length > 0 && <div className="rfo-rejilla">{cs.map(c => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", padding: 0 }}>
      <Foto foto={c.fotos[0]} peque style={{ width: "100%", height: "100%" }} /><span style={{ position: "absolute", top: 4, right: 4 }}><BolaNota nota={c.nota_media} tam={32} oculta={c.a_ciegas} /></span></button>)}</div>}
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
      <Boton peque icono="lapiz" onClick={() => setEditar(true)}>{g.creado_por === yo.id || esAdmin ? "Nombre, color y acceso" : "Nombre y color"}</Boton>
      {salir ? <><Boton peque tipo="peligro" onClick={() => { accion("grupo_sacar", { usuario_id: yo.id }); onCerrar(); }}>Sí, salir</Boton><Boton peque onClick={() => setSalir(false)}>No</Boton></>
        : <Boton peque tipo="peligro" icono="salir" onClick={() => setSalir(true)}>Salir del grupo</Boton>}
    </div>
    {editar && <EditarGrupo g={g} yo={yo} esAdmin={esAdmin} onCerrar={() => setEditar(false)} onHecho={() => { setEditar(false); recargar(); }} />}
  </Ventana>;
}

/** (8-12, fase 4) ¿Cuánto coincidís? Con las comidas del grupo que han puntuado los dos: el acuerdo (100 % = misma nota;
 *  cada punto de diferencia de media resta un 10 %), quién pone más nota y la comida que más os separó. */
function Compatibilidad({ g, cs, usuarios, abrir }) {
  const pares = [];
  const ms = g.miembros;
  for (let a = 0; a < ms.length; a++) for (let b = a + 1; b < ms.length; b++) {
    const comunes = cs.map(c => { const na = c.notas.find(n => n.usuario_id === ms[a]), nb = c.notas.find(n => n.usuario_id === ms[b]); return na && nb ? { c, a: Number(na.nota), b: Number(nb.nota) } : null; }).filter(Boolean);
    if (!comunes.length) continue;
    const dif = comunes.reduce((s, x) => s + Math.abs(x.a - x.b), 0) / comunes.length;
    const ma = comunes.reduce((s, x) => s + x.a, 0) / comunes.length, mb = comunes.reduce((s, x) => s + x.b, 0) / comunes.length;
    const peor = [...comunes].sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b))[0];
    pares.push({ ua: usuarios[ms[a]], ub: usuarios[ms[b]], n: comunes.length, acuerdo: Math.max(0, Math.round(100 - dif * 10)), ma, mb, peor });
  }
  if (!pares.length) return null;
  const nombre = (u) => (u && (u.nombre || u.usuario)) || "alguien";
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    <b style={{ fontSize: 14 }}>¿Cuánto coincidís?</b>
    {pares.slice(0, 6).map((p, k) => { const col = p.acuerdo >= 85 ? "#4ADE80" : p.acuerdo >= 70 ? "#FB923C" : "#F87171";
      const masAlta = Math.abs(p.ma - p.mb) < 0.25 ? null : p.ma > p.mb ? p.ua : p.ub;
      return <div key={k} style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ display: "flex" }}><Avatar u={p.ua} tam={30} /><Avatar u={p.ub} tam={30} style={{ marginLeft: -8, border: "2px solid var(--card)" }} /></span>
          <div style={{ flex: 1, minWidth: 0, fontSize: 13.5 }}><b>{nombre(p.ua)} y {nombre(p.ub)}</b><div style={{ fontSize: 12, color: "var(--text-3)" }}>En {p.n} {p.n === 1 ? "comida" : "comidas"}</div></div>
          <b style={{ fontSize: 22, fontWeight: 900, color: col, fontVariantNumeric: "tabular-nums" }}>{p.acuerdo} %</b>
        </div>
        <div style={{ height: 6, borderRadius: 3, background: "var(--border)", overflow: "hidden" }}><div style={{ width: p.acuerdo + "%", height: "100%", background: col }} /></div>
        <span style={{ fontSize: 12.5, color: "var(--text-2)", lineHeight: 1.45 }}>
          {masAlta ? <>{nombre(masAlta)} pone más nota ({fmtNota(Math.max(p.ma, p.mb))} contra {fmtNota(Math.min(p.ma, p.mb))}).</> : <>Ponéis casi la misma nota de media ({fmtNota(p.ma)}).</>}
        </span>
        {Math.abs(p.peor.a - p.peor.b) >= 1.5 && <button type="button" onClick={() => abrir(p.peor.c)} style={{ display: "flex", alignItems: "center", gap: 8, padding: 6, borderRadius: 10, background: "rgba(255,255,255,.03)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
          <Foto foto={p.peor.c.fotos[0]} peque style={{ width: 36, height: 36, borderRadius: 7, flex: "none" }} />
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 11.5, color: "var(--text-3)" }}>La que más os separó</div><div style={{ fontWeight: 800, fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.peor.c.plato}</div></div>
          <span style={{ fontSize: 13, fontWeight: 900, whiteSpace: "nowrap" }}><span style={{ color: colorNota(p.peor.a) }}>{fmtNota(p.peor.a)}</span> <span style={{ color: "var(--text-3)" }}>vs</span> <span style={{ color: colorNota(p.peor.b) }}>{fmtNota(p.peor.b)}</span></span>
        </button>}
      </div>; })}
  </div>;
}

/* ───────────── Perfil ───────────── */
function Perfil({ datos, yo, id, propio, abrir, onYo, onSalir, esAdmin, abrirIdea, nuevaIdea }) {
  const [otro, setOtro] = useState(null), [editar, setEditar] = useState(false), [inicio, setInicio] = useState(false), [borrar, setBorrar] = useState(false);
  // (9-12) él: «puedo activar las notificaciones para cuando Claudia suba fotos»
  const [avisarme, setAvisarme] = useState(false), [ocupadoAv, setOcupadoAv] = useState(false);
  useEffect(() => { if (otro && !otro.error) setAvisarme(!!otro.avisos_activos); }, [otro]);
  const cambiarAvisos = async () => { setOcupadoAv(true); try { const r = await api("avisos_seguir", { id, si: !avisarme }); setAvisarme(!!r.activos); } catch (e) {} setOcupadoAv(false); };
  useEffect(() => { if (!propio) api("perfil_de", { id }).then(setOtro).catch(() => setOtro({ error: true })); }, [id, propio]);
  const u = propio ? yo : (otro && otro.perfil) || datos.usuarios[id];
  const subidas = propio ? datos.comidas.filter(c => c.usuario_id === id) : ((otro && otro.comidas) || []);
  const misNotas = propio ? datos.comidas.filter(c => c.mia).map(c => c.mia.nota) : [];
  const mediaQuePone = misNotas.length ? misNotas.reduce((s, n) => s + n, 0) / misNotas.length : null;
  const conNota = subidas.filter(c => c.nota_media != null);
  const top = [...conNota].sort((a, b) => b.nota_media - a.nota_media).slice(0, 5);
  const casa = subidas.filter(c => c.tipo === "casa").length;
  // (9-12) lo que ha cocinado (lo subiera quien lo subiera)
  const hechas = propio ? datos.comidas.filter(c => c.hecho_por_id === id && c.hecho_por_ok) : ((otro && otro.hechas) || []);
  if (!u) return <Vacio texto={otro && otro.error ? "No se pudo abrir este perfil." : "Cargando…"} icono="perfil" />;
  return <>
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, textAlign: "center" }}>
      <Avatar u={u} tam={112} />
      <Nombre u={u} tam={21} />
      {u.usuario && <span style={{ fontSize: 14, color: "var(--text-3)", marginTop: -4 }}>@{u.usuario}</span>}
      {u.bio && <span style={{ fontSize: 14, color: "var(--text-2)", maxWidth: 360, lineHeight: 1.45 }}>{u.bio}</span>}
      {propio && <div style={{ display: "flex", gap: 8, marginTop: 4 }}><Boton peque icono="lapiz" onClick={() => setEditar(true)}>Editar perfil</Boton>
        <Boton peque icono="compartir" onClick={() => { const t = { title: "RandomFood", text: "Entra en RandomFood con tu Google y te acepto:", url: ENLACE }; if (navigator.share) navigator.share(t).catch(() => {}); else navigator.clipboard && navigator.clipboard.writeText(ENLACE); }}>Invitar</Boton></div>}
      {!propio && id !== yo.id && otro && !otro.error && <Boton peque tipo={avisarme ? "normal" : "rojo"} disabled={ocupadoAv} onClick={cambiarAvisos} style={{ marginTop: 4 }}>
        <Ic n="campana" tam={15} relleno={avisarme} />{avisarme ? "Te aviso cuando suba" : "Avisarme cuando suba"}</Boton>}
    </div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
      {[["Subidas", subidas.length], ["En casa", casa], [propio ? "Nota que pones" : "Media", propio ? fmtNota(mediaQuePone) : fmtNota(conNota.length ? conNota.reduce((s, c) => s + c.nota_media, 0) / conNota.length : null)]].map(([k, v]) =>
        <div key={k} style={{ padding: "12px 8px", borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)", textAlign: "center" }}>
          <div style={{ fontSize: 21, fontWeight: 900, fontVariantNumeric: "tabular-nums" }}>{v}</div><div style={{ fontSize: 11.5, color: "var(--text-3)", fontWeight: 700, textTransform: "uppercase" }}>{k}</div></div>)}
    </div>
    {propio && <Ideas ideas={(datos.ideas || []).filter(i => !i.grupo_id && i.usuario_id === yo.id)} usuarios={datos.usuarios} titulo="Tus ideas" onNueva={() => nuevaIdea(null)} onAbrir={abrirIdea}
      vacio="Guarda aquí lo que te apetece cocinar o probar algún día: una captura, el enlace de un reel… Solo las ves tú." />}
    {top.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <b style={{ fontSize: 15 }}>{propio ? "Tu top" : "Su top"}</b>
      {top.map((c, i) => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ display: "flex", alignItems: "center", gap: 10, padding: 8, borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left", color: "var(--text)" }}>
        <b style={{ width: 18, color: i === 0 ? "#FACC15" : "var(--text-3)" }}>{i + 1}</b><Foto foto={c.fotos[0]} peque style={{ width: 46, height: 46, borderRadius: 8, flex: "none" }} />
        <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.plato}</div><div style={{ fontSize: 12, color: "var(--text-3)" }}>{c.sitio ? c.sitio.nombre : tipoDe(c.tipo).largo} · {fechaCorta(c.fecha)}</div></div>
        <BolaNota nota={c.nota_media} tam={40} sombra={false} /></button>)}
    </div>}
    {hechas.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <b style={{ fontSize: 15, display: "flex", alignItems: "center", gap: 7 }}><Ic n="olla" tam={18} color="#FACC15" />{propio ? "Lo que has cocinado" : "Lo que ha cocinado"} ({hechas.length})</b>
      <div className="rfo-rejilla">{hechas.map(c => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", padding: 0, border: "2px solid rgba(250,204,21,.45)" }}>
        <Foto foto={c.fotos[0]} peque style={{ width: "100%", height: "100%" }} /><span style={{ position: "absolute", top: 4, right: 4 }}><BolaNota nota={c.nota_media} tam={32} oculta={c.a_ciegas} /></span></button>)}</div>
    </div>}
    {subidas.length > 0 && hechas.length > 0 && <b style={{ fontSize: 15 }}>{propio ? "Lo que has subido" : "Lo que ha subido"}</b>}
    {subidas.length > 0 && <div className="rfo-rejilla">{subidas.map(c => <button key={c.id} type="button" onClick={() => abrir(c)} style={{ position: "relative", aspectRatio: "1", borderRadius: 10, overflow: "hidden", padding: 0 }}>
      <Foto foto={c.fotos[0]} peque style={{ width: "100%", height: "100%" }} /><span style={{ position: "absolute", top: 4, right: 4 }}><BolaNota nota={c.nota_media} tam={32} oculta={c.a_ciegas} /></span></button>)}</div>}
    {propio && <MisReportes />}
    {propio && <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 6 }}>
      <Boton icono="compartir" onClick={() => setInicio(true)}>Ponla en tu pantalla de inicio</Boton>
      <Boton icono="salir" onClick={onSalir}>Cerrar sesión</Boton>
      {!yo.dueno && yo.id !== "dueno" && (borrar
        ? <BorrarCuenta onCerrar={() => setBorrar(false)} onHecho={onSalir} />
        : <button type="button" onClick={() => setBorrar(true)} style={{ fontSize: 13, color: "var(--text-3)", textDecoration: "underline", alignSelf: "center", padding: 8 }}>Borrar mi cuenta</button>)}
    </div>}
    {editar && <EditarPerfil u={yo} onCerrar={() => setEditar(false)} onHecho={(nu) => { setEditar(false); onYo(nu); }} />}
    {inicio && <PantallaInicio onCerrar={() => setInicio(false)} />}
  </>;
}
function EditarPerfil({ u, onCerrar, onHecho }) {
  const [nombre, setNombre] = useState(u.nombre || ""), [usuario, setUsuario] = useState(u.usuario || ""), [bio, setBio] = useState(u.bio || ""), [avatar, setAvatar] = useState(u.avatar || null);
  const [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const guardar = async () => { setOcupado(true); setError(""); try { const r = await api("perfil_guardar", { nombre: nombre.trim(), usuario, bio, avatar }); onHecho(r.usuario); } catch (e) { setError(e.message); setOcupado(false); } };
  return <Ventana titulo="Editar perfil" onCerrar={onCerrar} ancho={540} pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="rojo" disabled={ocupado || !nombre.trim() || !/^[a-z0-9_.]{3,20}$/.test(usuario)} onClick={guardar} style={{ flex: 2 }}>{ocupado ? "Guardando…" : "Guardar"}</Boton></>}>
    <EditorAvatar valor={avatar} onCambio={setAvatar} semilla={u.id} />
    <Campo etiqueta="Nombre"><Entrada value={nombre} maxLength={40} onChange={e => setNombre(e.target.value)} /></Campo>
    <Campo etiqueta="Nombre de usuario"><Entrada value={usuario} maxLength={20} autoCapitalize="none" autoCorrect="off" onChange={e => setUsuario(e.target.value.toLowerCase().replace(/[^a-z0-9_.]/g, ""))} /></Campo>
    <Campo etiqueta="Sobre ti (opcional)"><Entrada value={bio} maxLength={160} placeholder="Fan de la pizza con piña…" onChange={e => setBio(e.target.value)} /></Campo>
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
  </Ventana>;
}
function BorrarCuenta({ onCerrar, onHecho }) {
  const [t, setT] = useState(""), [error, setError] = useState("");
  const borrar = async () => { try { const r = await api("borrar_cuenta", { confirmar: "BORRAR" }); await borrarFotos(r.fotos); onHecho(); } catch (e) { setError(e.message); } };
  return <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 12, border: "1px solid rgba(248,113,113,.4)" }}>
    <span style={{ fontSize: 13.5, color: "var(--text-2)", lineHeight: 1.5 }}>Se borra tu perfil, tus comidas, tus fotos y tus notas. No se puede deshacer. Escribe BORRAR:</span>
    <Entrada value={t} onChange={e => setT(e.target.value)} autoCapitalize="characters" />
    <div style={{ display: "flex", gap: 8 }}><Boton peque onClick={onCerrar}>Cancelar</Boton><Boton peque tipo="peligro" disabled={t !== "BORRAR"} onClick={borrar}>Borrar mi cuenta</Boton></div>
    {error && <span style={{ fontSize: 13, color: "#F87171" }}>{error}</span>}
  </div>;
}
function PantallaInicio({ onCerrar }) {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const pasos = ios ? ["Ábrela en Safari (food.html).", "Toca Compartir (en los iPhone nuevos está dentro de los tres puntos).", "«Añadir a pantalla de inicio» → «Añadir»."]
    : ["Ábrela en Chrome.", "Toca los tres puntos de arriba a la derecha.", "«Añadir a pantalla de inicio» o «Instalar aplicación»."];
  return <Ventana titulo="En tu pantalla de inicio" onCerrar={onCerrar} ancho={440}>
    {pasos.map((p, i) => <div key={i} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}><b style={{ width: 28, height: 28, borderRadius: "50%", background: ROJO, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>{i + 1}</b><span style={{ fontSize: 14.5, lineHeight: 1.5, paddingTop: 3 }}>{p}</span></div>)}
    {ios && <span style={{ fontSize: 12.5, color: "var(--text-3)", lineHeight: 1.5 }}>La app del icono guarda la sesión aparte de Safari: la primera vez hay que volver a entrar con Google.</span>}
  </Ventana>;
}

/* ───────────── Admin ───────────── */
function Admin({ dueno, yoId, onCambio }) {
  const [r, setR] = useState(null), [gente, setGente] = useState([]), [filtro, setFiltro] = useState("pendiente"), [error, setError] = useState("");
  const cargar = () => Promise.all([api("admin_resumen"), api("admin_lista")]).then(([a, b]) => { setR(a.resumen); setGente(b.usuarios); }).catch(e => setError(e.message));
  useEffect(() => { cargar(); }, []);
  const hacer = async (accion, d) => { setError(""); try { await api(accion, d); await cargar(); onCambio && onCambio(); } catch (e) { setError(e.message); } };
  const lista = gente.filter(u => filtro === "todas" || u.estado === filtro);
  const [parte, setParte] = useState("personas");
  return <>
    <b style={{ fontSize: 20 }}>Administración</b>
    <Seg opciones={[{ id: "personas", nombre: "Personas" + (r && r.pendientes ? " (" + r.pendientes + ")" : "") }, { id: "reportes", nombre: "Reportes" + (r && r.reportes ? " (" + r.reportes + ")" : "") }]} valor={parte} onCambio={setParte} />
    {parte === "reportes" ? <AdminReportes onCambio={() => { cargar(); onCambio && onCambio(); }} /> : <>
    {r && <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 8 }}>
      {[["Personas", r.aprobadas], ["Esperando", r.pendientes], ["Comidas", r.comidas], ["Esta semana", r.semana], ["Notas", r.notas], ["Grupos", r.grupos]].map(([k, v]) =>
        <div key={k} style={{ padding: "10px 6px", borderRadius: 12, background: "var(--card)", border: "1px solid var(--border)", textAlign: "center" }}>
          <div style={{ fontSize: 20, fontWeight: 900, color: k === "Esperando" && v ? ROJO : "var(--text)" }}>{v}</div><div style={{ fontSize: 11, color: "var(--text-3)", fontWeight: 700, textTransform: "uppercase" }}>{k}</div></div>)}
    </div>}
    <Seg envolver opciones={[{ id: "pendiente", nombre: "Esperando" }, { id: "aprobado", nombre: "Dentro" }, { id: "rechazado", nombre: "Fuera" }, { id: "todas", nombre: "Todas" }]} valor={filtro} onCambio={setFiltro} />
    {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
    {!lista.length && <Vacio icono="perfil" texto={filtro === "pendiente" ? "Nadie esperando." : "Nadie aquí."} />}
    {lista.map(u => <div key={u.id} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 12, borderRadius: 14, background: "var(--card)", border: "1px solid var(--border)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <Avatar u={u} tam={40} />
        <div style={{ minWidth: 0, flex: 1, display: "flex", flexDirection: "column" }}>
          <Nombre u={u} tam={14.5} conUsuario />
          <span style={{ fontSize: 12, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{u.email || u.nombre_google || u.id}{u.comidas ? " · " + u.comidas + (u.comidas === 1 ? " comida" : " comidas") : ""}</span>
        </div>
        {u.id === "dueno" ? <span style={{ fontSize: 11.5, fontWeight: 800, color: "#FACC15" }}>Dueño</span> : u.admin && <span style={{ fontSize: 11.5, fontWeight: 800, color: ROJO }}>Admin</span>}
      </div>
      {u.id !== "dueno" && <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {u.id !== yoId && u.estado !== "aprobado" && <Boton peque tipo="rojo" onClick={() => hacer("admin_estado", { id: u.id, estado: "aprobado" })}>Aprobar</Boton>}
        {u.id !== yoId && u.estado !== "rechazado" && <Boton peque tipo="peligro" onClick={() => hacer("admin_estado", { id: u.id, estado: "rechazado" })}>{u.estado === "aprobado" ? "Quitar" : "Rechazar"}</Boton>}
        {/* (8-12, 4.65.3) él: «en el panel de administrador da la opción de verificar… la insignia, como en RandomFit»: cualquier administrador
            (a otro administrador, solo Manu); hacer administrador, solo Manu */}
        {(dueno || !u.admin || u.id === yoId) && <Boton peque onClick={() => hacer("admin_verificar", { id: u.id, si: !u.verificado })}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>{!u.verificado && <Verificado tam={15} />}{u.verificado ? "Quitar verificado" : "Verificar"}</span></Boton>}
        {dueno && u.estado === "aprobado" && <Boton peque onClick={() => hacer("admin_hacer", { id: u.id, si: !u.admin })}>{u.admin ? "Quitar admin" : "Hacer admin"}</Boton>}
      </div>}
    </div>)}
    </>}
  </>;
}
