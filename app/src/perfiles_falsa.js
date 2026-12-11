/* SOLO EN DESARROLLO (?diseno=1&perfiles=1): la pantalla de perfiles con cuentas de prueba, para revisarla sin servidor.
 * Contesta a /api/acceso «estado» y «orden» (el orden se queda en memoria). No entra en la versión publicada. */
const perfiles = [
  { id: "rderandom", nombre: "RDeRandom", tipo: "canal", orden: 0, permiso: "aprobado" },
  { id: "reachit", nombre: "MDM", tipo: "empresa", orden: 0, permiso: "aprobado" },
  { id: "randomhistorias", nombre: "RandomHistorias", tipo: "canal", orden: 0, permiso: "aprobado" },
  { id: "reachit-carental", nombre: "Carental", tipo: "negocio", padre: "reachit", orden: 0, permiso: "aprobado" },
  { id: "reachit-telepizzajaen", nombre: "Telepizza Jaén", tipo: "negocio", padre: "reachit", orden: 1, permiso: "aprobado" },
  { id: "reachit-gimnasio", nombre: "Gimnasio", tipo: "negocio", padre: "reachit", orden: 2, permiso: "aprobado" },
  { id: "manu", nombre: "Manu · personal", tipo: "personal", orden: 0, permiso: "aprobado" },
];
window.__ordenes = [];
const ordenados = () => {
  const arriba = perfiles.filter(p => p.tipo !== "negocio").sort((a, b) => a.orden - b.orden);
  const neg = perfiles.filter(p => p.tipo === "negocio").sort((a, b) => a.orden - b.orden);
  return [...arriba, ...neg];
};
const fetch0 = window.fetch.bind(window);
window.fetch = async (url, op) => {
  if (!String(url).includes("/api/acceso")) return fetch0(url, op);
  const b = JSON.parse((op && op.body) || "{}");
  let j = { success: true };
  // ?sinmanu=1: un equipo sin el permiso del perfil personal (no sale su tarjeta)
  if (b.accion === "estado") j = { success: true, dispositivo: { id: "d1", nombre: "PC", estado: "aprobado", rol: "dueno" },
    perfiles: ordenados().filter(p => !(p.tipo === "personal" && new URLSearchParams(location.search).get("sinmanu"))) };
  else if (b.accion === "orden") { b.ids.forEach((id, i) => { const p = perfiles.find(x => x.id === id); if (p) p.orden = i; }); window.__ordenes.push(b.ids); }
  return new Response(JSON.stringify(j), { status: 200, headers: { "Content-Type": "application/json" } });
};
// las tokens de la empresa, para que tocar MDM abra sus negocios en vez de pedir Google
try { localStorage.setItem("perfil:reachit:rds_yt_tokens", JSON.stringify({ access_token: "x" })); } catch (e) {}
