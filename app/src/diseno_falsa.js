/* SOLO EN DESARROLLO (?diseno=1&datos=1): un calendario con vídeos, tareas y papelera de mentira, para revisar la interfaz (sobre todo a
 * 393×852) sin cuenta ni datos reales. No llega a la versión publicada (main.jsx lo importa detrás de import.meta.env.DEV). */
import { CHECKLIST_TEMPLATE, DEFAULT_FORMATS } from "./base";
const p2 = (n) => String(n).padStart(2, "0"), dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); };
const T = ["Me toca contra un HACKER en la final", "Diferencia entre un jugador y un Sniper Katana", "ABRO 50 cajas y me sale ESTO", "Mi primera ranked de la temporada… contra una rata", "1v1 con el suscriptor más nuevo del canal",
  "¿Merece la pena la skin nueva?", "Reto: no puedo hablar hasta ganar", "La jugada más absurda del torneo", "Regalo una equipación si ganas esta ronda", "Así se gana la Christmas Winter Cup", "El peor compañero que me ha tocado nunca", "Torneo de navidad en directo"];
const ESTADOS = ["programado", "programado", "edicion", "grabacion", "publicado", "publicado", "idea"], FORMATOS = Object.keys(DEFAULT_FORMATS);
const videos = Array.from({ length: 34 }, (_, i) => {
  const s = i < 22 ? ESTADOS[i % ESTADOS.length] : "idea", fecha = s === "idea" && i % 3 ? null : s === "publicado" ? dia(-1 - (i % 9)) : dia(i % 11);
  return { id: "vfalso" + i, title: T[i % T.length], format: i % 9 === 8 ? "" : FORMATOS[i % FORMATOS.length], type: i % 12 === 11 ? "directo" : i % 7 === 6 ? "video" : "short", status: s, date: fecha, time: ["14:00", "18:30", "22:00"][i % 3],
    checklist: CHECKLIST_TEMPLATE.map((c, k) => ({ ...c, done: s === "publicado" || k < i % 5 })), notes: i % 4 ? "" : "Empezar en la acción, sin saludo.", description: "", pinnedComment: "", createdAt: Date.now() - i * 3600000, updatedAt: Date.now() - i * 3600000,
    youtubeId: s === "publicado" ? "falso" + i : null, youtubeStatus: s === "publicado" ? "published" : null };
});
const tarea = (title, x) => ({ id: "t" + title, title, due: null, done: false, completedAt: null, createdAt: Date.now() - 86400000, updatedAt: Date.now(), ...x });
const taskLists = [
  { id: "lst_daily", name: "Tareas diarias", fixed: true, updatedAt: 1, tasks: [tarea("Responder comentarios", { limitTime: "20:00", lastPending: dia(0) }), tarea("Subir el Short del día", { lastPending: dia(-1) }), tarea("Mirar la gráfica de retención", { lastPending: dia(0) })] },
  { id: "lst_default", name: "Mis tareas", updatedAt: 1, tasks: [tarea("Pedir la miniatura del torneo", { urgent: true, due: dia(0) + "T19:00" }), tarea("Renovar el dominio"), tarea("Grabar la intro nueva", { due: dia(3) + "T10:00" }), tarea("Comprar pilas del micro", { done: true, completedAt: Date.now() })] },
  { id: "lst_2", name: "Ideas de directo", updatedAt: 1, tasks: [tarea("Torneo con suscriptores"), tarea("Ruleta de armas")] },
];
const daily = {}; for (let i = 0; i < 90; i++) daily[dia(-i)] = { views: 42000 + ((i * 7919) % 30000), rev: 9 + (i % 7) };
localStorage.setItem("rivals_studio_v1", JSON.stringify({ videos, formats: DEFAULT_FORMATS, trash: videos.slice(0, 3).map(v => ({ ...v, id: v.id + "x", deletedAt: Date.now() - 86400000 })), taskLists, tombstones: [], dailyArchive: {}, tagTemplates: [], promptTemplates: [],
  subHistory: Array.from({ length: 30 }, (_, i) => ({ t: Date.now() - (30 - i) * 86400000, s: 33000 + i * 47 })), goals: { cfg: { targetEur: 300, shortsPerDay: 3, updatedAt: 1 }, rpm: { value: 0.09, at: 1 }, daily, dailyAt: Date.now() }, savedAt: Date.now() }));
localStorage.setItem("rds_sync_mode", "manual");
/* (22-12, 4.181.0) &perfil=reachit-carental: el calendario de un negocio, con su MDM Studio de mentira (calendario_negocio.js) */
if (new URLSearchParams(location.search).get("perfil") === "reachit-carental") {
  const { PERFILES } = await import("./perfiles"), { fijarTiposPerfil } = await import("./perfil_estado");
  const ps = [{ id: "reachit", nombre: "MDM", tipo: "empresa", activo: true }, { id: "reachit-carental", nombre: "Carental", tipo: "negocio", padre: "reachit", activo: true }];
  PERFILES.push(...ps); fijarTiposPerfil(ps);
  const suyo = (id, title, x) => ({ id, title, format: "", type: "short", status: "edicion", date: null, time: "", checklist: CHECKLIST_TEMPLATE.map(c => ({ ...c, done: true })), notes: "", description: "", pinnedComment: "", createdAt: 1, updatedAt: 1,
    archivoLocal: "E:\\Vídeos RDR\\Editados\\Carental\\" + title + "\\" + title + ".mp4", ...x });
  localStorage.setItem("perfil:reachit-carental:rivals_studio_v1", JSON.stringify({ perfil: "reachit-carental", videos: [suyo("v163", "BMW y Mercedes"), suyo("v166", "Confusión"), suyo("v168", "Range Rover")], formats: DEFAULT_FORMATS, trash: [], taskLists: [], savedAt: Date.now() }));
  localStorage.setItem("perfil:reachit-carental:rds_sync_mode", "manual");
  let vs = [["a", "BMW: el precio bajando", "publicado", dia(-2)], ["b", "Coches Black Friday", "revisado", dia(0), "13:00"], ["c", "Mercedes A180", "montado", dia(2), "18:30"], ["d", "¿Cuánto crees que cuesta?", "idea", null]]
    .map(([id, titulo, fase, fecha, hora]) => ({ id, negocio: "reachit-carental", titulo, fase, fecha, hora: hora || null, tipo: "video" }));
  window.__llamadasMdm = [];
  window.__rmNubeFalsa = { mdm: async () => ({ videos: vs.filter(v => v.fecha), sin_dia: vs.filter(v => !v.fecha), negocios: [{ id: "reachit-carental", nombre: "Carental", color: "#22C55E" }] }) };
}
