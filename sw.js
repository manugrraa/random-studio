/* RandomStudio — avisos en el móvil (v3.34). Lo sirve GitHub Pages junto a index.html.
   Recibe los avisos push (historia esperando revisión, Short listo, algo que falló) y al tocarlos abre el Studio. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titulo: "RandomStudio", cuerpo: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titulo || "RandomStudio", {
    body: d.cuerpo || "", icon: d.icono || "icono-192.png", badge: d.icono || "icono-192.png", tag: d.etiqueta || undefined, data: { url: d.url || "./" },
    // (MDM Studio 0.8.12) «¿Has publicado?» con «Sí, publicado» y «No: pasarlo» (en iPhone no salen: se toca y se pregunta en la app)
    actions: Array.isArray(d.acciones) ? d.acciones.slice(0, 2) : undefined, requireInteraction: Array.isArray(d.acciones) || undefined,
    // (4.118.0) RandomFit: el fin del descanso sin sonido ni vibración, y cada aviso nuevo sustituye al anterior
    silent: d.silencio === true || undefined, renotify: d.silencio === true ? false : undefined,
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const u = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope);
  if (e.action) u.searchParams.set("r", e.action);   // (MDM 0.8.12) el botón tocado del aviso
  const url = u.href;
  const ruta = new URL(url).pathname;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    // (9-12) RandomFood/Fit/Cash: a SU ventana, y que abra lo del aviso (?abrir=…); si no hay ninguna abierta, se abre
    if (/(food|fit|cash|mdm)\.html$/.test(ruta)) {
      const suya = cs.find((c) => new URL(c.url).pathname === ruta);
      if (suya) { suya.postMessage({ aviso: url }); return suya.focus(); }
      return self.clients.openWindow(url);
    }
    // (14-12) el Studio abierto también se entera del aviso (la revisión semanal: «Hecho» desde el botón del aviso)
    // (22-12) y solo si es el Studio: con RandomFit o RandomFood abiertos, el aviso del Studio traía esa ventana y no se abría nada
    for (const c of cs) if ("focus" in c && !/(food|fit|cash|mdm)\.html$/.test(new URL(c.url).pathname)) { try { c.postMessage({ aviso: url }); } catch (x) {} return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
/* (22-12, 4.177.0) ABRIR SIN COBERTURA. Hasta ahora no se guardaba nada: sin red (el gimnasio, el metro, un garaje) las apps no abrían
 * aunque sus datos estén en el teléfono. Se guarda la última página de cada app: primero siempre la red (la versión nueva manda) y, si
 * no contesta en 6 s o no hay, la guardada. Solo las páginas y sus iconos: nada de datos ni de la API. */
const CAJA = "rs-paginas-1";
const MIA = (u) => u.origin === self.location.origin && u.pathname.startsWith(new URL(self.registration.scope).pathname);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || !MIA(u) || /version\.json$/.test(u.pathname)) return;
  const pagina = e.request.mode === "navigate", icono = /\.(png|webmanifest)$/.test(u.pathname) && !/\/fit-(videos|fisicos)\//.test(u.pathname);
  if (!pagina && !icono) return;
  const clave = u.origin + u.pathname.replace(/\/$/, "/index.html");       // (sin ?…: la misma página)
  e.respondWith((async () => {
    const caja = await caches.open(CAJA), guardada = await caja.match(clave);
    if (icono && guardada) { e.waitUntil(fetch(e.request).then((r) => r.ok && caja.put(clave, r)).catch(() => {})); return guardada; }
    const red = fetch(e.request).then((r) => { if (r.ok && r.status === 200) e.waitUntil(caja.put(clave, r.clone()).catch(() => {})); return r; });
    if (!guardada) return red;
    red.catch(() => {});
    try { const r = await Promise.race([red, new Promise((_, mal) => setTimeout(() => mal(new Error("lenta")), 6000))]); return r.ok ? r : guardada; }
    catch (x) { return guardada; }
  })());
});
