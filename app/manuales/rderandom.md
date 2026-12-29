# RDeRandom (el canal) en RandomStudio

Manual del perfil RDeRandom. Lo de Brutos en detalle está en `brutos-negocios.md` › «Brutos de RDeRandom, en local».

## Dónde está cada cosa (15-12, 4.120.0)

- **Plan › Ideas** (`src/ideas_rdr.jsx`, solo en RDeRandom): sus ideas, las mismas que en MDM Studio (RDeRandom es un
  «negocio» más de MDM, `rderandom`, nicho `rivals`). Filtros: Por revisar (las 10 de Claude de cada lunes y jueves llegan
  como `propuesta`), Aceptadas, En el calendario y Descartadas. Botones: Aceptar, Editar, Descartar o Recuperar, Borrar,
  y **Al calendario**: elige el día, crea el vídeo en el calendario de este perfil (estado Idea, con el gancho y el guion
  en las notas) y apunta en la idea `studio_video` + `studio_fecha`.
  Por debajo: `N.leerIdeasMdm / guardarIdeaMdm / borrarIdeaMdm` (`src/manu/nube.js`) → `api/mdm.js` acciones `studio_ideas`,
  `studio_idea_guardar` y `studio_idea_borrar` (MDM 0.9), con la firma del equipo y la sesión de Google de MDM
  (`tokenDeEmpresa("reachit")`). Sin esa sesión en el equipo, sale un aviso: entrar una vez en MDM Studio desde él.
- **Plan › Tablero**: el kanban de siempre (en los demás perfiles sigue llamándose «Ideas y tablero»).
- **Producción › Brutos** (solo PC): sus grabaciones de `Vídeos RDR\Sin Editar`, montaje con su máscara de cámara.
- Sin horario fijo de subida.

## Programar (15-12, 4.121.0)
Él: «quitar el apartado de redes en el calendario… en la pestaña de cada vídeo, un botón de programar… YouTube, Instagram y
TikTok, que se puedan activar y desactivar». En todos los perfiles:
- Ya no hay vista «Redes» en el calendario (`planificacion.jsx`). La ficha de cada vídeo tiene **Programar** (antes «Subir a
  YouTube») y abre `YouTubeUploadModal` (`videos.jsx`) con tres interruptores: YouTube, Instagram y TikTok. Una red sin
  cuenta sale con «Conectar» (o «falta su API» si el servidor no tiene sus claves) y no se puede activar.
- YouTube: lo de siempre (`subirYouTube`). Instagram y TikTok: el vídeo del PC, título + descripción como texto y la hora
  de «Programar publicación» (sin hora, en 5 min); `redesPreparar` → `socialApi("subida")` → `redesSubir` →
  `socialApi("programar")` por red, como el antiguo «Redes». Queda en el vídeo `redes: { instagram: { hora, id } … }` y
  la ficha lo enseña. Si el vídeo ya está en YouTube, el botón pasa a «Programar en Instagram o TikTok».
- «Programar en redes» del RandomEditor (onIrAProgramar) abre el cuadro de `ProgramarShort` con ese vídeo.
- TikTok sigue sin claves (TIKTOK_CLIENT_KEY/SECRET) e Instagram depende de su token: eso lo activa él.
- **Cada red a su hora (16-12, sin versión aún).** Él: «que en cada uno se pudiera programar a una hora… en Instagram y
  TikTok lo programaré antes que en YouTube». Debajo de «Programar publicación» (la hora común, que es la de YouTube),
  cada red social activada y conectada tiene «Misma hora / Otra hora»; con «Otra hora» sale su propio fecha-hora
  (empieza con la común). `horaPropia` en `YouTubeUploadModal` (null = la común) y `horaDe(r)`; `programarSociales`
  manda a `socialApi("programar")` la hora de cada red. Las horas propias se comprueban ANTES de subir nada a YouTube
  (vacía o a menos de 2 min → aviso y no se sube). El aviso final dice la hora de cada red. El backend no cambia: ya
  guardaba una fila por red con su hora. `Programar` de `redes.jsx` (carriles/RandomHistorias) ya tenía hora por red.

## Inicio y menú «como MDM Studio» (15-12, 4.126.0)
Él eligió, entre «Como MDM Studio», «Solo ordenar el menú» o pasarme una referencia: **Como MDM Studio**.
- **Inicio** (`src/inicio_rdr.jsx`, primer apartado y donde se abre SIEMPRE el perfil RDeRandom, sin recordar el último):
  «Hola, Manu» y la fecha; **Esta semana se sube** (lunes a domingo, hoy en dorado, un punto por vídeo con el color de
  su estado; tocar un día = Calendario); **Lo próximo** (5 vídeos de hoy en adelante sin publicar; tocar = su ficha);
  **Ideas por revisar** (las `propuesta` de MDM, con `N.leerIdeasMdm`; sin sesión de MDM sale un aviso y el enlace a
  Ideas); **Cómo va cada vídeo** (cuántos hay en cada estado; tocar = Tablero); **Tus tareas** (vencidas o de hoy, y las
  diarias sin hacer hoy); y en el PC **Producción** (Brutos, RandomEditor, Directos).
- ~~Menú plano~~ (4.126.0) — SUSTITUIDO en 4.128.0 por los grupos desplegables (abajo). Icono nuevo `Icons.home`.
- En el móvil, la barra de abajo queda Inicio · Calendario · Ideas · Tablero · Configuración.
- Probado en vite a 1280 y a 393×852 (sin desbordar; «Lo próximo» abre la ficha).

## Limpieza de apartados (15-12, 4.127.0)
Él: «limpiar los apartados que sobran (por ejemplo Ideas y tablero) y explicar dónde queda cada cosa». Eligió quitar
**Tablero, Agente y RandomHistorias**, y «en todos» sus perfiles de canal.
- `modulos.jsx › limpiezaUnaVez()`: la primera vez que se abre cada perfil de canal en cada equipo los apaga (marca
  `rds_limpieza_4127`). En el perfil de RandomHistorias su apartado RandomHistorias se queda. Locales, empresas y negocios
  no se tocan (ya llevan sus apartados). Se vuelven a encender en **Configuración › Apartados** (salen en gris).
- El Inicio ya no enlaza al Tablero: «Cómo va cada vídeo» solo cuenta.

### Dónde queda cada cosa (RDeRandom)
| Antes | Ahora |
|---|---|
| Ideas y tablero › ideas | **Ideas** (las de Claude de lunes y jueves, aceptar, editar, al calendario) |
| Ideas y tablero › columnas por estado | **Inicio › Cómo va cada vídeo** (cuántos hay) y el estado en la ficha de cada vídeo |
| Vídeos sin fecha | **Calendario › Sin asignar** |
| Agente (plantillas de prompts) | Nada: lo hace Maggi desde Claude Code |
| RandomHistorias | Su perfil propio (RandomHistorias) |
| Redes | El botón **Programar** de cada vídeo (4.121.0) |
| Grabaciones verticales | **Brutos** (PC) |

## Grupos desplegables en la barra (15-12, 4.128.0, TODOS los perfiles)
Él: «los apartados los dividiera dentro de apartados desplegables… yo veo eso a la izquierda y me saturo… Inicio es el
único que no va a estar dentro de un apartado».
- `navegacion.jsx › ListaAgrupada`: Inicio suelto arriba (grupo `suelto`) y debajo los grupos, cada uno se abre y se
  cierra con su título (flecha). Lo abierto se recuerda por perfil (`rds_grupos_abiertos`); al entrar en un apartado
  (Ctrl+número, buscador, enlace del Inicio) su grupo se abre solo. Cerrado, el título enseña un punto dorado si estás
  dentro y la suma de avisos.
- Grupos: **Planificación** (Calendario, Ideas, Tablero, Tareas, Checklists) · **Canal** (YouTube, Estadísticas) ·
  **Producción** (Brutos, RandomEditor, RandomHistorias, Convertidor, MDM Studio) · **Directos** (Directos, Clips,
  Ranking de Shorts, RandomChat; solo PC) · **Asistente** (Agente, si se enciende). Configuración y Papelera, abajo.
- El menú ☰ del móvil usa la misma lista. Con la barra plegada (solo iconos) no hay desplegables.

## Cabecera del móvil como MDM Studio (15-12, 4.129.0, TODOS los perfiles)
Le pregunté porque el 5-12 pidió Admin (no «Más») en la barra de abajo. Eligió **«Solo la cabecera»**:
- `navegacion.jsx › CabeceraPerfilMovil`: arriba a la izquierda, la foto y el nombre del perfil (▾) con el apartado en
  el que estás debajo, en dorado; al tocarlo, la lista de perfiles (`SelectorPerfil`) para cambiar.
- La lupa y el ☰ (con los grupos desplegables) a la derecha. En el PC no cambia nada (clases `titulo-pc` / `cab-movil`).
- La barra de abajo sigue: 4 primeros apartados + Admin (o Configuración).

## Brutos: las carpetas con punto (15-12, sin versión: es del clon)
Él tiene `Sin Editar\.Brutos\Vertical` y `\Horizontal` (el punto, para que salga arriba) y Brutos no los veía: solo
salía «Vlogs / Cumpleaños». Causa: `RandomClon/clon/brutos.py › listar` se saltaba TODA carpeta que empezara por «.» o
«_». Ahora `_saltar()` solo se salta las «_…» (de trabajo), las ocultas o de sistema de Windows y las de programas
(.git, $RECYCLE.BIN…). Probado: sale «.Brutos / Vertical» con «Mi PRIMERA PARTIDA de esta TEMPORADA» (4:26). Se nota al
pulsar «Actualizar» en Brutos, sin reinstalar el Studio.

## Brutos sin Drive (15-12, 4.130.0)
Él: «los vídeos que haga RDeRandom no se van a subir a Drive para nada». En `brutos.jsx`, `sinDrive` (perfil
`rderandom`): no hay subida automática al acabar de montar, ni botón «Subir a Drive» en la carpeta montada, ni el panel
«Terminados», ni «Conectar Drive de los terminados» en ⋯. El vídeo se queda en Editados del PC. Los demás perfiles, igual.

## «Montar en el RandomEditor» = una carpeta en Clips (15-12, 4.131.0, todos los perfiles)
Él: «no quiero que me exporte todos los clips en orden en el RandomEditor… que se cree una carpeta en Clips… la primera…
está cargando una barbaridad… los proxies tardan mucho… y al final los voy a borrar todos».
- `brutos.jsx › montarEnEditor` manda `clips` (ruta, nombre, duración y miniatura que Brutos ya tiene) y `carpetaClips`
  (el título de la carpeta de montaje).
- `RandomEditor.jsx › abrirArchivos`: con `carpetaClips`, el proyecto guarda `carpeta_clips: {nombre, clips}` y la línea
  de tiempo empieza VACÍA (sin clips no se hacen proxies ni tiras). Si el proyecto ya existía, se abre el suyo y se le pone
  la carpeta. Sin `carpetaClips` (otros que llamen), como antes.
- `Biblioteca.jsx`: en Clips, «CARPETAS» con «Montaje · <título>» la primera, encima de las recopilaciones; se abre, se
  mete clip a clip con ＋ o arrastrando, o «Meter todos en orden».
- Probado en vite con un studioFS de mentira: 3 clips en la carpeta, línea de tiempo vacía, guardado con la carpeta, y ＋
  mete el clip.

## Los vídeos montados entran solos en el calendario (16-12, 4.141.0, TODOS los perfiles)
Él: «cuando termine de montar un vídeo… en el calendario, en Sin asignar, se tiene que poner el vídeo editado… y detectar si
está programado para YouTube ya» (el «Cumpleaños», programado desde YouTube Studio).
- `src/terminados_calendario.js` (`recogerTerminados`), llamado desde `Principal.jsx` a los 6 s, cada 2 min y al volver a la
  ventana. Lee la carpeta de salida del perfil (`terminados-lista`, la de «Terminados»: Editados\<perfil>).
- Cada vídeo nuevo → tarjeta «Editados» sin fecha (Sin asignar) con `archivoLocal`, `miniaturaLocal`, `terminado`
  («título|segundos», para no duplicar entre equipos) y `durationSec`. El cuadro Programar ya trae ese archivo elegido.
- YouTube: se casa por DURACIÓN (±1,5 s, subida entre 7 días antes y 14 después del archivo), no por título (el de YouTube
  suele ser otro). Si casa: estado y día/hora de YouTube (programado → en su día). Si el calendario ya tenía esa subida
  importada, el archivo se pega a esa tarjeta y la suelta se quita. Las montadas sin YouTube se vuelven a mirar cada hora.
- Sin `search` de YouTube (100 unidades): playlist de subidas (25) + detalles = 3 unidades por pasada.
- Primera vez en cada perfil: solo los de los últimos 3 días (`rds_terminados_cal_<perfil>`); los vistos no vuelven aunque se
  borre la tarjeta. `terminados-lista` trae ahora `dur` (ffprobe una vez, caché en `terminados_duracion.json`).
- Programar: Instagram y TikTok pueden tener su propia hora («Misma hora / Otra hora»), 4.140.0.

## Series de ideas y «vídeo detectado» (16-12, 4.143.0, Ideas de RDeRandom)
Él: «añadir una idea que sea una serie… Desbloqueando las Rankeds… dentro de la serie se puedan crear esas ideas,
desbloqueando las ranked 1, 2, 3, 4. Y cuando se graben los vídeos, que yo les pondré el mismo nombre, automáticamente
detectará la idea… un puntito rojo de vídeo detectado: ¿es este vídeo el de esta idea? Si es, se va al calendario, la idea
se quita y queda solo el vídeo. Si no, la idea sigue y el vídeo va solo al calendario. Y la serie no se tiene que borrar».
- **Series** (`src/ideas_series.js` + `src/ideas_rdr.jsx`): botón «+ Serie» (o «+ Idea» › «Una serie») con título y cuántos
  capítulos crear ya. Filtro **Series**: cada serie con sus capítulos (Pendiente / En el calendario / Grabado), «+ Capítulo N»,
  «+ Varios», Editar y Borrar (borra la serie y los capítulos sin grabar; los grabados se quedan).
  En **Aceptadas** sale solo el capítulo siguiente de cada serie (y los que tengan un vídeo detectado).
- Sin tocar el servidor de MDM: todo va en `etiquetas` de `mdm_ideas`. La serie = `["serie", "ultimo:N"]` y estado
  **archivada** (que el planificador de MDM no la coja como idea de un vídeo); cada capítulo = `["serie:<id>", "cap:N"]`,
  estado aprobada, título «<serie> N» y un guion mínimo a mano (el de la serie si lo tiene; así no se escribe uno con IA por
  capítulo). El número siguiente = el mayor que haya existido + 1.
- **Vídeo detectado**: cada vídeo montado que entra solo en el calendario (4.141.0) se compara con las ideas aceptadas sin
  grabar: mismo título quitando tildes, mayúsculas, «la/las/de…», la «s» final y el «RDeRandom - » del principio; **los
  números tienen que ser los mismos** (Rankeds 1 nunca es Rankeds 2); parecido ≥ 75 %. Si sí: aviso al entrar el vídeo,
  número rojo en «Ideas» de la barra (de la copia `rds_ideas_rdr_cache` que deja Ideas en el equipo) y un punto rojo en la
  idea y en su filtro con «¿Es este vídeo el de esta idea?».
  - **Sí, es este**: la idea pasa a «En el calendario» como grabada (etiqueta `hecha`, `studio_video` = la tarjeta del
    vídeo). No se borra de verdad para que la serie sepa qué capítulos lleva. Si la idea ya tenía su tarjeta «Idea» en el
    calendario («Al calendario»), esa tarjeta va a la papelera y el vídeo se queda con su día si él no tenía.
  - **No**: la idea sigue y el vídeo sigue en el calendario; el vídeo apunta `ideasNo` y no se vuelve a preguntar.
  - **Buscar vídeo** (en cada idea aceptada y en cada capítulo): los montados libres del calendario, los más parecidos
    primero; elegir uno = «Sí, es este».
- El vídeo apunta `ideaId` (ya no se propone para otra idea).
- Probado en el navegador con un PC y unas ideas de mentira (también a 393×852); sin probar con sus ideas de verdad.

## Ideas, series y «vídeo detectado» en TODOS los perfiles (16-12, 4.144.0)
Él: «Sí, en todos». Planificación › **Ideas** (el mismo `ideas_rdr.jsx`) sale ahora en cada perfil, y «Ideas y tablero» pasa
a llamarse **Tablero** en todos. De dónde salen las ideas (`src/ideas_fuente.js`):
- **RDeRandom y los negocios de MDM** (Carental, Telepizza Jaén; mismo id en `mdm_negocios`): las de MDM Studio, con su guion por IA.
- **Los demás perfiles**: su copia en la nube `<código del perfil>-ideasplan` = `{ ideas, borradas, guardado }` (el servidor
  la permite desde hoy: `lib/seguridad.js › codigoDelPerfil`, desplegado). Cada cambio lee la nube, junta por id (gana el
  `actualizado` más nuevo; lo borrado no vuelve durante 90 días) y la sube; espejo en el equipo `rds_ideasplan_<perfil>`.
  Sin conexión se guarda en el equipo y se sube en cuanto la nube responda. Los perfiles `local-…`, solo en el equipo.
  Sin IA (no salen «Escribirlo con IA» ni «Rehacer con IA»; el guion por personajes se puede escribir a mano).
- El puntito rojo de «Ideas» usa la copia de las ideas de cada perfil (`rds_ideas_cache_<perfil>`; la de RDeRandom sigue
  siendo `rds_ideas_rdr_cache`), y cada vídeo montado que entra en el calendario de cualquier perfil se compara con sus ideas.
- Donde el Calendario está apagado (empresas, perfiles locales sin tocar), Ideas también (`modulos.jsx › modulosOff`).
- Probado en el navegador con un perfil de canal sin nube: serie de 3, vídeo «Desbloqueando las ranked 2» detectado como el
  capítulo 2, «Sí» → Grabado y guardado en el equipo.

## El montaje de RDeRandom: cortes, música y subtítulos, y «compara» (17-12, del clon)
Él: «poniendo las máscaras sobre mi cámara y por debajo otra vez el vídeo… que mi cámara la pueda hacer más grande…
cortes, música y subtítulos, sin efectos de sonido… quédate con una copia de lo que has montado… y cuando yo lo rectifique,
compara». Detalle en `brutos-negocios.md` › «Brutos de RDeRandom, en local» (cortes con sentido y mi copia). Pistas del
proyecto: Subtítulos · Cámara (el bruto con «Cam 01», mudo: se escala para agrandarla) · Principal (el bruto entero debajo,
con su sonido) · Música · SFX (vacía).

## Clips con el fondo negro y «Vídeos de fondo» (18-12, del clon)
Él: «te voy a pasar clips solo con mi cámara y lo de abajo negro… los juntaré con vídeos de fondo (gameplays), en una
carpeta que se llame Vídeos de fondo; el de fondo detrás y mi cámara delante, aunque en el de fondo también salga mi cámara».
- Carpeta: `E:\A RdeRandom\Vídeos RDR\Sin Editar\Vídeos de fondo` (Brutos la ve como las demás). Vale cualquier carpeta
  que se llame así (`rdr_vertical.FONDO_RE`).
- En una carpeta de montaje, los clips que vienen de «Vídeos de fondo» NO son brutos (`es_fondo`): no van a la principal ni
  se escuchan para los subtítulos.
- `abajo_negro`: 5 fotogramas del bruto; si lo de debajo (del 45 % hacia abajo) es casi negro en todos, es «solo cámara».
- `pista_fondo`: pista «Fondo» entre la Cámara (con su máscara Cam 01, encima) y la Principal, solo en los tramos (ya con
  los cortes) de los brutos con el fondo negro; los fondos van seguidos y mudos, cada tramo sigue por donde se quedó el
  anterior y si se acaban vuelven a empezar. Un fondo vertical ocupa el lienzo entero (su cámara queda tapada); uno
  horizontal llena todo lo de debajo de la línea de la cámara (738 px).
- Sin vídeo de fondo en la carpeta: va con el negro y lo avisa (y lo dice en las notas del montaje).
- Probado con un bruto «solo cámara» y un gameplay vertical y otro horizontal, exportados (scratchpad 18-12).

## Subtítulos «Shorts Abajo» siempre y el fondo como lo monta él (19-12, del clon)
Él: «los subtítulos tienen que ir siempre ahí… son Subtítulos Shorts Abajo; a partir de ahora en RDeRandom» (con ellos
«Diferencia Jugador Sniper Katana» llegó a 28.000 visitas).
- `rdr_vertical.PLANTILLA_RDR = "p_subt_tulos_shorts_abajo"` es la plantilla por defecto de `clon.py brutosmontar`
  (perfil RDeRandom): palabra a palabra, Lilita blanca con contorno negro y sombra, abajo (y = −0,575), 3 palabras. Va TAL
  CUAL: ya no se sube a la línea cámara/juego. Si el equipo no la tiene, `_plantilla_rdr()` la crea con su estilo.
- Vídeos de fondo: también vale una carpeta «Fondos» o un archivo «Fondo 01» / «… Fondo 01» (`FONDO_ARCHIVO_RE`); su
  primera carpeta «CHRISTMAS WINTER CUP» trae `.Brutos/Fondos/Fondo 01.mov`.
- `pista_fondo`, copiado de su montaje a mano del Sniper Katana: cada trozo de su cámara lleva un MOMENTO distinto del
  gameplay, en orden (el fondo se parte en tantas partes como trozos y en cada una se coge la ventana con más energía), y
  el sonido del juego a −10 dB (`VOL_FONDO`), no mudo. Probado con su Fondo 01: escoge 18,5 s y 160,2 s, los mismos
  momentos que eligió él (18,2 y 160,2).

## Primera prueba «CHRISTMAS WINTER CUP» (19-12, del clon): cortes con el oído y la voz a −14
Su bruto de 98 s eran tomas repetidas de cada frase («Voy a jugar la Christmas Winter Cup» ×8…); Claude se queda con la última
buena de cada una (6 trozos, 12,4 s). Tres arreglos que salieron de montarlo:
- `afinar_bordes` (tras `validar_cortes`): Whisper adelanta las palabras ~0,3 s y los cortes caían a mitad de palabra: se
  colaba el «largo» de la toma anterior y «Cup» se quedaba en «Cu». Ahora cada borde se afina con la energía a 10 ms: un
  principio con voz va al silencio más cercano (y justo antes de que empiece a hablar), un final con voz se alarga hasta
  que se apaga, y el aire de más en los bordes se deja en 0,08 s.
- `subs_recortados`: la primera palabra de un trozo (con el centro de Whisper antes del corte) se quedaba sin subtítulo
  («Voy», «No», «Pero»); si su final cae dentro del trozo, se queda.
- LA VOZ A −14 LUFS (`OBJETIVO_LUFS = −14.5`): sus brutos salen a ~−20 LUFS (el Sniper Katana también: −21), 6 por debajo de
  lo que normaliza YouTube, y por eso le sonaba bajito. Se mide la principal ya cortada y sube lo que falte (−6…+9 dB); el
  fondo (−10 dB) y la música (8 LU bajo la voz) suben con ella. Resultado: −14,4 LUFS integrados.

## Montaje de COMBATES: lo digno de ver, leyendo el marcador (19-12, del clon)
Él, viendo «Mi PRIMERA PARTIDA» (yo la dejé en 2 min 40 s; él, en 46 s) y las Rankeds (3 min cada una): «lo suyo de los
combates es poner las partes en las que hago daño o en las que pasan las rondas, si pierdo, si gano; y 3-5 s antes de que
me eliminen, para que se vea cómo me eliminan o cómo gano. O si digo algo interesante o gracioso. Sin límite de tiempo,
pero que recorten más: solo los momentos dignos de ver».
- Por qué salían largos: `prompt_cortes` decía «un combate se queda entero» y `validar_cortes` rechazaba cualquier corte
  con más de un 30 % de segundos de acción. Eso sigue para los vídeos de hablar; los combates van aparte.
- `eventos_partida`: `hojas_marcador` saca un fotograma por segundo de la franja de arriba del juego (bajo la línea de su
  cámara) en hojas de 72 s con su segundo, y Claude las lee: cada final de ronda (calavera o número nuevo), qué color la
  gana (amarillo o morado) y los rótulos (punto de partido, muerte súbita). En caché en
  `_trabajo/random_editor/marcador/<firma>/` (hojas + `eventos2.json`). Él NO siempre es el amarillo: en «Mi PRIMERA
  PARTIDA» era el amarillo y en la Ranked 01 el morado; Claude lo deduce de lo que dice (`lado`).
- Con rondas, `decidir_cortes` usa `prompt_combate` (ESQUEMA_DEJAR: qué DEJAR, no qué quitar): arranque con la premisa,
  cada final de ronda con sus segundos de antes, el daño, los rótulos que ayuden, las mejores frases (no narrar), el final.
  Trozos de 1-3 s, cortando dentro de las frases. Referencia: su «Mi PRIMERA PARTIDA», 4 min 25 s → 46 s en 27 trozos
  (orientación, no límite). Luego: `asegurar_rondas` (cada final de ronda, de 3 s antes a 1 s después, aunque Claude lo
  recorte), `validar_cortes(accion=False)`, `quitar_repeticiones` (frase dicha 2+ veces seguidas → una, la última; nunca
  dentro de la jugada de una baja) y `afinar_bordes(mov=0.3)`.
- Probado sin tocar sus proyectos (`prueba_combate.py`, `prueba_ranked.py`, scratchpad 19-12): «Mi PRIMERA PARTIDA»
  160 s → ~89 s (cubre el 55-67 % de lo que dejó él; las 9 rondas bien leídas); «Ranked 01» 184 s → 68,5 s, y el lado
  (morado) bien deducido. El amarillo no siempre está a la izquierda: se lee por el color.
- Él, al ver los ~89 s: «más fino, como mis 46 s», y solo subtítulos y música (los SFX y memes los pone él). El prompt pide
  como mucho 5-6 comentarios, arranque y cierre de 2-3 s y una sexta parte del vídeo. Con eso, «Mi PRIMERA PARTIDA» → 62 s.
- Rankeds montadas otra vez el 19-12 (sus proyectos editados no se tocaron): «Mi PRIMERA partida en RANKEDS… y la EXOGUN
  pay to win» 285 → 58,7 s y «Día 2 desbloqueando RANKEDS… y PIERDO otra vez» 228,5 → 60,8 s; −14,2 y −14,4 LUFS.

## Pendiente
- Nada de la lista del 15-12 en este perfil; las APIs de Instagram y TikTok las configura él.

## Exportado = montado (22-12, 4.178.0)
Él: «cuando yo exporto un vídeo, automáticamente tiene que salir como montado». Al acabar bien una exportación (desde el editor o pedida
por el móvil), `electron/brutos.cjs › exportado()` busca de qué carpeta de brutos salió y la pone «montada»; Brutos se entera al momento
(`onBrutosExportado`). Al abrir Brutos se repasan también las que ya tenían su vídeo exportado de antes. Si él la cambia a mano, manda él.

## Fondos ya usados: a la papelera, preguntando (29-12)
Él: «crear un sistema para borrar los fondos que se han usado… no quiero que usemos dos veces el mismo fondo. Por eso hago muchos fondos
a la vez». «Para borrar necesitas mi permiso»: eligió que se le PREGUNTE al exportar. Nunca se borran solos.
- `electron/fondos.cjs`. Un fondo es un vídeo de una carpeta «Fondos» (o «Vídeos de fondo») dentro de los brutos de RDeRandom.
- Al acabar una exportación (editor o móvil) se apuntan los que lleva el proyecto, y el RandomEditor enseña la barra «Fondo ya usado»
  con «A la papelera» y «Dejarlo». Si no contesta, vuelve a salir al abrir el editor. Si lo deja, se le pregunta otra vez al reexportar.
- Avisa si el fondo está puesto en otro proyecto. Si mete en un proyecto uno que ya se usó, sale en qué vídeo.
- Registro: `RandomClon/_trabajo/random_editor/fondos_usados.json`, `{ usados, siguiente }`. `siguiente` es el primer número libre
  contando también los que ya están en la papelera: **quien ponga nombre a fondos nuevos empieza por ahí**.
- Se reconocen por ruta, tamaño y fecha: un vídeo nuevo que se llame como uno viejo no cuenta como usado.
- El 29-12 fueron a la papelera, con su sí, Fondo 01 (CHRISTMAS WINTER CUP), 02 (Suscriptores reales) y 03 (Regalo PDB).
- Prueba: con `STUDIO_CAPTURA`, `STUDIO_FONDOS_RAIZ` cambia la carpeta de brutos por una de mentira.

## Banner del canal con los suscriptores (29-12, 4.200.0)
Él: «¿tú serías capaz diariamente de cambiar el banner del canal?… copias exactamente la barra, tal cual». Estadísticas › «Banner del canal»
(solo RDeRandom y en el PC): vista del banner de hoy, «Subir ahora a YouTube» y «Cambiarlo solo cada día», **apagado de serie**.
- Dibujo: `src/banner_dibujo.js`, con las piezas de su PSD en `electron/banner/`. Solo repinta el hueco de la barra; el naranja llega al
  porcentaje de verdad. La misma barra en Python: `Herramientas/Banner RDeRandom/hacer_banner.py`.
- El número: YouTube solo da el redondeado (34.300). Se parte del último exacto (`base`) y se suman altas y se restan bajas de los días
  siguientes (llegan con 2-3 días de retraso), sin salirse nunca de la centena redondeada. Comprobado con sus 9 banners (de
  33.305 a 34.358): 1.034 calculados frente a 1.053 reales. Si se desvía, él escribe el exacto en la tarjeta.
- Subida: `channelBanners.insert` (sube y pone en un paso) en `electron/banner.cjs`. **Nunca `channels.update`**: borra la descripción y las
  palabras clave. Después se lee el banner del canal para confirmar que ha cambiado; si no, lo dice y no insiste ese día.
- Si la cuenta conectada no es la de RDeRandom, no sube nada. La vuelta diaria necesita el Studio abierto en RDeRandom.
- `node tools/pruebas_banner.mjs` prueba el número.
