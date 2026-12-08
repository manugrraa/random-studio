import React from "react";
const { useState, useEffect, useRef } = React;
import { boton } from "./clon";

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
const RX = { youtube: /^https?:\/\/([a-z0-9-]+\.)?(youtube\.com|youtu\.be)\//i, instagram: /^https?:\/\/([a-z0-9-]+\.)?(instagram\.com|instagr\.am)\//i, tiktok: /^https?:\/\/([a-z0-9-]+\.)?tiktok\.com\//i };
export const redDe = (u) => Object.keys(RX).find(r => RX[r].test(u)) || null;
// una cuenta (no un vídeo suelto): TikTok @usuario sin /video/, o un canal o lista de YouTube
export const esCuenta = (u) => (/tiktok\.com\/@[^/?#]+\/?(\?|#|$)/i.test(u)) || /youtube\.com\/(@[^/?#]+|channel\/|c\/|user\/|playlist\?)/i.test(u) && !/watch\?|shorts\//i.test(u)
  || /instagram\.com\/(?!(p|reel|reels|tv|stories)\/)[^/?#]+\/?(reels\/?)?(\?|#|$)/i.test(u);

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

  useEffect(() => { lsSet("rds_redes_red", red); lsSet("rds_redes_formato", formato); lsSet("rds_redes_altura", String(altura)); lsSet("rds_redes_kbps", String(kbps));
    lsSet("rds_redes_h264", h264 ? "1" : "0"); lsSet("rds_redes_texto", conTexto ? "1" : "0"); if (destino) lsSet("rds_redes_destino", destino); }, [red, formato, altura, kbps, h264, conTexto, destino]);
  useEffect(() => { if (enPC) window.studioFS.redesDestinos().then(d => { setDestinos(d || []); if (!destino && d && d[0]) setDestino(d[0][1]); }); }, []);

  const actual = () => colaRef.current.findIndex(x => x.estado === "bajando");
  const cambiar = (i, c) => setCola(q => q.map((x, k) => k === i ? { ...x, ...c } : x));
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
        setTimeout(siguiente, 50);
      }
    });
  }, []);

  const meter = (urls) => {
    setCola(q => [...q, ...urls.map(url => ({ url, red: redDe(url), redElegida: red, formato, altura, kbps, h264, conTexto, destino, estado: "espera", texto: "En cola", pct: 0 }))]);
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
    if (r.error) { setCuenta({ error: r.error, url }); return; }
    setCuenta({ ...r, url, elegidos: new Set() });
  };

  if (!enPC) return <div className="fade-in"><h2 className="titulo-vista" style={{ fontSize: 20, fontWeight: 700, marginBottom: 12 }}>Convertidor</h2>
    <div style={{ padding: "18px 20px", border: "1px dashed var(--border)", borderRadius: 14, color: "var(--text-2)", fontSize: 13.5 }}>El convertidor funciona en el PC: ábrelo desde RandomStudio de escritorio.</div></div>;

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
          Pega enlaces de YouTube, Instagram o TikTok (uno por línea) y bájalos en vídeo o solo el audio. Si pegas el enlace de una cuenta de TikTok o de YouTube, te enseña sus últimos vídeos para elegir.
          Junto a cada vídeo se guarda un .txt con la cuenta, la fecha y el texto de la publicación.
        </p>
      </div>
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
      </div>
      <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>Instagram y TikTok llegan como mucho a 1080p: si eliges 4K, baja la máxima que haya y te lo dice. Instagram no deja ver una cuenta entera: pega el enlace de cada reel.</div>

      {cuenta && <ListaCuenta cuenta={cuenta} setCuenta={setCuenta} meter={meter} />}

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {cola.length > 1 && cola.some(x => x.estado !== "bajando" && x.estado !== "espera") &&
          <button onClick={() => setCola(q => q.filter(x => x.estado === "bajando" || x.estado === "espera"))} style={{ alignSelf: "flex-end", fontSize: 12, color: "var(--text-3)" }}>Quitar los terminados</button>}
        {cola.map((x, i) => (
          <div key={i} style={{ padding: "10px 14px", border: "1px solid var(--border)", borderRadius: 12, background: "var(--bg-2)", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
              <Pastilla red={x.red} />
              <span style={{ fontSize: 11, fontWeight: 800, padding: "2px 8px", borderRadius: 999, background: "var(--border)", color: "var(--text-2)" }}>
                {x.formato === "mp4" ? "MP4 " + (x.calidad || (x.altura ? x.altura + "p" : "máxima")) : "MP3 " + x.kbps}</span>
              <span style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: "var(--text-2)", overflowWrap: "anywhere" }}>{x.titulo || (x.archivos && x.archivos[0] ? x.archivos[0].split(/[\\/]/).pop() : x.url)}</span>
              {x.estado === "bajando" && <button onClick={() => window.studioFS.redesCancelar()} style={{ ...boton(false, true), padding: "4px 10px", fontSize: 12 }}>Cancelar</button>}
              {x.estado === "hecho" && <button onClick={() => window.studioFS.redesAbrir(x.archivos[0])} style={{ ...boton(false), padding: "4px 10px", fontSize: 12, color: "#4ade80" }}>Mostrar</button>}
              {x.estado === "error" && <button onClick={() => { cambiar(i, { estado: "espera", texto: "En cola", error: null, aviso: null }); if (!activaRef.current) { setActiva(true); setTimeout(siguiente, 50); } }} style={{ ...boton(false), padding: "4px 10px", fontSize: 12 }}>Reintentar</button>}
              {x.estado !== "bajando" && <button onClick={() => setCola(q => q.filter((_, k) => k !== i))} title="Quitar de la lista" style={{ fontSize: 12, color: "var(--text-3)" }}>✕</button>}
            </div>
            <div style={{ fontSize: 12, color: x.estado === "error" ? "var(--red)" : x.estado === "hecho" ? "#4ade80" : "var(--text-3)" }}>
              {x.estado === "error" ? "No se pudo: " + (x.error || "error desconocido") : x.estado === "cancelado" ? "Cancelado" : x.estado === "hecho" ? "Listo" + (x.archivos.length > 1 ? " (con su .txt)" : "") : x.texto}
            </div>
            {x.aviso && <div style={{ fontSize: 12, color: "var(--gold)" }}>{x.aviso}</div>}
            {x.estado === "bajando" && <div style={{ height: 5, borderRadius: 3, background: "var(--border)", overflow: "hidden" }}>
              <div style={{ height: "100%", width: (x.marquesina ? 100 : x.pct || 0) + "%", background: "var(--gold)", opacity: x.marquesina ? .5 : 1, transition: "width .3s" }} /></div>}
          </div>
        ))}
      </div>
    </div>
  );
}

function ListaCuenta({ cuenta, setCuenta, meter }) {
  const caja = { padding: "12px 14px", border: "1px solid var(--border)", borderRadius: 12, background: "var(--bg-2)", display: "flex", flexDirection: "column", gap: 10 };
  if (cuenta.cargando) return <div style={caja}><span style={{ fontSize: 12.5, color: "var(--text-3)" }}>Leyendo los vídeos de la cuenta…</span></div>;
  if (cuenta.error) return <div style={caja}><div style={{ display: "flex", gap: 10 }}><span style={{ flex: 1, fontSize: 12.5, color: "var(--red)" }}>{cuenta.error}</span>
    <button onClick={() => setCuenta(null)} style={{ fontSize: 12, color: "var(--text-3)" }}>✕</button></div></div>;
  const el = cuenta.elegidos;
  const poner = (s) => setCuenta({ ...cuenta, elegidos: s });
  const todos = el.size === cuenta.entradas.length;
  return (
    <div style={caja}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
        <Pastilla red={cuenta.red} />
        <span style={{ fontSize: 13.5, fontWeight: 700 }}>{cuenta.cuenta || "Cuenta"}</span>
        <span style={{ fontSize: 12, color: "var(--text-3)" }}>{cuenta.entradas.length} vídeos más recientes</span>
        <button onClick={() => poner(todos ? new Set() : new Set(cuenta.entradas.map(e => e.url)))} style={{ ...boton(false), padding: "4px 10px", fontSize: 12, marginLeft: "auto" }}>{todos ? "Ninguno" : "Elegir todos"}</button>
        <button disabled={!el.size} onClick={() => { meter(cuenta.entradas.filter(e => el.has(e.url)).map(e => e.url)); setCuenta(null); }}
          style={{ ...boton(true), padding: "5px 12px", fontSize: 12, opacity: el.size ? 1 : .5 }}>Descargar {el.size || ""}</button>
        <button onClick={() => setCuenta(null)} title="Cerrar" style={{ fontSize: 12, color: "var(--text-3)" }}>✕</button>
      </div>
      <div className="rs-rejilla-redes" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 10, maxHeight: 460, overflowY: "auto" }}>
        {cuenta.entradas.map(e => {
          const on = el.has(e.url);
          return (
            <button key={e.url} onClick={() => { const s = new Set(el); on ? s.delete(e.url) : s.add(e.url); poner(s); }}
              style={{ display: "flex", flexDirection: "column", gap: 4, textAlign: "left", padding: 4, borderRadius: 10, border: "2px solid " + (on ? "var(--gold)" : "transparent"), background: on ? "rgba(212,175,55,0.08)" : "transparent" }}>
              <div style={{ position: "relative", width: "100%", aspectRatio: "9 / 16", borderRadius: 8, overflow: "hidden", background: "var(--border)" }}>
                {e.miniatura && <img src={e.miniatura} referrerPolicy="no-referrer" alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
                {e.vistas != null && <span style={{ position: "absolute", left: 5, bottom: 5, fontSize: 11, fontWeight: 700, padding: "1px 6px", borderRadius: 6, background: "rgba(0,0,0,.65)", color: "#fff" }}>{miles(e.vistas)}</span>}
                {on && <span style={{ position: "absolute", right: 5, top: 5, width: 20, height: 20, borderRadius: 10, background: "var(--gold)", color: "#000", fontSize: 13, fontWeight: 900, display: "grid", placeItems: "center" }}>✓</span>}
              </div>
              <span style={{ fontSize: 11.5, color: "var(--text-2)", lineHeight: 1.25, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{e.titulo}</span>
            </button>);
        })}
      </div>
    </div>);
}
