/* (29-12) El banner de RDeRandom: las piezas de su PSD y la subida a YouTube. El dibujo está en src/banner_dibujo.js.
 * channelBanners.insert sube la imagen y la pone en un solo paso. NUNCA channels.update: borraría la descripción y las palabras clave. */
const { ipcMain } = require("electron");
const fs = require("fs"), path = require("path"), https = require("https");
const DIR = path.join(__dirname, "banner");
const datos = (f, tipo) => "data:" + tipo + ";base64," + fs.readFileSync(path.join(DIR, f)).toString("base64");

ipcMain.handle("banner-piezas", () => ({ fondo: datos("fondo.png", "image/png"), barra: datos("barra.png", "image/png"),
  rayas: datos("rayas.png", "image/png"), letra: datos("LilitaOne-Regular.ttf", "font/ttf") }));

ipcMain.handle("banner-subir", async (e, { token, png, subs } = {}) => {
  const b = Buffer.from(png || []);
  if (!token) throw new Error("Falta la sesión de Google");
  if (b.length < 1000 || b.readUInt32BE(0) !== 0x89504e47 || b.readUInt32BE(16) !== 2048 || b.readUInt32BE(20) !== 1152) throw new Error("La imagen del banner no es válida");
  if (b.length > 6 * 1024 * 1024) throw new Error("La imagen pesa más de 6 MB");
  await new Promise((ok, mal) => {
    const req = https.request("https://www.googleapis.com/upload/youtube/v3/channelBanners/insert?uploadType=media", { method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "image/png", "Content-Length": b.length } }, res => {
      let t = ""; res.on("data", c => t += c);
      res.on("end", () => { if (res.statusCode >= 200 && res.statusCode < 300) return ok();
        let m = t.slice(0, 200); try { m = JSON.parse(t).error.message; } catch (x) {} mal(new Error("YouTube no lo ha aceptado (" + res.statusCode + "): " + m)); });
    });
    req.on("error", mal); req.setTimeout(60000, () => req.destroy(new Error("YouTube no responde"))); req.end(b);
  });
  try { require("./registro.cjs").anotar("banner", "banner del canal puesto con " + subs + " suscriptores"); } catch (x) {}
  return { ok: true };
});
