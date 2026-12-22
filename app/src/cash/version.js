/* La versión propia de RandomCash (22-12; desde el 10-12 él quiere «dividir las versiones de cada apartado»). Reglas X.Y.Z como
 * en el Studio: X = cambio muy grande, Y = algo nuevo, Z = retocar o arreglar. La del paquete (`package.json`) sigue siendo la del
 * Studio, que es quien lo publica. Cada vez que cambie algo de RandomCash se suma aquí (la más nueva arriba). */
export const HISTORIAL = [
  { v: "1.3.0", studio: "4.182.0", fecha: "22-12", que: "Reportar un problema o una idea: te contesta Maggi en unos minutos y, si pregunta algo, le respondes ahí mismo. Lo que hay que arreglar o añadir se queda apuntado para Manu. Está en Ajustes; lo que escribes ahí no va cifrado con el PIN." },
  { v: "1.2.0", studio: "ronda del 22-12", fecha: "22-12", que: "Diseñado para el móvil: apuntar un gasto con una mano (teclado propio, tus categorías más usadas, repetir uno de siempre y «Deshacer»), el mes de un vistazo en Inicio, movimientos en lista, ficha para cambiar la categoría de un toque, barra de abajo con el + en el centro y «Más», y «Guardar» siempre a la vista aunque salga el teclado. En el PC, igual que estaba" },
  { v: "1.1.1", studio: "ronda del 22-12", fecha: "22-12", que: "Las ventanas ya no se cierran al pulsar fuera (se perdía lo escrito): solo con la ✕, que se queda siempre a la vista, o «Cancelar»" },
  { v: "1.1.0", studio: "ronda del 22-12", fecha: "22-12", que: "Revisión entera: el móvil y el PC a la vez ya no doblan los movimientos ni se pisan cambios, renovar el permiso del BBVA no duplica la cuenta, el Excel no repite lo que ya leyó el banco, lo borrado no vuelve, 12.50 con el punto del PC son 12,50 €, el PIN nuevo no se deshace desde otro equipo y copia de seguridad (10 días y en archivo)" },
  { v: "1.0.0", studio: "4.32.4", fecha: "1-12", que: "Punto de partida: todo lo anterior salió dentro de las versiones del Studio (manuales/randomcash.md)" },
];
export const VERSION_CASH = HISTORIAL[0].v;
