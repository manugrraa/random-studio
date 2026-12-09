/* RandomFood: SOLO para probar en vite (?foodfalsa=1). Un servidor de mentira en este navegador, con la misma lógica que
 * rderandom-backend/api/food.js (quién ve qué, nota a ciegas, medias, grupos). &como=claudia para ser la otra persona.
 * Nada de esto entra en la versión publicada (solo se carga con import.meta.env.DEV). */
import { notaDe, criteriosDe } from "./criterios";

const K = "rfo_falsa_db";
const nuevoId = () => Math.random().toString(36).slice(2, 14);
function base() {
  return {
    usuarios: {
      dueno: { id: "dueno", usuario: "manu", nombre: "Manu", estado: "aprobado", verificado: true, admin: true, avatar: null, bio: "" },
      gclaudia: { id: "gclaudia", usuario: "claudia", nombre: "Claudia", estado: "aprobado", verificado: false, admin: false, avatar: null, bio: "" },
      gpepe: { id: "gpepe", usuario: null, nombre: null, email: "pepe@ejemplo.com", estado: "pendiente", verificado: false, admin: false, avatar: null },
      gluis: { id: "gluis", usuario: "luis", nombre: "Luis", estado: "aprobado", verificado: false, admin: false, avatar: null, bio: "" },
    },
    // (9-12) dos grupos de otro para «Descubrir grupos»: uno público y uno privado que admite solicitudes
    grupos: [{ id: "gtapeo", nombre: "Tapeo por Jaén", color: "#FB923C", creado_por: "gluis", publico: true, solicitudes: true },
      { id: "gcurro", nombre: "Los del curro", color: "#60A5FA", creado_por: "gluis", publico: false, solicitudes: true }],
    miembros: [{ grupo_id: "gtapeo", usuario_id: "gluis" }, { grupo_id: "gcurro", usuario_id: "gluis" }],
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
    urlFoto: (id) => leer().fotos[id] || "",
    subirFoto: async (f) => {
      const db = leer();
      db.fotos[f.id] = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(f.peque); });
      guardar(db); return { id: f.id, w: f.w, h: f.h };
    },
    api: async (accion, b) => { await espera(); const db = leer(); const r = resolver(db, como, accion, b || {}); guardar(db); return { success: true, ...r }; },
  };
  localStorage.setItem("rfo_falsa_dentro", "1");
}

function resolver(db, yo, accion, b) {
  if (!db.usuarios[yo]) db.usuarios[yo] = { id: yo, estado: "pendiente", usuario: null, nombre: null, avatar: null };
  const u = db.usuarios[yo];
  if (!db.ideas) db.ideas = [];
  for (const k of ["solicitudes", "avisos", "seguir"]) if (!db[k]) db[k] = [];
  const err = (m) => { throw Object.assign(new Error(m), { codigo: 400 }); };
  const misGrupos = () => db.grupos.filter(g => db.miembros.some(m => m.grupo_id === g.id && m.usuario_id === yo)).map(g => ({ ...g, miembros: db.miembros.filter(m => m.grupo_id === g.id).map(m => m.usuario_id) }));
  const puedeVer = (c, gids) => c.usuario_id === yo || c.hecho_por_id === yo || c.visibilidad === "todos" || (c.visibilidad === "grupo" && gids.includes(c.grupo_id));
  const punt = (c, gs) => { const g = gs.find(x => x.id === c.grupo_id); return [...new Set([c.usuario_id, ...(g && c.visibilidad !== "yo" ? g.miembros : [])])]; };
  const recalcular = (cid) => { const ns = db.notas.filter(n => n.comida_id === cid), c = db.comidas.find(x => x.id === cid); if (!c) return; c.n_notas = ns.length; c.nota_media = ns.length ? Math.round(ns.reduce((s, n) => s + n.nota, 0) / ns.length * 10) / 10 : null; };
  const vestir = (cs, gs) => cs.map(c => { const notas = db.notas.filter(n => n.comida_id === c.id), mia = notas.find(n => n.usuario_id === yo) || null, q = punt(c, gs), toca = q.includes(yo), ciegas = toca && !mia, l = db.likes.filter(x => x.comida_id === c.id);
    return { ...c, ...(c.hecho_por_ok || c.usuario_id === yo || c.hecho_por_id === yo ? {} : { hecho_por_id: null }), mia, me_toca: toca, a_ciegas: ciegas, puntuadores: q, han_puntuado: notas.map(n => n.usuario_id), nota_media: ciegas ? null : c.nota_media, notas: ciegas ? [] : notas,
      likes: l.length, megusta: l.some(x => x.usuario_id === yo), comentarios: db.comentarios.filter(x => x.comida_id === c.id).length }; });
  // (9-12) avisos, invitaciones y solicitudes (lo mismo que el servidor)
  const avisar = (para, a) => [...new Set(para)].filter(x => x && x !== a.de_id).forEach(p => db.avisos.unshift({ id: nuevoId(), usuario_id: p, leido: false, creado: new Date().toISOString(), comida_id: null, grupo_id: null, solicitud_id: null, texto: null, ...a }));
  const miembrosDe = (gid) => db.miembros.filter(m => m.grupo_id === gid).map(m => m.usuario_id);
  const entrar = (g, uid, sid, quien) => {
    const antes = miembrosDe(g.id);
    db.solicitudes = db.solicitudes.filter(s => !(s.grupo_id === g.id && s.usuario_id === uid));
    if (antes.includes(uid)) return;
    db.miembros.push({ grupo_id: g.id, usuario_id: uid, unido: new Date().toISOString() });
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
  switch (accion) {
    case "yo": return { usuario: u, admin: yo === "dueno" || !!u.admin, dueno: yo === "dueno" };
    case "perfil_guardar": Object.assign(u, Object.fromEntries(Object.entries({ usuario: b.usuario, nombre: b.nombre, bio: b.bio, avatar: b.avatar }).filter(([, v]) => v !== undefined))); return { usuario: u };
    case "gente": return { gente: Object.values(db.usuarios).filter(x => x.estado === "aprobado" && x.usuario && (!b.q || (x.nombre + x.usuario).toLowerCase().includes(b.q.toLowerCase()))) };
    case "grupos": { const gs = misGrupos(), ss = pendientes(gs); return { grupos: gs, solicitudes: ss, usuarios: usuarios([...gs.flatMap(g => g.miembros), ...ss.flatMap(s => [s.usuario_id, s.de_id])]) }; }
    case "grupo_crear": { const id = nuevoId(), g = { id, nombre: b.nombre, color: b.color, creado_por: yo, publico: !!b.publico, solicitudes: b.solicitudes !== false };
      db.grupos.push(g); db.miembros.push({ grupo_id: id, usuario_id: yo }); invitar(g, b.miembros || []); return { id, invitados: (b.miembros || []).length }; }
    case "grupo_editar": { const g = db.grupos.find(x => x.id === b.id), eraPublico = g.publico;
      Object.assign(g, { nombre: b.nombre ?? g.nombre, color: b.color ?? g.color, publico: b.publico ?? g.publico, solicitudes: b.solicitudes ?? g.solicitudes });
      if (g.publico && !eraPublico) db.solicitudes.filter(s => s.grupo_id === g.id && s.tipo === "solicitud").forEach(s => entrar(g, s.usuario_id, s.id, yo));
      return {}; }
    case "grupo_meter": case "grupo_invitar": invitar(db.grupos.find(x => x.id === b.id), [b.usuario_id]); return { invitado: true };
    case "grupo_pedir": { const g = db.grupos.find(x => x.id === b.id); if (!g) err("Ese grupo ya no existe");
      if (miembrosDe(g.id).includes(yo)) return { dentro: true };
      const prev = db.solicitudes.find(s => s.grupo_id === g.id && s.usuario_id === yo);
      if (g.publico || (prev && prev.tipo === "invitacion")) { entrar(g, yo, prev && prev.id, yo); return { dentro: true }; }
      if (!g.solicitudes) err("Este grupo no admite solicitudes");
      if (prev) return { pedida: true };
      const sid = nuevoId(); db.solicitudes.push({ id: sid, grupo_id: g.id, usuario_id: yo, tipo: "solicitud", de_id: yo, creado: new Date().toISOString() });
      avisar(miembrosDe(g.id), { tipo: "solicitud", de_id: yo, grupo_id: g.id, solicitud_id: sid, texto: g.nombre }); return { pedida: true }; }
    case "solicitud_responder": { const s = db.solicitudes.find(x => x.id === b.sid); if (!s) err("Esa invitación ya no está");
      const g = db.grupos.find(x => x.id === s.grupo_id), ms = miembrosDe(g.id);
      if (b.si) { if (s.tipo === "invitacion" ? s.usuario_id !== yo : !ms.includes(yo)) err("No puedes aceptarla"); entrar(g, s.usuario_id, s.id, yo); return { dentro: true }; }
      db.solicitudes = db.solicitudes.filter(x => x.id !== s.id); return {}; }
    case "grupos_buscar": { const mios = misGrupos().map(g => g.id), q = (b.q || "").toLowerCase();
      const gs = db.grupos.filter(g => !mios.includes(g.id) && (g.publico || g.solicitudes) && (!q || g.nombre.toLowerCase().includes(q))).map(g => { const s = db.solicitudes.find(x => x.grupo_id === g.id && x.usuario_id === yo);
        return { ...g, miembros: miembrosDe(g.id), pedida: !!(s && s.tipo === "solicitud"), invitado: !!(s && s.tipo === "invitacion"), sid: s ? s.id : null }; }).filter(g => g.miembros.length);
      return { grupos: gs, usuarios: usuarios(gs.flatMap(g => g.miembros)) }; }
    case "avisos": { const as = db.avisos.filter(a => a.usuario_id === yo).slice(0, 60), ss = pendientes(misGrupos());
      return { avisos: as, comidas: Object.fromEntries(db.comidas.filter(c => as.some(a => a.comida_id === c.id)).map(c => [c.id, { plato: c.plato, foto: c.fotos[0], etiqueta_pendiente: c.hecho_por_id === yo && !c.hecho_por_ok }])),
        grupos_info: Object.fromEntries(db.grupos.map(g => [g.id, g])), solicitudes: ss,
        etiquetas: db.comidas.filter(c => c.hecho_por_id === yo && !c.hecho_por_ok && c.usuario_id !== yo).map(c => ({ ...c, foto: c.fotos[0] })),
        etiquetas_enviadas: db.comidas.filter(c => c.usuario_id === yo && c.hecho_por_id && !c.hecho_por_ok).map(c => ({ ...c, foto: c.fotos[0] })),
        usuarios: usuarios([...as.map(a => a.de_id), ...ss.flatMap(s => [s.usuario_id, s.de_id]), ...db.comidas.flatMap(c => [c.usuario_id, c.hecho_por_id])]) }; }
    case "hecho_por_responder": { const c = db.comidas.find(x => x.id === b.id); if (!c || c.hecho_por_id !== yo) err("Esa etiqueta ya no está");
      const antesOk = c.hecho_por_ok; if (b.si) c.hecho_por_ok = true; else { c.hecho_por_id = null; c.hecho_por_ok = false; }
      if (c.usuario_id !== yo && (b.si || !antesOk)) avisar([c.usuario_id], { tipo: b.si ? "hecho_por_si" : "hecho_por_no", de_id: yo, comida_id: c.id, texto: c.plato });
      return { aceptado: !!b.si }; }
    case "avisos_leidos": db.avisos.forEach(a => { if (a.usuario_id === yo) a.leido = true; }); return {};
    case "avisos_seguir": db.seguir = db.seguir.filter(s => !(s.usuario_id === yo && s.de_id === b.id)); if (b.si) db.seguir.push({ usuario_id: yo, de_id: b.id }); return { activos: !!b.si };
    case "push_clave": return { clave: null };
    case "push_suscribir": case "push_quitar": return {};
    case "push_probar": return { enviados: 0 };
    case "grupo_sacar": db.miembros = db.miembros.filter(m => !(m.grupo_id === b.id && m.usuario_id === b.usuario_id)); return {};
    case "comidas": case "perfil_de": {
      const gs = misGrupos(), gids = gs.map(g => g.id);
      let cs = db.comidas.filter(c => puedeVer(c, gids));
      const hechas = accion === "perfil_de" ? vestir(cs.filter(c => c.hecho_por_id === b.id && c.hecho_por_ok), gs) : null;
      if (accion === "perfil_de") cs = cs.filter(c => c.usuario_id === b.id);
      cs.sort((a, c) => (a.fecha + a.creado < c.fecha + c.creado ? 1 : -1));
      const v = vestir(cs, gs);
      const ss = pendientes(gs);
      return { comidas: v, grupos: gs, usuarios: usuarios([...v.flatMap(c => [...c.puntuadores, c.hecho_por_id]), ...(hechas || []).map(c => c.usuario_id), ...gs.flatMap(g => g.miembros), yo, ...ss.flatMap(s => [s.usuario_id, s.de_id])]),
        ...(accion === "perfil_de" ? { hechas, perfil: db.usuarios[b.id], avisos_activos: db.seguir.some(s => s.usuario_id === yo && s.de_id === b.id) } : { solicitudes: ss, sin_leer: db.avisos.filter(a => a.usuario_id === yo && !a.leido).length, etiquetas_pendientes: db.comidas.filter(c => c.hecho_por_id === yo && !c.hecho_por_ok && c.usuario_id !== yo).length }) };
    }
    case "comida": { const gs = misGrupos(), c = db.comidas.find(x => x.id === b.id); if (!c) err("No existe"); const [v] = vestir([c], gs); const cms = db.comentarios.filter(x => x.comida_id === c.id);
      const cl = db.comLikes || [];
      return { comida: v, comentarios: cms.map(x => ({ ...x, likes: cl.filter(l => l.cid === x.id).length, megusta: cl.some(l => l.cid === x.id && l.usuario_id === yo) })), usuarios: usuarios([...v.puntuadores, ...cms.map(x => x.usuario_id), v.usuario_id, v.hecho_por_id]) }; }
    case "comida_guardar": {
      if (!b.fotos || !b.fotos.length) err("Falta la foto");
      const h = b.hecho_por && b.tipo === "casa" ? b.hecho_por : null, vieja = (b.id && db.comidas.find(x => x.id === b.id)) || {}, antes = vieja.hecho_por_id;
      const hpId = h && h.id ? h.id : null;
      const hechoPor = b.hecho_por === undefined ? {} : { hecho_por_id: hpId, hecho_por_nombre: h && !h.id ? h.nombre : null, hecho_por_ok: !!hpId && (hpId === yo || (hpId === antes && !!vieja.hecho_por_ok)) };
      let id = b.id; const fila = { ...hechoPor, usuario_id: yo, grupo_id: b.visibilidad === "yo" ? null : b.grupo_id, visibilidad: b.visibilidad, tipo: b.tipo, plato: b.plato, sitio: b.sitio, fecha: b.fecha, precio: b.precio ? Number(b.precio) : null, etiquetas: b.etiquetas || [], texto: b.texto || null, fotos: b.fotos };
      if (id) Object.assign(db.comidas.find(x => x.id === id), fila); else { id = nuevoId(); db.comidas.push({ id, ...fila, idea_id: b.idea_id || null, creado: new Date().toISOString(), nota_media: null, n_notas: 0 });
        const idea = b.idea_id && db.ideas.find(i => i.id === b.idea_id); if (idea) Object.assign(idea, { comida_id: id, cocinada_por: yo }); }
      if (b.mi_nota) { db.notas = db.notas.filter(n => !(n.comida_id === id && n.usuario_id === yo)); db.notas.push({ comida_id: id, usuario_id: yo, criterios: b.mi_nota.criterios, nota: notaDe(b.mi_nota.criterios, b.tipo), repetir: b.mi_nota.repetir || null }); }
      recalcular(id);
      if (hechoPor.hecho_por_id && !hechoPor.hecho_por_ok && hechoPor.hecho_por_id !== antes) avisar([hechoPor.hecho_por_id], { tipo: "hecho_por", de_id: yo, comida_id: id, texto: fila.plato });
      if (!b.id) { const g = fila.grupo_id && misGrupos().find(x => x.id === fila.grupo_id), del = g ? g.miembros : [];
        if (g) avisar(del, { tipo: "comida_grupo", de_id: yo, comida_id: id, grupo_id: g.id, texto: fila.plato });
        if (fila.visibilidad !== "yo") avisar(db.seguir.filter(s => s.de_id === yo).map(s => s.usuario_id).filter(x => !del.includes(x)), { tipo: "comida_seguido", de_id: yo, comida_id: id, texto: fila.plato }); }
      return { id };
    }
    case "comida_borrar": db.comidas = db.comidas.filter(c => c.id !== b.id); db.ideas.forEach(i => { if (i.comida_id === b.id) i.comida_id = null; }); return { fotos: [] };
    case "ideas": { const gs = misGrupos(), gids = gs.map(g => g.id);
      const is = db.ideas.filter(i => i.usuario_id === yo || (i.grupo_id && gids.includes(i.grupo_id))).sort((a, c) => a.creado < c.creado ? 1 : -1)
        .map(i => { const c = i.comida_id && db.comidas.find(x => x.id === i.comida_id); const ciegas = c && punt(c, gs).includes(yo) && !db.notas.some(n => n.comida_id === c.id && n.usuario_id === yo);
          return { ...i, comida: c ? { nota_media: ciegas ? null : c.nota_media, a_ciegas: !!ciegas, foto: c.fotos[0] } : null }; });
      return { ideas: is, grupos: gs, usuarios: usuarios([...is.map(i => i.usuario_id), ...gs.flatMap(g => g.miembros), yo]) }; }
    case "idea_guardar": { if (!b.titulo) err("Ponle un nombre a la idea");
      const fila = { tipo: b.tipo || "casa", titulo: b.titulo, texto: b.texto || null, fotos: b.fotos || [], sitio: b.sitio || null, grupo_id: b.grupo_id || null, etiquetas: b.etiquetas || [] };
      let id = b.id; if (id) Object.assign(db.ideas.find(x => x.id === id), fila); else { id = nuevoId(); db.ideas.push({ id, usuario_id: yo, ...fila, comida_id: null, creado: new Date().toISOString() }); }
      return { id, quitadas: [] }; }
    case "idea_borrar": db.ideas = db.ideas.filter(i => i.id !== b.id); return { fotos: [] };
    case "nota_guardar": { const c = db.comidas.find(x => x.id === b.id); db.notas = db.notas.filter(n => !(n.comida_id === b.id && n.usuario_id === yo));
      const cr = Object.fromEntries(criteriosDe(c.tipo).map(k => [k.id, b.criterios[k.id]]));
      db.notas.push({ comida_id: b.id, usuario_id: yo, criterios: cr, nota: notaDe(cr, c.tipo), repetir: b.repetir || null, comentario: b.comentario || null }); recalcular(b.id); return {}; }
    case "like": db.likes = db.likes.filter(l => !(l.comida_id === b.id && l.usuario_id === yo)); if (b.si) db.likes.push({ comida_id: b.id, usuario_id: yo }); return {};
    case "comentar": { const p = b.respuesta_a && db.comentarios.find(x => x.id === b.respuesta_a);
      db.comentarios.push({ id: nuevoId(), comida_id: b.id, usuario_id: yo, texto: b.texto, creado: new Date().toISOString(), respuesta_a: p ? (p.respuesta_a || p.id) : null });
      const c = db.comidas.find(x => x.id === b.id);
      if (p && p.usuario_id !== yo) avisar([p.usuario_id], { tipo: "respuesta", de_id: yo, comida_id: b.id, texto: b.texto });
      if (c && (!p || c.usuario_id !== p.usuario_id)) avisar([c.usuario_id], { tipo: "comentario", de_id: yo, comida_id: b.id, texto: b.texto });
      return {}; }
    case "like_comentario": db.comLikes = (db.comLikes || []).filter(l => !(l.cid === b.cid && l.usuario_id === yo)); if (b.si) db.comLikes.push({ cid: b.cid, usuario_id: yo }); return {};
    case "reporte_crear": (db.reportes = db.reportes || []).unshift({ id: nuevoId(), usuario_id: yo, tipo: b.tipo, texto: b.texto, estado: "abierto", respuesta: null, creado: new Date().toISOString() }); return {};
    case "mis_reportes": return { reportes: (db.reportes || []).filter(r => r.usuario_id === yo) };
    case "admin_reportes": return { reportes: db.reportes || [], usuarios: usuarios((db.reportes || []).map(r => r.usuario_id)) };
    case "admin_reporte": { const r = (db.reportes || []).find(x => x.id === b.id); if (r) { if (b.estado) r.estado = b.estado; if (b.respuesta != null) r.respuesta = b.respuesta || null; } return {}; }
    case "borrar_comentario": db.comentarios = db.comentarios.filter(c => c.id !== b.cid && c.respuesta_a !== b.cid); return {};
    case "admin_resumen": { const us = Object.values(db.usuarios); return { resumen: { personas: us.length, aprobadas: us.filter(x => x.estado === "aprobado").length, pendientes: us.filter(x => x.estado === "pendiente").length, comidas: db.comidas.length, semana: db.comidas.length, notas: db.notas.length, grupos: db.grupos.length, reportes: (db.reportes || []).filter(r => r.estado === "abierto").length } }; }
    case "admin_lista": return { usuarios: Object.values(db.usuarios).map(x => ({ ...x, comidas: db.comidas.filter(c => c.usuario_id === x.id).length })) };
    case "admin_estado": db.usuarios[b.id].estado = b.estado; return {};
    case "admin_verificar": db.usuarios[b.id].verificado = !!b.si; return {};
    case "admin_hacer": db.usuarios[b.id].admin = !!b.si; return {};
    case "borrar_cuenta": delete db.usuarios[yo]; return { fotos: [] };
    default: err("Acción desconocida: " + accion);
  }
}
