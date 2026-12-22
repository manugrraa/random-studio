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


## Dictar (17-12, RandomEditor 1.7.0, Studio 4.147.0)
Él: «que haya una opción para dictarlo… en el vídeo digo el guión pero a lo mejor no articulo y la transcripción no lo
entiende bien; lo repetiría articulando perfecto». Y: «que lo hicieras igual que el de Claude: por el contexto, al finalizar
el dictado, se recolocan bien».
- Botón **Dictar** (micro) en el inspector de un texto, de un subtítulo y de VARIOS subtítulos elegidos. Un clic graba y
  otro para (`editor/Dictar.jsx`, MediaRecorder opus). Solo en el PC: `window.studioFS.redDictado` guarda lo grabado en
  `_trabajo/random_editor/tmp/dictado_*.webm`.
- `clon.py reddictar RUTA CTX_JSON` lo pasa por Whisper large-v3, sin VAD y sin `initial_prompt`: con el texto de antes
  como pista se saltaba frases que sí dictó. Luego Claude (Sonnet) lo corrige con el contexto (lo que ponía antes y, en
  textos, lo que se oye en el vídeo en ese tramo). Solo toca palabras mal oídas y la puntuación. Si cambia el largo más de
  un 40 %, se queda lo de Whisper. Tarda unos 15 s. El audio se borra.
- Subtítulos: `M.textoParaSubs` quita signos y la mayúscula de inicio de frase (los nombres se quedan). Después
  `M.repartirDictado` hace que lo dictado mande: las palabras que coinciden (secuencia común más larga, sin tildes ni
  signos) heredan su momento exacto. Las nuevas se reparten entre las fijas, cada una va a la tarjeta de su tramo y una
  tarjeta vacía se quita. Textos: se cambia el texto entero (Ctrl+Z deshace).

## Al cortar, los subtítulos no pierden palabras (17-12, 1.7.0)
Él: «no quiero que borren nada: muchas veces al cortarlo se borran palabras que realmente sí se siguen diciendo»; y que se
imanten al corte. `M.subsSiguen`: la palabra cuyo instante del archivo se ha cortado ya no se borra. Se pega al borde del
trozo que queda más cerca, una detrás de otra, así que la tarjeta empieza justo donde el clip. Si dos tarjetas se pisan,
la de delante se encoge apretando sus palabras (`sinPisarSubs`) o, si ya no cabe, la de detrás se corre. En su proyecto
real, con Q, W, Ctrl+B, Supr y Shift+Supr: las 579 palabras siguen y no se pisa ninguna (`scratchpad/sim2.mjs`).

### Editor 1.14.0 / Studio 4.158.0 (18-12): los subtítulos siguen a SU voz
Él: «que los subtítulos se adapten a lo que dice la voz; si hay mucho lío y se va a hacer mal, prefiero que no». Ya existía
`subsSiguen` (17-12, otra sesión): mueve las tarjetas con los cortes de la PRINCIPAL, por la posición. Pero con la voz en V2
(su cámara) no las movía. Ahora:
- `clon/subtitulos.py` › `_con_fuente`: al generar, cada tarjeta lleva `fuente = {ruta, t, v}` (archivo, segundo del archivo
  donde empieza y velocidad del clip con el que más se solapa de los escuchados).
- `modelo.seguirVoz(antes, p)` (en `cambiar` y en cada paso de un arrastre, después de los conectados): coloca cada tarjeta
  donde suena hoy ese trozo (clips de cualquier pista de vídeo o audio con esa ruta; con varios, el más cercano). Si se
  recorta, quita las palabras que quedan fuera (margen 0,15 s, `MARGEN_VOZ`); si se parte y se separa, parte la tarjeta
  (`id_1`…); si no queda su voz, la tarjeta se va; con otra velocidad, escala sus palabras. Una tarjeta movida por el propio
  cambio (tú a mano, al pegar) y que no coincide con su voz se SUELTA (pierde `fuente`) y se queda.
- `subsSiguen` y `conectar` no tocan las tarjetas con `fuente` (las lleva seguirVoz). Las de antes (sin `fuente`) siguen igual.
- Casilla «Siguen a la voz al cortar o mover» en el panel (cuántas tarjetas van enlazadas); apagada = `p.subs_libres`.
- Prueba: `t_voz.mjs` (mover, recortar, partir, borrar, mover a mano, velocidad), `prueba_voz.mjs` en el editor y una
  generación real con la voz en V2 (scratchpad 18-12).

### «Editar» de una carpeta de montaje (Brutos) abre también sus clips
`brutos.jsx` › `DetalleCarpeta.editar`: con los clips en este PC, abre el proyecto montado con `{archivos, nombre, clips,
carpetaClips}` (como «Montar en el RandomEditor»): su proyecto tal cual y TODOS los clips de la carpeta en una carpeta de Clips
(la primera), para meter los que falten. `clipsDeCarpeta` (rutas, nombre, duración y miniatura) lo comparten los dos botones.

## La caja de escribir, lo primero (21-12, RandomEditor 1.18.1, Studio 4.167.1)
Él: «me gustaría que las cajas donde se escribe estén lo primero en el inspector y después las opciones de
transformación». En `InspectorSub` (Subtitulos.jsx) el texto de la tarjeta, «Dictar» y su ayuda van arriba, y debajo
«Sitio de este subtítulo» (horizontal, altura, tamaño), «Como todos» y «Guardar como plantilla»; las palabras con sus
colores, al final. En `InspectorTexto` ya era así. Probado con `prueba_insp.mjs` (caja a 102 px, sitio a 291 px).

## Cada palabra en su momento exacto (22-12, RandomEditor 1.19.0)
Whisper acierta qué se dice, pero reparte los tiempos a ojo. `clon/alinear.py` casa su texto con el sonido letra a letra
(alineación CTC) y corrige solo los tiempos: nunca cambia, quita ni añade una palabra. Va en el procesador, unos 6 s por minuto.

| Grabación | Fallos de más de 0,1 s, Whisper | Con la alineación |
|---|---|---|
| 1 (41 arranques de voz) | 27 % | 2 % |
| 2 (18) | 28 % | 6 % |
| 3 (36) | 35 % | 17 % |

- Modelo: jonatasgrosman/wav2vec2-large-xlsr-53-spanish (Apache 2.0), pasado a ONNX de 8 bits, en
  `Herramientas/alinear-voz` (355 MB). Sin él (otro equipo), salen los tiempos de Whisper como siempre. `RS_ALINEAR=0` lo apaga.
- Se usa en todo lo que pasa por `subtitulos._whisper`: el editor, lo pedido desde el móvil y los montajes.
- El sonido temporal lleva un nombre distinto cada vez: dos transcripciones a la vez se pisaban el archivo.
- Ninguna tarjeta empieza antes del segundo 0 y dos tarjetas no se montan al cortar.
