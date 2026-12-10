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
  nichos: [{ id: "compraventa", nombre: "Compraventa de coches", orden: 0 }, { id: "restauracion", nombre: "Restauración", orden: 1 }],
  negocios: [
    { id: "reachit-carental", nombre: "Carental", orden: 0, nicho: "compraventa", contacto: "Antonio", telefono: "600000000", direccion: "Av. de Andalucía 12", ciudad: "Jaén", color: "#22C55E", dias_subida: [1, 3, 5, 6, 0], notas: "", ven: ["udani"] },
    { id: "reachit-telepizzajaen", nombre: "Telepizza Jaén", orden: 1, nicho: "restauracion", contacto: "", telefono: "", direccion: "", ciudad: "Jaén", color: "#EF4444", dias_subida: [2, 4], notas: "Hablar con la dueña para subir más días", ven: [] },
  ],
});
const leer = () => { try { return JSON.parse(localStorage.getItem(K)) || base(); } catch (e) { return base(); } };
const guardar = (d) => localStorage.setItem(K, JSON.stringify(d));
const espera = (ms = 250) => new Promise(r => setTimeout(r, ms));
const fallo = (txt, codigo = 400) => Object.assign(new Error(txt), { codigo });
const pub = (u) => ({ id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol, color: u.color || null, estado: u.estado });

export function instalar() {
  window.__mdmApiFalsa = {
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
      switch (accion) {
        case "yo": return { success: true, usuario: { ...pub(yo), email: yo.email, google: yo.id === "dueno", tiene_clave: !!d.claves[yo.id] }, negocios: negocios(), nichos: d.nichos, equipo: d.usuarios.map(pub) };
        case "mi_clave": if (String(b.nueva || "").length < 4) throw fallo("La contraseña tiene que tener al menos 4 caracteres"); d.claves[yo.id] = { clave: b.nueva, fallos: 0, cambiado: new Date().toISOString(), debil: b.nueva.length < 8 }; return fin();
        case "negocio_guardar": { soloAdmin(); const n = d.negocios.find(x => x.id === b.id); if (!n) throw fallo("Ese negocio no es de MDM", 404);
          for (const k of ["nicho", "contacto", "telefono", "direccion", "ciudad", "color", "dias_subida", "notas", "ven"]) if (k in b) n[k] = b[k];
          if (b.nombre && b.nombre.trim().length >= 2) n.nombre = b.nombre.trim(); return fin({ negocios: negocios() }); }
        case "negocio_crear": { soloAdmin(); const nombre = String(b.nombre || "").trim(); if (nombre.length < 2) throw fallo("Ponle un nombre al negocio");
          const id = "reachit-" + nombre.toLowerCase().replace(/[^a-z0-9]+/g, ""); d.negocios.push({ id, nombre, orden: d.negocios.length, nicho: b.nicho || null, contacto: "", telefono: "", direccion: "", ciudad: "", color: null, dias_subida: [], notas: "", ven: [] }); return fin({ id, negocios: negocios() }); }
        case "nicho_crear": { soloAdmin(); const nombre = String(b.nombre || "").trim(); if (nombre.length < 2) throw fallo("Ponle un nombre al nicho");
          d.nichos.push({ id: nombre.toLowerCase().replace(/[^a-z0-9]+/g, "") + d.nichos.length, nombre, orden: d.nichos.length }); return fin({ nichos: d.nichos }); }
        case "nicho_editar": { soloAdmin(); const n = d.nichos.find(x => x.id === b.id); if (n) n.nombre = String(b.nombre || "").trim(); return fin({ nichos: d.nichos }); }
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
        default: throw fallo("Acción no válida");
      }
    },
  };
}
