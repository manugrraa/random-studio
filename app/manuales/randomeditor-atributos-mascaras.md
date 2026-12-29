# RandomEditor → atributos, máscaras y predefinidas

**Qué hace (en sus palabras, 30-11):** «copiar todos los atributos de un clip y pegarlos de una vez en varios»; «las
herramientas de la máscara tienen que ser perfectas»; «guardar una máscara como predefinida y en otros vídeos aplicarla
con un clic»; «los textos y subtítulos predefinidos tienen que poder guardarse y reutilizarse».
Caso real: vídeos verticales con su cámara recortada arriba (máscara en la capa de encima) y vídeos de RandomVerso debajo.

## Copiar y pegar atributos (4.23)
- `src/editor/Atributos.jsx`: `APARTADOS` por clase (`clip`, `texto`, `sub`), `copiarDe(c)` (copia el clip entero y anota
  qué apartados tienen algo: `con`), `pegarEn(c, pa, ids)` (solo los apartados `ids`; lo que en el original está de serie
  se borra en el destino, así sirve para quitar), `PanelAtributos` (el recuadro de Propiedades).
- Apartados de un clip: Posición/tamaño/giro (`transform` + kf escala/x/y/rot/opacidad), Máscara, Color y filtro, Efecto
  de entrada, Volumen/fundidos/silencio (+ kf vol), Mejora de voz, Velocidad (desmarcada de serie: cambia lo que dura).
  Texto: Sitio y tamaño · Fuente/color/contorno/sombras (todo lo demás del estilo) · Animación. Subtítulo: su `pos`.
- `RandomEditor.jsx`: `copiarAtributos` (botón «Copiar atributos» arriba del inspector, Ctrl+Alt+C, clic derecho),
  `pegarAtributos(solo, enPista, ids)` (botón «Pegar en N elegidos», «Toda su pista», Ctrl+Alt+V; Ctrl+Alt+Shift+V = solo
  sitio y tamaño), `marcadosAtrib` (los apartados marcados), `destinosAtrib`. El clip de origen nunca se pisa.

## Máscaras (4.23)
- `src/editor/Mascara.jsx`. El contorno sigue saliendo de `contorno()` = `clon/mascara.py` (no se añadieron campos: lo
  que se ve es lo que se exporta). Unidades: px del lienzo del clip; `x`,`y` desde el centro; la libre guarda `puntos`
  desde el centro.
- `EditorMascara` (visor): asas en 4 lados y 4 esquinas (el lado de enfrente fijo), asa de giro (se pasa abajo si arriba
  no cabe), etiqueta ancho × alto. Imán (`lineasIman`): bordes y centro del lienzo, del vídeo encajado (`natural`, lo pasa
  Vista), del lienzo final si el clip está movido/ampliado, y la línea cámara/juego 738 en vertical. Shift = fino (¼),
  Ctrl = desde el centro, Alt = sin imán. Sin giro, los bordes quedan SIEMPRE en píxeles enteros (el centro puede ir en ,5).
  Libre: clic mete el punto en el lado más cercano; los puntos se pegan a bordes y a los otros puntos; doble clic quita.
- `PanelMascara`: cada valor escrito (`Num`: Enter o al salir; ↑/↓ un paso, Shift ×10): Centro X/Y, Ancho, Alto y los
  cuatro BORDES absolutos (Izquierda/Derecha/Arriba/Abajo, desde arriba a la izquierda), puntos de la libre uno a uno,
  giro, redondeo, difuminado, invertir; «Centrar», «Todo el ancho», «Todo el alto».

## Predefinidas (4.23)
- Archivo: `<RandomClon>\_trabajo\random_editor\predefinidos.json` = `{ mascaras:[…], textos:[…] }`, por equipo (no viaja a
  la nube). `electron/main.cjs` (`red-predef-leer` / `red-predef-guardar`; si está roto se aparta como `.roto-<ts>.json`),
  `preload.cjs` (`redPredefLeer`, `redPredefGuardar`), `src/editor/predefinidos.js` (`usePredefinidos`, `ponerMascara`,
  `estiloTextoPara`). Cada una guarda el lienzo `W×H` en que se hizo y se escala a otro tamaño.
- **Máscara**: `{id, nombre, W, H, mascara, transform?}`. Se guarda en Propiedades › Máscara › «Guardar como predefinida»
  (con o sin «el sitio y el tamaño del clip»; mismo nombre = reemplaza). Se pone con un clic en «Tus máscaras» (arriba de
  la pestaña Máscara, o en el inspector con varios elegidos): `aplicarMascaraPredef` la pone en TODOS los clips de vídeo
  elegidos; con `transform`, también su escala/x/y/giro (y quita sus kf de posición).
- **Texto**: `{id, nombre, estilo, texto?, dur, W, H}`. Se guarda en el inspector del texto › «Textos predefinidos».
  Sale en Biblioteca › Texto (clic en + o arrastrar): `meterTexto("est:<id>")` mete su texto, su estilo y lo que dura.
  Antes (8/11) eran «Mis estilos» en el localStorage de la ventana y metían el NOMBRE como texto; se migran solos al
  archivo la primera vez (la copia vieja queda en `red_estilos_texto_migrados`).

## Capas, mover grupos entre pistas y el visor-lienzo (4.24)
Él (30-11): «el V más alto es el que se ve por encima»; «si tengo 10 elementos seleccionados no puedo moverlos para arriba
y para abajo»; «cuando la máscara se va por la derecha no puedes recuperarla: que todo el reproductor sea un lienzo».
- **Orden de capas = orden de la línea de tiempo, también la principal.** Su «RandomVerso - Actualización V0.2» tenía la
  pista del fondo DEBAJO de la principal (arrastrar un clip por debajo de la última pista crea una ahí) y el visor y la
  exportación pintaban siempre la principal al fondo. Ahora:
  - `Vista.jsx`: las capas de vídeo (la de la principal, `contV`, y las superpuestas) van en una caja con `isolation` y cada
    una con `zIndex` por su sitio en `proyecto.pistas` (`zDe`). Subtítulos y textos, siempre encima.
  - `clon/random_editor.py` › `comando_exportar`: si hay pistas de vídeo debajo de la principal, se pinta sobre negro de
    abajo arriba (las de debajo, la principal como una capa más con `_capa` —su máscara transparente—, las de encima); el
    sonido de la principal sale de la cadena de siempre y su imagen encadenada va a `nullsink`. Sin pistas debajo, igual que
    antes. En ese modo el «golpe»/desenfoque de entrada de la principal no se pinta (solo lo usa Carental).
- **Grupos entre pistas** (`LineaTiempo.jsx` › `moverGrupo`): los elegidos del tipo del clip cogido suben o bajan las mismas
  pistas que el ratón; los de otro tipo solo se mueven en el tiempo. Si alguno se saldría de las pistas o caería en una
  bloqueada o encima de otro clip, se queda en la última altura buena («Ocupado…»). Arrastrar solo en vertical ya cuenta.
- **El visor es un lienzo**: `[data-lienzo]` ya no recorta; vídeos, subtítulos y textos van en una caja con `overflow:hidden`
  y las asas (máscara y transformar) se ven y se cogen fuera, en todo el panel.
- Prueba: `prueba_capas.mjs` (scratchpad del 30-11) y una exportación de 3 s con la cámara (máscara 0-738) en la principal y
  el fondo en una pista debajo.

## Pistas vacías (4.26)
Él: «antes las pistas vacías se eliminaban solas». `modelo.js` › `quitarVaciadas(antes, despues, todas)`: en `poner` (cada
cambio) y al acabar un arrastre (`alGesto("fin")`) se quita la pista que se ha quedado vacía por ese cambio; al abrir un
proyecto, todas las vacías. Nunca la principal (v1) ni una bloqueada, y siempre queda una de audio. Las que se añaden a mano
(vacías desde el principio) se quedan hasta que se usen. Durante el arrastre no se quitan (las filas no se mueven bajo el
ratón). Y el × de «Quitar la pista vacía» sale también en las de vídeo.

## Elegir la pista principal (4.27)
Él: al exportar decía «pista principal vacía» porque la principal (id `v1`) era una V3 vacía. Cada pista de vídeo tiene a
la izquierda el botón de estrella «Hacer principal» (la principal, en dorado). `modelo.js` › `hacerPrincipal(p, id)`:
la elegida pasa a id `v1` (nombre «Principal») y la de antes a uno nuevo; si estaba vacía, se quita. No cambia el orden de
capas; `subs_pista` que apuntaba a la elegida se borra (ya es la principal). Tras el cambio se resincroniza el visor
(`ir(reloj.t)`). Exportar con la principal vacía avisa de qué V es y dónde está el botón (`avisoPrincipal`).

## Efectos del clip (Editor 1.2.0 / Studio 4.133.0, 15-12)
Él: «quiero ponerle un filtro de borroso, de desenfoque, a un par de clips, pero no puedo… y los efectos se ponen con un
fondo blanco». Pestaña **Efectos** (entre Color y Máscara; `src/editor/Fx.jsx`): `c.fx = {desenfoque (px del lienzo),
nitidez, vineta, grano (0-100), voltear_h, voltear_v}` (solo lo que no es de serie). Botones rápidos de desenfoque (6/20/45).
- Visor (`Vista.jsx` › `aplicar`): desenfoque = `blur(σ·k px)`; nitidez, grano y viñeta = filtro SVG `rfx_<id>`
  (`color.js` › `svgFx`: feConvolveMatrix, feTurbulence, feImage con gradiente cos⁴); voltear = `scaleX/scaleY(-1)` al final
  del transform, y la máscara se pasa por `espejoMascara` para que, volteada con el clip, quede donde estaba.
- Exportar (`clon/random_editor.py` › `_fx`, tras `color.cadena`): hflip/vflip, gblur=sigma, unsharp, noise, vignette
  (ángulo = % · π/2, la misma ley que el visor). La máscara va después (no se voltea).
- «Copiar atributos» tiene el apartado «Efectos» (`Atributos.jsx`).
- Efectos de la Biblioteca con fondo: el visor usaba el PROXY (mp4, sin transparencia) de los `.webm`. Ahora los `.webm` no
  tienen proxy (`rutasVideo` en RandomEditor).
- Subtítulos arriba del todo: `modelo.ponerSubtitulos` crea su pista la primera y `subsArriba` la sube al abrir (antes iba
  justo encima de la principal, entre capas).
- Prueba: `prueba_fx.mjs` (scratchpad 15-12) y exportación de 2 s con los cinco efectos y una máscara en un clip volteado.

## Clips que se iban solos a otra pista (Editor 1.2.1 / Studio 4.133.1, 15-12)
Él: «algunos clips del V2 se han ido para arriba y han creado un V3, pero si los bajo caben perfectos; se ha hecho solo».
Causa: `modelo.conectar` (clips conectados) corría lo de encima una cantidad que no caía en un fotograma, se pisaba milésimas
con el vecino y `normalizar` creaba una pista nueva. Ahora: el corrimiento va al fotograma (`qf`), un solape de menos de medio
fotograma no cuenta (también en `normalizar` al abrir) y `recolocar(p, antes)` saca solo al que se ha corrido y lo pone en
la pista del mismo tipo más cercana que tenga sitio; solo si no cabe en ninguna crea una. `quitarTramos` (editar por texto)
usa lo mismo. Prueba de modelo: `t_recolocar.mjs` (scratchpad 15-12).

## Exportar rápido (Editor 1.2.2 / Studio 4.133.2, 15-12)
Él: «está tardando muchísimo más de lo normal» («Cumpleaños», 44,8 s, vídeos 4K HEVC del iPhone: 48 min). Causas y arreglos,
todo en `clon/random_editor.py` (fuera del repo; vale al momento, sin actualizar la app):
- **Flujo óptico** (minterpolate, ~0,5 s por fotograma a 1080×1920 y en UN hilo dentro del grafo): `_prerender_flujo` prepara
  antes cada clip con flujo, en paralelo, ya recortado, a su velocidad y al tamaño del lienzo, en
  `_trabajo/random_editor/camara_lenta/<md5>.mp4` (caché). El grafo usa esa imagen (`c["_pre"]`, `_imagen_de`) y el sonido
  sale del original. Fuera del exportado normal (si no pasa por `_render`), `_escalar_fps` escala ANTES de interpolar.
- **Decodificar desde el principio**: `_buscar` mete `-ss` antes de `-i` (un segundo antes del trozo) y el trim/atrim pasan a
  ser relativos; con más de 8 vídeos, 2 hilos por entrada (150 decodificadores 4K llegaron a 8,6 GB de memoria).
- **Opacidad**: fija → `colorchannelmixer=aa` (geq era píxel a píxel); solo con fotogramas clave se usa geq. Capas con
  opacidad 0 fija: ni se decodifican ni se pintan.
- **fps**: `_fps` usaba la media (los iPhone graban con fps variables: 46 de media a 60 nominal) → si la nominal es estándar
  y la media cae por debajo, manda la nominal. Solo afecta a proyectos nuevos (el de «Cumpleaños» sigue a 46).
- Prueba: el mismo proyecto en 2 min 53 s con la cámara lenta ya preparada (+~2 min la primera vez), SSIM 0,994 con su
  exportación y el mismo volumen.

## Resolución, fps e igualar el volumen (Editor 1.3.0 / Studio 4.136.0, 16-12)
Él: «ese vídeo no quiero que salga a 4K ni a 120 FPS; en cada línea temporal elegir resolución y FPS; por defecto vertical
1080 a 60»; «aunque la voz se mejore, debe poder regularse el volumen»; «seleccionar varios clips y estabilizar el volumen al
clip que yo seleccione, que suenen igual».
- **Resolución y fps** (barra de arriba, junto a 9:16/16:9): `p.resolucion` (lado corto: 720/1080/1440/2160) y `p.fps`
  (24/25/30/50/60; un valor raro de un proyecto viejo sale como «(raro)»). Se edita siempre en el lienzo de 1080 y
  `comando_exportar` escala al final (`[vres]`, lanczos). `nuevoProyecto`: 60 fps y 1080. El primer vídeo ya NO fija los fps.
  `clon/rdr_vertical.py` (el montaje de RDeRandom desde Brutos) ponía el lienzo del primer vídeo (2160×3840 con el iPhone en
  4K) y sus fps: ahora 1080×1920, 60 fps y resolución 1080.
- **Volumen**: hasta +12 dB (vol 4; `volumenEn` y `tope`), campo en dB exacto al lado de la barra; con varios elegidos, −/+
  sube o baja cada uno 1 dB (`volRelativo`), ya no los pone todos iguales. Con la voz mejorada el volumen se aplica igual
  (visor y exportación: `_volumen` va después de la voz).
- **Igualar el volumen** (`src/editor/Volumen.jsx`, con 2+ clips con sonido elegidos): «Que suenen como» (el de referencia)
  e «Igualar al de referencia» → `clon.py redsonoridad` mide los LUFS (EBU R128) del tramo de cada uno (su voz mejorada si la
  tiene; los cortísimos, por su volumen medio) y vol = 10^((LUFS_ref + dB_ref − LUFS)/20), con tope +12 dB (avisa) y los
  puntos de volumen escalados igual. «−1 dB / +1 dB»: todos a la vez. `redsonoridad` está en CONSULTAS de main.cjs.
- Prueba: 3 clips de «Cumpleaños» (−13,2 / −15,9 / −17,7 LUFS) igualados al del medio → exportados a 720p y 60 fps, los
  tres a −15,9 LUFS (`prueba_vol.mjs`, scratchpad 16-12).

## Animaciones de entrada y salida (Editor 1.4.0 / Studio 4.137.0, 16-12)
Él: «animaciones de entrada y de salida, como en CapCut, para los clips y las fotos: deslizamiento desde la izquierda o desde
arriba, que aparezca desde fuera, sin verse, hasta donde yo tenga el clip; un rebote fluido; lo mismo para la salida; ajustar
la duración; en propiedades y que se copie con copiar atributos».
- `c.anim = {entrada:{tipo,dur}, salida:{tipo,dur}}`; tipos: izquierda/derecha/arriba/abajo (deslizar), rebote, zoom, fundido
  (0,5 s de serie, hasta lo que dure el clip). Pestaña **Animación** (`src/editor/Animacion.jsx`, `PanelAnim`) con «Ver la
  entrada/salida» (pone el cabezal y lo reproduce). «Copiar atributos» › «Animaciones de entrada y salida».
- La cuenta (`cajaVisible` en JS = `_caja_visible` en Python): la parte que se ve del clip = el vídeo encajado (tamaño real,
  con el giro del móvil: `_tam_visible`) ∩ la caja de su máscara (si no está invertida), con su escala, posición y giro en
  ese instante, y dentro del lienzo. Deslizar = correrlo hasta que su borde quede 2 px fuera del lienzo por ese lado
  (entrada: 1 − (1−u)³, frena al llegar; salida: u³, arranca despacio). Rebote: escala con «back» (se pasa ~10 % y vuelve;
  al salir coge impulso y desaparece), alfa en el primer/último cuarto. Zoom: 60 % → 100 % con fundido. Fundido: lineal.
  Al escalar se queda quieto el centro de lo que se ve (no el del lienzo).
- Visor: `Vista.aplicar` antepone `animCss` al transform y multiplica la opacidad. Exportar: `_anim_clip` en `_capa` suma
  dX/dY (expresiones de T) a la posición del overlay, multiplica la escala animada y añade `fade` de alfa; un clip de la
  principal con animación va por la vía de capa sobre negro.
- Prueba: cámara con máscara 0-738 entrando desde la izquierda (0,1 s = 40 % dentro, igual en visor y exportación), saliendo
  hacia abajo, y un clip a 0,5 con rebote (`prueba_anim.mjs`, scratchpad 16-12).

## Efectos con puntos y la referencia del volumen en la línea de tiempo (Editor 1.5.0 / Studio 4.138.0, 16-12)
Él: «que los efectos (desenfoque, nitidez, viñeta…) se puedan animar con sus puntos: un fotograma a 0 y otro a 60»; «en
"que suenen como" sale un montón de clips y no sé cuál es la referencia; que le dé a un botón y el próximo clip que pulse
sea la referencia».
- **Efectos con ◆** (`Fx.jsx`): `c.kf.fx_desenfoque|fx_nitidez|fx_vineta|fx_grano` (mismo formato que los de transformar;
  `valorEn` toma el valor fijo de `c.fx` para las `fx_*`). ◆ pone/quita el punto del cabezal; con puntos, la barra y el
  número cambian el del cabezal; «Curva hasta aquí» como en Transformar. Visor: el blur con su valor del instante y el filtro
  SVG (`rfx_`) se rehace cuando cambian nitidez/viñeta/grano. Exportar (`_fx(c, en0, fps, k)`): desenfoque `gblur@…` y
  nitidez `cas@…` (con puntos, cas; fija sigue con unsharp) por `sendcmd` (un valor por fotograma, solo cuando cambia);
  grano = copia con noise=40 mezclada con `blend@…` (opacidad por sendcmd); viñeta con `angle` = expresión del tiempo y
  `eval=frame`. «Copiar atributos» › Efectos copia también sus puntos.
- **Referencia del volumen** (`Volumen.jsx`): botón «Elegir la referencia en la línea de tiempo» → aviso verde encima de la
  línea de tiempo y el siguiente clic en un clip (`LineaTiempo` prop `elegirClip`) la elige sin tocar la selección (Esc
  cancela). Puede ser cualquier clip con sonido, elegido o no. Queda marcada en verde («REFERENCIA», prop `refId`) y en el
  panel con su miniatura, «Ir» (cabezal ahí) y «Cambiar». «Igualar N clips a la referencia» iguala los elegidos (sin ella).
- Prueba: `prueba_ref.mjs` / `prueba_ref2.mjs` (scratchpad 16-12) y exportación de 2,5 s con desenfoque 0→40→0, viñeta y
  grano subiendo y nitidez en una capa.

## Clips que se iban de pista al abrir (Editor 1.5.1 / Studio 4.138.1, 16-12)
Él: «sigue pasando esto de que se mueven los canales» (en «Cumpleaños», 3 clips de V2 a «Vídeo 2 2», id `v8yvbdpei_1`: la
firma de `normalizar`). Causa: `cargarProyecto` hace `normalizar` ANTES que `rejilla`, y `fin`/`largo` redondean con el FPS
global, que aún era el del proyecto anterior (30 al arrancar). Con su proyecto a 60, tres clips «pisaban» medio fotograma a
sus vecinos. Ahora `normalizar` y `recolocar` fijan los fps del proyecto al empezar. Comprobado con su copia de las 16:44
(`registro/RDeRandom - Cumpleaños/…`): con FPS global 30 salía su V3 de 3 clips; ahora no se separa nada.

## Exportar vídeos largos con muchos trozos y subtítulos (17-12, del clon, sin versión)
Él, con el primer montaje de RDeRandom con cortes («Mi PRIMERA PARTIDA», 3:24, 18 trozos de cámara con máscara y 18 del
juego, 900 palabras de subtítulos): «[WinError 206] El nombre del archivo o la extensión es demasiado largo… esto no puede
pasar, no debe poder pasar». Tres arreglos en `clon/random_editor.py`, que valen al momento y para todos los perfiles:
- **La orden de ffmpeg nunca pasa del límite de Windows** (32 767 letras). Cada palabra era una entrada
  «-loop 1 … -i <ruta>.png» y la orden llegó a 98 642 letras. `comando_exportar` arma la normal y, si pasa de 30 000,
  la rehace en **modo corto**: los PNG de subtítulos y textos se leen dentro del gráfico (que ya iba en un archivo) con
  `movie=`, y los vídeos y sonidos entran por un nombre corto. Son enlaces duros, o copias si van a otro disco, en
  `_trabajo/random_editor/tmp/x<pid>_…`, la carpeta desde la que se lanza ffmpeg (`_Orden.cwd`); al acabar se borra.
  Aquí se quedó en 2 616 letras. Si aun así no cupiera, sale un error claro en vez del de Windows.
- **Subtítulos en una sola capa** cuando hay más de 40 palabras. Antes iba un overlay por palabra: 900 overlays encadenados
  por los que pasaba cada fotograma, más de 25 s por segundo de vídeo y 8 GB de memoria. Ahora se encadenan con `concat` en
  una capa transparente del lienzo, cada palabra en su tramo exacto de fotogramas (sin deriva) y con su animación, y esa
  capa se pone encima una vez. Con 40 o menos, como siempre.
- **La máscara de un clip superpuesto empieza con el clip.** Antes se generaba desde el segundo 0 de la línea de tiempo:
  un trozo en el minuto 3 fabricaba 3 min de máscaras a 60 fps para tirarlas. Con 18 trozos de cámara no acababa nunca.
- Resultado: los 3:24 se exportan en 8 min. Subtítulos sincronizados al principio, en el segundo 100 y en el 196.
- Si el montaje de Brutos de RDeRandom falla al exportar, el aviso dice que el montaje está hecho y guardado en el
  RandomEditor (`rdr_vertical.py`).
- `probar_clon_studio`: la prueba «voz: al exportar, el clip suena con su audio limpio» ya fallaba antes (espera
  `atrim=0.500:2.500` y desde el 15-12 el recorte va relativo al `-ss`). No tiene que ver con esto.

## Vista previa de redes (Editor 1.15.0 / Studio 4.161.0, 18-12)
Él: «la plantilla de CapCut para ver dónde quedarían los me gusta y la descripción, cómo sale cuando estás scrolleando; un
botón recogido en el lateral del lienzo; con opacidad media para ver el fondo; que se pueda activar y desactivar».
`src/editor/VistaRedes.jsx`: `PestanaRedes` (pestaña vertical «REDES» a la derecha del visor, junto al medidor; abierta:
Ninguna/Shorts/TikTok/Reels, opacidad, nombre y descripción) y `CapaRedes` (SVG 1080×1920 estirado al lienzo, encima de
todo y sin coger el ratón, solo en vertical): columna de botones con sus cifras, cuenta con avatar y Suscribirse/Seguir,
descripción, sonido, barra de abajo y lo de arriba de cada red, con un degradado oscuro abajo. Iconos genéricos dibujados
(no logotipos). Ajuste guardado en `red_vista_redes` ({abierta, red, op, nombre, desc}); nombre de serie = lo que va antes
de « - » en el nombre del proyecto («@rderandom»), descripción = lo de después. Solo en el editor (no se exporta).

## Contadores y Armas y Skins en Stickers (Editor 1.16.0 / Studio 4.163.0, 18-12)
Él: «en Stickers, contadores: temporizadores, cronómetros, reloj, con estilos (uno dorado como mi canal); elegir horas,
minutos, segundos y décimas/centésimas/milésimas; y la duración desde el timeline» y «Armas y Skins: tres carpetas (armas,
charms, skins) que pueda buscar como los memes».
- **Contadores** (`src/editor/Contadores.jsx`): clip `tipo:"contador"` en una pista de texto, `contador = {estilo, modo
  (sube/baja/hora), inicio, h, m, s, dec (0-3), tam, x, y}`. `valorCont` (tiempo del clip + lo que llevaba si se partió),
  `textoCont` (la unidad más grande lleva el resto; la cuenta atrás redondea hacia arriba; el reloj da la vuelta a las 24 h).
  Estilos (`ESTILOS_CONT`): dorado (Segoe UI Black, degradado dorado, caja negra con borde dorado), digital (Consolas rojo
  con brillo), limpio (blanco con contorno), neón (Bahnschrift cian con halo) y cuenta atrás (Impact en caja roja). Visor:
  `CapaContadores` (el texto cambia en cada fotograma sin React; se arrastra). Propiedades: `InspectorContador` (modo,
  Duración → `cambiarTiempos`, «Empieza en» h:m:s, «Que llegue a 0 justo al acabar», unidades, decimales, estilo, tamaño,
  X/Y). Se mete desde Stickers › Contadores (clic o arrastrar: `meterContador`). `normalizar` y `CapaTextos` lo respetan.
  Exportar: `clon/cronos.py` lo dibuja con Pillow fotograma a fotograma (caja del ancho del texto más ancho, no baila) en un
  .mov png con transparencia en caché (`_trabajo/random_editor/contadores`); `comando_exportar` lo pone en su (x, y).
- **Armas y Skins** (Stickers): `clon.py redstickers` devuelve también `rivals` de `Biblioteca/Imágenes/RIVALS Wiki/PNG/Armas
  y Skins` (Armas 659, Charms 448, Skins 968), con nombre sacado del archivo («AdvancedSatchel_Icon» → «Advanced Satchel») y
  claves para buscar junto o separado; categorías = las tres carpetas.
- Prueba: exportación con los 5 estilos y los 3 modos (`cont.mp4`) y `prueba_cont.mjs` (scratchpad 18-12).

## Medidor de sonido de verdad (Editor 1.17.0 / Studio 4.164.0, 18-12)
Él: «la barra de sonido, más realista, para detectar si el sonido está bien; me suena bajito, pero a lo mejor está
perfecto». Antes era una estimación con las ondas, lineal (no en dB): parecía bajo siempre.
- `motorAudio.js`: todo suena por `mezcla` (antes del volumen de escucha, que va en `salida`); de ahí, dos analizadores por
  canal: la señal tal cual (picos y media cuadrática) y con el filtro K de EBU R128 (shelf +4 dB a 1681 Hz y paso alto a
  38 Hz). `medidas()` → {pL, pR, mL, mR, k} de los últimos ~43 ms (null si no suena nada).
- `Rendimiento.jsx` › `Medidor` (prop `motor`): cada fotograma, picos en dBFS (escala −60…0 con marcas, retención 1,5 s,
  piloto rojo de saturación si toca −0,1 dBFS durante 3 s), LUFS del momento (400 ms) en grande y en color (verde −16…−12),
  barra de 3 s con la franja buena y la línea dorada en −14 en la misma escala, e «Int» = integrada con las puertas de la
  norma (−70 y −10 LU) desde que empieza a sonar. Clic = medir de nuevo. Sin motor de audio, la estimación de antes.
- Comprobado: mismo trozo de su «Cumpleaños», editor −15,3 / −15,2 LUFS frente a ffmpeg ebur128 −15,1 / −15,2
  (`prueba_medidor.mjs`, scratchpad 18-12).

## Stickers › Horario (Editor 1.18.0 / Studio 4.166.0, 19-12)
Él: «en el sticker, un apartado que sea horario, con variantes como en contadores: que yo ponga la hora en España, las 10,
y ya se pongan todos los países con sus banderas». Su plantilla de antes: `Recursos/Imágenes/Banderas/Horario 16 00.png`.
- Un horario es una IMAGEN que dibuja el clon (`clon/horario.py`, consulta `redhorario '<cfg>' [--muestras]`, permitida en
  `CONSULTAS`), en caché en `_trabajo/random_editor/horarios/` por su configuración. Se mete como sticker: el clip lleva
  `horario = {hora, fecha, paises, estilo}` (4 s, escala 0,8) y se mueve, anima y exporta como cualquier imagen.
- Las horas salen de las zonas horarias en ESA fecha (zoneinfo): cambio de hora de España, verano de Chile… Los países que
  comparten hora van juntos (de la más tarde a la más temprana; con «(+1)» o «(-1)» si cambian de día).
- Países: sus 11 de siempre (España, Argentina, Uruguay, Venezuela, Chile, Bolivia, Paraguay, Ecuador, Colombia, Perú,
  México) y 11 más para marcar (EE. UU. con la hora de Nueva York, Rep. Dominicana, Puerto Rico, Cuba, Centroamérica, Brasil).
  Banderas: las suyas planas de `Recursos/Imágenes/Banderas` (si están) y si no, las de iPhone (`VFX/Emojis iPhone/09 Banderas`).
- Estilos: Clásico (su plantilla: tarjeta naranja-rosa, Times blanca con sombra, dos columnas), Dorado (negra con borde
  dorado), Lista (una fila por país con su nombre), Fila (horizontal, horas encima) y Emoji (sin tarjeta, para ir encima
  del juego).
- `PanelHorarios` (Stickers › Horario): la hora en España y las 5 variantes dibujadas con ella; clic o arrastrar.
  `InspectorHorario` (Propiedades, pestaña Básico): hora, fecha, estilo y países; cada cambio lo vuelve a dibujar.
- `Vista.jsx`: con la reproducción parada, una imagen que cambia de archivo se vuelve a cargar (antes se quedaba la vieja).
- Probado en el editor (`prueba_horario.mjs`, scratchpad 19-12): se mete el Clásico a las 10:00, se cambia a las 22:00 y el
  visor enseña 22:00 / 18:00 / 17:00 / 16:00 / 15:00.

## Pruebas
Modo de pruebas (ver `randomeditor-subtitulos.md`). Scripts del 30-11 en el scratchpad de la sesión: `prueba_423.mjs`
(copiar/pegar en varios, solo sitio con teclado, máscara predefinida en varios, texto predefinido desde la biblioteca,
plantilla de subtítulos desde una tarjeta) y `prueba_mascara.mjs` (asas: imán a 738, Shift, Alt, Ctrl, mover, giro, borde
escrito). Ojo: las pruebas escriben en el `predefinidos.json` y `plantillas_subs.json` de verdad; borrar lo de prueba.
En la ventana de pruebas (sin foco) `blur()` no dispara: probar los campos con Enter (keydown).

## Trampas
- `Num` aplica lo que hay ESCRITO en el campo (no el estado de React, que en un Enter rápido iba un paso por detrás).
- Con el clip girado, el imán de los lados no actúa (los bordes no son rectos en el lienzo).
- La lista de textos vacía era un `[]` nuevo en cada repintado: la Biblioteca (memo) se repintaba siempre → `VACIO`.

## Historial
- 4.23.0 (30-11): atributos, máscaras y predefinidas.
- 4.27.0 (30-11): «Hacer principal» en cada pista de vídeo.
- 4.26.0 (30-11): pistas vacías fuera solas; subtítulos escuchando el montaje.
- 4.24.0 (30-11): capas en el orden de la línea de tiempo (visor y exportación), grupos entre pistas, visor-lienzo.

## Clips enlazados (17-12, RandomEditor 1.6.0, Studio 4.146.0)
Él: «el clip de la cámara tiene que ir enlazado con el clip entero: si yo corto uno o lo estiro, se tiene que estirar con él».
- Los clips con el mismo `enlace` funcionan como uno solo. Al mover, recortar por delante o por detrás, rodar, deslizar,
  dividir (cuchilla, Ctrl+B, Q/W) o borrar uno, los demás hacen lo mismo (`M.enlazar(antes, despues)`, en `conectados` de
  RandomEditor.jsx, antes de los conectados). `M.dividir` parte también los enlazados, y los trozos de la derecha llevan
  un enlace nuevo entre sí. Al copiar o duplicar, las copias se enlazan entre ellas, nunca con los originales. «Extraer
  audio» deja el audio enlazado a su vídeo.
- **Ctrl+L** (o botón derecho › Enlazar): las parejas ALINEADAS (mismo principio y mismo final en pistas distintas) se
  enlazan cada una con la suya, así que Ctrl+A y Ctrl+L enlazan cada trozo de cámara con su trozo de vídeo. Si no hay
  nada alineado, lo elegido queda como un solo grupo. Los subtítulos y los textos no se enlazan.
  **Ctrl+Shift+L** desenlaza el grupo entero.
- Una cadenita abajo a la izquierda marca el clip enlazado.
- (1.6.1, él: «he hecho un corte con la Q en el clip de abajo… no lo corta bien los dos juntos»). En la principal
  MAGNÉTICA, la Q deja el clip en su sitio y cierra el hueco, pero en las demás pistas el clip salta al cabezal. Con los dos
  elegidos se recortaban cada uno a su manera y se desalineaban. Ahora `borrarLado` recorta uno solo por grupo
  (`unoPorEnlace`, el de la principal si está) y los demás le copian el cambio. `enlazar` ya no recoloca: lo que se pise
  se arregla al final, después de los conectados. Si no, un trozo de cámara sin enlazar que los conectados iban a correr
  se quedaba en medio y empujaba a su pareja a una pista nueva. Si al copiar algo se quita de la principal magnética, se
  vuelve a cerrar y sus parejas le siguen.
- Pareja = a 0,25 s o menos por principio y por final, en otra pista, del mismo archivo. Él había retocado trozos de
  cámara a un fotograma del vídeo y la 1.6.0 los dejaba sin enlazar. Al abrir, `enlacesAuto: 2` enlaza los sueltos una
  vez más.
- Prueba sobre su proyecto real (`scratchpad/sim2.mjs`): Q, W, Ctrl+B, Supr y Shift+Supr sobre el de abajo, el de arriba
  y los dos. En todos los casos: 0 parejas desalineadas, 0 huecos en la principal, 0 pistas nuevas y 0 subtítulos pisados.
- Los montajes de RDeRandom salen ya enlazados (`rdr_vertical.py` pone `enlace` a cada pareja cámara/vídeo y
  `enlacesAuto: true`). Los de antes se enlazan solos al abrirlos, una sola vez (`enlazarRdr`).

## Los subtítulos siguen a los cortes (17-12, mismo cambio)
Él, con una captura de dos subtítulos uno encima de otro: «los subtítulos se tienen también que cortar y organizar bien
cuando se corten y se ajusten». En su versión de «Mi PRIMERA PARTIDA» había 23 tarjetas pisándose. Al recortar los clips,
los subtítulos de lo quitado se quedaban y acababan debajo de los del trozo siguiente.
- `M.subsSiguen(antes, despues)` se aplica siempre que un cambio toca la principal y NO toca los subtítulos (si los
  editas tú, mandas tú). Cada palabra va pegada al instante del ARCHIVO en que se dice. Si ese instante sigue en la
  principal, la palabra va donde haya quedado; si se ha cortado, se va. Una tarjeta que queda en dos sitios se parte en
  dos, y al final ninguna tarjeta pisa a la siguiente.
- Su proyecto «… contra una RATA 🐀» se reparó a mano el 17-12. Las 19 zonas con tarjetas pisándose se cambiaron por mis
  subtítulos de ese tramo, llevados a sus cortes con la misma cuenta. Lo demás se quedó como él lo dejó. La copia de
  antes está en `_trabajo/random_editor/proyectos/_antes_reparar_subs/`.
- Pruebas: `scratchpad/prueba_enl.mjs` (13 casos: recortar, estirar, borrar, dividir, borrar cerrando el hueco con un
  subtítulo dentro, mover, enlazar/desenlazar, y que mover un subtítulo a mano no se deshaga).


## Nada se va a otra pista por un fotograma (17-12, RandomEditor 1.7.1, Studio 4.147.1)
Él: «al quitar esto se solapa… y al montarse el vídeo muchos clips estaban por encima, en canales separados, porque no
cuadraban los cortes: un frame más largo y no cabía… si no lo he movido, no se tiene que ir para arriba en ningún caso».
- **Causa:** el clon cortaba en centésimas, no en fotogramas. Con la rejilla del editor, la cámara y el vídeo quedaban un
  fotograma descuadrados. Al cerrar un hueco, el fotograma de más de la cámara pisaba al siguiente trozo y `recolocar` lo
  subía a una pista nueva.
- `M.quitarRoces` (en `normalizar` al abrir y en `recolocar` tras cada cambio): si dos clips de la misma pista se pisan
  0,1 s o menos (`ROCE`), al de delante se le recorta lo que pisa y los dos se quedan en su pista. Solo un solape de verdad
  manda algo a otra pista.
- `M.alinearParejas`: las parejas enlazadas que se llevan 1 o 2 fotogramas (mismo archivo y misma velocidad) se igualan a
  la de la principal. Se aplica al enlazar y al abrir los de RDeRandom una vez (`enlacesAuto: 3`).
- `rdr_vertical.py`: los tramos que quedan van en fotogramas enteros del proyecto, con 6 decimales (con 3, 1/60 s se
  volvía 0,017).
- Prueba con su proyecto real (`scratchpad/sim3.mjs`): Supr y Shift+Supr de una pareja, de la pareja con sus subtítulos y
  solo del vídeo. Antes, en 4 de los 6 casos un trozo de cámara se iba a una pista nueva; ahora en ninguno. Mi montaje al
  abrirlo: ninguna pista de más.

## Guardar solo (17-12, 1.7.1)
Él: «que se guarde automáticamente el proyecto, porque antes casi me lo vuela» (al actualizar).
- Autoguardado cada 10 s (antes 45), nunca a mitad de un arrastre.
- Al cerrar la ventana del editor o al reiniciar el Studio para actualizar, `main.cjs` manda `editor-guardar-ya`. El
  editor guarda y contesta (`editor-guardado-ya`), y entonces se cierra (o sigue el reinicio con `app.quit()`). El aviso de
  «cerrar sin guardar» solo sale si no puede guardar (proyecto sin nombre o un clip abierto) o si no contesta en 5 s.


## Borrar un clip se lleva lo que tiene encima (17-12, RandomEditor 1.8.0, Studio 4.148.0)
Él: «cuando se borre un clip que tiene imantados unos subtítulos, que se borren también… y todos los efectos de sonido».
- Con **Conectados** encendido, Supr y Shift+Supr (y Ctrl+X) sobre un clip de la principal, o sobre su pareja enlazada,
  borran también (`M.conectadosDe`) las tarjetas de subtítulos cuyo punto medio cae dentro del clip y los clips de audio
  que empiezan dentro, salvo en las pistas de música o voz (por el nombre: música, voz, locución). Los textos, las pistas
  bloqueadas y lo demás no se tocan. Un aviso dice cuántos subtítulos y efectos se han ido. Ctrl+Z lo devuelve todo.
- `subsSiguen` sigue colocando los subtítulos que quedan aunque el cambio haya quitado tarjetas (antes, si el cambio
  tocaba los subtítulos, no hacía nada).
- Prueba con su proyecto (`scratchpad/sim4.mjs`): al borrar el vídeo o la cámara se van sus 3 subtítulos y el SFX de
  prueba, la música se queda, no queda nada pisado y no aparece ninguna pista nueva.


## Fotograma clave general y tipos de animación (17-12, RandomEditor 1.9.0, Studio 4.149.0)
Él: «un fotograma clave general en Transformar que lo coja todo, y en otro fotograma clave cambiarlo totalmente distinto…
y poder elegir el tipo de animación en cada tramo: progresivo, de golpe…».
- **◆ general** (junto a TRANSFORMAR, `alternarKfTodo`): pone ◆ en escala, X, Y, giro y opacidad a la vez, con el valor que
  tienen en el cabezal, y marca el clip con `kfTodo: true`. Desde entonces, cambiar cualquiera de ellas en otro instante
  (deslizador o arrastrando en la vista) pone ◆ de TODO ahí (`ponerProp` → `kfTodoEn`). Si el ◆ nuevo parte un tramo, se
  queda con la curva de ese tramo. Pulsarlo con el ◆ dorado quita el de ese instante en todo; si ya no queda ninguno, se
  quita `kfTodo` y cada valor se queda fijo como estaba. Sin ◆ general, todo funciona como antes, propiedad a propiedad.
- **Tipos de animación** (`CURVAS` de modelo.js, `NOMBRE_CURVA` de Transformar.jsx): lineal (progresivo), aceleración,
  desaceleración, acelera y frena, suave, muy marcada, se pasa y vuelve, rebote, elástico y de golpe (quieto y cambia al
  llegar al ◆). La curva de un ◆ es la del tramo que llega a él.
  - Con el ◆ general en el cabezal sale «Animación hasta este ◆ (todo)».
  - En el panel **Curva** hay un selector por tramo (el del cabezal, en dorado).
  - Con `kfTodo`, cambiar la curva la cambia en todas las propiedades que tienen ◆ en ese instante.
  - Los efectos (Fx), el volumen y el editor del móvil también tienen los 10 tipos.
- **Las mismas fórmulas en tres sitios:** `CURVAS` (modelo.js), y `CURVAS_FF` (ffmpeg) y `_CURVAS_PY` en
  `clon/random_editor.py`. Comprobado con `scratchpad/curvas.mjs` + `curvas_cmp.py`, que evalúan las 10 en 41 puntos:
  JS = Python exacto, y ffmpeg (geq) = JS al redondeo de 16 bits. La lógica del ◆ general, con `scratchpad/kftodo.mjs`
  (9 casos OK).


## Stickers (17-12, RandomEditor 1.10.0, Studio 4.150.0)
Él: «habilita los stickers: la de memes del VFX del RandomClon… y el paquete de emojis de iPhone, el más actualizado, en PNG».
- Pestaña **Stickers** de la biblioteca (`Stickers.jsx`, datos de `clon.py redstickers`), con dos apartados:
  - **Memes:** `Biblioteca/VFX/Memes` con sus subcarpetas, cada una como categoría. «_Nuevos para revisar» sale como
    «Nuevos (por revisar)»: ahí va lo que baja la investigación de memes (`_INVESTIGACION_MEMES.md`) para que él criba.
    No salen los archivos que empiezan por «_».
  - **Emojis:** `Biblioteca/VFX/Emojis iPhone`, 1860 emojis en 9 categorías. Vienen de la fuente Apple Color Emoji de
    macOS 26 (julio de 2026, con los de iOS 26.4, del repositorio samuelngs/apple-emoji-ttf) y se sacan de su tabla CBDT.
    Son de 96 px, el máximo que trae la fuente: no hay un paquete público más grande. Tienen el nombre y las palabras
    clave en español (CLDR 49) en `_indice.json`. Sin dibujo propio en Apple quedan 46 (banderas raras y familias).
- Buscador sin tildes (nombre y palabras clave, o pegando el propio emoji), ☆ favoritos (`stickers`, en este PC) y ↻ para
  volver a leer las carpetas.
- Un clic lo mete en el cabezal y arrastrarlo lo suelta donde caiga. Va a una pista propia «Stickers» encima (`c.sticker`):
  nunca a la principal ni a la de la cámara, y si la de stickers está ocupada en ese instante, a otra nueva. Las fotos duran
  2 s. El emoji entra a escala 0,28 (~300 px de ancho en vertical) y el meme a 0,6. Los memes en vídeo duran lo que duran,
  con su sonido.

## Valores a mano en Transformar (17-12, 1.10.0)
Él: «que pueda meter a mano la escala, la posición, el giro y la opacidad, con una flechita y una ruedita como en DaVinci».
- `CampoNum` (Transformar.jsx), al lado de cada deslizador:
  - **Caja:** se escribe el valor (escala y opacidad en %, X/Y en px, giro en grados; vale coma o punto) y se aplica con
    Intro o al salir; Esc lo deja como estaba. Dentro de la caja, ↑↓ y la rueda del ratón también cambian el valor.
  - **Flechitas** ▲▼: un paso (1 %, 1 px, 0,5°).
  - **Ruedita** (las rayitas): se arrastra a los lados, un paso cada 6 px.
  - Con Mayús, ×10; con Alt, ×0,1.
- Con el ◆ general puesto ya no sale «Curva hasta aquí» en cada propiedad, porque la de arriba («Animación hasta este ◆
  (todo)») las cambia todas.


## Efectos animables: temblor y color (17-12, RandomEditor 1.11.0, Studio 4.151.0)
Él: «los efectos también hay que poder animarlos: más ruido, menos ruido, más velocidad… un temblor de pantalla que vaya de
menos a más, y el color también, para el típico efecto de Triggered: se va poniendo más roja y va temblando más».
- **Pestaña Efectos**, en tres grupos, y todo con ◆ (`c.kf.fx_<clave>`, con sus curvas):
  - **TEMBLOR:** Intensidad 0-100 (100 = un 5 % del lado corto, ~54 px en 1080) y Velocidad en Hz (de serie 12;
    `FX_DEF`). La fórmula está en `temblorEn` (modelo.js) y en `_temblor_xy` (random_editor.py): tres senos por eje.
    El clip crece 1 + 2·A/lado para no enseñar bordes. Al exportar, el clip pasa por `_capa` (`_tiembla` →
    `_transformado`) y el temblor se suma a X/Y y a la escala.
  - **COLOR:** Brillo y Contraste ±100, Saturación −100…+200 y Tinte 0-100 con su color.
    - Exportación: brillo, contraste y saturación van en `eq` con `eval=frame` (expresiones del tiempo); el tinte, en
      `colorchannelmixer` (con puntos, por `sendcmd`).
    - Visor: dos `feColorMatrix` con las mismas cuentas (`matrizEq`, `matrizTinte` de color.js).
  - **IMAGEN:** los de antes (desenfoque, nitidez, viñeta y grano).
- **EFECTOS HECHOS** (`HECHOS` de Fx.jsx), que ponen sus puntos encima de lo que hubiera de esas mismas cosas:
  - **Triggered:** cada vez más rojo, con más contraste y temblando más (8→80, curva de aceleración).
  - **Impacto:** sacudida en el cabezal que se calma en 0,4 s.
  - **Temblor suave**, **Terremoto**, **Flash** (destello en el cabezal), **Rabia roja**, **A blanco y negro** y **Pelea**.
- **En un clip enlazado** (`cambiarClipFx`), los efectos van también en su pareja si empieza en el mismo sitio. Así tiembla
  la pantalla entera: el juego y su cámara.
- **Comprobado:**
  - Temblor: JS y Python dan los mismos dx, dy y escala en 5 instantes.
  - Color: el render de prueba (Triggered en un testsrc2 de 3 s) frente a las matrices del visor, error ≤ 0,6 % por canal.
  - El render salió bien con el emoji temblando encima.

## Fotogramas clave en los clips, regla fija y pistas nuevas arriba (17-12, 1.11.0)
- **Fotogramas clave en los clips** (`kfsDe` de LineaTiempo.jsx). Él: «que se vieran en los clips, con un botón abajo a la
  derecha para verlos u ocultarlos, y que el cabezal se pegue a ellos».
  - Rombos dorados en cada instante con ◆ (de cualquier propiedad); clic en uno lleva el cabezal ahí.
  - El botón ◆ de abajo a la derecha los oculta o los enseña (`c.verKf`). Desde la 1.12.1, de serie NO se ven (él: «que no
    salga pulsado solo al animar, que lo pulse yo: molesta un poquillo»).
  - Si se ven, el imán del cabezal se pega a ellos (se suman a `puntos`).
- **La regla de los segundos se queda fija arriba.** Él: «me desplazo clicando en ella». Al bajar por las pistas, la
  regla, su hueco de la izquierda y la cabeza del cabezal se desplazan con `translateY(scrollTop)`. Con `sticky` no se
  podía: la caja de las pistas tiene `overflow: hidden`.
- **Lo nuevo va arriba.** Él: «se ha puesto en el canal 2, debajo de la cámara; si hay uno libre en el libre, y si no, uno
  POR ENCIMA».
  - Las imágenes y los stickers van a la pista libre MÁS ALTA en ese instante. Nunca a la principal, a la de Efectos ni a
    una con clips enlazados, como la de la cámara.
  - Si no hay ninguna libre, a una nueva encima de todas las de vídeo. También van arriba la de `colocar` sin sitio y la
    de «añadir pista».


## Paneles redimensionables (17-12, RandomEditor 1.12.0, Studio 4.152.0)
Él: «que se pueda mover cada parte del RandomEditor, como en DaVinci: propiedades más chico o más grande, el panel del
medio… deslizando los bordes, como extiendes una ventana. Exportar ventanas todavía no».
- Tres bordes (`rd-borde`): entre la biblioteca y la vista, entre la vista y propiedades, y debajo de la fila de arriba
  (cambia lo alta que es la fila y, con ello, la línea de tiempo).
  - Al pasar el ratón por encima, el borde sale en dorado; se arrastra para cambiar el tamaño.
  - Doble clic devuelve ese borde a como estaba (los tamaños de siempre: 22 % / 18 % y 52 % del alto).
- **Límites:** cada lateral entre 200 px y la mitad del ancho; la fila de arriba entre 200 px y el alto de la ventana
  menos 220 px, para que siempre quede línea de tiempo.
- Se guarda en este PC (`localStorage.red_paneles` = {izq, der, alto} en px).
- La fila es una rejilla de 5 columnas (`panel · 6px · vista · 6px · panel`): los bordes ocupan el sitio del antiguo `gap`.


## Zoom al cabezal o al ratón (17-12, RandomEditor 1.13.0, Studio 4.153.0)
Él: «un botón como el del imán: activado, que el zoom se haga a la barra del timeline; desactivado, donde esté el ratón».
- Botón de la lupa con la línea, junto al imán (`zoomCabezal`, guardado en `localStorage.red_zoom_cabezal`):
  - **Encendido:** Ctrl/Alt + rueda acerca y aleja alrededor del cabezal, que se queda quieto en la pantalla. Si estaba
    fuera de la vista, queda en el centro.
  - **Apagado (de serie):** como siempre, el punto bajo el ratón se queda quieto.
- Los botones +/−, la barra de zoom y Ctrl+/Ctrl− ya acercaban alrededor del cabezal y siguen igual.


## 1.13.1 (17-12): el sticker siempre por encima y la ✕ de la búsqueda
- **El sticker salía detrás de la cámara.** Él: «cuanto más V, más por encima de todo». El orden de las capas ya estaba bien
  (la primera pista de vídeo de la lista = el V más alto = encima); el fallo estaba en elegir la pista.
  - Cogía la libre más alta saltándose las de clips enlazados, y esa podía estar DEBAJO de la de la cámara.
  - Ahora solo valen las pistas que quedan por encima de la primera que tiene algo en ese tramo (sin contar la de
    Efectos); de esas, la más cercana a lo de debajo. Si no hay ninguna, se crea una nueva arriba del todo.
- **✕ para borrar la búsqueda**, junto a meter archivos (clips, sonidos y música) y en Stickers; gris cuando no hay nada
  escrito.


## 1.13.2 (17-12): el sticker invisible en una pista mezclada
- **Él:** «está en el V3, opacidad al máximo, escala 40, y no se ve».
- **Causa:** en su V3 estaban el emoji y el efecto «Reluciente» (un .webm). El visor ponía UN reproductor por pista: un
  `<img>` solo si TODOS sus clips eran imágenes y, si no, un `<video>`, que no pinta un PNG.
  - El problema venía de antes. Salió ahora porque los stickers caen en pistas que ya tienen otras cosas.
- **Arreglo:** cada pista superpuesta tiene los dos (`capas` = vídeo, `capasImg` = imagen; `capaDe(id, clip)` da el que
  toca) y el que no se usa se esconde y se pausa. El recuadro de transformar usa el mismo, para el tamaño natural.
- **La exportación no cambia:** ya iba clip a clip.
- **Las imágenes en la línea de tiempo:** su «tira» es la propia imagen (un fotograma). Antes se pedía `redtira` y el clip
  salía en negro.

## Zoom del lienzo (1.20.0, 29-12)
Él: «en el canvas, donde ves el vídeo editándose, me gustaría poder hacer zoom y moverlo… y un botón para restablecer el tamaño».
- `src/editor/ZoomLienzo.jsx`: `ZonaLienzo` (envuelve a `Vista` en el visor; no a pantalla completa ni en el móvil) y `BotonesZoomLienzo`
  (− · % · + · restablecer). El estado va fuera de React (`useSyncExternalStore`) para no repintar el editor en cada paso.
- El lienzo crece de verdad (caja de z × 100 %), **no** con `transform: scale`: la escala de Vista, textos y asas (`k`, `esc`, por
  `ResizeObserver`) sale sola, todo se ve nítido y el imán (en px de pantalla) es más fino cuanto más cerca. De 25 % a 800 %.
- Ctrl/Alt+rueda acerca donde está el ratón; rueda y Shift+rueda mueven; arrastrar el fondo mueve (un clic sin arrastrar sigue
  reproduciendo); con la rueda pulsada, encima de cualquier cosa. Ctrl+0 o el botón: normal. No se guarda en el proyecto.
- A pantalla completa Vista se monta de nuevo (portal): hay que llamar a `sincronizar` al cambiar `completa` o sale en negro en pausa.

## Textos: filas, sitio exacto y fuentes de redes (1.21.0, 29-12)
Él: «si yo lo divido en 2 filas, el texto tiene que estar en 2 filas» y «mete la fuente clásica de Instagram y TikTok, con su nombre».
- Cada Enter es una fila, siempre. `una_linea` ya no hace nada (los títulos la llevaban puesta y se comía los Enter); si una fila no
  cabe en `max_ancho`, encoge la letra de todo el texto. No se parte sola nunca.
- El paso entre filas es `INTERLINEA` = 1.15, **el mismo número** en `Textos.jsx` y en `clon/textos.py`.
- Altura: el visor centra la caja de la letra y la exportación centraba «Hg» (17 px de diferencia con Segoe Black a 96). Un texto puesto
  en el editor (`"plantilla" in c`, lo pone `nuevoTexto`) se exporta como lo pinta el visor (`como_visor`); uno del clon (Carental) se
  exporta como siempre y es el visor el que se corrige (`desvio`). No quitar la clave `plantilla` de los textos.
- Fuentes: `textos.fuentes()` lee también `Biblioteca/Fuentes` (viaja al Ordenador con el paquete «clon»). `TikTok.ttf` = TikTok Sans
  Bold (la «Classic» de la app, licencia OFL). `Instagram.ttf` = Inter SemiBold (OFL): la clásica de Instagram es la del sistema del
  móvil (San Francisco / Roboto) e Instagram Sans es privada, así que no se incluye.

## Títulos pegados a la principal (1.21.1, 29-12)
Él: «los títulos no se imantan ni se conectan a la pista principal». Se vio en los guardados de su proyecto (`registro/`): vídeo y
título elegidos, Q en 39,78 con la principal magnética, y el vídeo se iba al 0 y el título se quedaba en 39,78.
- `M.conectar`: con la principal magnética, recortar el principio de un clip corre su contenido pero no su `en`, y se daba por quieto.
  Ahora lo de encima le sigue: lo que empieza con el clip se queda en su principio, lo que empezaba en el trozo quitado va a ese
  principio y lo demás se corre lo recortado. Deslizar el contenido (Y) no arrastra nada.
- Algo recortado a la vez que el vídeo (misma ancla, distinto `en`) no cuenta como movido a mano: también le sigue.
- `finalConPrincipal`: si el vídeo se acorta, un texto que cabía en él acaba con él (no queda en negro). No, si se ha quitado el
  último clip (cortar y pegar) ni con «Conectados» apagado.
- `M.durTexto`: un texto predefinido no pasa del final del vídeo al meterlo (PC y móvil).
- Pruebas: `node tools/pruebas_conectados.mjs [carpeta de proyectos]` (los proyectos solo se leen).

## Animar los títulos (1.22.0, 29-12)
Él: «que también se puedan animar los títulos… quiero bajarle la opacidad, que se vaya quitando con el paso del tiempo, y no puedo».
- Un texto usa los mismos `transform` y `kf` que un clip (`valorEn`, `ponerProp`, `PanelTransformar` con `orden` y `sinEntrada`), alrededor
  de su sitio (`estilo.x`, `estilo.y`): `x` e `y` son lo que se aparta de él. Arrastrarlo en el visor con ◆ de posición cambia el ◆ del cabezal.
- Inspector del texto: la caja de escribir, y debajo las pestañas Estilo y Animar. «Irse poco a poco desde el cabezal» no pone puntos: es la
  salida «fundido» con la duración que falta, atada al final (si el título se acorta, sigue acabando a cero). «Aparecer», lo mismo al principio.
  Un fundido nunca dura más que el texto. En el móvil, `AnimarTextoMovil` y `PropsAnimadas` (encuadre_movil.jsx).
- Exportar: `random_editor._texto_animado` y `textos.recorte` (el texto recortado, pintado más grande si la animación lo amplía). La opacidad
  animada va con `sendcmd` + `colorchannelmixer`, no con `geq`: 60 s de vídeo tardan lo mismo con el título quieto que animado (14 s).
- El «fundido» de entrada se exportaba siempre en 0,1 s; ahora, lo que diga.
- Recortar por la izquierda con el ratón (LineaTiempo) pasa los ◆ por `kfTramo`, como Q y el móvil.
- Predefinidos: `anima` = { transform, kf, kfTodo } del texto con el que se guardó; se pone al meterlo.
- Pruebas: `probar_titulo_animado` en probar_sistema.py. Visor y vídeo exportado comparados: como mucho 5 px (girando) y la misma opacidad.
