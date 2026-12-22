/* Copia la build (un solo archivo) al index.html del repo, que GitHub Pages sirve al móvil. */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { buscarClaves } from "./buscar_claves.mjs";

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
// (22-12, 4.177.0) el repositorio es público: si hay una clave en lo que se va a subir, no se publica
const claves = buscarClaves();
if (!claves.ok) { console.error("NO se publica, hay claves a la vista:\n  " + claves.malos.join("\n  ")); process.exit(1); }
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

// 1-12: RandomFit (su gimnasio), igual: la MISMA build con su nombre, su icono naranja y su manifiesto
let fit = fs.readFileSync(origen, "utf8");
for (const [re, por] of [
  [/<title>[^<]*<\/title>/, "<title>RandomFit</title>"],
  [/<meta name="apple-mobile-web-app-title" content="[^"]*">/, '<meta name="apple-mobile-web-app-title" content="RandomFit">'],
  [/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="#09090B">'],
  [/<link rel="manifest" href="[^"]*">/, '<link rel="manifest" href="fit.webmanifest">'],
  [/<link rel="apple-touch-icon" href="[^"]*">/, '<link rel="apple-touch-icon" href="fit-180.png">'],
]) {
  if (!re.test(fit)) { console.error("fit.html: no encuentro " + re); process.exit(1); }
  fit = fit.replace(re, por);
}
fs.writeFileSync(path.join(raiz, "..", "fit.html"), fit);
console.log("OK: fit.html (RandomFit) creada");

// 8-12: RandomFood (comida con Claudia), igual: la MISMA build con su nombre, su icono rojo y su manifiesto
let food = fs.readFileSync(origen, "utf8");
for (const [re, por] of [
  [/<title>[^<]*<\/title>/, "<title>RandomFood</title>"],
  [/<meta name="apple-mobile-web-app-title" content="[^"]*">/, '<meta name="apple-mobile-web-app-title" content="RandomFood">'],
  [/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="#09090B">'],
  // (9-12) el manifiesto, solo fuera del iPhone: en Android, Chrome lo necesita para «Instalar aplicación» (si no, crea un
  // acceso directo); en el iPhone, sin manifiesto, «Añadir a pantalla de inicio» guarda la dirección de ese momento, que
  // lleva la llave para entrar sin volver a hacer login (food/instalar.jsx). window.__rfoHtml: esta es la food.html de verdad.
  [/<link rel="manifest" href="[^"]*">/, '<script>window.__rfoHtml=1;(function(){var u=navigator.userAgent,i=/iPhone|iPad|iPod/.test(u)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);if(!i){var l=document.createElement("link");l.rel="manifest";l.href="food.webmanifest";document.head.appendChild(l)}})()</script>'
    + '<meta name="description" content="Fotos de lo que comes, notas con tu gente y lo que merece repetirse.">'
    + '<meta property="og:type" content="website"><meta property="og:site_name" content="RandomFood"><meta property="og:title" content="RandomFood">'
    + '<meta property="og:description" content="Fotos de lo que comes, notas con tu gente y lo que merece repetirse.">'
    + '<meta property="og:url" content="https://manugrraa.github.io/random-studio/food.html">'
    + '<meta property="og:image" content="https://manugrraa.github.io/random-studio/food-og.png?v=2"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">'
    + '<meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="https://manugrraa.github.io/random-studio/food-og.png?v=2">'],
  [/<link rel="apple-touch-icon" href="[^"]*">/, '<link rel="apple-touch-icon" href="food-180.png">'],
  [/<link rel="icon" type="image\/svg\+xml" href="[^"]*">/, '<link rel="icon" type="image/png" sizes="32x32" href="food-web-32.png"><link rel="icon" type="image/png" sizes="192x192" href="food-web-192.png">'],
]) {
  if (!re.test(food)) { console.error("food.html: no encuentro " + re); process.exit(1); }
  food = food.replace(re, por);
}
fs.writeFileSync(path.join(raiz, "..", "food.html"), food);
console.log("OK: food.html (RandomFood) creada");

// 10-12: MDM Studio (la organización de MDM con Dani), igual: la MISMA build con su nombre, su icono amarillo y su manifiesto
let mdm = fs.readFileSync(origen, "utf8");
for (const [re, por] of [
  [/<title>[^<]*<\/title>/, "<title>MDM Studio</title>"],
  [/<meta name="apple-mobile-web-app-title" content="[^"]*">/, '<meta name="apple-mobile-web-app-title" content="MDM Studio">'],
  [/<meta name="theme-color" content="[^"]*">/, '<meta name="theme-color" content="#09090B">'],
  [/<link rel="manifest" href="[^"]*">/, '<link rel="manifest" href="mdm.webmanifest">'],
  [/<link rel="apple-touch-icon" href="[^"]*">/, '<link rel="apple-touch-icon" href="mdm-180.png">'],
]) {
  if (!re.test(mdm)) { console.error("mdm.html: no encuentro " + re); process.exit(1); }
  mdm = mdm.replace(re, por);
}
fs.writeFileSync(path.join(raiz, "..", "mdm.html"), mdm);
console.log("OK: mdm.html (MDM Studio) creada");

// (2-12, 4.38.4) la versión publicada, en un archivo diminuto: la web la mira y se pone al día sola (actualizar_web.js)
const version = JSON.parse(fs.readFileSync(path.join(raiz, "package.json"), "utf8")).version;
if (!fit.includes(version)) { console.error("La build no lleva la versión " + version + " (¿falta npx vite build?)"); process.exit(1); }
fs.writeFileSync(path.join(raiz, "..", "version.json"), JSON.stringify({ version }) + "\n");
console.log("OK: version.json (" + version + ")");
