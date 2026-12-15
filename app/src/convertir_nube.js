/* (8-12, 4.60.0) CONVERTIR DESDE EL MÓVIL — lo que comparten el móvil y los PCs en la nube.
 * Él: «la mayoría de enlaces me los descargue desde el móvil… utilizar el ordenador como fuente de exportación».
 * Elegido: el Ordenador (siempre encendido) baja lo pedido con el mismo motor, lo guarda en su disco (Descargas de
 * Telepizza Jaén) y sube una copia a Drive (RandomStudio/Telepizza Jaén - Convertidos); el móvil lo ve, lo guarda o lo
 * comparte y copia el texto de la publicación. Si el Ordenador está apagado, lo baja otro PC (el portátil). La copia de
 * Drive se borra a los 30 días; la del disco se queda. Lo que se baja a mano en el PC también sube su copia.
 *
 * Un solo documento por perfil, «…-<perfil>-editor-convertidor» (el backend ya deja los «-editor-<id>» y su timbre):
 *   items[id] = { id, tipo: "bajar"|"cuenta", url, red, formato, altura, kbps, de: "movil"|"pc", fecha,
 *                 estado: pendiente|bajando|subiendo|listo|error, por: {id, nombre}, frac, paso, act, error,
 *                 (bajar) titulo, cuenta, texto, publicado, musica, archivo: {nombre, drive, mb, tipo}, mini, aviso, calidad,
 *                 (cuenta) lista: {cuenta, red, entradas: [...]},
 *                 quitar: true → el PC borra su copia de Drive y la quita de la lista }
 * Y otro PEQUEÑO, «…-editor-convertidorvivo», con lo que cambia a menudo (así la lista no se baja una y otra vez):
 *   pcs[eq] = { nombre, visto, pref }   (pref: el que baja primero; los demás solo si él está apagado)
 *   prog[id] = { frac, paso, act }      (cómo va lo que se está bajando)
 * Los vídeos nunca pasan por aquí (van por Drive): la base de datos tiene 5 GB de tráfico al mes. */
import * as N from "./editor_movil/nube";

export const RX = { youtube: /^https?:\/\/([a-z0-9-]+\.)?(youtube\.com|youtu\.be)\//i, instagram: /^https?:\/\/([a-z0-9-]+\.)?(instagram\.com|instagr\.am)\//i, tiktok: /^https?:\/\/([a-z0-9-]+\.)?tiktok\.com\//i };
export const redDe = (u) => Object.keys(RX).find(r => RX[r].test(u)) || null;
// una cuenta (no un vídeo suelto): TikTok @usuario sin /video/, o un canal o lista de YouTube
export const esCuenta = (u) => (/tiktok\.com\/@[^/?#]+\/?(\?|#|$)/i.test(u)) || /youtube\.com\/(@[^/?#]+|channel\/|c\/|user\/|playlist\?)/i.test(u) && !/watch\?|shorts\//i.test(u)
  || /instagram\.com\/(?!(p|reel|reels|tv|stories)\/)[^/?#]+\/?(reels\/?)?(\?|#|$)/i.test(u);

/** (15-12, 4.122.0) Él: «que yo simplemente ponga el nombre del perfil y ya el perfil me salga». Del nombre que escribe
 *  («telepizza_es», «@telepizza_es» o el enlace entero) saca el enlace de la cuenta en esa red; null si no vale. */
export const urlDePerfil = (red, nombre) => {
  let t = String(nombre || "").trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t) || /^(www\.)?(instagram|tiktok|youtube)\.com\//i.test(t)) { const u = /^https?:/i.test(t) ? t : "https://" + t; return esCuenta(u) ? u : null; }
  t = t.replace(/^@+/, "").replace(/\s+/g, "");
  if (!/^[\w.\-]{1,60}$/.test(t)) return null;
  if (red === "tiktok") return "https://www.tiktok.com/@" + t;
  if (red === "youtube") return "https://www.youtube.com/@" + t;
  return "https://www.instagram.com/" + t + "/";
};

export const PERFIL_CONVERTIR = "reachit-telepizzajaen";
export const codigoConvertir = (perfil) => N.codigoProyecto(perfil, "convertidor");
export const DIAS_DRIVE = 30;
export const codigoVivo = (perfil) => N.codigoProyecto(perfil, "convertidorvivo");
export const vacio = () => ({ v: 1, items: {} });
export const vivoVacio = () => ({ v: 1, pcs: {}, prog: {} });
const ahora = () => new Date().toISOString();

// solo en desarrollo (vite, ?diseno=1, sin cuenta): la nube se imita en localStorage para revisar la interfaz
const PRUEBA = import.meta.env.DEV && typeof location !== "undefined" && new URLSearchParams(location.search).get("diseno");
const nLeer = (p, c) => PRUEBA ? Promise.resolve(JSON.parse(localStorage.getItem("prueba_" + c) || "null")) : N.leer(p, c);
const nFecha = (p, c) => PRUEBA ? Promise.resolve(Number(localStorage.getItem("prueba_f_" + c) || 0)) : N.fecha(p, c);
const nGuardar = (p, c, d, t) => PRUEBA ? Promise.resolve(void (localStorage.setItem("prueba_" + c, JSON.stringify(d)), localStorage.setItem("prueba_f_" + c, String(Date.now())))) : N.guardar(p, c, d, t);

export async function leerConv(perfil) { const d = await nLeer(perfil, codigoConvertir(perfil)); return { ...vacio(), ...(d || {}) }; }
export async function fechaConv(perfil) { return nFecha(perfil, codigoConvertir(perfil)); }
/** Cambia el documento sobre lo que hay AHORA en la nube (otro equipo o el móvil pudieron tocarlo). */
export async function cambiarConv(perfil, f, timbre) {
  const d = await leerConv(perfil);
  const n = f(d) || d;
  n.guardado = ahora();
  await nGuardar(perfil, codigoConvertir(perfil), n, timbre);
  return n;
}
export const cambiarItem = (perfil, id, patch, timbre) => cambiarConv(perfil, (d) => {
  if (!d.items[id]) return;
  d.items[id] = typeof patch === "function" ? (patch(d.items[id]) || d.items[id]) : { ...d.items[id], ...patch, act: ahora() };
}, timbre);

export const nuevoId = () => { let s = ""; const a = "abcdefghijklmnopqrstuvwxyz0123456789"; for (let i = 0; i < 12; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };

/** El móvil (o el PC) pide bajar enlaces o ver una cuenta. Suena el timbre para que el PC se entere al momento.
 *  quitarId: la cuenta de la que se eligieron (se quita en el mismo cambio: si no, un cambio pisaría al otro). */
export async function pedir(perfil, lista, quitarId) {
  const ids = [];
  await cambiarConv(perfil, (d) => {
    if (quitarId) delete d.items[quitarId];
    for (const o of lista) {
      const id = nuevoId(); ids.push(id);
      d.items[id] = { id, tipo: o.tipo === "cuenta" ? "cuenta" : "bajar", url: o.url, red: o.red || "auto", formato: o.formato === "mp3" ? "mp3" : "mp4",
        altura: Number(o.altura) || 0, kbps: Number(o.kbps) || 192, de: o.de || "movil", fecha: ahora(), act: ahora(), estado: "pendiente" };
    }
  }, true);
  return ids;
}

export async function leerVivo(perfil) { const d = await nLeer(perfil, codigoVivo(perfil)); return { ...vivoVacio(), ...(d || {}) }; }
export async function fechaVivo(perfil) { return nFecha(perfil, codigoVivo(perfil)); }
export async function cambiarVivo(perfil, f) {
  const d = await leerVivo(perfil);
  const n = f(d) || d;
  // (lo de hace más de un día ya no hace falta)
  for (const [k, x] of Object.entries(n.prog || {})) if (!x || Date.now() - Date.parse(x.act || 0) > 86400000) delete n.prog[k];
  await nGuardar(perfil, codigoVivo(perfil), n);
  return n;
}

/** ¿Está encendido ese PC? (su señal, cada 5 min) */
export const pcVivo = (d, id) => { const p = d && d.pcs && d.pcs[id]; return !!(p && Date.now() - Date.parse(p.visto || 0) < 8 * 60000); };
export const pcsVivos = (d) => Object.entries((d && d.pcs) || {}).filter(([id]) => pcVivo(d, id)).map(([id, p]) => ({ id, ...p }));
export const caduca = (it) => Date.parse(it.fecha || 0) + DIAS_DRIVE * 86400000;
