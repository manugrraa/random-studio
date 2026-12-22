# RandomCash (sus cuentas)

Leer antes de tocar `src/cash/*`, el enganche en `src/main.jsx` (#cash / cash.html), `electron/main.cjs` (`cash-abrir`),
`tools/publicar.mjs` (cash.html) y `rderandom-backend/api/datos.js` (código `-cash`).

## Qué es (en sus palabras)
«Un software para llevar mis cuentas: ingresos, gastos, retiradas… que se puedan crear suscripciones… no quiero que se
pueda realizar ningún tipo de transacción, es simplemente estadística». Nombre: **Random** en blanco + **Cash** en VERDE (#22C55E).
Sobre todo en el **móvil** (iPhone), y dentro del Studio para no tener más apps ni servidores.

## Reglas que no se rompen
- **Solo lectura del dinero.** Nada en RandomCash puede mover un euro.
- **Ni una cifra suya en el código, las pruebas, este manual ni los commits**: el repo es PÚBLICO (el 22-12 se quitaron de aquí).
- **Todo cifrado con su PIN.** El repo y la web son PÚBLICOS (GitHub): ninguna cifra viaja ni se guarda en claro.
- La nube solo acepta el bloque `{cabecera, datos, cambio}` cifrado, y solo de equipos administradores (`esAdmin`).

## Cómo funciona
- **Aparte del Studio (1-12, 4.31.0).** Él: «separarlo de RandomStudio… que se pueda entrar sin tener que elegir el
  perfil… en ningún perfil tienen que salir los apartados de RandomCash ni RandomFit». Ya NO está en la barra lateral de
  ningún perfil. Se entra SOLO por su enlace, `https://manugrraa.github.io/random-studio/cash.html`, que nunca enseña la
  pantalla de perfiles: `src/entrada_app.jsx` entra con la cuenta del Studio que tenga sesión en ese dispositivo (la
  última de esta app, `rs_app_cash`, la del Studio o RDeRandom) y, si no hay ninguna, «Entrar con Google» una vez (se
  recuerda). El permiso del equipo es el de siempre (el portátil lo da).
- **En el PC (4.32.0).** Él: «una entrada en el PC, fuera de los perfiles… en el escritorio con acceso rápido, y en la barra
  de tareas». Acceso directo «RandomCash» (y «RandomFit») = `RandomStudio.exe --app=cash` (`--app=fit`), creado una sola
  vez por equipo en el escritorio y el menú Inicio (`crearAccesosApps` en `electron/main.cjs`; marca en
  `userData/accesos_apps.json`: si él lo borra, no vuelve). Abre SOLO su ventana (`abrirAppPC`, `#cash` sin perfil →
  `entrada_app.jsx`), con su icono (`build/cash.ico`, copiado fuera del asar a `userData/iconos`) y su propio grupo en la
  barra de tareas (AppUserModelID `com.rderandom.cash`; anclarla la reabre con `--app=`).
  **Desde 4.94.0 (10-12, él: «a todas las aplicaciones… el logo nuevo… y MDM Studio y RandomFood hacerle .exe»)** son
  cuatro apps del PC: RandomCash, RandomFit, RandomFood (`--app=food`) y MDM Studio (`--app=mdm`). `tools/instalar.mjs ›
  appsPC()` en cada instalación: copia su `.ico` (logo nuevo de `build/`) a `App\versiones\iconos\<app>-<huella>-r.ico`
  (`main.cjs › iconoApp` usa la misma carpeta y nombre), rehace sus accesos directos del escritorio y del menú Inicio con ese
  icono, pone al día los anclados, y compila con `csc.exe` un lanzador pequeño `<RandomStudio>\Apps\<App>.exe` con su icono
  que abre `App\RandomStudio.exe --app=<app>`. **4.95.0**: también RandomEditor (`--app=editor` abre su ventana de siempre, `abrirEditor`, con su logo y su
  grupo `com.rderandom.editor`; si no hay Studio abierto, al cerrarla se cierra la app). El logo de RandomFood del PC
  (`build/food.ico`) va redondeado como los demás (`marca_food.py › solo_pc`); el de la web y el móvil sigue cuadrado. Con el Studio abierto la ventana
  sale de él (`second-instance`); si no, se abre sola y al cerrarla se cierra todo. Claude funciona (es la app del PC).
  **4.96.0 (10-12, él: «siempre pasa lo mismo con los logos y los .exe… si clico en él… se abre… con el logo anterior»).**
  Dos fallos: (1) los accesos (sobre todo los ANCLADOS, que Windows crea sin él) no llevaban el AppUserModelID de su ventana
  (`com.rderandom.studio.ventana`, `com.rderandom.mdm`…), así que la ventana salía en OTRO botón con el icono que Windows
  tenía guardado para ese identificador (el viejo); (2) `package.json › build.files` solo metía en el asar los iconos de
  Studio, Cash y Fit: sin `build/mdm|food|editor.ico`, `iconoApp` caía al nombre sin huella e `iconosAlDia` BORRABA los
  `.ico` buenos que acababa de dejar el instalador (y las ventanas salían sin su `.png`). Ahora `build/*.ico` y `build/*.png`
  entran todos; `iconosAlDia()` (cada arranque) pone a cada acceso de escritorio, menú Inicio, anclados y carpeta su icono
  Y su identificador (`idDeApp`), convierte lo anclado desde los lanzadores de `RandomStudio\Apps` en el acceso de verdad
  (`RandomStudio.exe --app=…`; un lanzador se cierra al momento y nunca puede agrupar la ventana) y solo borra `.ico` viejos
  si esta versión tiene todos los suyos. **Regla para logos nuevos:** cualquier `build/<app>.ico` nuevo entra solo (comodín),
  y la ventana de cada app usa el mismo identificador que su acceso: no inventar identificadores nuevos.
  **4.100.0 (11-12, él: «pásale todos [los .exe] al ordenador… el Random Studio ha desaparecido»).** Los lanzadores de
  `<RandomStudio>\Apps` salen de `electron/lanzadores.cjs`, que usan el instalador (`tools/instalar.mjs`, al compilar) y
  el propio Studio al arrancar (`iconosAlDia` → `hacerLanzadores`, con `csc.exe` de .NET y sin parar la app). Así CADA
  equipo (también el Ordenador) se hace los suyos: se rehace uno si falta o si cambió la huella de su `.ico`
  (`Apps\lanzadores.json`; `PLANTILLA` en el código fuerza rehacerlos todos). Ahora hay también **RandomStudio.exe**, y
  `crearAccesosApps` crea una vez por equipo los accesos de escritorio e Inicio de RandomStudio y RandomEditor
  (`datosApp`/`argsApp` en `main.cjs`; el del Studio va sin `--app=` y con `com.rderandom.studio.ventana`).
- **Entradas (antes de la 4.31.0):** PC → «RandomCash» en la barra lateral del Studio (solo equipos admin) abre su ventana (`cash-abrir`,
  `#cash?perfil=…` con la sesión de Google de la ventana principal). Móvil → `cash.html` (misma build, con su nombre,
  `cash.webmanifest` e iconos `cash-180/192/512.png`); «Añadir a pantalla de inicio» deja su icono verde. Google siempre
  vuelve a la raíz: `sessionStorage.rc_app` recuerda que se estaba entrando en RandomCash.
- **Cifrado (`cripto.js`):** clave de datos AES-GCM aleatoria, envuelta con el PIN (PBKDF2-SHA256 600.000 vueltas) y con
  el código de recuperación (24 caracteres, se enseña UNA vez). Par RSA-OAEP: la pública en claro para la fase 2, la
  privada cifrada. Datos comprimidos (gzip) antes de cifrar. Cambiar el PIN no cambia la clave de datos (`pinCambio`:
  gana la cabecera del último cambio al juntar).
- **Nube (`nube.js`):** código `<MAIN>-cash` en `/api/datos`. Copia cifrada en el dispositivo (`rc_doc`) para abrirlo
  sin conexión; `rc_pendiente` marca lo que falta por subir (se reintenta al volver la conexión y cada minuto). Antes de
  subir, si la nube cambió (otro equipo), baja, descifra y JUNTA (`modelo.juntar`: por id, gana el `cambio` más nuevo;
  lo borrado va en `borrados`). Cada 45 s mira si otro equipo guardó.
- **Bloqueo:** 5 min sin tocar o 2 min en segundo plano. La clave solo vive en memoria.
- **Modelo (`modelo.js`):** cuentas (saldo = `saldoInicial` + movimientos), movimientos (− gasto, + ingreso),
  suscripciones (`cada`: semana/mes/trimestre/año; `tipo` gasto o ingreso fijo; `patron` = comercio normalizado),
  reglas aprendidas (comercio → categoría), categorías.
  - `claveConcepto` normaliza el comercio (sin fechas, tarjetas, referencias tipo P2F3A1B2C3 ni palabras de relleno).
  - `detectarSuscripciones`: cobros del mismo comercio con salto mediano de ~7/30/90/365 días e importe parecido.
  - `avisosSubs`: subida de precio, cobro repetido, cobro en ≤ N días (`ajustes.avisoDias`), fin de prueba gratis.
  - `puedesGastar` (saldo − cobros que quedan este mes) y `prevision(30/90)`.
- **Importar (`importar.js`):** .xlsx sin librerías (zip con `DecompressionStream("deflate-raw")` + DOMParser) o CSV
  (`;`, `,` o tabulador; comas decimales). Busca la fila con «Fecha» e «Importe»; columnas editables en la vista previa.
  Huella por movimiento (cuenta|fecha|importe|comercio|saldo|n.º) → reimportar no duplica. Si trae «Disponible», ajusta
  el saldo de la cuenta al del banco. `.xls` antiguo: pide guardarlo como .xlsx.

## Pruebas (30-11)
29 pruebas de lógica en el navegador (cifrado, PIN malo, código, cambio de PIN, paquete de la fase 2, Excel tipo BBVA
con 82 movimientos, saldo, no duplicar, categorías, detección de 5 suscripciones, subida de Netflix, aprender, juntar,
CSV español) y de punta a punta con una nube falsa (`window.__rcNubeFalsa`, SOLO en `vite` dev): crear PIN, importar,
PIN malo/bueno, caída del servidor (guarda aquí, «Sin conexión», sube solo al volver) y dos equipos a la vez (no se pierde
nada). Para repetirlas: una página `prueba_cash.html` que ponga `window.__rcNubeFalsa` y monte `CashApp`.

## Fase 2: el BBVA automático (4.21.0)
- **Servidor** (`rderandom-backend/api/cash.js`, ruta `/api/cash` y vuelta `/api/cash-vuelta`; reloj en `cloudflare/worker.mjs`
  `scheduled` + `wrangler.toml [triggers] crons = "0 6,11,16,21 * * *"` UTC).
  - Enable Banking (PSD2, SOLO lectura, gratis en «modo restringido» con sus propias cuentas). JWT RS256 firmado con la clave
    de la app (`EB_APP_ID`, `EB_PRIVATE_KEY`: secretos del Worker que pone ÉL; vale PKCS#1 o PKCS#8).
  - Conectar: `GET /aspsps?country=ES` → busca «BBVA» → `POST /auth` (180 días o lo que deje el banco, `psu_type: personal`,
    `state` de un solo uso, 30 min) → el banco vuelve a `/api/cash-vuelta` → `POST /sessions` → primera lectura.
  - Leer: saldos (prefiere `CLBD`) + movimientos desde la última lectura − 10 días (la primera, 1 año; si el banco no deja,
    89 días), con paginación; sin los pendientes (`PDNG`). Se CIFRA con la clave pública de RandomCash (RSA-OAEP + AES-GCM) y
    se guarda como «paquete» en la tabla `cash_banco` (una fila, `id = principal`, RLS sin políticas: solo el servidor).
    Máx. 40 paquetes; RandomCash los baja y los borra (`recibidos`) después de guardarlos cifrados.
  - Cuándo: el reloj 4 veces al día (si hace > 4 h de la última) y al abrir RandomCash (si hace > 30 min, con la IP de él =
    «PSU presente», no gasta el límite de 4/día de los bancos). Un 429 del banco = esperar 6 h. 401/403 = permiso caducado.
- **RandomCash** (`CashApp.jsx` `traerBanco`, `modelo.aplicarBanco`, `vistas.BancoTarjeta`): al abrir y cada 5 min pide el
  estado, abre los paquetes con su clave privada y los mete: enlaza la cuenta del banco con su «BBVA» (o crea una), NO duplica
  lo que ya entró por Excel o a mano (misma cuenta, mismo importe, ±3 días → `huellaBanco`) y pone el saldo del banco.
- Pruebas (30-11): 16 del servidor contra un Enable Banking falso (JWT verificable, PKCS#1, cifrado ilegible y abrible,
  saldos, signos, paginación, rebaja a 89 días, pendientes fuera, PSU, sesión caducada) y de punta a punta en el navegador
  (conectar, Excel + banco sin duplicar, paquete repetido sin efecto, saldo del banco, paquetes borrados del servidor).

### Lo que hace ÉL una vez (la guía que se le dio)
1. https://enablebanking.com/sign-in/ → su correo → enlace del correo.
2. «API applications» → «Add a new application»: entorno **Production**, nombre «RandomCash», Redirect URL
   `https://rderandom-backend.randomstudio.workers.dev/api/cash-vuelta`, clave privada «generar en el navegador» → «Register».
   Se descarga `<id-de-la-app>.pem` (el nombre del archivo es el id).
3. En la app nueva: «Activate by linking accounts» → BBVA → entrar y confirmar con la app del BBVA (queda en modo restringido).
4. En una terminal (él, nunca Claude):
   `npx wrangler@4.169.1 secret put EB_APP_ID --config "E:\A RdeRandom\RandomStudio\rderandom-backend\cloudflare\wrangler.toml"` (pega el id)
   `Get-Content "<ruta del .pem>" -Raw | npx wrangler@4.169.1 secret put EB_PRIVATE_KEY --config "…\wrangler.toml"`
5. RandomCash → Cuentas → «Conectar con el BBVA». Cada ~180 días: Desconectar y Conectar (avisa 14 días antes).

## Fase 3 (30-11): metas, inteligencia y avisos al móvil
Decisiones suyas: los avisos dicen **fecha, nombre e importe** (el servidor sabe SOLO eso de los cobros de los próximos ~40
días); la inteligencia es **con cálculos en el dispositivo y Claude cuando él lo pida**.
- **Metas** (pestaña nueva; `vistas3.jsx`): presupuestos al mes por categoría (`est.presupuestos = { cat: tope }` +
  `presupuestosCambio`; barras, «te quedan / te has pasado», media de los 3 meses anteriores al ponerlos) y **huchas**
  (`est.huchas`: meta, fecha opcional, aportes ±; dice cuánto apartar al mes). Solo llevan la cuenta: no mueven dinero.
- **Inteligencia sin IA** (`modelo.resumenInteligente`, `modelo.gastosRaros`): en Inicio, «🧠 Cómo va/fue <mes>» (del 1 al 5
  cuenta el mes pasado) y «👀 Ojo con esto» (presupuestos ≥ 80 % y gastos > 2,5 veces lo normal de ese comercio o categoría;
  «Está bien» los marca `revisado`).
- **Pregúntale a Claude** (Informes, SOLO en el PC: `window.studioFS.claude` → `claude-generar`): se le pasa la pregunta +
  `modelo.datosParaClaude` (saldos, suscripciones, presupuestos, huchas y movimientos de ~13 meses) con un sistema que le
  prohíbe recomendar inversiones/productos o dar asesoría fiscal definitiva. En el móvil se explica que es del PC.
- **Avisos al móvil** (`modelo.recordatorios`, `vistas3.AvisosTarjeta`, `api/cash.js`):
  - RandomCash calcula un aviso por día (a `ajustes.avisoDias` días de cada cobro; si ya no da tiempo, entra en el de hoy)
    con título y texto ya escritos (y «⚠️ no te llega» si la previsión sale negativa) y lo manda (`recordatorios`) 4 s
    después de cada cambio, solo si cambió (`rc_rec_huella`).
  - Ajustes → «Activar avisos en este móvil»: service worker `sw.js` (ahora acepta `icono`), VAPID de `/api/avisos?clave=1`,
    `avisos-suscribir` guarda la suscripción en la fila de `cash_banco` (`avisosSubs`, máx. 6), NO en `avisos_subs` (su
    `perfil_id` exige un perfil real). Manda uno de prueba.
  - El reloj `"0 7,8 * * *"` (UTC) solo actúa si en Madrid son las 9 → `enviarRecordatorios()`: manda los del día y apunta
    `avisados`.
  - En iPhone solo funciona desde el icono de RandomCash en la pantalla de inicio.
- Pruebas (30-11): 14 de lógica (presupuestos, hucha 6 meses, gasto raro ×13, «Está bien», resumen, recordatorios con
  1/3 días y «no te llega», datos para Claude, juntar huchas y presupuestos, estados viejos) y la interfaz en el móvil (Metas,
  Inicio, Informes con Claude simulado, Ajustes; ninguna pantalla se sale de los 375 px).

## Face ID, llavero y el BBVA en el móvil (4.28.0, 30-11)
Lo pidió él tras el alta en Enable Banking (EB_APP_ID y EB_PRIVATE_KEY ya puestos por él el 30-11).
- **BBVA en el iPhone**: `window.open` después de esperar al servidor lo bloquea Safari (se quedaba en «Esperando al BBVA…»
  sin abrir nada). Ahora en la web `conectar` guarda la URL (`urlBanco`) y `BancoTarjeta` enseña un enlace «Abrir el BBVA →»
  que toca él; en el PC (`window.studioFS`) se sigue abriendo solo. Mientras espera al banco, el bloqueo en segundo plano
  pasa de 2 a 15 min. La página de vuelta (`api/cash.js` `pagina`) dice «ya puedes cerrar esta página».
- **Llavero del iPhone**: el PIN va en `<form>` con un usuario oculto «RandomCash» (`autocomplete=username`) y
  `current-password` / `new-password`; así Safari ofrece guardarlo y lo rellena con Face ID. `Boton` lleva `type`
  («button» por defecto) para no enviar formularios sin querer.
- **Face ID** (`cripto.js`: `activarFaceId`, `abrirConFaceId`, `hayFaceId`, `quitarFaceId`, `puedeFaceId`): una passkey de
  plataforma con la extensión **PRF**; los 32 bytes que da al pasar la cara (HKDF) envuelven la clave de datos y eso se guarda
  SOLO en ese dispositivo (`localStorage.rc_faceid`: id, sal, iv, ct, huella de la caja). Ajustes → «🙂 Face ID» (no en la
  app de PC). Al bloquear, la pantalla del PIN lo intenta sola y, si el navegador pide un toque, queda «Abrir con Face ID».
  Si la caja cambia, se borra solo; cambiar el PIN no lo rompe (la clave de datos es la misma). Hace falta iOS 18+.
- Pruebas (30-11, móvil 375 px con una passkey simulada que hace PRF con HMAC): crear PIN con Enter, «Abrir el BBVA» como
  enlace, activar Face ID (create + get), abrir solo al bloquear, botón cuando pide toque, PRF equivocado → error y el PIN
  sigue valiendo.

## Lo retenido, el saldo de verdad y la gráfica (4.28.1, 1-12)
Él: «me sale dinero que no es verdad»: tenía dinero retenido (un pago con tarjeta que el comercio aún no ha cobrado) y
para él ya están gastados. Y la gráfica no enseñaba el pico real del día.
- **Servidor** (`api/cash.js`): `saldoDe` manda el **disponible** (ITAV/CLAV/XPCD) si es menor que el contable
  (ITBD/CLBD…); si es mayor (crédito/descubierto) manda el contable. El paquete lleva `contable` y `disponible`. Los
  movimientos **pendientes (PDNG) ahora van**, con `pendiente: true` (antes se tiraban), y `conPendientes: true` en el
  paquete. Cada movimiento lleva `seq` (`ordenar`: el orden real del día, con `balance_after_transaction` si el banco lo da
  —`saldoTras`— o con las fechas) para saber qué pasó antes dentro del mismo día.
- **RandomCash** (`modelo.aplicarBanco`): los pendientes se apuntan como movimientos «⏳ Retenido» (id `pend:<cuenta>:<id>`);
  cuando el banco los cobra dejan de venir y se quitan (con `borrados`, para los otros equipos) y entra el de verdad. Si el
  disponible resta más de lo que el banco lista, la diferencia va en «Retenido por el banco». El saldo inicial se cuadra:
  con el disponible, contando los retenidos; con el contable, sin contarlos (y así se restan encima). Inicio dice «Ya
  restados X € retenidos». Los retenidos no cuentan para detectar suscripciones ni gastos raros.
- **Gráfica**: `evolucion` da un punto por MOVIMIENTO (no uno por día), ordenados con `ordenReal` (fecha, seq, retenidos
  al final): se ven los picos de dentro del día y el globo dice «pico del día» si subió por encima de como empezó y acabó
  por debajo. Además `GraficaSaldo` se medía mal (si al montarse medía 0 se quedaba en 600 px y en el móvil solo se veía la
  mitad izquierda): ahora mide con `useLayoutEffect` + ResizeObserver sobre el elemento real.
- **Barra de abajo en el iPhone**: bailaba al arrastrar (la página entera rebotaba). En el móvil ya no se desplaza la
  página: `.rc-app` 100dvh sin desbordar y solo `.rc-cuerpo` se desplaza; `overscroll-behavior:none`.
- Pruebas (1-12): 24 de lógica (disponible vs contable vs crédito, orden por saldoTras y por fechas, retenido listado y
  sintético, contable menos retenido, cobro del retenido sin duplicar, gráfica con el pico y el cierre del día, releer sin
  duplicar, paquete viejo). Las 4 viejas del servidor que esperaban «sin pendientes» y «CLBD primero» cambian a propósito.
  En el navegador a 375 px con un BBVA simulado: el disponible con lo retenido, «⏳ Retenido» en Movimientos, pico del día
  en el globo, gráfica a todo el ancho y la página quieta.

## Retenidos a mano (4.28.2, 1-12)
Su caso real: RandomCash enseñaba el contable y el BBVA el disponible (la diferencia, lo retenido). La última lectura era de antes de la 4.28.1, y además puede
que el BBVA por Enable Banking no dé el disponible ni liste lo retenido. Por eso:
- **A mano**: en Inicio «＋ Apuntar dinero retenido», y en cualquier gasto la casilla «⏳ Retenido» (`pendiente: true`, id
  normal). Cuenta ya como gastado. En una cuenta enlazada al banco el saldo se cuadra SIN los retenidos si el banco da el
  contable (así se restan encima) y CON ellos si da el disponible (ya los resta: no se resta dos veces, y entran en
  `listado` para no crear «Retenido por el banco»). Se quita solo cuando entra un cargo del banco del mismo importe entre 2
  días antes y 15 después. Los retenidos del banco (`pend:…`) los sigue quitando el banco; los de a mano, no.
- **Diagnóstico sin cifras** en la fila `cash_banco` (`datos.diag`: `tiposSaldo` por cuenta y cuántos pendientes listó) para
  saber qué da el BBVA de verdad: `select datos->'diag' from cash_banco`.
- Pruebas: 5 más (sin retenido, con retenido a mano; releer no lo quita; cobrado se va sin duplicar; disponible + a
  mano sin restar dos veces).

## Lo que da SU BBVA (diagnóstico 1-12, 4.28.3)
`datos.diag` tras su «Leer ahora»: saldos **CLBD + ITAV** y **0 retenidos listados**. O sea: el disponible (ITAV, de ahora)
ya resta lo retenido y el BBVA no dice de qué pago es → sale solo como «Retenido por el banco». Como el CLBD es el cierre
de AYER, para calcular lo retenido se le suman al contable los movimientos anotados después de `contableFecha` (si no, lo
gastado hoy salía como retenido). Él lo confirmó: «está perfecto», sin Excel.

## Suscripciones «pagadas» y BALANCE (4.29.0, 1-12)
Él: cada cobro de una suscripción (la PS5 es un Bizum; Spotify por tarjeta) debe darla por pagada; y quiere un balance de
ingresos y gastos con lo que entra al mes: ingresos fijos, variables (un porcentaje cada 3 meses, lo apunta él) y lo que venga. Suscripciones se queda igual.
- **Pagos enlazados** (`modelo.pagoDe / estadoPago / enlazarPago / desenlazarPago / marcarPagada / candidatosPago`):
  cada suscripción o ingreso tiene vencimientos (`vencimientos`, sin arrastrar el día 31). Un vencimiento está hecho si hay:
  un movimiento enlazado a mano (`m.sub`, `m.subFecha`), una marca a mano sin movimiento (`s.pagadas[fecha]`), o uno que
  encaja solo (patrón del concepto o una palabra del nombre en el concepto; importe ±20 % —cualquiera si es variable, pero sin
  quedarse con lo que es claramente de otro fijo—; ± `margenDe`: 2 días semanal, 6 mensual, 15 trimestral, 20 anual).
  Enlazar a mano aprende el patrón (así el Bizum de la PS5 se reconoce solo los meses siguientes). `cobradoYa` usa esto, y
  «Puedes gastar» ya no resta lo que se pagó por adelantado.
- **Estados** (`vistas4.textoEstado`): ✅ pagada/cobrado el X · la próxima Y · ⏳ te cobran en N días (la anterior, hecha)
  · ⚠️ no veo el pago del X (solo si hay movimientos de esa cuenta después) · 📅 próxima. En la lista de Suscripciones y de
  ingresos, y dentro de cada una el `PagoPanel` (con qué se pagó, «No es este», enlazar otro, marcar sin banco, y los
  últimos 6 periodos ✓/·).
- **Balance** (pestaña nueva ⚖️, `vistas4.Balance` + `modelo.balance / mesAMes`): (1) este mes: ha entrado / ha salido y lo
  que falta por llegar o cobrarse de lo fijo → «acabas el mes con ±»; (2) «Tu mes normal»: ingresos fijos + variables (al
  mes, lo que él calcula) + otros (media 3 meses de lo que no es de una fuente) − suscripciones − día a día (media 3 meses de
  lo gastado fuera de lo fijo) = te sobra/falta al mes; (3) «Tus ingresos» (FIJO / VARIABLE, estado y «Apuntar» lo cobrado
  de un variable: abre un movimiento ya enlazado); (4) mes a mes, 6 meses. Los ingresos se guardan como siempre en
  `est.subs` con `tipo: "ingreso"` (+ `variable`); Suscripciones ya no los lista, enlaza a Balance.
- Pruebas (1-12): 21 de lógica (PS5 por Bizum enlazada y aprendida, Spotify «toca en 2 días» y pagado por adelantado,
  ingresos fijos, marcar/desmarcar, balance de fijos y variables, 31→28→31, el variable no se queda el fijo) y en el
  móvil a 375 px con un BBVA simulado (PS5 ✅ 30 nov, Spotify ⏳ 3 dic, ingresos fijo + variable, balance, panel de pago).

## Fases
1. (4.19.0) Esto.
2. (4.21.0) BBVA automático por el servidor: ver arriba.
3. (4.22.0) Metas, inteligencia y avisos: ver arriba. Queda para cuando MDM crezca: hucha de Hacienda y asesoría de autónomos.

## Hueco negro arriba en el iPhone (4.32.1, 1-12)
`styles.css` ya pone el hueco de la barra del iPhone en el `body` y la cabecera de RandomCash (`.rc-cabecera`) y la de
RandomFit (`.rf-cabecera`, y el entreno) lo volvían a sumar: un hueco negro enorme arriba con la app instalada. Ahora
`main.jsx` pone `html.rs-app-aparte` en Cash y Fit y `styles.css` deja su `body` sin relleno: el hueco lo ponen solo sus
cabeceras pegajosas y sus barras de abajo, y `.rc-app/.rf-app` a 100dvh ya miden lo que deben.

## Revisión entera (1.1.0, 22-12, ronda de Opus 5.6)
Versión propia en `src/cash/version.js` (se ve al final de Ajustes). Pruebas en `tools/pruebas_cash/` (datos inventados):
`TZ=Europe/Madrid node tools/pruebas_cash/sincronizar.mjs` (dos o tres equipos falsos contra una nube falsa), `retenido.mjs`,
`balance.mjs` y `pantalla.html`. Pasarlas SIEMPRE al tocar `src/cash`.
- **Sincronizar (`nube.js`).** «Cambió la nube» se decide comparando con la hora del SERVIDOR de la última copia vista
  (`rc_fecha_nube`), nunca con el reloj de aquí. Si la consulta falla, no se sube a ciegas. Al abrir (`abrirDatos`) se juntan
  siempre la copia de aquí y la de la nube y se sube si a la nube le falta algo (`modelo.firma`). Se guarda con `base` (servidor,
  4.177.0): si otro equipo guardó entre medias, 409 → juntar → reintentar. Una caja distinta (`mismaCaja`) no se pisa nunca.
  La cabecera que gana (`cabeceraNueva`, por `pinCambio`) hay que ponerla en `cabecera.current` tras guardar o traer: si no, un
  equipo abierto deshacía el PIN nuevo. Lo que él toca mientras se guarda o se trae se JUNTA, no se sustituye.
- **Mismo movimiento = mismo id.** Los del banco llevan `eb:<huella>` y la cuenta `cta:<uid>`; `sinRepetidos` (dentro de `juntar`)
  une los que comparten huella. Borrar uno (`borrarMov`) deja una lápida `h:<huella>` en `borrados`: el banco se relee 10 días
  atrás y volvía. `seq` es el orden DENTRO del día y se cambia sin tocar `cambio` (si no, cada lectura pisaba sus cambios).
  El saldo de una cuenta tiene su propio `saldoCambio`.
- **Renovar el BBVA (cada ~180 días).** El `uid` de la cuenta es de la SESIÓN (documentación de Enable Banking) y cambia: se
  reconoce por el final del IBAN (`cuenta.iban`) y los movimientos por su `entry_reference`, que no cambia.
- **Excel (`importar.repasar`)**: empareja también con lo leído por el banco o apuntado a mano (importe y ±3 días). En una cuenta con
  BBVA automático no toca el dinero de hoy.
- **Fechas e importes**: `masDias` (nunca sumar 86.400.000 ms), vencimientos desde la fecha base (31 → 28 → 31), `cent` y `aEuros`
  (único lector de importes escritos: «12.50» = 12,50 €; «1.234» = 1234 €).
- **Cifrado**: el formato NO ha cambiado (cabecera v1). El cambio de PIN usa las vueltas de la cabecera (`iter`). Nuevo código de
  recuperación en Ajustes (`cambiarCodigo`). 5 PIN malos → espera (30 s… 10 min, `rc_fallos`). `rc_rec_huella` era la lista de cobros
  EN CLARO: ahora es un resumen SHA-256. Al bloquear, la pantalla se vacía antes de guardar; en segundo plano se tapa.
- **Copias (`copias.js`)**: IndexedDB `randomcash`, la de cada día que abre (10 últimas) + archivo cifrado; `modelo.restaurar` trae solo
  lo que falta. «Olvidar en este dispositivo» ahora borra de verdad (antes se volvía a bajar al momento).
- **Servidor**: `bancoApi` va de una en una; `api/cash.js` guarda la fila entera y dos llamadas a la vez se pisaban los avisos.

## El móvil, con pantallas propias (1.2.0, 22-12)
Él: «si es necesario, directamente que diseñes también todo para móvil… a veces lo que está diseñado por ordenador no queda tan bien,
aunque sea responsive». `src/cash/movil.jsx`; se elige con `ui.useMovil()` (≤ 820 px). El PC usa las de siempre (`vistas*.jsx`).
- **Apuntar** (`ApuntarMovil`, el + del centro): teclado de números propio (no sale el del iPhone), las 7 categorías que más usa
  (lo apuntado a mano pesa más), «de siempre» (repite un gasto con un toque), Hoy/fecha, cuenta (recuerda la última, `rc_cuenta`; si no,
  la de efectivo) y concepto opcional. 4,50 € en Comer fuera = 6 toques. Se guarda y sale «Deshacer» 6 s. «Más datos» = formulario entero.
- **Inicio** (`InicioMovil`): tu dinero y cuánto puede gastar AL DÍA; tarjeta del mes (`modelo.vaElMes`: gastado y entrado, barra con la
  raya de hoy, y si va por encima o por debajo del mes pasado a estas alturas); lo que viene; últimos; gráfica.
- **Movimientos** en lista con filtros en una tira (selectores nativos) y `conceptoCorto`; **ficha** (`FichaMovil`): concepto entero y
  cambiar la categoría de un toque. **Barra**: Inicio, Movs, +, Suscrip. y Más (Balance, Metas, Informes, Cuentas, Ajustes).
- **Ventanas**: `Pie` deja los botones pegados abajo y `useTeclado` (visualViewport) sube la hoja por encima del teclado del iPhone.
  Los campos van a 16 px en pantallas táctiles (menos = el iPhone hace zoom). Archivos: `guardarArchivo` (compartir en el móvil).
- **Comprobarlo**: `tools/pruebas_cash/capturas.mjs` recorre todas las pantallas (`pantallas.mjs`) en 393×852, 360×740 y 430×932 con datos
  inventados y avisa de desbordes, botones de menos de 36 px y letra pequeña en los campos. Pasarlo al tocar cualquier pantalla.

## Trampas
- `ui.jsx › Ventana` (también la usa `src/manu`) no se cierra al pulsar fuera: norma suya para cualquier ventana de edición.
- Las pantallas usan `est` ya descifrado; nunca guardar `est` fuera de `nube.guardar` (iría en claro).
- En `vite` dev, cada cambio de código recarga el módulo y RandomCash se bloquea (es normal).
- `nombreMes(..., true)` da «noviembre de 2026»: capitalizar solo la primera letra (`may`), no con CSS.

## Icono (1-12, 4.32.4)
El mismo diseño en RandomStudio (dorado), RandomCash (verde, con €) y RandomFit (naranja, con mancuerna). Él eligió entre 4 bocetos la **variante D**:
- la R en medio, en Arial Bold como la del Studio;
- el filo redondeado del color de la R;
- el símbolo abajo a la derecha (no se pinta por debajo de 40 px).

Todos los tamaños (iPhone 180, 192/512, `build/*.png` y `*.ico`, y el icono incrustado en `index.html`) salen de `tools/iconos_apps.py` (`npm run icono`). Con `python tools/iconos_apps.py bocetos <png>` se saca otra hoja de variantes.
