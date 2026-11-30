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
- Sube con el perfil del negocio puesto en la ventana principal.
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
- **Ya no espera a que no haya NINGUNA historia**: solo si una historia usa Roblox Studio (escena, animatic, render) o se está empaquetando (`studioOcupado()` en historias.cjs). Con el guion o las voces, monta a la vez.
- **Clips bajados de Drive**: tras un montaje bien hecho se BORRAN del PC los que bajó la cola (apuntados en `trabajo/brutos/bajados_cola.json`); nunca los que ya estaban en el PC; de Drive no se borra nada. Si falla, se quedan para reintentar sin volver a bajar. Ojo: para retocar ese montaje en el RandomEditor harían falta otra vez.
- Brutos muestra por defecto TODOS los clips en su grabación (con «▸ carpeta»): meterlos en una carpeta de montaje NO los mueve en Drive (antes el filtro «sin usar» los escondía y parecía que la grabación desaparecía).
- 4.19.0 dejó la app en negro al abrir una carpeta (`preparando` sin pasar a `DetalleCarpeta`): arreglado.
