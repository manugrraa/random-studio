import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";
import { readFileSync } from "fs";

// v3.37.3: la versión sale SOLO de package.json (antes estaba repetida en base.jsx y, si no se cambiaban las dos,
// la app creía ser más vieja y pedía actualizar sin parar)
const VERSION = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")).version;

// (4.49.0) los nombres de lo que el escritorio da en window.studioFS (electron/preload.cjs). En el móvil no existen: si
// algo los usa sin querer, src/red_movil.js lo reconoce y avisa «esto se hace en el PC» en vez de no hacer nada
const PRELOAD = readFileSync(new URL("./electron/preload.cjs", import.meta.url), "utf8");
const API_PC = [...PRELOAD.slice(PRELOAD.indexOf('exposeInMainWorld("studioFS"')).matchAll(/^\s{2}(\w+)\s*:/gm)].map(m => m[1]);

// Un único index.html autocontenido: sirve igual para GitHub Pages (móvil)
// y para Electron (escritorio), sin CDNs ni compilación en el navegador.
export default defineConfig({
  base: "./",
  define: { __APP_VERSION__: JSON.stringify(VERSION), __API_PC__: JSON.stringify(API_PC) },
  plugins: [react(), viteSingleFile()],
  build: {
    target: "es2019",
    chunkSizeWarningLimit: 4000
  }
});
