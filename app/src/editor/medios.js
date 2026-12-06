/* RandomEditor · DE DÓNDE SALE cada archivo que se ve o se oye (6-12, 4.48.0, el editor en el móvil).
   En el PC, del disco (file:///). En el móvil no están los originales: el editor móvil registra un «resolutor» que da la
   copia ligera ya bajada de Drive (blob:). El visor (Vista), los textos (sus fuentes) y los subtítulos piden siempre aquí,
   así el mismo visor sirve en los dos sitios sin tocar nada del PC. */
export const fileUrl = p => p ? "file:///" + p.replace(/\\/g,"/").split("/").map(encodeURIComponent).join("/").replace(/^([A-Za-z])%3A/,"$1:") : null;

let resolutor = null;
/** f(ruta) → url, o null para volver al disco. */
export const fijarResolutor = f => { resolutor = typeof f === "function" ? f : null; };
export const urlMedio = p => !p ? null : resolutor ? (resolutor(p) || "") : fileUrl(p);
