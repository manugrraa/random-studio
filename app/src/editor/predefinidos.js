import React from "react";
const { useState, useEffect, useRef } = React;

/* RandomEditor · las PREDEFINIDAS (30-11, 4.23, él: «guardar una máscara como predefinida y en otros vídeos aplicarla
   con un clic, sin volver a hacerla»; «los textos predefinidos tienen que poder guardarse y reutilizarse»).
   Viven en <RandomClon>\_trabajo\random_editor\predefinidos.json (electron/main.cjs, red-predef-*), no en la memoria de
   la ventana: sobreviven a reinstalar y el clon las puede leer. Cada una guarda el lienzo en que se hizo (W×H) y al
   ponerla en otro tamaño se escala. Tipos: «mascaras» y «textos». */

export const copia = x => x == null ? x : JSON.parse(JSON.stringify(x));
export const idNuevo = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

export function usePredefinidos(toast) {
  const [d, setD] = useState({});
  const ref = useRef(d); ref.current = d;
  useEffect(()=>{
    let vivo = true;
    (async()=>{
      const api = window.studioFS || {};
      if(!api.redPredefLeer) return;
      let datos = (await api.redPredefLeer()).datos || {};
      // los «Mis estilos» de texto de antes (8/11) estaban en la memoria de la ventana: pasan al archivo una vez
      try {
        const viejos = JSON.parse(localStorage.getItem("red_estilos_texto") || "[]");
        if(Array.isArray(viejos) && viejos.length && !(datos.textos || []).length){
          const r = await api.redPredefGuardar("textos", viejos.map(x=>({ id: x.id || idNuevo(), nombre: x.nombre, estilo: x.estilo || {} })));
          if(r && r.datos){ datos = r.datos; localStorage.setItem("red_estilos_texto_migrados", localStorage.getItem("red_estilos_texto")); localStorage.removeItem("red_estilos_texto"); }
        }
      } catch(e){}
      if(vivo) setD(datos);
    })().catch(()=>{});
    return ()=>{ vivo = false; };
  },[]);
  // cambiar la lista de un tipo (se guarda en el acto)
  const poner = async (tipo, lista) => {
    setD(x=>({...x, [tipo]: lista}));
    const api = window.studioFS || {};
    if(!api.redPredefGuardar) return;
    const r = await api.redPredefGuardar(tipo, lista);
    if(r && r.error) toast && toast("No se pudo guardar la predefinida: " + r.error);
  };
  return [d, poner];
}

// ---- máscaras: la del clip, pasada a otro lienzo (si el tamaño cambia, se escala)
export function mascaraPara(pre, W, H) {
  const m = copia(pre.mascara) || {};
  const fx = W / (pre.W || W), fy = H / (pre.H || H);
  if(fx === 1 && fy === 1) return m;
  const r = v => Math.round(v * 10) / 10;
  m.x = r((m.x || 0) * fx); m.y = r((m.y || 0) * fy);
  if(m.w != null) m.w = r(m.w * fx);
  if(m.h != null) m.h = r(m.h * fy);
  if(m.puntos) m.puntos = m.puntos.map(p=>[r(p[0] * fx), r(p[1] * fy)]);
  if(m.difuminado) m.difuminado = r(m.difuminado * Math.min(fx, fy));
  return m;
}
export function transformPara(pre, W, H) {
  if(!pre.transform) return null;
  const t = copia(pre.transform), fx = W / (pre.W || W), fy = H / (pre.H || H);
  if(t.x != null) t.x = Math.round(t.x * fx);
  if(t.y != null) t.y = Math.round(t.y * fy);
  return t;
}
// ponerle una máscara predefinida a un clip (con su posición y tamaño, si se guardaron)
export function ponerMascara(c, pre, W, H) {
  const n = {...c, mascara: mascaraPara(pre, W, H)};
  const t = transformPara(pre, W, H);
  if(t){ n.transform = {...(c.transform || {}), ...t}; const kf = {...(c.kf || {})}; ["escala","x","y","rot"].forEach(k=>delete kf[k]); n.kf = kf; }
  return n;
}

// ---- textos: el estilo guardado, en otro lienzo
export function estiloTextoPara(pre, W, H) {
  const e = copia(pre.estilo) || {};
  const fx = W / (pre.W || W), fy = H / (pre.H || H);
  if(e.x != null) e.x = Math.round(e.x * fx);
  if(e.y != null) e.y = Math.round(e.y * fy);
  if(e.max_ancho != null && fx !== 1) e.max_ancho = Math.round(e.max_ancho * fx);
  return e;
}
