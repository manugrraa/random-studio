/* RandomStudio — avisos en el móvil (v3.34). Lo sirve GitHub Pages junto a index.html.
   Recibe los avisos push (historia esperando revisión, Short listo, algo que falló) y al tocarlos abre el Studio. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { titulo: "RandomStudio", cuerpo: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.titulo || "RandomStudio", {
    body: d.cuerpo || "", icon: d.icono || "icono-192.png", badge: d.icono || "icono-192.png", tag: d.etiqueta || undefined, data: { url: d.url || "./" },
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  const ruta = new URL(url).pathname;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    // (9-12) RandomFood/Fit/Cash: a SU ventana, y que abra lo del aviso (?abrir=…); si no hay ninguna abierta, se abre
    if (/(food|fit|cash)\.html$/.test(ruta)) {
      const suya = cs.find((c) => new URL(c.url).pathname === ruta);
      if (suya) { suya.postMessage({ aviso: url }); return suya.focus(); }
      return self.clients.openWindow(url);
    }
    for (const c of cs) if ("focus" in c) return c.focus();
    return self.clients.openWindow(url);
  }));
});
