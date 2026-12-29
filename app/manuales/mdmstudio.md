# MDM Studio

App de organización de MDM, para Manu y Dani y más adelante para empleados. Se apuntan ideas por nicho, se reparten
entre los negocios sin repetirse, se organizan las grabaciones en un calendario y cada vídeo se sigue de la idea a la
subida. Es una **rama de RandomStudio**: vive aparte (`mdm.html`), como RandomFood, pero está atada al perfil de
empresa MDM (id `reachit`) y a su montaje.

Origen: el mensaje de Manu del 10-12-2026 (checklist: `RandomStudio/CHECKLIST.md › MDM Studio`).

Estado: **fases 1 a 7 hechas (MDM Studio 0.7.0, 10-12)**. La 1 salió con el Studio 4.89.0; las 2-7 salen juntas en
la siguiente versión del Studio. Manu pidió probarlo todo al final («vamos a dejar las pruebas para cuando acabes todas
las fases»): falta su prueba. Queda la fase 8 (extras), sin empezar.

## 0. Lo que ya está hecho (para la siguiente sesión)

- **Fase 1 (0.1.0)**:
  - App: `src/mdm/` con `MdmEntrada` (entrada.jsx), `MdmApp`, `ui.jsx` (AMARILLO #FACC15 y el logo `logoSvg("mdm")` de
    `marca_apps.js`), `api.js`, `version.js` (HISTORIAL) y `falsa.js`.
  - Entrada: `main.jsx` detecta `#mdm` o `mdm.html`; tras volver de Google lo sabe por `sessionStorage rmdm_app`.
  - En el PC tiene ventana propia (`APPS_PC.mdm`, IPC `mdm-abrir`, `studioFS.abrirMdm`), sin acceso directo en el
    escritorio.
  - En el Studio, la pestaña «MDM Studio» sale solo en MDM y sus negocios (`empresaDe(perfil) === "reachit"`).
  - `publicar.mjs` genera `mdm.html`; `mdm.webmanifest` va en la raíz del repo.
- **Servidor**: `rderandom-backend/api/mdm.js`, ruta `/api/mdm` en `worker.mjs`.
  - Tablas `mdm_usuarios`, `mdm_credenciales` (con `debil`, solo para avisar), `mdm_sesiones`, `mdm_nichos` y
    `mdm_negocios`. La clave de `mdm_negocios` es `perfiles.id`; `dias_subida` va de 0 = domingo a 6, como `getDay`.
  - Manu = `DUENO_EMAIL` (rderandom22@gmail.com) con Google, usuario `dueno` y siempre admin.
  - Los demás entran con `mdms_…`. Bloqueo: 5 fallos → 15 min; cada bloqueo seguido dobla el tiempo, hasta 24 h.
- **Probarla sin cuenta** (solo vite): `http://localhost:<puerto>/?mdmfalsa=1#mdm`.
  - Usuarios de mentira: Manu con «Entrar con Google», y `dani` con la contraseña `prueba`, que solo existe en
    `falsa.js`.
  - Si otra sesión tiene vite abierto en el mismo proyecto, hay que arrancarlo con `--bypass-lock`.
- **Probado el 10-12**:
  - A 393×852 y a 1280×800 con el servidor de mentira.
  - En el servidor real con un usuario de prueba, ya borrado: entrar (da igual mayúsculas o minúsculas), solo ve sus
    negocios y sin «ven», las acciones de admin se rechazan, la contraseña actual mal se rechaza, la sesión cerrada
    deja de valer y 5 fallos lo bloquean aunque luego ponga la buena.
- **Para Manu**: entrar con Google en mdm.html, Equipo › Usuario: Dani, con la contraseña que él quiera y Carental
  abierto.
- **Fase 2 (0.2.0) Captación** (`captacion.jsx`, tabla `mdm_prospectos`):
  - Mapa Leaflet con teselas de OSM. «Buscar aquí» usa Overpass por tipo (11 grupos de etiquetas, zoom ≥ 11) y Nominatim
    por nombre.
  - **overpass-api.de banea la IP de casa** («permanently banned») y las réplicas públicas fallan o tardan 10-40 s, también
    desde Cloudflare. **Desde 0.7.1** la búsqueda por tipo va al servidor (`osm_buscar`): España entera está guardada en R2
    (`mdm/osm/v2/<tipo>/<bi>_<bj>.json`, bloques de 0,5°, índice `mdm/osm/v2/indice.json`) y responde al momento.
    Lo genera `rderandom-backend/tools/mapa_osm.py` desde el extracto de Geofabrik (`MDM\mapa_osm\spain-latest.osm.pbf`):
    `extraer` y `subir`. **Ponerlo al día cada 2-3 meses** (bajar el .pbf de nuevo y repetir). Fuera de España pregunta a
    Overpass en vivo; si el servidor no contesta, el móvil prueba como antes directo contra Overpass (`buscarTipoDirecto`).
  - Estados: sin_contactar → contactado → esperando → reunión → propuesta → cerrado / rechazado, con historial y próximo
    paso. «Pasar a cliente» (admin) crea el negocio en `perfiles` y `mdm_negocios`.
- **Fase 3 (0.3.0) Ideas y vídeos** (`contenido.jsx`, tablas `mdm_ideas`, `mdm_videos` y `mdm_negocios.saltadas`):
  - `candidatas()` en el servidor: menos usos primero (saltar cuenta como uso), luego las que están a 30 días o más del
    mismo vídeo en otro negocio, luego más distancia y luego las más viejas. Menos de 3 días: no sale. `video_guardar`
    rechaza (409) una fecha a menos de 3 días.
  - Importadas las 12 de Carental (`icarental01..12`, aprobadas) y sus 12 vídeos subidos (`vcarental01..12`), con la
    fecha de su carpeta en `Vídeos RDR/Editados/Carental`.
  - «Revisado» solo lo pone un admin.
- **Fase 4 (0.4.0) Calendario** (`calendario.jsx`, tabla `mdm_grabaciones`, `mdm_usuarios.ics_hash`):
  - Agenda y mes. La hoja de rodaje guarda los tics en `rmdm_hoja_<id>`; «Terminar grabación» marca la grabación hecha y
    pasa a «Grabado» los vídeos tachados.
  - El .ics: `GET /api/mdm/cal/<clave>.ics` (ruta en `worker.mjs`). Solo se guarda el sha256 de la clave; «Hacer uno
    nuevo» invalida el anterior. Avisos -PT16H y -PT1H; por concretar = TENTATIVE.
- **Fase 5 (0.5.0) Unión con RandomStudio** (`studio_puente.js`, `brutos.jsx`, `cola_reachit.js`):
  - Acciones `studio_videos` y `studio_fase`, con la confianza de Brutos: firma del equipo aprobado y la sesión de Google
    de la empresa (`perfilDeEmpresa`), sin usuario de MDM.
  - La carpeta lleva `mdm_video` (elegido en «Vídeo de MDM Studio») y `mdm_fase`. Sin elegir, se busca por el título
    exacto entre los pendientes; si hay más de uno, no se toca nada.
  - La cola de montaje avisa al acabar. Brutos avisa también de lo montado con «Montar con IA» (una vez por sesión y
    carpeta). El visto bueno y el botón «Revisado en MDM» lo pasan a «Revisado».
  - **Sin probar con un montaje real**: hace falta un PC con la sesión de MDM.
- **0.7.1 (10-12)**: las ideas de Claude **ya no las escribe el Studio ni se piden en MDM Studio** (él: «se hacen desde
  aquí, como las de RandomHistorias»). La tarea programada **«Ideas virales para MDM Studio»** (`ideas-mdm-studio`, lunes y
  jueves 9:30) investiga lo viral en concesionarios, compraventas y talleres y manda 10 ideas con
  `RandomStudio\MDM\ideas\mandar_ideas.py` → buzón `MDM\ideas\entrada` → el Studio de ese PC lo sube cada 2 min
  (`electron/mdm_ideas.cjs`, `studio_puente.js › vueltaIdeas`, acción `studio_ideas_subir` con firma + Google de MDM) y lo
  pasa a `enviadas` con un `.resultado.txt`. Se apunta como tanda «hecha». `tanda_pedir` responde 410 y el reloj del Worker
  ya no crea tandas. Lo de abajo (fase 6) queda como historia.
- **Fase 6 (0.6.0) Ideas de Claude** (tabla `mdm_tandas`) — sustituida por la 0.7.1:
  - El reloj del Worker (cron de las 6 UTC) llama a `crearTanda("reloj")` los lunes y jueves. En invierno son las 7:00 en
    España y en verano las 8:00. «Generar ahora» = `tanda_pedir` (solo admin).
  - Cada Studio de escritorio con Claude Code y la sesión de MDM mira cada 10 min (`iniciarIdeasMdm`, arrancado desde
    `iniciarCola`). Reclamo atómico con PATCH filtrado por estado y `actualizado`. Pasados 30 min sin entregar, otro PC la
    puede coger; 3 fallos = fallida.
  - Reparto de las 10 por nicho según los días de subida (mínimo 2 por nicho). El prompt lleva las ideas que ya hay (que
    no repita) y las descartadas (que evite ese estilo). Entran como `propuesta`, origen `claude`.
  - **Sin probar con Claude de verdad**: el Claude Code de mi terminal tenía la sesión caducada. El servidor sí está
    probado (miembro rechazado, segunda tanda → 409).
- **Fase 7 (0.7.0) Reportes y tareas** (`trabajo.jsx`, tablas `mdm_reportes` y `mdm_tareas`):
  - El dictado es el del navegador (`webkitSpeechRecognition`, es-ES). No sale en el Studio de escritorio.
  - Los audios se graban a 32 kbps (webm/opus; mp4 en el iPhone), hasta 40 min y 12 MB. Van a R2 en el cubo
    `randomfood-fotos` con la clave `mdm/audios/<id>` (ruta `POST/GET /api/mdm/audio?id=`).
  - Transcripción: Whisper `@cf/openai/whisper-large-v3-turbo` de Workers AI. A partir de 90 palabras se resume con
    `@cf/meta/llama-3.3-70b-instruct-fp8-fast`, con los puntos y las «Tareas:».
  - Probado en el servidor real con una voz sintética, en webm (8 s) y m4a (19 s): transcripción exacta y buen resumen.
    Borrar un reporte borra su audio de R2.

---

## 1. Lo que pidió, punto por punto

| Pidió | Cómo queda en el plan |
|---|---|
| App propia como Food/Feed/Editor, en su pestaña principal, web y móvil | `mdm.html` y `#mdm`, con su versión propia (`src/mdm/version.js`, desde 0.1.0) y un acceso «MDM Studio» en las pestañas del perfil MDM y sus negocios |
| Atada al perfil MDM y conectada con RandomStudio | Los negocios son los de la tabla `perfiles` (`padre = reachit`). Un negocio creado en MDM Studio aparece también en Brutos del Studio, y al revés |
| Perfiles por negocio, pero sin entrar y salir | Arriba hay un selector de vista: **General** (todo), **Mío** (lo que me toca) o un negocio concreto. Las vistas «Manu» y «Dani» son el «Mío» de cada uno |
| Manu, administrador con Google; Dani con usuario y contraseña | Usuarios propios de MDM Studio. Manu (dueño) entra con Google. A Dani lo da de alta Manu en el panel, y es Manu quien escribe la contraseña |
| Solo Manu crea perfiles y decide quién ve cada uno | Cada negocio lleva su lista de quién lo ve. Telepizza solo lo ve Manu |
| Carrete de ideas por nicho que no se repite hasta acabarse | Ver §3 |
| Las ideas de Carental, dentro | Se importan de la cola de Brutos de Carental: títulos, notas y resúmenes de lo montado. Cuentan como ya usadas por Carental |
| 10 ideas virales los lunes y jueves con Claude; Dani las aprueba, pero no puede generarlas | Ver §4 |
| Fases idea → grabado → montado → revisado → subido | Ver §5. «Montado» se marca solo y «revisado» se marca desde el RandomEditor |
| Calendario de grabaciones: quién va, a qué hora y dónde | Ver §6 |
| Reportes escritos o dictados por voz | Ver §7 |
| Checklist de tareas para el equipo y futuros empleados | Ver §7 |

## 2. Cómo está hecho por dentro

- **Web/app**: `src/mdm/` (como `src/food/`). La detecta `main.jsx` (`esMdm`, con `sessionStorage rmdm_app` para
  la vuelta de Google). `publicar.mjs` genera `mdm.html` con su título, color, manifiesto e iconos. En el PC tiene
  ventana propia (`APPS_PC.mdm`, `--app=mdm`).
- **Servidor**: ruta nueva `/api/mdm` en el Worker (`rderandom-backend/api/mdm.js`, copiando el esquema de `food.js`):
  - `quien(token)`: con Google es el dueño (`DUENO_EMAIL`); con usuario y contraseña es un token `mdms_…` guardado en
    SHA-256.
  - Las contraseñas usan `lib/credenciales.js`: PBKDF2 con 100.000 vueltas y bloqueo de 15 min tras 5 fallos.
- **Datos (Supabase)**: tablas `mdm_*` con RLS activado y sin políticas; solo las toca el Worker. Los archivos (audios
  de reportes, fotos de referencia) van a R2 con el prefijo `mdm/`, nunca a Supabase (tope de 5 GB).
- **Tablas**:
  - `mdm_usuarios` (id, nombre, usuario, email, rol `admin|miembro`, estado, avatar)
  - `mdm_credenciales` y `mdm_sesiones`
  - `mdm_negocio` (lo que `perfiles` no tiene): negocio_id → `perfiles.id`, nicho, contacto, teléfono, dirección,
    color, vídeos al mes, `ven[]` (quién lo ve) y notas
  - `mdm_nichos` (id, nombre: «Compraventa de coches»…)
  - `mdm_ideas` (id, nicho, título, gancho, guion, formato, duración, referencia (enlace), etiquetas,
    origen `carental|manual|claude|pdf`, estado `propuesta|aprobada|descartada|archivada`, creada_por, fecha,
    libreto = el guion por interlocutores (0.12, ver Historial 16-12), reutilizable = nota de 1 a 5 o null (0.30, ver §7 decies))
  - `mdm_videos` (id, negocio, idea, título, fase, fechas de cada fase, quién la marcó, grabación, carpeta de Brutos,
    enlace publicado, notas). Es el **uso** de una idea en un negocio
  - `mdm_grabaciones` (id, negocio, inicio, fin, quién[], lugar, contacto, estado, vídeos[], material[], notas)
  - `mdm_reportes`, `mdm_tareas` y `mdm_avisos`

## 3. El carrete de ideas por nicho

- Cada nicho tiene su carrete de ideas **aprobadas**.
- Al pedir «Siguiente idea» para un negocio, sale la idea **menos usada por ese negocio**:
  1. primero las que nunca ha hecho;
  2. entre ellas, la que lleva más tiempo en el carrete.

  Así la idea 1 no vuelve a un negocio hasta que ese negocio ha pasado por todas. Las ideas nuevas se meten antes en la
  cola, porque nunca se han hecho.
- **Distancia entre negocios del mismo nicho** (decidido el 10-12):
  - **Nunca** se da la misma idea a dos negocios el mismo día, y entre uno y otro pasan **3 días como mínimo**. Es
    una regla fija.
  - El objetivo son **30 días**: se prefieren las ideas que lo cumplen y, si no queda ninguna, se baja hacia los 3
    días.
- Se puede **saltar** una idea («para este no pega») sin gastarla, o **fijar** una a mano.
- Cada idea lleva el gancho (la primera frase), el guion corto, el formato (walkaround, antes/después, POV, «precio
  sorpresa», cliente real…), si necesita a alguien a cámara y el enlace al vídeo viral que la inspiró.
- **Reutilización** (0.30.0): cada idea puede llevar una nota de 1 a 5 (§7 decies). De momento la rotación NO la mira; más adelante
  se podría usar para que las de nota 1 no se repitan entre negocios.
- Contador visible: «Carental: 37 de 120 ideas hechas en esta vuelta».

## 4. El generador de ideas (lunes y jueves)

> **Desde 0.7.1 manda la sesión de Claude** (ver §0, «0.7.1»): tarea programada `ideas-mdm-studio` + `mandar_ideas.py`. Lo
> de abajo es el plan original.

- Hoy en el Studio no existe un arranque solo de lunes y jueves: los «virales» de RandomHistorias se mandan desde una
  sesión de Claude. Aquí se hace automático:
  1. El **cron del Worker** (el mismo que usan Cash y Food) crea el lunes y el jueves a las 7:00 un pedido
     `mdm_ideas` en `/api/pedidos`.
  2. Lo coge **el primer PC encendido con Claude** (`remoto.js › vueltaUna` y `reclamar_pedido`, que es atómico: no lo
     cogen dos).
  3. Ese PC busca lo que más funciona ahora en TikTok, Instagram y Facebook en ese nicho, con búsqueda web, y escribe
     10 ideas evitando las que ya hay en el carrete.
- Las 10 llegan como **propuestas** a la bandeja «Por revisar»: Dani o Manu las **aprueban** (entran al carrete), las
  **retocan** o las **descartan**.
- Solo el admin puede darle a «Generar ahora». Dani puede apuntar ideas a mano, pero **no tiene ningún botón que use
  Claude**; además, el servidor lo comprueba y lo rechaza aunque se intente.
- Usa la cuenta de Claude del perfil MDM (`perfiles.ia`), no la de RandomHistorias.

## 5. Las fases de cada vídeo

`Idea → Guion listo → Grabado → Montado → Revisado → Subido`. «Guion listo» lo he añadido yo; es opcional.

- Tablero por columnas (kanban) en el PC y, en el móvil, una lista por fases con filtros por negocio y por persona.
- **Grabado**: se marca al cerrar la grabación del calendario, con los vídeos que se grabaron, o a mano.
- **Montado, automático**: en Brutos del Studio, al crear o mandar a montar una carpeta, se elige «¿Qué vídeo de MDM
  es?» entre los pendientes de ese negocio. Cuando `concesionario.py` deja el `resultado`, el PC avisa a `/api/mdm`
  y el vídeo pasa a Montado con su miniatura y su enlace de Drive.
- **Revisado**: en el RandomEditor, el botón «Marcar como revisado» (solo Manu) en los proyectos de un negocio de MDM.
  Hoy no existe ningún «revisado» en el editor; se añade.
- **Subido**: a mano, con el enlace de la publicación. Más adelante se puede marcar solo, desde el Calendario de
  redes.
- Cada cambio de fase queda registrado (quién y cuándo) y puede mandar un aviso al otro.

## 5 bis. El plan de publicación por días (pedido el 10-12)

- Cada negocio tiene sus **días fijos de subida**, configurables:
  - Carental: 5 a la semana (lunes, miércoles, viernes, sábado y domingo).
  - Telepizza: martes y jueves por ahora; se ampliará cuando hable con la dueña.
- Con eso salen los **huecos de publicación** de las próximas semanas. Cada hueco recibe un vídeo; la idea se toma
  sola del carrete con las reglas de §3, o se elige a mano.
- Vista **«Publicaciones»**: una semana por fila y una columna por día, con cada hueco del color de su fase. Así se
  ve de un vistazo **qué falta por grabar, montar o revisar y para qué día**. Si un hueco va tarde (p. ej. es para
  mañana y aún no está montado), sale en rojo en Inicio.
- Sustituye a los «vídeos al mes»: el objetivo es por semana y lo marcan los días fijos.

## 6. El calendario de grabaciones

- Vista de mes, semana y «agenda» (lista de los próximos días), con un color por persona y un icono por negocio.
- Cada grabación lleva:
  - negocio, día y hora, y quién va (Manu, Dani o los dos);
  - estado: por concretar, confirmada, hecha o cancelada;
  - dirección (se abre en Maps) y la persona de contacto del negocio, con botón para llamar o abrir WhatsApp;
  - **qué vídeos se graban** (del carrete del negocio) y el **material** (gimbal, micros, luz…);
  - notas.
- **Hoja de rodaje** en el móvil: al llegar, la lista de vídeos a grabar con su gancho y su guion, para ir tachando.
- **Mejora**: un enlace de calendario (.ics) para ver las grabaciones en el calendario del iPhone o de Google sin abrir
  la app. Avisos la tarde antes y una hora antes (los mismos avisos push de RandomFood).
- «Mío» enseña lo de cada uno en todos los negocios; «General» enseña todo junto.

## 7. Reportes y tareas

- **Reportes**: una ventana para escribir o **dictar**, como en Claude. El dictado en directo usa el reconocimiento de
  voz del navegador, que también funciona en Safari del iPhone. Además se puede **mandar un audio**:
  - se guarda en R2;
  - se transcribe con Whisper en el Worker (Workers AI, ya activado para Food);
  - sale un **resumen de 2-3 líneas**: qué falla, dónde y qué tan urgente.

  Cada reporte tiene estado (nuevo, visto, arreglado). Los de fallos del programa me llegan a mí como lista para
  arreglar.
- **(0.17.0, 21-12) Para Maggi y fotos.** Manu: «¿dónde puede Dani mandar todos los reportes para que los añadas tú?
  También vamos a habilitarle que pueda subir fotos».
  - Interruptor **«Para Maggi»** en el reporte (columna `para_maggi`). Filtro «Solo «Para Maggi»» en la lista.
  - **Fotos**: hasta 10 por reporte, de la galería o la cámara; se pasan a JPEG de 2000 px como mucho antes de subir.
    Van a R2 (`randomfood-fotos`, clave `mdm/reportes/<id>/<k>`), ruta `POST/GET/DELETE /api/mdm/foto?id=&k=`
    (`fotoMdm` en api/mdm.js). Columna `fotos` = [{k, tipo, tam, fecha}]. Borrar el reporte borra sus fotos.
  - **Cómo los recojo yo** (cuando Manu diga «mira los reportes de Dani»): SQL en `mdm_reportes` con
    `para_maggi and coalesce(maggi,'') <> 'hecho'` (texto, transcripcion, resumen, fotos). Las fotos se bajan con
    `npx wrangler r2 object get "randomfood-fotos/mdm/reportes/<id>/<k>" --remote --file <scratchpad>` desde
    rderandom-backend/cloudflare. Al ponerme: `maggi='visto'`; al acabar: `maggi='hecho'`, `maggi_nota` (qué hice y en qué
    versión, en palabras de Dani) y `maggi_fecha=now()`. Dani lo ve en la ficha del reporte.
- **(0.18.0, 21-12) Avisos y preguntas.** Manu: «actívame las notificaciones en mi perfil para que cuando haya un
  reporte me llegue» y «mi compañero a veces se explica mal, entonces si tienes alguna duda se la debes de preguntar y
  que te responda, que le lleguen notificaciones también cuando un reporte se haya solucionado o cuando tengas alguna duda».
  - `mdm_usuarios.avisar_reportes` (Ajustes › Avisos en el móvil › «Reportes nuevos»; Manu lo tiene encendido). Al crear
    un reporte, aviso a quien lo tenga y pueda verlo, menos al autor. Al tocarlo: `mdm.html?reporte=<id>` abre la ficha.
  - Conversación: `mdm_reportes.mensajes` = [{de: "maggi" | id de usuario, texto, fecha}]. **Para preguntar** (SQL):
    `update mdm_reportes set mensajes = mensajes || jsonb_build_array(jsonb_build_object('de','maggi','texto','<duda>','fecha',now())), maggi='pregunta' where id='<id>'`.
    El autor contesta en la ficha (`reporte_responder`): `maggi` pasa a «respondido» y a Manu le llega «Dani ha respondido a Maggi».
  - Avisos al autor: el reloj del Worker (cada 15 min, `avisarMaggi`) compara `maggi_aviso` con estado + nº de mensajes de
    Maggi; avisa con «Maggi tiene una duda» (maggi='pregunta') o «Maggi ha solucionado tu reporte» (maggi='hecho', con
    `maggi_nota`). Tarda hasta 15 min. Estados de `maggi`: null (pendiente) · visto · pregunta · respondido · hecho.
  - Dani tiene que activar los avisos en SU móvil (Ajustes › Avisos en el móvil › Activar); el 21-12 tenía 0 móviles.
- **Tareas**: checklist del equipo, cada tarea con a quién se le encarga, el negocio, la fecha límite y un enlace al
  vídeo o a la grabación. Preparada para dar de alta empleados con rol «miembro» y solo los negocios que les toquen.

## 7 bis. Captación de clientes y mapa (pedido el 10-12, de las primeras fases)

- **Mapa interactivo** (Leaflet, como el de RandomFood): se buscan negocios por **nombre y por tipo** (talleres,
  concesionarios, compraventas…) en una zona, y salen como chinchetas.
- Cada negocio del mapa se puede **marcar** con el estado de la negociación, cada uno con su color:
  - sin contactar
  - contactado
  - esperando respuesta
  - reunión
  - propuesta enviada
  - cerrado
  - rechazado

  Lleva también notas, persona de contacto, teléfono, fecha del próximo paso y quién lo lleva.
- **Tablero de captación**: los mismos negocios por columnas de estado, con un aviso cuando llega la fecha del
  próximo paso.
- Al **cerrar**, el negocio pasa a cliente con un toque: se crea en `perfiles`, con su nicho, sus días de subida y su
  carrete.
- **De dónde salen los negocios**:
  - Fase 1: OpenStreetMap (Overpass y Nominatim). Es gratis y sin clave, pero en España no salen todas las
    compraventas, así que también se pueden **añadir a mano** con un toque largo en el mapa.
  - Si se queda corto: Google Places, que encuentra casi todos pero necesita una clave de pago con un cupo gratis al
    mes. 👤 La clave la sacaría Manu.
- Tabla `mdm_prospectos` (id, nombre, tipo, lat/lon, dirección, teléfono, web, fuente `osm|google|manual`, estado,
  quién lo lleva, próximo paso, notas e historial).

## 7 bis-b. Maggi automático (0.20.0, 21-12)

Manu: «que realmente tú le respondas y corrijas lo que él te diga y que responda lo que tengas dudas sin que yo tenga que
darte la orden… para responderle usas Sonnet, pero para hacer lo que te pida usamos Opus… para que no hagamos estropicios».
- Dos tareas programadas de la app de Claude en el PC de Manu (C:\Users\manug\.claude\scheduled-tasks\…\SKILL.md):
  - **maggi-mdm-responder** (Sonnet 5.6, cada 10 min de 8 a 24 h): lee los reportes nuevos (desde el 21-12 21:00) y los
    que tienen `maggi='respondido'`; contesta en la conversación y pone `maggi` = pregunta · encargo (con el encargo
    completo en `maggi_nota`) · hecho (dudas de uso) · manu (lo decide Manu) · no_es (no es para Maggi).
  - **maggi-mdm-hacer** (Opus 5.6, a las :05 y :35 de 9 a 24 h): coge UN `encargo`, lo pasa a `trabajando`, lo programa
    en un worktree limpio, publica con el flujo seguro, `npm run dist`, y lo cierra con `hecho` + nota. Si es arriesgado o
    choca con las reglas, `manu`. Si se queda colgado más de 3 h, vuelve a `encargo`.
- Pasa a «manu»: lo que va contra una decisión de Manu (Dani sin botones de IA), dinero, permisos, otras apps, borrar
  datos o rehacer media app. A Manu le llega «Maggi necesita que decidas tú» y contesta en el propio reporte (lo que diga
  Manu manda).
- Cualquier mensaje nuevo en el reporte lo vuelve a poner en `respondido` (salvo `trabajando`). Avisos al autor (reloj del
  Worker, 15 min): pregunta, encargo («Maggi se pone con tu reporte») y hecho. A Manu ya no le llega cada respuesta.
- Sin la app de Claude abierta en el PC, las tareas no corren (se ponen al día al abrirla).
- **(0.21.0) Responde Claudie.** Manu: «que responda Claudie… tenéis que compartir la misma neurona… así tú, Maggi, tienes
  más uso… tira de la misma API que ya está la clave puesta». El RandomStudio de un equipo con la cuenta «claudie»
  (Ordenador) mira cada 2 min (`studio_puente.js › vueltaMaggi`): `studio_maggi_reclamar` aparta un reporte
  (`maggi='leyendo'`), le pasa a Claude Sonnet (`claude-maggi-mdm` en electron/claude.cjs: SOLO «claudie», sin
  herramientas) este manual y **`manuales/maggi-respuestas.md`** (las reglas de responder; se leen de GitHub main, así
  que basta con subirlas) y `studio_maggi_guardar` guarda su decisión (mensaje con `por: "claudie"`). Si en 15 min no
  guarda, otro equipo lo vuelve a coger. Si Dani escribe mientras tanto, pasa a `respondido` y la respuesta vieja no se
  guarda.
- **(0.23.1) Criterio de producto.** Maggi y Claudie deciden ellas: si un pedido mejora la app, encargo; si no encaja tal
  cual (o choca con una regla fija), le proponen con tacto una alternativa que lo complemente (`pregunta`). Ya no se usa
  «manu» al contestar ni se nombra a nadie como quien decide; si una tarea lo pone por un fallo técnico, en la app sale
  «Maggi lo está estudiando» y solo lleva nota. Reglas en `manuales/maggi-respuestas.md`.
- `maggi-mdm-responder` queda de **reserva**: solo lo que lleve más de 30 min sin respuesta.
- **(0.26.0, 22-12) Lo de arriba, corregido.** Claudie NO contestó nunca hasta el 22-12 a las 0:52: `handler` no dejaba pasar
  `studio_maggi_*` a `studio()` (faltaban en su lista) y todo lo respondía la reserva. Y `MAGGI_DESDE` dejaba fuera para
  siempre dos reportes de Dani. Ahora:
  - Se espera a que el reporte lleve 90 s sin tocarse (las fotos y el audio suben después del texto).
  - Si a un equipo le falla dos veces el mismo reporte, se lo salta (`saltar`) y lo coge la reserva.
  - Mensajes, respuestas y fotos se añaden dentro de la base de datos (funciones `mdm_reporte_contestar`,
    `mdm_reporte_maggi` y `mdm_reporte_foto`, solo para el servidor): escribir a la vez ya no pierde nada.
  - Los avisos al móvil de Maggi no salen de 23:00 a 9:00: esperan a las 9.
  - Un audio que se quede «procesando» más de 15 min pasa a fallido (con «Volver a pasarlo a texto»).
- **(22-12) Las dos tareas, baratas.** Antes abrían 62 sesiones al día aunque no hubiera nada. Ahora:
  - `maggi-mdm-responder` (Sonnet, cada hora de 8 a 23): UNA consulta que cuenta lo que hay; si no hay nada, termina. Si hay
    un encargo, despierta a la otra con `run_scheduled_task` (hace falta que Manu dé ese permiso una vez a la tarea).
  - `maggi-mdm-hacer` (Opus, cada 2 h de 9:35 a 23:35, y cuando la despierten).
  - **Pausa**: con `RandomStudio\PAUSA_PUBLICAR.txt` (de menos de 36 h) no se programa ni se publica nada; el encargo espera en
    la cola. Lo pone quien vaya a publicar varias cosas a la vez y lo borra al acabar.
  - Si la persona escribe mientras se hace su encargo, al cerrarlo queda `respondido` y se lee (antes se perdía).

## 7 septies. Los dos a la vez y sin cobertura (0.26.0, 22-12)

- **Lo que cambia uno le sale al otro solo.** Cada acción que guarda toca el timbre (`QUE_CAMBIA` y `sonar` en `api/mdm.js`,
  Supabase Realtime sin datos). `yo` da el canal (`timbre`); la app escucha (`vivo.js › useTimbre`) y pide otra vez solo esa
  lista. Una acción nueva que guarde algo: añadirla a `QUE_CAMBIA`.
- **Nadie pisa al otro.** Las fichas usan `useFicha` (ui.jsx): manda solo los campos tocados y, en `antes`, lo que había al
  abrir. Si otro ha cambiado ese mismo campo, el servidor responde 409 con `choque` y sale `AvisoChoque` («Guardar lo mío» /
  «Quedarme con lo suyo»). Lo que cambie otro en lo que no se ha tocado se ve en la ficha abierta. Una ficha nueva de algo que
  ya existe: SIEMPRE con `useFicha`, nunca mandando todos los campos.
- **Sin repetir.** Lo nuevo lleva su número (`nuevo`, lo pone `api.js`): si la respuesta se pierde y se manda otra vez, el
  servidor devuelve lo que ya guardó. Una acción nueva que cree algo: usar `idNuevo()` y mirar antes si ya está.
- **Sin cobertura.** `bd.js` (IndexedDB) guarda lo último cargado: la app abre al momento y se ve sin red (hoja de rodaje
  incluida), con el aviso «Sin conexión». Los reportes con audio y fotos van a una cola (`vivo.js › mandarReporte`), se suben por
  partes y siguen solos al volver la red o al abrir la app; lo pendiente sale arriba en Reportes. Al cerrar sesión se borra lo
  guardado, no lo pendiente de mandar.
- Un «No» a «¿Has publicado?» ya contestado por el otro no vuelve a correr el calendario.
- Probarlo: `?mdmfalsa=1` y `localStorage.rmdm_falsa_sinred = "1"` (o `window.__mdmSinRed = true`); el timbre, con
  `dispatchEvent(new CustomEvent("mdm-timbre", { detail: "contenido" }))`.

## 7 ter. Las ideas de cada negocio (0.19.0, pedido por Dani en sus reportes del 21-12)

- La ficha de un negocio (Negocios › tocar uno) abre en **Ideas** (`src/mdm/ideas_negocio.jsx`); los datos van en la
  otra pestaña, «Datos del negocio». Arriba: la **tarifa** (`mdm_negocios.tarifa`, texto que pone Manu) y las ideas
  contratadas a la semana = sus días de subida.
- Filtros: **Por semanas** (‹ › y «Esta semana» / «Semana que viene», con «Ideas de la semana: N de M»), **En espera**,
  **Anteriores** y **Hechas** (subidas o publicadas).
- Asignar = crear su vídeo (`mdm_videos`): para una semana, en el primer día de subida libre de esa semana (si la regla
  de los 3 días lo impide, el siguiente); si no queda ninguno, solo con `semana` (el lunes, sin día). **En espera** = sin
  día ni semana. Se asigna desde la ficha del negocio («Añadir idea…», con las no usadas por ese negocio primero) o desde
  la ficha de la idea («Asignar a un negocio»).
- Dónde más se usó: en naranja, «Se usó en Compraventa Sevilla hace 14 días» (o «se va a usar… dentro de N días»).
- En Ideas › Carrete: chips por negocio y «Todas / Sin usar / Usadas» («Sin usar en Carental / De Carental» con un negocio).
- Reportes: chips **Pendientes / Hechos / Todos**; hecho = `maggi='hecho'`. Manu: «los reportes que estén ya revisados y
  corregidos, que los marques como hechos». Siempre que cierre uno, `para_maggi=true, maggi='hecho'` y su nota.

## 7 quater. Día de grabación, «¿Grabasteis?» y subidas (0.22.0, pedido por Dani en su reporte del 21-12)

Dani: «semana del 21 al 28 marco como día de grabación el 22, ese día me llega notificación grabasteis, digo que sí y
entonces todas pasan a grabadas; luego siempre a final de la semana yo podré poner estas como subidas o no subidas… dentro
del negocio apartado de ideas grabadas, subidas, sin subir, por si se nos queda alguna atrás y Manu pueda verlo».
- Tabla `mdm_semanas` (id = `<negocio>:<lunes>`, negocio, semana, dia_grabacion, aviso_grabar, respuesta si|no,
  respuesta_fecha, respuesta_por; RLS sin políticas). `contenido` la devuelve (`semanas`, desde hace 12 semanas).
- Ficha del negocio › Ideas › Por semanas: tarjeta «Día de grabación» (7 días de esa semana; tocar otra vez lo quita).
  Acción `semana_guardar`. Cambiar el día vuelve a dejar pendiente el aviso.
- Aviso: `avisarGrabaciones()` (api/mdm.js) va dentro de `avisarPublicaciones()` (reloj de 15 min, sin tocar worker.mjs):
  el día de grabación desde las 19:00 (o hasta 2 días después), una vez, a quien ve el negocio; botones Sí/No;
  url `mdm.html?grabado=<negocio>:<lunes>` (con `&r=si|no` responde solo). En Inicio sale la tarjeta «¿Grabasteis?» si
  nadie ha contestado, y en la propia semana también.
- `semana_grabada { id | negocio+semana, si }`: sí = los vídeos de esa semana (por `fecha_subida` o `semana`) en idea/guion
  pasan a «Grabado» (historial con nota «¿Grabasteis? sí»). No = solo se apunta. Nunca se marcan grabadas antes a mano
  desde aquí (la fase a mano de la ficha del vídeo sigue como estaba).
- `video_subida { id, subida: si|no|null }` = columna `mdm_videos.subida` (+ `subida_fecha`, `subida_por`). **No cambia la
  fase**: «Subido» como fase sigue pidiendo la revisión de Manu (0.8.3).
- Apartados: Por semanas · En espera · **Grabadas** (grabado/montado/revisado sin marca) · **Subidas** (subido/publicado o
  marca «si») · **Sin subir** (marca «no», con «Ya subida») · Anteriores. «Hechas» pasa a llamarse «Subidas».
- En Ideas (general) siguen los filtros por negocio de la 0.19.0.

## 7 quinquies. Ideas pulidas y sin pulir, Usadas e ideas de lista (0.23.0, pedido por Dani en su reporte del 21-12)

Dani: «las ideas del carrete quiero que sean las ideas que no están pulidas… vas a poner pulidas, sin pulir dentro de todas. Y
usadas y sin usar… Una idea no pulida no puede estar ni sin usar ni usar. Esa idea no se puede asignar hasta que no esté
pulida», «en vez de ideas archivo, pones ideas usadas… este apartado también estará en negocio» y «tiene que haber dos cosas,
con guion o de listas: coches que más se rompen, eso es una lista».
- Supabase (migración `mdm_ideas_pulida_tipo_lista`): `mdm_ideas.pulida` (bool; null/false = sin pulir), `tipo` (guion|lista;
  null = guion) y `lista` (jsonb, los elementos en orden). Al salir, las 12 ideas ya usadas en algún vídeo (las de Carental)
  se marcaron pulidas; las demás quedaron sin pulir. Las nuevas (a mano, de Claude o del PDF) entran sin pulir.
- Servidor: `candidatas()` solo coge pulidas (afecta a «Siguiente idea», «Cambiar» idea y «Rellenar huecos»);
  `video_guardar` rechaza (409) asignar una idea sin pulir (un vídeo que ya la tenía se puede seguir guardando);
  `idea_guardar` acepta `pulida`, `tipo`, `lista` y no deja volver a sin pulir una idea ya usada.
- App: Ideas › Carrete con los chips Todas · Sin pulir · Pulidas · Sin usar · Usadas (estos dos, solo pulidas). La pestaña
  «Archivo» es «Usadas» (ideas usadas en algún negocio) con el filtro «Descartadas» (descartadas o archivadas sin usar).
  Ficha de la idea: «Pulido» (Sin pulir / Pulida) y «Tipo de idea» (Guion / Lista); con Lista, `EditorLista` (añadir,
  quitar, subir y bajar) en vez del guion por personajes. «Asignar a un negocio» y «Añadir idea…» del negocio solo con
  pulidas. Ficha del negocio › Ideas: apartado «Usadas» (todos sus vídeos con idea). El contador «x de y usadas» cuenta pulidas.
- (Hecho en la 0.25.0, ver §7 sexies: «Añadir PDF» en la ficha del negocio, con el mismo lector de PDF que Dani ya usaba en Ideas.)

## 7 sexies. «Añadir PDF» en la ficha del negocio (0.25.0, pedido por Dani en su reporte del 21-12)

Dani: «cuando le dé añadir idea me vas a poder también poner el añadir PDF, que leas todas las ideas del PDF las añada y además se las
añada ya en el historial de todas en el apartado de ideas» y «si te paso el pdf entre ya pulidas… si te las meto desde el negocio en la
semana tal pues ya se asignan a esta».
- Ficha del negocio › Ideas › Por semanas o En espera: botón «Añadir PDF» junto a «Añadir idea». Abre el mismo `IdeasDePdf` de la 0.10
  (contenido.jsx, ahora exportado) con `neg` y `semana` (el lunes que se está mirando, o null = en espera). El nicho es el del negocio
  (sin selector si lo tiene). No es un botón de IA nuevo: Dani ya tenía «PDF» en Ideas con el mismo lector.
- Al guardar: `ideas_pdf_guardar` con `pulida: true` (servidor: las filas llevan `pulida: true, tipo: "guion"`); después
  `asignarVarias` (ideas_negocio.jsx) las asigna una a una con `asignarIdea`, llevando la cuenta de los días ya cogidos: cada una en el
  siguiente día de subida libre de esa semana y, si no quedan, en la semana sin día. Las de título repetido no se crean ni se asignan
  (el aviso lo dice: «asígnalas con Añadir idea»).
- Lo leído a medias (`rmdm_pdf_pendiente`) guarda `negocio` y `semana`: se reabre solo en la ficha de ese negocio, y si se reabre desde
  Ideas sigue yendo a ese negocio.

## 7 octies. En el móvil y nichos nuevos (0.27.0, 22-12)

- **Móvil** (< 900 px). Manu: «que diseñes también todo para móvil, para que sea mucho más fácil de usar… a veces lo que está
  diseñado por ordenador no queda tan bien, aunque sea responsive». La regla: en la calle se MIRA y se toca un botón; el
  formulario es lo segundo. En el PC no cambia nada (salvo la pestaña «Qué grabar»).
  - `ui.jsx`: `esMovil()`, `useMovil()`, `Acciones` (botones grandes con el icono encima), `Plegable`, `contactoDe`, `mapaDe`.
    `Boton`, `Chip`, `Pestanas` y `FiltroChip` ya miden 44 px en el móvil: no ponerles altura a mano.
  - `rodaje.jsx`: `HoyGrabas` (Inicio), `VerGrabacion` (tocar una grabación la enseña; «Cambiar» abre el formulario) y `Rodaje` (la
    hoja a pantalla completa, un vídeo cada vez, con la pantalla encendida). Usan los tics de siempre (`rmdm_hoja_<id>`).
  - `ideas_movil.jsx`: `VerIdea`, `RevisarIdeas` (las propuestas una a una, con deshacer) y `FiltrosIdeas`.
  - Inicio › «Apuntar» abre lo nuevo en su apartado (`nuevoEn` → `crear` / `setCrear` en cada sección).
  - Captación: el mapa ocupa la pantalla (`BuscadorMapa`, `BotonesMapa`, `ALTO_MAPA_MOVIL`; valen para el de Google y el otro) y la
    ficha de un negocio lleva arriba el estado, ir, llamar, qué ha pasado y el próximo paso; el resto, plegado.
  - Vídeo: la fase de ahora y un botón para la siguiente. Vídeos › «Organizar» = rellenar o quitar.
  - Cualquier cosa nueva: `node _ronda_opus56/pruebas/mdm_capturas.mjs <carpeta> 393 852` (también 360 740 y 1280 800) y mirarla.
- **Nichos con ficha** (`mdm_nichos.ficha`, `nichos.jsx`): resumen, tipos de vídeo, qué no puede faltar en cada visita y cuidado. La
  cambia un admin en Negocios › Nichos (`nicho_editar { id, ficha }`); la ven todos en la ficha del negocio («Qué grabar») y en la hoja
  de rodaje. Los tipos salen los primeros en «Formato» de las ideas de ese nicho.
- **Nichos nuevos**: `reformas` y `pisosvacacionales` (clientes nuevos, aún sin dar de alta). En Captación, «Reformas y obras» y «Pisos
  vacacionales y alojamientos»; en el mapa que no es de Google se preguntan en vivo (`OSM_EN_VIVO`).
- La tarea `ideas-mdm-studio` manda 12: 4 de coches, 4 de reformas y 4 de pisos (menos del que tenga más de 25 sin revisar).

## 7 nonies. «Qué investigar» y «Pedir tanda extra» (0.29.0, pedido por Dani en su reporte del 21-12)

Dani: «pon un botón de investigación de ideas y que investigue según cuál» y «pon la investigación rápida por si me cargué todas las ideas».
- Ficha del negocio › Ideas, arriba (`investigar.jsx › QueInvestigar`). Ninguno de los dos usa IA: solo apuntan. Los puede tocar cualquiera
  que vea el negocio (acción `negocio_investigar { id, que_investigar?, antes?, tanda_extra? }`; `negocio_guardar` sigue siendo de admin).
- Supabase (migración `mdm_negocios_que_investigar_tanda_extra`): `mdm_negocios.que_investigar` (1.000 letras), `tanda_extra` (cuándo se
  pidió; null = no pedida) y `tanda_extra_por`.
- «Pedida» se quita al llegar ideas de Claude del nicho del negocio (`ideasDesdeClaude`), o a mano con «Quitar».
- **PENDIENTE**: la tarea `ideas-mdm-studio` (su SKILL.md, fuera de lo que puede tocar Maggi automático) tiene que leer esas columnas en
  su paso 1 y dar prioridad a los negocios con `tanda_extra`. Hasta entonces el texto se guarda pero la tanda no lo mira.

## 7 decies. Reutilización de las ideas (0.30.0, pedido por Dani en su reporte del 21-12)

Dani: «quiero del uno al cinco que se le evalúe según cómo de reutilizable es… se puede fumar en el coche, esa idea no puedo hacerla más de
una vez… pero una idea que sea por dos mil euros tiene este coche, esa se puede utilizar tantas veces como quieras».
- Supabase (migración `mdm_ideas_reutilizable`): `mdm_ideas.reutilizable` (smallint, 1 a 5; null = sin valorar). Las que ya había, sin valorar.
- Servidor: `idea_guardar` (y `studio_idea_guardar`) acepta `reutilizable` (entero de 1 a 5 o null; otra cosa, 400). Las ideas de Claude y las
  del PDF lo llevan si viene y vale; si no, null. La pueden poner los miembros.
- App: ficha de la idea › «Reutilización» (1 a 5 y «Sin valorar»); «Reutilización 3/5» en las tarjetas y al leer la idea en el móvil; en el
  Carrete, filtros «Solo reutilizables 4-5» y «Sin valorar».
- Solo informa: `candidatas()` no la mira (§3).
- **PENDIENTE**: `mandar_ideas.py` (electron/ y MDM/ideas, fuera de lo que toca Maggi automático) solo deja pasar los campos que conoce: hasta
  que se le añada `reutilizable`, las ideas de Claude llegan sin valorar.

## 7 undecies. Tips (0.31.0, pedido por Dani en su reporte del 21-12)

Dani: «añade uno que sea tips, que será los tips que estoy viendo para que los vídeos funcionen mejor, porque así no hay investigación»; «los
tips yo a mano… pon un botón… que los apruebe»; «descripción es lo que tiene que llevar»; «pestaña nueva».
- Sección «Tips» (`src/mdm/tips.jsx`): en el PC, en la barra lateral debajo de Reportes; en el móvil, en Más (con el número de los que están
  por revisar) y en Inicio › Apuntar › «Tip». Chips Aprobados / Por revisar. Un tip es solo su descripción (hasta 2.000 letras), escrita o
  dictada (`useDictado` de `trabajo.jsx`). Sin IA. No van por negocio: el selector de arriba no los filtra.
- Supabase (migración `mdm_tips`): tabla `mdm_tips` (id, descripcion, estado `propuesta|aprobado`, creada_por, fecha, aprobada_por,
  aprobada_fecha, actualizado), con RLS sin políticas.
- Servidor: `tips`, `tip_guardar { id?, descripcion, estado }` (lo nuevo entra siempre como `propuesta`) y `tip_borrar { id }`; timbre `tips`.
- Permisos: los ve, los apunta y los aprueba todo el equipo (también los suyos). Cambiar el texto, devolverlo a «Por revisar» o borrarlo:
  quien lo apuntó o un admin.
- De «si quieres pon un botón de dar tips que los apruebe» se ha entendido: el tip pasa por revisión y se aprueba con un botón.

## 7 duodecies. «Añadir vídeo grabado» (0.32.0, pedido por Dani en su reporte del 23-12)

Dani: «ayer grabé y a veces improvisamos y hacemos vídeo nuevo… añadir vídeo… la idea principal, el guion… indicaciones al editor».
- Ficha del negocio › Ideas › Por semanas: botón «Añadir vídeo grabado» (`src/mdm/video_grabado.jsx`), para cualquiera que vea el negocio.
  Título (obligatorio), idea principal, características, guion e indicaciones; cada campo se puede dictar (un solo `useDictado`) y hay
  borrador (`rmdm_borrador_grabado_<negocio>`). Sin IA.
- Servidor: `video_grabado { negocio, semana, titulo, principal?, caracteristicas?, guion?, indicaciones?, nuevo }` crea de una vez la idea
  (nicho del negocio, manual, aprobada, pulida, sin `libreto`: el guion queda como se escribe) y el vídeo en «Grabado», con el mismo número.
  El día lo elige el servidor: el primero de subida libre de esa semana desde hoy; si no queda, en la semana sin día.
- Supabase (migración `mdm_videos_improvisado`): `mdm_videos.improvisado`, `principal` y `caracteristicas`. Las indicaciones al editor son las
  **notas** del vídeo (Brutos, en RandomStudio, solo recibe título y fase: no hay otro sitio que se las enseñe a quien monta).
- Ficha del vídeo: en los improvisados salen arriba «Indicaciones para el editor» (destacadas), idea principal y características, editables.

## 7 terdecies. Categorías de las ideas e «Investigar más ideas» (0.33.0, pedido por Dani en su reporte del 23-12)

Dani: «necesito que filtres la idea que tengan categorías porque quiero buscar ideas de humor… botones todas y botón de humor entretenimiento…
y luego por si salen poca investiga ideas de y ya pongo yo el tipo que yo quiera».
- Supabase (migración `mdm_ideas_categoria`): `mdm_ideas.categoria` = humor | entretenimiento | consejos | venta | confianza | detras; null = sin
  categoría. No es el «Formato» (cómo se graba) ni el «Tipo de idea» (guion o lista). La lista está en `src/mdm/categorias.jsx` y en `api/mdm.js ›
  CATEGORIAS`: si se añade una, en los dos sitios. Las que ya había se clasificaron el 23-12 leyéndolas; las dudosas, sin categoría.
- Servidor: `idea_guardar` acepta `categoria` (id o nombre; otra cosa, 400). Las de Claude y las del PDF la llevan si viene y vale; si no, null.
- App: Ideas (las tres pestañas): Todas + categorías con su número + Sin categoría, combinado con los demás filtros (PC, en su fila; móvil, en
  `FiltrosIdeas`). También en «Añadir idea…» del negocio (`ElegirIdea`). Se ve en la tarjeta y se cambia en la ficha (miembros también).
- «Investigar más ideas» (`InvestigarMas`): en Ideas, en la ficha del negocio (tarjeta «Qué investigar») y en «Añadir idea…». Una categoría o un tipo
  escrito. Sin IA: añade la línea `Pedido: Humor` a `que_investigar` (lo escrito a mano se queda) y marca `tanda_extra`, con `negocio_investigar`.
  Se ve «Pedido: Humor. Queda apuntado…» con «Quitar». Al llegar ideas de esa categoría para ese nicho, `quitarPedidosServidos` quita la línea;
  los tipos escritos a mano se quedan hasta que alguien los quite.
- **PENDIENTE** (fuera de lo que toca Maggi automático): (1) que la tarea `ideas-mdm-studio` lea `que_investigar` y `tanda_extra` y ponga `categoria` en cada
  idea; (2) que `mandar_ideas.py` (electron/ y MDM/ideas) deje pasar `categoria` y `reutilizable`. Hasta entonces lo pedido se guarda, pero ninguna
  tanda lo lee, y las ideas de Claude llegan sin categoría.

## 7 quaterdecies. Las carpetas de montaje del Studio en el plan (0.34.0, idea de Dani, pedido por Manu el 24-12)

- **Entran solas.** Al crear una carpeta de montaje de un negocio en RandomStudio (PC o móvil), sale en MDM Studio como un vídeo, en el
  siguiente día de subida libre de ese negocio (desde mañana). Se ve en la ficha del negocio (Ideas › «En montaje»), en el calendario y en Vídeos.
- **Dónde está hecho:** en el servidor. `/api/datos`, tras guardar `<MAIN>-reachit-…-brutos`, llama a `sincronizarCarpetas` (api/mdm.js). No
  depende de la versión del Studio. `mdm_videos.carpeta_info` = { nombre, paso, clips, creada, auto, mdm_video, falta }.
- **Fase:** sube con el montaje (sin montar o en cola = Grabado, por revisar = Montado, visto bueno = Revisado, en Drive = Subido); nunca baja.
  Si se renombra la carpeta, cambia el título, salvo que alguien lo haya cambiado en MDM Studio.
- **Si ya estaba en el plan:** con el mismo título (o elegida en Brutos) se unen y conserva su día. Con otro título, en la ficha del vídeo está «Ya
  estaba en el plan con otro título» (`carpeta_unir`): queda el del plan, con su idea.
- **Cambiar el día:** icono de calendario en cada vídeo del calendario, o «Cambiar día» en la ficha: próximos días de subida, libres u ocupados;
  en uno ocupado se cambia uno por otro o se ponen los dos. Eso marca `fecha_mano`: lo automático ya no lo mueve.
- **Reorganizar** (calendario, ficha del negocio y Vídeos; lo puede usar todo el equipo): `plan_reorganizar { negocio, ids }`, uno por día de
  subida desde mañana, lo grabado delante de las ideas. Enseña cómo queda antes de aplicarlo. Lo puesto a mano sale sin marcar, y también lo que
  está en Drive sin día o con el día pasado (puede estar ya publicado). Lo de hoy y lo publicado no se toca.
- **Quitar:** quitado del plan aquí, la carpeta no vuelve a entrar (`mdm_negocios.carpetas_fuera`). Si se borra la carpeta en el Studio, el vídeo se
  va a los 10 min si nadie lo ha tocado; si no, se queda y pone que ya no está en RandomStudio.
- Las carpetas de antes del 23-12 entran sin día (desde el 10-12); las anteriores no entran. Negocio con el plan «a mano»: entran sin día.
- Pruebas: `mdm_servidor.mjs` (servidor) y `mdm_carpetas.mjs <carpeta> [ancho] [alto]` (pantallas).

## 7 quindecies. «Vídeo Subido» (0.35.0, pedido por Manu el 26-12)

- Cada vez que un vídeo de un negocio sube a su carpeta final de Drive, llega un aviso al móvil: «Vídeo Subido» · «<negocio>: «<vídeo>»». Al
  tocarlo se abre su ficha (`mdm.html?video=<id>`). Va a quien lleva ese negocio y a los administradores, a cualquier hora (también de noche).
- **Carpetas de montaje:** lo manda el servidor (`avisarSubido`, api/mdm.js) desde `sincronizarCarpetas`, con el `subido` de la carpeta (la hora
  de cada subida). Si se corrige y se vuelve a subir, avisa otra vez. No avisa de lo publicado ni de lo subido hace más de 48 h.
- **Vídeos sueltos** (sin carpeta de montaje): el Studio llama a `studio_subido` al terminar (evento `rs-salida-subido`, salida_drive.js). Hace
  falta el Studio 4.190.0 en el equipo que lo sube.
- `mdm_subidos`: una fila por subida, para no repetir aunque guarden varios equipos. `avisados` = a cuántos aparatos llegó.
- **Cada persona tiene que activar los avisos en su móvil.** En Inicio sale «Activa los avisos» mientras ese aparato no los tenga («Ahora no» lo
  esconde una semana). En iPhone, antes hay que poner la app en la pantalla de inicio.
- Pruebas: `mdm_subidos.mjs` (servidor) y `mdm_avisos.mjs <carpeta> [ancho] [alto]` (pantallas).

## 8. Permisos

| | Manu (admin) | Dani (miembro) |
|---|---|---|
| Crear y editar negocios, nichos y usuarios; decidir quién ve qué | sí | no |
| Ver negocios | todos | solo los que Manu le abra (Telepizza, no) |
| Apuntar, editar, aprobar y descartar ideas | sí | sí |
| Apuntar y aprobar tips (cambiar o borrar, solo los suyos) | sí, todos | sí |
| Generar ideas con Claude | sí | **no** (ni botón ni servidor) |
| Calendario y grabaciones | sí | en sus negocios |
| Marcar Revisado | sí | no |
| Reportes y tareas | todo | los suyos y los que se le encarguen |

## 9. Pantallas

- **Móvil** (barra de abajo): Inicio · Calendario · Ideas · Vídeos · Más.
  - Inicio: hoy y mañana (grabaciones), lo que me toca, propuestas por revisar y avisos.
  - Más: Negocios, Reportes, Tips, Tareas, Equipo (solo admin) y Ajustes.
- **PC**: barra lateral con las mismas secciones, el tablero de vídeos a lo ancho y el calendario con el detalle al
  lado.
- Arriba, siempre, el selector de vista: General / Mío / negocio.

## 10. Fases de construcción (una versión cada una; Manu prueba cada fase)

✅ = hecho (1-7, el 10-12).

1. ✅ **Base** (0.1): `mdm.html`, entrada (Google de Manu y usuario y contraseña), panel de admin (usuarios con la
   contraseña que pone Manu, quién ve cada negocio), negocios desde `perfiles`, nichos y el acceso desde el Studio.
2. ✅ **Captación y mapa** (0.2): mapa interactivo de negocios por tipo, estados de la negociación, tablero de
   captación y paso a cliente.
3. ✅ **Ideas, vídeos y plan de publicación** (0.3): carrete por nicho, ideas a mano, importar las de Carental,
   rotación con distancias, días de subida por negocio, huecos con su vídeo y fases a mano.
4. ✅ **Calendario de grabaciones** (0.4): grabaciones con quién, cuándo, dónde y qué; vistas Mío/General; hoja de
   rodaje; .ics; avisos.
5. ✅ **Unión con RandomStudio** (0.5): carpeta de Brutos ↔ vídeo, Montado automático y Revisado desde el RandomEditor.
6. ✅ **Generador de ideas** (0.6): cron de lunes y jueves, primer PC con Claude y bandeja de aprobación.
7. ✅ **Reportes con voz y tareas** (0.7).
8. **Extras**: métricas de los vídeos subidos y Google Places si OpenStreetMap se queda corto.

## 11. Mejoras que propongo (aparte de lo pedido)

- ✅ (pedida) **Captación de clientes**: ahora van a buscar muchas compraventas. Un tablero de negocios por captar (contactado →
  reunión → propuesta → cerrado), con notas y fecha del próximo paso. Al cerrar, el negocio pasa a cliente con un
  toque y hereda su nicho y su carrete.
- ✅ (pedida, por semana) **Vídeos al mes por negocio**: si venden packs (p. ej. 8 vídeos al mes), una barra «5 de 8 este mes» y un aviso si
  un negocio va retrasado.
- **Distancia entre competidores** en el carrete (§3).
- **Hoja de rodaje** y **material** por grabación (§6).
- **Plantillas de idea por formato** para que Dani apunte rápido desde el móvil: gancho, guion y formato.
- Más adelante, **métricas** de cada vídeo subido (visualizaciones) para que el generador aprenda qué ideas funcionan
  y las suba en el carrete.

## 12. Dudas (las que se preguntan; respuestas aquí)

- ✅ Distancia entre negocios: nunca el mismo día, 3 días como mínimo y 30 como objetivo (§3).
- ✅ Captación: sí, entre las primeras fases, con mapa interactivo y estados de la negociación (§7 bis).
- ✅ Vídeos por negocio: por semana y en días fijos configurables; las ideas se reparten por días (§5 bis).
- ✅ Color: **amarillo** por ahora. 👤 Falta decidir el color de la marca MDM, que necesitan para polos, gorras, etc.
  Cuando lo tengan, se cambia aquí y en el logo.
- 👤 La contraseña de Dani la pone Manu en el panel. Con 4 cifras hay bloqueo de 15 min tras 5 fallos, pero se
  recomienda una más larga.

## Historial
- 25-12-2026: solo servidor (Worker 4264deff; la app no cambia). De dos reels sobre ganchos y retención que pasó Manu: en `api/mdm_guion.js`, los guiones de NEGOCIOS rellenan antes un `plan` (lo que el cliente cree, promesa, prueba que se ve, lo mejor al final, repasar los consejos técnicos), que no se guarda. `sinInventar()` cambia por `[dato]` toda cifra con unidad que no venga en la idea. Dar solo las reglas, sin el `plan`, no cambiaba nada (probado). RDeRandom recibe lo mismo que antes, a propósito: él dijo «en un futuro». Los finales siguen siendo algo genéricos («escríbenos»).
- 26-12-2026: 0.35.0 (Studio 4.190.0). Aviso «Vídeo Subido» y botón para activar los avisos en Inicio (ver §7 quindecies).
- 24-12-2026: 0.34.0 (Studio 4.189.0, Worker ba24cb3e). Las carpetas de montaje del Studio salen solas en el plan, cambiar el día y «Reorganizar» (ver §7 quaterdecies).
- 23-12-2026: 0.33.0 (Studio 4.188.0). Dani: categorías de las ideas e «Investigar más ideas» (ver §7 terdecies; falta que la tarea de ideas lo lea). Hecho por Maggi automático (reporte ri1b1hoakejwx; Worker 73673947).
- 23-12-2026: 0.32.0 (Studio 4.187.0). Dani: «Añadir vídeo grabado» en la semana del negocio (ver §7 duodecies). Hecho por Maggi automático (reporte r0ienzdy66lbu; Worker fbe6c12c).
- 22-12-2026: 0.31.0 (Studio 4.186.0). Dani: sección «Tips» con revisión (ver §7 undecies). Hecho por Maggi automático (reporte r0zqx8ezoft8e; Worker e81b6901).
- 22-12-2026: 0.30.0 (Studio 4.185.0). Dani: nota de reutilización del 1 al 5 en cada idea (ver §7 decies). Hecho por Maggi automático (reporte r7md0es8eqzhc; Worker bca32bc9).
- 22-12-2026: 0.29.0 (Studio 4.183.0). Dani: «Qué investigar» y «Pedir tanda extra» en cada negocio (ver §7 nonies; falta que la tarea de ideas lo lea). Hecho por Maggi automático (reporte rueb7z6yari3f; Worker 0fa59695).
- 22-12-2026: 0.27.0 (Worker e4f14de2; la publica RandomStudio con la ronda de Opus 5.6). Diseñada para el móvil, ficha de cada nicho y los nichos Reformas y Pisos vacacionales (ver §7 octies).
- 22-12-2026: 0.26.0 (Worker e96d0a9c; la publica RandomStudio con la ronda de Opus 5.6). Los dos a la vez sin pisarse, sin cobertura, cola de reportes y fotos, dictado seguido, Claudie arreglada y tareas baratas (ver §7 bis-b y §7 septies). También: el mapa de Captación ya no vuelve a Jaén al elegir «Por estado» (compartían clave), las redes recién escritas pasan al cliente, el resumen solo a partir de 150 palabras y después de responder.
- 21-12-2026: 0.25.0 (Studio 4.176.0). Dani: «añadir PDF» en la ficha del negocio: las ideas del PDF entran ya pulidas y se asignan a la semana que se mira o a «En espera» (ver §7 sexies). Servidor: `ideas_pdf_guardar` acepta `pulida`. Hecho por Maggi automático (reporte ropobbs07h4sn).
- 21-12-2026: 0.24.0 (Studio 4.175.0). Dani: «la ficha que se vea más grande… responsivo… siempre con una X». La ficha del negocio (`FichaNegocio`) lleva la marca `.rmdm-grande` y `CSS_FICHA_GRANDE` (MdmApp.jsx, con `:has()`, sin tocar la Ventana de Fit): en PC centrada, min(1100px, 94vw) × 92vh; en móvil (≤820 px) pantalla entera; X en círculo de 42 px. Hecho por Maggi automático (reporte rg4bo9v7fkoi8).
- 21-12-2026: 0.23.1 (Studio 4.174.1). Criterio de producto al contestar reportes; «Esperando a Manu» → «Maggi lo está estudiando».
- 21-12-2026: 0.23.0 (Studio 4.174.0). Ideas sin pulir / pulidas, «Archivo» → «Usadas» (también en el negocio) e ideas de lista (ver §7 quinquies). Hecho por Maggi automático (reporte r14ce63mrdldi).
- 21-12-2026: 0.22.0 (Studio 4.173.0, Worker 71bf468a; lleva también lo de Claudie). Día de grabación por semana, «¿Grabasteis?» y Grabadas / Subidas / Sin subir (ver §7 quater). Hecho por Maggi automático (reporte r2ovyucd67wj3).
- 21-12-2026: 0.21.0 (Studio 4.172.0, Worker 8706c97a). Responde Claudie desde RandomStudio; Maggi de reserva (ver §7 bis-b).
- 21-12-2026: 0.20.0 (Studio 4.171.0, Worker 794e020d). Maggi automático: Sonnet responde, Opus hace (ver §7 bis-b).
- 21-12-2026: 0.19.0 (Studio 4.170.0, Worker 8011ebfd). Ideas por negocio y semana, tarifa, filtros de ideas y reportes hechos (ver §7 ter).
- 21-12-2026: 0.18.0 (Studio 4.169.0, Worker 5cf19d43). Avisos de reportes nuevos, preguntas de Maggi y avisos al autor (ver §7).
- 21-12-2026: 0.17.0 (Studio 4.168.0, Worker 8940b7b4). Reportes «Para Maggi» y con fotos (ver §7).
- 18-12-2026: 0.16.0 (Studio 4.162.0), él: «la idea en MDM Studio quiero que la dividas por nicho… y que se puedan filtrar por nicho». En Ideas (`contenido.jsx` › `Ideas`), los chips de nicho salen en las tres pestañas (también en «Por revisar», que antes lo mezclaba todo), con «Todos» y el número de ideas de cada uno. En «Todos» la lista va en secciones, una por nicho, y al final «Para todos los nichos» (las que no tienen nicho). El nicho elegido se guarda (`rmdm_ideas_nicho`, «» = Todos, ya válido también para quien no es administrador).
- 18-12-2026: Studio 4.160.0 (Worker 5edb9fb9), él: «que los guiones solo se hagan si lo solicitas… añadir idea con guion o añadir idea tal cual» y «un botón de borrar guion completo». Idea nueva en `ideas_rdr.jsx`: «Añadir tal cual» (el principal) manda `sin_guion: true` e `idea_guardar` no la marca pendiente; con «Añadir con guion» la IA lo escribe como antes. En una idea con guion por personajes (o escribiéndose), «Borrar el guion» manda `libreto: null` al guardar (con «No borrarlo» para arrepentirse); como la idea ya estaba aprobada, no se vuelve a escribir sola.
- 18-12-2026: Studio 4.159.0 (sesión del clon), él: «clicas fuera… y sin guardarlo se me va… pon que se pueda dictar». En la ventana de una idea (`ideas_rdr.jsx`, también la de los negocios) clicar fuera ya no cierra, y hay borrador con «Recuperado». Se puede dictar el guion, las notas y lo que dice cada uno en el guion por personajes. Detalles en `manuales/README.md` › «Dictado rápido».
- 18-12-2026: 0.15.1 (Studio 4.157.0). Con la 4.156 un equipo sin actualizar subió «Range Rover» a los 25 s de marcarlo. Ahora «Revisado» guarda `aprobado` y `revisado` solo se pone al subir; los sueltos se programan. Ver `brutos-negocios.md` › «Programador de subidas».
- 18-12-2026: 0.15.0 (Studio 4.156.0), él: «que no se suban automáticamente cuando lo haya revisado y que yo indique el día y la hora… para que no se piense que cobramos por hora». Programador de subidas en Brutos: ver `manuales/brutos-negocios.md` › «Programador de subidas».
- 18-12-2026: 0.14.0 (Studio 4.155.0), él: «que los clips que se suban al Drive se clasifiquen solos en carpetas para montar… yo solo reviso». Todo en `manuales/brutos-negocios.md` › «Clasificar solos los clips nuevos». Prueba a ciegas con Carental: 94 % (5-12) y 100 % (14-12); por la hora sola, 76 % y 67 %. Él: las carpetas NO se mandan a montar solas («reviso yo antes»).
- 18-12-2026: 0.13.2 (Studio 4.153.4), él: «predeterminadamente todos los negocios los llevamos los dos». Al añadir (mapa de OSM, mapa de Google, «A mano») `lleva` va vacío (= «Los dos», null en `mdm_prospectos`); antes iba el de quien lo añadía. En Supabase, los 40 con `lleva = 'dueno'` pasaron a null.
- 17-12-2026 (noche): 0.13.1 (Studio 4.153.3; Worker 633ae34a). En la app: cada ficha de Google se recuerda 7 días (`rmdm_gm_fichas`, 400 como mucho) y el error de cupo (RESOURCE_EXHAUSTED) se explica claro; `parecido` también compara los nombres juntos («RMwagens» = «RM Wagens»). En el servidor: Él: «muchos no se enlazan bien… BUPERCAR… afina el tiro y enlázalos todos bien». CAUSA: `prospecto_guardar` guardaba `lon` pero NUNCA `lat` (faltaba `if ("lat" in b) f.lat = num(b.lat)` desde hace versiones): al unir con Google o mover un punto, la latitud se quedaba la vieja (siete en Torrecilla con la misma 37,8528332) y `ubic` quedaba null. Arreglado. Y `prospectosConGoogle()` en el reloj de cada 15 min (worker.mjs): lee la clave de `mdm_ajustes` (no sale del servidor) y, de 12 en 12, (1) a los que tienen `place_id` y `ubic` ≠ google les pone el punto de su ficha (Places API (New) REST, Place Details con `id,displayName,location,formattedAddress,addressComponents`), el CP de Google, la zona (Nominatim) y la dirección si no tenían; (2) los que no tienen `place_id` se buscan (`places:searchText`, sesgo de 5 km) y solo se unen si el nombre se parece ≥ 0,6 y, si su punto es fiable, a < 1,5 km; los dudosos van a `mdm_ajustes.google_sin_par` para no repetirlos. Pasada de las 23:30: 12 recolocados (BUPERCAR a Av. de la Torrecilla 2, 37,85806 −4,79131).
- 17-12-2026: 0.13.0 (Studio 4.145.0), él: «cambia totalmente el mapa… cuando te lleva al Google Maps no te lleva al sitio correcto… mete el de Google Maps… las rutas… añadir los negocios que cliquemos al tablero». CAUSA del sitio mal: «Cómo llegar» mandaba las coordenadas, y las de `ubic: "direccion"` salen de geolocalizar la dirección en OpenStreetMap (aproximadas). AHORA `enlaceIr`/`enlaceVer` (`src/mdm/mapa_google.jsx`): con `place_id` → `destination_place_id`/`query_place_id` (la ficha exacta de Google); sin él, coordenadas solo si `ubic` es google/enlace/mapa/osm; si no, nombre + dirección + CP + ciudad. MAPA DE GOOGLE (`MapaGoogle`, Maps JavaScript API cargada con `loading=async`, `mapId: "DEMO_MAP_ID"`, `colorScheme: "DARK"`, AdvancedMarkerElement con vuelta a `google.maps.Marker` si falla; `SiFallaGoogle` en captacion.jsx: si algo revienta, aviso + mapa de OSM, nunca pantalla en blanco). Tocar un sitio de Google (`e.placeId`) → `Place.fetchFields` (CAMPOS_FICHA: teléfono, web, nota, reseñas, horario, estado) → «Añadir al tablero como: <estado>» (guarda `place_id`, `ubic: "google"`, punto, dirección, CP, ciudad, teléfono, web) o, si ya está (`yaGuardado`: mismo place_id, o sin él a <250 m y nombre parecido), «Abrir su ficha» / «Unir con este de Google». Buscar por tipo (`CONSULTAS`, `Place.searchByText` con `locationRestriction` = lo que se ve, hasta 20 por consulta) o por nombre (`locationBias`). Clientes de MDM (sus `direcciones`) como cuadrado amarillo «C», situados con Google una vez (`rmdm_gm_clientes`). «Unirlos con Google» (todos los del tablero sin place_id: el primero de Google si el nombre se parece ≥0,6 y está a <1,5 km; los dudosos se listan). Ficha › Ubicación › «Buscarlo en Google» (`BuscarEnGoogle`: 5 candidatos, se elige). «Hacer ruta»: se tocan hasta 10 negocios (números), «Ordenar desde donde estoy» (vecino más cercano), «Añadir los de hoy» (próximo paso vencido), «Navegar con Google Maps» (`/maps/dir/` con `waypoints` y `waypoint_place_ids` si todas lo tienen). CLAVE: tabla `mdm_ajustes` (clave `google_maps`, RLS cerrada), `maps_clave` (equipo) y `maps_clave_poner` (admin, valida `AIza…`); la pega Manu en Captación (tarjeta con los 4 pasos: proyecto, facturación, activar Maps JavaScript API + Places API (New), clave restringida a esas dos). Sin clave, o si Google la rechaza (`gm_authFailure`), va el mapa de OSM de siempre. Supabase: `mdm_prospectos.place_id` (+ índice) y `ubic` admite `google`. Worker 7472c363. PROBADO sin clave buena: la tarjeta, la vuelta al mapa de OSM con clave falsa, que la pantalla no se quede en blanco, «Cómo llegar» y que la búsqueda llegue a Google (contesta «API key not valid»). SIN PROBAR hasta que haya clave: el mapa pintado, las chinchetas, tocar sitios, buscar y la ruta.
- 16-12-2026: 0.12.1 (Studio 4.135.3), por la sesión RandomStudio: en `ideas_rdr.jsx` el guion de texto (sus bloques [0-3 s]…[final] de 370-550 letras) ya no se corta a 400: se ve a 260 con «Ver guion» para leerlo entero; con guion por personajes, el de texto va detrás de «Ver los puntos en texto»; el textarea del editor crece con el texto (hasta 18 filas). El formato por bloques NO choca con el automático: el de personajes se escribe a partir de ese texto, que no se toca.
- 16-12-2026: 0.12.0 (Studio 4.135.2, rehecha encima de la 4.134.1 de RandomFit: la 4.135.0 y la 4.135.1 salieron sin ella; Worker 1a32f5a3), encargo de Manu por la sesión RandomStudio: «cuando se apruebe una idea o cuando se le dé una idea, que se haga automáticamente el guión de esa idea… entre dos interlocutores o más, dependiendo del vídeo, o un solo interlocutor… lo pones todo bien organizadito, para que no haya pérdida ninguna»; para RDeRandom, «un guion base que me guíe». Y «dentro de Córdoba… tiene que ser un desplegable cada uno».
  - **Guion por interlocutores** = columna nueva `mdm_ideas.libreto` (jsonb; migración `mdm_ideas_libreto`): `{ voces: ["Vendedor","Cliente"], partes: [{ voz: índice | null, dice, hace }], origen: ia|mano|claude, fecha, modelo }`; `voz: null` = plano o acción sin diálogo. Mientras se escribe: `{ pendiente: true, desde, intentos, error? }`. El `guion` de texto de siempre NO se toca (en la app se llama «Puntos o guion en texto» y es de donde sale el de personajes): las ideas viejas se ven igual.
  - **Dónde se escribe**: `rderandom-backend/api/mdm_guion.js` con Workers AI: `@cf/openai/gpt-oss-120b` (API de respuestas, ~6-12 s, ~40 neuronas) y de reserva Llama 3.3 70B. El prompt usa título, gancho, formato, a cámara, guion de texto y notas; si ya trae guion o puntos, los respeta. Nicho «rivals» = canal: una sola voz «Manu» salvo que la idea pida más; resto = negocio local, voces por su papel. Sin emojis, español de España, sin inventar precios ([precio]).
  - **Cuándo**: `idea_guardar` (también `studio_idea_guardar` desde RandomStudio) marca pendiente si la idea queda aprobada sin guion y es nueva o pasa a aprobada; responde y DESPUÉS lo escribe (ctx.waitUntil). Solo escribe si sigue pendiente (`libreto->>pendiente=eq.true`): no pisa lo editado a mano. `ideas_pdf_guardar` las marca todas y escribe las que quepan en 24 s. El reloj de cada 15 min (`guionesPendientes`, worker.mjs) coge las pendientes de hace más de 2 min, 3 por vuelta, hasta 5 intentos. Las ideas viejas NO se rellenan solas: botón «Escribirlo con IA». `rehacer_guion: true` en idea_guardar = reescribirlo (lo usa ideas_rdr). Acciones nuevas: `idea_ver { id }`, `idea_guion { id }` (síncrona, 40 por hora y usuario).
  - **Ideas de Claude**: `mandar_ideas.py` (electron/ y la copia de MDM/ideas) deja pasar `libreto` con voces por nombre; la tarea `ideas-mdm-studio` ya lo manda. `filasDeIdeas` lo guarda con origen «claude».
  - **App**: `src/mdm/guion.jsx` (sin dependencias de ui.jsx: `Libreto`, `LibretoEditor`, `GuionEscribiendose`, `libretoTexto`…). Ficha de la idea: «Guion por personajes» (Editar, Rehacer con IA, Copiar, Escribirlo a mano). Ficha del vídeo y hoja de rodaje: el de personajes si lo hay, si no el de texto. `useContenido` recoge solo los que se están escribiendo (idea_ver cada 5 s, hasta 3 min). `ideas_rdr.jsx` (RandomStudio › Ideas de RDeRandom): lo enseña (4 partes y «Ver el guion entero»), lo edita, lo rehace, recarga cada 6 s mientras se escribe y lo mete en las notas al pasar al calendario.
  - **Captación por zonas**: dentro de cada ciudad, cada zona o pueblo (código postal) es un desplegable plegado con su nombre, CP y cuántos hay (`rmdm_capt_zonas` en localStorage; con una sola zona o buscando, abierta). «Cambiar nombre» solo en la abierta.
- 16-12-2026: 0.11.0 (Studio 4.134.0), él: «si le pasa el enlace de Google Maps, que se rellene automáticamente el nombre, el tipo, el teléfono, la dirección, la ciudad, el código postal, la zona y la web» y «en la ficha de cada negocio, cada red social un apartado (TikTok, Instagram y añadir más: Facebook, Snapchat…), con los seguidores y la media de visualizaciones, que se los pongo yo». (1) Enlace de Maps: `enlace_maps` ahora también busca el negocio en OpenStreetMap alrededor del punto (`api/mdm_maps.js` → `negocioCerca`: Overpass `nwr(around:90)` con nombre y etiqueta de comercio, el que más se parece de nombre; tope 12 s) y devuelve `tipo` (etiquetas OSM → TIPOS de Captación), `telefono`, `web`, `osm`. Leer la ficha de Google directamente NO vale: desde Cloudflare Google contesta con su página anti-robots (`/sorry`) a la ficha y a `/maps/preview/place` (probado; desde casa sí funciona y trae nombre [6][11], categorías [6][13], teléfono [6][178][0][0], web [6][7][0], dirección [6][183][1]). OSM tiene a Telepizza Jaén (tipo y teléfono, sin web) pero no a muchas compraventas: lo completo sería la API de Places de Google con una clave suya. La app enseña bajo el enlace «Puesto: … No ha salido: …». (2) Redes: columna `redes jsonb` en `mdm_prospectos` y `mdm_negocios` ([{red, nombre?, enlace, seguidores, media, fecha}], redes: instagram, tiktok, facebook, youtube, snapchat, x, linkedin, threads, otra); `redesOk`/`ponRedes` en el servidor (Instagram y TikTok se siguen copiando a sus columnas); componente `src/mdm/redes.jsx` (`RedesSociales`, `RedesLectura`, `cifra` que entiende «12.500», «12,5K», «1,2M»), en FichaNegocio (y en lectura para quien no edita) y en el alta y la ficha de Captación. Worker 962ed76e.
- 15-12-2026: 0.10.0 (Studio 4.132.0 o la que la publique; Worker 723aec6d), encargo de Manu: su socio (Dani) «con su Claude genera la idea y los guiones de cada idea y se lo hace un PDF… un sistema que lea los PDF y lo diseccione por idea… vista previa… que las pueda probar una a una o un botón de todas están bien… y se meten en el carrete». Servidor: `api/mdm_pdf.js` nuevo (PDF → texto con `env.AI.toMarkdown`; trocear primero por encabezados numerados en orden 1, 2, 3… —«Idea 1», «## 2.», «IDEA Nº 3 —», y «1. Título» solo si no se repite—, la última idea acaba en el siguiente título del mismo nivel; si no hay encabezados, Llama 3.3 dice dónde empieza cada idea y se corta ahí; cada trozo: Llama solo devuelve título, gancho, primeras y últimas palabras del guion, formato y a cámara, y TODO se copia del PDF tal cual buscándolo en el texto —probado: copiando, la IA quitaba tildes y cambiaba títulos—; lo que va tras el guion son las notas; `arreglarUtf8` recompone las «í» que Workers AI parte en JSON; un PDF escaneado da aviso). Ruta `POST /api/mdm/pdf?nombre=` (worker.mjs, como la de audio; sesión de MDM; máx. 15 MB y 30 por hora y usuario; no guarda) y acción `ideas_pdf_guardar { nicho, pdf, ideas[] }` (aprobada, origen «pdf», etiqueta «pdf», notas + «Del PDF «x».»; nicho obligatorio y de sus negocios si es miembro; no repite títulos). Guion de idea: tope 4.000 → 10.000 (idea_guardar y las de Claude). App (`contenido.jsx`): botón «PDF» en Ideas → `IdeasDePdf` (nicho + archivo → «Leer el PDF» → tarjetas con «Está bien», «Ver guion», «Cambiar», «Quitar del PDF», aviso si el título ya existe; «Todas están bien (N)» y «Guardar las marcadas (k)»); lo leído se guarda en `rmdm_pdf_pendiente` hasta guardar o «Descartar este PDF» y la ventana se reabre sola. Etiqueta PDF azul en las tarjetas; la ficha de idea dice «Guion» (no «Guion corto») y crece con el texto. `api.js`: `leerPdf(archivo)`; `falsa.js`: 4 ideas de ejemplo. Probado con 4 PDF hechos a imagen de los de Claude (con «## Idea N», con «IDEA N —» y emojis, sin encabezados, de una sola idea) contra la IA real en un worker de prueba, y el flujo entero en el navegador con los datos de mentira a 375×812. Sin probar: un PDF real de Dani.
- 15-12-2026: 0.9.0 (Studio 4.119.0 o la que la publique; Worker da2f70b7), encargo de Manu por la sesión RandomStudio: «créame el perfil [RDeRandom] en MDM Studio… ideas que podré gestionar desde Random Studio y MDM Studio… lunes y jueves… el nicho de Rivals en Roblox… 10 ideas… aceptar tu idea y luego modificarla como con Carental». (A) RDeRandom NO es un perfil nuevo del Studio: el perfil `rderandom` (tipo canal, sin padre) entra por `PROPIOS` en `negociosDe` si tiene ficha en `mdm_negocios` (id `rderandom`, nicho `rivals` «RIVALS (Roblox)», `dias_subida` vacío, `plan_modo` manual, `ven` vacío = solo admin). Lleva `canal: true`, va detrás (orden 1000+), `negocios_ordenar` no lo toca y `negocioDeEmpresa` lo acepta (para `negocio_guardar`). App: sin el pendiente «no tiene días de subida» y «sin horario» en la leyenda de Inicio. Ideas: tarea programada `ideas-rivals-rderandom` (lunes y jueves 10:00, vidIQ solo lectura, ≤30 créditos) → `mandar_ideas.py` con nicho `rivals` (el script acepta `compraventa`, `hosteleria`, `rivals`; `restauracion` = `hosteleria`, que era el nombre viejo y se perdía). (B) RandomStudio como Manu: `COMO_DUENO` (`studio_calendario`, `studio_video_cambiar`, `studio_ideas`, `studio_idea_guardar`, `studio_idea_borrar`) pasa por `studioDueno()` (equipo aprobado + Google de MDM, como `studio()`) y actúa con el usuario `dueno`; `studio_video_cambiar` se traduce a `video_guardar` (fecha → fecha_subida) y las de ideas a `idea_guardar`/`idea_borrar`, con sus mismas reglas. Supabase: `mdm_ideas.studio_video`, `mdm_ideas.studio_fecha` (pasó al calendario del Studio); la tarjeta de la idea lo enseña. No actualiza `ultimo` de Manu.
- 15-12-2026: 0.8.14 (Studio 4.119.0 o la que la publique), encargo de Manu por la sesión RandomStudio. (1) «Por configurar: la contraseña de Manu es corta o solo de números»: «Eso déjalo, olvídalo… ya tenemos sistemas de seguridad… nos damos cuenta del IP que entran». Quitado el pendiente de Inicio y el aviso amarillo de la ficha del usuario (`MdmApp.jsx`); el servidor sigue mandando `clave_debil`, pero ya no se enseña. (2) «Nueva publicación Telepizza Jaén… yo no sé dónde está» y «no sé dónde está la ventana [del perfil de Instagram]… dame un tutorial»: era la ventana `NuevoVideo` (tocar un día libre en Vídeos › Por días), que en Telepizza solo enseñaba ideas del carrete. Ahora, si el negocio está en `CONVERTIDORES`, arriba sale «Lo bajado con el convertidor» (candidatos sin programar, con «Ver» y «Usar»: crea el vídeo como `ProgramarCandidato`, en «Montado», para ese día y con el tema). Si no hay nada bajado sale `ComoBajar`: los 5 pasos (PC › RandomStudio › perfil Telepizza Jaén › Producción › Convertidor › «Entrar en Instagram» › pegar `instagram.com/usuario` › «Descargar» › elegir › «Descargar N»). `ComoBajar` también va arriba de la pestaña «Candidatos» (plegado si ya hay algo bajado). El título de la ventana lleva el negocio. (3) Horario de esta semana pedido (M Telepizza, X Carental, J Telepizza, V Carental, S los dos, D Carental): Telepizza ya tenía [2,4,6] = M, J, S; Carental tiene [0,1,3,5,6] = L, X, V, S, D. Esta semana cuadra (el lunes 14 ya pasó); quitar el lunes de Carental para las siguientes queda pendiente de que él lo diga. Probado con `?mdmfalsa=1#mdm` a 375 px: «Usar» programa y lo usado desaparece de la lista.
- 12-12-2026: 0.8.13 (Studio 4.111.0), encargo de Manu por la sesión RandomStudio: «cada vídeo o publicación que baje con el Convertidor de redes del perfil Telepizza Jaén aparece en MDM Studio › Telepizza Jaén como candidato, con su descripción original; la edito y lo programo; si lo quito, se borra DEL TODO (convertidor, disco del PC, Drive), sin papelera». Servidor (`api/mdm.js`): `candidatos {negocio}` lee la lista del convertidor de `rivals_data` («<MAIN>-reachit-telepizzajaen-editor-convertidor», `CONVERTIDORES`) y devuelve lo bajado y listo (sin `quitar`), con el vídeo del plan que ya lo usa (`mdm_videos.convertido`). `candidato_borrar {negocio, id}` (admin) marca el item con `quitar + borrarPC` (PATCH con `updated_at` igual al leído, 4 intentos), borra del plan sus vídeos no publicados y toca el timbre «editor» (canal del negocio y de randomhistorias). El PC (`convertir_pc.js › limpiar`) ve `borrarPC` y, solo si es el que lo bajó (`it.por.id`), llama a `redesBorrarLocal` (IPC `redes-borrar-local` en `main.cjs`: solo nombres «… [id](NN).ext» dentro de las carpetas del convertidor; lo anterior a 4.111.0, sin `rutas`, se busca por su [id] en Descargas), luego borra Drive y lo quita de la lista. Supabase: `mdm_videos.convertido`, `mdm_videos.descripcion`. App (`contenido.jsx`): pestaña «Candidatos» (solo si la vista tiene un negocio con convertidor), `Candidatos`, `Descripcion` (ver entera y copiar), `ProgramarCandidato` (crea el vídeo en «Montado» con título «tema: primera línea» y la descripción), campo «Descripción» en la ficha. La parte C (ver los últimos posts de la cuenta de Instagram de Telepizza España) NO se hizo: Instagram no deja listar una cuenta sin sesión (manual del convertidor, «Límites conocidos»).
- 12-12-2026: 0.8.12 (Studio 4.110.0), encargo de Manu por la sesión RandomStudio: fotos y vídeos por igual, plan por negocio a mano o automático (Telepizza: martes locos, jueves/viernes familiares, sábado otra cosa), fase «Publicado» y «¿Has publicado?» al móvil; rechazar = posponer en cadena. Supabase: `mdm_videos.tipo` (video|foto), `hora`, `aviso_publicar`, `pospuesto`; `mdm_negocios.plan_modo` (auto|manual), `temas` ({"2":"Martes locos"}), `hora_publicar` (por defecto 13:00); tabla `mdm_push` (endpoint, claves, usuario). Al salir, los «subido» de Carental con fecha anterior al 12-12 pasaron a «publicado» (el del 12-12 se queda en subido y se pregunta). Servidor (`api/mdm.js`): `FASES` con «publicado»; un miembro puede pasar de revisado/subido a subido/publicado; `plan_rellenar` sin negocio salta los «manual» (`a_mano` en la respuesta); `publicacion_responder {id, si}` → `posponer()`: el rechazado va al siguiente día de subida (nunca a uno pasado; dentro de su tema si el negocio tiene temas) y lo de detrás de ese tema se corre un hueco solo hasta el primero libre; lo publicado no se mueve; queda en el historial (`nota`, sin `a`). `avisarPublicaciones()` desde el reloj del Worker (cron nuevo `*/15 * * * *` en wrangler.toml, rama propia al principio de `scheduled`): los no publicados de hoy pasada su hora (`hora` o la del negocio) y de los 2 días anteriores, una vez (`aviso_publicar`), a los usuarios activos que ven el negocio con push en `mdm_push`; push con `acciones` [si, no] y url `mdm.html?publicar=<id>`. `sw.js`: muestra `acciones`, añade `?r=<acción>` al tocar un botón y trata mdm.html como food/fit/cash (postMessage `{aviso}` si ya está abierta). App: `FINAL`, `porConfirmar()`, `PreguntaPublicar` (contenido.jsx); tarjeta «¿Se ha publicado?» en Inicio; ventana al abrir con `?publicar=` (con `r` responde solo); `PlanNegocio` en la ficha del negocio; `AvisosMovil` en Ajustes (`activarPush` en api.js, como Food). Los huecos del plan muestran el tema del día y lo ponen de título al crear.
- 12-12-2026: 0.8.11 (Studio 4.108.0), él: «en los negocios permitir varias direcciones (el Telepizza Jaén son 2 telepizzas)» y «poner a los negocios que ya tenemos su página web y sus redes». Supabase: `mdm_negocios.direcciones` (jsonb [{nombre, direccion, ciudad}]), `web`, `instagram`, `tiktok`. Servidor: `direccionesDe(f)` (la lista, o la direccion/ciudad de siempre como única); `negocio_guardar` acepta `direcciones` (la primera rellena direccion/ciudad, que siguen siendo la principal para lo demás) y web/instagram/tiktok (`enlaceRed`); `prospecto_cliente` pasa web y redes. App: `Direcciones` en la ficha (MdmApp.jsx, con `CiudadBuscador` exportado de captacion.jsx), `direccionesNeg`/`textoDir` en ui.jsx; en la grabación, chips por local debajo de «Dónde»; atajos con un «Cómo llegar» por local, Web, Instagram y TikTok.
- 12-12-2026: 0.8.10 (Studio 4.107.0), él: «sí, en todas» (borradores). `ui.jsx`: `useBorradorDe(clave, f, setF, {excluir, alRecuperar})` guarda solo lo que difiere de como se abrió la ventana; lo que la ventana ajusta sola en el primer medio segundo cuenta como de partida, salvo que se haya recuperado un borrador. `Recuperado({borr})` es el aviso común. Claves: `rmdm_borrador_idea_<id|nueva>`, `_video_<id>`, `_grab_<id|nueva>`, `_tarea_<id>`, `_reporte_nuevo`, `_reporte_<id>` (al recuperar abre el modo editar; «Cancelar» descarta), `_negocio_nuevo`, `_ficha_negocio_<id>`, `_usuario_nuevo` (sin `clave`). Al guardar bien se borra el borrador. Para una ventana nueva: el hook + `<Recuperado borr={borr} />` + `borr.limpiar()` al guardar.
- 12-12-2026: 0.8.9 (Studio 4.106.0), él: «si clico fuera sin querer, que no se pierda: que se queden borradores o que no sea tan fácil (arrastrando el ratón para copiar y soltando fuera se va)». `fit/ui.jsx` Ventana: el fondo solo cierra si el clic EMPEZÓ en el fondo (vale también para Fit y Food) y prop `cierraFuera` (por defecto true). `mdm/ui.jsx`: `Ventana` = la de Fit con `cierraFuera={false}` (en MDM solo la X o Escape) y `useBorrador(clave, estado, setEstado, vacio)` (localStorage, se recupera al abrir). Captación: borrador del alta (`rmdm_borrador_negocio`; si se ha tocado un punto nuevo del mapa, manda el punto) y de los cambios de cada ficha (`rmdm_borrador_negocio_<id>`, solo lo que difiere + la nota), con aviso «Recuperado…» y «Descartar». Si hace falta en otras altas (idea, grabación, reporte), es el mismo hook.
- 12-12-2026: 0.8.8 (Studio 4.105.0), él: «en ciudad o pueblo que salga para elegir como una ubicación, como en RandomFood: Córdoba capital, o La Carlota, Córdoba». App (captacion.jsx): `CiudadBuscador` + `buscarPueblos` (Nominatim desde la app como `buscarSitios` de Food: `featureType=settlement`, `countrycodes=es`, espera 700 ms). Guarda `ciudad` = el nombre (el servidor lo compara con la capital para saber si es pueblo); la provincia solo se enseña (`_provincia`, o la del código postal). Si el pueblo trae código postal y la ficha no tiene, lo pone. Sin cambios en el Worker.
- 12-12-2026: 0.8.7 (Studio 4.104.0), él: «cada ciudad debería ser un desplegable, con sus zonas y pueblos; que se detecte la zona según el código postal y el nombre de la zona lo pueda editar (hemos añadido 7 del mismo polígono y deberían ir en el mismo desplegable)». Supabase: `mdm_prospectos.cp` (rellenado de la dirección) y tabla `mdm_zonas(cp pk, nombre, actualizado, por)` con RLS sin políticas (solo el Worker). Servidor: `prospectos()` pasa por `conZonas`: zona = nombre puesto en mdm_zonas, o el automático (en la capital de la provincia, el polígono/barrio de OSM que más se repite; fuera, el pueblo); `provincia` por los 2 primeros números (`PROVINCIAS`), `pueblo`, `zona_puesta`, y `zona_osm` = la columna zona. `cpDe`/`cpOk`; Nominatim devuelve también `postcode`; `situarDireccion` prueba la calle sin lo que va tras el punto y, si no, el centro del código postal. Acción `zona_nombre {cp, nombre}` (vacío = automático) y `prospecto_guardar` acepta `cp` y `zona_nombre`. App: Tablero «Por zonas» (desplegable por ciudad › zona/pueblo con «Cambiar nombre»; abiertas en localStorage `rmdm_capt_abiertas`) y en PC «Por estado» (las columnas de siempre; `rmdm_capt_vista`). Ficha: «Código postal» y «Nombre de la zona» (si se toca, manda zona_nombre).
- 12-12-2026: 0.8.6 (Studio 4.103.0), él: «que pueda rellenar su TikTok, Instagram o su página web en su hueco correspondiente». Supabase: columnas `mdm_prospectos.instagram` y `tiktok`; lo mezclado en `web` (Car Budia, BUPERCAR, AUTOMAR, el «Nada» de Automóviles Torres) se repartió por SQL. Servidor: `enlaceRed(red, v)` convierte @usuario/usuario/enlace en el enlace del perfil. App: tres campos (Página web, Instagram, TikTok), botones para abrir cada uno en la ficha (`urlRed`), y «Pasar teléfono, web y redes a la ficha» y el guardado desde el mapa ponen cada red en su hueco.
- 12-12-2026: 0.8.5 (Studio 4.102.0), él: «que en el mapa salga la ubicación de los negocios añadidos a mano (en el mapa no salen todos los de Google Maps)» y «un sistema para dividir los negocios por ciudades/pueblos/zonas (buscamos muchos en el mismo polígono)». Supabase: columnas `mdm_prospectos.ubic` (direccion|enlace|mapa|osm) y `zona`. Servidor (Worker d302813a): `situarDireccion` (Nominatim search), `zonaDePunto` (Nominatim reverse: industrial/retail/neighbourhood/suburb… = zona; city/town/village = ciudad), ambas guardadas en R2 `mdm/osm/geo/`; `leerEnlaceMaps` (sigue los maps.app.goo.gl y saca !3d!4d, @lat,lon o q=); `prospecto_guardar` sitúa por la dirección si no hay punto (o si cambió la dirección y el punto venía de ella) y pone la zona; acciones `enlace_maps {url}` y `prospectos_situar` (de pocos en pocos, 1 consulta/s; la app la llama sola al abrir Captación si falta algo). App (captacion.jsx): `Ubicacion` en el alta y la ficha (pegar enlace); campo Zona con sugerencias; aviso de los que no tienen punto encima del mapa; pines del mismo punto en abanico; tablero con filtro Ciudad › Zona y agrupado por zona en el móvil. Los 3 de Córdoba que había (misma dirección) se situaron a mano por SQL con el resultado de Nominatim.
- 12-12-2026: 0.8.4 (Studio 4.101.0), él: «en quién lo lleva debes poner la opción de los dos en vez de nadie». `lleva` vacío (null) significa ahora «Los dos» (en Inicio ya contaba como tuyo para la vista «Mío»); en el tablero, las iniciales de los dos solapadas.
- 10-12-2026: 0.8.3 (Studio 4.99.0), él: «dale la vuelta» (está crudo; en móvil y PC tiene que ser agradable). Recorrido de todas las pantallas a 375 px + revisión del código por un agente. Servidor (`api/mdm.js`, Worker dc8782b2): `studio_ideas_subir` entra por `studio()` (antes «Acción no válida»: las tandas de Claude nunca llegaban); `mi_clave` no pide la anterior a quien entra con Google; `nicho_borrar` archiva antes sus ideas (con nicho null contaban para todos); fases: un no admin no pasa a Subido sin Revisado ni mueve lo revisado; `grabacion_guardar` solo acepta en «quien» a los que ven el negocio; `video_borrar`/`plan_quitar` quitan el vídeo de sus grabaciones (`quitarDeGrabaciones`); aviso «Mañana grabas» a las 20:00 de Madrid (`minutosAntesVispera`); nota del historial con la fecha de Madrid; `/api/mdm/audio?otra=1` vuelve a transcribir lo que ya está en R2. App: `useAlVolver` (ui.jsx) recarga cada apartado al volver tras 30 s y `ErrorCarga` con «Reintentar»; `entrada.jsx` no saca a «entrar» por un fallo de red y abre sin cobertura con `cacheLeer`; reporte nuevo: si el audio no sube se queda abierto para reintentar, y cerrar con algo puesto pregunta; «Volver a pasarlo a texto»; «Pasar a cliente» guarda la ficha antes; `veNegocio` filtra «Para» y «Quién va»; dirección de la grabación sigue al negocio; fecha vacía con mensaje en castellano; nicho de Ideas validado; crear usuario no se queda a medias; tamaños táctiles (Boton peque 36, Chip 36, Interruptor 40, colores 36, X de ventanas 42 por CSS_IOS) y campos a 16 px; `ENLACE_TXT` para los enlaces de texto; pestañas con número en globo; «No pega» con «Deshacer». Sin probar aún en un iPhone de verdad.
- 10-12-2026: 0.8.2 (Studio 4.98.0; salió marcada como 0.7.4), él: «que salga todo lo que tenga en público». Acción `osm_detalle { osm?, web? }` (servidor: `detalleNegocio` = etiquetas de la API de OpenStreetMap + lectura de su web: redes, correos, teléfonos, WhatsApp, descripción e imagen; se guarda 30 días en R2 `mdm/osm/detalle/`). En la app, `InfoPublica` (captacion.jsx) en la hoja del mapa y en la ficha, con atajos de búsqueda. Y en el PC «Entrar con Google» no abría nada: `studio-oauth` (main.cjs) colgaba de la ventana principal, escondida si el Studio estaba minimizado; ahora cuelga de la ventana que la pide.
- 10-12-2026: 0.8.1 (Studio 4.97.0; salió marcada como 0.7.3), él: fases como lista que se va tachando (`ListaFases` en la ficha del vídeo); botón «Quitar» en Vídeos (`QuitarDelPlan` + acción `plan_quitar { ids }`: las «Idea» se borran, lo demás se queda sin día de subida; vienen marcadas las ideas y se desmarcan las que se quedan); «Rellenar huecos» con confirmación. Pidió también ordenar los montados de «Sin día de subida» solos, pero lo retiró («da igual, ya está»).
- 10-12-2026: 0.7.2 (Studio 4.96.0): en el iPhone los campos de fecha y hora se salían por la derecha (Safari les da un ancho mínimo propio e ignora width:100%). `MdmApp.jsx › CSS_IOS` les quita la apariencia del sistema y los iguala a los demás campos; también agranda los + y − del mapa en pantallas táctiles. Ojo: lo de Safari no sale en el simulador de Chrome; con fechas y horas, probar en el iPhone.
- 10-12-2026: MDM Studio 0.8.0 (Studio 4.96.0): ordenar los negocios arrastrando (Negocios › «Ordenar», solo admin).
  Acción `negocios_ordenar` de `/api/mdm` (escribe `perfiles.orden`, el mismo orden que los perfiles del Studio, que manda en
  toda la app). El arrastre es `src/arrastre.js` (pointer events: dedo y ratón), compartido con la pantalla de perfiles.
- 10-12-2026: Studio 4.94.0: MDM Studio con acceso directo propio en el PC y su `MDM Studio.exe` en `<RandomStudio>\Apps`
  (ver randomcash.md, «En el PC»).
- 10-12-2026: MDM Studio 0.7.1 (Studio 4.93.0): ideas de Claude desde la sesión (lunes y jueves, tarea programada, buzón
  del Studio); primera tanda de 10 ideas de coches y talleres mandada a mano; mapa de Captación con España guardada en R2;
  en Brutos, elegir el vídeo de una carpeta montada la pasa a «Montado». Alta de «Coches a la carta BMW GT» y «Coches Black
  Friday» (montados el 6-12, sin revisar) para probar «Montado» → «Revisado».
- 10-12-2026: MDM Studio 0.2.0-0.7.0 (fases 2-7: captación, ideas y vídeos, calendario, unión con RandomStudio, ideas de
  Claude, reportes y tareas). Se publican juntas en la siguiente versión del Studio y Manu lo prueba todo al final.
- 10-12-2026: MDM Studio 0.1.0 (Studio 4.89.0): fase 1 (entrada, Equipo, negocios, nichos y días de subida).
- 10-12-2026: plan escrito (esta página). Dudas respondidas: distancias, captación con mapa, días de subida y amarillo.
  Sin código.

## Calendario con vídeos (22-12, 0.28.0, Studio 4.181.0)

- `calendario.jsx`: además de las grabaciones salen los vídeos con `fecha_subida` de los negocios que ve la persona (`contenido` ya los filtra).
  Filtro Todo · Grabaciones · Vídeos (`rmdm_cal_ver`). «Mío» sigue siendo solo las grabaciones en las que va uno.
- En Mes: grabación = relleno con su hora; vídeo = borde con su título (en el móvil, punto lleno o aro).
- `studio_calendario` acepta `sin_dia: true`, y `studio_video_poner { negocio, nuevo, titulo, fecha, hora, fase }` crea el vídeo que en el Studio
  ha recibido día (mismas reglas que `video_guardar`). Toda acción `studio_*` nueva tiene que estar en `COMO_DUENO`.

## Maggi busca negocios y los apunta en Captación (29-12, Studio 4.201.0 + Worker)
Él, a Maggi: «que me enseñes y apuntes y captes todas las empresas con redes sociales»; eligió hacerlo con su clave de Google y un tope.
La búsqueda, el tope y la pantalla son de la app Maggi. El Studio pone dos cosas por la tubería local (`electron/maggi_enlace.cjs`):
- `{"tipo":"google","clave"}`: la clave de Google Maps de MDM, al conectar y si cambia (se mira cada 30 min). Nunca a un archivo ni al registro.
- `prospectos_guardar` (hasta 100): `src/maggi_prospectos.js` los guarda de uno en uno, 1 por segundo por OpenStreetMap; manda
  `prospectos_van` y al final `prospectos_guardados`. Tres fallos de red seguidos o uno de sesión: para (15 rechazos bloquean la IP).
- Servidor: `studio_maps_clave` y `studio_prospecto_guardar` (equipo aprobado + Google de MDM). Solo añade, siempre «sin contactar»; el que ya
  está no se toca. Contesta sin la lista entera y con un timbre cada 20. **El Worker va antes que el Studio.**
- Pruebas: `node tools/pruebas_maggi_prospectos.mjs`.
