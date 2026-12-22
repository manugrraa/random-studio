/* MDM Studio (10-12-2026): la puerta de mdm.html.
 *  - Usuario y contraseña (Dani y los que dé de alta Manu en Equipo) o «Entrar con Google» (Manu, el administrador).
 *  - Google vuelve a la raíz con el código: main.jsx lo trae aquí gracias a sessionStorage «rmdm_app». */
import React from "react";
import { api, cacheGuardar, cacheLeer, canjear, cuenta, entrarConClave, entrarGoogle, salir } from "./api";
import { Aviso, Boton, Campo, Entrada, Ic, Logo, LogoMarca } from "./ui";
import { MdmApp } from "./MdmApp";
const { useState, useEffect, useRef, useCallback } = React;

const pantalla = { minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16,
  padding: "calc(24px + env(safe-area-inset-top, 0px)) 22px calc(24px + env(safe-area-inset-bottom, 0px))", background: "var(--bg, #09090B)",
  fontFamily: "Inter, system-ui, sans-serif", color: "var(--text)", boxSizing: "border-box" };

/** (0.26.0) Si una pantalla se rompe, se dice y se puede seguir (antes se quedaba todo en negro y había que cerrar la app).
 * «Seguir» vuelve a Inicio; lo escrito a medias está en los borradores y lo que falta por mandar, en su cola. */
class SiSeRompe extends React.Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(e) { try { console.error("MDM Studio:", e); } catch (x) {} }
  render() {
    if (!this.state.error) return this.props.children;
    return <div style={pantalla}><LogoMarca tam={64} />
      <div style={{ fontWeight: 800, fontSize: 18, textAlign: "center" }}>Esta pantalla ha fallado</div>
      <div style={{ fontSize: 14, color: "var(--text-2)", textAlign: "center", maxWidth: 340, lineHeight: 1.5 }}>Lo que estuvieras escribiendo se ha guardado como borrador. Si vuelve a pasar, mándalo por Reportes con esta frase:</div>
      <div style={{ fontSize: 12.5, color: "var(--text-3)", maxWidth: 340, textAlign: "center", overflowWrap: "anywhere" }}>{String(this.state.error.message || this.state.error).slice(0, 160)}</div>
      <Boton tipo="amarillo" onClick={() => { try { localStorage.setItem("rmdm_sec", "inicio"); } catch (e) {} location.reload(); }}>Volver a Inicio</Boton></div>;
  }
}

export function MdmEntrada({ codigo }) {
  const [fase, setFase] = useState("cargando");   // cargando | entrar | dentro
  const [datos, setDatos] = useState(null), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const [usuario, setUsuario] = useState(""), [clave, setClave] = useState(""), [ver, setVer] = useState(false);
  // (0.8.3) un corte de red ya no te saca a la pantalla de entrar: si ya estabas dentro te quedas como estabas, y al
  // abrir sin cobertura (en una grabación) entra con lo último que se cargó
  const dentro = useRef(false);
  const mirar = useCallback(async () => {
    try { const r = await api("yo"); cacheGuardar(r); setDatos(r); setFase("dentro"); dentro.current = true; }
    catch (e) {
      if (e.sesion || e.codigo === 401 || e.codigo === 403) { salir(); cacheGuardar(null); dentro.current = false; setError(e.codigo === 401 && !e.message.startsWith("Inicia") ? e.message : e.codigo === 403 ? e.message : ""); setFase("entrar"); }
      else if (dentro.current) { /* ya dentro: se queda como está */ }
      else { const c = cacheLeer(); if (c && c.usuario) { setDatos(c); setFase("dentro"); dentro.current = true; } else { setError(e.message || String(e)); setFase("entrar"); } }
    }
  }, []);
  useEffect(() => {
    document.title = "MDM Studio";
    if (import.meta.env.DEV && new URLSearchParams(location.search).get("mdmfalsa")) { import("./falsa").then(m => { m.instalar(); if (cuenta()) mirar(); else setFase("entrar"); }); return; }
    let social = false; try { social = sessionStorage.getItem("rmdm_social") === "1"; } catch (e) {}
    if (codigo && social) {
      setOcupado(true);
      canjear(codigo).then(() => {
        // Google vuelve a la raíz (con el manifiesto del Studio): se vuelve a mdm.html para que «Añadir a pantalla de inicio» sea MDM Studio
        if (!window.studioFS && !import.meta.env.DEV && !/mdm\.html$/i.test(location.pathname)) { location.replace(location.pathname.replace(/[^/]*$/, "mdm.html")); return; }
        mirar();
      }).catch(e => { setError(e.message); setFase("entrar"); }).finally(() => setOcupado(false));
      return;
    }
    if (cuenta()) mirar(); else setFase("entrar");
  }, []);
  const conClave = async (e) => {
    e && e.preventDefault();
    if (!usuario.trim() || !clave) { setError("Escribe tu usuario y tu contraseña"); return; }
    setOcupado(true); setError("");
    try { await entrarConClave({ usuario: usuario.trim(), clave }); setClave(""); await mirar(); }
    catch (x) { setError(x.message || String(x)); }
    setOcupado(false);
  };
  const conGoogle = async () => {
    setOcupado(true); setError("");
    try { const t = await entrarGoogle(); if (t) await mirar(); }
    catch (x) { setError(x.message || String(x)); }
    setOcupado(false);
  };
  if (fase === "dentro" && datos) return <SiSeRompe><MdmApp datos={datos} setDatos={setDatos} recargar={mirar} onSalir={() => { salir(); cacheGuardar(null); dentro.current = false; setDatos(null); setFase("entrar"); }} /></SiSeRompe>;
  if (fase === "cargando") return <div style={pantalla}><LogoMarca tam={88} /><Logo tam={22} /></div>;
  return <div style={pantalla}>
    <LogoMarca tam={84} />
    <div style={{ textAlign: "center" }}><Logo tam={26} />
      <div style={{ fontSize: 13.5, color: "var(--text-2)", marginTop: 6 }}>Ideas, grabaciones y vídeos de MDM</div></div>
    <form onSubmit={conClave} style={{ width: "min(360px, 100%)", display: "flex", flexDirection: "column", gap: 12, marginTop: 6 }}>
      <Campo etiqueta="Usuario"><Entrada value={usuario} onChange={e => setUsuario(e.target.value)} autoCapitalize="none" autoCorrect="off" autoComplete="username" placeholder="Tu usuario" /></Campo>
      <Campo etiqueta="Contraseña">
        <div style={{ position: "relative" }}>
          <Entrada type={ver ? "text" : "password"} value={clave} onChange={e => setClave(e.target.value)} autoComplete="current-password" placeholder="Tu contraseña" style={{ paddingRight: 44 }} />
          <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? "Ocultar" : "Ver"} style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", color: "var(--text-3)", padding: 8, cursor: "pointer" }}>
            <Ic n={ver ? "ojo_no" : "ojo"} tam={18} /></button>
        </div>
      </Campo>
      {error && <Aviso tipo="error">{error}</Aviso>}
      <Boton type="submit" tipo="amarillo" disabled={ocupado} style={{ width: "100%" }}>{ocupado ? "Entrando…" : "Entrar"}</Boton>
    </form>
    <div style={{ display: "flex", alignItems: "center", gap: 10, width: "min(360px, 100%)", color: "var(--text-3)", fontSize: 12 }}>
      <span style={{ flex: 1, height: 1, background: "var(--border)" }} />o<span style={{ flex: 1, height: 1, background: "var(--border)" }} /></div>
    <Boton onClick={conGoogle} disabled={ocupado} icono="google" style={{ width: "min(360px, 100%)" }}>Entrar con Google</Boton>
    <div style={{ fontSize: 12, color: "var(--text-3)", textAlign: "center", maxWidth: 320, lineHeight: 1.5 }}>Si no tienes usuario, pídeselo a Manu.</div>
  </div>;
}
