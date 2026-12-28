# RandomHistorias (el estudio de Shorts con Claude)

Lee esto antes de tocar:
- `src/historias.jsx`:
  - `HistoriasView` es el PC, con el disco del estudio;
  - `HistoriasRemoto` es el móvil, o cualquier equipo sin el proyecto, y también la pestaña «Todos los equipos» del PC.
- `src/remoto.js`: publicar el estado, las órdenes entre equipos, la cola y la lista compartida de Terminadas.
- `src/ideas_nube.js`: las ideas con la nube.
- `src/cola.jsx` y `electron/historias.cjs`.

Este manual se empezó el 1-12-2026. Lo de antes está en los comentarios del código; amplíalo al tocar cada parte.

## Equipos
- **Portátil:** es el «origen». Tiene `.origen_kit` en `E:\A RdeRandom\RandomHistorias` y guarda TODOS los Shorts en `.historiaslistas` y en `Vídeos RDR\Editados\RandomHistorias`.
- **Ordenador:** hace historias, sube cada Short a Drive (`driveAuto`) y el portátil se lo baja.
- Cada equipo publica su estado en `estado_remoto`: historias, tarea, ideas (30 como mucho, sin las descartadas) y `capacidad`, que incluye `drive`, `claude`, etc.
- La pestaña Equipos enseña lo que le falta a cada uno (`SaludEquipo`), por ejemplo «Sin Drive conectado».

## Terminadas entre equipos (1-12, 4.32.8)
La lista compartida es la tabla `terminadas`, a través de `/api/pedidos`:
- `accion: "terminadas"` devuelve las filas;
- `terminadas_poner` y `terminadas_borrar` las cambian.

`sincronizarTerminadas()` en `remoto.js` se ejecuta:
- 15 s después de arrancar;
- al entrar en RandomHistorias;
- con el timbre «terminadas»;
- cada 10 min.

Lo que hace en cada vuelta:
1. Trae lo nuevo desde `desde`.
2. Borra aquí lo que se borró en otro equipo.
3. Baja o sube las miniaturas que cambiaron.
4. Manda a la lista lo de aquí que haya cambiado.
5. **Solo en el portátil:** baja de Drive TODAS las que falten en esta vuelta, de una en una y de fondo. Al acabar da UN aviso: «3 historias nuevas del Ordenador: ya están en Editados\RandomHistorias», también al móvil. Mientras baja, la pestaña Terminadas enseña «Bajando de Drive 2/5: «…»». Lo que falla no se reintenta hasta reiniciar la app.
6. **Solo en el portátil:** si hay una terminada de otro equipo SIN Drive, nadie la puede bajar. El portátil le manda a ese equipo la orden `drive_subir`, como mucho una vez cada 6 h por Short y 3 por vuelta.

Requisito: Drive conectado en RandomHistorias → Ajustes en LOS DOS equipos.
- El Ordenador lo necesita para subir.
- El portátil lo necesita para bajar.

En el móvil (sin disco) la pestaña Terminadas solo lee la lista y abre el Short o la miniatura en Drive.

### Lo que pasó el 1-12
Él tenía 7 historias hechas en el Ordenador (65 y 67 a 72) y el portátil «no tenía ninguna».
- **Causa:** el Ordenador tenía Drive desconectado desde el 26-11. Su orden `drive_subir` respondió «Conecta Drive en Historias → Ajustes», y el portátil también lo tenía desconectado.
- Cuando Google rechaza la renovación de la sesión (401), `driveToken()` borra la sesión, y el equipo se queda sin Drive hasta que alguien vuelva a conectarlo.
- **Si vuelve a pasar cada semana**, la app de Google Cloud seguramente está en modo «Testing». En ese modo los permisos caducan a los 7 días; se arregla pasándola a «In production».
- A la vez, la copia de RandomHistorias en la nube tenía 101.302 lápidas duplicadas (5,4 MB) y no se guardaba desde el 29-11. Arreglado en 4.32.7 (`pruneTombs` deduplica).

## Ideas (1-12, 4.32.8: igual en el PC y en el móvil)
- `IdeasUI` es la pantalla, compartida por las dos versiones:
  - categorías: Anime (con un apartado por anime), Miedo, Aleatoria, Sin categoría, Todas y Virales;
  - estado y orden;
  - lista desplegable con Montar, Guardar y Descartar;
  - botones «2 de miedo / 2 de anime / 2 aleatorias»;
  - Virales con «Crear idea» y «Descartar».
- Con pantalla estrecha (≤ 760 px, `useEstrecho`):
  - las categorías son una fila de chips que se desliza;
  - el anime se elige en un desplegable;
  - estado y orden van a dos columnas;
  - el título ocupa su propia línea y los botones van debajo.
- `Ideas` (PC) trabaja con el disco (`estudioIdeas…`) y junta con la nube mediante `sincronizarIdeas()`.
- `IdeasRemotas` (móvil):
  - lee la copia `<MAIN>-randomhistorias-ideas` (`leerIdeasNube`) y le suma las ideas que los equipos publican y aún no han llegado a la nube;
  - lo que se cambia se escribe en esa copia (`cambiarIdeasNube`, con `cambio = ahora`), y los PC lo recogen solos porque gana el `cambio` más nuevo;
  - pedir ideas crea un pedido de la cola `{ tipo: "ideas", args: { n: 2, tipo, pista } }`, o `{ n: 1, viral }` desde un viral. Lo coge el primer equipo libre (`ideasOpciones()` en `remoto.js`).
- `iniciarIdeasFondo()` (en `main.jsx`) junta las ideas del PC con la nube cada 2 min, aunque nadie abra Ideas.
  - Normalmente solo pregunta la fecha de la nube; sube si algo cambió aquí o en la nube.
  - Solo actúa con el perfil RandomHistorias abierto.

## Pestañas del móvil
Historias, Terminadas, Cola, Ideas y Equipos (como en el PC), en un `rs-seg` que se desliza sin barra (clase `rh-desliza`). En la pestaña «Todos los equipos» del PC no salen Terminadas ni Cola, porque el PC ya las tiene.

## Pruebas sin servidor (solo en vite)
`?diseno=1` y `window.__rhFalso = async (que, metodo, cuerpo) => …`, con `que` = `remoto`, `pedidos` o `ideas`, sustituyen al servidor en `remotoApi`, `pedidosApi` y `ideas_nube.js`. En la versión publicada no existe (`import.meta.env.DEV`).

Probado el 1-12 a 375 px y a 1280 px:
- **Ideas:** los chips, el desplegable de anime, desplegar, Guardar y Montar (escriben en la nube y en la cola), «2 de miedo» (pedido con su tipo) y Virales → Crear idea (pedido y viral «usado»).
- **Terminadas:** el enlace de Drive en el móvil.
- **Cola, Historias y Equipos:** nada se sale de los 375 px.

## Rendimiento (1-12, 4.32.12)
Él: «va fatal, se queda pillado, sobre todo al tabular; las ventanas de encima se ven mal; a veces no deja escribir».

**Lo que se vio.** El vigía de tirones (`%APPDATA%\RDeRandom Studio\vigia_tirones.json`) apuntó 200 tirones del proceso principal en 20 minutos, de unos 2 s cada uno. En Windows el teclado, el ratón y el movimiento de las ventanas pasan por el proceso principal, así que cada tirón congela todas las ventanas: lo que escribes no llega y luego entra de golpe, y Alt+Tab se queda pillado.

**Causas:**
- `historias-lista` reducía en cada llamada la miniatura de las ~40 historias (PNG de 1080×1920, unos 30 ms cada una). `historias-detalle` reducía de golpe las ~50 fotos de planos (1,5-2 s sin ceder el turno).
- `useToast` (`base.jsx`) devolvía una función nueva en cada repintado. Las vistas que la tienen en sus dependencias se recargaban enteras sin parar: 313 lecturas de la lista y 142 del detalle en 22 minutos, y Ideas forzaba la sincronización con la nube.
- `huellaDe()` (base/kit) recorría todo de golpe (1,8 s). `kitc.cambios()` releía el kit entero en cada `estudio-ajustes` (~190 ms, cada pocos segundos).
- El recuadro «Claude de …» de la barra lateral quedaba atrapado en su capa y la zona principal se pintaba encima.
- (Desde la 4.32.7) Al volver a la ventana se bajaban las 101.302 lápidas duplicadas de RandomHistorias.

**Arreglos:**
- La miniatura reducida se guarda en memoria por ruta, tamaño y fecha (`_miniCache` en historias.cjs y `_miniRec` en recopilaciones.cjs).
- El detalle cede el turno cada 4 fotos y `huellaDe` cada 25 archivos.
- `useToast` usa `useCallback`.
- `kitc.listar` recuerda la huella de cada archivo mientras no cambien su tamaño ni su fecha.
- El recuadro de Claude se pinta con un portal en `document.body`.

**Regla para el futuro:**
- Nada síncrono y pesado en el proceso principal: ni `*Sync` en bucles grandes ni `nativeImage` sin caché.
- Mira el vigía antes de suponer.
- Las funciones que se pasan a las vistas deben ser estables.

## La «burbuja» de la app de Claude (2-12, 4.32.13-4.32.15)
La app de escritorio de Claude es una app empaquetada (MSIX). Un programa que se arranca desde una de sus terminales se queda dentro de su AppData virtual: `%LOCALAPPDATA%\Packages\Claude_pzs8sxrjxfjjc\LocalCache\Roaming\RDeRandom Studio`. Ahí el Studio tenía otra llave de cifrado (otro «Local State»), otra sesión y otros iconos.

**Síntomas:**
- Permisos de Claude que «caducaban» de un día para otro.
- «Este equipo no tiene ninguna cuenta guardada».
- Pedir iniciar sesión otra vez.
- Icono en blanco en la barra de tareas.

Además, si un archivo ya existía en la carpeta de verdad, la burbuja lo sobrescribía en su sitio, pero cifrado con su llave.

**Arreglos:**
- `electron/burbuja.cjs`:
  - `enBurbuja()` detecta que el Studio corre dentro de la burbuja. Entonces avisa y no toca accesos directos.
  - `rescatar()` se ejecuta al abrir, fuera de la burbuja. Descifra con la llave de la burbuja (DPAPI + AES-GCM) los permisos de Claude y las claves de voz, sean de la burbuja o de la carpeta real, y los vuelve a guardar con la llave de verdad. Nadie los ve. Las copias de la burbuja quedan como `.rescatado`.
- Iconos con el sufijo `-r` y la ventana principal con `appId` `com.rderandom.studio.ventana`, porque Windows guardaba la hoja en blanco.
- **Regla:** NUNCA arrancar el Studio desde una terminal de Claude. Para reiniciarlo, usar el Programador de tareas:
  - `Register-ScheduledTask` + `Start-ScheduledTask` con `E:\A RdeRandom\RandomStudio\App\RandomStudio.exe`.
  - Un diagnóstico fuera de la burbuja se lanza igual (`_trabajo/diag_burbuja/diag.ps1`).

## Subir a YouTube (3-12, 4.39.0)
Él: «se me olvida subirlos y tengo muchos acumulados». Pestaña **YouTube** en RandomHistorias (PC y móvil) y vista **Historias** en el Calendario del perfil RandomHistorias. Código: `src/programar_historias.jsx` (pantalla, subida y fondo) y `src/yt_horario.js` (horario y plantilla).

**Nada se sube sin su OK:** cada Short tiene su botón «Programar».

**El estado vive en la lista de Terminadas:** columna `yt` (jsonb) de `terminadas`.
- Se escribe con `ponerYtTerminada(nombre, cambios)` (`remoto.js`), que manda `terminadas_poner` con `{ nombre, yt }`.
- En el servidor gana el `yt.cambio` más nuevo. Una fila que no existe no se crea solo con `yt`.
- Estados:
  - `propuesto` (sin estado: no se guarda, se calcula);
  - `pedido` (lo sube el portátil);
  - `subiendo`;
  - `programado` (con `videoId`);
  - `publicado`;
  - `ya` (subido a mano);
  - `error` (con `error`);
  - `fuera` (no se sube).
- Otros campos: `cuando`, `titulo`, `descripcion`, `mini` («entrega» o `{ seg }`) y `aviso`.

**Propuestos:** `planYt()` pone los Shorts sin hora, del más antiguo al más nuevo, en el siguiente hueco libre del horario.
- El hueco necesita al menos 45 min por delante.
- Horario de partida: 17:10, 20:10 y 23:10.
- Todos los equipos calculan lo mismo. El móvil usa el horario que publica el portátil en su estado (`datos.ytHistorias`).
- Mover un Short (arrastrar a un hueco libre o cambiar fecha y hora en la tarjeta) fija su `cuando`. Si ya está programado, se cambia también en YouTube (`ytUpdateSchedule`).

**Programar:**
- En un PC que tiene el vídeo, `subirYt()` hace esto:
  - `ytUpload` (videos.insert en privado con `publishAt` y `selfDeclaredMadeForKids` en false);
  - estado `programado`;
  - aviso al móvil;
  - de fondo, espera a que `processingDetails` sea `succeeded` y pone la miniatura (`thumbnails.set`, JPG de menos de 2 MB con `redes-portada`).
- En el móvil, o en un PC sin el vídeo, queda `pedido`. El portátil lo sube solo: el timbre «terminadas» le avisa, y además hay una vuelta cada 90 s que solo mira la memoria.
- Miniatura:
  - la de la entrega;
  - uno de 6 fotogramas de `<TÍTULO>_sin_interfaz.mp4` (`rh-yt-fotogramas`, de fondo);
  - o una imagen propia (solo en el PC que sube).

**De fondo, solo en el portátil (`iniciarYtFondo`, perfil RandomHistorias):**
1. Los pedidos, de uno en uno.
2. Las subidas cortadas (más de 40 min en `subiendo`) pasan a error.
3. Cada hora, una llamada a videos.list para los programados que ya pasaron su hora:
   - si salió → `publicado`;
   - si sigue en privado más de 3 h → error: mirarlo en YouTube Studio y, si pasa con todos, comprobar que la app de Google Cloud es la misma de RDeRandom.
4. Una vez al día, lee el canal (`detectarSubidos`, ver «Ya subidos» abajo). Después, el aviso de recopilación (`avisoRecopilacion`).
5. El recordatorio al móvil, como mucho cada 12 h: «N Shorts esperando; en las próximas 24 h hay M huecos libres».

**Un pedido cuyo vídeo está en otro equipo (22-12, 4.184.0):** si no está aquí ni en Drive, este PC lo deja en `pedido` para el que lo tiene (lo mira otra vez cada 15 min) y solo
lo pasa a error si faltan menos de 3 h. Antes el Ordenador lo daba por fallido a los 4 min. Los Shorts hechos fuera de la cadena (serie «SIN GUION») no suben solos a Drive:
los sube a YouTube el equipo que los tiene, con el perfil RandomHistorias abierto.

**Conexión (corrección del 4-12):** la subida usa la MISMA conexión que RDeRandom (`ytEnsureToken` y `studioFS.ytUpload` de `datos.jsx`, el mismo proyecto de Google Cloud). La auditoría de YouTube va por proyecto y Manu ya programa vídeos de RDeRandom que salen bien, así que NO hace falta pedirla.
- Cada perfil guarda su sesión (`perfil:randomhistorias:rds_yt_tokens`; RDeRandom usa `rds_yt_tokens` sin prefijo): conectar uno no pisa al otro.
- El inicio de sesión lleva `prompt=select_account consent` (también `ytStartAuth` desde la 4.40.1), para que Google enseñe el selector de cuentas y canales.
- Si el perfil está conectado a otro canal, la pestaña YouTube lo dice en rojo y `subirYt` no sube nada (compara con `CANAL_HISTORIAS`).

**Tutorial para Manu:**
1. Abre RandomStudio en el portátil con el perfil **RandomHistorias**.
2. Pestaña YouTube → si arriba no pone «Canal: RandomHistorias», conecta YouTube.
3. En la ventana de Google, elige tu cuenta y, en el selector de canales, **RandomHistorias** (no RDeRandom). Acepta los permisos.
4. Arriba tiene que salir «Canal: RandomHistorias». RDeRandom sigue conectado a su canal.
5. Solo si la conexión caduca cada semana: console.cloud.google.com → API y servicios → Pantalla de consentimiento de OAuth → «Publicar app», para pasarla de «Prueba» a «En producción».

Si un vídeo sigue en privado pasada su hora: «Subir a mano» (abre la carpeta y YouTube Studio y copia el título y la descripción) y luego «Ya lo subí».

Probado el 3-12 en vite con datos falsos, a 1280 px y a 375 px:
- propuestos en los huecos;
- la tarjeta;
- «Programar» desde el móvil → `pedido` con la hora en UTC correcta (17:10 → 16:10Z).

La subida de verdad no se ha probado: necesita el permiso del canal y su OK.

## Ya subidos, recopilaciones y calendario (4-12, 4.40.0)
Él: «que se vea cuáles están ya subidos y que no me los vuelva a proponer», «las recopilaciones solo con los subidos» y «un calendario con los vídeos de verdad».

**Ya subidos (`detectarSubidos(forzar)` en `programar_historias.jsx`):**
- Con permiso de YouTube, lee la lista de subidas ENTERA (`ytListUploadsFull(Infinity)`: 1 unidad por cada 50, más una búsqueda de 100 unidades). Sin permiso, el RSS público (`rh-yt-rss`, solo los 15 últimos).
- Empareja con `casarConCanal()` en tres niveles:
  - título igual normalizado (sin emojis, signos, mayúsculas ni acentos);
  - «núcleo» sin «EN ESTE PUEBLO» / «AQUÍ» al principio (él retitula al subir);
  - palabras en común ≥ 80 %.
- Si hay varios candidatos, gana el subido más cerca después de hacerse el Short.
- Escribe en `terminadas.yt`: `estado` publicado / programado / ya, `videoId`, `cuando` (fecha real en YouTube), `tituloYt` y `detectado: true`.
- Cuándo: al abrir la pestaña YouTube, Terminadas o Recopilaciones (como mucho cada hora) y de fondo una vez al día. La marca va en `rh_yt_fondo.canal`.

**Corrección 4.40.2 (4-12, Manu: «de los 13 sin subir, varios están subidos desde hace semanas»):**
- Causa: la lectura del canal dependía del permiso del perfil (`mine=true`, tope de 200) o del RSS (15 últimos), y el casado no aguantaba «CADA VEZ QUE TE RÍES» → «SI TE RÍES». Mi lectura pública de la web también se quedó en 48 de 67.
- Ahora se lee SIEMPRE la lista de subidas de RandomHistorias (`UU` + id del canal, paginada) con el permiso que haya; los públicos se ven con el permiso de cualquier canal. Sin permiso, la lista pública entera de la web (`rh-yt-canal-publico`, página `playlist?list=UUSH…`: los 67). El RSS solo completa fechas.
- `rh_yt_fondo.lectura` = { fuente api/web/rss, completo, n, cuando, conectado {id, title}, fallo }. Se publica en `datos.ytHistorias.lectura`. Si no se leyó entero, la pestaña dice «lo que sale sin subir está sin comprobar» y el filtro de Terminadas «Sin subir (sin comprobar)».
- Si el permiso es de otro canal, se dice en rojo en la pestaña y en Ajustes → YouTube.
- Casado en tres niveles: igual → núcleo → «claves» (sin AQUÍ/AQUI, EN ESTE PUEBLO, NADIE PUEDE, SI, CADA VEZ QUE…, artículos y emojis; Jaccard ≥ 0,75, o todas las claves del corto dentro del largo con Jaccard ≥ 0,5). Un vídeo subido más de un día ANTES de hacerse el Short no vale.
- `subirYt` no sube si el Short ya está en la última lista del canal (niveles igual o núcleo).
- Tarjeta: «Ya está subido» abre la lista del canal sin Short (los más parecidos arriba), o se pega el enlace, o «apuntarlo como subido» sin enlace.
- Botón «Leer el canal» en la pestaña YouTube (sin esperar la hora).
- Probado con los 67 títulos reales: casan los 7 que faltaban (MUERTOS, LLUEVE, PROHIBIDO EL COLOR, PELO DORADO, OJOS VENDADOS, FUEGO POR LAS MANOS y RÍES), y ningún vídeo del canal queda sin su Short. Los 7 se marcaron ya en `terminadas` (con la fecha real de cada vídeo).
- Siguen sin subir de verdad 10: MONSTRUOS LLEVAN MÁSCARA, CABRAS FUERA DE NOCHE, SI OYES SILBAR DE NOCHE (su vídeo «AQUÍ NADIE PUEDE SILBAR DE NOCHE!» es de otra Terminada), SÉPTIMA ESFERA, CÉSPED, HUEVO, CHARCOS, PUERTA ROSA, RITMO y NO TE QUEDES EN CASA.

**Corrección 4.40.3 (4-12):**
- «No se pudo leer la lista: Supabase 400 PGRST102 All object keys must match». Era la escritura en lote de `terminadas_poner` (backend `api/pedidos.js`): las filas nuevas llevan `mini` y las que ya estaban no (no se lee para no bajarla). Ahora se escribe un lote por cada juego de claves, y el error dice «guardar terminadas (N de M)». No se rellena con null: borraría las miniaturas.
- La barra de cifras del Calendario, en el perfil RandomHistorias, cuenta sus Shorts (`CifrasHistorias`: publicados, programados, esperando al portátil y sin subir), no las fichas del planificador.

**Terminadas:**
- marca «SUBIDO · fecha» (azul) o «PROGRAMADO · fecha hora» (verde) en cada Short;
- filtro «Subidos / Sin subir»;
- en el detalle, «Ver en YouTube» (`youtube.com/shorts/<id>`). El botón Programar sale solo si no está subido.

**Recopilaciones:**
- Solo entran los Shorts ya públicos en YouTube (`publicadoYt`: publicado, ya, o programado cuya hora pasó), en orden de creación.
- `conEstadoYt(disponibles, filas)` cruza las carpetas libres con la lista compartida por el título normalizado.
- «Nueva recopilación» preselecciona las 14 primeras subidas. Las que no están subidas salen sin poder marcarse.
- KPIs: subidas sin recopilar y cuántas faltan.
- Sin lista compartida (no hay filas), no se limita nada.
- Aviso al móvil «Recopilación NN lista» cuando hay ≥ 14 subidas libres, una vez por número (`rh_yt_fondo.recopAvisada`). Se mira como mucho cada 6 h.

**Calendario (`CalendarioYt`):**
- Pestaña YouTube → «Semana» y «Mes». En el perfil RandomHistorias, el Mes y la Semana del Calendario son estos (`planificacion.jsx`).
- Se ven los publicados (fecha real), los programados, los pedidos, los errores, los propuestos y, desde ahora, los huecos libres.
- Cada uno lleva miniatura (la de YouTube si tiene `videoId`), hora, título y color de estado. Al tocarlo se abre la tarjeta, con «Ver en YouTube» y «Abrir en YouTube Studio».
- Semana: 7 columnas en el PC y días apilados en el móvil.
- Mes: 3 por día y «+N más». En el móvil, puntos de color; al tocar un día se abre su semana.
- Se arrastra igual que en «Próximos».

Probado el 4-12 en vite con datos falsos, a 1440 px y 375 px. El emparejado se probó con los títulos reales del canal: casan los 4 retitulados («AQUÍ ESTÁ PROHIBIDO EL COLOR!», «…PELO DORADO!», «…OJOS VENDADOS!», «…FUEGO POR LAS MANOS!»).

## Recopilación cada domingo y grupos de 15 (4-12, 4.41.0)

Manu: «cada domingo vamos a subir una recopilación … tienes que dejar ese hueco», y «a partir de ahora la recopilación la vamos a hacer de 15 vídeos».

**El hueco de la recopilación:**
- Se guarda en `yt_horario.js`: `recopYt()` / `guardarRecopYt()`, clave `rh_yt_recop` (`{dia, hora}` con `dia` como `getDay()`, 0 = domingo; `false` = sin hueco). Por defecto, domingo a las 17:10 (`RECOP_DEF`).
- El portátil lo publica en su estado (`ytPublicable().recop`) y el móvil usa el del portátil (`useHorario`). Si el portátil es anterior y no lo publica, el móvil usa el de por defecto.
- `huecos(horas, ahora, dias, recop)` se salta esa hora, así que `planYt`, `huecosLibres` y los pedidos del móvil no ponen ahí ningún Short.
- `huecosRecop(recop, ahora, dias)` da los huecos reservados para pintarlos.
  - Próximos: «Recopilación · hueco reservado».
  - Semana y Mes: «17:10 Recopilación», en morado y con borde discontinuo (`COLOR_RECOP`).
  - En el móvil, en el Mes, sale un cuadrito discontinuo.
- Si un domingo no hay recopilación, Manu pone un Short en ese hueco a mano. Puede arrastrarlo o elegirlo en la tarjeta («Llevarlo a un hueco libre…», donde sale como «(hueco de la recopilación)»). Si un Short ocupa la hora, manda el Short y la reserva no se pinta.
- Ajustes de YouTube → «Hueco de la recopilación»: el día (o «Sin hueco») y la hora (las del horario).
- Todavía no se sube la recopilación desde aquí: el hueco solo se reserva.

**15 por recopilación:** `POR_GRUPO = 15` en `electron/recopilaciones.cjs`. Eso cambia «Nueva recopilación» (preselecciona 15), el «faltan N» y el aviso «Recopilación NN lista». Las recopilaciones ya hechas (01-04, de 14) no se tocan.

## Programar la recopilación del domingo; Shorts sin descripción (4-12, 4.42.0)

Lo que pidió Manu: «en la recopilación de cada domingo me debe dejar seleccionar las recopilaciones que ya están hechas», «copiar literalmente los datos de la recopilación anteriormente subida y modificar la descripción, el título y la miniatura» y «los Shorts no llevan descripción».

**Elegir la recopilación (`TarjetaRecop`):**
- Al tocar el hueco «Recopilación» (Próximos, Semana o Mes), salen las recopilaciones montadas que aún no tienen `youtube` en su `recopilacion.json` (`libresRecop`), con su miniatura, el número de historias, los minutos y «sale como #N».
- Al elegir una, `recop-subida` da el vídeo, el `descripcion.txt` (la que se hace al montarla), la miniatura entera (en PNG, o en JPG si pasa de 1,9 MB) y el número.
- Título: el de la última recopilación del canal con el número de esta (`tituloRecop`: la 04 → «… | Historias Animadas de Roblox #4»). En el canal están la #1 (sin número), la #2 y la #3. Las carpetas 01-03 ya se borraron tras subirlas.
- El título, la descripción, el día y la hora se pueden cambiar antes de programar.

**Subirla (`subirRecopYt`):**
- Solo desde el PC que tiene las recopilaciones (`recopSubida` y `ytUpload`). Comprueba que el canal conectado sea RandomHistorias, que falten al menos 45 min y que no haya ya en el canal una «#N».
- Lo que se copia de la última recopilación del canal (`videos.list` snippet,status): categoría, etiquetas, idioma por defecto y del audio, audiencia (`selfDeclaredMadeForKids`), licencia, insertar, estadísticas públicas, contenido alterado y las listas de reproducción en las que esté (las del canal, cotejadas con `playlistItems?videoId=`).
- No se copia (la API no deja): la pantalla final, las tarjetas, la monetización ni los subtítulos. Tampoco las traducciones del título, que llevarían el «#3».
- Se sube en privado con `publishAt`. Después se pone la miniatura (si YouTube aún no la acepta, se espera a que procese) y se mete en las listas. Lo que falle queda en `youtube.aviso` y llega un aviso al móvil.
- La subida (`studio-yt-upload`, `main.cjs`) puede seguir si se corta: pregunta a YouTube cuánto le llegó (`Content-Range: bytes */total`) y sigue desde ahí, hasta 8 veces. Sirve también para los Shorts.
- Al acabar, `recop-yt` guarda en `recopilacion.json` `youtube = {videoId, cuando, titulo, estado: "programada", copiadaDe, subida}`, y la recopilación pasa a «publicada» en Recopilaciones.

**En el calendario:**
- La recopilación programada sale en morado (`FichaRecop`: «17:10 · Programada / Publicada · Recopilación 04»). Al tocarla, se ven «Ver en YouTube» y «Abrir en YouTube Studio». Los cambios se hacen en Studio.
- El hueco reservado de ese día deja de salir.
- El móvil lo ve porque el PC publica `ytHistorias.recops` (`recopsYt()`, clave `rh_yt_recops`, sin imágenes).

**Shorts sin descripción:**
- `PLANTILLA_DEF = ""` y `plantillaYt()` siempre la da vacía. Lo guardado antes en `rh_yt_plantilla` ya no cuenta.
- `descripcionDe` solo usa la escrita a mano en su tarjeta, y descarta la que lleve la plantilla vieja («#shorts #historias #anime»).
- La tarjeta del Short ya no muestra el campo, salvo si tiene una guardada. Ajustes ya no tiene «Descripción de plantilla».

## Cola de ideas y carpetas «En marcha» y «Hechas» (4-12, 4.43.0)
Lo que pidió Manu: «que se pueda mandar ideas y se pongan en cola… 2 de anime, 2 de miedo, 2 aleatorias o virales, y que se vayan haciendo» y «las ideas que ya estén hechas y que los vídeos estén hechos deben irse a una carpeta Hechas, porque si no se acumulan».

**La cola de ideas en cada PC (`historias.cjs`):**
- `estudio-ideas-generar` ya no rechaza con «Ya está generando ideas»: mete la tanda en `ideasCola` y devuelve `{ enCola, titulo }` (cuántas tiene delante).
- `siguienteIdeas()` las piensa de una en una (`pensarIdeas`, el texto de siempre). Al acabar cada tanda manda `estudio-ideas-listas` con `{ ok, n, titulo, pedido, quedan }` a todas las ventanas, y `estudio-ideas-cola` con el estado (`actual`, `cola`, `espera`).
- Límite de Claude: la cola se para hasta su hora (`ideasEspera`) y sigue sola. La tanda que falló vuelve la primera; la de un pedido no, porque la vuelve a pedir `remoto.js` con su espera de siempre.
- `estudio-ideas-cola-quitar` quita una tanda que aún espera (la que se está pensando no se corta).
- La cola vive en memoria: si se cierra la app, se pierde lo que esperaba (los pedidos de la cola compartida se dan por cortados, como antes).
- Para que dos tandas seguidas no se repitan, Claude recibe también las ideas que esperan por mirar, y al volver se quitan las que se parezcan a ellas.

**Con la cola compartida (`remoto.js`):**
- Un pedido de ideas lleva su número en las opciones (`opc.pedido`). El aviso de fin trae ese número, así se cierra el pedido correcto aunque haya varios.
- Un equipo que ya está pensando ideas no coge pedidos de ideas, para que los haga otro equipo libre. Al acabar una tanda vuelve a mirar la cola al momento.
- Se publica `colaIdeas` (tandas pensándose o esperando en ese equipo).

**En pantalla (`IdeasUI`):**
- Los botones «2 de miedo / 2 de anime / 2 aleatorias», «Crear idea» de los virales e «Ideas de los comentarios» ya no se bloquean nunca.
- Debajo sale `ColaIdeas`: lo que se está pensando, con su barra, y «En cola (N)» con una × para quitar cada tanda. En el PC es la cola local; en el móvil y en «Todos los equipos» son los pedidos de ideas de la cola compartida (la × cancela el pedido).

**Carpetas «En marcha» y «Hechas»:**
- Están en la barra de categorías, debajo de Virales (en el móvil, al final de los chips).
- Las ideas «en la cola» o ya creadas (`usada`) salen de las categorías y de «por mirar». En el desplegable de estado ya no están «en la cola» ni «ya creadas».
- Una idea va a **Hechas** cuando su historia está en la lista compartida de Terminadas (`useTerminadasIdeas`). Se coteja por `historia_id`, por la parte del nombre sin número (por si se renumeró) o por el título del Short. Si no, va a **En marcha**.
- **Arreglo de fondo:** al crear la historia de un pedido, `estudio-crear` hacía una copia de la idea («p123», ya creada) y la idea de verdad se quedaba «En la cola» para siempre. Ahora el pedido lleva `ideaId` y se marca esa misma (si no, la que esté en la cola con el mismo título). Las copias viejas se juntan en pantalla con su original por el título.

## Montar desde Virales (4-12, 4.43.1)
Él: «en virales pone "Con idea" pero no me deja hacer el vídeo… tengo 10 ideas de los virales y no puedo montar».
- Las ideas de un viral sí existían: llevan `viralId` y salen en su categoría (Aleatoria, Anime…). Pero desde Virales no se llegaba a ellas.
- Ahora, en Virales, cada viral «usado» enseña su idea (`ideaDe`: la que tiene su `viralId`):
  - idea por mirar → botón **Montar** (el mismo `onCrear` que las demás);
  - en la cola o creada → «Haciéndose»;
  - vídeo terminado → «Vídeo terminado».
- Al desplegar el viral se ve «LA IDEA» con su título, regla y trama.
- Si la idea nunca llegó (falló al pensarla o se perdió), dice «La idea no llegó» y deja «Crear otra vez». Mientras se está pensando, dice «Pensando la idea…».
- En las listas de ideas (también en «Todas»), las que vienen de un viral llevan la etiqueta naranja **VIRAL**.
- El 4-12, en el portátil: 11 ideas de virales (5 por mirar, 3 creadas) y 2 virales «usado» sin idea (`vh9h52d33rr`, `v7be9bbe5dk`).

## Disponible por perfil y doble ventana (4-12, 4.44.0)
Él: «el botón de disponible… que sea un desplegable para ver para qué perfil está disponible el ordenador… en el portátil quitaría disponible de todo menos de Rental» y «una opción de doble ventana para poder poner 2 perfiles, solo en portátiles, PCs y torres». Eligió: segunda ventana aparte y TODOS los perfiles en el desplegable.
- **Desplegable «Disponible»** (`cola.jsx` `BotonDisponible`, lógica en `src/disponible_perfiles.js`): «Disponible · <perfil>» / «Disponible · N perfiles» / «Parado». Dentro, «<EQUIPO> TRABAJA PARA» con un interruptor por perfil (menos el contenedor de una empresa) y «Todos / Ninguno».
  - RandomHistorias: el «disponible» de siempre (`remoto.js`, se recuerda «parado»).
  - Un negocio: si el equipo está en `est.montan` de su `-brutos` (el «Montar aquí» de Brutos). «Comprobando su cola…» hasta que la cola lo mira.
  - Los demás (RDeRandom…): interruptor local `rs_perfil_disponible` (aún sin trabajo de fondo).
  - En **Equipos**, cada PC (`datos.tipo === "escritorio"`) tiene el mismo desplegable en remoto: lee `datos.disponiblePerfiles` (lo publica `remoto.js`) y manda la orden `disponible_perfil {perfil, on}`.
- **Doble ventana** (solo el PC; botón de dos ventanas junto al perfil, arriba de la barra lateral, y «Doble ventana: abrir otro perfil» en su selector):
  - `main.cjs` `abrirSegunda()` (IPC `segunda-abrir`/`segunda-estado`): otra BrowserWindow con `?segunda=1&principal=<perfil>`; guarda su tamaño en `ventana_segunda.json`; se cierra con la principal.
  - La segunda ventana (`main.jsx` `InicioSegunda`/`ElegirSegunda`) entra en su último perfil (`rs_perfil_segunda`) o enseña la lista sin el de la principal. Su perfil solo vale para ella (`perfil-poner` con `soloVentana` → `perfil_ventana.ponerPerfilVentana`), su localStorage va con el prefijo de su perfil y no toca `rs_perfil`, `rs_perfil_siempre` ni `rs_perfil_volver`.
  - **No arranca nada de fondo** (remoto, trabajador, vigilante, colas, subida a Drive, sesión del chat, aviso de actualización): ya lo hace la principal; si no, todo iría doble.
  - **(5-12, 4.47.3) Se reabre sola.** Él: «cuando se actualice el RandomStudio, que se reabra con la doble ventana que estaba abierta… si no estuviese en mi casa no podría acceder a Carental».
    - `ventana_segunda.json` lleva `abierta`. Se pone a `true` al mostrarse.
    - Al cerrarse con el Studio entero (`before-quit` o la principal cerrada → `cerrandoTodo`) queda `true`. Si él cierra solo la 2.ª ventana, queda `false`.
    - Al arrancar (`reabrirSegundaSiEstaba`, 2,5 s tras cargar la principal), si estaba abierta se abre, y entra sola en su perfil guardado.
    - Transición: en el primer arranque de 4.47.3 el archivo aún no tiene `abierta`. Si existe (el equipo ya usó la 2.ª ventana), se abre una vez.
  - Si la principal se pasa al perfil de la segunda, esta recibe `perfil-principal {ocupado}` y vuelve a elegir (dos ventanas con el mismo perfil se pisarían los datos). El RandomEditor abierto desde la segunda usa el perfil de la segunda.

## Reparto por categorías en el calendario (5-12, 4.45.0)
Él: «si tengo 4 de anime, 4 virales, 4 de miedo y 4 aleatorios, que se repartan para que no coincidan en la misma categoría en el mismo día. Si hay muchos de una y se tienen que repetir el mismo día, no pasa nada» y «un botón de actualizar en el calendario: los vídeos que no le he dado a programar, que se reagrupen».

**La categoría de cada Short (`src/yt_categorias.js`):**
- Sale de su idea, en la copia de ideas de la nube (la misma en el PC y en el móvil). Se busca por la historia (`historia_id` de Terminadas = `idea.historia`; si no, por el nombre sin el número) o, si no, por el título.
- Tiene dos niveles. `p` es la categoría que se reparte: viral, anime, miedo o aleatoria; las ideas de un viral cuentan como «viral». `t` es el tipo de su idea, también en las virales: «Viral · Anime». Sin idea, no tiene categoría y se reparte como un grupo más.
- `tipoIdeaBase` (el tipo de una idea, con la detección de anime de las antiguas) vive aquí. `historias.jsx` lo usa para su `tipoIdea`.
- Se guarda en el equipo (`rh_yt_cats`). Se refresca al abrir YouTube o el Calendario y luego cada minuto con la pantalla visible: como mucho cada 10 min, y solo se baja la copia si cambió su fecha. También se refresca con el evento `rs-ideas`. No hay sondeo de fondo.

**El reparto (`repartirPorCategoria`, lo llama `planYt`):** solo toca los propuestos sin hora. Lo programado, lo pedido, lo publicado y lo movido a mano se quedan donde están, pero cuentan para su día.
1. Hueco a hueco, en orden, entra el Short que menos repite ese día su categoría (×100) y su tipo (×10). A igualdad, gana el de la categoría a la que le quedan más; después, el más antiguo.
2. Después se cambian de día dos propuestos mientras baje la suma, por día, de categoría² ×100 + tipo² ×10. Así, con 8 de miedo, 2 de anime y 2 aleatorias salen 2 de miedo cada día, y no 3 seguidos al final.
3. Dentro de cada día se recolocan para que no vayan dos iguales seguidos («miedo, anime, miedo»). De un día al siguiente da igual.
- Nunca deja un hueco vacío: si hay muchos de una categoría, se repiten.
- Se recalcula solo cada vez que entra un Short nuevo o cambia la lista: los propuestos no se guardan. Todos los equipos calculan lo mismo con las mismas categorías.

**Botón «Reorganizar»** (pestaña YouTube y Calendario, también en el móvil):
1. Trae las categorías al momento.
2. Suelta los propuestos que se movieron a mano sin programar (`yt.cuando` → null, con confirmación) para que entren en el reparto.
- Lo programado no se toca.

**En pantalla:**
- La categoría de cada Short sale con su color en Próximos y en la Semana, y en el título al pasar el ratón: Viral #fb923c, Anime #F472B6, Miedo #A78BFA, Aleatoria #38BDF8.
- La cabecera dice «los sin programar se reparten por categorías».

**Pruebas (5-12):**
- En node, con los datos reales y dos casos inventados:
  - los 7 sin programar de hoy (6 virales y 1 de miedo): repiten viral, porque no hay más;
  - 4 de cada categoría: ningún día repite;
  - 8 de miedo, 2 de anime y 2 aleatorias: 2 de miedo por día, alternados.
- En vite con datos falsos: la vista Próximos y la Semana con sus etiquetas, y «Reorganizar» suelta el Short movido a mano.
- No se ha probado en la app instalada.

## Historias pilladas en un equipo por el límite de Claude (8-12, 4.57.0)
Él: «no se reparten bien las historias y se quedan pilladas en un solo equipo».

**Qué pasó:**
1. El portátil se durmió de 01:14 a 11:47.
2. A las 04:05, pasado su límite de Claude, el Ordenador se quedó como relevo con sus 12 historias (77, 83 y 89-98), porque el relevo no tiene tope.
3. El Ordenador hacía RandomHistorias con «claudie», porque la cuenta de cada perfil solo se leía al arrancar el Studio. En la nube RandomHistorias ya estaba con «maggi».
4. Hacia las 14:05 «claudie» llegó al límite y las 11 que quedaban se pusieron a esperar hasta las 19:02. Mientras tanto, «maggi» estaba al 14 % y el portátil, libre.

**Arreglos:**
- **La cuenta de cada perfil se relee cada 10 min.** `refrescarIaPerfiles()` en `perfiles.jsx` llama a `accesoApi("estado")` y luego a `claudePorPerfil`. La llama el trabajador de `remoto.js`, en `vueltaUna`. Antes solo se leía al arrancar o en la pantalla de perfiles.
- **Las esperas del límite se sueltan si hay margen.**
  - `claude.cuentaLibrePara(perfil)` en `claude.cjs` dice con qué cuenta trabajaría ahora ese perfil (`cuentaPara`) y si tiene margen. Llega en `estudio-ajustes` como `claudeLibre`.
  - Si tiene margen y hay esperas (`rs_perfil_limite`), se ponen a «ahora» y siguen de una en una, como al restablecerse el límite.
  - Se hace como mucho cada 10 min. Si vuelve a saltar el límite, cada historia vuelve a esperar a su hora.
  - Respeta la regla del 15-11: no se pasa nada al otro equipo, solo se sigue con otra cuenta del mismo equipo. Con el «paso» apagado y la cuenta del perfil agotada, `cuentaPara` devuelve la agotada y se sigue esperando.
- Al seguir en el Ordenador, las que esperan Roblox Studio se ofrecen al portátil como siempre: una cada 5 min mientras el Studio del Ordenador está con otra.

**Sin hacer:** el relevo sigue sin tope. Un equipo que despierta no recupera las suyas: las coge el otro y las reparte cuando le toca Roblox Studio.

## Anti-olvidos: aviso una hora antes y autoprogramado a la media hora (7-12, 4.56.0)
Él: «si las historias que están puestas para que yo le dé a programar no las he programado… que se programen automáticamente para la hora que están puestas… hoy se me ha pasado y había 3 preparadas para hoy». Luego lo ajustó: «que me avisen una hora antes y, si media hora antes no está programado, que se autoprograme solo… como el ordenador siempre va a estar encendido, que lo haga desde ahí».

**`antiOlvidos(items, ahora, fondo)` en `programar_historias.jsx`:**
- Lo llama `vueltaFondo` en cualquier PC con el perfil RandomHistorias abierto, no solo en el portátil (`_origen`), y antes que todo lo demás.
- **60 min antes** (`AVISO_ANTES`): un propuesto sin programar manda «Short sin programar · sale a las HH:MM… se programa solo a las HH:MM-30».
  - Cada PC lo manda una vez (`rh_yt_fondo.auto[nombre].avisado`).
  - Todos usan la misma etiqueta (`yt-olvido-<nombre>`), así que en el móvil sale un solo aviso.
- **30 min antes** (`AUTO_ANTES`): si sigue sin programar, se programa solo con `subirYt(…, { auto: true })`, a la hora de su hueco y con su título y su miniatura.
  - Primero lo intenta el portátil.
  - Los demás esperan 4 min (`OTROS_ESPERAN`), vuelven a leer la lista (`sincronizarTerminadas(true)`) y solo siguen si sigue propuesto en el mismo hueco.
  - Si el vídeo no está en ese equipo, lo baja de Drive (`bajarTerminada`).
  - El equipo necesita YouTube conectado al canal RandomHistorias en ese perfil. Si no lo tiene, o si falla la bajada o la subida, avisa una vez «No se pudo programar solo».
- **A menos de 20 min** (`MARGEN`, antes 45): `planYt` lo pasa al siguiente hueco libre, así que los que nadie pudo programar se recolocan solos en otros días.
  - Por eso el hueco se propone hasta 20 min antes.
  - `subirYt` sigue exigiendo al menos 15 min.
- Hace un intento cada 4 min como mucho por Short y hueco. Si la subida falla, el Short queda en «error» y no se reintenta solo.
- `terminadas.yt.auto = true`, y el aviso de la subida dice «Programado solo (anti-olvidos)».

**Interruptor y estado:**
- El interruptor está en Ajustes → YouTube, uno por equipo y encendido de partida (`rh_yt_auto`; `autoYt`/`guardarAutoYt` en `yt_horario.js`).
- Se publica `datos.ytHistorias.auto` y, desde ahora, `datos.ytHistorias.conectado` (si ese PC tiene YouTube conectado en el perfil). Así se puede mirar por Supabase si el Ordenador puede subir.
- La cabecera de la pestaña YouTube lo explica, en el PC y en el móvil.

**El 7-12:**
- Los 3 de ese día eran propuestos sin hora fija, así que `planYt` ya los había recolocado en los días siguientes.
- Quedaban 7 sin programar.

## La pregunta de los avisos en el móvil (7-12, 4.56.0)
Él: «te debería salir un mensaje de ¿quieres activar las notificaciones? cuando te metes desde el móvil».

**`PreguntaAvisos` (`src/pregunta_avisos.jsx`, montada en `Principal.jsx`, solo en la web):**
- A los 3 s de entrar, si no hay avisos y el navegador no los tiene bloqueados, sale una tarjeta abajo con «Activar avisos» y «Ahora no». El permiso solo se puede pedir al tocar un botón.
- En iPhone fuera de la pantalla de inicio explica cómo añadirla: allí Safari no tiene avisos.
- Con el permiso ya dado, se vuelve a apuntar en el servidor sin preguntar: al momento si falta la suscripción y, si no, una vez al día. Si el servidor la borró por caducada, el móvil creía tenerlos activos y no llegaba nada.
- «Ahora no» la esconde 3 días.
- Lo de siempre sigue en Configuración → Conexiones → «Avisos en este móvil».
- Ojo: en el servidor cada suscripción es de UN perfil (`avisos_subs`, `on_conflict=endpoint`). El 7-12 solo había una, la del «Móvil (web)» del 15-11, en randomhistorias.

## Historias de 3 cifras y voces sin clave (7-12, 4.54.0)
- **Qué pasó:** el 7-12 el Ordenador cogió 10 pedidos. Las 89-93 hicieron el guion y se quedaron quietas. Las 100-104 ni lo empezaron.
- **Números de 3 cifras:** el contador del servidor (`contador_historias`) pasó de 93 a 99 y las siguientes salieron 100-104. La causa: `reclamar_pedido` (función de la base de datos) sumaba 1 al contador CADA vez que se cogía un pedido de historia, también al volver a cogerlo después de un «reintentar» (el pedido no llegó a crear la historia). Así se perdieron 6 números. Desde el 7-12 (migración `reclamar_pedido_conserva_numero`), un pedido que ya tiene número lo conserva. Toda la app daba por hecho 2 cifras: `/^\d{2}_/` rechazaba «100_crecer» («historia no válida») y `id.slice(0, 2)` daba «10», el guion y el vídeo de la historia 10. Desde la 4.54.0:
  - el id es `^\d{2,3}_`;
  - el número es lo que va antes del primer «_» (`numDe`/`restoDe` en `historias.cjs`, `split("_")[0]` en la interfaz);
  - la lista se ordena por número (`porNumero`);
  - en Python, `montar.py` de la plantilla, `tools/roblox/montar_plantilla.py`, `tools/roblox/esqueleto.py` y `tools/preparar_voces.py` usan `split("_")[0]`;
  - en el servidor (`api/pedidos.js`), `renombrada`, `borrada` y el estado aceptan 3 cifras, y la numeración cambia el número con `replace(/^[0-9]+/, …)` (antes `slice(2)` daba «940_crecer»).
  - La numeración del servidor vuelve a dejar las 100-104 como 94-98 cuando el equipo que las lleva tiene la 4.54.0.
- **Voces sin clave:** sin clave de fish.audio, las voces se saltan (no se reintentan en bucle). El pedido se quedaba en «guion (en paralelo)» sin decir nada. Ahora dice «en espera: falta la clave de fish.audio en este equipo (RandomHistorias → Ajustes)». Solo se arregla pegando la clave en ese equipo.
- **Las voces van al equipo con clave (4.55.0):** él pidió que, mientras el Ordenador no tenga la clave, las voces se hagan en el portátil y luego el 3D se reparta entre los dos.
  - En `remoto.js`, las historias que esperan voces sin clave (`sinVoces`) se pasan de una en una, cada 5 min como mucho cada una. Van a `equipoConVoces()`: un equipo en línea y disponible, con `capacidad.fish` sin `fishError`, Claude, Drive y proyecto. El pase usa `pasarAlPortatil(pid, id, para, true)`.
  - En el servidor, `fase_blender` con `voces` exige al destino la clave de fish.audio en vez de Roblox Studio. Escribe `args.voces` siempre (true o false), para que un pase posterior para el 3D no herede la marca, y deja el pedido en `por_animar` con `para`.
  - El equipo con clave manda `voces: true` en `reclamar`. El servidor le da esas historias antes que nada, aunque no pueda rodar ni pida tipos (las voces van en paralelo).
  - Al recibirla no se marca `faseOk`. Hace las voces y escribe la escena. Después, el 3D sigue el reparto de siempre: el portátil la anima si su Studio está libre, y si no la pasa al Ordenador (`esperaStudio`).
- **Actualizar el Ordenador:** las versiones le llegan del portátil (`electron/actualizar.cjs`): el Studio del portátil sube a la tabla `versiones` la que ejecuta. Con el Studio del portátil cerrado no le llega ninguna (el 7-12 seguía en la 4.49.0). El kit (tools/, la plantilla) también viaja desde el portátil.

## Títulos: el emoji varía (8-12, sin versión nueva)
Lo que pidió Manu: «que no siempre sea el mismo emoji de la cara llorando… usa más o menos parecidos» (los de Custerk).
- Antes: 24 de los 25 últimos `titulo.txt` acababan en 😭, porque las reglas y el ejemplo JSON de las ideas lo ponían siempre.
- Medido en `RandomHistorias/guiones/ideas_mercado.json`: Custerk pone 😭 en unos 3 de cada 4 títulos de historias. En el resto usa el emoji del tema: 😰 plazo o castigo, 🤑 dinero, ⚠️ contador, 🗣️ palabras, 😳 vergüenza, y combinados como 😭🫂 o 🫩😭💀.
- No hay código que lo fuerce: va en las instrucciones del proyecto de historias (`E:\A RdeRandom\RandomHistorias`):
  - `tools/estudio/reglas.md` §3: la lista de emojis por tema y el tope (si las dos últimas historias llevan 😭, la siguiente lleva otro);
  - `tools/estudio/ideas.md`: 😭 en la mitad de la tanda como mucho y el ejemplo JSON ya sin 😭 fijo;
  - `tools/estudio/guion.md`: el emoji de la idea es orientativo, así que también cambian las ideas que ya estaban en la cola;
  - `tools/estudio/reglas_historial.md`: el porqué.
- Llega a los demás equipos con el kit vivo (el portátil lo sube a Drive al cambiar), no hace falta versión.

## Revisión semanal: alarma de los lunes (14-12, 4.115.0)
Él, por la sesión de RandomHistorias: un aviso al móvil los lunes por la mañana, «Revisión semanal de RandomHistorias», que se repite cada 1-2 h, y «hasta que no le dé a hecho, no se puede quitar».
- **Quién avisa:** el servidor (`avisarSemanal` en `api/avisos.js`, desde el cron de 15 min del Worker). Así suena aunque los PCs estén apagados.
- **Cuándo:** desde el lunes a las 9:00 (hora de España), cada hora (55 min como mínimo entre avisos), solo entre las 9:00 y las 23:00.
  - Si el lunes se le pasa, sigue los días siguientes de esa semana. El lunes siguiente empieza otra.
- **Dónde llega:** a los móviles apuntados al perfil `randomhistorias`. Siempre con la misma etiqueta: cada aviso sustituye al anterior.
- **Dónde se guarda:** en la tabla `recordatorios`, con la clave `semanal-historias-<lunes>` y los campos `hecho`, `avisos` y `ultimo`. RLS sin políticas: solo la toca el Worker.
- **«Hecho»:**
  - En Android, el botón del propio aviso abre `?r=hecho` y la marca sola.
  - En iPhone los avisos no llevan botones: al tocarlo se abre el Studio con `?semanal=1`.
  - En los dos, la ficha fija roja de arriba (`src/alarma_semanal.jsx`, en `Principal.jsx` debajo del aviso de actualización) tiene el botón «Hecho».
  - La ficha mira el estado al abrir, cada 5 min y al volver a la app (`/api/avisos` con `accion: "semanal"`).
  - `sw.js` ahora también le pasa el aviso al Studio ya abierto (`postMessage({ aviso })`).
- **Que no se pueda quitar:** el sistema no deja hacer avisos imborrables en iPhone. Si lo quita, a la hora vuelve, hasta que pulse «Hecho».
- **2 Shorts al día hasta el 31-12 y 1 desde el 1-1-2027** (serie «SIN GUION», Manu 22-12): lo hace solo `yt_horario.js` (`horasDef`, `horasDelDia`, `INICIO_SERIE`). Si se ponen otras horas en Ajustes → YouTube, mandan esas.

## Revisión con Opus 5.6 (22-12)
**Subir a YouTube (`programar_historias.jsx`):**
- **`vueltaFondo`:** los pedidos del móvil, las subidas cortadas y «¿ya salió?» los hace cualquier PC con el perfil. Primero el portátil; los demás esperan `OTROS_ESPERAN` (4 min) para los pedidos.
  - Antes eran solo del portátil. Con todo subiendo el Ordenador, 9 Shorts ya públicos seguían «Programado» (18 al 21-12).
  - Los recordatorios (15 terminadas, etc.) siguen siendo solo del portátil: uno, no uno por equipo.
- **Un pedido que no se puede subir pasa a «Error»** con su motivo y deja pasar a los demás. Si el vídeo no está en el equipo, se baja de Drive.
- **Nunca dos subidas del mismo Short.** `subirYt`:
  - si ya tiene `videoId` y sigue en YouTube, solo le pone la hora;
  - lee el canal en ese momento (no la lectura de hace horas) y, si la subida cortada llegó, la recoge;
  - si no puede apuntar «Subiendo» en la lista compartida, no sube.
- **`apuntarYt`:** lo que no llegó a la lista compartida por un corte de red queda en `rh_yt_pendientes` y se reenvía, salvo que haya un cambio más nuevo.
- **`cambiarProgramado`** no toca la hora de uno que ya es público (al ponérsela, YouTube lo volvía privado).
- **`rh-yt-canal-publico`** da 100 vídeos como mucho: con 100 ya no dice `completo`.

**Lado Electron:**
- **`json_seguro.cjs`:** los JSON de estado se escriben aparte y se cambian de golpe. Úsalo en todo lo nuevo; nada de `writeFileSync` directo sobre un estado.
- **`kitcompartido.cjs`:** «borrado» solo si el archivo de verdad no está, y nunca reparte de golpe el borrado de más de 40 archivos que sean más de la cuarta parte del kit.
- **`estudio-relevo-recibir`:** si la copia de Drive es más nueva que la huella del pedido, vale la nueva (comprobada con su propia huella).
- **`cola.cjs`:** un fallo del disco a media bajada da error (antes se quedaba esperando para siempre).
- **`estudio-drive-subir`:** sin título no sube ni borra nada.
- **`faltanCifras`:** un guion con «Contador: NO» no pide `contadores.py`.

**Pruebas (sin tocar nada real, desde `app/`):** `node tools/pruebas_historias/youtube.cjs` y `node tools/pruebas_historias/electron.cjs`.

## En el móvil (22-12)

- Las seis pestañas (Historias, Terminadas, YouTube, Cola, Ideas y Equipos) se ven a la vez, en dos filas.
- Lo de los equipos («Parar todo», «Trabajar hasta», la cuenta de Claude) está en el botón **Mandos**, en una hoja que sale desde abajo.
- Al abrir una historia que te toca revisar, sale primero lo que hay que revisar.
- Terminadas: buscador arriba y los filtros en desplegables. Al elegir para borrar, los botones quedan abajo.
- YouTube y Calendario: los huecos libres de cada día van en una línea; el botón «Cómo va» explica el reparto y el anti-olvidos. La ficha de cada Short sale desde abajo, con «Programar» siempre a la vista.
- Los cambios de fecha de un Short ya programado y los fotogramas de la miniatura siguen siendo cosa del PC.

## El progreso de cada historia (22-12, 4.182.0)

Manu: «que no se buguee el progreso, mejora la inteligencia que lo lleva». Historias publicadas hacía mes y medio salían en «4/6» en el Portátil: solo
se miraba si el vídeo seguía en las entregas de ese PC, y al limpiar los viejos volvían a estar «a medias».
- `electron/progreso_historias.cjs` decide si está **acabada** con cualquiera de estas pruebas: su Short en las entregas (y no el de otra con el mismo
  título), subido a Drive, en la lista compartida de Terminadas (`terminadas_conocidas.json`, vale sin conexión), entregada por la cadena con su final, o de
  antes del Studio con su final. Vista una vez se apunta en `estudio.json` (`entregada`) y no se olvida.
- El total sale de las etapas (son 7, ponía 6) y debajo se lee «Siguiente: …» o «Falta: …» si hay un hueco.
- `entregaAqui` = el vídeo está en este equipo: solo entonces se ofrece abrirlo o subirlo.
- Pruebas: `node tools/pruebas_historias/progreso.cjs`; con todas las historias de verdad, solo leyendo: `_ronda_opus56/pruebas/t_prog.cjs`.

## Títulos para quien no conoce el canal (22-12)

Manu: «atractivos para todo el mundo, no solo para los que entiendan el lore del canal; la intención es captar nuevos suscriptores».
- La regla está en `tools/estudio/reglas.md` §3 («prueba del desconocido»), `ideas.md` §5 y `guion.md`. Viaja sola con el kit: no hace falta publicar versión.
- `python tools/estudio/registro_ideas.py --titulo "TÍTULO"` avisa de nombres propios, número de capítulo, fórmulas viejas y largo. `--comprobar` también.
- Los capítulos de `guiones/serie_2027.md` llevan títulos nuevos (propuesta).
- Pedidos 56 y 57, «trabajando» desde el 19-11 con la copia rota: cancelados a mano por orden suya. Desde la 4.177 un pedido sin historia en ningún equipo se cierra solo a las 24 h.

## Las fichas del calendario y sus vídeos (28-12, 4.194.3)
Fallo: `terminados_calendario.js` casaba cada vídeo montado con YouTube por la duración (±1,5 s). Aquí casi todos duran 80-90 s: 40 fichas acabaron con el archivo de otro vídeo (título, enlace y día, los buenos) y 7 Shorts se quedaron sin ficha. En YouTube no se subió nada mal: el programador busca por el nombre de la carpeta.
- RandomHistorias se casa por su registro de subidas (`terminadas.yt.videoId`, por nombre) o por el título exacto (`casarConRegistro`). Nunca por la duración, tampoco si el registro aún no ha cargado.
- `corregirCruces` arregla en cada pasada las fichas cuyo archivo no es el del vídeo de YouTube: pone el bueno si está en ese equipo y, si no, ninguno.
- (4.194.4) Una ficha suelta y sin día cuyo vídeo ya tiene la suya va a la papelera con su lápida. Antes se quitaba sin lápida y volvía desde el otro equipo.
- Los demás perfiles: la duración vale si el título comparte palabras con el archivo o si no hay duda (una subida y un montado con esa duración). Con duda, se queda en «Sin asignar».
- «Duplicar» una ficha ya no copia su archivo: se podía subir el vídeo del original.
- Prueba: `node tools/pruebas_terminados.mjs` (con un `datos.json` de fichas y registro, repasa las de verdad).
- Copia de antes de corregir: fila `…-randomhistorias-copia-calendario-20261228` en `rivals_data`.
