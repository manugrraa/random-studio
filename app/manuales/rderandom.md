# RDeRandom (el canal) en RandomStudio

Manual del perfil RDeRandom. Lo de Brutos en detalle está en `brutos-negocios.md` › «Brutos de RDeRandom, en local».

## Dónde está cada cosa (15-12, 4.120.0)

- **Plan › Ideas** (`src/ideas_rdr.jsx`, solo en RDeRandom): sus ideas, las mismas que en MDM Studio (RDeRandom es un
  «negocio» más de MDM, `rderandom`, nicho `rivals`). Filtros: Por revisar (las 10 de Claude de cada lunes y jueves llegan
  como `propuesta`), Aceptadas, En el calendario y Descartadas. Botones: Aceptar, Editar, Descartar o Recuperar, Borrar,
  y **Al calendario**: elige el día, crea el vídeo en el calendario de este perfil (estado Idea, con el gancho y el guion
  en las notas) y apunta en la idea `studio_video` + `studio_fecha`.
  Por debajo: `N.leerIdeasMdm / guardarIdeaMdm / borrarIdeaMdm` (`src/manu/nube.js`) → `api/mdm.js` acciones `studio_ideas`,
  `studio_idea_guardar` y `studio_idea_borrar` (MDM 0.9), con la firma del equipo y la sesión de Google de MDM
  (`tokenDeEmpresa("reachit")`). Sin esa sesión en el equipo, sale un aviso: entrar una vez en MDM Studio desde él.
- **Plan › Tablero**: el kanban de siempre (en los demás perfiles sigue llamándose «Ideas y tablero»).
- **Producción › Brutos** (solo PC): sus grabaciones de `Vídeos RDR\Sin Editar`, montaje con su máscara de cámara.
- Sin horario fijo de subida.

## Programar (15-12, 4.121.0)
Él: «quitar el apartado de redes en el calendario… en la pestaña de cada vídeo, un botón de programar… YouTube, Instagram y
TikTok, que se puedan activar y desactivar». En todos los perfiles:
- Ya no hay vista «Redes» en el calendario (`planificacion.jsx`). La ficha de cada vídeo tiene **Programar** (antes «Subir a
  YouTube») y abre `YouTubeUploadModal` (`videos.jsx`) con tres interruptores: YouTube, Instagram y TikTok. Una red sin
  cuenta sale con «Conectar» (o «falta su API» si el servidor no tiene sus claves) y no se puede activar.
- YouTube: lo de siempre (`subirYouTube`). Instagram y TikTok: el vídeo del PC, título + descripción como texto y la hora
  de «Programar publicación» (sin hora, en 5 min); `redesPreparar` → `socialApi("subida")` → `redesSubir` →
  `socialApi("programar")` por red, como el antiguo «Redes». Queda en el vídeo `redes: { instagram: { hora, id } … }` y
  la ficha lo enseña. Si el vídeo ya está en YouTube, el botón pasa a «Programar en Instagram o TikTok».
- «Programar en redes» del RandomEditor (onIrAProgramar) abre el cuadro de `ProgramarShort` con ese vídeo.
- TikTok sigue sin claves (TIKTOK_CLIENT_KEY/SECRET) e Instagram depende de su token: eso lo activa él.

## Pendiente
- Rediseño del perfil al estilo nuevo (el de los negocios y MDM Studio) y limpieza de apartados.
