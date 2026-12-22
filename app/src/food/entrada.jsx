/* RandomFood (8-12-2026): la puerta de food.html.
 *  1. Sin sesión: «Entrar con Google» (solo nombre y correo).
 *  2. Primera vez: el perfil en tres pasos (nombre y usuario → avatar → listo). Se pide ANTES de aprobar, para que quien
 *     aprueba sepa quién es.
 *  3. Pendiente: «en cuanto te acepten, entras» (se comprueba al volver a la app y cada 30 s mientras se mira).
 *  4. Aprobado: la app. Manu entra con su Google (rderandom22@gmail.com) y ya es el dueño. */
import React from "react";
import { api, canjear, cuenta, entrarConClave, entrarGoogle, salir, yoGuardar, yoLeer } from "./api";
import { Boton, Campo, Entrada, Logo, LogoMarca, PantallaCarga, ROJO, Seg, SiFalla } from "./ui";
import { EditorAvatar, avatarAlAzar } from "./avatar";
import { FoodApp } from "./FoodApp";
import { usarLlave, usarCodigo } from "./instalar";
const { useState, useEffect } = React;

const pantalla = { minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, padding: "calc(24px + env(safe-area-inset-top, 0px)) 22px calc(24px + env(safe-area-inset-bottom, 0px))", background: "var(--bg, #09090B)", textAlign: "center", fontFamily: "Inter, system-ui, sans-serif", color: "var(--text)", boxSizing: "border-box" };

export function FoodEntrada({ codigo }) {
  const [fase, setFase] = useState("cargando");   // cargando | sinred | entrar | perfil | pendiente | rechazado | dentro
  const [yo, setYo0] = useState(null), [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  const setYo = (y) => { setYo0(y); if (y) yoGuardar(y); };
  const mirar = async () => {
    try {
      const r = await api("yo"); setError("");
      setYo(r);
      const u = r.usuario;
      // (Food 0.17.0) quien se registra con usuario y contraseña ya tiene @usuario pero aún no avatar: también pasa por el perfil
      setFase(!u.usuario || (!u.avatar && String(u.id).startsWith("c")) ? "perfil" : u.estado === "aprobado" ? "dentro" : u.estado === "rechazado" ? "rechazado" : "pendiente");
    } catch (e) {
      if (e.sesion || e.codigo === 401) { salir(); setFase("entrar"); }
      // (Food 0.21.0) sin conexión y con la sesión guardada salía la pantalla de entrar, como si te hubiera echado
      else { setError(e.message || String(e)); setFase(f => f === "cargando" ? (cuenta() ? "sinred" : "entrar") : f); }
    }
  };
  /* (Food 0.21.0) Con la sesión guardada se abre al momento con lo de la última vez (antes: preguntar quién eres, esperar, y
   * luego pedir el feed) y el servidor lo confirma por detrás; así también abre sin conexión, con lo último que cargó. */
  const arrancar = async () => {
    setError(""); setFase("cargando");
    const ll = await usarLlave();
    if (!cuenta()) { if (ll === "red") setError("No hay conexión. Comprueba el wifi o los datos y prueba otra vez."); return setFase(ll === "red" ? "sinred" : "entrar"); }
    const y = yoLeer();
    if (y && y.usuario && y.usuario.usuario && y.usuario.estado === "aprobado") { setYo0(y); setFase("dentro"); }
    mirar();
  };
  useEffect(() => {
    if (fase !== "sinred") return;
    window.addEventListener("online", arrancar);
    return () => window.removeEventListener("online", arrancar);
  }, [fase]);
  useEffect(() => {
    document.title = "RandomFood";
    // (4.79.0) un enlace compartido (?abrir=c:<id>) se recuerda mientras se entra con Google (que vuelve sin él)
    try { const a = new URLSearchParams(location.search).get("abrir"); if (a) sessionStorage.setItem("rfo_abrir", a); } catch (e) {}
    // (solo en vite) ?foodfalsa=1: un servidor de mentira para probar la interfaz sin cuenta (food/falsa.js)
    if (import.meta.env.DEV && new URLSearchParams(location.search).get("foodfalsa")) { import("./falsa").then(m => { m.instalar(); if (cuenta()) mirar(); else setFase("entrar"); }); return; }
    let social = false; try { social = sessionStorage.getItem("rfo_social") === "1"; } catch (e) {}
    // (9-12) Google vuelve a la raíz (index.html, con el manifiesto de RandomStudio): se recarga food.html de verdad para que
    // «Instalar» / «Añadir a pantalla de inicio» sea RandomFood y no RandomStudio
    const aFood = () => { if (!window.__rfoHtml && !(window.studioFS) && !import.meta.env.DEV) { location.replace(location.pathname.replace(/[^/]*$/, "food.html")); return true; } return false; };
    if (codigo && social) { setOcupado(true); canjear(codigo).then(() => { if (!aFood()) mirar(); }).catch(e => { setError(e.message); setFase("entrar"); }).finally(() => setOcupado(false)); return; }
    // (9-12) el icono del iPhone, la primera vez: entra con la llave que dejó Safari (food/instalar.jsx)
    arrancar();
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
  const fuera = () => { salir(); setYo0(null); setFase("entrar"); };

  if (fase === "cargando") return <PantallaCarga />;
  if (fase === "sinred") return (
    <div style={pantalla} role="alert">
      <LogoMarca tam={84} />
      <Logo tam={30} />
      <div style={{ fontSize: 17, fontWeight: 800 }}>No se ha podido conectar</div>
      <div style={{ fontSize: 14.5, color: "var(--text-2)", maxWidth: 320, lineHeight: 1.55 }}>{error}{cuenta() ? " Tu sesión sigue guardada." : ""}</div>
      <Boton tipo="rojo" icono="refrescar" onClick={arrancar}>Reintentar</Boton>
      {!cuenta() && <button onClick={() => { setError(""); setFase("entrar"); }} style={{ fontSize: 13, color: "#8E8E96", textDecoration: "underline", padding: 8 }}>Entrar de otra forma</button>}
    </div>);
  if (fase === "dentro") return <SiFalla modo="app"><FoodApp yo={yo} onYo={setYo} onSalir={fuera} /></SiFalla>;
  if (fase === "perfil") return <CrearPerfil yo={yo} onListo={(u) => { setYo({ ...yo, usuario: u }); setFase(u.estado === "aprobado" ? "dentro" : "pendiente"); }} onSalir={fuera} />;
  if (fase === "pendiente" || fase === "rechazado") return (
    <div style={pantalla}>
      <LogoMarca tam={84} />
      <Logo tam={30} />
      <div style={{ fontSize: 17, fontWeight: 800 }}>{fase === "rechazado" ? "Esta cuenta no tiene acceso" : "Hola, " + ((yo && yo.usuario && (yo.usuario.nombre || yo.usuario.usuario)) || "")}</div>
      <div style={{ fontSize: 14.5, color: "var(--text-2)", maxWidth: 320, lineHeight: 1.55 }}>
        {fase === "rechazado" ? "Si crees que es un error, díselo a Manu." : "Tu cuenta ya está creada. En cuanto Manu te acepte, entras (esta pantalla se pone al día sola)."}</div>
      {fase === "pendiente" && <Boton onClick={mirar}>Comprobar ahora</Boton>}
      <button onClick={fuera} style={{ fontSize: 13, color: "#8E8E96", textDecoration: "underline" }}>Entrar con otra cuenta</button>
    </div>);
  return (
    <div style={pantalla}>
      {/* (Food 0.17.0) el logo nuevo (la R con cubiertos) también aquí. Él: «el logo nuevo tienes que aplicarlo en todas las
          partes… la pantalla de iniciar sesión o registrarte… Muy importante». */}
      <div style={{ filter: "drop-shadow(0 10px 28px rgba(255,77,61,.3))" }}><LogoMarca tam={88} /></div>
      <Logo tam={32} />
      <div style={{ fontSize: 14.5, color: "var(--text-2)", maxWidth: 330, lineHeight: 1.55, marginTop: -6 }}>Haz foto a lo que comes, puntúalo con tu gente y guarda lo que merece repetirse.</div>
      <ConClave onDentro={mirar} />
      <div style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", maxWidth: 330, color: "#8E8E96", fontSize: 12.5 }}>
        <span style={{ flex: 1, height: 1, background: "var(--border)" }} />o<span style={{ flex: 1, height: 1, background: "var(--border)" }} /></div>
      <button type="button" onClick={entrar} disabled={ocupado} style={{ width: "100%", maxWidth: 330, padding: "13px 20px", minHeight: 50, borderRadius: 999, fontWeight: 800, fontSize: 15, color: "#1f1f1f", background: "#fff", border: "none", opacity: ocupado ? .6 : 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" /><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" /><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" /><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" /></svg>
        {ocupado ? "Un momento…" : "Entrar con Google"}</button>
      <div style={{ fontSize: 12, color: "#8E8E96", maxWidth: 320, lineHeight: 1.5 }}>Con Google solo se usa tu nombre y tu correo. Es privado: en cuanto te acepten, estás dentro.</div>
      {error && <div style={{ fontSize: 13, color: "#F87171", maxWidth: 320, lineHeight: 1.5 }}>{error}</div>}
      <ConCodigo abierto={false} onDentro={mirar} />
    </div>);
}

/** (Food 0.17.0) Entrar o crear la cuenta con usuario y contraseña, sin Google. Es un <form> de verdad, con los
 *  autocomplete de siempre (username / current-password / new-password): así el iPhone (Llavero) y Android (Google)
 *  ofrecen guardarla y la rellenan solos la próxima vez, también desde el icono de la pantalla de inicio. */
function ConClave({ onDentro }) {
  const [modo, setModo] = useState("entrar"), [usuario, setUsuario] = useState(""), [clave, setClave] = useState(""), [clave2, setClave2] = useState("");
  const [ver, setVer] = useState(false), [ocupado, setOcupado] = useState(false), [error, setError] = useState("");
  const nuevo = modo === "crear";
  const usuOk = /^[a-z0-9_.]{3,20}$/.test(usuario);
  const listo = nuevo ? usuOk && clave.length >= 6 && clave === clave2 : usuario.length >= 3 && clave.length > 0;
  const enviar = async (e) => {
    e.preventDefault();
    if (!listo || ocupado) return;
    setOcupado(true); setError("");
    try {
      await entrarConClave({ usuario, clave, nuevo });
      // Android/Chrome: guardarla en su gestor de contraseñas (el iPhone lo pregunta solo al enviar el formulario)
      try { if (window.PasswordCredential && navigator.credentials) await navigator.credentials.store(new window.PasswordCredential({ id: usuario, password: clave, name: "@" + usuario })); } catch (x) {}
      await onDentro();
    } catch (x) { setError(x.message || String(x)); setOcupado(false); }
  };
  const pista = nuevo && usuario && !usuOk ? "De 3 a 20: letras, números, punto o guion bajo." : nuevo && clave && clave.length < 6 ? "La contraseña, de 6 caracteres o más." : nuevo && clave2 && clave !== clave2 ? "Las dos contraseñas no son iguales." : "";
  return <form onSubmit={enviar} method="post" action="#" autoComplete="on" style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%", maxWidth: 330, textAlign: "left" }}>
    <Seg opciones={[{ id: "entrar", nombre: "Entrar" }, { id: "crear", nombre: "Crear cuenta" }]} valor={modo} onCambio={(m) => { setModo(m); setError(""); setClave2(""); }} />
    <Campo etiqueta="Nombre de usuario">
      <Entrada name="username" id="rfo-usuario" value={usuario} maxLength={20} placeholder="tu_usuario" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="text"
        onChange={e => setUsuario(e.target.value.toLowerCase().replace(/^@/, "").replace(/\s/g, "").replace(/[^a-z0-9_.]/g, ""))} /></Campo>
    <Campo etiqueta="Contraseña">
      <div style={{ position: "relative" }}>
        <Entrada name="password" id={nuevo ? "rfo-clave-nueva" : "rfo-clave"} type={ver ? "text" : "password"} value={clave} maxLength={200} placeholder={nuevo ? "Mínimo 6 caracteres" : "Tu contraseña"}
          autoComplete={nuevo ? "new-password" : "current-password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} onChange={e => setClave(e.target.value)} style={{ paddingRight: 64 }} />
        <button type="button" onClick={() => setVer(v => !v)} style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", padding: "6px 8px", fontSize: 12.5, fontWeight: 700, color: "var(--text-2)" }}>{ver ? "Ocultar" : "Ver"}</button>
      </div></Campo>
    {nuevo && <Campo etiqueta="Repite la contraseña">
      <Entrada name="password2" id="rfo-clave-repite" type={ver ? "text" : "password"} value={clave2} maxLength={200} placeholder="Otra vez la misma" autoComplete="new-password" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        onChange={e => setClave2(e.target.value)} /></Campo>}
    {pista && <span style={{ fontSize: 12.5, color: "#8E8E96" }}>{pista}</span>}
    {error && <span style={{ fontSize: 13, color: "#F87171", lineHeight: 1.45 }}>{error}</span>}
    <Boton type="submit" tipo="rojo" disabled={!listo || ocupado} style={{ minHeight: 50, fontSize: 15.5 }}>{ocupado ? (nuevo ? "Creando…" : "Entrando…") : nuevo ? "Crear cuenta" : "Entrar"}</Boton>
    {nuevo && <span style={{ fontSize: 12, color: "#8E8E96", lineHeight: 1.5 }}>Al crearla, el móvil te ofrece guardar la contraseña: dile que sí y la próxima vez entras con un toque. Una cuenta nueva la tiene que aceptar Manu.</span>}
  </form>;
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
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}><LogoMarca tam={34} /><Logo tam={22} /><span style={{ marginLeft: "auto", fontSize: 12.5, color: "#8E8E96", fontWeight: 700 }}>Paso {paso + 1} de 2</span></div>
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
      <button onClick={onSalir} style={{ fontSize: 13, color: "#8E8E96", textDecoration: "underline", alignSelf: "center", marginTop: 8 }}>Entrar con otra cuenta</button>
    </div>);
}
