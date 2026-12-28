/* Los vídeos montados en el calendario (28-12): node tools/pruebas_terminados.mjs [datos.json]   (nada de red; con datos.json, repasa fichas de verdad) */
import { build } from "esbuild"; import fs from "fs"; import os from "os"; import path from "path"; import { pathToFileURL } from "url";
const sal = path.join(os.tmpdir(), "rs_prueba_terminados.mjs");
await build({ entryPoints: ["src/terminados_calendario.js"], bundle: true, format: "esm", platform: "node", outfile: sal, logLevel: "error", loader: { ".js": "jsx" },
  banner: { js: 'import { createRequire } from "module"; const require = createRequire(import.meta.url);' }, plugins: [{ name: "sin-red", setup(b) {
    b.onResolve({ filter: /^\.\/(datos|base)$/ }, (a) => ({ path: a.path, namespace: "falso" }));
    b.onLoad({ filter: /.*/, namespace: "falso" }, (a) => ({ contents: a.path === "./base" ? "let n=0; export const makeVideo=(x)=>({id:'n'+(++n),status:'idea',date:null,createdAt:Date.now(),checklist:[{id:'guion'},{id:'miniatura'}],...x});"
      : "export const ytAuthHeader=()=>({}), ytEnsureToken=async()=>{}, ytParseDuration=(x)=>+x, ytIsConnected=()=>globalThis.conYt, ytTokenValid=()=>true;" })); } }] });
const almacen = {}; globalThis.localStorage = { getItem: (k) => almacen[k] ?? null, setItem: (k, v) => { almacen[k] = String(v); }, removeItem: (k) => { delete almacen[k]; } };
let lista = [], subidas = [];
globalThis.window = { studioFS: { terminadosLista: async () => ({ ok: true, lista }) } };
globalThis.fetch = async (u) => ({ ok: true, json: async () => String(u).includes("/channels?") ? { items: [{ contentDetails: { relatedPlaylists: { uploads: "UU" } } }] }
  : String(u).includes("/playlistItems?") ? { items: subidas.map((s) => ({ contentDetails: { videoId: s.id } })) }
    : { items: subidas.map((s) => ({ id: s.id, snippet: { title: s.title, publishedAt: s.publishedAt }, status: { privacyStatus: s.privacyStatus || "private", publishAt: s.publishAt }, contentDetails: { duration: s.durationSec } })) } });
const M = await import(pathToFileURL(sal).href + "?" + Date.now());
let mal = 0; const ve = (n, c, x) => { console.log((c ? "bien  " : "MAL   ") + n + (c ? "" : " → " + JSON.stringify(x))); if (!c) mal++; };
const T = Date.now(), iso = (h) => new Date(T + h * 3600000).toISOString();
const arch = (nombre, dur, h = -2) => ({ id: nombre + ".mp4", nombre, video: "C:\\E\\" + nombre + "\\" + nombre + ".mp4", miniatura: "C:\\E\\" + nombre + "\\m.png", dur, fecha: T + h * 3600000 });
const sub = (id, title, durationSec, x) => ({ id, title, durationSec, publishedAt: iso(-1), publishAt: iso(48), ...x });
const fila = (nombre, videoId, estado = "programado") => ({ nombre, yt: videoId ? { videoId, estado, titulo: nombre, cuando: iso(48), subido: iso(-1) } : {} });
let videos; const pasar = async (o) => { const r = await M.recogerTerminados({ leer: () => ({ videos }), setVideos: (f) => { videos = f(videos); }, formats: {}, perfil: o.perfil || "p" + Math.random(), perfilNombre: "", forzarYt: true, ...o }); return r; };
globalThis.conYt = true;

// lo que pasó: «LA MENTE» (88 s) sin subir y «EL TREN» (88,8 s) recién programado
subidas = [sub("yTren", "EL TREN 🚂", 89)]; lista = [arch("LA MENTE 🤯", 88.3)]; videos = [];
await pasar({ registro: [fila("EL TREN 🚂", "yTren"), fila("LA MENTE 🤯", null)] });
ve("dura lo mismo que otro: se queda en Sin asignar", videos.length === 1 && !videos[0].youtubeId && videos[0].title === "LA MENTE 🤯" && !videos[0].date, videos);
await pasar({ registro: [fila("EL TREN 🚂", "yTren"), fila("LA MENTE 🤯", null)] });
ve("y al volver a mirar cada hora, también", videos.length === 1 && !videos[0].youtubeId, videos);
await pasar({ registro: [fila("LA MENTE 🤯", "yMente")] });
ve("cuando el registro dice cuál es el suyo, se casa", videos.length === 1 && videos[0].youtubeId === "yMente" && videos[0].status === "programado" && !!videos[0].date && /LA MENTE/.test(videos[0].archivoLocal), videos);
globalThis.conYt = false; lista = [arch("SOLO REGISTRO", 80)]; videos = [];
await pasar({ registro: [fila("SOLO REGISTRO", "yR")] }); ve("sin YouTube conectado, basta el registro", videos[0].youtubeId === "yR", videos); globalThis.conYt = true;
lista = [arch("SIN DATOS", 89)]; videos = []; await pasar({ registro: [] }); ve("registro aún sin cargar: nunca por la duración", !videos[0].youtubeId, videos);
lista = [arch("A MANO 😭", 60)]; subidas = [sub("yM", "A mano 🤯", 89)]; videos = []; await pasar({ registro: [fila("A MANO 😭", null)] }); ve("subido a mano con el mismo título: se casa", videos[0].youtubeId === "yM", videos);
// las fichas cruzadas se corrigen solas
const cruz = (x) => ({ id: "c", title: "EL TREN 🚂", youtubeId: "yTren", status: "programado", createdAt: T, archivoLocal: "C:\\E\\LA MENTE 🤯\\LA MENTE 🤯.mp4", terminado: "la mente 🤯|88", durationSec: 88, ...x });
lista = [arch("EL TREN 🚂", 88.8)]; videos = [cruz()]; await pasar({ registro: [fila("EL TREN 🚂", "yTren")] });
ve("cruzada, con el bueno aquí: se le pone", videos.length === 1 && /EL TREN/.test(videos[0].archivoLocal) && videos[0].durationSec === 89, videos);
lista = []; videos = [cruz()]; await pasar({ registro: [fila("EL TREN 🚂", "yTren")] }); ve("cruzada, sin el bueno: se queda sin archivo", videos[0].archivoLocal === null && videos[0].youtubeId === "yTren", videos);
const buena = cruz({ archivoLocal: "C:\\E\\EL TREN 🚂\\EL TREN 🚂.mp4", updatedAt: 5 }); videos = [buena]; await pasar({ registro: [fila("EL TREN 🚂", "yTren")] }); ve("una bien puesta no se toca", videos[0] === buena, videos);
const suelta = cruz({ id: "s", youtubeId: null, status: "edicion", date: null, title: "EL TREN 🚂", archivoLocal: buena.archivoLocal }); let fuera = [];
videos = [buena, suelta]; await pasar({ registro: [fila("EL TREN 🚂", "yTren")], quitarFicha: (id) => fuera.push(id) }); ve("repetida de una ya subida: a la papelera", fuera.join() === "s" && videos.length === 2, [fuera, videos]);
fuera = []; videos = [buena, { ...suelta, date: "2027-01-09" }]; await pasar({ registro: [fila("EL TREN 🚂", "yTren")], quitarFicha: (id) => fuera.push(id) }); ve("si él le puso día, no se quita", !fuera.length && videos.length === 2, fuera);
// los demás perfiles, como antes si no hay duda
lista = [arch("fallos sniper", 26.4)]; subidas = [sub("y1", "ERRORES que NO DEBES COMETER", 26)]; videos = []; await pasar({}); ve("otro título, una sola posible: se casa", videos[0].youtubeId === "y1", videos);
lista = [arch("clip uno", 12.1), arch("clip dos", 12.4)]; subidas = [sub("y1", "SOLO para SUSCRIPTORES", 12)]; videos = []; await pasar({}); ve("dos montados iguales y una subida: ninguno", videos.length === 2 && videos.every((v) => !v.youtubeId), videos);
lista = [arch("diferencia sniper katana", 12.1), arch("christmas winter cup", 12.4)]; subidas = [sub("y1", "JUGARÉ la CHRISTMAS WINTER CUP", 12), sub("y2", "DIFERENCIA entre SNIPER y KATANA", 12)]; videos = []; await pasar({});
ve("iguales de largo, pero el título lo dice", videos.length === 2 && videos.every((v) => (v.youtubeId === "y1") === /christmas/.test(v.archivoLocal)), videos);
lista = [arch("cumple", 45)]; subidas = [sub("y1", "Un SUSCRIPTOR me REGALÓ ESTO", 45)]; videos = [{ id: "i", youtubeId: "y1", title: "Un SUSCRIPTOR", status: "programado" }]; await pasar({}); ve("ya importada del canal: el archivo va a esa ficha", videos.length === 1 && /cumple/.test(videos[0].archivoLocal), videos);

if (process.argv[2]) {
  const d = JSON.parse(fs.readFileSync(process.argv[2], "utf8")), c = M.corregirCruces(d.videos, d.registro, [], () => "");
  console.log("\nfichas con archivo:", d.videos.length, "· cruzadas:", Object.keys(c).length);
  const usados = new Set(); let bien = 0, otro = [];
  for (const f of d.registro) { const u = M.casarConRegistro({ nombre: f.nombre, fecha: Date.parse(f.fecha) }, [], usados, d.registro); if ((u ? u.id : null) === ((f.yt || {}).videoId || null)) bien++; else otro.push(f.nombre + " " + (f.yt || {}).estado); }
  console.log("registro:", bien + " de " + d.registro.length + " dan su vídeo o ninguno", otro);
}
console.log(mal ? "\n" + mal + " MAL" : "\nTODO BIEN"); process.exit(mal ? 1 : 0);
