/* (26-12-2026) comprueba electron/serie.cjs en una carpeta temporal: node tools/pruebas_historias/serie.cjs */
const fs = require("fs"), path = require("path"), os = require("os"), a = require("assert"), s = require("../../electron/serie.cjs");
const R = fs.mkdtempSync(path.join(os.tmpdir(), "serie-")), pon = (p, t = "") => { const f = path.join(R, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); return f; };
const idea = { titulo: "PELEAMOS 🍕", temporada: "SIN GUION · cap. 8" };
a(s.esIdea(idea)); a(!s.esIdea({ temporada: "Navidad" })); a(!s.esIdea(null)); a.equal(s.capDe(idea), "08"); a.equal(s.capDe({ temporada: "SIN GUION · cap. 16" }), "16");
a.equal(s.archivoGuion(R, "08"), null); pon("guiones/serie-08-peleamos.md", "# guion"); a(s.archivoGuion(R, "08").endsWith("serie-08-peleamos.md")); a.equal(s.archivoGuion(R, ""), null);
a(!s.puede(R)); ["estudio/_roblox/mundo_historias.rbxl", "estudio/_roblox/serie/graficos.py", "tools/serie/etapa.py"].forEach(f => pon(f)); a(s.puede(R));
const c = path.join(R, "historias", "118_trozo"); fs.mkdirSync(c, { recursive: true });
const E = s.etapas(R, () => false), hechas = () => E.filter(e => e.hecho(c)).map(e => e.id).join(",");
a.equal(E.map(e => e.id).join(), "guion,voces,escribir,escena,render,animatic,montaje"); a.equal(hechas(), "");
pon("historias/118_trozo/guion.md"); pon("historias/118_trozo/titulo.txt"); a.equal(hechas(), "guion");
for (const e of ["voces", "escribir", "escena", "render", "animatic"]) pon("historias/118_trozo/.serie_" + e);
a.equal(hechas(), "guion,voces,escribir,escena,render");      // sin vídeo ni miniaturas no está para revisar
pon("historias/118_trozo/animatic.mp4", "x".repeat(30000)); pon("historias/118_trozo/miniaturas/1.jpg"); pon("historias/118_trozo/miniaturas/nota.txt"); a.equal(hechas(), "guion,voces,escribir,escena,render,animatic"); a.deepEqual(s.MINIS(c), ["1.jpg"]);
s.borrarMarcas(c, "escena"); a.equal(hechas(), "guion,voces,escribir");
const p = s.prompt({ raiz: R, c, cap: "08", etapa: "voces", nota: "más rápido", reglas: "R", serie: "S", previo: "" }); a(p.includes("estudio/_roblox/cap08") && p.includes(".serie_voces") && p.includes("más rápido") && !/undefined|GUION_KIT|MARCA\b/.test(p.split("CAPÍTULO 8")[1]));
a(s.prompt({ raiz: R, c, cap: "08", etapa: "guion", nota: "x", reglas: "", serie: "" }).includes("guiones/serie-08-peleamos.md")); a(s.promptRehacer({ idea: { ...idea, guion: "viejo" }, guion: "G", nota: "N", reglas: "", ideas: "", serie: "" }).includes("GUION:\nG"));
// los sueltos al parar: solo los de la serie, empezados con la etapa y sin padre vivo
const Q = [{ pid: 1, padre: 0, desde: 1, nombre: "claude.exe" }, { pid: 2, padre: 1, desde: 50, nombre: "bash.exe", orden: "bash" }, { pid: 3, padre: 2, desde: 51, nombre: "python.exe", orden: "python rodar.py fotos A1" },
  { pid: 5, padre: 99, desde: 60, nombre: "bash.exe", orden: "bash -c x" }, { pid: 6, padre: 5, desde: 61, nombre: "python.exe", orden: "python -X utf8 rodar.py fotos B9" }, { pid: 7, padre: 99, desde: 10, nombre: "python.exe", orden: "python montar.py" }, { pid: 8, padre: 99, desde: 62, nombre: "python.exe", orden: "python servidor.py" }];
a.deepEqual(s.huerfanos(Q, 40), [6]);
fs.rmSync(R, { recursive: true, force: true }); console.log("serie: todo bien");
