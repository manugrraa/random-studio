/* RandomFit (2-12): el Perfil, a la derecha del todo en la barra de abajo (para todo el mundo). Él:
 * «en el perfil quiero que salga el perfil de cada uno con su estadística… el historial de entrenamiento… un botón que ponga
 * calendario… una opción de compartir para compartir el enlace… y un mini tutorial para enseñar cómo se puede poner en la
 * pantalla de inicio el RandomFit».
 *  - Cabecera: avatar, nombre (con el verificado), @usuario, Editar perfil y Compartir.
 *  - Cifras de siempre (entrenos, racha, tiempo y volumen) y botón Calendario (ventana con el mes y sus días entrenados).
 *  - El historial de entrenamiento (de 20 en 20; cada uno abre su detalle).
 *  - Compartir: el enlace de fit.html (compartir del móvil o copiar) y, desde ahí, el tutorial.
 *  - Tutorial «Ponla en tu pantalla de inicio»: iPhone (Safari) y Android (Chrome); en Android, si el navegador lo
 *    permite, el botón «Instalar ahora». No sale en la ventana del Studio ni si ya se abrió desde el icono. */
import React from "react";
import * as M from "./modelo";
import { Avatar, Nombre } from "./avatar";
import { Boton, Campo, Cifra, estiloInput, Ic, miles, NARANJA, Seg, Tarjeta, Ventana, tx } from "./ui";
import { api } from "./social";
import { ReportarProblema } from "../reportes_app";   // (1.3.0) contesta Maggi
import { Calendario, ListaEntrenos } from "./vistas";
const { useState, useEffect } = React;

export const ENLACE_FIT = "https://manugrraa.github.io/random-studio/fit.html";

// Android/Chrome avisa una sola vez, al cargar, de que se puede instalar: se guarda el aviso para el botón «Instalar ahora»
let avisoInstalar = null;
const oyentes = new Set();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); avisoInstalar = e; oyentes.forEach(f => f()); });
  window.addEventListener("appinstalled", () => { avisoInstalar = null; oyentes.forEach(f => f()); });
}
/** ¿Abierta como app (desde el icono) o dentro del Studio? Entonces el tutorial sobra. */
export function yaEsApp() {
  try { return !!window.studioFS || /Electron/i.test(navigator.userAgent) || window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; }
  catch (e) { return false; }
}

export function Perfil({ est, yo, admin, abrirEntreno, editar, ir, toast }) {
  const [cal, setCal] = useState(false), [comp, setComp] = useState(false), [tuto, setTuto] = useState(false);
  const hoy = M.hoyISO(), todo = M.resumen(est, "2000-01-01", hoy), ra = M.racha(est, hoy);
  const mes = M.resumen(est, hoy.slice(0, 7) + "-01", hoy);
  const horas = todo.min >= 60 ? Math.floor(todo.min / 60) + " h" : todo.min + " min";
  const conPerfil = yo && yo.usuario;
  return (
    <div className="rf-rejilla">
      <Tarjeta style={{ gridColumn: "1 / -1" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14, minWidth: 0 }}>
          <Avatar maniqui={yo && yo.maniqui} tam={76} />
          <div style={{ flex: 1, minWidth: 0 }}>
            {conPerfil ? <>
              <Nombre u={yo} estilo={{ fontWeight: 800, fontSize: 20 }} />
              <div style={{ fontSize: tx(13.5), color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{yo.usuario}</div>
            </> : <div style={{ fontSize: tx(14), color: "var(--text-2)", lineHeight: 1.45 }}>Crea tu perfil (usuario y avatar) para salir en la comunidad.</div>}
            <div style={{ fontSize: tx(13), color: "var(--text-2)", marginTop: 4 }}><b style={{ color: "var(--text)" }}>{todo.entrenos}</b> {todo.entrenos === 1 ? "entreno" : "entrenos"} · <b style={{ color: "var(--text)" }}>{mes.dias}</b> {mes.dias === 1 ? "día" : "días"} este mes</div>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8 }}>
          <Boton icono="lapiz" onClick={editar} tipo={conPerfil ? "normal" : "naranja"}>{conPerfil ? "Editar perfil" : "Crear mi perfil"}</Boton>
          <Boton icono="compartir" onClick={() => setComp(true)}>Compartir</Boton>
        </div>
      </Tarjeta>

      <Tarjeta titulo="Estadísticas" accion={<Boton peque icono="progreso" onClick={() => ir("progreso")}>Ver más</Boton>}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
          <Cifra etiqueta="Entrenos" valor={todo.entrenos} nota={todo.dias + (todo.dias === 1 ? " día" : " días")} />
          <Cifra etiqueta="Racha" valor={ra.semanas + (ra.semanas === 1 ? " semana" : " semanas")} nota={ra.estaSemana + " de " + ra.objetivo + " esta semana"} color={ra.semanas ? NARANJA : undefined} />
          <Cifra etiqueta="Tiempo" valor={horas} nota={mes.min >= 60 ? Math.round(mes.min / 60) + " h este mes" : mes.min + " min este mes"} />
          <Cifra etiqueta="Volumen" valor={miles(todo.vol) + " kg"} nota={miles(todo.series) + " series"} />
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Boton icono="historial" onClick={() => setCal(true)}>Calendario</Boton>
          {admin && <Boton icono="escudo" onClick={() => ir("admin")}>Panel de administrador</Boton>}
        </div>
      </Tarjeta>

      {!yaEsApp() && <Tarjeta titulo="RandomFit como una app">
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <span style={{ width: 42, height: 42, borderRadius: 11, background: "rgba(255,122,26,.13)", color: NARANJA, display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Ic n="movil" tam={22} /></span>
          <div style={{ flex: 1, minWidth: 0, fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.5 }}>Ponla en tu pantalla de inicio: se abre con su icono, a pantalla completa y sin la barra del navegador.</div>
        </div>
        <Boton tipo="naranja" onClick={() => setTuto(true)} style={{ alignSelf: "flex-start" }}>Cómo se hace</Boton>
      </Tarjeta>}

      <Tarjeta titulo="Reportar un problema">
        <ReportarProblema api={api} ui={{ Boton, Ventana, Campo, estiloInput }} principal="naranja" color={NARANJA} app="RandomFit" />
      </Tarjeta>

      <Tarjeta titulo="Historial de entrenamiento" style={{ gridColumn: "1 / -1" }}>
        <ListaEntrenos est={est} abrirEntreno={abrirEntreno} />
      </Tarjeta>

      {cal && <Ventana titulo="Calendario" onCerrar={() => setCal(false)} ancho={460}><Calendario est={est} abrirEntreno={abrirEntreno} sinTarjeta /></Ventana>}
      {comp && <Compartir onCerrar={() => setComp(false)} admin={admin} toast={toast} tutorial={() => { setComp(false); setTuto(true); }} />}
      {tuto && <PantallaInicio onCerrar={() => setTuto(false)} />}
    </div>);
}

/** Compartir el enlace: el menú de compartir del móvil si lo hay; si no, copiarlo. */
function Compartir({ onCerrar, admin, toast, tutorial }) {
  const puede = typeof navigator !== "undefined" && !!navigator.share;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(ENLACE_FIT); toast("Enlace copiado"); }
    catch (e) { const t = document.getElementById("rf-enlace"); if (t) { t.select(); document.execCommand("copy"); toast("Enlace copiado"); } }
  };
  const compartir = async () => {
    try { await navigator.share({ title: "RandomFit", text: "Entrena conmigo en RandomFit", url: ENLACE_FIT }); }
    catch (e) { if (e && e.name !== "AbortError") copiar(); }
  };
  return (
    <Ventana titulo="Compartir RandomFit" onCerrar={onCerrar} ancho={460} pie={<>
      {puede && <Boton tipo="naranja" icono="compartir" onClick={compartir} style={{ flex: 1 }}>Compartir</Boton>}
      <Boton tipo={puede ? "normal" : "naranja"} icono="copiar" onClick={copiar} style={{ flex: 1 }}>Copiar enlace</Boton></>}>
      <div style={{ fontSize: tx(14), color: "var(--text-2)", lineHeight: 1.5 }}>Es un enlace para abrir en el navegador del móvil (o del ordenador). Se entra con la cuenta de Google y {admin ? "tú apruebas a cada persona desde el panel de administrador." : "Manu aprueba a cada persona: RandomFit es privado."}</div>
      <input id="rf-enlace" readOnly value={ENLACE_FIT} onFocus={e => e.target.select()}
        style={{ width: "100%", background: "var(--card-2)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: tx(14), fontFamily: "inherit" }} />
      <button onClick={tutorial} style={{ display: "flex", alignItems: "center", gap: 10, textAlign: "left", padding: "10px 0", color: NARANJA, fontWeight: 700, fontSize: tx(14) }}>
        <Ic n="movil" tam={18} /><span style={{ flex: 1 }}>Cómo ponerla en la pantalla de inicio</span><Ic n="der" tam={16} /></button>
    </Ventana>);
}

const PASOS = {
  iphone: [
    ["Abre el enlace en Safari.", null],
    ["Toca el botón Compartir: el cuadrado con la flecha hacia arriba. En los iPhone más nuevos está dentro del botón de los tres puntos de abajo.", "compartir"],
    ["Baja un poco y toca «Añadir a pantalla de inicio».", "mas"],
    ["Toca «Añadir» arriba a la derecha.", "check"],
  ],
  android: [
    ["Abre el enlace en Chrome.", null],
    ["Toca el botón de los tres puntos, arriba a la derecha.", "puntos"],
    ["Toca «Añadir a pantalla de inicio» (en algunos móviles pone «Instalar aplicación»).", "mas"],
    ["Confirma con «Instalar» o «Añadir».", "check"],
  ],
};

/** El mini tutorial: los pasos para el móvil que tienes (se puede cambiar). */
export function PantallaInicio({ onCerrar }) {
  const [so, setSo] = useState(() => /android/i.test(navigator.userAgent) ? "android" : "iphone");
  const [, tic] = useState(0);
  useEffect(() => { const f = () => tic(n => n + 1); oyentes.add(f); return () => oyentes.delete(f); }, []);
  const instalar = async () => { const a = avisoInstalar; if (!a) return; a.prompt(); try { await a.userChoice; } catch (e) {} avisoInstalar = null; tic(n => n + 1); };
  return (
    <Ventana titulo="En tu pantalla de inicio" onCerrar={onCerrar} ancho={480} pie={<Boton onClick={onCerrar} style={{ flex: 1 }}>Entendido</Boton>}>
      <Seg valor={so} onCambio={setSo} opciones={[{ id: "iphone", nombre: "iPhone" }, { id: "android", nombre: "Android" }]} />
      {so === "android" && avisoInstalar && <Boton tipo="naranja" icono="movil" onClick={instalar}>Instalar ahora</Boton>}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {PASOS[so].map(([t, ic], i) => <div key={so + i} style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
          <span style={{ width: 28, height: 28, borderRadius: 99, background: NARANJA, color: "#1a0b00", fontWeight: 800, fontSize: tx(14), display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}>{i + 1}</span>
          <span style={{ flex: 1, minWidth: 0, fontSize: tx(14.5), lineHeight: 1.5, color: "var(--text)", paddingTop: 3 }}>{t}</span>
          {ic && <span style={{ width: 34, height: 34, borderRadius: 9, border: "1px solid var(--border)", background: "var(--card-2)", color: "var(--text-2)", display: "flex", alignItems: "center", justifyContent: "center", flex: "none" }}><Ic n={ic} tam={18} grueso={ic === "puntos" ? 3 : 2} /></span>}
        </div>)}
      </div>
      <div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.5, background: "rgba(255,122,26,.08)", border: "1px solid rgba(255,122,26,.25)", borderRadius: 12, padding: "10px 12px" }}>
        Te sale el icono naranja de RandomFit. Ábrela siempre desde ahí: va a pantalla completa, como una app.{so === "iphone" ? " La primera vez que la abras desde el icono, el iPhone te pedirá entrar otra vez con Google (guarda la sesión aparte de Safari)." : ""}</div>
    </Ventana>);
}
