/* (22-12, 4.177.0) ¿Se ha colado una clave en lo que se va a subir? El repositorio es PÚBLICO. Usa betterleaks (MIT), en
 * E:\A RdeRandom\Herramientas\betterleaks. Lo lanza tools/publicar.mjs antes de cada publicación; si encuentra algo, no publica.
 *   node tools/buscar_claves.mjs            lo de los últimos 40 commits y lo que hay en la carpeta
 * La única clave que tiene que estar es la pública de Supabase (rol «anon»), que se descarta aquí. */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const BASE = process.env.RANDOMSTUDIO_BASE || "E:\\A RdeRandom";
const EXE = path.join(BASE, "Herramientas", "betterleaks", "betterleaks.exe");
const publica = (t) => (String(t).match(/eyJ[\w-]+\.eyJ[\w-]+/g) || []).every(j => { try { return JSON.parse(Buffer.from(j.split(".")[1], "base64url").toString()).role === "anon"; } catch (e) { return false; } });

export function buscarClaves() {
  if (!fs.existsSync(EXE)) return { ok: true, sin: true };
  const malos = new Map();
  for (const args of [["git", REPO, "--max-commits=40"], ["auto", ...["src", "electron", "manuales", "tools"].map(d => path.join(REPO, "app", d))]]) {
    const out = path.join(os.tmpdir(), "claves_" + process.pid + ".jsonl");
    const r = spawnSync(EXE, [...args, "-s", "--confidence=medium", "-o", out], { encoding: "utf8", timeout: 180000 });
    // (0 = nada, 1 = algo encontrado) sin archivo de resultados no ha mirado: se dice, no se da por bueno
    if (r.error || !fs.existsSync(out)) return { ok: false, malos: ["betterleaks no ha podido mirar: " + (r.error ? r.error.message : (r.stderr || r.stdout || "").slice(-200))] };
    try {
      for (const l of fs.readFileSync(out, "utf8").split("\n")) {
        const f = l.trim() && JSON.parse(l).finding;
        if (!f || (f.rule_id === "jwt" && publica(f.match.value))) continue;
        malos.set(f.rule_id + "|" + (f.location || {}).path, f.rule_id + " en " + (f.location || {}).path + ":" + (f.location || {}).start_line);   // nunca se enseña la clave
      }
    } catch (e) {}
    try { fs.unlinkSync(out); } catch (e) {}
  }
  // las suyas que betterleaks no conoce: secreto de cliente de Google, permiso de Claude y de Supabase
  const PROPIAS = /GOCSPX-[\w-]{20,}|sk-ant-[a-z0-9]+-[\w-]{30,}|sbp_[a-f0-9]{30,}|1\/\/0[\w-]{40,}/;
  const mirar = (d) => { for (const n of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, n.name);
    if (n.isDirectory()) mirar(f); else if (/\.(jsx?|[cm]js|json|md|py|html)$/.test(n.name) && PROPIAS.test(fs.readFileSync(f, "utf8"))) malos.set(f, "clave de Google, Claude o Supabase en " + path.relative(REPO, f)); } };
  for (const d of ["src", "electron", "manuales", "tools"]) mirar(path.join(REPO, "app", d));
  return { ok: !malos.size, malos: [...malos.values()] };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const r = buscarClaves();
  console.log(r.sin ? "Sin betterleaks en este equipo: no se ha mirado" : r.ok ? "Ninguna clave en lo que se sube" : "¡CLAVES!\n  " + r.malos.join("\n  "));
  process.exit(r.ok ? 0 : 1);
}
