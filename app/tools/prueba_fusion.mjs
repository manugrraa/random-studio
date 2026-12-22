/* (22-12, 4.177.0) Pruebas de la sincronización entre equipos (src/fusion.js) con equipos y nube de mentira.
 *   node tools/prueba_fusion.mjs            los casos con nombre + 400 partidas al azar de 2 y 3 equipos
 * No toca datos reales ni la red. Ejecutarla al cambiar fusion.js o la sincronización de Principal.jsx. */
import { aplicarDiferencia, estable, fusionar, huella, lapidasTras, otroOrden, pruneTombs } from "../src/fusion.js";

let reloj = Date.now() - 86400000, n = 0, fallos = 0;
Date.now = () => reloj;
const pasa = (ms = 1000) => { reloj += ms; };
const F = () => ({ combates: { label: "Combates" }, jugadas: { label: "Jugadas" } });
const copia = (x) => JSON.parse(JSON.stringify(x));
// la base de datos (jsonb) devuelve las claves en otro orden: se imita
const jsonb = (x) => Array.isArray(x) ? x.map(jsonb) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)).map(k => [k, jsonb(x[k])])) : x;

class Nube { constructor() { this.d = null; this.v = ""; this.subidas = 0; }
  leer() { return this.d ? { data: jsonb(copia(this.d)), updated_at: this.v } : null; }
  guardar(d, base) { if (base !== undefined && this.d && base !== this.v) return { conflicto: this.leer() }; this.d = copia(d); this.v = "v" + (++this.subidas); return { ok: this.v }; } }
// lo mismo que hace Principal.jsx: computeMerge, applyMerged, subir y pullFromCloud
class Equipo {
  constructor(nombre, nube) { this.nombre = nombre; this.nube = nube; this.base = ""; this.sync = null; this.hist = []; this.fut = [];
    this.s = { videos: [], trash: [], formats: F(), taskLists: [{ id: "lst_daily", name: "Diarias", fixed: true, tasks: [], updatedAt: 1 }, { id: "lst_default", name: "Mis tareas", tasks: [], updatedAt: 1 }], tombstones: [], ordenAt: 0 }; }
  local(f) { pasa(); const antes = copia(this.s); this.s = { ...this.s, ...f(copia(this.s)) }; if (otroOrden(antes.videos, this.s.videos)) this.s.ordenAt = reloj; this.hist.push({ antes, despues: copia(this.s) }); this.fut = []; }
  deshacer(rehacer) { const de = rehacer ? this.fut : this.hist, a = rehacer ? this.hist : this.fut, c = de.pop(); if (!c) return; pasa(); a.push(c);
    const d = rehacer ? aplicarDiferencia(this.s, c.antes, c.despues, reloj) : aplicarDiferencia(this.s, c.despues, c.antes, reloj);
    this.s = { ...this.s, videos: d.videos, trash: d.trash, taskLists: d.taskLists, formats: d.formats, tombstones: lapidasTras(this.s.tombstones, d, reloj), ordenAt: d.orden ? reloj : this.s.ordenAt }; }
  juntar(r) { const m = fusionar(this.s, r); if (huella(m) !== huella(this.s)) this.s = { ...this.s, ...m }; }
  subir() { for (let i = 0; i < 6; i++) { const r = this.nube.guardar({ ...this.s, tombstones: pruneTombs(this.s.tombstones) }, this.base);
    if (r.conflicto) { this.base = r.conflicto.updated_at; this.juntar(r.conflicto.data); continue; } this.base = r.ok; this.sync = huella(this.s); return; } throw new Error("demasiados conflictos"); }
  sondeo() { pasa(200); const r = this.nube.leer(); if (!r) return this.subir();
    if (r.updated_at === this.base) { if (huella(this.s) !== this.sync) this.subir(); return; }
    this.base = r.updated_at; this.juntar(r.data); if (huella(this.s) !== huella(r.data)) this.subir(); else this.sync = huella(this.s); }
  nuevo(t) { const id = "v" + (++n); this.local(s => ({ videos: [...s.videos, { id, title: t || id, format: "combates", createdAt: reloj, updatedAt: reloj }] })); return id; }
  tocar(id, c) { this.local(s => ({ videos: s.videos.map(v => v.id === id ? { ...v, ...c, updatedAt: reloj } : v) })); }
  borrar(id) { this.local(s => { const v = s.videos.find(x => x.id === id); return v ? { videos: s.videos.filter(x => x.id !== id), trash: [{ ...v, deletedAt: reloj }, ...s.trash], tombstones: [...s.tombstones, { id, kind: "video", at: reloj }] } : {}; }); }
  restaurar(id) { this.local(s => { const v = s.trash.find(x => x.id === id); if (!v) return {}; const { deletedAt, ...r } = v; return { videos: [...s.videos, { ...r, updatedAt: reloj }], trash: s.trash.filter(x => x.id !== id), tombstones: s.tombstones.filter(t => t.id !== id) }; }); }
  vaciar() { this.local(s => ({ trash: [], tombstones: [...s.tombstones, ...s.trash.map(v => ({ id: v.id, kind: "trash", at: reloj }))] })); }
  ordenar(a, b) { this.local(s => { const x = s.videos.find(v => v.id === a), r = s.videos.filter(v => v.id !== a), i = r.findIndex(v => v.id === b); return x && i >= 0 ? { videos: [...r.slice(0, i), x, ...r.slice(i)] } : {}; }); }
  tiene(id) { return this.s.videos.some(v => v.id === id); }
  papelera(id) { return this.s.trash.some(v => v.id === id); }
}
const calma = (eqs, nube) => { for (let i = 0; i < 12; i++) { const antes = nube.subidas; eqs.forEach(e => e.sondeo()); if (nube.subidas === antes && i > 1) return i; } return 99; };
const ok = (c, que) => { if (!c) { fallos++; console.log("  FALLO: " + que); } };
const caso = (nombre, f) => { const nube = new Nube(), A = new Equipo("A", nube), B = new Equipo("B", nube); const f0 = fallos; f(A, B, nube, () => { const r = calma([A, B], nube); ok(r < 12, "no se queda quieto (" + nube.subidas + " subidas)"); ok(huella(A.s) === huella(B.s), "A y B distintos"); }); console.log((fallos === f0 ? "bien  " : "MAL   ") + nombre); };

caso("borrar y Ctrl+Z: el vídeo se queda en los dos", (A, B, N, c) => { const v = A.nuevo(); c(); A.borrar(v); c(); A.deshacer(); c(); ok(A.tiene(v) && B.tiene(v), "desapareció"); ok(!B.papelera(v), "sigue en la papelera"); });
caso("rehacer el borrado", (A, B, N, c) => { const v = A.nuevo(); c(); A.borrar(v); A.deshacer(); c(); A.deshacer(true); c(); ok(!B.tiene(v) && B.papelera(v), "no se borró en B"); });
caso("deshacer una edición ya subida", (A, B, N, c) => { const v = A.nuevo("uno"); c(); A.tocar(v, { title: "dos" }); c(); A.deshacer(); c(); ok(B.s.videos[0].title === "uno", "volvió a la nueva"); });
caso("deshacer no se lleva lo que llegó de otro equipo", (A, B, N, c) => { const v = A.nuevo(); c(); A.tocar(v, { title: "x" }); const w = B.nuevo(); c(); A.deshacer(); c(); ok(A.tiene(w) && B.tiene(w), "se perdió lo de B"); });
caso("la papelera no se vacía sola", (A, B, N, c) => { const v = A.nuevo(); c(); A.borrar(v); c(); c(); ok(A.papelera(v) && B.papelera(v), "se vació"); });
caso("vaciar la papelera, en los dos", (A, B, N, c) => { const v = A.nuevo(); c(); A.borrar(v); c(); B.vaciar(); c(); ok(!A.papelera(v) && !A.tiene(v), "sigue en A"); });
caso("restaurar desde el otro equipo", (A, B, N, c) => { const v = A.nuevo(); c(); A.borrar(v); c(); B.restaurar(v); c(); ok(A.tiene(v) && !A.papelera(v), "no volvió en A"); });
caso("ordenar en uno se ve en el otro y no hay bucle", (A, B, N, c) => { const a = A.nuevo(), b = A.nuevo(), d = A.nuevo(); c(); B.ordenar(d, a); c(); ok(A.s.videos.map(v => v.id).join() === [d, a, b].join(), "orden " + A.s.videos.map(v => v.id)); });
caso("los dos apuntan a la vez y uno se cierra", (A, B, N, c) => { A.nuevo(); c(); const a = A.nuevo(), b = B.nuevo(); A.subir(); B.subir(); ok(N.d.videos.some(v => v.id === a) && N.d.videos.some(v => v.id === b), "la nube perdió uno"); c(); });
caso("plegar una lista no sube nada", (A, B, N, c) => { A.nuevo(); c(); const s = N.subidas; A.s.taskLists[1].collapsed = true; c(); ok(N.subidas === s, "subió"); ok(!B.s.taskLists[1].collapsed, "plegó la del otro"); });
caso("estado antiguo con orden distinto en cada equipo", (A, B, N, c) => { const x = [1, 2, 3].map(i => ({ id: "v" + i, title: "t" + i, updatedAt: 5 })); A.s.videos = x; B.s.videos = [x[2], x[0], x[1]]; c(); ok(N.subidas < 5, N.subidas + " subidas"); });
caso("formato borrado y formato cambiado", (A, B, N, c) => { c(); pasa(); A.s.formats = { combates: A.s.formats.combates }; A.s.tombstones.push({ id: "jugadas", kind: "format", at: reloj }); B.s.formats = { ...B.s.formats, combates: { label: "Peleas", updatedAt: reloj } }; c(); ok(!B.s.formats.jugadas && A.s.formats.combates.label === "Peleas", estable(A.s.formats)); });

// al azar: al final todos iguales, quietos, y cada vídeo donde dice su última acción
let sem = 7; const azar = (k) => { sem = (sem * 1103515245 + 12345) % 2147483648; return Math.floor(sem / 2147483648 * k); };
let malas = 0;
for (let p = 0; p < 400; p++) {
  const nube = new Nube(), eqs = Array.from({ length: 2 + p % 2 }, (_, i) => new Equipo("E" + i, nube)), f0 = fallos, ultima = new Map();
  for (let i = 0; i < 40; i++) {
    const e = eqs[azar(eqs.length)], vs = e.s.videos, v = vs.length ? vs[azar(vs.length)].id : null, t = e.s.trash.length ? e.s.trash[azar(e.s.trash.length)].id : null;
    const q = azar(12);
    if (q < 3 || !v) ultima.set(e.nuevo(), "vivo");
    else if (q < 5) { e.tocar(v, { title: "x" + i }); ultima.set(v, "vivo"); }
    else if (q === 5) { e.borrar(v); ultima.set(v, "papelera"); }
    else if (q === 6 && t) { e.restaurar(t); ultima.set(t, "vivo"); }
    else if (q === 7 && vs.length > 1) { const w = vs[azar(vs.length)].id; if (w !== v) e.ordenar(v, w); }
    else if (q === 8 && azar(5) === 0) { e.s.trash.forEach(x => ultima.set(x.id, "?")); e.vaciar(); }
    else if (q === 9 && azar(3) === 0) { const c = e.hist[e.hist.length - 1]; if (c) [...c.antes.videos, ...c.despues.videos, ...c.antes.trash, ...c.despues.trash].forEach(x => ultima.set(x.id, "?")); e.deshacer(); }
    else e.sondeo();
    if (azar(3) === 0) eqs[azar(eqs.length)].sondeo();
  }
  const r = calma(eqs, nube);
  if (r >= 12) { fallos++; if (malas++ < 3) console.log("  FALLO: partida " + p + " no se queda quieta"); }
  if (eqs.some(e => huella(e.s) !== huella(eqs[0].s))) { fallos++; if (malas++ < 3) console.log("  FALLO: partida " + p + " con equipos distintos"); }
  ultima.forEach((q, id) => { const e = eqs[0]; if ((q === "vivo" && !e.tiene(id)) || (q === "papelera" && (e.tiene(id) || !e.papelera(id)))) { fallos++; if (malas++ < 3) console.log("  FALLO: partida " + p + ": " + id + " debía estar " + q); } });
  if (eqs[0].s.videos.some(v => eqs[0].papelera(v.id))) { fallos++; if (malas++ < 3) console.log("  FALLO: partida " + p + " con un vídeo vivo y en la papelera"); }
}
console.log(fallos ? "\n" + fallos + " fallos" : "\nTodo bien: 12 casos y 400 partidas al azar");
process.exit(fallos ? 1 : 0);
