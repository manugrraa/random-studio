# Compatibilidad con el móvil (4.49.0)

Él, el 6-12: «tienes que reconfigurar todo el Random Studio para móvil, porque si no, este tipo de cosas fallan». El caso que lo
destapó: en Brutos, «Editar en el RandomEditor» no hacía nada en el móvil.

La web del móvil (GitHub Pages) y el escritorio (Electron) son **el mismo código**. La diferencia es `window.studioFS`: en
el PC existe (archivos, ffmpeg, el clon, la cola…); en el móvil es `undefined`. Todo lo que lo use sin comprobarlo falla
en el móvil.

## Las tres redes de seguridad

1. **`src/red_movil.js`** (la pone `main.jsx` al arrancar, solo sin `studioFS`). Escucha `error` y `unhandledrejection`.
   Si el fallo es una función del escritorio, enseña el toast «Esto solo se puede hacer en el PC (RandomStudio de
   escritorio)» en vez de quedarse mudo. También lo apunta en `localStorage.rs_movil_fallos` (los últimos 30).
   - Reconoce el fallo por el nombre de la función. `vite.config.mjs` saca la lista de `electron/preload.cjs` y la mete
     como `__API_PC__`.
   - Entiende los mensajes de Chrome/Android (`reading 'x'`), Safari/iPhone (`evaluating '…x'`) y Firefox
     (`studioFS is undefined`).
2. **`src/proteger_vista.jsx`** (`ProtegerVista`). Envuelve cada apartado y la ficha del vídeo en `Principal.jsx`. Si un
   apartado revienta al pintarse, solo ese apartado enseña el aviso con «Reintentar», y el resto de la app sigue.
   - Antes se quedaba en blanco la app entera.
   - Los fallos se apuntan en `localStorage.rs_vista_fallos`.
3. **`soloPC: true` en las pestañas** (`Principal.jsx`, `todasTabs`). En el móvil no salen: directos, clips, ranking,
   convertidor y randomchat. Si la vista guardada es una de esas, salta a la primera que haya.

Para ver qué ha fallado en un móvil concreto, abre la consola y mira `localStorage.rs_movil_fallos` y `rs_vista_fallos`.

## Reglas para el código nuevo (OBLIGATORIAS)

- **Ventanas por encima de la barra de abajo.** La barra del móvil (`.nav-movil`) va en `z-index: 800`. Toda ventana u hoja que se abra encima tiene que ir por encima (900 o más; `.rs-visor` ya se pone en 1000), con `padding-bottom: calc(16px + env(safe-area-inset-bottom))`. El 19-12 la de «Idea nueva» (z 200) dejaba los botones de guardar debajo de la barra (4.165.1).
- **Nunca llamar a `window.studioFS.x` sin comprobarlo.** Usa `const f = window.studioFS; if (!f || !f.x) …`. En el
  móvil, o se esconde el botón (`{window.studioFS && …}`) o se hace otra cosa con sentido. Ejemplo: Brutos → «Editar»
  abre el RandomEditor del móvil con el evento `rs-editor-movil`.
- **Nada de `fileUrl(ruta)` ni de rutas del disco en el móvil.** Las miniaturas y los vídeos del PC no existen allí.
  Hay que esconderlos o usar lo que haya en la nube.
- **Nada solo con el ratón.** Todo lo que se arrastra necesita una alternativa:
  - el arrastre táctil `touchDrag` de `base.jsx` (`onTouchStart/onTouchMove/onTouchEnd`);
  - o un botón;
  - o la ficha.

  Lo que solo sale con `:hover` tiene que verse siempre con `@media (hover: none)`. El doble clic necesita su botón.
- **Objetivos de toque de al menos 36 px.** En el móvil, la clase `rs-toque` los agranda.
- **Textos que piden arrastrar o usar el teclado:** usar `hint-desktop` / `hint-touch`, o cambiar el texto si no hay
  `studioFS`.
- **`window.open` antes de cualquier `await`.** Si no, Safari lo bloquea. Ejemplo: conectar Instagram/TikTok en
  `redes.jsx`.
- **Descargas en el iPhone:** `<a download>` con un blob no funciona bien. Usar `navigator.share({files})` cuando
  `navigator.canShare` lo permita; así está «Exportar datos» en Configuración.
- **Anchos:** nada de filas `flex` sin `flexWrap` con anchos fijos que sumen más de 393 px. Comprobar
  `document.documentElement.scrollWidth === innerWidth` en cada apartado.
- **Cada función nueva se prueba en el móvil** antes de publicar: vite con `?diseno=1` y el visor a 393×852.

## Lo que se arregló en la 4.49.0

- **Brutos:** «Editar» abre el editor del móvil, y si faltan los vídeos se los pide al PC (4.48.1). «Ver vídeo», «Abrir
  carpeta», las miniaturas del disco y «Subir a Drive» quedan solo para el PC.
- **RandomHistorias:** «Elegir miniatura del Short» queda solo en el PC.
- **Redes:**
  - La portada se elige desde el móvil: el navegador la reduce a JPEG de menos de 1,9 MB y se sube directa.
  - El fotograma del vídeo solo se elige en el PC.
  - Programar un vídeo del PC avisa.
  - La bandeja va encima y a todo el ancho, y el texto ya no pide arrastrar.
- **Estadísticas:** la cabecera se salía por la derecha.
- **Tablero (Ideas y tablero):**
  - Las columnas van una debajo de otra; antes, con el dedo, no se llegaba a las de la derecha.
  - Soltar encima de otra tarjeta adopta su columna y ya no copia ni borra la fecha.
- **Calendario en vista Mes:** los vídeos se mueven manteniendo pulsado, como en Semana.
- **Aviso de tareas vencidas:** ya no tapa la barra de abajo.
- **YouTube:** formato, fecha y estado bajan a una segunda línea; el título se quedaba en 0 px.
- **Perfiles:** el lápiz (foto y nombre) se ve siempre en pantallas táctiles.
- **Tareas:**
  - Deslizar a la derecha pide confirmar y necesita más recorrido; se borraba sin querer.
  - Los iconos de urgente, editar y borrar tienen un área de toque mayor.
- **Checklists:** el ✕ tiene un área de toque mayor.
- **Administración:** las cabeceras de las secciones se parten en dos líneas en vez de salirse.
- **Configuración:**
  - «Exportar datos» comparte el archivo en el móvil.
  - «Atajos de teclado» no sale en pantallas táctiles.
- **Búsqueda global:** en el móvil hay una lupa en la cabecera que abre el buscador a todo el ancho y saca el teclado en
  el mismo toque.
- **Textos que pedían arrastrar o usar el teclado:** corregidos en Apartados y Programar historias.

## Lo que sigue siendo del PC (a propósito)

- Exportar vídeos.
- Montar con el clon.
- La cola y la descarga de Drive.
- Directos, clips, ranking, convertidor y RandomChat.
- Elegir un fotograma como portada.
- Programar en redes un vídeo que está en el disco del PC.

## Pantallas a pantalla completa: nada fijo encima del contenido (4.109.0, 12-12)
La pantalla de perfiles tenía el logo y el pie con `position: fixed` y el bloque centrado con `justify-content: center`.
En el iPhone, donde no cabe, el título quedaba bajo la hora, el logo tapaba el subtítulo y el pie tapaba «Añadir cuenta».
Regla: en una pantalla que puede no caber, cabecera y pie van EN EL FLUJO y el bloque se centra con `margin: auto 0`
(si no cabe, se hace scroll y nada se pisa). Y los efectos `:hover` que mueven cosas, solo dentro de
`@media (hover: hover)`: en el móvil el último toque deja el hover puesto y la tarjeta se queda levantada.

## Cabecera y menú (15-12, 4.128.0-4.129.0)
- Cabecera: perfil a la izquierda (`CabeceraPerfilMovil`, toca = cambiar de perfil) y lupa + ☰ a la derecha. Lo que se
  añada a la cabecera de una vista va en el portal `rs-acciones`, que en el móvil baja a su propia fila.
- El ☰ usa `ListaAgrupada` (los mismos grupos desplegables que la barra del PC).

## Pantallas propias para el móvil (22-12, 4.178.0)
Él: «que diseñes también todo para móvil, concretamente… a veces lo que está diseñado por ordenador no queda tan bien, aunque sea
responsive». Desde aquí, encoger la pantalla del PC no vale: si en el PC se arrastra, son columnas o es una ventana, en el móvil se
piensa otra cosa.
- **`src/movil/`**: `piezas.jsx` (`useMovil()`, `Hoja`, `FilaVideo`, `MenuVideo`), `calendario.jsx` (`CalendarioMovil` y `TableroMovil`),
  `tareas.jsx`, `inicio.jsx` y `movil.css`. `Principal.jsx` elige con `useMovil()` (760 px); los datos y las acciones son los mismos.
- **Medidas:** lo que se toca, 44 px; lo que se lee, 12 px o más; los campos, 16 px (con menos, el iPhone amplía la página y se queda así).
- **Decidir algo = `Hoja`** desde abajo. Si se escribe dentro, `edita` (no se cierra al tocar fuera; sí con la X o bajándola).
- **Mover un vídeo de día o de estado:** los tres puntos de su fila. Nada depende de arrastrar.
- **La ficha del vídeo** (`.vm-*`) va a pantalla completa con «Guardar» fijo abajo.
- **Reglas globales de `movil.css`: siempre con `.app-shell` delante.** Las otras apps van en el mismo paquete y tienen sus tamaños.
- **Comprobarlo:** vite con `?diseno=1&datos=1&perfil=rderandom` mete un canal entero de mentira (`src/diseno_falsa.js`). Con WebKit
  (`Herramientas/playwright`), que es el motor del iPhone.
