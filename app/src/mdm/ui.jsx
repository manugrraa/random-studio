/* MDM Studio (10-12-2026): piezas comunes de la interfaz. Color: AMARILLO (él, 10-12: «amarillo por ahora»; falta el
 * color de la marca MDM). Sin emojis (DISEÑO.md): iconos en SVG. Ventana, Campo, Entrada y Selector se toman de RandomFit. */
import React from "react";
import { logoSvg } from "../marca_apps";
import { Ventana as VentanaFit } from "../fit/ui";
export { Campo, Entrada, estiloInput, Selector } from "../fit/ui";
/** (0.8.9) Él: «si clico fuera sin querer, que no se pierda». En MDM las ventanas solo se cierran con la X (o Escape). */
export function Ventana(props) { return <VentanaFit cierraFuera={false} {...props} />; }
/** (0.8.9) Borrador en este dispositivo: lo que se escribe se guarda al momento y, si la ventana se cierra sin guardar,
 *  al volver a abrirla se recupera. `vacio(estado)` dice si no hay nada que guardar. limpiar() al guardar de verdad. */
export function useBorrador(clave, estado, setEstado, vacio) {
  const [recuperado, setRecuperado] = React.useState(false), listo = React.useRef(false);
  React.useEffect(() => {
    try { const b = JSON.parse(localStorage.getItem(clave) || "null"); if (b && b.datos && !vacio(b.datos)) { setEstado(x => ({ ...x, ...b.datos })); setRecuperado(true); } } catch (e) {}
    listo.current = true;
  }, [clave]);
  const txt = JSON.stringify(estado);
  React.useEffect(() => {
    if (!listo.current) return;
    try { if (vacio(estado)) localStorage.removeItem(clave); else localStorage.setItem(clave, JSON.stringify({ fecha: Date.now(), datos: estado })); } catch (e) {}
  }, [clave, txt]);
  const limpiar = React.useCallback(() => { try { localStorage.removeItem(clave); } catch (e) {} setRecuperado(false); }, [clave]);
  return { recuperado, limpiar, ocultar: () => setRecuperado(false) };
}
/** (0.8.10) Borrador de una ventana con su estado `f`: guarda solo lo que cambia respecto a como se abrió (lo que la
 *  propia ventana ajusta sola al abrirse, en el primer medio segundo, cuenta como «como se abrió»). `excluir`: lo que
 *  nunca se guarda (contraseñas). Al recuperar llama a alRecuperar(cambios) si se pasa (p. ej. para abrir el modo editar). */
export function useBorradorDe(clave, f, setF, { excluir = [], alRecuperar } = {}) {
  const base = React.useRef(f), t0 = React.useRef(Date.now()), congelado = React.useRef(false);
  if (!congelado.current && Date.now() - t0.current < 500) base.current = f;
  const cambios = {};
  for (const k of Object.keys(f)) if (!excluir.includes(k) && JSON.stringify(f[k] == null ? "" : f[k]) !== JSON.stringify(base.current[k] == null ? "" : base.current[k])) cambios[k] = f[k];
  const b = useBorrador(clave, cambios, (fn) => { congelado.current = true; const d = fn({}); setF(x => ({ ...x, ...d })); if (alRecuperar) alRecuperar(d); }, (x) => !Object.keys(x).length);
  return { ...b, descartar: () => { b.limpiar(); setF(base.current); } };
}
/* (0.26.0, 22-12) LA FICHA DE ALGO QUE YA EXISTE (una idea, un vídeo, una tarea…), para que dos personas la tengan abierta a la
 * vez sin pisarse. Antes cada ficha guardaba TODOS sus campos tal como estaban al abrirla: si Manu aprobaba una idea mientras
 * Dani le cambiaba las notas, al guardar Dani la idea volvía a «Por revisar». Ahora:
 *  - se manda solo lo que se ha tocado (paraGuardar), con lo que había al abrirla en `antes`;
 *  - lo que cambie otro en los campos sin tocar se ve al momento en la ficha abierta;
 *  - si los dos han cambiado el mismo campo, el servidor no guarda y se pregunta (AvisoChoque).
 * `aForm(fila)` = la ficha a partir de lo guardado; `aServidor(cambios, f)` = esos cambios como los quiere el servidor. Lleva
 * también el borrador de siempre (la misma clave), que recuerda lo que había cuando se escribió. */
/** Que se vea: en una ficha larga, un aviso que sale abajo del todo no lo ve nadie desde arriba (0.26.0). */
function useAsomar(si) {
  const ref = React.useRef(null);
  React.useEffect(() => { if (si && ref.current && ref.current.scrollIntoView) ref.current.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [si]);
  return ref;
}
const nada = (v) => v == null || v === "" ? "" : v;
const iguales = (a, b) => JSON.stringify(nada(a)) === JSON.stringify(nada(b));
export function useFicha(clave, fila, aForm, { aServidor = (c) => c, alRecuperar } = {}) {
  const [f, setF] = React.useState(() => aForm(fila));
  const base = React.useRef(f), orig = React.useRef(fila), vista = React.useRef(fila), t0 = React.useRef(Date.now()), quieta = React.useRef(false), listo = React.useRef(false);
  const [recuperado, setRecuperado] = React.useState(false), [choque, setChoque] = React.useState(null);
  if (!quieta.current && Date.now() - t0.current < 500) base.current = f;   // lo que la propia ventana ajusta al abrirse
  const cambiosDe = (x) => { const c = {}; for (const k of Object.keys(x)) if (!iguales(x[k], base.current[k])) c[k] = x[k]; return c; };
  const cambios = cambiosDe(f), hay = Object.keys(cambios).length > 0;
  const deServidor = (c, x) => aServidor(c, x) || {};
  // otro la ha cambiado: lo que no se ha tocado aquí se pone al día; lo tocado se queda (y si choca, lo dirá el servidor)
  React.useEffect(() => {
    if (vista.current === fila) return;
    const igual = JSON.stringify(vista.current) === JSON.stringify(fila); vista.current = fila; if (igual) return;
    const c = cambiosDe(f), claves = Object.keys(deServidor(c, f)), nueva = aForm(fila), o = { ...fila }, b = { ...nueva };
    for (const k of claves) if (k in orig.current) o[k] = orig.current[k];
    for (const k of Object.keys(c)) b[k] = base.current[k];
    quieta.current = true; orig.current = o; base.current = b; setF({ ...nueva, ...c });
  }, [fila]);   // eslint-disable-line
  // el borrador de este dispositivo
  React.useEffect(() => {
    try { const g = JSON.parse(localStorage.getItem(clave) || "null");
      if (g && g.datos && Object.keys(g.datos).length) { quieta.current = true; if (g.antes) orig.current = { ...orig.current, ...g.antes }; setF(x => ({ ...x, ...g.datos })); setRecuperado(true); if (alRecuperar) alRecuperar(g.datos); } } catch (e) {}
    listo.current = true;
  }, [clave]);   // eslint-disable-line
  const antesDe = (d) => { const a = {}; for (const k of Object.keys(d)) a[k] = orig.current[k] === undefined ? null : orig.current[k]; return a; };
  const txt = JSON.stringify(cambios);
  React.useEffect(() => {
    if (!listo.current) return;
    try { if (!hay) localStorage.removeItem(clave); else localStorage.setItem(clave, JSON.stringify({ fecha: Date.now(), datos: cambios, antes: antesDe(deServidor(cambios, f)) })); } catch (e) {}
  }, [clave, txt]);   // eslint-disable-line
  const limpiar = () => { try { localStorage.removeItem(clave); } catch (e) {} setRecuperado(false); };
  return { f, setF, hay, cambios, choque,
    borr: { recuperado, limpiar, ocultar: () => setRecuperado(false), descartar: () => { limpiar(); setChoque(null); orig.current = fila; base.current = aForm(fila); setF(base.current); } },
    /** Lo que se manda: solo lo tocado y lo que había. forzar = «Guardar lo mío» tras un choque. */
    paraGuardar: (forzar) => { const d = deServidor(cambios, f); return { ...d, antes: antesDe(d), ...(forzar ? { forzar: true } : {}) }; },
    /** En el catch de guardar: si es un choque lo enseña y devuelve true. */
    esChoque: (e) => { if (!e.choque) return false; setChoque({ campos: Object.keys(e.choque), ahora: e.choque, actual: e.actual }); return true; },
    sinChoque: () => setChoque(null),
    /** «Quedarme con lo suyo»: solo en lo que choca; lo demás que se haya escrito sigue ahí. */
    lodelOtro: () => {
      const suya = aForm({ ...vista.current, ...choque.ahora }), n = { ...f };
      for (const k of Object.keys(cambios)) if (Object.keys(deServidor({ [k]: f[k] }, f)).some(s => choque.campos.includes(s))) { n[k] = suya[k]; base.current = { ...base.current, [k]: suya[k] }; }
      for (const s of choque.campos) orig.current = { ...orig.current, [s]: choque.ahora[s] };
      setF(n); setChoque(null);
    } };
}
const CAMPO_TXT = { titulo: "el título", texto: "el texto", gancho: "el gancho", guion: "el guion en texto", libreto: "el guion por personajes", formato: "el formato", notas: "las notas", etiquetas: "las etiquetas", estado: "el estado",
  pulida: "si está pulida", tipo: "el tipo", lista: "la lista", reutilizable: "la reutilización", categoria: "la categoría", nicho: "el nicho", referencia: "el enlace", a_camara: "si va a cámara", fecha_subida: "el día de subida", hora: "la hora", descripcion: "la descripción", enlace: "el enlace",
  fase: "la fase", para: "para quién es", negocio: "el negocio", fecha: "la fecha", inicio: "el día o la hora", fin: "la hora de fin", quien: "quién va", lugar: "el sitio", videos: "los vídeos", material: "el material", nombre: "el nombre",
  contacto: "la persona de contacto", telefono: "el teléfono", direccion: "la dirección", direcciones: "las direcciones", ciudad: "la ciudad", cp: "el código postal", web: "la web", redes: "las redes", tarifa: "la tarifa", que_investigar: "qué investigar", principal: "la idea principal", caracteristicas: "las características", color: "el color",
  dias_subida: "los días de subida", temas: "los temas", hora_publicar: "la hora de publicar", plan_modo: "cómo se llena el plan", ven: "quién lo ve", lleva: "quién lo lleva", proximo_paso: "el próximo paso", proximo_fecha: "el día del próximo paso" };
/** Lo mismo cambiado por dos: se enseña lo que ha puesto el otro y se elige. */
export function AvisoChoque({ ficha, onMio, ocupado }) {
  const c = ficha.choque, ref = useAsomar(!!c); if (!c) return null;
  const nombres = [...new Set(c.campos.filter(k => k in CAMPO_TXT).map(k => CAMPO_TXT[k]))];
  const textos = c.campos.filter(k => typeof c.ahora[k] === "string" && c.ahora[k].trim() && !/^\d{4}-\d\d-\d\dT/.test(c.ahora[k])).slice(0, 3);
  return <div role="alert" ref={ref} style={{ display: "flex", flexDirection: "column", gap: 10, padding: 13, borderRadius: 12, border: "1px solid rgba(251,146,60,.5)", background: "rgba(251,146,60,.08)" }}>
    <div style={{ fontSize: 14, lineHeight: 1.5 }}><b>Mientras lo editabas, otra persona ha cambiado {nombres.length ? nombres.join(", ") : "lo mismo que tú"}.</b> No se ha guardado nada todavía: elige con cuál te quedas.</div>
    {textos.map(k => <div key={k} style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.45, whiteSpace: "pre-wrap", maxHeight: 130, overflowY: "auto" }}><b>Lo suyo{c.campos.length > 1 && CAMPO_TXT[k] ? " (" + CAMPO_TXT[k] + ")" : ""}:</b> {c.ahora[k]}</div>)}
    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><Boton peque tipo="amarillo" disabled={ocupado} onClick={onMio}>Guardar lo mío</Boton><Boton peque disabled={ocupado} onClick={ficha.lodelOtro}>Quedarme con lo suyo</Boton></div></div>;
}

/** (0.8.11) Las direcciones de un negocio (varios locales: Telepizza Jaén lleva dos). */
export const direccionesNeg = (n) => !n ? [] : (n.direcciones && n.direcciones.length ? n.direcciones : (n.direccion || n.ciudad ? [{ nombre: "", direccion: n.direccion || "", ciudad: n.ciudad || "" }] : []));
export const textoDir = (d) => [d.direccion, d.ciudad].filter(Boolean).join(", ");
/** Aviso de «recuperado» con «Descartar» (vuelve a como estaba) y «Vale». */
export function Recuperado({ borr }) {
  if (!borr.recuperado) return null;
  return <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "10px 12px", borderRadius: 12, border: "1px solid rgba(250,204,21,.35)", background: "rgba(250,204,21,.07)" }}>
    <span style={{ flex: "1 1 200px", fontSize: 13, lineHeight: 1.4 }}>Recuperado lo que habías escrito y no se llegó a guardar.</span>
    <Boton peque onClick={borr.descartar || borr.limpiar}>Descartar</Boton><Boton peque onClick={borr.ocultar}>Vale</Boton></div>;
}

/* (0.27.0, 22-12) MÓVIL: Manu: «que diseñes también todo para móvil, para que sea mucho más fácil de usar». Lo que en el PC se
 * apunta con el ratón, aquí se toca con el pulgar: los botones, chips y pestañas miden 44 px. useMovil() para dibujar otra cosa. */
const MQ_MOVIL = "(max-width: 899px)";
export const esMovil = () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(MQ_MOVIL).matches;
export function useMovil() {
  const [m, setM] = React.useState(esMovil);
  React.useEffect(() => { const q = window.matchMedia(MQ_MOVIL), f = () => setM(q.matches); q.addEventListener("change", f); return () => q.removeEventListener("change", f); }, []);
  return m;
}
/** Teléfono → { tel, wa } para llamar y para WhatsApp (sin prefijo, España). */
export function contactoDe(t) { const tel = String(t || "").replace(/[^\d+]/g, ""); return tel ? { tel, wa: tel.startsWith("+") ? tel.slice(1) : tel.length === 9 ? "34" + tel : tel } : {}; }
export const mapaDe = (lugar) => "https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=" + encodeURIComponent(lugar);
/** Botones grandes en fila, con el icono encima: ir, llamar, escribir… ops: [{ ic, n, href | onClick, c?, on? }]. */
export function Acciones({ ops }) {
  const xs = ops.filter(Boolean); if (!xs.length) return null;
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(" + Math.min(4, xs.length) + ", minmax(0,1fr))", gap: 8 }}>
    {xs.map(o => { const st = { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 64, padding: "8px 4px", boxSizing: "border-box", borderRadius: 14, border: "1px solid " + (o.on ? (o.c || AMARILLO) : "rgba(255,255,255,.1)"),
        background: o.on ? (o.c || AMARILLO) + "22" : "rgba(255,255,255,.06)", color: o.on ? (o.c || AMARILLO) : "var(--text)", fontSize: 13.5, fontWeight: 700, fontFamily: "inherit", textDecoration: "none", textAlign: "center", lineHeight: 1.15, cursor: "pointer", opacity: o.no ? .45 : 1 };
      const d = <><span style={{ color: o.c || AMARILLO }}><Ic n={o.ic} tam={21} /></span>{o.n}</>;
      return o.href ? <a key={o.n} href={o.href} target={/^https?:/.test(o.href) ? "_blank" : undefined} rel="noreferrer" style={st}>{d}</a> : <button key={o.n} type="button" disabled={o.no} onClick={o.onClick} style={st}>{d}</button>; })}</div>;
}
/** Un apartado que se abre y se cierra (para que lo principal quepa arriba). */
export function Plegable({ titulo, nota, abierto = false, children }) {
  const [ab, setAb] = React.useState(abierto);
  return <div style={{ borderRadius: 14, border: "1px solid var(--border)", background: "rgba(255,255,255,.02)" }}>
    <button type="button" aria-expanded={ab} onClick={() => setAb(!ab)} style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", minHeight: 50, padding: "10px 14px", border: "none", background: "none", color: "var(--text)", fontFamily: "inherit", textAlign: "left", cursor: "pointer" }}>
      <b style={{ flex: "1 0 auto", fontSize: 15 }}>{titulo}</b>{nota && <span style={{ minWidth: 0, fontSize: 13, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nota}</span>}<Ic n={ab ? "abajo" : "der"} tam={16} color="var(--text-3)" /></button>
    {ab && <div style={{ padding: "0 14px 14px", display: "flex", flexDirection: "column", gap: 12 }}>{children}</div>}</div>;
}

/** (0.8.3) Enlace de texto («Ver todo», «Apuntar una»…): se ve igual, pero se toca en 36 px de alto. */
export const ENLACE_TXT = { background: "none", border: "none", color: "#FACC15", fontWeight: 700, fontSize: 13.5, cursor: "pointer", fontFamily: "inherit", padding: "13px 8px", margin: "-13px -8px", minHeight: 44 };
/** (0.8.3) Volver a cargar al volver a la app (en el iPhone, desde la pantalla de inicio no hay botón de recargar):
 * si ha estado escondida más de 30 s, o cuando alguien lanza «mdm-recargar». Así lo que apunta Dani le sale a Manu. */
export function useAlVolver(cargar) {
  React.useEffect(() => {
    let oculta = 0;
    const vis = () => { if (document.hidden) oculta = Date.now(); else if (oculta && Date.now() - oculta > 30000) { oculta = 0; cargar(); } };
    const ya = () => cargar();
    document.addEventListener("visibilitychange", vis); window.addEventListener("mdm-recargar", ya);
    return () => { document.removeEventListener("visibilitychange", vis); window.removeEventListener("mdm-recargar", ya); };
  }, [cargar]);
}
/** Lo que sale mientras carga un apartado; si falla, el error con «Reintentar». */
export function ErrorCarga({ error, onReintentar }) {
  if (!error) return <div style={{ color: "var(--text-3)", fontSize: 14 }}>Cargando…</div>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "flex-start", padding: 14, borderRadius: 14, border: "1px solid rgba(248,113,113,.35)", background: "rgba(248,113,113,.07)" }}>
    <div style={{ fontSize: 14, lineHeight: 1.45 }}>No se ha podido cargar: {error}</div>
    {onReintentar && <Boton peque onClick={onReintentar}>Reintentar</Boton>}</div>;
}
/** (0.8.3) Si alguien del equipo ve ese negocio: Manu y los admins siempre; el resto, si está en su «ven». (Quien no es admin
 * no recibe los «ven»: entonces no se filtra y el servidor decide.) Sin negocio, todos. */
export const veNegocio = (u, neg) => !neg || u.rol === "admin" || u.id === "dueno" || !Array.isArray(neg.ven) || neg.ven.includes(u.id);
export const AMARILLO = "#FACC15", AMARILLO_SUAVE = "rgba(250,204,21,0.13)", VERDE = "#22C55E", ROJO = "#F87171", AZUL = "#60A5FA";
/** Días de la semana: 0 = domingo (como Date.getDay), pero se enseñan empezando en lunes. */
export const DIAS = [{ d: 1, c: "L", n: "Lunes" }, { d: 2, c: "M", n: "Martes" }, { d: 3, c: "X", n: "Miércoles" }, { d: 4, c: "J", n: "Jueves" },
  { d: 5, c: "V", n: "Viernes" }, { d: 6, c: "S", n: "Sábado" }, { d: 0, c: "D", n: "Domingo" }];
export const COLORES = ["#FACC15", "#60A5FA", "#22C55E", "#F87171", "#A78BFA", "#F472B6", "#FB923C", "#2DD4BF", "#94A3B8"];

const P = {
  // (0.7.4) para lo público de Captación
  globo: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z",
  instagram: "M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17.3 6.7h.01",
  facebook: "M15 3h-2.5A3.5 3.5 0 0 0 9 6.5V10H6.5v3.5H9V21h3.5v-7.5H15l.5-3.5h-3V7a1 1 0 0 1 1-1H15z",
  tiktok: "M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.4 2.6 2.2 4.4 5 4.6",
  youtube: "M3.5 7.6c.2-1.6 1.4-2.8 3-2.9 1.8-.2 3.6-.2 5.5-.2s3.7 0 5.5.2c1.6.1 2.8 1.3 3 2.9.2 1.5.2 2.9.2 4.4s0 2.9-.2 4.4c-.2 1.6-1.4 2.8-3 2.9-1.8.2-3.6.2-5.5.2s-3.7 0-5.5-.2c-1.6-.1-2.8-1.3-3-2.9-.2-1.5-.2-2.9-.2-4.4s0-2.9.2-4.4zM10 9v6l5-3z",
  linkedin: "M4 4h16v16H4zM8 10.5V16M8 7.5h.01M12 16v-5.5M12 13a2.5 2.5 0 0 1 5 0v3",
  correo: "M3 6h18v12H3zM3 7l9 6 9-6",
  inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  negocio: "M3 21h18M5 21V8l7-5 7 5v13M9 21v-6h6v6M9 11h.01M15 11h.01",
  equipo: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 13.6a6.5 6.5 0 0 1 3.5 6.4",
  ajustes: "M4 7h10M18 7h2M4 17h4M12 17h8M14 4v6M8 14v6",
  mas: "M12 5v14M5 12h14", x: "M6 6l12 12M18 6 6 18", check: "M5 12.5 10 17l9-10",
  lapiz: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4", basura: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  candado: "M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11", ojo: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  ojo_no: "M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.7 0 3.2-.5 4.5-1.2M9.9 9.9a3 3 0 0 0 4.2 4.2",
  telefono: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2",
  whatsapp: "M4 20l1.3-4A8 8 0 1 1 8 18.7zM9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-2-2l.8-1-1-2z",
  pin: "M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  salir: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10", der: "M9 6l6 6-6 6", abajo: "M6 9l6 6 6-6",
  google: "M21 12.2c0-.7-.1-1.3-.2-1.9H12v3.6h5a4.3 4.3 0 0 1-1.9 2.8v2.3h3A9 9 0 0 0 21 12.2zM12 21a8.8 8.8 0 0 0 6.1-2.2l-3-2.3a5.5 5.5 0 0 1-8.2-2.9H3.8v2.4A9 9 0 0 0 12 21zM6.9 13.6a5.4 5.4 0 0 1 0-3.4V7.8H3.8a9 9 0 0 0 0 8.2zM12 6.4c1.3 0 2.5.5 3.5 1.4l2.6-2.6A9 9 0 0 0 3.8 7.8l3.1 2.4A5.4 5.4 0 0 1 12 6.4z",
  aviso: "M12 3 2 20h20zM12 10v4M12 17h.01", reloj: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
  etiqueta: "M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9zM7.5 7.5h.01", calendario: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  idea: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z",
  mapa: "M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14", video: "M3 6h12v12H3zM15 10l6-3v10l-6-3",
  menu: "M4 6h16M4 12h16M4 18h16", izq: "M15 6l-6 6 6 6", rayo: "M13 3 4 14h7l-1 7 9-11h-7z", saltar: "M5 5l7 7-7 7M13 5l7 7-7 7",
  enlace: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  buscar: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5", camara: "M4 8h3l2-3h6l2 3h3v11H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  archivo: "M4 5h16v4H4zM5 9v10h14V9M10 13h4", lista: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
  micro: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3", parar: "M7 7h10v10H7z",
  play: "M8 5v14l11-7z", onda: "M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2", nota: "M5 4h14v16H5zM8 8h8M8 12h8M8 16h5",
};
export function Ic({ n, tam = 18, color = "currentColor", grueso = 2 }) {
  return <svg width={tam} height={tam} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={grueso} strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none", display: "block" }}><path d={P[n] || ""} /></svg>;
}
export function LogoMarca({ tam = 40 }) {
  return <span style={{ width: tam, height: tam, display: "block", flex: "none" }} aria-label="MDM Studio" dangerouslySetInnerHTML={{ __html: logoSvg("mdm", tam) }} />;
}
export function Logo({ tam = 20 }) {
  return <span style={{ fontFamily: "Sora, Inter, sans-serif", fontWeight: 800, fontSize: tam, letterSpacing: -0.4, whiteSpace: "nowrap" }}>
    <span style={{ color: "#fff" }}>MDM</span> <span style={{ color: AMARILLO }}>Studio</span></span>;
}
export function Boton({ children, onClick, tipo = "normal", disabled, style, title, peque, icono, type = "button", ...resto }) {
  const mv = esMovil();
  const t = { amarillo: { background: "linear-gradient(180deg,#FDE047,#EAB308)", color: "#111", border: "1px solid transparent", boxShadow: "inset 0 1px 0 rgba(255,255,255,.35), 0 4px 12px rgba(0,0,0,.3)" },
    peligro: { background: "rgba(248,113,113,.12)", color: ROJO, border: "1px solid rgba(248,113,113,.35)" },
    normal: { background: "rgba(255,255,255,.07)", color: "var(--text)", border: "1px solid rgba(255,255,255,.1)" },
    nada: { background: "transparent", color: "var(--text-2)", border: "1px solid transparent" } }[tipo];
  return <button type={type} onClick={onClick} disabled={disabled} title={title} {...resto}
    style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 999, padding: peque ? (mv ? "9px 15px" : "7px 13px") : "11px 18px", fontSize: peque ? (mv ? 14 : 13) : mv ? 15.5 : 14.5, minHeight: peque ? (mv ? 44 : 36) : mv ? 50 : 44, boxSizing: "border-box",
      fontWeight: 700, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.5 : 1, whiteSpace: "nowrap", fontFamily: "inherit", ...t, ...style }}>
    {icono && <Ic n={icono} tam={peque ? 15 : 17} />}{children}</button>;
}
/** Como Campo, pero con un <div>: para grupos de botones (dentro de un <label>, tocar el texto pulsaría el primero). */
export function Grupo({ etiqueta, children, ayuda }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 12.5, fontWeight: 600, color: "var(--text-2)", minWidth: 0 }}>{etiqueta}{children}
    {ayuda && <span style={{ fontWeight: 400, color: "var(--text-3)", fontSize: 12 }}>{ayuda}</span>}</div>;
}
export function Tarjeta({ children, onClick, style, pad = 14 }) {
  return <div onClick={onClick} style={{ background: "var(--bg-2, #111113)", border: "1px solid var(--border)", borderRadius: 16, padding: pad, cursor: onClick ? "pointer" : "default", minWidth: 0, ...style }}>{children}</div>;
}
export function Titulo({ children, accion }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 10, justifyContent: "space-between", margin: "4px 2px 10px" }}>
    <h2 style={{ margin: 0, fontFamily: "Sora, Inter, sans-serif", fontSize: 19, fontWeight: 800, letterSpacing: -0.3 }}>{children}</h2>{accion}</div>;
}
export function Inicial({ nombre, color, tam = 30 }) {
  const c = color || "#71717A";
  return <span title={nombre} style={{ width: tam, height: tam, borderRadius: "50%", flex: "none", display: "inline-flex", alignItems: "center", justifyContent: "center",
    background: c + "26", color: c, border: "1px solid " + c + "66", fontWeight: 800, fontSize: tam * 0.42 }}>{String(nombre || "?").trim().charAt(0).toUpperCase()}</span>;
}
export function Dias({ dias = [], onCambio, tam = 26 }) {
  return <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
    {DIAS.map(x => { const on = dias.includes(x.d);
      const st = { width: tam, height: tam, borderRadius: 8, fontSize: tam * 0.46, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center",
        background: on ? AMARILLO_SUAVE : "transparent", color: on ? AMARILLO : "var(--text-3)", border: "1px solid " + (on ? "rgba(250,204,21,.45)" : "var(--border)") };
      return onCambio ? <button key={x.d} type="button" title={x.n} onClick={() => onCambio(on ? dias.filter(d => d !== x.d) : [...dias, x.d])} style={{ ...st, cursor: "pointer", padding: 0, fontFamily: "inherit" }}>{x.c}</button>
        : <span key={x.d} title={x.n} style={st}>{x.c}</span>; })}
  </div>;
}
export function Aviso({ children, tipo = "aviso" }) {
  const c = tipo === "error" ? ROJO : tipo === "ok" ? VERDE : AMARILLO, ref = useAsomar(tipo === "error");
  return <div ref={ref} role={tipo === "error" ? "alert" : undefined} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "10px 12px", borderRadius: 12, background: c + "17", border: "1px solid " + c + "4D", color: "var(--text)", fontSize: 13.5, lineHeight: 1.45 }}>
    <span style={{ color: c, marginTop: 1 }}><Ic n={tipo === "ok" ? "check" : "aviso"} tam={16} /></span><div style={{ minWidth: 0 }}>{children}</div></div>;
}
export function Interruptor({ si, onCambio, disabled }) {
  return <button type="button" role="switch" aria-checked={!!si} disabled={disabled} onClick={() => onCambio(!si)}
    style={{ width: 50, height: 40, margin: "-7px -3px", padding: "7px 3px", border: "none", background: "none", cursor: disabled ? "default" : "pointer", flex: "none", opacity: disabled ? .5 : 1 }}>
    <span style={{ display: "block", width: 44, height: 26, boxSizing: "border-box", borderRadius: 999, padding: 3, background: si ? AMARILLO : "rgba(255,255,255,.14)" }}>
    <span style={{ display: "block", width: 20, height: 20, borderRadius: "50%", background: si ? "#111" : "#fff", transform: si ? "translateX(18px)" : "none", transition: "transform .15s" }} /></span></button>;
}
/** Fecha corta y relativa («hace 3 h», «ayer», «8 dic»). */
export function hace(iso) {
  if (!iso) return "nunca";
  const t = new Date(iso).getTime(), s = (Date.now() - t) / 1000;
  if (s < 90) return "ahora";
  if (s < 3600) return "hace " + Math.round(s / 60) + " min";
  if (s < 86400) return "hace " + Math.round(s / 3600) + " h";
  if (s < 172800) return "ayer";
  return new Date(t).toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}
/** Aviso de contraseña floja (él quiere 4 cifras para Dani: se deja, pero se explica). */
export function avisoClave(c) {
  const s = String(c || "");
  if (!s) return null;
  if (s.length < 4) return { tipo: "error", txt: "Tiene que tener al menos 4 caracteres." };
  if (s.length < 8 || /^\d+$/.test(s)) return { tipo: "aviso", txt: (/^\d+$/.test(s) && s.length <= 6 ? "Con " + s.length + " cifras hay solo " + Math.pow(10, s.length).toLocaleString("es-ES") + " combinaciones. " : "Es corta. ")
    + "MDM Studio bloquea el usuario 15 min tras 5 fallos (y cada bloqueo seguido dobla el tiempo), pero una de 8 o más caracteres con letras es mucho más segura." };
  return { tipo: "ok", txt: "Buena contraseña." };
}
