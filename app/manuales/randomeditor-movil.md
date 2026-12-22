# RandomEditor en el móvil (y la barra adaptable del PC)

**Qué hace (en sus palabras, 6-12):** «como el CapCut, que tiene la versión de PC y la de móvil». Es para casos extremos y,
sobre todo, para Carental y los negocios que vengan: el clon monta el vídeo en el PC, él lo revisa en el móvil, mete 2 cortes
y ya está. **El móvil no exporta: lo hace un PC de casa** (su respuesta). Se hace por fases, una versión cada una, y él
prueba antes de la siguiente:

| Fase | Versión | Qué |
|---|---|---|
| F1 | 4.48.0 | PC adaptable + móvil: ver, cortar, guardar y pedir el exportado |
| F2 | — | textos y subtítulos |
| F3 | — | audio |
| F4 | — | color, encuadre, máscaras y efectos |

## Qué proyectos salen en el móvil
Él eligió los tres orígenes:
1. **Los que monta la cola** (`cola_reachit.js`): al acabar un montaje → `movil_pc.publicarMontado`. Además publica una vez
   por sesión los montados de este equipo de los últimos 14 días.
2. **Los del PC:** cada vez que se guarda un proyecto en el RandomEditor del PC (`onMovilGuardado`, con 60 s de espera).
3. **Nuevos desde Brutos:** en el móvil, en Brutos, «Editar en el móvil» con clips elegidos → `nuevos[id]` en el índice;
   el PC que monta ese negocio (o el que tiene abierto ese perfil, si es un canal) baja los clips, crea el proyecto y lo
   publica.

Los perfiles locales (`local-…`) no tienen nube: el móvil avisa y no abre.

### Abrir uno concreto y pedírselo al PC (4.48.1)
Él: «si le doy a editar en el RandomEditor no hace absolutamente nada». En el móvil, ese botón de un vídeo montado en Brutos
llamaba a `studioFS.abrirEditor`, que solo existe en el PC.

Ahora funciona así:
- **El botón:** lanza el evento `rs-editor-movil {nombre, equipo}`. `Principal.jsx` lo recoge y abre `EditorMovil` con
  `abrir`. En el móvil ya no salen «Ver vídeo» ni «Abrir carpeta».
- **La lista (`Lista`, `buscar`):**
  - Si el proyecto está completo, se abre.
  - Si no está, o le faltan vídeos, escribe `índice.piden[id] = {nombre, equipo, bajar:true, estado:"pendiente"}` con
    timbre. Mientras espera, mira el índice cada 5 s y se abre solo cuando el pedido pasa a `hecho`.
  - El aviso dice si ese PC está apagado. Lleva «Abrir ya (sin N vídeos)» y «Cerrar aviso».
  - Tocar una tarjeta con «Faltan N» hace lo mismo.
- **El PC (`movil_pc.atenderPedido`):**
  - Lo atiende el PC `equipo`, o, si es null, el que tenga el proyecto. Se lo queda con `por` y lo vuelve a leer para
    confirmarlo.
  - Llama a `publicar(nombre, perfil, {bajar:true})`. Si es de un negocio y faltan clips, `cola_reachit.clipsEnDrive` los
    busca en la carpeta de Brutos y `cola-bajar-clips` (en `cola.cjs › bajar`) los baja a los brutos de ese perfil. Se
    apuntan para borrarse con el visto bueno. Después se prepara otra vez.
  - Los pedidos de más de 2 días se borran.
- **Por qué faltaban:** el 6-12 el Portátil publicó sus montados del 30-11 con «Faltan 1/3/5»: sus clips se habían borrado
  con el visto bueno. Los del Ordenador salieron completos, pero tardaron unos minutos (prepara las copias de los 7 clips).
- **Prueba:** `?editormovil=1&abrir=<nombre>` (`&faltan=1` para simular que faltan). El PC de mentira de `prueba_dev.jsx`
  atiende `pedir`.

## La nube (sin medios: Supabase tiene un tope de 5 GB/mes)
- **Índice** `MAIN_SYNC_CODE-<perfil>-editor`: `proyectos[id]` (nombre, equipo, fecha, version, dur, formato, mini,
  faltan, error, `movil`, `aplicado`, `pedido`, `exp`), `nuevos[id]` y `pcs[eq]` (latido cada 5 min; el móvil da un PC
  por apagado a los 8 min).
- **Cada proyecto** `…-editor-<id>` (id = 12 caracteres `[a-z0-9]`): `paquete` (lo que publica el PC, con los ids de Drive
  de cada copia) y `edicion` (`{version, base, fecha, proyecto, de:"móvil"}`).
- El backend (`rderandom-backend/lib/seguridad.js` y `api/datos.js`) solo deja esos códigos, con un tope de 3 MB, y con
  `timbre` toca «editor» para despertar al PC. **Desplegado el 6-12** (wrangler).
- **Los archivos van por Drive**, nunca por Supabase. El PC sube copias ligeras: vídeo 720 sin sonido, sonido mono a
  32 kHz (m4a), tira de fotogramas, imágenes, fuentes y la miniatura.

## Archivos
- `electron/movil.cjs` (proceso principal):
  - `movil-preparar`: hace las copias y el proyecto «del móvil». Las rutas pasan a `m:<id><.ext>`; la extensión hace
    falta para que el regex `IMAGEN` reconozca las imágenes.
  - `hacerAudio` (mono, 32 kHz, 96k) y `hacerOnda` (pico cada 50 ms en base64, `<id>.onda.txt`).
  - `movil-subir` y `movil-subir-uno`.
  - `movil-aplicar`: devuelve lo del móvil al proyecto del PC. Si el PC también lo había tocado (`base` distinta),
    lo guarda aparte como «… (móvil)». Al acabar manda `editor-movil-cambio {nombre, copia}` a todas las ventanas.
  - También `movil-exportar`, `movil-bajar` y `movil-nuevo`.
- `src/movil_pc.js` (orquestador del PC, en `main.jsx › iniciarMovilPC`):
  - Una sola cola (`enCola`).
  - `publicar` se salta la subida si el md5 y los medios no han cambiado.
  - `aplicar`, `exportar` y `nuevo`.
  - `vuelta()` cada 60 s y al timbre «editor». Solo atiende entradas cuyo `equipo.id` es este PC, y aplica lo del móvil
    cuando lleva 30 s quieto.
  - Al exportar sube el mp4 ligero y la miniatura a «exportados» y manda el aviso «Vídeo exportado».
- `src/editor_movil/`:
  - `nube.js`: leer y escribir el índice y los proyectos.
  - `medios_movil.js`:
    - Baja de Drive (con el token de la nube y el de Drive) y guarda en la Cache API del móvil; lo que no se usa en
      10 días se borra.
    - Pasa al visor `m:<id>` → `blob:`.
    - `proveedorAudio`: descodifica con OfflineAudioContext, como mucho unos 12 minutos a la vez, en trozos de 30 s
      para `motorAudio`, con `sinTempo`.
  - `EditorMovil.jsx`:
    - **Lista:** se sondea cada 15 s mirando antes la fecha. Muestra los chips de cada PC y de cada estado.
    - **Editor:** el MISMO visor (`Vista`) y el mismo modelo que el PC, con historial deshacer/rehacer.
      - Operaciones: dividir, borrar, quitar antes/después, duplicar, silenciar y portada; desde la 4.50.0 (M1), lo de
        «Fase M1 hecha» (abajo).
      - La línea de tiempo tiene el cabezal fijo en el centro, se desplaza con el scroll nativo, se pellizca para el
        zoom y se recorta con asas. Solo pinta lo visible.
    - **Guardado automático** a los 2 s, solo si hay cambios (tope de 2,8 MB). Al volver atrás, guarda ya.
    - `hojas_movil.jsx` (4.50.0): las hojas de parámetros (`Regulador`, `Hoja`, `HojaVolumen`, `HojaVelocidad`,
      `HojaPistas`, `HojaMarcadores`) y su CSS `.hm-*`.
    - `textos_movil.jsx` (4.51.0): `Teclado` (escribir encima del teclado), `HojaMeterTexto`, `HojaEstiloTexto`,
      `HojaSubtitulos`, `HojaTarjeta`, `HojaGuion`, `PRESETS_BASE` y su CSS `.tm-*`.
    - `encuadre_movil.jsx` (4.52.0): `HojaEncuadre` (con el efecto de entrada), `HojaColor`, `HojaMascara`, `HojaFormato`,
      `HojaAtributos`, `CapaGestos` (los gestos en el visor) y su CSS `.em3-*`.
    - `pc_movil.jsx` (4.53.0): lo que se pide al PC: `GenerarSubs`, `HojaVozIA`, `HojaBiblioteca`, `HojaMejorarVoz`,
      `SeguirCaraMovil`, `EsperaPC` (la espera que bloquea) y su CSS `.pc-*`.
    - `tareas_pc.js` (4.53.0): las cuentas que hace el PC con lo pedido (copias de las del editor del PC) y el catálogo.
    - **HojaExportar:** pide al PC, enseña el progreso, «Ver el vídeo» y «Guardar en el móvil» (hoja de compartir).
  - `prueba_dev.jsx`: solo en vite (`?editormovil=1`), con una nube de memoria y un PC de mentira; los archivos salen
    de `http://localhost:5197/`.
- `src/Principal.jsx`: en el móvil, la pestaña RandomEditor abre `EditorMovil` (en un perfil local, un aviso).
- `src/brutos.jsx`: «Editar en el móvil» (solo fuera del PC y con los clips en Drive).
- `src/editor/RandomEditor.jsx`: `onEditorMovilCambio`.
  - Si el proyecto abierto es el que se editó en el móvil y no hay nada sin guardar, se recarga solo y se queda donde
    estaba el cabezal.
  - Si hay cambios sin guardar, avisa de que guardar pisaría lo del móvil.
  - Si se guardó aparte («copia»), lo dice.

## Barra adaptable del PC (4.48.0)
Él: en el portátil, «Exportar vídeo» y «Programar en redes» se iban a una segunda fila.

La barra ahora tiene dos partes:
- `rd-barra-izq`: el logo, el nombre, el estado y las herramientas. Si no cabe, se desliza sin barra visible.
- `rd-barra-der`: fija (`flex:none`). Lleva «Volver al original», «Exportar», «Programar» y «Guardar cambios».

Según el ancho:
- **≤1700 px:** se quitan los textos largos (`.rd-opc`: «en cortes», «Quitar el aire»).
- **≤1450 px:** se quitan el logo, « vídeo» y « en redes» (`.rd-opc2`) y el alto, y el zoom queda en 90 px.
- **≤1150 px:** se quita el estado y el nombre se estrecha.

La barra de herramientas (`rd-herr`) se desliza si no cabe. Medido el 6-12: una fila de 49 px a 1920, 1600, 1366, 1280 y
1024 px, incluso con los cuatro botones de la derecha a la vez.

## Pruebas
- **Móvil:** `node scratchpad/servir_movil.cjs` (puerto 5197, con el paquete BMW de Carental preparado por
  `movil-preparar`), luego vite en `?editormovil=1` a 393×852. Ganchos: `window.__editorMovil` y `window.__pruebaMovil`.
- **PC en el navegador:** con un `window.studioFS` de mentira (un Proxy con `redLista` y lo demás vacío), importar
  `/src/editor/RandomEditor.jsx` con el React de `/node_modules/.vite/deps/react.js?v=<hash>` y montarlo en un div.
- **Sin probar aún:**
  - El pellizco en un móvil de verdad.
  - El desbloqueo del sonido y la memoria en iOS.
  - Que la cuenta de Google del móvil vea las copias que subió el PC (si no, sale «Esta cuenta de Google no ve las
    copias…»).

## Trampas
- `brutos.jsx` y `RandomEditor.jsx` tienen finales CRLF: hay que parchearlos con Node, pasando a LF y volviendo a CRLF.
  Con heredocs de Python las barras invertidas se rompen.
- No guardar `edicion` sin cambios: el PC creería que hay algo que aplicar.
- El móvil nunca escribe medios en Supabase; solo JSON.

## El sonido en el móvil (4.49.1)
Él, 7-12: «el sonido no se escucha». En Chromium sonaba bien: los 10 trozos estaban listos y el contexto en `running`.
El problema es del propio móvil.

Los motivos y lo que se hizo (en `motorAudio.js › desbloquear`):
- **El interruptor de silencio del iPhone:** el sonido de una web es «ambiente» y no suena con el iPhone en silencio.
  - Se pone `navigator.audioSession.type = "playback"` (iOS 17 o más).
  - En los iOS anteriores, un `<audio>` mudo en bucle (WAV generado en el código), arrancado en el mismo toque.
- **La frecuencia:** el contexto ya no fuerza 48 kHz en el móvil (en el PC sí), porque forzar otra frecuencia en un iPhone da
  cortes o silencio. Además, se reanuda al volver a la app (`visibilitychange`) y si iOS lo «interrumpe».
- **Si la descodificación a 32 kHz falla**, se reintenta con el contexto de verdad (`medios_movil.proveedorAudio`). Los fallos
  se apuntan en `localStorage.rs_movil_audio`.
- **Si a los 3 s no suena nada**, el editor lo dice:
  - el contexto no ha arrancado;
  - el trozo ha dado error;
  - el proyecto no tiene el sonido (por ejemplo, al PC le faltó `hacerAudio`).
- **Sin probar en un iPhone de verdad.**

## Plan: llevar el editor del PC al móvil (análisis del 7-12)
Él: «le faltan muchísimas opciones… mete la máxima cantidad de opciones del RandomEditor de PC en el del móvil,
adaptándolo a su formato», tomando como referencia CapCut y otros editores con versión de PC y de móvil.

**Lo que se encontró:**
- Casi todo lo del PC solo cambia el modelo (`modelo.js`), que es el mismo en el móvil. Falta la interfaz táctil, no el
  motor.
- Solo dependen del PC (Whisper, ffmpeg, Python o la biblioteca local):
  - generar subtítulos;
  - mejorar o aislar la voz;
  - quitar el aire;
  - las voces de texto a voz;
  - seguir la cara o rastrear;
  - meter efectos;
  - la biblioteca de música y efectos;
  - meter archivos;
  - los predefinidos (guardados en el disco).

**Cómo lo hacen los demás (CapCut móvil, Premiere en iPhone, KineMaster, VN):**
- Vista arriba, la fila de transporte (tiempo, ▶, deshacer y rehacer, ◆ keyframe) y la línea de tiempo con el cabezal fijo
  en el centro.
- **Una barra de abajo en dos niveles:**
  - la raíz, sin nada elegido: Editar, Audio, Texto, Subtítulos, Superposición, Efectos, Ajustes y Formato;
  - la contextual, con un clip elegido: Dividir, Velocidad, Volumen, Animación, Máscara, Color… con «‹» para volver.
- **Cada parámetro, en una hoja** que sube hasta media pantalla: el regulador con su número y un ✓. La vista se sigue viendo.
- **Gestos sobre la vista:** arrastrar mueve, pellizcar escala, girar con dos dedos rota. Si hay keyframe, se guarda en él.
  Lo mismo para los textos, los subtítulos y las máscaras.
- **Keyframes:** vara + ◆ + cambiar el valor. En vez del gráfico de curvas, las curvas predefinidas.
- **Pistas:** solo se despliegan las de la categoría activa; el resto quedan plegadas en líneas de color.
- **Pulsación larga** para levantar un clip y moverlo, y tiradores gruesos (de 44 px tocables).
- **Lo que el móvil quita:** el editor de curvas, el seguimiento, la limpieza de ruido y la multiselección compleja.

**Propuesta por fases (una versión cada una; él prueba antes de seguir):**

| Fase | Qué entra |
|---|---|
| M1 | Estructura CapCut (barra raíz/contextual, hojas, ◆, pistas plegables, pulsación larga para mover libre e incluso a otra pista, imán) + corte: cuchilla, cerrar huecos, copiar/pegar, saltar entre cortes, marcadores, pantalla completa, guías + audio del clip: volumen con ◆, fundidos, extraer audio, silenciar/bloquear pista, «bajar al hablar», velocidad y tono |
| M2 | Textos (meter con los estilos del PC, escribir con el teclado, estilo, animación, arrastrar en la vista) + subtítulos (corregir tarjetas, estilo de pista, posición, color por palabra, plantilla) + guion (quitar lo elegido, muletillas, destacar) |
| M3 | Encuadre con gestos (escala, posición, giro, opacidad) con ◆ y curvas + zoom en cortes + formato 9:16/16:9 + máscaras con gestos + color (filtros y ajustes) + efecto de entrada + copiar/pegar atributos |
| M4 | Lo del PC, pedido desde el móvil como la exportación (el PC lo hace y lo sube): generar subtítulos, mejorar voz, quitar el aire, voces, música y efectos de la biblioteca, seguir la cara |

**Margen de las copias:** ya existía. `movil.cjs › tramos` copia lo usado ±30 s (`MARGEN`), y entero un archivo de hasta 10 min (`ENTERO`). Un corte se puede alargar hasta ahí.

**Sus respuestas (7-12):**
- Orden: M1 → M2 → M3 → M4.
- Lo que solo hace el PC se pide desde el móvil (como la exportación).
- Pidió 5 s de margen en las copias, pero ya había 30 s (y el archivo entero si dura menos de 10 min): no hizo falta tocarlo.
- Edita con un **iPhone**: probar el sonido también con el interruptor de silencio puesto.

## Fase M1 hecha (4.50.0)
- **Barra de dos niveles:**
  - raíz (nada elegido): Editar, Dividir, Quitar antes/después, Pegar en la vara (si hay algo copiado), Pistas,
    Marcadores, Imán, Guías Shorts y Portada aquí;
  - contextual (con un clip): «‹ Clip», Dividir, Volumen, Velocidad, Borrar, Quitar antes/después, Duplicar, Copiar,
    Cortar, Pegar, Extraer sonido y Silenciar. Mientras hay una hoja abierta, la hoja ocupa el sitio de la barra.
- **Hojas** (`hojas_movil.jsx`), con regulador, −/+, el número y «Listo»; cada arrastre es un solo paso de deshacer:
  - Volumen (0-200 %, en dB y %) con ◆ en la vara (la misma lógica que `alternarKfVol` del PC) y fundidos de entrada y
    salida (hasta 5 s o medio clip). Con varios clips elegidos se aplica a todos.
  - Velocidad (0,25-3x, regulador logarítmico y botones), «cambiar el tono» y «flujo óptico» (este lo hace el PC al
    exportar).
  - Pistas: principal magnética; por pista silenciar, «bajar al hablar» (solo sonido), bloquear y cerrar huecos.
  - Marcadores: poner o quitar en la vara, lista con saltar, nombre y color. Se ven como rombos en la regla y se tocan
    para ir.
- **Mantener pulsado un clip (0,35 s)** lo levanta (vibra si el móvil deja); se arrastra en horizontal y a otra pista
  del mismo tipo que no esté bloqueada. En la principal magnética se reordena cuando su centro pasa el del vecino (como
  CapCut). Cerca de los bordes la línea corre sola. Todo el arrastre es un paso de deshacer.
  - Trampa: el touchmove/touchend se escucha en el **elemento tocado**, no en la línea: al cambiar de pista React lo
    vuelve a crear y el toque sigue llegando al viejo, ya fuera de la página (si no, el clip se quedaba «levantado»).
  - En una pista bloqueada no se levanta.
- **Imán** (se recuerda en `localStorage.em_iman`, puesto por defecto): al mover y al recortar con las asas se engancha a
  menos de 12 px a la vara, a los marcadores y a los bordes de los demás clips.
- **Transporte:** tiempo/total, ⟨ corte anterior, ▶, corte siguiente ⟩ (`M.puntosDeCorte`) y pantalla completa (el visor
  a toda la pantalla con una ✕).
- `data-clip` también lo usa el `Vista` en sus capas: para buscar un clip de la línea usar `.em-clip[data-clip="…"]`.
- **Queda fuera de M1:** plegar pistas por categoría (con pocas pistas no hacía falta).
- Probado en vite a 393×852 con toques simulados (`TouchEvent`): todo lo de arriba, sin desbordar. **Sin probar en un
  iPhone de verdad.**

## Fase M2 hecha (4.51.0): textos, subtítulos y guion
- **Barra raíz:** «Texto», «Subtítulos» y «Guion». Con un texto elegido: «Escribir» y «Estilo». Con una tarjeta de
  subtítulos: «Corregir» y «Palabras y sitio».
- **Meter un texto** (en la vara): Título (en la línea del título, todo lo que queda de vídeo), Texto (centro, 3 s) o uno
  de sus predefinidos. Misma lógica que `meterTexto` del PC. Se abre el teclado al momento.
- **Escribir:** `Teclado` es una capa fija que sigue a `visualViewport` (top/height): el cuadro queda justo encima del
  teclado del iPhone. Todo lo escrito es un paso de deshacer (`alGesto` inicio al abrir, fin con «Listo»). En una tarjeta
  usa `M.retextoTarjeta` (mismas palabras = mismos tiempos y colores).
- **Estilo del texto** en pestañas: Estilo (tamaño, color, contorno, sombra, halo, acento), Sitio (centrar, línea del
  título, X/Y, una línea, ancho máximo), Animación (entrada y salida con su duración) y Predefinidos.
- **Subtítulos:** Plantilla (con muestra), Estilo (color, tamaño, contorno, sombra, cursiva, restablecer, quitar) y Sitio
  (X/Y, «Todas a este sitio»). Generarlos sigue siendo del PC (M4).
- **Tarjeta:** corregir, color por palabra (normal, verde, rojo, amarillo) y sitio propio (X, altura, tamaño, «Como
  todos»).
- **Guion:** tocar una palabra va ahí; «Elegir varias» + primera y última palabra; «Quitar lo elegido»
  (`M.quitarTramos`), «Quitar muletillas» y «Destacar palabras».
- **En el vídeo, con el dedo:** `CapaTextos` y `CapaSubtitulos` (Textos.jsx/Subtitulos.jsx) pasan de eventos de ratón a
  eventos de puntero (`touch-action:none`), igual en el PC. En el móvil, tocar un subtítulo sin moverlo elige su tarjeta
  (solo con `pointerType` touch: el PC no cambia). El visor solo recibe en `sel` los textos y subtítulos elegidos (sin el
  `Transformador` de los vídeos, que llega en M3).
- **Con una hoja abierta la línea de tiempo encoge** (`.em-linea.baja`) para que el vídeo se vea más grande.
- **El PC manda los estilos de texto:** `movil.cjs › textosInfo()` mete en `subsInfo.textos` los estilos de título y
  normal (los de `clon/textos.py`) y sus predefinidos (`predefinidos.json › textos`); así sus fuentes se copian y suben
  como las de los subtítulos. `movil_pc.js` vuelve a mandar una vez los paquetes que aún no lo llevan. Sin eso (un PC con
  una versión de antes), el móvil usa `PRESETS_BASE` y la letra se ve con la de reserva (se exporta bien).
- Probado en vite a 393×852: meter, escribir, deshacer, estilo, arrastrar en el vídeo con toques simulados, plantillas,
  tarjetas, guion. **Sin probar en un iPhone de verdad** (sobre todo el teclado).

## Fase M3 hecha (4.52.0): encuadre con gestos, máscaras, color y atributos
- **Con un clip de vídeo (o imagen) elegido:** «Encuadre», «Máscara» y «Color» en su barra, y su recuadro en el visor (el
  `Transformador` del PC; con la hoja «Máscara», el `EditorMascara`). Para eso `selVista` lleva también el clip visual
  elegido y Vista recibe `cambiarClip` y `editarMascara`.
- **Gestos en el visor (`CapaGestos`):** una capa transparente encima del vídeo (`z-index:20`, `touch-action:none`) con
  eventos de puntero. Un dedo mueve; dos amplían, giran y mueven con su punto medio. Mismo imán que el PC: centro y bordes
  a 8 px de pantalla (líneas rosas), escala a «encajado» y «llenar», giro a 0/±90/180. Cada gesto es un paso de deshacer;
  se para la reproducción al empezar. Un toque sin mover sigue siendo reproducir/pausa (el clic de después de un gesto se
  traga). Si la vara no está sobre el clip, la capa no hace nada. Con la hoja «Máscara» abierta, los gestos mueven, amplían
  (w y h, o los puntos de la libre) y giran la MÁSCARA, pasando el movimiento al lienzo del clip como `EditorMascara`.
- **Encuadre:** Encajar, Llenar, Centrar, saltar entre ◆, y Escala/X/Y/Giro/Opacidad con su ◆ (`alternarKf`) y, en un ◆
  que no es el primero, la curva hasta él (`curvaKf`). «Restablecer» quita solo los ◆ de encuadre (no los de volumen).
  Pestaña «Efecto de entrada»: Ninguno/Golpe con estela/Desenfoque, su duración y «Quitar también el salto de zoom».
- **Color:** Filtros (los 13 del PC) con su intensidad, y los 13 ajustes con −/+. «Restablecer el color».
- **Máscara:** «Tus máscaras» (las predefinidas del PC, con `ponerMascara`), las 8 formas, Centrar/Todo el ancho/Todo el
  alto, Ancho, Alto (o Grosor), Giro, Redondeo, Difuminado e Invertir. Los puntos de la libre uno a uno siguen en el PC.
- **Barra raíz:** «Formato 9:16/16:9» (`M.LIENZOS`, como `formato` del PC) y «Zoom en cortes» (`M.zoomCortes`; otra vez lo
  quita).
- **Atributos:** «Copiar atributos» con un clip, texto o tarjeta elegido (`copiarDe`); con otros de su clase elegidos sale
  «Pegar atributos» → hoja con los apartados (Todos / Solo los cambiados / Ninguno), «Pegar en N elegidos» y «En toda su
  pista» (`pegarEn`, igual que el PC).
- **El PC manda las máscaras predefinidas:** `textosInfo()` añade `mascaras` (`predefinidos.json › mascaras`) a
  `subsInfo.textos`; `movil_pc.js` vuelve a mandar una vez los paquetes sin ellas.
- Probado en vite a 393×852 con toques simulados (PointerEvent touch): mover (50 px → 391 px de lienzo), pellizcar ×2 y
  girar 17°, deshacer cada gesto, ◆ y curva, entrada, filtros y ajustes, máscara movida y ampliada con los dedos, pegar
  atributos en otro clip, formato y zoom en cortes; toque = reproducir, arrastre no. **Sin probar en un iPhone de
  verdad**: los gestos con dos dedos y si Safari pinta el color (filtro SVG sobre vídeo).

## Fase M4 hecha (4.53.0): lo que solo hace el PC, pedido desde el móvil
- **Cómo va (como la exportación):** el móvil guarda, deja `pide = { id, que, en (la vara), … }` en su entrada del índice
  (con timbre) y enseña `EsperaPC`, que **no deja editar** (lo de aquí se mezclaría). El PC que mandó el proyecto lo ve en
  su vuelta (`movil_pc.js › hacerTarea`): aplica lo editado en el móvil (`aplicar`; si hubo copia por conflicto, error),
  lee el proyecto (`movil-leer`), lanza el clon (`movil-clon`, solo los comandos de `CLON_MOVIL`, `@proyecto` = la ruta
  del proyecto, con el entorno de Claude para `--ia`), cambia el proyecto con `editor_movil/tareas_pc.js`, lo escribe
  (`movil-escribir`, que avisa al editor del PC si lo tiene abierto) y lo vuelve a publicar. El progreso va a
  `entrada.tarea = { pedido, que, estado: preparando|haciendo|subiendo|hecho|error, paso, frac, resumen, error, version }`
  (cada 10 s como mucho). El móvil mira el índice cada 4 s; con «hecho» **recarga** el paquete nuevo en el mismo instante
  y enseña el resumen. Como `aplicado.version` = la edición del móvil, no sale el aviso de «versión más nueva».
- **Cancelar** solo mientras el PC no lo ha empezado (quita `pide`). «Volver a la lista» con el PC trabajando: al volver
  a entrar se sigue esperando (se mira el índice fresco al abrir). Si el PC está apagado, lo dice y espera.
- **Qué se pide:**
  - Subtítulos (hoja «Subtítulos»: sin pista, «Generar»; con pista, pestaña «Generar» que avisa de que se pierde lo
    cambiado a mano): plantilla, «Corregir con la IA» y su contexto → `redsubs` + `M.ponerSubtitulos`.
  - «Quitar el aire» (barra raíz, con confirmación) → `redaire` de cada archivo de la principal + `M.quitarAire`.
  - «Mejorar voz» (con un clip que suena): mejorar 0-100 y aislar → `redvozproc`; «Quitar» lo hace el móvil solo
    (`voz: null`). La voz procesada ya viajaba en el paquete (`movil.cjs`), así que el móvil la oye.
  - «Voz IA» (barra raíz): texto, voz del catálogo, velocidad y tono → `redtts` + una pista de audio en la vara.
  - «Música y sonidos» y «Efectos» (barra raíz): la biblioteca del PC con búsqueda y categorías → `redbiblio` (por
    `claveSonido`, nombre y carpeta, igual en cualquier PC) o `redefectos`/`redefecto` (+ su sonido si se quiere), en la vara.
  - «Seguir la cara» (pestaña de «Encuadre» de un clip de vídeo): dónde quedan los ojos, seguirla o fija, ampliación
    justa o a mano → `redcara` + la cuenta de `seguirCara` del PC (`caraEnClip`).
- **El catálogo** (voces, música, efectos de sonido y visuales, **sin rutas**) va aparte, en `codigoCatalogo(perfil)`,
  no en cada paquete: el PC lo manda cada 12 h si cambió (`publicarCatalogo`, firma en `rs_movil_cat_<perfil>`) o al
  momento si el móvil lo pide (`indice.pideCatalogo`). Las hojas lo leen al abrirse y, si no está, lo piden y miran cada 8 s.
- **No se oye antes** la música ni los efectos en el móvil (no hay copia hasta que el PC la mete).
- Probado en vite a 393×852 con el PC de mentira de `prueba_dev.jsx` (catálogo pedido, meter música, seguir la cara con
  una edición sin guardar delante, cancelar, quitar el aire, generar subtítulos, salir y volver esperando) y las cuentas
  de `tareas_pc.js` con el proyecto real. **Sin probar de punta a punta** con el PC de verdad (el clon y el envío).

## Botón «Guardar» a la vista (13-12, 4.114.2)
- **Qué pasó:** editó «Carental - Black Friday» de urgencia desde el móvil y creyó que no se podía guardar: «solo me da la opción de exportar».
- **Lo que de verdad había:** se guardaba solo cada 2 s (31 guardados, el último a las 15:14). El Ordenador lo aplicó a los 10 s y lo exportó a las 15:16 (121 MB). No se perdió nada, pero el único rastro era un «Guardado» pequeño bajo el título.
- **Ahora:**
  - En la cabecera hay un botón «Guardar», con borde dorado, al lado de «Exportar».
  - Al pulsarlo guarda ya, aunque no haya cambios, y avisa al PC al momento (timbre).
  - Después mira el índice cada 4 s, durante 2 min como mucho, hasta que el PC lo ha pasado a su proyecto (`aplicado.version ≥ edV`).
  - Bajo el título sale el estado: «Se guarda solo» → «Guardando…» → «Guardado» → «Guardado en el PC», o «Sin conexión».
- Probado a 393×852 con `?editormovil=1`: el «PC» se simuló poniendo `aplicado` a mano.

## Crear y editar rápido (22-12, RandomEditor 1.19.0)
Él: «cuando quiera editar algo rápido con el móvil o crear algo rápido con el móvil, que pueda hacerlo».
- **Nuevo vídeo desde el móvil** (`nuevo_movil.jsx`, arriba en la lista): se eligen vídeos del carrete, se ordenan, se les pone
  nombre y se suben a Drive (`RandomStudio/<perfil> - .Movil/subidos`) por trozos de 8 MB; si se corta la red, sigue por donde
  iba, y lo ya subido no se repite. Después usa `índice.nuevos` como «Editar en el móvil» de Brutos: el PC los baja a
  `Del móvil/<nombre>`, crea el proyecto (60 fps) y se abre solo (`em_espera_nuevo`). Los canales suben con el Drive conectado en
  el móvil; los negocios, con la sesión de la empresa.
- **No se pierde nada al salir:** se guarda en el acto con el gesto de atrás, al cambiar de app y al bloquear. Antes se perdían
  los últimos 2 s.
- **Mismas reglas que el PC** (`M.aplicarCambio`): la cámara enlazada y los subtítulos siguen a los cortes.
- Deshacer y rehacer, junto al vídeo; arriba cabe el nombre. Animación de entrada y salida, Enlazar y Desenlazar, y un buscador
  con más de 6 proyectos. La hoja de Exportar ya no se cierra al tocar fuera.
- **Sin probar en un teléfono de verdad:** la subida a Drive y la pantalla encendida mientras sube (probado con la nube de
  mentira de `prueba_dev.jsx` a 393×852).

## Recortar con el dedo y la barra, como en CapCut (22-12, RandomEditor 1.19.2)
- **Fallo:** al recortar por el borde un clip de la principal con algo encima, lo de encima cambia de fila, la línea se repinta y el
  asa que se estaba tocando se crea otra vez: el «soltar» no llegaba. El recorte se veía, pero no se guardaba ni se podía deshacer
  hasta el siguiente cambio. Ahora se escucha en `window` (con su `pointerId`) y cada fila lleva `key={pi.id}`.
- Al recortar, el visor enseña el fotograma del corte (`verEn`, sin mover la vara) y el clip elegido dice lo que dura.
- El asa mide 18 px a la vista y 44 al dedo. Filas de 32-36 px (antes 24) y la principal de 56.
- Barra de un clip: Dividir, Quitar antes, Quitar después y Borrar, los primeros (antes había que deslizar para borrar). En textos y
  subtítulos, primero Escribir o Corregir.
- Prueba: `_ronda_opus56/pruebas/editor_movil.cjs <app> <nombre> <servidor del paquete>` con toques de verdad a 393, 360 y 430 px.
- `src/movil/movil.css` pone los campos de `.app-shell` a 16 px: los del editor ya medían eso.
