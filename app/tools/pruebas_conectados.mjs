/* 29-12 · los títulos van pegados a la pista principal. node tools/pruebas_conectados.mjs [carpeta de proyectos] */
import fs from "fs"; import path from "path"; import * as M from "../src/editor/modelo.js";
let mal = 0; const ok = (n, v, x = "") => { if(!v) mal++; console.log(v ? "  OK  " : " FALLA", n, v ? "" : x); };
const v = (id, en, desde, hasta) => ({ id, ruta: id[0] + ".mp4", nombre: id, desde, hasta, dur_src: 1000, en, vol: 1 });
const t = (id, en, dur) => ({ id, tipo: "texto", texto: id, nombre: id, desde: 1000, hasta: 1000 + dur, dur_src: 1e9, en, vol: 1, plantilla: null });
const pr = (clips, textos, magnetica = true, mas = []) => M.alAbrir({ fps: 60, magnetica, pistas: [...textos.map((c, i)=>({ id: "t" + i, tipo: "texto", nombre: "T", clips: [c] })), { id: "v1", tipo: "video", nombre: "V", clips }, ...mas] });
const c = (p, id) => p.pistas.flatMap(x=>x.clips).find(x=>x.id === id), f = (p, id) => { const x = c(p, id); return x && [+x.en.toFixed(2), +M.fin(x).toFixed(2)].join("-"); };
const hacer = (p, g) => M.aplicarCambio(p, g(p)), quitar = (p, ids, s, izq = true) => hacer(p, q=>M.borrarLado(q, new Set(ids), s, izq));
const es = (n, p, id, x) => ok(n, f(p, id) === x, `${id}: ${f(p, id)} (tenía que ser ${x})`);
let p = pr([v("a", 0, 0, 266)], [t("T", 0, 230)]);
es("su caso: vídeo y título elegidos y Q → los dos al principio", quitar(p, ["a", "T"], 40), "T", "0-190");
es("Q solo en el vídeo: el título sigue al principio y no pasa del final", quitar(p, ["a"], 40), "T", "0-226");
es("W en el vídeo: el título acaba con él", quitar(p, ["a"], 100, false), "T", "0-100");
es("un título corto no cambia de largo", quitar(pr([v("a", 0, 0, 60)], [t("T", 0, 3)]), ["a"], 10), "T", "0-3");
p = pr([v("a", 0, 0, 20), v("b", 20, 0, 20), v("c", 40, 0, 20)], [t("A", 20, 3), t("B", 30, 3), t("C", 45, 3), t("D", 22, 2)]);
let q = quitar(p, ["b"], 25);
es("recortar el 2.º clip: lo que empieza con él se queda", q, "A", "20-23"); es("… lo de su mitad le sigue", q, "B", "25-28"); es("… lo del 3.º también", q, "C", "40-43"); es("… lo del trozo quitado va a su principio", q, "D", "20-22");
q = hacer(q, z=>({ ...z, pistas: z.pistas.map(pi=>pi.id !== "v1" ? pi : { ...pi, clips: pi.clips.map(x=>x.id === "b" ? { ...x, desde: 0 } : x) }) }));
es("y al devolverle el principio, vuelve a su sitio", q, "B", "30-33"); es("… y el del principio no se mueve", q, "A", "20-23");
es("deslizar el contenido (Y) no arrastra nada", hacer(p, z=>({ ...z, pistas: z.pistas.map(pi=>pi.id !== "v1" ? pi : { ...pi, clips: pi.clips.map(x=>x.id === "b" ? { ...x, desde: 5, hasta: 25 } : x) }) })), "B", "30-33");
es("mover el título a mano manda", hacer(p, z=>({ ...z, pistas: z.pistas.map(pi=>({ ...pi, clips: pi.clips.map(x=>x.id === "B" ? { ...x, en: 33 } : x) })) })), "B", "33-36");
q = hacer(p, z=>M.eliminar(z, new Set(["a"]))); es("borrar el 1.º: lo de encima de los demás se corre", q, "C", "25-28");
p = pr([v("a", 0, 0, 20), v("b", 20, 0, 20)], [t("T", 0, 40)]);
es("cortar el último clip no acorta el título", hacer(p, z=>M.eliminar(z, new Set(["b"]))), "T", "0-40");
es("borrar el primero sí (no queda en negro)", hacer(p, z=>M.eliminar(z, new Set(["a"]))), "T", "0-20");
es("quitar un tramo: igual que antes", hacer(p, z=>M.quitarTramos(z, [[5, 10]])), "T", "0-35");
p = pr([v("a", 0, 0, 60)], [t("T", 0, 60)], false);
es("con la principal libre, Q en los dos los deja juntos", quitar(p, ["a", "T"], 10), "T", "10-60");
ok("un predefinido largo no pasa del final", Math.abs(M.durTexto(pr([v("a", 0, 0, 40)], []), 0, 230) - 40) < 1e-6 && M.durTexto(pr([], []), 0, 230) === 230);
// sus proyectos (solo se leen): un cambio que no toca la principal no mueve nada, y recortar un clip arrastra lo suyo sin pisarse
const d = process.argv[2]; if(d) for(const a of fs.readdirSync(d).filter(x=>x.endsWith(".json"))){
  let x; try { x = M.alAbrir(JSON.parse(fs.readFileSync(path.join(d, a), "utf8"))); } catch { continue; }
  const v1 = x.pistas.find(y=>y.id === "v1"); if(!v1 || !v1.clips.length) continue;
  x = { ...x, magnetica: true }; x = M.aplicarCambio(x, x); let malos = 0, n = 0;
  for(const k of v1.clips){ if(M.largo(k) < 0.7) continue; const k0 = c(x, k.id), y = quitar(x, [k.id], M.qf(k0.en + 0.3)); n++;
    const b = y.pistas.some(pi=>!pi.bloqueada && pi.tipo !== "subtitulos" && pi.id !== "v1" && [...pi.clips].sort((i, j)=>i.en - j.en).some((e, i, l)=>i && M.fin(l[i - 1]) > e.en + 0.02));
    const lejos = y.pistas.filter(pi=>pi.tipo === "texto" && !pi.bloqueada).flatMap(pi=>pi.clips).some(e=>{ const o = c(x, e.id); return o && o.en > k0.en + 0.35 && Math.abs(o.en - e.en - 0.3) > 0.02; });
    if(b || lejos) malos++; }
  ok(`${a.slice(0, 44)} · ${n} recortes`, !malos, `${malos} mal`);
}
console.log(mal ? `${mal} FALLAN` : "todo bien"); process.exit(mal ? 1 : 0);
