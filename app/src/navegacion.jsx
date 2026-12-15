import { Icons } from "./base.jsx";
import React from "react";
import { PERFILES, cambiarPerfil, fotoPerfil, irAPerfil, perfilActual, esSegundaVentana, perfilPrincipal } from "./perfiles";

/* v3.11 (26/10), él: "reforma la distribución de TODO el RandomStudio, porque las pestañas arriba se
   me hacen feas visualmente". Barra lateral con los apartados agrupados por lo que se hace en cada
   uno; se pliega a solo iconos (se recuerda). En móvil sigue el menú lateral de siempre.
   v3.43 (2-11-2026): la barra es «dónde estás y cómo está este equipo»: arriba la cuenta, en medio los
   apartados, abajo el estado del equipo (nube, Claude, tema, versión). La cabecera queda para la vista. */
export const GRUPOS = [
  ["plan", "Planificación"],
  ["canal", "Canal"],
  ["produccion", "Producción"],
  ["directos", "Directos"],
  ["asistente", "Asistente"],
];

/* (15-12, 4.128.0) él: «los apartados los dividiera dentro de apartados desplegables… porque es que, coño, yo veo eso a
   la izquierda y me saturo… Inicio es el único que no va a estar dentro de un apartado». Cada grupo se abre y se cierra
   (se recuerda por perfil); el del apartado en el que estás se abre solo. Inicio (grupo «suelto») va fuera, arriba.
   La misma lista en la barra del PC y en el menú del móvil. Con la barra plegada (solo iconos) no hay desplegables. */
const K_ABIERTOS = "rds_grupos_abiertos";
const leerAbiertos = () => { try { const a = JSON.parse(localStorage.getItem(K_ABIERTOS) || "null"); return Array.isArray(a) ? a : null; } catch (e) { return null; } };
export function ListaAgrupada({ tabs, view, boton, grande }) {
  const grupoDe = (id) => (tabs.find(t => t.id === id) || {}).grupo;
  const [abiertos, setAbiertos] = React.useState(() => new Set(leerAbiertos() || [grupoDe(view)].filter(g => g && g !== "suelto")));
  const guardar = (s) => { setAbiertos(s); try { localStorage.setItem(K_ABIERTOS, JSON.stringify([...s])); } catch (e) {} };
  // al entrar en un apartado (Ctrl+número, buscador, un enlace del Inicio…), su grupo se abre
  React.useEffect(() => { const g = grupoDe(view); if (g && g !== "suelto" && !abiertos.has(g)) guardar(new Set([...abiertos, g])); }, [view]);
  const sueltos = tabs.filter(t => t.grupo === "suelto");
  return (
    <div style={{display:"flex",flexDirection:"column",gap:grande?4:1}}>
      {sueltos.map(boton)}
      {GRUPOS.map(([g, nombre]) => {
        const ts = tabs.filter(t => t.grupo === g);
        if (!ts.length) return null;
        const abierto = abiertos.has(g), dentro = ts.some(t => t.id === view);
        const avisos = ts.reduce((a, t) => a + (t.badge > 0 ? t.badge : 0), 0);
        return (
          <div key={g} style={{display:"flex",flexDirection:"column",gap:grande?4:1}}>
            <button onClick={() => { const s = new Set(abiertos); abierto ? s.delete(g) : s.add(g); guardar(s); }} aria-expanded={abierto}
              className={"side-grupo-btn" + (grande ? " grande" : "")} title={abierto ? "Cerrar " + nombre : "Abrir " + nombre}>
              <span className="nombre">{nombre}</span>
              {!abierto && dentro && <span className="punto" title="Estás aquí"/>}
              {!abierto && avisos > 0 && <span className="badge">{avisos}</span>}
              <span className="flecha" style={{transform: abierto ? "none" : "rotate(-90deg)"}}>{Icons.chevron}</span>
            </button>
            {abierto && <div className="side-grupo-items" style={{display:"flex",flexDirection:"column",gap:grande?4:1}}>{ts.map(boton)}</div>}
          </div>);
      })}
    </div>);
}

function Boton({ tb, activo, plegada, onClick, conPC }) {
  return (
    <button onClick={onClick} title={plegada ? tb.label + (tb.atajo ? `  (Ctrl+${tb.atajo})` : "") : (tb.atajo ? `Ctrl+${tb.atajo}` : undefined)}
      className={"side-btn" + (activo ? " activo" : "")}>
      <span className="ico">{tb.icon}</span>
      {!plegada && <span className="txt">{tb.label}</span>}
      {tb.badge > 0 && <span className="badge">{tb.badge}</span>}
      {conPC && tb.pc && !plegada && <span className="pc" title="Funciona en el PC (necesita el clon)">PC</span>}
    </button>);
}

/** `estado`: lo que va abajo (nube, Claude, tema); `version`: el número de versión. */
/* (29-11, Fase 4) el selector de perfil: canales, empresas y sus negocios; se cambia sin pasar por la pantalla de perfiles */
/* (4-12, 4.44.0) «Doble ventana»: otra ventana del Studio con otro perfil a la vez. Solo en el PC (el móvil y la web no
   tienen ventanas) y solo desde la principal. En la segunda, el perfil de la principal sale bloqueado. */
export const hayDobleVentana = () => !!(window.studioFS && window.studioFS.segundaAbrir) && !esSegundaVentana();
export function abrirDobleVentana() {
  if (!hayDobleVentana()) return;
  window.studioFS.segundaAbrir().catch(e => { try { window.dispatchEvent(new CustomEvent("rs-toast", { detail: "No se pudo abrir la segunda ventana: " + (e && e.message || e) })); } catch (x) {} });
}
function SelectorPerfil({ actual, cerrar, grande }) {
  const lista = PERFILES.filter(p => p.activo);
  const segunda = esSegundaVentana(), principal = segunda ? perfilPrincipal() : "";
  const fila = (p, sangria, texto) => {
    const enPrincipal = segunda && p.id === principal;
    return (
    <button key={p.id} disabled={enPrincipal} onClick={() => { cerrar(); if (p.id !== actual) irAPerfil(p.id); }}
      title={enPrincipal ? "Abierto en la ventana principal" : undefined}
      style={{display:"flex",alignItems:"center",gap:8,width:"100%",padding:grande?"12px 12px":"8px 10px",paddingLeft:sangria?(grande?30:26):(grande?12:10),borderRadius:8,textAlign:"left",fontSize:grande?14.5:13,fontWeight:p.id===actual?800:600,
        color:p.id===actual?"var(--gold)":"var(--text)",background:p.id===actual?"rgba(212,175,55,.10)":"transparent",opacity:enPrincipal?.45:1,cursor:enPrincipal?"default":"pointer"}}>
      {texto || p.nombre}{p.id===actual && <span style={{marginLeft:"auto",fontSize:11}}>●</span>}
      {enPrincipal && <span style={{marginLeft:"auto",fontSize:10.5,fontWeight:600,color:"var(--text-3)"}}>ventana principal</span>}
    </button>); };
  return (
    <div style={{margin:"0 4px 8px",padding:6,borderRadius:12,border:"1px solid var(--border)",background:"var(--bg-2)",display:"flex",flexDirection:"column",gap:1,maxHeight:340,overflow:"auto"}}>
      {lista.filter(p => p.tipo !== "negocio").map(p => p.tipo === "empresa"
        ? <React.Fragment key={p.id}>
            <div style={{fontSize:10.5,fontWeight:700,letterSpacing:".08em",color:"var(--text-3)",padding:"8px 10px 4px"}}>{p.nombre.toUpperCase()}</div>
            {lista.filter(n => n.padre === p.id).map(n => fila(n, true))}
            {fila(p, true, "⚙ Ajustes de " + p.nombre)}
          </React.Fragment>
        : fila(p, false))}
      {hayDobleVentana() && <button onClick={() => { cerrar(); abrirDobleVentana(); }} title="Abre otra ventana del Studio para trabajar con otro perfil a la vez"
        style={{marginTop:4,padding:"8px 10px",borderRadius:8,textAlign:"left",fontSize:12.5,fontWeight:700,color:"var(--gold)",borderTop:"1px solid var(--border)"}}>Doble ventana: abrir otro perfil</button>}
      <button onClick={cambiarPerfil} style={{marginTop:hayDobleVentana()?0:4,padding:"8px 10px",borderRadius:8,textAlign:"left",fontSize:12.5,color:"var(--text-3)",borderTop:hayDobleVentana()?"none":"1px solid var(--border)"}}>{esSegundaVentana() ? "Elegir otro perfil para esta ventana…" : "Pantalla de perfiles…"}</button>
    </div>);
}

/* (8-12, 4.59.0, él: «desde el móvil no puedo cambiar de perfil como cambio en PC») el mismo selector, arriba del menú ☰
   del móvil: el perfil en el que estás («Empresa › Negocio») y, al tocarlo, la lista para pasar a otro. */
export function PerfilMovil({ onCerrar }) {
  const [abierto, setAbierto] = React.useState(false);
  const perfil = PERFILES.find(p => p.id === perfilActual()) || PERFILES[0] || { nombre: "Sin cuenta", avatar: "" };
  const padre = perfil.tipo === "negocio" && perfil.padre ? (PERFILES.find(p => p.id === perfil.padre) || {}).nombre : "";
  const [sinFoto, setSinFoto] = React.useState(false);
  const foto = perfil.id ? (fotoPerfil(perfil) || perfil.avatar) : "";
  return (
    <div style={{padding:"12px 12px 0"}}>
      <button onClick={()=>setAbierto(x=>!x)} aria-expanded={abierto}
        style={{display:"flex",alignItems:"center",gap:11,width:"100%",padding:"10px 12px",borderRadius:12,border:"1px solid "+(abierto?"var(--border-gold)":"var(--border)"),background:"var(--bg)",textAlign:"left"}}>
        {foto && !sinFoto
          ? <img src={foto} alt="" referrerPolicy="no-referrer" onError={()=>setSinFoto(true)}
              style={{width:36,height:36,borderRadius:10,objectFit:"cover",flexShrink:0,boxShadow:"0 0 0 1px var(--border-2)"}}/>
          : <span className="grad-gold" style={{width:36,height:36,borderRadius:10,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",color:"#000",fontWeight:800,fontSize:16}}>{(perfil.nombre || "?").slice(0,1).toUpperCase()}</span>}
        <span style={{flex:1,minWidth:0}}>
          <span style={{display:"block",fontSize:10.5,fontWeight:700,letterSpacing:".06em",color:"var(--text-3)"}}>{padre ? padre.toUpperCase() : "PERFIL"}</span>
          <span style={{display:"block",fontSize:14.5,fontWeight:800,color:"var(--text)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{perfil.nombre}</span>
        </span>
        <span style={{fontSize:12,fontWeight:700,color:"var(--gold)",flexShrink:0}}>{abierto ? "Cerrar" : "Cambiar"}</span>
      </button>
      {abierto && <div style={{marginTop:8}}><SelectorPerfil grande actual={perfil.id} cerrar={()=>{ setAbierto(false); onCerrar && onCerrar(); }}/></div>}
    </div>);
}

/* (15-12, 4.129.0) CABECERA DEL MÓVIL «como MDM Studio». Él eligió «Solo la cabecera»: arriba a la izquierda el perfil
   (foto, nombre ▾ y el apartado en el que estás debajo); al tocarlo, la lista de perfiles para cambiar. La lupa y el ☰
   (con los grupos desplegables) van a la derecha; la barra de abajo se queda como la quiso el 5-12 (4 apartados + Admin). */
export function CabeceraPerfilMovil({ vista }) {
  const [abierto, setAbierto] = React.useState(false);
  const perfil = PERFILES.find(p => p.id === perfilActual()) || PERFILES[0] || { nombre: "Sin cuenta", avatar: "" };
  const padre = perfil.tipo === "negocio" && perfil.padre ? (PERFILES.find(p => p.id === perfil.padre) || {}).nombre : "";
  const [sinFoto, setSinFoto] = React.useState(false);
  const foto = perfil.id ? (fotoPerfil(perfil) || perfil.avatar) : "";
  return (
    <div className="cab-movil" style={{display:"none",minWidth:0,flex:1}}>
      <button onClick={() => setAbierto(x => !x)} aria-expanded={abierto} title="Cambiar de perfil"
        style={{display:"flex",alignItems:"center",gap:10,minWidth:0,padding:"2px 4px 2px 0",textAlign:"left"}}>
        {foto && !sinFoto
          ? <img src={foto} alt="" referrerPolicy="no-referrer" onError={() => setSinFoto(true)}
              style={{width:36,height:36,borderRadius:10,objectFit:"cover",flexShrink:0,boxShadow:"0 0 0 1px var(--border-2)"}}/>
          : <span className="grad-gold" style={{width:36,height:36,borderRadius:10,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",color:"#000",fontWeight:800,fontSize:16}}>{(perfil.nombre || "?").slice(0,1).toUpperCase()}</span>}
        <span style={{minWidth:0,display:"flex",flexDirection:"column"}}>
          <span style={{display:"flex",alignItems:"center",gap:4,fontFamily:"'Sora'",fontSize:15.5,fontWeight:700,color:"var(--text)",minWidth:0}}>
            <span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{padre ? padre + " › " : ""}{perfil.nombre}</span>
            <span style={{display:"flex",flexShrink:0,color:"var(--text-3)",transform:abierto?"rotate(180deg)":"none",transition:"transform .15s"}}>{Icons.chevron}</span>
          </span>
          {vista && <span style={{fontSize:12,fontWeight:600,color:"var(--gold)",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{vista.label}</span>}
        </span>
      </button>
      {abierto && <>
        <div onClick={() => setAbierto(false)} style={{position:"fixed",inset:0,zIndex:70}}/>
        <div style={{position:"fixed",left:10,right:10,top:"calc(env(safe-area-inset-top, 0px) + 62px)",zIndex:71,boxShadow:"0 14px 40px rgba(0,0,0,.55)",borderRadius:12}}>
          <SelectorPerfil grande actual={perfil.id} cerrar={() => setAbierto(false)}/>
        </div></>}
    </div>);
}

export function BarraLateral({ tabs, view, setView, plegada, setPlegada, estado, version, tema, onTema }) {
  const [selector, setSelector] = React.useState(false);
  const abajo = tabs.filter(t => t.grupo === "abajo");
  const perfil = PERFILES.find(p => p.id === perfilActual()) || PERFILES[0] || { nombre: "Sin cuenta", avatar: "" };
  // la marca «PC» solo tiene sentido donde NO hay PC (la web del móvil): en el escritorio todo funciona
  const conPC = !window.studioFS;
  return (
    <aside className={"side-nav" + (plegada ? " plegada" : "")}>
      <div className="side-marca">
        {/* v3.26: la cuenta con la que se ha entrado (clic = cambiar de perfil) */}
        <button onClick={()=>setSelector(x=>!x)} title={"Perfil: " + perfil.nombre + " · cambiar de perfil"}
          style={{width:34,height:34,borderRadius:10,padding:0,flexShrink:0,overflow:"hidden",boxShadow:"0 0 0 1px var(--border-2)"}}>
          <img src={perfil.id ? fotoPerfil(perfil) : ""} alt="" referrerPolicy="no-referrer" onError={e=>{ if(e.currentTarget.src!==perfil.avatar) e.currentTarget.src=perfil.avatar; }}
            style={{width:"100%",height:"100%",objectFit:"cover",display:"block"}}/>
        </button>
        {!plegada && <div style={{minWidth:0,cursor:"pointer",flex:1}} onClick={()=>setSelector(x=>!x)}>
          <div style={{fontFamily:"'Sora'",fontWeight:700,fontSize:15,letterSpacing:"-.01em",lineHeight:1.15}}>Random<span className="gold-text">Studio</span>
            {esSegundaVentana() && <span style={{marginLeft:6,fontFamily:"Inter, sans-serif",fontSize:10,fontWeight:800,color:"var(--gold)",border:"1px solid var(--border-gold)",borderRadius:6,padding:"1px 5px",verticalAlign:"2px"}}>2.ª</span>}</div>
          {/* (29-11, Fase 4) en un negocio: «Empresa › Negocio», para saber siempre dónde estás */}
          <div style={{fontSize:11,color:"var(--text-3)",fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
            {perfil.tipo === "negocio" && perfil.padre ? ((PERFILES.find(p => p.id === perfil.padre) || {}).nombre || "") + " › " : ""}<b style={{color:"var(--text-2)"}}>{perfil.nombre}</b></div>
        </div>}
        {/* (4.44.0) arriba, a mano: la doble ventana (solo en el PC y en la principal) */}
        {!plegada && hayDobleVentana() && <button onClick={abrirDobleVentana} className="rs-icon-btn" title="Doble ventana: abrir otro perfil a la vez"
          style={{width:28,height:28,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center"}}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="12" height="12" rx="2"/><path d="M9 5V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-5"/></svg>
        </button>}
      </div>
      {selector && <SelectorPerfil actual={perfil.id} cerrar={()=>setSelector(false)}/>}
      <nav>
        {/* (4.128.0) grupos desplegables; plegada (solo iconos), todos seguidos con una raya entre grupos */}
        {!plegada && <ListaAgrupada tabs={tabs.filter(t => t.grupo !== "abajo")} view={view}
          boton={tb => <Boton key={tb.id} tb={tb} activo={view===tb.id} plegada={plegada} conPC={conPC} onClick={()=>setView(tb.id)}/>}/>}
        {plegada && tabs.filter(t => t.grupo === "suelto").map(tb => <Boton key={tb.id} tb={tb} activo={view===tb.id} plegada={plegada} conPC={conPC} onClick={()=>setView(tb.id)}/>)}
        {plegada && GRUPOS.map(([g, nombre]) => {
          const ts = tabs.filter(t => t.grupo === g);
          if (!ts.length) return null;
          return (
            <div key={g} style={{display:"flex",flexDirection:"column",gap:1}}>
              <div className="side-grupo">{nombre}</div>
              {ts.map(tb => <Boton key={tb.id} tb={tb} activo={view===tb.id} plegada={plegada} conPC={conPC} onClick={()=>setView(tb.id)}/>)}
            </div>);
        })}
      </nav>
      <div className="side-pie">
        {abajo.map(tb => <Boton key={tb.id} tb={tb} activo={view===tb.id} plegada={plegada} conPC={conPC} onClick={()=>setView(tb.id)}/>)}
      </div>
      {estado && <div className="side-estado">{estado}</div>}
      <div style={{display:"flex",alignItems:"center",justifyContent:plegada?"center":"space-between",gap:2,padding:plegada?"0 0 8px":"0 6px 8px",flexWrap:plegada?"wrap":"nowrap"}}>
        {!plegada && <span className="side-version">v{version}</span>}
        {onTema && <button onClick={onTema} className="rs-icon-btn" style={{width:30,height:28}} title={tema==="dark"?"Cambiar al tema claro":"Cambiar al tema oscuro"}>
          {tema==="dark"?Icons.sun:Icons.moon}</button>}
        <button onClick={()=>setPlegada(p=>!p)} className="rs-icon-btn" style={{width:30,height:28}}
          title={plegada ? "Desplegar la barra" : "Plegar la barra (solo iconos)"}>
          <span style={{display:"flex",transform:plegada?"rotate(-90deg)":"rotate(90deg)",transition:"transform .18s"}}>{Icons.chevron}</span>
        </button>
      </div>
    </aside>);
}
