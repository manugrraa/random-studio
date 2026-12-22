/* (22-12, Manu: «adaptar todas las aplicaciones… que diseñes también para móvil, concretamente, para que sea mucho más fácil
 * de usar») lo propio del MÓVIL en RandomHistorias: medidas de dedo, letra que se lee y hojas que salen desde abajo.
 * Todo cuelga de la clase «rh-app» y de 760 px para abajo: en el PC no cambia nada. */
import React from "react";
import ReactDOM from "react-dom";
const { useEffect } = React;

const CSS_MOVIL = `
.rh-desliza { scrollbar-width: none } .rh-desliza::-webkit-scrollbar { display: none }
@media (max-width: 760px) {
  .rh-app button, .rh-app select, .rh-app a[style*="border-radius"] { min-height: 44px; }
  .rh-app a[style*="border-radius"] { display: inline-flex; align-items: center; }
  .rh-app input:not([type="checkbox"]):not([type="radio"]):not([type="file"]), .rh-app select, .rh-app textarea { font-size: 16px !important; min-height: 44px; }
  .rh-app input[type="checkbox"] { width: 22px; height: 22px; flex: none; }
  .rh-app label { min-height: 44px; }
  .rh-app .rs-seg > button { height: 44px; padding: 0 14px; font-size: 14px; }
  .rh-app .rh-tab { height: 44px; padding: 0 15px; font-size: 14px; }
  /* la letra pequeña del PC (10 a 12,5 px) no se lee en la mano */
  .rh-app :is([style*="font-size: 10px"], [style*="font-size: 10.5px"], [style*="font-size: 11px"], [style*="font-size: 11.5px"]):not(.rh-mes *) { font-size: 13px !important; }
  .rh-app :is([style*="font-size: 12px"], [style*="font-size: 12.5px"]):not(select):not(input):not(textarea):not(.rh-mes *) { font-size: 14px !important; }
  .rh-app :is([style*="font-size: 13px"], [style*="font-size: 13.5px"]):not(select):not(input):not(textarea):not(.rh-mes *) { font-size: 15px !important; }
  /* las pestañas, todas a la vista (deslizando, Cola, Ideas y Equipos no se veían) */
  .rh-app .rh-nav { display: grid; grid-template-columns: repeat(3, 1fr); overflow: visible; width: 100%; }
  .rh-app .rh-nav > button { justify-content: center; padding: 0 6px; }
  /* las fichas, hojas desde abajo con el botón principal siempre a mano */
  .rh-velo { align-items: flex-end !important; padding: 0 !important; }
  .rh-hoja { width: 100% !important; max-width: none !important; max-height: 92dvh !important; border-radius: 18px 18px 0 0 !important; border-width: 1px 0 0 !important; padding-bottom: 0 !important; overscroll-behavior: contain; }
  .rh-hoja .rh-pie { position: sticky; bottom: 0; z-index: 2; margin: 0 -16px; padding: 10px 16px calc(12px + env(safe-area-inset-bottom, 0px)); background: var(--card); border-top: 1px solid var(--border); }
  .rh-hoja .rh-previa > :is(img, video, div) { width: 84px !important; }
  .rh-hoja .rh-pie > button { flex: 1 1 40%; margin: 0 !important; justify-content: center; }
  .rh-hoja .rh-pie > .grad-gold { order: -1; flex: 1 1 100%; min-height: 48px; }
  .rh-app .rh-dia-hora { flex-wrap: wrap; }
  .rh-app .rh-dia-hora > label { flex: 1 1 100% !important; min-width: 0; }
  .rh-app .rh-dia-hora input { width: 100%; min-width: 0; box-sizing: border-box; }
  .rh-mandos label { width: 100%; justify-content: space-between; }
  .rh-mandos label:has(input) { justify-content: flex-start; }
  .rh-mandos > button { flex: 1 1 100%; }
  .rh-mandos select { flex: 1; min-width: 0; max-width: 230px; }
  /* borrar varias: la barra, abajo y encima de los apartados */
  .rh-barra-elegir { position: fixed; left: 8px; right: 8px; bottom: calc(74px + max(6px, calc(env(safe-area-inset-bottom, 0px) - 12px))); z-index: 790; padding: 10px; border-radius: 14px; background: var(--card); border: 1px solid var(--border-gold); box-shadow: 0 8px 30px rgba(0,0,0,.5); }
  .rh-barra-elegir > button { flex: 1 1 45%; }
}`;
export function EstiloMovil() { return <style>{CSS_MOVIL}</style>; }

/** Una hoja que sale desde abajo (en un portal: dentro de la vista, con su animación, el «fixed» se colocaba mal) */
export function HojaMovil({ titulo, onCerrar, children }) {
  useEffect(() => {
    const f = (e) => { if (e.key === "Escape") onCerrar(); };
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, [onCerrar]);
  return ReactDOM.createPortal(
    <div className="rh-app rh-velo" onClick={onCerrar} style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.55)", display: "flex", justifyContent: "center" }}>
      <EstiloMovil />
      <div className="rh-hoja" role="dialog" aria-label={titulo} onClick={e => e.stopPropagation()}
        style={{ background: "var(--card)", border: "1px solid var(--border)", padding: 16, overflowY: "auto", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 17 }}>{titulo}</div>
        {children}
        <div className="rh-pie" style={{ display: "flex" }}>
          <button onClick={onCerrar} style={{ fontWeight: 700, color: "var(--text)", border: "1px solid var(--border)", borderRadius: 12, background: "var(--card-2)" }}>Cerrar</button>
        </div>
      </div>
    </div>, document.body);
}
