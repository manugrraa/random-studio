# Convertidor de redes (MDM › Telepizza Jaén, 8-12, 4.58.0)

Lo que pidió Manu: «un convertidor… como el que tenemos de YouTube, pero para descargarnos vídeos de Instagram y de
TikTok, que yo puedo seleccionar de dónde es… 720, 480, 4K, 1080… y el audio lo mismo… un poquito más desarrollado…
también YouTube… exclusivo para el perfil del negocio del Telepizza, que el nombre va a ser Telepizza Jaén».
Para qué: bajar los vídeos de Telepizza Madrid (u otra cuenta de Telepizza) y subirlos en la de Jaén.

## Dónde sale
- El perfil `reachit-telepizzajaen` («Telepizza Jaén», negocio de MDM; creado el 8-12 en la tabla `perfiles`, como lo
  crea «Crear negocio»). En ese perfil, el apartado **Convertidor** abre `ConvertidorRedesView`; en todos los demás sigue
  el Convertidor YT de siempre (`convertidor.jsx`). `Principal.jsx` decide por `perfilDeAhora()`.
- El servidor del escritorio también lo cierra: `PERFILES_REDES` en `main.cjs` (los `redes-*` contestan «solo del perfil
  Telepizza Jaén» desde cualquier otro). Para dárselo a otro negocio: añadir su id ahí y en `Principal.jsx`.
- En el PC baja con Python, yt-dlp y ffmpeg del equipo. **Desde 4.60.0 también en el móvil** (`soloPC` es falso solo en
  Telepizza Jaén): ahí se PIDE y lo baja el Ordenador (ver «Desde el móvil»).

## Archivos
- `src/convertidor_redes.jsx`: la pantalla. Red (Detectar / YouTube / Instagram / TikTok), enlaces, MP4 con calidad
  (máxima, 4K, 2K, 1080, 720, 480, 360) o MP3 (320-128 kbps), carpeta, «Pasar a H.264» y «Guardar el texto». Cola de
  descargas de una en una con Reintentar. Un enlace de CUENTA (TikTok `@usuario`, canal o lista de YouTube) abre la
  rejilla con sus 30 últimos vídeos (miniatura y vistas) para elegir y bajarlos.
- `electron/redes_dl.py`: el motor (`bajar` y `listar`), eventos JSON por stdout como `convertidor.py --cli`. Va dentro
  del asar: `main.cjs › redesScript()` lo copia a `userData\redes\redes_dl.py` en cada uso.
- `electron/main.cjs`: `redes-destinos`, `redes-descargar`, `redes-listar`, `redes-cancelar`, `redes-abrir`.
- `electron/preload.cjs`: `redesDestinos/Descargar/Listar/Cancelar/Abrir`, `onRedesProgreso`.

## Cómo baja
- **Calidad por el lado corto** (`format_sort res:N`): un 1080p vertical mide 1080x1920 y `height<=1080` lo tiraría.
  Si la red no tiene esa calidad baja la máxima y avisa («TikTok no lo tiene a 2160p: bajado a 1080p»).
- **Instagram** da el 1080p en VP9 y **TikTok** en H.265 (el H.264 solo llega a 540p). Con «Pasar a H.264» (de serie)
  se recodifica con NVENC (si no, libx264) con tope de bitrate (≈1,6× el original, 8 Mb/s como mucho en 1080p).
- **TikTok** sale sin marca de agua (formatos «play»).
- **YouTube** va por el motor rápido de `E:\A RdeRandom\Convertidor YT\convertidor.py` si existe; si no, yt-dlp normal.
- Nombre: `<Red> - <cuenta> - <primera frase del texto> [id].mp4` y al lado el `.txt` con red, @cuenta, fecha, enlace,
  texto de la publicación y música.
- Carpeta por defecto: la «Descargas» del perfil (`E:\A RdeRandom\Perfiles\reachit-telepizzajaen\Descargas`); también
  Brutos del perfil, Descargas de Windows u otra (dentro de `E:\A RdeRandom` o de Descargas).

## Publicaciones con fotos (8-12, 4.61.0)
Él: «nos vamos a descargar también publicaciones… la intención es descargarte la imagen al completo».
- yt-dlp lee la publicación pero tira las fotos («There is no video in this post» en Instagram; «No video formats
  found» o SOLO la música en las de fotos de TikTok). `redes_dl.py › leer_publicacion` escucha los datos que yt-dlp ya
  bajó (`InstagramIE._extract_product`, `TikTokBaseIE._parse_aweme_video_web/_app`), **sin iniciar sesión**, y
  `bajar_publicacion` guarda cada foto a su tamaño completo (la candidata más grande) y los vídeos del carrusel, en orden:
  `<Red> - <cuenta> - <texto> [id] 01.jpg`, `… 02.jpg`… y un solo `.txt`.
- Cuándo se mira: enlaces de Instagram `/p/` y de TikTok `/photo/` (yt-dlp no conoce `/photo/`: se cambia a `/video/`)
  ANTES de bajar; y cualquier otro si yt-dlp dice que no hay vídeo o si de un «vídeo» solo sale audio. Con MP3 pedido
  en una de fotos, baja las fotos y lo avisa. Los reels y vídeos van igual que antes.
- `calidad` = «N fotos» (o «N fotos y M vídeos»); `fin.fotos` = cuántas.
- PC → Drive: `convertir_pc.js › subirCopia` sube TODAS (`archivos` en la entrada; `archivo` = la primera, lo que leían
  las versiones de antes) y borra todas al caducar (`idsDrive`). Miniatura de la primera foto.
- Móvil: la tarjeta dice «4 fotos», «Bajar al móvil» baja todas y «Guardar las 4 fotos» las comparte de una vez (en
  el iPhone, «Guardar N imágenes» las mete en Fotos).
- Probado el 8-12: Instagram `DghVNFgDenD` de @telepizza_es (1 foto, 1080×1350, con su texto); TikTok de fotos de
  @burgerking_es por `/photo/` (4 fotos 1080×1350) y por `/video/` (7 fotos; antes bajaba solo la música); el reel
  `DgdHvk1hEKF` sigue saliendo en vídeo. **Sin probar: un carrusel de Instagram** (no encontré uno público).

## La descripción y «Copiar descripción» (8-12, 4.62.0)
Él: «que salga la descripción literalmente debajo y yo le pueda dar a copiar… vamos a hacer un copia y pega del vídeo
con descripción incluida».  
- Cada descarga acabada enseña debajo un recuadro **DESCRIPCIÓN** con el texto tal cual (saltos de línea, emojis y
  hashtags) y el botón **Copiar descripción** (se pone «Copiada» 2,5 s). Si es larga (>220 letras o >4 líneas) se ve
  recortada con **Ver entera / Ver menos**. Sin texto: «Esta publicación no tiene descripción».  
- Sale en: las tarjetas de «Tus descargas» del móvil y de «En Drive para el móvil» del PC (`TarjetaNube`, campo
  `texto`), y en la cola del PC al acabar cada descarga (`redesExtra(archivos)` lee el .txt → `descripcion`).
- El texto sale del .txt que ya escribía el motor («Texto de la publicación:» hasta «Música:», máx. 2200 letras).
  Componente `Descripcion` en `convertidor_redes.jsx`; sustituye al «Copiar texto» de la 4.60.0.
- Probado a 393×852 en el modo diseño: copia, «Copiada» y despliegue.

## Candidatos en MDM Studio (12-12, 4.111.0)
- Todo lo que baja el convertidor de Telepizza Jaén (listo) sale en MDM Studio › Vídeos › «Candidatos» con su texto.
  El servidor de MDM lee esta misma lista (`rivals_data`, la del documento «…-editor-convertidor»).
- «Quitar» en MDM marca el item `quitar: true, borrarPC: true`. Lo oculta en el móvil y en MDM; el PC que lo bajó
  (`it.por.id`) borra del disco el vídeo/fotos, el .txt y la miniatura (IPC `redes-borrar-local`, solo nombres
  «… [id].ext» dentro de las carpetas del convertidor), después la copia de Drive, y lo quita de la lista. Si ese PC
  está apagado, se queda oculto hasta que se encienda. Sin papelera.
- Cada item guarda ya `rutas` (dónde quedó en ese disco); lo de antes se busca por su [id] en las Descargas del perfil.

## Instagram con sesión (12-12, 4.113.0)
Él (por la sesión RandomStudio): «ver y bajar desde el perfil de Instagram de Telepizza España… con una sesión… acepta el
riesgo; entrará con su cuenta personal y le da igual que se la limiten».
- `electron/instagram_sesion.cjs`. «Entrar en Instagram», arriba en el convertidor del PC, abre una ventana con la partición
  `persist:instagram`. Él pone ahí su usuario y su contraseña: el Studio nunca los ve ni los guarda. La ventana se cierra sola
  cuando aparece la cookie `sessionid`. «Salir de Instagram» borra esa partición. El user-agent va sin «Electron/…».
- Leer una cuenta (`instagram.com/usuario`) usa una ventana oculta en instagram.com (`/robots.txt`) y desde ella hace las
  mismas peticiones que la web: `/api/v1/users/web_profile_info/` (para el id) y `/api/v1/feed/user/<id>/?count=12&max_id=`.
  Van de una en una, con 4-7 s entre petición y petición, 12 por página y 5 páginas como mucho por perfil («Cargar 12 más»).
  Las miniaturas las baja el PC y las pasa a JPEG data: de 240 px (120 px las del móvil), porque el CDN de Instagram no
  deja enlazarlas. Cada una lleva su tipo (Vídeo, Foto o Carrusel · N), su fecha y su descripción.
- Para bajar se usa el camino de siempre (`redes-descargar` / `redes-remoto` → `redes_dl.py`). Si el enlace es de
  Instagram y hay sesión, las cookies van en un archivo temporal (`userData\redes\tmp\ig_*.txt`, se borra al acabar y
  al arrancar) como `--cookies`. Entre una descarga de Instagram y la siguiente pasan 8-15 s.
- Desde el móvil, una cuenta de Instagram la lee el PC con su sesión: 2 páginas (24). Si ese PC no tiene sesión, el
  pedido falla y dice dónde entrar.
- Si Instagram responde 429: parar 10-15 min. Si responde 401/403 o pide iniciar sesión: la sesión caducó y hay que volver
  a entrar.

## Ver un perfil por su nombre (15-12, 4.122.0)
Él: «¿dónde pongo el perfil?… que yo simplemente ponga el nombre del perfil y ya el perfil de Instagram me salga… y que
salgan todas las publicaciones para que yo seleccione la que quiera y se envíe a la cola… con su descripción».
- Recuadro **Ver un perfil**, debajo de la sesión de Instagram (PC) y arriba del todo en el móvil: Instagram / TikTok /
  YouTube + el nombre (`telepizza_es`, `@telepizza_es` o el enlace) + **Ver perfil** (o Intro). `convertir_nube.js ›
  urlDePerfil(red, nombre)` hace el enlace de la cuenta y va por el camino de siempre (`verCuenta` en el PC; pedido
  `tipo: "cuenta"` en el móvil). Debajo, «O pega enlaces sueltos» con lo de antes.
- La rejilla sale justo debajo del buscador. **Cargar todas** pide página tras página (las mismas pausas de 4-7 s del PC)
  hasta el final o el tope, con **Parar**; «Cargar 12 más» sigue. El tope de Instagram pasa de 5 páginas (60) a **25
  (300)** por perfil y sesión del Studio (`MAX_PAGINAS` en `instagram_sesion.cjs`).
- «Descargar N» manda lo marcado a la cola (aviso «N a la cola: se bajan de una en una con su descripción»); al acabar,
  cada una enseña su descripción con «Copiar descripción», como siempre.
- Probado en vite con `studioFS` simulado (escribir `@telepizza_es` + Intro, Cargar todas hasta el final, marcar 2 y
  Descargar → cola) y la versión del móvil a 393 px. Sin probar con la sesión de Instagram de verdad.

### «Esa cuenta no existe» con @telepizza_es e historial (15-12, 4.123.0)
- Con su sesión real, `web_profile_info` contestó **404** con @telepizza_es (que existe). Ahora `listar` busca la cuenta
  en este orden y se queda con la primera que sirva: `/api/v1/feed/user/<usuario>/username/?count=12` (da la cuenta y la
  primera página a la vez), `web_profile_info` y `/web/search/topsearch/` (nombre exacto). 429 y sesión caducada cortan al
  momento. Si nada la encuentra: «Instagram no encuentra la cuenta @x…».
- **Registro**: lo que contesta Instagram a cada petición (hora, estado, ruta y el principio de la respuesta; nunca cookies)
  va a `userData\redes\ig_registro.txt` (en este PC `%APPDATA%\RDeRandom Studio\redes\ig_registro.txt`), las últimas
  ~200 líneas. Si vuelve a fallar, mirarlo ahí primero.
- **Buscados antes**: debajo del buscador, los perfiles que se leyeron bien (en el móvil, los pedidos), del más reciente al
  más viejo, 16 como mucho, con la red de color; tocar uno lo busca otra vez y ✕ lo quita. localStorage
  `rds_redes_perfiles_hist` (cada equipo el suyo). Él: «que salga telepizza, yo le doy y automáticamente ya se me busca».

### Instagram cerró /api/v1 a la web: ahora se lee como la web, con GraphQL (15-12, 4.124.0)
- El registro de la 4.123.0 lo dejó claro: `web_profile_info`, `feed/user/<usuario>/username` y `topsearch` contestan **404
  «Page Not Found»** con su sesión buena (y sin sesión igual). La página del perfil sí carga, y la web lee las
  publicaciones con GraphQL (`PolarisProfilePostsTabContentQuery_connection`, raíz
  `xdt_api__v1__feed__user_timeline_graphql_connection`, nodos con la forma de siempre: code, media_type, caption…).
- `instagram_sesion.cjs › listar` ahora: abre el perfil en una ventana oculta (1200×900, su sesión, sin sonido) con el
  depurador mirando la red; baja la página para que la web pida la 2.ª página y **copia esa consulta** (dirección, cabeceras
  y cuerpo con sus fichas); y pide cada página repitiéndola con `after` = el marcador (null = las 12 más nuevas) y
  `username` = la cuenta, desde la propia página (`paginaGraphql`). Pausa de 4-7 s entre peticiones (`turno()`).
  Cuenta que no existe: «Instagram no encuentra la cuenta @x…». Privada: «Esa cuenta es privada.»
- Con pocas publicaciones (la web no pide 2.ª página) se usa la consulta copiada de otro perfil; si no hay ninguna, lo que
  se ve en la página, sin descripción (`desdeLaPagina`).
- Probado el 15-12 con una COPIA de su sesión (en el scratchpad, borrada después) y el módulo de verdad: @telepizza_es
  «(Telepizza España)», 12 + 12 con descripción y miniatura; una cuenta inventada da el error bueno. Las descargas
  sueltas por yt-dlp siguen funcionando (reel `DfXTYGlOgOb` a 1080×1920 sin cookies).
- Si un día deja de ir: mirar `ig_registro.txt`; lo más probable es que la web cambie el nombre de la consulta
  (`ProfilePostsTabContentQuery_connection`) o de la raíz.

### Vista previa antes de bajar (15-12, 4.125.0)
Él: «tener la vista previa de los vídeos y las fotos en grande antes de descargármelo… un vídeo, si no lo veo, no sé de
qué va». Debajo de cada publicación de la rejilla hay **Ver** (tocar la miniatura sigue siendo marcarla).
- PC: `studioFS.igVer(url)` → IPC `ig-ver` (`instagram_sesion.cjs`) abre una ventana vertical (480×900) «Vista previa» con
  la publicación de verdad: Instagram con su sesión (vídeo con sonido, carrusel y texto), TikTok y YouTube sin sesión. Una
  sola ventana que se reutiliza; solo deja abrir enlaces de esas tres redes.
- Móvil: abre el enlace (la app de Instagram o TikTok lo coge). No pasa nada por Supabase ni por el Ordenador.
- El error del móvil cuando el PC que lee no tiene sesión ahora dice el nombre de ese PC (`os.hostname()`).

## Límites conocidos
- **Instagram no deja listar una cuenta entera** sin sesión (yt-dlp tiene ese extractor marcado como roto). Desde la 4.113.0 se
  puede con la sesión de Instagram del Studio (arriba). Sin sesión, se pega el enlace de cada reel. Los reels sueltos de cuentas públicas sí bajan sin sesión. Si Instagram corta por muchas
  descargas seguidas, el error lo dice: esperar unos minutos.
- TikTok necesita `curl_cffi` para hacerse pasar por un navegador (instalado el 8-12 en el portátil con
  `python -m pip install -U "yt-dlp[default,curl-cffi]"`). En otro equipo, si TikTok falla, eso es lo primero.
- yt-dlp: desde 4.60.0 `main.cjs › redesAsegurar()` lo instala si falta (con curl_cffi) y lo pone al día cada 7 días
  (`userData\redes\ytdlp_al_dia.txt`), antes de bajar o listar. Así el Ordenador no necesita nada a mano.

## Pruebas (8-12)
- Reel `DgdHvk1hEKF` de @telepizza_es: 1080p VP9 → H.264, 15 s, 16 MB, con su .txt. Con 4K pedido avisa y baja 1080p.
- TikTok `7715106625878625559` de @telepizza_es: 1080p H.265 → H.264 sin marca de agua; MP3 a 320 kbps.
- Lista de `https://www.tiktok.com/@telepizza_es`: los 5 últimos con vistas y miniatura.
- YouTube (Big Buck Bunny) a 720p por el motor rápido, AV1 → H.264.
- Red equivocada: «Ese enlace es de TikTok, no de Instagram».
- La pantalla, en vite con `studioFS` simulado (lista de cuenta, cola, aviso, error y Reintentar).

## Desde el móvil (8-12, 4.60.0)
Él: «la mayoría de enlaces me los descargue desde el móvil… ¿dónde se guardarán?… quizás utilizar el ordenador como
fuente de exportación». Eligió: **Ordenador + Drive**, **la copia de Drive se borra a los 30 días** (la del disco se
queda) y **lo bajado en el PC también sube a Drive**.

- **Cómo va**: el móvil deja el pedido en la nube y toca el timbre → el Ordenador lo baja con el mismo motor a SUS
  Descargas de Telepizza Jaén (`carpetasDe("reachit-telepizzajaen").descargas`, aunque el Studio esté en otro perfil),
  saca una miniatura (fotograma a 360 px) y el texto de la publicación del .txt, y sube el vídeo y la miniatura a Drive
  de la empresa (`RandomStudio/Telepizza Jaén - Convertidos`). El móvil lo ve en «Tus descargas»: **Bajar al móvil** →
  **Guardar en el móvil** (la hoja de compartir: «Guardar vídeo», o mandarlo a Instagram/TikTok), **Original** y
  **Quitar**; debajo, la **descripción** (ver abajo). Aviso al móvil «Convertido · Telepizza Jaén».
- **Una cuenta de TikTok** pegada en el móvil: el PC la lee y el móvil enseña la rejilla para elegir; al pedir, la cuenta
  se quita en el MISMO cambio que el pedido (si no, uno pisaba al otro y se perdían los pedidos).
- **Quién baja**: el «pref» (el que monta ese negocio o cuyo nombre es Ordenador/Sobremesa). Los demás PCs solo si el
  pref no da señal (8 min) o si un pedido lleva 10 min sin que nadie lo coja. Lo que un PC deja a medias (se apagó, se
  reinició) vuelve a «pendiente»: el suyo a los 2 min, el de otro a los 20 (60 si sigue encendido).
- **En el PC**: debajo del convertidor, «En Drive para el móvil» (la misma lista) y la casilla «Subir una copia a Drive
  para el móvil» (de serie): lo bajado a mano también sube (`convertir_pc.js › copiaParaMovil`).
- **Limpieza**: cada 6 h (o al quitar algo en el móvil) el PC borra de Drive lo de más de 30 días y lo quitado; la lista
  guarda como mucho 60 y las cuentas leídas 2 días. Un archivo que otro de la lista usa no se borra (mismo nombre en
  Drive = se subió encima).

### Archivos
- `src/convertir_nube.js`: la nube. `…-<perfil>-editor-convertidor` (la lista: `items[id]`) y
  `…-<perfil>-editor-convertidorvivo` (pequeño: `pcs` con la señal cada 5 min y `prog` con el progreso). El backend ya
  deja los `-editor-<8-24 letras>` y su timbre: **no hizo falta desplegar nada**. La lista solo cambia al cambiar de
  estado (pendiente → bajando → listo/error); el progreso va al pequeño. El móvil pregunta la HORA del último cambio
  (cada 4 s si algo se baja, si no cada 30 s) y baja el documento solo si cambió: **tope de 5 GB/mes de Supabase**.
- `src/convertir_pc.js`: el trabajador del PC (`iniciarConvertirPC` en `main.jsx`, junto a `iniciarMovilPC`): `vuelta()`
  cada 60 s y al timbre «editor»; de uno en uno.
- `electron/main.cjs`: `redes-remoto` (baja sin depender del perfil abierto, otro proceso que el de a mano),
  `redes-remoto-listar`, `redes-extra` (miniatura y texto), `redes-drive-subir`, `redes-drive-borrar`.
- `src/convertidor_redes.jsx`: `ConvertidorMovil`, `ListaNube`, `TarjetaNube`, `CuentaNube`, `useConvNube`.
- `src/editor_movil/medios_movil.js › bajarDeDrive` (el vídeo, sin la caché) y `urlDe` (la miniatura, con caché).
- Prueba sin cuenta (solo vite): `?diseno=1&perfil=reachit-telepizzajaen`; la nube se imita en localStorage.

### Límites
- Si ningún PC está encendido, el pedido espera (el móvil lo dice). El PC necesita la sesión de Google de MDM (la de la
  empresa): sin ella baja al disco pero no puede subir a Drive y lo dice en el error.
- En el iPhone, «Guardar en el móvil» necesita un segundo toque después de «Bajar al móvil» (Safari solo deja abrir la
  hoja de compartir justo tras un toque).
- **4.65.1 (8-12), «No se pudo: Bajado en el PC, pero no se pudo subir a Drive: No existe C:\RandomStudio\Datos\Perfiles\reachit-telepizzajaen\Descargas\…»**:
  el archivo sí estaba bajado. `redesDestinoValido` (main.cjs) solo aceptaba `E:\A RdeRandom` y las Descargas de
  Windows, y en el Ordenador las Descargas del perfil viven en `C:\RandomStudio\Datos\Perfiles\…`. Por eso la subida a
  Drive lo rechazaba y la miniatura no salía. Ahora `redesRaices()` también acepta las Descargas y los Brutos del perfil
  activo y del perfil del convertidor (`PERFILES_REDES`), estén donde estén. Se comparan rutas resueltas sin mayúsculas
  y con el separador, así que un `..` no se escapa. Lo que falló así se arregla con «Reintentar» en el móvil.
