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
- Solo en el PC (`soloPC`): descarga con Python, yt-dlp y ffmpeg del equipo.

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
- yt-dlp se actualiza solo al abrir el Convertidor YT de siempre; el de redes usa el mismo yt-dlp de Python.

## Pruebas (8-12)
- Reel `DgdHvk1hEKF` de @telepizza_es: 1080p VP9 → H.264, 15 s, 16 MB, con su .txt. Con 4K pedido avisa y baja 1080p.
- TikTok `7715106625878625559` de @telepizza_es: 1080p H.265 → H.264 sin marca de agua; MP3 a 320 kbps.
- Lista de `https://www.tiktok.com/@telepizza_es`: los 5 últimos con vistas y miniatura.
- YouTube (Big Buck Bunny) a 720p por el motor rápido, AV1 → H.264.
- Red equivocada: «Ese enlace es de TikTok, no de Instagram».
- La pantalla, en vite con `studioFS` simulado (lista de cuenta, cola, aviso, error y Reintentar).
