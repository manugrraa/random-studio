/* La versión propia del RandomEditor (15-12; desde el 10-12 él quiere «dividir las versiones de cada apartado del
 * RandomStudio»: Food, Cash, Editor, Feed, Fit…). Reglas X.Y.Z como en el Studio: X = cambio muy grande, Y = algo nuevo,
 * Z = retocar o arreglar. La del paquete (`package.json`) sigue siendo la del Studio, que es quien lo publica. Cada vez
 * que se publique algo del RandomEditor se suma aquí (la más nueva arriba); `studio` = la versión del Studio con la que salió. */
export const HISTORIAL = [
  { v: "1.3.0", studio: "4.136.0", fecha: "16-12", que: "Cada línea de tiempo elige su resolución (720p, 1080p, 1440p, 4K) y sus fps (24-60): de serie 1080p a 60 fps, y los vídeos del iPhone ya no la ponen en 4K ni en sus fps. «Igualar el volumen»: con varios clips elegidos, eliges uno de referencia y los demás suenan igual que él (medido, en LUFS); «−1 dB / +1 dB» los sube o baja a la vez. El volumen llega a +12 dB y se escribe en dB, también con la voz mejorada" },
  { v: "1.2.2", studio: "4.133.2", fecha: "15-12", que: "Exportar mucho más rápido: «Cumpleaños» pasó de 48 min a unos 5. La cámara lenta con flujo óptico se prepara aparte, a la vez y en caché (antes, clip tras clip y sobre el 4K del iPhone); cada trozo entra al archivo cerca de su sitio; la opacidad fija ya no va píxel a píxel; los clips con opacidad 0 no se procesan. Y los proyectos con vídeos del iPhone van a 60 fps (salían a 46)" },
  { v: "1.2.1", studio: "4.133.1", fecha: "15-12", que: "Arreglado: los clips de una pista ya no se van solos a una pista nueva al mover o recortar la principal (se pisaban milésimas con el de al lado). Si de verdad no caben, van a otra pista que tenga sitio antes de crear una" },
  { v: "1.2.0", studio: "4.133.0", fecha: "15-12", que: "Pestaña «Efectos» en cada clip: desenfoque (con botones rápidos), nitidez, viñeta, grano y voltear horizontal/vertical; se ven igual al exportar y se copian con «Copiar atributos». Los efectos de la Biblioteca (confeti, destellos…) ya no salen con fondo en el visor. Los subtítulos van siempre en la pista de arriba del todo" },
  { v: "1.1.0", studio: "4.132.0", fecha: "15-12", que: "Subtítulos: «Escuchar» varias pistas a la vez o «Todas las pistas con sonido» (p. ej. el audio normal en V1 y la voz en off en V2): se escuchan juntas, como suenan, en una sola pasada" },
  { v: "1.0.0", studio: "4.131.0", fecha: "15-12", que: "Punto de partida de la versión propia del RandomEditor: todo lo anterior salió dentro de las versiones del Studio (manuales randomeditor-*.md)" },
];
export const VERSION_EDITOR = HISTORIAL[0].v;
