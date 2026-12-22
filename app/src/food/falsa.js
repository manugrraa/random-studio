/* RandomFood: SOLO para probar en vite (?foodfalsa=1). Un servidor de mentira en este navegador, con la misma lógica que
 * rderandom-backend/api/food.js (quién ve qué, nota a ciegas, medias, grupos). &como=claudia para ser la otra persona.
 * Nada de esto entra en la versión publicada (solo se carga con import.meta.env.DEV). */
import { notaDe, criteriosDe, partesDe, notaFila, notasPartes, mediasPartes } from "./criterios";

const K = "rfo_falsa_db";
const nuevoId = () => Math.random().toString(36).slice(2, 14);
function base() {
  return {
    usuarios: {
      dueno: { id: "dueno", usuario: "manu", nombre: "Manu", estado: "aprobado", verificado: true, admin: true, avatar: null, bio: "" },
      gclaudia: { id: "gclaudia", usuario: "claudia", nombre: "Claudia", estado: "aprobado", verificado: false, admin: false, avatar: null, bio: "", privado: true },
      gpepe: { id: "gpepe", usuario: null, nombre: null, email: "pepe@ejemplo.com", estado: "pendiente", verificado: false, admin: false, avatar: null },
      gluis: { id: "gluis", usuario: "luis", nombre: "Luis", estado: "aprobado", verificado: false, admin: false, avatar: null, bio: "" },
    },
    // (9-12) dos grupos de otro para «Descubrir grupos»: uno público y uno privado que admite solicitudes
    grupos: [{ id: "gtapeo", nombre: "Tapeo por Jaén", color: "#FB923C", creado_por: "gluis", visible: "publico", acceso: "abierto", permisos: {}, icono: { tipo: "comida", dibujo: "taco", fondo: "#FB923C" } },
      { id: "gcurro", nombre: "Los del curro", color: "#60A5FA", creado_por: "gluis", visible: "privado", acceso: "solicitud", permisos: { publicar: "aprobacion" }, icono: null },
      { id: "gvip", nombre: "Cena secreta", color: "#A78BFA", creado_por: "gluis", visible: "privado", acceso: "invitacion", permisos: {}, icono: null }],
    miembros: [{ grupo_id: "gtapeo", usuario_id: "gluis", rol: "admin" }, { grupo_id: "gcurro", usuario_id: "gluis", rol: "admin" }, { grupo_id: "gvip", usuario_id: "gluis", rol: "admin" }],
    seguidores: [], bloqueos: [], gseg: [],
    solicitudes: [], avisos: [], seguir: [], comidas: [], notas: [], likes: [], comentarios: [], fotos: {}, ideas: [], comLikes: [], reportes: [],
  };
}
const leer = () => { try { return JSON.parse(localStorage.getItem(K)) || base(); } catch (e) { return base(); } };
const guardar = (db) => { try { localStorage.setItem(K, JSON.stringify(db)); } catch (e) { console.warn("falsa: no cabe", e); } };

export function instalar() {
  const c = new URLSearchParams(location.search).get("como");
  const como = !c ? "dueno" : "g" + c.replace(/[^a-z]/g, "");   // &como=claudia | nuevo | luis…
  const espera = () => new Promise(r => setTimeout(r, 120));
  window.__foodApiFalsa = {
    cuenta: () => localStorage.getItem("rfo_falsa_dentro") ? { access_token: "x" } : null,
    entrar: async () => { localStorage.setItem("rfo_falsa_dentro", "1"); return { access_token: "x" }; },
    // (Food 0.17.0) usuario y contraseña (de mentira: las claves van en la base falsa, sin huella)
    entrarClave: async ({ usuario, clave, nuevo }) => {
      await espera(); const db = leer(); db.claves = db.claves || {};
      const usu = String(usuario || "").trim().toLowerCase().replace(/^@/, "");
      const malo = (m) => { throw Object.assign(new Error(m), { codigo: 400 }); };
      let u = Object.values(db.usuarios).find(x => x.usuario === usu);
      if (nuevo) {
        if (!/^[a-z0-9_.]{3,20}$/.test(usu)) malo("El usuario: de 3 a 20 letras, números, punto o guion bajo");
        if (String(clave || "").length < 6) malo("La contraseña tiene que tener al menos 6 caracteres");
        if (u) malo("Ese usuario ya lo tiene otra persona: prueba con otro");
        u = db.usuarios["c" + usu] = { id: "c" + usu, usuario: usu, estado: "pendiente", nombre: null, avatar: null };
        db.claves[u.id] = clave; guardar(db);
      } else if (!u || db.claves[u.id] !== clave) malo("Usuario o contraseña incorrectos");
      localStorage.setItem("rfo_falsa_dentro", "1"); localStorage.setItem("rfo_falsa_yo", u.id);
      return { access_token: "x" };
    },
    urlFoto: (id) => leer().fotos[id] || "",
    subirFoto: async (f) => {
      const db = leer();
      db.fotos[f.id] = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f.peque); });
      guardar(db); return { id: f.id, w: f.w, h: f.h };
    },
    api: async (accion, b) => { await espera(); const db = leer(); const r = resolver(db, localStorage.getItem("rfo_falsa_yo") || como, accion, b || {}); guardar(db); return { success: true, ...r }; },
  };
  // (Food 0.17.0) con &entrada=1 se ve la pantalla de entrar (usuario y contraseña); si no, se entra directo como siempre
  if (!new URLSearchParams(location.search).get("entrada")) localStorage.setItem("rfo_falsa_dentro", "1");
}

const PERMISOS_BASE = { publicar: "todos", invitar: "todos", aceptar: "admins", ideas: "todos", editar: "admins" };
function resolver(db, yo, accion, b) {
  if (!db.usuarios[yo]) db.usuarios[yo] = { id: yo, estado: "pendiente", usuario: null, nombre: null, avatar: null };
  const u = db.usuarios[yo];
  for (const k of ["solicitudes", "avisos", "seguidores", "bloqueos", "ideas", "comLikes", "reportes", "guardados", "carpetas", "carpetaItems", "vistas"]) if (!db[k]) db[k] = [];
  // (9-12) bases viejas: publico/solicitudes → visible/acceso
  db.grupos.forEach(g => { if (!g.visible) { g.visible = g.publico ? "publico" : "privado"; g.acceso = g.publico ? "abierto" : g.solicitudes === false ? "invitacion" : "solicitud"; } if (!g.permisos) g.permisos = {}; });
  db.miembros.forEach(m => { if (!m.rol) m.rol = db.grupos.some(g => g.id === m.grupo_id && g.creado_por === m.usuario_id) ? "admin" : "miembro"; });
  db.comidas.forEach(c => { if (c.archivada == null) { c.archivada = c.visibilidad === "yo"; c.aprobada = true; c.moderacion = "ok"; } });
  const err = (m) => { throw Object.assign(new Error(m), { codigo: 400 }); };
  const esAdminCuenta = yo === "dueno" || !!u.admin;
  const esAdminApp = esAdminCuenta && b.modo_admin === true;   // (4.79.0) los poderes solo con el modo admin puesto
  const miembrosDe = (gid) => db.miembros.filter(m => m.grupo_id === gid).map(m => m.usuario_id);
  const conM = (g) => ({ ...g, permisos: { ...PERMISOS_BASE, ...(g.permisos || {}) }, miembros: miembrosDe(g.id), admins: db.miembros.filter(m => m.grupo_id === g.id && (m.rol === "admin" || m.usuario_id === g.creado_por)).map(m => m.usuario_id) });
  const misGrupos = () => db.grupos.filter(g => miembrosDe(g.id).includes(yo)).map(conM);
  const esAdminG = (g, uid) => g.creado_por === uid || db.miembros.some(m => m.grupo_id === g.id && m.usuario_id === uid && m.rol === "admin");
  const permDe = (g) => ({ ...PERMISOS_BASE, ...(g.permisos || {}) });
  const puede = (g, p) => esAdminApp || esAdminG(g, yo) || permDe(g)[p] === "todos";
  const rel = (de, a) => db.seguidores.find(x => x.seguidor_id === de && x.seguido_id === a);
  const yoBloqueo = (uid) => db.bloqueos.some(x => x.usuario_id === yo && x.bloqueado_id === uid);
  const bloq = (uid) => db.bloqueos.some(x => (x.usuario_id === yo && x.bloqueado_id === uid) || (x.usuario_id === uid && x.bloqueado_id === yo));
  const publicada = (c) => !c.archivada && c.aprobada !== false && c.moderacion === "ok";
  const puedeVer = (c) => {
    if (c.usuario_id === yo) return true;
    if (esAdminApp) return true;
    if (bloq(c.usuario_id)) return false;
    if (c.moderacion !== "ok") return esAdminApp;
    if (c.archivada) return false;
    if (c.grupo_id) { const g = db.grupos.find(x => x.id === c.grupo_id); if (!g) return false;
      if (c.aprobada === false) return esAdminG(g, yo); return g.visible === "publico" || miembrosDe(g.id).includes(yo) || c.hecho_por_id === yo || sigoG(g.id); }
    const o = db.usuarios[c.usuario_id] || {}; return !o.privado || !!(rel(yo, c.usuario_id) || {}).aceptado || c.hecho_por_id === yo;
  };
  // (Food 0.16.0) quién puntúa: "yo", "elegidos" (puntuan_ids) o todo el grupo (igual que el servidor)
  const punt = (c) => { const g = c.grupo_id && db.grupos.find(x => x.id === c.grupo_id); if (!g || c.puntuan === "yo") return [c.usuario_id];
    const ms = miembrosDe(g.id).filter(x => c.puntuan !== "elegidos" || (c.puntuan_ids || []).includes(x)); return [...new Set([c.usuario_id, ...ms])]; };
  if (!db.gseg) db.gseg = [];
  const nSeg = (gid) => db.gseg.filter(x => x.grupo_id === gid && x.aceptado !== false).length, sigoG = (gid) => db.gseg.some(x => x.grupo_id === gid && x.usuario_id === yo && x.aceptado !== false);
  const pedG = (gid) => db.gseg.some(x => x.grupo_id === gid && x.usuario_id === yo && x.aceptado === false);
  const mediaG = (gid) => { const ns = db.comidas.filter(c => c.grupo_id === gid && !c.archivada && c.aprobada !== false && c.nota_media != null).map(c => Number(c.nota_media)); return ns.length ? Math.round(ns.reduce((a, x) => a + x, 0) / ns.length * 10) / 10 : null; };
  const recalcular = (cid) => { const ns = db.notas.filter(n => n.comida_id === cid), c = db.comidas.find(x => x.id === cid); if (!c) return; c.n_notas = ns.length;
    const pt = partesDe(c);   // (4.76.0) combinado: la media de las medias de sus comidas (igual que el servidor)
    if (pt) { const v = Object.values(mediasPartes(ns, c.tipo, pt)).filter(x => x != null); c.nota_media = v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length * 10) / 10 : null; return; }
    c.nota_media = ns.length ? Math.round(ns.reduce((s, n) => s + n.nota, 0) / ns.length * 10) / 10 : null; };
  const vestir = (cs) => cs.map(c => { const pt = partesDe(c), notas = db.notas.filter(n => n.comida_id === c.id).sort((a, b) => String(a.creado || "").localeCompare(String(b.creado || ""))).map(n => (pt ? { ...n, partes: notasPartes(n.criterios, c.tipo, pt) } : n)), mia = notas.find(n => n.usuario_id === yo) || null, q = punt(c), toca = q.includes(yo), ciegas = toca && !mia, l = db.likes.filter(x => x.comida_id === c.id);
    const aj = (db.usuarios[c.usuario_id] || {}).ajustes || {}, quien = aj.comentarios || "todos";
    const cerrados = !!c.sin_comentarios || quien === "nadie";
    const puedo = c.usuario_id === yo || (!cerrados && (quien !== "seguidores" || !!(rel(yo, c.usuario_id) || {}).aceptado));
    return { ...c, ...(c.hecho_por_ok || c.usuario_id === yo || c.hecho_por_id === yo ? {} : { hecho_por_id: null }), mia, me_toca: toca, a_ciegas: ciegas, puntuadores: q, han_puntuado: notas.map(n => n.usuario_id), nota_media: ciegas ? null : c.nota_media, notas: ciegas ? [] : notas, partes_media: pt && !ciegas ? mediasPartes(notas, c.tipo, pt) : null,
      likes: aj.ocultar_likes && c.usuario_id !== yo ? null : l.length, megusta: l.some(x => x.usuario_id === yo), comentarios: db.comentarios.filter(x => x.comida_id === c.id).length, comentarios_cerrados: cerrados, puedo_comentar: puedo, guardada: db.guardados.some(x => x.usuario_id === yo && x.comida_id === c.id) }; });
  // (4.79.0) «Para ti»: la misma cuenta que el servidor (afinidad, calidad, interés, frescura, cercanía; lo visto baja)
  const azarDe = (sem, id) => { let h = 2166136261; const t = sem + "|" + id; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };
  const paraTi = (cs, semilla = String(b.tirada || "x"), arriba = new Map((b.arriba || []).slice(0, 8).map((id, i) => [id, i < 3 ? .5 : .85]))) => {
    const gusto = {}, cid = (id) => db.comidas.find(x => x.id === id);
    const sumar = (id, w) => { const c = cid(id); if (!c) return; (c.etiquetas || []).forEach(t => { gusto["#" + t] = (gusto["#" + t] || 0) + w; }); gusto["tipo:" + c.tipo] = (gusto["tipo:" + c.tipo] || 0) + w * .4; if (c.usuario_id !== yo) gusto["u:" + c.usuario_id] = (gusto["u:" + c.usuario_id] || 0) + w * .5; };
    db.comidas.filter(c => c.usuario_id === yo).forEach(c => sumar(c.id, 1));
    db.notas.filter(n => n.usuario_id === yo).forEach(n => sumar(n.comida_id, n.nota >= 8 ? 2 : n.nota < 5 ? -1 : .5));
    db.likes.filter(l => l.usuario_id === yo).forEach(l => sumar(l.comida_id, 3));
    db.guardados.filter(x => x.usuario_id === yo).forEach(x => sumar(x.comida_id, 4));
    const vistas = Object.fromEntries(db.vistas.filter(x => x.usuario_id === yo).map(x => [x.comida_id, x.veces]));
    Object.entries(vistas).forEach(([id, v]) => sumar(id, v > 1 ? 2 : 1));
    const maxG = Math.max(1, ...Object.values(gusto)), g = (k) => Math.max(0, gusto[k] || 0) / maxG;
    const misG = misGrupos().map(x => x.id), sigo = db.seguidores.filter(x => x.seguidor_id === yo && x.aceptado).map(x => x.seguido_id);
    const pts = cs.filter(c => c.usuario_id !== yo && publicada(c)).map(c => { const tags = c.etiquetas || [];
      const af = Math.min(1, tags.reduce((s, t) => s + g("#" + t), 0) / Math.max(1, Math.sqrt(tags.length)) + g("tipo:" + c.tipo) * .3 + g("u:" + c.usuario_id) * .3);
      const n = c.n_notas || 0, m = c.nota_media == null ? null : Number(c.nota_media), cal = m == null ? .5 : ((m * n + 14) / (n + 2)) / 10;
      const interes = Math.min(1, Math.log1p((c.likes || 0) + 2 * (c.comentarios || 0) + 3 * db.guardados.filter(x => x.comida_id === c.id).length) / Math.log(30));
      const dias = Math.max(0, (Date.now() - Date.parse(c.creado || c.fecha)) / 86400000), fres = Math.pow(.5, dias / 2);
      const cerca = sigo.includes(c.usuario_id) ? 1 : c.grupo_id && misG.includes(c.grupo_id) ? .8 : 0;
      // (Food 0.17.0) lo reciente manda y cada tirada baraja (igual que el servidor)
      let p = .26 * af + .12 * cal + .10 * interes + .30 * fres + .08 * cerca + .14 * azarDe(semilla, c.id);
      if (dias < 1 && !vistas[c.id] && !(arriba.get(c.id) < .6)) p += .12; if (vistas[c.id]) p *= .6; if (arriba.has(c.id)) p *= arriba.get(c.id);
      return { id: c.id, u: c.usuario_id, p, af, otro: .5 * cal + .25 * interes + .25 * fres }; }).sort((a, b) => b.p - a.p);
    const sale = [], q = [...pts];
    while (q.length) { let i = -1;
      if ((sale.length + 1) % 6 === 0) { let mejor = -1; q.forEach((x, k) => { if (x.af < .15 && x.otro > mejor) { mejor = x.otro; i = k; } }); }
      if (i < 0) { const ult = sale.slice(-2).map(x => x.u); i = q.findIndex(x => !(ult.length === 2 && ult[0] === x.u && ult[1] === x.u)); if (i < 0) i = 0; }
      sale.push(q.splice(i, 1)[0]); }
    return sale.map(x => x.id);
  };
  const CAT = { like: "likes", comentario: "comentarios", respuesta: "comentarios", seguidor: "seguidores", deja_seguir: "seguidores", solicitud_seguir: "seguidores", seguir_aceptado: "seguidores", comida_seguido: "subidas", comida_grupo: "notas", recordatorio: "notas", unido: "grupos", aceptado: "grupos", admin_grupo: "grupos", aprobada: "grupos", no_aprobada: "grupos", hecho_por_si: "etiquetas", hecho_por_no: "etiquetas" };
  const avisar = (para, a) => [...new Set(para)].filter(x => x && x !== a.de_id && !(a.de_id && db.bloqueos.some(k => (k.usuario_id === x && k.bloqueado_id === a.de_id) || (k.usuario_id === a.de_id && k.bloqueado_id === x))))
    .filter(x => !(CAT[a.tipo] && (((db.usuarios[x] || {}).ajustes || {}).avisos || {})[CAT[a.tipo]] === false))
    .forEach(p => db.avisos.unshift({ id: nuevoId(), usuario_id: p, leido: false, creado: new Date().toISOString(), comida_id: null, grupo_id: null, solicitud_id: null, idea_id: null, texto: null, ...a }));
  const entrar = (g, uid, sid, quien) => {
    const antes = miembrosDe(g.id);
    (db.gseg || []).forEach(x => { if (x.grupo_id === g.id && x.usuario_id === uid) x.aceptado = true; });
    db.solicitudes = db.solicitudes.filter(s => !(s.grupo_id === g.id && s.usuario_id === uid));
    if (antes.includes(uid)) return;
    db.miembros.push({ grupo_id: g.id, usuario_id: uid, rol: "miembro", unido: new Date().toISOString() });
    avisar(antes.filter(x => x !== quien), { tipo: "unido", de_id: uid, grupo_id: g.id, texto: g.nombre });
    if (quien && quien !== uid) avisar([uid], { tipo: "aceptado", de_id: quien, grupo_id: g.id, texto: g.nombre });
  };
  const invitar = (g, ids) => ids.filter(x => x && x !== yo && !miembrosDe(g.id).includes(x)).forEach(otro => {
    const prev = db.solicitudes.find(s => s.grupo_id === g.id && s.usuario_id === otro);
    if (prev && prev.tipo === "solicitud") return entrar(g, otro, prev.id, yo);
    if (prev) return;
    const sid = nuevoId();
    db.solicitudes.push({ id: sid, grupo_id: g.id, usuario_id: otro, tipo: "invitacion", de_id: yo, creado: new Date().toISOString() });
    avisar([otro], { tipo: "invitacion", de_id: yo, grupo_id: g.id, solicitud_id: sid, texto: g.nombre });
  });
  const pendientes = (gs) => { const gids = gs.map(g => g.id);
    return db.solicitudes.filter(s => s.usuario_id === yo || gids.includes(s.grupo_id)).map(s => ({ ...s, grupo: gids.includes(s.grupo_id) ? null : db.grupos.find(g => g.id === s.grupo_id) || null })); };
  const usuarios = (ids) => Object.fromEntries([...new Set(ids)].filter(i => db.usuarios[i]).map(i => [i, db.usuarios[i]]));
  const gInfo = (ids) => Object.fromEntries([...new Set(ids.filter(Boolean))].map(id => db.grupos.find(g => g.id === id)).filter(Boolean).map(g => [g.id, { id: g.id, nombre: g.nombre, color: g.color, icono: g.icono, visible: g.visible, miembros: miembrosDe(g.id).slice(0, 3) }]));
  switch (accion) {
    case "yo": return { usuario: u, admin: esAdminCuenta, dueno: yo === "dueno", ajustes: u.ajustes || {}, con_clave: !!(db.claves || {})[yo], con_google: !yo.startsWith("c") };
    case "clave_poner": {
      db.claves = db.claves || {};
      if (!u.usuario) err("Primero ponte un nombre de usuario");
      if (String(b.clave || "").length < 6) err("La contraseña tiene que tener al menos 6 caracteres");
      if (db.claves[yo] && db.claves[yo] !== b.actual) err("La contraseña de ahora no es esa");
      db.claves[yo] = b.clave; return { usuario: u.usuario };
    }
    case "sesion_cerrar": return {};
    case "fijar": { const ids = [...new Set(b.ids || [])]; if (ids.length > 3) err("Se pueden fijar 3 como mucho: quita una primero");
      if (ids.some(x => { const c = db.comidas.find(y => y.id === x); return !c || c.usuario_id !== yo || c.archivada; })) err("Solo puedes fijar publicaciones tuyas (y sin archivar)");
      u.fijadas = ids; return { usuario: u }; }
    case "perfil_guardar": {
      let obj = u;
      if (b.de && b.de !== yo) { if (!esAdminApp) err("Solo los administradores"); obj = db.usuarios[b.de]; if (!obj) err("No existe"); if ((obj.admin || obj.id === "dueno") && yo !== "dueno") err("A otro administrador solo lo puede cambiar Manu"); }
      if (/https?:\/\/|www\./i.test(b.bio || "")) err("En la descripción no se pueden poner enlaces: usa «Enlaces»");
      const en = (b.enlaces || []).slice(0, 6).map(e => ({ tipo: e.tipo, valor: String(e.valor).replace(/^@/, "").trim() }));
      for (const e of en) if (e.tipo === "web" && !/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}/i.test(e.valor)) err("La web tiene que empezar por https://");
      Object.assign(obj, Object.fromEntries(Object.entries({ usuario: b.usuario, nombre: b.nombre, bio: b.bio, avatar: b.avatar, enlaces: b.enlaces ? en : undefined }).filter(([, v]) => v !== undefined))); return { usuario: obj }; }
    case "ajustes": return { privado: !!u.privado, ajustes: u.ajustes || {}, enlaces: u.enlaces || [], bloqueados: db.bloqueos.filter(x => x.usuario_id === yo).map(x => db.usuarios[x.bloqueado_id]).filter(Boolean) };
    case "ajustes_guardar": {
      if (b.ajustes) { const a = u.ajustes || {}; u.ajustes = { ...a, ...b.ajustes, avisos: { ...(a.avisos || {}), ...(b.ajustes.avisos || {}) } }; }
      if (b.privado != null) { const antes = !!u.privado; u.privado = !!b.privado;
        if (antes && !u.privado) db.seguidores.filter(x => x.seguido_id === yo && !x.aceptado).forEach(x => { x.aceptado = true; avisar([x.seguidor_id], { tipo: "seguir_aceptado", de_id: yo }); }); }
      return { privado: !!u.privado, ajustes: u.ajustes || {} }; }
    case "seguir": { const o = db.usuarios[b.id]; if (!o || b.id === yo) err("No existe"); const ya = rel(yo, b.id);
      if (b.si) { if (bloq(b.id)) err("No puedes seguir a esta cuenta"); if (ya) return { estado: ya.aceptado ? "si" : "pendiente", avisar: !!ya.avisar };
        const aceptado = !o.privado; db.seguidores.push({ seguidor_id: yo, seguido_id: b.id, aceptado, avisar: !!b.avisar && aceptado, creado: new Date().toISOString() });
        avisar([b.id], { tipo: aceptado ? "seguidor" : "solicitud_seguir", de_id: yo }); return { estado: aceptado ? "si" : "pendiente", avisar: false }; }
      if (ya) { db.seguidores = db.seguidores.filter(x => x !== ya); if (ya.aceptado && !o.privado) avisar([b.id], { tipo: "deja_seguir", de_id: yo }); }
      return { estado: "no", avisar: false }; }
    case "avisos_seguir": case "seguir_avisar": { const o = db.usuarios[b.id]; if (!o || b.id === yo) err("No existe"); const ya = rel(yo, b.id);
      if (b.si && !ya) { if (o.privado) err("Primero síguele: cuando te acepte podrás activar los avisos");
        db.seguidores.push({ seguidor_id: yo, seguido_id: b.id, aceptado: true, avisar: true }); avisar([b.id], { tipo: "seguidor", de_id: yo }); return { activos: true, estado: "si" }; }
      if (!ya) return { activos: false, estado: "no" };
      if (b.si && !ya.aceptado) err("Aún no ha aceptado tu solicitud");
      ya.avisar = !!b.si; return { activos: !!b.si, estado: ya.aceptado ? "si" : "pendiente" }; }
    case "seguir_responder": { const ya = rel(b.id, yo); if (!ya) err("Esa solicitud ya no está");
      if (b.si) { const antes = ya.aceptado; ya.aceptado = true; if (!antes) avisar([b.id], { tipo: "seguir_aceptado", de_id: yo }); return { aceptado: true }; }
      db.seguidores = db.seguidores.filter(x => x !== ya); return { aceptado: false }; }
    case "seguidores": { const o = db.usuarios[b.id]; if (!o) err("No existe");
      if (o.privado && b.id !== yo && !(rel(yo, b.id) || {}).aceptado) err("Esta cuenta es privada");
      const sig = b.lista === "siguiendo", rs = db.seguidores.filter(x => x.aceptado && (sig ? x.seguidor_id : x.seguido_id) === b.id);
      return { gente: rs.map(x => db.usuarios[sig ? x.seguido_id : x.seguidor_id]).filter(Boolean) }; }
    case "bloquear": if (b.id === "dueno" || b.id === yo) err("No se puede bloquear a esta cuenta");
      db.bloqueos = db.bloqueos.filter(x => !(x.usuario_id === yo && x.bloqueado_id === b.id));
      if (b.si) { db.bloqueos.push({ usuario_id: yo, bloqueado_id: b.id }); db.seguidores = db.seguidores.filter(x => !((x.seguidor_id === yo && x.seguido_id === b.id) || (x.seguidor_id === b.id && x.seguido_id === yo))); }
      return { bloqueado: !!b.si };
    case "gente": return { gente: Object.values(db.usuarios).filter(x => x.estado === "aprobado" && x.usuario && (!b.q || (x.nombre + x.usuario).toLowerCase().includes(b.q.toLowerCase()))) };
    case "grupos": { const gs = misGrupos(), ss = pendientes(gs); return { grupos: gs, solicitudes: ss, usuarios: usuarios([...gs.flatMap(g => g.miembros), ...ss.flatMap(s => [s.usuario_id, s.de_id])]), seguidores_grupos: Object.fromEntries(gs.map(g => [g.id, nSeg(g.id)])) }; }
    case "grupo_seguir": { const g = db.grupos.find(x => x.id === b.id); if (!g) err("Ese grupo ya no existe");
      if (b.si === false) { db.gseg = db.gseg.filter(x => !(x.grupo_id === g.id && x.usuario_id === yo)); return { sigo: false, seguidores: nSeg(g.id) }; }
      if (!db.gseg.some(x => x.grupo_id === g.id && x.usuario_id === yo)) { const pub = g.visible === "publico" || miembrosDe(g.id).includes(yo); db.gseg.push({ grupo_id: g.id, usuario_id: yo, aceptado: pub, creado: new Date().toISOString() });
        if (!pub) avisar(permDe(g).aceptar === "todos" ? miembrosDe(g.id) : miembrosDe(g.id).filter(x => esAdminG(g, x)), { tipo: "grupo_seguir_pide", de_id: yo, grupo_id: g.id, texto: g.nombre }); }
      return { sigo: sigoG(g.id), pedido: pedG(g.id), seguidores: nSeg(g.id) }; }
    case "grupo_seguidor_responder": { const g = db.grupos.find(x => x.id === b.id); if (!g) err("Ese grupo ya no existe");
      if (!puede(g, "aceptar")) err("Las solicitudes las responden los administradores del grupo");
      const f = db.gseg.find(x => x.grupo_id === g.id && x.usuario_id === b.usuario_id); if (!f) err("Esa solicitud ya no está");
      if (b.si) { if (f.aceptado === false) avisar([f.usuario_id], { tipo: "grupo_seguir_ok", de_id: yo, grupo_id: g.id, texto: g.nombre }); f.aceptado = true; }
      else db.gseg = db.gseg.filter(x => x !== f);
      return { seguidores: nSeg(g.id) }; }
    case "grupo_crear": { const id = nuevoId(), g = { id, nombre: b.nombre, color: b.color, creado_por: yo, visible: b.visible || "privado", acceso: b.acceso || "solicitud", permisos: b.permisos || {}, icono: b.icono || null };
      db.grupos.push(g); db.miembros.push({ grupo_id: id, usuario_id: yo, rol: "admin" }); invitar(g, b.miembros || []); return { id, invitados: (b.miembros || []).length }; }
    case "grupo_editar": { const g = db.grupos.find(x => x.id === b.id); if (!g) err("Ese grupo ya no existe");
      if ((b.nombre != null || b.color != null || b.icono !== undefined) && !puede(g, "editar")) err("Solo los administradores cambian el nombre y el icono");
      if ((b.visible || b.acceso || b.permisos) && !(esAdminApp || esAdminG(g, yo))) err("Solo los administradores cambian el acceso y los permisos");
      const eraAbierto = g.acceso === "abierto";
      if (b.visible === "publico") db.gseg.filter(x => x.grupo_id === g.id).forEach(x => { x.aceptado = true; });
      Object.assign(g, Object.fromEntries(Object.entries({ nombre: b.nombre, color: b.color, icono: b.icono, visible: b.visible, acceso: b.acceso, permisos: b.permisos }).filter(([, v]) => v !== undefined)));
      if (g.acceso === "abierto" && !eraAbierto) db.solicitudes.filter(s => s.grupo_id === g.id && s.tipo === "solicitud").forEach(s => entrar(g, s.usuario_id, s.id, yo));
      return {}; }
    case "grupo_meter": case "grupo_invitar": { const g = db.grupos.find(x => x.id === b.id); if (!puede(g, "invitar")) err("En este grupo solo invitan los administradores"); invitar(g, [b.usuario_id]); return { invitado: true }; }
    case "grupo_rol": { const g = db.grupos.find(x => x.id === b.id); if (!(esAdminApp || esAdminG(g, yo))) err("Solo los administradores");
      if (b.usuario_id === g.creado_por && !esAdminApp) err("Al creador no se le puede quitar la corona");
      const m = db.miembros.find(x => x.grupo_id === g.id && x.usuario_id === b.usuario_id); if (!m) err("No está en el grupo");
      m.rol = b.admin ? "admin" : "miembro"; if (b.admin) avisar([b.usuario_id], { tipo: "admin_grupo", de_id: yo, grupo_id: g.id, texto: g.nombre }); return {}; }
    case "grupo_sacar": { const g = db.grupos.find(x => x.id === b.id); if (!g) err("Ese grupo ya no existe");
      if (b.usuario_id !== yo) { if (!(esAdminApp || esAdminG(g, yo))) err("Solo los administradores pueden sacar a alguien"); if (b.usuario_id === g.creado_por && !esAdminApp) err("Al creador no se le puede echar"); }
      db.miembros = db.miembros.filter(m => !(m.grupo_id === b.id && m.usuario_id === b.usuario_id));
      if (b.usuario_id === g.creado_por) { const resto = db.miembros.filter(m => m.grupo_id === g.id); const n = resto.find(m => m.rol === "admin") || resto[0];
        if (n) { g.creado_por = n.usuario_id; n.rol = "admin"; } else db.grupos = db.grupos.filter(x => x.id !== g.id); }
      return {}; }
    case "grupo_pedir": { const g = db.grupos.find(x => x.id === b.id); if (!g) err("Ese grupo ya no existe");
      if (miembrosDe(g.id).includes(yo)) return { dentro: true };
      const prev = db.solicitudes.find(s => s.grupo_id === g.id && s.usuario_id === yo);
      if (g.acceso === "abierto" || (prev && prev.tipo === "invitacion")) { entrar(g, yo, prev && prev.id, yo); return { dentro: true }; }
      if (g.acceso === "invitacion") err("A este grupo solo se entra por invitación");
      if (prev) return { pedida: true };
      const sid = nuevoId(); db.solicitudes.push({ id: sid, grupo_id: g.id, usuario_id: yo, tipo: "solicitud", de_id: yo, creado: new Date().toISOString() });
      const gm = conM(g); avisar(gm.permisos.aceptar === "todos" ? gm.miembros : gm.admins, { tipo: "solicitud", de_id: yo, grupo_id: g.id, solicitud_id: sid, texto: g.nombre }); return { pedida: true }; }
    case "solicitud_responder": { const s = db.solicitudes.find(x => x.id === b.sid); if (!s) err("Esa invitación ya no está");
      const g = db.grupos.find(x => x.id === s.grupo_id), ms = miembrosDe(g.id);
      if (b.si) { if (s.tipo === "invitacion" ? s.usuario_id !== yo : !(ms.includes(yo) && puede(g, "aceptar"))) err("No puedes aceptarla"); entrar(g, s.usuario_id, s.id, yo); return { dentro: true }; }
      db.solicitudes = db.solicitudes.filter(x => x.id !== s.id); return {}; }
    case "grupo_aprobar": { const c = db.comidas.find(x => x.id === b.id); if (!c || c.aprobada !== false) err("Ya no está por aprobar");
      const g = db.grupos.find(x => x.id === c.grupo_id); if (!(esAdminApp || esAdminG(g, yo))) err("Solo los administradores del grupo");
      if (b.si) { c.aprobada = true; avisar([c.usuario_id], { tipo: "aprobada", de_id: yo, comida_id: c.id, grupo_id: g.id, texto: c.plato });
        avisar(miembrosDe(g.id).filter(x => x !== c.usuario_id), { tipo: "comida_grupo", de_id: c.usuario_id, comida_id: c.id, grupo_id: g.id, texto: c.plato }); }
      else { c.aprobada = true; c.archivada = true; c.grupo_id = null; c.visibilidad = "todos"; avisar([c.usuario_id], { tipo: "no_aprobada", de_id: yo, comida_id: c.id, grupo_id: g.id, texto: c.plato }); }
      return {}; }
    case "grupo_info": { const g0 = db.grupos.find(x => x.id === b.id); if (!g0) err("Ese grupo ya no existe"); const g = conM(g0), s = db.solicitudes.find(x => x.grupo_id === g.id && x.usuario_id === yo);
      const cerrado = g.visible !== "publico" && !g.miembros.includes(yo) && !sigoG(g.id) && !esAdminApp, ic = g.icono && g.icono.tipo === "gente" ? (g.icono.semillas || []).slice(0, 4) : [];
      if (cerrado) return { grupo: { id: g.id, nombre: g.nombre, color: g.color, icono: g.icono, visible: g.visible, acceso: g.acceso, miembros: [], admins: [], n_miembros: g.miembros.length, seguidores: nSeg(g.id), sigo: false, seguir_pedido: pedG(g.id), media: mediaG(g.id), cerrado: true,
        dentro: false, pedida: !!(s && s.tipo === "solicitud"), invitado: !!(s && s.tipo === "invitacion"), sid: s ? s.id : null }, usuarios: usuarios(ic) };
      return { grupo: { ...g, n_miembros: g.miembros.length, media: mediaG(g.id), cerrado: false, seguir_pedido: pedG(g.id), seguidores: nSeg(g.id), sigo: sigoG(g.id), dentro: g.miembros.includes(yo), pedida: !!(s && s.tipo === "solicitud"), invitado: !!(s && s.tipo === "invitacion"), sid: s ? s.id : null }, usuarios: usuarios(g.miembros) }; }
    case "grupos_buscar": { const mios = misGrupos().map(g => g.id), q = (b.q || "").toLowerCase();
      const gs = db.grupos.filter(g => !mios.includes(g.id) && (!q || g.nombre.toLowerCase().includes(q))).map(g => { const s = db.solicitudes.find(x => x.grupo_id === g.id && x.usuario_id === yo), cerrado = g.visible !== "publico" && !sigoG(g.id);
        return { ...g, seguidores: nSeg(g.id), sigo: sigoG(g.id), seguir_pedido: pedG(g.id), cerrado, n_miembros: miembrosDe(g.id).length, miembros: cerrado ? [] : miembrosDe(g.id), pedida: !!(s && s.tipo === "solicitud"), invitado: !!(s && s.tipo === "invitacion"), sid: s ? s.id : null }; }).filter(g => g.n_miembros);
      return { grupos: gs, usuarios: usuarios(gs.flatMap(g => [...g.miembros, ...(g.icono && g.icono.tipo === "gente" ? g.icono.semillas || [] : [])])) }; }
    case "avisos": { const as = db.avisos.filter(a => a.usuario_id === yo).slice(0, 60), gs = misGrupos(), ss = pendientes(gs);
      const misAdmin = gs.filter(g => esAdminG(g, yo)).map(g => g.id), corta = (c) => ({ ...c, foto: c.fotos[0] });
      const seguir = db.seguidores.filter(x => x.seguido_id === yo && !x.aceptado).map(x => ({ id: x.seguidor_id, creado: x.creado }));
      const porAprobar = db.comidas.filter(c => c.aprobada === false && !c.archivada && misAdmin.includes(c.grupo_id)).map(corta);
      const seguirGrupo = db.gseg.filter(x => x.aceptado === false && gs.some(g => g.id === x.grupo_id && puede(g, "aceptar")));
      return { avisos: as, seguir, seguir_grupo: seguirGrupo, por_aprobar: porAprobar, comidas: Object.fromEntries(db.comidas.filter(c => as.some(a => a.comida_id === c.id)).map(c => [c.id, { plato: c.plato, foto: c.fotos[0], etiqueta_pendiente: c.hecho_por_id === yo && !c.hecho_por_ok, moderacion: c.usuario_id === yo ? c.moderacion || "ok" : undefined }])),
        ideas_info: Object.fromEntries(db.ideas.filter(i => i.usuario_id === yo && as.some(a => a.idea_id === i.id)).map(i => [i.id, { titulo: i.titulo, foto: (i.fotos || [])[0] || null, moderacion: i.moderacion || "ok" }])),
        grupos_info: Object.fromEntries(db.grupos.map(g => [g.id, g])), solicitudes: ss,
        etiquetas: db.comidas.filter(c => c.hecho_por_id === yo && !c.hecho_por_ok && c.usuario_id !== yo).map(corta),
        etiquetas_enviadas: db.comidas.filter(c => c.usuario_id === yo && c.hecho_por_id && !c.hecho_por_ok).map(corta),
        usuarios: usuarios([...as.map(a => a.de_id), ...ss.flatMap(s => [s.usuario_id, s.de_id]), ...db.comidas.flatMap(c => [c.usuario_id, c.hecho_por_id]), ...seguir.map(x => x.id), ...seguirGrupo.map(x => x.usuario_id)]) }; }
    case "hecho_por_responder": { const c = db.comidas.find(x => x.id === b.id); if (!c || c.hecho_por_id !== yo) err("Esa etiqueta ya no está");
      const antesOk = c.hecho_por_ok; if (b.si) c.hecho_por_ok = true; else { c.hecho_por_id = null; c.hecho_por_ok = false; }
      if (c.usuario_id !== yo && (b.si || !antesOk)) avisar([c.usuario_id], { tipo: b.si ? "hecho_por_si" : "hecho_por_no", de_id: yo, comida_id: c.id, texto: c.plato });
      return { aceptado: !!b.si }; }
    case "avisos_leidos": db.avisos.forEach(a => { if (a.usuario_id === yo) a.leido = true; }); return {};
    case "push_clave": return { clave: null };
    case "push_suscribir": case "push_quitar": return {};
    case "push_probar": return { enviados: 0 };
    case "comidas": case "perfil_de": {
      const gs = misGrupos();
      const ver = (c) => puedeVer(c) && (c.usuario_id === yo || publicada(c) || (c.aprobada === false && c.moderacion === "ok" && !c.archivada));
      const cs = db.comidas.filter(ver).sort((a, c) => (a.fecha + a.creado < c.fecha + c.creado ? 1 : -1));
      if (accion === "perfil_de") { const p = db.usuarios[b.id]; if (!p || (bloq(b.id) && !yoBloqueo(b.id))) err("No existe");
        const soyYo = b.id === yo, r = rel(yo, b.id), suya = rel(b.id, yo), yoLo = yoBloqueo(b.id);
        const cerrado = !soyYo && !esAdminApp && (yoLo || (p.privado && !(r && r.aceptado)));
        // (4.72.0) cerrada: solo lo que ha subido a los grupos que compartimos
        const gids = gs.map(g => g.id), deja = (c) => esAdminApp || (!yoLo && (!cerrado || (!!c.grupo_id && gids.includes(c.grupo_id))));
        const mias = vestir(cs.filter(c => c.usuario_id === b.id && (soyYo || publicada(c)) && deja(c)));
        const hechas = vestir(cs.filter(c => c.hecho_por_id === b.id && c.hecho_por_ok && publicada(c) && deja(c)));
        return { comidas: mias, hechas, grupos: gs, usuarios: usuarios([...mias.flatMap(c => [...c.puntuadores, c.hecho_por_id]), ...hechas.map(c => c.usuario_id), ...gs.flatMap(g => g.miembros), yo]), perfil: p, cerrado, bloqueado: yoLo,
          n_subidas: db.comidas.filter(c => c.usuario_id === b.id && publicada(c)).length, seguidores: db.seguidores.filter(x => x.aceptado && x.seguido_id === b.id).length, siguiendo: db.seguidores.filter(x => x.aceptado && x.seguidor_id === b.id).length,
          estado: r ? (r.aceptado ? "si" : "pendiente") : "no", avisos_activos: !!(r && r.avisar), te_sigue: !!(suya && suya.aceptado), grupos_info: gInfo(mias.map(c => c.grupo_id)) }; }
      const v = vestir(cs), ss = pendientes(gs), gi = gInfo(v.map(c => c.grupo_id));
      const para_ti = paraTi(v);
      return { comidas: v, para_ti, grupos: gs, usuarios: usuarios([...v.flatMap(c => [c.usuario_id, ...c.puntuadores, c.hecho_por_id]), ...gs.flatMap(g => g.miembros), yo, ...ss.flatMap(s => [s.usuario_id, s.de_id]), ...Object.values(gi).flatMap(g => g.miembros)]),
        solicitudes: ss, sin_leer: db.avisos.filter(a => a.usuario_id === yo && !a.leido).length, etiquetas_pendientes: db.comidas.filter(c => c.hecho_por_id === yo && !c.hecho_por_ok && c.usuario_id !== yo).length,
        seguir_pendientes: db.seguidores.filter(x => x.seguido_id === yo && !x.aceptado).length + db.gseg.filter(x => x.aceptado === false && misGrupos().some(g => g.id === x.grupo_id && puede(g, "aceptar"))).length, por_aprobar: v.filter(c => c.aprobada === false && c.usuario_id !== yo).length,
        sigo: db.seguidores.filter(x => x.seguidor_id === yo && x.aceptado).map(x => x.seguido_id), pedidos: db.seguidores.filter(x => x.seguidor_id === yo && !x.aceptado).map(x => x.seguido_id), sigo_grupos: db.gseg.filter(x => x.usuario_id === yo && x.aceptado !== false).map(x => x.grupo_id),
        seguidores_grupos: Object.fromEntries(misGrupos().map(g => [g.id, nSeg(g.id)])), grupos_info: gi, privado: !!u.privado };
    }
    case "comida": { const c = db.comidas.find(x => x.id === b.id); if (!c || !puedeVer(c)) err("No existe o no la puedes ver");
      if (c.usuario_id !== yo) { const vv = db.vistas.find(x => x.usuario_id === yo && x.comida_id === c.id); if (vv) vv.veces++; else db.vistas.push({ usuario_id: yo, comida_id: c.id, veces: 1 }); } const [v] = vestir([c]); const cms = db.comentarios.filter(x => x.comida_id === c.id && !bloq(x.usuario_id));
      const cl = db.comLikes;
      return { comida: v, comentarios: cms.map(x => ({ ...x, likes: cl.filter(l => l.cid === x.id).length, megusta: cl.some(l => l.cid === x.id && l.usuario_id === yo) })), usuarios: usuarios([...v.puntuadores, ...cms.map(x => x.usuario_id), v.usuario_id, v.hecho_por_id]), grupos_info: gInfo([c.grupo_id]) }; }
    case "comida_archivar": { const c = db.comidas.find(x => x.id === b.id); if (!c || (c.usuario_id !== yo && !esAdminApp)) err("Solo quien la subió puede archivarla"); c.archivada = !!b.si; return { archivada: !!b.si }; }
    case "comida_guardar": {
      // (Food 0.21.0) la misma publicación mandada dos veces (nuevo_id): se actualiza, no se repite
      if (!b.id && b.nuevo_id && db.comidas.some(x => x.id === b.nuevo_id && x.usuario_id === yo)) b = { ...b, id: b.nuevo_id };
      if (!b.fotos || !b.fotos.length) err("Falta la foto");
      // (4.76.0) plato combinado: 2 o más comidas con nombre; su foto tiene que ser una de las del plato
      const combinado = Array.isArray(b.partes) && b.partes.length > 0;
      const partes = combinado ? b.partes.slice(0, 12).filter(p => p && p.id && String(p.titulo || "").trim()).map(p => ({ id: p.id, titulo: String(p.titulo).trim().slice(0, 80), foto: b.fotos.some(f => f.id === p.foto) ? p.foto : b.fotos[0].id })) : null;
      if (combinado && partes.length < 2) err("Un plato combinado lleva al menos 2 comidas, cada una con su nombre");
      const h = b.hecho_por && (b.tipo === "casa" || b.tipo === "super") ? b.hecho_por : null, vieja = (b.id && db.comidas.find(x => x.id === b.id)) || {}, antes = vieja.hecho_por_id;
      const hpId = h && h.id ? h.id : null;
      const hechoPor = b.hecho_por === undefined ? {} : { hecho_por_id: hpId, hecho_por_nombre: h && !h.id ? h.nombre : null, hecho_por_ok: !!hpId && (hpId === yo || (hpId === antes && !!vieja.hecho_por_ok)) };
      const ajena = !!(b.id && esAdminApp && vieja.usuario_id && vieja.usuario_id !== yo);   // (4.79.0) modo admin: la de otro
      if (b.id && vieja.usuario_id && vieja.usuario_id !== yo && !ajena) err("Solo quien la subió puede cambiarla");
      const g = ajena ? (vieja.grupo_id && db.grupos.find(x => x.id === vieja.grupo_id)) : b.grupo_id && db.grupos.find(x => x.id === b.grupo_id);
      if (!ajena && g && !miembrosDe(g.id).includes(yo)) err("No estás en ese grupo");
      if (!ajena && g && permDe(g).publicar === "admins" && !esAdminG(g, yo)) err("En este grupo solo publican los administradores");
      const conAprob = !ajena && !!g && permDe(g).publicar === "aprobacion" && !esAdminG(g, yo) && (!b.id || vieja.grupo_id !== g.id);
      let id = b.id; const fila = { ...hechoPor, usuario_id: ajena ? vieja.usuario_id : yo, grupo_id: g ? g.id : null, visibilidad: g ? "grupo" : "todos", tipo: b.tipo, plato: b.plato, sitio: b.sitio, fecha: b.fecha, precio: b.precio ? Number(b.precio) : null, etiquetas: (b.etiquetas || []).map(e => String(e).replace(/^#+/, "").replace(/\s+/g, "").toLowerCase().slice(0, 24)).filter(Boolean).slice(0, 10), texto: b.texto || null, fotos: b.fotos.slice(0, combinado ? 13 : 6), ...(Array.isArray(b.partes) ? { partes: partes && partes.length >= 2 ? partes : null } : {}), sin_comentarios: !!b.sin_comentarios,
        ...(b.visibilidad === "yo" ? { archivada: true } : {}), ...(conAprob ? { aprobada: false } : {}) };
      if (b.puntuan !== undefined || !g) { fila.puntuan = g && ["yo", "elegidos"].includes(b.puntuan) ? b.puntuan : null;
        fila.puntuan_ids = fila.puntuan === "elegidos" ? (b.puntuan_ids || []).filter(x => miembrosDe(g.id).includes(x) && x !== fila.usuario_id) : null;
        if (fila.puntuan === "elegidos" && !fila.puntuan_ids.length) fila.puntuan = "yo"; }
      // filtro de fotos de mentira: un plato que se llame «prueba filtro» se para para revisar
      // (Food 0.20.0) en la de pruebas: «prueba filtro» en el nombre = el filtro la para; «prueba error» = el filtro no pudo mirarla
      const modF = b.id ? null : /prueba filtro/i.test(b.plato || "") ? "parada" : /prueba error/i.test(b.plato || "") ? "revisar" : null, parada = !!modF;
      if (id) Object.assign(db.comidas.find(x => x.id === id), fila); else { id = b.nuevo_id || nuevoId(); db.comidas.push({ id, archivada: false, aprobada: true, moderacion: modF || "ok", moderacion_motivo: modF === "parada" ? "sexual (60%): posible contenido no permitido" : modF ? "el filtro no pudo comprobarla" : null, ...fila, idea_id: b.idea_id || null, creado: new Date().toISOString(), nota_media: null, n_notas: 0 });
        const idea = b.idea_id && db.ideas.find(i => i.id === b.idea_id); if (idea) Object.assign(idea, { comida_id: id, cocinada_por: yo }); }
      if (fila.partes === undefined) fila.partes = vieja.partes || null;   // una app antigua no manda partes: se quedan
      if (b.mi_nota && !ajena) { const cr = fila.partes ? { partes: b.mi_nota.partes || {} } : b.mi_nota.criterios, nota = notaFila(cr, b.tipo, fila.partes);
        db.notas = db.notas.filter(n => !(n.comida_id === id && n.usuario_id === yo)); if (nota != null) db.notas.push({ comida_id: id, usuario_id: yo, criterios: cr, nota, repetir: b.mi_nota.repetir || null, creado: new Date().toISOString() }); }
      else if (b.id) db.notas = db.notas.filter(n => { if (n.comida_id !== id) return true; const v = notaFila(n.criterios, b.tipo, fila.partes); if (v == null) return false; n.nota = v; return true; });
      if (b.id && g && b.puntuan !== undefined) { const vale = punt({ ...fila, id }); db.notas = db.notas.filter(n => n.comida_id !== id || vale.includes(n.usuario_id)); }
      recalcular(id);
      const c = db.comidas.find(x => x.id === id);
      if (hechoPor.hecho_por_id && !hechoPor.hecho_por_ok && hechoPor.hecho_por_id !== antes) avisar([hechoPor.hecho_por_id], { tipo: "hecho_por", de_id: yo, comida_id: id, texto: fila.plato });
      if (modF === "parada") avisar([yo], { tipo: "moderacion_parada", de_id: null, comida_id: id, texto: fila.plato });
      else if (modF) avisar(Object.values(db.usuarios).filter(x => x.id === "dueno" || x.admin).map(x => x.id), { tipo: "moderacion", de_id: yo, comida_id: id, texto: fila.plato });
      else if (conAprob) avisar(conM(g).admins, { tipo: "por_aprobar", de_id: yo, comida_id: id, grupo_id: g.id, texto: fila.plato });
      else if (!b.id && publicada(c)) { const del = g ? miembrosDe(g.id) : [];
        if (g) avisar(punt(c), { tipo: "comida_grupo", de_id: yo, comida_id: id, grupo_id: g.id, texto: fila.plato });
        avisar(db.seguidores.filter(s => s.seguido_id === yo && s.aceptado && s.avisar).map(s => s.seguidor_id).filter(x => !del.includes(x)), { tipo: "comida_seguido", de_id: yo, comida_id: id, texto: fila.plato }); }
      return { id, parada: modF === "parada", en_revision: modF === "revisar", aprobada: !conAprob };
    }
    case "comida_borrar": { const c = db.comidas.find(x => x.id === b.id); if (c && c.usuario_id !== yo && !esAdminApp) err("Solo quien la subió puede borrarla"); }
      db.comidas = db.comidas.filter(c => c.id !== b.id); db.ideas.forEach(i => { if (i.comida_id === b.id) i.comida_id = null; }); return { fotos: [] };
    case "ideas": { const gs = misGrupos(), gids = gs.map(g => g.id);
      const is = db.ideas.filter(i => i.usuario_id === yo || (i.grupo_id && gids.includes(i.grupo_id) && (i.moderacion || "ok") === "ok")).sort((a, c) => a.creado < c.creado ? 1 : -1)
        .map(i => { const c = i.comida_id && db.comidas.find(x => x.id === i.comida_id); const ciegas = c && punt(c).includes(yo) && !db.notas.some(n => n.comida_id === c.id && n.usuario_id === yo);
          return { ...i, comida: c ? { nota_media: ciegas ? null : c.nota_media, a_ciegas: !!ciegas, foto: c.fotos[0] } : null }; });
      return { ideas: is, grupos: gs, usuarios: usuarios([...is.map(i => i.usuario_id), ...gs.flatMap(g => g.miembros), yo]) }; }
    case "idea_guardar": { if (!b.titulo) err("Ponle un nombre a la idea");
      if (!b.id && b.nuevo_id && db.ideas.some(x => x.id === b.nuevo_id && x.usuario_id === yo)) b = { ...b, id: b.nuevo_id };
      const g = b.grupo_id && db.grupos.find(x => x.id === b.grupo_id); if (g && !puede(g, "ideas")) err("En este grupo solo apuntan ideas los administradores");
      const fila = { tipo: b.tipo || "casa", titulo: b.titulo, texto: b.texto || null, fotos: b.fotos || [], sitio: b.sitio || null, grupo_id: b.grupo_id || null, etiquetas: b.etiquetas || [] };
      const modI = b.id ? null : /prueba filtro/i.test(b.titulo) ? "parada" : /prueba error/i.test(b.titulo) ? "revisar" : null;
      let id = b.id; if (id) Object.assign(db.ideas.find(x => x.id === id), fila); else { id = b.nuevo_id || nuevoId(); db.ideas.push({ id, usuario_id: yo, ...fila, comida_id: null, creado: new Date().toISOString(), moderacion: modI || "ok", moderacion_motivo: modI ? "sexual (60%): posible contenido no permitido" : null }); }
      if (modI === "parada") avisar([yo], { tipo: "moderacion_parada", de_id: null, idea_id: id, texto: b.titulo });
      return { id, quitadas: [], parada: modI === "parada", en_revision: modI === "revisar" }; }
    case "apelar": { const x = (b.idea ? db.ideas : db.comidas).find(y => y.id === b.id && y.usuario_id === yo); if (!x) err("No existe");
      if (x.moderacion === "apelada") return { moderacion: "apelada" }; if (x.moderacion !== "parada") err("Esto no está parado por el filtro");
      x.moderacion = "apelada"; avisar(Object.values(db.usuarios).filter(u => u.id === "dueno" || u.admin).map(u => u.id), { tipo: "apelacion", de_id: yo, comida_id: b.idea ? null : x.id, idea_id: b.idea ? x.id : null, texto: x.plato || x.titulo });
      return { moderacion: "apelada" }; }
    case "idea_borrar": db.ideas = db.ideas.filter(i => i.id !== b.id); return { fotos: [] };
    case "nota_guardar": { const c = db.comidas.find(x => x.id === b.id), pt = partesDe(c), antes = db.notas.find(n => n.comida_id === b.id && n.usuario_id === yo);
      const cr = pt ? { partes: b.partes || {} } : Object.fromEntries(criteriosDe(c.tipo).map(k => [k.id, b.criterios[k.id]]));
      const nota = notaFila(cr, c.tipo, pt); if (nota == null) err(pt ? "Pon la nota de al menos una de las comidas" : "Faltan las notas");
      db.notas = db.notas.filter(n => !(n.comida_id === b.id && n.usuario_id === yo));
      db.notas.push({ comida_id: b.id, usuario_id: yo, criterios: cr, nota, repetir: b.repetir || null, comentario: b.comentario || null, creado: (antes && antes.creado) || new Date().toISOString() }); recalcular(b.id); return {}; }
    case "like": { const c = db.comidas.find(x => x.id === b.id); if (!c || !puedeVer(c)) err("No existe");
      db.likes = db.likes.filter(l => !(l.comida_id === b.id && l.usuario_id === yo)); if (b.si) db.likes.push({ comida_id: b.id, usuario_id: yo });
      if (b.si && !db.avisos.some(a => a.tipo === "like" && a.de_id === yo && a.comida_id === b.id)) avisar([c.usuario_id], { tipo: "like", de_id: yo, comida_id: c.id, texto: c.plato });
      return {}; }
    case "comentar": { const c = db.comidas.find(x => x.id === b.id); const [v] = vestir([c]); if (!v.puedo_comentar) err("Los comentarios están cerrados");
      const p = b.respuesta_a && db.comentarios.find(x => x.id === b.respuesta_a);
      db.comentarios.push({ id: nuevoId(), comida_id: b.id, usuario_id: yo, texto: b.texto, creado: new Date().toISOString(), respuesta_a: p ? (p.respuesta_a || p.id) : null });
      if (p && p.usuario_id !== yo) avisar([p.usuario_id], { tipo: "respuesta", de_id: yo, comida_id: b.id, texto: b.texto });
      if (!p || c.usuario_id !== p.usuario_id) avisar([c.usuario_id], { tipo: "comentario", de_id: yo, comida_id: b.id, texto: b.texto });
      return {}; }
    case "like_comentario": db.comLikes = db.comLikes.filter(l => !(l.cid === b.cid && l.usuario_id === yo)); if (b.si) db.comLikes.push({ cid: b.cid, usuario_id: yo }); return {};
    case "reporte_crear": { db.reportes.unshift({ id: nuevoId(), usuario_id: yo, tipo: b.tipo, texto: b.texto, comida_id: b.comida_id || null, reportado_id: b.reportado_id || null, estado: "abierto", respuesta: null, creado: new Date().toISOString() });
      // (4.72.0) tres denunciantes distintos ocultan la publicación hasta que la revise un administrador
      if (b.tipo === "contenido" && b.comida_id) { const c = db.comidas.find(x => x.id === b.comida_id), n = new Set(db.reportes.filter(r => r.tipo === "contenido" && r.estado === "abierto" && r.comida_id === b.comida_id).map(r => r.usuario_id)).size;
        if (c && (c.moderacion || "ok") === "ok" && n >= 3) { c.moderacion = "revisar"; c.moderacion_motivo = "denunciada por " + n + " personas"; } }
      return {}; }
    // (0.23.0) Maggi de mentira: a los 4 s pregunta y, al contestarle, lo apunta
    case "mis_reportes": { for (const r of db.reportes) if (r.tipo !== "contenido" && !["pregunta", "apuntado", "hecho"].includes(r.maggi) && Date.now() - Date.parse(r.cambiado || r.creado) > 4000) {
      const p = r.maggi !== "respondido", t = p ? "¿Te pasa con todas las fotos o solo con las de la galería? Dime también qué móvil tienes." : "Entendido: con las de la galería, en un iPhone. Se lo paso a Manu. Mientras, si haces la foto desde la app, sí sale derecha.";
      r.maggi = p ? "pregunta" : "apuntado"; r.estado = "visto"; r.respuesta = t; r.maggi_nota = p ? null : "Las fotos de la galería salen giradas en iPhone."; r.mensajes = [...(r.mensajes || []), { de: "maggi", texto: t, fecha: new Date().toISOString() }]; }
      return { reportes: db.reportes.filter(r => r.usuario_id === yo) }; }
    case "reporte_responder": { const r = db.reportes.find(x => x.id === b.id && x.usuario_id === yo); if (!r) throw new Error("Ese reporte ya no existe"); r.mensajes = [...(r.mensajes || []), { de: "yo", texto: b.texto, fecha: new Date().toISOString() }]; r.maggi = "respondido"; r.estado = "abierto"; r.cambiado = new Date().toISOString(); return { reporte: r }; }
    case "admin_reportes": return { reportes: db.reportes, usuarios: usuarios(db.reportes.map(r => r.usuario_id)) };
    case "admin_reporte": { const r = db.reportes.find(x => x.id === b.id); if (r) { if (b.estado) r.estado = b.estado; if (b.respuesta != null) r.respuesta = b.respuesta || null; } return {}; }
    case "borrar_comentario": { const cm = db.comentarios.find(x => x.id === b.cid), c = cm && db.comidas.find(x => x.id === cm.comida_id);
      if (cm && cm.usuario_id !== yo && !(c && c.usuario_id === yo) && !esAdminApp) err("No puedes borrar este comentario");
      db.comentarios = db.comentarios.filter(x => x.id !== b.cid && x.respuesta_a !== b.cid); return {}; }
    case "admin_revision": { const rev = (x) => ["revisar", "apelada"].includes(x.moderacion); const cs = db.comidas.filter(rev), is = db.ideas.filter(rev);
      return { comidas: cs, ideas: is, usuarios: usuarios([...cs, ...is].map(c => c.usuario_id)) }; }
    case "admin_revisar": { if (b.idea) { const i = db.ideas.find(x => x.id === b.id); if (!i) err("Ya no está");
        if (b.si) { i.moderacion = "ok"; avisar([i.usuario_id], { tipo: "moderacion_ok", de_id: null, idea_id: i.id, texto: i.titulo }); return {}; }
        db.ideas = db.ideas.filter(x => x.id !== i.id); avisar([i.usuario_id], { tipo: "moderacion_borrada", de_id: null, texto: i.titulo }); return { fotos: [] }; }
      const c = db.comidas.find(x => x.id === b.id); if (!c) err("Ya no está");
      if (b.si) { if (c.moderacion === "apelada") avisar([c.usuario_id], { tipo: "moderacion_ok", de_id: null, comida_id: c.id, texto: c.plato }); c.moderacion = "ok"; c.moderacion_motivo = "aprobada a mano"; return {}; }
      db.comidas = db.comidas.filter(x => x.id !== c.id); avisar([c.usuario_id], { tipo: "moderacion_borrada", de_id: null, texto: c.plato }); return { fotos: [] }; }
    case "admin_resumen": { const us = Object.values(db.usuarios); return { resumen: { personas: us.length, aprobadas: us.filter(x => x.estado === "aprobado").length, pendientes: us.filter(x => x.estado === "pendiente").length, comidas: db.comidas.length, semana: db.comidas.length, notas: db.notas.length, grupos: db.grupos.length, reportes: db.reportes.filter(r => r.estado === "abierto").length, revision: [...db.comidas, ...db.ideas].filter(c => ["revisar", "apelada"].includes(c.moderacion)).length } }; }
    case "admin_lista": return { usuarios: Object.values(db.usuarios).map(x => ({ ...x, comidas: db.comidas.filter(c => c.usuario_id === x.id).length })) };
    case "admin_estado": db.usuarios[b.id].estado = b.estado; return {};
    case "admin_verificar": db.usuarios[b.id].verificado = !!b.si; return {};
    case "admin_hacer": if (!(yo === "dueno" && esAdminApp)) err("Solo Manu"); db.usuarios[b.id].admin = !!b.si; return {};
    case "grupo_borrar": { if (!esAdminApp) err("Solo los administradores de RandomFood"); const g = db.grupos.find(x => x.id === b.id); if (!g) err("Ese grupo ya no existe");
      db.comidas.forEach(c => { if (c.grupo_id === g.id) Object.assign(c, { archivada: true, grupo_id: null, visibilidad: "todos" }); });
      db.grupos = db.grupos.filter(x => x.id !== g.id); db.miembros = db.miembros.filter(m => m.grupo_id !== g.id); db.solicitudes = db.solicitudes.filter(s => s.grupo_id !== g.id); return {}; }
    case "admin_borrar_cuenta": { if (!esAdminApp) err("Solo los administradores"); const o = db.usuarios[b.id]; if (!o) err("No existe"); if (o.id === yo) err("Tu cuenta se borra desde Ajustes");
      if (o.id === "dueno") err("La cuenta de Manu no se puede borrar"); if (b.confirmar !== "BORRAR") err("Falta confirmar");
      delete db.usuarios[o.id]; db.comidas = db.comidas.filter(c => c.usuario_id !== o.id); db.miembros = db.miembros.filter(m => m.usuario_id !== o.id); return { fotos: [] }; }
    // (4.79.0) guardados (la carpeta general) y carpetas; lo de una carpeta también está en la general
    case "guardar": { const c = db.comidas.find(x => x.id === b.id); if (!c || !puedeVer(c)) err("No existe o no la puedes ver");
      if (b.si) { if (!db.guardados.some(x => x.usuario_id === yo && x.comida_id === b.id)) db.guardados.unshift({ usuario_id: yo, comida_id: b.id, creado: new Date().toISOString() });
        if (b.carpeta_id && db.carpetas.some(x => x.id === b.carpeta_id && x.usuario_id === yo) && !db.carpetaItems.some(x => x.carpeta_id === b.carpeta_id && x.comida_id === b.id)) db.carpetaItems.unshift({ carpeta_id: b.carpeta_id, comida_id: b.id }); }
      else { db.guardados = db.guardados.filter(x => !(x.usuario_id === yo && x.comida_id === b.id)); const mis = db.carpetas.filter(x => x.usuario_id === yo).map(x => x.id); db.carpetaItems = db.carpetaItems.filter(x => !(x.comida_id === b.id && mis.includes(x.carpeta_id))); }
      return { guardada: !!b.si }; }
    case "carpeta_poner": { const cp = db.carpetas.find(x => x.id === b.carpeta_id && x.usuario_id === yo); if (!cp) err("Esa carpeta no existe");
      db.carpetaItems = db.carpetaItems.filter(x => !(x.carpeta_id === cp.id && x.comida_id === b.id));
      if (b.si) { db.carpetaItems.unshift({ carpeta_id: cp.id, comida_id: b.id }); if (!db.guardados.some(x => x.usuario_id === yo && x.comida_id === b.id)) db.guardados.unshift({ usuario_id: yo, comida_id: b.id }); }
      return {}; }
    case "carpetas": { const gds = db.guardados.filter(x => x.usuario_id === yo), cps = db.carpetas.filter(x => x.usuario_id === yo);
      const foto = (cid) => { const c = db.comidas.find(x => x.id === cid); return c && c.fotos[0]; };
      return { general: { n: gds.length, fotos: gds.slice(0, 4).map(x => foto(x.comida_id)).filter(Boolean), dentro: b.id ? gds.some(x => x.comida_id === b.id) : undefined },
        carpetas: cps.map(cp => { const its = db.carpetaItems.filter(i => i.carpeta_id === cp.id); return { id: cp.id, nombre: cp.nombre, n: its.length, fotos: its.slice(0, 4).map(i => foto(i.comida_id)).filter(Boolean), dentro: b.id ? its.some(i => i.comida_id === b.id) : undefined }; }) }; }
    case "carpeta_guardar": { if (!String(b.nombre || "").trim()) err("Ponle un nombre a la carpeta");
      if (b.id) { const cp = db.carpetas.find(x => x.id === b.id && x.usuario_id === yo); if (cp) cp.nombre = b.nombre.trim().slice(0, 40); return { id: b.id }; }
      const id = nuevoId(); db.carpetas.push({ id, usuario_id: yo, nombre: b.nombre.trim().slice(0, 40) }); return { id }; }
    case "carpeta_borrar": db.carpetas = db.carpetas.filter(x => !(x.id === b.id && x.usuario_id === yo)); db.carpetaItems = db.carpetaItems.filter(x => x.carpeta_id !== b.id); return {};
    case "guardados": case "mis_megusta": {
      const ids = accion === "mis_megusta" ? db.likes.filter(l => l.usuario_id === yo).map(l => l.comida_id).reverse()
        : b.carpeta_id ? db.carpetaItems.filter(x => x.carpeta_id === b.carpeta_id).map(x => x.comida_id) : db.guardados.filter(x => x.usuario_id === yo).map(x => x.comida_id);
      const cs = vestir(ids.map(id => db.comidas.find(c => c.id === id)).filter(c => c && puedeVer(c) && (c.usuario_id === yo || publicada(c))));
      return { comidas: cs, usuarios: usuarios(cs.flatMap(c => [c.usuario_id, ...c.puntuadores, c.hecho_por_id])), grupos_info: gInfo(cs.map(c => c.grupo_id)) }; }
    case "etiqueta": {
      const t = String(b.t || "").replace(/^#+/, "").trim().toLowerCase().slice(0, 24);
      if (!t) err("Falta la etiqueta");
      const cs = vestir(db.comidas.filter(c => (c.etiquetas || []).includes(t) && puedeVer(c) && publicada(c)).sort((x, y) => String(y.creado).localeCompare(String(x.creado))));
      return { etiqueta: t, comidas: cs, usuarios: usuarios(cs.flatMap(c => [c.usuario_id, ...c.puntuadores, c.hecho_por_id])), grupos_info: gInfo(cs.map(c => c.grupo_id)) }; }
    case "borrar_cuenta": delete db.usuarios[yo]; return { fotos: [] };
    case "llave_crear": return { llave: null };
    default: err("Acción desconocida: " + accion);
  }
}
