/* Datos de mentira para ver RandomHistorias en el móvil sin servidor (solo con vite, ?diseno=1&perfil=randomhistorias).
 * En la consola:  await import("/tools/pruebas_historias/falso.js")   y entra en cualquier pestaña. Nada sale de la página. */
const H = 3600000, n = Date.now(), iso = (t) => new Date(t).toISOString();
const E = ["guion", "voces", "escribir", "escena", "animatic", "render", "montaje"];
const etapas = (hechas, sig) => E.map((id, k) => ({ id, estado: k < hechas ? "hecho" : k === hechas ? (sig || "pendiente") : "pendiente" }));
const mini = (c, t) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='90' height='160'><rect width='90' height='160' fill='${c}'/><text x='45' y='86' font-size='34' text-anchor='middle'>${t}</text></svg>`);
const TIT = ["NO PISES LA RAYA 😱", "CUIDADO CON EL ECO 🗣️😰", "NUNCA MIRES HACIA ATRÁS EN ESTE PUEBLO 🗿", "NO HABLES CON ÉL 🎩", "QUE NO TE VEAN LA MONEDA 🤑", "NUNCA ENOJES A NADIE 👊😱", "NO ENTRES EN SU DOMINIO 🤯", "TU AURA ES UN NÚMERO ⚠️", "NO ABRAS LA PUERTA ROJA 🚪", "AQUÍ NADIE DUERME 😴"];
const COL = ["#7f1d1d", "#1e3a8a", "#14532d", "#78350f", "#4c1d95", "#0f766e"];
const filas = TIT.map((nombre, k) => ({ nombre, fecha: iso(n - (k + 1) * 20 * H), actualizado: iso(n - k * 1000), equipo: k % 2 ? "eq1" : "eq2", historia_id: (140 - k) + "_x", mini: mini(COL[k % 6], nombre.match(/\p{Extended_Pictographic}/u)[0]),
  drive: { archivos: [{ id: "a" + k, nombre: nombre + ".mp4" }, { id: "b" + k, nombre: nombre + " - miniatura.png" }] }, recop: k > 7 ? { nn: "06", estado: "montada" } : null,
  yt: k === 0 ? null : k === 1 ? { estado: "pedido", cuando: iso(n + 30 * H), cambio: iso(n) } : k === 2 ? { estado: "error", error: "El vídeo no está en este equipo y no se pudo bajar de Drive", cambio: iso(n) }
    : k === 3 ? { estado: "programado", videoId: "v3", cuando: iso(n + 8 * H) } : k > 5 ? { estado: "publicado", videoId: "v" + k, cuando: iso(n - k * 24 * H) } : null }));
const historias = [
  { id: "141_dormir_luna", titulo: "NO DUERMAS CON LUNA ROJA 🌕😱", etapas: etapas(0, "revisar"), narracion: "En este pueblo nadie duerme con luna roja.\nYo no lo sabía. La primera noche cerré los ojos…\n\nY al abrirlos había una silla más en mi cuarto." },
  { id: "142_tres_golpes", titulo: "SI OYES TRES GOLPES, NO ABRAS 🚪", etapas: etapas(3, "trabajando") },
  { id: "143_nieve_caliente", titulo: "LA NIEVE AQUÍ QUEMA ❄️🔥", etapas: etapas(2) },
  { id: "139_nadie_miente", titulo: "NADIE MIENTE… MENOS EL ALCALDE 🤥", etapas: etapas(7), entregada: true, drive: { carpeta: "#", archivos: [{ nombre: "x.mp4", ver: "#", id: "a1" }] } },
];
const ajustes = { hasta: "" }, cuentas = (el) => ({ elegida: el, activa: el, paso: false, cuentas: [{ nombre: "maggi" }, { nombre: "claudie" }] });
const equipos = [
  { id: "eq1", nombre: "Portátil", rol: "dueno", en_linea: true, actualizado: iso(n), datos: { tipo: "escritorio", version: "4.177.0", disponible: true, historias: [historias[0], historias[3]], ajustes, claudeCuentas: cuentas("maggi"),
    capacidad: { proyecto: true, claude: true, eleven: true, blender: true, bash: true, drive: true, disco: 143, gpu: "RTX 4060" }, ytHistorias: { auto: true, conectado: true }, ideas: [] } },
  { id: "eq2", nombre: "Ordenador", rol: "equipo", en_linea: true, actualizado: iso(n), datos: { tipo: "escritorio", version: "4.167.1", disponible: true, historias: [historias[1], historias[2]], ajustes, claudeCuentas: cuentas("claudie"),
    tarea: { id: "142_tres_golpes", titulo: historias[1].titulo, etapa: "escena", tipo: "agente", inicio: n - 14 * 60000, activa: true, accion: "Colocando a los vecinos en la plaza", acciones: [] },
    capacidad: { proyecto: true, claude: true, eleven: true, blender: true, bash: true, drive: true, disco: 13, gpu: "GTX 1660 SUPER" }, ytHistorias: { auto: true, conectado: true }, ideas: [] } }];
const pedidos = [{ id: 1, tipo: "historia", titulo: "EL ESPEJO TE COPIA TARDE 🪞😰", estado: "en_cola", numero: 144, creado: iso(n - H), args: {} }, { id: 2, tipo: "historia", titulo: "NO SALUDES AL FAROLERO 🏮", estado: "en_cola", numero: 145, creado: iso(n - H / 2), args: {} },
  { id: 3, tipo: "historia", titulo: historias[1].titulo, estado: "trabajando", historia_id: "142_tres_golpes", equipo: "eq2", equipo_nombre: "Ordenador", detalle: "escena 3D", numero: 142, args: {} }];
const ideas = ["miedo", "miedo", "anime", "anime", "aleatoria", "miedo"].map((tipo, k) => ({ id: "i" + k, tipo, estado: k === 5 ? "guardada" : "nueva", fecha: iso(n - k * H), titulo: ["NO CUENTES LOS ESCALONES 🪜", "LA NIEBLA SABE TU NOMBRE 🌫️", "AQUÍ TODOS TIENEN UN ESTILO DE PELEA 🥋", "SOLO UNO PUEDE DESPERTAR SU PODER ⚡", "EL SEMÁFORO MANDA 🚦", "NO MIRES EL POZO 🕳️"][k],
  gancho: "Cada noche hay un escalón más, y anoche conté trece.", trama: "Random llega al pueblo y descubre que la escalera de la torre crece cada noche. El alcalde le pide que no la suba.", final: "El escalón de más era un vecino dormido.", sinopsis: "La escalera de la torre crece cada noche." }));
// una con la ficha del 22-12 (gancho, por qué se quedan, giro, final, con qué viral se compara…)
ideas.unshift({ id: "i9", tipo: "miedo", estado: "guardada", fecha: iso(n), titulo: "ESA RADIO TIENE MI VOZ 📻", regla: "La radio rota de un submarino avisa a Random de lo que va a pasar… con su propia voz.", gancho: "«No abran la escotilla.» Eso ha dicho la radio. Con mi voz.", primer_plano: "Random mirando una radio que parpadea en rojo", resumen: "La voz acierta todo lo que pasa después. Entonces suenan golpes fuera.",
  se_quedan: "Quieres saber quién habla y si miente.", giro: "La voz era Random, minutos después.", final: "Random aprieta el botón y repite la primera frase.", formato: "bucle", duracion: "60-75 s", puntos: 9, flojo: "Hay que dejar claro de dónde salen los golpes.", comparable: { titulo: "Un viral de ejemplo", url: "https://example.com", cifras: "6,3 M en 5 días", mecanismo: "El final vuelve al principio" }, visual: "Submarino, Random y Gino" });
// (26-12) un capítulo de «SIN GUION» propuesto (con su guion y «Rehacer») y otro esperando su revisión en el Portátil
ideas.unshift({ id: "s8", tipo: "aleatoria", estado: "nueva", fecha: iso(n + H), titulo: "PELEAMOS POR EL ÚLTIMO TROZO 🍕", temporada: "SIN GUION · cap. 8", regla: "Dos amigos se persiguen por toda la ciudad por el último trozo de pizza.", resumen: "Un duelo del oeste por una porción.", puntos: 8, guion: "## Guion\n**A. Gancho (0-6 s).** Un trozo. Dos manos.\n- GINO: Ni se te ocurra." });
equipos[0].datos.historias.unshift({ id: "146_no_existe", titulo: "VIVÍ UN DÍA QUE NO EXISTE 🤯", serie: "07", minis: 3, driveRevision: { animatic: { id: "abc", ver: "#", minis: [{ n: "1", id: "m1" }, { n: "2", id: "m2" }, { n: "3", id: "m3" }] } }, etapas: ["guion", "voces", "escribir", "escena", "render", "animatic", "montaje"].map((id, k) => ({ id, estado: k < 5 ? "hecho" : k === 5 ? "revisar" : "pendiente" })) });
// (27-12) y otro cuyo vídeo no se pudo subir a Drive
equipos[0].datos.historias.unshift({ ...equipos[0].datos.historias[0], id: "147_sin_subir", titulo: "PELEAMOS POR EL ÚLTIMO TROZO 🍕", serie: "08", driveRevision: {}, driveFallo: n + 7 * 60000 });
const virales = [{ id: "v1", titulo: "In this town you can't blink", canal: "Ejemplo", vistas: 41000000, estado: "nuevo", url: "https://example.com", porque: "Regla clara en 1 segundo y consecuencia a la vista", fecha: iso(n) }];
window.__rhPedidos = [];                       // lo que la interfaz habría mandado al servidor
window.__rhFalso = async (que, metodo, cuerpo) => {
  if (metodo === "POST" && !(cuerpo && cuerpo.accion === "terminadas")) window.__rhPedidos.push({ que, cuerpo });
  if (que === "pedidos") return cuerpo && cuerpo.accion === "terminadas" ? { filas, equipos: { eq1: "Portátil", eq2: "Ordenador" } } : { ok: true, pedidos, equipos: equipos.map((e) => ({ ...e.datos, ...e })) };
  if (que === "ideas") return metodo === "FECHA" ? 1 : { ideas, virales, fecha: 1 };
  return { ok: true, equipos };
};
