/* (29-12) Lo que la app Maggi le pide a MDM. Él, a Maggi: «que me enseñes y apuntes y captes todas las empresas con redes sociales».
 * La búsqueda la hace Maggi (su cupo y su pantalla); aquí se le da la clave de Google Maps de MDM y se apuntan en Captación los
 * que él le mande. Llega y sale por electron/maggi_enlace.cjs. Solo añade: el servidor (studio_prospecto_guardar) no toca los que ya
 * están y los nuevos quedan «sin contactar». De uno en uno, con un respiro: el servidor mira la zona de cada uno en OpenStreetMap,
 * que deja una consulta por segundo. */
const SF = () => (typeof window !== "undefined" ? window.studioFS : null);
const texto = (e) => String((e && e.message) || e || "sin respuesta").slice(0, 160);
const deRed = (m) => /failed to fetch|network|no contesta|no responde|sesión|permiso|bloqueado/i.test(m);
const esperar = (ms) => new Promise(k => setTimeout(k, ms));
const conTope = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error("MDM Studio no contesta")), ms); })]).finally(() => clearTimeout(t)); };

/** Guarda la tanda. guardar(negocio, avisar) → { ya? }. Tres fallos seguidos de red o de sesión: se para y lo dice. */
export async function guardarTanda(lista, guardar, { van = () => {}, respiro = 1100, tope = 30000 } = {}) {
  let nuevos = 0, ya = 0, seguidos = 0; const fallos = [];
  for (let i = 0; i < lista.length; i++) {
    const p = lista[i], nombre = p.nombre || "(sin nombre)", t0 = Date.now(), ultimo = i === lista.length - 1;
    try {
      if (!p.nombre || !p.place_id) throw new Error("Le falta el nombre o su ficha de Google Maps");
      const r = await conTope(guardar(p, ultimo || i % 20 === 19), tope);      // un timbre cada 20, no uno por negocio
      if (r && r.ya) ya++; else nuevos++;
      seguidos = 0;
    } catch (e) {
      const m = texto(e); fallos.push({ nombre, error: m }); seguidos = deRed(m) ? seguidos + 1 : 0;
      if (seguidos >= 3 || (seguidos && /sesión|permiso|bloqueado/i.test(m))) {
        if (!nuevos && !ya) return { error: /failed to fetch|network/i.test(m) ? "No hay conexión: no he podido apuntar ninguno." : "No he podido apuntarlos: " + m };
        for (const q of lista.slice(i + 1)) fallos.push({ nombre: q.nombre || "(sin nombre)", error: "Sin probar: " + m });
        break;
      }
    }
    van(i + 1, lista.length);
    if (!ultimo) await esperar(Math.max(0, respiro - (Date.now() - t0)));
  }
  return { nuevos, ya, fallos };
}

let _puesto = false;
/** Desde main.jsx, antes que iniciarMaggiVideos (que es quien avisa de que esta ventana está lista). */
export function iniciarMaggiProspectos() {
  const s = SF();
  if (_puesto || !s || !s.maggiGoogle || !s.onMaggiProspectos) return;
  _puesto = true;
  const registrar = (d) => { try { s.registro("maggi", "negocios para Captación", d); } catch (e) {} };
  s.onMaggiGooglePedir(async () => { try { s.maggiGoogle(await conTope((await import("./manu/nube")).claveMapsMdm(), 25000)); } catch (e) { registrar({ clave: "no ha llegado: " + texto(e) }); } });
  s.onMaggiProspectos(async ({ id, lista }) => {
    let r; try { const N = await import("./manu/nube"); r = await guardarTanda(lista, N.guardarProspectoMdm, { van: (hechos, de) => s.maggiProspectosVa({ id, hechos, de }) }); }
    catch (e) { r = { error: texto(e) }; }
    s.maggiProspectosVa({ id, fin: true, ...r });
    registrar(r.error ? { error: r.error } : { nuevos: r.nuevos, ya: r.ya, fallos: r.fallos.length });
  });
}
