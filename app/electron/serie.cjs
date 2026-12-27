/* (26-12-2026, Manu: «¿eres capaz de hacerlo desde RandomHistorias?» · «Sí, así») LOS CAPÍTULOS DE «SIN GUION».
 * Una idea con temporada «SIN GUION · cap. N» no se hace como una historia normal: ya trae su guion escrito
 * (guiones/serie-NN-….md) y se rueda con el sistema de la serie (estudio/_roblox/capNN, mundo_historias.rbxl).
 * Montar = aceptar ese guion. Después van las mismas etapas de la app con otro contenido y otro orden:
 *   guion → voces → escribir → escena → render (rodaje) → animatic (vídeo y miniaturas: lo aprueba Manu) → montaje (entrega)
 * Las instrucciones de Claude están en tools/estudio/serie.md; rodar y entregar los hace tools/serie/etapa.py.
 * Solo puede el equipo que tiene el mundo de la serie (hoy, el Portátil): los demás le mandan la orden. */
const fs = require("fs"), path = require("path");

const esIdea = (i) => /^\s*SIN GUION\b/i.test(String((i && i.temporada) || ""));
const capDe = (i) => { const m = /cap\.?\s*(\d+)/i.exec(String((i && i.temporada) || "")); return m ? m[1].padStart(2, "0") : ""; };
const existe = (p) => { try { return fs.existsSync(p); } catch (e) { return false; } };
const pesa = (p, n) => { try { return fs.statSync(p).size >= n; } catch (e) { return false; } };

/** El guion del capítulo en guiones/, o null. */
function archivoGuion(raiz, cap) {
  try { const n = cap && fs.readdirSync(path.join(raiz, "guiones")).find(x => x.startsWith("serie-" + cap + "-") && x.endsWith(".md")); return n ? path.join(raiz, "guiones", n) : null; } catch (e) { return null; }
}
const dirCap = (raiz, cap) => path.join(raiz, "estudio", "_roblox", "cap" + cap);
/** ¿Este equipo tiene el mundo y las herramientas de la serie? */
const puede = (raiz) => existe(path.join(raiz, "estudio", "_roblox", "mundo_historias.rbxl")) && existe(path.join(raiz, "estudio", "_roblox", "serie", "graficos.py")) && existe(path.join(raiz, "tools", "serie", "etapa.py"));

const MINIS = (c) => { try { return fs.readdirSync(path.join(c, "miniaturas")).filter(n => /^[1-9]\.(jpg|png)$/.test(n)).sort(); } catch (e) { return []; } };

/** Las etapas de un capítulo. entregado(c): si su Short ya está en las entregas (lo sabe historias.cjs). */
function etapas(raiz, entregado) {
  const marca = (c, n) => existe(path.join(c, ".serie_" + n));
  return [
    { id: "guion", nombre: "Guion", tipo: "agente", hecho: c => existe(path.join(c, "guion.md")) && existe(path.join(c, "titulo.txt")) },
    { id: "voces", nombre: "Voces", tipo: "agente", hecho: c => marca(c, "voces") },
    { id: "escribir", nombre: "Modelos y planos", tipo: "agente", hecho: c => marca(c, "escribir") },
    { id: "escena", nombre: "Pruebas en Roblox", tipo: "agente", hecho: c => marca(c, "escena") },
    { id: "render", nombre: "Rodaje", tipo: "cadena", args: [], hecho: c => marca(c, "render") },
    { id: "animatic", nombre: "Vídeo y miniaturas", tipo: "agente", hecho: c => marca(c, "animatic") && pesa(path.join(c, "animatic.mp4"), 20000) && MINIS(c).length > 0 },
    { id: "montaje", nombre: "Entrega", tipo: "cadena", args: [], hecho: entregado },
  ];
}

const QUE = {
  guion: "Cambia el guion (guion.md) con la nota de Manu. Al acabar, copia el resultado también a GUION_KIT y, si cambia el título, a titulo.txt. No hagas nada más.",
  voces: "Haz el apartado «1. Voces». Al acabar bien, crea MARCA.",
  escribir: "Haz el apartado «2. Modelos y planos», SIN Roblox Studio. Al acabar bien, crea MARCA.",
  escena: "Haz el apartado «3. Pruebas en Roblox». Al acabar bien, crea MARCA.",
  render: "",
  animatic: "Haz el apartado «5. Vídeo y miniaturas» entero, con toda la lista de revisión. Al acabar bien, crea MARCA.",
  montaje: "",
};
/** Lo que se le dice a Claude en cada etapa. */
function prompt({ raiz, c, cap, etapa, nota, reglas, serie, previo }) {
  const rel = (p) => path.relative(raiz, p).replace(/\\/g, "/");
  const g = archivoGuion(raiz, cap), marca = rel(path.join(c, ".serie_" + etapa));
  return reglas + "\n\n---\n\n" + serie + `\n\n---\nCAPÍTULO ${Number(cap)} DE «SIN GUION».
- Carpeta de la historia en la app: ${rel(c)}   (guion.md, titulo.txt, animatic.mp4, miniaturas/, marcas)
- Carpeta de trabajo del capítulo: ${rel(dirCap(raiz, cap))}   (créala si no existe)
- Guion aprobado: ${rel(path.join(c, "guion.md"))}\n
ETAPA: ${etapa}. ${QUE[etapa].replace("GUION_KIT", g ? rel(g) : "guiones/serie-" + cap + "-….md").replace("MARCA", "la marca " + marca + " (archivo vacío). Sin la marca, la app entiende que no está hecha")}\n`
    + (nota ? `\nNOTA DE MANU (por encima de todo):\n${nota}\n` : "")
    + (previo ? `\nINTENTO ANTERIOR: terminaste sin dejar hecha la etapa. Dijiste: «${previo}». Sigue desde donde se quedó; si algo lo impide de verdad, responde empezando por «ERROR:».\n` : "");
}

/** Al rehacer una etapa, lo de detrás deja de valer (las marcas; los archivos se quedan). */
const ORDEN = ["guion", "voces", "escribir", "escena", "render", "animatic", "montaje"];
function borrarMarcas(c, desde) {
  for (const e of ORDEN.slice(Math.max(0, ORDEN.indexOf(desde)))) { try { fs.unlinkSync(path.join(c, ".serie_" + e)); } catch (x) {} }
}

/** Rehacer el guion de una idea que aún no se ha montado: lo que se le pide a Claude. Devuelve un array de una idea. */
function promptRehacer({ idea, guion, nota, reglas, ideas, serie }) {
  const { guion: _g, ...ficha } = idea;
  return reglas + "\n\n---\n\n" + ideas + "\n\n---\n\n" + serie + `\n\n---\nREHACER UN CAPÍTULO DE «SIN GUION». Manu ha leído esta propuesta y quiere cambios.
LO QUE DICE MANU (por encima de todo):\n${nota}\n\nFICHA DE LA IDEA:\n${JSON.stringify(ficha, null, 1)}\n\nGUION:\n${guion}\n
Rehaz la idea y el guion con lo que pide. Conserva lo que no critica. Si dice que no le gusta la idea entera, piensa otra distinta para el mismo capítulo.
Responde SOLO con un array JSON de UN elemento, con los mismos campos de la ficha (título, regla, gancho, resumen, se_quedan, giro, final…) y además
"guion": el guion entero en Markdown, con el mismo formato que el de arriba.`;
}

/** (27-12-2026) Los programas que lanzó Claude en una etapa y que siguieron vivos al pararla: Git Bash corta la cadena de
 * padres y «taskkill /T» no los alcanza (un rodar.py siguió con Roblox Studio; al reanudar habría dos a la vez).
 * De la lista de procesos ({ pid, padre, desde (ms), nombre, orden }): los que empezaron con la etapa, corren un programa de
 * la serie y ya no cuelgan de nadie (arriba del todo solo hay bash o python). Devuelve sus pid. */
const DE_SERIE = /\b(rodar\w*|montar\w*|mundo\d*|personas\d*|gente\d*|planos|previa\d*|portada\d*|prueba_cuerpo|poner_ropa|etapa|abrir_\w+|desde_cero)\.(py|sh)\b/i;
function huerfanos(procesos, desde) {
  const por = new Map(procesos.map(p => [p.pid, p]));
  const cima = (p) => { for (let i = 0; i < 40; i++) { const q = por.get(p.padre); if (!q || q.pid === p.pid || q.desde > p.desde) return p; p = q; } return null; };
  return procesos.filter(p => /^(python|bash|sh)\.exe$/i.test(p.nombre) && p.desde >= desde && DE_SERIE.test(p.orden || "") && /^(python|bash|sh)\.exe$/i.test((cima(p) || {}).nombre || "")).map(p => p.pid);
}
/** Los cierra (Windows). sincrono: al salir de la app. */
function barrer(desde, sincrono) {
  if (process.platform !== "win32") return;
  const cp = require("child_process"), orden = "Get-CimInstance Win32_Process | ForEach-Object { [pscustomobject]@{ pid=$_.ProcessId; padre=$_.ParentProcessId; desde=([DateTimeOffset]$_.CreationDate).ToUnixTimeMilliseconds(); nombre=$_.Name; orden=$(if ($_.Name -match '^(python|bash|sh)\\.exe$') { $_.CommandLine } else { '' }) } } | ConvertTo-Json -Compress";
  const args = ["-NoProfile", "-NonInteractive", "-Command", "[Console]::OutputEncoding=[Text.Encoding]::UTF8; " + orden], op = { windowsHide: true, timeout: 15000, maxBuffer: 2e7, encoding: "utf8" };
  const matar = (txt) => { try { const ids = huerfanos(JSON.parse(txt), desde).flatMap(p => ["/PID", String(p)]); if (ids.length) cp[sincrono ? "spawnSync" : "spawn"]("taskkill", [...ids, "/T", "/F"], { windowsHide: true }); return ids.length / 2; } catch (e) { return 0; } };
  if (sincrono) { try { return matar(cp.execFileSync("powershell.exe", args, op)); } catch (e) { return 0; } }
  return new Promise(ok => cp.execFile("powershell.exe", args, op, (e, out) => ok(e ? 0 : matar(out))));
}

module.exports = { esIdea, capDe, archivoGuion, dirCap, puede, etapas, prompt, promptRehacer, borrarMarcas, MINIS, huerfanos, barrer };
