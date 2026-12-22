/* RandomFit (2-12): la puerta de fit.html. Para todo el mundo, solo «Entrar con Google» (nombre y correo).
 *  - Cualquier persona queda pendiente hasta que la aceptan.
 *  - Manu entra con SU Google (rderandom22@gmail.com): el servidor lo reconoce como el dueño, con sus datos de siempre.
 *    Él: «¿cómo vas a poner "soy el administrador"? Eso no debe verse»: fuera ese enlace.
 *  - La ventana del Studio (#fit, conPerfil) y los equipos que ya entraban con la cuenta del Studio siguen igual.
 * Lo que eligió se recuerda en este dispositivo (social.js › rf_modo). */
import React from "react";
import { EntradaApp } from "../entrada_app";
import { FitApp } from "./FitApp";
import { canjear, cuentaSocial, entrarGoogle, modo, ponerModo } from "./social";
import { Logo, tx } from "./ui";
const { useState, useEffect } = React;

export function FitEntrada({ codigo, conPerfil }) {
  const [fase, setFase] = useState(conPerfil ? "dueno" : "decidir");   // decidir | elegir | social | dueno
  const [error, setError] = useState(""), [ocupado, setOcupado] = useState(false);
  useEffect(() => {
    document.title = "RandomFit";
    if (conPerfil) { ponerModo("dueno"); return; }
    let social = false; try { social = sessionStorage.getItem("rf_social") === "1"; } catch (e) {}
    if (codigo && social) { setOcupado(true); canjear(codigo).then(() => setFase("social")).catch(e => { setError(e.message); setFase(modo() === "social" && cuentaSocial() ? "social" : "elegir"); }).finally(() => setOcupado(false)); return; }
    let deStudio = false; try { deStudio = !!localStorage.getItem("rs_app_fit"); } catch (e) {}
    if (modo() === "social" && cuentaSocial()) setFase("social");
    else if (modo() === "dueno" || deStudio || codigo) { ponerModo("dueno"); setFase("dueno"); }
    else setFase("elegir");
  }, []);
  const entrar = async () => {
    setOcupado(true); setError("");
    try { const t = await entrarGoogle(); if (t) setFase("social"); }   // en la web la página se va a Google y vuelve
    catch (e) { setError(e.message || String(e)); }
    setOcupado(false);
  };
  if (fase === "social") return <FitApp cuenta="social" />;
  if (fase === "dueno") return conPerfil ? <FitApp cuenta="dueno" /> : <EntradaApp app="fit" codigo={codigo}><FitApp cuenta="dueno" /></EntradaApp>;
  if (fase === "decidir") return null;
  return (
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, padding: "calc(24px + env(safe-area-inset-top, 0px)) 24px 24px", background: "var(--bg, #09090B)", textAlign: "center", fontFamily: "Inter, system-ui, sans-serif" }}>
      <Logo tam={36} />
      <div style={{ fontSize: tx(15), color: "var(--text-2, #A3A3A3)", maxWidth: 330, lineHeight: 1.55 }}>Tu rutina, tus entrenos y tu progreso, y los de tu grupo. Es privado: entra con tu cuenta de Google y, en cuanto te acepten, estás dentro.</div>
      <button onClick={entrar} disabled={ocupado} style={{ marginTop: 6, padding: "14px 24px", borderRadius: 12, fontWeight: 800, fontSize: tx(15.5), color: "#1a0b00", background: "#FF7A1A", border: "none", opacity: ocupado ? .6 : 1, minWidth: 240 }}>
        {ocupado ? "Un momento…" : "Entrar con Google"}</button>
      <div style={{ fontSize: tx(12), color: "var(--text-3, #737373)", maxWidth: 300 }}>Solo se usa tu nombre y tu correo. Nada de tu Google se publica.</div>
      {error && <div style={{ fontSize: tx(13), color: "#F87171", maxWidth: 320, lineHeight: 1.5 }}>{error}</div>}
    </div>);
}
