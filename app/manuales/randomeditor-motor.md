# RandomEditor: guardar, cambios, sonido y exportar

Lo que hay por debajo del editor. Repaso completo del 22-12 (RandomEditor 1.19.0). Los subtítulos, los atributos y el móvil
tienen su propio manual.

## Un cambio, de principio a fin (`src/editor/modelo.js › aplicarCambio`)
Todo cambio pasa por aquí, en el PC, en el móvil y en lo que el PC hace para el móvil (`editor_movil/tareas_pc.js › normal`):
orden de la principal magnética → rejilla de fotogramas → `enlazar` → `subsSiguen` → `conectar` → rejilla → `seguirVoz`.
- **No copiar esta cadena en otra pantalla.** La del móvil se había quedado atrás: «Quitar antes/después» recortaba el vídeo y
  no su cámara (35 de 35 casos con sus proyectos).
- El orden va ANTES de la rejilla: al revés, duplicar o soltar un clip justo en un corte lo ponía detrás del siguiente.
- `alAbrir(proyecto)`: el mismo camino al abrir en el PC y en el móvil (normalizar, rejilla, enlazar la cámara de RDeRandom).
- `quitarTramos` (guion, muletillas) y `quitarAire` quitan el trozo de TODAS las pistas: la cámara enlazada se va con su vídeo,
  los rótulos se acortan y lo de detrás se corre. Con «Conectados» apagado, `mover: false`.
- `pegar`: la copia de un clip enlazado va con la copia de su pareja. Copiar y duplicar cogen siempre la pareja.

## Guardar (`RandomEditor.jsx › guardar`)
- Autoguardado cada 10 s y al cerrar. De uno en uno. Solo queda «guardado» si no se ha tocado nada mientras se escribía.
- `enDisco` = el nombre con el que está guardado. Con otro nombre se mira antes si ya existe: el autoguardado NO pisa otro
  proyecto (lo dice una vez) y Guardar pregunta. Mientras se escribe el nombre no se autoguarda.
- Sin nombre, o con un clip abierto: borrador en `localStorage.red_borradores` (4 como mucho, 30 días). Al abrir el editor sale
  «Hay trabajo sin guardar» con Recuperar, Luego y Borrarlo.
- Editado a la vez aquí y en el móvil: lo del móvil se aparta en «<nombre> (móvil)» antes del siguiente autoguardado.
- Subtítulos que terminan con otro proyecto abierto: se ponen en el suyo (`claveProy`, `tareaDe`, `subsAOtro`).
- Guardados anteriores: `registro/<proyecto>/<fecha>.json`. `clon.py redversiones PROYECTO [ID]` los lista o devuelve uno, y
  salen en el menú Historial. Hace falta «redversiones» en `CONSULTAS` (`electron/main.cjs`); sin él, el apartado no sale.

## El sonido del visor (`motorAudio.js`, `electron/audio.cjs`)
- Trozos de 30 s (unos 11 MB cada uno). En memoria, 36 como mucho en el PC y 16 en el móvil: se sueltan los menos usados. Se
  programan los 75 s que vienen y se repone cada 5 s. Con una hora de sonido: de 121 trozos (1,4 GB) a 32.
- Un trozo que dio error se vuelve a pedir a los 4 s (un clip que aún se estaba bajando de Drive se quedaba mudo).
- La caché del disco quita sola lo que no se usa en 30 días, y los proxies, en 45.

## Exportar (`RandomClon/clon/random_editor.py › comando_exportar`)
- **Todo lo que va encima se cuenta en FOTOGRAMAS** (`_tramo`, `_colocada`). Con segundos de tres decimales
  (`between(t,2.167,…)`) el fotograma del corte se quedaba sin la capa y asomaba el fondo: 8 de 16 cortes de un Short suyo.
  Nunca volver a poner segundos redondeados en un `enable` ni en un `setpts` (que además trunca: usar `round(...)`).
- Un hueco de un solo fotograma cuenta. Si falta un archivo, se dice cuál.
- El vídeo lo codifica la gráfica (`_cod_final`: h264_nvenc p7 cq 22). Medido: 5 veces más rápido que x264 medium crf 18 y con
  más calidad (VMAF 95,3 frente a 94,0); pesa un 60 % más. Si la gráfica falla, se repite con x264. `CLON_SIN_GRAFICA=1` lo fuerza.
- Prueba: `probar_sistema.py`, las de «22-12».

## Pruebas
- Las órdenes de prueba usan `RANDOMCLON_DIR` (un clon de mentira) y `STUDIO_CAPTURA`. Desde el 22-12 también lo respeta
  `movil.cjs`; antes, `movilEscribir` escribía en los proyectos de verdad. **Ojo:** `clonkit.cjs` y lo que lo usa (la cola,
  `proyecto_viaje.cjs`) siguen yendo a la carpeta real.
- Repaso del modelo: abrir copias de todos los proyectos, aplicar cortes, borrados, aire y duplicados al azar, y mirar que nada
  se pise, que las parejas sigan cuadradas y que abrir dos veces dé lo mismo.

## Exportar no se puede quedar colgado (25-12)
Él: «se ha quedado pillado el vídeo de hoy al exportarse y no acaba» («Suscriptores reales», 11 s, 65 entradas).
- **Qué era:** ffmpeg 9 se bloqueaba (1.293 hilos esperándose, 0 de procesador). Pasaba con la gráfica, con x264 y con un ffmpeg más
  nuevo: el reparto entre muchas entradas `-i` y el gráfico se cruza.
- **Ahora** (`clon/random_editor.py`, `dos_pasos`): la imagen y el sonido van en dos órdenes a la vez y se juntan sin recodificar la
  imagen. En la de la imagen, los vídeos y PNG se leen dentro del gráfico (`movie=`, `_como_movie`). Siguen como `-i` los girados (iPhone),
  los que no empiezan en 0 y los `.webm`.
- **Vigilante** (`_lanzar`, `ATASCO` = 60 s sin gastar procesador): lo cierra, lo reintenta una vez con un hilo y, si no, da un error.
- **Ojo:** `movie` pone las imágenes a 1/25 s. Hay que poner `settb=1/fps` ANTES de `setpts=N`; sin eso salía un fotograma en negro en
  un corte y las palabras llegaban tarde (le pasaba también al modo corto).
- El concat de imagen+sonido juntos metía 0,33 ms de más por cada hueco de un fotograma y las capas salían un fotograma tarde; ya no.
- Comparado con el método antiguo: «Fallos Sniper», idéntico (1.536 fotogramas y sonido). Pruebas: `probar_atasco`.
