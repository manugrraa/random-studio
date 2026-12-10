/* (10-12) Él: «debemos ir dividiendo las versiones de cada apartado del RandomStudio… RandomFood ahora mismo lo estamos
 * soportando dentro del servidor de RandomStudio, pero es totalmente aparte… ahora mismo estamos en la versión 0 y el
 * número de actualizaciones que le hayamos metido, siguiendo las reglas que seguimos para actualizar en RandomStudio».
 * Las reglas (X.Y.Z): X = cambio muy grande (rehacer la app), Y = algo nuevo (integración o apartado nuevo),
 * Z = retocar o arreglar algo que ya existe. Esta es la versión de RandomFood; la del paquete (`package.json`) sigue
 * siendo la del Studio, que es quien lo publica. Cada vez que se publique algo de RandomFood, se suma aquí y en el
 * historial (la más nueva arriba). `studio` = la versión del Studio con la que salió. */
export const HISTORIAL = [
  { v: "0.19.0", studio: "4.87.0", fecha: "10-12", que: "Análisis de seguridad y pruebas: contraseñas fáciles no valen, al cambiarla se cierran los otros móviles, límites contra el spam (comentarios, avisos, publicaciones, grupos), textos raros limpios (invisibles, zalgo, letras que dan la vuelta) y nombres largos o en árabe que ya no rompen la pantalla, y más contraste para los textos grises" },
  { v: "0.18.3", studio: "4.86.3", fecha: "10-12", que: "Los miembros también pueden seguir su propio grupo («Seguir el grupo» en la ficha): sus fotos salen en «Siguiendo»" },
  { v: "0.18.2", studio: "4.86.2", fecha: "10-12", que: "«Nombre · Siguiendo» con el mismo hueco a los dos lados del punto (también en «subido por @x · Seguir» de los grupos)" },
  { v: "0.18.1", studio: "4.86.1", fecha: "10-12", que: "«Hecho por» también en lo del supermercado. En las tarjetas, si ya la sigues pone «Siguiendo» escrito (no es botón); dejar de seguir, desde su perfil" },
  { v: "0.18.0", studio: "4.86.0", fecha: "10-12", que: "Grupos privados como cuentas: se pide seguirlos y lo aceptan los del grupo; de fuera solo se ve que es privado, la foto, los miembros, los seguidores y la media. Botón «Seguir» junto al nombre en las publicaciones" },
  { v: "0.17.3", studio: "4.85.3", fecha: "10-12", que: "El color del pelo ya cambia en todos los peinados (antes 32 se quedaban siempre negros)" },
  { v: "0.17.2", studio: "4.85.2", fecha: "10-12", que: "Instalar en Android: el identificador de la app ya es el que pide Chrome y, al darle a «Instalar», explica dónde sale el icono (y el permiso de Xiaomi)" },
  { v: "0.17.1", studio: "4.85.1", fecha: "10-12", que: "Arreglado: en Inicio salía «Supabase 400… timestamp» (la lista de «Para ti» iba en el sitio de la fecha de cargar más)" },
  { v: "0.17.0", studio: "4.85.0", fecha: "10-12", que: "Entrar y crear la cuenta con usuario y contraseña, sin Google (el móvil la guarda), el logo nuevo en la pantalla de entrar y «Para ti» con lo más reciente primero y otro orden cada vez que actualizas" },
  { v: "0.16.1", studio: "4.84.1", fecha: "10-12", que: "Arreglado: en «Súper», tocar Mercadona (o «Poner» con otro súper) no lo dejaba puesto en el iPhone" },
  { v: "0.16.0", studio: "4.84.0", fecha: "10-12", que: "Seguir grupos públicos (con miembros y seguidores), elegir quién puntúa cada publicación de un grupo, la descripción abre la publicación, X a la derecha en las fotos y «Súper» solo con el nombre del súper" },
  { v: "0.15.0", studio: "4.83.0", fecha: "10-12", que: "Tipo «Súper» (comprada en el supermercado, con las cadenas y los súper de tu alrededor) y al subir, «Mi perfil» marcado y los grupos con su color y su foto" },
  { v: "0.14.0", studio: "4.82.0", fecha: "10-12", que: "Estilo nuevo «Mezcla»: barra de abajo flotante con la pestaña iluminada entera, botones en pastilla, pestañas de cristal y ventanas opacas" },
  { v: "0.13.1", studio: "4.81.0", fecha: "10-12", que: "Fotos de grupo en armonía (hasta 4 caras, la fila de atrás por encima y sin cortes)" },
  { v: "0.13.0", studio: "4.80.0", fecha: "10-12", que: "Páginas de etiquetas, «Ya lo has visto todo», enlace con la foto del plato, zoom en las fotos, desglose de la nota y avisos a pantalla completa" },
  { v: "0.12.0", studio: "4.79.0", fecha: "10-12", que: "Modo admin, guardados con carpetas, tus me gusta, compartir, Para ti y Siguiendo, dado en Registro y pantalla de carga" },
  { v: "0.11.2", studio: "—", fecha: "10-12", que: "Iconos de la app cuadrados (cada móvil pone sus esquinas)" },
  { v: "0.11.1", studio: "4.78.0", fecha: "10-12", que: "Logo nuevo e imagen de invitación" },
  { v: "0.11.0", studio: "4.77.0", fecha: "10-12", que: "Publicaciones fijadas en el perfil, vistazo al mantener pulsado y avatares sin raya" },
  { v: "0.10.0", studio: "4.76.0", fecha: "10-12", que: "Plato combinado y ubicación bajo el usuario" },
  { v: "0.9.4", studio: "4.75.1", fecha: "10-12", que: "Barra de abajo sin cortarse en el icono del iPhone" },
  { v: "0.9.3", studio: "4.75.0", fecha: "10-12", que: "Avatares centrados y simétricos, «Editar avatar» y tu nota en los perfiles" },
  { v: "0.9.2", studio: "4.74.1", fecha: "9-12", que: "Barra de abajo pegada al borde y cruz del visor de fotos" },
  { v: "0.9.1", studio: "4.73.0", fecha: "9-12", que: "El icono de la pantalla de inicio entra sin contraseña" },
  { v: "0.9.0", studio: "4.72.0", fecha: "9-12", que: "Perfil con Publicaciones y Cocinado, menú ≡, base legal y denuncias" },
  { v: "0.8.0", studio: "4.71.0", fecha: "9-12", que: "Privacidad, seguir, ajustes, administradores de grupo, Inicio nuevo y filtro de fotos" },
  { v: "0.7.0", studio: "4.70.0", fecha: "9-12", que: "Instalar la app en Android y iPhone" },
  { v: "0.6.3", studio: "4.69.1", fecha: "9-12", que: "Nota a ciegas también en Ideas" },
  { v: "0.6.2", studio: "4.69.0", fecha: "9-12", que: "La campana ordenada en «Por responder» y «Avisos»" },
  { v: "0.6.1", studio: "4.68.1", fecha: "9-12", que: "«Hecho por» solo sale si la persona lo acepta" },
  { v: "0.6.0", studio: "4.68.0", fecha: "9-12", que: "«Hecho por» en las comidas de casa" },
  { v: "0.5.0", studio: "4.67.0", fecha: "9-12", que: "Avisos y notificaciones, invitaciones y grupos públicos o privados" },
  { v: "0.4.1", studio: "4.66.1", fecha: "9-12", que: "Insignia de verificado nueva" },
  { v: "0.4.0", studio: "4.66.0", fecha: "9-12", que: "Tirar para actualizar, me gusta y respuestas en comentarios, y reportes" },
  { v: "0.3.2", studio: "4.65.3", fecha: "8-12", que: "Cualquier administrador puede verificar" },
  { v: "0.3.1", studio: "4.65.2", fecha: "8-12", que: "La cabeza de los avatares siempre en el centro" },
  { v: "0.3.0", studio: "4.65.0", fecha: "8-12", que: "Mapa de sitios y «¿Cuánto coincidís?»" },
  { v: "0.2.0", studio: "4.64.0", fecha: "8-12", que: "Ideas y galería de avatares" },
  { v: "0.1.0", studio: "4.63.0", fecha: "8-12", que: "Primera versión: fotos, notas por criterios, grupos con media a ciegas" },
];
export const VERSION_FOOD = HISTORIAL[0].v;
