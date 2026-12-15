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

## Pendiente
- Calendario: quitar «Redes» y poner «Programar» en cada vídeo con YouTube / Instagram / TikTok (las API de Instagram y
  TikTok las tiene que activar él).
- Rediseño del perfil al estilo nuevo (el de los negocios y MDM Studio) y limpieza de apartados.
