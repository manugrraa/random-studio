# Perfil «Manu» (personal): calendario de todo, agenda y checklists

**Qué es (sus palabras, 10-12-2026):** «un perfil que sea personal y en ese perfil que yo pueda ver todo… todas las
checklists… el calendario con todas las cosas de todos los proyectos… y una agenda, como la típica agenda de clase…
por puntos y por categoría… por aplicación, por apartado, por negocio… cuando acabe una semana, un mes, un año, diga
qué barbaridad de cosas he hecho».

## Acceso
- La tarjeta «Manu · Personal · solo tú» sale en la pantalla de perfiles **solo en equipos dueño/admin** (`esAdminDisp`
  en `perfiles.jsx`) y nunca en la vista de empresa ni en cash.html o fit.html.
- Para entrar se usa la sesión de Google del primer perfil suyo (`onManu(primera.id)` → `entrarEnPerfil`) y después el
  **PIN** del perfil (la misma caja que RandomCash, `src/cash/cripto.js`). Face ID va en el hueco `rm_faceid`, aparte del
  de Cash. Se bloquea a los 10 min sin tocar o a los 3 min en segundo plano.
- El servidor (`api/datos.js`) solo deja leer y escribir `MAIN-manu`, `MAIN-manubuzon` y `MAIN-manufoto` a equipos admin.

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
  con `?manu=1` (`N.leerPerfil`), con caché en `rm_cal` 10 min. Se cambia desde cada perfil, aquí solo se mira.
- **Agenda**: Día / Semana / Mes / Año; cifras (cosas hechas, días con algo, versiones), barras por área (tocar = filtrar),
  agrupado por área › negocio; «+ Apuntar» y tocar un punto para editarlo o quitarlo. En Año, barras por mes y sus dos frases.
- **Checklists**: todas las de `MAIN-checklists`; marcar lee-junta-guarda.
- **Ajustes**: su foto, Face ID, cambiar el PIN.

## Foto predeterminada de cada perfil (mismo día)
En la pantalla de perfiles, el lápiz de cada tarjeta deja subir una foto. En equipos admin, además de guardarse en el
equipo, se sube al servidor (`/api/acceso` acción `foto` → columna `perfiles.foto_propia`) y la ven todos los equipos.
«Usar la del canal de YouTube» la quita. La de «Manu» va a `MAIN-manufoto`.

## Pruebas
- `http://localhost:5198/?diseno=1&manu=1` con la nube falsa (`src/manu/nube_falsa.js`, solo en desarrollo): crea un PIN
  y mete un lote de prueba cifrado en el buzón. Probar a 393×852.

## Historial
- 4.90.0 (10-12-2026): nace el perfil Manu, la agenda con su historia y la foto predeterminada por perfil.
