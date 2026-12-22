/* (10-12-2026) El buzón de la agenda en el PC: lo que dejan las sesiones de Claude con agenda.py
 * (<RandomStudio>\agenda\entrada\*.json) se cifra con la clave PÚBLICA de la agenda de Manu y se deja en MAIN-manubuzon.
 * Este equipo no puede leer la agenda: solo añadir. Si él aún no ha creado su PIN (no hay caja), los archivos esperan.
 * Cada minuto, con el escritorio abierto. El servidor solo lo deja a sus equipos administradores (en los demás falla y
 * los archivos se quedan donde están). */
import { cloudLoad, cloudSave } from "../datos";
import { cifrarParaPublica } from "../cash/cripto";
import { BUZON, CODIGO } from "./nube";

let _iniciado = false, _ocupado = false, _pub = null;

async function vuelta() {
  if (_ocupado) return;
  _ocupado = true;
  try {
    const r = await window.studioFS.agendaEntrada();
    if (!r || !r.lotes || !r.lotes.length) return;
    if (!_pub) {
      const d = await cloudLoad(CODIGO);
      _pub = d && d.data && d.data.cabecera && d.data.cabecera.pub;
      if (!_pub) return;                                   // (sin caja todavía: esperan)
    }
    const nuevos = [];
    for (const l of r.lotes) {
      // (18-12) + los puntos de «Personal» (compras y objetivos), en archivos .pjson que las versiones viejas no tocan
      const datos = l.datos && (Array.isArray(l.datos.dias) || Array.isArray(l.datos.personal))
        ? { dias: Array.isArray(l.datos.dias) ? l.datos.dias : [], ...(Array.isArray(l.datos.personal) ? { personal: l.datos.personal } : {}) } : null;
      if (!datos) continue;
      nuevos.push({ id: "b" + l.archivo.replace(/\.p?json$/, "").replace(/[^\w-]/g, "").slice(0, 50), creado: Date.now(), ...(await cifrarParaPublica(_pub, datos)) });
    }
    const b = await cloudLoad(BUZON);
    const antes = (b && b.data && Array.isArray(b.data.items)) ? b.data.items : [];
    const ids = new Set(antes.map(x => x.id));
    const items = [...antes, ...nuevos.filter(x => !ids.has(x.id))].slice(-400);
    await cloudSave(BUZON, { items }, (b && b.updated_at) || "");   // (22-12) si otro PC dejó algo a la vez, falla y se repite en un minuto
    await window.studioFS.agendaHechos(r.lotes.map(l => l.archivo));
  } catch (e) {
    _pub = null;                                           // (por si él creó la caja de nuevo: se vuelve a leer)
  } finally { _ocupado = false; }
}

export function iniciarAgendaBuzon() {
  if (_iniciado || !window.studioFS || !window.studioFS.agendaEntrada) return;
  _iniciado = true;
  setTimeout(vuelta, 15000);
  setInterval(vuelta, 60000);
}
