# Brutos de un negocio (MDM › Carental…)

Leer antes de tocar `src/brutos.jsx`, `src/brutos_drive.js`, `src/salida_drive.js`, `src/cola_reachit.js`, `electron/brutos.cjs` (terminados, locales-mover) y `electron/cola.cjs`.

## Qué es
- **Empresa** (MDM, id interno `reachit`) con **negocios** (Carental = `reachit-carental`). Viven en la nube (tabla `perfiles`: tipo/padre).
- Se entra con la cuenta de Google de la empresa. **Solo Drive, completo** (`EMPRESA_SCOPES` en `datos.jsx`: openid, email, drive). Nada de YouTube.
- OJO: con `YT_SCOPES` siempre `include_granted_scopes=false`. Con `true`, Google mezcla el `drive.file` que ya se dio y bloquea con «cannot be requested together».

## Brutos desde Drive
- **Elegir carpeta de Drive** = la carpeta del negocio. Cada subcarpeta es una grabación.
- No se baja nada hasta montar.
- El estado (descartes, carpetas de montaje, nombres, carpeta de Drive, **salida**) vive en la nube: `MAIN-<negocio>-brutos`.

## Escribir en Drive (30-11, 4.17.0)
- **Borrar clips:** elegirlos → «🗑 Borrar de Drive».
- **Borrar una grabación:** 🗑 en su cabecera.
- **Borrar o crear carpetas:** en el explorador de carpetas, 🗑 de cada carpeta y «+ Nueva carpeta aquí».
- **Borrar = papelera de Drive** (se recupera 30 días). Nunca hay borrado definitivo.
- Archivos de OTRA cuenta (carpeta compartida): Google solo deja al dueño mandarlos a la papelera; la empresa, si es Editora, los QUITA de la carpeta (`removeParents`) y siguen en el Drive del dueño. Si solo puede ver, sale «que su dueño le dé permiso de Editor». `insufficientFilePermissions` NO es falta de permiso de la sesión (no se vuelve a pedir).
- «☐ Elegir todos (n)» en cada grabación (también plegada) y «☐ Elegir todo (n)» en la barra de filtros: se elige todo y se quitan con un clic los que no.
- Si la sesión solo tiene permiso de lectura, `conDriveCompleto` pregunta y abre Google para dar el permiso de editar. La sesión nueva se guarda en la empresa y en el negocio.

## Dónde acaban los vídeos (tarjeta «Terminados»)
- **💻 Se exportan a…:** la carpeta «Shorts listos» del perfil (`carpetas.cjs`, clave `listos`). Es donde exporta el RandomEditor. «Cambiar carpeta» la elige.
- **☁️ Subirlos a una carpeta de Drive…** (solo negocios): `est.salida = { tipo:"drive", id, nombre, desde }`. También se guarda en este equipo (`rds_salida`).
- `salida_drive.js` (arranca en `main.jsx`) mira cada 60 s y sube solo lo exportado DESPUÉS de `desde`. Lo de antes se sube con «Subir los nuevos».
- Sube con el perfil del negocio puesto en la ventana principal. **SUPERADO en 4.44.0**: sube los de TODOS los negocios de fondo, esté la ventana en el perfil que esté (ver «Montar Carental con la ventana en otro perfil»).
- `terminados-subir` con `destino` sube cada vídeo a **su propia carpeta** dentro de la elegida: `<destino>/<nombre sin «Carental - »>/` (vídeo + miniatura). `drive.rutaCarpetas` acepta `{id}` como primera parte.
- `terminados-detectar` (al elegir la carpeta, en «🔍 Comprobar Drive» y antes de subir):
  - da por subido un vídeo si hay una carpeta con su nombre o un archivo con su nombre;
  - mete en su carpeta lo que quedó suelto;
  - manda a la papelera los sueltos repetidos.
- Prueba sin Drive: `scratchpad/prueba_detectar.js` (saca el handler de brutos.cjs y lo corre con un Drive falso).

## Meter un perfil local en un negocio
- Lápiz de la tarjeta local → «Meter en MDM › Carental» (IPC `locales-mover`).
- El local SUSTITUYE al negocio en este equipo. Lo que tenía el negocio queda en `perfiles/<negocio>.antes-<fecha>`.

## Ver los vídeos sin descargarlos (30-11, 4.18.0)
- **Brutos de Drive:** ▶ (o doble clic) abre el reproductor dentro del Studio. Va en streaming: solo se traen los trozos que se ven; saltar es inmediato y no queda nada en el disco.
- Cómo: `electron/drive_ver.cjs` registra el protocolo `rsdrive://v/<idDeDrive>` y pide a Drive (`alt=media`, con `Range`) con la sesión del perfil. La ventana le pasa el token (`driveVerToken`, IPC `drive-ver-token`) al abrir y cada 10 min (`src/ver_drive.jsx`, componente `VideoDrive`).
- El `<video>` solo se pinta DESPUÉS de pasar el token (si no, la primera petición sale 401 y el vídeo se queda en error).
- Si Drive no lo deja reproducir (recién subido y sin procesar, formato raro), sale el aviso y «Abrirlo en Drive».
- **Terminados:** ▶ en cada fila (o clic en la miniatura) lo reproduce desde el disco.
- Gasta conexión como verlo en Drive (1 min a 1080p ≈ 50-100 MB). No pasa por Supabase.

## La cola de montaje (30-11, 4.22.0)
- **Solo monta el PC marcado como montador** («Que este PC monte la cola»). Antes estaba escondido en «⋯» y las carpetas se quedaban «en cola» para siempre sin avisar. Ahora, si hay carpetas en cola, Brutos enseña arriba quién monta (y hace cuánto dio señales) o «⚠️ ningún PC está montando la cola» con el botón para activarlo.
- El montador apunta en la nube que está vivo (`est.montador = { id, nombre, visto }`, como mucho una escritura cada 10 min por negocio).
- **(4.44.0: ya no espera NADA, ni a Roblox Studio; ver abajo)** **Ya no espera a que no haya NINGUNA historia**: solo si una historia usa Roblox Studio (escena, animatic, render) o se está empaquetando (`studioOcupado()` en historias.cjs). Con el guion o las voces, monta a la vez.
- **4.22.2 (30-11), «le doy a que este PC monte la cola, pero no se monta»**: el montador SÍ cogía las carpetas, pero el clon fallaba en 1 s con «no existe la carpeta». El `carpetas.json` del perfil (el que recibe el clon en `RS_CARPETAS`) se quedó con las rutas del perfil viejo `local-carental` y solo se escribía si no existía; la app dejaba la carpeta en `Perfiles
eachit-carental\_trabajo` y el clon la buscaba en `Perfiles\local-carental\_trabajo`. Ahora `archivoCarpetas()` lo pone al día SIEMPRE con lo que resuelve la app (y una ruta propia del archivo viejo que exista en disco pasa a «elegida», para no perder lo que hay en ella). Regla: **la app y el clon leen las carpetas de un solo sitio**.
- **El error se ve**: `cola.cjs` recoge el `evento: error` del clon (o la última línea de stderr) y lo devuelve; la carpeta queda «Con error: <motivo>» y el registro lo apunta (antes solo «El montaje no acabó»).
- **Aviso de Brutos (4.22.2)**: en el PC montador dice «Este PC monta la cola» y lo que está haciendo al momento; en los demás, quién monta y hace cuánto; además qué se está montando, cuántas hay en cola y, si alguna falló, el motivo y «Volver a ponerlas en cola». Al pulsar «Que este PC monte la cola» mira la cola en el acto (antes, al minuto); latido en la nube cada 5 min (se da por vivo 12 min).
- **Nada se queda «montando»**: si la carpeta la tenía este PC y ya no la monta (la app se cerró o se actualizó a mitad), o lleva más de 3 h, vuelve sola a la cola.
- **4.22.3 (30-11), la cola como RandomHistorias** (él: «cópialo exactamente igual… en Carental solo pondría disponible el portátil… con su barra de progreso… una estimación de cuánto tarda… cuando uno acabe, que empiece el otro»):
  - Panel `src/cola_montaje.jsx` arriba de Brutos (negocios): tarjetas de los EQUIPOS (encendido si dio señales hace <12 min; «Montar aquí» / «Monta <negocio> · quitar», también desde el móvil), EN MARCHA con barra, paso, lo que lleva y lo que queda, ESPERANDO TURNO con orden (⤒ ↑ ↓, por `cola.pedido`), «empieza en» y «tarda unos», QUITAR, FALLARON con el motivo y «Reintentar», y las montadas.
  - En la nube (`-brutos`): `montan` (ids de equipo que montan ESE negocio; sustituye al «Este PC monta la cola» global de localStorage, que solo sirve para migrar), `equipos` (señales cada 5 min de todos los PCs), `tiempos` (los 12 últimos montajes: seg y clips, para estimar), `cola.progreso` {frac, paso, quedan, act} subido cada 20 s.
  - Cada equipo monta UNA carpeta cada vez; dos a la vez solo con dos equipos activados.
  - Progreso: `cola.cjs` reparte la barra por los pasos del clon (bajar 0-5 %, escuchar 5-18, Claude repasa 18-27, fotogramas 27-32, guion 32-58, preparar 58-63, exportar 63-100 con hechos/total).
  - `juntar()`: las carpetas con `cola` las manda la nube (el estado.json del PC se quedaba «montando» y volvía a la nube).
  - El registro de clips bajados vive ahora en los datos del perfil (`AppData\RDeRandom Studio\perfiles\<id>ajados_cola.json`).
- **4.23.1 (30-11), los clips bajados NO se borran al montar** (él: «los clips no se tienen que borrar del ordenador hasta que yo le dé el visto bueno… ahora voy a editar en el RandomEditor y no puedo»). La carpeta montada enseña cuántos clips bajados siguen en el PC y «Visto bueno · borrar sus clips del PC» (IPC `cola-visto-bueno`); «Editar en el RandomEditor» pasa a «Bajar los clips y editar» si faltan (IPC `cola-clips-pc` + `brutos-drive-bajar`, que también los apunta para el visto bueno). Lo de abajo (borrar al acabar) queda SUPERADO.
- **Clips bajados de Drive**: tras un montaje bien hecho se BORRAN del PC los que bajó la cola (apuntados en `trabajo/brutos/bajados_cola.json`); nunca los que ya estaban en el PC; de Drive no se borra nada. Si falla, se quedan para reintentar sin volver a bajar. Ojo: para retocar ese montaje en el RandomEditor harían falta otra vez.
- Brutos muestra por defecto TODOS los clips en su grabación (con «▸ carpeta»): meterlos en una carpeta de montaje NO los mueve en Drive (antes el filtro «sin usar» los escondía y parecía que la grabación desaparecía).
- 4.19.0 dejó la app en negro al abrir una carpeta (`preparando` sin pasar a `DetalleCarpeta`): arreglado.

## Montar Carental con la ventana en otro perfil (4-12, 4.44.0)
Él: «¿puedo montar vídeos de Carental en mi ordenador aunque esté metido en el perfil de RandomHistorias?… lo que más valoro es la velocidad». La torre siempre encendida monta los negocios aunque esté en RandomHistorias.
- **La cola de montaje ya era de todos los negocios** (`cola_reachit.js` `unaVuelta`, cada minuto, con `tokenDeEmpresa(padre)`), estuviera la ventana en el perfil que estuviera.
- **Ya no espera a Roblox Studio** (él: «se pueden montar los de Rental mientras se renderiza en el Roblox Studio. Claro que se puede»): fuera el `studioOcupado` de `cola.cjs` `cola-montar` y el `if (oc.historias)` de la vuelta. Carental no usa Blender ni Roblox; solo comparten CPU con el render.
- **Subida a Drive de fondo de TODOS los negocios** (`salida_drive.js` `subirTodosNegocios`): cada 60 s, para cada negocio con `est.salida` de Drive, llama a `terminados-lista/subir/detectar` con `{ __perfil: <negocio> }` como último argumento (`studioFS.enPerfil`, solo esos 3 canales), con el token de su empresa. Al subir avisa al móvil. «Subir los nuevos» a mano sigue con el perfil puesto.
- **Perfil por petición en el proceso principal** (`electron/perfil_ventana.cjs`): `ipcMain.handle` envuelto con AsyncLocalStorage. Cada petición corre con el perfil de la ventana que la hace (la segunda ventana) o con el de `{ __perfil }`; si no, el de la principal. `carpetas.perfilActivo()` lo mira primero; `perfilPrincipal()` es siempre el de la principal.
- **Montador por equipo y negocio desde el desplegable «Disponible»** (ver randomhistorias.md, «Disponible por perfil y doble ventana»): para un negocio, encenderlo = meter el equipo en `est.montan` (lo mismo que «Montar aquí»), y se puede cambiar desde otro equipo o el móvil (orden `disponible_perfil`).

## Entrar en una empresa con usuario y contraseña (5-12, 4.46.0)
Él: «desde el móvil no me deja meterme en MDM… en añadir cuenta va a poder añadir cuenta con credenciales… automáticamente te saldrá el perfil de MDM con todos los negocios dentro». En el móvil, su Google es el personal y MDM es otra cuenta; además, MDM va a llevar más empresas.

**Cómo funciona:** todo lo de una empresa (el servidor con `puerta` y su Drive) va con la sesión de Google de SU cuenta. Las credenciales son la llave de esa sesión.
- **Crearlas (dentro de la empresa, en un equipo que ya tiene su Google):** Configuración → Negocios → «Entrar con usuario y contraseña» (`CredencialesPanel` en `modulos.jsx`).
  - Usuario de 3 a 30 caracteres (`a-z 0-9 . _ -`). Contraseña de al menos 10 caracteres; la elige él.
  - Manda `accion: "credenciales", que: "poner"` con el `refresh_token` de este equipo.
  - El servidor comprueba que esa sesión es de la cuenta de la empresa (`cuentaDe` = `perfiles.cuenta`) y la guarda cifrada.
  - También se puede cambiar la contraseña o quitarlas. Al crearlas o cambiarlas llega un aviso al móvil.
- **Entrar (cualquier equipo):** pantalla de perfiles → «+» → «Empresa con usuario y contraseña» (`entrarConCredenciales` en `perfiles.jsx`). El «+» ahora abre siempre el menú, también en el móvil.
  - El servidor (`accion: "credenciales_entrar"`) comprueba usuario y contraseña. El equipo, nuevo o ya conocido, queda **aprobado** y con permiso **solo para esa empresa**; sus negocios lo heredan.
  - Devuelve la sesión de Google de la empresa, que se guarda en `perfil:<empresa>:rds_yt_tokens`, igual que al entrar con Google.
  - Un equipo borrado o rechazado olvida su llave y entra como nuevo (`olvidar`).
  - Cada entrada manda un aviso al móvil: «🔑 Entrada en MDM…».

**Seguridad (`rderandom-backend/lib/credenciales.js`, tabla `credenciales_empresa` con RLS y sin políticas):**
- La contraseña solo se guarda como huella: PBKDF2-SHA256 con 100.000 vueltas (el máximo de Cloudflare) y una sal por empresa. Se compara sin atajos.
- La sesión de Google va cifrada con AES-GCM. La llave sale de `SUPABASE_SERVICE_KEY` y `GOOGLE_CLIENT_SECRET`: quien solo vea la base de datos no puede usarla.
- Con 5 fallos seguidos, el usuario queda bloqueado 15 min y llega un aviso. Cada fallo cuenta como rechazo de la IP: 15 en 10 min la bloquean (`demasiadosRechazos`).
- Para echar a un equipo: Administración → Equipos → Rechazar, y cambiar la contraseña. Ese equipo se queda con la sesión de Google que recibió (como cualquiera que entra con Google); para cortarla del todo, hay que quitar el acceso de la app en la cuenta de Google de la empresa.
- Si la sesión guardada caduca («invalid_grant»), entrar responde «La sesión de Google de MDM caducó: vuelve a guardar las credenciales desde un PC que tenga MDM abierta».

**Probado (5-12):**
- En node: la huella (contraseña buena y mala), cifrar y descifrar, y el formato del usuario.
- En el servidor desplegado: usuario que no existe → «Usuario o contraseña incorrectos»; «credenciales» sin Google → «Falta la sesión de Google».
- En vite: el menú del «+», el formulario y el error en pantalla.
- Sin probar: la entrada buena de verdad. Necesita que Manu cree antes las credenciales desde MDM.

## Ver los vídeos de Drive desde el móvil (5-12, 4.46.1)
Él: «desde el móvil los vídeos en Drive no se pueden ver; pone "Esta versión no puede ver vídeos de Drive"… desde el ordenador sí cargan».
- **Causa:** el reproductor de Brutos (`ver_drive.jsx`) solo sabía ver en streaming con el proceso principal de Electron (`rsdrive://`, `electron/drive_ver.cjs`). Un `<video>` en la web no puede mandar la sesión de Google a Drive.
- **Ahora, en la web:**
  1. `enlaceWeb` pide al servidor `accion: "ver_drive"` (con la puerta de siempre y `X-Perfil` del negocio).
  2. El servidor devuelve un enlace de ESE vídeo con la sesión cifrada (AES-GCM, la misma llave de `lib/credenciales.js`). Caduca en 55 min.
  3. `/api/drive/ver` (en `cloudflare/worker.mjs`, aparte del adaptador) lo trae de Drive a trozos: pasa la cabecera `Range` y devuelve 206 con `Content-Range`. No se baja entero, y el `<video>` del iPhone puede saltar.
- El escritorio sigue igual (`rsdrive://`).
- **Probado:** el servidor desplegado rechaza un enlace roto (403) y pedir el enlace sin la sesión de Google. Ver un vídeo de verdad en el móvil lo comprueba él.

## Montar en cualquier equipo: el paquete «clon» (5-12, 4.47.1)
Él mandó 4 carpetas a la cola con «Disponible» puesto solo en el Ordenador, y las 4 fallaron con «python: can't open file 'E:\A RdeRandom\RandomClon\clon.py'». El montaje (`clon.py brutosmontar` → `clon/concesionario.py`) solo existía en el portátil.
- **El paquete** (`electron/clonkit.cjs`) viaja como el kit de RandomHistorias. Va por Drive de la cuenta de RandomHistorias, en `RandomStudio/RandomHistorias/_Base/clon.tgz`.
  - Lleva el código del clon (`clon.py`, `config_clon.py`, `perfil_carpetas.py`, `clon/`), `Biblioteca/Fuentes` y `Biblioteca/SFX/Carental`.
  - Lleva también las canciones de Carental: las de `INICIO_MUSICA`/`MUSICA_COMO` y las que salieron en sus proyectos del RandomEditor (11, unos 62 MB).
  - Y los Logos de cada perfil, en `Recursos/<perfil>/Logos` (los que están junto a su carpeta de brutos). En total, unos 72 MB.
  - NO va dentro de la app: las versiones se reparten por Supabase, que tiene cuota de tráfico.
- **Cómo se reparte:**
  - El portátil, origen porque tiene `E:\A RdeRandom\RandomClon\clon.py` Y la marca `.origen_kit` del kit de RandomHistorias, lo sube cuando cambia la huella. La huella va por contenido en el código y por tamaño en lo demás.
  - **(4.47.2) Ojo:** en 4.47.1 el origen era «quien tenga clon.py». El Ordenador, al instalar el paquete en su `E:\A RdeRandom\RandomClon`, pasó a ser «origen» y resubió a Drive su versión (45 MB, incompleta: le faltaban canciones). Ahora el origen exige también `.origen_kit` (`origenClon()` en `historias.cjs`), y los demás bajan la subida más reciente (`clonVivo.fecha`).
  - Los demás equipos lo instalan en cuanto ven uno nuevo (`historias.cjs` → `base-estado/base-subir/base-instalar` con `cual: "clon"`; `src/remoto.js` → `igualarBase`). No esperan a que acabe una historia, pero sí a un montaje.
  - El servidor (`api/remoto.js`) pasa `clonVivo` entre equipos.
- **(4.47.3) Las actualizaciones esperan al montaje.** Antes, la actualización automática (`src/actualizar.jsx`) solo esperaba a las tareas de RandomHistorias, y cortaba a medias el montaje de una carpeta de brutos.
  - Ahora `instalar()` y su espera también miran `colaOcupada().montando` (`montajeBrutos()`).
  - Mientras espera, `window.__rsActualizacionEsperando` hace que `cola_reachit.js` no empiece otra carpeta.
  - Si algo se cortara de todos modos, la carpeta «montando» de este equipo vuelve sola a la cola al arrancar.
- **Dónde se instala:** en `E:\A RdeRandom\RandomClon`. Si el equipo no tiene el disco E:, va en sus datos (`userData/RandomClon`).
- **Al montar** (`electron/cola.cjs`):
  - Usa `clonkit.clonDir()`.
  - Si la Biblioteca del perfil no tiene los SFX de Carental, apunta la del paquete con un RS_CARPETAS derivado. Si «trabajo», «editados» o «resultados» están en un disco que no existe, usa unos en los datos del equipo.
  - Pasa `--recursos` con los Logos del paquete si junto a los brutos de ese equipo no hay.
  - Antes de montar, comprueba las librerías de Python (numpy, pillow, faster-whisper, opencv) y, si falta alguna, la instala con pip una vez.
- **Reparto:**
  - Un equipo sin el montaje ya no coge carpetas (`cola-ocupada` → `puede`): se las quedan los demás disponibles.
  - Con varios disponibles, cada uno coge la siguiente de la cola, una a la vez.
  - Las que fallaron por «can't open file … clon.py» vuelven solas a la cola cuando el equipo ya tiene el montaje.
- **Probado en el portátil:**
  - El paquete se prepara bien: 93 archivos, 72 MB.
  - Desde una copia del paquete, el clon importa `concesionario`, `random_editor`, `subtitulos`, `cara`, `agente` y `color`, con la fuente, los SFX y las 11 canciones en su sitio.
  - Sin probar: la instalación en el Ordenador y un montaje allí. Necesitan que el Ordenador tenga la 4.47.1.

## Claude en el montaje y la sesión de Google de la empresa (6-12, 4.47.4)
**Las 4 carpetas fallaron en el Ordenador con «[WinError 2] El sistema no puede encontrar el archivo especificado».**
- Pasaba en el paso de Claude («Claude decide el montaje»): `clon/agente.py` buscaba `claude` en el PATH, y en el Ordenador Claude Code no está ahí (viene con la app de escritorio de Claude).
- Ahora `cola.cjs` le pasa `CLAUDE_EXE` = `claude.cjs` `exeClaude()` (el mismo que usa RandomHistorias) y `agente.py` lo usa primero.
- Si aun así falta, el error lo dice claro («No encuentro Claude Code en este equipo»).
- El error de la cola lleva delante el paso en que falló (`enMarcha.paso`).
- El cambio de `agente.py` viaja en el paquete «clon»: el portátil lo sube solo y el Ordenador lo instala.

**Desde el móvil, MDM y Carental pedían «volver a entrar con Google», y con su cuenta daba error.**
- El botón del aviso (`Principal.jsx` `connectGoogle`) pedía los permisos de YouTube (`ytStartAuth`). El servidor lo tomaba como el CANAL de esa cuenta: el perfil «manugrraa», rechazado el 5-12.
- Ahora, en una empresa o un negocio (`brutos_drive.js` `reconectarEmpresa`):
  1. Sin pasar por Google: `/api/acceso` `empresa_sesion` da la sesión que la empresa guardó con sus credenciales. Hace falta un equipo aprobado con permiso para la empresa o el negocio. Se intenta SOLA una vez cuando la sincronización dice que la sesión caducó.
  2. Si esa también caducó: Google con Drive (`EMPRESA_SCOPES`, `state=rs_empresa_rec`). `empresa_reconectar` comprueba que la cuenta elegida es la de la empresa (`perfiles.cuenta`); si no lo es, dice qué cuenta eligió.
     - Si lo es y la empresa tiene credenciales, esa sesión nueva sustituye a la guardada y vuelve a valer para todos los equipos.
  - La sesión se guarda en la empresa y en el negocio.
- En la web, la vuelta de Google la termina `terminarReconexionEmpresa()` al cargar `Principal`.

**4.111.0 (12-12): «Nube sin conectar» en Telepizza Jaén y Carental, otra vez.** Él: «no hay cuenta de Google de MDM… me conecto con [su cuenta] y no vale para absolutamente nada».
- Causas:
  - La recuperación automática solo saltaba con «caduc».
  - Si el negocio NO tenía sesión, o la que tenía era de OTRA cuenta (el servidor responde 403 «Esta cuenta de Google no tiene un perfil aprobado»), el aviso se quedaba para siempre.
  - `entrarEnPerfil` solo copiaba la sesión de la empresa si el negocio no tenía ninguna.
  - `guardarSesionEmpresa` solo la guardaba en el perfil abierto y en la empresa.
- Ahora:
  - `datos.jsx` `cloudToken`: en una empresa o un negocio (`tipoPerfil`), si no hay sesión o no se puede renovar, llama al recuperador (`fijarRecuperadorEmpresa`, que pone `brutos_drive.js` con `reconectarEmpresa({soloGuardada:true})`) y lo vuelve a intentar. Como mucho una vez por minuto.
  - `cloudLoad` / `cloudFecha` / `cloudSave` (`conEmpresa`): si el servidor responde 403 de cuenta ajena, recuperan la sesión y repiten la petición.
  - `guardarSesionEmpresa` la guarda en la empresa y en TODOS sus negocios (`perfil_estado.js` `negociosDe`).
  - `entrarEnPerfil` copia la de la empresa también si es más nueva (`expires_at`) que la del negocio.
  - El aviso, en una empresa, ya no pide «la cuenta de Google del canal». Explica que se usa la sesión de la empresa y el botón es «Reconectar la empresa». La recuperación automática salta también con «perfil aprobado».
- Si vuelve a caducar cada semana, es la app de Google Cloud en modo «Testing» (permisos de 7 días). Se arregla pasándola a «In production»; eso lo hace él.

**4.112.0 (12-12): el botón del aviso no funcionaba en el iPhone; Configuración › Cuenta › Reconectar, sí.** Él: «que ponga eso en el mensaje, que me ha costado la vida adivinarlo».
- En el registro, a las 19:00 del Móvil (web) solo aparece una «sesión de la empresa» correcta, seguida de una recarga. El intento anterior con el botón del aviso no llegó al servidor: fue a Google, y en el iPhone la vuelta de Google no llega a la app.
- `reconectarEmpresa` ya solo manda a Google si el servidor responde `caducada` o `sinGuardada`. Cualquier otro fallo se muestra con un mensaje y se puede reintentar.
- El aviso (`avisoEmpresa` en Principal.jsx) sale con todo fallo que no sea de red (`ERROR_DE_RED`). Dice: «Toca "Reconectar la empresa" (es lo mismo que Configuración › Cuenta › Reconectar)…».
- `datos.jsx` `cuentaAjena`: en una empresa, cualquier 401/403 que no sea del equipo (baneado, olvidado, desconocido), o un 502 «sesión de Google», recupera la sesión y repite la petición.
- **(4.47.5) El paquete lleva también todos los scripts sueltos de la raíz del clon** (`42_renderizar_sin_capcut.py`, `recortar.py`… unos 880 KB) y `glosario.txt`. El clon los carga con `rutas.modulo` / `rutas.script`. Sin ellos, «Coches a la carta BMW GT» falló en el Ordenador al preparar el vídeo («No such file … 42_renderizar_sin_capcut.py»).
  - Comprobado en el portátil con una copia que solo tenía lo del paquete: cargan concesionario, random_editor, montaje, subtitulos, agente, brutos, cara y los scripts 42, recortar, 39 y 41.
- **(4.47.6) La cola se refresca sola.** Él: «¿y por qué no sale en el portátil? En el móvil sale bien».
  - `brutos.jsx` leía el estado del negocio solo al abrir Brutos. En el portátil la cola se quedaba congelada: el Ordenador salía «apagado, visto hace 14 min» y había montadas que seguían «esperando turno».
  - Ahora se vuelve a leer de la nube cada 20 s mientras se ve, y al volver a la ventana o a la pestaña.
  - Solo lee (~14 KB) y no sube nada, para no gastar la cuota de Supabase.
- **(4.47.7) El proyecto montado viaja por Drive al equipo que lo edita** (`electron/proyecto_viaje.cjs`). Él: «los vídeos montados de Carental en el ordenador al darle a bajar clips y editar, no salen bien en el RandomEditor».
  - Causa: el proyecto (JSON del RandomEditor) solo existía en el equipo que montó. «Editar» abría por nombre uno de ESTE PC: en el portátil, un «Carental - Black Friday» viejo del 29-11, con otros clips ya borrados, así que salía en negro.
  - El montador, al acabar, sube el proyecto a Drive en `RandomStudio/<negocio> - .Proyectos/<id carpeta>.json`, con `_origen` (sus carpetas, clon y recursos). La cola apunta `resultado.proyecto_drive {id, md5, fecha}`.
    - Los ya montados antes de la 4.47.7 los sube el montador en la siguiente vuelta de la cola.
  - Al dar a «Editar» en un equipo que NO es `cola.montador`, `red-traer-proyecto` hace esto:
    1. Baja el proyecto.
    2. Cambia cada raíz del otro equipo por la de este (bruto, biblioteca, trabajo, listos, clon, recursos). Si un clip no casa, lo busca por su ruta relativa.
    3. Rehace la voz mejorada (`redvozproc`, mismos ajustes). Si no puede, quita la voz mejorada de ese clip y suena con su audio original, nunca mudo.
    4. Lo guarda sin pisar ninguno de aquí: «Nombre (2)» si ya existe.
  - El registro está en `<datos del perfil>/proyectos_traidos.json`. La siguiente vez abre la copia de aquí, con sus retoques. Un montaje nuevo solo la pisa si no la había tocado.
  - Si el proyecto aún no está en Drive (el montador apagado o sin la 4.47.7), avisa en vez de abrir otro.
  - Probado en el portátil con dos proyectos reales disfrazados con rutas de otro equipo: vuelven idénticos. La voz se rehace y, sin el clip, se quita.
  - Falta aún: «Ver vídeo» y «Abrir carpeta» de un vídeo montado en otro equipo apuntan al mp4 de ESE equipo.

- **9-12 (solo servidor), «en el móvil: la sesión de Google caducó / No se pudo completar el inicio de sesión con Google» en Carental/MDM**:
  desde la 4.12.0 `firmar()` (src/seguridad.js) añade `X-Perfil` a todas las peticiones firmadas de un perfil de empresa
  o de negocio. `/api/auth/exchange`, `/api/auth/refresh` y `/api/youtube/upload` (también `cloudflare/youtube_upload.mjs`)
  no lo tenían en su `Access-Control-Allow-Headers`, así que en la web del móvil el navegador cortaba la petición en la
  comprobación previa: el registro del Worker muestra el OPTIONS 204 sin el POST. El PC no lo nota porque Electron no
  aplica CORS. Por eso el móvil nunca renovaba la sesión y tampoco podía volver a entrar. Ahora las tres rutas usan
  `CABECERAS` de `lib/seguridad.js`. Cualquier cabecera nueva va SIEMPRE en `CABECERAS` y nunca en listas propias.

## Ordenar los perfiles y los negocios (10-12, 4.96.0)
- Él: «los perfiles del Random Studio y también los de MDM Studio… entrar en modo edición y arrastrarlos para poner uno
  delante de otro». En la pantalla de perfiles, «Ordenar perfiles» (dentro de una empresa, «Ordenar negocios»), solo en
  equipos administradores: las tarjetas tiemblan y se arrastran con el ratón o el dedo (`src/arrastre.js`); «Hecho» sale.
- Cada vez que se suelta una tarjeta que ha cambiado de sitio se guarda. Las cuentas y los negocios van a la nube: accion
  `orden` de `/api/acceso` (equipo dueño o admin con permiso para todos; o todo cuentas, o los negocios de UNA empresa) que
  escribe `perfiles.orden`; `perfilesDe` ordena las cuentas por `orden` (los negocios ya iban por `orden`). Es el mismo
  orden en todos los equipos y en MDM Studio (`negocios_ordenar` escribe la misma columna).
- Los perfiles locales y la tarjeta Manu solo existen en este equipo: su sitio va en `localStorage › rs_orden_perfiles`
  (la lista entera tal como se dejó; `conOrdenLocal` los mete en su posición entre las cuentas).
- Para probarla sin servidor: `vite` con `?diseno=1&perfiles=1` (`src/perfiles_falsa.js`).

## Montajes por pasos y su vídeo en Drive (13-12, 4.114.0)
Él: «no permite subir al Drive los vídeos… no puedo ver los vídeos que ya están subidos… sale carpeta y pone todo montado. Y no sé qué vídeos están hechos y cuáles faltan… qué está subido y qué falta por subir».

**Por qué no subía:**
- `terminados-detectar` daba un vídeo por subido con que en Drive hubiera una carpeta o un archivo con su NOMBRE.
- Así, un vídeo retocado y vuelto a exportar nunca volvía a subir.
- Tampoco subía uno nuevo que se llamaba como otro viejo: «Coches Black Friday» exporta `Black Friday.mp4`, y ya había un «Black Friday» del 29-11 en AA Terminados.
- Ahora solo cuenta si en Drive está ESE archivo con el MISMO tamaño. Lo que se dio por subido solo por el nombre (`detectado`) se vuelve a mirar.

**Cada carpeta de montaje es un vídeo con su paso** (`src/montajes_drive.js`, `pasoDe`): Sin montar → En cola → Por revisar → Revisado (subiendo) → Subido → Publicado.
- **Montado:** el equipo que TIENE el vídeo lo sube a `RandomStudio/<negocio> - .Por revisar/<carpeta>/`, con su miniatura si la hay. Así se ve («▶ Ver», en streaming desde Drive) en el móvil y en otro PC.
  - «El suyo» es el `resultado.mp4` del montaje o, en otro equipo, uno con el mismo nombre exportado DESPUÉS de `cola.terminado`. Uno viejo con el mismo nombre es otro vídeo.
- **«Revisado»:** desde cualquier sitio, también el móvil; está en la tarjeta y dentro de la carpeta. Un PC lo MUEVE a `<salida>/<carpeta>/`, es decir, a la carpeta de terminados elegida (AA Terminados), sin volver a subirlo. Eso es «Subido».
  - En MDM Studio pasa a «Revisado» y luego a «Subido».
  - «Deshacer revisado» funciona mientras no se haya movido.
- **Retocado y exportado otra vez** (otro tamaño, más nuevo): se vuelve a subir y sustituye la copia de Drive. Drive guarda la anterior en su historial. Si estaba en «Por revisar» y ya está revisado, va directo a los terminados y la copia vieja va a la papelera.
- **Lo de antes de la 4.114.0:** si en los terminados ya está ese archivo con el mismo tamaño, en una carpeta con el nombre de la carpeta o del vídeo, se da por revisado y subido sin tocar nada.
- **MDM Studio manda:** si allí el vídeo está revisado, subido o publicado, aquí cuenta como revisado. Con «publicado» sale «Publicado». Viene de `studio_fases` de `/api/mdm` (`fasesMdm` en `studio_puente.js`), consultado cada 5 min.
- En la nube, en cada carpeta:
  - `video { id, mini, carpeta, tam, mtime, archivo, en: "revisar"|"terminados", fecha, equipo }`
  - `revisado` (fecha)
  - `subido` (fecha)
  - `mdm_fase`
- **Quién lo hace:** la vuelta de la cola de cada PC (`cola_reachit.js` → `sincronizarMontajes`), cada minuto, antes de montar. Sube como mucho 2 vídeos por vuelta.
  - IPC `montajes-drive` (`electron/brutos.cjs`, por `enPerfil`), con tres acciones: `subir`, `buscar` y `mover`.
- **La subida suelta de «Terminados»** (`salida_drive.js`, y la tarjeta, que en un negocio se llama «Otros vídeos exportados») ya NO toca los vídeos de las carpetas de montaje (`mp4sDeNegocio`). Antes, el «Black Friday» nuevo habría pisado al viejo.
- **Pantalla:**
  - En el móvil, las pestañas son Brutos · Montajes · Cola.
  - Filtros con su número: Todas · Sin montar · En cola · Por revisar · Por subir · Subidos.
  - Primero sale lo que le toca a él (por revisar, con error, sin montar) y lo subido va al final.
  - En los ya montados no sale la tira de clips.
- **Para probar sin servidor:** `vite` con `?diseno=1&brutos=1` (`src/brutos_falsa.js`). Tiene siete montajes, uno en cada paso.
- **(4.114.1) Detectar lo ya subido sin tener el vídeo.** Él marcó los 7 como revisados desde el móvil: «tienes que detectar los que ya están subidos… el único que queda por subir era uno».
  - En la 4.114.0 solo se reconocía lo subido si ESE equipo tenía el vídeo y pesaba igual. Los 3 que montó el portátil (apagado) se habrían quedado en «Por subir».
  - Ahora `buscar` también vale sin el vídeo, desde cualquier equipo. Cuenta si, en una carpeta de los terminados con el nombre de la carpeta, del vídeo o del título, está su archivo subido DESPUÉS del montaje (`modifiedTime` ≥ `cola.terminado`, 1 min de margen) o con el mismo tamaño que el de aquí.
  - Una carpeta se busca como mucho una vez cada 10 min por equipo, hasta encontrarla. Lo encontrado no avisa al móvil, pero sí pasa a «Subido» en MDM.
  - Si luego se retoca, se vuelve a subir a SU carpeta de los terminados (`[{ id: video.carpeta }]`), no a una nueva con el nombre de la carpeta de montaje.
  - Mientras ningún equipo lo tenga, la tarjeta dice «lo sube <equipo que lo montó> cuando esté encendido».

## Brutos de RDeRandom, en local (15-12, 4.120.0)

Él: «me hace falta en producción un apartado de brutos… exactamente lo mismo que en Carental… en vez de ser en Drive va a
ser en un local». Solo en el PC (`soloPC`): Producción › Brutos aparece en RDeRandom.

- **Carpeta**: la clave nueva `grabaciones` de `electron/carpetas.cjs` («Brutos (grabaciones)», en Configuración › Carpetas).
  En RDeRandom vale `E:\A RdeRandom\Vídeos RDR\Sin Editar`, con sus subcarpetas por temática (se listan recursivas:
  «Roblox / RIVALS / Brutos / Mejora Recompensa»). En los demás perfiles `resolver()` la iguala a `bruto`, así que Carental
  no cambia. **No se tocó `bruto`**: en RDeRandom es la de Directos (`clon/directos.py` copia ahí cada VOD).
  Electron usa `brutosDe(c)` (`grabaciones || bruto`) en brutos.cjs, cola.cjs y movil.cjs; Python, `brutos.raiz()`, que solo
  la usa si el carpetas.json del perfil la trae (`perfil_carpetas.py` tiene su valor por defecto para la terminal).
- **Borrar**: «🗑 A la papelera» con brutos elegidos, o la 🗑 de la cabecera de una carpeta. Va a la **Papelera de Windows**
  (`brutos-local-papelera` → `shell.trashItem`), nunca un borrado definitivo, y solo dentro de la carpeta de brutos.
- **Cola en local**: «Mandar a montar» deja la carpeta «en cola»; con Brutos abierto, este PC monta las que estén en cola de
  una en una por orden de pedido (efecto en `brutos.jsx`). No hay cola de la nube: los brutos no están en Drive.
- **El montaje** (`clon/rdr_vertical.py`; `clon.py brutosmontar` lo elige cuando `--perfil` es RDeRandom). Edición sencilla:
  1. «Principal»: cada bruto entero, en orden (sin afinar cortes).
  2. «Cámara» encima: el mismo bruto, mudo, con su máscara «Cam 01» de «Tus máscaras» (predefinidos.json; si no hay ninguna
     que empiece por «Cam», la franja de arriba de 738 px). Para hacer zoom a la cámara basta con escalar ese clip.
  3. Subtítulos palabra a palabra (Whisper large-v3 + Claude corrige) con el centro en la línea cámara/juego (y≈0.23).
  4. Música por tono: Claude lee lo que dice y la energía del audio (dB por segundo) y parte el vídeo; como mucho una parte
     cada 30 s y ninguna de menos de 12 s. Cada parte, una canción de ese ánimo de `musica_clasificada.json`, sin repetir
     las de los últimos montajes de RDeRandom; volumen medido, 8 LU bajo lo que suena.
  5. Exporta a `Editados\RDeRandom\<Título>\<Título>.mp4` y el proyecto queda en el RandomEditor («RDeRandom - <Título>»).
  Prueba del 15-12 (dos Shorts ya hechos como brutos, 31 s): ~1 min de Whisper + Claude y ~4,5 min de exportación.
- **Cortes con sentido (17-12, sin versión: es del clon).** Él: «tienes que editar el vídeo. Hacer los cortes, poner la
  música… no quiero efectos de sonido ni nada. Cortes, música y subtítulos. Los cortes que tengan sentido». En
  `rdr_vertical.py`, entre los subtítulos y la música, Claude lee lo que dice (por frases, con su tiempo), los silencios
  de su voz y la energía por segundo, y devuelve los tramos a QUITAR: aire, tomas falsas y frases repetidas (se queda la
  buena), ratos muertos y el arranque hasta lo que engancha. `validar_cortes`: nunca a mitad de palabra (respiro de hasta
  0,1 s), nunca un tramo con más del 30 % de segundos por encima de -14 dB (acción: se queda), nada de menos de 0,35 s, y
  si quedaran menos de 3 s, sin cortes. `recortar_pista` aplica los MISMOS cortes a la Cámara y a la Principal (siguen
  siendo el mismo bruto, uno encima de otro); los subtítulos se recolocan palabra a palabra (`subs_recortados`) y la
  energía también, y la música se elige ya sobre el vídeo cortado. Pista SFX vacía: sin efectos de sonido. El proyecto
  guarda `rderandom.cortes` (quitados con su porqué y los que no se cortaron por acción) y las notas dicen cuántos.
  Prueba (17-12, «Mi PRIMERA PARTIDA», 4:26, sin exportar): 16 cortes, 266 → 213 s, combates enteros; ~2 min de Whisper +
  Claude (los cortes, 25 s y 0,5 $ en total con la música).
- **Mi copia y sus correcciones (17-12).** Él: «que te quedes con una copia de lo que tú has montado… que pesen poquito…
  cuando yo lo rectifique, que se guarde también… y luego yo te diga compara, para que aprendas». `clon/aprendizaje.py`:
  al acabar el montaje, `_trabajo/aprendizaje/<perfil>/<proyecto>/maggi.json.gz` (solo el JSON del proyecto, ~13 KB).
  Cada vez que él exporta ese proyecto desde el RandomEditor (`random_editor.exportar`, el proyecto tal como llega) y ha
  cambiado, `suyo_<fecha>.json.gz`; también antes de que volver a montar la carpeta pise el proyecto. «Compara» =
  `python clon.py aprender comparar "<proyecto>"` (sin nombre, el último; `aprender lista`): cortes (lo que él quitó de
  más o devolvió, en segundos del bruto), aspecto de la Cámara y la Principal (escala, máscara…), subtítulos cambiados,
  música y pistas nuevas (textos, SFX…). Lo deja también en `comparacion.md` de esa carpeta. Lo aprendido se pasa a
  reglas del montaje.

## Clasificar solos los clips nuevos (18-12, 4.155.0, MDM Studio 0.14.0)
Él: «hoy miro los clips que suben, los agrupo por vídeo y los meto en las carpetas de montar… quiero que lo haga el sistema
y yo solo revise… mi sentido común para ti son matemáticas y reglas: la hora de grabación, los planos, y ver y leer los
vídeos». Y: «no, reviso yo antes» → las carpetas que hace NO se mandan a montar solas.

- **Encender**: tarjeta «Clasificar los clips solos» en Brutos del negocio (`est.clasificar = { on, desde }`). Solo
  clasifica clips subidos DESPUÉS de encenderlo (`desde`), para no rehacer los días viejos. Para un día concreto,
  «Clasificar ahora» en la cabecera de la grabación (`est.clasificar.pedir[día]`, el día viejo incluido).
- **Quién**: el equipo que monta el negocio (`est.montan`), en su vuelta de la cola (`cola_reachit.js` `clasificarNuevos`,
  mira Drive cada 3 min), antes de montar y nunca a la vez que un montaje (`cola.cjs` `clasificando`). Con todo apagado, espera.
- **Cuándo**: un día se clasifica cuando lleva 20 min sin clips nuevos (`ESPERA_SUBIDA`); se suben de golpe.
- **Nuevos** = ni en una carpeta, ni descartados, ni ya clasificados (`est.clasificados` rel → `{carpeta}` o `{sin}`): un clip
  que él saca de una carpeta no vuelve a entrar solo.
- **Cómo** (`RandomClon/clon/clasificar.py`, `clon.py clasificar ENTRADA SALIDA`; viaja en el paquete «clon»):
  1. IPC `cola-clasificar` baja de Drive los nuevos y los de las carpetas de ese día aún sin mandar a montar (apuntados en
     `bajados_cola.json`; los que quedan sin carpeta se borran del PC al acabar).
  2. Por clip (caché en `<trabajo>/brutos/clasificar`, por nombre+tamaño): hora de grabación
     (`com.apple.quicktime.creationdate`), duración, cámara (giro +90 delantera / -90 trasera), lo que dice (Whisper
     large-v3) y 3 fotogramas. El GPS no sirve: todo se graba en el concesionario.
  3. Matemáticas: huecos entre tomas y parecido de planos (histograma HSV + miniatura en grises); una hoja con los
     fotogramas de todos los clips.
  4. Claude (el modelo de los brutos, Opus) lee la tabla, las transcripciones y la hoja, con sus carpetas de otros días de
     ejemplo, y devuelve carpetas (nombre como los suyos, clips en orden, por qué). Puede añadir clips nuevos a una carpeta
     de ese día que aún no se mandó a montar (`id_existente`). Lo que no encaja, «sin carpeta» (no se descarta nada).
  5. La ventana lo apunta en la nube en UNA escritura (`auto: { fecha, por_que, equipo, anadidos }` en cada carpeta) y avisa
     al móvil. Si falla, `est.clasificar.error` y se reintenta ese día a los 30 min.
- **Revisar**: la carpeta sale con «· hecha sola» (el porqué al pasar el ratón); los clips sin carpeta, «sin carpeta».
  Elegir clips y pulsar una carpeta los MUEVE si estaban en otra aún sin mandar a montar («→ nombre»); salen hasta 14
  carpetas (antes 6, y solo añadía).
- **Prueba a ciegas (18-12)** con los 29 clips de Carental que había en el portátil (5-12 y 14-12); de ejemplo, solo las
  carpetas de los OTROS días: 94 % y 100 % de clips bien colocados (1 a mover: IMG_1377, juntado con el otro BMW 418d),
  igual en dos pasadas; por la hora sola, 76 % y 67 %. 0,2-0,4 $ por día. Sin probar: los clips que él descartó o no usó
  (no estaban en el PC) y una vuelta real del montador.

## Programador de subidas (18-12, 4.156.0, MDM Studio 0.15.0)
Él: «si los vídeos soy capaz de editárselos todos en el mismo día… para no subírselos todos a la vez y que el tío diga
"ha tardado poco, le voy a pedir más"… que no se suban automáticamente cuando lo haya revisado y que yo indique el día y
la hora… así le digo "ya está subido", como si lo acabase de editar ese día».
- «Revisado» ya NO pasa el vídeo a los terminados (el Drive del cliente). Pasa a **«Revisado · programado»** y se abre
  el día y la hora (por defecto, mañana a las 10:00). Sin hora, se queda ahí («Sin programar: no se sube hasta que
  elijas cuándo»). «Cambiar» la mueve; «Subir ya» = ahora.
- **«Repartir las subidas»** (con 2 o más revisados sin hora): la primera a una fecha y luego una cada 2/4/6/8/12 h, cada
  día o cada 2 días, en el orden en que se revisaron.
- Campo `subir_en` (ISO) en la carpeta. `montajes_drive.js` `listoParaSubir(c)`: revisado y `subir_en` ya pasado. Lo
  revisado ANTES de esta versión sin `subir_en` (`revisado` < 18-12 16:00 UTC) se sube como antes.
- Lo mueve cualquier equipo encendido en su vuelta de la cola (cada minuto). Si a esa hora están todos apagados, se sube
  en cuanto se encienda uno. Al subir llega el aviso al móvil «Subido a Drive», para escribirle al cliente.
- Lo de «Por revisar» (la copia en `RandomStudio/<negocio> - .Por revisar`, solo de MDM) no cambia: se sigue subiendo al
  montar para verlo desde el móvil.
- Si el revisado llega desde MDM Studio, también espera su hora (sale «Sin programar» en Brutos).
- Filtro «Por subir» = programados + subiendo.

### 4.157.0 (MDM Studio 0.15.1): blindado contra equipos sin actualizar, y los sueltos también
- Lo que pasó: a las 16:31 del 18-12 él marcó «Range Rover» y el Portátil, con un Studio sin el programador, lo subió a
  los 25 s. Las versiones viejas suben todo lo que tenga `revisado`.
- Ahora, en un negocio, «Revisado» guarda **`aprobado`** (no `revisado`). `revisado` lo pone la propia subida cuando llega
  su hora. Ningún equipo viejo ve nada que subir. `revisadoYa(c)` = `revisado || aprobado`.
- Revisado desde MDM Studio (fase «revisado») → `aprobado` (se programa en Brutos). Ya no se manda «revisado» a MDM al
  pulsar el botón: MDM pasa a «subido» cuando se sube.
- **Otros vídeos exportados** (sueltos, los que no son de una carpeta de montaje): ya NO se suben solos al exportarlos.
  Cada uno: «Programar» (día y hora), «Cambiar» y «Subir ya». La hora vive en el almacén del perfil del equipo que lo
  exportó (`rds_salida_prog`, `salida_drive.js` `progLeer/progPoner`), porque el vídeo solo está en ese disco; la
  subida de fondo (`subirNegocio`, cada minuto) sube solo lo que ya tiene su hora cumplida. «Subir los N nuevos» sigue
  siendo a mano.

## Editar desde Drive: clips de quita y pon (21-12, 4.167.0)
Él: «al editar los vídeos de las empresas que están en el Drive se ponen todos los clips en el panel de clips, pero no carga
ninguno… quizás debes descargártelos temporalmente y cuando suba el vídeo exportado al Drive que se borren los clips de mi
almacenamiento».
- **Por qué no cargaban.** Con los brutos en Drive, `raiz` en Brutos es el rótulo «Drive · <carpeta>» (para enseñarlo), y
  `clipsDeCarpeta` montaba las rutas con él: «Drive · …\Diciembre 14\IMG_1794.MOV». Los clips sí se bajaban, a la carpeta
  de brutos del perfil en el PC (`brutosDe(carpetasDe())`, en Carental «E:\A Trabajos\Carental La Carlota\Recursos\Brutos»).
  Ahora Brutos guarda aparte `raizPc` (la de `brutosEstado()`) y las rutas del editor salen de ella.
- **«Editar en el RandomEditor»** mira en ese momento (no al abrir la carpeta) si faltan clips en el PC, y si faltan los baja
  de Drive antes de abrir el editor.
- **Se borran al subir.** Cuando ESTE equipo sube a Drive el vídeo de una carpeta (montado, o retocado y vuelto a exportar),
  la carpeta se apunta (`apuntarLimpieza`, localStorage `rs_limpiar_clips`) y en la vuelta de la cola (cada minuto,
  `limpiarSubidos` en `montajes_drive.js`) se borran del PC sus clips bajados de Drive, solo los que apuntó
  `bajados_cola.json` (nunca brutos que ya estaban en el PC; de Drive, nada). Mientras el RandomEditor esté abierto
  (`editor-abierto`) espera: puede estar editándolo aún. Queda en el registro: «subido a Drive a «…»: borrados del PC…».
- **Desde el móvil**, «Exportar» vuelve a bajar antes los clips que falten (`clipsEnDrive` + `colaBajarClips`).
- El botón «Visto bueno · borrar sus clips del PC» sigue para borrarlos a mano antes de que se suba.

## Un montaje más listo y una receta por negocio (22-12, `RandomClon/clon`, sin tocar la app)
Manu: «los vídeos vamos a tener que hacerlos mucho mejor, porque hay fallillos de inteligencia… debe analizar los vídeos como tú
los has editado y luego lo que yo he corregido». Se compararon los 25 montajes con lo que dejó él (`_trabajo/random_editor/registro`).
- **Dos causas en el código:** (1) la regla «palabra estirada = duda» cortaba números y siglas (170.000, TDI, 143); (2) Whisper
  oía por trocitos y se inventaba lo que se dice lejos o flojo, así que se perdían réplicas enteras.
- **Oír** (`concesionario.py`): `segunda_escucha` (el bruto entero, con el volumen igualado) + `aprendizaje.correcciones_oido`
  (lo que él ha corregido antes) → `corregir` elige con las dos → `situar` pone cada palabra en su momento.
- **Cortar:** `dicho.es_duda` nunca quita datos; `_sin_palabras_cortadas`; `_aire_suyo` (nada antes, 0,13 s después de la última).
- **`revisar(plan)`**, una vez, antes de montar: tomas repetidas, arranques en falso, lo que dice quien graba, fichas con números que
  no se oyen, datos sin ficha, réplicas que faltan, finales a medias. Claude lo arregla o lo explica en las notas.
- **`comprobar(proyecto)`**, antes de entregar: vuelve a escuchar el montaje y apunta en las notas («PARA MIRAR») frases sin subtítulo,
  más de 1 s sin voz y textos fuera de la zona que se ve. También los números y nombres dudosos.
- **Recetas** (`negocios.py`, `cerebro/negocios/`): COMUN.md + coches, reformas, pisosvacacionales, comida o general. Los nombres son
  los de los nichos de MDM. Se deduce del nombre del perfil o de la carpeta; se fija en `perfiles.json` o con
  `clon.py brutosmontar … --tipo reformas`. Carental lee solo CARENTAL.md. En lo que no son coches: color más suave y los planos
  apaisados se amplían en vez de tumbarse.
- **Lo aprendido viaja:** él edita en el portátil y se monta en el Ordenador. Al exportar un vídeo de un negocio se apunta el resumen en
  `cerebro/negocios/aprendido_<perfil>.json`, que va en el paquete «clon».
- `Herramientas/alinear-voz` (355 MB) NO va en el paquete: sin ella el montaje funciona, con los tiempos de Whisper.
- Medir otra vez: `_ronda_opus56/carental/remontar.py` (monta en copias aparte) y `parecido.py` (compara con lo suyo).

**Qué receta usa cada negocio (4.179.0):** manda el nicho que tenga en MDM Studio (`studio_fases` lo devuelve y viaja como `--tipo`): `compraventa` → coches, `hosteleria` → comida, `reformas` y `pisosvacacionales` igual. Si no tiene nicho, lo deduce del nombre; y si no, la receta general. Al crear un negocio nuevo basta con ponerle bien el nicho en MDM.

**«list index out of range» al decidir el montaje (2-1):** no era el plan de Claude. `_partir_silencios` leía «el trozo siguiente» aunque
fuera el último, y solo se notaba si ese último trozo sonaba 10 dB más bajo que el de al lado (una voz lejana). Arreglado, con su prueba
en `probar_sistema.py`. Ahora, si un montaje falla, el final de la traza (archivo y línea) sale en el registro del Studio (`registro/AAAA-MM-DD.log`).
