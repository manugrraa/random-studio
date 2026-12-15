/* (4.118.0) El aviso de «descanso terminado» con el móvil bloqueado o en otra app. Él: «que salga el temporizador…
 * sin sonido». En el iPhone una web no puede poner la cuenta atrás en la isla dinámica ni botones en el aviso: el servidor
 * (/api/fit «descanso», un Durable Object con alarma) manda un push SIN SONIDO a la hora exacta del fin. +15 / −15 mueven
 * esa hora y Saltar la cancela. En iPhone solo funciona con RandomFit en la pantalla de inicio y abierto desde ahí; el
 * permiso se pide la primera vez que marca una serie (tiene que ser dentro del toque). Nunca falla en voz alta: si no
 * hay permiso o red, el temporizador de la app sigue igual. */
import { api } from "./social";

const posible = () => location.protocol === "https:" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const b64aBytes = (b64) => { const s = (b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"); return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
let pendiente = false;   // hay un aviso programado en el servidor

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

/** fin = hora (ms) del fin del descanso; null lo cancela. que = el ejercicio (o null en el temporizador). */
export function avisarDescanso(fin, que, temporizador) {
  (async () => {
    try {
      if (!fin) { if (pendiente) { pendiente = false; await api("descanso", { fin: null }); } return; }
      const sub = await suscripcion();
      if (!sub) return;
      await api("descanso", { fin, sub, titulo: temporizador ? "Tiempo" : "Descanso terminado", cuerpo: temporizador ? "El temporizador ha llegado a cero" : que ? "Siguiente serie de " + que : "A por la siguiente serie" });
      pendiente = true;
    } catch (e) { /* sin aviso: el temporizador de la app sigue */ }
  })();
}

/** Al volver a la app: fuera los avisos de descanso que se quedaron en la pantalla. */
export function limpiarAvisos() {
  if (!posible()) return;
  navigator.serviceWorker.getRegistration().then(reg => reg && reg.getNotifications({ tag: "fit-descanso" })).then(ns => (ns || []).forEach(n => n.close())).catch(() => {});
}
