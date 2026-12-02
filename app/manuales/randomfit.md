# RandomFit (su gimnasio)

Lee esto antes de tocar:
- `src/fit/*`;
- el enganche en `src/main.jsx` (`#fit` / `fit.html`);
- `electron/main.cjs` (`fit-abrir`) y `electron/preload.cjs` (`abrirFit`);
- la entrada propia `src/entrada_app.jsx` (desde la 4.31.0 ya no está en la barra lateral de ningún perfil: él quiere
  RandomFit aparte del Studio, «que se pueda entrar sin tener que elegir el perfil». Se entra solo por
  `https://manugrraa.github.io/random-studio/fit.html`, con la cuenta guardada en ese dispositivo o «Entrar con Google»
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
  - Vistas: Hoy, Rutinas, Historial, Progreso, Entrenador, Ejercicios y Ajustes.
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
  - **Historial:** calendario del mes y lista.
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

## Pendiente
- **Red social de RandomFit** (2-12, lo pidió él; esperando que elija las credenciales):
  - un feed de los entrenos terminados de un grupo privado, por orden de llegada y sin algoritmo;
  - al terminar, se sube solo;
  - fotos de perfil con maniquíes de colores en poses de gimnasio.
- Lo que él vaya pidiendo al usarla.
- Revisar la rutina cuando haya 2-3 semanas de datos: con `datosParaClaude` o leyendo la copia `-fit`.
- Su peso real: se apunta en la app.
- Avisos al móvil (como RandomCash) si los quiere: recordatorio del entreno del día y fin del descanso con la pantalla bloqueada.

## Icono (1-12, 4.32.4)
El mismo diseño en RandomStudio (dorado), RandomCash (verde, con €) y RandomFit (naranja, con mancuerna). Él eligió entre 4 bocetos la **variante D**:
- la R en medio, en Arial Bold como la del Studio;
- el filo redondeado del color de la R;
- el símbolo abajo a la derecha (no se pinta por debajo de 40 px).

Todos los tamaños (iPhone 180, 192/512, `build/*.png` y `*.ico`, y el icono incrustado en `index.html`) salen de `tools/iconos_apps.py` (`npm run icono`). Con `python tools/iconos_apps.py bocetos <png>` se saca otra hoja de variantes.
