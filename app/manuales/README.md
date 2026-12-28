# Manuales de RandomStudio

Un manual por apartado, para que el clon sepa cómo funciona sin releer todo el código.
Regla (19/11): **antes de tocar un apartado, se lee su manual; al acabar, se actualiza**.
Si no tiene manual, se escribe al tocarlo por primera vez.

Cada manual: qué hace (en sus palabras), archivos y funciones clave, flujo de datos,
pruebas, trampas conocidas, historial corto de versiones.

| Apartado | Manual |
|---|---|
| Directos → clipear | [directos-clipear.md](directos-clipear.md) |
| RandomEditor → subtítulos | [randomeditor-subtitulos.md](randomeditor-subtitulos.md) |
| RandomEditor → copiar atributos, máscaras y predefinidas | [randomeditor-atributos-mascaras.md](randomeditor-atributos-mascaras.md) |
| RandomEditor en el móvil (y la barra adaptable del PC) | [randomeditor-movil.md](randomeditor-movil.md) |
| **Compatibilidad con el móvil: reglas para TODO código nuevo** | [compatibilidad-movil.md](compatibilidad-movil.md) |
| Cuentas de Claude (de cuál se gasta) | [claude-cuentas.md](claude-cuentas.md) |
| RandomEditor (guardar, cambios, sonido y exportar) | [randomeditor-motor.md](randomeditor-motor.md) |
| RandomChat y alertas | [randomchat-alertas.md](randomchat-alertas.md) |
| Brutos de un negocio (MDM): Drive, terminados, perfiles locales | [brutos-negocios.md](brutos-negocios.md) |
| RandomCash (sus cuentas, cifradas; ventana en PC y cash.html en el móvil) | [randomcash.md](randomcash.md) |
| RandomFit (su gimnasio: rutinas, entreno en marcha, progreso; ventana en PC y fit.html en el móvil) | [randomfit.md](randomfit.md) |
| RandomFood (comida con Claudia: fotos, notas por criterios, grupos con media; food.html en el móvil) | [randomfood.md](randomfood.md) |
| MDM Studio (organización de MDM con Dani: carrete de ideas por nicho, fases de cada vídeo, calendario de grabaciones, reportes; mdm.html) | [mdmstudio.md](mdmstudio.md) |
| **Perfil «Manu» (personal: calendario de todo, agenda de lo hecho, checklists; `agenda.py` para apuntar)** | [perfil-manu.md](perfil-manu.md) |
| Maggi (compañero por voz, programa aparte en `RandomStudio\Maggi`) | [maggi.md](maggi.md) |
| Convertidor de redes (YouTube, Instagram y TikTok; solo MDM › Telepizza Jaén; también desde el móvil) | [convertidor-redes.md](convertidor-redes.md) |
| Redes (Instagram, TikTok, YouTube) | (pendiente) |
| Nube (Supabase, backend Vercel) | (pendiente) |

## Sincronización con la nube (30-11, 4.18.1)
- `src/datos.jsx`: `cloudLoad/cloudFecha/cloudSave` se cortan a los 20-25 s (`conTope`); antes, con la base atascada, se colgaban y la app se quedaba en «Guardando…».
- `src/Principal.jsx`: el sondeo de cada 20 s quita SOLO el «Sin conexión» en cuanto la nube contesta (y sube lo pendiente); los fallos al subir dentro de la reconciliación ponen «Sin conexión» (antes se tragaban).
- Terminadas (`src/remoto.js` + `api/pedidos.js`): la miniatura de cada Short se sube a Drive UNA vez por versión (`_term.miniSubidas`), la lista de Drive solo se manda si es más nueva, y el servidor compara sin orden de claves y solo acepta una lista de Drive MÁS nueva. El 30-11 el portátil subió las mismas 6 miniaturas 1.600 veces y la base de datos (plan gratis) se cayó dos veces.

## Revisión completa del 30-11 (4.19.0)
La base de datos gratis se cayó 5 veces en un día. Causas y arreglos:
- **Servidor** (`rderandom-backend/lib/seguridad.js`): `supa()` guarda 30 s las tablas de la puerta (perfiles, dispositivos, permisos, ips_bloqueadas: eran el 80 % de las consultas); tope de 8 s por consulta y 20 s de «corte» tras un fallo (contesta 503 + Retry-After al momento). Perfiles sin la foto. La lista de IPs bloqueadas, una vez por minuto. Un equipo no aprobado se rechaza antes de preguntar a Google. `recoger` de órdenes es atómico. `terminadas_poner` ya no se pelea por «equipo» ni reescribe la miniatura sin cambio. La empresa sin cuenta se enlaza por nombre EXACTO.
- **Sesión de Google** (`datos.jsx`): la renovación silenciosa BORRABA el refresh_token → a la hora, «Sin conexión» para siempre. Ahora lo conserva, solo se usa sin refresh_token, y hay UNA renovación a la vez con tope de 15 s.
- **Sincronización** (`Principal.jsx`): el sondeo no se muere al minimizar a mitad de vuelta y en el escritorio sigue (cada 2 min) con la ventana oculta; una vuelta nunca se bloquea más de 1 min; una subida a la vez; desempate igual en los dos equipos (antes se pisaban en bucle); el foco solo pide a la nube cada 30 s; el aviso dice el PORQUÉ (servidor caído / sesión caducada / otro error) y la hora del último intento.
- **Cabecera de perfil** (`perfil_estado.js`): `comoPerfil` cambiaba el X-Perfil de toda la app mientras la cola de montaje trabajaba → la sincronización del perfil abierto salía como otro negocio (403 = «Sin conexión»). Ahora cada petición dice su perfil (`cabeceraDe`, 5.º parámetro de `accesoApi`).
- **Equipo** (`seguridad.js`): «hola» con tope de 15 s y sin reintentar en cada llamada tras un fallo (2 min).
- **Brutos/Terminados**: un vídeo nunca se sube dos veces a la vez (`subiendoTerminados` en brutos.cjs); si una subida falla la barra se quita y avisa; «Subir los nuevos» no se pulsa dos veces y sin permiso de Drive se para (no una ventana por vídeo); «Montar» no se pulsa dos veces mientras baja clips y si no arranca la carpeta no queda «montando»; la que monta la cola no sale «Con error»; el nombre de la carpeta se guarda al salir del campo; en un negocio cada cambio se aplica sobre lo que hay AHORA en la nube.
- **Motor de historias** (`historias.cjs`, `remoto.js`, `claude.cjs`, `cola.cjs`): etapa «ok» sin sus archivos ya no hace bucle (a la 3.ª se para); con la cuenta del perfil en el límite se espera a su hora (no cada minuto); la subida a Drive del Short/animatic que falla frena 10 min→6 h; avisos de pedido frenan 5 min tras un fallo; el estado se publica entero solo si cambia algo que importa; relevo con md5 al día, sin copias viejas y tras renumerar; nunca dos procesos en Roblox Studio; ideas gastan de la cuenta de RandomHistorias; el vigilante corta cualquier etapa quieta (render 30 min, resto 20); se matan los árboles de procesos (taskkill /T) y el montaje de la cola tiene tope de 2 h; el kit espera a las tareas ligeras; pedidos cancelados no vuelven; ideas cortadas por un reinicio se cierran; `estudio-crear` no duplica historias; publicar/recoger con guarda, freno y tope de 20 s, y con el timbre conectado reclamar/recoger cada 5 min.

## Montar sin IA y perfiles locales sin «Sin conexión» (30-11, 4.23.2)
- Él: «dame la opción de montarlo sin IA… montar con IA o montar en RandomEditor». En cada carpeta de Brutos, «Montar en el RandomEditor»: sus clips en orden (bajándolos de Drive si es un negocio) en un proyecto nuevo «<Perfil> - <título o carpeta>», guardado al momento; la carpeta apunta `editor` y el botón pasa a «Abrir en el RandomEditor» (si el proyecto existe, se abre el suyo). Editor: petición `{archivos, nombre}` → `abrirArchivos` en `RandomEditor.jsx`.
- Un perfil local enseña «Perfil local · sin nube» en vez de «Sin conexión».

## RandomVerso, perfil local (30-11, próxima versión)
- Él: «lo vas a tener que crear en local… solo voy a hacer los vídeos en el portátil… los vídeos se van a coger local y se van a exportar en local». Perfil `local-randomverso` en `perfiles_locales.json` del portátil (sin Google ni nube).
- Un perfil local sin apartados guardados sale como un negocio: Brutos, RandomEditor y Convertidor (más Checklists, Configuración…). `modulos.jsx › modulosOff`.
- Brutos (perfiles que no son negocio): botón «Elegir carpeta de brutos» arriba y en el aviso de carpeta vacía; guarda `bruto` del perfil.

## La cola de montaje que no montaba (30-11, 4.22.2)
- Causa: el `carpetas.json` de cada perfil (lo que lee el clon) solo se escribía si faltaba, y el de Carental apuntaba al perfil viejo. Ahora se pone al día siempre con lo que usa la app. Ver `brutos-negocios.md` › La cola de montaje.
- El aviso de la cola en Brutos dice quién monta, qué, qué falló y por qué, con «Volver a ponerlas en cola».

## Checklists, ideas por tipo y virales (30-11, 4.22.0)
- **Checklists** (`src/checklists.jsx`, `electron/checklists.cjs`, `electron/checklist.py`): una pestaña para todos los perfiles y el móvil; una sola copia en la nube (`MAIN-checklists`, el servidor la deja a cualquier perfil). Cada cambio se aplica sobre la nube (por punto gana el cambio más reciente; los borrados quedan marcados). Desde una sesión de Claude: `python "<RandomStudio>\checklists\checklist.py" anadir|hecho|quitar <apartado> "texto" --de maggi` y `ver`; el escritorio recoge el buzón (`checklists\entrada`) cada 20 s y deja `estado.json` para `ver`.
- **Ideas por tipo**: «😱 2 de miedo / ⚔️ 2 de anime / 🎲 2 aleatorias» (`estudio-ideas-generar` con `opciones.tipo`; el reparto fijo queda solo sin tipo).
- **Virales** (Ideas › 🔥 Virales): `estudio/virales.json` del proyecto de RandomHistorias, viajan en la copia `-ideas` de la nube. «Crear idea» = `estudio-ideas-generar(1, …, { viral })`. Los manda `RandomHistorias/tools/estudio/mandar_viral.py`.

## Dictado rápido y guiones que no se pierden (18-12, 4.159.0)
Él: «he intentado editar el guion 2 veces y… si clicas fuera se te va… pon que se pueda dictar… y lo escriba más rápido».
- **Clicar fuera ya no cierra** la ventana de una idea (`Editar` en `src/ideas_rdr.jsx`). Solo cierran «Guardar» o «Cancelar», y «Cancelar» con cambios pregunta antes. Además, lo escrito se guarda al momento como borrador en el equipo (`useBorradorDe`, clave `ideas_borrador:<id|nueva>`). Si la ventana se cierra sin guardar, al abrirla de nuevo sale «Recuperado…» con «Descartar». Al guardar, el borrador se borra.
- **Dictar** (`src/dictado.jsx`: `BotonDictar`, `TextoDictable`). Está en «Guion o puntos», «Notas» y en «Lo que dice» de cada frase del guion por personajes (`mdm/guion.jsx`). Solo en el PC; en el móvil ya dicta el teclado. El texto entra donde estaba el cursor.
- **Por qué es rápido**: `clon/dictado_rapido.py` es un servidor en `127.0.0.1:47815` que carga Whisper large-v3 una sola vez (en la gráfica con int8_float16, o el turbo en el procesador) y usa beam 1. La ventana graba a 16 kHz y, en cada pausa de unos 0,7 s, manda esa frase (PCM int16). El texto aparece mientras hablas y al «Parar» solo falta la última frase. No pasa por Claude.
  - El modelo se carga al abrir algo dictable (`dictado-preparar` en `electron/main.cjs`, unos 30 s la primera vez). Las dos ventanas del Studio comparten el mismo servidor, que se apaga tras 15 min sin uso o al cerrar el Studio. Va dentro del paquete `clon`.
  - Medido el 18-12 en el portátil, con la gráfica libre: unos 0,6 s por frase. Con un montaje de RandomHistorias a la vez: de 1 a 2 s por frase con beam 1 (con beam 5 eran de 3 a 7 s).
  - Si alguna frase sale con «Subtítulos realizados por…» o algo parecido (lo que Whisper se inventa en el silencio), se descarta.

## El Studio en el móvil (5-12, 4.47.0)
Él: «haz un análisis completo de usabilidad en el móvil… sin tocar nada del PC». Todo va en `@media (max-width: 760px)` o solo se nota en el móvil.
- **Barra de abajo** (`.nav-movil`, `Principal.jsx` + `styles.css`):
  - Lleva los 4 primeros apartados y Administración, con el rótulo «Admin». En un equipo sin ese poder, el quinto es Configuración. Ya no hay «Más»: el menú con todo lo demás se abre con ☰, arriba a la izquierda.
  - Es la misma barra que RandomFit: el mismo alto y el mismo hueco con el borde del iPhone (`max(6px, inset - 12px)`).
  - Cada icono va en una caja fija de 21 px. Antes medían 14, 16, 17 y 20 px y los nombres quedaban a distinta altura.
  - Si hay solicitudes pendientes, sale el globo con el número.
- **Cabecera:** en el móvil sube hasta arriba del todo con su fondo translúcido y su difuminado, y su contenido queda bajo la isla del iPhone.
  - Antes, `body::before` pintaba una franja opaca a la altura de la hora.
  - Va con la clase `html.rs-con-app`, que pone `Principal.jsx` mientras la app está abierta. Así la pantalla de cuentas no cambia.
  - Lleva también el remedio de RandomFit para las apps de la pantalla de inicio (`html { min-height: calc(100% + inset-top) }`).
- **Visor de vídeos de Brutos** (`.rs-visor`): va por encima de la barra, respeta la isla y el borde, y el vídeo deja sitio a «Elegir / Descartar / Cerrar», que son botones grandes.
- **Más arreglos:**
  - **Brutos:** la barra de lo elegido (`.rs-barra-sel`) va abajo, encima de la barra; antes se pegaba DEBAJO de la cabecera y no se veía. El «⋯» ya no sale en el móvil, porque todo su contenido es del PC y el menú salía vacío. Los campos de nombre ya no se salen de la pantalla.
  - **RandomEditor:** tocarlo en el móvil avisa de que se abre en el PC (antes no hacía nada), y la vista nunca se queda en «editor», que dejaba la página en blanco. (Desde la 4.48.0 abre el RandomEditor del móvil: ver randomeditor-movil.md.)
  - **Avisos flotantes:** salen encima de la barra.
  - **Menú lateral:** «Deshacer/Rehacer» y «Formatos» solo salen donde hay vídeos o tareas.
  - **Checklists:** los apartados van en una fila que se desliza.
  - **Ventanas encima de la barra:** el panel de una historia de RandomHistorias (además respeta la isla), la ficha de un vídeo y las ventanas de YouTube.
- **Brutos, tras su foto:** la rejilla tiene 3 columnas que llenan el ancho (`.rs-rejilla-brutos`); antes dejaba 2 columnas y un hueco. La cabecera de cada grabación (`.rs-dia-cab`) ya no parte el nombre ni las cifras: «Elegir todos» baja a su derecha si no cabe.
- **Prueba en vite:** `?diseno=1` con 393×852. Para simular un negocio con administración, desde la consola:
  1. `(await import("/src/perfil_estado.js")).fijarTiposPerfil([{id:"rderandom",tipo:"negocio",padre:"reachit"}])`
  2. El evento `rs-seguridad` con `{estado:"aprobado",rol:"dueno"}`.
  3. `rds_modulos_off` con los apartados apagados de la empresa.
- **Sin probar en el iPhone de verdad:** el borde de la isla y de abajo (vite no simula `safe-area`). Lo comprueba él.

## Accesos directos: el escritorio no se toca (14-12, 4.115.1)
Él borraba los accesos directos del escritorio y volvían.
- **Culpables:**
  - `tools/instalar.mjs` (`appsPC`) los creaba en cada `npm run dist`.
  - `electron/main.cjs` › `crearAccesosApps()` solo respetaba un borrado si el .exe era el mismo, y cada actualización cambia la ruta (otra carpeta en versiones/).
- **Ahora:**
  - En el escritorio NUNCA se crea un acceso. Solo se pone al día (icono, destino) el que ya esté.
  - En el menú Inicio se crea una vez por equipo. Si lo borra, no vuelve (`accesos_apps.json` guarda la clave aunque cambie el .exe).
- El instalador de electron-builder no crea nada: el target es `dir`, sin NSIS.

## Herramientas del repositorio (22-12, 4.178.0)
- `npm run revisar`: fallos de código (oxlint), la prueba de sincronización y búsqueda de claves (betterleaks). Pasarlo antes de publicar.
  `npm run publicar` se niega si encuentra una clave.
- **Servidor:** se despliega SOLO con `node tools/desplegar.mjs` desde `rderandom-backend` (publica el último commit; `--ensayo` para ver).
  Tiene git local: hay que hacer commit antes. Así nadie sube el trabajo a medias de otra sesión.
- **Sincronización:** `src/fusion.js` junta dos copias (sin React, con pruebas). Se sube con `base` (el `updated_at` que se tenía): si otro
  equipo guardó entre medias, el servidor contesta 409 con lo suyo, se junta y se reintenta. Todo documento nuevo en la nube, igual.
- **Copia diaria de la nube** en `<Copias de seguridad>\Nube\AAAA-MM-DD.json.gz` (30 días y la primera de cada mes). La base de datos es
  del plan gratis y no tiene copias propias. Quedan fuera claves, sesiones y accesos.

## Qué modelo de Claude usa cada cosa (22-12, 4.180.0)

Regla: **Opus 5.6** para lo que se ve o es creativo (montar, guiones, historias, ideas, programar); **Sonnet 5.6** (la mitad de gasto) para lo
pequeño y bien definido, y solo si se ha medido que acierta lo mismo. Si un equipo no admite el nuevo, usa solo el 5.5.

| Tarea | Modelo | Dónde |
|---|---|---|
| Contestar los reportes de MDM (Claudie y la tarea de reserva) | Sonnet 5.6 | `electron/claude.cjs` `MODELO_LIGERO` |
| Clasificar los clips nuevos de MDM | Sonnet 5.6 (a ciegas, igual que Opus: 94 % y 100 %) | `clon/clasificar.py` |
| Corregir lo que dicta en el editor | Sonnet 5.6 | `clon.py` |
| Asesorías de RandomFit | Sonnet 5.6 | tarea programada |
| Montar, corregir subtítulos, clipear, ranking, historias, ideas y los encargos de MDM | Opus 5.6 | `clon/agente.py`, `electron/claude.cjs` |

**Llamadas ligeras:** `claude -p` carga por su cuenta conectores, habilidades, todas las herramientas y la memoria (50.000-63.000 tokens antes de
empezar). Siempre con `--strict-mcp-config`, `--tools` con lo justo y, si el prompt ya lo lleva todo, `--setting-sources ""` y
`CLAUDE_CODE_DISABLE_AUTO_MEMORY=1`: quedan entre 3.000 y 9.000.

## Cada vídeo, en el calendario de su perfil (22-12, 4.181.0)

Manu: «debes de poner cada vídeo de cada perfil en su calendario correspondiente, no debes mezclarlos. La única manera de que se mezclen es en
mi perfil personal, que ahí vería todos, y en MDM Studio con la vista general».

| Calendario | Qué enseña |
|---|---|
| Canal (RDeRandom, RandomHistorias) | Solo lo suyo |
| Negocio de MDM (Carental, Telepizza…) | Solo lo suyo: lo de MDM Studio más lo montado en el Studio (`src/calendario_negocio.js`) |
| Perfil personal | Todo |
| MDM Studio › General | Grabaciones y vídeos de los negocios a los que tiene acceso esa persona |

- **Negocios:** la verdad está en MDM. Las tarjetas `mdm:<id>` se leen de `studio_calendario` y no se guardan en los datos del perfil; moverlas
  o cambiarlas escribe en MDM. Al ponerle día a un vídeo del Studio entra en MDM (`studio_video_poner`) y queda unido con `mdm_video`.
- **Nunca se mandan a MDM** los vídeos traídos de YouTube ni los de la carpeta `Editados` de otro perfil (`esParaMdm`).
- El apartado Calendario viene encendido en los negocios (antes, apagado de fábrica).
- **Por qué se mezclaban:** la segunda ventana cargaba el `datos.json` del perfil de la principal, lo juntaba y lo subía (arreglado en la
  4.177.0). Seguro nuevo: cada copia local lleva `perfil`, y si no es el de la ventana no se carga (`loadStore`).
- **Limpieza del 22-12:** Carental 130 → 5, Telepizza 128 → 0, RandomHistorias recuperó 2 que había tapado Carental. Copias en `rivals_data`
  con el final `-copia-calendario-20261222`.
- Ni los `.exportando` ni los `_sin_interfaz` entran ya como tarjetas.
- Probarlo: `?diseno=1&datos=1&perfil=reachit-carental`; pruebas en `_ronda_opus56/pruebas/t_cal.mjs` y `mdm_servidor_studio.mjs`.

## Reportes de todas las apps: los contesta Maggi (22-12, 4.182.0)

Manu: «si crees que Sonnet puede contestar solo, aplícalo; si no, para los reportes más exigentes que le consulte a Opus 5.6».

- **Apps:** MDM Studio (como siempre, `mdm_reportes`), RandomFood (`food_reportes`, menos las denuncias, que las mira una persona), RandomFit y
  RandomCash (`app_reportes`). Servidor: `rderandom-backend/lib/reportes.js`. Pantalla: `src/reportes_app.jsx`, la misma pieza en las tres.
- **Quién contesta:** RandomStudio en un PC encendido, cada 2 min, con la cuenta «claudie» (`src/mdm/studio_puente.js` › `vueltaApps` y `decidir`).
  Sonnet 5.6 primero. Pasa a **Opus 5.6** si él mismo lo ve exigente (`CONSULTA`), y sin preguntar en la segunda vuelta o si es muy largo.
- **Reglas:** `maggi-respuestas.md` (MDM) y `maggi-apps.md` (las demás), más el manual de cada app. Se leen de GitHub: subirlas basta.
- **Un cambio pedido desde Food, Fit o Cash no se programa solo** (en Food entra gente de fuera): queda «apuntado», le llega un aviso a Manu y en Food
  sale en Admin › Reportes con la nota de Maggi. En MDM los encargos siguen programándose como antes.
- Pruebas: `_ronda_opus56/pruebas/t_reportes.mjs` (servidor) y `t_contesta.py` (8 casos contestados de verdad).

## Revisión del 28-12 (4.193.1)
Él: «si quieres buscar fallos, sabes que puedes hacerlo sin preguntarme… es una cosa necesaria que deberíamos hacer cada X tiempo».
- **Lista de historias** (`historias.cjs › leer`): cada vuelta leía 330 veces los mismos `estudio.json` (560 ms y tirones de 150-340 ms, unas 7 veces por minuto). El texto de los archivos pequeños se recuerda por tamaño y fecha: unos 200 ms, con el mismo resultado.
- **Tráfico de Supabase**: Brutos (cada 20 s) y la cola (cada minuto) bajaban enteras las copias `-brutos`: ~3.800 veces al día, 48 KB la de Carental. Ahora preguntan la fecha (`?solo=fecha`) y solo bajan si cambió: `nubeLeerSiCambia` y `leerSiCambia`. **Para cambiar algo se lee siempre entera.**
- **El registro decía otra versión**: `app.getVersion()` es la del programa instalado, no la de `versiones/`. Para saber la que está en marcha: `require("../package.json").version`.
- **RandomEditor** (`Vista.jsx`): los efectos se recalculan también al cambiar el formato del proyecto.
- Mirado y bien: claves, dependencias de la app, permisos y errores de Supabase, registros de 5 días.
- **Cómo se repite**: `npm run revisar`; `vigia_tirones.json` y `registro/` REALES (desde una terminal de Claude se ven copias viejas, ver «burbuja» en randomhistorias.md); registros de Supabase por ruta; medir antes y después.

## El estado de los vídeos para Maggi (28-12, 4.194.0)
Él, a Maggi: «que tú detectes todos los vídeos: los hechos, los que me quedan por hacer, por revisar, por montar».
- `src/maggi_videos.js` junta los vídeos de MDM (`leerMdm`) y de los canales (`fechaPerfil` + `leerPerfil`; el perfil abierto, de memoria) y `electron/maggi_enlace.cjs` los manda por la tubería: `{"tipo":"videos","negocios":[…]}`.
- Los pide Electron al conectar con Maggi y cada 5 min; al cambiar algo desde aquí, a los 2 s. Sin Maggi abierta no se lee nada. Lo que cambie Dani en MDM Studio tarda hasta 5 min.
- Solo id, título, fase, día, hora y tipo. De 14 días atrás a 14 adelante y los sin día no publicados. Si un negocio falla, va con `error` y sin `videos`: Maggi se queda con lo último.
- (4.194.2) Se arranca en `main.jsx`, con lo demás de fondo: el Studio suele quedarse en la pantalla de elegir perfil y desde `Principal.jsx` no empezaba. Los canales se leen con `tokenTrabajo` (sin perfil abierto no hay `cloudToken`).
- (4.194.1) Cada lectura tiene un tope de 25 s: una petición colgada dejaría a Maggi sin ningún negocio. Cómo fue cada uno queda en el registro (ámbito «maggi»).
- (28-12, él: «los propuestos tienen que salir también, cuéntalos») **Los propuestos de RandomHistorias**: su día y su hora los calcula `planYt` y no se guardan en el calendario; a Maggi le llegaban como «montado» sin día. `leerPlan` saca el mismo plan que pinta su calendario (Terminadas, horario y categorías de ese perfil), también con otro perfil abierto o ninguno, y `conPropuestos` pone la ficha en `propuesto` con su día y su hora; sin ficha, un id fijo `rh-…` por el nombre. «Pedido» y «subiendo» también van como `propuesto`. Se vuelve a mandar si cambia el plan. Solo lee: no toca calendario, YouTube ni anti-olvidos.
- Prueba: `node tools/pruebas_maggi_videos.mjs [ruta de tareas.cjs de Maggi]`.
