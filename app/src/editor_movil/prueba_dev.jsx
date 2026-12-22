/* SOLO EN DESARROLLO (vite, ?editormovil=1): el RandomEditor del móvil con un proyecto de prueba. Los archivos salen de un
 * servidor local (http://localhost:5197/, el paquete que preparó electron/movil.cjs) y la «nube» es de memoria; un PC de
 * mentira «exporta» lo pedido en unos segundos. No entra en la versión publicada (main.jsx solo lo importa con DEV). */
import React from "react";
import { EditorMovil } from "./EditorMovil";
import { fijarLocal } from "./medios_movil";

const BASE = "http://localhost:5197/";
const copia = (x) => JSON.parse(JSON.stringify(x));

function crearApi(paquete) {
  const ahora = () => new Date().toISOString();
  const medios = Object.fromEntries(Object.entries(paquete.medios).map(([id, m]) => [id, { ...m, drive: { ...m.archivos } }]));
  const eq = { id: "pc1", nombre: "Portátil" };
  const doc = { paquete: { version: 1, fecha: ahora(), equipo: eq, nombre: paquete.nombre, proyecto: paquete.proyecto, medios, subsInfo: paquete.subsInfo, faltan: [], formato: paquete.formato, dur: paquete.dur }, edicion: null };
  const ind = { v: 1, proyectos: { [paquete.id]: { id: paquete.id, nombre: paquete.nombre, equipo: eq, fecha: ahora(), version: 1, dur: paquete.dur, formato: paquete.formato, mini: paquete.mini } },
    nuevos: {}, pcs: { pc1: { nombre: "Portátil", visto: ahora() } } };
  if (new URLSearchParams(location.search).get("faltan")) ind.proyectos[paquete.id].faltan = 2;   // (?faltan=1: como los del Portátil)
  let fechaI = Date.now();
  const tocado = () => { fechaI = Date.now(); };
  window.__pruebaMovil = { doc, ind };
  // el PC de mentira: aplica y «exporta» lo pedido
  setInterval(() => {
    const e = ind.proyectos[paquete.id];
    if (e.pedido && (!e.exp || e.exp.pedido !== e.pedido.id)) {
      e.exp = { pedido: e.pedido.id, estado: "exportando", frac: 0, paso: "Exportando" }; tocado();
      let f = 0;
      const t = setInterval(() => {
        f += 0.25;
        if (f < 1) e.exp = { ...e.exp, frac: f };
        else { clearInterval(t); e.exp = { ...e.exp, estado: "hecho", frac: 1, video: Object.values(paquete.medios).find(m => m.archivos.video).archivos.video, mb: 12.3, salida: paquete.nombre + ".mp4" }; e.aplicado = { version: (doc.edicion || {}).version || 0 }; }
        tocado();
      }, 1200);
    }
    // (M4) lo pedido que solo hace el PC: aplica lo del móvil, lo «hace» en unos segundos y manda el proyecto otra vez
    if (e.pide && (!e.tarea || e.tarea.pedido !== e.pide.id) && !e._haciendo) {
      const q = e.pide; e._haciendo = true;
      e.tarea = { pedido: q.id, que: q.que, estado: "preparando", frac: 0, paso: "Aplicando lo editado en el móvil" }; tocado();
      let f = 0;
      const t = setInterval(() => {
        f += 0.34;
        if (f < 1) { e.tarea = { ...e.tarea, estado: "haciendo", frac: f, paso: "Haciéndolo (prueba)" }; tocado(); return; }
        clearInterval(t); e._haciendo = false;
        const ed = doc.edicion, base = ed && ed.proyecto && ed.base === doc.paquete.version ? ed.proyecto : doc.paquete.proyecto;
        const p = copia(base);
        if (q.que === "cara") p.pistas.forEach(pi => pi.clips.forEach(c => { if (c.id === q.clip) c.transform = { ...(c.transform || {}), escala: 1.3 }; }));
        if (q.que === "error") { e.tarea = { ...e.tarea, estado: "error", error: "Fallo de prueba" }; tocado(); return; }
        doc.paquete = { ...doc.paquete, version: doc.paquete.version + 1, proyecto: p };
        e.aplicado = { version: (ed && ed.version) || 0 };
        e.tarea = { ...e.tarea, estado: "hecho", frac: 1, paso: "Hecho", resumen: "(prueba) «" + q.que + "» hecho", version: doc.paquete.version }; tocado();
      }, 1200);
    }
  }, 1000);
  let catalogo = null;
  window.__pruebaMovil.catalogo = () => catalogo;
  return {
    // (22-12) crear desde el carrete: «sube» despacio y a los 5 s el PC de mentira lo tiene (el mismo proyecto de prueba)
    subirVideo: async (f, n, prog, parar) => { for (let k = 1; k <= 8; k++) { await new Promise(r => setTimeout(r, 250)); if (parar && parar.ya) throw new Error("Cancelado"); prog(f.size * k / 8); } return { id: "drive" + n.length, bytes: f.size }; },
    crearNuevo: async (nombre, items) => { ind.nuevos.n1 = { id: "n1", nombre, items, estado: "pendiente", fecha: ahora(), act: ahora() }; window.__pruebaMovil.pedido = items; tocado();
      setTimeout(() => { ind.nuevos.n1 = { ...ind.nuevos.n1, estado: "listo", proyecto: paquete.id }; tocado(); }, 5000); return "n1"; },
    leerCatalogo: async () => catalogo && copia(catalogo),
    pedirCatalogo: async () => { setTimeout(() => { catalogo = {
      v: 1, voces: [{ id: "alex", nombre: "Alex", que: "Hombre, natural", rapida: true }, { id: "dora_animada", nombre: "Dora animada", que: "Mujer, con energía", rapida: false }],
      musica: [["m1", "Phonk de prueba", "Phonk", 132.4, 1], ["m2", "Lo-fi tranquilo", "Lo-fi", 95, 0]],
      sfx: Array.from({ length: 40 }, (_, k) => ["s" + k, "Efecto de sonido " + k, k % 2 ? "Golpes" : "Whoosh", 1.2]),
      generos: ["Phonk", "Lo-fi"], categorias_sfx: ["Golpes", "Whoosh"],
      efectos: [{ id: "flash", nombre: "Flash blanco", dur: 0.4, desc: "Destello", sfx: true }, { id: "humo", nombre: "Humo", dur: 2, desc: "", sfx: false }] }; }, 2500); },
    leerIndice: async () => copia(ind),
    fechaIndice: async () => fechaI,
    leerProyecto: async () => copia(doc),
    cambiarEntrada: async (id, f) => { const e = ind.proyectos[id] || { id }; ind.proyectos[id] = typeof f === "function" ? (f(copia(e)) || e) : { ...e, ...f }; tocado(); },
    cambiarProyecto: async (id, f) => { const n = f(copia(doc)); Object.assign(doc, n); },
    // el PC de mentira atiende lo pedido: si tiene ese proyecto, lo «prepara» en 3 s; si no, error
    pedir: async (q) => {
      ind.piden = { ...(ind.piden || {}), [q.id]: q }; tocado();
      setTimeout(() => { ind.piden[q.id] = { ...q, estado: "preparando", por: "pc1" }; tocado(); }, 1000);
      setTimeout(() => {
        const e = Object.values(ind.proyectos).find(x => x.nombre === q.nombre);
        ind.piden[q.id] = e ? { ...ind.piden[q.id], estado: "hecho", proyecto: e.id } : { ...ind.piden[q.id], estado: "error", error: "El PC «Portátil» no tiene el proyecto «" + q.nombre + "»" };
        if (e) e.faltan = 0;
        tocado();
      }, 4000);
    },
  };
}

export default function PruebaMovil() {
  const [api, setApi] = React.useState(null), [err, setErr] = React.useState(""), [abierto, setAbierto] = React.useState(true), [aviso, setAviso] = React.useState("");
  React.useEffect(() => {
    fijarLocal(BASE);
    fetch(BASE + "paquete.json").then(r => r.json()).then(p => setApi(crearApi(p))).catch(e => setErr(e.message));
  }, []);
  if (err) return <div style={{ padding: 20, color: "#f88" }}>Sin el servidor de prueba ({BASE}): {err}</div>;
  if (!api) return null;
  return <>
    {!abierto && <button style={{ margin: 30 }} onClick={() => setAbierto(true)}>Abrir el RandomEditor</button>}
    {abierto && <EditorMovil perfil="prueba" abrir={new URLSearchParams(location.search).get("abrir") ? { nombre: new URLSearchParams(location.search).get("abrir"), equipo: "pc1" } : null}nombrePerfil="Carental" api={api} onCerrar={() => setAbierto(false)} toast={(t) => { setAviso(t); setTimeout(() => setAviso(""), 2500); }}/>}
    {aviso && <div style={{ position: "fixed", left: 12, right: 12, bottom: 90, zIndex: 5000, background: "#222", color: "#fff", padding: 10, borderRadius: 10, fontSize: 13 }}>{aviso}</div>}
  </>;
}
