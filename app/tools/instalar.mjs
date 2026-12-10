/* Deja RandomStudio en una carpeta FIJA (1/11/2026). Él: "haz la aplicación fija, que no se quite de la barra de
   tareas cuando pasa cierto tiempo". El .exe portable se descomprimía cada vez en una carpeta temporal y Windows
   anclaba esa ruta, que luego se borra. Ahora la versión nueva (release/win-unpacked) se copia siempre a
   E:\A RdeRandom\RandomStudio\App\RandomStudio.exe (misma ruta y nombre en cada versión: lo anclado sigue valiendo),
   con un acceso directo al lado y en el menú Inicio, y se quitan los «RandomStudio X.Y.Z.exe» de antes.
   `npm run dist` lo hace solo al final; también vale desde un worktree (la ruta de destino es fija). */
import fs from "fs";
import path from "path";
import { execSync, spawnSync } from "child_process";
import { fileURLToPath } from "url";
import { createHash } from "crypto";

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const origen = path.join(raiz, "release", "win-unpacked");
// (4.11.0) en CUALQUIER equipo: la carpeta de la app instalada aquí (ver equipo.mjs: RANDOMSTUDIO_APP, RANDOMSTUDIO_CARPETA,
// la del RandomStudio abierto o la del portátil). Los accesos directos van en la carpeta de encima.
import { carpetaApp } from "./equipo.mjs";
const destino = carpetaApp();
const CARPETA = process.env.RANDOMSTUDIO_CARPETA || path.dirname(destino);
console.log("instalar: RandomStudio de este equipo en " + destino);
const exe = path.join(destino, "RandomStudio.exe");
const version = JSON.parse(fs.readFileSync(path.join(raiz, "package.json"), "utf8")).version;
const electronVersion = JSON.parse(fs.readFileSync(path.join(raiz, "node_modules", "electron", "package.json"), "utf8")).version;

if (!fs.existsSync(path.join(origen, "RandomStudio.exe"))) { console.error("No está release/win-unpacked: ejecuta antes electron-builder"); process.exit(1); }
const ps = cmd => execSync(`powershell -NoProfile -Command "${cmd.replace(/"/g, '\\"')}"`, { encoding: "utf8" }).trim();
// (4.32.5) el icono va en un .ico aparte (versiones\RandomStudio.ico, que la copia espejo no borra): el del .exe solo
// cambia al reinstalar con la app cerrada, y Windows lo cogía al anclarla a la barra de tareas (salía el logo viejo)
const ico = path.join(destino, "versiones", "RandomStudio.ico");
const ponerIco = () => { try { fs.mkdirSync(path.dirname(ico), { recursive: true }); fs.copyFileSync(path.join(raiz, "build", "icon.ico"), ico); } catch (e) { console.warn("Sin icono aparte:", e.message); } };
const atajo = (lnk) => ps(`$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${lnk}'); $s.TargetPath='${exe}'; ` +
  `$s.WorkingDirectory='${destino}'; $s.IconLocation='${fs.existsSync(ico) ? ico : exe},0'; $s.Description='RandomStudio ${version}'; $s.Save()`);
// accesos directos: junto a la carpeta, en el menú Inicio y, si está anclada, el de la barra de tareas (solo su icono)
function atajos() {
  atajo(path.join(CARPETA, "RandomStudio.lnk"));
  const inicio = path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs", "RandomStudio.lnk");
  try { atajo(inicio); } catch (e) { console.warn("Sin acceso directo en el menú Inicio:", e.message); }
  const barra = path.join(process.env.APPDATA || "", "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar", "RandomStudio.lnk");
  if (fs.existsSync(barra) && fs.existsSync(ico)) try {
    ps(`$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${barra}'); if ($s.TargetPath -eq '${exe}') { $s.IconLocation='${ico},0'; $s.Save() }`);
    try { execSync("ie4uinit.exe -show"); } catch (e) {}      // que Windows olvide el icono que tenía guardado
  } catch (e) { console.warn("No pude poner el icono a lo anclado:", e.message); }
}
// (4.94.0, 10-12, él: «a todas las aplicaciones cambiarle el logo para ordenador… y MDM Studio y RandomFood hacerle .exe y
// que se puedan manejar desde el ordenador»). Cada app aparte (RandomCash, RandomFit, RandomFood, MDM Studio):
//  - su .ico con el logo nuevo en App\versiones\iconos\<app>-<huella>-r.ico (el mismo nombre que usa main.cjs › iconoApp,
//    con la huella para que Windows no tire de su caché);
//  - su acceso directo en el escritorio y en el menú Inicio (RandomStudio.exe --app=<app>), y los anclados, al icono nuevo;
//  - su propio .exe en <RandomStudio>\Apps (un lanzador pequeño con su icono que abre RandomStudio.exe --app=<app>).
const APPS = { cash: ["RandomCash", "Tus cuentas"], fit: ["RandomFit", "Tu gimnasio"], food: ["RandomFood", "Comida con Claudia"], mdm: ["MDM Studio", "Ideas, grabaciones y vídeos de MDM"],
  editor: ["RandomEditor", "Editor de vídeo"] };   // (4.95.0) también el editor
function icoApp(t) {
  const orig = fs.readFileSync(path.join(raiz, "build", (t === "icon" ? "icon" : t) + ".ico"));
  const dir = path.join(destino, "versiones", "iconos");
  const dest = path.join(dir, t + "-" + createHash("sha1").update(orig).digest("hex").slice(0, 8) + "-r.ico");
  if (!fs.existsSync(dest)) { fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(dest, orig); }
  return dest;
}
function lanzador(t, titulo, ico) {
  const csc = ["Framework64", "Framework"].map(f => path.join(process.env.WINDIR || "C:\\Windows", "Microsoft.NET", f, "v4.0.30319", "csc.exe")).find(f => fs.existsSync(f));
  if (!csc) { console.warn("Sin csc.exe: no hago " + titulo + ".exe"); return; }
  const dir = path.join(CARPETA, "Apps"); fs.mkdirSync(dir, { recursive: true });
  const cs = path.join(dir, "_" + t + ".cs"), out = path.join(dir, titulo + ".exe");
  fs.writeFileSync(cs, `using System; using System.Diagnostics; using System.IO; using System.Windows.Forms;
[assembly: System.Reflection.AssemblyTitle("${titulo}")] [assembly: System.Reflection.AssemblyProduct("${titulo}")] [assembly: System.Reflection.AssemblyVersion("${version}.0")]
static class P { [STAThread] static void Main() {
  string aqui = Path.GetDirectoryName(System.Reflection.Assembly.GetExecutingAssembly().Location);
  string exe = Path.Combine(Path.GetDirectoryName(aqui), "App", "RandomStudio.exe");
  if (!File.Exists(exe)) exe = ${JSON.stringify(exe)};
  if (!File.Exists(exe)) { MessageBox.Show("No encuentro RandomStudio en " + exe, "${titulo}"); return; }
  Process.Start(new ProcessStartInfo(exe, "--app=${t}") { WorkingDirectory = Path.GetDirectoryName(exe), UseShellExecute = false });
} }`);
  const r = spawnSync(csc, ["/nologo", "/target:winexe", "/win32icon:" + ico, "/out:" + out, "/r:System.Windows.Forms.dll", cs], { encoding: "utf8" });
  try { fs.unlinkSync(cs); } catch (e) {}
  if (r.status !== 0) console.warn("No pude hacer " + titulo + ".exe:", (r.stdout || "") + (r.stderr || ""));
}
function appsPC() {
  const inicio = path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs");
  const barra = path.join(process.env.APPDATA || "", "Microsoft", "Internet Explorer", "Quick Launch", "User Pinned", "TaskBar");
  const escritorio = ps("[Environment]::GetFolderPath('Desktop')");
  for (const [t, [titulo, desc]] of Object.entries(APPS)) {
    let ico; try { ico = icoApp(t); } catch (e) { console.warn("Sin icono de " + titulo + ":", e.message); continue; }
    for (const dir of [escritorio, inicio]) {
      try { ps(`$s=(New-Object -ComObject WScript.Shell).CreateShortcut('${path.join(dir, titulo + ".lnk")}'); $s.TargetPath='${exe}'; $s.Arguments='--app=${t}'; ` +
        `$s.WorkingDirectory='${destino}'; $s.IconLocation='${ico},0'; $s.Description='${titulo} · ${desc}'; $s.Save()`); }
      catch (e) { console.warn("Sin acceso directo de " + titulo + ":", e.message); }
    }
    try { lanzador(t, titulo, ico); } catch (e) { console.warn("Sin " + titulo + ".exe:", e.message); }
  }
  // lo anclado a la barra de tareas que abre una de estas apps: al icono nuevo
  try { ps(`Get-ChildItem '${barra}' -Filter *.lnk -ErrorAction SilentlyContinue | ForEach-Object { $s=(New-Object -ComObject WScript.Shell).CreateShortcut($_.FullName); ` +
    `if ($s.TargetPath -eq '${exe}' -and $s.Arguments -match '--app=(\\w+)') { $i=Get-ChildItem '${path.join(destino, "versiones", "iconos")}' -Filter ($matches[1]+'-*-r.ico') | Sort-Object LastWriteTime -Descending | Select-Object -First 1; if ($i) { $s.IconLocation=$i.FullName+',0'; $s.Save() } } }`); } catch (e) {}
  try { execSync("ie4uinit.exe -show"); } catch (e) {}
  console.log("Apps del PC: " + Object.values(APPS).map(a => a[0]).join(", ") + " (accesos directos con el logo nuevo y su .exe en " + path.join(CARPETA, "Apps") + ")");
}

// abierta desde la carpeta fija: Windows no deja reemplazar sus archivos
const abiertas = ps(`@(Get-Process RandomStudio -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '${destino}\\*' }).Count`);
if (Number(abiertas) > 0) {
  // v3.33: con la app abierta, si solo cambia el código (mismo Electron), se deja preparada al lado y la propia app
  // enseña «Hay una versión nueva · Actualizar ahora» (electron/actualizar.cjs hace el cambio al reiniciarse)
  // el .exe cambia en cada build (lleva la huella del código), así que se compara la versión de Electron apuntada al instalar
  let instalado = ""; try { instalado = fs.readFileSync(path.join(destino, "electron-version.txt"), "utf8").trim(); } catch (e) {}
  // (4.11.0) un equipo instalado a mano (sin electron-version.txt): se le pregunta al propio .exe
  if (!instalado) { try { instalado = execSync(`"${exe}" -p process.versions.electron`, { encoding: "utf8", env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" } }).trim(); } catch (e) {} }
  if (instalado && instalado === electronVersion) {
    // v3.35: la versión nueva se deja APARTE (no se toca la instalada); la app la carga al pulsar «Actualizar ahora»
    const dirV = path.join(destino, "versiones"), archivo = `RandomStudio-${version}.asar`;
    fs.mkdirSync(dirV, { recursive: true });
    const datos = fs.readFileSync(path.join(origen, "resources", "app.asar"));
    fs.writeFileSync(path.join(dirV, archivo), datos);
    const sha256 = (await import("crypto")).createHash("sha256").update(datos).digest("hex");
    fs.writeFileSync(path.join(dirV, "pendiente.json"), JSON.stringify({ version, archivo, sha256 }));
    ponerIco(); atajos(); appsPC();
    console.log(`OK: RandomStudio ${version} preparada; la app avisará para actualizar (sin cerrarla ahora).`);
    process.exit(0);
  }
  console.error("RandomStudio está abierto y esta versión cambia Electron: ciérralo y vuelve a ejecutar `npm run instalar`."); process.exit(1);
}

// copia espejo (lo que sobra de la versión anterior se quita)
const r = spawnSync("robocopy", [origen, destino, "/MIR", "/XD", "versiones", "/NFL", "/NDL", "/NJH", "/NJS", "/NP", "/R:2", "/W:1"], { encoding: "utf8" });
if (r.status >= 8) { console.error("robocopy falló:", r.stdout, r.stderr); process.exit(1); }

fs.writeFileSync(path.join(destino, "electron-version.txt"), electronVersion);
for (const f of ["app.asar.nueva", "app.asar.nueva.json"]) { try { fs.unlinkSync(path.join(destino, "resources", f)); } catch (e) {} }   // restos del sistema antiguo
try { fs.unlinkSync(path.join(destino, "versiones", "pendiente.json")); } catch (e) {}

ponerIco(); atajos(); appsPC();

// los ejecutables portables de antes (una sola versión)
for (const f of fs.readdirSync(CARPETA)) {
  if (/^RandomStudio[ -]\d+\.\d+\.\d+\.exe$/i.test(f)) { try { fs.unlinkSync(path.join(CARPETA, f)); console.log("Quitado", f); } catch (e) { console.warn("No pude quitar", f, "(¿abierto?)"); } }
}
console.log(`OK: RandomStudio ${version} en ${exe}`);
