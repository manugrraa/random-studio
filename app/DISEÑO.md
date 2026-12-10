# Diseño de RandomStudio (desde la 3.43, 2-11-2026)

Objetivo: una interfaz limpia donde cada cosa está en un sitio por un motivo. Esto es la referencia: cualquier pantalla
nueva o retoque sigue estas reglas.

## Dónde va cada cosa

| Zona | Qué lleva | Por qué |
|---|---|---|
| **Barra lateral** | Arriba: la cuenta (foto + RandomStudio + perfil). En medio: los apartados por grupos. Abajo: Administración / Configuración / Papelera, y el **estado de este equipo** (nube, uso de Claude) y la versión, tema y plegar. | Es «dónde estás y cómo está este equipo». Nada de eso depende de la vista. |
| **Cabecera** | Icono + nombre del apartado + una línea de descripción (`desc` en la lista de pestañas de `Principal.jsx`). A la derecha: las **acciones de la vista** (portal `rs-acciones`), deshacer/rehacer/formatos solo en las vistas de vídeos, y el buscador. | Es «qué estás mirando y qué puedes hacer aquí». Una sola cabecera por vista: la vista NO repite su título. |
| **Contenido** | Lo que se trabaja. Empieza directamente (pestañas internas, cifras en una línea, listas). | Sin títulos repetidos, sin pies de página, sin texto de relleno. |
| **Configuración** | Todo lo que se ajusta una vez (tema, apartados, datos y copias, restablecer…). | Lo que no se usa a diario no ocupa sitio en las vistas. |

## Cómo se hace

- **Acciones de una vista**: `import { AccionesDeVista } from "./base"` y envolver los botones:
  `<AccionesDeVista><button className="rs-btn primary">…</button></AccionesDeVista>`. Salen en la cabecera.
- **Botones**: `rs-btn` (normal), `rs-btn primary` (la acción principal, dorado: UNA por sitio), `rs-btn ghost`, `rs-btn danger`,
  `rs-btn ok`, `rs-btn sm`. Icono solo: `rs-icon-btn`. Grupo pegado: `rs-grupo`.
- **Pestañas internas**: `<div className="rs-seg">` con `<button className={on ? "on" : ""}>{icono}{texto}</button>`.
- **Tarjetas**: `rs-card` (un nivel con borde). Dentro de una tarjeta, `rs-card flat` (sin borde, un tono más claro). Nunca
  tarjeta con borde dentro de tarjeta con borde.
- **Cifras**: `rs-kpis` con `<span className="kpi"><span className="punto"/><b>3</b>vídeos</span>` (una línea, no cajas).
- **Campos**: `rs-input`. Rótulos de sección: `rs-kicker`. Etiquetas con estado: `rs-chip`. Vacíos: `rs-vacio`.
- **Iconos**: siempre los de `Icons` (`base.jsx`), nunca emojis en la interfaz (los emojis quedan para textos de aviso).
- **Color**: negro + dorado. El dorado solo para lo principal (acción primaria, apartado activo, cifra clave). Lo demás,
  neutro: jerarquía por tamaño y contraste, no por bordes ni brillos.
- **Radios**: 6 (chips) · 10 (botones y campos) · 14 (tarjetas) · 18 (ventanas). **Espaciado** en múltiplos de 4.
- **Tipografía**: Sora para títulos, Inter para el resto. Texto base 13,5 px; secundario `--text-2`; terciario `--text-3`.
- Los tokens y las clases viven en `src/styles.css`. Los estilos en línea de las vistas antiguas se van pasando a estas clases
  cuando se toca cada vista; no hace falta reescribirlo todo de golpe.

## Para revisarlo sin cuenta

Con `npm run dev`, `http://localhost:5173/?diseno=1` abre la app sin cuenta (solo existe en desarrollo; no está en la versión publicada).

## Logos de las apps (10-12-2026, Studio 4.88.0)
Él: «mejorar todos los logotipos… y de MDM Studio vamos a crearle también un logo». Tras dos rondas eligió fondo de
color y **cada R hecha con objetos de su app**, como la de RandomFood (tenedor y cuchillo):
- **RandomStudio · S8**: la panza es una bobina de película y el palo, la tira que se desenrolla (dorado).
- **RandomCash · C7**: la panza es una tarjeta con su chip y su banda (verde).
- **RandomEditor · E1**: un corte en diagonal atraviesa la R (morado, color nuevo).
- **RandomFit · F2**: el palo es una mancuerna de pie (naranja).
- **MDM Studio · D1**: M ▶ M, la D es un botón de play, **en dorado** (él: «con el fondo amarillo/dorado»).
- RandomFood no se toca (`tools/marca_food.py`).

Dónde está cada cosa:
- Las propuestas y el dibujo de verdad están en `tools/marca_apps2.html`. La ronda 1 está en `marca_apps.html`, y hay capturas de las dos.
- `python tools/marca_exportar.py [app,app]` saca los iconos con Chrome sin ventana desde esa hoja (`?exportar=K`):
  - `<pref>-180/192/512.png` en la raíz de Pages. El de 180 es cuadrado porque el iPhone lo redondea, y el prefijo del Studio es `icono`.
  - `build/<app>.png/.ico`.
  - El favicon y el icono del iPhone van dentro de `app/index.html`.
  - `src/marca_apps.js` (`logoSvg(app, tam)`) es lo que usa la app. Por ahora lo usan la barra del menú y la pantalla de perfiles del Studio.
- Para cambiar un logo: se edita su opción en `marca_apps2.html`, se cambia la clave en `LOGOS` de `marca_exportar.py` y se vuelve a ejecutar.
