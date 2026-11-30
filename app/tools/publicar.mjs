/* Copia la build (un solo archivo) al index.html del repo, que GitHub Pages sirve al móvil. */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const origen = path.join(raiz, "dist", "index.html");
const destino = path.join(raiz, "..", "index.html");
if (!fs.existsSync(origen)) { console.error("Primero ejecuta la build (npm run build)"); process.exit(1); }
fs.copyFileSync(origen, destino);
console.log("OK: build copiada a " + destino);

// 30-11: RandomCash, su propia «app» en el móvil: la MISMA build con su nombre, su icono verde y su manifiesto
// (al «Añadir a pantalla de inicio» desde cash.html sale el icono de RandomCash y abre directo sus cuentas)
let cash = fs.readFileSync(origen, "utf8");
const cambios = [
  [/<title>[^<]*<\/title>/, "<title>RandomCash</title>"],
  [/<meta name="apple-mobile-web-app-title" content="[^"]*">/, '<meta name="apple-mobile-web-app-title" content="RandomCash">'],
  [/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="#09090B">'],
  [/<link rel="manifest" href="[^"]*">/, '<link rel="manifest" href="cash.webmanifest">'],
  [/<link rel="apple-touch-icon" href="[^"]*">/, '<link rel="apple-touch-icon" href="cash-180.png">'],
];
for (const [re, por] of cambios) {
  if (!re.test(cash)) { console.error("cash.html: no encuentro " + re); process.exit(1); }
  cash = cash.replace(re, por);
}
fs.writeFileSync(path.join(raiz, "..", "cash.html"), cash);
console.log("OK: cash.html (RandomCash) creada");
