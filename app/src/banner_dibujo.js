/* (29-12) EL BANNER DE RDERANDOM con la barra de suscriptores, sin Photoshop. Él: «copias exactamente la barra, tal cual, y ya tú la vas
 * modificando diariamente». Las medidas salen de su «Banner Youtube.psd». Solo se repinta el hueco de la barra: el resto es su imagen.
 * Sin dependencias (lo usa también tools/pruebas_banner.cjs). */
export const META = 100000;
const X = 451, Y = 520, W = 1146, H = 111;                       // el hueco de la barra
const EM = 73.6, TRACKING = -0.02, BORDE = 7, CENTRO = 571.65, BASE = 78.8, RADIO = 55;
const conPuntos = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/** piezas = { fondo, barra, rayas } (imágenes ya cargadas) y la letra «LilitaBanner» lista. Devuelve el lienzo de 2048×1152. */
export function dibujarBanner(piezas, subs) {
  const lienzo = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const c = lienzo(2048, 1152), g = c.getContext("2d"), b = lienzo(W, H), t = b.getContext("2d");
  t.fillStyle = "#fff"; t.fillRect(0, 0, W, H);
  const hasta = W * Math.max(0, Math.min(1, subs / META)), cx = hasta - RADIO;         // el naranja llega al porcentaje de verdad
  t.fillStyle = "rgb(255,159,0)"; t.beginPath(); if (cx > 0) t.rect(0, 0, cx, H);
  t.ellipse(cx, H / 2, RADIO, H / 2 + 0.5, 0, 0, Math.PI * 2); t.fill();
  t.globalAlpha = 26 / 255; t.drawImage(piezas.rayas, 14, 0); t.globalAlpha = 1;
  // letra a letra, con el espaciado y el kerning de su texto
  t.font = EM + "px LilitaBanner"; t.textBaseline = "alphabetic"; t.lineJoin = "round"; t.lineWidth = BORDE * 2; t.strokeStyle = "#000";
  const letras = [...conPuntos(subs)].map(x => [x, "rgb(255,156,0)"]).concat([["/", "#fff"]], [...conPuntos(META)].map(x => [x, "rgb(48,255,0)"]));
  const ancho = (s) => t.measureText(s).width; let x = 0;
  const pos = letras.map(([l], i) => { const a = x, s = letras[i + 1] ? letras[i + 1][0] : ""; x += (s ? ancho(l + s) - ancho(s) : ancho(l)) + TRACKING * EM; return a; });
  const x0 = CENTRO - x / 2;
  letras.forEach(([l], i) => t.strokeText(l, x0 + pos[i], BASE));
  letras.forEach(([l, col], i) => { t.fillStyle = col; t.fillText(l, x0 + pos[i], BASE); });
  t.globalCompositeOperation = "destination-in"; t.drawImage(piezas.barra, 0, 0);
  g.drawImage(piezas.fondo, 0, 0); g.drawImage(b, X, Y);
  return c;
}

/** El número de hoy. YouTube a las apps solo les da el redondeado (34.300): se parte del último exacto que dijo él y se suman las altas y
 *  se restan las bajas de los días siguientes. El redondeado manda: el resultado nunca se sale de su centena (34.300-34.399).
 *  base = { fecha: "2026-12-29", subs: 34340 }; dias = [[fecha, altas, bajas]…] */
export function calcularSubs(base, dias, redondeado) {
  let n = base.subs, hasta = base.fecha;
  for (const [f, altas, bajas] of dias || []) if (f > base.fecha) { n += (+altas || 0) - (+bajas || 0); if (f > hasta) hasta = f; }
  if (redondeado > 0) { const paso = 10 ** Math.max(0, String(redondeado).length - 3); n = Math.max(redondeado, Math.min(redondeado + paso - 1, n)); }
  return { subs: n, hasta };
}
