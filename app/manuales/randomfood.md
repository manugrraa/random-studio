# RandomFood

Red social de comida de Manu con Claudia (y quien él acepte). Haces foto a lo que comes, lo puntúas por criterios y, en un grupo, cada uno pone su nota y sale la media. Empezó el 8-12 (4.63.0).

Va aparte del Studio, igual que RandomCash y RandomFit:
- en el móvil: `food.html`;
- en el PC: `#food`.

Nunca se mete en el menú del Studio.

## Dónde está cada cosa

| Qué | Dónde |
|---|---|
| Entrada (Google, crear perfil, esperando aprobación) | `src/food/entrada.jsx` |
| La app (pestañas, Inicio, Registro, Grupos, Perfil, Admin, ruleta) | `src/food/FoodApp.jsx` |
| Subir comida, poner nota, buscar sitio | `src/food/subir.jsx` |
| Ficha de una comida (fotos, notas, media, comentarios con me gusta y respuestas) | `src/food/comida.jsx` |
| Reportes (Perfil y Admin) | `src/food/reportes.jsx` |
| Avisos (la campana), push, invitaciones y «Descubrir grupos» | `src/food/avisos.jsx` |
| Inicio estilo Instagram (tarjeta, visor, hoja de la nota) | `src/food/feed.jsx` |
| Ajustes, seguir, enlaces del perfil y normas | `src/food/ajustes.jsx` |
| Iconos de grupo y su editor | `src/food/icono.jsx` |
| Pantalla de inicio, llave del iPhone e invitación | `src/food/instalar.jsx` |
| Al tocar un aviso del móvil | `sw.js` (raíz de random-studio, el mismo del Studio) |
| Ideas: lista, ficha, apuntar y el menú del «+» | `src/food/ideas.jsx` |
| Mapa de sitios (Registro › Mapa) | `src/food/mapa.jsx` |
| Criterios, pesos, colores y frases de las notas | `src/food/criterios.js` |
| Avatares Open Peeps y su editor | `src/food/avatar.jsx` |
| Llamadas al servidor, fotos, caché y sitios | `src/food/api.js` |
| Piezas de interfaz e iconos | `src/food/ui.jsx` |
| Simulación para probar sin servidor (solo en desarrollo) | `src/food/falsa.js` |
| Servidor (todas las acciones) | `rderandom-backend/api/food.js` |
| Fotos en R2 | `rderandom-backend/cloudflare/food_fotos.mjs` |
| Tablas | Supabase, `food_*` (también `food_ideas`, y `food_comidas.idea_id`) (RLS activado y sin políticas: solo el servidor lee y escribe) |
| Iconos | `python tools/iconos_apps.py D food` crea `food-180/192/512.png` y `build/food.ico` |
| Página del móvil | `tools/publicar.mjs` crea `food.html`, que usa `food.webmanifest` |

## Reglas

### Entrar
- Se entra con Google o, desde la 0.17.0, con usuario y contraseña (ver «Usuario y contraseña…» más abajo).
- Las cuentas nuevas quedan **pendientes** hasta que Manu las aprueba en Admin.
- El dueño (`rderandom22`) entra aprobado y verificado.
- Una cuenta pendiente solo puede llamar a `yo`, `perfil_guardar` y `borrar_cuenta`.
- **8-12: Manu entró con otro Google** (`@mdemanu`, no `rderandom22`), así que no es el «dueño» para el servidor. Se le aprobó a mano en Supabase (`food_usuarios`: aprobado, verificado y admin).
- **Verificar = la insignia azul** (`Verificado` en `avatar.jsx`, la misma que en RandomFit), que sale junto al nombre en todas partes. Desde la 4.66.1 es como la de Instagram: círculo azul `#0095F6` con 8 ondas suaves (contorno `ONDAS`, calculado) y el tic blanco centrado dentro; nada de polígono de picos.
  - Desde la 4.65.3 la puede dar o quitar **cualquier administrador** (también a sí mismo). A otro administrador, solo el dueño.
  - «Hacer admin» sigue siendo solo del dueño.
  - En Admin, las cuentas no ven «Aprobar» ni «Quitar» sobre sí mismas, porque el servidor no lo permite.
  - Lo del servidor (`admin_verificar` en `api/food.js`) necesita que Manu despliegue el Worker.
- **9-12:** su usuario pasó de @mdemanu a **@manu** (cambiado a mano en `food_usuarios`; los usuarios van siempre en minúsculas). El dueño se reconoce por el id de Google, no por el usuario.
- **9-12 (4.66.0): @mdemanu también es dueño.** Él: «la cuenta de @mdemanu soy yo… la que puede hacer todo».
  - `DUENOS_IDS` en `api/food.js` lleva el id de Google de esa cuenta (no el correo).
  - `quien()` le da `dueno: true`, pero conserva su id y su perfil: no pasa a ser la fila «dueno».

### Nota
- Va de 0 a 10, con deslizadores de 0,5 en 0,5.
- Es una media ponderada de estos criterios:

| Criterio | Peso |
|---|---|
| Sabor | ×3 |
| Textura | ×1,5 |
| Punto | ×1,5 |
| Presentación | ×1 |
| Cantidad | ×1 |
| Calidad-precio (solo bar o calle) | ×1,5 |

- Aparte va el sello «¿Lo repetirías?»: Sí o sí, Quizá o Nunca más.

### Colores de la nota
| Nota | Color |
|---|---|
| Menos de 5 | Rojo |
| De 5 a menos de 7 | Naranja |
| De 7 a menos de 8,5 | Verde |
| De 8,5 a menos de 9 | Verde intenso |
| 9 o más | Dorado (TOP) |

El amarillo queda solo para TOP: antes un 5 y un 9 se veían iguales.

### Nota a ciegas
- En un grupo no ves las notas de los demás ni la media hasta que pones la tuya.
- Si dos notas se separan 3 puntos o más, sale «¡No estáis de acuerdo!».

### Pantalla de inicio, llave del iPhone y barra fija (9-12, 4.70.0)
- `src/food/instalar.jsx`: tutorial por navegador, botón «Instalar RandomFood» (Android, `beforeinstallprompt`) y la invitación (`TEXTO_INVITACION`, con emoji y el enlace en su propia línea; `food-og.png` es la imagen al compartir).
- Android: tras entrar con Google se vuelve a `food.html` (`aFood()` en `entrada.jsx`), y el manifiesto solo va en `food.html`. Antes el acceso directo abría el Studio.
- iPhone: el icono de inicio no comparte sesión con Safari. Al instalar, `prepararLlave()` añade `?llave=` (un solo uso, 24 h, tabla `food_llaves`) y la app instalada la canjea (`llave_canjear`), sin volver a entrar.
- Barra de abajo: la app es una caja de 100dvh; solo se desplaza `<main data-scroll-app>`. Nunca volver a `position: fixed` sobre el `body`.

### Barra de abajo (otra vez) y entrada solo con tokens nuestros (10-12, 4.75.1)
- La barra salía CORTADA en el icono del iPhone. En 4.75 la caja medía el alto de `screen`, pero iOS no pinta por debajo de `innerHeight` (unos 59 pt menos) si el html tiene `overflow: hidden`.
- Ahora va con el remedio de RandomFit: `html.rfo-html{height:auto;min-height:calc(100% + env(safe-area-inset-top))}` y `.rfo-app` fija a los cuatro bordes. Fuera el efecto «medir», `--rfo-alto` y `--rfo-hueco`.
- En ≡ › Acerca de sale una línea de medidas (ventana, pantalla, visible, zona segura, app, documento, icono o navegador). Si la barra vuelve a fallar en un móvil, pedirle una captura de esa línea ANTES de tocar nada.
- Servidor, análisis de Fable (C1): `cuentaGoogle` ahora exige que el token sea de nuestro cliente (`tokeninfo`, aud/azp = `GOOGLE_CLIENT_ID`). Antes valía el token de cualquier web con «Entrar con Google». Copia del anterior en `food.js.bak_c1`.
- El análisis completo de Fable 5.2 (cliente, servidor y mercado) está en `E:/A RdeRandom/RandomClon/tmp_analisis/` (fable_cliente.md, fable_servidor.md, fable_mercado.md).

### Análisis de seguridad, textos raros y accesibilidad (10-12, Food 0.19.0 · Studio 4.87.0)
Informe completo, con cada problema, su gravedad, cómo se probó y cómo quedó: **`manuales/pruebas-randomfood.md`**. Reglas que quedan:
- **Base de datos.** La clave pública de Supabase no tiene ningún permiso sobre `food_*` (migración `food_revocar_anon`), además de RLS sin políticas. Una tabla nueva también se revoca.
- **Contraseñas** (`claveMala` en `food.js`):
  - de 6 a 200 caracteres;
  - fuera las más usadas, las que contienen el propio usuario, un solo carácter repetido y las series;
  - al cambiarla se cierran las demás sesiones.
- **@usuario.**
  - Se normaliza con NFKC (`normUsu`: las letras de convertidor pasan a normales) y solo admite a-z, 0-9, `.` y `_`.
  - Reservados (`USUARIO_RESERVADO`): admin, randomfood, soporte… Solo los pone Manu.
- **Textos** (`limpiarTexto(v, n, multilinea)`; `corto` = una línea, `largo` = con saltos).
  - Se quitan: controles, invisibles, los que dan la vuelta al texto y las uniones ZWJ o etiquetas sueltas.
  - El zalgo se queda en 3 tildes por letra y el braille en blanco pasa a espacio.
  - Se corta sin partir un emoji. Un texto solo de invisibles cuenta como vacío; en el nombre, entonces, se usa el @usuario.
  - Etiquetas: `etiquetaLimpia` (NFKC; letras, números y `_`), y en la app `limpiaEtiqueta` hace lo mismo.
- **Límites.** Pasado el tope, 429 con un mensaje.
  - comentarios: 8 por minuto y 120 por hora;
  - publicaciones nuevas: 30 por hora;
  - ideas: 30 por hora;
  - grupos: 10 al día;
  - cuentas nuevas: 5 por IP y hora;
  - push: 15 por persona y solo de Google, Apple, Mozilla o Microsoft.
- **Avisos de una vez** (`UNA_VEZ`): seguir, solicitudes, invitaciones, «hecho por», unirse, aprobar y admin. Como mucho uno igual cada 12 h por persona y cosa.
- **Fotos.** Inmutables: el PUT sobre una que existe da 409 y la app lo toma como subida. El filtro revisa la grande y la `_p`. Todas llevan `nosniff`.
- **Moderación.**
  - Editar algo en revisión no lo publica.
  - En un grupo con aprobación, si quien edita no es admin y cambia fotos o plato, vuelve a «por aprobar».
  - Al aprobar a mano, sus denuncias quedan resueltas.
  - Una denuncia por persona y publicación, y solo de lo que puedes ver.
- **Errores.** Los de Supabase no llegan a la app (mensaje normal; el detalle, al registro del Worker).
- **Nota a ciegas.** `comida_guardar` y `nota_borrar` no devuelven la media si no tienes tu nota.
- **Interfaz** (`CSS` de `FoodApp.jsx`):
  - `overflow-wrap:anywhere` en todo RandomFood;
  - `unicode-bidi:isolate` en los `span` (nombres en árabe o hebreo);
  - `--text-3` = #8E8E96, que da 4,5:1 o más;
  - aro de foco con `:focus-visible`.
  - La nota de cada persona en la tarjeta tiene `aria-label` y 32 px de alto.
- **Pruebas para repetir:** `Herramientas/playwright/pruebas/textos_raros.mjs` y `accesibilidad.mjs` (WebKit, 393×852).

### Registro sin chips de filtro (10-12, Food 0.19.1 · Studio 4.87.1)
- Él: «vamos a quitar… lo de top, me falta mi nota, subidas por mí… los grupos y los usuarios… y los hashtags… vamos a dejar lo de todo, casa, bar, calle, súper… y debajo… 4 comidas, media, fotos, mapa… los filtros solo se van a poder elegir desde arriba a la derecha (lo último, mejor nota, peor nota, lo primero)… no necesitamos más filtros por ahora».
- `Registro`: se fue la fila `.rfo-filtros` y su lógica (los `top`, `sinMi`, `mias`, `grupo`, `persona`, `etiqueta` que quedaran guardados en `rfo_filtros` ya no filtran). Quedan el buscador, el dado, el orden, los tipos y la línea «N comidas · media · Fotos/Mapa».
- El desplegable del orden ahora lleva `appearance: none` y una flecha propia: en WebKit el del sistema salía blanco y no se leía. Prueba: `pruebas/registro_filtros.mjs`.

### Seguir tu propio grupo (10-12, Food 0.18.3 · Studio 4.86.3)
- Él: «los miembros de un grupo también deben poder seguir a ese grupo… a mí ahora no me sale la opción de seguir a mi grupo».
- `grupo_seguir`: un miembro sigue directo (aceptado), también en los privados. `entrar` ya no borra el seguimiento: si lo seguía o lo había pedido, queda aceptado.
- App: en la ficha de tu grupo, debajo de miembros/seguidores, botón «Seguir el grupo» / «Siguiendo» (`SeguirMiGrupo`); sus fotos salen en «Siguiendo». Prueba: `pruebas/seguir_mi_grupo.mjs`.

### «Hecho por» en el súper y «Siguiendo» escrito (10-12, Food 0.18.1 · Studio 4.86.1)
- Él: «en supermercado también tiene que poner hecho por, que sea opcional… a lo mejor es algo que se ha comprado en el supermercado, pero está hecho por». El campo «¿Quién lo ha hecho?» sale en Casa y en Súper (`subir.jsx`, `falsa.js` y `food.js › guardar`, que antes lo borraba si no era casa).
- Él: «si ya lo sigues… que salga ya siguiendo, pero que el siguiendo no sea un botón, que sea ya escrito… si lo quieres dejar de seguir, te tendrás que meter en su perfil». `SeguirRapido`: solo «Seguir» es botón; «Siguiendo» y «Pedido» son texto gris. Ahora también sale en quien ya seguías al cargar. `comidas` devuelve `pedidos` (cuentas privadas que he pedido seguir) para que salga «Pedido» y no otra vez «Seguir».
- 0.18.2 (4.86.2): él: «el siguiendo ponerlo un poquito más separado para que tenga el mismo margen… del nombre hasta el punto y del punto a siguiendo… simetría y orden». El punto lleva 6 px a cada lado y «Seguir»/«Siguiendo» no tienen relleno (medido: 6 y 6). En las de grupo también: «subido por @x · Seguir · Ayer».

### Grupos privados como cuentas y «Seguir» en las tarjetas (10-12, Food 0.18.0 · Studio 4.86.0)
- Él: «que se pueda solicitar seguir a grupos, que los grupos sean como cuentas… Una cosa es seguir un grupo para verlo… y otra cosa es unirte… si es privado… sale que es privado, la media y la foto de perfil del grupo… los miembros que hay y los seguidores… y no se muestra nada más».
- Base de datos: `food_grupo_seguidores.aceptado` (por defecto true). En un grupo público seguir es directo; en uno privado queda `aceptado=false` hasta que lo acepte quien puede aceptar gente (admins, o todos si el permiso «aceptar» es «todos»).
- Servidor (`food.js`): `grupo_seguir` (privado → solicitud + aviso `grupo_seguir_pide`), nueva `grupo_seguidor_responder {id, usuario_id, si}` (aviso `grupo_seguir_ok`). Solo cuentan/ven los aceptados (`contexto.sigoGrupos`, `seguidoresDeGrupos`, `puedeVer`, `gVer` de `comidas`). `grupo_info` devuelve `cerrado` (privado y ni dentro ni seguidor aceptado): sin miembros ni creador, con `n_miembros`, `seguidores`, `media` (de sus platos publicados) y solo las caras del icono. `grupos_buscar` lista TODOS los grupos (también los de solo invitación) y de los cerrados solo el número. Al pasar a público, las solicitudes pendientes quedan aceptadas; al pasar a privado los seguidores se quedan. Al entrar en el grupo deja de ser seguidor (`entrar`). Las pendientes suman en `seguir_pendientes` (campana) y salen en `avisos.seguir_grupo`.
- App: ficha `GrupoAjeno` con la caja «Este grupo es privado», cifras miembros/seguidores/media y botón Seguir / Pedir seguir / Pedido · Cancelar / Siguiendo. «Descubrir grupos» abre la ficha al tocar el grupo. Campana › Por responder › «Quieren seguir tus grupos» (Aceptar / Rechazar).
- «Seguir» en las tarjetas (`feed.jsx › SeguirRapido`): él: «a la gente que no sigas y te salgan en para ti, al lado del nombre tiene que salir seguir… le das y automáticamente lo sigas». Sale junto al nombre (o junto a «subido por @x» en las de grupo) solo si al cargar no lo seguías; un toque sigue (o «Pedido» si la cuenta es privada) y todas sus tarjetas cambian a la vez (`Inicio › seguidos`).
- Etiquetar dónde y quién lo hizo: él pensaba que faltaba, pero ya se puede (sitio «Casa» + «Hecho por» otra persona). Nada que cambiar.
- Probado: `pruebas/grupo_privado.mjs` y `pruebas/seguir_feed.mjs` (WebKit, simulador); en el servidor real, `grupos_buscar`, `grupo_info`, `comidas` y `avisos` con un usuario de prueba (borrado). No se probó `grupo_seguir` en real para no mandar avisos a nadie.

### El color del pelo en todos los peinados (10-12, Food 0.17.3 · Studio 4.85.3)
- Él: «los pelos no se cambian de color… mi madre se ha puesto un pelo que es negro y se lo quiere poner rubio… debes de hacer que se puedan cambiar todos los pelos de color».
- Causa: en Open Peeps el «Pelo» (`headContrastColor`) solo pinta los peinados que traen su zona de color aparte. En 32 (long, afro, medium1, bun…) el pelo es negro macizo en el MISMO trazo que los contornos.
- Arreglo (`avatar.jsx › pintarPelo`, lista `PELO_NEGRO`): encima de la cabeza va una copia de lo negro con un filtro SVG: `feMorphology` encoge 8 (se borran las líneas finas) y agranda 5, y se rellena con el color. Queda el pelo de color con un borde negro de 3. Con el color más oscuro (2c1b18) no se pone capa.
- Fuera: hatHip (sombrero) e hijab (no son pelo); noHair1/2, turban y bear no tienen pelo que pintar.
- Trampas: el `<svg>` de DiceBear lleva `fill="none"`, así que los trazos copiados sin `fill` (afro, buns, flatTopLong, shaved1 van dentro de `<g fill="#000">`) necesitan `fill="#000"` en la capa. La zona del filtro tiene que ser grande (x/y -600, 1900): con 800 quedaba una franja negra a la izquierda en los pelos largos.
- Comprobado en WebKit: los 32 en negro, rubio y morado, y en la app (perfil y editor).

### Instalar en Android (10-12, Food 0.17.2 · Studio 4.85.2)
- Él: «en Android, al darle a instalar, sale la ventana… perfecto, pero… luego no aparece en el móvil».
- Lo que se miró: Chrome (Edge con CDP `Page.getInstallabilityErrors`, `Herramientas/playwright/pruebas/instalable.mjs <url>`) no ve ningún fallo en el manifiesto; el botón solo abre la ventana de Chrome (`aviso.prompt()`), lo demás lo hace Android.
- Arreglado: `"id": "./food.html"` se resolvía a `manugrraa.github.io/food.html` (fuera de /random-studio/). Ahora `"id": "/random-studio/food.html"` (lo que recomienda Chrome). `food.webmanifest` es un archivo fijo en la raíz del repo, no lo crea publicar.mjs. Al cambiar el id, un RandomFood ya instalado en Android cuenta como otra app.
- Al aceptar «Instalar», ya no dice «Instalada» al momento: explica que tarda unos segundos, que puede quedar solo entre todas las apps (deslizar hacia arriba) y el permiso de Xiaomi/Redmi/POCO (Chrome › Otros permisos › «Accesos directos en pantalla de inicio»).
- Ojo: RandomFood, RandomStudio, RandomFit y RandomCash comparten scope `/random-studio/`. No se ha cambiado (el login de Google vuelve a index.html y, con un scope propio, se saldría de la app). Si en un móvil con otra de ellas instalada falla, mirar esto.
- Sin probar en un Android de verdad: si sigue sin salir, preguntar marca y modelo y si aparece entre todas las apps.

### Usuario y contraseña, logo en la entrada y «Para ti» que cambia (10-12, Food 0.17.0 · Studio 4.85.0)
- **Entrar sin Google** (él: «que se puedan registrar con… su nombre de usuario y… una contraseña sin usar Google… habrá gente que le cueste con Google… esas credenciales se le podrán guardar en el móvil»).
  - Pantalla de entrar (`entrada.jsx › ConClave`): «Entrar» / «Crear cuenta», usuario y contraseña (con «Ver»), y debajo «Entrar con Google» y el código de 8 letras.
  - Es un `<form>` de verdad con `autocomplete` `username` / `current-password` / `new-password`: el iPhone (Llavero) ofrece guardarla al enviar y la rellena sola después, también en el icono de la pantalla de inicio. En Android, además, `navigator.credentials.store(PasswordCredential)`.
  - El usuario para entrar ES su @usuario (`food_usuarios.usuario`): si lo cambia en el perfil, entra con el nuevo. Contraseña de 6 o más.
  - Al crearla: id `c…`, sin correo, «pendiente» (alguien la acepta, igual que con Google). Pasa por «Tu perfil» (nombre + avatar) porque aún no tiene avatar (`!u.avatar` solo para ids `c…`).
  - Servidor (`food.js`): acciones sin sesión `registro` y `entrar`; con sesión `clave_poner {clave, actual}` y `sesion_cerrar`; `yo` dice `con_clave`. Huella PBKDF2-SHA256 100.000 vueltas con sal (`lib/credenciales.js`, lo mismo que el MDM) en `food_credenciales`; 5 fallos seguidos bloquean ese usuario 15 min.
  - Sesión propia `rfs_…` que no caduca hasta «Cerrar sesión» (que la borra en el servidor). En `food_sesiones` solo va su SHA-256. La llave del icono y el código de 8 letras también valen con ella (al canjearlos se crea otra sesión).
  - ≡ › **Usuario y contraseña** (`ajustes.jsx › PonerClave`): una cuenta de Google se pone contraseña y entra de las dos maneras; si ya tenía, pide la de ahora.
  - En Admin › cuentas, las de usuario y contraseña salen como «Con usuario y contraseña» (no tienen correo).
- **Logo nuevo en todas partes** (él: «el logo nuevo tienes que aplicarlo en todas las partes que fuese anteriormente visible… la pantalla de iniciar sesión o registrarte… Muy importante»): la pantalla de entrar tenía todavía el cuadro rojo con el tenedor viejo. Ahora `LogoMarca` en entrar, «pendiente/sin acceso», «Tu perfil» (pequeño, junto a RandomFood) y ≡ › Acerca de. La pantalla de carga y los iconos ya lo tenían.
- **«Para ti» con lo reciente primero y otro orden al actualizar** (él: «darle prioridad a las cosas que se han subido más recientemente… si le das a actualizar… te debe enseñar otra cosa diferente»). `paraTi()` en food.js (y copia en falsa.js):
  - frescura 30 % (la mitad cada 2 días) + 0,12 si es de las últimas 24 h y no la has abierto; afinidad 26 %, calidad 12 %, interés 10 %, cercanía 8 %, azar 14 %.
  - El azar sale de la **tirada** que manda el móvil (`comidas {tirada, antes}`): nueva al abrir la app, al tirar para actualizar y al volver tras 10 min fuera. Con la misma tirada el orden no cambia (un me gusta recarga sin que salte todo).
  - `antes` = las 8 que estaban arriba: las 3 primeras ×0,5 (y sin el plus de novedad), de la 4.ª a la 8.ª ×0,85. Así arriba sale otra cosa en cada actualización y lo nuevo vuelve en la siguiente.
  - Probado con 8 publicaciones (pruebas/parati.mjs): misma tirada = mismo orden; cada actualización cambia la primera (c1 → c2 → c7) y lo más nuevo sigue cerca de arriba.
- **(0.17.1) Arreglo «Supabase 400… timestamp with time zone: ""»** (su captura en Inicio): mandé la lista de «Para ti» como `antes`, que en `comidas` YA era la fecha para cargar más (`creado=lt.`). Ahora se llama `arriba`, y el servidor solo usa `antes` como fecha si es texto (los móviles con la 0.17.0 dejan de fallar sin actualizar). Ojo al añadir parámetros a `comidas`: mirar antes qué nombres usa. El mock no hace la paginación, por eso no saltó en las pruebas.
- **Mock**: `?foodfalsa=1&entrada=1` enseña la pantalla de entrar (sin eso, entra directo como siempre). Pruebas en WebKit: `login.mjs` (crear, perfil, pendiente, contraseña mala, volver a entrar), `clave_ajustes.mjs`, `parati.mjs`.

### Seguir grupos y quién puntúa (10-12, Food 0.16.0 · Studio 4.84.0)
- **Seguir un grupo** (él: «el grupo solo puede tener seguidores… dos opciones: seguir y unirte»). Solo los públicos. Tabla `food_grupo_seguidores` (grupo_id, usuario_id); acción `grupo_seguir { id, si }`. Seguir = sus fotos salen en «Siguiendo» (`sigo_grupos` en `comidas`); unirse = subir y puntuar (abierto: directo; con solicitud: se pide). Al pasar un grupo a privado se borran sus seguidores. Se ven «N miembros · M seguidores» (`cuantos()` en criterios.js, `Cifras` en FoodApp, `seguidores_grupos` en `comidas`/`grupos`, `seguidores`/`sigo` en `grupo_info` y `grupos_buscar`). En Descubrir y en la ficha de un grupo ajeno, dos botones: Unirme/Pedir unirme y Seguir.
- **¿Quién la puntúa?** (solo en grupos; en el perfil, solo tú). `food_comidas.puntuan` = "yo" | "elegidos" (+ `puntuan_ids`, de los del grupo) | null = todo el grupo. Él eligió: «todos» = solo los del grupo; por defecto, grupo privado → todo el grupo, público → solo yo. `puntuadores()` del servidor manda (notas, «te falta tu nota», avisos «Ponle tu nota» y el recordatorio de las 22:00). Al editar y cerrar quién puntúa se borran las notas de quien ya no puede (la app lo avisa antes).
- **Publicación**: la flecha junto a guardar ya no está; tocar la descripción abre la ficha (sin descripción, «Ver la publicación completa»). El @ y los #hashtags siguen yendo a lo suyo.
- **Visor de fotos**: X blanca arriba a la DERECHA (él: «la gente suele ser diestra… el pulgar»), el contador a la izquierda. El visor va por portal a `body` (dentro de la tarjeta un padre podía encerrar el `fixed`).
- **(0.16.1) Arreglo del súper en el iPhone**: al elegir, el cuadro con «Cambiar» aparece donde estaba el botón y el click que llega justo después caía en «Cambiar» y lo deshacía. Ahora los chips y «Poner» usan `toque()` y «Cambiar» no hace caso los primeros 600 ms tras elegir (`elegidoEn` en `BuscarSitio`). Probado con toques en WebKit (pruebas/super_tap.mjs y super_dbg.mjs en Herramientas/playwright).
- **Súper**: solo el nombre del súper (él: «da igual de qué Mercadona sea… no quiero poner la ubicación»): chips (`SUPERS`, con Deza y El Jamón) o escribirlo; sin buscar en el mapa ni «Estoy aquí». En bar y calle el sitio es opcional.

### «Súper» y dónde se sube (10-12, Food 0.15.0 · Studio 4.83.0)
- **Tipo «super»** (él: «te la has comido en casa, pero la has comprado en un supermercado, como Mercadona… podrás seleccionar el supermercado»). En `TIPOS` (criterios.js) y en el servidor (`TIPOS` de food.js); cuenta la calidad-precio como bar y calle. Al subir: chips con las cadenas (`SUPERS`: Mercadona, Lidl, Carrefour…), buscar la tienda o «Estoy aquí» (`sitiosCerca(lat, lon, "super")`: tiendas de comida a 400 m en OpenStreetMap). Las ideas también pueden ser de súper («Comprarla»). El filtro de Registro va sin iconos para que quepan los 5.
- **¿Dónde la subes?** Por defecto «Mi perfil» (antes, el último grupo usado). Él: «que en los grupos… salga de otro color, del color del grupo y con… la foto de perfil de grupo… que se puedan diferenciar». `Destino` (subir.jsx): Mi perfil en blanco con tu avatar; cada grupo con su color siempre (más fuerte y con ✓ si está elegido) y su `IconoGrupo`.

### Estilo «Mezcla» (10-12, Food 0.14.0 · Studio 4.82.0)
Él eligió en `food-estilos.html` una mezcla del de antes y el «Cristal» (estilo 8 de esa página, que sigue siendo la referencia). Sus correcciones: barra de abajo opaca al 100 %, el + dentro de la barra en medio y centrado (nunca subido), la pestaña activa iluminada ENTERA (icono y nombre), interruptor en rojo al activarse, campana centrada en su círculo y las ventanas (avisos, comentarios…) opacas al 100 %.
- CSS en `FoodApp.jsx` (`CSS`): fondo con un leve resplandor arriba, cabecera de cristal, `.rfo-campana`, `.rfo-pestanas` (Para ti / Siguiendo), `.rfo-abajo` flotante (el botón de subir lleva la clase `subir` y no se ilumina).
- Las ventanas son de `fit/ui.jsx` y van por portal al `body`: el estilo se cambia con `html.rfo-html .rf-ventana{…!important}`, así RandomFit no cambia.
- `ui.jsx`: `Boton` en pastilla (rojo con degradado y filo de luz, «normal» de cristal), `Seg` en pastilla con la opción elegida en cristal blanco, `Chip` de cristal. El icono `campana` se subió 0,6 para que quede centrado.
- Tarjetas del feed: esquinas de 24 y la foto metida 8 px con esquinas de 18.
- **Reglas para el iPhone:** dentro de algo con `backdrop-filter` nada de `filter`, `drop-shadow`, transiciones de transform/opacidad ni `will-change` (WebKit pinta cuadros oscuros detrás de los iconos, su captura del Cristal); sin halos de color, solo sombras negras cortas. El WebKit de Playwright en Windows NO dibuja el desenfoque: lo de cristal se mira en su iPhone.

### Versión propia, etiquetas, compartir con foto, zoom y nota por criterios (10-12, Food 0.13.0 · Studio 4.80.0)
- **Versión propia de RandomFood** (él: «dividiendo las versiones de cada apartado… Random Food… totalmente aparte»). Está en `src/food/version.js` (`HISTORIAL` de la más nueva a la más vieja, `VERSION_FOOD`). Empezó en 0.1.0 (Studio 4.63.0) y sigue las reglas X.Y.Z del Studio: Y = algo nuevo, Z = retoque. ≡ › Acerca de enseña «Versión X», las novedades y «Publicada con RandomStudio …». **En cada entrega de Food: añadir la versión nueva arriba de `HISTORIAL`** (además de subir `package.json` del Studio).
- **Etiquetas (hashtags).** Al subir: chips `#etiqueta`, «Crear» y los `#palabra` del texto se añaden solos (máx. 10, minúsculas, sin espacios: `limpiaEtiqueta` en criterios.js). Tocar una etiqueta (en la ficha, en la tarjeta o en el texto: `TextoConTags`) abre `PaginaEtiqueta` (etiquetas.jsx, evento `rfo-etiqueta`): todas las publicaciones visibles con esa etiqueta, «Top» (me gusta + 2·comentarios + nota) o «Recientes». Servidor: acción `etiqueta` (`etiquetas=cs.{t}`, filtra con `puedeVer` y `publicada`).
- **Fin del feed:** «Ya lo has visto todo» con «Volver arriba».
- **Compartir** (él: «Mira “título” de @usuario en RandomFood… y abajo el enlace… y la imagen de la publicación»). Texto `🍽️ Mira “plato” de @usuario en RandomFood` + `👉 enlace`. El enlace es `https://rderandom-backend.randomstudio.workers.dev/f/<id>` (Worker: `paginaCompartir` en food.js): devuelve una página con `og:title`, `og:description` (sitio) y `og:image` = la 1.ª foto, y redirige a `food.html?abrir=c:<id>`. **Solo enseña foto y título si la publicación es pública** (usuario aprobado y grupo público o usuario no privado); si no, una tarjeta genérica con el logo. La nota no sale en la vista previa.
- **Zoom en las fotos** (visor de la tarjeta y de la ficha): pellizcar hasta x5, doble toque x2,5 y arrastrar con zoom (`ZoomFoto` en feed.jsx, escuchas nativas `passive:false`). Con zoom no se cierra al deslizar ni se pasa de foto.
- **Tocar la nota** abre la hoja con cada nota en tarjeta: quién, «sí o sí», la nota, el desglose por criterios y su comentario.
- **Avisos** arrastrable: hacia arriba pantalla completa, hacia abajo vuelve o se cierra; la X cierra (`Ventana arrastrable` en fit/ui.jsx, compartida con Fit, opcional).
- **Avatar sin costura en iPhone:** `montar()` intercala trazo a trazo la mitad buena y la espejada (máscaras `EJE+402` y `EJE+412`), así la piel nunca queda encima de la camiseta en la línea del centro.
- **Caras del icono de grupo:** hasta 4, con el torso entero (tabla `FOTO` en icono.jsx; 3 = una detrás arriba, 4 = dos y dos). El servidor guarda como mucho 4 semillas.
- **(0.13.1 · 4.81.0) Fotos de grupo en armonía** (él: «distribuir bien los avatares en la foto de perfil… que haya una armonía»). `svgAvatar(a, semilla, true)` da un avatar «largo» (viewBox 704×`LARGO`=1030, el torso sigue hacia abajo) y `IconoGrupo` lo usa: la fila de atrás puede ir más arriba sin enseñar el corte. Tabla `FOTO`: 1 = entero; 2 = lado a lado; 3 = dos detrás y el primero delante en el centro; 4 = dos y dos, la fila de atrás entera por encima de las cabezas de delante. Ninguna cara tapa a otra. Se prueba con `Herramientas/playwright/pruebas/icono_real.mjs` (WebKit, el componente real).
- **Prueba de estilos:** `food-estilos.html` (raíz de random-studio, en Pages) con el actual + 7 estilos (Sello, Cristal, Carta, Neón, Tonal, Revista, Pegatinas) para que él elija. No es parte de la app.

### Modo admin, guardados, Para ti / Siguiendo y pantalla de carga (10-12, 4.79.0)
- **Modo admin** (él: «los admins… una opción, que será la primera, de modo admin… permitirá hacer TODO… y se activará el apartado de Admin en la barra de abajo… desactivado, serán un perfil normal»). Interruptor arriba del todo en ≡ › Ajustes y actividad; solo lo ve una cuenta admin (`yo.admin` = la cuenta, `puedeAdmin`). Se guarda en `localStorage.rfo_modo_admin` y `api()` manda `modo_admin: true` en cada petición. En el servidor `esAdminCuenta` (la cuenta) y `esAdmin = esAdminCuenta && b.modo_admin === true` (los poderes). Con el modo: ve todo (`puedeVer` → true, Inicio sin filtro de visibilidad, perfiles privados abiertos), cambia/archiva/borra publicaciones ajenas (`comida_guardar` con `ajena`: sigue siendo del dueño y en su sitio, sin tocar su nota), borra comentarios, borra grupos (`grupo_borrar`: lo publicado vuelve a su dueño archivado), saca a cualquiera de un grupo y toca al creador, entra en cualquier grupo con `grupoCompleto`, cambia el perfil de otro (`perfil_guardar` con `de`; a otro admin solo Manu), borra cuentas (`admin_borrar_cuenta`, confirmar BORRAR, devuelve las fotos para borrar del R2), quita notas ajenas (`nota_borrar` con `de`). `admin_hacer` exige además el modo. Lo grave queda en `registrar()`. En la app: «Editar (admin)» y «Archivar (admin)» en la ficha, «Editar perfil (admin)» y «Borrar la cuenta (admin)» en el ··· del perfil, caja «Modo admin» en un grupo ajeno y «Borrar el grupo (admin)» en los propios. Sin el modo, Manu es una cuenta normal y no ve la pestaña Admin.
- **Base legal**: `legal.jsx › PoderesAdmin` (lista de poderes) sale en Privacidad y en Términos; ACTUALIZADO = 10-12-2026.
- **Guardados con carpetas y tus me gusta** (`guardados.jsx`; tablas `food_guardados`, `food_carpetas`, `food_carpeta_items`). El marcador guarda en «Todo lo guardado» y sale un aviso con «Guardar en una carpeta» (`ElegirCarpeta`). Lo de una carpeta también está en la general; quitar de guardados lo saca de todas. ≡ › Tu actividad › Guardados (carpetas con mosaico, crear, renombrar, borrar) y › Tus me gusta. Acciones: `guardar`, `carpeta_poner`, `carpetas`, `carpeta_guardar`, `carpeta_borrar`, `guardados`, `mis_megusta`. `vestir` añade `guardada`.
- **Compartir por enlace**: botón avión en cada publicación y «Compartir» en la ficha. `navigator.share` (WhatsApp, Instagram, TikTok…) o copia el enlace. Enlace = `food.html?abrir=c:<id>` sin la llave. Si quien lo abre no tiene sesión, `entrada.jsx` guarda el `abrir` en `sessionStorage.rfo_abrir` y la ficha se abre al entrar. Si no la puede ver: «No existe o no la puedes ver».
- **Inicio: «Para ti» y «Siguiendo»**. Al abrir la app (en frío) siempre Inicio › Para ti (ya no se recuerda la última pestaña; `rfo_vista` ya no se usa). Siguiendo = publicaciones de la gente que sigues, por fecha de subida. Para ti = `paraTi()` en food.js (y copia en falsa.js): 40 % afinidad (etiquetas/tipo/persona contra tu gusto: subes ×1, puntúas ×2 si ≥8 / ×0,5 / ×−1 si <5, me gusta ×3, guardas ×4, abres ×1 o ×2 si repites), 20 % calidad (media con prudencia hacia 7), 15 % interés (log de me gusta + 2·comentarios + 3·guardados), 15 % frescura (la mitad cada 4 días), 10 % cercanía (sigues o tu grupo); lo ya abierto ×0,65; nunca 3 seguidas de la misma persona; 1 de cada 6, descubrimiento fuera de tu gusto. Lo tuyo va detrás, por fecha. Las aperturas se apuntan en `food_vistas` (acción `comida`).
- **«¿Qué comemos hoy?»** ya no está en Inicio: dado dorado en Registro entre el buscador y el orden; abre la ruleta (con su explicación y filtros).
- **Pantalla de carga**: `ui.jsx › PantallaCarga` (logo en medio con latido + RandomFood). La usan `entrada.jsx` (fase cargando) y FoodApp hasta la primera carga (mínimo 0,7 s; máximo 6 s sin conexión). Sin fundido de entrada (si no, parpadea al pasar de una a otra).
- **Logo de la web redondeado** (él: «como logo de página web… el que tiene la forma… de la invitación, con las esquinas redondeadas»): `food-web-32/192/512.png` (transparentes, los hace `marca_food.py`), favicon en `publicar.mjs` e imagen de «Ponla en tu pantalla de inicio». Dentro de la app, `LogoMarca` con el SVG de `logo.js` (sacado de marca_food.html con `--dump-dom`). Los iconos del móvil siguen cuadrados.

### Logo nuevo e imagen de invitación (10-12, 4.78.0)
- Logo: una R blanca con cubiertos sobre el degradado rojo de siempre (#FC6449 → #E2291E). Él eligió la **C1**: el palo de la R es un tenedor y la pata, un cuchillo de mango fino («para que se note más que es un cuchillo»).
- La R va **siempre centrada** (él: «la R céntrala en medio siempre»). Se centra midiendo lo que se ve, píxel a píxel, porque `getBBox` no cuenta el grosor de los trazos y la R salía corrida.
- Invitación (la imagen al compartir el enlace, `food-og.png`, 1200 × 630): la **3A «neón»**. En el centro van el logo, RandomFood, la frase y «Te invitan a probarla». Alrededor hay bolas de nota con luz, en espejo, y también notas malas «para que haya variedad»: 9,6 · 5,4 · 10 · 3,2 · 8,4 · 6,7.
- Todo sale de `tools/marca_food.html`, que se pinta con Chrome sin ventana desde `python tools/marca_food.py`. Ese script escribe `food-512/192/180/maskable-512.png`, `food-og.png` y `build/food.png/.ico`.
  - `?ver=logos` da la hoja de variantes.
  - `?ver=og&logo=C1&inv=3A` da una invitación.
  - Las variantes que no eligió (A, B, C, C2, C3, D, invitaciones 1-4, 3B y 3C) siguen en el html.
  - Bocetos en `RandomStudio\App comida - bocetos\Logo e invitación`.
- En `food.html` la imagen va con `?v=2`: WhatsApp guarda la vista previa por dirección, y sin ese cambio seguiría enseñando la vieja. Si se vuelve a cambiar la imagen, sube el número en `tools/publicar.mjs`.
- Los iconos de la app (`food-512/192/180`, `build/food.png/.ico`) van **cuadrados 1:1, sin redondear**, con el rojo hasta el borde: iPhone, Android y Windows ponen cada uno sus esquinas (él: «en Android las esquinas son diferentes que en iPhone»). El cuadrado con esquinas redondeadas se queda para las imágenes, como la invitación y lo que se haga («me gusta más que un cuadrado»).
- En el iPhone, el icono de la pantalla de inicio no cambia solo: hay que quitarlo y volver a añadirlo desde Safari.

### Raya de los avatares, fijadas y mantener pulsado (10-12, 4.77.0)
- Raya en medio del avatar (él: «tienen como una raya en medio… dependiendo del tamaño se ve más o menos»). En el iPhone (WebKit) cada mitad enmascarada del cuerpo se recorta a píxeles enteros y en el eje quedaba una rendija con el fondo. Ahora la mitad en espejo va debajo y pasa 40 unidades del eje; la mitad buena va encima. Si queda rendija, se ve el espejo, que en el eje es el mismo dibujo (`montar` en `avatar.jsx`).
- Publicaciones fijadas (él: «fijar en la cuadrícula del perfil 3 publicaciones… tuya, personal… y le das a fijar… las puedes reordenar arrastrándolas»).
  - Columna `food_usuarios.fijadas` (text[], 3 como mucho, en su orden). Va en `limpioUsuario` y en `PUBLICO`.
  - Acción `fijar { ids }` con la lista entera: sirve para fijar, quitar y ordenar. Solo comidas tuyas y sin archivar.
  - En la ficha (tuya y publicada): «Fijar en el perfil» / «Quitar del perfil». Con 3 ya fijadas, avisa de que quites una.
  - En «Publicaciones» van primero, con una chincheta. Con 2 o más, «Ordenar fijadas» abre una lista que se ordena arrastrando (`OrdenarFijadas`).
- Mantener pulsado una foto (él: «si mantienes pulsado sobre una imagen… se selecciona la imagen… en vez de abrir una vista previa de cómo es la publicación»).
  - Las imágenes de la app ya no se seleccionan ni ofrecen «Guardar imagen» (`-webkit-touch-callout:none` en `.rfo-app img`).
  - En la cuadrícula del perfil, mantener pulsado enseña un vistazo de la publicación mientras dejas el dedo, como Instagram (`CeldaRejilla` y `Vistazo`). Al soltar se cierra sin abrir la ficha.
- «Agitar para deshacer» del iPhone: lo pone el sistema y una web no lo puede quitar. Se desactiva en Ajustes › Accesibilidad › Tocar › Agitar para deshacer.
- La ficha lleva ahora `key={ficha}` (del análisis de Fable: un «Sí, borrar» se quedaba armado al saltar a otro plato).

### Plato combinado (10-12, 4.76.0)
- Él eligió en combinado.html (variantes A-D): «la B, la de la rueda, pero con notas». Una comida con varias comidas dentro (dos bocadillos, un surtido de sushi, un buffet libre).
- Datos: columna `food_comidas.partes` (jsonb) = `[{ id, titulo, foto }]`, 2 a 12 comidas. `fotos[0]` es la portada; `foto` es el id de una de sus fotos (sin foto propia, usa la portada). Hasta 13 fotos.
- Notas: cada persona sigue teniendo UNA fila en `food_notas`. Sus criterios van en `criterios.partes[idComida]`. La `nota` de la fila es la media de las comidas que puntuó (se puede dejar alguna sin nota: «No la probé»). Así el perfil, el top y la ruleta siguen igual.
- Medias: la de cada comida es la media de todos los que la puntuaron (`partes_media`). La del plato (portada) es la media de las medias de sus comidas.
- Funciones iguales en servidor (`food.js`: `partesLimpias`, `notaFila`, `mediasPartes`, `criteriosPartesLimpios`) y cliente (`criterios.js`: `partesDe`, `notaFila`, `mediasPartes`, `fotosVista`). El simulacro (`falsa.js`) hace lo mismo.
- El servidor manda las notas en el orden en que se pusieron (`creado`). En la lista del inicio, cada nota lleva `partes: { idComida: nota }`.
- Tarjeta del inicio (`CapaCombinado` en `feed.jsx`): en la portada, el título y, pegada debajo, la lista de comidas con su nota. Solo las 3 mejores, y si hay más, la 4.ª difuminada (nombre y nota). La bola lleva la media de todo.
- Al deslizar, los títulos giran como la rueda de la hora del iPhone (el anterior arriba y el siguiente abajo, difuminados) y la bola lleva la nota de esa comida. Va leyendo el desplazamiento del carrusel, sin repintar React.
- Al tocar la bola (`HojaNota`) y en la ficha (`DesgloseCombinado` en `comida.jsx`): una tarjeta por comida con su foto, su nombre y su media. Debajo, la nota de cada uno en el orden en que la puso; la tuya marcada con «Tú». Tocando una nota se ven sus barras (sabor, textura…).
- Subir y editar (`Subir` y `ComidasDelCombinado` en `subir.jsx`): arriba «Un plato / Plato combinado». El nombre sale «Plato combinado» por defecto y se cambia (Buffet libre, Menú del día…).
  - La portada se cambia por otra foto del plato o una nueva.
  - Cada comida lleva su foto (tocar para cambiarla) y su nombre. Se ordenan con flechas o con «Ordenar por nota»: al subir, por tu nota; al editar, por la media. La portada nunca se mueve.
  - Las fotos que ya no usa nadie se quitan solas.
- Mi nota (`NotasPorComida`): cada comida se toca para puntuarla con sus deslizadores. Arriba sale la tuya, la media.
- Pasar un plato normal a combinado (o al revés) borra las notas que ya tenía (no encajan); la app lo avisa antes.
- Una app antigua que no mande `partes` al editar no las toca: así no se pierden las comidas ni sus notas. Copia del servidor anterior en `food.js.bak_combinado`.
- La ubicación va ahora debajo del nombre de usuario, en la cabecera de la tarjeta (él: «debajo del nombre de usuario… y que se pueda pinchar»). Abre el mapa.

### Avatares centrados, «Editar avatar» y notas propias en el perfil (10-12, 4.75.0)
- Avatares (`montar` en `avatar.jsx`). Él: «el torso… está más a la izquierda que a la derecha… situando primero la cabeza en medio y luego… el torso, para que quede centrado». El cuerpo de Open Peeps está de tres cuartos: el cuello en x 398 y los hombros de 65 a 627. Medido píxel a píxel, la cabeza también cae en x ≈ 398.
- Se lleva x 398 al centro y el cuerpo se rehace simétrico: su mitad izquierda y la misma en espejo.
- La unión va con `mask` y no con `clip-path`: el recorte dejaba una raya de piel en el pecho. Va a todos los avatares a la vez, porque se guarda la elección y no el dibujo.
- Fuera «Girar» (él: «no le vamos a dar la opción de girar»). Un `flip` guardado se ignora.
- Editar perfil: arriba, el avatar con un botón «Editar avatar» al lado. Abre otra ventana con el editor (Al azar, galería y pestañas) y «Listo». Se guarda con «Guardar» del perfil.
- Notas en el perfil (`notaSuya` en `Perfil`). Él: «yo le di un 8,3 y la media es un 9… en mi top que salga la nota que yo le doy… al darle a la imagen ya sale la media».
- En la cuadrícula (Publicaciones y Cocinado) y en «Tu top / Su top» va la nota que puso ESA persona; sin nota suya, no hay bola.
- El top se ordena por su nota, entre lo que subió y lo que cocinó. La ficha del plato sigue con la media de todos.

### Barra de abajo pegada al borde y cruz del visor (9-12, 4.74.1)
- Él: «la barra fija de abajo… que se pegue lo más abajo posible, un poquito por encima de la raya del iPhone… el color que no difiera; ahora hay un huecazo… para cada dispositivo».
- Causa: en la app del icono del iPhone (iOS 26) el sistema da a la página menos alto que la pantalla (le resta la barra de estado) y abajo quedaba un hueco de otro color.
- Arreglo (`FoodApp`, efecto «medir»): `.rfo-app` es `position: fixed` arriba con alto `--rfo-alto` (el html y el body siguen al 100 %, para que la página nunca se pueda arrastrar); `--rfo-alto` = alto real. En el iPhone instalado, el de la pantalla (`screen`); en todo lo demás, `innerHeight`. `--rfo-hueco` = lo que falta, y las ventanas (`.rf-fondo-ventana`, también el visor) bajan eso para llegar al borde.
- La barra es de un color sólido (`#0E0E11`, igual que el fondo del `html`) hasta el borde. Sus botones quedan encima de la zona segura: `max(8px, safe-area-inset-bottom − 10px)`. En Android con barra de gestos vale lo mismo (`env()`); sin ella, 8 px.
- Visor de fotos (`Visor` en `feed.jsx`): cruz grande arriba a la izquierda (antes pequeña y semitransparente a la derecha) y contador «2 / 3» a la derecha. Deslizar hacia abajo sigue cerrando.

### El icono entra sin contraseña (9-12, 4.73.0)
- Él: «añadí el marcador a la pantalla de inicio y no salen mis cuentas de Google; tengo que meter el correo y la contraseña» (y sospechaba que en Chrome igual). Causa: en el iPhone la app del icono guarda su sesión aparte del navegador (Safari o Chrome, da igual), y la llave de la 4.70.0 solo se ponía al abrir los pasos de «Ponla en tu pantalla de inicio».
- **Llave automática** (`llaveAutomatica()` en `instalar.jsx`, se arranca en `FoodApp`): en cualquier navegador del iPhone con sesión, la dirección lleva siempre `?llave=…` y se renueva cada 10 min mientras se mira (`anterior` borra la vieja). Así da igual cómo se añada el icono.
- La llave guarda la **IP** de quien la creó (`food_llaves.ip`) y `llave_canjear` solo la acepta desde la misma red (IPv4 exacta o el /64 de una IPv6). Si alguien copia el enlace, en otra conexión no sirve.
- **Código de 8 letras** (sin 0/O/1/I) para cuando falle o para otro móvil: ≡ › «Conectar la app del icono» (`ConectarIcono`, `codigo_crear`, 15 min, un uso, columna `food_llaves.codigo`). En la pantalla de entrar, «Entrar con un código» (`ConCodigo` en `entrada.jsx`; en el icono sale ya abierto) → `codigo_canjear`.
- La sesión que se pasa es la de Google (su refresh token se puede usar en dos sitios a la vez; no rota).
- Android: la app instalada comparte la sesión con Chrome; si aun así pidiera entrar, sirve el código.

### Perfil, menú ≡, base legal, filtro y denuncias (9-12, 4.72.0)
- **Perfil**: dos pestañas, «Publicaciones» (la cuadrícula: solo lo que ha subido esa persona, nunca lo que otros suben a sus grupos) y «Cocinado» (siempre visible: los platos con `hecho_por_id` = esa persona y `hecho_por_ok`, los subiera quien los subiera).
- **Cuenta privada que no sigues**: en vez de cerrarse del todo, enseña lo que ha subido a los grupos que compartís (`perfil_de` en el servidor: `deja()` = no bloqueado y, si está cerrado, `grupo_id` dentro de `ctx.gids`; `falsa.js` lo copia). Si no hay nada compartido, el candado de siempre.
- **Menú ≡** (arriba a la derecha de tu perfil, sustituye a la rueda): `Ajustes` en `ajustes.jsx` es ahora un menú con páginas y «atrás»:
  - Tu cuenta: Editar perfil, Archivo (lo archivado, por aprobar y en revisión; antes era una pestaña del perfil).
  - Configuración: «Configuración y privacidad» (cuenta privada; interacciones: ocultar me gusta y quién comenta; cuentas bloqueadas; avisos; editar perfil; borrar cuenta) y «Ponla en tu pantalla de inicio».
  - Ayuda: Normas, Reportar.
  - Base legal (`src/food/legal.jsx`): Política de privacidad (RGPD/LOPDGDD), Términos de uso, Aviso legal y cookies (LSSI), Acerca de (versión). Responsable: Manu; contacto `rderandom.colaboraciones@gmail.com` (él lo dio para esto). Si cambia qué se guarda o con quién, hay que cambiar estos textos. Edad mínima 14.
  - Cerrar sesión.
- **Filtro de fotos** (`revisarFotos()` en el servidor). Él: «si el filtro falla o tarda, la foto no debe pasar… no debe dar falsos positivos». Ahora:
  - Dos modelos a la vez sobre la foto grande: `@cf/meta/llama-4-scout-17b-16e-instruct` y `@cf/mistralai/mistral-small-3.1-24b-instruct` (Gemma 3 no está permitido en la cuenta). Cada uno contesta JSON con descripción, categoría y confianza.
  - Se para si uno ve algo grave (desnudo, sexual, menores, gore, autolesión) con ≥ 50 %, o violencia, armas, drogas u odio con ≥ 70 %, o si los dos la marcan. «otro» de uno solo no la para (Mistral lo usaba ante comida rara).
  - **Cierra en caso de fallo**: un reintento por modelo; si no hay respuesta clara, tarda más de 25 s o no está la foto, queda en revisión para un admin.
  - Las fotos de las Ideas también pasan el filtro; allí no hay revisión: si no pasa, no se guarda.
  - Calibrado el 9-12 con las 16 fotos reales de R2 y casos de Wikimedia (carne cruda, morcilla, chorizo, ostras, tartar, sashimi, plátano, cerveza, despiece, cuchillo de carnicero): 0 falsos positivos; paradas Venus de Botticelli (desnudo), una Glock (armas) y una foto de porros. 2-4 s por foto.
- **Denunciar** (`Denunciar` en `reportes.jsx`): en la ficha de una publicación ajena y en el «···» de un perfil. Va a `food_reportes` con `tipo = contenido`, `comida_id` y `reportado_id` (columna nueva). Avisa a los admins (`denuncia`, `denuncia_perfil`). Con **3 denunciantes distintos** abiertos, la publicación pasa sola a `moderacion = revisar` y sale en Admin › Fotos.
- «Te faltan N notas» (banner rojo de Inicio): cuenta las publicaciones de tus grupos en las que aún no has puesto tu nota a ciegas, y también lo que has subido tú sin tu nota. Al tocarlo abre la primera.

### Privacidad, seguir y ajustes (9-12, 4.71.0)
- **Perfil público o privado** (`food_usuarios.privado`, por defecto público). Privado: solo te ven quienes aceptes; tu perfil sale cerrado con candado.
- **Seguir** (`food_seguidores`: seguidor, seguido, `aceptado`, `avisar`). Público: entras al momento. Privado: solicitud, que se acepta en la campana › «Por responder». Al pasar a público se aceptan las que esperaban.
- **«Avisarme cuando suba»** al lado de «Seguir» (`seguir_avisar`). En una cuenta pública también te hace seguirle.
- **Ajustes** (desde la 4.72.0, menú ≡ del perfil; ver arriba): privada, ocultar los me gusta (los ve solo el dueño: `likes: null`), quién comenta (todos / seguidores / nadie), cuentas bloqueadas, avisos por tipo (apagados no llegan ni a la campana ni al móvil; lo que espera respuesta sale siempre), pantalla de inicio, normas, reportar, cerrar sesión y borrar cuenta.
- **Bloquear** desde el «···» del perfil (`food_bloqueos`): no ve lo tuyo, se rompe el seguimiento, no comenta ni te avisa.
- **Normas de la comunidad** (`NORMAS` en `ajustes.jsx`; también `?abrir=normas`).
- **Descripción y enlaces** (Editar perfil). La descripción no admite URLs. Enlaces: Instagram, TikTok, YouTube, X, web y teléfono (máx. 6). El servidor los filtra (`enlacesLimpios`): redes por usuario, webs solo `https`, sin acortadores y pasando por el DNS familiar de Cloudflare (si lo bloquea, fuera).
- No hay mensajes privados (decisión de él).

### Quién ve qué (4.71.0, sustituye a «Visibilidad»)
- Ya no se elige foto a foto. Al subir solo se elige **dónde**: «Mi perfil» o uno de tus grupos, y debajo se explica quién la verá.
  - Mi perfil: la ve todo el mundo (perfil público) o tus seguidores (privado).
  - Grupo público: la ve todo el mundo; la puntúa el grupo y los demás dan me gusta y comentan. Grupo privado: solo el grupo.
- `visibilidad` queda derivada (`grupo` si tiene grupo, si no `todos`). «Solo yo» pasa a ser **archivar**.
- Lo no publicado (`archivada`, `aprobada=false`, `moderacion≠ok`) no sale en Inicio; su dueño lo ve en ≡ › Archivo (hasta la 4.71.0, pestaña «Archivadas»).
- La regla está en `puedeVer()` del servidor; `falsa.js` la copia.

### Grupos: visible, acceso, admins y permisos (4.71.0)
- **Visible** (`publico` / `privado`) y **acceso** (`abierto` / `solicitud` / `invitacion`) van por separado. A «Solo invitación» nadie puede pedir entrar.
- **Coronas**: el creador lleva la dorada y no se le puede echar ni quitar; los admins (`food_miembros.rol = admin`) llevan la negra. Si el creador sale, la dorada pasa al admin más antiguo (o al miembro más antiguo).
- **Permisos** (`food_grupos.permisos`, base en `PERMISOS_BASE`): quién publica (todos / con aprobación / solo admins), quién invita, quién acepta solicitudes (por defecto admins), quién apunta ideas, quién cambia nombre e icono. Los admins pueden todo.
- **Aprobación**: con «con aprobación», lo que sube un no-admin queda `aprobada=false`, avisa a los admins y sale en la ficha del grupo y en «Por responder». Si no se aprueba vuelve a su dueño archivada y sin grupo.
- **Icono del grupo** (`src/food/icono.jsx`): 16 dibujos estilo Open Peeps o las caras de la gente del grupo, con variantes y fondos.
- Tocar el grupo en la cabecera de una foto: si estás dentro se abre; si no, su ficha (`grupo_info`) para unirte o pedirlo.

### Inicio estilo Instagram (4.71.0, `src/food/feed.jsx`)
- Cabecera: el grupo (icono y nombre) con «subido por @x» debajo, o la persona si es de su perfil.
- Fotos que se deslizan. Un toque abre el visor a pantalla completa (fondo desenfocado y oscuro; se cierra deslizando hacia abajo). Doble toque da me gusta con el corazón.
- El círculo de la nota abre una hoja con la media, tu nota, tu comentario y el desglose.
- Comentarios desplegables debajo de la tarjeta. «Hecho por @x» se puede tocar. La insignia de verificado sale una vez, junto al @.

### Filtro de fotos con IA (4.71.0; en la 4.72.0 cambia, ver arriba)
- Al subir, `revisarFotos()` pasa cada foto nueva (la pequeña, de R2) por Workers AI (`@cf/meta/llama-4-scout-17b-16e-instruct`, enlace `AI` en `wrangler.toml`) con `PREGUNTA_FILTRO`: desnudos, sexo, gore, violencia… Una persona con un plato en la mano está bien.
- Si la marca: `moderacion=revision`, solo la ve su dueño y llega aviso a los admins de la app. Se revisa en Admin › Fotos: «Está bien, publicar» o «Borrar» (se le avisa y se borran las fotos de R2).
- Si el modelo falla o tarda más de 20 s, la foto pasa (no se bloquea a nadie por un fallo).
- En `falsa.js`, un plato llamado «prueba filtro» simula la parada.

### Avisos nuevos (4.71.0)
like, seguidor, deja_seguir (solo en perfiles públicos), solicitud_seguir, seguir_aceptado, por_aprobar, aprobada, no_aprobada, admin_grupo, moderacion, moderacion_borrada. Cada uno tiene categoría (`CATEGORIA` en el servidor) para poder apagarlo en Ajustes.

### Visibilidad (hasta 4.70.0)
- Al subir hay dos preguntas (4.66.0):
  - **¿Con qué grupo?** «Sin grupo» o uno de tus grupos. El grupo es quien la puntúa.
  - **¿Quién lo ve?** Con grupo: «Solo el grupo» o «Todo el mundo». Sin grupo: «Todo el mundo» o «Solo yo».
- Él: «aunque se suba en el grupo, que esa foto la vea todo el mundo con la nota que le hemos dado entre los dos, pero que nadie más pueda opinar».
  - Se guarda como `grupo_id` + `visibilidad: "todos"`.
  - Los de fuera ven la media y las notas de cada uno. Pueden dar me gusta y comentar, pero no puntuar: `puntuadores()` solo cuenta a quien la subió y al grupo, y `nota_guardar` lo comprueba.
  - En la ficha les sale «La puntúa su grupo».

### Comentarios (4.66.0)
- Él: «a los comentarios se tienen que poder dar me gusta y responder».
- Tablas: `food_comentarios.respuesta_a` y `food_comentario_likes` (`comentario_id`, `usuario_id`).
- Acciones del servidor: `like_comentario { cid, si }` y `comentar { …, respuesta_a }`.
- Las respuestas tienen un solo nivel: responder a una respuesta cuelga del comentario principal.
- «Responder» pone `@usuario ` en la caja con el cursor al final. El foco se da DENTRO del toque, porque si no el iPhone no abre el teclado.
- Borrar un comentario borra también sus respuestas (`on delete cascade`).

### Tirar para actualizar (4.66.0)
- Él: «si arrastras para arriba estando en el tope, se tiene que actualizar».
- Va en `TirarParaActualizar` (`ui.jsx`). Si la página está arriba del todo, tirar unos 110 px recarga las comidas.
- También suma `refresco`, que es la `key` de las pestañas: Perfil, Grupos y Admin se montan de nuevo y vuelven a pedir sus datos.
- No salta con una ventana abierta, ni encima del mapa, ni en cajas de texto.

### Reportes (4.66.0)
- Él: «un apartado en el perfil para añadir quejas, como un reporte». Más adelante también en RandomFit y RandomCash.
- Perfil › «¿Algo no va bien?» › «Reportar un problema». Hay cuatro tipos: Algo falla, Queja, Idea y Otro.
- Debajo salen los tuyos con su estado (Enviado, Visto o Resuelto) y la respuesta del administrador.
- En Admin › Reportes se pueden responder y marcar «Visto», «Resuelto» o «Volver a abrir».
- El número en la pestaña Admin suma las personas que esperan y los reportes abiertos.
- La tabla es `food_reportes`. Hay un tope de 15 reportes por hora y persona. Archivo: `src/food/reportes.jsx`.
- **Para mí:** los fallos que manden se leen en Supabase con `select * from food_reportes where estado <> 'resuelto'`.

### Nota a ciegas: confirmada y también en Ideas (9-12, 4.69.1)
Él pidió (sin saber que ya existía) que «a los del grupo que les quede por poner nota no les salga la nota de los demás, para que no se sugestionen; cuando la pongan, ya la ven». Ya funcionaba (`vestir` › `a_ciegas`: sin media ni notas ajenas). Faltaba **Ideas**: la idea cocinada enseñaba la media del plato; ahora `ideas` devuelve `a_ciegas` y sale «Hecha · te falta tu nota».

### La campana: «Por responder» y «Avisos» (9-12, 4.69.0)
Él: «que los avisos y solicitudes salgan en un registro o en un sitio que no sean amontonadas en la pestaña de inicio. Algo más ordenado».
- Inicio y Grupos ya no llevan tarjetas de solicitudes. Todo está en la campana (`PanelAvisos`), con dos pestañas:
  - **Por responder · N**: por apartados: «Dicen que lo hiciste tú» (etiquetas), «Te invitan a un grupo», «Quieren entrar en tus grupos» y, al final, «Lo que has mandado tú» (lo que pediste, a quién invitaste y las etiquetas que pusiste sin aceptar, con «Cancelar»). Se abre en esta pestaña si hay algo pendiente.
  - **Avisos**: el registro por días (Hoy, Ayer, el día de la semana, la fecha), con los avisos del móvil arriba. Lo que sigue pendiente lleva «Responder en «Por responder»».
- El número rojo de la campana = lo que espera tu respuesta (invitaciones + solicitudes a tus grupos + etiquetas); si no hay nada, los avisos sin leer. `comidas` devuelve `etiquetas_pendientes` y `avisos` devuelve `etiquetas` y `etiquetas_enviadas`. `porResponderDe()` (avisos.jsx) hace la cuenta.
- En Grupos queda solo una línea «Tienes N invitaciones o solicitudes por responder» que abre la campana. Dentro de cada grupo siguen sus solicitudes, que van con ese grupo.

### Hecho por (9-12, 4.68.0)
Él: «que se pueda poner por quién está hecho… el @ del usuario… el pollo lo ha hecho José, que no tiene cuenta; cuando tenga, lo podré etiquetar».
- Solo en comidas **de casa**. Al subir o cambiar: «¿Quién lo ha hecho?» con chips «Yo», la gente del grupo elegido y «Otra persona» (busca una cuenta o pone un nombre suelto: «Poner «José» (aún no tiene cuenta)»).
- Se guarda en `food_comidas.hecho_por_id` (una cuenta) o `hecho_por_nombre` (sin cuenta). Al pasar a bar o calle se borra.
- Se ve encima de la foto en Inicio («Hecho por @claudia»), en la ficha (tarjeta amarilla que lleva a su perfil) y en el perfil de quien lo hizo («Lo que ha cocinado», aparte de «Lo que ha subido»; `perfil_de` devuelve `hechas`).
- Etiquetar a una cuenta le manda un aviso («dice que «plato» lo hiciste tú»). Quien lo cocinó **siempre puede ver ese plato**, aunque sea de un grupo en el que no está o de «Solo yo» (`puedeVer` y el filtro de `comidas`).
- Para etiquetar a José cuando tenga cuenta: quien la subió le da a «Cambiar» en la comida y lo busca en «Otra persona».
- **Hay que aceptar (4.68.1).** Él: «Claudia tiene que aceptar aparecer en esa publicación… primero tiene que aceptarse y luego ya sale». `food_comidas.hecho_por_ok`: etiquetarte a ti mismo = aceptado; a otra cuenta = pendiente (si cambias la comida y sigue la misma persona que ya aceptó, sigue aceptado). Mientras está pendiente no sale en la foto, ni en su perfil, ni lo ve nadie más que quien la subió («Pendiente: falta que @x acepte…» en la ficha) y la persona etiquetada (`vestir` le quita `hecho_por_id` al resto).
- Dónde se acepta: en la campana, pestaña «Por responder» (desde 4.69.0; antes eran tarjetas en Inicio) y en la ficha del plato. Después, en la ficha, «Quitarme» para dejar de salir. Acción `hecho_por_responder { id, si }`; a quien la subió le llega «ha aceptado» (con push) o «no ha querido salir» (sin push). Los nombres sin cuenta (José) salen directamente.

### Avisos, invitaciones y grupos públicos o privados (9-12, 4.67.0)
Él: «que haya notificaciones… cuando alguien del grupo sube una foto… cuando haya que puntuar nota… activar las notificaciones para cuando Claudia suba fotos… no puedas meter a la gente en un grupo sin permiso… grupos públicos o privados… permitir solicitudes o no».
- **La campana** (arriba, con el número de avisos sin leer). Al abrirla se marcan como leídos. Cada aviso lleva a su comida, su grupo o el perfil de quien lo hizo.
- **Qué avisa** (tabla `food_avisos`; también llega push al móvil si lo tiene activado):

| Aviso | A quién |
|---|---|
| Ha subido algo a tu grupo: «Ponle tu nota» | A los del grupo |
| Ha subido algo (que puedes ver) | A quien le dio a «Avisarme cuando suba» en su perfil |
| Te falta tu nota | Cada día a las 22:00, por lo del grupo que lleva más de 2 h sin tu nota (solo una vez por comida) |
| Te invita a un grupo / quiere entrar en tu grupo | Al invitado / a los del grupo |
| Ha entrado / te ha aceptado | Al grupo (menos a quien aceptó) / a quien entra |
| Comentario / respuesta | A quien subió la comida / a quien le respondes |

- **«Avisarme cuando suba»**: botón en el perfil de cada persona (tabla `food_seguir`).
- **Push en el móvil**: la tarjeta «Activa los avisos en este móvil» de la campana. Usa el `sw.js` y las claves VAPID del Studio; las suscripciones van en `food_push` (no en `avisos_subs`). En iPhone solo con la app en la pantalla de inicio. Al tocar el aviso, `sw.js` manda `?abrir=c:<comida>`, `g:<grupo>` o `avisos` a la ventana de RandomFood (o la abre) y `FoodApp` lo abre.
- **Nadie entra en un grupo sin permiso** (tabla `food_solicitudes`, una por persona y grupo):
  - Invitar (al crear el grupo o con «Invitar» en su ficha): le llega una invitación y entra cuando la acepta. `grupo_meter` ahora también invita.
  - Pedir entrar (en «Descubrir grupos»): si el grupo es **público**, entras sin esperar; si es **privado** y admite solicitudes, la acepta cualquiera de dentro.
  - Si alguien ya lo había pedido y le invitas (o al revés), entra sin más: los dos lo quieren.
  - Rechazar o cancelar lo pueden hacer los dos lados.
- **Quién puede entrar** (lo decide quien creó el grupo, o un administrador): Público · Privado que admite solicitudes (lo normal; sale en «Descubrir grupos») · Privado sin solicitudes (no sale en ninguna parte: solo por invitación). Campos `food_grupos.publico` y `solicitudes`. Al pasar a público, quien esperaba entra.
- **Servidor**: `grupo_invitar`, `grupo_pedir`, `solicitud_responder`, `grupos_buscar`, `avisos`, `avisos_leidos`, `avisos_seguir`, `push_clave`, `push_suscribir`, `push_quitar`, `push_probar`, y `recordarNotas()` en el reloj del Worker (`worker.mjs`, el tick de las 21 UTC). `comidas` devuelve además `solicitudes` y `sin_leer`.
- **Probar**: en la simulación, `&como=<nombre>` entra como cualquiera (`claudia`, `luis`, `nuevo`). Hay dos grupos de Luis para descubrir: «Tapeo por Jaén» (público) y «Los del curro» (privado).

### Fotos
- Nunca pasan por Supabase (tiene un tope de 5 GB al mes).
- El móvil las comprime a dos JPEG: 1600 px con calidad 0,82, y 480 px con calidad 0,78.
- Se suben a R2 con un PUT a `/api/food/foto/<id>.jpg` y `<id>_p.jpg`.
- Se sirven públicas con caché de un año. Los ids son aleatorios.

### Sitios
- La búsqueda usa OpenStreetMap (Nominatim) y espera 750 ms después de teclear.
- «Estoy aquí» busca con Overpass los locales a menos de 150 m.
- Cada sitio enlaza a la búsqueda de Google Maps.
- **Elegir un sitio (4.66.0).** Él: «al pulsar a veces se pilla y no se elige bien».
  - Con el teclado abierto, al tocar una opción se cierra el teclado. La ventana (`Ventana` mide `visualViewport`) se recoloca y el click se perdía.
  - Ahora `toque()` (`ui.jsx`) elige al levantar el dedo con `pointerup` y captura del puntero. Su estado va en el propio botón, porque la ventana se repinta entre bajar y levantar el dedo.
  - Al elegir se cancela la búsqueda en marcha y se cierra el teclado.

### Ideas (8-12, 4.64.0)
Platos para cocinar o probar algún día: una captura, el enlace de un reel de Instagram, un sitio.
- **Dónde van.** Las personales salen en tu Perfil («Tus ideas») y solo las ves tú. Las de un grupo salen en la ficha del grupo («Ideas del grupo»): las ve todo el grupo y cualquiera puede cocinarlas.
- **Cómo se apuntan.** Con el «+» de abajo, que ahora pregunta «Subir una comida» o «Apuntar una idea», o con el botón «Apuntar idea» de cada lista.
- **Qué llevan.** Hasta 4 fotos (opcional), el nombre, para qué es (Cocinar, Bar o Calle), el sitio si es fuera, y una descripción. Los enlaces de la descripción se pueden tocar. El botón «Pegar lo copiado» trae lo que tengas copiado.
- **«Cocinar idea»** (o «Ir a probarla» si es de bar o calle). Abre Subir con el nombre, el tipo, el sitio y el grupo ya puestos. Pones la foto de cómo ha quedado y tu nota. La comida guarda `idea_id`, y la idea queda hecha (`comida_id`, `cocinada_por`) con un check y la nota.
- **Si se borra la comida,** la idea vuelve a «Por hacer» (`on delete set null`).
- **Acciones del servidor:** `ideas`, `idea_guardar` e `idea_borrar`. Además, `comida_guardar` acepta `idea_id`.

### Avatares (galería, 4.64.0)
- El editor se abre en «Galería»: 24 caricaturas Open Peeps variadas (`avatarVariado`).
- «Otros» saca 24 nuevas y «Más avatares» añade 24 más, hasta 120.
- Se elige una y se retoca en las demás pestañas (Peinado, Cara, Barba, Gafas, Piel, Pelo, Ropa y Fondo).
- Las rejillas llevan `gridAutoRows: "max-content"`. Sin eso, una rejilla con alto máximo aplasta las filas y las caras se montan.
- **Cabeza siempre en el centro (4.65.2).** Él: «la cabeza siempre tiene que estar centrada, aunque el pelo o los accesorios se salgan del círculo… un poquito más chiquitita».
  - En Open Peeps (lienzo de 704) la cabeza cae a la derecha y abajo.
  - `centrar()` en `svgAvatar` lleva el punto `CABEZA = [428, 372]` (medido a ojo con calvos, afros, sombreros y melenas) al centro y dibuja al 80 % (`ESCALA`).
  - DiceBear solo admite enteros en `scale` y `translateX/Y`, y desplaza después de voltear: con «Girar» el desplazamiento en x va al revés.
  - Vale para todos los avatares (también los ya guardados): solo se guarda la elección, el dibujo se hace al mostrarlo.

### Mapa (fase 3, 4.65.0)
- En Registro, el botón «Fotos | Mapa» (se recuerda en `rfo_filtros.vista`). El mapa usa los mismos filtros que la cuadrícula.
- Hay un pin por sitio. Las comidas del mismo sitio van juntas, y el pin lleva la media y el color de la nota; si hay varias comidas, también un contador.
- Al tocar un pin sale una tarjeta abajo con los platos de ese sitio.
- Las ideas por hacer que tienen sitio salen como bombillas amarillas. El chip «Ideas por probar» las enseña o las oculta.
- «Dónde estoy» centra el mapa en tu posición.
- Las comidas sin sitio (casi siempre las de casa) no salen, y debajo se dice cuántas son.
- Funciona con Leaflet y las teselas de OpenStreetMap, oscurecidas con un filtro CSS (`.rfo-teselas`). Las de CARTO ya piden clave: salía «API KEY REQUIRED».

### ¿Cuánto coincidís? (fase 4, 4.65.0)
En la ficha de cada grupo, por cada pareja de personas, con las comidas que han puntuado los dos:
- **El acuerdo:** cada punto de diferencia media resta un 10 %. Es verde desde el 85 %, naranja desde el 70 % y rojo por debajo.
- **Quién pone más nota.**
- **La comida que más los separó,** si se llevan 1,5 puntos o más.

Se calcula en el móvil con las notas que ya llegan. Las notas a ciegas no cuentan hasta que pones la tuya.

## Probar sin servidor
- `http://localhost:5198/?foodfalsa=1#food` entra como Manu.
- Añade `&como=claudia` para ser Claudia (cuenta privada en la base de prueba), `&como=luis` para Luis, o `&como=nuevo` para alguien que acaba de entrar.
- Los datos se guardan en `localStorage` (`rfo_falsa_db`). Para empezar de cero, borra esa clave.
- La simulación solo se carga en desarrollo y no va en la build. Compruébalo con `grep rfo_falsa_db dist/index.html`, que no debe encontrar nada.

## Lo que hace Manu (una sola vez)
1. Activa R2 en el panel de Cloudflare.
2. Crea el bucket:
   ```powershell
   npx wrangler@4.169.1 r2 bucket create randomfood-fotos
   ```
3. Despliega el Worker (hace falta commit antes; ver 0.21.0):
   ```powershell
   node "E:\A RdeRandom\RandomStudio\rderandom-backend\tools\desplegar.mjs"
   ```
4. Si el OAuth de Google sigue en modo «Testing», añade el correo de Claudia como usuario de prueba.

Ojo: `wrangler.toml` ya lleva el enlace a R2 (`FOOD_FOTOS`), así que cualquier despliegue falla hasta que exista el bucket.

## Ojo con…
- **main.jsx (8-12).** El bloque de `esFood` acabó por error DENTRO del `try` de `esFit` y la app entera se quedó en negro («esFood is not defined»). Cada app aparte lleva su propio `try {} catch {}`.
- **Fechas con hora.** `fechaCorta` mira el día en España: con la fecha de UTC, a las 00:30 salía «Ayer».
- **Editor de avatar.** Pinta decenas de miniaturas en cada toque. `svgAvatar` guarda los dibujos ya hechos (`CACHE`) y las imágenes no llevan `loading="lazy"`, que las hacía parpadear en blanco.

## Siguientes fases (ideas aceptadas en el plan)
- ~~(10-12) Análisis completo de pruebas~~: **hecho en la 0.19.0 (Studio 4.87.0)**. Informe en `manuales/pruebas-randomfood.md`; lo que quedó pendiente está en su apartado «Pendiente».
- **(10-12) EN ESPERA HASTA ENERO DE 2027: RandomFood en App Store y Google Play** (él: «nos vamos a esperar al mes que viene»; se hace autónomo en enero). Tutorial para él en `manuales/publicar-en-tiendas.md` (cuentas a nombre de «Random Verso»; recomendado: cuenta personal ahora y empresa más adelante, dominio propio para el `assetlinks.json` de Android, Capacitor + Codemagic para iPhone desde Windows, 12 probadores × 14 días en Google). Lo técnico lo hago yo cuando él tenga las cuentas.
- Recetas que mejoran con el tiempo (la nota de cada vez).
- (10-12) **Cuentas de restaurante** (él: «para la checklist… iniciar sesión como restaurante… sería increíble»). Un restaurante crea su grupo, la gente sube sus platos y cada uno pone su nota y comentarios, como reseñas. Sin empezar; hay que diseñarlo con él antes. Lo que él fijó el 10-12:
  - Suscripción: **9,99 €/mes, IVA incluido**. Los **100 primeros** restaurantes que se apunten: **4,99 €/mes, IVA incluido**.
  - **Vídeos publicitarios** de los restaurantes dentro de la app (cómo y dónde, por ver).
  - **Su carta**: pueden subir sus platos. **Cada plato cuesta 1 €** (una carta de 30 platos, 30 €).
  - **Servicio de subirles la carta** (se contrata desde la app y nos llega un mensaje a nosotros). Nos mandan por correo su carta o la web de su carta y las imágenes; nosotros la adaptamos y subimos todos los platos. Precio por tamaño de carta: **1-30 platos, 30 €; 31-50, 40 €; 51-70, 50 €; 71 o más, 60 €**.
- ~~(10-12) Plato combinado~~: hecho en la 4.76.0 (ver arriba).
- (10-12) **Tercera pestaña de Inicio: «Restaurantes»** (él, 10-12: «por ubicación… los restaurantes más cercanos… pero no ahora»). Con la ubicación del móvil, los sitios con publicaciones más cerca de ti. Más adelante.

## 0.20.0 (Studio 4.92.0, 10-12) — Archivar y apelar lo que para el filtro de fotos

Él: «la foto se sube y, si no cumple las normas de la comunidad, se archiva automáticamente y te da la opción de apelar…
al apelar nos llega un mensaje a los administradores… no te tiene que dar error al subir nada». Pasó con un rollito de
rabo de toro (el filtro lo vio como algo sexual) y con «no se ha podido verificar la imagen» al apuntar una idea.

- **Nunca hay error por el filtro.** `revisarFotos` devuelve `moderacion`:
  - `parada`: el filtro la marca. Solo la ve quien la subió (como archivada) y le llega el aviso `moderacion_parada` con botón **Apelar**. Los admins NO se enteran todavía.
  - `revisar`: el filtro no pudo mirarla (error, tarda, no la encuentra) o tiene 3 denuncias. Va directa a los admins (aviso `moderacion`), sin molestar a quien la subió.
  - `apelada`: quien la subió ha pulsado Apelar (acción `apelar {id, idea}`). Aviso `apelacion` a los admins.
- **Ideas:** `food_ideas` tiene ahora `moderacion` y `moderacion_motivo` (migración `food_moderacion_apelar`). Antes, si no pasaba, `idea_guardar` daba 422 y no se guardaba. Las paradas o en revisión de otro no salen en «Ideas».
- **Avisos:** `food_avisos.idea_id` (nuevo) para los avisos de ideas. `avisos` devuelve `ideas_info` y `moderacion` de mis comidas, para pintar Apelar o «Apelación enviada» en el propio aviso. Los avisos sin persona (`de_id` nulo) llevan el escudo en vez de una cara.
- **Admin › Fotos** (`admin_revision`): solo `revisar` y `apelada`, comidas e ideas juntas («Idea ·», «Apelada ·»). `admin_revisar {id, si, idea}`: publicar → `ok` y, si estaba apelada, aviso `moderacion_ok` a quien la subió; borrar → como antes (se borra y aviso `moderacion_borrada`).
- **App:** `CajaModeracion` (avisos.jsx) en la ficha de la comida y de la idea (solo quien la subió): «No cumple las normas de la comunidad» + Apelar / «Apelación enviada» / «En revisión». Etiquetas con `nombreModeracion` en el perfil, las ideas y el chip de la ficha. Al subir ya no sale el `alert` del filtro: se abre la ficha, que lo explica.
- **Pruebas:** en la de pruebas, «prueba filtro» en el nombre = parada; «prueba error» = revisar. Prueba WebKit `Herramientas/playwright/pruebas/apelar.mjs` (idea y comida paradas → apelar desde la ficha y desde el aviso → Admin ve las 2 → publicar → aviso de vuelta): todo bien.

## 0.20.1 (Studio 4.92.1, 10-12) — «Tus ideas» en su propia ventana

Él: «no me gusta que haya tanta cosa en el perfil hasta llegar a las publicaciones… que salga lo de tus ideas, pero que al
pulsar te lleve a otra ventana y ahí puedas ver todas las ideas». En el perfil propio, `BotonIdeas` (una fila: «Tus ideas»,
«N por hacer · M hechas», flecha) abre una `Ventana` con el `Ideas` de siempre (filtros, Apuntar idea). La ficha de la
idea y «Nueva idea» se abren encima de esa ventana. (Desde la 0.21.0, las de los grupos también van en su ventana.) Prueba WebKit
`pruebas/perfil_ideas.mjs`: bien.

## 0.21.0 (22-12) — Análisis a fondo y repaso del móvil

**Subir con mala cobertura.** `api.js`: `subirFoto` hace hasta 4 intentos por versión (espera 1,5/4/9 s, o a que vuelva la red) y recuerda lo ya subido. Cada formulario crea un `nuevo_id` (`idPublicacion()`, 12 letras) y el servidor, si ya existe, actualiza esa publicación en vez de crear otra y no repite los avisos. `useFotos` (en `subir.jsx`, también en `ideas.jsx`) lleva las fotos y pregunta antes de cerrar con algo a medias. `leerPrecio` distingue vacío de «no se entiende».

**Enlaces de foto con firma.** El servidor añade `s` a cada foto `{id,w,h}` (`firmarFotos`) y `urlFoto(f, peque)` la pone en `?s=`. Vale de 7 a 14 días. `food_fotos.mjs` responde 403 a una firma mala o caducada.
- **Falta un paso:** `EXIGIR_FIRMA = false` deja pasar los enlaces sin firma, porque la app publicada (0.20.1) aún no firma. Unos días después de publicar la 0.21.0, ponerlo en `true` y desplegar. Hasta entonces, un enlace antiguo sin firma sigue enseñando la foto.
- Toda foto nueva se pinta con `urlFoto(objeto)`, nunca con el id suelto.

**Entrar.** Se guarda el último `yo` (`rfo_yo`) y la app abre con él mientras lo confirma por detrás. Sin red: pantalla «No se ha podido conectar» con Reintentar; la llave del iPhone no se gasta si falla la red. Con la app cerrada del todo y sin red, la página no llega a cargar: eso depende de `sw.js` (común).

**Si algo falla al pintarse.** `SiFalla` (`ui.jsx`): una publicación rara enseña «Esta publicación no se puede enseñar ahora» y el resto sigue; una pestaña, un aviso con «Volver a abrir». Antes se quedaba la app entera en negro.

**Servidor.** Al irse la última persona de un grupo, sus publicaciones se archivan y las ideas pasan a su dueño; al borrar una cuenta, la corona pasa a otra persona, las medias se recalculan y las fotos se borran de R2 (lo hace el servidor, no la app). Lo de alguien rechazado deja de verse (se puede deshacer). Un bloqueado no puede invitarte ni ponerte en «Hecho por».

**Móvil.**
- Los errores de un formulario salen encima de los botones (`Pie`), no al final, donde no se veían.
- `Seg`: ninguna opción se corta («Coci…», «Con aprobac…»). Lleva `minHeight: 48`: sin él, dentro de una ventana se aplasta.
- `.rfo-toque`: agranda la zona de toque sin cambiar el dibujo (Seguir, Responder, Borrar, Para ti, Fotos/Mapa…).
- Grupo: con más de 4 personas salen 3 y «Ver a los N»; las ideas, en una fila que abre su ventana (`BotonIdeas`), como en el perfil.
- Nueva comida: 7 etiquetas y «Ver más». Tarjeta: con 4 o más que puntúan, 2 y «+N».

**Pruebas** (`Herramientas`): servidor en memoria, `pruebas-food/pruebas.mjs` (43); app en WebKit, `playwright/pruebas/ronda_021.mjs` (28), `ronda_021b.mjs` y `movil_food.mjs <carpeta> [ancho alto]`, que recorre las pantallas con capturas y avisa de lo que se sale o es pequeño.

**Desplegar el servidor.** Ahora `rderandom-backend` tiene git local: commit de los archivos propios y `node tools/desplegar.mjs`. Nunca `wrangler deploy` a mano.

## 0.22.0 (22-12) — Subir en la mesa: pantalla propia para el móvil

Él: «que diseñes también todo para móvil, para que sea mucho más fácil de usar». En el móvil (`useMovil()`, `ui.jsx`: menos de 620 px de ancho), «Nueva comida» son dos pasos:
1. **El plato:** foto grande, qué es, dónde se come, sitio y dónde se sube. Lo demás (quién lo ha hecho, día, precio, etiquetas, notas y comentarios) va en «Más detalles», que recogido enseña lo que ya hay puesto. Abajo: «Subir sin nota» y «Poner mi nota».
2. **Tu nota:** los criterios con − y + de 44 px a los lados del deslizador, y la nota final siempre a la vista. Abajo: «Atrás» y «Subir».

- En el PC, y al **cambiar** una publicación, sigue la hoja única de siempre. Los bloques (`bFoto`, `bSitio`…) son los mismos en las dos: un campo nuevo se escribe una vez y se coloca en los dos sitios.
- `faltaAlgo()` dice lo que falta del plato; se mira al pasar a la nota y al subir.
- «Poner mi nota» en la ficha usa los mismos deslizadores.
- Prueba: `BASE=http://localhost:PUERTO node pruebas/mesa.mjs` (tres móviles y PC, 43 comprobaciones).
