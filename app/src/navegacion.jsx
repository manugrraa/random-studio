import { Icons } from "./base.jsx";
import React from "react";
import { PERFILES, cambiarPerfil, fotoPerfil, irAPerfil, perfilActual } from "./perfiles";

/* v3.11 (26/10), él: "reforma la distribución de TODO el RandomStudio, porque las pestañas arriba se
   me hacen feas visualmente". Barra lateral con los apartados agrupados por lo que se hace en cada
   uno; se pliega a solo iconos (se recuerda). En móvil sigue el menú lateral de siempre.
   v3.43 (2-11-2026): la barra es «dónde estás y cómo está este equipo»: arriba la cuenta, en medio los
   apartados, abajo el estado del equipo (nube, Claude, tema, versión). La cabecera queda para la vista. */
export const GRUPOS = [
  ["plan", "Planificación"],
  ["canal", "Canal"],
  ["produccion", "Producción"],
  ["asistente", "Asistente"],
];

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
function SelectorPerfil({ actual, cerrar }) {
  const lista = PERFILES.filter(p => p.activo);
  const fila = (p, sangria, texto) => (
    <button key={p.id} onClick={() => { cerrar(); if (p.id !== actual) irAPerfil(p.id); }}
      style={{display:"flex",alignItems:"center",gap:8,width:"100%",padding:"8px 10px",paddingLeft:sangria?26:10,borderRadius:8,textAlign:"left",fontSize:13,fontWeight:p.id===actual?800:600,
        color:p.id===actual?"var(--gold)":"var(--text)",background:p.id===actual?"rgba(212,175,55,.10)":"transparent"}}>
      {texto || p.nombre}{p.id===actual && <span style={{marginLeft:"auto",fontSize:11}}>●</span>}
    </button>);
  return (
    <div style={{margin:"0 4px 8px",padding:6,borderRadius:12,border:"1px solid var(--border)",background:"var(--bg-2)",display:"flex",flexDirection:"column",gap:1,maxHeight:340,overflow:"auto"}}>
      {lista.filter(p => p.tipo !== "negocio").map(p => p.tipo === "empresa"
        ? <React.Fragment key={p.id}>
            <div style={{fontSize:10.5,fontWeight:700,letterSpacing:".08em",color:"var(--text-3)",padding:"8px 10px 4px"}}>{p.nombre.toUpperCase()}</div>
            {lista.filter(n => n.padre === p.id).map(n => fila(n, true))}
            {fila(p, true, "⚙ Ajustes de " + p.nombre)}
          </React.Fragment>
        : fila(p, false))}
      <button onClick={cambiarPerfil} style={{marginTop:4,padding:"8px 10px",borderRadius:8,textAlign:"left",fontSize:12.5,color:"var(--text-3)",borderTop:"1px solid var(--border)"}}>Pantalla de perfiles…</button>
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
          <div style={{fontFamily:"'Sora'",fontWeight:700,fontSize:15,letterSpacing:"-.01em",lineHeight:1.15}}>Random<span className="gold-text">Studio</span></div>
          {/* (29-11, Fase 4) en un negocio: «Empresa › Negocio», para saber siempre dónde estás */}
          <div style={{fontSize:11,color:"var(--text-3)",fontWeight:600,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
            {perfil.tipo === "negocio" && perfil.padre ? ((PERFILES.find(p => p.id === perfil.padre) || {}).nombre || "") + " › " : ""}<b style={{color:"var(--text-2)"}}>{perfil.nombre}</b></div>
        </div>}
      </div>
      {selector && <SelectorPerfil actual={perfil.id} cerrar={()=>setSelector(false)}/>}
      <nav>
        {GRUPOS.map(([g, nombre]) => {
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
