/* (1-12, 4.31.0) RandomCash y RandomFit, APARTE del Studio. Él: «tenemos que separarlo de RandomStudio: que siga usando
 * enlaces de RandomStudio, pero que se pueda entrar sin tener que elegir el perfil… en ningún perfil tienen que salir los
 * apartados de RandomCash ni RandomFit… se accede con credenciales, con tu cuenta, y se guarda predeterminadamente».
 *
 * cash.html y fit.html (y sus iconos del iPhone) entran aquí, nunca en la pantalla de perfiles:
 *  - Con una cuenta del Studio ya iniciada en este dispositivo (la última que usó esta app, la del Studio o RDeRandom),
 *    se entra directo con ella y se recuerda («rs_app_cash» / «rs_app_fit»).
 *  - Si no hay ninguna: «Entrar con Google» (la misma cuenta y el mismo permiso de equipo que el Studio). Se recuerda.
 * Los datos siguen donde estaban (la nube del Studio, <MAIN>-cash y <MAIN>-fit): da igual con qué cuenta se entre. */
import React from "react";
import { googleElegirCuenta, ytCanjear, YT_BACKEND } from "./datos";
import { accesoApi } from "./seguridad";
import { PERFILES, PantallaBloqueo, almacenDe, comprobarAcceso, usarPerfilPuesto } from "./perfiles";

const APPS = {
  cash: { nombre: "Cash", color: "#22C55E", pagina: "cash.html", para: "tus cuentas" },
  fit: { nombre: "Fit", color: "#FF7A1A", pagina: "fit.html", para: "tu gimnasio" },
};
const leer = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };

/** La cuenta con la que entra esta app en este dispositivo (o null si no hay ninguna con sesión de Google aquí). */
function cuentaParaEntrar(app) {
  const validas = PERFILES.filter(p => p.activo && !p.local && p.tipo !== "negocio");
  const conSesion = (id) => { try { return !!almacenDe(id).get("rds_yt_tokens"); } catch (e) { return false; } };
  const orden = [leer("rs_app_" + app), leer("rs_perfil"), "rderandom", ...validas.filter(p => p.tipo !== "empresa").map(p => p.id), ...validas.map(p => p.id)];
  return orden.find(id => id && validas.some(p => p.id === id) && conSesion(id)) || null;
}

export function EntradaApp({ app, codigo, children }) {
  const a = APPS[app];
  const [fase, setFase] = React.useState("comprobando");   // comprobando | entrar | esperando | dentro | bloqueado
  const [error, setError] = React.useState("");
  const [ocupado, setOcupado] = React.useState(false);

  const mirar = async () => {
    const r = await comprobarAcceso();
    if (r.bloqueado) { setFase("bloqueado"); return; }
    const id = cuentaParaEntrar(app);
    if (id) { guardar("rs_app_" + app, id); usarPerfilPuesto(id); setFase("dentro"); return; }
    // con sesión pero sin permiso todavía en este dispositivo: lo da el portátil (como en el Studio)
    setFase(PERFILES.some(p => !p.activo && !p.local) ? "esperando" : "entrar");
    if (r.sinConexion) setError("Sin conexión con el servidor. Vuelve a intentarlo cuando tengas cobertura.");
  };

  const conCodigo = async (code) => {
    setOcupado(true); setError("");
    try {
      const t = await ytCanjear(code);
      if (t && t.baneado) { setFase("bloqueado"); return; }
      if (!t || !t.access_token) throw new Error("No se pudo completar el inicio de sesión con Google");
      const j = await accesoApi(YT_BACKEND, "solicitar", t.access_token, null);
      if (j.baneado) { setFase("bloqueado"); return; }
      almacenDe(j.perfil.id).set("rds_yt_tokens", JSON.stringify(t));   // la sesión se queda guardada en este dispositivo
      guardar("rs_app_" + app, j.perfil.id);
      await mirar();
    } catch (e) { setError(e.message || String(e)); setFase("entrar"); }
    setOcupado(false);
  };

  React.useEffect(() => {
    document.title = "Random" + a.nombre;   // (4.32.0) en el PC, la ventana y la barra de tareas dicen su nombre desde el principio
    // tras volver de Google, la dirección vuelve a ser la de esta app (para que al recargar no se abra el Studio)
    try { if (!new RegExp(a.pagina.replace(".", "\\.") + "$", "i").test(location.pathname) && !location.hash) history.replaceState(null, "", a.pagina); } catch (e) {}
    if (codigo) conCodigo(codigo); else mirar().catch(e => { setError(e.message || String(e)); setFase("entrar"); });
  }, []);
  // esperando permiso: se comprueba sola cada 4 s
  React.useEffect(() => { if (fase !== "esperando") return; const t = setInterval(() => mirar().catch(() => {}), 4000); return () => clearInterval(t); }, [fase]);

  const entrar = async () => {
    if (ocupado) return;
    setError("");
    try { const code = await googleElegirCuenta(); if (code) await conCodigo(code); }   // en la web se va a Google y vuelve
    catch (e) { setError(e.message || String(e)); }
  };

  if (fase === "dentro") return children;
  if (fase === "bloqueado") return <PantallaBloqueo ip="" />;
  if (fase === "comprobando") return null;
  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, padding: "calc(24px + env(safe-area-inset-top, 0px)) 24px 24px", background: "var(--bg, #09090B)", textAlign: "center" }}>
      <div style={{ fontFamily: "Sora, sans-serif", fontWeight: 800, fontSize: 34, letterSpacing: "-.03em" }}>
        <span style={{ color: "#fff" }}>Random</span><span style={{ color: a.color }}>{a.nombre}</span></div>
      {fase === "esperando"
        ? <div style={{ fontSize: 14, color: "var(--text-2, #A3A3A3)", maxWidth: 320, lineHeight: 1.55 }}>Este dispositivo está esperando el permiso del portátil. En cuanto lo des, se abre solo.</div>
        : <>
          <div style={{ fontSize: 14, color: "var(--text-2, #A3A3A3)", maxWidth: 320, lineHeight: 1.55 }}>Entra con tu cuenta de Google para abrir {a.para}. Solo hace falta una vez en este dispositivo.</div>
          <button onClick={entrar} disabled={ocupado} style={{ marginTop: 6, padding: "13px 22px", borderRadius: 12, fontWeight: 700, fontSize: 15, color: "#09090B", background: a.color, opacity: ocupado ? .6 : 1, minWidth: 220 }}>
            {ocupado ? "Comprobando tu cuenta…" : "Entrar con Google"}</button>
        </>}
      {error && <div style={{ fontSize: 13, color: "#F87171", maxWidth: 320, lineHeight: 1.5 }}>{error}</div>}
    </div>);
}
