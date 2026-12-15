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
  try { if (ventanaPerfil && !ventanaPerfil.isDestroyed()) ventanaPerfil.destroy(); } catch (x) {}
  ventanaPerfil = null; _plantilla = null; _perfiles.clear();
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
/** (4.124.0) La pausa de persona (4-7 s) entre dos peticiones a Instagram, de una en una. */
function turno() {
  const r = _cadena.then(async () => { const falta = _ultimaPeticion + azar(4000, 7000) - Date.now(); if (falta > 0) await espera(falta); _ultimaPeticion = Date.now(); });
  _cadena = r.catch(() => {});
  return r;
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
/* (15-12, 4.124.0) INSTAGRAM YA NO CONTESTA A /api/v1 DESDE LA WEB: web_profile_info, feed/user/... y topsearch dan 404
 * «Page Not Found» a todo el mundo (con su sesión buena, probado con @telepizza_es). La web de ahora lee las publicaciones
 * con GraphQL («PolarisProfilePostsTabContentQuery_connection»). Así que se hace como la web:
 *  1. Una ventana oculta abre el perfil de verdad (instagram.com/usuario) con su sesión y baja la página una vez: la web
 *     pide entonces la página 2 con esa consulta, y aquí se copia TAL CUAL (dirección, cabeceras y cuerpo, con sus fichas).
 *  2. Las páginas se piden repitiendo esa consulta con «after» = el marcador de la anterior (null = las 12 más nuevas) y
 *     «username» = la cuenta, desde la propia página. Los datos llegan con la misma forma que antes (code, media_type,
 *     caption, image_versions2, carousel_media…). Pausa de 4-7 s entre peticiones, como siempre.
 *  3. Si la cuenta tiene pocas publicaciones y la web no pide la 2.ª página, se usa la consulta copiada de otro perfil
 *     (cambiando «username»); y si no hay ninguna, lo que se ve en la página (sin descripción).
 * Probado el 15-12 con una copia de su sesión: 12 más nuevas + las 12 siguientes de @telepizza_es. */
const _perfiles = new Map();   // usuario → { usuario, nombre, cursor, paginas, fin }
let ventanaPerfil = null, _plantilla = null, _esperandoPlantilla = null;
async function ventanaDePerfil() {
  if (ventanaPerfil && !ventanaPerfil.isDestroyed()) return ventanaPerfil;
  prepararSesion();
  ventanaPerfil = new BrowserWindow({ show: false, width: 1200, height: 900, webPreferences: { partition: PARTICION, contextIsolation: true, nodeIntegration: false, sandbox: true, backgroundThrottling: false } });
  ventanaPerfil.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  ventanaPerfil.webContents.setAudioMuted(true);
  const dbg = ventanaPerfil.webContents.debugger;
  try { dbg.attach("1.3"); } catch (x) {}
  dbg.sendCommand("Network.enable", { maxPostDataSize: 65536 }).catch(() => {});
  dbg.on("message", (e, m, p) => {
    if (m !== "Network.requestWillBeSent" || !/instagram\.com\/(api\/graphql|graphql\/query)/.test(p.request.url)) return;
    const h = p.request.headers || {}, nombre = h["X-FB-Friendly-Name"] || h["x-fb-friendly-name"] || "";
    if (!/ProfilePostsTabContentQuery_connection/.test(nombre) || !p.request.postData) return;
    _plantilla = { url: p.request.url, headers: h, post: p.request.postData };
    if (_esperandoPlantilla) { _esperandoPlantilla(); _esperandoPlantilla = null; }
  });
  ventanaPerfil.on("closed", () => { ventanaPerfil = null; });
  return ventanaPerfil;
}
const js = (w, code) => w.webContents.executeJavaScript(code, true);
const POSTS_EN_PAGINA = "document.querySelectorAll('a[href*=\"/p/\"],a[href*=\"/reel/\"]').length";
/** Abre el perfil en la ventana oculta, comprueba que existe y consigue la consulta de las páginas. */
async function abrirPerfil(usuario) {
  const w = await ventanaDePerfil();
  await turno();
  const plantillaVieja = _plantilla; _plantilla = null;
  w.loadURL("https://www.instagram.com/" + encodeURIComponent(usuario) + "/").catch(() => {});
  let n = 0, texto = "";
  for (let i = 0; i < 25; i++) {
    await espera(1000);
    try { n = await js(w, POSTS_EN_PAGINA); texto = await js(w, "(document.body && document.body.innerText || '').slice(0, 3000)"); } catch (x) { continue; }
    if (/accounts\/login/.test(w.webContents.getURL())) throw new Error("La sesión de Instagram del Studio ha caducado: vuelve a entrar.");
    if (n >= 1 && i >= 2) break;
    if (/no est[aá] disponible|isn.t available|not available/i.test(texto) && i >= 3) throw new Error("Instagram no encuentra la cuenta @" + usuario + ". Mira que el nombre esté bien escrito (con _ si lo lleva).");
  }
  registrar("perfil " + usuario, n ? 200 : 0, n + " publicaciones en la página");
  if (/(cuenta es privada|account is private)/i.test(texto)) throw new Error("Esa cuenta es privada.");
  if (!n) throw new Error(/no est[aá] disponible|isn.t available/i.test(texto) ? "Instagram no encuentra la cuenta @" + usuario + "." : "La página del perfil no cargó (¿Instagram pide verificar la cuenta? Abre «Entrar en Instagram» y míralo).");
  // bajar para que la web pida la 2.ª página (y copiar su consulta)
  const llega = new Promise(r => { _esperandoPlantilla = r; });
  for (let k = 0; k < 3 && !_plantilla; k++) {
    try { await js(w, "window.scrollTo(0, document.body.scrollHeight)"); } catch (x) {}
    await Promise.race([llega, espera(5000)]);
  }
  _esperandoPlantilla = null;
  if (!_plantilla && plantillaVieja) _plantilla = plantillaVieja;   // (pocas publicaciones: la de otro perfil)
  const t = ((await js(w, "document.title").catch(() => "")) || "").replace(/^\(\d+\)\s*/, "");
  const m = t.match(/^(.+?)\s*\(@[\w.]+\)/);   // «Telepizza España (@telepizza_es) • Instagram…»; si no, el de las publicaciones
  const nombre = m ? m[1].trim() : "";
  return { w, nombre };
}
/** Una página con la consulta copiada de la web: after = marcador (null = las más nuevas). */
async function paginaGraphql(w, usuario, after) {
  if (!_plantilla) return null;
  await turno();
  const post = new URLSearchParams(_plantilla.post);
  const v = JSON.parse(post.get("variables") || "{}");
  v.after = after || null; v.before = null; v.username = usuario; v.first = POR_PAGINA; if (v.data) v.data.count = POR_PAGINA;
  post.set("variables", JSON.stringify(v));
  const h = {};
  for (const [k, val] of Object.entries(_plantilla.headers)) if (!/^(cookie|content-length|user-agent|referer|origin|host|sec-|accept-encoding|connection)/i.test(k)) h[k] = val;
  const r = await js(w, `fetch(${JSON.stringify(_plantilla.url)}, { method: "POST", credentials: "include", headers: ${JSON.stringify(h)}, body: ${JSON.stringify(post.toString())} })
    .then(async r => ({ status: r.status, texto: await r.text() })).catch(e => ({ status: 0, texto: String(e) }))`);
  registrar("graphql posts " + usuario + " after=" + (after ? "…" : "null"), r.status, r.texto);
  if (r.status === 429) throw new Error("Instagram pide parar un rato (demasiadas peticiones). Espera 10-15 minutos.");
  if (r.status === 401 || r.status === 403) throw new Error("La sesión de Instagram del Studio ha caducado: vuelve a entrar.");
  let c = null;
  for (const l of String(r.texto || "").replace(/^for \(;;\);/, "").split("\n")) {
    try { const o = JSON.parse(l); const x = o && o.data && o.data.xdt_api__v1__feed__user_timeline_graphql_connection; if (x) { c = x; break; } } catch (x) {}
  }
  if (!c) return null;
  return { items: (c.edges || []).map(e => e && e.node).filter(Boolean), cursor: c.page_info && c.page_info.end_cursor, hayMas: !!(c.page_info && c.page_info.has_next_page) };
}
/** Si no hay consulta que copiar: lo que se ve en la página (enlace y miniatura; sin descripción). */
async function desdeLaPagina(w, ancho) {
  const xs = await js(w, `[...document.querySelectorAll('a[href*="/p/"],a[href*="/reel/"]')].map(a => { const i = a.querySelector("img"); return { href: a.href, src: i && (i.currentSrc || i.src), alt: i && i.alt || "" }; })`).catch(() => []);
  const vistos = new Set(), out = [];
  for (const x of xs) {
    const m = String(x.href).match(/\/(p|reel)\/([\w-]+)/); if (!m || vistos.has(m[2])) continue; vistos.add(m[2]);
    out.push({ url: "https://www.instagram.com/" + m[1] + "/" + m[2] + "/", id: m[2], titulo: "", tipo: m[1] === "reel" ? "video" : "foto", n: 1, duracion: null, vistas: null, fecha: null,
      miniatura: x.src ? await miniatura({ image_versions2: { candidates: [{ url: x.src, width: ancho, height: ancho }] } }, ancho) : null });
  }
  return out;
}
async function aEntrada(it, ancho) {
  const video = it.media_type === 2 || (it.media_type === 8 && (it.carousel_media || []).some(m => m.media_type === 2));
  const n = it.media_type === 8 ? (it.carousel_media_count || (it.carousel_media || []).length) : 1;
  return { url: "https://www.instagram.com/" + (it.product_type === "clips" ? "reel" : "p") + "/" + it.code + "/", id: it.code,
    titulo: String((it.caption && it.caption.text) || "").slice(0, 300), tipo: it.media_type === 8 ? "carrusel" : video ? "video" : "foto", n,
    duracion: it.video_duration ? Math.round(it.video_duration) : null, vistas: it.play_count != null ? it.play_count : it.view_count != null ? it.view_count : null,
    fecha: it.taken_at || null, miniatura: await miniatura(it, ancho) };
}
/** Una página (12) de las publicaciones de un perfil. `mas` = la siguiente página del mismo perfil. */
async function listar(url, o = {}) {
  if (!(await estado()).dentro) throw new Error("Para ver una cuenta de Instagram, primero entra con tu cuenta de Instagram en el convertidor («Entrar en Instagram»).");
  const usuario = usuarioDe(url);
  if (!usuario) throw new Error("Eso no es el enlace de una cuenta de Instagram (tiene que ser instagram.com/usuario).");
  const clave = usuario.toLowerCase(), ancho = o.movil ? 120 : 240;
  let p = _perfiles.get(clave);
  const cuentaDe = (p) => "@" + p.usuario + (p.nombre && p.nombre.toLowerCase() !== p.usuario.toLowerCase() ? " (" + p.nombre + ")" : "");
  if (!o.mas || !p) {
    const { w, nombre } = await abrirPerfil(usuario);
    p = { usuario, nombre, cursor: null, paginas: 0, fin: false, w };
    _perfiles.set(clave, p);
  }
  if (p.fin) return { cuenta: cuentaDe(p), red: "instagram", entradas: [], hayMas: false };
  if (p.paginas >= MAX_PAGINAS) throw new Error("Ya van " + (MAX_PAGINAS * POR_PAGINA) + " publicaciones de esta cuenta: para no forzar tu cuenta de Instagram, no se cargan más.");
  const w = (p.w && !p.w.isDestroyed()) ? p.w : await ventanaDePerfil();
  const pg = await paginaGraphql(w, p.usuario, p.cursor);
  if (!pg) {
    if (p.paginas > 0) throw new Error("Instagram no dio más publicaciones de esta cuenta ahora mismo. Prueba en un rato.");
    p.fin = true; p.paginas = 1;
    const entradas = await desdeLaPagina(w, ancho);
    if (!entradas.length) throw new Error("No se pudieron leer las publicaciones de @" + usuario + ".");
    return { cuenta: cuentaDe(p), red: "instagram", entradas, hayMas: false, aviso: "Sin descripciones: Instagram no dejó leerlas (salen al bajarlas)." };
  }
  p.paginas++; p.cursor = pg.cursor || null; p.fin = !pg.hayMas || !p.cursor;
  const u0 = pg.items.map(x => x && x.user).find(u => u && String(u.username || "").toLowerCase() === p.usuario.toLowerCase());
  if (u0 && u0.full_name && !p.nombre) p.nombre = u0.full_name;
  const entradas = [];
  for (const it of pg.items) if (it && it.code) entradas.push(await aEntrada(it, ancho));
  return { cuenta: cuentaDe(p), red: "instagram", entradas, hayMas: !p.fin && p.paginas < MAX_PAGINAS };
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
/* (15-12, 4.125.0) Él: «ver la vista previa de los vídeos y las fotos en grande antes de descargármelo… un vídeo, si no lo
   veo, no sé de qué va». «Ver» en la rejilla abre la publicación de verdad en una ventana del Studio (vertical, como el
   móvil): Instagram con su sesión (se ve el vídeo con sonido, el carrusel y el texto); TikTok y YouTube sin sesión. Una
   sola ventana que se reutiliza. No pasa nada por el servidor del Studio. */
let ventanaVer = null;
ipcMain.handle("ig-ver", async (e, url) => {
  url = String(url || "");
  if (!/^https:\/\/(www\.)?(instagram\.com|tiktok\.com|youtube\.com|youtu\.be)\//i.test(url)) return { error: "Eso no es una publicación" };
  const ig = /instagram\.com/i.test(url);
  if (ventanaVer && !ventanaVer.isDestroyed() && ventanaVer._ig !== ig) { try { ventanaVer.destroy(); } catch (x) {} ventanaVer = null; }
  if (!ventanaVer || ventanaVer.isDestroyed()) {
    if (ig) prepararSesion();
    ventanaVer = new BrowserWindow({ width: 480, height: 900, title: "Vista previa", backgroundColor: "#000000", autoHideMenuBar: true,
      webPreferences: { ...(ig ? { partition: PARTICION } : {}), contextIsolation: true, nodeIntegration: false, sandbox: true } });
    ventanaVer._ig = ig;
    ventanaVer.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    ventanaVer.on("closed", () => { ventanaVer = null; });
  }
  ventanaVer.loadURL(url).catch(() => {});
  ventanaVer.show(); ventanaVer.focus();
  return { ok: true };
});
ipcMain.handle("ig-listar", async (e, o) => { try { return { ok: true, ...(await listar(o && o.url, { mas: !!(o && o.mas) })) }; } catch (x) { return { error: x.message || String(x) }; } });

module.exports = { estadoInstagram: estado, listarInstagram: listar, cookiesParaBajar, soltarCookies, esCuentaInstagram: (u) => !!usuarioDe(u) };
