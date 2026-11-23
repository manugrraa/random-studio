# RandomChat y alertas

**Qué hace:** lee el chat del directo (YouTube con youtubei.js, sin cuota), lo pinta en OBS (overlays) y en la ventana RandomChat de Studio, y lanza las alertas (suscriptores, miembros, regalos, donaciones).

## Dónde vive
- Servidor: `E:\A RdeRandom\RandomChat` (Node, puerto 7470, arranca con `node --watch`: **se reinicia solo al guardar un archivo de src/**). Registro en `logs/servidor.log` (el anterior, `servidor.anterior.log`).
- En el Ordenador viaja dentro de cada versión de Studio (`tools/chat.mjs` en el prebuild → `app/chat`) y corre en modo ESPEJO (lee, escribe y modera; sin alertas, sin bot, sin voz). **Un cambio en RandomChat solo llega al Ordenador con una versión nueva compilada con `npm run build && npm run dist`.**
- Ventana de Studio: `src/chatventana.jsx` (pestañas Chat en directo · 🎁 Regalos · Ajustes); ajustes en `src/randomchat.jsx`; IPC en `electron/main.cjs` («RANDOMCHAT DENTRO DE STUDIO»).

## Flujo de una alerta
`src/connectors/youtube.js` (handleItem: LiveChatMembershipItem → member/memberMilestone; GiftPurchaseAnnouncement → gift; **GiftRedemptionAnnouncement → member con `regalada` y `de`** (23/11); PaidMessage/Sticker; GiftMessageView → gems) → `server.js` handleChat (dedupe, `recordActivity`, `chooseSoundClient`, broadcast) → overlay `public/alerts.js` busca en la biblioteca (`config.json` → alerts.library) la alerta cuyo `triggers` incluye su kind.
- **Si ninguna alerta de la biblioteca tiene ese trigger, no sale nada en pantalla** (le pasó al gift: su biblioteca no tiene alerta de regalo; quien recibe la membresía sale con la de miembro, «tier-1»).
- Registro de actividad: `src/activity.js` → `logs/actividad.json` (campos: id, kind, at, user, amount, value, months, count, level, regalada, de, message). La pestaña 🎁 Regalos lo lee mandando `{cmd:"panelHello"}` por el WebSocket.
- Insignias: moderador = llave azul (`public/icons/moderator.svg`, 19/11).

## Pruebas
- WebSocket `ws://127.0.0.1:7470`: `{cmd:"manualAlert", kind, name, count}` lanza una alerta de verdad (va a OBS y al registro: **borrar después** las entradas de prueba de logs/actividad.json y alertas_recientes.json y tocar src/activity.js para recargar). `{cmd:"comandoTest", texto, mod:true}` = mensaje de un moderador de prueba.
- Ventana del chat en modo de pruebas: STUDIO_CAPTURA + STUDIO_CHAT=1 + STUDIO_SEP="¦" + STUDIO_PESTANAS="$<js>" (scratchpad prueba_regalos.js).

## Trampas
- El aviso «NO sonó: No se pudo cargar el archivo de sonido» salía al PARAR un sonido (`audio.src = ""` dispara error): arreglado el 23/11.
- La sesión de YouTube de Studio caduca (invalid_grant): sin ella no hay alertas de suscriptores ni moderación. Se vuelve a conectar YouTube en Studio con la cuenta del canal.
