# RandomEditor → subtítulos

**Qué hace:** genera los subtítulos del vídeo (Whisper y, si quieres, la IA) en una pista `subtitulos`. Cada tarjeta es una frase con sus palabras. La plantilla da el estilo y la animación.

## Modelo
- La pista es `{tipo:"subtitulos", plantilla, estilo, clips}`. `estilo` es lo que cambias encima de la plantilla (color, tam, x, y, contorno, sombra, cursiva, fuente), en unidades de CapCut: x e y van de -1 a 1, con y hacia arriba.
- Cada tarjeta es `{tipo:"sub", en, desde, hasta, texto, palabras:[[t, t2, palabra, color?]], pos?}`.
- **`pos` = {x, y, tam}** (19/11) es el sitio propio de una tarjeta, encima del estilo de la pista. Sin `pos`, la tarjeta va «como todos».

## Archivos
- `src/editor/Subtitulos.jsx`:
  - `estiloPx` pasa de unidades de CapCut a píxeles (la misma calibración que el exportado).
  - `plantillaDe` y `estiloTarjeta(pl, c)`.
  - `CapaSubtitulos`: el visor. Pinta fotograma a fotograma con `reloj.oir`. Al arrastrar: sin elegir esa tarjeta se mueven TODAS (`pista.estilo.x/y`, y las que tienen `pos` se desplazan lo mismo); si está elegida, solo las elegidas (su `pos`). Imán al centro.
  - `PanelSubtitulos`: la pestaña con las plantillas, el estilo de todas (Horizontal, Altura…) y «Todas a este sitio».
  - `InspectorSub`: el texto, el color por palabra, el sitio y tamaño propios (Como todos) y (4.23) «Guardar como plantilla» desde esa tarjeta.
- `src/editor/RandomEditor.jsx`:
  - `copiarAtributos` y `pegarAtributos` (Ctrl+Alt+C / Ctrl+Alt+V, el clic derecho y, desde la 4.23, el recuadro de Propiedades: ver `randomeditor-atributos-mascaras.md`). Con una tarjeta de subtítulo copian y pegan `pos`.
  - Aquí se monta `InspectorSub` (onPos).
  - `generarSubs` lanza `redsubs`.
- Vista.jsx monta `CapaSubtitulos` con sel, onElegir y onGesto.
- Exportado: `RandomClon/clon/subtitulos.py` → `capas()`. Cada tarjeta usa `{**estilo, **pos}` para su centro y su tamaño.

## Pruebas
Modo de pruebas con STUDIO_CAPTURA, STUDIO_EDITOR=1, **STUDIO_SEP="¦"** (si no, el JS se parte por las comas) y STUDIO_PESTANAS="$<js>". El JS mete la pista con `__redPrueba.gesto("inicio"|"durante"|"fin")` y lee `__redPrueba.p()`. Ejemplo: scratchpad `prueba_subs.js`.

## Plantillas propias
«Guardar como plantilla» (clon.py redsubsguardar → `subtitulos.guardar_plantilla`) guarda `pista.estilo` (sitio común x/y incluido) con el nombre que él ponga, por ejemplo «Shorts arriba». Los `pos` de cada tarjeta NO van en la plantilla.

### 4.23 (30-11): guardar el estilo de verdad
Él ajustó UN subtítulo (altura y tamaño: eso va a la `pos` de la tarjeta) y no pudo guardarlo: el botón solo salía en la
pestaña Subtítulos y solo si `pista.estilo` tenía cambios. Ahora:
- `guardarPlantillaSubs(nombre, extra, idTarjeta)` en RandomEditor: plantilla = `pista.estilo` + (si se guarda desde una
  tarjeta) su `pos`. Queda ELEGIDA (`setSubsPid`): la pista pasa a ella con `estilo:{}`, esa tarjeta pierde su `pos` (ya es
  la de todos) y los próximos subtítulos se generan así. Mismo nombre = reemplaza (id `p_<nombre>`).
- «Guardar como plantilla» sale siempre que haya subtítulos (pestaña Subtítulos) y en el inspector de una tarjeta.
- La tarjeta de la plantilla elegida dice «Predeterminada». Las plantillas viven en `_trabajo/random_editor/plantillas_subs.json`
  de cada equipo (las escribe `clon.py redsubsguardar`).

### 4.25 (30-11): elegir la pista que se escucha
Él: su cara y su voz van en V2 y el fondo en V1 (la principal). En la pestaña Subtítulos, «Escuchar la pista» (vídeo o audio
con clips; la principal siempre sale). Se guarda en el PROYECTO como `p.subs_pista` (sin él, la principal). En RandomEditor:
`pistaEscuchada`, `etiquetaPista`, `pistasEscuchables` (memorizada por firma para no repintar la Biblioteca). En
`clon/subtitulos.py` › `transcribir`: usa `p["subs_pista"]`; si no, la de id `v1` (antes cogía la PRIMERA pista de vídeo de
la lista, que podía ser una vacía de encima y daba «la pista principal está vacía»). Los cortes de las tarjetas salen de los
clips de esa pista.

### 4.26 (30-11): se escucha EL MONTAJE (sin huecos)
Él: «los subtítulos eran lo más fuerte y ahora dejan muchos huecos». Causa: `palabras_de` transcribía el ARCHIVO entero (un
directo de 2,5 min) y luego recortaba por clips; Whisper (con VAD) se saltaba frases enteras de los trozos usados (en su
«RandomVerso - Actualización V0.2»: 56 palabras de 90). Ahora `clon/subtitulos.py` › `_palabras_montaje`: si la pista
escuchada dura ≤ 10 min, ffmpeg monta su sonido como suena en la línea de tiempo (atrim + velocidad + adelay + amix; sin los
clips silenciados, salvo que lo estén todos) y Whisper escucha eso: las palabras salen ya en tiempo de la línea de tiempo.
Caché `transcripciones/montaje_<md5>.json` por montaje (cambiar un corte = volver a escuchar, unos segundos en un Short).
Pistas de más de 10 min: como antes (archivo a archivo).

### Editor 1.1.0 / Studio 4.132.0 (15-12): escuchar varias pistas o todas
Él: «en el V1 tengo el audio normal y en el V2 voz en off; quiero que los subtítulos salgan de los dos». En el panel,
«Escuchar»: casilla «Todas las pistas con sonido» y una casilla por pista (vídeo o audio con clips). `p.subs_pista` = un id,
una lista de ids o `"*"`; sin nada, la principal. RandomEditor: `pistasEscuchadas`, `idsOir`, `oirActual` (memorizado).
`clon/subtitulos.py` › `transcribir`: junta los clips de todas las elegidas (con `"*"`, las que no están mudas y tienen
clips con sonido) y `_palabras_montaje` los escucha JUNTOS, montados como suenan (los silenciados no cuentan), en una sola
pasada; los cortes de las tarjetas son los de todas. Más de 10 min de línea de tiempo: archivo a archivo, como antes.
Versión propia del editor: `src/editor/version.js` (se ve junto a «RandomEditor», arriba a la izquierda).
