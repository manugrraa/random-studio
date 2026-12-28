/* (27-12, 4.193.0) El enlace con la app Maggi (<RandomStudio>\Maggi, programa aparte y solo en este equipo). Maggi escribe en
 * Maggi\datos\enlace.json el nombre de una tubería local, distinto en cada arranque; aquí nos conectamos y le pasamos:
 *  - la cuenta de Claude y la clave de la voz (viajan solo por la tubería, nunca a un archivo ni a un registro);
 *  - cómo van este ordenador y los demás (lo mismo que ya se publica para el móvil), para que sepa contestar «¿cómo va…?».
 *  - (28-12) cómo van los vídeos de cada negocio y canal, para sus tareas del día. Los junta la ventana principal
 *    (src/maggi_videos.js); aquí se le piden al conectar y cada 5 min, y solo pasan los campos de la lista.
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
    s.on("connect", () => { socket = s; mio = j.tubo; mandado = ""; claves(); if (ultimo) mandar({ tipo: "estado", estado: ultimo }); pedirVideos(); });
  } catch (e) {}
}
let ventana = null, pedido = 0;
const conMaggi = () => !!(socket && !socket.destroyed);
function pedirVideos() { try { if (conMaggi() && ventana && !ventana.isDestroyed()) { pedido = Date.now(); ventana.send("maggi-videos-pedir"); } } catch (e) {} }
ipcMain.on("maggi-videos-aqui", (e) => { ventana = e.sender; pedirVideos(); });
const t = (x, n) => String(x == null ? "" : x).slice(0, n);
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
