/* (22-12, 4.177.0) pide la copia de seguridad diaria de la base de datos y la deja en el disco (electron/copia_nube.cjs).
 * Solo en el PC, en la ventana principal y si este equipo es administrador; una vez al día (si falla, a la hora siguiente). */
import { cloudToken, YT_BACKEND } from "./datos";
import { cabecerasEquipo, estadoEquipo } from "./seguridad";

export async function hacerCopiaNube() {
  const r = await fetch(YT_BACKEND + "/api/copia", { headers: { Authorization: "Bearer " + await cloudToken(), ...(await cabecerasEquipo("GET", "/api/copia")) }, signal: AbortSignal.timeout(120000) });
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))).error) || "Error " + r.status);
  const g = await window.studioFS.copiaNubeGuardar(new Uint8Array(await r.arrayBuffer()));
  if (g.error) throw new Error(g.error);
  return g;
}
let puesta = false;
export function iniciarCopiaNube() {
  if (puesta || !window.studioFS || !window.studioFS.copiaNubeGuardar) return;
  puesta = true;
  const mirar = async () => {
    try {
      if ((await window.studioFS.copiaNubeEstado()).hoy) return;
      await cloudToken();                                        // (deja puesto el papel de este equipo)
      if (!["dueno", "admin"].includes(estadoEquipo.rol)) return;
      await hacerCopiaNube();
    } catch (e) { try { window.studioFS.registro && window.studioFS.registro("copia", "la copia de la nube no se pudo hacer: " + (e.message || e)); } catch (x) {} }
  };
  setTimeout(mirar, 3 * 60000);
  setInterval(mirar, 60 * 60000);
}
