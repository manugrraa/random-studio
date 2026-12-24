import { repartir } from "./carpetas";   // (0.34.0) el mismo reparto que enseña la app
/** (0.8.7) como el servidor: cada código postal es una zona y los dos primeros números, la ciudad */
const PROV_FALSA = { "14": ["Córdoba", "Córdoba"], "23": ["Jaén", "Jaén"] };
function zf(d) {
  return (d.prospectos || []).map(x => { if (!x.cp) return { ...x, zona_osm: x.zona };
    const pr = PROV_FALSA[x.cp.slice(0, 2)], pueblo = !!x.ciudad && !!pr && x.ciudad !== pr[1], puesto = (d.zonas || {})[x.cp];
    return { ...x, zona_osm: x.zona, zona: puesto || (pueblo ? x.ciudad : x.zona) || "Zona " + x.cp, zona_puesta: !!puesto, pueblo, provincia: pr ? pr[0] : "Otras" }; });
}
/* MDM Studio: un servidor de MENTIRA para probar la interfaz sin cuenta (solo en `vite` dev, con ?mdmfalsa=1).
 * Imita /api/mdm con los datos en localStorage («rmdm_falsa»). Usuarios de prueba: Manu (Google, admin) y «dani» con
 * la contraseña «prueba» (solo existe aquí, en el navegador de pruebas). */
const K = "rmdm_falsa", K_YO = "rmdm_falsa_yo";
const base = () => ({
  usuarios: [
    { id: "dueno", usuario: "manu", nombre: "Manu", rol: "admin", estado: "activo", color: "#FACC15", email: "manu@ejemplo.com", creado: "2026-12-10T09:00:00Z", ultimo: new Date().toISOString() },
    { id: "udani", usuario: "dani", nombre: "Dani", rol: "miembro", estado: "activo", color: "#60A5FA", email: null, creado: "2026-12-10T10:00:00Z", ultimo: null },
  ],
  claves: { udani: { clave: "prueba", fallos: 0, bloqueado_hasta: null, cambiado: "2026-12-10T10:00:00Z", debil: true } },
  prospectos: [
    { id: "p1", nombre: "Trasierra Motor", tipo: "compraventa", lat: 37.7745, lon: -3.7932, direccion: "Ctra. de Madrid 40", ciudad: "Jaén", telefono: "953000000", web: "", osm: null, fuente: "manual", estado: "reunion", lleva: "udani", proximo_paso: "Enseñarle vídeos de Carental", proximo_fecha: "2026-12-09", contacto: "Paco", notas: "", nicho: "compraventa", negocio_id: null, historial: [{ fecha: "2026-12-08T10:00:00Z", quien: "udani", a: "contactado" }, { fecha: "2026-12-09T10:00:00Z", quien: "udani", de: "contactado", a: "reunion", nota: "Quiere verlo con su socio" }], creado: "2026-12-08T10:00:00Z", creado_por: "udani", actualizado: "2026-12-09T10:00:00Z" },
    { id: "p2", nombre: "Talleres Hermanos López", tipo: "taller", lat: 37.7861, lon: -3.7769, direccion: "", ciudad: "Jaén", telefono: "", web: "", osm: null, fuente: "manual", estado: "esperando", lleva: "dueno", proximo_paso: "Volver a llamar", proximo_fecha: "2026-12-12", contacto: "", notas: "", nicho: null, negocio_id: null, historial: [], creado: "2026-12-09T10:00:00Z", creado_por: "dueno", actualizado: "2026-12-09T12:00:00Z" },
  ],
  ideas: [
    ...["Audi Q3", "Mercedes A180", "Motor Renault", "Discos oxidados", "Coches a la carta", "GTI", "Black Friday", "300€ al mes"].map((t, i) => ({ id: "icar" + i, nicho: "compraventa", titulo: t, gancho: null, guion: null, formato: null, a_camara: false, referencia: null, etiquetas: [], origen: "carental", estado: "aprobada", pulida: true, notas: null, creada_por: "dueno", creado: "2026-11-2" + i + "T12:00:00Z" })),
    { id: "inueva1", nicho: "compraventa", titulo: "Coche de 3.000 € vs de 30.000 €", gancho: "¿Cuál te llevarías?", guion: "Dos coches juntos, se enseña cada detalle y al final el precio.", formato: "Comparativa", a_camara: true, referencia: null, etiquetas: ["precio"], origen: "manual", estado: "aprobada", pulida: true, reutilizable: 5, categoria: "venta", notas: null, creada_por: "dueno", creado: "2026-12-05T12:00:00Z" },
    { id: "inueva2", nicho: "compraventa", titulo: "Lo que nadie mira al comprar un coche usado", gancho: null, guion: null, formato: "Lista o top", a_camara: true, referencia: null, etiquetas: [], origen: "manual", estado: "aprobada", notas: null, creada_por: "udani", creado: "2026-12-06T12:00:00Z" },
    { id: "iprop1", nicho: "compraventa", titulo: "Adivina el kilometraje", gancho: "Si aciertas, te invitamos a un café", categoria: "entretenimiento", guion: null, formato: "Tendencia o audio viral", a_camara: true, referencia: null, etiquetas: [], origen: "claude", estado: "propuesta", notas: null, creada_por: null, creado: "2026-12-07T07:00:00Z" },
    { id: "ihum1", nicho: "compraventa", titulo: "El cuñado que entiende de coches", gancho: "Viene mi cuñado, que entiende.", guion: "Sketch con dos personas del negocio.", formato: "Humor", categoria: "humor", a_camara: true, referencia: null, etiquetas: ["humor"], origen: "claude", estado: "aprobada", pulida: true, notas: null, creada_por: "claude", creado: "2026-12-08T07:00:00Z" },
    { id: "ipiz1", nicho: "restauracion", titulo: "La pizza más cargada del menú", gancho: null, guion: null, formato: null, a_camara: false, referencia: null, etiquetas: [], origen: "manual", estado: "aprobada", notas: null, creada_por: "dueno", creado: "2026-12-07T12:00:00Z" },
  ],
  videos: ["2026-11-21", "2026-11-22", "2026-11-23", "2026-11-25", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30"].map((f, i) => ({ id: "vcar" + i, negocio: "reachit-carental", idea: "icar" + i,
    titulo: ["Audi Q3", "Mercedes A180", "Motor Renault", "Discos oxidados", "Coches a la carta", "GTI", "Black Friday", "300€ al mes"][i], fase: "publicado", fecha_subida: f, enlace: null, carpeta: null, notas: null,
    historial: [{ fecha: f + "T12:00:00Z", quien: "dueno", a: "publicado" }], creado: f + "T12:00:00Z", creado_por: "dueno" }))
    // (0.34.0) tres carpetas de montaje del Studio
    .concat([["Arteon defectuoso", "montado", "revisar", 1], ["3 coches por Reyes", "grabado", "sin", 2], ["BMW como parte de pago", "subido", "subido", null]].map(([t, fase, paso, k], i) => { const h = new Date(Date.now() - 864e5).toISOString();
      let f = null; if (k) { let n = nF(hoyF()), q = k; while (q) { n++; if ([1, 3, 5, 6, 0].includes(new Date(n * 864e5).getUTCDay())) q--; } f = new Date(n * 864e5).toISOString().slice(0, 10); }
      return { id: "vcfalsa" + i, negocio: "reachit-carental", idea: null, titulo: t, fase, fecha_subida: f, enlace: null, notas: null, carpeta: "cfalsa" + i, carpeta_info: { nombre: t, paso, clips: 2 + i, creada: h.slice(0, 10), auto: true },
        historial: [{ fecha: h, quien: "studio", a: fase, nota: "carpeta de montaje del Studio" }], creado: h, creado_por: "studio" }; })),
  nichos: [{ id: "compraventa", nombre: "Compraventa de coches", orden: 0 }, { id: "restauracion", nombre: "Restauración", orden: 1 }, { id: "rivals", nombre: "RIVALS (Roblox)", orden: 3 }]
    .map(n => n.id === "compraventa" ? { ...n, ficha: { resumen: "Compraventas y concesionarios. Funciona el precio, la sorpresa y la confianza.", tipos: [{ n: "Vuelta al coche", d: "Por fuera y por dentro, con el precio al final." }, { n: "¿Cuánto crees que cuesta?", d: "El precio como remate." }], visita: ["El coche por fuera: de frente, en diagonal, por detrás y una vuelta entera", "Dentro: el puesto del conductor, el cuadro encendido y el maletero", "Arrancarlo, con el sonido limpio", "Alguien del negocio a cámara, 20 segundos"], cuidado: ["Matrícula y papeles tapados", "El precio, confirmado ese mismo día"] } } : n),
  negocios: [
    { id: "reachit-carental", nombre: "Carental", orden: 0, nicho: "compraventa", contacto: "Antonio", telefono: "600000000", direccion: "Av. de Andalucía 12", ciudad: "Jaén", color: "#22C55E", dias_subida: [1, 3, 5, 6, 0], notas: "", ven: ["udani"] },
    { id: "reachit-telepizzajaen", nombre: "Telepizza Jaén", orden: 1, nicho: "restauracion", contacto: "", telefono: "", direccion: "", ciudad: "Jaén", color: "#EF4444", dias_subida: [2, 4], notas: "Hablar con la dueña para subir más días", ven: [] },
    { id: "rderandom", nombre: "RDeRandom", orden: 1001, canal: true, nicho: "rivals", contacto: "", telefono: "", direccion: "", ciudad: "", color: "#D4AF37", dias_subida: [], plan_modo: "manual", notas: "Canal de YouTube de Manu", ven: [] },
  ],
});
const leer = () => { try { return JSON.parse(localStorage.getItem(K)) || base(); } catch (e) { return base(); } };
const guardar = (d) => localStorage.setItem(K, JSON.stringify(d));
const espera = (ms = 250) => new Promise(r => setTimeout(r, ms));
const fallo = (txt, codigo = 400) => Object.assign(new Error(txt), { codigo });
const pub = (u) => ({ id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol, color: u.color || null, estado: u.estado });

const hoyF = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const nF = (f) => { const [y, m, d] = String(f).split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
function candidatasF(neg, fecha, ideas, videos) {   // la misma regla que el servidor (api/mdm.js › candidatas)
  const propias = videos.filter(v => v.negocio === neg.id && v.idea), ajenas = videos.filter(v => v.negocio !== neg.id && v.idea && v.fecha_subida), sal = new Set(neg.saltadas || []);
  return ideas.filter(i => i.estado === "aprobada" && i.pulida && (!neg.nicho || !i.nicho || i.nicho === neg.nicho)).map(i => {
    const usos = propias.filter(v => v.idea === i.id).length + (sal.has(i.id) ? 1 : 0); let dist = Infinity;
    if (fecha) for (const v of ajenas) if (v.idea === i.id) dist = Math.min(dist, Math.abs(nF(v.fecha_subida) - nF(fecha)));
    return { idea: i, usos, dist }; }).filter(c => c.dist >= 3).sort((a, b) => a.usos - b.usos || (a.dist >= 30 ? 0 : 1) - (b.dist >= 30 ? 0 : 1) || (a.dist >= 30 ? 0 : b.dist - a.dist) || String(a.idea.creado).localeCompare(String(b.idea.creado)));
}

const _audios = {};   // (0.7) los audios de mentira, solo en memoria
/** (0.12) Un guion por personajes de prueba (en el servidor lo escribe Workers AI). */
function libretoFalso(i) {
  const solo = /rivals/i.test(i.nicho || "");
  const voces = solo ? ["Manu"] : ["Vendedor", "Cliente"];
  return { voces, origen: "ia", fecha: new Date().toISOString(), modelo: "prueba", partes: solo ? [
    { voz: 0, dice: i.gancho || "Ey, mirad lo que vamos a hacer hoy en RIVALS.", hace: "Facecam en primer plano" },
    { voz: 0, dice: "La regla es sencilla: " + (i.titulo || "el reto") + ".", hace: "Entra en partida" },
    { voz: null, dice: "", hace: "Primera muerte: se ve con qué arma le han matado" },
    { voz: 0, dice: "Vale, vale, esto se complica. Vamos con todo.", hace: "" },
    { voz: 0, dice: "¿Lo intentáis vosotros? Contadme en comentarios.", hace: "Remate con la victoria o la derrota" } ] : [
    { voz: 0, dice: i.gancho || "¿Cuánto crees que cuesta este coche?", hace: "Plano del coche en la exposición" },
    { voz: 1, dice: "Pues yo diría que unos [precio].", hace: "Se ve la cara del cliente" },
    { voz: 0, dice: "Fíjate bien: " + (i.titulo || "") + ".", hace: "Detalles del interior y del maletero" },
    { voz: null, dice: "", hace: "Texto en pantalla con el precio real" },
    { voz: 1, dice: "¿En serio? Me lo llevo.", hace: "" },
    { voz: 0, dice: "Te esperamos en el concesionario.", hace: "Logo del negocio" } ] };
}
function guionFalso(id, ms) {
  setTimeout(() => { const d = leer(), i = (d.ideas || []).find(x => x.id === id);
    if (i && i.libreto && i.libreto.pendiente) { i.libreto = libretoFalso(i); i.actualizado = new Date().toISOString(); guardar(d); } }, ms);
}

export function instalar() {
  // (0.26.0) probar sin cobertura: localStorage.rmdm_falsa_sinred = "1" y recargar (o window.__mdmSinRed = true en marcha)
  window.__mdmSinRed = localStorage.getItem("rmdm_falsa_sinred") === "1";
  window.__mdmApiFalsa = {
    subirAudio: async (id, blob, seg) => { await espera(1500); _audios[id] = URL.createObjectURL(blob); const d = leer(); const r = (d.reportes || []).find(x => x.id === id);
      if (!r) throw fallo("Ese reporte no existe", 404);
      Object.assign(r, { audio: "x", audio_tipo: blob.type, audio_seg: Math.round(seg || 0), estado: "listo", transcripcion: "(Servidor de mentira) Aquí saldría lo que dijiste, palabra por palabra, transcrito con Whisper.",
        resumen: seg > 40 ? "- Punto importante 1 del audio.\n- Punto importante 2.\nTareas: lo que quede por hacer." : null, actualizado: new Date().toISOString() });
      guardar(d); return r; },
    retranscribir: async (id) => { await espera(1200); const d = leer(); const r = (d.reportes || []).find(x => x.id === id); if (!r) throw fallo("Ese reporte no existe", 404);
      Object.assign(r, { estado: "listo", error: null, transcripcion: r.transcripcion || "Transcripción de prueba.", resumen: r.resumen || null }); guardar(d); return r; },
    // (0.10) el PDF de mentira: no se lee de verdad, salen 4 ideas de ejemplo (la segunda, repetida de una que ya existe)
    leerPdf: async (archivo) => { await espera(1800);
      if (!/\.pdf$/i.test(archivo.name || "")) throw fallo("Eso no es un PDF");
      const g = (n, extra) => ({ formato: "", a_camara: false, notas: "", original: "(texto del PDF)", ...extra });
      return { success: true, como: "encabezados", avisos: [], ideas: [
        g(1, { titulo: "¿Cuánto crees que cuesta?", gancho: "Si aciertas el precio de este coche, te invito a un café.", formato: "Precio sorpresa", a_camara: true,
          guion: "- 1. Plano general del coche en la exposición.\n- 2. Manu pregunta a un cliente cuánto cree que cuesta.\n- 3. El cliente responde; se ve su cara.\n- 4. Se revela el precio en pantalla con un sonido de caja registradora.",
          notas: "Por qué funciona: el espectador juega a adivinar y comenta su número." }),
        g(2, { titulo: "Adivina el kilometraje", gancho: "Si aciertas, te invitamos a un café", guion: "Se tapa el cuentakilómetros y se pregunta a la gente." }),
        g(3, { titulo: "El coche de 3.000 € contra el de 30.000 €", gancho: "Uno vale diez veces más. ¿Notas la diferencia?", formato: "Comparativa",
          guion: "Se enseñan los dos coches por turnos: puertas, maletero, interior, motor. Al final se dice cuál comprarías tú. Texto en pantalla con los precios.", notas: "Duración: 30-40 segundos." }),
        g(4, { titulo: "Lo que nadie revisa al comprar", gancho: "Este fallo te cuesta 800 euros y casi nadie lo mira.", a_camara: true,
          guion: "El mecánico enseña a cámara tres cosas que hay que revisar antes de comprar un coche usado: neumáticos, libro de mantenimiento y la correa. Cierra con «en Carental te lo revisamos gratis»." })] }; },
    // (0.17.0) fotos de los reportes (en la de mentira se quedan en la memoria del navegador)
    subirFoto: async (id, blob, k0) => { await espera(700); const d = leer(); const r = (d.reportes || []).find(x => x.id === id); if (!r) throw fallo("Ese reporte no existe", 404);
      const k = k0 || Math.random().toString(36).slice(2, 10); if ((r.fotos || []).some(x => x.k === k)) return r; _audios["f" + k] = URL.createObjectURL(blob); r.fotos = [...(r.fotos || []), { k, tipo: blob.type, tam: blob.size }]; guardar(d); return r; },
    urlFoto: async (id, k) => { await espera(200); if (!_audios["f" + k]) throw fallo("Esa foto ya no está (en el servidor de mentira se pierde al recargar)", 404); return _audios["f" + k]; },
    borrarFoto: async (id, k) => { await espera(300); const d = leer(); const r = (d.reportes || []).find(x => x.id === id); if (!r) throw fallo("Ese reporte no existe", 404);
      r.fotos = (r.fotos || []).filter(x => x.k !== k); guardar(d); return r; },
    urlAudio: async (id) => { await espera(); if (!_audios[id]) throw fallo("Ese audio ya no está (en el servidor de mentira se pierde al recargar)", 404); return _audios[id]; },
    cuenta: () => localStorage.getItem(K_YO) ? { access_token: "falsa" } : null,
    salir: () => localStorage.removeItem(K_YO),
    entrarGoogle: async () => { await espera(); localStorage.setItem(K_YO, "dueno"); return { access_token: "falsa" }; },
    entrarClave: async ({ usuario, clave }) => {
      await espera(400);
      const d = leer(), u = d.usuarios.find(x => x.usuario === String(usuario || "").trim().toLowerCase());
      const c = u && d.claves[u.id];
      if (c && c.bloqueado_hasta && new Date(c.bloqueado_hasta) > new Date()) throw fallo("Demasiados intentos con este usuario: espera 15 min", 429);
      if (!u || !c || c.clave !== clave) {
        if (c) { c.fallos++; if (c.fallos >= 5) { c.fallos = 0; c.bloqueado_hasta = new Date(Date.now() + 15 * 60000).toISOString(); } guardar(d); }
        throw fallo("Usuario o contraseña incorrectos", 401);
      }
      if (u.estado !== "activo") throw fallo("Este usuario está desactivado: habla con Manu", 403);
      localStorage.setItem(K_YO, u.id);
      return { access_token: "falsa" };
    },
    api: async (accion, b) => {
      await espera();
      const d = leer(), yo = d.usuarios.find(x => x.id === localStorage.getItem(K_YO));
      if (!yo) throw Object.assign(fallo("Inicia sesión", 401), { sesion: true });
      const admin = yo.rol === "admin";
      const negocios = () => admin ? d.negocios : d.negocios.filter(n => n.ven.includes(yo.id)).map(n => ({ ...n, ven: undefined }));
      const soloAdmin = () => { if (!admin) throw fallo("Esto solo lo puede hacer un administrador", 403); };
      const fin = (x = {}) => { guardar(d); return { success: true, ...x }; };
      // (0.26.0) como el servidor: lo mandado dos veces no se repite (nuevo) y lo que otro ha cambiado no se pisa (antes → choque)
      const DE = { idea_guardar: ["ideas", "idea"], video_guardar: ["videos", "video"], tarea_guardar: ["tareas", "tarea"], tip_guardar: ["tips", "tip"], reporte_guardar: ["reportes", "reporte"], grabacion_guardar: ["grabaciones", "grabacion"], prospecto_guardar: ["prospectos", "prospecto"], negocio_guardar: ["negocios", "negocio"], negocio_investigar: ["negocios", "negocio"] }[accion];
      if (DE) {
        const xs = d[DE[0]] = d[DE[0]] || [], ya = b.nuevo && xs.find(x => x.nuevo === b.nuevo);
        if (ya) return { success: true, [DE[1]]: ya, prospectos: zf(d) };
        const viejo = b.id && xs.find(x => x.id === b.id), nv = (v) => v == null || v === false || (Array.isArray(v) && !v.length) ? "" : typeof v === "object" ? JSON.stringify(v) : String(v).trim();
        if (viejo && b.antes && !b.forzar) { const c = {}; for (const k of Object.keys(b.antes)) if (k in b && k in viejo && nv(viejo[k]) !== nv(b.antes[k]) && nv(viejo[k]) !== nv(b[k])) c[k] = viejo[k];
          if (Object.keys(c).length) throw Object.assign(fallo("Alguien ha cambiado esto mientras lo tenías abierto", 409), { choque: c, actual: viejo }); }
        if (b.nuevo) setTimeout(() => { const d2 = leer(), y = (d2[DE[0]] || []).filter(x => !xs.some(z => z.id === x.id)); if (y.length === 1) { y[0].nuevo = b.nuevo; guardar(d2); } }, 0);
      }
      switch (accion) {
        case "avisar_reportes": yo.avisar_reportes = !!b.on; return fin({ avisar_reportes: !!b.on });   // (0.18.0)
        case "yo": return { success: true, usuario: { ...pub(yo), email: yo.email, google: yo.id === "dueno", tiene_clave: !!d.claves[yo.id], avisar_reportes: !!yo.avisar_reportes }, negocios: negocios(), nichos: d.nichos, equipo: d.usuarios.map(pub) };
        case "mi_clave": if (d.claves[yo.id] && yo.id !== "dueno" && b.actual !== d.claves[yo.id].clave) throw fallo("La contraseña actual no es esa");
          if (String(b.nueva || "").length < 4) throw fallo("La contraseña tiene que tener al menos 4 caracteres"); d.claves[yo.id] = { clave: b.nueva, fallos: 0, cambiado: new Date().toISOString(), debil: b.nueva.length < 8 }; return fin();
        case "negocio_guardar": { soloAdmin(); const n = d.negocios.find(x => x.id === b.id); if (!n) throw fallo("Ese negocio no es de MDM", 404);
          for (const k of ["nicho", "contacto", "telefono", "direccion", "ciudad", "web", "instagram", "tiktok", "redes", "color", "dias_subida", "notas", "ven", "plan_modo", "temas", "hora_publicar", "tarifa"]) if (k in b) n[k] = b[k];
          if (Array.isArray(b.direcciones)) { n.direcciones = b.direcciones.map(x => ({ nombre: x.nombre || "", direccion: x.direccion || "", ciudad: x.ciudad || "" })).filter(x => x.direccion || x.ciudad); n.direccion = n.direcciones[0] ? n.direcciones[0].direccion : ""; n.ciudad = n.direcciones[0] ? n.direcciones[0].ciudad : ""; }
          if (b.nombre && b.nombre.trim().length >= 2) n.nombre = b.nombre.trim(); return fin({ negocios: negocios() }); }
        case "negocio_investigar": { const n = negocios().some(x => x.id === b.id) && d.negocios.find(x => x.id === b.id); if (!n) throw fallo("No tienes acceso a ese negocio", 403);   // (0.29.0)
          if ("que_investigar" in b) n.que_investigar = String(b.que_investigar || "").trim();
          if ("tanda_extra" in b && !!b.tanda_extra !== !!n.tanda_extra) { n.tanda_extra = b.tanda_extra ? new Date().toISOString() : null; n.tanda_extra_por = b.tanda_extra ? yo.id : null; } return fin({ negocios: negocios() }); }
        case "negocios_ordenar": { soloAdmin(); const ids = b.ids || []; d.negocios.sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id)); d.negocios.forEach((n, i) => { n.orden = i; }); return fin({ negocios: negocios() }); }
        case "negocio_crear": { soloAdmin(); const nombre = String(b.nombre || "").trim(); if (nombre.length < 2) throw fallo("Ponle un nombre al negocio");
          const id = "reachit-" + nombre.toLowerCase().replace(/[^a-z0-9]+/g, ""); d.negocios.push({ id, nombre, orden: d.negocios.length, nicho: b.nicho || null, contacto: "", telefono: "", direccion: "", ciudad: "", color: null, dias_subida: [], notas: "", ven: [] }); return fin({ id, negocios: negocios() }); }
        case "nicho_crear": { soloAdmin(); const nombre = String(b.nombre || "").trim(); if (nombre.length < 2) throw fallo("Ponle un nombre al nicho");
          d.nichos.push({ id: nombre.toLowerCase().replace(/[^a-z0-9]+/g, "") + d.nichos.length, nombre, orden: d.nichos.length }); return fin({ nichos: d.nichos }); }
        case "nicho_editar": { soloAdmin(); const n = d.nichos.find(x => x.id === b.id); if (n) { if (b.nombre) n.nombre = String(b.nombre).trim(); if ("ficha" in b) n.ficha = b.ficha; } return fin({ nichos: d.nichos }); }
        case "nicho_borrar": { soloAdmin(); d.nichos = d.nichos.filter(x => x.id !== b.id); d.negocios.forEach(n => { if (n.nicho === b.id) n.nicho = null; }); return fin({ nichos: d.nichos, negocios: negocios() }); }
        case "admin_usuarios": soloAdmin(); return { success: true, usuarios: d.usuarios.map(u => { const c = d.claves[u.id];
          return { ...pub(u), email: u.email, creado: u.creado, ultimo: u.ultimo, tiene_clave: !!c, clave_cambiada: c ? c.cambiado : null, clave_debil: !!(c && c.debil),
            bloqueado_hasta: c && c.bloqueado_hasta && new Date(c.bloqueado_hasta) > new Date() ? c.bloqueado_hasta : null, fallos: c ? c.fallos : 0,
            sesiones: u.id === "udani" ? [{ equipo: "iPhone", ultimo: new Date(Date.now() - 3600000).toISOString() }] : [] }; }) };
        case "usuario_crear": { soloAdmin(); const usu = String(b.usuario || "").trim().toLowerCase();
          if (String(b.nombre || "").trim().length < 2) throw fallo("Ponle un nombre"); if (!/^[a-z0-9._-]{3,30}$/.test(usu)) throw fallo("El usuario: de 3 a 30 letras sin acentos, números, punto o guion");
          if (String(b.clave || "").length < 4) throw fallo("La contraseña tiene que tener al menos 4 caracteres"); if (d.usuarios.some(u => u.usuario === usu)) throw fallo("Ese usuario ya existe", 409);
          const id = "u" + Math.random().toString(36).slice(2, 10); d.usuarios.push({ id, usuario: usu, nombre: b.nombre.trim(), rol: b.rol === "admin" ? "admin" : "miembro", estado: "activo", color: b.color || null, email: b.email || null, creado: new Date().toISOString() });
          d.claves[id] = { clave: b.clave, fallos: 0, cambiado: new Date().toISOString(), debil: b.clave.length < 8 || /^\d+$/.test(b.clave) }; return fin({ id }); }
        case "usuario_editar": { soloAdmin(); const u = d.usuarios.find(x => x.id === b.id); if (!u) throw fallo("Ese usuario no existe", 404);
          for (const k of ["nombre", "color", "usuario", "email"]) if (k in b) u[k] = b[k] || null; if (u.id !== "dueno" && u.id !== yo.id) { if (b.rol) u.rol = b.rol; if (b.estado) u.estado = b.estado; } return fin(); }
        case "usuario_clave": { soloAdmin(); if (String(b.clave || "").length < 4) throw fallo("La contraseña tiene que tener al menos 4 caracteres"); d.claves[b.id] = { clave: b.clave, fallos: 0, cambiado: new Date().toISOString(), debil: b.clave.length < 8 || /^\d+$/.test(b.clave) }; return fin(); }
        case "usuario_desbloquear": { soloAdmin(); if (d.claves[b.id]) { d.claves[b.id].fallos = 0; d.claves[b.id].bloqueado_hasta = null; } return fin(); }
        case "usuario_cerrar_sesiones": soloAdmin(); return fin();
        case "usuario_borrar": { soloAdmin(); if (b.id === "dueno" || b.id === yo.id) throw fallo("Ese usuario no se puede borrar"); d.usuarios = d.usuarios.filter(x => x.id !== b.id); delete d.claves[b.id]; d.negocios.forEach(n => { n.ven = n.ven.filter(v => v !== b.id); }); return fin(); }
        case "prospectos": return { success: true, prospectos: zf(d) };
        case "prospecto_guardar": { d.prospectos = d.prospectos || []; const ahora = new Date().toISOString();
          if (!b.id && b.place_id) { const ya = d.prospectos.find(x => x.place_id === b.place_id); if (ya) return { success: true, prospecto: ya, ya: true, prospectos: zf(d) }; }
          if (!b.id && b.osm) { const ya = d.prospectos.find(x => x.osm === b.osm); if (ya) return { success: true, prospecto: ya, ya: true, prospectos: zf(d) }; }
          let x = b.id && d.prospectos.find(y => y.id === b.id);
          if (!x) { x = { id: "p" + Math.random().toString(36).slice(2, 9), historial: [{ fecha: ahora, quien: yo.id, a: b.estado || "sin_contactar", nota: b.nota_cambio || null }], creado: ahora, creado_por: yo.id, fuente: b.osm ? "osm" : "manual", osm: b.osm || null, estado: "sin_contactar" }; d.prospectos.unshift(x); }
          else if (b.estado && b.estado !== x.estado) x.historial.push({ fecha: ahora, quien: yo.id, de: x.estado, a: b.estado, nota: b.nota_cambio || null });
          else if (b.nota_cambio) x.historial.push({ fecha: ahora, quien: yo.id, nota: b.nota_cambio });
          for (const k of ["nombre", "tipo", "lat", "lon", "ubic", "place_id", "zona", "cp", "direccion", "ciudad", "telefono", "web", "instagram", "tiktok", "redes", "estado", "lleva", "proximo_paso", "proximo_fecha", "contacto", "notas"]) if (k in b) x[k] = b[k] === "" ? null : b[k];
          if ("lat" in b && !b.ubic) x.ubic = b.osm ? "osm" : "mapa";
          if ("direccion" in b && !("cp" in b)) { const c = String(b.direccion || "").match(/\b(\d{5})\b/); if (c) x.cp = c[1]; }
          if (b.zona_nombre !== undefined && x.cp) { d.zonas = d.zonas || {}; if (String(b.zona_nombre).trim()) d.zonas[x.cp] = String(b.zona_nombre).trim(); else delete d.zonas[x.cp]; }
          if (x.lat == null && x.direccion) { x.lat = 37.78 + Math.random() * 0.01; x.lon = -3.79 + Math.random() * 0.01; x.ubic = "direccion"; }   // como si la encontrase
          if (x.lat != null && !x.zona) x.zona = "Polígono de prueba";
          if (x.lat != null && !x.cp) x.cp = x.ciudad === "Córdoba" ? "14013" : "23009";
          x.actualizado = ahora; return fin({ prospecto: x, prospectos: zf(d) }); }
        case "maps_clave": { const c = localStorage.getItem("rmdm_falsa_gm") || ""; return { success: true, clave: c, puesta: !!c }; }
        case "maps_clave_poner": { soloAdmin(); const c = String(b.clave || "").trim(); if (c && !/^AIza[0-9A-Za-z_-]{30,45}$/.test(c)) throw fallo("Eso no parece una clave de Google Maps (empieza por AIza)");
          localStorage.setItem("rmdm_falsa_gm", c); return { success: true, clave: c, puesta: !!c }; }
        case "prospecto_borrar": d.prospectos = (d.prospectos || []).filter(x => x.id !== b.id); return fin({ prospectos: zf(d) });
        case "prospecto_cliente": { soloAdmin(); const x = d.prospectos.find(y => y.id === b.id); const id = "reachit-" + x.nombre.toLowerCase().replace(/[^a-z0-9]+/g, "");
          d.negocios.push({ id, nombre: x.nombre, orden: d.negocios.length, nicho: b.nicho || null, contacto: x.contacto || "", telefono: x.telefono || "", direccion: x.direccion || "", ciudad: x.ciudad || "", color: null, dias_subida: b.dias_subida || [], notas: x.notas || "", ven: [] });
          x.estado = "cerrado"; x.negocio_id = id; return fin({ id, negocios: negocios(), prospectos: zf(d) }); }
        case "contenido": { d.ideas = d.ideas || []; d.videos = d.videos || []; const ns = new Set(negocios().map(n => n.nicho)), ids = new Set(negocios().map(n => n.id));
          return { success: true, ideas: admin ? d.ideas : d.ideas.filter(i => !i.nicho || ns.has(i.nicho)), videos: d.videos.filter(v => ids.has(v.negocio)), semanas: (d.semanas || []).filter(x => ids.has(x.negocio)), hoy: hoyF() }; }
        case "idea_guardar": { const ahora = new Date().toISOString(); let i = b.id && d.ideas.find(x => x.id === b.id);
          if (!i) { if (String(b.titulo || "").trim().length < 2) throw fallo("Ponle un título a la idea"); i = { id: "i" + Math.random().toString(36).slice(2, 9), origen: "manual", creada_por: yo.id, creado: ahora, estado: "aprobada", etiquetas: [] }; d.ideas.push(i); }
          const antes = i.estado;
          for (const k of ["nicho", "titulo", "gancho", "guion", "formato", "a_camara", "referencia", "etiquetas", "notas", "estado", "libreto", "pulida", "tipo", "lista", "reutilizable", "categoria"]) if (k in b) i[k] = b[k] === "" ? null : b[k];
          // (0.12) se apunta o se aprueba sin guion por personajes → «pendiente» y a los 3 s, uno de prueba
          const listo = i.libreto && Array.isArray(i.libreto.partes) && i.libreto.partes.length;
          if (b.rehacer_guion || (i.estado === "aprobada" && !listo && !(i.libreto && i.libreto.pendiente) && (!b.id || antes !== "aprobada"))) { i.libreto = { pendiente: true, desde: ahora, intentos: 0 }; guionFalso(i.id, 3000); }
          i.actualizado = ahora; return fin({ idea: i }); }
        case "idea_ver": { const i = (d.ideas || []).find(x => x.id === b.id); if (!i) throw fallo("Esa idea ya no existe", 404); return { success: true, idea: i }; }
        case "idea_guion": { const i = (d.ideas || []).find(x => x.id === b.id); if (!i) throw fallo("Esa idea ya no existe", 404);
          await new Promise(r => setTimeout(r, 1500)); i.libreto = libretoFalso(i); i.actualizado = new Date().toISOString(); return fin({ idea: i }); }
        case "ideas_pdf_guardar": { if (!b.nicho) throw fallo("Elige el nicho de estas ideas"); const ahora = new Date().toISOString();
          const nt = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
          const ya = new Set(d.ideas.map(i => nt(i.titulo))), nuevas = [], repetidas = [];
          for (const x of b.ideas || []) { if (ya.has(nt(x.titulo))) { repetidas.push(x.titulo); continue; } ya.add(nt(x.titulo));
            nuevas.push({ id: "i" + Math.random().toString(36).slice(2, 10), nicho: b.nicho, titulo: x.titulo, gancho: x.gancho || null, guion: x.guion || null, formato: x.formato || null,
              a_camara: !!x.a_camara, referencia: null, etiquetas: ["pdf"], origen: "pdf", estado: "aprobada", creada_por: yo.id, ...(b.pulida ? { pulida: true, tipo: "guion" } : {}),
              notas: [x.notas, b.pdf ? "Del PDF «" + b.pdf + "»." : ""].filter(Boolean).join("\n\n") || null, creado: ahora, actualizado: ahora, libreto: { pendiente: true, desde: ahora, intentos: 0 } }); }
          d.ideas.push(...nuevas); nuevas.forEach((x, k) => guionFalso(x.id, 3000 + k * 2000)); return fin({ ideas: nuevas, repetidas }); }
        case "idea_borrar": if (d.videos.some(v => v.idea === b.id)) throw fallo("Ya se ha usado en algún vídeo: archívala en vez de borrarla", 409); d.ideas = d.ideas.filter(x => x.id !== b.id); return fin();
        case "idea_saltar": { const n = d.negocios.find(x => x.id === b.negocio); n.saltadas = b.quitar ? (n.saltadas || []).filter(x => x !== b.idea) : [...new Set([...(n.saltadas || []), b.idea])]; return fin({ negocios: negocios() }); }
        case "siguiente_idea": { const n = d.negocios.find(x => x.id === b.negocio); return { success: true, candidatas: candidatasF(n, b.fecha, d.ideas, d.videos.filter(v => v.id !== b.excepto)).slice(0, 8).map(c => ({ idea: c.idea.id, usos: c.usos, dist: isFinite(c.dist) ? c.dist : null })) }; }
        case "video_guardar": { const ahora = new Date().toISOString(); let v = b.id && d.videos.find(x => x.id === b.id);
          const negId = v ? v.negocio : b.negocio; if (!negocios().some(n => n.id === negId)) throw fallo("No tienes acceso a ese negocio", 403);
          const idea = "idea" in b ? b.idea : v && v.idea, fecha = "fecha_subida" in b ? b.fecha_subida : v && v.fecha_subida;
          // (0.23.0) como el servidor: una idea sin pulir no se asigna
          if (b.idea && (!v || v.idea !== b.idea)) { const ii = d.ideas.find(x => x.id === b.idea); if (ii && !ii.pulida) throw fallo("«" + ii.titulo + "» está sin pulir: márcala como pulida antes de asignarla", 409); }
          if (idea && fecha) { const cerca = d.videos.find(x => x.idea === idea && x.negocio !== negId && x.fecha_subida && Math.abs(nF(x.fecha_subida) - nF(fecha)) < 3);
            if (cerca) throw fallo("Esa idea sale en otro negocio el " + cerca.fecha_subida.split("-").reverse().join("/") + ": tiene que haber 3 días como mínimo", 409); }
          if (b.fase === "revisado" && !admin && (!v || v.fase !== "revisado")) throw fallo("«Revisado» lo marca Manu", 403);
          if (!v) { v = { id: "v" + Math.random().toString(36).slice(2, 9), negocio: negId, fase: "idea", historial: [{ fecha: ahora, quien: yo.id, a: "idea" }], creado: ahora, creado_por: yo.id }; d.videos.push(v); }
          if (b.fase && b.fase !== v.fase) { v.historial.push({ fecha: ahora, quien: yo.id, de: v.fase, a: b.fase }); v.fase = b.fase; }
          if ("idea" in b) { v.idea = b.idea || null; const i = d.ideas.find(x => x.id === b.idea); if (i && !b.titulo) v.titulo = i.titulo; }
          if (b.titulo) v.titulo = b.titulo;
          if (b.id && "fecha_subida" in b && (b.fecha_subida || null) !== (v.fecha_subida || null)) v.fecha_mano = !!b.fecha_subida;   // (0.34.0)
          for (const k of ["fecha_subida", "enlace", "notas", "hora", "semana", "principal", "caracteristicas"]) if (k in b) v[k] = b[k] || null;
          if ("tipo" in b) v.tipo = b.tipo === "foto" ? "foto" : "video";
          if ("descripcion" in b) v.descripcion = b.descripcion || null;
          if (b.convertido && !v.convertido) v.convertido = b.convertido;
          v.actualizado = ahora; return fin({ video: v }); }
        case "video_grabado": { const neg = negocios().find(n => n.id === b.negocio), ahora = new Date().toISOString(); if (!neg) throw fallo("No tienes acceso a ese negocio", 403);   // (0.32.0)
          const titulo = String(b.titulo || "").trim(); if (titulo.length < 2) throw fallo("Ponle un título al vídeo");
          const ya = d.videos.find(x => x.id === "v" + b.nuevo); if (ya) return { success: true, video: ya, idea: d.ideas.find(i => i.id === ya.idea) };
          const t = (k) => String(b[k] || "").trim() || null, dN = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
          const idea = { id: "i" + b.nuevo, nicho: neg.nicho || null, titulo, gancho: null, guion: t("guion"), notas: [t("principal") && "Idea principal: " + t("principal"), t("caracteristicas") && "Características: " + t("caracteristicas")].filter(Boolean).join("\n\n") || null,
            etiquetas: [], origen: "manual", estado: "aprobada", pulida: true, tipo: "guion", creada_por: yo.id, creado: ahora, actualizado: ahora };
          const dia = Array.from({ length: 7 }, (_, i) => dN(nF(b.semana) + i)).find(f => f >= hoyF() && (neg.dias_subida || []).includes(new Date(nF(f) * 86400000).getUTCDay()) && !d.videos.some(v => v.negocio === neg.id && v.fecha_subida === f)) || null;
          const video = { id: "v" + b.nuevo, negocio: neg.id, idea: idea.id, titulo, fase: "grabado", fecha_subida: dia, semana: b.semana, improvisado: true, principal: t("principal"), caracteristicas: t("caracteristicas"), notas: t("indicaciones"),
            historial: [{ fecha: ahora, quien: yo.id, a: "grabado", nota: "improvisado" }], creado: ahora, creado_por: yo.id, actualizado: ahora };
          d.ideas.push(idea); d.videos.push(video); return fin({ video, idea }); }
        // (0.8.12) la misma cuenta que el servidor (api/mdm.js › posponer)
        case "publicacion_responder": { const v = d.videos.find(x => x.id === b.id); if (!v) throw fallo("Esa publicación ya no existe", 404);
          const neg = d.negocios.find(n => n.id === v.negocio), ahora = new Date().toISOString();
          if (b.si) { v.historial.push({ fecha: ahora, quien: yo.id, de: v.fase, a: "publicado" }); v.fase = "publicado"; return fin({ videos: [v] }); }
          const dS = (f) => new Date(nF(f) * 86400000).getUTCDay(), deNf = (n) => new Date(n * 86400000).toISOString().slice(0, 10);
          const tema = (f) => ((neg.temas || {})[dS(f)] || "").trim(), t = tema(v.fecha_subida);
          const dias = Object.keys(neg.temas || {}).length ? (neg.dias_subida || []).filter(x => ((neg.temas || {})[x] || "").trim() === t) : (neg.dias_subida || []);
          const sig = (f) => { for (let n = nF(f) + 1; dias.length && n <= nF(f) + 14; n++) if (dias.includes(dS(deNf(n)))) return deNf(n); return deNf(nF(f) + 1); };
          const detras = d.videos.filter(x => x.negocio === v.negocio && x.id !== v.id && x.fase !== "publicado" && x.fecha_subida && x.fecha_subida >= v.fecha_subida && tema(x.fecha_subida) === t).sort((a, c) => a.fecha_subida.localeCompare(c.fecha_subida));
          let nueva = sig(v.fecha_subida); while (nueva < hoyF()) nueva = sig(nueva);
          const cambios = [[v, nueva]]; let u = nueva; for (const x of detras) { if (x.fecha_subida > u) break; u = sig(u); cambios.push([x, u]); }
          for (const [x, a] of cambios) { x.historial.push({ fecha: ahora, quien: yo.id, nota: (x === v ? "no se publicó: " : "corrido por otro: ") + x.fecha_subida.slice(8) + "/" + x.fecha_subida.slice(5, 7) + " → " + a.slice(8) + "/" + a.slice(5, 7) }); x.fecha_subida = a; }
          v.pospuesto = (v.pospuesto || 0) + 1; return fin({ videos: cambios.map(c => c[0]) }); }
        // (0.22.0) el día de grabación de cada semana, «¿Grabasteis?» y «Subida / No subida» (como api/mdm.js)
        case "semana_guardar": { d.semanas = d.semanas || []; if (!negocios().some(n => n.id === b.negocio)) throw fallo("No tienes acceso a ese negocio", 403);
          const id = b.negocio + ":" + b.semana; let x = d.semanas.find(y => y.id === id);
          if (!x) { x = { id, negocio: b.negocio, semana: b.semana }; d.semanas.push(x); }
          if (x.dia_grabacion !== (b.dia_grabacion || null)) { x.aviso_grabar = null; if (x.respuesta !== "si") x.respuesta = null; }
          x.dia_grabacion = b.dia_grabacion || null; return fin({ semana: x }); }
        case "semana_grabada": { d.semanas = d.semanas || []; let neg = b.negocio, sem = b.semana; if (b.id) { const m = /^(.+):(\d{4}-\d{2}-\d{2})$/.exec(b.id); neg = m[1]; sem = m[2]; }
          const id = neg + ":" + sem, ahora = new Date().toISOString(); let x = d.semanas.find(y => y.id === id);
          if (!x) { x = { id, negocio: neg, semana: sem, dia_grabacion: null }; d.semanas.push(x); }
          x.respuesta = b.si ? "si" : "no"; x.respuesta_fecha = ahora; x.respuesta_por = yo.id;
          const lun = (f) => { const t = new Date(f + "T12:00:00"); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
          const vs = b.si ? d.videos.filter(v => v.negocio === neg && ["idea", "guion"].includes(v.fase) && (v.fecha_subida ? lun(v.fecha_subida) : v.semana) === sem) : [];
          for (const v of vs) { v.historial = v.historial || []; v.historial.push({ fecha: ahora, quien: yo.id, de: v.fase, a: "grabado", nota: "¿Grabasteis? sí" }); v.fase = "grabado"; }
          return fin({ semana: x, videos: vs }); }
        case "video_subida": { const v = d.videos.find(x => x.id === b.id); if (!v) throw fallo("Ese vídeo ya no existe", 404);
          if (["idea", "guion"].includes(v.fase)) throw fallo("Todavía no está grabada");
          v.subida = b.subida === "si" || b.subida === "no" ? b.subida : null; v.subida_fecha = v.subida ? new Date().toISOString() : null; return fin({ video: v }); }
        case "push_clave": return { success: true, clave: null };
        // (0.8.13) lo bajado con el Convertidor (en el servidor de verdad sale de su lista en /api/datos)
        case "candidatos": { if (b.negocio !== "reachit-telepizzajaen") return { success: true, candidatos: [] };
          d.candidatos = d.candidatos || [
            { id: "cand1aaaaaaa", red: "instagram", cuenta: "telepizza_es", enlace: "https://www.instagram.com/reel/DgdHvk1hEKF/", texto: "¿Sabes que ahora puedes ganar premios, descuentazos y hasta pizzas gratis? 🍕\n\nPide en la app y participa.\n#telepizza #premios", publicado: "08/12/2026", bajado: "2026-12-12T10:00:00Z", tipo: "video", fotos: 0, mb: 16, por: "Ordenador (RandomStudio)" },
            { id: "cand2bbbbbbb", red: "instagram", cuenta: "telepizza.orihuela", enlace: "https://www.instagram.com/p/DLFFinlNe4f/", texto: "🥳 Es Jueves de Family Days 🥳 Un día para gozártelo con tus T", publicado: null, bajado: "2026-12-11T10:00:00Z", tipo: "foto", fotos: 1, mb: 0.3, por: "Portátil" }];
          guardar(d); return { success: true, candidatos: d.candidatos.map(c => { const v = d.videos.find(x => x.convertido === c.id); return { ...c, video: v ? { id: v.id, fecha_subida: v.fecha_subida, fase: v.fase } : null }; }) }; }
        case "candidato_borrar": { if (!admin) throw fallo("Esto solo lo puede hacer un administrador", 403);
          d.candidatos = (d.candidatos || []).filter(c => c.id !== b.id); const q = d.videos.filter(v => v.convertido === b.id && v.fase !== "publicado").map(v => v.id);
          d.videos = d.videos.filter(v => !q.includes(v.id)); return fin({ quitados: q }); }
        case "video_borrar": d.videos = d.videos.filter(x => x.id !== b.id); return fin();
        case "plan_quitar": { const ids = new Set(b.ids || []), borrados = [], sinDia = [];
          d.videos = d.videos.filter(v => { if (!ids.has(v.id)) return true; if (v.fase === "idea") { borrados.push(v.id); return false; } v.fecha_subida = null; sinDia.push(v.id); return true; });
          return fin({ borrados: borrados.length, sin_dia: sinDia.length, quitados: borrados, sin_dia_ids: sinDia }); }
        case "plan_reorganizar": { const neg = negocios().find(n => n.id === b.negocio); if (!neg) throw fallo("No tienes acceso a ese negocio", 403);   // (0.34.0)
          const out = []; for (const [id, f] of repartir(neg, (b.ids || []).filter(id => d.videos.some(v => v.id === id && v.fase !== "publicado" && v.fecha_subida !== hoyF())), d.videos, hoyF())) { const v = d.videos.find(x => x.id === id);
            if (!f || (f === v.fecha_subida && !v.fecha_mano)) continue; v.historial.push({ fecha: new Date().toISOString(), quien: yo.id, nota: "reorganizado: " + (v.fecha_subida || "sin día") + " → " + f }); v.fecha_subida = f; v.fecha_mano = false; out.push(v); }
          return fin({ videos: out, sin_hueco: 0 }); }
        case "carpeta_unir": { const v = d.videos.find(x => x.id === b.id), w = d.videos.find(x => x.id === b.con); if (!v || !w) throw fallo("Ese vídeo ya no existe", 404);
          Object.assign(w, { carpeta: v.carpeta, carpeta_info: { ...v.carpeta_info, auto: false }, fecha_subida: w.fecha_subida || v.fecha_subida, fase: v.fase }); d.videos = d.videos.filter(x => x.id !== v.id); return fin({ video: w, quitado: v.id }); }
        case "plan_rellenar": { const objetivo = b.negocio ? negocios().filter(n => n.id === b.negocio) : negocios().filter(n => n.plan_modo !== "manual"); const h = nF(hoyF()), nuevos = [], sin = [];
          for (let n = h; n < h + (b.semanas || 2) * 7; n++) { const fecha = new Date(n * 86400000).toISOString().slice(0, 10), dia = new Date(n * 86400000).getUTCDay();
            for (const neg of objetivo) { if (!(neg.dias_subida || []).includes(dia) || d.videos.some(v => v.negocio === neg.id && v.fecha_subida === fecha)) continue;
              const c = candidatasF(d.negocios.find(x => x.id === neg.id), fecha, d.ideas, d.videos)[0]; if (!c) { sin.push({ negocio: neg.id, fecha }); continue; }
              const v = { id: "v" + Math.random().toString(36).slice(2, 9), negocio: neg.id, idea: c.idea.id, titulo: c.idea.titulo, fase: "idea", fecha_subida: fecha, historial: [{ fecha: new Date().toISOString(), quien: yo.id, a: "idea", nota: "plan automático" }] };
              d.videos.push(v); nuevos.push(v); } }
          const ids = new Set(negocios().map(n => n.id)); return fin({ creados: nuevos.length, sin_idea: sin, a_mano: b.negocio ? [] : negocios().filter(n => n.plan_modo === "manual").map(n => n.nombre), videos: d.videos.filter(v => ids.has(v.negocio)) }); }
        case "reportes": { const ids = new Set(negocios().map(n => n.id)); return { success: true, reportes: [...(d.reportes || [])].filter(r => admin || r.autor === yo.id || ids.has(r.negocio)).sort((a, b) => b.creado.localeCompare(a.creado)) }; }
        case "reporte_guardar": { d.reportes = d.reportes || []; const ahora = new Date().toISOString(); let r = b.id && d.reportes.find(x => x.id === b.id);
          if (b.negocio && !negocios().some(n => n.id === b.negocio)) throw fallo("No tienes acceso a ese negocio", 403);
          if (!r) { if (!String(b.texto || "").trim() && !b.con_audio && !b.con_fotos) throw fallo("Escribe algo, graba un audio o pon una foto"); r = { id: "r" + Math.random().toString(36).slice(2, 10), autor: yo.id, creado: ahora, estado: "listo" }; d.reportes.push(r); }
          for (const k of ["negocio", "titulo", "texto"]) if (k in b) r[k] = b[k] || null;
          if ("para_maggi" in b) r.para_maggi = !!b.para_maggi;
          if ("texto" in b && String(b.texto || "").split(/\s+/).length > 90) r.resumen = "- (Servidor de mentira) Resumen del reporte escrito.";
          r.actualizado = ahora; return fin({ reporte: r }); }
        case "reporte_responder": { const r = (d.reportes || []).find(x => x.id === b.id); if (!r) throw fallo("Ese reporte ya no existe", 404);   // (0.18.0)
          if (!String(b.texto || "").trim()) throw fallo("Escribe la respuesta");
          r.mensajes = [...(r.mensajes || []), { de: yo.id, texto: String(b.texto).trim(), fecha: new Date().toISOString() }];
          if (["pregunta", "hecho", "visto", "encargo", "manu", "no_es"].includes(r.maggi)) r.maggi = "respondido"; r.para_maggi = true; return fin({ reporte: r }); }
        case "reporte_borrar": d.reportes = (d.reportes || []).filter(x => x.id !== b.id); return fin();
        case "tareas": { const ids = new Set(negocios().map(n => n.id)); return { success: true, tareas: (d.tareas || []).filter(t => admin || t.creado_por === yo.id || ((!t.para.length || t.para.includes(yo.id)) && (!t.negocio || ids.has(t.negocio)))) }; }
        case "tarea_guardar": { d.tareas = d.tareas || []; const ahora = new Date().toISOString(); let t = b.id && d.tareas.find(x => x.id === b.id);
          if (!t) { if (String(b.titulo || "").trim().length < 2) throw fallo("Escribe la tarea"); t = { id: "k" + Math.random().toString(36).slice(2, 10), creado: ahora, creado_por: yo.id, para: [], hecha: false }; d.tareas.push(t); }
          for (const k of ["titulo", "notas", "para", "negocio", "fecha"]) if (k in b) t[k] = b[k] || (k === "para" ? [] : null);
          if ("hecha" in b) { t.hecha = !!b.hecha; t.hecha_por = t.hecha ? yo.id : null; t.hecha_en = t.hecha ? ahora : null; }
          t.actualizado = ahora; return fin({ tarea: t }); }
        case "tarea_borrar": d.tareas = (d.tareas || []).filter(x => x.id !== b.id); return fin();
        // (0.31.0) como api/mdm.js: entra por revisar, lo aprueba cualquiera y lo cambia o borra su autor o un admin
        case "tips": return { success: true, tips: [...(d.tips || [])].sort((a, b) => b.fecha.localeCompare(a.fecha)) };
        case "tip_guardar": { d.tips = d.tips || []; const ahora = new Date().toISOString(); let t = b.id && d.tips.find(x => x.id === b.id);
          if (b.id && !t) throw fallo("Ese tip ya no existe", 404);
          if (t && !admin && t.creada_por !== yo.id && ("descripcion" in b || b.estado === "propuesta")) throw fallo("Solo lo puede cambiar quien lo apuntó", 403);
          if ((!t || "descripcion" in b) && String(b.descripcion || "").trim().length < 3) throw fallo("Escribe el tip");
          if (!t) { t = { id: "c" + Math.random().toString(36).slice(2, 10), estado: "propuesta", creada_por: yo.id, fecha: ahora, aprobada_por: null, aprobada_fecha: null }; d.tips.push(t); }
          else if (b.estado && b.estado !== t.estado) { t.estado = b.estado; t.aprobada_por = b.estado === "aprobado" ? yo.id : null; t.aprobada_fecha = b.estado === "aprobado" ? ahora : null; }
          if ("descripcion" in b) t.descripcion = String(b.descripcion).trim(); t.actualizado = ahora; return fin({ tip: t }); }
        case "tip_borrar": { const t = (d.tips || []).find(x => x.id === b.id); if (t && !admin && t.creada_por !== yo.id) throw fallo("Solo lo puede borrar quien lo apuntó", 403);
          d.tips = (d.tips || []).filter(x => x.id !== b.id); return fin(); }
        case "tandas": return { success: true, tandas: [...(d.tandas || [])].reverse().slice(0, 8) };
        case "tanda_pedir": { if (yo.rol !== "admin") throw fallo("Esto solo lo puede hacer un administrador", 403); d.tandas = d.tandas || [];
          if (d.tandas.some(t => t.estado === "pendiente" || t.estado === "trabajando")) throw fallo("Ya hay una tanda esperando a un PC con Claude", 409);
          const t = { id: "t" + Date.now(), estado: "pendiente", origen: "manual", n: 10, ideas: 0, creado: new Date().toISOString(), actualizado: new Date().toISOString() }; d.tandas.push(t);
          // (solo en el servidor de mentira) a los 4 s «un PC» la entrega con 3 ideas
          setTimeout(() => { try { const d2 = JSON.parse(localStorage.getItem(K) || "{}"); const t2 = (d2.tandas || []).find(x => x.id === t.id); if (!t2) return;
            const ahora = new Date().toISOString(); t2.estado = "hecha"; t2.ideas = 3; t2.equipo_nombre = "Portátil"; t2.actualizado = ahora;
            for (const [n, ti] of [["compraventa", "El coche que nadie quería y se vendió en un día"], ["compraventa", "3 trucos para saber si un coche tiene los kilómetros bajados"], ["pizzeria", "La pizza más rara que nos han pedido"]])
              d2.ideas.push({ id: "i" + Math.random().toString(36).slice(2, 10), nicho: n, titulo: ti, gancho: "Esto no te lo cuenta nadie", guion: "Se graba en el local.", formato: "a cámara", a_camara: true, etiquetas: [], origen: "claude", estado: "propuesta", creada_por: "claude", creado: ahora, actualizado: ahora });
            localStorage.setItem(K, JSON.stringify(d2)); } catch (e) {} }, 4000);
          return fin({ tanda: t }); }
        case "grabaciones": { d.grabaciones = d.grabaciones || []; const ids = new Set(negocios().map(n => n.id)); return { success: true, grabaciones: d.grabaciones.filter(g => ids.has(g.negocio)).sort((a, b) => a.inicio.localeCompare(b.inicio)) }; }
        case "grabacion_guardar": { d.grabaciones = d.grabaciones || []; const ahora = new Date().toISOString(); let g = b.id && d.grabaciones.find(x => x.id === b.id);
          const negId = b.negocio || (g && g.negocio); if (!negocios().some(n => n.id === negId)) throw fallo("No tienes acceso a ese negocio", 403);
          if (!g) { if (!b.inicio) throw fallo("Pon el día y la hora"); g = { id: "g" + Math.random().toString(36).slice(2, 9), creado: ahora, creado_por: yo.id, quien: [yo.id], estado: "por_concretar", videos: [], material: [] }; d.grabaciones.push(g); }
          for (const k of ["negocio", "inicio", "fin", "quien", "lugar", "estado", "videos", "material", "notas"]) if (k in b) g[k] = b[k] === "" ? null : b[k];
          g.actualizado = ahora; let videos;
          if (Array.isArray(b.grabados) && b.grabados.length) { for (const v of d.videos) if (b.grabados.includes(v.id) && ["idea", "guion"].includes(v.fase)) { v.historial.push({ fecha: ahora, quien: yo.id, de: v.fase, a: "grabado" }); v.fase = "grabado"; }
            const ids = new Set(negocios().map(n => n.id)); videos = d.videos.filter(v => ids.has(v.negocio)); }
          return fin({ grabacion: g, ...(videos ? { videos } : {}) }); }
        case "grabacion_borrar": d.grabaciones = (d.grabaciones || []).filter(x => x.id !== b.id); return fin();
        case "ics_enlace": return { success: true, clave: "falsa" + Math.random().toString(36).slice(2).padEnd(30, "0") };
        case "zona_nombre": { d.zonas = d.zonas || {}; if (String(b.nombre || "").trim()) d.zonas[b.cp] = String(b.nombre).trim(); else delete d.zonas[b.cp]; return fin({ prospectos: zf(d) }); }
        case "enlace_maps": { const m = String(b.url || "").match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || String(b.url || "").match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
          if (!m) { if (/goo\.gl|google\./.test(String(b.url))) return fin({ lat: 37.7801, lon: -3.7855, nombre: "", zona: "Los Olivares", ciudad: "Jaén", direccion: "Calle de prueba 1" }); throw fallo("Eso no es un enlace de Google Maps"); }
          const n = String(b.url).match(/\/maps\/place\/([^/@?]+)/); return fin({ lat: +m[1], lon: +m[2], nombre: n ? decodeURIComponent(n[1]).replace(/\+/g, " ") : "", zona: "Los Olivares", ciudad: "Jaén", cp: "23009", direccion: "Avenida de Madrid 34", tipo: "restaurante", telefono: "+34 953 27 00 14", web: "" }); }
        case "prospectos_situar": { let hechos = 0; for (const x of d.prospectos || []) { if (x.lat == null && x.direccion) { x.lat = 37.78 + Math.random() * 0.01; x.lon = -3.79 + Math.random() * 0.01; x.ubic = "direccion"; hechos++; }
            if (x.lat != null && !x.zona) { x.zona = x.ciudad === "Jaén" ? "Los Olivares" : "Centro"; hechos++; }
            if (x.lat != null && !x.cp) { x.cp = (String(x.direccion || "").match(/\b(\d{5})\b/) || [])[1] || (x.ciudad === "Córdoba" ? "14013" : x.ciudad === "Jaén" ? "23009" : "23740"); if (x.cp === "14013") x.zona = "Polígono Industrial Torrecillas"; hechos++; } }
          return fin({ hechos, quedan: 0, sin_sitio: 0, prospectos: zf(d) }); }
        case "osm_detalle": return fin({ detalle: { web: b.web || "https://www.ejemplo-concesionario.es", telefonos: ["+34 953 00 00 00"], correos: ["hola@ejemplo-concesionario.es"], whatsapp: "34600000000",
          horario: "Mo-Fr 09:00-14:00,16:30-20:00; Sa 10:00-13:30; Su off", redes: { instagram: "https://www.instagram.com/ejemplo/", facebook: "https://www.facebook.com/ejemplo", tiktok: "https://www.tiktok.com/@ejemplo" },
          descripcion: "Concesionario de vehículos de ocasión con garantía. Financiación a medida y tasación de tu coche en el momento.", imagen: "", marca: "", fuentes: ["OpenStreetMap", "su web"] } });
        case "osm_buscar": throw fallo("Sin servidor de mapas en el modo de prueba", 503);   // → se busca directo en Overpass
        default: throw fallo("Acción no válida");
      }
    },
  };
}
