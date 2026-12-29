/* (27-12, 4.193.0) El enlace con la app Maggi (<RandomStudio>\Maggi, programa aparte y solo en este equipo). Maggi escribe en
 * Maggi\datos\enlace.json el nombre de una tubería local, distinto en cada arranque; aquí nos conectamos y le pasamos:
 *  - la cuenta de Claude y la clave de la voz (viajan solo por la tubería, nunca a un archivo ni a un registro);
 *  - cómo van este ordenador y los demás (lo mismo que ya se publica para el móvil), para que sepa contestar «¿cómo va…?».
 *  - (28-12) cómo van los vídeos de cada negocio y canal, para sus tareas del día. Los junta la ventana principal
 *    (src/maggi_videos.js); aquí se le piden al conectar y cada 5 min, y solo pasan los campos de la lista.
 *  - (29-12) la clave de Google Maps de MDM, para que busque negocios. Y al revés, lo ÚNICO que se le acepta: una tanda de
 *    negocios para apuntar en Captación (prospectos_guardar). Los guarda la ventana principal (src/maggi_prospectos.js).
 * Si Maggi no está, no hace nada. Solo el Studio principal (no RandomEditor, Food…) la llama: lo carga main.cjs. */
const { app, ipcMain } = require("electron");
const fs = require("fs"), path = require("path"), net = require("net");

const raiz = () => app.isPackaged ? path.dirname(path.dirname(app.getPath("exe"))) : path.resolve(__dirname, "..", "..", "..");
let socket = null, mio = "", ultimo = null, mandado = "";

const corto = (d) => d && {
  version: d.version, visto: d.ts ? new Date(d.ts).toLocaleString("es-ES") : null, historia_en_marcha: d.tarea ? { titulo: d.tarea.titulo, etapa: d.tarea.etapa, paso: d.tarea.paso, plano: d.tarea.render && d.tarea.render.plano, de: d.tarea.render && d.tarea.render.total } : null,
  de_fondo: d.fondo ? { titulo: d.fondo.titulo, etapa: d.fondo.etapa } : null, ligeras: (d.ligeras || []).map(x => ({ titulo: x.titulo, etapa: x.etapa })), pensando_ideas: !!d.generandoIdeas, disponible: d.disponible,
  problemas: d.capacidad ? [d.capacidad.claudeError, d.capacidad.fishError, d.capacidad.elevenError].filter(Boolean) : [], ultimo_fallo: d.ultimoFallo || null,
  uso_claude: d.claudeUso && d.claudeUso.ok ? { cinco_horas: d.claudeUso.cinco, semana: d.claudeUso.semana } : null,
};
const mandar = (o) => { if (socket && !socket.destroyed) socket.write(JSON.stringify(o) + "\n"); };
function claves() {
  const C = require("./claude.cjs"), perfil = require("./carpetas.cjs").perfilPrincipal();
  const e = C.entornoClaude({}, undefined, perfil), fish = require("./historias.cjs").claveFish();
  const f = (e.CLAUDE_CODE_OAUTH_TOKEN || "") + "|" + fish;
  if (f === mandado) return; mandado = f;
  mandar({ tipo: "claves", claude: e.CLAUDE_CODE_OAUTH_TOKEN || "", cuenta: e.RS_CLAUDE_CUENTA || "", fish });
}
function mirar() {
  try {
    if (socket && !socket.destroyed) { claves(); return; }
    const j = JSON.parse(fs.readFileSync(path.join(raiz(), "Maggi", "datos", "enlace.json"), "utf8"));
    if (!/^(\\\\\.\\pipe\\maggi-[0-9a-f]{24}|\/.*\/maggi-[0-9a-f]{24}\.sock)$/.test(j.tubo || "")) return;
    const s = net.connect(j.tubo);
    s.on("error", () => {}); s.on("close", () => { if (socket === s) socket = null; });
    escuchar(s);
    s.on("connect", () => { socket = s; mio = j.tubo; mandado = ""; claves(); if (claveG != null) mandar({ tipo: "google", clave: claveG }); pedirGoogle(); if (ultimo) mandar({ tipo: "estado", estado: ultimo }); pedirVideos(); });
  } catch (e) {}
}
let ventana = null, pedido = 0;
const conMaggi = () => !!(socket && !socket.destroyed);
function pedirVideos() { try { if (conMaggi() && ventana && !ventana.isDestroyed()) { pedido = Date.now(); ventana.send("maggi-videos-pedir"); } } catch (e) {} }
ipcMain.on("maggi-videos-aqui", (e) => { ventana = e.sender; pedirVideos(); pedirGoogle(); });
const t = (x, n) => String(x == null ? "" : x).slice(0, n);
/* ---- (29-12) la clave de Google Maps: al conectar y cada 30 min; a Maggi solo va si es otra. Nunca a un archivo ni al registro. */
let claveG = null, pedidoG = 0;
function pedirGoogle() { try { if (conMaggi() && ventana && !ventana.isDestroyed()) { pedidoG = Date.now(); ventana.send("maggi-google-pedir"); } } catch (e) {} }
ipcMain.on("maggi-google", (e, c) => {
  if (e.sender !== ventana || typeof c !== "string" || (c && !/^AIza[0-9A-Za-z_-]{30,45}$/.test(c)) || c === claveG) return;
  claveG = c; mandar({ tipo: "google", clave: c });
});
setInterval(() => { if (Date.now() - pedidoG > 30 * 60000 - 5000) pedirGoogle(); }, 60000).unref?.();
/* ---- (29-12) lo que llega de Maggi: líneas de JSON; solo prospectos_guardar, con sus campos y sus largos. De una en una. */
const CAMPOS = { place_id: 300, nombre: 80, tipo: 40, direccion: 160, cp: 5, ciudad: 60, telefono: 40, web: 200, instagram: 200, tiktok: 200 };
let tanda = null;                                   // { id, reloj }
const acabar = (id, r) => { if (tanda && tanda.id === id) { clearTimeout(tanda.reloj); tanda = null; } mandar({ tipo: "prospectos_guardados", id, ...r }); };
function recibir(linea) {
  let o; try { o = JSON.parse(linea); } catch (e) { return; }
  if (!o || o.tipo !== "prospectos_guardar" || typeof o.id !== "string" || !/^[0-9a-f]{4,64}$/i.test(o.id)) return;
  const id = o.id, no = (error) => mandar({ tipo: "prospectos_guardados", id, error });
  if (tanda) { if (tanda.id !== id) no("Todavía estoy apuntando los de antes: prueba en un momento."); return; }
  if (!Array.isArray(o.lista) || !o.lista.length || o.lista.length > 100) return no("La tanda tiene que llevar entre 1 y 100 negocios.");
  if (!ventana || ventana.isDestroyed()) return no("Abre RandomStudio para poder apuntarlos.");
  const lista = o.lista.map(x => { const p = {}; if (!x || typeof x !== "object") return p;
    for (const k of Object.keys(CAMPOS)) if (typeof x[k] === "string" && x[k].trim()) p[k] = t(x[k].trim(), CAMPOS[k]);
    if (Number.isFinite(x.lat) && Number.isFinite(x.lon)) { p.lat = x.lat; p.lon = x.lon; }
    return p; });
  tanda = { id, reloj: setTimeout(() => acabar(id, { error: "RandomStudio ha tardado demasiado: puede que falten algunos." }), 20 * 60000) };
  try { ventana.send("maggi-prospectos", { id, lista }); } catch (e) { acabar(id, { error: "Abre RandomStudio para poder apuntarlos." }); }
}
function escuchar(s) {
  let resto = ""; s.setEncoding("utf8");
  s.on("data", (d) => { resto += d; const l = resto.split("\n"); resto = l.pop(); if (resto.length > 1e6) { s.destroy(); return; } for (const x of l) if (x.trim() && x.length <= 1e6) recibir(x); });
}
ipcMain.on("maggi-prospectos-va", (e, d) => {
  if (e.sender !== ventana || !tanda || !d || d.id !== tanda.id) return;
  const n = (x) => Math.max(0, Math.min(100, Math.floor(+x) || 0));
  if (!d.fin) return mandar({ tipo: "prospectos_van", id: d.id, hechos: n(d.hechos), de: n(d.de) });
  acabar(d.id, d.error ? { error: t(d.error, 200) } : { nuevos: n(d.nuevos), ya: n(d.ya), fallos: (d.fallos || []).slice(0, 100).map(f => ({ nombre: t(f.nombre, 80), error: t(f.error, 160) })) });
});
ipcMain.on("maggi-videos", (e, l) => {
  try {
    if (e.sender !== ventana || !Array.isArray(l)) return;
    const negocios = l.slice(0, 20).map(g => ({ perfil: t(g.perfil, 60), nombre: t(g.nombre, 80), ...(Array.isArray(g.videos)
      ? { videos: g.videos.slice(0, 600).map(v => ({ id: t(v.id, 60), titulo: t(v.titulo, 200), fase: t(v.fase, 20), fecha: v.fecha ? t(v.fecha, 10) : null, hora: t(v.hora, 5), tipo: v.tipo === "foto" ? "foto" : "video" })) }
      : { error: t(g.error || "sin datos", 120) }) }));
    if (negocios.length) mandar({ tipo: "videos", negocios });
  } catch (x) {}
});
setInterval(() => { if (Date.now() - pedido > 5 * 60000 - 5000) pedirVideos(); }, 60000).unref?.();
ipcMain.on("maggi-estado", (e, d) => {
  try { ultimo = { este_portatil: corto(d.yo), otros: (d.otros || []).map(o => ({ nombre: o.nombre, en_linea: !!o.en_linea, ...corto(o) })) }; mandar({ tipo: "estado", estado: ultimo }); } catch (x) {}
});
if (process.platform === "win32" || process.platform === "darwin") { setTimeout(mirar, 4000).unref?.(); setInterval(mirar, 15000).unref?.(); }
