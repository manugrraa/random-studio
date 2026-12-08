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

## Límites conocidos
- **Instagram no deja listar una cuenta entera** sin sesión (yt-dlp tiene ese extractor marcado como roto): se pega el
  enlace de cada reel. Los reels sueltos de cuentas públicas sí bajan sin sesión. Si Instagram corta por muchas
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
  **Guardar en el móvil** (la hoja de compartir: «Guardar vídeo», o mandarlo a Instagram/TikTok), **Copiar texto**
  (solo el texto de la publicación), **Original** y **Quitar**. Aviso al móvil «Convertido · Telepizza Jaén».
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
