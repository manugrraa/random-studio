/* SOLO EN DESARROLLO (?diseno=1&brutos=1): Brutos de un negocio (Carental) con carpetas de montaje en cada paso, para
 * revisar la pantalla sin servidor ni Drive. Contesta a /api/datos (la copia «-brutos»), /api/acceso y a Drive. No entra en
 * la versión publicada. */
import { PERFILES, usarPerfilPuesto } from "./perfiles";
import { fijarTiposPerfil } from "./perfil_estado";

const lista = [
  { id: "reachit", nombre: "MDM", tipo: "empresa", activo: true },
  { id: "reachit-carental", nombre: "Carental", tipo: "negocio", padre: "reachit", activo: true },
];
PERFILES.splice(0, PERFILES.length, ...lista);
fijarTiposPerfil(lista);
usarPerfilPuesto("reachit-carental");
const tok = JSON.stringify({ access_token: "x", refresh_token: "y", expires_at: Date.now() + 36e5 });
for (const k of ["rds_yt_tokens", "perfil:reachit-carental:rds_yt_tokens", "perfil:reachit:rds_yt_tokens"]) try { localStorage.setItem(k, tok); } catch (e) {}

const h = (d) => new Date(Date.now() - d * 3600e3).toISOString();
const mon = (id, nombre, clips, extra) => ({ id, nombre, clips: Array.from({ length: clips }, (_, i) => "Grabación 12-12/IMG_" + id + i + ".MOV"), estado: "montado",
  cola: { montador: "pc1", terminado: h(30) }, resultado: { titulo: nombre, dur: 38, mp4: "C:\\Editados\\Carental\\" + nombre + "\\" + nombre + ".mp4", fecha: "2026-12-12 18:00" }, ...extra });
const est = {
  descartados: [], nombres: {}, drive: { id: "carpeta-brutos-xxxxx", nombre: "Carentallacarlota" },
  salida: { tipo: "drive", id: "salida-terminados-xx", nombre: "AA Terminados", desde: h(300) },
  montan: ["pc1"], equipos: { pc1: { nombre: "Ordenador", visto: h(0.05) } },
  carpetas: [
    mon("a1", "Coches Black Friday", 7, { video: { id: "v1xxxxxxxxxx", carpeta: "c1xxxxxxxxxx", en: "revisar" } }),
    mon("a2", "Respondiendo preguntas", 3, {}),
    mon("a3", "BMW Precio bajando", 1, { revisado: h(0.01), video: { id: "v3xxxxxxxxxx", carpeta: "c3xxxxxxxxxx", en: "revisar" } }),
    mon("a4", "Coches a la carta BMW GT", 6, { revisado: h(20), subido: h(20), video: { id: "v4xxxxxxxxxx", carpeta: "c4xxxxxxxxxx", en: "terminados" } }),
    mon("a5", "300€ al mes", 1, { revisado: h(200), subido: h(200), mdm_fase: "publicado", video: { id: "v5xxxxxxxxxx", carpeta: "c5xxxxxxxxxx", en: "terminados" } }),
    { id: "a6", nombre: "Audi A4 entregado", clips: ["Grabación 12-12/IMG_a60.MOV", "Grabación 12-12/IMG_a61.MOV"], estado: "en cola", cola: { pedido: h(0.2) } },
    { id: "a8", nombre: "Mercedes G revisado", clips: ["Grabación 12-12/IMG_a80.MOV"], estado: "montado", cola: { montador: "pc1", terminado: h(5) }, resultado: { titulo: "G", dur: 30, mp4: "C:\\x\\G.mp4" }, aprobado: h(-1), video: { id: "v8xxxxxxxxxx", carpeta: "c8xxxxxxxxxx", en: "revisar" } },
    { id: "a9", nombre: "Porsche revisado", clips: ["Grabación 12-12/IMG_a90.MOV"], estado: "montado", cola: { montador: "pc1", terminado: h(5) }, resultado: { titulo: "P", dur: 30, mp4: "C:\\x\\P.mp4" }, aprobado: h(-1), video: { id: "v9xxxxxxxxxx", carpeta: "c9xxxxxxxxxx", en: "revisar" } },
    { id: "a7", nombre: "Golf GTI llegada", clips: ["Grabación 12-12/IMG_a70.MOV"], estado: "nuevo", auto: { fecha: h(1), por_que: "Toma suelta de la llegada del Golf GTI, otro tema que el resto." } },
  ],
};
const json = (j) => new Response(JSON.stringify(j), { status: 200, headers: { "Content-Type": "application/json" } });
const fetch0 = window.fetch.bind(window);
window.fetch = async (url, op) => {
  const u = String(url);
  if (u.includes("/api/datos")) {
    if (op && op.method === "POST") { const b = JSON.parse(op.body || "{}"); if (String(b.code).endsWith("-brutos")) Object.assign(est, b.data); return json({ success: true }); }
    return json({ success: true, data: u.includes("-brutos") ? est : null });
  }
  if (u.includes("/api/")) return json({ success: true, videos: [], fases: null, dispositivo: { id: "pc1", estado: "aprobado", rol: "dueno" }, perfiles: lista });
  if (u.includes("googleapis.com")) return json({ files: [] });
  return fetch0(url, op);
};
