import React from "react";
const { useState, useEffect, useRef } = React;
import { boton } from "./clon";
import * as C from "./convertir_nube";

/* ============================ CONVERTIDOR DE REDES (8-12, 4.58.0) ============================
   Solo en el perfil MDM › Telepizza Jaén. Él: «un convertidor para descargarnos vídeos de Instagram y de TikTok, que yo
   puedo seleccionar de dónde es… 720, 480, 4K, 1080… y el audio lo mismo… y también YouTube». Para bajar los vídeos de
   Telepizza Madrid (u otra cuenta) y subirlos en la de Jaén.
   Motor: electron/redes_dl.py (yt-dlp; YouTube por el motor rápido de su Convertidor YT). Ver manuales/convertidor-redes.md. */

const REDES = [["auto", "Detectar"], ["youtube", "YouTube"], ["instagram", "Instagram"], ["tiktok", "TikTok"]];
const COLOR = { youtube: "#ef4444", instagram: "#e879f9", tiktok: "#22d3ee" };
const NOMBRE = { youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok" };
const CALIDADES = [[0, "La máxima que haya"], [2160, "2160p (4K)"], [1440, "1440p (2K)"], [1080, "1080p (Full HD)"], [720, "720p (HD)"], [480, "480p"], [360, "360p"]];
const KBPS = [320, 256, 192, 128];
export { redDe, esCuenta } from "./convertir_nube";
import { redDe, esCuenta, urlDePerfil } from "./convertir_nube";

const ls = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
const miles = (n) => n == null ? "" : n >= 1e6 ? (n / 1e6).toFixed(1).replace(".0", "") + " M" : n >= 1e3 ? Math.round(n / 1e3) + " mil" : String(n);

function Pastilla({ red }) {
  if (!red) return null;
  return <span style={{ fontSize: 11, fontWeight: 800, padding: "2px 8px", borderRadius: 999, color: COLOR[red], border: "1px solid " + COLOR[red] + "66", whiteSpace: "nowrap" }}>{NOMBRE[red]}</span>;
}

export function ConvertidorRedesView({ toast }) {
  const enPC = !!(window.studioFS && window.studioFS.redesDescargar);
  const [texto, setTexto] = useState("");
  const [red, setRed] = useState(() => ls("rds_redes_red", "auto"));
  const [formato, setFormato] = useState(() => ls("rds_redes_formato", "mp4"));
  const [altura, setAltura] = useState(() => Number(ls("rds_redes_altura", "1080")));
  const [kbps, setKbps] = useState(() => Number(ls("rds_redes_kbps", "192")));
  const [h264, setH264] = useState(() => ls("rds_redes_h264", "1") === "1");
  const [conTexto, setConTexto] = useState(() => ls("rds_redes_texto", "1") === "1");
  const [destinos, setDestinos] = useState([]);
  const [destino, setDestino] = useState(() => ls("rds_redes_destino", ""));
  const [cola, setCola] = useState([]);          // [{url, red, formato, altura, kbps, estado, texto, pct, archivos, error, aviso, calidad}]
  const [activa, setActiva] = useState(false);
  const [cuenta, setCuenta] = useState(null);    // {cargando, error, cuenta, red, entradas, elegidos:Set}
  const colaRef = useRef([]); colaRef.current = cola;
  const activaRef = useRef(false); activaRef.current = activa;
  const finRef = useRef({});   // {fin, error} de la descarga en marcha
  // (4.60.0) lo bajado aquí también sube una copia a Drive para el móvil; y debajo, la lista de la nube
  const [aDrive, setADrive] = useState(() => ls("rds_redes_drive", "1") === "1");
  const aDriveRef = useRef(aDrive); aDriveRef.current = aDrive;
  const nube = useConvNube(enPC);
  // (4.113.0) la sesión de Instagram de este PC (él entra en su ventana; el Studio no ve la contraseña)
  const [ig, setIg] = useState(null);
  useEffect(() => { if (!enPC || !window.studioFS.igEstado) return; window.studioFS.igEstado().then(setIg).catch(() => {}); return window.studioFS.onIgEstado(setIg); }, []);
  const nubeRef = useRef(nube); nubeRef.current = nube;

  useEffect(() => { lsSet("rds_redes_red", red); lsSet("rds_redes_formato", formato); lsSet("rds_redes_altura", String(altura)); lsSet("rds_redes_kbps", String(kbps));
    lsSet("rds_redes_h264", h264 ? "1" : "0"); lsSet("rds_redes_texto", conTexto ? "1" : "0"); lsSet("rds_redes_drive", aDrive ? "1" : "0"); if (destino) lsSet("rds_redes_destino", destino); }, [red, formato, altura, kbps, h264, conTexto, destino, aDrive]);
  useEffect(() => { if (enPC) window.studioFS.redesDestinos().then(d => { setDestinos(d || []); if (!destino && d && d[0]) setDestino(d[0][1]); }); }, []);

  const actual = () => colaRef.current.findIndex(x => x.estado === "bajando");
  const cambiar = (i, c) => setCola(q => q.map((x, k) => k === i ? { ...x, ...c } : x));
  const cambiarUid = (uid, c) => setCola(q => q.map(x => x.uid === uid ? { ...x, ...c } : x));
  const siguiente = async () => {
    const q = colaRef.current;
    const i = q.findIndex(x => x.estado === "espera");
    if (i < 0) { setActiva(false); return; }
    cambiar(i, { estado: "bajando", texto: "Empezando…", pct: 0 });
    const x = q[i];
    const r = await window.studioFS.redesDescargar({ url: x.url, red: x.redElegida, formato: x.formato, altura: x.altura, kbps: x.kbps, destino: x.destino, h264: x.h264, texto: x.conTexto });
    if (r.error) { cambiar(i, { estado: "error", error: r.error }); setTimeout(siguiente, 50); }
  };
  useEffect(() => {
    if (!enPC) return;
    return window.studioFS.onRedesProgreso(ev => {
      const i = actual(); if (i < 0) return;
      if (ev.evento === "estado") cambiar(i, { texto: ev.texto });
      else if (ev.evento === "progreso") cambiar(i, { pct: ev.pct, marquesina: false });
      else if (ev.evento === "marquesina") cambiar(i, { marquesina: ev.activa });
      else if (ev.evento === "error") { finRef.current.error = ev.mensaje; cambiar(i, { error: ev.mensaje }); }
      else if (ev.evento === "aviso") cambiar(i, { aviso: ev.texto });
      else if (ev.evento === "calidad") cambiar(i, { calidad: ev.texto });
      else if (ev.evento === "fin") { finRef.current.fin = ev; cambiar(i, { archivos: ev.archivos, titulo: ev.titulo }); }
      else if (ev.evento === "cerrado") {
        // (lo de «fin» y «error» se lee de finRef: el «cerrado» puede llegar antes de que React haya pintado el cambio)
        const f = finRef.current.fin, fe = finRef.current.error; finRef.current = {};
        const x = { ...colaRef.current[i], ...(f ? { archivos: f.archivos, titulo: f.titulo } : {}), ...(fe ? { error: fe } : {}) };
        const ok = (x.archivos || []).length > 0;
        cambiar(i, { ...(f ? { archivos: f.archivos, titulo: f.titulo } : {}),
          estado: ok ? "hecho" : (ev.codigo === 1 && !x.error ? "cancelado" : "error"), error: ok ? null : x.error || (ev.error ? ev.error.slice(-200) : "cancelado") });
        if (ok) toast && toast("Descargado: " + (x.titulo || (x.archivos[0] || "").split(/[\\/]/).pop()));
        if (ok && window.studioFS.redesExtra) { const uid0 = x.uid; window.studioFS.redesExtra(x.archivos).then(e => e && !e.error && cambiarUid(uid0, { descripcion: e.texto || "" })).catch(() => {}); }
        if (ok && aDriveRef.current) {
          const uid = x.uid;
          cambiarUid(uid, { drive: "subiendo" });
          import("./convertir_pc").then(m => m.copiaParaMovil(x.archivos, { url: x.url, red: x.red, formato: x.formato, altura: x.altura, kbps: x.kbps, titulo: x.titulo }))
            .then(r => { cambiarUid(uid, { drive: r && r.ok ? "ok" : "error", driveError: r && r.error }); nubeRef.current.refrescar(true); })
            .catch(e => cambiarUid(uid, { drive: "error", driveError: e.message }));
        }
        setTimeout(siguiente, 50);
      }
    });
  }, []);

  const meter = (urls) => {
    setCola(q => [...q, ...urls.map(url => ({ uid: Math.random().toString(36).slice(2), url, red: redDe(url), redElegida: red, formato, altura, kbps, h264, conTexto, destino, estado: "espera", texto: "En cola", pct: 0 }))]);
    if (!activaRef.current) { setActiva(true); setTimeout(siguiente, 50); }
  };
  const anadir = () => {
    const urls = [...new Set(texto.split(/\s+/).map(s => s.trim()).filter(s => /^https?:\/\//i.test(s)))];
    if (!urls.length) { toast && toast("Pega uno o varios enlaces (uno por línea)"); return; }
    const raros = urls.filter(u => !redDe(u));
    if (raros.length) { toast && toast("Esto no es de YouTube, Instagram ni TikTok: " + raros[0]); return; }
    if (red !== "auto") { const otra = urls.find(u => redDe(u) !== red); if (otra) { toast && toast("Has elegido " + NOMBRE[red] + ", pero este enlace es de " + NOMBRE[redDe(otra)] + ": " + otra); return; } }
    const cuentas = urls.filter(esCuenta);
    if (cuentas.length) { verCuenta(cuentas[0]); const resto = urls.filter(u => !esCuenta(u)); if (resto.length) meter(resto); setTexto(""); return; }
    meter(urls); setTexto("");
  };
  const verCuenta = async (url) => {
    setCuenta({ cargando: true, url });
    const r = await window.studioFS.redesListar({ url, red: red === "auto" ? redDe(url) : red, max: 30 });
    if (r.error) { setCuenta({ error: r.error, url, instagram: redDe(url) === "instagram" }); return; }
    guardarHistorial(redDe(url), url);
    setCuenta({ ...r, url, elegidos: new Set() });
  };
  // (4.113.0) Instagram va de 12 en 12 (y despacio): «Cargar más» pide la siguiente página
  const cuentaRef = useRef(null); cuentaRef.current = cuenta;
  const masCuenta = async () => {
    const c = cuentaRef.current; if (!c || c.cargandoMas) return false;
    setCuenta(x => x && x.url === c.url ? { ...x, cargandoMas: true, errorMas: null } : x);
    const r = await window.studioFS.redesListar({ url: c.url, red: "instagram", mas: true });
    let sigue = false;
    setCuenta(x => x && x.url === c.url ? (r.error ? { ...x, cargandoMas: false, errorMas: r.error } : { ...x, cargandoMas: false, entradas: [...x.entradas, ...r.entradas.filter(e => !x.entradas.some(y => y.url === e.url))], hayMas: r.hayMas }) : x);
    sigue = !r.error && r.hayMas;
    return sigue;
  };
  // (4.122.0) «Cargar todas»: página tras página (cada una espera 4-7 s en el PC) hasta el final o el tope, o hasta «Parar»
  const pararRef = useRef(false);
  const todasCuenta = async () => {
    pararRef.current = false;
    setCuenta(x => x && { ...x, todas: true });
    try { while (!pararRef.current && cuentaRef.current && cuentaRef.current.hayMas) { if (!(await masCuenta())) break; await new Promise(r => setTimeout(r, 300)); } }
    finally { setCuenta(x => x && { ...x, todas: false }); }
  };
  const verPerfil = (red, nombre) => {
    const url = urlDePerfil(red, nombre);
    if (!url) { toast && toast("Escribe el nombre del perfil, por ejemplo telepizza_es"); return false; }
    if (red === "instagram" && !(ig && ig.dentro)) { toast && toast("Para ver un perfil de Instagram, entra antes en Instagram (arriba)"); return false; }
    pararRef.current = true; verCuenta(url); return true;
  };

  if (!enPC) return <ConvertidorMovil toast={toast} />;

  const sel = { fontSize: 13, padding: "8px 10px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)" };
  const grupo = (lista, valor, poner) => (
    <div role="group" style={{ display: "flex", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden", flexWrap: "wrap" }}>
      {lista.map(([k, l]) => (
        <button key={k} onClick={() => poner(k)} style={{ fontSize: 13, fontWeight: 600, padding: "8px 14px",
          color: valor === k ? (COLOR[k] || "var(--gold)") : "var(--text-3)", background: valor === k ? "rgba(212,175,55,0.12)" : "transparent" }}>{l}</button>))}
    </div>);
  const casilla = (v, poner, l, ayuda) => (
    <label title={ayuda} style={{ display: "flex", gap: 7, alignItems: "center", fontSize: 12.5, color: "var(--text-2)", cursor: "pointer" }}>
      <input type="checkbox" checked={v} onChange={e => poner(e.target.checked)} /> {l}</label>);
  const detectadas = [...new Set(texto.split(/\s+/).map(redDe).filter(Boolean))];

  return (
    <div className="fade-in" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ maxWidth: 720 }}>
        <p style={{ fontSize: 12.5, color: "var(--text-2)" }}>
          Pega enlaces de YouTube, Instagram o TikTok (uno por línea) y bájalos en vídeo o solo el audio. Si es una publicación de fotos (o un carrusel), baja todas las fotos a tamaño completo. Si pegas el enlace de una cuenta de TikTok o de YouTube, te enseña sus últimos vídeos para elegir.
          Junto a cada vídeo se guarda un .txt con la cuenta, la fecha y el texto de la publicación.
        </p>
      </div>
      {window.studioFS.igEstado && <SesionInstagram ig={ig} />}
      <BuscarPerfil onVer={verPerfil} />
      {cuenta && <ListaCuenta cuenta={cuenta} setCuenta={(c) => { if (!c) pararRef.current = true; setCuenta(c); }} meter={(urls) => { pararRef.current = true; meter(urls); toast && toast(urls.length === 1 ? "A la cola: se baja con su descripción" : urls.length + " a la cola: se bajan de una en una con su descripción"); }}
        onMas={masCuenta} onTodas={todasCuenta} onParar={() => { pararRef.current = true; }} onEntrar={() => window.studioFS.igEntrar()} />}
      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)", marginTop: 4 }}>O PEGA ENLACES SUELTOS</div>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <span style={{ fontSize: 12.5, color: "var(--text-3)" }}>De dónde es:</span>
        {grupo(REDES, red, setRed)}
        {red === "auto" && detectadas.length > 0 && <span style={{ display: "flex", gap: 6 }}>{detectadas.map(r => <Pastilla key={r} red={r} />)}</span>}
      </div>
      <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={3}
        placeholder={red === "instagram" ? "https://www.instagram.com/reel/…" : red === "tiktok" ? "https://www.tiktok.com/@cuenta/video/…  o  https://www.tiktok.com/@cuenta" : red === "youtube" ? "https://www.youtube.com/watch?v=…" : "Enlaces de YouTube, Instagram o TikTok"}
        onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) anadir(); }}
        style={{ ...sel, width: "100%", resize: "vertical", fontFamily: "inherit", padding: "10px 12px" }} />
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        {grupo([["mp4", "MP4 (vídeo)"], ["mp3", "MP3 (solo audio)"]], formato, setFormato)}
        {formato === "mp4"
          ? <select value={altura} onChange={e => setAltura(Number(e.target.value))} style={sel}>{CALIDADES.map(([a, l]) => <option key={a} value={a}>{l}</option>)}</select>
          : <select value={kbps} onChange={e => setKbps(Number(e.target.value))} style={sel}>{KBPS.map(a => <option key={a} value={a}>{a} kbps</option>)}</select>}
        <select value={destino} onChange={e => setDestino(e.target.value)} style={{ ...sel, maxWidth: 280 }}>
          {destinos.map(([n, r]) => <option key={r} value={r}>{n}</option>)}
          {destino && !destinos.some(d => d[1] === destino) && <option value={destino}>{destino}</option>}
        </select>
        <button onClick={async () => { const c = await window.studioFS.ytElegirCarpeta(); if (c) setDestino(c); }} style={{ ...boton(false), padding: "7px 11px", fontSize: 12 }}>Otra carpeta…</button>
        <button onClick={() => window.studioFS.redesAbrir(destino)} style={{ ...boton(false), padding: "7px 11px", fontSize: 12 }}>Abrir carpeta</button>
        <button onClick={anadir} style={{ ...boton(true), marginLeft: "auto" }}>Descargar</button>
      </div>
      <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
        {formato === "mp4" && casilla(h264, setH264, "Pasar a H.264 (se abre en cualquier sitio)", "Instagram y TikTok dan el 1080p en VP9 o H.265: muchos programas y el RandomEditor no los abren bien")}
        {casilla(conTexto, setConTexto, "Guardar el texto de la publicación (.txt)", "Cuenta, fecha, enlace, el texto y la música, para volver a publicarlo")}
        {casilla(aDrive, setADrive, "Subir una copia a Drive para el móvil", "Para guardarla o compartirla desde el móvil; la copia de Drive se borra a los 30 días")}
      </div>
      <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Instagram y TikTok llegan como mucho a 1080p: si eliges 4K, baja la máxima que haya y te lo dice. Lo que bajes con «Subir una copia a Drive» sale en MDM Studio › Telepizza Jaén › Candidatos.</div>


      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {cola.length > 1 && cola.some(x => x.estado !== "bajando" && x.estado !== "espera") &&
          <button onClick={() => setCola(q => q.filter(x => x.estado === "bajando" || x.estado === "espera"))} style={{ alignSelf: "flex-end", fontSize: 12, color: "var(--text-3)" }}>Quitar los terminados</button>}
        {cola.map((x, i) => (
          <div key={i} style={{ padding: "10px 14px", border: "1px solid var(--border)", borderRadius: 12, background: "var(--bg-2)", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <Pastilla red={x.red} />
              <span style={{ fontSize: 11, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "var(--border)", color: "var(--text-2)" }}>
                {/foto/.test(x.calidad || "") ? x.calidad : x.formato === "mp4" ? "MP4 " + (x.calidad || (x.altura ? x.altura + "p" : "máxima")) : "MP3 " + x.kbps}</span>
              <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: "var(--text-2)", overflowWrap: "anywhere" }}>{x.titulo || (x.archivos && x.archivos[0] ? x.archivos[0].split(/[\\/]/).pop() : x.url)}</span>
              {x.estado === "bajando" && <button onClick={() => window.studioFS.redesCancelar()} style={{ ...boton(false, true), padding: "4px 10px", fontSize: 12 }}>Cancelar</button>}
              {x.estado === "hecho" && <button onClick={() => window.studioFS.redesAbrir(x.archivos[0])} style={{ ...boton(false), padding: "4px 10px", fontSize: 12, color: "#4ade80" }}>Mostrar</button>}
              {x.estado === "error" && <button onClick={() => { cambiar(i, { estado: "espera", texto: "En cola", error: null, aviso: null }); if (!activaRef.current) { setActiva(true); setTimeout(siguiente, 50); } }} style={{ ...boton(false), padding: "4px 10px", fontSize: 12 }}>Reintentar</button>}
              {x.estado !== "bajando" && <button onClick={() => setCola(q => q.filter((_, k) => k !== i))} title="Quitar de la lista" style={{ fontSize: 12, color: "var(--text-3)" }}>✕</button>}
            </div>
            <div style={{ fontSize: 12, color: x.estado === "error" ? "var(--red)" : x.estado === "hecho" ? "#4ade80" : "var(--text-3)" }}>
              {x.estado === "error" ? "No se pudo: " + (x.error || "error desconocido") : x.estado === "cancelado" ? "Cancelado" : x.estado === "hecho" ? (/foto/.test(x.calidad || "") ? "Listo: " + x.calidad : "Listo") + (x.archivos.some(r => /\.txt$/i.test(r)) ? " (con su .txt)" : "") : x.texto}
            </div>
            {x.aviso && <div style={{ fontSize: 12, color: "var(--gold)" }}>{x.aviso}</div>}
            {x.estado === "hecho" && x.descripcion != null && <Descripcion texto={x.descripcion} toast={toast} />}
            {x.drive && <div style={{ fontSize: 12, color: x.drive === "error" ? "var(--red)" : x.drive === "ok" ? "#4ade80" : "var(--text-3)" }}>
              {x.drive === "ok" ? "Copia en Drive para el móvil" : x.drive === "subiendo" ? "Subiendo la copia a Drive para el móvil…" : "No se pudo subir la copia a Drive: " + (x.driveError || "error")}</div>}
            {x.estado === "bajando" && <div style={{ height: 5, borderRadius: 3, background: "var(--border)", overflow: "hidden" }}>
              <div style={{ height: "100%", width: (x.marquesina ? 100 : x.pct || 0) + "%", background: "var(--gold)", opacity: x.marquesina ? .5 : 1, transition: "width .3s" }} /></div>}
          </div>
        ))}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 760 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>En Drive para el móvil</h3>
          <EstadoPC vivo={nube.vivo} />
        </div>
        <div style={{ fontSize: 12, color: "var(--text-3)" }}>Lo pedido desde el móvil (lo baja el Ordenador a sus Descargas de Telepizza Jaén) y lo bajado aquí. Drive borra cada copia a los 30 días; la del disco se queda.</div>
        <ListaNube nube={nube} enPC={true} toast={toast} meter={meter} />
      </div>
    </div>
  );
}

/** (4.113.0) La sesión de Instagram de este PC: entrar (su ventana, él pone la contraseña) o salir. */
function SesionInstagram({ ig }) {
  const dentro = !!(ig && ig.dentro);
  return <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 12, background: "var(--bg-2)", maxWidth: 720 }}>
    <Pastilla red="instagram" />
    <span style={{ flex: 1, minWidth: 200, fontSize: 12.5, color: dentro ? "var(--text-2)" : "var(--text-3)", lineHeight: 1.4 }}>
      {dentro ? "Sesión de Instagram abierta en este PC: puedes ver cuentas enteras y bajar con ella (despacio, para que Instagram no limite la cuenta)."
        : "Sin sesión de Instagram: los reels sueltos bajan, pero las cuentas enteras no se pueden ver. Entra con tu cuenta (la contraseña la pones tú en la ventana de Instagram; el Studio no la ve)."}</span>
    {dentro ? <button onClick={() => { if (confirm("¿Cerrar la sesión de Instagram en este PC?")) window.studioFS.igSalir(); }} style={{ ...boton(false), padding: "5px 11px", fontSize: 12 }}>Salir de Instagram</button>
      : <button onClick={() => window.studioFS.igEntrar()} style={{ ...boton(true), padding: "5px 12px", fontSize: 12 }}>Entrar en Instagram</button>}
  </div>;
}
/** (15-12, 4.122.0) Él: «que yo simplemente ponga el nombre del perfil y ya el perfil me salga… y que salgan todas las
 *  publicaciones para que yo seleccione la que quiera y se envíe a la cola». Nombre (o @nombre, o el enlace) + red. */
/* (15-12, 4.123.0) Él: «tiene que haber como un historial… en el historial que salga telepizza, yo le doy y automáticamente
   ya se me busca». Los perfiles que se han leído bien (o pedido, en el móvil), del más reciente al más viejo, 16 como mucho. */
const HIST = "rds_redes_perfiles_hist";
const nombreDeCuenta = (url) => { const m = String(url || "").match(/(?:instagram\.com\/|tiktok\.com\/@|youtube\.com\/@)([\w.\-]+)/i); return m ? m[1] : null; };
const leerHistorial = () => { try { const h = JSON.parse(localStorage.getItem(HIST) || "[]"); return Array.isArray(h) ? h.filter(x => x && x.red && x.nombre) : []; } catch (e) { return []; } };
function guardarHistorial(red, url) {
  const nombre = nombreDeCuenta(url); if (!red || !nombre) return;
  const h = [{ red, nombre }, ...leerHistorial().filter(x => !(x.red === red && x.nombre.toLowerCase() === nombre.toLowerCase()))].slice(0, 16);
  lsSet(HIST, JSON.stringify(h));
  try { window.dispatchEvent(new Event("rds-hist-perfiles")); } catch (e) {}
}

function BuscarPerfil({ onVer, movil }) {
  const [red, setRed] = useState(() => { const r = ls("rds_redes_perfil_red", "instagram"); return ["instagram", "tiktok", "youtube"].includes(r) ? r : "instagram"; });
  const [nombre, setNombre] = useState("");
  const [hist, setHist] = useState(leerHistorial);
  useEffect(() => { lsSet("rds_redes_perfil_red", red); }, [red]);
  useEffect(() => { const f = () => setHist(leerHistorial()); window.addEventListener("rds-hist-perfiles", f); return () => window.removeEventListener("rds-hist-perfiles", f); }, []);
  const ver = async () => { if (await onVer(red, nombre)) setNombre(""); };
  const quitar = (x) => { lsSet(HIST, JSON.stringify(leerHistorial().filter(y => !(y.red === x.red && y.nombre === x.nombre)))); setHist(leerHistorial()); };
  const ejemplo = red === "youtube" ? "nombre del canal" : "telepizza_es";
  return <div style={{ padding: "12px 14px", border: "1px solid var(--border)", borderRadius: 12, background: "var(--bg-2)", display: "flex", flexDirection: "column", gap: 10, maxWidth: 720 }}>
    <div style={{ fontSize: 13.5, fontWeight: 700 }}>Ver un perfil</div>
    <div role="group" style={{ display: "flex", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden", alignSelf: movil ? "stretch" : "flex-start" }}>
      {[["instagram", "Instagram"], ["tiktok", "TikTok"], ["youtube", "YouTube"]].map(([k, l]) => (
        <button key={k} onClick={() => setRed(k)} style={{ flex: movil ? 1 : "none", fontSize: 13, fontWeight: 600, padding: "8px 14px",
          color: red === k ? COLOR[k] : "var(--text-3)", background: red === k ? "rgba(212,175,55,0.12)" : "transparent" }}>{l}</button>))}
    </div>
    <div style={{ display: "flex", gap: 8 }}>
      <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", border: "1px solid var(--border)", borderRadius: 10, background: "var(--bg)", padding: "0 10px" }}>
        <span style={{ color: "var(--text-3)", fontSize: 14 }}>@</span>
        <input value={nombre} onChange={e => setNombre(e.target.value)} onKeyDown={e => { if (e.key === "Enter") ver(); }} placeholder={ejemplo}
          autoCapitalize="none" autoCorrect="off" spellCheck={false}
          style={{ flex: 1, minWidth: 0, fontSize: 14, padding: "9px 6px", border: "none", outline: "none", background: "transparent", color: "var(--text)" }} />
      </div>
      <button onClick={ver} style={{ ...boton(true), flex: "none", padding: "8px 16px" }}>Ver perfil</button>
    </div>
    {hist.length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <span style={{ fontSize: 11.5, fontWeight: 700, color: "var(--text-3)" }}>BUSCADOS ANTES</span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {hist.map(x => <span key={x.red + x.nombre} style={{ display: "inline-flex", alignItems: "center", border: "1px solid var(--border)", borderRadius: 999, background: "var(--bg)", overflow: "hidden" }}>
          <button onClick={() => { setRed(x.red); onVer(x.red, x.nombre); }} title={"Ver @" + x.nombre + " en " + NOMBRE[x.red]}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: movil ? "7px 4px 7px 11px" : "5px 4px 5px 10px", fontSize: 12.5, color: "var(--text)" }}>
            <span style={{ width: 7, height: 7, borderRadius: 4, background: COLOR[x.red], flex: "none" }} />@{x.nombre}</button>
          <button onClick={() => quitar(x)} title="Quitar del historial" aria-label={"Quitar @" + x.nombre + " del historial"} style={{ padding: movil ? "7px 10px 7px 6px" : "5px 9px 5px 5px", fontSize: 12, color: "var(--text-3)" }}>✕</button>
        </span>)}
      </div>
    </div>}
    <div style={{ fontSize: 11.5, color: "var(--text-3)", lineHeight: 1.4 }}>Salen sus publicaciones con su descripción: marca las que quieras y pulsa «Descargar». Van a la cola y se bajan de una en una, cada una con su descripción.{red === "instagram" ? " Instagram va despacio (unos segundos por cada 12) para que no limite tu cuenta." : ""}</div>
  </div>;
}

const TIPO_IG = { video: "Vídeo", foto: "Foto", carrusel: "Carrusel" };
/** (4.125.0) Vista previa antes de bajar: en el PC, una ventana del Studio con la publicación (Instagram con su sesión);
 *  en el móvil, el enlace (se abre en la app de Instagram o TikTok). Nada pasa por el servidor. */
const verPublicacion = (url) => {
  if (window.studioFS && window.studioFS.igVer) { window.studioFS.igVer(url); return; }
  try { window.open(url, "_blank", "noopener"); } catch (e) { location.href = url; }
};
const fechaPub = (f) => { if (!f) return ""; const d = typeof f === "number" ? new Date(f * 1000) : /^\d{8}$/.test(String(f)) ? new Date(String(f).replace(/(\d{4})(\d\d)(\d\d)/, "$1-$2-$3")) : new Date(f);
  return isNaN(d) ? "" : d.toLocaleDateString("es-ES", { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" }); };

function ListaCuenta({ cuenta, setCuenta, meter, onMas, onTodas, onParar, onEntrar }) {
  const caja = { padding: "12px 14px", border: "1px solid var(--border)", borderRadius: 12, background: "var(--bg-2)", display: "flex", flexDirection: "column", gap: 10 };
  if (cuenta.cargando) return <div style={caja}><span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Leyendo el perfil{/instagram/i.test(cuenta.url || "") ? " (despacio, para no forzar tu cuenta de Instagram)" : ""}…</span></div>;
  if (cuenta.error) return <div style={caja}><div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><span style={{ flex: 1, fontSize: 12.5, color: "var(--red)" }}>{cuenta.error}</span>
    {cuenta.instagram && onEntrar && /entra|caduc|sesi/i.test(cuenta.error) && <button onClick={onEntrar} style={{ ...boton(true), padding: "5px 12px", fontSize: 12 }}>Entrar en Instagram</button>}
    <button onClick={() => setCuenta(null)} style={{ fontSize: 12, color: "var(--text-3)" }}>✕</button></div></div>;
  const el = cuenta.elegidos;
  const poner = (s) => setCuenta({ ...cuenta, elegidos: s });
  const todos = el.size === cuenta.entradas.length;
  return (
    <div style={caja}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <Pastilla red={cuenta.red} />
        <span style={{ fontSize: 13.5, fontWeight: 700 }}>{cuenta.cuenta || "Cuenta"}</span>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>{cuenta.entradas.length} {cuenta.red === "instagram" ? "publicaciones" : "vídeos"} más recientes</span>
        <button onClick={() => poner(todos ? new Set() : new Set(cuenta.entradas.map(e => e.url)))} style={{ ...boton(false), padding: "4px 10px", fontSize: 12, marginLeft: "auto" }}>{todos ? "Ninguno" : "Elegir todos"}</button>
        <button disabled={!el.size} onClick={() => { meter(cuenta.entradas.filter(e => el.has(e.url)).map(e => e.url)); setCuenta(null); }}
          style={{ ...boton(true), padding: "5px 12px", fontSize: 12, opacity: el.size ? 1 : .5 }}>Descargar {el.size || ""}</button>
        <button onClick={() => setCuenta(null)} title="Cerrar" style={{ fontSize: 12, color: "var(--text-3)" }}>✕</button>
      </div>
      <div className="rs-rejilla-redes" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 10, maxHeight: 460, overflowY: "auto" }}>
        {cuenta.entradas.map(e => {
          const on = el.has(e.url);
          return (
            <div key={e.url} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <button onClick={() => { const s = new Set(el); on ? s.delete(e.url) : s.add(e.url); poner(s); }}
              style={{ display: "flex", flexDirection: "column", gap: 4, textAlign: "left", padding: 4, borderRadius: 10, border: "2px solid " + (on ? "var(--gold)" : "transparent"), background: on ? "rgba(212,175,55,0.08)" : "transparent" }}>
              <div style={{ position: "relative", width: "100%", aspectRatio: "9 / 16", borderRadius: 8, overflow: "hidden", background: "var(--border)" }}>
                {e.miniatura && <img src={e.miniatura} referrerPolicy="no-referrer" alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                {e.vistas != null && <span style={{ position: "absolute", left: 5, bottom: 5, fontSize: 11, fontWeight: 700, padding: "1px 6px", borderRadius: 6, background: "rgba(0,0,0,.65)", color: "#fff" }}>{miles(e.vistas)}</span>}
                {e.tipo && <span style={{ position: "absolute", left: 5, top: 5, fontSize: 10.5, fontWeight: 800, padding: "1px 6px", borderRadius: 6, background: "rgba(0,0,0,.65)", color: "#fff" }}>{TIPO_IG[e.tipo] || e.tipo}{e.tipo === "carrusel" && e.n > 1 ? " · " + e.n : ""}</span>}
                {on && <span style={{ position: "absolute", right: 5, top: 5, width: 20, height: 20, borderRadius: 10, background: "var(--gold)", color: "#000", fontSize: 13, fontWeight: 900, display: "grid", placeItems: "center" }}>✓</span>}
              </div>
              {e.fecha && cuenta.red === "instagram" && <span style={{ fontSize: 11, color: "var(--text-3)" }}>{fechaPub(e.fecha)}</span>}
              <span title={e.titulo} style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.25, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{e.titulo || (cuenta.red === "instagram" ? "Sin descripción" : "")}</span>
            </button>
            <button onClick={() => verPublicacion(e.url)} title="Verla en grande antes de bajarla" aria-label={"Ver " + (TIPO_IG[e.tipo] || "la publicación").toLowerCase() + " en grande"}
              style={{ ...boton(false), padding: "5px 8px", fontSize: 12, margin: "0 4px" }}>Ver</button>
            </div>);
        })}
      </div>
      {onMas && (cuenta.hayMas || cuenta.errorMas) && <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        {cuenta.todas
          ? <><span style={{ fontSize: 12, color: "var(--text-3)" }}>Cargando todas: van {cuenta.entradas.length} (despacio, para no forzar tu cuenta)…</span>
              <button onClick={onParar} style={{ ...boton(false), padding: "5px 12px", fontSize: 12 }}>Parar</button></>
          : cuenta.hayMas && <>
              <button disabled={cuenta.cargandoMas} onClick={onMas} style={{ ...boton(false), padding: "5px 12px", fontSize: 12 }}>{cuenta.cargandoMas ? "Cargando (despacio, para no forzar la cuenta)…" : "Cargar 12 más"}</button>
              {onTodas && !cuenta.cargandoMas && <button onClick={onTodas} style={{ ...boton(false), padding: "5px 12px", fontSize: 12 }}>Cargar todas</button>}</>}
        {cuenta.errorMas && <span style={{ fontSize: 12, color: "var(--red)" }}>{cuenta.errorMas}</span>}</div>}
    </div>);
}

/* ============================ (8-12, 4.60.0) DESDE EL MÓVIL ============================
   El móvil pide; lo baja el Ordenador (o el portátil si está apagado) y sube una copia a Drive; aquí se ve, se guarda en
   el móvil o se comparte, y se copia el texto de la publicación. En el PC la misma lista sale debajo del convertidor.
   Ver src/convertir_nube.js (la nube) y src/convertir_pc.js (lo que hace el PC). */
const EN_MARCHA = ["pendiente", "bajando", "subiendo"];
const fechaCorta = (iso) => { try { const d = new Date(iso); return d.getDate() + "/" + (d.getMonth() + 1); } catch (e) { return ""; } };
async function copiarTexto(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
  try { const a = document.createElement("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); const ok = document.execCommand("copy"); a.remove(); return ok; } catch (e) { return false; }
}

/** La lista de la nube: se pregunta solo la hora del último cambio (cada 4 s si algo se está bajando, si no cada 30 s)
 *  y se baja entera solo si cambió (la base de datos tiene un tope de tráfico). */
function useConvNube(activo) {
  const perfil = C.PERFIL_CONVERTIR;
  const [d, setD] = useState(null);
  const [vivo, setVivo] = useState(null);
  const [err, setErr] = useState(null);
  const fRef = useRef({ conv: null, vivo: null });
  const dRef = useRef(null); dRef.current = d;
  const enMarcha = () => !!(dRef.current && Object.values(dRef.current.items || {}).some(it => !it.quitar && EN_MARCHA.includes(it.estado)));
  const refrescar = async (forzar) => {
    try {
      const [fc, fv] = await Promise.all([C.fechaConv(perfil), C.fechaVivo(perfil)]);
      if (forzar || fc !== fRef.current.conv) { const x = await C.leerConv(perfil); fRef.current.conv = fc; setD(x); }
      if (forzar || fv !== fRef.current.vivo) { const v = await C.leerVivo(perfil); fRef.current.vivo = fv; setVivo(v); }
      setErr(null);
    } catch (e) { setErr((e && e.message) || String(e)); }
  };
  useEffect(() => {
    if (!activo) return;
    let t = null, sigue = true;
    const ciclo = async () => { if (!sigue) return; if (document.visibilityState === "visible") await refrescar(false); if (sigue) t = setTimeout(ciclo, enMarcha() ? 4000 : 30000); };
    refrescar(true).then(() => { if (sigue) t = setTimeout(ciclo, 4000); });
    const vis = () => { if (document.visibilityState === "visible") refrescar(false); };
    document.addEventListener("visibilitychange", vis);
    return () => { sigue = false; clearTimeout(t); document.removeEventListener("visibilitychange", vis); };
  }, [activo]);
  return { d, vivo, err, refrescar, setD };
}

function EstadoPC({ vivo }) {
  if (!vivo) return null;
  const pcs = C.pcsVivos(vivo), p = pcs.find(x => x.pref) || pcs[0];
  return <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: p ? "var(--text-2)" : "var(--gold)" }}>
    <i style={{ width: 8, height: 8, borderRadius: 4, flex: "none", background: p ? "#4ade80" : "var(--text-3)" }} />
    {p ? <span>Lo baja <b>{p.nombre}</b> (encendido)</span> : <span>Ningún PC encendido: lo bajará en cuanto se abra el Studio en uno</span>}
  </div>;
}

/** Una descarga de la lista de la nube. */
function TarjetaNube({ it, prog, enPC, quitar, reintentar, toast }) {
  const [mini, setMini] = useState(null);
  const [blobs, setBlobs] = useState(null);   // [File] ya bajados al móvil
  const [baja, setBaja] = useState(null);       // % mientras se baja al móvil
  useEffect(() => { let ok = true; if (it.mini) import("./editor_movil/medios_movil").then(M => M.urlDe(it.mini, "conv-" + it.mini + ".jpg")).then(u => ok && setMini(u)).catch(() => {}); return () => { ok = false; }; }, [it.mini]);
  const red = it.red && it.red !== "auto" ? it.red : redDe(it.url);
  const a = it.archivo, esAudio = a ? /^(mp3|m4a)$/.test(a.tipo) : it.formato === "mp3" && it.tipo !== "cuenta";
  // (4.61.0) una publicación de fotos trae varios archivos (fotos y, si el carrusel los lleva, vídeos)
  const lista = it.archivos && it.archivos.length ? it.archivos : a ? [a] : [];
  const esFotos = lista.some(x => /^(jpe?g|png|webp)$/.test(x.tipo));
  const nFotos = lista.filter(x => /^(jpe?g|png|webp)$/.test(x.tipo)).length;
  const mbTotal = Math.round(lista.reduce((t, x) => t + (Number(x.mb) || 0), 0) * 10) / 10;
  const tipoDe = (t) => ({ mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", m4a: "audio/mp4", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" })[t] || "application/octet-stream";
  const p = prog || {};
  const frac = it.estado === "listo" ? 1 : p.frac || 0;
  const bajarAlMovil = async () => {
    setBaja(0);
    try {
      const M = await import("./editor_movil/medios_movil");
      const fs_ = [];
      for (let i = 0; i < lista.length; i++) {
        const x = lista[i];
        const b = await M.bajarDeDrive(x.drive, x.nombre, (n, t) => setBaja(Math.round((i + (t ? n / t : 0)) / lista.length * 100)));
        fs_.push(new File([b], x.nombre, { type: tipoDe(x.tipo) }));
      }
      setBlobs(fs_);
    } catch (e) { toast && toast((e && e.message) || String(e)); }
    finally { setBaja(null); }
  };
  const guardar = async () => {
    try {
      // (todas de una vez: en el iPhone «Guardar N imágenes» las mete en Fotos)
      if (navigator.canShare && navigator.canShare({ files: blobs })) { await navigator.share({ files: blobs, title: it.titulo || blobs[0].name }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    for (const f of blobs) { const l = document.createElement("a"); l.href = URL.createObjectURL(f); l.download = f.name; document.body.appendChild(l); l.click(); l.remove(); }
    toast && toast(blobs.length > 1 ? blobs.length + " archivos descargados" : "Descargado");
  };
  const btn = { ...boton(false), padding: "7px 11px", fontSize: 12.5 };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: 10, border: "1px solid var(--border)", borderRadius: 12, background: "var(--bg-2)" }}>
    <div style={{ display: "flex", gap: 12 }}>
      <div style={{ width: 62, flex: "none", aspectRatio: esAudio ? "1 / 1" : esFotos ? "4 / 5" : "9 / 16", borderRadius: 8, overflow: "hidden", background: "var(--border)", alignSelf: "flex-start", display: "grid", placeItems: "center", color: "var(--text-3)", fontSize: 11, fontWeight: 800 }}>
        {mini ? <img src={mini} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : esAudio ? "MP3" : null}
      </div>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }}>
        <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <Pastilla red={red} />
          <span style={{ fontSize: 11, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "var(--border)", color: "var(--text-2)" }}>
            {it.tipo === "cuenta" ? "Cuenta" : esFotos ? (it.calidad || nFotos + " fotos") : it.formato === "mp3" ? "MP3 " + it.kbps : "MP4 " + (it.calidad || (it.altura ? it.altura + "p" : "máxima"))}</span>
          {it.de === "pc" && <span style={{ fontSize: 11, color: "var(--text-3)" }}>bajado en el PC</span>}
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.3, overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{it.titulo || it.url}</div>
        {(it.cuenta || it.publicado) && <div style={{ fontSize: 11.5, color: "var(--text-3)", overflowWrap: "anywhere" }}>{[it.cuenta, it.publicado].filter(Boolean).join(" · ")}</div>}
        {it.estado === "pendiente" && <div style={{ fontSize: 12, color: "var(--text-3)" }}>Pedido. Esperando a que el PC empiece…</div>}
        {(it.estado === "bajando" || it.estado === "subiendo") && <>
          <div style={{ fontSize: 12, color: "var(--text-3)" }}>{(p.paso || "Bajando") + (it.por ? " en " + it.por.nombre : "")}{frac ? " · " + Math.round(frac * 100) + " %" : ""}</div>
          <div style={{ height: 5, borderRadius: 3, background: "var(--border)", overflow: "hidden" }}><div style={{ height: "100%", width: Math.max(4, Math.round(frac * 100)) + "%", background: "var(--gold)", transition: "width .4s" }} /></div>
        </>}
        {it.estado === "error" && <div style={{ fontSize: 12, color: "var(--red)", overflowWrap: "anywhere" }}>No se pudo: {it.error || "error desconocido"}</div>}
        {it.aviso && it.estado === "listo" && <div style={{ fontSize: 11.5, color: "var(--gold)" }}>{it.aviso}</div>}
        {it.estado === "listo" && a && <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>
          {(mbTotal ? mbTotal + " MB · " : "") + (enPC ? "En el disco de " + ((it.por && it.por.nombre) || "el PC") + " y en Drive" : "Guardado en " + ((it.por && it.por.nombre) || "el PC")) + " · Drive lo borra el " + fechaCorta(new Date(C.caduca(it)).toISOString())}</div>}
        {baja != null && <div style={{ height: 5, borderRadius: 3, background: "var(--border)", overflow: "hidden" }}><div style={{ height: "100%", width: baja + "%", background: "#4ade80" }} /></div>}
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 2 }}>
          {it.estado === "listo" && a && !enPC && (blobs
            ? <button onClick={guardar} style={{ ...boton(true), padding: "7px 12px", fontSize: 12.5 }}>{esFotos ? (lista.length > 1 ? "Guardar las " + lista.length + (nFotos === lista.length ? " fotos" : "") : "Guardar la foto") : esAudio ? "Guardar el audio" : "Guardar en el móvil"}</button>
            : <button disabled={baja != null} onClick={bajarAlMovil} style={{ ...boton(true), padding: "7px 12px", fontSize: 12.5, opacity: baja != null ? .6 : 1 }}>{baja != null ? "Bajando " + baja + " %" : "Bajar al móvil"}</button>)}
          {it.estado === "error" && <button onClick={() => reintentar(it)} style={btn}>Reintentar</button>}
          <a href={it.url} target="_blank" rel="noreferrer" style={{ ...btn, textDecoration: "none" }}>Original</a>
          {it.estado !== "bajando" && it.estado !== "subiendo" && <button onClick={() => quitar(it)} style={{ ...btn, color: "var(--text-3)" }}>Quitar</button>}
        </div>
      </div>
    </div>
    {it.estado === "listo" && <Descripcion texto={it.texto} toast={toast} />}
    </div>);
}

/** (8-12, 4.62.0) La descripción de la publicación, escrita tal cual y con «Copiar descripción» para pegarla al
 *  resubir el vídeo (él: «vamos a hacer un copia y pega del vídeo con descripción incluida»). */
function Descripcion({ texto, toast }) {
  const [abierta, setAbierta] = useState(false);
  const [copiada, setCopiada] = useState(false);
  const t = String(texto || "").replace(/\r\n?/g, "\n").trim();
  if (!t) return <div style={{ fontSize: 12, color: "var(--text-3)" }}>Esta publicación no tiene descripción.</div>;
  const larga = t.length > 220 || t.split("\n").length > 4;
  const copiar = async () => {
    const ok = await copiarTexto(t);
    setCopiada(ok); toast && toast(ok ? "Descripción copiada" : "No se pudo copiar");
    if (ok) setTimeout(() => setCopiada(false), 2500);
  };
  return (
    <div style={{ border: "1px solid var(--border)", borderRadius: 10, padding: "8px 10px", background: "var(--bg)", display: "flex", flexDirection: "column", gap: 6 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{ fontSize: 11, fontWeight: 800, color: "var(--text-3)", letterSpacing: 0.3 }}>DESCRIPCIÓN</span>
        <button onClick={copiar} style={{ ...boton(!copiada), marginLeft: "auto", padding: "7px 12px", fontSize: 12.5, ...(copiada ? { color: "#4ade80", borderColor: "rgba(74,222,128,.5)" } : {}) }}>{copiada ? "Copiada" : "Copiar descripción"}</button>
      </div>
      <div style={{ fontSize: 13, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere", userSelect: "text", WebkitUserSelect: "text", color: "var(--text)",
        ...(larga && !abierta ? { maxHeight: 96, overflow: "hidden", WebkitMaskImage: "linear-gradient(#000 55%, transparent)", maskImage: "linear-gradient(#000 55%, transparent)" } : {}) }}>{t}</div>
      {larga && <button onClick={() => setAbierta(!abierta)} style={{ alignSelf: "flex-start", fontSize: 12.5, color: "var(--gold)" }}>{abierta ? "Ver menos" : "Ver entera"}</button>}
    </div>);
}

/** La cuenta leída por el PC: elegir vídeos y pedirlos. */
function CuentaNube({ it, meter, quitar }) {
  const [el, setEl] = useState(() => new Set());
  const pidio = useRef(false);
  if (it.estado !== "listo" || !it.lista) return null;
  // (al pedir, ListaCuenta también «cierra»: eso ya lo hace el pedido en el mismo cambio)
  return <ListaCuenta cuenta={{ ...it.lista, url: it.url, elegidos: el }} setCuenta={(x) => x ? setEl(x.elegidos) : !pidio.current && quitar(it)}
    meter={(urls) => { pidio.current = true; meter(urls, it); }} />;
}

/** La lista de lo pedido y lo que ya está en Drive (en el móvil y debajo del convertidor del PC). */
function ListaNube({ nube, enPC, toast, meter }) {
  const perfil = C.PERFIL_CONVERTIR;
  const { d, vivo, err, refrescar, setD } = nube;
  const quitarLocal = (id) => setD(x => x ? { ...x, items: Object.fromEntries(Object.entries(x.items).filter(([k]) => k !== id)) } : x);
  const quitar = async (it) => {
    quitarLocal(it.id);
    try {
      // (lo que aún no tiene copia en Drive se quita sin más; lo demás lo borra el PC de Drive)
      if (!(it.archivo && it.archivo.drive) && !it.mini) await C.cambiarConv(perfil, (x) => { delete x.items[it.id]; });
      else await C.cambiarItem(perfil, it.id, { quitar: true }, true);
    } catch (e) { toast && toast((e && e.message) || String(e)); refrescar(true); }
  };
  const reintentar = async (it) => {
    try { await C.cambiarItem(perfil, it.id, { estado: "pendiente", por: null, error: null, fecha: new Date().toISOString() }, true); refrescar(true); }
    catch (e) { toast && toast((e && e.message) || String(e)); }
  };
  if (!d) return err ? <div style={{ fontSize: 12.5, color: "var(--red)" }}>No se pudo leer la lista: {err}</div> : <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Cargando…</div>;
  const items = Object.values(d.items || {}).filter(it => !it.quitar).sort((a, b) => Date.parse(b.fecha || 0) - Date.parse(a.fecha || 0));
  const prog = (vivo && vivo.prog) || {};
  const cuentas = items.filter(it => it.tipo === "cuenta");
  const bajadas = items.filter(it => it.tipo !== "cuenta");
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      {err && <div style={{ fontSize: 12, color: "var(--red)" }}>{err}</div>}
      {cuentas.map(it => it.estado === "listo"
        ? <CuentaNube key={it.id} it={it} quitar={quitar}
            meter={(urls, c) => { if (enPC) { meter(urls); quitar(c); } else { quitarLocal(c.id); meter(urls, c.id); } }} />
        : <TarjetaNube key={it.id} it={{ ...it, titulo: it.titulo || "Leer la cuenta " + it.url }} prog={prog[it.id]} enPC={enPC} quitar={quitar} reintentar={reintentar} toast={toast} />)}
      {bajadas.map(it => <TarjetaNube key={it.id} it={it} prog={prog[it.id]} enPC={enPC} quitar={quitar} reintentar={reintentar} toast={toast} />)}
      {!items.length && <div style={{ fontSize: 12.5, color: "var(--text-3)", padding: "6px 2px" }}>{enPC ? "Aún no hay nada en Drive para el móvil." : "Aún no has pedido nada. Pega un enlace arriba."}</div>}
    </div>);
}

/** El convertidor en el móvil: pedir y ver. */
function ConvertidorMovil({ toast }) {
  const perfil = C.PERFIL_CONVERTIR;
  const nube = useConvNube(true);
  const [texto, setTexto] = useState("");
  const [red, setRed] = useState(() => ls("rds_redes_red", "auto"));
  const [formato, setFormato] = useState(() => ls("rds_redes_formato", "mp4"));
  const [altura, setAltura] = useState(() => Number(ls("rds_redes_altura", "1080")));
  const [kbps, setKbps] = useState(() => Number(ls("rds_redes_kbps", "192")));
  const [enviando, setEnviando] = useState(false);
  useEffect(() => { lsSet("rds_redes_red", red); lsSet("rds_redes_formato", formato); lsSet("rds_redes_altura", String(altura)); lsSet("rds_redes_kbps", String(kbps)); }, [red, formato, altura, kbps]);

  const enviar = async (lista, quitarId) => {
    setEnviando(true);
    try { await C.pedir(perfil, lista, quitarId); await nube.refrescar(true); return true; }
    catch (e) { toast && toast("No se pudo pedir: " + ((e && e.message) || e)); return false; }
    finally { setEnviando(false); }
  };
  const meter = (urls, quitarId) => enviar(urls.map(url => ({ tipo: "bajar", url, red: redDe(url) || red, formato, altura, kbps })), quitarId).then(ok => ok && toast && toast(urls.length > 1 ? urls.length + " vídeos pedidos" : "Pedido"));
  const convertir = async () => {
    const urls = [...new Set(texto.split(/\s+/).map(s => s.trim()).filter(s => /^https?:\/\//i.test(s)))];
    if (!urls.length) { toast && toast("Pega uno o varios enlaces"); return; }
    const raros = urls.filter(u => !redDe(u));
    if (raros.length) { toast && toast("Esto no es de YouTube, Instagram ni TikTok: " + raros[0]); return; }
    if (red !== "auto") { const otra = urls.find(u => redDe(u) !== red); if (otra) { toast && toast("Has elegido " + NOMBRE[red] + ", pero este enlace es de " + NOMBRE[redDe(otra)]); return; } }
    const lista = urls.map(u => esCuenta(u) ? { tipo: "cuenta", url: u, red: redDe(u) } : { tipo: "bajar", url: u, red: redDe(u), formato, altura, kbps });
    if (await enviar(lista)) { setTexto(""); toast && toast(lista.some(x => x.tipo === "cuenta") ? "Pedido: el PC lee la cuenta y te enseña sus vídeos" : "Pedido: lo baja el PC y te llega aquí"); }
  };
  const pegar = async () => { try { const t = await navigator.clipboard.readText(); if (t) setTexto(v => (v ? v.trim() + "\n" : "") + t.trim()); } catch (e) { toast && toast("Mantén pulsado el cuadro y pega"); } };

  const sel = { fontSize: 14, padding: "9px 10px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-2)", color: "var(--text)" };
  const grupo = (lista, valor, poner) => (
    <div role="group" style={{ display: "flex", border: "1px solid var(--border)", borderRadius: 10, overflow: "hidden" }}>
      {lista.map(([k, l]) => (
        <button key={k} onClick={() => poner(k)} style={{ flex: 1, fontSize: 13, fontWeight: 600, padding: "9px 6px", whiteSpace: "nowrap",
          color: valor === k ? (COLOR[k] || "var(--gold)") : "var(--text-3)", background: valor === k ? "rgba(212,175,55,0.12)" : "transparent" }}>{l}</button>))}
    </div>);
  return (
    <div className="fade-in" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <h2 className="titulo-vista" style={{ fontSize: 20, fontWeight: 700 }}>Convertidor</h2>
      <p style={{ fontSize: 12.5, color: "var(--text-2)", margin: 0 }}>Pega el enlace de un vídeo o una publicación de TikTok, Instagram o YouTube (o el de una cuenta de TikTok, o de Instagram si el PC tiene la sesión de Instagram abierta). Si la publicación es de fotos, baja todas a tamaño completo. Lo baja el Ordenador, lo guarda en su disco y te llega aquí para guardarlo o compartirlo, con el texto de la publicación.</p>
      <EstadoPC vivo={nube.vivo} />
      <BuscarPerfil movil onVer={async (r, n) => { const url = urlDePerfil(r, n); if (!url) { toast && toast("Escribe el nombre del perfil, por ejemplo telepizza_es"); return false; }
        const ok = await enviar([{ tipo: "cuenta", url, red: r }]); if (ok) guardarHistorial(r, url); if (ok) toast && toast("Pedido: el PC lee el perfil y te enseña sus publicaciones abajo"); return ok; }} />
      <div style={{ fontSize: 12, fontWeight: 700, color: "var(--text-3)", marginTop: 4 }}>O PEGA ENLACES SUELTOS</div>
      {grupo(REDES, red, setRed)}
      <textarea value={texto} onChange={e => setTexto(e.target.value)} rows={3} placeholder="https://www.tiktok.com/@cuenta/video/…"
        style={{ ...sel, width: "100%", resize: "vertical", fontFamily: "inherit", padding: "10px 12px", boxSizing: "border-box" }} />
      <div style={{ display: "flex", gap: 8 }}>
        <button onClick={pegar} style={{ ...boton(false), flex: "none" }}>Pegar</button>
        <div style={{ flex: 1 }}>{grupo([["mp4", "Vídeo"], ["mp3", "Solo audio"]], formato, setFormato)}</div>
      </div>
      {formato === "mp4"
        ? <select value={altura} onChange={e => setAltura(Number(e.target.value))} style={sel}>{CALIDADES.map(([a, l]) => <option key={a} value={a}>{l}</option>)}</select>
        : <select value={kbps} onChange={e => setKbps(Number(e.target.value))} style={sel}>{KBPS.map(a => <option key={a} value={a}>MP3 a {a} kbps</option>)}</select>}
      <button disabled={enviando} onClick={convertir} style={{ ...boton(true), padding: "12px 14px", fontSize: 15, opacity: enviando ? .6 : 1 }}>{enviando ? "Pidiendo…" : "Convertir"}</button>
      <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Instagram y TikTok llegan como mucho a 1080p. La copia del móvil se borra de Drive a los 30 días; la del Ordenador se queda.</div>
      <h3 style={{ fontSize: 15, fontWeight: 700, margin: "6px 0 0" }}>Tus descargas</h3>
      <ListaNube nube={nube} enPC={false} toast={toast} meter={meter} />
    </div>);
}
