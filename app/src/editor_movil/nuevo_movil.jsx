/* (22-12) CREAR UN VÍDEO DESDE EL MÓVIL. Él: «cuando quiera editar algo rápido con el móvil o crear algo rápido con el móvil,
 * que pueda hacerlo». Hasta ahora solo se podía empezar desde Brutos, con clips que ya estuvieran en Drive. Ahora: «Nuevo
 * vídeo» en la lista → se eligen vídeos del carrete, en su orden → se suben a Drive (los originales, a su calidad) → un PC de
 * casa los baja, hace el proyecto con ellos seguidos y se abre aquí solo.
 * Se suben por trozos: si se corta la conexión, sigue por donde iba. */
import React from "react";
import { cloudToken, driveToken, driveConectado, driveConectar } from "../datos";
import { tipoPerfil } from "../perfil_estado";
import { I } from "../editor/iconos";
const { useState, useRef, useEffect } = React;

const esEmpresa = (perfil) => ["negocio", "empresa"].includes(tipoPerfil(perfil));
/** ¿Puede este móvil subir a Drive en ese perfil? (un canal: con Drive conectado; una empresa: con su sesión) */
export const puedeSubir = (perfil) => esEmpresa(perfil) || driveConectado();
const token = async (perfil) => {
  const t = esEmpresa(perfil) ? await cloudToken() : driveConectado() ? await driveToken() : null;
  if (!t) throw new Error("Este móvil no tiene Drive conectado");
  return t;
};
const API = "https://www.googleapis.com/drive/v3/files";
const carpetas = {};
async function carpeta(tk, nombre, padre) {
  const k = padre + "/" + nombre;
  if (carpetas[k]) return carpetas[k];
  const h = { Authorization: "Bearer " + tk };
  const q = "name='" + nombre.replace(/\\/g, "\\\\").replace(/'/g, "\\'") + "' and mimeType='application/vnd.google-apps.folder' and trashed=false and '" + padre + "' in parents";
  const r = await fetch(API + "?supportsAllDrives=true&includeItemsFromAllDrives=true&fields=files(id)&q=" + encodeURIComponent(q), { headers: h });
  if (!r.ok) throw new Error("Drive " + r.status);
  const j = await r.json();
  if (j.files && j.files[0]) return (carpetas[k] = j.files[0].id);
  const c = await fetch(API + "?supportsAllDrives=true&fields=id", { method: "POST", headers: { ...h, "Content-Type": "application/json" }, body: JSON.stringify({ name: nombre, mimeType: "application/vnd.google-apps.folder", parents: [padre] }) });
  if (!c.ok) throw new Error(c.status === 403 ? "Drive no deja escribir con esta cuenta" : "Drive " + c.status);
  return (carpetas[k] = (await c.json()).id);
}
const poner = (url, cabeceras, cuerpo, alProg, parar) => new Promise((ok, mal) => {
  const x = new XMLHttpRequest(); x.open("PUT", url);
  for (const [k, v] of Object.entries(cabeceras)) x.setRequestHeader(k, v);
  if (x.upload && alProg) x.upload.onprogress = e => alProg(e.loaded);
  x.onload = () => ok({ estado: x.status, texto: x.responseText, rango: x.getResponseHeader("Range") });
  x.onerror = () => mal(new Error("Sin conexión")); x.ontimeout = x.onerror; x.timeout = 180000;
  if (parar) parar.f = () => { x.abort(); mal(new Error("Cancelado")); };
  x.send(cuerpo);
});
const TROZO = 8 * 1024 * 1024;
/** Sube un archivo del móvil a RandomStudio/<perfil> - .Movil/subidos. alProg(bytes). Devuelve { id, bytes }. */
export async function subirVideo(perfil, nombrePerfil, f, nombre, alProg, parar = {}) {
  let tk = await token(perfil);
  let padre = "root";
  for (const n of ["RandomStudio", (nombrePerfil || perfil) + " - .Movil", "subidos"]) padre = await carpeta(tk, n, padre);
  const tipo = f.type || "video/mp4";
  const r = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true&fields=id", { method: "POST",
    headers: { Authorization: "Bearer " + tk, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": tipo, "X-Upload-Content-Length": String(f.size) },
    body: JSON.stringify({ name: nombre, parents: [padre] }) });
  const url = r.headers.get("location");
  if (!r.ok || !url) throw new Error(r.status === 403 ? "No queda sitio en Drive o esta cuenta no puede subir" : "Drive " + r.status);
  let desde = 0, fallos = 0;
  while (desde < f.size) {
    if (parar.ya) throw new Error("Cancelado");
    const hasta = Math.min(f.size, desde + TROZO);
    try {
      const x = await poner(url, { "Content-Range": "bytes " + desde + "-" + (hasta - 1) + "/" + f.size }, f.slice(desde, hasta), n => alProg(desde + n), parar);
      if (x.estado === 200 || x.estado === 201) { alProg(f.size); return { id: JSON.parse(x.texto).id, bytes: f.size }; }
      if (x.estado !== 308) throw new Error("Drive " + x.estado);
      const m = /(\d+)$/.exec(x.rango || ""); desde = m ? Number(m[1]) + 1 : hasta; fallos = 0; alProg(desde);
    } catch (e) {
      if (parar.ya || ++fallos > 12) throw e;
      await new Promise(ok => setTimeout(ok, Math.min(20000, 1500 * fallos)));
      // (¿por dónde iba? Drive lo dice; si aún no hay red, se vuelve a intentar el mismo trozo)
      try { const q = await poner(url, { "Content-Range": "bytes */" + f.size }, null, null, parar);
        if (q.estado === 200 || q.estado === 201) return { id: JSON.parse(q.texto).id, bytes: f.size };
        const m = /(\d+)$/.exec(q.rango || ""); if (m) desde = Number(m[1]) + 1; } catch (y) {}
    }
  }
  throw new Error("La subida no terminó");
}

const mb = (b) => b >= 1e9 ? (b / 1e9).toFixed(1) + " GB" : Math.max(1, Math.round(b / 1e6)) + " MB";
const limpio = (n) => String(n || "").replace(/[<>:"/\\|?*]/g, "").replace(/\s+/g, " ").trim();

/** La hoja «Nuevo vídeo»: elegir, ordenar, poner nombre y subir. onCreado(id del pedido). */
export function NuevoVideo({ perfil, api, onCreado, onCerrar, toast }) {
  const [vs, setVs] = useState([]), [nombre, setNombre] = useState(""), [prog, setProg] = useState(null), [error, setError] = useState("");
  const [listo, setListo] = useState(() => (api.puedeSubir ? api.puedeSubir() : true));
  const inp = useRef(null), parar = useRef({}), hechos = useRef(new Map());
  const urls = useRef([]);
  useEffect(() => () => { urls.current.forEach(u => URL.revokeObjectURL(u)); }, []);
  // (la subida se corta si el móvil apaga la pantalla: se le pide que no, mientras dure)
  useEffect(() => { if (!prog || !navigator.wakeLock) return; let w = null, vivo = true;
    const pedir = () => navigator.wakeLock.request("screen").then(x => { if (vivo) w = x; else x.release(); }).catch(() => {});
    pedir(); const v = () => { if (document.visibilityState === "visible") pedir(); }; document.addEventListener("visibilitychange", v);
    return () => { vivo = false; document.removeEventListener("visibilitychange", v); if (w) w.release().catch(() => {}); }; }, [!!prog]);
  const elegir = (e) => { const l = [...(e.target.files || [])].filter(f => /^video\//.test(f.type) || /\.(mp4|mov|m4v|webm)$/i.test(f.name)); e.target.value = "";
    if (!l.length) return; setError("");
    setVs(v => [...v, ...l.map(f => { const u = URL.createObjectURL(f); urls.current.push(u); return { k: Math.random().toString(36).slice(2, 9), f, u }; })]); };
  const mover = (i, d) => setVs(v => { const n = [...v], j = i + d; if (j < 0 || j >= n.length) return v; [n[i], n[j]] = [n[j], n[i]]; return n; });
  const total = vs.reduce((s, x) => s + x.f.size, 0);
  const crear = async () => {
    setError(""); parar.current = {};
    const nom = limpio(nombre) || "Desde el móvil " + new Date().toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit" }).replace("/", "-") + " " + new Date().toTimeString().slice(0, 5).replace(":", ".");
    const dir = "Del móvil/" + nom + " " + Date.now().toString(36).slice(-4);
    const items = []; let antes = 0;
    setProg({ frac: 0, txt: "Empezando a subir" });
    try {
      for (let i = 0; i < vs.length; i++) {
        const x = vs[i], ext = (/\.[a-z0-9]{2,4}$/i.exec(x.f.name) || [".mp4"])[0], n = String(i + 1).padStart(2, "0") + " " + (limpio(x.f.name.replace(/\.[^.]+$/, "")) || "vídeo").slice(0, 50) + ext;
        // (si falló a mitad, los que ya subieron no se repiten)
        let r = hechos.current.get(x.k);
        if (!r) { r = await api.subirVideo(x.f, n, b => setProg({ frac: total ? (antes + b) / total : 0, txt: "Subiendo " + (i + 1) + " de " + vs.length + " · " + mb(antes + b) + " de " + mb(total) }), parar.current); hechos.current.set(x.k, r); }
        items.push({ id: r.id, bytes: r.bytes, rel: dir + "/" + n }); antes += x.f.size;
      }
      setProg({ frac: 1, txt: "Avisando al PC" });
      const id = await api.crearNuevo(nom, items);
      toast && toast("Subido. El PC está preparando «" + nom + "»: se abre aquí solo");
      onCreado(id);
    } catch (e) { setProg(null); if (!parar.current.ya) setError((e.message || String(e)) + ". Lo que ya había subido no se repite: vuelve a pulsar «Crear»."); }
  };
  const cancelar = () => { parar.current.ya = true; if (parar.current.f) parar.current.f(); setProg(null); };
  return (
    <div className="em-hoja-fondo">
      <div className="em-hoja">
        <div className="em-hoja-cab"><b>Nuevo vídeo</b><button className="em-ico" disabled={!!prog} onClick={onCerrar} aria-label="Cerrar">{I.cerrar}</button></div>
        {!listo ? <>
          <div className="em-hoja-txt">Para subir los vídeos hace falta conectar tu Google Drive en este móvil (solo una vez).</div>
          <button className="em-btn oro" onClick={() => driveConectar().then(() => setListo(true)).catch(e => setError(e.message || String(e)))}>Conectar Drive</button>
        </> : prog ? <div className="em-estado">
          <div>{prog.txt}</div>
          <div className="em-barra"><i style={{ width: Math.round(prog.frac * 100) + "%" }}/></div>
          <div className="em-hoja-txt">Deja esta pantalla abierta mientras sube. Si se corta la conexión, sigue por donde iba.</div>
          <button className="em-btn suave" onClick={cancelar}>Cancelar</button>
        </div> : <>
          <input ref={inp} type="file" accept="video/*" multiple style={{ display: "none" }} onChange={elegir}/>
          {!vs.length && <div className="em-hoja-txt">Elige uno o varios vídeos del móvil. Se suben a tu Drive con su calidad original y un PC de casa los junta, en este orden, en un proyecto que se abre aquí.</div>}
          {vs.length > 0 && <div className="nv-lista">{vs.map((x, i) => <div key={x.k} className="nv-fila">
            <video src={x.u + "#t=0.1"} muted playsInline preload="metadata"/>
            <div className="nv-datos"><b>{i + 1}. {x.f.name}</b><span>{mb(x.f.size)}</span></div>
            <button className="em-ico" disabled={!i} onClick={() => mover(i, -1)} aria-label="Subir en el orden">{ARRIBA}</button>
            <button className="em-ico" disabled={i === vs.length - 1} onClick={() => mover(i, 1)} aria-label="Bajar en el orden">{ABAJO}</button>
            <button className="em-ico" onClick={() => setVs(v => v.filter(y => y.k !== x.k))} aria-label="Quitar">{I.cerrar}</button>
          </div>)}</div>}
          <button className={"em-btn" + (vs.length ? "" : " oro")} onClick={() => inp.current && inp.current.click()}>{vs.length ? "Añadir más" : "Elegir vídeos"}</button>
          {vs.length > 0 && <>
            <input className="nv-nombre" value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Nombre del vídeo (si quieres)" maxLength={70}/>
            <button className="em-btn oro" onClick={crear}>Crear ({mb(total)})</button>
          </>}
        </>}
        {error && <div className="em-aviso mal">{error}</div>}
      </div>
    </div>);
}
const S = (d) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const ARRIBA = S(<path d="M6 15l6-6 6 6"/>), ABAJO = S(<path d="M6 9l6 6 6-6"/>);
export const ESTILOS_NUEVO = `
.nv-lista{display:flex;flex-direction:column;gap:8px;max-height:38dvh;overflow-y:auto}
.nv-fila{display:flex;align-items:center;gap:4px;background:var(--card);border:1px solid var(--border);border-radius:12px;padding:6px}
.nv-fila video{width:40px;height:62px;border-radius:7px;background:#000;object-fit:cover;flex:none}
.nv-datos{flex:1;min-width:0;padding:0 6px;font-size:13px}
.nv-datos b{display:block;font-weight:650;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nv-datos span{color:var(--text-3);font-size:12px}
.nv-nombre{width:100%;box-sizing:border-box;font-size:16px;padding:12px;border-radius:12px;border:1px solid var(--border-2);background:var(--bg);color:var(--text);-webkit-user-select:text;user-select:text}
.em-nuevo{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;border:1px dashed var(--border-gold);background:var(--gold-soft);color:var(--gold) !important;border-radius:14px;padding:14px;margin-bottom:10px;font-weight:750;font-size:15px}
.em-buscar{width:100%;box-sizing:border-box;font-size:16px;padding:10px 12px;border-radius:12px;border:1px solid var(--border);background:var(--card);color:var(--text);margin-bottom:10px;-webkit-user-select:text;user-select:text}
`;
