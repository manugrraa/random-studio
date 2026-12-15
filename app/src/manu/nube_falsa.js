/* Solo en desarrollo (vite, ?diseno=1&manu=1): una nube falsa en memoria para probar el perfil Manu sin tocar la de verdad.
 * Mete en el buzón un lote de la historia (fuentes/resumen) cifrado con la clave pública, como lo haría un PC. */
import { cifrarParaPublica } from "../cash/cripto";
const docs = {}, fechas = {};
const hoy = new Date(); const d = (n) => { const x = new Date(hoy); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };
window.__rmNubeFalsa = {
  load: async (c) => docs[c] ? { data: JSON.parse(JSON.stringify(docs[c])), updated_at: new Date(fechas[c]).toISOString() } : null,
  fecha: async (c) => fechas[c] || 0,
  save: async (c, data) => {
    docs[c] = JSON.parse(JSON.stringify(data)); fechas[c] = Date.now();
    // al crear la caja, un «PC» deja la historia en el buzón
    if (/-manu$/.test(c) && data.cabecera && !window.__rmBuzonPuesto) {
      window.__rmBuzonPuesto = true;
      const lote = window.__rmLote || { dias: [{ fecha: d(0), titular: "Día de prueba", puntos: [
        { id: "x1", area: "RandomStudio", texto: "Publicada la 4.90.0 con el perfil Manu", version: "4.90.0" },
        { id: "x2", area: "MDM", negocio: "Telepizza Jaén", texto: "Arreglado el convertidor de fotos" },
        { id: "x3", area: "RandomEditor", texto: "Probado el editor en el móvil" }] },
        { fecha: d(-1), titular: "Ayer", puntos: [{ id: "x4", area: "RandomFood", texto: "Publicada RandomFood 0.19" }] }] };
      const it = { id: "bprueba", creado: Date.now(), ...(await cifrarParaPublica(data.cabecera.pub, lote)) };
      docs[c.replace(/-manu$/, "-manubuzon")] = { items: [it] }; fechas[c.replace(/-manu$/, "-manubuzon")] = Date.now();
    }
  },
  perfil: async (id) => ({ videos: [
    { id: "a" + id, date: d(0), time: "19:30", title: "Vídeo de " + id, status: "programado" },
    { id: "b" + id, date: d(2), time: "13:00", title: "Otro de " + id, status: "editado" }] }),
  // (15-12) lo de MDM Studio (studio_calendario) y las ideas de RDeRandom (studio_ideas)
  mdm: async () => ({ negocios: [{ id: "reachit-carental", nombre: "Carental", color: "#22C55E" }, { id: "reachit-telepizzajaen", nombre: "Telepizza Jaén", color: "#EF4444" },
      { id: "rderandom", nombre: "RDeRandom", color: "#D4AF37", canal: true }],
    videos: [{ id: "m1", negocio: "reachit-carental", titulo: "Audi Q3 por dentro", fase: "grabado", fecha: d(1), hora: "18:00" },
      { id: "m2", negocio: "reachit-telepizzajaen", titulo: "Pizza del mes", fase: "idea", fecha: d(0), hora: null }] }),
  ideas: async () => ({ nicho: "rivals", ideas: [
    { id: "i1", titulo: "Gané una partida SOLO con la pala", gancho: "Nadie usa la pala… hasta hoy", formato: "Short", estado: "propuesta", origen: "claude", creado: new Date().toISOString(), etiquetas: [] },
    { id: "i2", titulo: "1 contra 5 en el mapa nuevo", gancho: null, formato: "Vídeo largo", estado: "aprobada", origen: "manu", creado: new Date().toISOString(), etiquetas: [] }] }),
};
docs["a4c23831-be67-4c4c-92d9-f6743acc101e-checklists"] = { listas: { studio: { nombre: "RandomStudio", orden: 0 }, historias: { nombre: "RandomHistorias", orden: 1 } },
  items: [{ id: "c1", apartado: "studio", texto: "Probar el perfil Manu en el móvil", hecho: false, cambio: 1 }, { id: "c2", apartado: "historias", texto: "Subir la historia 120", hecho: true, cambio: 1 }] };
