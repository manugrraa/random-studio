# RandomFit (su gimnasio)

Lee esto antes de tocar:
- `src/fit/*`;
- el enganche en `src/main.jsx` (`#fit` / `fit.html`);
- `electron/main.cjs` (`fit-abrir`) y `electron/preload.cjs` (`abrirFit`);
- la entrada propia `src/entrada_app.jsx` (desde la 4.31.0 ya no está en la barra lateral de ningún perfil: él quiere
  RandomFit aparte del Studio, «que se pueda entrar sin tener que elegir el perfil». Se entra solo por
  `https://manugrraa.github.io/random-studio/fit.html`, con «Entrar con Google» (Manu, con rderandom22@gmail.com; o la cuenta del Studio ya guardada en ese dispositivo)
  una vez; lo mismo que RandomCash, ver `randomcash.md`). En el PC (4.32.0), su acceso directo «RandomFit» en el
  escritorio y el menú Inicio (`RandomStudio.exe --app=fit`): solo su ventana, su icono naranja y su grupo en la barra de
  tareas, con el entrenador de Claude;
- `tools/publicar.mjs` (`fit.html`);
- `rderandom-backend/api/datos.js` (código `-fit`).

Su rutina, su historia y el plan de la app están en `E:\A RdeRandom\RandomStudio\RandomFit\RUTINA.md` y `PLAN_APP.md`.

## Qué es (en sus palabras)
- «Como RandomCash, una aplicación aparte: RandomFit».
- «Uso Hevy… vamos a copiarla, tanto esa como todas las aplicaciones que haya. Lo que pasa es que va a ser privada»: sin red social; el perfil se queda para ver el progreso diario, semanal, mensual y anual.
- «Tienes que actuar como entrenador profesional senior… me tienes que asesorar muy bien».
- Volvió el 1-12-2026 tras 6 meses parado.
- Nombre: **Random** en blanco + **Fit** en NARANJA (#FF7A1A).
- Se usa sobre todo en el **móvil, en el gimnasio, entre series**.

## Reglas que no se rompen
- **Privado.** La nube solo deja la copia `<MAIN>-fit` a sus equipos administradores, desde cualquier perfil (como RandomCash).
- **Sin cifrar y sin PIN**, a propósito: son series y kilos, y se abre entre serie y serie. Si algún día guarda algo sensible (salud), cifrarlo como RandomCash.
- **Nada se pierde en el gimnasio sin cobertura.**
  - Copia en el dispositivo (`rf_doc`); lo pendiente (`rf_pendiente`) se sube al volver la red, o cada minuto.
  - El entreno en marcha vive en `rf_en_curso` y se guarda en cada toque: si Safari recarga, sigue donde iba.
- **Sin emojis en la interfaz** (DISEÑO.md): iconos SVG de `fit/ui.jsx` (`Ic`).

## Archivos
- `ejercicios.js`
  - `MUSCULOS`, `GRUPOS` (las series por semana) y `EQUIPOS`.
  - `EJERCICIOS`: unos 50 ejercicios. Cada uno lleva músculo principal y secundarios, equipamiento, tipo y cómo se hace. Casi todos son de máquina o polea, porque no le gusta la barra libre.
  - Tipos de serie:
    - `peso`: kg × reps.
    - `asistido`: los kg son la AYUDA.
    - `corporal`: reps, con lastre opcional.
    - `tiempo`: segundos.
    - `cardio`: minutos y km.
- `modelo.js` (sin React; se prueba con node)
  - **Estado:** `{ rutinas, carpetas, entrenos, medidas, propios, perfil, ajustes, borrados }`.
  - **Tipos de serie `t`:** `n` normal, `a` aproximación (no cuenta), `f` al fallo, `d` drop.
  - **`rutinasIniciales()`:** su rutina en dos carpetas.
    - «Semana 1 · Reacondicionamiento» (`r1_a` a `r1_d`): 2 series al ~55-60 %.
    - «Rutina 5 días» (`r5_a` a `r5_e`): sus pesos de antes ajustados al rango.
  - **`fase()`:**
    - semana 1: reacondicionamiento;
    - semana 2: ×0,775;
    - semana 3: ×0,95;
    - después: progresión, con una semana de descarga cada 7.
    - Se cuenta desde `ajustes.inicio` (el 2026-12-01).
  - **`rutinaDeHoy()`:** usa `ajustes.plan` (`0` = lunes → letra). Si está en semana 1 coge la carpeta de reacondicionamiento; si no, la de 5 días.
  - **`propuesta()` (el entrenador sin IA)**, por ejercicio, con lo que hizo la última vez:
    - en las semanas 2 y 3, un porcentaje de los pesos de antes, sin bajar de lo ya hecho;
    - si llegó al tope del rango en todas las series, sube 2,5 kg (o 1 kg por debajo de 20);
    - si las reps cayeron un 40 % o más entre la primera y la última serie (su vicio: 12→10→6), mismo peso y más descanso;
    - si no llegó al mínimo, baja un 8 %;
    - si no, mismo peso y una rep más.
    - En los asistidos se quita ayuda. Una serie guardada sin peso nunca cuenta como «0 kg».
  - **`nuevoEntreno()`:** rellena los kg con la propuesta y pone `objetivo` de reps y el `consejo`.
  - **Estadísticas:**
    - `sesionesDe` y `records` (1RM de Epley con tope de 15 reps, peso máximo, volumen…);
    - `recordsNuevos`: la primera vez no es récord, es la marca de partida;
    - `resumen` por periodo, `seriesPorGrupo` (el secundario cuenta media), `semanas` y `racha` (semanas seguidas llegando al mínimo de días);
    - `analisisEntreno`: lo que se ve al terminar.
  - **`juntar(a, b)`:** por id gana el `cambio` más nuevo; los `borrados` mandan; `perfil` y `ajustes` también por `cambio`.
  - **`datosParaClaude()` + `SISTEMA_ENTRENADOR`:** lo que ve Claude en «Pregúntale a tu entrenador», que solo funciona en el PC (`studioFS.claude`).
- `nube.js`
  - `cargar` / `guardar` (juntando si otro equipo guardó antes) / `hayNuevoEnNube` / `traerNube`.
  - `leerEnCurso` / `guardarEnCurso`.
  - En `vite` dev, `window.__rfNubeFalsa` sustituye a la nube.
- `FitApp.jsx`
  - El armazón: lateral en el PC, barra abajo en el móvil.
  - Vistas: Hoy, Rutinas, Progreso (con el Historial dentro), Entrenador, Ejercicios y Ajustes. El Perfil está en `perfil.jsx`.
  - La barra naranja «entreno en marcha» cuando se minimiza.
  - `terminar()`: guarda solo las series marcadas.
- `entreno.jsx`: `EntrenoEnMarcha` y `ResumenEntreno`.
  - Cada serie muestra «Anterior» (la misma serie de la última sesión), kg, reps (con el objetivo de placeholder), RIR y check.
  - **Al marcar una serie:**
    - si no puso reps, se apunta el objetivo;
    - si no puso peso, coge el de la serie de arriba o el de la última vez; si no hay ninguno, pide que lo escriba;
    - arranca el descanso del ejercicio.
  - **Descanso:** barra abajo con −15 / +15 / Saltar; al acabar, pitido (WebAudio) y vibración.
  - Mientras dura el entreno, la pantalla se queda encendida (Wake Lock).
  - Todos los cambios son funcionales: varios toques seguidos no se pisan.
- `vistas.jsx`
  - **Hoy:** qué toca, la semana L-D, la racha y «Tu entrenador» (falta peso, proteína 1,6-2 g/kg, músculos cortos desde el viernes, cardio según el mes).
  - **Rutinas:** carpetas; editor con rango, descanso y series (con aproximación); añadir y reordenar.
  - **Historial:** calendario del mes y lista (desde la 4.37.0, pestaña de Progreso; `Calendario` y `ListaEntrenos` se reutilizan en el Perfil).
  - **Progreso:** Hoy/Semana/Mes/Año/Todo, días por semana, series por músculo (franja 10-20), peso corporal, récords y por ejercicio.
  - **Entrenador:** fase, plan de la semana editable, cardio progresivo, core/calistenia y Claude.
  - **Ajustes:** perfil, días y fecha de vuelta, exportar JSON y «Devolver las rutinas iniciales».
- `ui.jsx`: `Ic` (iconos SVG), `Linea`, `Barras`, `BarraObjetivo`, `Ventana`…

## Entradas
- **PC:** «RandomFit» en la barra lateral (Asistente, solo equipos admin) abre su ventana. Usa `fit-abrir` → `#fit?perfil=…` con la sesión del perfil de la ventana principal.
- **Móvil:** `fit.html`. Es la misma build, con su título, `fit.webmanifest` e iconos `fit-180/192/512.png`. «Añadir a pantalla de inicio» deja su icono naranja.
- Google siempre vuelve a la raíz: `sessionStorage.rf_app` recuerda que se estaba entrando en RandomFit.
- Checklists tiene el apartado `fit`.

## Pruebas (1-12, 4.30.0)
- **30 de lógica con node:**
  - las 9 rutinas, con todos sus ejercicios existentes;
  - fases (1, 9 y 16 de diciembre, enero) y la rutina de cada día (martes B, jueves descanso, lunes 14 A de 5 días);
  - pesos de reacondicionamiento sin tocar y 77,5 % en la semana 2 (45 → 35);
  - doble progresión 50 → 52,5, aviso de caída de reps y análisis;
  - récord de peso;
  - juntar (dos medidas, gana el borrado, simétrico);
  - series por grupo, semanas, racha, datos para Claude, ejercicio suelto, y que una serie sin peso no propone 0.
- **En el navegador a 375 px con una nube falsa:**
  - Hoy: martes B;
  - empezar, marcar 4 series de golpe (no se pierde ninguna), descanso, recargar a mitad (sigue el entreno), terminar y guardar en `<MAIN>-fit`;
  - segunda vez con «Anterior» y consejo;
  - peso → proteína;
  - Progreso, Historial, Entrenador y editor de rutina (añadir ejercicio);
  - sin red → «Sin conexión» y al volver se sube solo;
  - nada se sale de los 375 px y no hay errores en consola.
  - El lateral se ve a 1280 px.

## Ideas del gimnasio (2-12, 4.33.0)
Las dictó en el gimnasio:
- **Taquilla:** «que te aparezca el número de taquilla al empezar para que no se te olvide, y cuando lo termines que te lo recuerde».
  - `FitApp.empezar` pregunta primero «¿Número de taquilla?», o «Empezar sin taquilla»; `arrancar` crea el entreno con `M.nuevoEntreno(…, taquilla)`.
  - En el entreno sale arriba, en naranja, y se puede cambiar.
  - Al terminar, `Recordatorio` («No te olvides · Taquilla 23») sale en «¿Terminar?» y en el resumen.
  - Se guarda en `entreno.taquilla`.
- **Notas por ejercicio:** «en cada ejercicio puedas poner notas, y una que venga ya para la altura del asiento».
  - Van en `est.notasEj[ejId] = { asiento, nota, cambio }`: se quedan con el EJERCICIO, no con un entreno.
  - Se escriben y se leen con `M.notasDe` / `M.ponerNotas`.
  - `juntar` las une por ejercicio y gana la más nueva.
  - Se ven en cada tarjeta del entreno («Asiento 4 · …», al tocarla se editan) y en la ficha del ejercicio. Se editan en `vistas.NotasEjercicio`, desde el menú ⋯ › Notas.
  - El entreno recibe `cambiarEst` para guardarlas en el estado.
- **Cronómetro personalizable.** Es el reloj de la cabecera del entreno:
  - cronómetro con empezar, pausar y poner a cero (su tiempo sale al lado del reloj);
  - temporizador: botones de 0:30 a 5:00 o minutos y segundos a mano; usa la misma barra de abajo que el descanso, con la etiqueta «Temporizador», y pita al acabar.
  - El descanso de cada ejercicio (⋯ › Descanso) se elige igual (`ElegirTiempo` / `SelectorTiempo`) y ya no usa `prompt`.
- **Maniquí con los músculos marcados:** «músculos que más saca ese ejercicio en rojo, menos rojo los que menos, y los que no hace en blanco y negro como el maniquí».
  - `fit/musculos.jsx` › `Maniqui`: dibujo de delante y de detrás.
  - El músculo principal va en rojo fuerte, los secundarios en rojo suave y el resto en gris. El cardio sale todo en escala de grises.
  - Las formas son de la mitad izquierda y se reflejan; detrás de ellas va la silueta.
  - Sale en la ficha de cada ejercicio, junto con «Cómo se hace».
  - Los muñecos animados que hacen el ejercicio quedan para más adelante, junto con sus avatares.
- **Maniquí por cabezas (4.33.1).** Él: «maniquíes realistas con los músculos bien divididos, no orientativos… divídelo por sus cabezas».
  - `musculos.jsx` › `CABEZAS` tiene 39 zonas, cada una con su nombre y su grupo grande:
    - las 3 del trapecio, romboides, dorsal, redondo, infraespinoso y erectores;
    - las 3 cabezas del deltoides y las 3 del tríceps;
    - las 2 del bíceps, braquial, braquiorradial, flexores y extensores del antebrazo;
    - pectoral superior y medio, serrato, recto abdominal y oblicuos;
    - glúteo mayor y medio, y tensor de la fascia lata;
    - recto femoral, vasto lateral y vasto medial, y aductores;
    - bíceps femoral y semitendinoso;
    - los 2 gemelos, sóleo y tibial.
  - Cada ejercicio dice sus cabezas en `ejercicios.js` › `Z` (`e.z = { p, s }`). Ejemplos: el curl bayesiano es la cabeza larga, el predicador la corta y el braquial, la extensión por encima de la cabeza la cabeza larga del tríceps, el press inclinado el pectoral superior.
  - `cabezasDe(e)`: si un ejercicio no dice sus cabezas (los propios), salen de sus músculos con `CABEZAS_DE`.
  - `<Maniqui ej={e} />`: debajo pone «Trabaja: …» y «Ayudan: …» con los nombres de las cabezas.
  - El dibujo es la mitad izquierda reflejada sobre una silueta (`SILUETA`). Para revisarlo: una página de prueba que monte `Maniqui` con varios ejercicios, pasada a imagen grande (el panel del navegador es pequeño).
- **Maniquí sin huecos, de hombre y de mujer (4.33.2).** Él:
  - «hazlos visualmente agradables, fluidos, conectados entre sí… no habrá huecos en el cuerpo sin músculos»;
  - «también un maniquí de mujer… las mujeres también se tienen que sentir representadas».

  Cómo se dibuja:
  - Cada cabeza es una ZONA más grande de lo que se ve, recortada (`clipPath`) por la silueta del cuerpo o la del brazo (marca `"b"`). El orden de `DELANTE` / `DETRAS` decide qué tapa a qué.
  - El fondo de la silueta es del color del músculo apagado, así que un desajuste no deja hueco. Las manos y los pies se pintan aparte, más oscuros, y la cabeza no es músculo.
  - `SIL.hombre` y `SIL.mujer` (hombros, cintura, caderas, la línea del pecho y el pelo): las mismas zonas valen para los dos, porque las recorta la silueta.
  - `<Maniqui ej sexo>`: el sexo sale de `perfil.sexo` (Ajustes › Tu perfil › Sexo).
  - Para revisarlo, mejor en imagen grande que en el panel: se pasa el SVG a un `canvas` y se guarda.
- **Sin `window.prompt`** (no existe en la app del PC): `ui.Pregunta`, que también usan carpetas nuevas y renombrar.
- **Pruebas:**
  - 34 de lógica: notas que se juntan y gana la nueva, estado viejo sin `notasEj`, taquilla con espacios.
  - En el navegador a 375 px:
    - taquilla 23 → chip → recordatorio al terminar y en el resumen → guardada en la nube;
    - asiento 4 y una nota guardados;
    - maniquí de la prensa (cuádriceps, glúteo e isquios) y del jalón (dorsal, bíceps y espalda media);
    - cronómetro, temporizador de 1:30 y descanso de 3:00;
    - sin errores y nada sale de los 375 px.

## RandomFit compartido: cuentas, cuestionario y feed (2-12, 4.34.0)
Él: «con Google y mi aprobación»; «un mini tutorial en el que a cada uno le pongamos una rutina predeterminada y un descanso según para lo que quiera entrenar… preparados para cualquier tipo de persona»; «se preguntará el sexo, la altura y el peso»; «un feed… sin algoritmo, por orden».

- **Quién es quién (`fit/social.js`)**
  - **Manu = «dueno».** Sus equipos admin firman cada petición con la llave del Studio (`cabecerasEquipo`). Sus rutinas y entrenos siguen en `<MAIN>-fit`.
  - **Los demás = «social».** Entran con «Entrar con Google» SOLO con `openid email profile`: `googleElegirCuenta(SCOPE_SOCIAL)` → `ytCanjear` → `rf_cuenta`. El token se renueva con `/api/auth/refresh`. Sus datos van en el servidor (`fit_datos`).
  - `rf_modo` recuerda el modo del dispositivo. En `nube.js` las claves locales llevan `_s` en modo social, para que dos cuentas en el mismo móvil no se mezclen; `rf_yo` / `rf_yo_s` guardan el último «yo».
- **Entrada (`fit/entrada.jsx` › `FitEntrada`, desde `main.jsx` para `esFit`)**
  - La ventana del PC (`?perfil`), `rs_app_fit` o `rf_modo=dueno` → `EntradaApp` como siempre (Manu).
  - `rf_modo=social` con cuenta → `FitApp cuenta="social"`.
  - Si vuelve de Google con `sessionStorage.rf_social` → `canjear`.
  - Si no, la pantalla «Entrar con Google», con «Soy el administrador» abajo.
- **Servidor (`rderandom-backend/api/fit.js`, ruta `/api/fit` en `cloudflare/worker.mjs`)**
  - Quién: firma de un equipo admin = `dueno`; si no, el Bearer de Google pasa por `openidconnect…/userinfo` (en caché 10 min) → `g<sub>`.
  - Acciones:
    - `yo` (crea la cuenta «pendiente»; la de Manu, aprobada);
    - `perfil_guardar` (usuario único `[a-z0-9_.]{3,20}`, nombre, maniquí y cuestionario);
    - `datos_leer`, `datos_fecha` y `datos_guardar` (máx. 4 MB);
    - `feed` (40 por hora, `antes` para ver más; solo aprobados);
    - `publicar` (id `<usuario>_<entreno>`: no se duplica; la tarjeta se limpia con `tarjetaLimpia`, sin peso corporal, notas ni taquilla) y `despublicar`;
    - `perfil_de`;
    - `admin_lista` y `admin_estado` (solo Manu; rechazar borra sus publicaciones).
  - Tablas (migración `randomfit_social`): `fit_usuarios`, `fit_datos` y `fit_feed`, con RLS sin políticas.
- **Cuestionario (`fit/cuestionario.jsx`)**, una pregunta por pantalla:
  - nombre y usuario; maniquí (sexo y color);
  - edad, altura y peso;
  - objetivo; nivel (y si vuelve de un parón);
  - días (2-6) y minutos (30-90);
  - dónde entrena;
  - lesiones y «sin barra libre»;
  - al final, el resumen de su rutina.
  - Con `soloPerfil` (Manu, desde Comunidad «Crear mi perfil» o Ajustes «Cambiar») solo pide usuario, maniquí y cuerpo, y no toca su rutina.
  - Al terminar, `aplicarCuestionario` y guardado AL MOMENTO.
- **Generador (`fit/generador.js`)**
  - `POOL` de huecos por movimiento × lugar (gym, pequeño, casa, nada) y `EVITAR` por lesión.
  - Reparto: 2-3 días cuerpo completo · 4 torso/pierna · 5 empuje/tirón/pierna + torso/pierna · 6 empuje/tirón/pierna ×2. Sin material, siempre cuerpo completo; en casa con 5-6 días, torso/pierna + cuerpo completo.
  - `OBJETIVOS`: series, reps y descanso de los básicos y del resto, y cardio al final (cinta, o «Caminar rápido» en casa).
  - Si empieza de cero: una serie menos y máximo 5 ejercicios. Los minutos limitan los ejercicios.
  - `plan` = día → id de la rutina (`rutinaDeHoy` lo acepta).
  - `modoFases`: «adaptacion» (semana 1, si empieza de cero o vuelve) o «ninguna» (progresión, con una descarga cada 8 semanas). Manu sigue con «manu».
  - Ejercicios nuevos de casa y sin material: flexiones, press con mancuernas, press inclinado con mancuernas, press de hombro con mancuernas, extensión de tríceps con mancuerna, sentadilla goblet, sentadilla, zancadas, peso muerto rumano con mancuernas, puente de glúteo, elevación de talones, superman y caminar.
- **Comunidad (`fit/comunidad.jsx`, pestaña «Comunidad»)**
  - Feed por hora, con «Actualizar» y «Ver más»; nada de sondeos.
  - `TarjetaFeed`: maniquí, nombre, rutina, minutos, kg, series, récords y ejercicios.
  - Perfil de cada uno al tocar su nombre.
  - Solo Manu ve «Gente»: Aprobar / Rechazar / Quitar.
  - `Avatar`: el busto del maniquí en su color.
  - Al terminar un entreno se publica solo (Ajustes › «Publicar mis entrenos»); borrar un entreno lo despublica.
  - Una cuenta pendiente ve «Hola… en cuanto Manu acepte tu cuenta, entras» y se comprueba sola cada 30 s.
- **Pruebas (2-12)**
  - 15 del generador, recorriendo las 1.080 combinaciones (objetivo × lugar × días × nivel × minutos): rutinas = días, ningún día con menos de 3 ejercicios, sin repetidos, plan completo, rodilla sin extensión, fuerza 4-6 con 3 min, cardio al final, de cero con 2 series, fases y la rutina de cada día de una persona nueva; y Manu sigue igual. Las 34 de antes siguen bien.
  - En el navegador a 375 px, con un `/api/fit` falso (`window.__rfApiFalsa`):
    - Ana rellena el cuestionario → espera → Manu crea su perfil y la aprueba en Gente;
    - Manu entrena y sale en el feed;
    - Ana entra con su rutina (adaptación, maniquí de mujer), entrena y salen las dos tarjetas por hora;
    - la pantalla de entrada; sin errores y nada sale de los 375 px.
  - Dos fallos encontrados y arreglados: el cuestionario automático no aplicaba la rutina, y las dos cuentas compartían la copia local.
- **Lo que hace ÉL**
  - Desplegar el Worker (el login de wrangler caduca): `npx wrangler@4.169.1 deploy --config "E:\A RdeRandom\RandomStudio\rderandom-backend\cloudflare\wrangler.toml"`.
  - Si la app de Google OAuth sigue en «Testing», añadir el correo de cada amigo como usuario de prueba (Google Cloud › Pantalla de consentimiento de OAuth › Usuarios de prueba); si no, Google no les deja entrar.

## Avatar, likes, comentarios y subir lo ya hecho (2-12, 4.35.0)
Él: «el maniquí de ejemplo, básico… en vez de tu maniquí, al elegir la foto de perfil, que sea tu avatar (en un futuro se podrán subir fotos)»; «la rutina de hoy que he hecho, que se suba automáticamente… todos los días que están hechos»; «que se pueda dar like y comentar»; «abajo, en el móvil, queda un hueco entre el borde y la barra».

- **Avatar (`fit/avatar.jsx`)**
  - Un personaje de gimnasio: piel (5), peinado (8), color de pelo (7), camiseta (`COLORES`) y extra (gorra, cinta, gafas, barba o auriculares).
  - Se elige en `EditorAvatar`, con «Otro al azar».
  - Se guarda en `fit_usuarios.maniqui` (`{ sexo, piel, pelo, colorPelo, ropa, extra }`). `avatarDe` completa los perfiles viejos (`color` → `ropa`).
  - El maniquí de los ejercicios (`musculos.jsx`) es otra cosa: básico, solo cambia el cuerpo con el sexo.
  - En el cuestionario, el paso «Tu avatar» lleva el editor y, aparte, «Sexo (para el maniquí de los ejercicios)».
- **Likes y comentarios**
  - Tablas `fit_likes` (feed_id + usuario_id) y `fit_comentarios` (máx. 500 caracteres); migración `randomfit_likes_comentarios`.
  - `/api/fit`: `like { id, si }`, `comentarios { id }`, `comentar { id, texto }` y `borrar_comentario { cid }` (los tuyos; Manu, cualquiera).
  - `feed` y `perfil_de` devuelven `likes`, `megusta` y `comentarios` por tarjeta (`conSocial`).
  - En `TarjetaFeed`: el corazón (al momento, y se deshace si falla) y el globo, que abre `Comentarios` (lista con avatar, escribir con Intro o «Enviar», borrar).
- **Subir lo ya entrenado (`FitApp › publicarPendientes`)**
  - Al abrir (y al terminar cada entreno) se publica todo entreno terminado que no esté en `est.publicados` (hasta 40, del más viejo al más nuevo, con su hora real).
  - `juntar` une `publicados`. El servidor no duplica (id `<usuario>_<entreno>`).
  - Después recarga el feed (`key={feedV}`).
  - Sin perfil (`usuario`) no publica: al crearlo, sube lo pendiente.
- **Hueco abajo en el iPhone**
  - `html.rs-app-aparte{min-height:calc(100% + env(safe-area-inset-top))}` es el remedio conocido de iOS en las apps de la pantalla de inicio.
  - La barra lleva `padding-bottom: max(6px, safe-area − 12px)`, como las apps nativas.
  - SIN comprobar en su iPhone.
- **Pruebas (navegador, 375 px, `/api/fit` falso):**
  - entreno antes de tener perfil → crear el perfil con su avatar → se publica solo y sale en el feed;
  - like (1, rojo) y comentario con avatar;
  - al recargar no se vuelve a publicar;
  - sin errores y nada sale de los 375 px.
  - El servidor hay que desplegarlo (lo hace ÉL).

## Responder y dar like a los comentarios (2-12, 4.35.1)
Él: «y responder a los comentarios y dar like a los comentarios».
- **Servidor**
  - `fit_comentarios.respuesta_a` (una respuesta cuelga SIEMPRE del comentario de arriba: un solo nivel, como Instagram).
  - Tabla `fit_likes_com`; migración `randomfit_respuestas_likes_comentarios`.
  - `comentar { id, texto, respuesta_a }` y `like_com { cid, si }`.
  - `comentarios` devuelve `respuesta_a`, `likes` y `megusta` de cada uno.
  - Borrar un comentario borra sus respuestas (en cascada).
- **App (`comunidad.jsx › Comentarios`)**
  - Debajo de cada comentario: «Responder» y «Borrar»; a la derecha, el corazón con su número (cambia al momento y se deshace si falla).
  - «Responder» pone «@usuario » delante (si no es tuyo) y «Respondiendo a X ×» encima de la caja.
  - Las respuestas salen sangradas debajo de su comentario. Las @menciones van en naranja.
- **Pruebas** (375 px, `/api/fit` falso): responder con mención, responder a una respuesta (cuelga del de arriba), like al comentario; sin errores.

## Ventanas responsive en cualquier móvil (2-12, 4.35.2)
- **(16-12, 4.135.4)** En «Elegir ejercicio» no se veían los botones de grupos: dentro de la `Ventana` (columna con scroll) una fila con `overflowX` se encoge hasta 2 px. Toda fila o `Seg` desplazable dentro de una ventana lleva `flexShrink: 0`.
Él (captura del iPhone): la hoja de comentarios quedaba DEBAJO de la barra de abajo y la caja de escribir tapada. Y: «responsive para todo tipo de dispositivos… no todos los usuarios serán de iPhone».
- **La causa:** en el iPhone, `.rf-cuerpo` (con `-webkit-overflow-scrolling`) crea su propia capa, y una `Ventana` dibujada dentro no podía pasar por encima de `.rf-abajo`.
- **`ui.Ventana`**
  - Se dibuja en el `body` con `createPortal`, con `z-index` 1000, y bloquea el desplazamiento de detrás.
  - Se mide con `visualViewport`: con el teclado abierto, en iPhone, Android o tablet, se pone encima de él (`paddingBottom` = lo que tapa el teclado) y no pasa del alto visible.
  - El contenido se desplaza dentro y el pie (la caja de escribir) siempre se ve.
  - El título se corta con «…».
  - En pantallas anchas va centrada.
  - Como ya no está dentro de `.rf-app`, sus botones tienen su propio reseteo (`.rf-fondo-ventana button`).
- **Pruebas** a 320×568, 412×915 (Android), 768×1024 (tablet) y 1280×800:
  - la caja de escribir siempre encima de todo (`elementFromPoint`);
  - nada sale de lado y el texto largo se parte en líneas;
  - centrada en tablet y PC;
  - sin errores.
  - El teclado real no se puede simular aquí: SIN comprobar en un móvil.

## Panel de administrador, verificado y revisión responsive (2-12, 4.36.0)
Él (captura de Ajustes con las fechas saliéndose): «hay botones y opciones que no están bien encuadrados y se salen de su sitio… haz un análisis masivo para que todo sea responsive». Y: «mete un panel de administrador… que yo pueda verificar a las personas… la insignia de verificado al lado del nombre, como el de Instagram».
- **Panel (`admin.jsx`, `PanelAdmin`)**, solo para el administrador (Manu, `admin` de `yo`):
  - vista `admin` en la barra lateral («Administración») y en la de abajo del móvil («Admin», solo si eres admin), y un botón en Ajustes;
  - Resumen: personas, pendientes, verificados, publicaciones (y de esta semana), likes y comentarios (`admin_resumen`);
  - Gente: filtro Pendientes / Dentro / Rechazados / Todas (`Seg envolver`: baja de línea en vez de desplazarse), buscador por nombre, usuario o correo;
  - por persona: Aprobar, Rechazar, Verificar / Quitar el verificado, Quitar de RandomFit (no a sí mismo);
  - la lista de gente salió de Comunidad: allí solo queda un aviso amarillo «N personas quieren entrar · Abrir el panel».
- **Verificado:** columna `fit_usuarios.verificado` (el `dueno` nace verificado). `avatar.jsx` → `Verificado` (insignia azul #3897F0 con ✓, en SVG) y `Nombre` (nombre con «…» + insignia). Sale en el feed, los comentarios, el perfil, Ajustes y el panel.
- **Moderar el feed:** en cada tarjeta, el admin tiene «⋯ → Borrar publicación» (`admin_borrar_publicacion`; el entreno sigue en el historial de esa persona).
- **Servidor (`api/fit.js`):** `admin_verificar {id, si}`, `admin_borrar_publicacion {id}`, `admin_resumen`; `PUBLICO` y `limpioUsuario` llevan `verificado`. HAY QUE DESPLEGARLO (lo despliega él).
- **Arreglos responsive:**
  - fechas del iPhone: `input[type=date]` sin aspecto nativo (`-webkit-appearance:none`), ancho 100 %, alto 46 px;
  - todas las rejillas de columnas iguales con `minmax(0, 1fr)` (un campo ancho ya no empuja la columna fuera);
  - los días de la semana de Hoy encogen (`width:100%`, `maxWidth:34`, `aspect-ratio`);
  - el pie de las ventanas baja de línea (`flexWrap`): el «Guardar» del editor de rutina se salía a 320 px;
  - `Seg` con 5 opciones (Progreso: Hoy/Semana/Mes/Año/Todo) con menos relleno: se cortaba a 320 px;
  - barra de abajo con 6 botones (admin): letra 10 px para que «Comunidad» quepa; etiquetas con «…» por si acaso;
  - ARREGLADO de paso: la barra de abajo enseñaba «Administración» a TODOS (no filtraba `soloAdmin`).
- **Cómo se revisó:** una página de prueba en `vite` con API falsa y un detector que busca cualquier elemento que se salga de su caja o de la pantalla (sin contar las tiras que se desplazan de lado a propósito, como los músculos de Ejercicios). 20 pantallas (las 9 vistas, editor de rutina, elegir ejercicio, taquilla, entreno, cronómetro, notas, terminar, comentarios y los 3 pasos del cuestionario) a 320, 360, 412, 768 y 1280 px: cero fallos. La página se borró al acabar.

## Perfil, historial dentro de Progreso, compartir y pantalla de inicio (2-12, 4.37.0)
Él: «el historial lo va a meter dentro de progreso… a la derecha del todo… el perfil: hoy, comunidad, rutinas, progreso y perfil… con su estadística… el historial de entrenamiento… un botón que ponga calendario… una opción de compartir el enlace… un mini tutorial para poner RandomFit en la pantalla de inicio».
- **Barra de abajo (móvil):** Hoy · Comunidad (icono `gente`) · Rutinas · Progreso · Perfil, para todo el mundo (`VISTAS[].abajo`). Entrenador, Ejercicios y Ajustes siguen arriba a la derecha.
- **El administrador (4.37.1)**, él: «quiero ver todo como todos lo ven… pero con mi ventanita de administrador abajo a la derecha del todo, para verificar a la gente nueva»: la misma barra más «Admin» al final (`.rf-abajo.seis`, letra 10 px), con un número rojo de cuántos esperan. Ese número sale de `admin_resumen`: una consulta al abrir, al volver a la app y cada vez que el panel recarga (sin sondeos, por la cuota de Supabase).
- **Progreso:** pestañas Estadísticas / Historial (`rf_progreso` en localStorage). Quien tenía guardada la vista vieja `historial` cae en Progreso › Historial.
- **Perfil (`perfil.jsx`):**
  - cabecera: avatar, nombre con el verificado, @usuario, entrenos totales y días de este mes; «Editar perfil» (o «Crear mi perfil») y «Compartir»;
  - Estadísticas: entrenos, racha, tiempo y volumen totales («Ver más» lleva a Progreso); botón «Calendario» (ventana con el mes; tocar un día abre su entreno) y, para el admin, «Panel de administrador»;
  - Historial de entrenamiento: `ListaEntrenos`, de 20 en 20 con «Ver más».
- **Compartir:** el enlace `ENLACE_FIT` (`https://manugrraa.github.io/random-studio/fit.html`), con el menú de compartir del móvil (`navigator.share`) o «Copiar enlace»; explica que se entra con Google y que Manu aprueba a cada persona.
- **Tutorial «En tu pantalla de inicio» (`PantallaInicio`):** pasos de iPhone (Safari: Compartir, que en los iPhone nuevos está dentro de los tres puntos → «Añadir a pantalla de inicio» → «Añadir») y Android (Chrome: ⋮ → «Añadir a pantalla de inicio» / «Instalar aplicación»); elige solo el sistema por el navegador. En Android, si Chrome lanza `beforeinstallprompt`, sale «Instalar ahora». Avisa de que en iPhone la app del icono guarda la sesión aparte de Safari (hay que volver a entrar con Google). La tarjeta del tutorial no sale dentro del Studio ni si ya se abrió desde el icono (`yaEsApp`).
- Revisado a 320, 375 y 1280 px con el detector de desbordes: nada se sale. SIN probar en un móvil real el menú de compartir ni «Instalar ahora».

## Administradores elegidos por Manu (2-12, 4.38.0)
Él: «le puedo dar los permisos de admin a quien yo quiera… para darle la ventanita de admin a quien yo elija… alguien que me ayude a moderar y a aceptar a gente».
- **Base de datos:** `fit_usuarios.admin` (boolean, por defecto false).
- **Servidor (`api/fit.js`):** `dueno` = Manu (firma de sus equipos); `esAdmin` = Manu o alguien aprobado con `admin`. `yo` devuelve `{ admin, dueno }`.
  - `admin_hacer { id, si }`, solo Manu: da o quita el panel (la persona tiene que estar aprobada). Queda en el registro de seguridad.
  - Los admins ayudantes pueden: `admin_lista`, `admin_resumen`, `admin_estado` (aprobar, rechazar, quitar), `admin_borrar_publicacion` y borrar cualquier comentario.
  - NO pueden: verificar, dar el panel, tocar a otro admin o a Manu, ni borrar publicaciones de Manu.
  - Si alguien deja de estar aprobado, pierde el admin.
- **App:** el ayudante ve la misma barra con «Admin» a la derecha (con los pendientes). En el panel, Manu tiene «Hacer admin / Quitar admin» en cada persona aprobada; las etiquetas «Dueño» y «Admin» salen al lado del nombre. El resumen cuenta los administradores.
- Si la app nueva habla con el servidor viejo (sin `dueno`), en el Studio se toma `admin` como dueño.

## Manu entra con su Google; fuera «Soy el administrador» (2-12, 4.38.1)
Él: «la única cuenta de administrador es rderandom22@gmail.com… ¿cómo vas a poner "soy el administrador"? Eso no debe verse».
- **Entrada (`entrada.jsx`):** solo «Entrar con Google» para todo el mundo. Fuera el enlace «Soy el administrador (cuenta del Studio)».
- **Servidor (`api/fit.js`):** `DUENO_EMAIL = rderandom22@gmail.com`. Un token de Google con ese correo (y `email_verified`) es `dueno`: dueño, admin, verificado.
  - Sus `datos_leer / datos_fecha / datos_guardar` van a la MISMA copia del Studio (`rivals_data`, `COPIA_DUENO` = `<MAIN>-fit`), así que ve sus rutinas y entrenos de siempre.
  - Por la firma de sus equipos sigue siendo `dueno` igual (ventana del Studio y los móviles que ya entraban así).
- Cualquier otro Google: cuenta nueva pendiente, sin admin (salvo que Manu le dé «Hacer admin»).

## Cuestionario limpio, borrar la cuenta y «Todo bien, seguir» (2-12, 4.38.2)
- **Cuestionario, paso del nombre:** «Nombre» y «Nombre de usuario», con esos mismos textos de ejemplo. Él: «quita lo de "lo ven los demás"… no pongas nada de prueba (manu, manu.fit): esto es para todo el mundo».
- **Zonas que cuidar:** si no hay nada marcado, sale un aviso verde («Si no te pasa nada, no marques nada…») y el botón dice «Todo bien, seguir». Él: «algún indicador de que si no te pasa nada, que continúes».
- **Borrar mi cuenta** (Ajustes › Tu perfil en la comunidad; solo cuentas de Google, nunca la del dueño):
  - Hay que escribir BORRAR para confirmarlo.
  - Servidor: `borrar_cuenta { confirmar: "BORRAR" }` borra la fila de `fit_usuarios`; todo lo suyo cae en cascada (datos, publicaciones, likes, comentarios).
  - El correo queda libre: si vuelve a entrar con ese Google, empieza de cero (cuestionario y pendiente de aprobar).
- **ARREGLADO:** «Cerrar sesión» (y «Salir» en la espera) llamaba a `salirSocial()` ANTES de `olvidarAqui()`. Con el modo ya quitado, borraba la copia local del dueño en ese dispositivo (`rf_doc`) en vez de la de la cuenta de Google (`rf_doc_s`). Ahora se olvida primero.

## Letras de la semana y recargar tras entrar con Google (2-12, 4.38.3)
Él (captura del iPhone): en «Esta semana» salían los ids de las rutinas («rmx6i9vfq…») montados unos sobre otros; y al recargar después de entrar con Google se abría RandomStudio.
- **El plan de la gente nueva guarda ids de rutina** (generador), el de Manu letras. `M.letraPlan(est, v)` da lo que se pinta en la casilla: lo de antes de « · » si es corto («A»), o la inicial. `M.nombrePlan` da el nombre (texto para Claude).
- **Entrenador › Tu semana:** con plan de ids, el selector ofrece todas sus rutinas (antes salía vacío). El texto de las fases de Manu y el del «objetivo 5 días» solo salen en su modo.
- **`main.jsx`:** Google vuelve siempre a la raíz (`/random-studio/?code=…&state=rs_entrar`). Al limpiar la dirección se deja en `fit.html` (o `cash.html`) si se estaba entrando en esa app. Antes se quedaba en la raíz y al recargar se perdía `sessionStorage.rf_app` → RandomStudio.

## La web se pone al día sola (2-12, 4.38.4)
Él, en Safari, seguía viendo los ids después de publicar el arreglo. GitHub Pages deja guardar la página 10 min (`Cache-Control: max-age=600`) y la web no tenía forma de saber que había otra versión.
- `npm run publicar` escribe también **`version.json`** (`{ version }`) en la raíz del repo, y se para si la build no lleva la versión de `package.json` (evita publicar una build vieja, como pasó con la 4.38.3).
- **`src/actualizar_web.js`** (lo arranca `main.jsx`; solo en la web publicada, ni en el escritorio ni en vite) mira ese archivo sin caché al abrir y al volver a la página (como mucho cada 2 min):
  - **al abrir**, si hay una más nueva: baja la página con `cache: "reload"` (para que Safari guarde la nueva) y recarga sola;
  - **al volver** a la app (puede haber un entreno a medias): aviso arriba «Hay una versión nueva · Actualizar»;
  - si tras recargar sigue la vieja (la red aún la sirve), solo el aviso; nunca en bucle (`sessionStorage.rs_web_recarga`);
  - viniendo de Google (`?code=`) no recarga al abrir, para no cortar la entrada.
- Vale para las tres páginas: `index.html`, `cash.html` y `fit.html`. No toca Supabase.

## Animaciones 3D de los ejercicios (2-12 y 3-12, fuera de la app todavía)
Se hacen en Blender 4.5, en `E:\A RdeRandom\RandomStudio\RandomFit\Animaciones` (no en este repositorio).
- **Estilo elegido:** cuerpo blanco mate con ojos naranja; los músculos que trabajan llevan fibras de color según el esfuerzo (rojo, naranja, amarillo). Están juntos en todo el cuerpo: entre uno y otro solo cambia el color.
- **Técnica:** cada ejercicio sigue su ficha de `Animaciones/tecnica/grupo_*.md`, con su tempo, su balanceo natural y un vídeo por agarre. Es una repetición en bucle perfecto.
- **Código:** las poses viven en `scripts/tecnica_anim.py` y `tecnica_a.py`, `tecnica_b.py`, `tecnica_c.py` y `tecnica_d.py`, que se registran al final de `ejercicios_anim.py` (el último manda). Las máquinas montan los mangos de cada agarre (`maquinas.CATALOGO[n](agarre)`).
- **Vídeos:** salen en `renders/videos/<ejercicio>[__agarre]_hombre.mp4`, con las vistas lado a lado y también un mp4 por vista.
- **Estado (3-12): SUSPENDIDOS los 81 vídeos del hombre.** Él vio fallos de técnica: gaviota en el jalón supino, codos a la altura del hombro en el prono, remo poco fluido y la mancuerna atravesando la cadera en el curl inclinado. El plan está en `Animaciones/tecnica/PLAN_REVISION.md`: ficha medible, revisor sin render, piloto en baja y después grupo a grupo. Nada se renderiza en calidad final sin su visto bueno.
- **Avance (4-12):** grupo A aprobado por él (21 variantes); grupo B (pecho, hombro y tríceps, 32 variantes) en verde con 3 vaivenes y en vídeo en baja para su revisión. El B lo aprobó también. El grupo C (pierna y glúteo, 21 variantes) está en verde y pasa a vídeo en baja. Queda el D. Las lecciones de cada grupo están en `PLAN_REVISION.md`. La principal del B es que el inicio lo marca dónde está el mango o la barra, no un ángulo de codo de las guías. La del C es que la máquina sigue a la pierna y que el tronco gira sobre su apoyo de la espalda. El C también lo aprobó. El D (colgados, suelo, mancuernas y cardio: 15 ejercicios) está en verde y lo aprobó el 5-12: los cuatro grupos del hombre (96 vídeos para los 66 ejercicios) están aprobados. Decidió dejar el render final para una noche (`Animaciones/render_final_noche.sh`, unas 6 h) y hacer la mujer antes de meterlos en la app. Su lección principal: cerca de recto se interpola el ángulo del codo o de la rodilla, no la distancia, y el polo del codo de la IK es el mismo que el que fija la muñeca.
- **La mujer (15/16-12).** Mismas fichas, mismo método: `cuerpos/mujer_hd.blend`, `c.mujer` (sale del nombre del .blend) y escala k = 0,832.
  - Todo ajuste suyo va detrás de `c.mujer` (diccionarios `*_M` junto a los del hombre), así los 96 vídeos del hombre no cambian.
  - Sus proporciones no son las del hombre por k:
    - hombros un 14 % más estrechos;
    - brazo más corto (antebrazo hasta la palma ×0,77, no ×0,83);
    - muslo más corto;
    - brazos más finos.
  - De ahí salen casi todos los arreglos:
    - máquinas algo más estrechas o menos profundas (`MAQ_ANCHO_MUJER`, `MAQ_FONDO_MUJER`);
    - palancas acortadas a su antebrazo (predicador);
    - el manillar de la bici subido;
    - coger el puño ancho de la asistida más cerca de la base;
    - mancuerna de 8 kg en el rumano;
    - en los bancos, los pies detrás de la pata delantera.
  - El revisor escala los radios de sus brazos (`ESC_RADIO` en `auditar.py`): con los del hombre salían choques falsos.
  - Los cojines se hunden lo medido en cada uno (`ajustar_equipo`).
  - Un cambio de la máquina en una pose se marca en el objeto de Blender (`o["rf_mujer"]`), no en `c.obj`: `_hundidos` deja `c.obj` y el contexto como estaban, porque las poses de prueba ensuciaban las cachés y daban tirones y empalmes de 87 cm.
  - Ojo con los nombres repetidos en un módulo: el ajuste del remo sentado no se aplicaba porque otro `REMO_M` lo pisaba.
  - Tirones de los últimos (16-12): casi siempre son un tope o una raíz que deja de existir, no el ritmo. La dominada supina pedía el codo a 40° arriba y su brazo no llega (el cuerpo saltaba 5 cm el último fotograma): a 45°. El remo iso neutro frenaba la palanca en seco a 70°: a 76°. El jalón supino giraba el codo de golpe a mitad: otro polo de arriba. Para encontrarlos: `RF_TRAY=<npz>` en `auditar.py` y comparar la velocidad de `pide_*` (lo que se pide) con la del hueso: si ya salta lo pedido, el fallo está en la trayectoria; si no, en la IK.
  - `LIMITES_EJ` admite excepciones de un solo cuerpo con la clave `(ejercicio, agarre, sexo)`. La primera: el T-bar neutro de la mujer (abajo el brazo cuelga piel contra piel junto al costado; revisado en imagen).
  - La pasada entera, auditoría y vídeo en baja de las 96: `Animaciones/videos_baja_mujer.sh` (salta lo que ya tiene vídeo en `renders/prueba_baja`).
- **Cómo se revisa ahora:**
  - `scripts/fichas_tecnica.py`: cada técnica en números con su margen (`LIMITES_EJ`: excepciones por ejercicio, solo tras mirarlo en imagen).
  - `scripts/auditar.py`: mide la repetición entera sin render (unos 30 s), con verde o rojo por punto, choques, palma en el mango, fluidez y empalme.
  - `scripts/afinar.py`: prueba rejillas de parámetros contra la ficha en segundos.
  - `RF_SEMILLA=n` cambia el vaivén natural para comprobar que no depende de él.
  - `RF_BAJA=1` en `video_ejercicio.py` saca la prueba en baja (mitad de tamaño, 8 muestras).
- **Brazos (`scripts/brazo.py`):**
  - El codo se calcula exacto en el plano de su polo, en el marco del tronco.
  - `cinematica.poner` gira el brazo sobre el eje hombro-muñeca hasta dejarlo ahí, porque el polo de Blender se desviaba 10-20 cm.
  - En tirones y empujes con las dos manos, `brazo.arco` hace que el codo salga de ~170° (nunca recto del todo) y se cierre a ritmo.
  - `brazo.igualar` iguala los dos brazos.
  - Los ejercicios que aún suponían la palma a 33 cm del codo (son 40) hay que pasarlos a esto.
- **Piloto (3-12):** jalón prono, supino, V y paralelo, remo sentado con V y con barra, y curl inclinado. Todos en verde con tres vaivenes; los vídeos en baja están en `renders/prueba_baja/`, esperando su veredicto.
- **Hecho antes de la suspensión:** los grupos A (espalda y brazos), B (pecho, hombro y tríceps), C (pierna) y D (core y peso libre) del hombre. Falta lo siguiente:
  - revisar y corregir TODOS con el método del piloto, si él lo da por bueno;
  - la dominada aprobada tiene la barra 1,6 cm dentro de la cabeza arriba;
  - la versión de mujer;
  - meterlos en la app: el maniquí según el sexo del usuario, las vistas que se pasan y el selector de agarre;
  - la elevación con tobillera (no hay modelo de tobillera).

## Objetivo, alternativas y asesoría (16-12, 4.139.0)
Él, desde el gimnasio: «apertura de hombros en máquina no puedo hacerla porque no está la máquina… un botón… otra opción lo más parecida»; «un sistema para asesorar la rutina… un botón para solicitar una asesoría… te lo manda a ti directamente»; «dependiendo de tu objetivo, tiene que ser un tiempo de descanso u otro»; «habrá gente que tenga su rutina hecha y se la hace manualmente».
- **`src/fit/pautas.js`** (sin React, se prueba con node):
  - `objetivoDe(est)`: `perfil.objetivoId` (o el nombre viejo), `perderGrasa` y `fisico`.
  - `pautaDe(est, ej)`: series, reps y descanso de ese ejercicio con su objetivo. Básico (`esBasico`, los de los huecos básicos del generador) o resto.
  - `ajustarRutina`, `consejoObjetivo` y `alternativas(est, ej)`: coseno entre las cabezas que trabaja (`z`), más si es el mismo músculo y mucho más si es el mismo movimiento (`FAMILIAS`).
- **Objetivo nuevo** `fuerza_musculo` («Ganar músculo y fuerza»): básicos 4 × 5-8 con 3 min, el resto 3 × 8-12 con 1:45. «Y también perder grasa» con cualquier objetivo suma 15 min de cardio suave al final.
- **Rutinas** lleva arriba `TarjetaObjetivo` (`src/fit/objetivo.jsx`): el objetivo (Cambiar), la pauta, «Ajustar reps y descansos» (enseña antes y después por rutina; series y pesos no se tocan) y «Pedir asesoría».
- Todo ejercicio que se añade (editor de rutina o en el entreno) sale con la pauta de su objetivo.
- **Alternativas:** en el entreno (menú ⋯ › Alternativas, antes «Sustituir») y en el editor de rutina (icono de copiar), «Las más parecidas» con su %; en la ficha, «Si no está la máquina». Ejercicios nuevos para eso: cruces en polea de arriba abajo, aperturas con mancuernas, pájaros en polea y pájaros con mancuernas (aún sin vídeo).
- **Tutorial:** «Y también perder grasa» en el objetivo y el paso «¿Quién monta tu rutina?» (Házmela tú / Ya tengo mi rutina, la meto yo). Con la propia no hay rutinas, se saltan lugar y lesiones y el final explica la pauta.
- **Asesoría:**
  - La app manda a `/api/fit` `asesoria_pedir` el objetivo, lo que cuenta, la rutina (o todas) y una foto de sus datos (`datosParaClaude` + rutinas en JSON). Tabla `fit_asesorias` (migración `randomfit_asesorias`). Una a la vez; `asesoria_mias` y `asesoria_cancelar`.
  - La contesta la **tarea programada de Claude «asesorias-randomfit»** (cada hora de 9 a 23 h, en el PC con la app de Claude abierta), con el conector de Supabase: deja `respuesta = { texto, rutinas }` y `estado = hecha`.
  - En la app sale «Tu asesoría está lista» en Rutinas. Cada rutina propuesta se aplica con un toque: la de antes queda como copia «(antes de la asesoría)».
- Su objetivo (Manu) se puso en su copia el 16-12: `fuerza_musculo` y perder grasa (el texto de antes, en `perfil.objetivoAntes`).
- **Físicos (4.142.0):** él eligió el estilo A (el maniquí blanco de los vídeos). 2 filas × 5 («Con músculo» / «Sin músculo marcado», de 1 = muy delgado a 5 = con bastante grasa), hombre y mujer.
  - Se renderizan con `RandomFit/Animaciones/scripts/fisicos.py rejilla <sexo> <carpeta> A` (MPFB: `weight` 0-1, `muscle` 1,0 o 0,2-0,25, barriga desde weight 0,45; vista girada 22°, luz `A_rej` lateral; brazos algo separados para que la mano no tape la entrepierna). Unos 2 min por sexo. Nunca a la vez que otro Blender.
  - Están en `fit-fisicos/<sexo>_<gym|normal>_<n>.webp` (300×600, 122 KB las 20) y las sirve Pages.
  - Paso «¿Cuál se parece más a ti?» detrás del avatar (donde se elige el sexo), también en «Cambiar» del perfil; y en Ajustes › Tu perfil › Tu físico. Se guarda `perfil.fisico` («gym4», «normal2»…). Datos y nombres en `pautas.js` (`fisicoDe`, `FILAS_FISICO`), selector en `src/fit/fisico.jsx`.
  - Cuenta en la rutina generada (nivel 4-5: 10 min de cardio aunque no marque perder grasa), en `consejoObjetivo` (con grasa: que marque perder grasa; delgado: comer por encima; sin músculo y fuerza: técnica primero) y en la asesoría (el contexto lo describe en palabras).

## Aviso de fin de descanso (15-12, 4.118.0)
Él pidió la cuenta atrás en la isla dinámica o un aviso con +15 / −15 / Omitir. **Una web no puede hacer eso en el iPhone:** la isla dinámica (Live Activities) es solo para apps nativas, y los avisos de una web ni cuentan hacia atrás ni llevan botones en iOS. Se hizo lo que sí se puede:
- Al marcar una serie, la app manda la hora del fin a `/api/fit` «descanso» (`src/fit/aviso_descanso.js`). +15 / −15 la mueven, Saltar, Terminar y Cancelar la anulan. El temporizador del cronómetro también avisa («Tiempo»).
- En el servidor, `rderandom-backend/cloudflare/descanso_fit.mjs` es un Durable Object (uno por persona, binding `FIT_DESCANSO`) que pone una alarma a esa hora y manda el push. El aviso va **sin sonido** (`silencio` → `silent` en `sw.js`), con etiqueta `fit-descanso`, así que cada aviso sustituye al anterior. La suscripción viaja en cada llamada y no se guarda en ninguna tabla; usa las mismas claves VAPID que RandomFood.
- El permiso se pide la primera vez que marca una serie: tiene que ser dentro del toque, por eso no hay nada que espere antes. En iPhone solo funciona con RandomFit en la pantalla de inicio y abierto desde ahí.
- Al volver a la app, los avisos de descanso que se quedaron en pantalla se cierran.
- (4.118.2) Ajustes › **Avisos**: dice si están activos, bloqueados o si falta poner la app en la pantalla de inicio; «Activar avisos» y «Probar (llega en 10 s)» para bloquear el móvil y ver que llega.
- (4.118.1) La barra del entreno en marcha (`button.rf-marcha`) necesita el `button` en el selector: `.rf-app button` le quitaba el fondo.
- Si algún día quiere la isla dinámica de verdad, hace falta una app nativa (Swift + ActivityKit, un Mac con Xcode y la cuenta de desarrollador de Apple).

## El entreno empieza como acabó el anterior (15-12, 4.117.0)
Lo pidió él desde el gimnasio:
- **La sugerencia del entrenador es solo una nota** (la línea con el icono del entrenador). La app ya no cambia los pesos ni las series por ella: quien quiera la sigue.
- **Las casillas salen vacías, con lo de la última vez en gris** (`kgGuia` / `repsGuia` en cada serie, de `ultimaSesion`; si no hay, el peso de la rutina y el mínimo del rango). Él escribe lo que quiera; si le da al check sin escribir, se rellena con lo gris.
- **Al terminar, la rutina se guarda como acabó** (`M.rutinaComoAcabo`): los ejercicios añadidos, quitados, sustituidos y su orden, y el número de series. Cada ejercicio del entreno lleva `re`, el id de su ejercicio en la rutina. El peso que la rutina ya tenía en cada serie no se toca (son los «pesos de antes» de las fases); las series nuevas se guardan con el de hoy. Si cancela el entreno, la rutina no cambia.

## Demostraciones en la app (15-12, 4.116.0)
- `src/fit/demo.jsx` (`DemoEjercicio`), en la ficha del ejercicio encima del maniquí: el vídeo de UNA repetición que se repite solo, con selector de agarre (si hay varios) y de vista (De lado / De frente / Detrás...).
- Los vídeos están en el repo, en `fit-videos/` (se sirven desde Pages): `<ej>[__agarre]_<sexo>_<vista>.mp4`, 480×640, unos 30 KB cada uno, y `fit-videos/indice.json`. La app solo enseña lo que está en el índice; sin vídeo, no sale nada.
- Los deja `RandomFit/Animaciones/scripts/exportar_app.py [hombre|mujer]` a partir del render final (`renders/videos` + `renders/fotogramas`); no rehace lo que ya está.
- La mujer tiene los suyos (`_mujer`) desde el 17-12: 96 variantes; si faltara alguno, ve el del hombre.
- **Carga rápida (16-12, 4.134.1).** Él: «tardan muchísimo en cargar… algunas veces ni cargan». Ahora el índice se pide al abrir la app; cada vídeo se guarda en el móvil (Cache Storage `rf-demos-<v>`, con `v` del índice: un índice con otra `v` estrena caché y borra la vieja) y se enseña como blob, así que desde la segunda vez sale al instante y sin red. Los de la rutina de hoy se bajan solos al abrir (`precargarDemos`, en `FitApp`; nada con ahorro de datos o 2G). Al abrir una ficha se bajan detrás sus otras vistas y agarres. Mientras llega pone «Cargando…», reintenta dos veces si falla y, si el móvil no deja reproducir solo (ahorro de batería), sale un botón de play.
- Se publicó compilando en una copia limpia del repo (`git worktree`, con `node_modules` enlazado) porque había cambios sin guardar de otras sesiones (MDM) en la carpeta: `npm run publicar` mete en la build todo lo que haya.

## Pendiente
- Subir fotos de perfil (hace falta un almacén de archivos).
- Poses del avatar.
- Vídeos 3D: los del hombre (15-12) y los de la mujer (17-12) están subidos, 96 variantes cada uno.
- Lo que él vaya pidiendo al usarla.
- Revisar la rutina cuando haya 2-3 semanas de datos: con `datosParaClaude` o leyendo la copia `-fit`.
- Su peso real: se apunta en la app.
- **Orden que marcó él (3-12):** primero los vídeos 3D de todos los ejercicios, después meterlos en cada ejercicio y luego lo siguiente:
  - notificaciones de varios tipos;
  - el cronómetro de descanso visible con el móvil bloqueado;
  - usar RandomFit desde el reloj inteligente;
  - seguidores, con dos pestañas arriba en Comunidad. Propuesta: «Todos | Siguiendo», ambas por orden de llegada; sin confirmar.

## Icono (1-12, 4.32.4)
El mismo diseño en RandomStudio (dorado), RandomCash (verde, con €) y RandomFit (naranja, con mancuerna). Él eligió entre 4 bocetos la **variante D**:
- la R en medio, en Arial Bold como la del Studio;
- el filo redondeado del color de la R;
- el símbolo abajo a la derecha (no se pinta por debajo de 40 px).

Todos los tamaños (iPhone 180, 192/512, `build/*.png` y `*.ico`, y el icono incrustado en `index.html`) salen de `tools/iconos_apps.py` (`npm run icono`). Con `python tools/iconos_apps.py bocetos <png>` se saca otra hoja de variantes.
