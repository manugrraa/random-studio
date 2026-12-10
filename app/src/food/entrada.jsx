/* RandomFood (8-12-2026): la puerta de food.html.
 *  1. Sin sesión: «Entrar con Google» (solo nombre y correo).
 *  2. Primera vez: el perfil en tres pasos (nombre y usuario → avatar → listo). Se pide ANTES de aprobar, para que quien
 *     aprueba sepa quién es.
 *  3. Pendiente: «en cuanto te acepten, entras» (se comprueba al volver a la app y cada 30 s mientras se mira).
 *  4. Aprobado: la app. Manu entra con su Google (rderandom22@gmail.com) y ya es el dueño. */
import React from "react";
import { api, canjear, cuenta, entrarGoogle, salir } from "./api";
import { Boton, Campo, Entrada, Logo, PantallaCarga, ROJO } from "./ui";
import { EditorAvatar, avatarAlAzar } from "./avatar";
import { FoodApp } from "./FoodApp";
import { usarLlave, usarCodigo, instalada } from "./instalar";
const { useState, useEffect } = React;

const pantalla = { minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, padding: "calc(24px + env(safe-area-inset-top, 0px)) 22px calc(24px + env(safe-area-inset-bottom, 0px))", background: "var(--bg, #09090B)", textAlign: "center", fontFamily: "Inter, system-ui, sans-serif", color: "var(--text)", boxSizing: "border-box" };

export function FoodEntrada({ codigo }) {
  const [fase, setFase] = useState("cargando");   // cargando | entrar | perfil | pendiente | rechazado | dentro
  const [yo, setYo] = useState(null), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const mirar = async () => {
    try {
      const r = await api("yo");
      setYo(r);
      const u = r.usuario;
      setFase(!u.usuario ? "perfil" : u.estado === "aprobado" ? "dentro" : u.estado === "rechazado" ? "rechazado" : "pendiente");
    } catch (e) {
      if (e.sesion || e.codigo === 401) { salir(); setFase("entrar"); }
      else { setError(e.message || String(e)); setFase(f => f === "cargando" ? "entrar" : f); }
    }
  };
  useEffect(() => {
    document.title = "RandomFood";
    // (4.79.0) un enlace compartido (?abrir=c:<id>) se recuerda mientras se entra con Google (que vuelve sin él)
    try { const a = new URLSearchParams(location.search).get("abrir"); if (a) sessionStorage.setItem("rfo_abrir", a); } catch (e) {}
    // (solo en vite) ?foodfalsa=1: un servidor de mentira para probar la interfaz sin cuenta (food/falsa.js)
    if (import.meta.env.DEV && new URLSearchParams(location.search).get("foodfalsa")) { import("./falsa").then(m => { m.instalar(); mirar(); }); return; }
    let social = false; try { social = sessionStorage.getItem("rfo_social") === "1"; } catch (e) {}
    // (9-12) Google vuelve a la raíz (index.html, con el manifiesto de RandomStudio): se recarga food.html de verdad para que
    // «Instalar» / «Añadir a pantalla de inicio» sea RandomFood y no RandomStudio
    const aFood = () => { if (!window.__rfoHtml && !(window.studioFS) && !import.meta.env.DEV) { location.replace(location.pathname.replace(/[^/]*$/, "food.html")); return true; } return false; };
    if (codigo && social) { setOcupado(true); canjear(codigo).then(() => { if (!aFood()) mirar(); }).catch(e => { setError(e.message); setFase("entrar"); }).finally(() => setOcupado(false)); return; }
    // (9-12) el icono del iPhone, la primera vez: entra con la llave que dejó Safari (food/instalar.jsx)
    usarLlave().then(() => { if (cuenta()) mirar(); else setFase("entrar"); });
  }, []);
  useEffect(() => {
    if (fase !== "pendiente") return;
    const t = setInterval(() => { if (document.visibilityState === "visible") mirar(); }, 30000);
    const v = () => { if (document.visibilityState === "visible") mirar(); };
    document.addEventListener("visibilitychange", v);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", v); };
  }, [fase]);
  const entrar = async () => {
    setOcupado(true); setError("");
    try { const t = await entrarGoogle(); if (t) await mirar(); }
    catch (e) { setError(e.message || String(e)); }
    setOcupado(false);
  };
  const fuera = () => { salir(); setYo(null); setFase("entrar"); };

  if (fase === "cargando") return <PantallaCarga />;
  if (fase === "dentro") return <FoodApp yo={yo} onYo={setYo} onSalir={fuera} />;
  if (fase === "perfil") return <CrearPerfil yo={yo} onListo={(u) => { setYo({ ...yo, usuario: u }); setFase(u.estado === "aprobado" ? "dentro" : "pendiente"); }} onSalir={fuera} />;
  if (fase === "pendiente" || fase === "rechazado") return (
    <div style={pantalla}>
      <Logo tam={30} />
      <div style={{ fontSize: 17, fontWeight: 800 }}>{fase === "rechazado" ? "Esta cuenta no tiene acceso" : "Hola, " + ((yo && yo.usuario && (yo.usuario.nombre || yo.usuario.usuario)) || "")}</div>
      <div style={{ fontSize: 14.5, color: "var(--text-2)", maxWidth: 320, lineHeight: 1.55 }}>
        {fase === "rechazado" ? "Si crees que es un error, díselo a Manu." : "Tu cuenta ya está creada. En cuanto Manu te acepte, entras (esta pantalla se pone al día sola)."}</div>
      {fase === "pendiente" && <Boton onClick={mirar}>Comprobar ahora</Boton>}
      <button onClick={fuera} style={{ fontSize: 13, color: "var(--text-3)", textDecoration: "underline" }}>Entrar con otra cuenta</button>
    </div>);
  return (
    <div style={pantalla}>
      <div style={{ width: 84, height: 84, borderRadius: 22, background: "linear-gradient(140deg,#ff6a4d,#e0241a)", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 10px 30px rgba(255,77,61,.35)" }}>
        <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M7 3v7a2 2 0 0 0 4 0V3M9 10v11M16 3c-1.7 0-3 2-3 5s1 4 3 4v9" /></svg>
      </div>
      <Logo tam={34} />
      <div style={{ fontSize: 15, color: "var(--text-2)", maxWidth: 330, lineHeight: 1.55 }}>Haz foto a lo que comes, puntúalo con tu gente y guarda lo que merece repetirse. Es privado: entra con tu Google y, en cuanto te acepten, estás dentro.</div>
      <button onClick={entrar} disabled={ocupado} style={{ marginTop: 4, padding: "14px 24px", minHeight: 50, borderRadius: 13, fontWeight: 800, fontSize: 15.5, color: "#fff", background: ROJO, border: "none", opacity: ocupado ? .6 : 1, minWidth: 240 }}>
        {ocupado ? "Un momento…" : "Entrar con Google"}</button>
      <div style={{ fontSize: 12, color: "var(--text-3)", maxWidth: 300 }}>Solo se usa tu nombre y tu correo. Nada de tu Google se publica.</div>
      {error && <div style={{ fontSize: 13, color: "#F87171", maxWidth: 320, lineHeight: 1.5 }}>{error}</div>}
      <ConCodigo abierto={instalada()} onDentro={mirar} />
    </div>);
}

/** (4.73.0) Entrar con el código de 8 letras que se ve en el navegador con la sesión abierta (≡ › Conectar la app del icono).
 *  En el icono de la pantalla de inicio sale abierto: allí Google no conoce tus cuentas y pediría la contraseña. */
function ConCodigo({ abierto, onDentro }) {
  const [ver, setVer] = useState(!!abierto), [cod, setCod] = useState(""), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const limpio = cod.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const entrar = async () => { setOcupado(true); setError(""); try { await usarCodigo(limpio); await onDentro(); } catch (e) { setError(e.message); } setOcupado(false); };
  if (!ver) return <button onClick={() => setVer(true)} style={{ fontSize: 13.5, color: "var(--text-2)", textDecoration: "underline", marginTop: 6 }}>¿Ya tienes la sesión abierta en otro sitio? Entra con un código</button>;
  return <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%", maxWidth: 330, marginTop: 10, padding: 14, borderRadius: 16, background: "var(--card)", border: "1px solid var(--border)", textAlign: "left" }}>
    <b style={{ fontSize: 15 }}>Entrar con un código</b>
    <span style={{ fontSize: 13, color: "var(--text-2)", lineHeight: 1.5 }}>Abre RandomFood en el navegador donde ya entraste (Safari, Chrome o el PC), ve a <b>Perfil › ≡ › Conectar la app del icono</b> y escribe aquí el código.</span>
    <Entrada value={cod} onChange={e => setCod(e.target.value)} placeholder="ABCD 2345" autoCapitalize="characters" autoComplete="one-time-code" spellCheck={false}
      onKeyDown={e => { if (e.key === "Enter" && limpio.length === 8) entrar(); }} style={{ fontSize: 22, letterSpacing: 3, textAlign: "center", fontWeight: 800, textTransform: "uppercase" }} />
    <Boton tipo="rojo" disabled={ocupado || limpio.length !== 8} onClick={entrar}>{ocupado ? "Entrando…" : "Entrar"}</Boton>
    {error && <span style={{ fontSize: 13, color: "#F87171", lineHeight: 1.45 }}>{error}</span>}
  </div>;
}

/** El perfil la primera vez: nombre y usuario, después el avatar. */
function CrearPerfil({ yo, onListo, onSalir }) {
  const u = (yo && yo.usuario) || {};
  const [paso, setPaso] = useState(0);
  const [nombre, setNombre] = useState(u.nombre || ""), [usuario, setUsuario] = useState(u.usuario || "");
  const [avatar, setAvatar] = useState(u.avatar || avatarAlAzar());
  const [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const usuOk = /^[a-z0-9_.]{3,20}$/.test(usuario);
  const guardar = async () => {
    setOcupado(true); setError("");
    try { const r = await api("perfil_guardar", { nombre: nombre.trim(), usuario, avatar }); onListo(r.usuario); }
    catch (e) { setError(e.message || String(e)); if (/usuario/i.test(e.message || "")) setPaso(0); }
    setOcupado(false);
  };
  return (
    <div style={{ ...pantalla, justifyContent: "flex-start", textAlign: "left", alignItems: "stretch", maxWidth: 520, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Logo tam={22} /><span style={{ marginLeft: "auto", fontSize: 12.5, color: "var(--text-3)", fontWeight: 700 }}>Paso {paso + 1} de 2</span></div>
      {paso === 0 && <>
        <div><div style={{ fontSize: 22, fontWeight: 900 }}>Tu perfil</div><div style={{ fontSize: 14, color: "var(--text-2)", marginTop: 4 }}>Así te verán en los grupos.</div></div>
        <Campo etiqueta="Nombre"><Entrada value={nombre} maxLength={40} placeholder="Nombre" onChange={e => setNombre(e.target.value)} /></Campo>
        <Campo etiqueta="Nombre de usuario" ayuda="De 3 a 20: letras, números, punto o guion bajo.">
          <Entrada value={usuario} maxLength={20} placeholder="Nombre de usuario" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            onChange={e => setUsuario(e.target.value.toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_.]/g, ""))} /></Campo>
        {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
        <Boton tipo="rojo" disabled={!nombre.trim() || !usuOk} onClick={() => { setError(""); setPaso(1); }} style={{ marginTop: 6 }}>Siguiente</Boton>
      </>}
      {paso === 1 && <>
        <div><div style={{ fontSize: 22, fontWeight: 900 }}>Tu avatar</div><div style={{ fontSize: 14, color: "var(--text-2)", marginTop: 4 }}>Elige cada parte o dale a «Al azar». Lo puedes cambiar cuando quieras.</div></div>
        <EditorAvatar valor={avatar} onCambio={setAvatar} semilla={u.id} />
        {error && <div style={{ fontSize: 13, color: "#F87171" }}>{error}</div>}
        <div style={{ display: "flex", gap: 8 }}>
          <Boton onClick={() => setPaso(0)} style={{ flex: 1 }}>Atrás</Boton>
          <Boton tipo="rojo" disabled={ocupado} onClick={guardar} style={{ flex: 2 }}>{ocupado ? "Guardando…" : "Listo"}</Boton>
        </div>
      </>}
      <button onClick={onSalir} style={{ fontSize: 13, color: "var(--text-3)", textDecoration: "underline", alignSelf: "center", marginTop: 8 }}>Entrar con otra cuenta</button>
    </div>);
}
