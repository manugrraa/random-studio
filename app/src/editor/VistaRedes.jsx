import React from "react";

/* RandomEditor · VISTA PREVIA DE REDES (18-12, él: «la plantilla de CapCut para ver dónde quedarían los me gusta y la
   descripción… cómo sale cuando estás scrolleando; un botón recogido en el lateral del lienzo, que al darle salgan las
   opciones, con los me gusta, comentarios, enviar, y abajo el nombre, con opacidad media para ver el fondo»).
   Encima del lienzo (sin coger el ratón), en coordenadas de un vídeo vertical 1080×1920 y estirado al lienzo. Iconos y
   colocación genéricos (no son los logotipos de ninguna red): solo para ver qué tapa la interfaz de cada una. */

export const REDES = [["shorts", "Shorts"], ["tiktok", "TikTok"], ["reels", "Reels"]];

// iconos de línea, centrados en (0,0) y de unos 80 px
const P = {
  corazon: "M0 28 C-40 0 -44 -26 -22 -34 C-10 -38 -2 -30 0 -22 C2 -30 10 -38 22 -34 C44 -26 40 0 0 28Z",
  bocadillo: "M-34 -26 H34 Q42 -26 42 -18 V14 Q42 22 34 22 H-6 L-24 38 V22 H-34 Q-42 22 -42 14 V-18 Q-42 -26 -34 -26Z",
  compartir: "M10 -30 L42 0 L10 30 V12 C-14 12 -30 20 -42 36 C-38 6 -20 -12 10 -12Z",
  enviar: "M-40 -4 L40 -34 L14 38 L2 6 Z M2 6 L40 -34",
  guardar: "M-24 -36 H24 V36 L0 18 L-24 36Z",
  pulgar: "M-36 -6 H-20 V34 H-36Z M-20 -6 L-4 -36 Q6 -40 8 -28 L4 -10 H30 Q40 -10 38 0 L30 28 Q28 34 20 34 H-20",
  pulgarAbajo: "M-36 6 H-20 V-34 H-36Z M-20 6 L-4 36 Q6 40 8 28 L4 10 H30 Q40 10 38 0 L30 -28 Q28 -34 20 -34 H-20",
  remix: "M-30 -10 A30 30 0 0 1 24 -22 M24 -22 L28 -40 M24 -22 L6 -26 M30 10 A30 30 0 0 1 -24 22 M-24 22 L-28 40 M-24 22 L-6 26",
  puntos: "M-24 0 h1 M0 0 h1 M24 0 h1",
  buscar: "M-8 -8 m-22 0 a22 22 0 1 0 44 0 a22 22 0 1 0 -44 0 M8 8 L30 30",
  camara: "M-36 -20 H-14 L-6 -30 H10 L18 -20 H36 V26 H-36Z M0 -2 m-12 0 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0",
  casa: "M-34 -2 L0 -32 L34 -2 M-26 -8 V30 H26 V-8",
  mas: "M-30 -24 H30 V24 H-30Z M0 -12 V12 M-12 0 H12",
  bandeja: "M-32 -24 H32 V24 H-32Z M-32 4 H-12 L-6 14 H6 L12 4 H32",
  persona: "M0 -8 m-14 0 a14 14 0 1 0 28 0 a14 14 0 1 0 -28 0 M-28 32 C-24 12 24 12 28 32",
  lupa2: "M-8 -8 m-20 0 a20 20 0 1 0 40 0 a20 20 0 1 0 -40 0 M6 6 L28 28",
  reels: "M-32 -32 H32 V32 H-32Z M-32 -14 H32 M-12 -32 L-2 -14 M10 -32 L20 -14 M-8 0 L12 12 L-8 24Z",
};
const Icono = ({ d, x, y, s = 1, relleno }) => <path d={d} transform={`translate(${x} ${y}) scale(${s})`} fill={relleno ? "#fff" : "none"}
  stroke="#fff" strokeWidth={relleno ? 0 : 7 / s} strokeLinecap="round" strokeLinejoin="round"/>;
const T = ({ x, y, t, tam = 34, peso = 600, ancla = "start", op = 1 }) => <text x={x} y={y} fill="#fff" fillOpacity={op} fontSize={tam} fontWeight={peso} textAnchor={ancla}
  fontFamily="system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" style={{paintOrder:"stroke",stroke:"rgba(0,0,0,0.35)",strokeWidth:3}}>{t}</text>;
const Avatar = ({ x, y, r = 36, letra }) => <g><circle cx={x} cy={y} r={r} fill="#d4af37" stroke="#fff" strokeWidth={4}/><T x={x} y={y + r * 0.36} t={letra} tam={r} peso={800} ancla="middle"/></g>;
const recorta = (s, n) => s.length > n ? s.slice(0, n - 1) + "…" : s;

// la columna de botones de la derecha: [[icono, texto, relleno?]]
const Columna = ({ x, y0, paso, items }) => items.map(([ic, txt, rel], i)=><g key={i}>
  <Icono d={P[ic]} x={x} y={y0 + i * paso} s={1.05} relleno={rel}/>{txt != null && <T x={x} y={y0 + i * paso + 74} t={txt} tam={27} ancla="middle"/>}</g>);

function Shorts({ nombre, desc }) {
  return <>
    <Icono d={P.buscar} x={905} y={95}/><Icono d={P.puntos} x={1010} y={95}/>
    <Columna x={990} y0={1090} paso={150} items={[["pulgar", "12 K"], ["pulgarAbajo", "No me gusta"], ["bocadillo", "348"], ["compartir", "Compartir"], ["remix", "Remix"]]}/>
    <rect x={952} y={1740} width={76} height={76} rx={14} fill="#333" stroke="#fff" strokeWidth={4}/>
    <Avatar x={78} y={1650} r={34} letra={(nombre[1] || "R").toUpperCase()}/>
    <T x={130} y={1662} t={recorta(nombre, 20)} tam={34}/>
    <rect x={130 + Math.min(20, nombre.length) * 18.5 + 18} y={1622} width={190} height={62} rx={31} fill="#fff"/>
    <text x={130 + Math.min(20, nombre.length) * 18.5 + 113} y={1664} fill="#000" fontSize={28} fontWeight={700} textAnchor="middle" fontFamily="system-ui, sans-serif">Suscribirse</text>
    <T x={44} y={1748} t={recorta(desc, 44)} tam={32} peso={500}/>
    <T x={44} y={1800} t={"♪  Sonido original"} tam={27} peso={500} op={0.85}/>
    <rect x={0} y={1838} width={1080} height={82} fill="#000" fillOpacity={0.9}/>
    {[["casa", "Inicio"], ["reels", "Shorts"], ["mas", null], ["bandeja", "Suscripciones"], ["persona", "Tú"]].map(([ic, t], i)=><g key={i}>
      <Icono d={P[ic]} x={108 + i * 216} y={1866} s={0.62}/>{t && <T x={108 + i * 216} y={1910} t={t} tam={20} ancla="middle" peso={500}/>}</g>)}
  </>;
}
function TikTok({ nombre, desc }) {
  return <>
    <T x={440} y={118} t="Siguiendo" tam={38} op={0.7} ancla="middle"/><T x={640} y={118} t="Para ti" tam={40} peso={800} ancla="middle"/>
    <rect x={608} y={134} width={64} height={6} rx={3} fill="#fff"/>
    <Icono d={P.lupa2} x={1010} y={104}/>
    <Avatar x={990} y={930} r={48} letra={(nombre[1] || "R").toUpperCase()}/>
    <circle cx={990} cy={982} r={20} fill="#fe2c55"/><path d="M990 970 V994 M978 982 H1002" stroke="#fff" strokeWidth={5}/>
    <Columna x={990} y0={1110} paso={150} items={[["corazon", "12,4 K", true], ["bocadillo", "348", true], ["guardar", "1.203", true], ["compartir", "214", true]]}/>
    <circle cx={990} cy={1720} r={44} fill="#222" stroke="#555" strokeWidth={14}/>
    <T x={40} y={1630} t={recorta(nombre, 26)} tam={36} peso={700}/>
    <T x={40} y={1690} t={recorta(desc, 46)} tam={32} peso={500}/>
    <T x={40} y={1748} t={"♫  sonido original - " + recorta(nombre.replace(/^@/, ""), 20)} tam={28} peso={500}/>
    <rect x={0} y={1820} width={1080} height={100} fill="#000"/>
    {[["casa", "Inicio"], ["persona", "Amigos"], ["mas", null], ["bandeja", "Bandeja"], ["persona", "Perfil"]].map(([ic, t], i)=><g key={i}>
      <Icono d={P[ic]} x={108 + i * 216} y={1854} s={0.62}/>{t && <T x={108 + i * 216} y={1902} t={t} tam={21} ancla="middle" peso={500}/>}</g>)}
  </>;
}
function Reels({ nombre, desc }) {
  return <>
    <T x={44} y={112} t="Reels" tam={48} peso={800}/><Icono d={P.camara} x={1010} y={96}/>
    <Columna x={995} y0={1230} paso={140} items={[["corazon", "12,4 K"], ["bocadillo", "348"], ["enviar", "214"], ["puntos", null]]}/>
    <rect x={960} y={1760} width={70} height={70} rx={12} fill="#333" stroke="#fff" strokeWidth={4}/>
    <Avatar x={76} y={1676} r={34} letra={(nombre[1] || "R").toUpperCase()}/>
    <T x={126} y={1688} t={recorta(nombre.replace(/^@/, ""), 22)} tam={32} peso={700}/>
    <rect x={126 + Math.min(22, nombre.length) * 17 + 14} y={1648} width={124} height={56} rx={12} fill="none" stroke="#fff" strokeWidth={3}/>
    <T x={126 + Math.min(22, nombre.length) * 17 + 76} y={1686} t="Seguir" tam={28} ancla="middle"/>
    <T x={44} y={1760} t={recorta(desc, 44)} tam={31} peso={500}/>
    <T x={44} y={1810} t={"♫  " + recorta(nombre.replace(/^@/, ""), 18) + " · Audio original"} tam={27} peso={500} op={0.85}/>
    <rect x={0} y={1838} width={1080} height={82} fill="#000"/>
    {["casa", "lupa2", "mas", "reels", "persona"].map((ic, i)=><Icono key={i} d={P[ic]} x={108 + i * 216} y={1880} s={0.62}/>)}
  </>;
}

// la capa encima del lienzo
export function CapaRedes({ red, opacidad = 0.55, nombre, desc, vertical }) {
  if(!red || !vertical) return null;
  const n = nombre && nombre.trim() ? (nombre.trim().startsWith("@") ? nombre.trim() : "@" + nombre.trim()) : "@tucanal";
  const d = desc && desc.trim() ? desc.trim() : "La descripción de tu vídeo";
  const C = red === "tiktok" ? TikTok : red === "reels" ? Reels : Shorts;
  return <svg viewBox="0 0 1080 1920" preserveAspectRatio="none" style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none",opacity:opacidad,zIndex:8}}>
    <defs><linearGradient id="rdSombraAbajo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#000" stopOpacity="0"/><stop offset="1" stopColor="#000" stopOpacity="0.55"/></linearGradient></defs>
    <rect x={0} y={1450} width={1080} height={470} fill="url(#rdSombraAbajo)"/>
    <C nombre={n} desc={d}/>
  </svg>;
}

// la pestaña plegada en el lateral del visor y, al abrirla, sus opciones
export function PestanaRedes({ ajuste, setAjuste, nombreDe, descDe, vertical, derecha = 0 }) {
  const a = ajuste || {}, abierta = !!a.abierta;
  const poner = patch => setAjuste({...a, ...patch});
  const parar = e => e.stopPropagation();
  if(!abierta) return <button onClick={e=>{ parar(e); poner({ abierta: true }); }} onDoubleClick={parar} title="Vista previa de redes: cómo se vería con los me gusta, los comentarios y el nombre encima"
    style={{position:"absolute",right:derecha,top:"42%",zIndex:9,width:22,height:96,border:"1px solid #333",borderRadius:8,
      background: a.red ? "rgba(212,175,55,0.22)" : "rgba(30,30,30,0.9)",color: a.red ? "var(--gold)" : "#bbb",cursor:"pointer",padding:0,
      writingMode:"vertical-rl",fontSize:10.5,fontWeight:700,letterSpacing:0.6}}>REDES</button>;
  return <div onClick={parar} onDoubleClick={parar} onMouseDown={parar}
    style={{position:"absolute",right:derecha + 8,top:"30%",zIndex:9,width:196,padding:9,borderRadius:10,background:"rgba(22,22,22,0.96)",border:"1px solid #333",
      boxShadow:"0 10px 30px rgba(0,0,0,0.5)",display:"flex",flexDirection:"column",gap:7,fontSize:12,color:"#ddd",cursor:"default"}}>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
      <b style={{fontSize:11,letterSpacing:0.4,color:"#999"}}>VISTA PREVIA DE REDES</b>
      <button className="rd-ico" style={{width:22,height:22}} title="Recoger" onClick={()=>poner({ abierta: false })}>›</button>
    </div>
    {!vertical && <div style={{fontSize:11,color:"#c9a24a"}}>Solo en vídeos verticales (9:16)</div>}
    <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:4}}>
      <button className={"rd-chip" + (!a.red ? " on" : "")} onClick={()=>poner({ red: null })}>Ninguna</button>
      {REDES.map(([k, n])=><button key={k} className={"rd-chip" + (a.red === k ? " on" : "")} onClick={()=>poner({ red: k })}>{n}</button>)}
    </div>
    <label style={{display:"flex",flexDirection:"column",gap:3}}><span style={{display:"flex",justifyContent:"space-between"}}>Opacidad<span style={{color:"#999"}}>{Math.round((a.op ?? 0.55) * 100)} %</span></span>
      <input type="range" min={0.15} max={1} step={0.05} value={a.op ?? 0.55} onChange={e=>poner({ op: Number(e.target.value) })}/></label>
    <input className="rd-input" style={{padding:"4px 7px",fontSize:11.5}} value={a.nombre ?? ""} placeholder={nombreDe || "@tucanal"} onChange={e=>poner({ nombre: e.target.value })} title="El nombre de la cuenta (vacío = el del perfil)"/>
    <input className="rd-input" style={{padding:"4px 7px",fontSize:11.5}} value={a.desc ?? ""} placeholder={descDe || "Descripción"} onChange={e=>poner({ desc: e.target.value })} title="La descripción (vacío = el nombre del vídeo)"/>
  </div>;
}
