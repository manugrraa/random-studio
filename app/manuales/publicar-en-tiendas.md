# Cómo subir RandomFood a Google Play y a la App Store

Tutorial paso a paso, escrito el 10-12-2026. Las cuentas se llamarán **Random Verso**.

---

## 0. El resumen en un minuto

- **Qué vamos a hacer:** convertir RandomFood, que ahora es una web que se instala, en una app de verdad que se baja de **Google Play** (Android) y de la **App Store** (iPhone).
- **Qué haces tú:**
  - crear las cuentas de desarrollador;
  - pagarlas;
  - verificar tu identidad;
  - buscar 12 personas que prueben la app en Android;
  - darle a «Enviar» cuando todo esté listo.
- **Qué hago yo:**
  - toda la parte técnica: convertir la app, los iconos, las capturas, los textos de la ficha y la política de privacidad pública;
  - las respuestas a los cuestionarios de las tiendas y la cuenta de prueba para los revisores.
- **Cuánto cuesta:**

| Qué | Precio | Cada cuánto |
|---|---|---|
| Google Play | 25 dólares (unos 24 €) | Una sola vez |
| Apple Developer | 99 dólares (en España, 99 €) | Cada año |
| Dominio propio (recomendado, paso 4) | Unos 10-15 € | Cada año |
| Compilar la app de iPhone sin Mac (Codemagic) | 0 € (500 minutos gratis al mes) | — |

- **Cuánto tarda:**
  - **App Store:** si empiezas hoy, puede estar antes de fin de mes. Apple verifica en 1-3 días y revisa la app en 1-3 días.
  - **Google Play:** como mínimo unas 3 semanas, porque Google obliga a que 12 personas prueben la app durante 14 días seguidos antes de publicarla (paso 7). Lo realista es **principios de enero**.

---

## 1. Primero, una decisión: ¿«Random Verso» como persona o como empresa?

Esto es lo único que tienes que decidir antes de empezar.

**Opción A: cuenta personal (la que te recomiendo para empezar).**
- Te das de alta como **persona**, con tu DNI.
- No hace falta ninguna empresa ni ningún papel más.
- En Google Play puedes poner **«Random Verso»** como nombre de desarrollador.
- En la App Store, como **vendedor saldrá tu nombre real** (Apple lo pone así siempre en las cuentas personales). La app sí se llamará RandomFood y puede tener el logo y la marca que quieras.
- Más adelante, si creas una empresa, se puede pedir pasar la cuenta a empresa.

**Opción B: cuenta de empresa.**
- Para que ponga «Random Verso» como vendedor en todas partes, **tiene que existir una empresa de verdad** (por ejemplo, «Random Verso S.L.»).
- Ser autónomo no vale: Apple trata a los autónomos como personas.
- Además, la empresa necesita un número llamado **D-U-N-S**. Es gratis, pero tarda hasta 30 días.
- Crear una S.L. lleva gestoría, notaría y registro, con un coste aproximado de varios cientos de euros, y no es rápido.

> Mi consejo: **Opción A ahora**, para llegar a diciembre. Cuando RandomFood empiece a cobrar a restaurantes, montas la empresa y pasamos las cuentas a «Random Verso S.L.».

**Ojo, en los dos casos:** en Europa, si la app vende algo, las tiendas te piden que te declares **«comerciante»**. Entonces muestran en la ficha de la app una **dirección, un teléfono y un correo**. Para no enseñar tu casa:
- puedes usar un **apartado de correos** (Correos lo alquila);
- puedes usar un teléfono y un correo solo para esto.

Mientras la app sea gratis y no venda nada, puedes declararte «no comerciante».

---

## 2. Lo que tienes que tener a mano

1. **Tu DNI** (por las dos caras), para que te verifiquen.
2. **Una tarjeta de débito o crédito.** Las de prepago no valen.
3. **El correo de las tiendas:** usarás la **cuenta de Google de Random**, la misma de RandomFit. Con ella entras en Google Play Console y, si quieres, también la usas como Apple ID o como correo de contacto en Apple.
4. **Un móvil Android** a mano. Google comprueba que tienes uno de verdad al crear la cuenta.
5. **Un iPhone, si tienes**, porque la alta en Apple es más fácil desde la app «Apple Developer». Si no tienes, también se puede desde la web.
6. **12 personas con móvil Android y cuenta de Gmail**: tu familia, amigos o Claudia. Las vamos a necesitar en el paso 7.

---

## 3. Crear la cuenta de Google Play (unos 20 minutos)

1. En el ordenador, entra con la **cuenta de Google de Random** en: **play.google.com/console/signup**
2. Te pregunta para quién es la cuenta. Elige **«Para mí» / «Personal»** (opción A del paso 1).
3. **Nombre de desarrollador:** escribe **Random Verso**. Es el que verá la gente debajo del nombre de la app.
4. Rellena tus datos tal y como salen en tu DNI: nombre, dirección y teléfono.
5. **Correo y teléfono de contacto para el público:** pon esa misma cuenta de Google de Random. Te mandan un código a cada uno para comprobarlos.
6. Te hará unas preguntas sobre tu experiencia con Android y sobre la app. Responde con normalidad: «primera app», «una app para puntuar comidas».
7. **Paga los 25 dólares** con la tarjeta.
8. **Verificación de identidad:** sube la foto del DNI. Tarda de unas horas a unos días y te avisan por correo.
9. **Verificación del móvil Android:** instala la app **«Google Play Console»** en tu Android, entra con el mismo Gmail y sigue lo que te pida.
10. Cuando todo salga en verde, **avísame**. Desde ahí sigo yo con la parte técnica.

---

## 4. (Recomendado) Comprar un dominio propio (10 minutos)

Ahora la app vive en `manugrraa.github.io/random-studio/food.html`. Con un dominio propio:
- la dirección queda más profesional, por ejemplo `randomfood.app` o `randomverso.com`;
- **Android lo necesita** para que la app se abra a pantalla completa, sin barra de navegador. Google comprueba un fichero que tiene que estar en la raíz del dominio, y en la dirección de ahora eso no se puede;
- sirve para la política de privacidad, el correo de soporte y la página de la app.

**Cómo comprarlo:**
1. Entra en **dash.cloudflare.com**, con la misma cuenta del servidor de RandomFood.
2. Ve a **«Domain Registration» → «Register Domains»**.
3. Busca el nombre que te guste. Cloudflare lo vende a precio de coste, unos 10-15 € al año.
4. Cómpralo y **dime cuál es**. Lo conecto yo.

---

## 5. Crear la cuenta de Apple (unos 20 minutos, más 1-3 días de espera)

**Si tienes iPhone (lo más fácil):**
1. Instala la app **«Apple Developer»** desde la App Store.
2. Entra con tu **Apple ID**. Tiene que tener la verificación en dos pasos activada: Ajustes → tu nombre → Inicio de sesión y seguridad.
3. Pulsa **«Inscribirse ahora» / «Enroll Now»**.
4. Elige **«Persona física» / «Individual»** (opción A del paso 1).
5. Escanea tu DNI con la cámara cuando te lo pida.
6. **Paga los 99 €** con la tarjeta. Se renueva cada año.
7. Espera el correo de **«Welcome to the Apple Developer Program»** (normalmente 1-3 días).

**Si no tienes iPhone:**
1. Entra en **developer.apple.com/programs/enroll** desde el ordenador.
2. Inicia sesión con tu Apple ID (o crea uno con la cuenta de Google de Random) y sigue los mismos pasos.

**Cuando estés dentro:**
1. Entra en **appstoreconnect.apple.com**.
2. Ve a **Negocio / Business → Acuerdos / Agreements** y acepta el acuerdo de apps gratuitas.
3. En la misma zona, **Cumplimiento / Compliance**, declara si eres **comerciante** o no (mira el «Ojo» del paso 1).
4. Después, avísame.

---

## 6. Lo que hago yo mientras tanto (no tienes que tocar nada)

- **Convertir RandomFood en app** para Android y para iPhone. Uso una herramienta llamada **Capacitor**, que mete la web dentro de una app de verdad.
- **Iniciar sesión con Google dentro de la app.** Google no deja usar su inicio de sesión web dentro de una app, así que hay que ponerlo con el método propio de las apps. El usuario y contraseña ya funciona.
- **Avisos al móvil con el sistema de cada tienda.** Los avisos de ahora son de navegador y dentro de una app de iPhone no llegan.
- **Compilar la versión de iPhone sin Mac,** con **Codemagic**: un Mac en internet con 500 minutos gratis al mes. Para conectarlo te pediré que crees una «clave de API» en App Store Connect. Te diré exactamente dónde se pulsa. La clave la pegas **tú** en Codemagic: yo nunca escribo claves.
- **Política de privacidad pública.** Ahora solo está dentro de la app y las tiendas piden un enlace que se pueda abrir desde fuera.
- **Icono, capturas de pantalla y textos de la ficha,** en español. Te los enseño antes de subirlos.
- **Una cuenta de prueba ya aprobada para los revisores.** Las cuentas nuevas de RandomFood quedan pendientes hasta que tú las apruebas, y Apple y Google necesitan entrar para revisarla.
- **Las respuestas a los cuestionarios:**
  - qué datos se recogen (Google lo llama «Seguridad de los datos» y Apple «Privacidad de la app»);
  - la clasificación por edades;
  - que la app tiene contenido de usuarios con denuncias, bloqueos y moderación (las tiendas lo exigen y ya lo tenemos).
- **Que se pueda borrar la cuenta desde la app.** Apple lo exige y ya existe.

---

## 7. Los 12 probadores de Android (14 días seguidos)

Google obliga a todas las cuentas personales nuevas a hacer una **prueba cerrada**: **al menos 12 personas** con la app instalada y apuntadas **durante 14 días seguidos**. Hasta entonces no deja publicarla para todo el mundo.

1. Yo subo la app a la **«Prueba cerrada»** en Play Console.
2. Tú me pasas los **Gmail de las 12 personas** (mejor 14 o 15, por si alguien se da de baja).
3. Yo los meto en la lista y te doy **un enlace**.
4. Cada persona:
   - abre el enlace en su Android, con su Gmail;
   - pulsa **«Hacerse probador»**;
   - instala RandomFood desde Google Play.
5. **Durante esos 14 días** tienen que seguir apuntados y es bueno que **la usen**: abrirla, subir algo, puntuar. Google rechaza pruebas donde nadie hace nada.
6. Pasados los 14 días, pulsas **«Solicitar acceso a producción»** y contestas unas preguntas sobre la prueba. Te las preparo yo.

---

## 8. Mandar a revisión

- **App Store:** cuando la ficha esté lista, en App Store Connect pulsas **«Añadir para revisión» → «Enviar»**. Apple tarda normalmente de 1 a 3 días.
  - Si la rechaza, no pasa nada: llega un mensaje con el motivo, lo arreglo y se reenvía.
  - Lo más típico en apps como esta es que Apple diga que «se parece demasiado a una web». Por eso le meto cosas de app de verdad: avisos nativos, cámara y funcionamiento sin conexión.
- **Google Play:** tras la prueba de 14 días y el «sí» a producción, pulsas **«Enviar a revisión»**. Tarda de horas a unos días.

---

## 9. Calendario realista

| Cuándo | Qué |
|---|---|
| Hoy o mañana | Opción A (cuenta personal), Google Play (paso 3) y Apple (paso 5). Si quieres, compras el dominio (paso 4) |
| Días 2-5 | Yo convierto la app y preparo todo. Llegan las verificaciones |
| Días 4-6 | Empieza la prueba cerrada de Android con los 12. Se manda la de iPhone a Apple |
| Días 6-10 | **RandomFood en la App Store** (si Apple no pone pegas) |
| Días 18-25 | Acaban los 14 días, se pide producción y **RandomFood sale en Google Play** |

---

## 10. Palabras raras, explicadas

- **Play Console / App Store Connect:** las webs donde se gestionan las apps de Google y de Apple.
- **Prueba cerrada:** una versión de la app que solo pueden bajarse las personas de una lista.
- **D-U-N-S:** un número que identifica a una empresa en todo el mundo. Solo hace falta si te das de alta como empresa.
- **Comerciante (DSA):** una norma europea. Si vendes algo por la app, la tienda enseña tus datos de contacto.
- **Capacitor:** la herramienta que convierte nuestra web en app.
- **Codemagic:** un Mac en internet que fabrica la app de iPhone, porque nosotros trabajamos en Windows.

---

## Fuentes (consultadas el 10-12-2026)

- Apple, alta en el programa (personas y empresas, D-U-N-S): https://developer.apple.com/support/enrollment/ y https://developer.apple.com/help/account/membership/program-enrollment/
- Apple, datos de comerciante en la UE (DSA): https://developer.apple.com/help/app-store-connect/manage-compliance-information/manage-european-union-digital-services-act-trader-requirements
- Apple, normas de revisión 4.2 (funcionalidad mínima) y 4.8 (inicio de sesión): https://developer.apple.com/app-store/review/guidelines/
- Google, prueba cerrada de 12 probadores y 14 días: https://support.google.com/googleplay/android-developer/answer/14151465
- Google, tipos de cuenta y D-U-N-S: https://support.google.com/googleplay/android-developer/answer/13628312 y https://support.google.com/googleplay/android-developer/answer/13634885
- Android, el fichero `assetlinks.json` en la raíz del dominio: https://developer.android.com/training/app-links/configure-assetlinks
- Codemagic, minutos gratis: https://docs.codemagic.io/billing/pricing/
