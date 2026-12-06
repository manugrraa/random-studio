/* (4.49.0) Si un apartado falla al pintarse, antes la app entera se quedaba en blanco (sobre todo en el móvil, donde no hay
 * cosas del PC). Ahora solo ese apartado enseña qué pasó, con «Reintentar»; el resto de la app sigue funcionando. */
import React from "react";
import { funcionPC } from "./red_movil";

export class ProtegerVista extends React.Component {
  constructor(p) { super(p); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) {
    try {
      const l = JSON.parse(localStorage.getItem("rs_vista_fallos") || "[]");
      l.unshift({ vista: this.props.nombre || "", error: String((error && error.message) || error).slice(0, 300), fecha: new Date().toISOString() });
      localStorage.setItem("rs_vista_fallos", JSON.stringify(l.slice(0, 30)));
    } catch (e) {}
  }
  render() {
    const e = this.state.error;
    if (!e) return this.props.children;
    const msg = String((e && e.message) || e);
    const delPC = !window.studioFS && funcionPC(msg);
    const caja = this.caja(msg, delPC);
    // (una ventana encima, como la ficha de un vídeo: el aviso también va encima, con «Cerrar»)
    if (this.props.flotante) return (
      <div style={{ position: "fixed", inset: 0, zIndex: 3000, background: "rgba(0,0,0,.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
        {caja}
      </div>);
    return caja;
  }
  caja(msg, delPC) {
    return (
      <div style={{ padding: "22px 20px", border: "1px solid var(--border)", borderRadius: 14, background: "var(--bg-2)", color: "var(--text-2)", fontSize: 13.5, lineHeight: 1.55, maxWidth: 560 }}>
        <b style={{ color: "var(--text)", fontSize: 15 }}>{delPC ? "Este apartado se usa en el PC" : "Este apartado no se ha podido abrir"}</b>
        <div style={{ marginTop: 6 }}>{delPC ? "Necesita RandomStudio de escritorio. Ábrelo en el PC." : "Ha fallado al pintarse. El resto de la app sigue funcionando."}</div>
        {!delPC && <div style={{ marginTop: 8, fontSize: 12, color: "var(--text-3)", wordBreak: "break-word" }}>{msg}</div>}
        <button onClick={() => this.setState({ error: null })} style={{ marginTop: 12, padding: "8px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg-3, transparent)", color: "var(--text)", fontWeight: 650, fontSize: 13 }}>Reintentar</button>
        {this.props.onCerrar && <button onClick={() => { this.setState({ error: null }); this.props.onCerrar(); }} style={{ marginTop: 12, marginLeft: 8, padding: "8px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "transparent", color: "var(--text)", fontWeight: 650, fontSize: 13 }}>Cerrar</button>}
      </div>);
  }
}
