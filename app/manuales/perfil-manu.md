# Perfil «Manu» (personal): calendario de todo, agenda y checklists

**Qué es (sus palabras, 10-12-2026):** «un perfil que sea personal y en ese perfil que yo pueda ver todo… todas las
checklists… el calendario con todas las cosas de todos los proyectos… y una agenda, como la típica agenda de clase…
por puntos y por categoría… por aplicación, por apartado, por negocio… cuando acabe una semana, un mes, un año, diga
qué barbaridad de cosas he hecho».

## Acceso
- **(4.100.0, 11-12) Es un permiso por equipo**, como los perfiles: fila `perfiles` id `manu`, tipo `personal`, nombre
  «Manu · personal» (el `perfiles_tipo_check` admite `personal`). En Administración › Equipos sale su botón en cada
  equipo; **solo el portátil (dueño) lo da o lo quita** (`api/dispositivos.js › permiso`). El portátil lo tiene siempre.
  La app lo quita de `PERFILES` (`ponerPerfiles`) y solo lo usa para `manuPermitido()`: la tarjeta sale donde está dado
  (el móvil incluido), nunca en la vista de empresa ni en cash.html o fit.html. En el simulador: `?diseno=1&perfiles=1`
  (con permiso) y `&sinmanu=1` (sin él).
- Para entrar se usa la sesión de Google del primer perfil suyo (`onManu(primera.id)` → `entrarEnPerfil`) y después el
  **PIN** del perfil (la misma caja que RandomCash, `src/cash/cripto.js`). Face ID va en el hueco `rm_faceid`, aparte del
  de Cash. Se bloquea a los 10 min sin tocar o a los 3 min en segundo plano.
- El servidor (`api/datos.js › tieneManu`) deja leer y escribir `MAIN-manu`, `MAIN-manubuzon` y `MAIN-manufoto` (y leer
  el calendario de todo, `?manu=1`) solo al dueño y a los equipos con ese permiso. Los PCs admin sin él solo pueden LEER
  (la cabecera con la clave pública, todo cifrado) y llenar el buzón, para que `agenda.py` siga llegando.

## Datos (todo en `rivals_data`)
| Código | Qué guarda |
|---|---|
| `MAIN-manu` | `{cabecera, datos:{iv,ct}, cambio}`: la agenda **cifrada con su PIN**. `cabecera.pub` es la clave pública del buzón. |
| `MAIN-manubuzon` | `{items:[{id,creado,k,iv,ct}]}`: lotes cifrados con la clave pública. Solo él los abre (al entrar se vacían en la agenda). |
| `MAIN-manufoto` | `{foto}`: su foto de perfil (sin cifrar; es solo una foto). |

Estado descifrado (`src/manu/modelo.js`): `{v, puntos:{id:{id,fecha,area,negocio,texto,version,origen,creado,cambio,borrado}}, titulares:{fecha:{texto,cambio}}, buzonVisto}`.
Gana el `cambio` más nuevo de cada punto, así que nunca se pisa lo editado en otro equipo.

## Cómo llega lo hecho (para las sesiones de Claude)
**Regla:** al acabar algo que merezca contarse, se apunta con `agenda.py` (lo deja el Studio en `<RandomStudio>\agenda\`;
en este PC, `E:\A RdeRandom\RandomStudio\Agenda\agenda.py`):

```
python agenda.py hecho RandomStudio "Publicada la 4.90.0: el perfil Manu" --version 4.90.0
python agenda.py hecho MDM "Arreglado el convertidor de fotos" --negocio "Telepizza Jaén"
python agenda.py titular "Nace el perfil Manu"
python agenda.py lote.json      (formato {"dias":[{"fecha","titular","puntos":[…]}]})
```
- Áreas: RandomStudio, RandomEditor, RandomHistorias, RandomClon, Canal R de Random, MDM (+negocio), MDM Studio,
  RandomFood, RandomCash, RandomFit, Webs, RandomVerso, Equipos, Otros.
- Verbo en pasado, concreto, 30 palabras como mucho. Solo lo **hecho** (lo pendiente va a las checklists). Nunca claves.
- El escritorio (`electron/agenda.cjs` + `src/manu/buzon_pc.js`, cada 60 s) cifra `entrada\*.json` con `cabecera.pub`,
  lo añade a `MAIN-manubuzon` y lo pasa a `enviadas\`. Hasta que él cree su PIN no hay clave pública: los archivos esperan.

## La historia (03-07-2026 → hoy)
Se reconstruyó de **todas** las sesiones de Claude (`~/.claude/projects/*/*.jsonl`, 518) y del git de random-studio,
RandomVerso y Fantasy Studio, fuera del repo (el repo es PÚBLICO):
- `E:\A RdeRandom\RandomStudio\Agenda\extraer_sesiones.py` → `fuentes\dias\AAAA-MM-DD.txt`
- resumen por agentes → `fuentes\resumen\*.json` (instrucciones en `fuentes\INSTRUCCIONES_RESUMEN.md`)
- `completar_versiones.py` añade cada versión publicada que faltara (`zz_versiones.json`)
- 10-12: 578 puntos en 113 días, mandados con `agenda.py … --origen historia`. **Nunca** se suben al repo.

## Pantallas (`src/manu/ManuApp.jsx`)
- **Hoy**: cifras de semana/mes/año, el calendario de hoy de todos los perfiles y lo próximo, lo hecho hoy.
- **Calendario**: mes con puntos de color por perfil (filtro por perfil) y el día elegido con hora. Lee cada perfil
  con `?manu=1` (`N.leerPerfil`), con caché en `rm_cal` 10 min. **(4.119.0) Se gestiona aquí**: tocar un vídeo abre
  `EditarEvento` (título, día, hora, estado). `N.cambiarVideo` → POST `/api/datos { code, manuCambio:{id,…} }`: el servidor
  (`cambioDesdeManu`, solo equipos con el permiso Manu) lee la copia del perfil, toca SOLO ese vídeo con `updatedAt` nuevo
  y la guarda; el equipo que la tenga abierta se queda el cambio al juntar por id. Si ya está programado o publicado en
  YouTube, el día y la hora no se tocan aquí (se cambian desde su perfil para que YouTube cambie también).
  Perfiles repetidos en `PERFILES` (Carental y Telepizza salían dos veces y al pulsar uno se pulsaban los dos): uno por id.
  Lo de MDM Studio (publicaciones de los negocios) entrará con `studio_calendario` / `studio_video_cambiar` (pedido a la
  sesión de MDM Studio el 15-12).
- **Agenda**: Día / Semana / Mes / Año; cifras (cosas hechas, días con algo, versiones), barras por área (tocar = filtrar),
  agrupado por área › negocio; «+ Apuntar» y tocar un punto para editarlo o quitarlo. En Año, barras por mes y sus dos frases.
- **Checklists**: arriba, **Personal** (compras y objetivos; ver abajo); debajo, todas las de `MAIN-checklists`; marcar
  lee-junta-guarda.
- **Ajustes**: su foto, Face ID, cambiar el PIN.

## Personal: compras y objetivos (18-12, 4.154.0)
Él: «un apartado de la checklist de personal: ahí voy a añadir compras y objetivos de cara a futuro en los negocios que
quiero tener» (el primero, el MacBook para viajar).
- Va **cifrado con la agenda** (`est.personal`, juntado por `cambio` como los puntos), NO en `MAIN-checklists`, que se
  guarda sin cifrar y la ven todos los perfiles.
- Cada punto: `tipo` compra | objetivo, `texto`, `precio` (€, solo compras; acepta «1.999,95»), `detalle` (financiación,
  por qué, qué tiene que pasar antes), `enlace`, `hecho`. Arriba de la pestaña Checklists: Compras (con el total pendiente)
  y Objetivos; «+ Añadir», Editar, Quitar (queda `borrado`) y «Ver hechos».
- **Desde una sesión de Claude:** `python agenda.py personal compra "texto" --precio 1999 --detalle "…" --enlace URL` (o
  `personal objetivo "texto" --detalle "…"`).
  - Va en un `.pjson` del buzón. Las versiones anteriores a la 4.154.0 solo cogen `.json` y habrían tirado el lote;
    así esperan hasta actualizar. `buzon_pc.js` lo cifra con `{ dias, personal }` y `meterLote` lo mete si el id no está.

## Foto predeterminada de cada perfil (mismo día)
En la pantalla de perfiles, el lápiz de cada tarjeta deja subir una foto. En equipos admin, además de guardarse en el
equipo, se sube al servidor (`/api/acceso` acción `foto` → columna `perfiles.foto_propia`) y la ven todos los equipos.
«Usar la del canal de YouTube» la quita. La de «Manu» va a `MAIN-manufoto`.

## Pruebas
- `http://localhost:5198/?diseno=1&manu=1` con la nube falsa (`src/manu/nube_falsa.js`, solo en desarrollo): crea un PIN
  y mete un lote de prueba cifrado en el buzón. Probar a 393×852.

## Barra de arriba
(4.119.0) Él: «la barra de Manu, todo guardado y cifrado, que se quede arriba pegada». Con `sticky` se iba en el iPhone
(el `overflow-x` del body): va `position: fixed` y un hueco (`altoCab`, medido con ResizeObserver) le hace sitio.

## Historial
- 4.90.0 (10-12-2026): nace el perfil Manu, la agenda con su historia y la foto predeterminada por perfil.
- 4.100.0 (11-12-2026): el perfil Manu pasa a ser un permiso por equipo («Manu · personal»), para abrirlo en el móvil.
- 4.154.0 (18-12-2026): apartado Personal (compras y objetivos) cifrado en Checklists.
- 4.119.0 (15-12-2026): barra fija, el calendario se gestiona desde aquí (vídeos de los canales), sin perfiles repetidos y
  sin salirse de la pantalla en el móvil.

## Calendario con MDM Studio (15-12, 4.120.0)

- Los negocios (Carental, Telepizza Jaén…) ya no salen de su copia del Studio (`rivals_data`, que solo tenía vídeos viejos de
  pruebas), sino de MDM Studio: `N.leerMdm(desde, hasta)` → `api/mdm.js › studio_calendario` (de 120 días atrás a 240
  adelante). Los negocios con `canal: true` (RDeRandom) no se repiten: RDeRandom sale de su perfil del Studio.
- Tocar uno de MDM abre su ficha: título, día, hora y **fase** de MDM (Idea → Publicado) y «Abrir MDM Studio». Se guarda
  con `N.cambiarMdm` → `studio_video_cambiar` (pasa por las mismas reglas que `video_guardar`).
- Hace falta la sesión de Google de MDM en el equipo (`tokenDeEmpresa("reachit")`); si no, el calendario avisa
  «MDM Studio: …» y enseña el resto.

## 22-12 (4.181.0)
El calendario personal sigue siendo el único del Studio que junta todos los perfiles. Lo que se programa en el Studio de un negocio entra en MDM y
sale aquí por `leerMdm`.
