/* (22-12-2026, 4.181.0) EL CALENDARIO DE CADA NEGOCIO, CON SUS VÍDEOS DE VERDAD.
 * Manu: «debes de poner cada vídeo de cada perfil en su calendario correspondiente, no debes mezclarlos. La única manera de
 * que se mezclen es en mi perfil personal, que ahí vería todos, y en MDM Studio con la vista general».
 *
 * El plan de un negocio de MDM (Carental, Telepizza Jaén…) vive en MDM Studio. Aquí:
 *  - lo que tiene día en MDM sale en el calendario del negocio (tarjetas «mdm:<id>», que no se guardan en sus datos);
 *    moverlas, quitarles el día o cambiarles el estado se guarda en MDM Studio;
 *  - lo que está en MDM sin día sale en «Sin asignar»;
 *  - un vídeo del Studio (montado o apuntado aquí) al que se le pone día entra en MDM Studio y queda unido (mdm_video):
 *    así se ve también en el calendario personal de Manu y en la vista general de MDM. Uno solo, nunca dos.
 * En los demás perfiles no hace nada. */
import React from "react";
import { leerMdm, cambiarMdm, ponerMdm } from "./manu/nube";
import { esNegocioMdm } from "./mdm/studio_puente";
const { useState, useEffect, useMemo, useRef, useCallback } = React;

const DIA = 86400000;
const clave = (ms) => { const d = new Date(ms), p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
export const DESDE = Date.parse("2026-12-22T14:00:00Z");   // lo creado antes en el Studio no se manda solo (venía mezclado de otro perfil)
export const FASE_A_ESTADO = { idea: "idea", guion: "idea", grabado: "grabacion", montado: "edicion", revisado: "edicion", subido: "programado", publicado: "publicado" };
const ESTADO_A_FASE = { idea: "idea", grabacion: "grabado", edicion: "montado", programado: "subido", publicado: "publicado" };
export const normal = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Una tarjeta de MDM con la forma de las del Studio. */
export const tarjetaMdm = (v) => ({ id: "mdm:" + v.id, title: v.titulo || "(sin título)", date: v.fecha ? String(v.fecha).slice(0, 10) : null, time: v.hora || "",
  status: FASE_A_ESTADO[v.fase] || "idea", type: "short", format: "", checklist: [], notes: "", createdAt: 0, updatedAt: 0,
  mdm: { id: v.id, fase: v.fase || "idea", tipo: v.tipo || "video" } });

/** Lo que se pinta: lo del Studio que no está ya en MDM y lo de MDM. */
export function juntarConMdm(videos, deMdm) {
  const conDia = deMdm.filter(v => v.fecha), titulos = new Set(conDia.map(v => normal(v.titulo)).filter(Boolean));
  // en MDM sin día y ya publicado con el mismo nombre: es la copia que dejó el plan, no hace falta verla dos veces
  const sinDia = deMdm.filter(v => !v.fecha && !titulos.has(normal(v.titulo)));
  const todos = new Set([...titulos, ...sinDia.map(v => normal(v.titulo))]);
  return [...videos.filter(v => !v.mdm_video && !todos.has(normal(v.title))), ...conDia.map(tarjetaMdm), ...sinDia.map(tarjetaMdm)];
}

/** ¿Este vídeo del Studio es del negocio y hay que apuntarlo en MDM? Nunca los traídos de un canal de YouTube ni los de otra carpeta. */
export function esParaMdm(v, perfilNombre) {
  if (!v || !v.date || v.mdm_video || v.youtubeId || v.importedFromYT || !normal(v.title) || normal(v.title) === "nueva idea") return false;
  const a = String(v.archivoLocal || "").replace(/\//g, "\\").toLowerCase();
  if (a) return !!perfilNombre && a.includes("\\editados\\" + perfilNombre.toLowerCase() + "\\");
  return (v.createdAt || 0) >= DESDE;
}
/** La misma tarjeta, siempre la misma clave: si dos equipos la mandan a la vez, en MDM entra una. */
export function claveNueva(perfil, v) {
  let a = 2166136261, b = 5381; const s = perfil + "|" + v.id + "|" + (v.createdAt || 0);
  for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 16777619); b = (Math.imul(b, 33) + s.charCodeAt(i)) | 0; }
  return ((a >>> 0).toString(36) + (b >>> 0).toString(36) + "000000000000").slice(0, 12);
}

export function useCalendarioNegocio({ perfil, perfilNombre: nombre0, videos, setVideos, toast, pausa }) {
  // (si el servidor falla un momento, la lista de perfiles se queda vacía: lo que ya se sabe de este perfil no se olvida)
  const sabido = useRef({ negocio: false, nombre: "" });
  if (perfil && esNegocioMdm(perfil)) sabido.current.negocio = true;
  if (nombre0) sabido.current.nombre = nombre0;
  const activo = sabido.current.negocio, perfilNombre = sabido.current.nombre, K = "rds_mdm_cal";
  const [mdm, setMdm] = useState(() => { if (!activo) return []; try { const j = JSON.parse(localStorage.getItem(K) || "null"); return j && j.perfil === perfil && Array.isArray(j.lista) ? j.lista : []; } catch (e) { return []; } });
  const [error, setError] = useState(""), [abierto, setAbierto] = useState(null);
  const poner = useCallback((fn) => setMdm(l => { const n = typeof fn === "function" ? fn(l) : fn; try { localStorage.setItem(K, JSON.stringify({ perfil, lista: n })); } catch (e) {} return n; }), [perfil]);
  const ultima = useRef(0), enviando = useRef(new Set()), fallidos = useRef(new Set());

  const cargar = useCallback(async () => {
    if (!activo) return;
    ultima.current = Date.now();
    try {
      const d = await leerMdm(clave(Date.now() - 120 * DIA), clave(Date.now() + 240 * DIA), true);
      poner([...(d.videos || []), ...(d.sin_dia || [])].filter(v => v.negocio === perfil)); setError("");
    } catch (e) { setError(e.message || String(e)); }
  }, [activo, perfil, poner]);
  useEffect(() => {
    if (!activo) return;
    cargar();
    const volver = () => { if (document.visibilityState === "visible" && Date.now() - ultima.current > 60000) cargar(); };
    const t = setInterval(() => { if (document.visibilityState === "visible" && Date.now() - ultima.current > 5 * 60000) cargar(); }, 60000);
    window.addEventListener("focus", volver); document.addEventListener("visibilitychange", volver);
    return () => { clearInterval(t); window.removeEventListener("focus", volver); document.removeEventListener("visibilitychange", volver); };
  }, [activo, cargar]);

  // lo del Studio con día → a MDM (con la ficha cerrada, para no mandar un título a medio escribir)
  useEffect(() => {
    if (!activo || pausa) return;
    const pendientes = videos.filter(v => esParaMdm(v, perfilNombre) && !enviando.current.has(v.id) && !fallidos.current.has(v.id + v.date));
    if (!pendientes.length) return;
    const t = setTimeout(async () => {
      for (const v of pendientes) {
        enviando.current.add(v.id);
        try {
          const r = await ponerMdm(perfil, { nuevo: claveNueva(perfil, v), titulo: v.title, fecha: v.date, hora: v.time || null,
            fase: v.status === "publicado" ? "publicado" : v.archivoLocal ? "montado" : v.status === "grabacion" ? "grabado" : v.status === "edicion" ? "montado" : "idea" });
          poner(l => [...l.filter(x => x.id !== r.id), { id: r.id, negocio: perfil, titulo: r.titulo, fase: r.fase, fecha: r.fecha_subida, hora: r.hora, tipo: r.tipo }]);
          setVideos(vs => vs.map(x => x.id === v.id ? { ...x, mdm_video: r.id, updatedAt: Date.now() } : x));
          toast("«" + v.title + "» también está en MDM Studio");
        } catch (e) { fallidos.current.add(v.id + v.date); toast("No se pudo apuntar «" + v.title + "» en MDM Studio: " + (e.message || e)); }
        finally { enviando.current.delete(v.id); }
      }
    }, 2500);
    return () => clearTimeout(t);
  }, [activo, pausa, videos, perfil, perfilNombre]);   // eslint-disable-line react-hooks/exhaustive-deps

  const lista = useMemo(() => activo ? juntarConMdm(videos, mdm) : videos, [activo, videos, mdm]);
  const es = (id) => String(id || "").startsWith("mdm:");
  const aplicar = (id, campos) => poner(l => l.map(x => x.id === id ? { ...x, ...campos } : x));
  /** campos: { fecha, hora, fase, titulo }. Se ve ya; si el servidor dice que no, vuelve a como estaba. */
  const cambiar = async (id, campos, aviso) => {
    const vid = String(id).slice(4), antes = mdm.find(x => x.id === vid);
    if (!antes) return;
    aplicar(vid, campos);
    try { await cambiarMdm(vid, perfil, campos); if (aviso) toast(aviso); }
    catch (e) { aplicar(vid, antes); toast("MDM Studio: " + (e.message || e)); }
  };
  return { activo, perfilNombre, lista, error, cargar, es, abierto, abrir: (v) => setAbierto(v), cerrar: () => setAbierto(null), guardado: (id, c) => aplicar(id, { ...(c.titulo ? { titulo: c.titulo } : {}), ...(c.fecha ? { fecha: c.fecha } : {}), ...("hora" in c ? { hora: c.hora } : {}), ...(c.estado ? { fase: c.estado } : {}) }),
    mover: (id, fecha) => cambiar(id, { fecha }, fecha ? "Movido en MDM Studio" : "Sin día en MDM Studio"),
    estado: (id, estado) => cambiar(id, { fase: ESTADO_A_FASE[estado] || "idea" }, "Cambiado en MDM Studio") };
}
