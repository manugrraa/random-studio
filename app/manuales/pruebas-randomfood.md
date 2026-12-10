# RandomFood — análisis completo de pruebas (10-12-2026)

Versión analizada: Food 0.18.2 / Studio 4.86.2. Resultado publicado en **Food 0.19.0 / Studio 4.87.0**, con el servidor (Worker `rderandom-backend`) desplegado.

Qué se ha hecho:
- **Seguridad.** Se intentó entrar y saltarse permisos de todas las maneras posibles contra el servidor de verdad. Se usaron 4 cuentas de prueba (`zz_prueba_zzpa…zzpd`) y 2 grupos `zz`, todo borrado al acabar. Ninguna persona real recibió avisos ni push.
- **Textos raros.** Se probaron en el servidor y en la app: emojis compuestos y banderas, letras de convertidor, zalgo, árabe y hebreo, invisibles, texto que se da la vuelta, palabras de 100 letras y HTML pegado.
- **Accesibilidad.** Se revisó toda la app según WCAG 2.2 AA en un iPhone simulado (WebKit, 393×852).

Gravedad: **Crítica** (alguien puede hacer daño serio o ver lo que no debe), **Alta**, **Media**, **Baja**.

---

## 1. Con qué se compara (normas de referencia)

| Norma | Para qué sirve aquí |
|---|---|
| OWASP Top 10:2025 | Lo que más se ataca en webs. Dos categorías nuevas: «Cadena de suministro» (A03) y «Manejo de condiciones excepcionales» (A10, errores que dicen demasiado). |
| OWASP API Security Top 10 (2023) | El servidor es una API. Importan los permisos por objeto (BOLA/IDOR), la asignación masiva y que no haya límites de uso. |
| OWASP MASVS v2.1 | Lo que revisan Apple y Google en una app móvil: almacenamiento, red, autenticación y privacidad. Sirve para el paso a las tiendas. |
| WCAG 2.2 AA | Accesibilidad. Novedades de 2.2: zona de toque mínima de 24×24 px (2.5.8) y que el foco no quede tapado (2.4.11). |
| Unicode UTS #39 y UTR #36 | Letras que se parecen (confusables), caracteres invisibles y de dirección: suplantar nombres o romper la interfaz. |

Fuentes:
- [OWASP Top 10:2025](https://owasp.org/Top10/2025/0x00_2025-Introduction/)
- [Qualys: qué cambió en 2025](https://blog.qualys.com/qualys-insights/2026/06/15/what-changed-in-owasp-top-10-2025-and-recommendations-for-each-category)
- [The Register](https://www.theregister.com/2025/11/11/new_owasp_top_ten_broken/)
- [OWASP MASVS](https://github.com/OWASP/owasp-masvs/releases)
- [Guía MASVS v2](https://approov.io/blog/a-practical-guide-to-owasp-masvs-v2)
- [Novedades de WCAG 2.2](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)
- [WebAIM WCAG 2.2](https://webaim.org/standards/wcag/wcag22)
- [UTS #39](https://unicode.org/reports/tr39/)
- [UTR #36](https://unicode.org/reports/tr36/tr36-9.html)

---

## 2. Lo que aguantó sin tocar nada (probado de verdad contra el servidor)

- **Base de datos (Supabase).**
  - Las 24 tablas `food_*` tienen RLS y ninguna política. Con la clave pública (anon o publishable) leer devuelve `[]`, insertar lo rechaza RLS y modificar no cambia nada.
  - La RPC `subir_contador` no se puede llamar desde fuera; GraphQL está apagado.
  - El asesor de Supabase solo da avisos informativos.
- **Cuenta pendiente:** no puede ver comidas, dar me gusta ni sacar llaves (403).
- **Leer lo ajeno (IDOR).**
  - Publicaciones de una cuenta privada, archivadas, en revisión o de un grupo privado: 404 en las cuatro.
  - Perfil privado: cerrado, y sus seguidores dan 403.
  - Grupo privado: sin miembros. El feed y las #etiquetas no enseñan nada privado.
- **Escribir en lo ajeno.** Ninguna funcionó (403/404):
  - editar, borrar, archivar o fijar publicaciones ajenas;
  - puntuar, dar me gusta, comentar o guardar en grupos ajenos;
  - responder etiquetas ajenas o apuntar ideas en grupos ajenos;
  - editar un grupo, echar a alguien, hacerse admin, cambiar quién lo ve o borrar el grupo.
- **Modo admin falso.** Mandar `modo_admin: true` sin ser admin da 403 en todo. Mandar `admin: true, verificado: true` en el perfil se ignora (asignación masiva).
- **Inyección en los filtros de Supabase.** Ninguna surtió efecto: `&archivada=…`, `x,id.neq.null`, `*`, comillas y llaves en etiquetas, objetos en lugar de ids, listas en `accion`, cuerpo no JSON y 5000 elementos.
- **Sesiones.**
  - Tras «Cerrar sesión», el token ya no sirve (401). Los tokens inventados, sean `rfs_` o de Google, dan 401.
  - Al 5.º fallo de contraseña, ese usuario queda bloqueado 15 minutos, incluso con la contraseña buena (429).
- **Códigos y llaves inventados:** 410.
- **Fotos (R2).**
  - Pisar la foto de otro: 403. Sin sesión o con cuenta pendiente: 401.
  - Un SVG con script: 415. 4 MB: 413. Rutas raras (`../`, mayúsculas): 404.
- **Página de compartir.** No enseña el plato de una publicación privada. Un plato con `<script>` sale escapado en el `<title>` (probado con `"><script>alert(1)</script><img onerror>`).
- **XSS en la app.** React escapa todos los textos. Revisado a mano:
  - los únicos `dangerouslySetInnerHTML` son el logo (fijo) y los pines del mapa (solo números);
  - los enlaces de bio e ideas solo aceptan `http`, `https` o `www`;
  - el avatar solo guarda nombres de opciones y colores.
- **Contraseñas.** PBKDF2 con 100 000 vueltas y sal, comparación en tiempo constante. Las sesiones se guardan solo como huella SHA-256.

---

## 3. Problemas encontrados y cómo quedaron

### Seguridad

| # | Qué era | Gravedad | Cómo se probó | Cómo quedó |
|---|---|---|---|---|
| S1 | **La clave pública de Supabase tenía permisos (GRANT) sobre las tablas.** Solo RLS las protegía: si alguien añadía una política por error, quedaban abiertas. | Alta | Lectura, escritura y RPC con la clave anon y la publishable. | Migración `food_revocar_anon`: se quitan todos los permisos a `anon` y `authenticated` en `food_*`. Ahora responde «permission denied» y el servidor sigue funcionando. |
| S2 | **La nota a ciegas se escapaba.** Al guardar una publicación sin cambiar nada, o al borrar tu nota, el servidor devolvía la media de los demás (en un grupo de dos, la nota exacta de la otra persona). | Alta | A editó y borró su nota en una comida del grupo: recibió `nota_media 3`. | Sin tu nota, `nota_media` va vacía en las dos respuestas. Probado: `null`. |
| S3 | **Editar una publicación en revisión la volvía a publicar.** Se saltaba el filtro de fotos y las 3 denuncias. | Crítica | Revisión del código; venía de la auditoría anterior (C2). | Si estaba en revisión, sigue en revisión: solo un admin la saca. |
| S4 | **Una foto ya aprobada se podía cambiar por otra.** Además, la miniatura `_p` (la que sale en Inicio) nunca pasaba el filtro. | Crítica | PUT encima de una foto propia ya subida: 200. | Las fotos ya no se pueden pisar (409; la app lo toma como «ya estaba subida» si reintenta). El filtro revisa la grande y la pequeña. Probado: 409. |
| S5 | **Los errores enseñaban el texto interno de Supabase** (tablas, columnas, restricciones). | Media | `antes: "x"`, fecha `2026-99-99`, bloquear un id inventado, denunciar una comida inventada: 500 con el detalle. | Mensaje normal en español; el detalle va al registro del Worker. `antes` y `fecha` se validan, `bloquear` y `reporte_crear` comprueban que exista lo que se toca. Probado: 200/404 sin detalles. |
| S6 | **Cambiar la contraseña no echaba a los otros móviles.** | Alta | Sesión en un «segundo móvil», cambio de contraseña y la sesión seguía valiendo. | Se cierran las demás sesiones; el móvil desde el que se cambia sigue dentro. La caché de sesiones pasa de 10 min a 60 s. Probado: 401. |
| S7 | **Se aceptaba «123456» como contraseña.** | Alta | `clave_poner` con 123456: 200. | No valen: las más usadas (123456, password, qwerty, teamo, barcelona…), las que contienen el propio usuario, un solo carácter repetido ni las series. Tope de 200 caracteres. Probado: 400 con el motivo. |
| S8 | **Un código de entrada se podía canjear dos veces a la vez.** | Media | Dos canjes simultáneos del mismo código: 200 y 200. | Canje atómico (se borra y se usa lo borrado). Un código inventado cuenta como intento fallido para el bloqueo por IP. Probado: 200 y 410. |
| S9 | **Push: se aceptaba cualquier dirección como «suscripción».** Con 500 direcciones falsas, cada aviso a esa persona eran 500 peticiones. | Media | `push_suscribir` con `https://ejemplo.invalid/…`: 200. | Solo servicios de push reales (Google, Apple, Mozilla, Microsoft) y máximo 15 por persona. Probado: 400. |
| S10 | **Spam de avisos.** Seguir y dejar de seguir en bucle mandaba un push cada vez (8 en la prueba); seguir un grupo, 3. | Media | Bucles de seguir/dejar de seguir. | El mismo aviso de la misma persona por lo mismo, una vez cada 12 h. Afecta a seguir, solicitudes, invitaciones, «hecho por», unirse, aprobar y admin. Probado: 2 avisos (seguir + dejar) y 1. |
| S11 | **Sin límites de uso.** | Media | 25 comentarios seguidos: 25 aceptados (25 push). | Límites: comentarios 8 por minuto y 120 por hora; publicaciones 30/h; ideas 30/h; grupos nuevos 10 al día; cuentas nuevas 5 por IP y hora. Probado: 8 de 25. |
| S12 | **Denuncias.** El admin aprobaba una publicación denunciada y la siguiente denuncia la volvía a ocultar. Se podía denunciar lo que no ves y sumar varias denuncias tuyas. | Media | Revisión del código (auditoría anterior, I2). | Al aprobar a mano, sus denuncias quedan resueltas. Solo se denuncia lo que puedes ver, y una denuncia abierta por persona y publicación. |
| S13 | **Grupos con aprobación.** Lo aprobado seguía aprobado aunque luego le cambiaras fotos y plato. | Media | Revisión del código (I3). | Si quien edita no es admin del grupo y cambia fotos o plato, vuelve a «por aprobar». |
| S14 | **Avisos e ideas enseñaban plato y foto de publicaciones que ya no puedes ver** (te echaron del grupo, archivada, te bloquearon). | Media | Revisión del código (I7). | Pasan por el mismo «¿la puede ver?» que el resto. |
| S15 | **Bloqueos con huecos.** Un bloqueado podía volver a seguirte (`seguir_avisar`) y ver tu lista de seguidores. Se podían bloquear ids inventados. | Media | Revisión del código (I9) y prueba con un id inventado. | Cerrados los tres. |
| S16 | **Buscar grupos enseñaba quién creó un grupo privado.** | Baja | `grupos_buscar`: `creado_por` con el id. | Vacío si el grupo está cerrado para ti. Probado. |
| S17 | **Ideas de grupo.** El permiso «solo admins apuntan ideas» se saltaba editando una idea y poniéndole el grupo. | Baja | Revisión del código (M2). | Se comprueba también al editar. |
| S18 | **Fotos sin `nosniff`.** | Baja | Cabeceras del GET. | `X-Content-Type-Options: nosniff` en todas las respuestas de fotos. Probado. |
| S19 | **Nombres de usuario que parecen oficiales** (`admin`, `randomfood`, `soporte`…). | Baja | — | Reservados: solo los pone Manu. Probado: 409. |

### Decisiones aceptadas (no se cambian)

- **CORS abierto (`*`).** Aceptado: la sesión va en la cabecera `Authorization`, no en cookies, así que otra web no puede usarla.
- **Suscripción push reasignable.** Una suscripción que ya es de otra cuenta se la queda quien la registra. Es lo normal cuando en el mismo móvil se cambia de cuenta, y la dirección de push es un secreto que no se puede adivinar.
- **Saber si un usuario existe.** Al registrarse, «ese usuario ya lo tiene otra persona» lo dice siempre (como Instagram). Al entrar, el mensaje es el mismo para usuario inexistente y contraseña mala. Antes había algo de diferencia de tiempo (219 frente a 355 ms).

### Pendiente (recomendado, no hecho en esta versión)

- **Fotos antes de publicar.**
  - Una foto se sirve desde que se sube, antes del filtro (auditoría I1). Con su enlace se podría usar R2 como alojamiento sin moderar.
  - No hay limpieza de fotos huérfanas.
  - Propuesta: marcar la foto como revisada y servir a los demás solo las revisadas.
- **Consumo de Supabase** al abrir la app (I6): unas 30 consultas y cientos de filas. Es rendimiento, no seguridad, pero importa con más gente.
- **Rechazar a alguien** no oculta lo que ya publicó (I10).
- **Un bloqueado aún puede invitarte a un grupo o etiquetarte** en «hecho por». No llega el push, pero sale en «Por responder».
- **Zoom con dos dedos.** `index.html` lleva `user-scalable=no` (WCAG 1.4.4). Lo comparte todo el Studio, así que no se ha tocado. El Safari del iPhone lo ignora, pero Android no.
- **Textos sin moderar** (plato, comentarios, bio): se limpian los caracteres, pero no se revisa lo que dicen.

---

## 4. Textos raros: qué se acepta y qué se limpia

La misma regla en el servidor (`limpiarTexto` en `food.js`) para nombre, bio, plato, sitio, descripción, comentarios, grupos, ideas, denuncias y respuestas de admin.

| Entrada | Resultado |
|---|---|
| Emojis compuestos y banderas (👨‍👩‍👧‍👦 🇪🇸 🏴 de Inglaterra, tonos de piel) | **Se aceptan.** Al cortar por longitud nunca se parte un emoji. |
| Letras de convertidor (𝕸𝖆𝖓𝖚, 𝓜𝓪𝓷𝓾, Ｍａｎｕ) | **Se aceptan** en nombres y textos. En el @usuario y en las #etiquetas se pasan a letras normales (@ｍａｎｕ → @manu, #𝕻𝖆𝖊𝖑𝖑𝖆 → #paella). Así nadie puede tener un @usuario que «parezca» otro: solo admite a-z, 0-9, punto y guion bajo. |
| Árabe, hebreo y otros alfabetos | **Se aceptan.** En la app van aislados para que no le den la vuelta a lo que tienen al lado («123 مانو (Manu) · Siguiendo» se lee bien). |
| Zalgo (M̴̡̛̖̗̘̙a…) | Se deja como mucho 3 tildes apiladas por letra (los acentos normales y el vietnamita siguen bien). |
| Caracteres que dan la vuelta al texto (RLO: «‮unaM» se ve como «Manu») | **Se quitan.** |
| Invisibles: ancho cero, relleno coreano (ㅤ), guion blando, BOM, etiquetas sueltas | **Se quitan.** Un nombre hecho solo de invisibles queda vacío, y entonces se usa el @usuario. |
| Braille en blanco (⠀), usado como «espacio invisible» | Pasa a ser un espacio normal. |
| Saltos de línea | Solo en textos largos (bio, descripción, comentarios), con como mucho una línea en blanco seguida. En nombres, plato o grupo pasan a espacio. |
| HTML pegado (`<script>`, `<img onerror>`) | Se guarda como texto y se ve tal cual; nunca se ejecuta. |
| Palabras de 100+ letras sin espacios | En la app se parten (`overflow-wrap:anywhere`); lo que va en una línea con «…» sigue igual. |

Cómo se probó:
- 14 casos directos a `limpiarTexto` en Node.
- `perfil_guardar`, `comentar`, `entrar` y `etiqueta` contra el servidor real.
- La app en WebKit a 393×852 (`Herramientas/playwright/pruebas/textos_raros.mjs`): usuarios, grupos, platos, sitios, comentarios, ideas y avisos con estos textos. Pantallas: Para ti, Siguiendo, ficha, comentarios, Registro, Grupos, avisos, perfil ajeno y el propio.
- Antes del arreglo, el nombre grande del perfil y la bio se salían por los lados. Ahora ninguna pantalla se sale (ancho 393 en todas) y no hay texto cortado sin «…».

---

## 5. Accesibilidad (WCAG 2.2 AA)

Cómo se probó: `Herramientas/playwright/pruebas/accesibilidad.mjs` en WebKit 393×852. Pantallas: Inicio, ficha, Registro, Subir, Grupos, Perfil, avisos y la pantalla de entrar. En cada una se miró:
- botones sin nombre;
- zonas de toque menores de 24 px;
- imágenes sin `alt`;
- campos sin etiqueta;
- contraste de cada texto con su fondo.

| Qué era | Gravedad | Cómo quedó |
|---|---|---|
| **El gris de los textos secundarios** (#6E6E75) daba 3,6–3,9:1; hace falta 4,5:1. Afectaba a «@usuario», contadores, «Público · Abierto», avisos vacíos y la pantalla de entrar. | Media | En RandomFood pasa a #8E8E96: 5,3:1 sobre las ventanas y 6:1 sobre el fondo. El «—» de sin nota, igual. |
| **La nota de cada persona en la tarjeta** era un botón de 38×22 que el lector de pantalla leía como «—». | Media | Mide 32 px de alto y se lee «Nota de Luis: 7,5», «a ciegas» o «aún no ha puntuado». |
| «Ver el comentario» y «Ver la publicación completa» medían 20 px de alto. | Baja | 26 px. |
| Sin aro de foco visible al moverse con teclado o con lector de pantalla. | Baja | Aro rojo de 2 px solo con teclado (`:focus-visible`); con el dedo no sale. |
| Botones sin nombre, imágenes sin `alt`, campos sin etiqueta. | — | Ninguno: todos los botones de icono ya tenían `aria-label`. |

Quedan como aceptados los enlaces dentro del texto (@usuario y #etiqueta en la descripción, 20 px). WCAG 2.5.8 los exceptúa por ir dentro de una frase.

---

## 6. Limpieza

- Borradas de Supabase las 4 cuentas de prueba, con sus 2 grupos `zz`, publicaciones, notas, comentarios, avisos, denuncias, llaves, sesiones y push. Quedan los 4 usuarios reales.
- Borradas de R2 las fotos de prueba que se llegaron a subir.
- Quedan en `accesos` las filas de registro de las pruebas, a propósito: es el historial.
- Borrado el archivo de sesiones de prueba. Las pruebas en WebKit quitan `rfo_falsa_db`, `rfo_falsa_dentro`, `rfo_falsa_yo` y `rfo_modo_admin` al terminar.
- Copias de seguridad del servidor antes de tocarlo: `rderandom-backend/api/food.js.bak_488` y `cloudflare/food_fotos.mjs.bak_488`.
