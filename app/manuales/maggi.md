# Maggi (la app)

Compañero por voz del portátil: «Oye Maggi…». Es un **programa aparte** (Electron + Python) en `<RandomStudio>\Maggi`:
`codigo/` (repo git local, no se publica), `datos/` (ajustes, charlas, muestras de voz) y `App/Maggi.exe`. No va en este repositorio.

- **RandomStudio** solo pone `electron/maggi_enlace.cjs`: lee `Maggi\datos\enlace.json`, se conecta a su tubería local (nombre nuevo en cada
  arranque) y le pasa la cuenta de Claude, la clave de fish.audio y el estado de los ordenadores (`src/remoto.js` → `maggiEstado`).
  Las claves viajan solo por la tubería; Maggi las guarda cifradas con la cuenta de Windows.
- **Estados:** reposo → escuchando → pensando → hablando → escuchando unos segundos → reposo. Acaba con silencio o «ya está», «para», «gracias».
- **Oído** (`py/oido.py`): detector entrenado (`oye_maggi.npz`) y, si salta, Whisper lo confirma. Todo en el equipo.
- **Cerebro** (`cerebro.cjs`): Claude Code abierto, Sonnet 5.6 (Opus se elige en Ajustes). Solo lee; no escribe archivos ni ejecuta comandos.
- **Manos** (`manos.cjs`, `py/manos.py`): ventanas, música, volumen, abrir, sesiones, historias, checklist, recordatorios, mirar la pantalla.
- **Modo noche** 23:30-9:00: nada suena, contesta en pantalla. **Modo streamer:** micro cerrado y oído apagado; solo lo quita Manu.
- **Desde fuera** (Stream Deck): `Maggi.exe --hablar | --streamer | --noche | --callar`.
- **Compilar:** `npx electron-builder --win dir` en `codigo` (sale a `_salida`) y copiar a `App`. Se abre con el Programador de tareas, nunca
  desde la terminal de Claude (burbuja MSIX).

- **Siempre encendida:** clave Run de Windows (entre comillas: sin ellas no arrancó) y la tarea «MaggiSiempre», que la abre cada 2 min si no está.
  Si Manu la apaga desde el icono del reloj, `datos/apagada` hace que el guardián la respete.
- **Borrar:** solo a la papelera y en dos pasos; el código exige un sí suyo en un turno posterior y rechaza grabaciones, proyectos enteros y RandomStudio.
- **Parrafadas:** cuanto más habla, más pausa se le deja (0,85 s → 2,4 s); si añade algo mientras piensa, se junta.

- **Encargos (0.3.0):** `encargar` + `confirmar_encargo` (el código exige un sí en un turno posterior) guardan `datos/encargos/<id>.json`.
  La sesión de RandomStudio los recoge con `python -X utf8 encargo.py escuchar` en segundo plano (en `Maggi\codigo`): al acabar, imprime el
  encargo; hay que **volver a lanzarlo**, marcar `recibido`, trabajar y marcar `hecho|duda|no "frase"` (la app lo dice al momento).
  Si nadie escucha en 60 s, manda un mensaje entre sesiones, que Claude puede retener hasta que Manu lo permita.
  El sí de un encargo vale para ese trabajo; publicar algo suyo, comprar, mandar mensajes o borrar para siempre se le sigue preguntando.

- **Micro:** se guarda por nombre (`microNombre`; Manu quiere el RODE NT-USB). Windows le cambia el identificador y la coletilla al reenchufar.
  Si falta, avisa, usa otro de verdad (el de Voicemod viene mudo) y vuelve solo cuando aparece.
- **De noche:** el primer filtro se abre un poco y «alguien habla» se decide con ganancia; lo que se transcribe no se toca. `casi` en el log = estuvo a punto.
- **Entrenar:** pestaña «Oye Maggi» o pedírselo hablando; de noche pide voz de noche. Rechaza lo que no se parezca a la frase.

- **Susurros:** el detector de voz (Silero) no los ve: en una habitación tranquila basta con sobresalir del fondo (`aire` en oido.py), y el
  entrenamiento aprende cada muestra también susurrada (`py/susurro.py`). Sin muestras suyas casi no le reconoce.
- **Tres rondas de diez** (idea de Manu): susurro, normal y mal (sin vocalizar); el tipo va en el nombre del archivo (`entrenamiento/suyas/<tipo>-…wav`).
  Una de cada cuatro se guarda para examinarse y el % se da por ronda. Mientras entrena, ningún otro estado puede sacarle (`cambiar`).

- **Hablar por encima** (`encima` en oido.py): mientras habla, si oye a Manu se calla (`corta`) y la misma frase sigue. `nuevas` descarta su propia voz
  (compara con lo que está diciendo); si su voz se cuela por el micro (`fuga`), exige que él suene más fuerte que el eco.
- **Dictado en directo** (`escribir`, evento `parcial`): el texto sale mientras habla; en la primera pausa queda hecho el entero. Frase a medias («que...») = se espera 3 s.
- **No inventar** (`dictar`): la pista de Whisper son nombres, NUNCA frases de ejemplo (un soplido acababa en «siguiente canción»). Poca voz = segunda opinión sin pista.
- **Su nombre**: se dice con el acento en la i; a la voz se le escribe «Mayíi» (medido: «Mayí» cargaba la a).

- **Logo** (28-12, lo eligió él): ecualizador dorado que forma una M. Sale de `codigo/marca/logos.py 1 oro`; en `Maggi.exe` se mete con rcedit y con Maggi cerrada (parar antes la tarea MaggiSiempre o Windows no suelta el archivo).
- **Cambiar el logo**: Windows guarda el dibujo por nombre de archivo. Cada logo, un `.ico` con NOMBRE NUEVO en `ICO_WIN` (main.cjs): la ventana (`setAppDetails`), la bandeja
  y los accesos se actualizan solos al arrancar. Comprobarlo mirando la barra de tareas de verdad, no solo el archivo.

- **Avisos** (0.6.0): se van solos (7,5 a 15 s según lo largo); con el ratón encima se quedan, se oscurecen, enseñan el texto entero y una flecha para ocultarlos. La ventana de bordes
  deja pasar el ratón; `mirarRaton()` (main.cjs) mira su posición solo mientras hay avisos.
- **Modo enter** (0.7.0, `cfg.envio`): lo que dice se manda al decir «enter», no al callarse (tarda unos 0,3 s). `con_enter()` en `oido.py`: «entel», «ente»… valen; «el modo enter» o «la diferencia entre» no.
  Lo callado no se guarda y lo ya dicho no se vuelve a transcribir (si no, con ruidos iba por detrás). Tres minutos callado sin «enter»: queda escrito en la caja, sin mandar. Se cambia en Ajustes o
  diciendo «activa el modo enter / automático» (`CAMBIA` en main.cjs y `CAMBIA_MODO` en oido.py: van a la par).
- **Stop** (0.9.0, la palabra la eligió él): tira lo dictado en los dos modos; mientras hablo o pienso, me calla. `con_stop` en `oido.py`: «stop», «estop», «etop», «e top» valen por su forma; lo parecido («esto», «top»), solo si va
  suelto y `otra_vez()` lo confirma. «Dale al stop», «que diga stop» o «el stock» no borran. Sale el aviso «Borrado» con lo que se ha tirado. Susurrado se escapa a veces, y un «top» final tras una pausa puede borrar.
- **Al decir «enter»** (0.9.0, `quieta` en main.cjs): la luz se apaga en ese momento y el oído pasa a `espera`: no transcribe, solo dice si hay voz; siguen valiendo «oye Maggi», «para» y «stop». Vuelve a escuchar solo si la
  respuesta acaba en pregunta.
- **No hablarle encima** (0.9.0, `seHaCallado`): espera 1,2 s de silencio de verdad. Antes había un tope de 60 s y le pisaba. Tras el «enter», si a los 45 s siguen las voces (tele, otra persona), la respuesta queda escrita en un aviso.
  Un susurro después del «enter» no cuenta como voz.
- **Fotos y vídeos** (0.10.0, `adjuntos.cjs`, `py/dicho.py`): en «Hablar», con el clip, arrastrando a la ventana o con Ctrl+V (también una captura). Hasta 12 por mensaje, con texto o sin él; si los pone y lo cuenta por voz, van con esa frase.
  Se copian a `datos/adjuntos/<día>/<hora>-<nombre>.<tipo real>` y el original no se toca. Al lado, en `<archivo>.vistas`: imagen a 1568 px, de 2 a 8 fotogramas, miniatura y `dicho.txt` (10 primeros minutos, Whisper de aquí).
  El tipo se mira por dentro, no por la extensión. Lo que quita antes de mandar va a la papelera; nada más se borra. Lo puesto sin mandar sigue ahí al reabrir (`pendientes.json`).
- **Qué ve el cerebro:** esas vistas (24 imágenes como mucho si hay vídeos), nunca el archivo entero. Si a los 12 s no ha acabado de oír el vídeo, lo dice y lo oído va con el mensaje siguiente. Con «stop», si Claude falla o si no era para mí, los archivos vuelven a la caja.
- **Embudo:** `encargar` tiene `adjuntos` (nombres; sin ponerlos, todos los del mensaje) y `para` (sesión o proyecto). Un encargo por tema. En el JSON: `para`, `adjuntos` (ruta, tipo, vistas, dicho) y `aviso`. `encargo.py escuchar` enseña las rutas y a dónde va; quien coordina se lo pasa a esa sesión.
- **Cuándo pide su sí:** con fotos o vídeos en las últimas 24 h, el encargo va directo solo si SUS palabras piden algo o cuentan un fallo (`PIDE_ALGO`, main.cjs) o si dice que sí a una pregunta mía. La foto sola, «mira esto» o «¿qué pone?» no bastan: pregunta. Leer con Read sus propios adjuntos no cuenta como «leído de fuera»; cualquier otra cosa, sí.
  Lo que no tapa: si pide algo y además la foto lleva una orden escrita, el código no distingue un encargo del otro. Ahí están las instrucciones del cerebro, el aviso con el título y el campo `aviso` con sus palabras exactas: quien reparte lo comprueba.
- Varios encargos en el mismo segundo llevan `-2`, `-3` (antes se pisaban). `confirmar_encargo` vale para todos los del mensaje, o solo algunos con `solo`.
- Hace falta `ffmpeg` y `ffprobe` (los de winget).
- **«Enter» susurrado** (0.10.0, `fin_enter` en `oido.py`): «andar» al final vale por «enter» si una segunda escucha lo confirma; «ander», «ender» y «entar», sueltos, valen sin confirmar. En automático tampoco se queda escrito el «enter» del final. Un «andar» de verdad, suelto tras una pausa, puede tomarse por «enter» alguna vez.
- **La escucha se pone sola** (0.10.1): `Maggi/.claude/settings.local.json` lanza `encargo.py gancho` al abrirse la sesión de Maggi y al acabar cada respuesta (SessionStart y Stop, `asyncRewake`; con una de reserva, `datos/encargos/.reserva`): espera de reserva si ya hay otro escuchando y, con un encargo, sale con 2 y la despierta. En las demás sesiones se va solo, y acaba si Claude se cierra. La escucha mira cada segundo y recoge también los mandados por mensaje que nadie cogió (`via: mensaje`): Claude retiene esos mensajes hasta que él los aprueba y caducan.
- **Despertar solo con su voz** (0.11.1; `py/oido.py`, `comprobar`): el detector ligero salta y entonces hacen falta dos cosas: que ponga «Oye Maggi» y que la voz sea la de Manu. Se rechaza si:
  - `otra voz`: la huella se parece menos de 0,64 a la suya. De eso no se apunta lo que se dijo.
  - `llama a otro`: sin pista se oye «Oye, Mario», «oye, mira», «oye, macho»… (lista `OTROS`).
  - `se lo inventa la pista`: sin pista no queda nada o queda «gracias», o pone «siguiente canción» sin que se haya dicho.
  - **La huella** (`py/huella.py`, pesos en `py/huella.npz`, 2,6 MB, del codificador de voces de Chatterbox, licencia MIT; ya estaba en el equipo): solo numpy, en el procesador. La suya sale de `datos/entrenamiento` (suyas, acento y negativas) y se guarda en `datos/mi_voz.npz`. Se hace sola en el primer arranque (de 12 s a unos minutos si el equipo va cargado, aparte; hasta que acaba no filtra por voz) y se rehace al arrancar o entrenar si hay grabaciones nuevas. Con menos de 5 «Oye Maggi» suyos no filtra por voz. De los demás no se guarda nada.
  - **Registro**: `despierta` y `casi` llevan `voz` (0 a 1), `oido` (con pista) y `texto` (sin ella), y `casi` lleva `porque`. Si un día no le oigo, mirar `casi` con `porque: "otra voz"`: ahí está la nota de su voz.
  - Umbrales en `huella.py`: `JUSTA` 0,64 y `CLARA` 0,72.
- **«Oye Maggi» entero y antes** (0.16.0, `juzgar` y `leer_dos` en `oido.py`): hace falta el «oye» pegado al nombre; ya no basta «Maggi» ni «oye» sueltos, por alta que sea la nota.
  - **Motivos nuevos en `casi`**: `solo dice mi nombre` (`solo_nombre`: «el software de Maggi», «dile a Maggi») y, dentro de `se lo inventa la pista`, `inventada` (las dos lecturas coinciden en todo menos en la llamada).
  - **Orden de `comprobar`** (0.18.0): la huella va en un hilo a la vez que la lectura; si sale otra voz, se tira lo leído. Se lee con pista y sin ella codificando una sola vez, con 10 s de relleno (`RELLENO`). Solo si no cuadra se repite con 30 s, y esa decide.
  - **`ESTRICTO`** (apagado): encendido se cuela algo menos, pero pierde más llamadas susurradas.
  - **`vigilar`**: tras un rechazo espera 0,35 s, salvo que la nota suba más de 0,1. Con 0,4 s o más de atraso mira la mitad de veces.
  - **Prioridad**: el oído se pone en prioridad normal; heredaba la baja de la tarea de Windows.
  - **Registro**: `despierta` y `casi` llevan `cola` (segundos de atraso), `ms` ([huella, lectura corta, lectura larga]) y `total` (lo que tarda de verdad). `casi` solo guarda lo oído si suena a llamarme (`se_apunta`); del resto, números y motivo. `flojo` apunta lo que se quedó cerca y no saltó.
  - **Medido**: de que acaba «Maggi» a despertar, mediana de 525 a 337 ms (p90 de 638 a 721); llamadas suyas 37 de 38 en las dos; «Maggi» sin llamar, en audios montados, de 31 a 17 de 51. Flojo aún: «oye … Maggi» con palabras en medio y las llamadas que piden la lectura larga.
- **La llamada no se escribe ni se manda** (0.13.0, `tras_llamada` y `RESTO` en `oido.py`): lo dictado empieza justo después de «Oye Maggi», cortando en la pausa si la hay; si queda un resto («Hola, Maggi», «Oye, Badi») o un «gracias» inventado al principio, se quita. «Oye, mami» y parecidos valen como llamada solo si la voz es la de Manu sin duda (`CLARA`). La huella separa las llamadas normales de las susurradas y se rehace una vez al arrancar; hasta que acaba no se filtra por voz.
- **Voz antes y texto a la par** (0.11.0):
  - **La voz suena según llega** (`pedirVoz` en `main.cjs`, `porTrozos` en `ui/oido.js`): arranca con el primer cuarto de segundo de audio en vez de esperar el mp3 entero. Si la red va más lenta que la voz, hace una pausa y sigue. La velocidad se pone al sonar (`playbackRate`, sin cambiar el tono); al servicio nunca se le manda.
  - **Conexión abierta** mientras pienso (`calentarVoz`), y el cerebro se vuelve a arrancar con «oye Maggi» si se había cerrado.
  - **Primera frase:** si el texto llega poco a poco y la frase es larga, vale cortar en una coma (24 letras o más). Las siguientes se piden por adelantado.
  - **Frase corta antes de lo que tarda** (0.18.0: la dice la app, no el cerebro, que casi nunca lo hacía; `CORTAS`, `corta`): en cuanto coge una herramienta, «A ver, lo miro.» al mirar, «Vale, lo preparo.» al encargar, «Voy.» con ventanas, música o programas. Son 12, grabadas con su voz y el modelo gratuito en `datos/frases/<voz>/` (`grabarFrases`, a los 20 s de arrancar y al cambiar de voz). No la dice al terminar, borrar o cambiar de modo, ni de noche o si se lo ha escrito. Después vuelve a «pensando» (`t.pausa`).
  - **Texto a la par:** cada frase sale en el chat y en el borde al empezar a sonar; al acabar o cortarme, queda entera. En el historial se guarda entera desde el principio. Sin voz (noche, escrito por él, streamer) el texto sale al llegar.
  - **Si él sigue hablando** con la respuesta lista: pone «Ya lo tengo, te lo digo cuando acabes». El silencio de 1,2 s cuenta desde que se calla de verdad (`hace` en el evento `voz` del oído).
  - **Registro:** `voz: empieza a sonar a los N ms (texto A, frase B, audio C)` y `voz: ya se oye a los N ms`. Audio − frase = lo que tarda fish.audio en dar el primer trozo.
  - Si fish.audio falla antes de sonar, voz de Windows, como antes. Si se corta a medias, suena lo que llegó y queda en el registro.
- **Cambiar de modo hablando** (0.18.1; `CAMBIA` en `main.cjs`, `CAMBIA_MODO` y `HABLA_DE_ENTER` en `oido.py`: si cambias una lista, cambia la otra): valen «activa el modo enter», «cambia el modo a enter» y «cambiar el modo a automático». El «enter» detrás de «modo», «modo a», «modo al», «modo de» o «modo en» es parte de la frase, no la orden de mandar.
- **Las historias, en orden** (0.18.2; `sesiones.cjs`): la fecha de una terminada es la de su vídeo; sin vídeo aquí, la de terminada, salvo que la compartan varias en la misma hora (marcadas de golpe): entonces, la de creada.
- **¿Es él o un vídeo?** (0.18.3; `py/oido.py` `quien`, `py/huella.py` `OTRO`): mientras espero para contestar tras un «enter», comparo la voz que suena con la suya en tramos de unos 8 s. Dos seguidos por debajo de 0,72: es otra voz y contesto (unos 10 s). Si dudo, espero como antes, hasta 45 s. Con una sola comprobación, 8 de 198 tramos suyos pasaban por otro; con dos, ninguno. Se apunta en el registro como `quien`. En automático no se usa.
- **Shorts propuestos** (0.20.2, `tareas.cjs`): la fase `propuesto` (con día y hora, sin programar en YouTube) cuenta como vídeo de ese día, marcada aparte, y no es tarea suya. RandomStudio los calcula en `planYt()` y tiene que mandarlos (`src/maggi_videos.js`); hasta entonces Maggi avisa de que no le constan.
  - `calendario_tareas` sin acción trae también `estos_siete_dias`: lo que hay de verdad cada día. Que un propuesto cambie de hueco solo no se apunta en el registro.
- **Informe en blanco** (0.20.1; `main.cjs`, `informes.cjs`, `py/delante.py`): si Windows daba por tapada la ventana al abrirla, Chromium no la pintaba y se quedaba en blanco. Ahora no lo calcula (`CalculateNativeWinOcclusion` quitado) y el informe pinta siempre (`backgroundThrottling: false`).
  - **Comprobación:** «delante, comprobado» mira también que haya algo dibujado (`pintado`) y que la página tenga piezas o letras. Si no, o si no arranca en 6 s, se hace de nuevo una vez y queda en el registro. «No lo veo» lo saca siempre en una ventana nueva.
- **Tareas del día** (0.19.0; `tareas.cjs`): `tareas` (números, una frase hecha y el detalle), `tarea` (añadir, cancelar, hecha, recuperar; solo un día), `calendario_tareas` (lo fijo de cada semana) y `checklists` (leer, buscar y marcar un punto).
  - **Datos:** `datos/tareas/calendario.json` (lo fijo), `<AAAA-MM-DD>.json` (lo de ese día) y `videos.json` (lo último que mande RandomStudio: mensaje `{tipo:"videos"}` por la tubería). El día va de 6:00 a 6:00, hora de Madrid.
  - **Qué cuenta:** el vídeo del negocio que toque, lo que le espera en RandomHistorias y lo que añada. Los opcionales van aparte, «si te da tiempo». De las checklists se dice cuántas hay.
  - **Vídeos:** sin datos de RandomStudio de menos de 24 h, lo que haya en `%APPDATA%\RDeRandom Studio`; lo que no se sepa va en `no_se`. Cancelar no toca MDM, RandomStudio ni las checklists. En modo streamer no salen títulos.
  - **Atrasados** (0.19.2): si ese día no hay vídeo puesto, el detalle dice los de los 14 días anteriores que no constan publicados. RandomStudio manda los vídeos desde la 4.194.2.
  - **Publicados** (0.19.3): revisado o en Drive NO es publicado. Los que él confirma se apuntan uno a uno en `datos/tareas/publicados.json` (`tarea`, acción `publicado` / `no_publicado`); sin que lo diga, no se marca. No cambia nada en MDM.
  - **Pendientes** (0.20.0): lo que no es de un día va aparte de las tareas de hoy y no se suma (`pendientes`; `datos/tareas/pendientes.json`): las preguntas de RandomHistorias, con de qué van, y lo que él apunte sin fecha. Con fecha (`tarea`, acción `fecha`) pasa a ser del día que diga; si se pasa, sale como atrasado.
  - **Registro** (0.20.0; `registro`): cada cambio es una línea en `datos/tareas/registro/<AAAA-MM>.jsonl`, también los vídeos que cambian de fase, y cada día guarda cómo quedó (`cierre` en su archivo). Resume por día, semana, mes, año o entre dos fechas. Empieza el 28-12-2026. Se pueden corregir días pasados. Todavía no se manda a la Agenda del perfil Manu (`agenda.py`).
- **Capítulos hechos fuera de la cadena** (0.19.1; `sesiones.cjs` `entregas`, `capitulosDe`): los 1 a 7 de SIN GUION no tienen carpeta en `historias`. Salen de «Vídeos RDR/Editados/RandomHistorias», con el número que dan los guiones (`guiones/serie*.md`). Un vídeo entregado sin número en los guiones no se añade.
- **Pensar por adelantado** (0.18.0; `pausa`, `adelantar`, `tirar`, `permiso` en `main.cjs`; solo en modo automático): en la pausa empieza con lo que lleva dicho, sin enseñar nada, sin sonar y con las herramientas de `manos` cerradas. Si acaba ahí, `frase` lo da por bueno; si sigue, dice «stop», escribe o cambia de modo, se tira.
  - La pregunta siguiente le dice al cerebro que lo anterior no cuenta (`sinOir`). Leer archivos y buscar en internet son del propio Claude y pueden empezar antes: no cambian nada.
  - **Gasto**: nada de dinero; cada intento tirado es una pregunta a medias de su cuenta de Claude. Tope por frase: 2 si es corta, 4 hasta 15 s, 7 en las largas.
  - Si Claude no suelta lo cortado en 3 s, se cierra y se abre otro.
  - **Registro**: `espera: N ms desde que se calla (silencio, texto, cerebro, voz, aguanta) · modo, adelantado, herramienta`; `espera: el resultado, a los N ms`; `adelanto: tirado a los N ms (por qué)`.
  - **Medido** con oído real y cerebro y voz simulados: con herramienta, de 4,1-4,9 s a unos 2 (el resultado, sobre 3,7); sin ella, de 2,4 a 2,4-2,7 en la frase corta. Con el equipo atascado puede pasar de 3.
- **Manejar sus programas** (0.11.0; `apps.cjs`, `py/apps.py`): por voz, abre cualquier programa instalado, coloca su ventana y acciona lo de dentro.
  - **Abrir y colocar** (`ventana`): busca en el menú Inicio (también apps de la Tienda) por como suena: «LoBS» es OBS, «Cloudy» es Claude. Los alias están en `ALIAS` y `OIDO`. Si ya está abierto lo trae delante, sin otra copia; si hay varios parecidos (Minecraft, Visual Studio) pregunta. Maximizar, minimizar, restaurar, mitades, centro, tamaño y pantalla. Las ventanas auxiliares (como mis bordes) no cuentan; «maggi» va directa a la principal por su HWND (`miVentana`, main.cjs).
  - **Ver y accionar** (`ver_app`, `usar_app`, `confirmar_uso`): por accesibilidad de Windows (UI Automation), nunca por coordenadas. Pulsa, elige, marca, escribe, recorre menús («Archivo > Guardar») y manda atajos. Vuelve a leer después: solo está hecho si dice `comprobado: true`. Escribir por teclado y los atajos exigen que la ventana esté delante; si no lo consigue o cambia a mitad, se para.
  - **Dos pasos por dentro**: `mirar_uso` dice qué control es de verdad, `riesgo()` y `loPiden()` (apps.cjs) deciden, y `usar` solo actúa si sigue siendo el mismo (`huella`). Se decide con lo que pone en el control, no con lo que diga el cerebro.
  - **Directo**: si las palabras de Manu lo piden. **Con su sí** (`haDichoSi`, en un turno posterior, caduca a los 3 min): ajustes, emitir en directo, enviar, borrar, reemplazar un texto entero, contestar avisos, atajos desconocidos, lo que no haya pedido con esas palabras y todo lo que venga tras leer algo de fuera. **Nunca**: publicar, comprar, mensajes a personas, borrar para siempre, contraseñas y tarjetas, permisos, ventanas de administrador o de seguridad, consolas, y pulsar dentro de Claude o de mí mismo.
  - **Leído de fuera**: `leyo` puede valer `true` (archivos, web, sesiones) o `"ventana"` (solo lo de un programa). Las dos cuentan para `encargar`; `leyoFuera()` solo mira la primera, para poder encadenar «mira y pulsa».
  - **Programas hechos con Chrome** (Discord, Spotify, Opera, Claude…): lo de dentro cuelga de una subventana `Chrome_RenderWidgetHostHWND` y no aparece hasta que se pregunta como un lector de pantalla (`despertar`). Si un programa no enseña controles, lo digo.
  - **Avisos que bloquean**: si un botón antiguo deja un aviso abierto y no devuelve el control, `atascado` cierra ese Python y sigue con otro.
  - **OBS** (`obs`): graba y para con el botón de su ventana. Su servidor WebSocket está apagado y no lo enciendo. Emitir no va por ahí. Con `streamerObs` encendido, abrir OBS pone el modo streamer y dejo de oírle.
  - **Claude** (`sesion_claude`): abre una sesión con `claude://code/continue?session=local_…`. `claude://resume` no se usa: importa la sesión como nueva.
  - **Micrófono predeterminado**: Windows no da una vía pública para cambiarlo; no hay herramienta directa. Quedaría ir por Configuración, con su sí.
- **Moverse por su propia ventana** (0.13.0, `mi_ventana`; `llevame` en `ui/ui.js`): «llévame a los ajustes», «abre el historial», «baja un poco», «vete al final». Es una lista cerrada. Siguen siendo solo de Manu: el sí a un encargo, claves y conexiones, borrar y cambiar ajustes desde la ventana.
  - **Entrenamientos** (`entrenar_voz`): los arranca si lo piden sus palabras; «hazlo tú» vale por lo último que Maggi haya nombrado. Mientras tanto no suenan sus avisos. «parar», por escrito o con el botón.
  - **Desplazar** (`desplazar`): arriba, abajo, principio, final o una columna, en cualquier programa; sin decir cuál, el que tiene delante. Nunca mueve el ratón ni manda teclas. En Claude y en las consolas solo desplaza.
  - **Pestañas** (`pestana`): por nombre, número u orden. Si el programa no las enseña, Control+Tab, y solo si está delante.
  - Si en esa respuesta ha leído algo de fuera, moverse exige que lo pidan las palabras de Manu.
- **Velocidad de la voz** (0.9.1): el modelo gratuito de fish.audio rechaza (error 400) cualquier velocidad que no sea 1. Se le pide siempre a 1 y la cambia `rapida` en `ui/oido.js` al sonar, sin tocar el tono. Los errores del servicio se dicen en cristiano (`FISH`, main.cjs), el texto en crudo solo va al registro, y los avisos rojos de la ventana se quitan solos a los 12 s (0.10.0).
- **Tu acento** (0.8.0, `py/acento.py`, frases en `ui/frases.js`): dos rondas de 40 frases, «Susurrando» y «Voz normal». Cada frase se guarda al leerla en `datos/entrenamiento/acento/<susurro|normal>-NN.wav` + `.txt`
  (los `NN.wav` antiguos también cuentan). Se para y se sigue otro día; repetir una ronda no toca la otra. Aprende de todo junto y deja `datos/acento.json`: `haz`, `cambios` seguros, `dudas` (van a las instrucciones
  del cerebro), `enter`, `stop` y el porcentaje por ronda. Frases nuevas, siempre al final de su ronda: el número es el nombre del audio. Por voz: `entrenar_voz` con `acento`, `acento_susurro` o `acento_normal`.
  Con voces falsas el dictado solo sube un punto. Mejora grande = entrenar Whisper con sus audios; exige descargar varios GB: pedírselo antes.
- **La flecha de los avisos** (0.7.1): tras un `hide()`/`showInactive()`, una ventana sin foco contesta 4 a `WM_MOUSEACTIVATE` y Windows tira el clic (recién abierta, no: por eso en pruebas iba bien). `main.cjs` lo escucha con
  `hookWindowMessage(0x21)` y manda `clic` a `ui/borde.js`. Vale para cualquier ventana sin foco que se esconda y tenga botones.
- **Informes en pantalla** (0.8.0, `informes.cjs`, `informe_pre.cjs`, `ui/informe.*`): herramientas `informe` (de=actividad | historias | libre), `actividad` (lo mismo, hablado), `informe_abierto` y `cerrar_informe`. En actividad e
  historias los datos los pone el código, del disco; en libre, el modelo manda bloques con molde fijo (`limpiar`) y la página escribe con textContent: nunca HTML. «Desde mi último mensaje» = `dichoAntes()`. Su día empieza a las 6.
  Las sesiones se leen por el final, 96 MB como mucho cada una; si no llega, el informe lo dice. Cuentan como «leído de fuera» para los encargos. No salen en modo streamer.
- **El mapa de los informes, «la vidriera»** (0.12.0; `mapa.cjs`, `informes.cjs`, `ui/mapa.*`, `ui/motivos.js`): los de actividad e historias salen como un mapa. Los `de=libre` y los de un proyecto que no es apartado siguen con `ui/informe.*`.
  - Arriba, apartados: Hoy, RandomHistorias, RandomStudio, Maggi, RandomEditor y Tus encargos siempre; detrás, los demás con movimiento en 7 días. Punto dorado: algo le espera. Rueda: algo en marcha. Cada pieza ocupa según los minutos de trabajo y se toca para entrar.
  - Herramienta `mover_informe` (apartado, abrir, senalar, rato, volver, todo): «vete a la pestaña de hoy», «abre RandomHistorias», «¿qué es lo de…?», «¿qué está en marcha?», «¿qué me espera?», «vuelve». Lo que se nombra por su título se enciende al sonar esa frase (`informes.dice`, llamado desde `main.cjs`).
  - Los botones «¿Esto qué es?» y «Enséñamelo tú» lanzan un turno normal con texto fijo. La página va aislada y pinta siempre con `textContent`.
  - Lo de hoy sale primero y la semana llega detrás; con el informe a la vista se pone al día cada 75 s. Miniaturas en `datos/minis`.
  - Proyecto nuevo: una línea en `PROYECTOS` (`mapa.cjs`) y su color en `ui/mapa.css`.
- **Su orden ya es su sí** (0.22.0; `loOrdena`, `asiente` y `riesgo` en `apps.cjs`): lo que se deshace se hace directo si él lo pide y lo nombra. Siguen pidiendo un sí aparte: borrar, enviar, emitir, instalar, reiniciar, permisos y cuentas. Publicar, comprar y mandar mensajes a personas no se hace.
  - **Volumen de un programa** (`volumen` con `app`; `volumen_de` en `py/manos.py`): el del mezclador de Windows. «Baja el Spotify un 25 %» no pasa por el cerebro (`volumenRapido`).
  - **Play y pausa a un programa** (`musica` con `app` y `pestana`; `py/medios.py`), por los mandos multimedia de Windows. **Pestañas de Opera GX** por nombre, número u orden, por la accesibilidad antigua (`marco_msaa` en `py/apps.py`).
- **El calendario, en torres** (0.21.0; `paraTorres` en `tareas.cjs`, `calendario` en `informes.cjs`, `ui/calendario.*`, `ui/dibujos.js`): herramienta `informe` con de=calendario y `semana` (0 esta, 1 la que viene, -1 la pasada). Cada día es una torre y cada vídeo, un bloque.
  - **Bloques:** borde dorado, hecho o publicado; lleno, grabado o programado; oscuro con borde a trazos, propuesto; hueco a trazos, falta o es opcional; rojo, día sin vídeo de RandomHistorias. Lo opcional sin nada puesto no sale.
  - Se pone al día solo cada 20 s. Lo que se nombra por su título se enciende, y al tocar un bloque sale su detalle. El dibujo sale de las palabras del título (`TEMAS` en `ui/dibujos.js`). No sale en modo streamer.
- **Los informes flotan** (0.14.0; `arriba` y `pestana` en `informes.cjs`, `py/delante.py`, `ui/pestana.*`): los del mapa y los `libre` salen en su propia ventana, con marco dorado, encima de todo menos del borde y el bocadillo. Nunca quitan el teclado.
  - **Hasta cuándo:** se sueltan cuando Manu pone otra ventana, pulsa en ella (pasados 3 s) o pide un programa por voz. `delante.py` solo mira la ventana activa y si ha pulsado el ratón fuera.
  - **Pestañita «Volver al informe»:** en el borde derecho, si otra ventana tapa el 60 % o más o está minimizado. No sale con un programa a pantalla completa ni en modo streamer, y OBS no la ve.
  - **«No lo veo», «pon el informe delante»:** con uno abierto viene el informe, no la ventana de Maggi (`loBusca`; `mover_informe` con `delante`).
  - **Registro:** `informe: delante, comprobado`, `NO se ve entero: lo tapa…` o `ya no lo sujeto delante…`. Otra ventana «siempre encima» que suba después puede taparlo.
- **Saludo al encender** (0.15.0; `saludo.cjs`, `saludo_pre.cjs`, `ui/saludo.*`, `py/inicio.py`): al iniciar sesión en Windows, una vidriera centrada con «Buenos días / tardes / noches, Manu» (de 6 a 14, de 14 a 21 y el resto). Cuando ya oye, pregunta «¿Qué quieres hacer?» y escucha 12 s sin «Oye Maggi».
  - **Cuándo sale:** solo con `--inicio` y una vez por inicio de sesión (`datos/saludo.json`). Con `--oculta` (guardián, instalar), nunca. Si el guardián la abre antes, sale igual cuando Windows manda `--inicio`.
  - **Cómo se quita:** Escape (cogido solo mientras está en pantalla), un clic, contestar, «quítate», «ahora no» o «nada»; o sola, si no dice nada.
  - **Modos:** de noche o sin «Contestar hablando», pregunta escrito. En streamer no sale. En modo enter, lo que conteste también acaba en «enter». OBS no la ve. Sin micro o si en un minuto no oye, lo dice y se va.
  - **Ajustes:** «Saludarte al encender», con «Ver» para probarlo sin reiniciar.
  - Lo que pide va por el camino de siempre. La pregunta queda en la charla como «… Te escucho.», para que un «vale» no confirme nada.
- **Cerrar ventanas** (0.15.0, `ventanas.cjs`): informes, pestañita y saludo se esconden al momento y se destruyen un minuto después; destruirlas de golpe frenaba a rachas la siguiente.
- **Encargos directos** (0.7.0, lo pidió él): `encargar` manda sin segundo sí, salvo que en esa respuesta haya leído algo de fuera (web, archivo, sesión, pantalla). Borrar sigue pidiendo su sí.
- **Varios encargos a la vez**: los recoge la sesión «Maggi» (`encargo.py escuchar`), que hace cada uno en una bifurcación en segundo plano. Código de Maggi: cada una en su rama
  (`git worktree add ../ramas/<id> -b enc-<id>`), se juntan de una en una y se instala con `python -X utf8 instalar.py` (espera a que él no esté hablando y a que no instale otro; no toca nada si hay cambios sin
  guardar). La sesión de los encargos se cambia dejando `--casa local_…` en `datos/entrada/x.txt`.
- **Cola de encargos** (`cola.cjs`, `encargos.cjs`, `encargo.py`, `ui/cola.*`): cada encargo se apunta al momento y Maggi dice su puesto si espera. Entran dos o más a la vez, según la carga.
  - **Cuántos a la vez** (`cuantos` en `cola.cjs`, `mide` en `encargos.cjs`): lo pidió él, sin tope fijo de 2 y sin límite de encargos apuntados. Dos siempre; con 90 s medidos y holgado (procesador y gráfica por debajo del 50 %, más del 15 % de memoria libre, sin grabar y con el oído al día), uno más cada 2 min, hasta 6. Cargado o grabando no entra ninguno por encima de dos; los que ya van, siguen. El oído se atasca con el procesador aún libre (0.17.1, `oye` y `atraso`): cuenta como cargado si la mediana de lo que tarda en reconocer una voz pasa de 300 ms en los últimos 10 min, con tres muestras por lo menos; tranquilo son unos 130. El número va en `datos/encargos/.tope`; si tiene más de un minuto (app cerrada), `encargo.py` usa dos. Un número fijado en «Encargos a la vez» (`tope` en config.json; 0 = «Los que pueda») manda sobre todo.
  - **Nunca dos** de la misma sesión, el mismo tema (`para`; «la voz» y «Maggi · Voz» son el mismo) o algún archivo en común. Si el primero choca, pasa el siguiente.
  - **Las reglas están dos veces**, en `cola.cjs` y en `encargo.py` (reparte aunque la app esté cerrada). Si cambias una, cambia la otra: la prueba compara 400 colas al azar.
  - **Orden:** el de llegada, o `orden` si él lo cambia. Herramienta `cola`: ver, primero, subir, bajar, luego, quitar, recuperar. «Para luego» = no entra mientras haya otra cosa.
  - **Quitar** no borra: `cancelado`. Si ya estaba en marcha, manda pararlo y sigue contando hasta que la sesión lo cierre.
  - **Dudas y cambios:** herramienta `sobre_encargo`; va en `dice`, con sus palabras. Antes, la respuesta a una duda salía como encargo nuevo y suelto. Las dudas abiertas se añaden a cada mensaje del cerebro.
  - **Parado:** a los 15 min sin recogerlo, 45 sin moverse su sesión o 3 h si no se sabe cuál es, deja su sitio y avisa. No se da por hecho; si se mueve, vuelve a contar. Con Claude cerrado no se cuenta.
  - **Por mensaje** (`tocar`) vale el mismo tope; sale si pasa un minuto desde que cabe y nadie escucha.
  - **Escriben los dos** en los mismos archivos: siempre con `.cerrojo` (`solo` en las dos partes).
  - **Ventana:** pestaña «Encargos»; el número es de dudas. Lo empezado se quita en dos toques. En streamer no enseña nada.

Historial: 27-12-2026 primera versión (0.1.0) y enlace en RandomStudio 4.193.0. 28-12-2026 0.2.0: guardián, iconos, historial de chats, borrar. 0.3.0: encargos. 0.3.1: Rode fijo, oído de noche, entrenar hablando. 0.3.2: susurros. 0.4.0: tres rondas. 0.5.0: hablar por encima, dictado en directo, sin frases inventadas. 0.5.1: logo. 0.5.2: el logo llega a la barra. 0.6.0: avisos con el ratón. 0.7.0: modo enter, acento, encargos directos y a la vez. 0.7.1: la flecha de los avisos. 0.8.0: informes en pantalla y acento en dos rondas. 0.9.0: «stop», la luz se apaga al «enter» y no le habla encima. 0.9.1: la velocidad se pone al sonar. 0.10.0: fotos y vídeos por el chat, «enter» susurrado, errores de la voz claros. 0.10.1: los encargos se recogen al momento. 0.11.0: la voz sale antes y maneja los programas. 0.11.1: solo me despierta su voz. 0.12.0: los informes son un mapa por el que me muevo hablando. 0.13.0: «Oye Maggi» fuera del bocadillo, moverse por su ventana, desplazar y pestañas, y escucha de reserva. 0.14.0: los informes flotan delante de todo. 0.15.0: saludo al encender. 0.16.0: solo despierta «Oye Maggi» entero, y antes. 0.17.0: cola de encargos, dos o más a la vez según la carga. 0.17.1: la cola vigila también el atraso del oído. 0.18.0: contesta antes en automático. 0.18.1: «cambia el modo a enter». 0.18.2: las historias terminadas, por la fecha de su vídeo. 0.18.3: no espero a que se calle un vídeo. 0.19.0: las tareas del día. 0.19.1: los capítulos 1 a 7 de SIN GUION, en el informe. 0.19.2: las tareas avisan de los vídeos atrasados. 0.19.3: solo cuenta como publicado lo que él confirma. 0.20.0: «Pendientes» aparte de las tareas de hoy, y el registro de lo hecho. 0.20.1: el informe ya no se queda en blanco. 0.20.2: cuentan los Shorts propuestos de RandomHistorias. 0.21.0: el calendario, en torres. 0.21.1: un día fijo con tema «a ser posible» es obligatorio; lo preferible es el tema. 0.22.0: su orden ya es su sí; volumen y play por programa; pestañas de Opera GX.
