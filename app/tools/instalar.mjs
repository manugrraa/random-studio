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
    ponerIco(); atajos();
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

ponerIco(); atajos();

// los ejecutables portables de antes (una sola versión)
for (const f of fs.readdirSync(CARPETA)) {
  if (/^RandomStudio[ -]\d+\.\d+\.\d+\.exe$/i.test(f)) { try { fs.unlinkSync(path.join(CARPETA, f)); console.log("Quitado", f); } catch (e) { console.warn("No pude quitar", f, "(¿abierto?)"); } }
}
console.log(`OK: RandomStudio ${version} en ${exe}`);
