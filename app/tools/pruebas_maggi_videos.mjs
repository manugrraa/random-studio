/* El estado de los vídeos que se manda a Maggi (28-12): node tools/pruebas_maggi_videos.mjs   (nube, Electron y Maggi de mentira) */
import { createRequire } from "module"; import net from "net"; import fs from "fs"; import os from "os"; import path from "path"; import crypto from "crypto";
const eventos = {}, enviado = [];
globalThis.window = { studioFS: null, addEventListener: (n, f) => { eventos[n] = f; } };
const M = await import("../src/maggi_videos.js");
let mal = 0; const ve = (n, c, x) => { console.log((c ? "bien  " : "MAL   ") + n + (c ? "" : " → " + JSON.stringify(x))); if (!c) mal++; };
const T = new Date(2026, 11, 28, 20, 0).getTime();
ve("14 días atrás y adelante", M.rango(T).join() === "2026-12-14,2027-01-11", M.rango(T));
ve("con el cambio de hora no se salta un día", M.rango(new Date(2026, 2, 28, 23, 30).getTime()).join() === "2026-03-14,2026-04-11");
const v = (id, status, date, x) => ({ id, title: "T " + id, status, date, time: "20:00", notes: "SECRETO", script: "SECRETO", youtubeUrl: "SECRETO", ...x });
const canal = [v("a", "edicion", "2026-12-28"), v("b", "publicado", "2026-12-14"), v("c", "publicado", "2026-12-13"), v("d", "idea", ""), v("e", "publicado", null), v("f", "programado", "2027-01-11"), v("g", "programado", "2027-01-12"),
  v("h", "grabacion", undefined, { time: undefined }), v("i", "edicion", "2026-12-28", { archivoLocal: "E:\\x\\Vídeo.exportando.mp4" }), v("j", "raro", "2026-12-28"), null];
let l = M.deCanal(canal, T);
ve("qué entra y en qué orden", l.map(x => x.id).join() === "b,a,f,h,d" || l.map(x => x.id).join() === "b,a,f,d,h", l);
ve("fases de los canales", l.find(x => x.id === "a").fase === "montado" && l.find(x => x.id === "h").fase === "grabado");
ve("sin día: null y hora vacía", l.find(x => x.id === "h").fecha === null && l.find(x => x.id === "h").hora === "");
ve("solo los campos pactados", l.every(x => Object.keys(x).join() === "id,titulo,fase,fecha,hora,tipo") && !JSON.stringify(l).includes("SECRETO"));
ve("600 como mucho, y no se cae ninguno con día", (() => { const g = M.deCanal([...Array.from({ length: 900 }, (_, i) => v("s" + i, "idea", "")), v("hoy", "edicion", "2026-12-28")], T); return g.length === 600 && g[0].id === "hoy"; })());
const n = { mdm: 0, fecha: 0, leer: 0 }; let marca = 5, cae = false;
const N = { leerMdm: async () => { n.mdm++; if (cae) throw new Error("Falta la sesión de Google de MDM en este equipo"); return { negocios: [{ id: "reachit-carental", nombre: "Carental" }, { id: "nuevo", nombre: "Reformas" }, { id: "rderandom", nombre: "R", canal: true }],
    videos: [{ id: "m1", negocio: "reachit-carental", titulo: "Audi", fase: "subido", fecha: "2026-12-28", hora: "20:00:00", tipo: "foto" }], sin_dia: [{ id: "m2", negocio: "reachit-carental", titulo: "BMW", fase: "grabado", fecha: null, hora: null }] }; },
  fechaPerfil: async () => { n.fecha++; return marca; }, leerPerfil: async (p) => { n.leer++; if (p === "randomhistorias") throw new Error("Error 403"); return { videos: canal }; } };
let r = await M.reunir(N, T); const de = (p) => r.find(x => x.perfil === p);
ve("Carental, tal cual", de("reachit-carental").videos.map(x => x.fase + x.hora + x.tipo).join() === "subido20:00foto,grabadovideo", de("reachit-carental"));
ve("un negocio nuevo también va; los canales de MDM, no dos veces", !!de("nuevo") && r.filter(x => x.perfil === "rderandom").length === 1);
ve("lo que falla: error y sin «videos»", de("randomhistorias").error === "Error 403" && !("videos" in de("randomhistorias")) && !!de("reachit-telepizzajaen").error);
n.leer = 0; await M.reunir(N, T); ve("sin cambios no se baja RDeRandom otra vez", n.leer === 1, n);          // (1 = RandomHistorias, que falló)
marca = 6; n.leer = 0; await M.reunir(N, T); ve("con cambios, sí", n.leer === 2, n);
cae = true; r = await M.reunir(N, T); ve("sin sesión de MDM: lo dice y los canales siguen", /sesión/.test(de("reachit-carental").error) && de("rderandom").videos.length === 5); cae = false;
M.videosAbiertos("rderandom", [v("z", "edicion", "2026-12-28")]); n.fecha = 0; r = await M.reunir(N, T); ve("el perfil abierto sale de memoria", de("rderandom").videos[0].id === "z" && n.fecha === 1);

// (4.194.2) sin perfil abierto, los canales se leen con la sesión de trabajo
{ const vistos = []; await M.reunir({ ...N, fechaPerfil: async (p, t) => { vistos.push(t); return 99; }, leerPerfil: async (p, t) => { vistos.push(t); return { videos: [] }; } }, T, "trabajo"); ve("los canales, con la sesión de trabajo", vistos.length >= 2 && vistos.every(x => x === "trabajo"), vistos); marca = 100; }
// (4.194.1) una petición colgada: ese negocio, con error; los demás salen, y la siguiente vez se vuelve a intentar
M.ponerTope(300); const cuelga = () => new Promise(() => {}), t0 = Date.now();
r = await M.reunir({ ...N, leerMdm: cuelga }, T); ve("MDM colgado: los canales salen", de("reachit-carental").error === "no contesta" && de("rderandom").videos.length === 1 && Date.now() - t0 < 2000, r);
M.videosAbiertos("randomhistorias", [v("rh", "edicion", "2026-12-28")]); marca = 7;
r = await M.reunir({ ...N, leerPerfil: cuelga }, T); ve("RDeRandom colgado: MDM y RandomHistorias salen", de("rderandom").error === "no contesta" && de("reachit-carental").videos.length === 2 && de("randomhistorias").videos.length === 1, r);
r = await M.reunir(N, T); ve("y a la siguiente ya está", de("rderandom").videos.length === 5, de("rderandom"));

// (4.195.0) los propuestos de RandomHistorias
{ const en = (d, h, m = 10) => new Date(2026, 11, d, h, m).getTime(), pl = (nombre, estado, cuando, titulo) => ({ nombre, estado, cuando, titulo });
  const f = [v("p1", "edicion", null, { title: "NO TE ESCONDAS AQUÍ 🫣😰" }), v("p2", "edicion", null, { title: "Otro título", archivoLocal: "C:\\E\\EL PEZ 🐟\\EL PEZ 🐟.mp4" }), v("p2b", "edicion", null, { title: "EL PEZ 🐟" }), v("p3", "programado", "2026-12-30", { title: "YA PUESTO" }),
    v("p4", "edicion", null, { title: "FUERA DEL PLAN" }), v("p5", "edicion", null, { title: "LEJOS" }), v("p6", "publicado", "2026-12-20", { title: "RESUBIDO" }), v("p7", "edicion", "2026-12-28", { title: "x.exportando" })];
  const antes = JSON.stringify(f), plan = [pl("NO TE ESCONDAS AQUÍ 🫣😰", "propuesto", en(28, 23)), pl("EL PEZ 🐟", "pedido", en(29, 20)), pl("YA PUESTO", "propuesto", en(30, 20)), pl("FUERA DEL PLAN", "fuera", null), pl("LEJOS", "propuesto", en(28 + 20, 20)),
    pl("RESUBIDO", "propuesto", en(30, 23)), pl("SIN FICHA", "subiendo", en(31, 20), "Con su título"), pl("CON ERROR", "error", en(31, 23)), pl("PUBLICADO", "publicado", en(27, 20))];
  const q = M.conPropuestos(f, plan, T), x = (id) => q.find(z => z.id === id), dice = (z) => z && [z.fase, z.fecha, z.hora].join(" "), suelta = q.find(z => z.titulo === "Con su título");
  ve("la ficha pasa a propuesto, con día y hora, una sola vez", dice(x("p1")) === "propuesto 2026-12-28 23:10" && q.filter(z => /ESCONDAS/.test(z.titulo)).length === 1, q);
  ve("la reconoce por el archivo; la repetida no sale", dice([x("p2"), x("p2b")].find(Boolean)) === "propuesto 2026-12-29 20:10" && !(x("p2") && x("p2b")), q);
  ve("programado y publicado, como estaban", dice(x("p3")) === "programado 2026-12-30 20:00" && dice(x("p6")) === "publicado 2026-12-20 20:00" && q.filter(z => z.titulo === "RESUBIDO" && z.fase === "propuesto").length === 1, q);
  ve("fuera del plan y a más de 14 días: montado y sin día", [x("p4"), x("p5")].every(z => z.fase === "montado" && z.fecha === null), [x("p4"), x("p5")]);
  ve("sin ficha: id fijo por el nombre", dice(suelta) === "propuesto 2026-12-31 20:10" && /^rh-/.test(suelta.id) && suelta.id === M.conPropuestos([], plan, T).find(z => z.titulo === "Con su título").id, q);
  ve("ni errores, ni publicados del plan, ni a medio exportar, ni nada de más", q.length === 8 && !x("p7") && q.every(z => Object.keys(z).join() === "id,titulo,fase,fecha,hora,tipo"), q);
  ve("no toca el calendario", JSON.stringify(f) === antes);
  M.videosAbiertos("randomhistorias", f); const conPlan = await M.reunir(N, T, undefined, async () => plan), roto = await M.reunir(N, T, undefined, async () => { throw new Error("roto"); }), h = (l) => l.find(z => z.perfil === "randomhistorias").videos;
  ve("por reunir; si el plan falla, el calendario solo", h(conPlan).some(z => z.fase === "propuesto") && h(roto).length > 0 && !h(roto).some(z => z.fase === "propuesto")); }

// la tubería de verdad, con Electron de mentira
const req = createRequire(import.meta.url), Module = req("module"), raiz = fs.mkdtempSync(path.join(os.tmpdir(), "maggi-")), h = {}, pedidas = [];
const nombre = "maggi-" + crypto.randomBytes(12).toString("hex"), tubo = process.platform === "win32" ? "\\\\.\\pipe\\" + nombre : path.join(raiz, nombre + ".sock");
fs.mkdirSync(path.join(raiz, "Maggi", "datos"), { recursive: true }); fs.writeFileSync(path.join(raiz, "Maggi", "datos", "enlace.json"), JSON.stringify({ tubo }));
const o = Module._load; Module._load = function (q) { if (q === "electron") return { app: { isPackaged: true, getPath: () => path.join(raiz, "App", "x.exe") }, ipcMain: { on: (c, f) => { h[c] = f; } } };
  if (/claude\.cjs$/.test(q)) return { entornoClaude: () => ({}) }; if (/carpetas\.cjs$/.test(q)) return { perfilPrincipal: () => "" }; if (/historias\.cjs$/.test(q)) return { claveFish: () => "" }; return o.apply(this, arguments); };
let buf = ""; const srv = net.createServer(s => { s.on("data", d => { buf += d; }); s.on("error", () => {}); }); await new Promise(k => srv.listen(tubo, k));
req("../electron/maggi_enlace.cjs");
const win = { isDestroyed: () => false, send: (c) => pedidas.push(c) }; h["maggi-videos-aqui"]({ sender: win });
ve("sin Maggi no se pide nada", pedidas.length === 0);
await new Promise(k => setTimeout(k, 4800)); ve("al conectar, los pide", pedidas.filter(x => x === "maggi-videos-pedir").length === 1, pedidas);
h["maggi-videos"]({ sender: {} }, [{ perfil: "x", videos: [] }]);                                       // otra ventana: no vale
h["maggi-videos"]({ sender: win }, [{ perfil: "reachit-carental", nombre: "Carental", clave: "SECRETO", videos: [{ id: "1", titulo: "Audi\ncon salto", fase: "montado", fecha: "2026-12-28", hora: "20:00", tipo: "video", notas: "SECRETO" }] }, { perfil: "rderandom", nombre: "R", error: "Error 403" }]);
await new Promise(k => setTimeout(k, 300)); const ls = buf.trim().split("\n").map(x => JSON.parse(x)).filter(x => x.tipo === "videos");
ve("llega una línea, limpia", ls.length === 1 && ls[0].negocios.length === 2 && ls[0].negocios[1].error === "Error 403" && !buf.includes("SECRETO"), buf);
if (process.argv[2]) {   // con el tareas.cjs de Maggi: lo entiende
  const { Tareas } = req(path.resolve(process.argv[2])), d = path.join(raiz, "t"); fs.mkdirSync(d, { recursive: true });
  let t; try { t = new Tareas({ datos: d, dir: d, ahora: () => T, log: () => {} }); const f = Object.getOwnPropertyNames(Object.getPrototypeOf(t)); console.log("métodos de Maggi:", f.join(" ")); const g = f.find(k => /recib|studio|llega|guardaVideos/i.test(k)); console.log("recibe:", g, "→", g && t[g](ls[0])); } catch (e) { console.log("Maggi:", e.message); }
}
console.log(mal ? mal + " MAL" : "TODO BIEN"); process.exit(mal ? 1 : 0);
