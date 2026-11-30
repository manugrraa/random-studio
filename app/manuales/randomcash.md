# RandomCash (sus cuentas)

Leer antes de tocar `src/cash/*`, el enganche en `src/main.jsx` (#cash / cash.html), `electron/main.cjs` (`cash-abrir`),
`tools/publicar.mjs` (cash.html) y `rderandom-backend/api/datos.js` (código `-cash`).

## Qué es (en sus palabras)
«Un software para llevar mis cuentas: ingresos, gastos, retiradas… que se puedan crear suscripciones… no quiero que se
pueda realizar ningún tipo de transacción, es simplemente estadística». Nombre: **Random** en blanco + **Cash** en VERDE (#22C55E).
Sobre todo en el **móvil** (iPhone), y dentro del Studio para no tener más apps ni servidores.

## Reglas que no se rompen
- **Solo lectura del dinero.** Nada en RandomCash puede mover un euro.
- **Todo cifrado con su PIN.** El repo y la web son PÚBLICOS (GitHub): ninguna cifra viaja ni se guarda en claro.
- La nube solo acepta el bloque `{cabecera, datos, cambio}` cifrado, y solo de equipos administradores (`esAdmin`).

## Cómo funciona
- **Entradas:** PC → «RandomCash» en la barra lateral del Studio (solo equipos admin) abre su ventana (`cash-abrir`,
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

## Fases
1. (4.19.0) Esto.
2. BBVA automático por el SERVIDOR (Enable Banking, PSD2 solo lectura, gratis uso personal), 4 veces al día sin PCs
   encendidos: el Worker cifra los movimientos con la clave pública (`abrirDelServidor` ya está). Él se registra y pone
   la clave privada de Enable Banking como secreto del Worker (yo nunca). Consentimiento cada 180 días.
3. Presupuestos, huchas, hucha de Hacienda, inteligencia (resúmenes, preguntas), **avisos al móvil días antes de cada
   cobro** y, cuando MDM crezca, asesoría de autónomos (ver memoria `randomcash`).

## Trampas
- Las pantallas usan `est` ya descifrado; nunca guardar `est` fuera de `nube.guardar` (iría en claro).
- En `vite` dev, cada cambio de código recarga el módulo y RandomCash se bloquea (es normal).
- `nombreMes(..., true)` da «noviembre de 2026»: capitalizar solo la primera letra (`may`), no con CSS.
