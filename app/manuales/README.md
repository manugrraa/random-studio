# Manuales de RandomStudio

Un manual por apartado, para que el clon sepa cómo funciona sin releer todo el código.
Regla (19/11): **antes de tocar un apartado, se lee su manual; al acabar, se actualiza**.
Si no tiene manual, se escribe al tocarlo por primera vez.

Cada manual: qué hace (en sus palabras), archivos y funciones clave, flujo de datos,
pruebas, trampas conocidas, historial corto de versiones.

| Apartado | Manual |
|---|---|
| Directos → clipear | [directos-clipear.md](directos-clipear.md) |
| RandomEditor → subtítulos | [randomeditor-subtitulos.md](randomeditor-subtitulos.md) |
| Cuentas de Claude (de cuál se gasta) | [claude-cuentas.md](claude-cuentas.md) |
| RandomEditor (motor, visor, línea de tiempo) | (pendiente: ver memoria randomeditor-motor-nuevo) |
| RandomChat y alertas | [randomchat-alertas.md](randomchat-alertas.md) |
| Brutos de un negocio (MDM): Drive, terminados, perfiles locales | [brutos-negocios.md](brutos-negocios.md) |
| Redes (Instagram, TikTok, YouTube) | (pendiente) |
| Nube (Supabase, backend Vercel) | (pendiente) |

## Sincronización con la nube (30-11, 4.18.1)
- `src/datos.jsx`: `cloudLoad/cloudFecha/cloudSave` se cortan a los 20-25 s (`conTope`); antes, con la base atascada, se colgaban y la app se quedaba en «Guardando…».
- `src/Principal.jsx`: el sondeo de cada 20 s quita SOLO el «Sin conexión» en cuanto la nube contesta (y sube lo pendiente); los fallos al subir dentro de la reconciliación ponen «Sin conexión» (antes se tragaban).
- Terminadas (`src/remoto.js` + `api/pedidos.js`): la miniatura de cada Short se sube a Drive UNA vez por versión (`_term.miniSubidas`), la lista de Drive solo se manda si es más nueva, y el servidor compara sin orden de claves y solo acepta una lista de Drive MÁS nueva. El 30-11 el portátil subió las mismas 6 miniaturas 1.600 veces y la base de datos (plan gratis) se cayó dos veces.
