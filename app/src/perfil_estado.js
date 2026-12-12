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
export const negociosDe = (emp) => emp ? Object.keys(tipos).filter(id => tipos[id].padre === emp) : [];
export const empresaDe = (id) => { const t = tipos[id || actual]; return t ? (t.tipo === "empresa" ? (id || actual) : t.padre) : null; };
export const cabeceraPerfil = () => ["empresa", "negocio"].includes(tipoPerfil(actual)) ? { "X-Perfil": actual } : {};
/* (30-11) Antes había «comoPerfil(id, fn)», que cambiaba la cabecera de TODA la app mientras duraba la petición: la cola de
 * montaje (cada minuto) hacía que la sincronización del perfil abierto saliera con el X-Perfil de otro negocio (403 →
 * «Sin conexión»), y si dos se cruzaban la cabecera se quedaba cambiada para siempre. Ahora quien pide como otro perfil
 * lo dice en SU petición: cabeceraDe(id). */
export const cabeceraDe = (id) => (id ? { "X-Perfil": id } : {});
