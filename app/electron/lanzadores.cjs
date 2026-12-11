/* (11-12, él: «pásale todos [los .exe]… algunos no han actualizado el logo y el Random Studio ha desaparecido») Los .exe
 * de <RandomStudio>\Apps: un lanzador pequeño por app, con su logo, que abre App\RandomStudio.exe (con --app=<app>).
 * Antes solo los hacía tools/instalar.mjs en el equipo que compila (el portátil); ahora también el propio Studio al
 * arrancar, en CUALQUIER equipo (el Ordenador se pone al día solo), y está también RandomStudio.exe.
 * Se rehace un lanzador si falta o si su logo ha cambiado (lanzadores.json guarda la huella del .ico de cada uno). */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile, execFileSync } = require("child_process");

const PLANTILLA = 2;   // súbelo si cambia el código del lanzador: se rehacen todos
// t: el nombre de su icono en build/ (icon = RandomStudio)
const LANZADORES = [
  { t: "icon", titulo: "RandomStudio", args: "" },
  { t: "cash", titulo: "RandomCash", args: "--app=cash" },
  { t: "fit", titulo: "RandomFit", args: "--app=fit" },
  { t: "food", titulo: "RandomFood", args: "--app=food" },
  { t: "mdm", titulo: "MDM Studio", args: "--app=mdm" },
  { t: "editor", titulo: "RandomEditor", args: "--app=editor" },
];

function csc() {
  const w = process.env.WINDIR || "C:\\Windows";
  return ["Framework64", "Framework"].map(f => path.join(w, "Microsoft.NET", f, "v4.0.30319", "csc.exe")).find(f => fs.existsSync(f)) || null;
}
const huella = (f) => crypto.createHash("sha1").update(fs.readFileSync(f)).digest("hex").slice(0, 12) + "-" + PLANTILLA;

function fuente(l, exeFijo, version) {
  return `using System; using System.Diagnostics; using System.IO; using System.Windows.Forms;
[assembly: System.Reflection.AssemblyTitle(${JSON.stringify(l.titulo)})] [assembly: System.Reflection.AssemblyProduct(${JSON.stringify(l.titulo)})] [assembly: System.Reflection.AssemblyVersion("${version}.0")]
static class P { [STAThread] static void Main() {
  string aqui = Path.GetDirectoryName(System.Reflection.Assembly.GetExecutingAssembly().Location);
  string exe = Path.Combine(Path.GetDirectoryName(aqui), "App", "RandomStudio.exe");
  if (!File.Exists(exe)) exe = ${JSON.stringify(exeFijo)};
  if (!File.Exists(exe)) { MessageBox.Show("No encuentro RandomStudio en " + exe, ${JSON.stringify(l.titulo)}); return; }
  Process.Start(new ProcessStartInfo(exe, ${JSON.stringify(l.args)}) { WorkingDirectory = Path.GetDirectoryName(exe), UseShellExecute = false });
} }`;
}

/** carpeta = <RandomStudio> (la de encima de App); exe = App\RandomStudio.exe; ico(t) = ruta del .ico de esa app.
 *  sync: en el instalador (bloquea); si no, de uno en uno sin parar la app. Devuelve una promesa con los rehechos. */
function hacerLanzadores({ carpeta, exe, version, ico, sync = false, forzar = false, aviso = () => {} }) {
  const compilador = csc();
  if (!compilador) { aviso("Sin csc.exe: no hago los .exe de Apps"); return Promise.resolve([]); }
  const dir = path.join(carpeta, "Apps");
  try { fs.mkdirSync(dir, { recursive: true }); } catch (e) { aviso("No puedo crear " + dir + ": " + e.message); return Promise.resolve([]); }
  const marca = path.join(dir, "lanzadores.json");
  let hechos = {}; try { hechos = JSON.parse(fs.readFileSync(marca, "utf8")); } catch (e) {}
  const pendientes = [];
  for (const l of LANZADORES) {
    let i; try { i = ico(l.t); if (!i || !fs.existsSync(i)) continue; } catch (e) { continue; }
    const out = path.join(dir, l.titulo + ".exe"), h = huella(i);
    if (!forzar && hechos[l.titulo] === h && fs.existsSync(out)) continue;
    pendientes.push({ l, i, out, h });
  }
  const guardar = () => { try { fs.writeFileSync(marca, JSON.stringify(hechos, null, 1)); } catch (e) {} };
  const args = (p, cs) => ["/nologo", "/target:winexe", "/win32icon:" + p.i, "/out:" + p.out, "/r:System.Windows.Forms.dll", cs];
  const hechosAhora = [];
  if (sync) {
    for (const p of pendientes) {
      const cs = path.join(dir, "_" + p.l.t + ".cs");
      try {
        fs.writeFileSync(cs, fuente(p.l, exe, version));
        execFileSync(compilador, args(p, cs), { encoding: "utf8", windowsHide: true });
        hechos[p.l.titulo] = p.h; hechosAhora.push(p.l.titulo);
      } catch (e) { aviso("No pude hacer " + p.l.titulo + ".exe: " + ((e.stdout || "") + (e.stderr || e.message))); }
      try { fs.unlinkSync(cs); } catch (e) {}
    }
    guardar();
    return Promise.resolve(hechosAhora);
  }
  return pendientes.reduce((cadena, p) => cadena.then(() => new Promise(ok => {
    const cs = path.join(dir, "_" + p.l.t + ".cs");
    try { fs.writeFileSync(cs, fuente(p.l, exe, version)); } catch (e) { return ok(); }
    execFile(compilador, args(p, cs), { windowsHide: true }, (err) => {
      try { fs.unlinkSync(cs); } catch (e) {}
      if (err) aviso("No pude hacer " + p.l.titulo + ".exe: " + err.message);
      else { hechos[p.l.titulo] = p.h; hechosAhora.push(p.l.titulo); guardar(); }
      ok();
    });
  })), Promise.resolve()).then(() => hechosAhora);
}

module.exports = { LANZADORES, hacerLanzadores };
