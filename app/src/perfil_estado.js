/* El perfil con el que se ha entrado (v3.26). Módulo mínimo, sin dependencias, para que cualquiera
 * (datos.jsx, perfiles.jsx...) lo consulte sin importarse entre sí. */
let actual = "rderandom";
export const perfilEnUso = () => actual;
export const fijarPerfilEnUso = (id) => { actual = id || "rderandom"; };

/* 29-11 (ReachIt): el tipo de cada perfil (canal | empresa | negocio). Con una empresa o un negocio, cada petición a la nube
 * lleva «X-Perfil» para que el servidor sepa con qué perfil va (la cuenta de Google es la misma para todos). */
let tipos = {};
export const fijarTiposPerfil = (lista) => { tipos = {}; for (const p of lista || []) tipos[p.id] = { tipo: p.tipo || "canal", padre: p.padre || null }; };
export const tipoPerfil = (id) => (tipos[id || actual] || {}).tipo || "canal";
export const empresaDe = (id) => { const t = tipos[id || actual]; return t ? (t.tipo === "empresa" ? (id || actual) : t.padre) : null; };
export const cabeceraPerfil = () => { const id = perfilCabecera(); return ["empresa", "negocio"].includes(tipoPerfil(id)) ? { "X-Perfil": id } : {}; };
/** Hace una petición como OTRO perfil (p. ej. editar un negocio desde la empresa): mismo Google, otra cabecera. */
let forzado = null;
export async function comoPerfil(id, fn) { const antes = forzado; forzado = id; try { return await fn(); } finally { forzado = antes; } }
export const perfilCabecera = () => forzado || actual;
