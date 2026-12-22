// Recorre RandomCash en un Chrome sin ventana con pantalla.html y saca capturas y desbordes de cada pantalla, con datos INVENTADOS.
//   1) copiar pantalla.html a app/prueba_cash.html y servir app/ con vite  2) node tools/pruebas_cash/capturas.mjs http://localhost:5193 <carpeta> [393x852,360x740] [pasos.mjs]
import { spawn } from "node:child_process"; import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { pathToFileURL } from "node:url";
const [url, carpeta, tams = "393x852", pasos] = process.argv.slice(2);
const exe = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"].find(fs.existsSync);
const perfil = fs.mkdtempSync(path.join(process.env.TEMP_CAPTURAS || os.tmpdir(), "cap-")), puerto = 9300 + Math.floor(Math.random() * 500);
const ch = spawn(exe, ["--headless=new", "--remote-debugging-port=" + puerto, "--user-data-dir=" + perfil, "--hide-scrollbars", "--no-first-run", "about:blank"], { stdio: "ignore" });
const w = (ms) => new Promise(r => setTimeout(r, ms));
try {
  let pg; for (let i = 0; i < 40 && !pg; i++) { await w(250); pg = await fetch(`http://127.0.0.1:${puerto}/json`).then(r => r.json()).then(l => l.find(x => x.type === "page")).catch(() => null); }
  const ws = new WebSocket(pg.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r); let id = 0; const esp = {}, errores = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { esp[d.id](d); delete esp[d.id]; } else if (d.method === "Runtime.exceptionThrown") errores.push(d.params.exceptionDetails.exception?.description?.slice(0, 300) || d.params.exceptionDetails.text); else if (d.method === "Page.javascriptDialogOpening") cdp("Page.handleJavaScriptDialog", { accept: true }); };
  const cdp = (method, params = {}) => new Promise(r => { const n = ++id; esp[n] = r; ws.send(JSON.stringify({ id: n, method, params })); });
  const js = async (t) => { const r = await cdp("Runtime.evaluate", { expression: `(async()=>{${t}})()`, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || "js"); return r.result.result.value; };
  await cdp("Page.enable"); await cdp("Emulation.setFocusEmulationEnabled", { enabled: true }); await cdp("Runtime.enable"); fs.mkdirSync(carpeta, { recursive: true });
  const guion = pasos ? (await import(pathToFileURL(path.resolve(pasos)))).default : (await import("./pantallas.mjs")).default;
  for (const tam of tams.split(",")) {
    const [an, al] = tam.split("x").map(Number), movil = an < 820;
    await cdp("Emulation.setDeviceMetricsOverride", { width: an, height: al, deviceScaleFactor: 2, mobile: movil }); await cdp("Emulation.setTouchEmulationEnabled", { enabled: movil });
    const foto = async (n) => { await w(350); const r = await cdp("Page.captureScreenshot", { format: "jpeg", quality: 82 }); fs.writeFileSync(path.join(carpeta, tam + " " + n + ".jpg"), Buffer.from(r.result.data, "base64"));
      const d = await js(`const c=document.querySelector(".rc-cuerpo"),v=document.querySelector(".rc-ventana"),fuera=[];for(const e of document.querySelectorAll(".rc-app *")){const r=e.getBoundingClientRect();if(r.width&&r.right>innerWidth+1&&!e.closest(".rc-tira")&&!e.closest("svg"))fuera.push(e.tagName+" "+(e.innerText||"").slice(0,30))}
        const chicos=[...document.querySelectorAll(".rc-app button,.rc-app select,.rc-app a")].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.height<36&&r.bottom>0&&r.top<innerHeight}).map(e=>(e.innerText||e.title||e.tagName).trim().replace(/\\n/g," ").slice(0,24)+" "+Math.round(e.getBoundingClientRect().height));
        const letra=[...document.querySelectorAll(".rc-app input:not([type=checkbox]):not([type=range]):not([type=file]),.rc-app select")].filter(e=>e.offsetParent&&parseFloat(getComputedStyle(e).fontSize)<16).length;
        return {ancho:[document.documentElement.scrollWidth,c&&c.scrollWidth-c.clientWidth,v&&v.scrollWidth-v.clientWidth],fuera:fuera.slice(0,4),chicos:[...new Set(chicos)].slice(0,12),letraChica:letra}`);
      console.log(tam, n.padEnd(22), JSON.stringify(d)); };
    await cdp("Page.navigate", { url: url + "/prueba_cash.html?sembrar" }); await w(1500); await js("localStorage.clear();indexedDB.deleteDatabase('randomcash')"); await cdp("Page.navigate", { url: url + "/prueba_cash.html?sembrar&" + tam });
    for (let i = 0; i < 80; i++) { await w(300); if (await js("return !!(window.P&&P.listo&&document.querySelector('input[type=password]'))").catch(() => false)) break; }
    await guion({ js, foto, w, cdp, movil });
  }
  console.log("errores:", errores.length ? errores : "ninguno"); ws.close();
} finally { ch.kill(); await w(800); try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (e) {} }
