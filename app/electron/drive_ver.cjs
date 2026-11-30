/* 30-11 (4.18.0), él: «ver los vídeos desde RandomStudio sin tener que descargarlos y sin tener que ir a Drive».
 * Protocolo propio rsdrive://v/<idDeDrive>: el <video> de la app pide trozos (Range) y aquí se piden esos mismos
 * trozos a Drive con la sesión de Google del perfil. No se guarda nada en disco: es streaming, como en Drive.
 * El token lo pone la ventana (drive-ver-token) al abrir el reproductor y mientras está abierto (caduca en 1 h). */
const { app, protocol, ipcMain } = require("electron");

protocol.registerSchemesAsPrivileged([{ scheme: "rsdrive", privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, bypassCSP: true } }]);

let token = "";
ipcMain.handle("drive-ver-token", (e, t) => { if (t) token = String(t); return true; });

const PASAN = ["content-type", "content-length", "content-range", "accept-ranges", "last-modified", "etag"];

app.whenReady().then(() => {
  protocol.handle("rsdrive", async (req) => {
    const u = new URL(req.url);
    const id = (u.pathname.replace(/^\/+/, "") || "").replace(/[^A-Za-z0-9_-]/g, "");
    if (!id) return new Response("sin id", { status: 400 });
    if (!token) return new Response("sin sesión de Google", { status: 401 });
    const h = { Authorization: "Bearer " + token };
    const rango = req.headers.get("range");
    if (rango) h.Range = rango;
    try {
      const r = await fetch("https://www.googleapis.com/drive/v3/files/" + id + "?alt=media&supportsAllDrives=true", { headers: h });
      const cab = new Headers();
      for (const k of PASAN) { const v = r.headers.get(k); if (v) cab.set(k, v); }
      if (!cab.has("accept-ranges")) cab.set("accept-ranges", "bytes");
      if (!r.ok && r.status !== 206) {
        const txt = await r.text().catch(() => "");
        return new Response(txt || "Drive " + r.status, { status: r.status, headers: { "content-type": "text/plain" } });
      }
      return new Response(r.body, { status: r.status, headers: cab });
    } catch (e) {
      return new Response("sin conexión con Drive: " + e.message, { status: 502 });
    }
  });
});
