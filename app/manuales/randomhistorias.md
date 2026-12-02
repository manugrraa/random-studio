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
