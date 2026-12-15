/* (12-12, 4.113.0) LA SESIÓN DE INSTAGRAM DEL CONVERTIDOR DE REDES (MDM › Telepizza Jaén).
 * Él (por la sesión RandomStudio): «ver y bajar desde el perfil de Instagram de Telepizza España… con una sesión de
 * Instagram… entrará con su cuenta personal y le da igual que se la limiten». Sin sesión Instagram no deja ver una cuenta
 * (yt-dlp «[instagram:user] Unable to extract data»; web_profile_info da 429).
 *  - Él entra en SU ventana (partición persistente «persist:instagram»): el Studio nunca ve, pide ni guarda la contraseña.
 *  - Para leer un perfil se hacen, desde esa sesión, las mismas peticiones que la web de Instagram (una ventana oculta en
 *    instagram.com), DESPACIO: como mínimo 4-7 s entre peticiones, 12 publicaciones por página y 25 páginas por perfil (300).
 *  - Para bajar, yt-dlp recibe las cookies de esa sesión en un archivo temporal que se borra al terminar; y entre dos
 *    descargas de Instagram con sesión pasan al menos 8-15 s (las ráfagas son lo que hace que Instagram limite la cuenta).
 * Ver manuales/convertidor-redes.md › «Instagram con sesión». */
const { app, BrowserWindow, ipcMain, session, nativeImage } = require("electron");
const fs = require("fs");
const path = require("path");

const PARTICION = "persist:instagram";
const APP_ID = "936619743392459";        // (el x-ig-app-id de la web de Instagram)
const POR_PAGINA = 12, MAX_PAGINAS = 25;   // (4.122.0) 300 como mucho: él quiere ver «todas las publicaciones»; antes 5 (60)
const ses = () => session.fromPartition(PARTICION);
const espera = (ms) => new Promise(r => setTimeout(r, ms));
const azar = (a, b) => a + Math.floor(Math.random() * (b - a));

let _uaPuesto = false;
function prepararSesion() {
  if (_uaPuesto) return ses();
  // (sin «Electron/…» ni el nombre de la app: con eso Instagram dice que el navegador no es compatible)
  ses().setUserAgent(app.userAgentFallback.replace(/\s(Electron|RandomStudio|random-studio)\/\S+/gi, ""));
  _uaPuesto = true;
  return ses();
}

async function cookies() { return prepararSesion().cookies.get({ domain: "instagram.com" }); }
async function estado() {
  const cs = await cookies();
  const s = cs.find(c => c.name === "sessionid" && c.value);
  if (!s) return { dentro: false };
  const u = cs.find(c => c.name === "ds_user_id");
  return { dentro: true, usuarioId: u ? u.value : null, caduca: s.expirationDate ? new Date(s.expirationDate * 1000).toISOString() : null };
}

/* ---------------- entrar y salir ---------------- */
let ventanaEntrar = null;
function entrar() {
  if (ventanaEntrar && !ventanaEntrar.isDestroyed()) { ventanaEntrar.focus(); return { ok: true }; }
  prepararSesion();
  ventanaEntrar = new BrowserWindow({ width: 460, height: 780, title: "Instagram · iniciar sesión", backgroundColor: "#000000", autoHideMenuBar: true,
    webPreferences: { partition: PARTICION, contextIsolation: true, nodeIntegration: false, sandbox: true } });
  ventanaEntrar.loadURL("https://www.instagram.com/accounts/login/");
  // (fuera de instagram.com, al navegador de verdad: no se navega a otros sitios en esta ventana)
  ventanaEntrar.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  // se cierra sola al ver la sesión hecha
  const t = setInterval(async () => {
    if (!ventanaEntrar || ventanaEntrar.isDestroyed()) { clearInterval(t); return; }
    try { if ((await estado()).dentro && !/\/accounts\/(login|onetap|two_factor|challenge)/.test(ventanaEntrar.webContents.getURL())) { clearInterval(t); setTimeout(() => { try { ventanaEntrar.close(); } catch (x) {} }, 1500); } } catch (x) {}
  }, 2000);
  ventanaEntrar.on("closed", () => { clearInterval(t); ventanaEntrar = null; avisar(); });
  return { ok: true };
}
async function salir() {
  try { if (ventanaOculta && !ventanaOculta.isDestroyed()) ventanaOculta.destroy(); } catch (x) {}
  ventanaOculta = null;
  await prepararSesion().clearStorageData();
  avisar();
  return { ok: true };
}
const _oyentes = new Set();
function avisar() { estado().then(e => { for (const wc of _oyentes) { try { if (!wc.isDestroyed()) wc.send("ig-estado", e); } catch (x) {} } }).catch(() => {}); }

/* ---------------- leer un perfil (las peticiones de la web, despacio) ---------------- */
let ventanaOculta = null, _ultimaPeticion = 0, _cadena = Promise.resolve();
async function oculta() {
  if (ventanaOculta && !ventanaOculta.isDestroyed()) return ventanaOculta;
  prepararSesion();
  ventanaOculta = new BrowserWindow({ show: false, width: 400, height: 400, webPreferences: { partition: PARTICION, contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  await ventanaOculta.loadURL("https://www.instagram.com/robots.txt");   // (mismo origen, sin cargar la web entera)
  return ventanaOculta;
}
/** Una petición GET a la API de la web, de una en una y con pausa de persona entre ellas. */
function pedir(ruta) {
  const r = _cadena.then(async () => {
    const falta = _ultimaPeticion + azar(4000, 7000) - Date.now();
    if (falta > 0) await espera(falta);
    _ultimaPeticion = Date.now();
    const w = await oculta();
    const csrf = ((await cookies()).find(c => c.name === "csrftoken") || {}).value || "";
    return w.webContents.executeJavaScript(`fetch(${JSON.stringify(ruta)}, { credentials: "include", headers: { "x-ig-app-id": "${APP_ID}", "x-requested-with": "XMLHttpRequest", "x-csrftoken": ${JSON.stringify(csrf)}, "x-asbd-id": "129477" } })
      .then(async r => ({ status: r.status, texto: await r.text() })).catch(e => ({ status: 0, texto: String(e) }))`, true);
  });
  _cadena = r.catch(() => {});
  const fallo = (m, st, grave) => { const e = new Error(m); e.status = st; e.grave = !!grave; return e; };
  return r.then(({ status, texto }) => {
    registrar(ruta, status, texto);
    if (status === 429) throw fallo("Instagram pide parar un rato (demasiadas peticiones). Espera 10-15 minutos.", status, true);
    if (status === 401 || status === 403 || /"require_login"\s*:\s*true|login_required/.test(texto)) throw fallo("La sesión de Instagram del Studio ha caducado: vuelve a entrar.", status, true);
    if (status === 404) throw fallo("Instagram no encuentra eso.", 404);
    if (status !== 200) throw fallo("Instagram respondió " + status, status);
    try { return JSON.parse(texto); } catch (x) { throw fallo("Instagram no devolvió datos (¿ha pedido verificar la cuenta? Abre «Entrar» y míralo).", status); }
  });
}
/** (4.123.0) Lo que contesta Instagram, para ver qué pasa cuando algo falla: ruta, estado y el principio de la respuesta
 *  (nunca cookies ni cabeceras). userData\redes\ig_registro.txt, las últimas ~200 líneas. */
function registrar(ruta, status, texto) {
  try {
    const f = path.join(app.getPath("userData"), "redes", "ig_registro.txt");
    fs.mkdirSync(path.dirname(f), { recursive: true });
    let viejo = ""; try { viejo = fs.readFileSync(f, "utf8"); } catch (x) {}
    const linea = new Date().toISOString() + " " + status + " " + String(ruta).slice(0, 160) + " :: " + String(texto || "").replace(/\s+/g, " ").slice(0, status === 200 ? 120 : 400);
    fs.writeFileSync(f, viejo.split("\n").filter(Boolean).slice(-200).concat(linea).join("\n") + "\n", "utf8");
  } catch (x) {}
}
const usuarioDe = (url) => { const m = String(url || "").match(/instagram\.com\/([A-Za-z0-9._]{1,30})\/?(?:reels\/?)?(?:[?#]|$)/i); return m && !/^(p|reel|reels|tv|stories|explore|accounts)$/i.test(m[1]) ? m[1] : null; };
const _mayor = (cs) => (cs || []).filter(c => c && c.url).sort((a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0));
/** La miniatura a ~240 px en JPEG (data:), bajada en el PC: así se ve también en el móvil (el CDN no deja enlazarla). */
async function miniatura(item, ancho) {
  const cs = _mayor((item.image_versions2 || {}).candidates || ((item.carousel_media || [])[0] && item.carousel_media[0].image_versions2 || {}).candidates);
  const c = cs.filter(x => (x.width || 0) >= ancho).pop() || cs[0];
  if (!c) return null;
  try {
    const r = await prepararSesion().fetch(c.url, { headers: { Accept: "image/jpeg,image/png;q=0.9,*/*;q=0.5" } });
    if (!r.ok) return null;
    let img = nativeImage.createFromBuffer(Buffer.from(await r.arrayBuffer()));
    if (img.isEmpty()) return null;
    const t = img.getSize(); if (t.width > ancho) img = img.resize({ width: ancho, quality: "good" });
    return "data:image/jpeg;base64," + img.toJPEG(ancho > 160 ? 70 : 55).toString("base64");
  } catch (x) { return null; }
}
const _perfiles = new Map();   // usuario → { id, nombre, paginas, cursor } (para «Cargar más» sin volver a pedir el perfil)
/** Una página (12) de las publicaciones de un perfil. `mas` = la siguiente página del mismo perfil. */
async function listar(url, o = {}) {
  if (!(await estado()).dentro) throw new Error("Para ver una cuenta de Instagram, primero entra con tu cuenta de Instagram en el convertidor («Entrar en Instagram»).");
  const usuario = usuarioDe(url);
  if (!usuario) throw new Error("Eso no es el enlace de una cuenta de Instagram (tiene que ser instagram.com/usuario).");
  let p = _perfiles.get(usuario.toLowerCase()), j = null;
  if (!o.mas || !p) {
    // (4.123.0) web_profile_info contestó 404 con una cuenta que existe (@telepizza_es, 15-12): ahora se prueba primero el
    // feed por nombre (da la cuenta Y la primera página de una vez) y, si no, web_profile_info y la búsqueda.
    const errores = [];
    let u = null;
    try {
      j = await pedir("/api/v1/feed/user/" + encodeURIComponent(usuario) + "/username/?count=" + POR_PAGINA);
      if (j && j.user && (j.user.pk || j.user.id)) u = { id: String(j.user.pk || j.user.id), username: j.user.username || usuario, full_name: j.user.full_name };
      else j = null;
    } catch (x) { if (x.grave) throw x; errores.push(x); j = null; }
    if (!u) {
      try {
        const k = await pedir("/api/v1/users/web_profile_info/?username=" + encodeURIComponent(usuario));
        const v = k && k.data && k.data.user;
        if (v) { if (v.is_private && !v.followed_by_viewer) throw new Error("Esa cuenta es privada."); u = v; }
      } catch (x) { if (x.grave || /privada/.test(x.message)) throw x; errores.push(x); }
    }
    if (!u) {
      try {
        const k = await pedir("/web/search/topsearch/?context=blended&query=" + encodeURIComponent(usuario) + "&include_reel=false");
        const v = ((k && k.users) || []).map(x => x.user).find(x => x && String(x.username).toLowerCase() === usuario.toLowerCase());
        if (v) u = { id: String(v.pk || v.pk_id || v.id), username: v.username, full_name: v.full_name };
      } catch (x) { if (x.grave) throw x; errores.push(x); }
    }
    if (!u) throw new Error("Instagram no encuentra la cuenta @" + usuario + (errores.length && errores.every(e => e.status === 404) ? ". Mira que el nombre esté bien escrito (con _ si lo lleva)." : ": " + ((errores[errores.length - 1] || {}).message || "no se pudo leer")));
    p = { id: u.id, usuario: u.username, nombre: u.full_name || u.username, paginas: 0, cursor: null, fin: false };
    _perfiles.set(usuario.toLowerCase(), p);
  }
  if (p.fin) return { cuenta: "@" + p.usuario + (p.nombre && p.nombre !== p.usuario ? " (" + p.nombre + ")" : ""), red: "instagram", entradas: [], hayMas: false };
  if (p.paginas >= MAX_PAGINAS) throw new Error("Ya van " + (MAX_PAGINAS * POR_PAGINA) + " publicaciones de esta cuenta: para no forzar tu cuenta de Instagram, no se cargan más.");
  if (!j) j = await pedir("/api/v1/feed/user/" + encodeURIComponent(p.id) + "/?count=" + POR_PAGINA + (p.cursor ? "&max_id=" + encodeURIComponent(p.cursor) : ""));
  p.paginas++; p.cursor = j.next_max_id || null; p.fin = !j.more_available || !p.cursor;
  const ancho = o.movil ? 120 : 240, entradas = [];
  for (const it of (j.items || [])) {
    const code = it.code; if (!code) continue;
    const video = it.media_type === 2 || (it.media_type === 8 && (it.carousel_media || []).some(m => m.media_type === 2));
    const n = it.media_type === 8 ? (it.carousel_media || []).length : 1;
    entradas.push({ url: "https://www.instagram.com/" + (it.product_type === "clips" ? "reel" : "p") + "/" + code + "/", id: code,
      titulo: String((it.caption && it.caption.text) || "").slice(0, 300), tipo: it.media_type === 8 ? "carrusel" : video ? "video" : "foto", n,
      duracion: it.video_duration ? Math.round(it.video_duration) : null, vistas: it.play_count != null ? it.play_count : it.view_count != null ? it.view_count : null,
      fecha: it.taken_at || null, miniatura: await miniatura(it, ancho) });
  }
  return { cuenta: "@" + p.usuario + (p.nombre && p.nombre !== p.usuario ? " (" + p.nombre + ")" : ""), red: "instagram", entradas, hayMas: !p.fin && p.paginas < MAX_PAGINAS };
}

/* ---------------- las cookies para yt-dlp (y la pausa entre descargas) ---------------- */
let _ultimaBajada = 0;
/** Si hay sesión: escribe las cookies (formato Netscape) en un archivo temporal y espera su turno. Devuelve la ruta
 *  (que hay que borrar con `soltarCookies`) o null si no hay sesión. */
async function cookiesParaBajar() {
  const cs = await cookies();
  if (!cs.some(c => c.name === "sessionid" && c.value)) return null;
  const falta = _ultimaBajada + azar(8000, 15000) - Date.now();
  if (falta > 0) await espera(falta);
  _ultimaBajada = Date.now();
  const lineas = ["# Netscape HTTP Cookie File"];
  for (const c of cs) {
    const dom = (c.domain || "").startsWith(".") ? c.domain : "." + String(c.domain || "instagram.com").replace(/^\./, "");
    lineas.push([dom, "TRUE", c.path || "/", c.secure ? "TRUE" : "FALSE", String(Math.round(c.expirationDate || (Date.now() / 1000 + 86400))), c.name, c.value].join("\t"));
  }
  const d = path.join(app.getPath("userData"), "redes", "tmp");
  fs.mkdirSync(d, { recursive: true });
  const f = path.join(d, "ig_" + process.pid + "_" + Date.now() + ".txt");
  fs.writeFileSync(f, lineas.join("\n") + "\n", { encoding: "utf8", mode: 0o600 });
  return f;
}
function soltarCookies(f) { if (f) { try { fs.unlinkSync(f); } catch (x) {} } }
// (si el Studio se cerró a mitad de una descarga, el archivo de la vez anterior se borra al arrancar)
app.whenReady().then(() => { try { const d = path.join(app.getPath("userData"), "redes", "tmp"); for (const n of fs.readdirSync(d)) if (/^ig_/.test(n)) fs.unlinkSync(path.join(d, n)); } catch (x) {} });

ipcMain.handle("ig-estado", async (e) => { _oyentes.add(e.sender); try { return await estado(); } catch (x) { return { dentro: false, error: x.message }; } });
ipcMain.handle("ig-entrar", async () => entrar());
ipcMain.handle("ig-salir", async () => salir());
ipcMain.handle("ig-listar", async (e, o) => { try { return { ok: true, ...(await listar(o && o.url, { mas: !!(o && o.mas) })) }; } catch (x) { return { error: x.message || String(x) }; } });

module.exports = { estadoInstagram: estado, listarInstagram: listar, cookiesParaBajar, soltarCookies, esCuentaInstagram: (u) => !!usuarioDe(u) };
