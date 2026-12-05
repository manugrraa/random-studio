/* 30-11 (4.18.0), él: «ver los vídeos desde RandomStudio sin descargarlos y sin ir a Drive».
 * Reproductor de un vídeo de Drive en streaming: el <video> pide rsdrive://v/<id> y el proceso principal
 * (electron/drive_ver.cjs) trae de Drive solo los trozos que se ven, con la sesión de Google del perfil. */
import React, { useEffect, useState } from "react";
import { YT_BACKEND, cloudToken } from "./datos";
import { accesoApi } from "./seguridad";
import { cabeceraPerfil } from "./perfil_estado";

/* (5-12, él: «desde el móvil los vídeos en Drive no se pueden ver… desde el ordenador sí cargan») en la web (el móvil) no
 * hay proceso principal: el servidor da un enlace de ESE vídeo, cifrado y que caduca en 1 h (/api/acceso «ver_drive»), y
 * /api/drive/ver lo trae de Drive a trozos según se ve (sin bajarlo entero). */
async function enlaceWeb(driveId) {
  const t = await cloudToken();
  const j = await accesoApi(YT_BACKEND, "ver_drive", t, { id: driveId }, cabeceraPerfil()["X-Perfil"]);
  return j.url;
}

/** Pasa la sesión de Google al proceso principal (caduca en 1 h: se renueva mientras se ve). */
export async function verToken() {
  const fs = window.studioFS;
  if (!fs || !fs.driveVerToken) throw new Error("Esta versión no puede ver vídeos de Drive");
  const t = await cloudToken();
  await fs.driveVerToken(t);
  return t;
}

export default function VideoDrive({ driveId, poster, style }) {
  const [listo, setListo] = useState(false);
  const [web, setWeb] = useState(null);           // (5-12) el enlace del servidor, en el móvil
  const [error, setError] = useState("");
  const escritorio = !!(window.studioFS && window.studioFS.driveVerToken);
  useEffect(() => {
    let vivo = true;
    setListo(false); setError(""); setWeb(null);
    if (!escritorio) {
      enlaceWeb(driveId).then(u => { if (vivo) { setWeb(u); setListo(true); } }).catch(e => vivo && setError(e.message));
      return () => { vivo = false; };
    }
    verToken().then(() => vivo && setListo(true)).catch(e => vivo && setError(e.message));
    const cada = setInterval(() => { verToken().catch(() => {}); }, 10 * 60000);
    return () => { vivo = false; clearInterval(cada); };
  }, [driveId]);
  const caja = { maxHeight: "80vh", maxWidth: "90vw", borderRadius: 12, background: "#000", ...style };
  if (error) return (
    <div style={{ ...caja, padding: 24, display: "flex", flexDirection: "column", gap: 10, alignItems: "center", color: "#fff" }}>
      {poster && <img src={poster} referrerPolicy="no-referrer" alt="" style={{ maxHeight: "50vh", maxWidth: "80vw", borderRadius: 10 }} />}
      <div style={{ fontSize: 13 }}>No se ha podido cargar: {error}</div>
      <button onClick={() => window.open("https://drive.google.com/file/d/" + driveId + "/view", "_blank")} style={{ padding: "6px 12px", borderRadius: 8, fontWeight: 700 }}>Abrirlo en Drive</button>
    </div>);
  if (!listo) return <div style={{ ...caja, width: 320, height: 200, display: "flex", alignItems: "center", justifyContent: "center", color: "#aaa" }}>Cargando…</div>;
  return <video key={driveId} src={web || ("rsdrive://v/" + driveId)} poster={poster || undefined} controls autoPlay playsInline preload="metadata"
    onError={() => setError("Drive no lo deja reproducir (puede que aún lo esté procesando o que no sea un vídeo compatible)")}
    style={caja} />;
}
