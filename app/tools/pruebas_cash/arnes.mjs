// Arnés: junta los módulos de RandomCash para Node con una nube y dos dispositivos falsos (cada uno su localStorage y su reloj)
import { createRequire } from "node:module"; import { pathToFileURL } from "node:url"; import fs from "node:fs";
export const APP = (process.env.CASH_APP || import.meta.dirname + "/../..").replace(/\\/g, "/");
const esbuild = createRequire(APP + "/package.json")("esbuild");
const S = import.meta.dirname.replace(/\\/g, "/");
let n = 0;
export async function dispositivo(nube) {
  const r = await esbuild.build({ stdin: { contents: `export * as M from "${APP}/src/cash/modelo.js"; export * as C from "${APP}/src/cash/cripto.js"; export * as N from "${APP}/src/cash/nube.js"; export * as I from "${APP}/src/cash/importar.js";`, resolveDir: APP },
    bundle: true, write: false, format: "esm", define: { "import.meta.env.DEV": "false" },
    plugins: [{ name: "stubs", setup(b) { b.onResolve({ filter: /^\.\.\/(datos|seguridad)$/ }, a => ({ path: S + "/stubs/" + a.path.slice(3) + ".js" })); } }] });
  const f = S + "/_disp" + process.pid + "_" + (n++) + ".mjs";
  const mem = {}; const id = "__LS" + process.pid + "_" + n; const ls = { getItem: k => k in mem ? mem[k] : null, setItem: (k, v) => { if (ls.lleno) throw new Error("QuotaExceeded"); mem[k] = String(v); }, removeItem: k => { delete mem[k]; } };
  globalThis[id] = ls; globalThis[id + "N"] = nube;
  const code = `const localStorage = globalThis.${id}; const __N = () => globalThis.${id}N; const fetch = (...a) => __N().fetch(...a);\n` + r.outputFiles[0].text.replaceAll("globalThis.__NUBE", `globalThis.${id}N`);
  fs.writeFileSync(f, code); const m = await import(pathToFileURL(f)); fs.unlinkSync(f);
  return { ...m, ls, mem };
}
globalThis.window = globalThis; if (!globalThis.location) globalThis.location = { hostname: "x" };
export function nubeFalsa() {
  let doc = null, fecha = 0; const nb = { sinRed: false, falla: {}, guardados: 0, reloj: () => Date.now(),
    load: async () => { if (nb.sinRed || nb.falla.load) throw new Error("Sin conexión"); return doc ? { data: structuredClone(doc), updated_at: new Date(fecha).toISOString() } : null; },
    fecha: async () => { if (nb.sinRed || nb.falla.fecha) throw new Error("Sin conexión"); return fecha; },
    save: async (d) => { if (nb.sinRed || nb.falla.save) throw new Error("Sin conexión"); doc = structuredClone(d); fecha = Math.max(fecha + 1, nb.reloj()); nb.guardados++; return fecha; },
    fetch: async (u, o) => { try { const b = JSON.parse(o.body); if (/api\/datos/.test(u)) { if (nb.conBase && b.base && doc && new Date(b.base).getTime() !== fecha) return { ok: false, status: 409, json: async () => ({ success: false, conflicto: true, data: structuredClone(doc), updated_at: new Date(fecha).toISOString(), error: 'Otro equipo acaba de guardar' }) }; const f = await nb.save(b.data); return { ok: true, status: 200, json: async () => ({ success: true, updated_at: new Date(f).toISOString() }) }; } return { ok: true, status: 200, json: async () => ({ success: true, ...(await nb.banco(b)) }) }; } catch (e) { return { ok: false, status: 500, json: async () => ({ success: false, error: e.message }) }; } },
    banco: async () => ({}), get doc() { return doc; }, set doc(x) { doc = x; } };
  return nb;
}
let ok = 0, mal = 0; export const t = (nombre, c, x) => { if (c) ok++; else { mal++; } console.log((c ? "ok    " : "FALLO ") + nombre + (!c && x !== undefined ? "  → " + JSON.stringify(x) : "")); };
export const fin = () => { console.log("\n" + ok + " bien, " + mal + " mal"); };
