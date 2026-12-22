/* (4.118.0) El aviso de «descanso terminado» con el móvil bloqueado o en otra app. Él: «que salga el temporizador…
 * sin sonido». En el iPhone una web no puede poner la cuenta atrás en la isla dinámica ni botones en el aviso: el servidor
 * (/api/fit «descanso», un Durable Object con alarma) manda un push SIN SONIDO a la hora exacta del fin. +15 / −15 mueven
 * esa hora y Saltar la cancela. En iPhone solo funciona con RandomFit en la pantalla de inicio y abierto desde ahí; el
 * permiso se pide la primera vez que marca una serie (tiene que ser dentro del toque). Nunca falla en voz alta: si no
 * hay permiso o red, el temporizador de la app sigue igual. */
import { api } from "./social";

const posible = () => location.protocol === "https:" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const b64aBytes = (b64) => { const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
/* (22-12) El aviso programado en el servidor se recuerda en el móvil: tras recargar la página, «Saltar» no lo cancelaba (la
 * app ya no sabía que lo había) y llegaba un «Descanso terminado» suelto. */
const K_PROG = "rf_aviso_fin";
const programado = () => { try { return Number(localStorage.getItem(K_PROG)) > Date.now() - 2000; } catch (e) { return false; } };
const apuntar = (fin) => { try { fin ? localStorage.setItem(K_PROG, String(fin)) : localStorage.removeItem(K_PROG); } catch (e) {} };

async function suscripcion() {
  if (!posible() || Notification.permission === "denied") return null;
  // lo primero, sin nada antes que espere: el iPhone solo deja pedir permiso dentro del toque
  if (Notification.permission === "default" && (await Notification.requestPermission()) !== "granted") return null;
  await navigator.serviceWorker.register("sw.js").catch(() => null);
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { clave } = await api("push_clave");
    if (!clave) return null;
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64aBytes(clave) });
  }
  return sub.toJSON();
}

/** fin = hora (ms) del fin del descanso; null lo cancela. que = el ejercicio (o null en el temporizador).
 *  De una en una y solo la última: con la cobertura del gimnasio, «Saltar» podía llegar al servidor ANTES que el aviso que
 *  cancelaba, y varios +15 seguidos, desordenados. */
let siguiente = null, enviando = false;
export function avisarDescanso(fin, que, temporizador) {
  siguiente = { fin, que, temporizador };
  if (!enviando) enviar();
}
async function enviar() {
  enviando = true;
  while (siguiente) {
    const { fin, que, temporizador } = siguiente; siguiente = null;
    try {
      if (!fin) { if (programado()) { await api("descanso", { fin: null }); apuntar(null); } continue; }
      const sub = await suscripcion();
      if (!sub || siguiente || fin < Date.now()) continue;      // mientras se pedía permiso cambió: vale lo último
      apuntar(fin);
      await api("descanso", { fin, sub, titulo: temporizador ? "Tiempo" : "Descanso terminado", cuerpo: temporizador ? "El temporizador ha llegado a cero" : que ? "Siguiente serie de " + que : "A por la siguiente serie" });
    } catch (e) { /* sin aviso: el temporizador de la app sigue */ }
  }
  enviando = false;
}

/** Al volver a la app: fuera los avisos de descanso que se quedaron en la pantalla. */
export function limpiarAvisos() {
  if (!posible()) return;
  navigator.serviceWorker.getRegistration().then(reg => reg && reg.getNotifications({ tag: "fit-descanso" })).then(ns => (ns || []).forEach(n => n.close())).catch(() => {});
}

/* (4.118.2) Él: «quizás tienes que habilitar la opción de habilitar las notificaciones». El interruptor de Ajustes. */
const esIphone = () => /iPhone|iPad/i.test(navigator.userAgent);
const enPantallaInicio = () => !!(window.matchMedia && (window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true));

/** «activos» | «denegado» | «sin_activar» | «pantalla_inicio» (iPhone desde Safari) | «imposible» */
export async function estadoAvisos() {
  if (!posible()) return esIphone() && !enPantallaInicio() ? "pantalla_inicio" : "imposible";
  if (Notification.permission === "denied") return "denegado";
  if (Notification.permission !== "granted") return "sin_activar";
  const reg = await navigator.serviceWorker.getRegistration().catch(() => null);
  const sub = reg && await reg.pushManager.getSubscription().catch(() => null);
  return sub ? "activos" : "sin_activar";
}
/** Pide permiso y se apunta (dentro del toque). */
export async function activarAvisos() {
  if (!posible()) throw new Error(esIphone() && !enPantallaInicio() ? "En iPhone, primero añade RandomFit a la pantalla de inicio (Compartir › Añadir a pantalla de inicio) y ábrela desde ese icono" : "Este navegador no admite avisos");
  const sub = await suscripcion();
  if (!sub) throw new Error(Notification.permission === "denied" ? "Los avisos están bloqueados: actívalos en Ajustes del iPhone › Notificaciones › RandomFit" : "No has dado permiso para los avisos");
  return sub;
}
/** Un aviso de prueba dentro de 10 s: da tiempo a bloquear el móvil. */
export async function probarAvisos() {
  const sub = await activarAvisos();
  const r = await api("descanso", { fin: Date.now() + 10000, sub, titulo: "Prueba de RandomFit", cuerpo: "Así te llegará el fin del descanso" });
  if (!r || r.hecho === false) throw new Error("El servidor no ha podido programar el aviso");
  apuntar(Date.now() + 10000);
}
