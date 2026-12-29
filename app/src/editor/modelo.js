/* RandomEditor · el modelo: el proyecto y las operaciones de edición, sin nada de pantalla.
   Un proyecto: { nombre, formato, ancho, alto, fps, marcadores:[s], clip?:{carpeta,archivo},
                  pistas:[{ id, tipo:"video"|"audio", nombre, muda, bloqueada, clips:[clip] }] }
   Un clip: { id, ruta, nombre, desde, hasta (trozo del archivo, s), en (dónde empieza en la línea, s),
              dur_src, vol (0-2), silencio, fade_in, fade_out, mini }
   La pista principal (id "v1") es MAGNÉTICA, como en CapCut: sus clips van seguidos, sin huecos. */

export const uid = () => Math.random().toString(36).slice(2, 10);
// 31/10 (v3.18): la VELOCIDAD de cada clip (0,1x-10x): a 2x dura la mitad en la línea de tiempo
export const vel = c => c.velocidad || 1;
/* (16/11, fase 2 del motor nuevo) TODO EN FOTOGRAMAS ENTEROS. Él: "hay clips cortados donde la vara no puede ponerse,
   porque están entre dos frames". La principal se encadenaba sumando segundos con decimales y el error se acumulaba (un
   clip empezaba en 20,250000000000014 y la vara, en 20,25 exacto, seguía «en el anterior»). Ahora la duración y el final
   de cada clip se cuentan en fotogramas del proyecto (FPS, lo fija el editor al abrir/cambiar el proyecto) y se guardan
   como fotograma/fps: dos tiempos del mismo fotograma son SIEMPRE el mismo número. */
let FPS = 30;
export const fijarFps = f => { FPS = f > 0 ? f : 30; };
export const fpsActual = () => FPS;
export const qf = x => Math.round(x * FPS) / FPS;
export const largo = c => { const r = (c.hasta - c.desde) / vel(c); const q = qf(r); return q > 0 || !(r > 0) ? q : 1 / FPS; };
// el segundo del ARCHIVO que suena en el instante `t` de la línea de tiempo
export const local = (c, t) => c.desde + (t - c.en) * vel(c);
// las pistas que se VEN y las que se OYEN no se mezclan nunca (él: "al pegar un subtítulo a veces se iba a la de audio")
export const esVisual = tipo => tipo === "video" || tipo === "texto" || tipo === "subtitulos";

/* 31/10 (v3.18): TRANSFORMAR y animar. `transform` = el valor fijo de cada propiedad; `kf[prop]` = sus
   fotogramas clave [[t (desde el inicio del clip, s), valor, curva]]: la curva es cómo se llega a ESE
   fotograma clave (lineal, aceleración, desaceleración o las dos). Las mismas fórmulas en la exportación. */
export const TRANS0 = { escala:1, x:0, y:0, rot:0, opacidad:1 };
export const CURVAS = {
  lineal: u=>u,
  entrada: u=>u*u*u,                                                     // aceleración (sale despacio)
  salida: u=>1 - Math.pow(1 - u, 3),                                     // desaceleración (llega despacio)
  ambas: u=>u < 0.5 ? 4*u*u*u : 1 - Math.pow(-2*u + 2, 3) / 2,           // las dos
  // 17-12 (él: «que yo pueda elegir el tipo de animación en cada tramo: progresivo, de golpe…»). Las mismas fórmulas en
  // clon/random_editor.py (CURVAS_FF y _CURVAS_PY): si cambias una, cambia las tres.
  suave: u=>(1 - Math.cos(Math.PI * u)) / 2,                             // suave (seno, sin tirones)
  fuerte: u=>u <= 0 ? 0 : u >= 1 ? 1 : u < 0.5 ? Math.pow(2, 20*u - 10) / 2 : (2 - Math.pow(2, 10 - 20*u)) / 2,   // muy marcada (exponencial)
  pasarse: u=>1 + 2.70158 * Math.pow(u - 1, 3) + 1.70158 * Math.pow(u - 1, 2),                                   // se pasa un poco y vuelve
  rebote: u=>{ const n = 7.5625, d = 2.75;                               // llega botando
    return u < 1/d ? n*u*u : u < 2/d ? n*(u - 1.5/d)*(u - 1.5/d) + 0.75 : u < 2.5/d ? n*(u - 2.25/d)*(u - 2.25/d) + 0.9375 : n*(u - 2.625/d)*(u - 2.625/d) + 0.984375; },
  elastico: u=>u <= 0 ? 0 : u >= 1 ? 1 : Math.pow(2, -10*u) * Math.sin((u*10 - 0.75) * 2 * Math.PI / 3) + 1,   // muelle
  golpe: u=>u < 1 ? 0 : 1,                                               // de golpe: quieto y cambia al llegar al ◆
};
// (17-12) los efectos que no empiezan en 0 (la velocidad del temblor); los mismos en clon/random_editor.py (FX_DEF)
export const FX_DEF = { temblor_vel: 12 };
/* 17-12 (él: «un efecto de que tiembla la pantalla y que sea gradual… más velocidad, menos velocidad»). El TEMBLOR del clip:
   intensidad 0-100 (100 = un 5 % del lado corto del lienzo, ~54 px en 1080) y velocidad en Hz, los dos con ◆. Tres senos
   que no se repiten a la vista por eje; crece un poco (1 + 2·A/lado) para que no se vean bordes. La MISMA fórmula en
   clon/random_editor.py (_temblor_xy): si cambias una, cambia la otra. */
export function temblorEn(c, tRel, W, H) {
  const A = valorEn(c, "fx_temblor", tRel) / 100 * 0.05 * Math.min(W, H);
  if(!(A > 1e-6)) return null;
  const w = 2 * Math.PI * valorEn(c, "fx_temblor_vel", tRel) * tRel;
  const nx = (Math.sin(w) + 0.6 * Math.sin(1.73 * w + 1.3) + 0.35 * Math.sin(2.91 * w + 2.1)) / 1.95;
  const ny = (Math.sin(1.13 * w + 0.7) + 0.6 * Math.sin(2.07 * w + 2.4) + 0.35 * Math.sin(3.31 * w + 4.0)) / 1.95;
  return { dx: A * nx, dy: A * ny, s: 1 + 2 * A / Math.min(W, H) };
}
export function valorEn(c, prop, tRel) {
  // (16-12) también los EFECTOS con fotogramas clave: «fx_desenfoque», «fx_nitidez»… (su valor fijo, en c.fx)
  const base = prop.startsWith("fx_") ? ((c.fx || {})[prop.slice(3)] ?? FX_DEF[prop.slice(3)] ?? 0) : (c.transform || {})[prop] ?? TRANS0[prop];
  const kf = ((c.kf || {})[prop] || []).slice().sort((a,b)=>a[0]-b[0]);
  if(!kf.length) return base;
  if(tRel <= kf[0][0]) return kf[0][1];
  for(let i = 1; i < kf.length; i++){
    const [ta, va] = kf[i-1], [tb, vb, curva] = kf[i];
    if(tRel <= tb){ const u = tb > ta ? (tRel - ta) / (tb - ta) : 1; return va + (vb - va) * (CURVAS[curva] || CURVAS.lineal)(u); }
  }
  return kf[kf.length-1][1];
}
export const transformado = c => !!(c.kf && Object.values(c.kf).some(x=>x && x.length)) || Object.entries(c.transform || {}).some(([k, v])=>v !== TRANS0[k]);
export const fin = c => qf(c.en + largo(c));
export const LIENZOS = { vertical:[1080,1920,"9:16"], horizontal:[1920,1080,"16:9"] };

// (16-12, él: «que en cada línea temporal se pueda elegir la resolución y los FPS; por defecto vertical 1080 a 60») el lienzo
// de edición es siempre el de 1080; `resolucion` (lado corto) solo cambia el tamaño del vídeo exportado
export const RESOLUCIONES = [[720, "720p"], [1080, "1080p"], [1440, "1440p (2K)"], [2160, "2160p (4K)"]];
export const FPS_OPCIONES = [24, 25, 30, 50, 60];
export const nuevoProyecto = () => ({ nombre:"", formato:"vertical", ancho:1080, alto:1920, fps:60, resolucion:1080, marcadores:[], pistas:[
  { id:"v1", tipo:"video", nombre:"Principal", clips:[] },
  { id:"a1", tipo:"audio", nombre:"Audio 1", clips:[] },
]});

// la principal se cierra sola: cada clip empieza donde acaba el anterior (en su orden)
export const cerrar = pista => {
  if(pista.id!=="v1") return pista;
  let f = 0;                                  // (16/11: se encadena en fotogramas enteros; nunca se acumula error)
  return { ...pista, clips: [...pista.clips].sort((a,b)=>a.en-b.en).map(c=>{ const t = f / FPS; const n = c.en===t ? c : {...c, en:t}; f += Math.round(largo(c) * FPS); return n; }) };
};

/* (16/11, fase 2) la REJILLA: cada clip empieza en un fotograma exacto y dura fotogramas enteros (su «hasta» se ajusta,
   y nunca pasa del final del archivo); los puntos clave caen en fotogramas y la portada también. Se aplica al abrir el
   proyecto y en cada cambio. Devuelve el mismo objeto si ya estaba todo en su sitio. */
export function rejilla(p) {
  const fps = p.fps || 30; fijarFps(fps);
  const q = x => Math.round(x * fps) / fps;
  let algo = false;
  const kfRejilla = kf => {
    if(!kf) return kf;
    let c = false; const out = {};
    for(const [prop, arr] of Object.entries(kf)){
      if(!Array.isArray(arr)){ out[prop] = arr; continue; }
      const n = arr.map(k => { const t = q(k[0]); if(t === k[0]) return k; c = true; return [t, ...k.slice(1)]; });
      out[prop] = n;
    }
    return c ? out : kf;
  };
  const pistas = (p.pistas || []).map(pi => {
    let cambio = false;
    const clips = (pi.clips || []).map(c => {
      const v = vel(c), en = Math.max(0, q(c.en));
      const bruto = (c.hasta - c.desde) / v;
      let nf = Math.max(1, Math.round(bruto * fps));
      let hasta = c.desde + (nf / fps) * v;
      if(c.dur_src && c.dur_src < 1e8 && hasta > c.dur_src + 1e-6 && nf > 1){ nf--; hasta = c.desde + (nf / fps) * v; }
      if(Math.abs(hasta - c.hasta) < 1e-9) hasta = c.hasta;
      const kf = kfRejilla(c.kf);
      if(en === c.en && hasta === c.hasta && kf === c.kf) return c;
      cambio = true;
      return { ...c, en, hasta, ...(kf !== c.kf ? { kf } : {}) };
    });
    // dos clips que iban pegados y, al redondear cada uno, se pisan UN fotograma: el de delante acaba donde empieza el
    // siguiente (los solapes de verdad, de más de un fotograma, no se tocan; 22-12: también en los subtítulos)
    if(clips.length > 1){
      const orden = clips.map((c, i) => [c, i]).sort((a, b) => a[0].en - b[0].en);
      for(let j = 0; j + 1 < orden.length; j++){
        const [a, ia] = orden[j], b = orden[j + 1][0];
        const fa = Math.round(a.en * fps), fb = Math.round(b.en * fps), nfa = Math.round((a.hasta - a.desde) / vel(a) * fps);
        if(fa + nfa === fb + 1 && nfa > 1){
          const n = { ...a, hasta: a.desde + ((nfa - 1) / fps) * vel(a) };
          clips[ia] = n; orden[j][0] = n; cambio = true;
        }
      }
    }
    if(!cambio) return pi;
    algo = true; return { ...pi, clips };
  });
  const portada = p.portada != null ? q(p.portada) : p.portada;
  if(!algo && portada === p.portada) return p;
  return { ...p, pistas: algo ? pistas : p.pistas, ...(portada !== p.portada ? { portada } : {}) };
}
// 28/10, él: "poder mover los clips del timeline a mi libre albedrío, no que se queden pegados": la principal
// solo se cierra sola con `magnetica` (el botón de la barra); si no, cada clip se queda donde se suelta
export const ordenar = p => p.magnetica ? { ...p, pistas: p.pistas.map(cerrar) } : p;
// con la principal libre, un clip que caería encima de otro se va al final de la pista
export const sinPisar = (pi, c) => solapa(pi, c.en, largo(c), c.id) ? {...c, en: Math.max(0, ...pi.clips.filter(x=>x.id!==c.id).map(fin))} : c;
export const solapa = (pi, en, d, ignorar) => pi.clips.some(x=>x.id!==ignorar && en < fin(x) - 1e-6 && en + d > x.en + 1e-6);
export const total = p => Math.max(0, ...p.pistas.flatMap(pi=>pi.clips.map(fin)));
export const todos = p => p.pistas.flatMap(pi=>pi.clips.map(c=>({...c, pista:pi.id})));
export const cuantiza = (t, fps) => Math.round(t * fps) / fps;          // los cortes caen en un fotograma exacto
export const puntosDeCorte = p => [...new Set([0, ...p.pistas.flatMap(pi=>pi.clips.flatMap(c=>[c.en, fin(c)])), ...(p.marcadores||[]).map(m=>typeof m === "number" ? m : m.t)])].sort((a,b)=>a-b);

export const nuevaPistaAudio = ps => ({ id:"a"+uid(), tipo:"audio", nombre:"Audio "+(ps.filter(x=>x.tipo==="audio").length+1), clips:[] });
// 28/10: las pistas de TEXTO van ENCIMA de la principal (como en CapCut): la primera de la lista es la de arriba
// 31/10 (v3.19): pistas de VÍDEO superpuestas (como las de CapCut): encima de la principal, con lo mismo
// que ella (transformar, color, máscara, velocidad); para máscaras, efectos y vídeo dentro de vídeo
export const nuevaPistaVideo = ps => ({ id:"v"+uid(), tipo:"video", nombre:"Vídeo "+(ps.filter(x=>x.tipo==="video").length+1), clips:[] });
export const IMAGEN = /\.(png|jpe?g|webp|gif|bmp)$/i;
export const nuevaPistaTexto = ps => ({ id:"t"+uid(), tipo:"texto", nombre:"Texto "+(ps.filter(x=>x.tipo==="texto").length+1), clips:[] });

// mete un clip donde quepa (en la pista pedida, en otra libre del mismo tipo o en una nueva)
export function colocar(ps, c, preferida, tipo="audio") {
  const libre = ps.find(x=>x.id===preferida && x.tipo===tipo && !x.bloqueada && !solapa(x, c.en, largo(c)))
    || ps.find(x=>x.tipo===tipo && !x.bloqueada && !(tipo === "video" && x.id === "v1") && !solapa(x, c.en, largo(c)));
  if(libre) return ps.map(x=>x.id!==libre.id ? x : {...x, clips:[...x.clips, c]});
  if(tipo === "texto"){ const n = nuevaPistaTexto(ps); const i = ps.findIndex(x=>x.tipo==="texto"); return i < 0 ? [{...n, clips:[c]}, ...ps] : [...ps.slice(0, i), {...n, clips:[c]}, ...ps.slice(i)]; }
  // 31/10: sin sitio en los subtítulos, otra pista de SUBTÍTULOS con su plantilla (antes caía en una de audio)
  if(tipo === "subtitulos"){
    const ref = ps.find(x=>x.id===preferida) || ps.find(x=>x.tipo==="subtitulos") || {};
    const n = { id:"s"+uid(), tipo:"subtitulos", nombre:"Subtítulos", plantilla:ref.plantilla, estilo:ref.estilo || {}, clips:[c] };
    const i = ps.findIndex(x=>x.tipo==="subtitulos"); return i < 0 ? [n, ...ps] : [...ps.slice(0, i), n, ...ps.slice(i)];
  }
  // (8/11, fallo: un clip de una pista SUPERPUESTA pegado sin sitio caía en la principal) → una superpuesta nueva encima
  // (17-12, él: «si no está libre, uno por ENCIMA, no por debajo») encima de todas las de vídeo
  if(tipo === "video" && preferida && preferida !== "v1"){ const n = nuevaPistaVideo(ps), i = Math.max(0, ps.findIndex(x=>x.tipo==="video")); return [...ps.slice(0, i), {...n, clips:[c]}, ...ps.slice(i)]; }
  if(tipo === "video") return ps.map(x=>x.id!=="v1" ? x : {...x, clips:[...x.clips, sinPisar(x, c)]});
  return [...ps, {...nuevaPistaAudio(ps), clips:[c]}];
}
export const colocarAudio = (ps, c, preferida) => colocar(ps, c, preferida, "audio");

/* un TEXTO de la línea de tiempo. `desde` empieza en 1000 (virtual) para que su principio se pueda
   alargar hacia atrás igual que el final; lo que dura es hasta - desde */
export const TEXTO0 = 1000;

/* 28/10: la pista de SUBTÍTULOS (una; justo encima de la principal, debajo de los textos). Sus tarjetas
   llevan `palabras` [[a, b, w]] relativas a su inicio; la pista, su `plantilla` y sus cambios de `estilo` */
export function ponerSubtitulos(p, clips, plantilla, estilo) {
  const prev = p.pistas.find(x=>x.tipo==="subtitulos");
  const pista = { id: prev ? prev.id : "s"+uid(), tipo:"subtitulos", nombre:"Subtítulos", plantilla, estilo: estilo ?? ((prev && prev.estilo) || {}), clips };
  // (15-12, él: «los subtítulos se han creado entre el V1 y el V2; siempre tienen que ir arriba del todo») la pista de
  // subtítulos, la PRIMERA de la línea de tiempo (antes iba justo encima de la principal, aunque hubiera capas encima)
  if(prev) return subsArriba({...p, pistas: p.pistas.map(x=>x.id===prev.id ? {...x, ...pista} : x)});
  return {...p, pistas: [pista, ...p.pistas]};
}
export const subsArriba = p => { const s = p.pistas.filter(x=>x.tipo==="subtitulos");
  return !s.length || p.pistas.slice(0, s.length).every(x=>x.tipo==="subtitulos") ? p : {...p, pistas: [...s, ...p.pistas.filter(x=>x.tipo!=="subtitulos")]}; };
// el texto de una tarjeta cambiado a mano: si tiene las mismas palabras, conservan su tiempo; si no, se reparten
export function retextoTarjeta(c, texto) {
  const ws = texto.split(/\s+/).filter(Boolean), viejas = c.palabras || [], dur = largo(c);
  const palabras = ws.length === viejas.length ? viejas.map((p, k)=>p.length > 3 ? [p[0], p[1], ws[k], p[3]] : [p[0], p[1], ws[k]])   // (v3.40: con su color)
    : ws.map((w, k)=>[+(dur * k / ws.length).toFixed(3), +(dur * (k + 1) / ws.length).toFixed(3), w]);
  return {...c, texto, nombre: texto, palabras};
}
export const nuevoTexto = (texto, estilo, en, dur, plantilla) => ({ id:uid(), tipo:"texto", texto, nombre:texto, estilo:{...estilo},
  plantilla: plantilla || null, desde:TEXTO0, hasta:TEXTO0 + dur, dur_src:1e9, en, vol:1, silencio:false });

/* 8/11 (fallos): al partir un clip, cada trozo se queda con sus fotogramas clave Y el valor que había justo en el corte
   (antes, un zoom partido por la mitad saltaba), y una tarjeta de subtítulos con SUS palabras (antes se repetían) */
export function kfTramo(c, desde, hasta) {
  if(!c.kf) return c.kf;
  return Object.fromEntries(Object.entries(c.kf).map(([pr, l])=>{
    l = (l || []).slice().sort((a,b)=>a[0]-b[0]);
    if(!l.length) return [pr, l];
    const val = t => pr === "vol" ? volEn(c, t) : valorEn(c, pr, t);
    const dentro = l.filter(x=>x[0] >= desde && x[0] <= hasta).map(x=>[+(x[0] - desde).toFixed(4), x[1], x[2]]);
    if(!dentro.length || dentro[0][0] > 1e-4) dentro.unshift([0, val(desde), "lineal"]);
    if(hasta < 1e8 && dentro[dentro.length - 1][0] < hasta - desde - 1e-4) dentro.push([+(hasta - desde).toFixed(4), val(hasta), (l.find(x=>x[0] > hasta) || [])[2] || "lineal"]);
    return [pr, dentro];
  }));
}
export const palabrasDe = (c, desde, hasta) => !c.palabras ? {} : (()=>{
  const ws = c.palabras.filter(w=>{ const m = (w[0] + w[1]) / 2; return m >= desde && m < hasta; }).map(w=>{ const n = [+(Math.max(0, w[0] - desde)).toFixed(3), +(Math.min(hasta, w[1]) - desde).toFixed(3), w[2]]; if(w.length > 3) n.push(w[3]); return n; });
  return { palabras: ws, texto: ws.map(w=>w[2]).join(" ") || c.texto };
})();

// dividir en `t` los clips con esos ids (17-12: y los que van ENLAZADOS con ellos; los trozos de la derecha quedan
// enlazados entre sí con un enlace nuevo, como los de la izquierda con el de siempre)
export const dividir = (p, ids, t) => { ids = conEnlazados(p, ids); const enl2 = new Map();
  const nuevoEnl = e => e ? (enl2.get(e) || enl2.set(e, uid()).get(e)) : e;
  return {...p, pistas: p.pistas.map(pi=>({...pi, clips: pi.clips.flatMap(c=>{
  if(!ids.has(c.id) || t <= c.en + 0.01 || t >= fin(c) - 0.01) return [c];
  const k = local(c, t), dt = t - c.en;
  // (los fotogramas clave se reparten: cada mitad se queda con los suyos, en su tiempo)
  const kfDe = (desde, hasta) => kfTramo(c, desde, hasta);
  const d = {...c, id:uid(), desde:k, en:t, fade_in:0, kf: kfDe(dt, 1e9), ...palabrasDe(c, dt, 1e9)};
  if(c.enlace) d.enlace = nuevoEnl(c.enlace);
  return [{...c, hasta:k, fade_out:0, kf: kfDe(0, dt), ...palabrasDe(c, 0, dt)}, d];
})}))}; };

// borrar a la izquierda (Q) o a la derecha (W) del cabezal
// (17-12, él: «he hecho un corte con la Q… no lo corta bien los dos juntos»): de cada grupo ENLAZADO se recorta uno solo
// (el de la principal si está) y los demás le copian el cambio. Antes se recortaban los dos por separado: el de la
// principal magnética se queda en su sitio y cierra el hueco, pero el de encima saltaba al cabezal y se desalineaban.
export const borrarLado = (p, ids, t, izq) => { ids = unoPorEnlace(p, ids);
  return {...p, pistas: p.pistas.map(pi=>({...pi, clips: pi.clips.map(c=>{
  if(!ids.has(c.id) || t <= c.en + 0.01 || t >= fin(c) - 0.01) return c;
  const k = local(c, t);
  const dt = t - c.en;
  return izq ? {...c, desde:k, en: pi.id==="v1" && p.magnetica ? c.en : t, kf: kfTramo(c, dt, 1e9), ...palabrasDe(c, dt, 1e9)}
             : {...c, hasta:k, kf: kfTramo(c, 0, dt), ...palabrasDe(c, 0, dt)};
})}))}; };

export const eliminar = (p, ids) => ({...p, pistas: p.pistas.map(pi=> pi.bloqueada ? pi : {...pi, clips: pi.clips.filter(c=>!ids.has(c.id))})});

// pegar (o duplicar) en la línea: en la principal detrás del clip que pisa el cabezal; en audio, donde quepa
export function pegar(p, cs, t, trasCadaUno) {
  let ps = p.pistas;
  // (22-12) la copia de un clip enlazado va pegada a la de su pareja: primero las de la principal y las demás, en su sitio
  const sitioDe = new Map();
  cs = [...cs].sort((a, b)=>(b.pista === "v1") - (a.pista === "v1"));
  const base = Math.min(...cs.map(c=>c.en)), nuevos = [];
  const enl2 = new Map();                 // (17-12) las copias se enlazan entre ellas, nunca con los originales
  cs.forEach((c, k)=>{
    const n = {...c, id:uid()}; delete n.pista; nuevos.push(n.id);
    if(n.enlace) n.enlace = enl2.get(c.enlace) || enl2.set(c.enlace, uid()).get(c.enlace);
    if(c.pista==="v1"){
      const pi = ps.find(x=>x.id==="v1");
      const cubre = pi.clips.find(x=>t > x.en && t < fin(x));
      const pos = trasCadaUno ? fin(c) : (cubre ? fin(cubre) : t);
      if(p.magnetica) n.en = pos - 0.0005 + k * 0.00001;
      else { n.en = trasCadaUno ? fin(c) : t + (c.en - base); Object.assign(n, sinPisar(ps.find(x=>x.id==="v1"), n)); }
      ps = ps.map(x=>x.id!=="v1" ? x : {...x, clips:[...x.clips, n]});
      if(n.enlace) sitioDe.set(n.enlace, [p.magnetica ? pos : n.en, c.en]);
    } else if(n.enlace && sitioDe.has(n.enlace) && ps.some(x=>x.id === c.pista && !x.bloqueada)){
      const [en, en0] = sitioDe.get(n.enlace); n.en = Math.max(0, qf(en + (c.en - en0)));
      ps = ps.map(x=>x.id !== c.pista ? x : {...x, clips:[...x.clips, n]});      // (si pisa a otro, ese aún se tiene que correr con la principal)
    } else {
      n.en = trasCadaUno ? fin(c) : t + (c.en - base);
      ps = colocar(ps, n, c.pista, (p.pistas.find(x=>x.id===c.pista) || {}).tipo || (n.tipo === "texto" ? "texto" : n.tipo === "sub" ? "subtitulos" : "audio"));
    }
  });
  return [{...p, pistas: ps}, nuevos];
}

// separar el sonido de un clip de vídeo a una pista de audio (el vídeo se queda mudo), como CapCut
export function extraerAudio(p, ids) {
  let ps = p.pistas;
  todos(p).filter(c=>ids.has(c.id) && c.pista==="v1" && !c.silencio).forEach(c=>{
    const e = c.enlace || uid();          // (17-12) el audio sacado va enlazado a su vídeo, como en Premiere
    const a = {...c, id:uid(), mini:undefined, enlace: e}; delete a.pista;
    ps = ps.map(x=>x.id!=="v1" ? x : {...x, clips: x.clips.map(y=>y.id===c.id ? {...y, silencio:true, enlace: e} : y)});
    ps = colocarAudio(ps, a, null);
  });
  return {...p, pistas: ps};
}

// quitar el aire: fuera de la principal los silencios (en tiempo del archivo) de cada clip
/* 22-12: antes partía a mano SOLO los clips de la principal: con la cámara enlazada (RDeRandom) todos los trozos se
   quedaban con el mismo enlace y la cámara perdía los suyos, y un efecto de sonido encima de la segunda mitad de un clip
   no se corría. Ahora cada silencio es un tramo que se quita de la línea de tiempo (quitarTramos): todo va junto. */
export function quitarAire(p, aires, mover = true) {
  const v1 = p.pistas.find(x=>x.id==="v1"); if(!v1 || v1.bloqueada) return [p, 0];
  fijarFps(p.fps || 30);
  const MIN = 0.05, rangos = [];
  v1.clips.forEach(c=>{
    if(!c.ruta || c.imagen) return;
    const ini = c.en, final = fin(c);
    (aires[c.ruta] || []).forEach(([a, b])=>{
      let x = c.en + (Math.max(a, c.desde) - c.desde) / vel(c), y = c.en + (Math.min(b, c.hasta) - c.desde) / vel(c);
      if(!(y > x)) return;
      x = x - ini < MIN ? ini : Math.ceil(x * FPS - 1e-6) / FPS;              // (un resto de menos de 0,05 s se va con el silencio)
      y = final - y < MIN ? final : Math.floor(y * FPS + 1e-6) / FPS;
      if(y - x > MIN) rangos.push([x, y]);
    });
  });
  if(!rangos.length) return [p, 0];
  return [quitarTramos(p, rangos, { subs: false, mover }), rangos.length];
}

// el volumen de un clip en un instante (con sus fundidos), para la previsualización
/* (5/11, él: "que se puedan poner puntos para animar o distribuir las características como yo quiera, por ejemplo una
   parte en la que quiero bajar la música y otra en la que la quiero subir"): el volumen también con puntos clave,
   kf.vol = [[segundo desde el principio del clip, volumen, curva]] (como los de transformar) */
export function volEn(c, tRel) {
  const kf = ((c.kf || {}).vol || []).slice().sort((a,b)=>a[0]-b[0]);
  if(!kf.length) return c.vol ?? 1;
  if(tRel <= kf[0][0]) return kf[0][1];
  for(let i = 1; i < kf.length; i++){
    const [ta, va] = kf[i-1], [tb, vb, curva] = kf[i];
    if(tRel <= tb){ const u = tb > ta ? (tRel - ta) / (tb - ta) : 1; return va + (vb - va) * (CURVAS[curva] || CURVAS.lineal)(u); }
  }
  return kf[kf.length-1][1];
}
export function volumenEn(c, t, pistaMuda) {
  if(c.silencio || pistaMuda) return 0;
  const d = t - c.en, L = largo(c);
  let v = volEn(c, d);
  if(c.fade_in > 0 && d < c.fade_in) v *= Math.max(0, d / c.fade_in);
  if(c.fade_out > 0 && L - d < c.fade_out) v *= Math.max(0, (L - d) / c.fade_out);
  return Math.max(0, Math.min(4, v));       // (8/11: hasta +6 dB; 16-12: hasta +12 dB, para subir una voz mejorada o igualada)
}

// tiempos: m:ss:ff (fotogramas) y m:ss
export const tc = (t, fps=30) => { t = Math.max(0, t||0); const f = Math.round(t*fps), ff = f % fps, s = Math.floor(f / fps);
  return Math.floor(s/60) + ":" + String(s%60).padStart(2,"0") + ":" + String(ff).padStart(2,"0"); };
export const corto = t => { t = Math.max(0, Math.round(t||0)); return Math.floor(t/60) + ":" + String(t%60).padStart(2,"0"); };
// el contador grande, como Premiere/CapCut PC: hh:mm:ss:ff
export const tcLargo = (t, fps=30) => { t = Math.max(0, t||0); const f = Math.round(t*fps), s = Math.floor(f / fps), d = n => String(n).padStart(2,"0");
  return d(Math.floor(s/3600)) + ":" + d(Math.floor(s/60)%60) + ":" + d(s%60) + ":" + d(f % fps); };

/* 8/11 (él: «las propiedades de los textos mostrando el audio, los SFX apilados, el título apilado»): al ABRIR un
   proyecto se ponen en orden (los que monta la IA o vienen de fuera): cada clip lleva el tipo de su pista (los textos,
   su tramo virtual desde TEXTO0) y en una pista nunca hay dos clips a la vez: lo que se pisa va a otra pista del mismo
   tipo (las de vídeo y texto, ENCIMA, para que se siga viendo igual). La principal no se toca. */
/* 30-11 (4.26, él: «antes las pistas vacías se eliminaban solas y eso me encanta»): una pista que se queda VACÍA tras un
   cambio (se le quitó o movió lo último) desaparece. Nunca la principal ni una bloqueada, y siempre queda una de audio
   (para soltar música). Con `todas`, también las que ya estaban vacías (al abrir un proyecto). Las pistas nuevas que se
   añaden a mano (vacías desde el principio) se quedan hasta que se usen y se vacíen. */
export function quitarVaciadas(antes, despues, todas = false) {
  const tenia = new Map((antes ? antes.pistas : []).map(x=>[x.id, x.clips.length]));
  let audios = despues.pistas.filter(x=>x.tipo==="audio").length;
  const ps = despues.pistas.filter(pi=>{
    if(pi.clips.length || pi.id==="v1" || pi.bloqueada) return true;
    if(!todas && !(tenia.get(pi.id) > 0)) return true;
    if(pi.tipo==="audio"){ if(audios <= 1) return true; audios--; }
    return false;
  });
  return ps.length === despues.pistas.length ? despues : {...despues, pistas: ps};
}

/* 30-11 (4.27, él: «en cada pista un botón para seleccionarla como pista principal»): la principal es la de id "v1" en
   todo el editor, el exportado y los subtítulos; elegir otra = cambiarles el id (la elegida pasa a "v1" y la de antes a uno
   nuevo). El orden de las capas no cambia; si la principal es magnética, sus clips se juntan. */
export function hacerPrincipal(p, id) {
  const nueva = p.pistas.find(x=>x.id===id);
  if(!nueva || nueva.tipo !== "video" || id === "v1") return p;
  const otro = "v" + uid();
  const pistas = p.pistas.map(x=>x.id==="v1" ? {...x, id: otro, nombre: x.nombre === "Principal" ? "Vídeo" : x.nombre}
    : x.id===id ? {...x, id: "v1", nombre: "Principal"} : x)
    .filter(x=>!(x.id===otro && !x.clips.length && !x.bloqueada));        // (la principal de antes, si estaba vacía, sobra)
  const r = {...p, pistas};
  if(p.subs_pista === id) delete r.subs_pista;           // (la que se escuchaba ahora es la principal)
  return r;
}

/* 17-12 (él: «muchos clips estaban por encima, en canales separados, porque no cuadraban los cortes: un frame más largo y
   no cabía… si no lo he movido, no se tiene que ir para arriba en ningún caso»). Un ROCE (dos clips de la misma pista que
   se pisan 0,1 s o menos) no es un solape: el de delante se acorta lo que pisa y los dos se quedan en su pista. */
export const ROCE = 0.1;
export function quitarRoces(clips, fps) {
  const tol = 0.5 / (fps || 30), f1 = 1 / (fps || 30);
  const cs = [...clips].sort((a, b)=>a.en - b.en);
  let algo = false;
  for(let i = 0; i + 1 < cs.length; i++){
    const a = cs[i], b = cs[i + 1], ov = fin(a) - b.en;
    if(ov > tol && ov <= ROCE + 1e-6 && largo(a) - ov >= f1 && a.tipo !== "sub"){
      cs[i] = {...a, hasta: +(a.hasta - ov * vel(a)).toFixed(4)}; algo = true;
    }
  }
  return algo ? cs : clips;
}
/* 22-12: al quitar un trozo del vídeo, un rótulo se corría hasta montarse en el de delante y se iba a una pista nueva. El
   de delante termina donde empieza el siguiente (si le queda al menos 0,3 s): como los cortaría él. */
function acortarTextos(clips, pi, fps) {
  if(pi.tipo !== "texto") return clips;
  const cs = [...clips].sort((a, b)=>a.en - b.en); let algo = false;
  for(let i = 0; i + 1 < cs.length; i++){ const a = cs[i], b = cs[i + 1];
    if(fin(a) - b.en > 0.5 / (fps || 30) && b.en - a.en >= 0.3){ cs[i] = {...a, hasta: +(a.desde + (b.en - a.en) * vel(a)).toFixed(4)}; algo = true; } }
  return algo ? cs : clips;
}
export function normalizar(p, limpiarSubs = true) {
  /* (16-12, él: «sigue pasando esto de que se mueven los canales») al ABRIR un proyecto esto iba antes que la rejilla, con
     los fps del proyecto anterior (30 al arrancar): un proyecto a 60 redondeaba mal los largos, unos clips «pisaban» a sus
     vecinos y se iban a una pista nueva («Vídeo 2 2»). Ahora, con los fps de ESTE proyecto. */
  fijarFps(p.fps || 30);
  const out = [], usados = new Set((p.pistas || []).map(x=>x.id));
  for(const pi of p.pistas || []){
    const clips = (pi.clips || []).map(c=>{
      if(pi.tipo === "texto" && c.tipo !== "texto" && c.tipo !== "contador"){ const d = c.desde < TEXTO0 / 2 ? TEXTO0 - c.desde : 0; return {...c, tipo:"texto", desde:c.desde + d, hasta:c.hasta + d, dur_src:1e9}; }
      if(pi.tipo === "subtitulos" && !c.tipo) c = {...c, tipo:"sub"};
      // (22-12) una tarjeta que empezaba ANTES del segundo 0 (el montaje las hacía así) se corría entera al 0 y salía tarde
      if(pi.tipo === "subtitulos" && c.en < 0 && fin(c) > 0){ const d = -c.en;
        c = {...c, en: 0, hasta: +(c.hasta - d * vel(c)).toFixed(4), ...(c.palabras ? {palabras: c.palabras.map(w=>[+Math.max(0, w[0] - d).toFixed(3), +Math.max(0.02, w[1] - d).toFixed(3), ...w.slice(2)])} : {})}; }
      return c;
    });
    if(pi.id === "v1"){ out.push({...pi, clips}); continue; }
    if(pi.tipo === "subtitulos"){
      // (las tarjetas de 0,1 s sueltas se juntan con la de antes, con sus palabras: no se pierde nada)
      const cs = [];
      [...clips].sort((a,b)=>a.en-b.en).forEach(c=>{
        const ant = cs[cs.length - 1];
        if(limpiarSubs && ant && largo(c) <= 0.12){
          const d = c.en - ant.en, ws = [...(ant.palabras || []), ...(c.palabras || []).map(w=>[+(w[0] + d).toFixed(3), +(w[1] + d).toFixed(3), ...w.slice(2)])];
          cs[cs.length - 1] = {...ant, hasta: +(ant.desde + Math.max(largo(ant), fin(c) - ant.en) * vel(ant)).toFixed(4), palabras: ws, texto: ws.map(w=>w[2]).join(" ") || ant.texto};
        } else cs.push(c);
      });
      out.push({...pi, clips: cs.map((c, k)=>{ const sig = cs[k + 1]; return sig && fin(c) > sig.en + 1e-6 ? {...c, hasta: +(c.desde + (sig.en - c.en) * vel(c)).toFixed(4)} : c; })});
      continue;
    }
    const carriles = [];
    [...quitarRoces(clips, p.fps)].sort((a,b)=>a.en-b.en).forEach(c=>{
      const tol = 0.5 / (p.fps || 30);           // (15-12: un solape de milésimas no es un solape; 17-12: ni un roce)
      let l = carriles.find(l=>l.every(x=>c.en >= fin(x) - tol || fin(c) <= x.en + tol));
      if(!l){ l = []; carriles.push(l); }
      l.push(c);
    });
    if(carriles.length <= 1){ out.push({...pi, clips}); continue; }
    const idNuevo = k => { let id = pi.id + "_" + k; while(usados.has(id)) id += "b"; usados.add(id); return id; };     // (fijos: no cambian en cada arrastre)
    const nuevas = carriles.map((l, k)=>k === 0 ? {...pi, clips:l} : {...pi, id:idNuevo(k), nombre:(pi.nombre || "") + " " + (k + 1), clips:l});
    out.push(...(pi.tipo === "video" || pi.tipo === "texto" ? nuevas.reverse() : nuevas));
  }
  return {...p, pistas: out};
}

// 8/11 (Premiere «Ripple Delete», Final Cut, CapCut): borrar lo elegido Y cerrar el hueco que deja en su pista
export function borrarCerrando(p, ids) {
  return {...p, pistas: p.pistas.map(pi=>{
    if(pi.bloqueada) return pi;
    const quitados = pi.clips.filter(c=>ids.has(c.id));
    if(!quitados.length) return pi;
    const resto = pi.clips.filter(c=>!ids.has(c.id));
    return {...pi, clips: resto.map(c=>{ const antes = quitados.filter(q=>fin(q) <= c.en + 1e-6).reduce((s, q)=>s + largo(q), 0); return antes ? {...c, en: Math.max(0, +(c.en - antes).toFixed(4))} : c; })};
  })};
}
// 8/11 (CapCut «Cerrar huecos», Premiere «Close Gap»): en las pistas elegidas (o todas) cada clip se pega al anterior
export function cerrarHuecos(p, pistasIds) {
  return {...p, pistas: p.pistas.map(pi=>{
    if(pi.bloqueada || (pistasIds && !pistasIds.has(pi.id)) || !pi.clips.length) return pi;
    let t = pi.id === "v1" ? 0 : Math.min(...pi.clips.map(c=>c.en));
    return {...pi, clips: [...pi.clips].sort((a,b)=>a.en-b.en).map(c=>{ const n = Math.abs(c.en - t) < 1e-6 ? c : {...c, en: +t.toFixed(4)}; t = fin(n); return n; })};
  })};
}
// 8/11 (Premiere «Track Select Forward», tecla A): todo lo que empieza a partir de `t`, en todas las pistas sin bloquear
export const desdeAqui = (p, t) => new Set(p.pistas.filter(pi=>!pi.bloqueada && !(pi.id==="v1" && p.magnetica)).flatMap(pi=>pi.clips.filter(c=>c.en >= t - 1e-6).map(c=>c.id)));

/* ===== 8/11 · fase 2 ===== */
// los marcadores pueden ser un número (los de antes) o { t, nombre, color }
export const mt = m => typeof m === "number" ? m : (m && m.t) || 0;

/* CLIPS CONECTADOS (Final Cut): si un clip de la principal se mueve, lo que empieza encima de él en las demás pistas
   (SFX, textos, fichas, subtítulos, planos) se mueve con él. Se compara el antes y el después de un cambio: solo se
   corre lo que el cambio NO ha movido ya.
   29-12 (él: «los títulos no se quedan pegados a la pista principal»). Con la principal MAGNÉTICA, quitarle el principio a
   un clip corre su contenido pero no su «en» (el hueco se cierra), y aquí se daba por quieto: lo de encima no le seguía.
   Y un título recortado A LA VEZ que el vídeo (los dos elegidos y Q) contaba como movido a mano y se quedaba en el hueco. */
export function conectar(antes, despues) {
  const pa = antes.pistas.find(x=>x.id==="v1"), pd = despues.pistas.find(x=>x.id==="v1");
  if(!pa || !pd || pa === pd) return despues;
  const nuevos = new Map(pd.clips.map(c=>[c.id, c]));
  // (lo que cuenta es dónde queda el CONTENIDO: con el mismo archivo, en − desde/velocidad; un rodillo o un recorte por
  // delante cambian «en» pero el contenido no se mueve, y lo de encima tampoco)
  const ancla = c => c.en - c.desde / vel(c);
  const mismo = (c, d) => d.ruta === c.ruta && vel(d) === vel(c);
  // [desde, hasta, cuánto se corre, sujeto]: `sujeto` = le han recortado el principio sin moverse del sitio (magnética); lo
  // que empieza con el clip sigue empezando con él, y lo que empezaba en el trozo quitado, también
  const deltas = pa.clips.map(c=>{ const d = nuevos.get(c.id); if(!d) return null;
    const quieto = Math.abs(d.en - c.en) < 1e-6;
    // (deslizar el contenido con Y cambia el principio y el final a la vez: eso no arrastra nada)
    if(quieto && !(despues.magnetica && mismo(c, d) && Math.abs(d.hasta - c.hasta) < Math.abs(d.desde - c.desde) / 2)) return null;
    const dd = mismo(c, d) ? ancla(d) - ancla(c) : d.en - c.en; return Math.abs(dd) > 1e-6 ? [c.en, fin(c), dd, quieto] : null; }).filter(Boolean);
  const acabar = finalConPrincipal(antes, pa, pd);
  if(!deltas.length) return acabar(despues);
  const eran = new Map(antes.pistas.flatMap(pi=>pi.id==="v1" ? [] : pi.clips.map(c=>[c.id, c])));
  let cambio = false;
  const r = {...despues, pistas: despues.pistas.map(pi=>pi.id==="v1" || pi.bloqueada ? pi : {...pi, clips: pi.clips.map(c=>{
    const o = eran.get(c.id);
    if(c.fuente && !despues.subs_libres) return c;           // (18-12: las tarjetas enlazadas a su voz van con su voz, no con la principal)
    // (movido por el propio cambio: nada; si solo se le ha recortado el principio, su contenido sigue donde estaba)
    if(!o || (Math.abs(o.en - c.en) > 1e-6 && !(vel(o) === vel(c) && Math.abs(ancla(o) - ancla(c)) < 1e-3))) return c;
    const d = deltas.find(([a, b])=>c.en >= a - 1e-6 && c.en < b - 1e-6);
    if(!d) return c;
    const en = qf(!d[3] ? Math.max(0, c.en + d[2]) : c.en < d[0] + 0.5 / FPS ? c.en : Math.max(d[0], c.en + d[2]));     // (15-12: en un fotograma exacto)
    if(Math.abs(en - c.en) < 1e-6) return c;
    cambio = true; return {...c, en};
  })})};
  // (si al correrse algo cae encima de otro de su pista, pasa a otra pista: nunca dos a la vez)
  return acabar(cambio ? recolocar(r, antes) : despues);
}
/* 29-12: un título que cabía en el vídeo no se queda colgando en negro cuando el vídeo se acorta: acaba con él. Solo si el
   último clip sigue en el montaje (cortar y pegar el último no le quita nada al título) y sin tocar lo que ya sobresalía. */
const finVideo = p => Math.max(0, ...p.pistas.filter(pi=>pi.tipo === "video").flatMap(pi=>pi.clips.map(fin)));
function finalConPrincipal(antes, pa, pd) {
  const ult = pa.clips.reduce((m, c)=>!m || fin(c) > fin(m) ? c : m, null);
  if(!ult || !pd.clips.some(c=>c.id === ult.id)) return q => q;
  const f0 = finVideo(antes), eran = new Map(antes.pistas.flatMap(pi=>pi.tipo === "texto" ? pi.clips.map(c=>[c.id, c]) : []));
  return q => {
    const f1 = finVideo(q); if(f1 > f0 - 1e-6) return q;
    const sobra = c => { const o = eran.get(c.id); return o && fin(o) <= f0 + 1e-6 && fin(c) > f1 + 1e-6 && c.en < f1 - 0.1; };
    if(!q.pistas.some(pi=>pi.tipo === "texto" && !pi.bloqueada && pi.clips.some(sobra))) return q;
    return {...q, pistas: q.pistas.map(pi=>pi.tipo !== "texto" || pi.bloqueada ? pi : {...pi, clips: pi.clips.map(c=>sobra(c) ? {...c, hasta: +(c.desde + (f1 - c.en) * vel(c)).toFixed(4)} : c)})};
  };
}
/** Lo que dura un texto predefinido al meterlo: lo suyo, sin pasar del final del vídeo (29-12: «Título Nuevo» se guardó con 230 s). */
export const durTexto = (p, t, dur) => { const queda = finVideo(p) - t; return queda > 0.1 ? Math.min(dur, queda) : dur; };

/* 18-12 (él: «que los subtítulos se adapten automáticamente a lo que dice la voz; si hay mucho lío y se va a hacer mal,
   prefiero que no»): cada tarjeta generada lleva `fuente` = {ruta, t (segundo del archivo donde empieza), v (velocidad)}.
   Tras cada cambio, la tarjeta se coloca donde suena hoy ese trozo de voz: si el clip se mueve, va con él; si se recorta,
   pierde las palabras que se quedan fuera (y si se parte y se separan las mitades, la tarjeta se parte también); si se
   borra la voz, se va. Exacto, sin volver a escuchar. Una tarjeta que tú mueves a mano se suelta (pierde su `fuente`) y
   se queda donde la pongas. Con `p.subs_libres` no se hace nada. */
const MARGEN_VOZ = 0.15;
export function seguirVoz(antes, p) {
  if(p.subs_libres) return p;
  const ps = p.pistas.find(x=>x.tipo==="subtitulos");
  if(!ps || !ps.clips.some(c=>c.fuente)) return p;
  const tol = 0.5 / (p.fps || 30);
  const porRuta = {};
  p.pistas.forEach(pi=>{ if(pi.tipo !== "video" && pi.tipo !== "audio") return; pi.clips.forEach(c=>{ if(c.ruta) (porRuta[c.ruta] = porRuta[c.ruta] || []).push(c); }); });
  const psA = antes && antes.pistas.find(x=>x.tipo==="subtitulos"), enA = new Map(psA ? psA.clips.map(c=>[c.id, c.en]) : []);
  // dónde suena hoy cada palabra de la tarjeta: [{c, a, b, w}] (en la línea de tiempo), agrupadas por el clip en que caen
  const colocar = card => {
    const f = card.fuente, cands = porRuta[f.ruta] || [];
    if(!cands.length) return [];
    const grupos = [];
    (card.palabras || []).forEach(w=>{
      const sa = f.t + w[0] * f.v, sb = f.t + w[1] * f.v, sm = (sa + sb) / 2;
      // el clip que contiene ese segundo del archivo (si hay varios, el que la deja más cerca de donde está ahora)
      let mejor = null, d0 = Infinity;
      // (con 0,15 s de margen: Whisper da a veces una palabra unas décimas antes o después del clip)
      for(const c of cands){ if(sm < c.desde - MARGEN_VOZ || sm >= c.hasta + MARGEN_VOZ) continue;
        const ta = c.en + (sa - c.desde) / vel(c), d = Math.abs(ta - (card.en + w[0])); if(d < d0){ d0 = d; mejor = c; } }
      if(!mejor) return;
      const v = vel(mejor), a = Math.max(0, mejor.en + (sa - mejor.desde) / v), b = mejor.en + (sb - mejor.desde) / v;
      const g = grupos[grupos.length - 1];
      if(g && g.c === mejor) g.ws.push([a, Math.max(a, b), ...w.slice(2)]); else grupos.push({ c: mejor, ws: [[a, Math.max(a, b), ...w.slice(2)]] });
    });
    return grupos;
  };
  let cambio = false;
  const nuevas = [];
  for(const card of ps.clips){
    if(!card.fuente){ nuevas.push(card); continue; }
    const grupos = colocar(card);
    const tocada = !enA.has(card.id) || Math.abs(enA.get(card.id) - card.en) > tol;   // (la movió este cambio: tú, al pegar, al arrastrar…)
    if(!grupos.length){ if(tocada){ const { fuente, ...r } = card; nuevas.push(r); cambio = true; } else cambio = true; continue; }   // (sin su voz: se va; si la acabas de poner tú, se queda suelta)
    const L = largo(card), todas = grupos.length === 1 && grupos[0].ws.length === (card.palabras || []).length;
    const f = card.fuente;
    if(todas){
      const c = grupos[0].c, v = vel(c), en = qf(Math.max(0, c.en + (f.t - c.desde) / v)), k = f.v / v;
      if(tocada && Math.abs(en - card.en) > tol){ const { fuente, ...r } = card; nuevas.push(r); cambio = true; continue; }   // (movida a mano: suelta)
      if(Math.abs(en - card.en) <= 1e-6 && Math.abs(k - 1) < 1e-6){ nuevas.push(card); continue; }
      const palabras = Math.abs(k - 1) < 1e-6 ? card.palabras : card.palabras.map(w=>[+(w[0] * k).toFixed(3), +(w[1] * k).toFixed(3), ...w.slice(2)]);
      nuevas.push({...card, en, hasta: +(card.desde + L * k * vel(card)).toFixed(4), palabras, fuente: {...f, v}}); cambio = true; continue;
    }
    // (recortada o partida) una tarjeta por cada trozo de voz, con sus palabras
    if(tocada){ const { fuente, ...r } = card; nuevas.push(r); cambio = true; continue; }
    grupos.forEach((g, i)=>{
      const c = g.c, v = vel(c), en = qf(Math.max(0, g.ws[0][0])), fn = Math.max(g.ws[g.ws.length - 1][1], en + 1 / (p.fps || 30));
      const palabras = g.ws.map(w=>[+(w[0] - en).toFixed(3), +(w[1] - en).toFixed(3), ...w.slice(2)]);
      const texto = palabras.map(w=>w[2]).join(" ");
      nuevas.push({...card, id: i ? card.id + "_" + i : card.id, en, hasta: +(card.desde + (fn - en) * vel(card)).toFixed(4), palabras, texto, nombre: texto,
        fuente: { ruta: f.ruta, t: +(c.desde + (en - c.en) * v).toFixed(4), v }});
    });
    cambio = true;
  }
  if(!cambio) return p;
  return {...p, pistas: p.pistas.map(pi=>pi === ps ? {...pi, clips: sinPisarSubs(nuevas, p.fps)} : pi)};       // (22-12: dos frases que se juntan al cortar no se montan)
}

/* 15-12 (él: «algunos clips del V2 se han ido para arriba y han creado un V3, pero si lo bajo caben perfectos; yo no he hecho
   eso, se ha hecho solo»). Dos fallos: (1) los clips conectados se corrían una cantidad que no caía en un fotograma y se
   pisaban MILÉSIMAS con el de al lado; (2) al pisarse, `normalizar` creaba una pista nueva. Ahora un solape de menos de
   medio fotograma no cuenta, se mueve a otra pista SOLO el que se ha corrido (no el que estaba quieto), primero a una pista
   que ya existe y tenga sitio (la más cercana), y solo si no cabe en ninguna se crea una. */
export function recolocar(p, antes) {
  fijarFps(p.fps || 30);
  const tol = 0.5 / (p.fps || 30);
  const pisa = (a, b) => a.en < fin(b) - tol && fin(a) > b.en + tol;
  const enAntes = new Map((antes ? antes.pistas : []).flatMap(pi=>pi.clips.map(c=>[c.id, pi.id + "|" + c.en])));
  const movido = (c, pi) => enAntes.get(c.id) !== pi.id + "|" + c.en;
  let pistas = p.pistas.map(pi=>({...pi, clips: [...pi.clips]}));
  const fuera = [];                                    // [clip, pista de donde sale]
  let roces = false;
  for(const pi of pistas){
    if(pi.id === "v1" || pi.tipo === "subtitulos" || pi.bloqueada) continue;
    const lisos = acortarTextos(quitarRoces(pi.clips, p.fps), pi, p.fps);           // (17-12: un fotograma de más no manda nada a otra pista)
    if(lisos.length !== pi.clips.length || lisos.some(c=>!pi.clips.includes(c))){ pi.clips = lisos; roces = true; }
    const quedan = [];
    for(const c of [...pi.clips].sort((a, b)=>a.en - b.en)){
      const choca = quedan.find(x=>pisa(c, x));
      if(!choca){ quedan.push(c); continue; }
      // sale el que se ha movido; si se han movido los dos (o ninguno), el que va detrás
      if(movido(choca, pi) && !movido(c, pi)){ quedan.splice(quedan.indexOf(choca), 1, c); fuera.push([choca, pi]); }
      else fuera.push([c, pi]);
    }
    if(quedan.length !== pi.clips.length) pi.clips = quedan;
  }
  // (22-12, fallo: si nadie cambiaba de pista se devolvía el proyecto sin los roces quitados y se quedaban montados)
  if(!fuera.length) return roces ? {...p, pistas} : p;
  for(const [c, pi0] of fuera){
    const i0 = pistas.findIndex(x=>x.id === pi0.id);
    const candidatas = pistas.map((x, i)=>[x, i]).filter(([x])=>x.tipo === pi0.tipo && x.id !== pi0.id && x.id !== "v1" && !x.bloqueada)
      .sort((a, b)=>Math.abs(a[1] - i0) - Math.abs(b[1] - i0) || a[1] - b[1]);
    const sitio = candidatas.find(([x])=>!x.clips.some(y=>pisa(c, y)));
    if(sitio){ sitio[0].clips = [...sitio[0].clips, c]; continue; }
    // (no cabe en ninguna: una pista nueva junto a la suya; encima en vídeo y texto, debajo en audio)
    const n = {...pi0, id: pi0.id + "_" + uid().slice(0, 4), nombre: (pi0.nombre || "") + " +", clips: [c], bloqueada: false};
    const j = pistas.findIndex(x=>x.id === pi0.id);
    pistas = pi0.tipo === "audio" ? [...pistas.slice(0, j + 1), n, ...pistas.slice(j + 1)] : [...pistas.slice(0, j), n, ...pistas.slice(j)];
  }
  return {...p, pistas};
}

/* QUITAR TRAMOS de la línea de tiempo (editar por texto, muletillas — Descript; y el aire): cada [a, b] sale de la
   principal y todo lo de detrás se corre; en los subtítulos se quitan esas palabras.
   `subs: false` = las tarjetas no se tocan aquí (el aire no tiene palabras: las coloca subsSiguen/seguirVoz, que no borra
   ninguna) · `mover: false` = lo que hay en las demás pistas se queda donde está («Conectados» apagado). */
export function quitarTramos(p, rangos, { subs = true, mover = true } = {}) {
  if((p.pistas.find(x=>x.id==="v1") || {}).bloqueada) return p;
  fijarFps(p.fps || 30);
  // (22-12) en fotogramas enteros y sin tramos que se pisen: si no, el mismo trozo se descontaba dos veces
  rangos = [...rangos].map(([a, b])=>[Math.max(0, qf(a)), qf(b)]).filter(([a, b])=>b - a > 0.02).sort((x, y)=>x[0] - y[0])
    .reduce((l, r)=>{ const u = l[l.length - 1]; if(u && r[0] <= u[1] + 1e-6) u[1] = Math.max(u[1], r[1]); else l.push([...r]); return l; }, []).reverse();
  for(const [a, b] of rangos){
    const L = b - a, v1 = p.pistas.find(x=>x.id==="v1"); if(!v1) break;
    const bajo = t => new Set(v1.clips.filter(c=>t > c.en + 0.01 && t < fin(c) - 0.01).map(c=>c.id));
    p = dividir(p, bajo(a), a);
    const v1b = p.pistas.find(x=>x.id==="v1");
    p = dividir(p, new Set(v1b.clips.filter(c=>b > c.en + 0.01 && b < fin(c) - 0.01).map(c=>c.id)), b);
    // (22-12, fallo: con la cámara enlazada se quitaba el trozo de la principal y el de la cámara se quedaba suelto y se
    // iba a una pista nueva) el trozo quitado se va con su pareja, esté en la pista que esté
    const v1c = p.pistas.find(x=>x.id==="v1"), dentro = c => c.en >= a - 0.01 && fin(c) <= b + 0.01;
    const fuera = conEnlazados(p, new Set(v1c.clips.filter(dentro).map(c=>c.id)));
    const enlV1 = new Set(v1c.clips.map(c=>c.enlace).filter(Boolean));
    const t2 = t => t <= a ? t : t < b ? a : t - L;                 // dónde queda cada instante
    p = {...p, pistas: p.pistas.map(pi=>{
      if(pi.bloqueada) return pi;
      if(pi.id === "v1") return {...pi, clips: pi.clips.filter(c=>!fuera.has(c.id)).map(c=>c.en >= b - 0.01 ? {...c, en: qf(c.en - L)} : c)};
      if(pi.tipo === "subtitulos") return !subs ? pi : {...pi, clips: pi.clips.flatMap(c=>{
        if(c.en >= b - 1e-6) return [{...c, en: qf(c.en - L)}];
        if(fin(c) <= a + 1e-6) return [c];
        const en = qf(t2(c.en)), final = Math.max(en + 1 / FPS, t2(fin(c)));
        if(!c.palabras || !c.palabras.length) return c.en >= a - 1e-6 && fin(c) <= b + 1e-6 ? [] : [{...c, en, hasta: +(c.desde + (final - en) * vel(c)).toFixed(4)}];
        // (22-12, fallo: una tarjeta a caballo del corte se quedaba con palabras antes de su propio principio)
        const ws = c.palabras.filter(w=>{ const m = c.en + (w[0] + w[1]) / 2; return m < a || m >= b; })
          .map(w=>{ const x = t2(c.en + w[0]), y = Math.max(x + 0.02, t2(c.en + w[1])); return [+(x - en).toFixed(3), +(y - en).toFixed(3), ...w.slice(2)]; });
        if(!ws.length) return [];
        const texto = ws.length === c.palabras.length ? c.texto : ws.map(w=>w[2]).join(" ");
        return [{...c, en, palabras: ws, texto, nombre: texto, hasta: +(c.desde + (final - en) * vel(c)).toFixed(4)}];
      })};
      return {...pi, clips: pi.clips.filter(c=>!fuera.has(c.id)).map(c=>{
        if(!mover && !(c.enlace && enlV1.has(c.enlace))) return c;       // (los enlazados van siempre con su pareja)
        // (22-12) un rótulo dura lo que el trozo que rotula: si se le quita un pedazo por dentro, se acorta lo mismo
        if(pi.tipo === "texto"){ const en = qf(t2(c.en)), dur = t2(fin(c)) - en; if(dur < 0.1 && largo(c) > 0.1 && c.en >= a - 1e-6) return null;
          return en === c.en && Math.abs(dur - largo(c)) < 1e-6 ? c : {...c, en, hasta: +(c.desde + Math.max(1 / FPS, dur) * vel(c)).toFixed(4)}; }
        return c.en >= b - 0.01 ? {...c, en: qf(c.en - L)} : c.en > a ? {...c, en: a} : c; }).filter(Boolean)};
    })};
    if(subs) p = {...p, pistas: p.pistas.map(pi=>pi.tipo === "subtitulos" && !pi.bloqueada ? {...pi, clips: sinPisarSubs(pi.clips, p.fps)} : pi)};
  }
  return recolocar(p, null);          // (lo que queda pisándose: a otra pista con sitio; 15-12)
}
// las palabras de los subtítulos, en tiempo de la línea: [{ a, b, w, id }]
export const palabrasLinea = p => p.pistas.filter(pi=>pi.tipo==="subtitulos" && !pi.muda).flatMap(pi=>pi.clips.flatMap(c=>(c.palabras || []).map((w, k)=>({ a: c.en + w[0], b: c.en + w[1], w: w[2], id: c.id + ":" + k }))))
  .sort((x, y)=>x.a - y.a);
// muletillas que se quitan sin dudar (las de verdad dudosas, como «este» o «bueno», no: cambian el sentido)
const MULETILLAS = /^(e+h+|e+m+|e+h+m+|m+|h?m+h?|a+h+|uh+m*|ehm+)$/i;
export const limpiaPalabra = w => String(w || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zñ0-9]/g, "");
export function muletillas(p) {
  const ws = palabrasLinea(p), out = [];
  ws.forEach((x, k)=>{
    const l = limpiaPalabra(x.w);
    if(MULETILLAS.test(l)) out.push([x.a, x.b]);
    else if(l === "o" && ws[k + 1] && limpiaPalabra(ws[k + 1].w) === "sea" && (!ws[k + 2] || ws[k + 2].a - ws[k + 1].b > 0.15)) out.push([x.a, ws[k + 1].b]);
  });
  return out;
}

// HISTORIAL (DaVinci): qué cambió de un estado al siguiente, en pocas palabras
export function resumenCambio(a, b) {
  if(!a || !b) return "Cambio";
  const ca = new Map(a.pistas.flatMap(pi=>pi.clips.map(c=>[c.id, c]))), cb = new Map(b.pistas.flatMap(pi=>pi.clips.map(c=>[c.id, c])));
  const nom = c => String(c.texto || c.nombre || "clip").split("\n")[0].slice(0, 28);
  const nuevos = [...cb.keys()].filter(k=>!ca.has(k)), quitados = [...ca.keys()].filter(k=>!cb.has(k));
  if(nuevos.length && quitados.length) return `Dividir o rehacer (${quitados.length} → ${nuevos.length})`;
  if(nuevos.length) return nuevos.length === 1 ? `Añadir «${nom(cb.get(nuevos[0]))}»` : `Añadir ${nuevos.length} clips`;
  if(quitados.length) return quitados.length === 1 ? `Eliminar «${nom(ca.get(quitados[0]))}»` : `Eliminar ${quitados.length} clips`;
  const camb = [...cb.values()].filter(c=>ca.get(c.id) !== c);
  if(camb.length){
    const c = camb[0], o = ca.get(c.id);
    const que = o.en !== c.en && o.desde === c.desde && o.hasta === c.hasta ? "Mover" : o.desde !== c.desde || o.hasta !== c.hasta ? "Recortar"
      : o.texto !== c.texto ? "Escribir" : o.estilo !== c.estilo ? "Estilo de" : o.vol !== c.vol || (o.kf || {}).vol !== (c.kf || {}).vol ? "Volumen de"
      : o.transform !== c.transform || o.kf !== c.kf ? "Transformar" : o.color !== c.color || o.filtro !== c.filtro ? "Color de" : "Cambiar";
    return `${que} «${nom(c)}»${camb.length > 1 ? ` (+${camb.length - 1})` : ""}`;
  }
  if(a.marcadores !== b.marcadores) return "Marcadores";
  if(a.portada !== b.portada) return "Portada";
  if(a.pistas.length !== b.pistas.length) return a.pistas.length < b.pistas.length ? "Pista nueva" : "Quitar pista";
  return "Ajuste del proyecto";
}

/* 8/11 (fase 3, Submagic/CapCut): PALABRAS DESTACADAS en los subtítulos: como mucho una por tarjeta, la que más pesa
   (un número o precio; si no, un nombre propio; si no, una palabra fuerte). Otra vez = quitar los colores. */
const FUERTES = /^(gratis|nuevo|nueva|nunca|mejor|peor|unico|unica|increible|oferta|barato|barata|precio|garantia|perfecto|perfecta|ahorra|ahorro|rapido|rapida|potente|lujo|exclusivo|exclusiva|imposible|secreto|verdad|todo|nada|millon|millones|euros?)$/;
export function destacarPalabras(p, color = "#FFD23F") {
  const subs = p.pistas.filter(pi=>pi.tipo==="subtitulos");
  const yaHay = subs.some(pi=>pi.clips.some(c=>(c.palabras || []).some(w=>w[3] === color)));
  let n = 0;
  const pistas = p.pistas.map(pi=>pi.tipo!=="subtitulos" ? pi : {...pi, clips: pi.clips.map(c=>{
    if(!c.palabras) return c;
    if(yaHay) return {...c, palabras: c.palabras.map(w=>w[3] === color ? w.slice(0, 3) : w)};
    const nota = (w, k) => { const l = limpiaPalabra(w[2]); if(!l || l.length < 2) return 0;
      if(/\d/.test(w[2]) || /€|\$/.test(w[2])) return 3;
      if(k > 0 && /^[A-ZÁÉÍÓÚÑ]/.test(w[2])) return 2;
      return FUERTES.test(l) ? 1 : 0; };
    let mejor = -1, mn = 0;
    c.palabras.forEach((w, k)=>{ const x = nota(w, k); if(x > mn){ mn = x; mejor = k; } });
    if(mejor < 0) return c;
    n++;
    return {...c, palabras: c.palabras.map((w, k)=>k === mejor ? [w[0], w[1], w[2], color] : w)};
  })});
  return [{...p, pistas}, yaHay ? -1 : n];
}

/* ZOOM EN LOS CORTES DE SALTO (los «jump cuts» de los Shorts): cuando dos clips seguidos de la principal son del mismo
   archivo, el segundo entra un poco más cerca (×1,07) y el siguiente vuelve: tapa el salto sin zoom constante. Solo
   en los clips sin escala propia. Otra vez = quitarlo. */
export function zoomCortes(p, k = 1.07) {
  const v1 = p.pistas.find(x=>x.id==="v1"); if(!v1) return [p, 0];
  const cs = [...v1.clips].sort((a,b)=>a.en-b.en);
  const quitar = cs.some(c=>c.zoom_corte);
  let n = 0, cerca = false;
  const nuevos = new Map();
  cs.forEach((c, i)=>{
    if(quitar){ if(c.zoom_corte){ const t = {...(c.transform || {})}; delete t.escala; const x = {...c, transform: t}; delete x.zoom_corte; nuevos.set(c.id, x); } return; }
    const ant = cs[i - 1], salto = ant && ant.ruta === c.ruta && Math.abs(fin(ant) - c.en) < 0.05;
    cerca = salto ? !cerca : false;
    const propia = (c.transform || {}).escala != null && (c.transform || {}).escala !== 1 || ((c.kf || {}).escala || []).length;
    if(cerca && !propia){ nuevos.set(c.id, {...c, transform: {...(c.transform || {}), escala: k}, zoom_corte: true}); n++; }
  });
  return [{...p, pistas: p.pistas.map(pi=>pi.id!=="v1" ? pi : {...pi, clips: pi.clips.map(c=>nuevos.get(c.id) || c)})}, quitar ? -1 : n];
}

/* 8/11 (fase 3, «audiciones» de Final Cut): VARIAS TOMAS en el mismo hueco. Se eligen 2 o más clips con «Juntar como
   tomas»: el primero se queda en su sitio y los demás se guardan dentro (salen de la línea de tiempo); en Propiedades se
   cambia de toma con un clic. Cada toma conserva su propio recorte. */
const CAMPOS_TOMA = ["ruta", "nombre", "desde", "hasta", "dur_src", "mini", "voz", "velocidad", "flujo", "silencio"];
const tomaDe = c => Object.fromEntries(CAMPOS_TOMA.filter(k=>c[k] !== undefined).map(k=>[k, c[k]]));
export function juntarTomas(p, ids) {
  const cs = todos(p).filter(c=>ids.has(c.id) && c.ruta && !c.imagen && !c.efecto && !(p.pistas.find(x=>x.id===c.pista) || {}).bloqueada).sort((a,b)=>a.en-b.en);
  if(cs.length < 2) return [p, 0];
  const tipoDe = c => (p.pistas.find(x=>x.id===c.pista) || {}).tipo;
  if(cs.some(c=>tipoDe(c) !== tipoDe(cs[0]))) return [p, 0];          // (un vídeo y una música no son tomas de lo mismo)
  const slot = cs[0], resto = cs.slice(1);
  const tomas = [...(slot.tomas || [tomaDe(slot)]), ...resto.flatMap(c=>c.tomas || [tomaDe(c)])];
  const fuera = new Set(resto.map(c=>c.id));
  return [{...p, pistas: p.pistas.map(pi=>({...pi, clips: pi.clips.filter(c=>!fuera.has(c.id)).map(c=>c.id!==slot.id ? c : {...c, tomas, toma: slot.toma || 0})}))}, tomas.length];
}
export function elegirToma(p, id, k) {
  return {...p, pistas: p.pistas.map(pi=>({...pi, clips: pi.clips.map(c=>{
    if(c.id !== id || !c.tomas || !c.tomas[k] || (c.toma || 0) === k) return c;
    const tomas = c.tomas.map((t, j)=>j === (c.toma || 0) ? tomaDe(c) : t);       // (lo que recortaste de la toma actual se guarda)
    const n = {...c}; CAMPOS_TOMA.forEach(f=>{ delete n[f]; });
    let r = {...n, ...tomas[k], tomas, toma: k};
    if(solapa({clips: pi.clips.filter(x=>x.id!==id)}, r.en, largo(r))){           // (si no cabe, se queda del largo del hueco)
      const L = largo(c) * vel(r); r = {...r, hasta: Math.min(r.dur_src ?? 1e9, +(r.desde + L).toFixed(4))};
    }
    return r;
  })}))};
}
export function quitarToma(p, id, k) {
  return {...p, pistas: p.pistas.map(pi=>({...pi, clips: pi.clips.map(c=>{
    if(c.id !== id || !c.tomas || c.tomas.length < 2 || (c.toma || 0) === k) return c;
    const tomas = c.tomas.filter((t, j)=>j !== k), toma = (c.toma || 0) > k ? c.toma - 1 : (c.toma || 0);
    if(tomas.length < 2){ const n = {...c}; delete n.tomas; delete n.toma; return n; }
    return {...c, tomas, toma};
  })}))};
}

/* ===== 17-12 · CLIPS ENLAZADOS (Premiere «Link») =====
   Él: «el clip de la cámara tiene que ir enlazado con el clip entero: si yo corto uno o lo estiro, se tiene que estirar
   con él». Los clips con el mismo `enlace` son uno: al moverlos, recortarlos (por delante o por detrás), rodarlos,
   deslizarlos, dividirlos o borrarlos, los demás hacen lo mismo. Se compara el antes y el después de cada cambio (como
   `conectar`): el primero que ha cambiado manda y los que se han quedado quietos le copian el cambio. */
export const conEnlazados = (p, ids) => {
  const es = new Set(todos(p).filter(c=>ids.has(c.id) && c.enlace).map(c=>c.enlace));
  return es.size ? new Set([...ids, ...todos(p).filter(c=>es.has(c.enlace)).map(c=>c.id)]) : ids;
};
export const unoPorEnlace = (p, ids) => {
  const visto = new Set(), out = new Set();
  const cs = todos(p).filter(c=>ids.has(c.id)).sort((a, b)=>(b.pista === "v1") - (a.pista === "v1"));
  cs.forEach(c=>{ if(c.enlace && visto.has(c.enlace)) return; if(c.enlace) visto.add(c.enlace); out.add(c.id); });
  return out;
};
// (sin recolocar aquí: lo que se pise se arregla al final, después de los conectados; si no, un clip sin enlazar que los
// conectados iban a correr se quedaba en medio y su pareja se iba a una pista nueva)
export function enlazar(antes, despues) {
  const grupos = new Map();
  antes.pistas.forEach(pi=>pi.clips.forEach(c=>{ if(c.enlace) (grupos.get(c.enlace) || grupos.set(c.enlace, []).get(c.enlace)).push(c); }));
  if(!grupos.size) return despues;
  const ahora = new Map(despues.pistas.flatMap(pi=>pi.clips.map(c=>[c.id, c])));
  const f1 = 1 / (despues.fps || 30), cambios = new Map();
  const distinto = (a, b) => Math.abs(a.en - b.en) > 1e-6 || Math.abs(a.desde - b.desde) > 1e-6 || Math.abs(a.hasta - b.hasta) > 1e-6;
  for(const cs of grupos.values()){
    if(cs.length < 2) continue;
    const est = cs.map(c=>{ const d = ahora.get(c.id); return [c, !d ? "fuera" : distinto(c, d) ? d : null]; });
    const lider = est.find(([, x])=>x), quietos = est.filter(([, x])=>!x);
    if(!lider || !quietos.length) continue;
    const [l0, l1] = lider;
    if(l1 === "fuera"){ quietos.forEach(([c])=>cambios.set(c.id, null)); continue; }
    if(l1.enlace !== l0.enlace) continue;                    // (lo han desenlazado en este mismo cambio)
    const v0 = vel(l0), dEn = l1.en - l0.en, dIni = (l1.desde - l0.desde) / v0, dFin = (l1.hasta - l0.hasta) / v0;
    quietos.forEach(([c])=>{
      const v = vel(c);
      const desde = Math.max(0, c.desde + dIni * v), hasta = Math.min(c.dur_src ?? 1e9, c.hasta + dFin * v);
      if(hasta - desde < f1 * v * 0.9) return;          // (22-12: con margen; un trozo de UN fotograma no se copiaba a su cámara)
      const d = ahora.get(c.id);
      cambios.set(c.id, {...d, en: Math.max(0, qf(c.en + dEn + (desde - (c.desde + dIni * v)) / v)), desde: +desde.toFixed(4), hasta: +hasta.toFixed(4)});
    });
  }
  if(!cambios.size) return despues;
  const r = {...despues, pistas: despues.pistas.map(pi=>!pi.clips.some(c=>cambios.has(c.id)) ? pi
    : {...pi, clips: pi.clips.filter(c=>cambios.get(c.id) !== null).map(c=>cambios.get(c.id) || c)})};
  return r;
}
/* Enlazar lo elegido: los que están ALINEADOS (mismo principio y mismo final en pistas distintas, como la cámara y el
   vídeo de debajo) se enlazan de dos en dos (o de tres en tres…), cada trozo con su pareja; si no hay ninguno alineado,
   todo lo elegido queda como un solo grupo. Los subtítulos no se enlazan: ya siguen solos a la principal. */
export function enlazarElegidos(p, ids) {
  const cs = todos(p).filter(c=>ids.has(c.id) && c.tipo !== "sub" && c.tipo !== "texto");
  // (17-12: en su proyecto había trozos de cámara retocados a mano un fotograma distinto del vídeo, y esos se quedaban
  // sin enlazar) cuenta como pareja el que está a 0,25 s o menos, por principio y por final, en otra pista
  const T = 0.25, usados = new Set(), parejas = [];
  const orden = [...cs].sort((a, b)=>a.en - b.en);
  orden.forEach(c=>{
    if(usados.has(c.id)) return;
    const g = [c]; usados.add(c.id);
    orden.forEach(x=>{ if(usados.has(x.id) || g.some(y=>y.pista === x.pista)) return;
      if(Math.abs(x.en - c.en) <= T && Math.abs(fin(x) - fin(c)) <= T && (!c.ruta || !x.ruta || x.ruta === c.ruta)){ g.push(x); usados.add(x.id); } });
    if(g.length > 1) parejas.push(g);
  });
  const grupoDe = new Map();
  if(parejas.length) parejas.forEach(g=>{ const e = uid(); g.forEach(c=>grupoDe.set(c.id, e)); });
  else if(cs.length > 1){ const e = uid(); cs.forEach(c=>grupoDe.set(c.id, e)); }
  return [alinearParejas({...p, pistas: p.pistas.map(pi=>!pi.clips.some(c=>grupoDe.has(c.id)) ? pi : {...pi, clips: pi.clips.map(c=>grupoDe.has(c.id) ? {...c, enlace: grupoDe.get(c.id)} : c)})}),
          parejas.length || (grupoDe.size ? 1 : 0)];
}
/* 17-12: las parejas que se llevan un fotograma o dos (sus trozos de cámara retocados, o mis cortes de antes, que no iban en
   fotogramas enteros) se igualan a la de la principal: mismo sitio y mismo trozo del archivo. Si no, el fotograma de más
   se arrastraba en cada cambio y acababa pisando al de al lado. */
export function alinearParejas(p) {
  const f2 = 2.01 / (p.fps || 30), base = new Map();
  (p.pistas.find(x=>x.id==="v1") || {clips: []}).clips.forEach(c=>{ if(c.enlace) base.set(c.enlace, c); });
  if(!base.size) return p;
  let algo = false;
  const r = {...p, pistas: p.pistas.map(pi=>pi.id === "v1" ? pi : {...pi, clips: pi.clips.map(c=>{
    const m = c.enlace && base.get(c.enlace);
    if(!m || m.ruta !== c.ruta || vel(m) !== vel(c)) return c;
    if(c.en === m.en && c.desde === m.desde && c.hasta === m.hasta) return c;
    if(Math.abs(c.en - m.en) > f2 || Math.abs(fin(c) - fin(m)) > f2 || Math.abs(c.desde - m.desde) > f2 * vel(c)) return c;
    algo = true; return {...c, en: m.en, desde: m.desde, hasta: m.hasta};
  })})};
  return algo ? r : p;
}
export function desenlazar(p, ids) {
  const es = new Set(todos(p).filter(c=>ids.has(c.id) && c.enlace).map(c=>c.enlace));
  if(!es.size) return [p, 0];
  return [{...p, pistas: p.pistas.map(pi=>!pi.clips.some(c=>es.has(c.enlace)) ? pi : {...pi, clips: pi.clips.map(c=>{ if(!es.has(c.enlace)) return c; const { enlace, ...r } = c; return r; })})}, es.size];
}

/* ===== 17-12 · LOS SUBTÍTULOS SIGUEN A LOS CORTES =====
   Él (captura de dos subtítulos uno encima de otro): «los subtítulos se tienen también que cortar y organizar bien
   cuando se corten y se ajusten». Y luego (1.6.2): «no quiero que borren nada: muchas veces al cortarlo se borran palabras
   que realmente sí se siguen diciendo», y que se imanten al corte. Así que cada PALABRA va pegada al instante del ARCHIVO
   en que se dice: si ese instante sigue en la principal, va donde haya quedado; si se ha cortado, NO se borra: se pega al
   borde del trozo que queda más cerca (así la tarjeta se imanta al corte). Una tarjeta que queda en dos sitios se parte
   en dos, y nunca quedan dos pisándose: la de delante se encoge (sus palabras se aprietan) o, si ya no cabe, la de detrás
   se corre. Solo cuando el cambio toca la principal y NO toca los subtítulos (si los editas tú, mandas tú). */
const firmaSubs = p => p.pistas.filter(pi=>pi.tipo==="subtitulos").map(pi=>pi.id + ":" + pi.clips.map(c=>c.id + "@" + c.en + "/" + c.hasta + "/" + (c.texto || "")).join(",")).join("|");
const firmaPrincipal = pi => pi.clips.map(c=>c.id + "@" + c.en + "/" + c.desde + "/" + c.hasta + "/" + vel(c) + "/" + c.ruta).sort().join(",");
// una tarjeta en `dur` segundos: si sus palabras no caben, se aprietan (ninguna se pierde)
const encoger = (c, dur) => { const ult = c.palabras && c.palabras.length ? c.palabras[c.palabras.length - 1][1] : dur, k = ult > dur ? dur / ult : 1;
  return {...c, hasta: +(c.desde + dur).toFixed(4), ...(c.palabras ? { palabras: c.palabras.map(w=>[+(w[0] * k).toFixed(3), +(w[1] * k).toFixed(3), ...w.slice(2)]) } : {})}; };
export function sinPisarSubs(clips, fps) {
  const f1 = 1 / (fps || 30), out = [];
  [...clips].sort((a, b)=>a.en - b.en).forEach(c=>{
    const prev = out[out.length - 1];
    if(prev && fin(prev) > c.en + 1e-6){
      const minPrev = Math.max(f1, 0.08 * ((prev.palabras || []).length || 1));
      if(c.en - prev.en >= minPrev) out[out.length - 1] = encoger(prev, qf(c.en - prev.en));
      else c = {...c, en: fin(prev)};
    }
    out.push(c);
  });
  return out;
}
export function subsSiguen(antes, despues) {
  const pa = antes.pistas.find(x=>x.id==="v1"), pd = despues.pistas.find(x=>x.id==="v1");
  if(!pa || !pd || pa === pd || !antes.pistas.some(pi=>pi.tipo==="subtitulos" && pi.clips.length)) return despues;
  // (17-12: si el cambio solo ha QUITADO tarjetas, como al borrar un clip con los suyos, las que quedan siguen igual)
  const quedan = new Set(despues.pistas.filter(pi=>pi.tipo==="subtitulos").flatMap(pi=>pi.clips.map(c=>c.id)));
  const soloQuedan = q => ({...q, pistas: q.pistas.map(pi=>pi.tipo!=="subtitulos" ? pi : {...pi, clips: pi.clips.filter(c=>quedan.has(c.id))})});
  if(firmaPrincipal(pa) === firmaPrincipal(pd) || firmaSubs(soloQuedan(antes)) !== firmaSubs(despues)) return despues;
  const f1 = 1 / (despues.fps || 30);
  // dónde queda ahora el instante `t` de antes · sin clip debajo: igual · cortado: en el borde más cercano de lo que queda
  const donde = t => {
    const c = pa.clips.find(x=>t >= x.en - 1e-6 && t < fin(x) - 1e-6);
    if(!c || !c.ruta) return [t, false];
    const s = local(c, t);
    const cs = pd.clips.filter(x=>x.ruta === c.ruta && s >= x.desde - 1e-4 && s < x.hasta - 1e-4);
    if(cs.length){ const m = cs.find(x=>x.id === c.id) || cs.sort((a, b)=>Math.abs(a.en - c.en) - Math.abs(b.en - c.en))[0]; return [m.en + (s - m.desde) / vel(m), false]; }
    // (cortado) el trozo que queda más cerca en el archivo; si hay dos igual de cerca, el más cerca en la línea
    const dist = x => s < x.desde ? x.desde - s : s - x.hasta;
    const vivos = pd.clips.filter(x=>x.ruta === c.ruta);
    if(!vivos.length) return [t, false];
    const m = vivos.sort((a, b)=>dist(a) - dist(b) || Math.abs(a.en - c.en) - Math.abs(b.en - c.en))[0];
    return [s < m.desde ? m.en : fin(m), true];
  };
  const r = {...despues, pistas: despues.pistas.map(pi=>{
    if(pi.tipo !== "subtitulos" || pi.bloqueada || !pi.clips.length) return pi;
    const salen = [];
    for(const c of pi.clips){
      // (18-12) las tarjetas enlazadas a su voz (`fuente`) las coloca seguirVoz, esté la voz en la pista que esté
      if(c.fuente && !despues.subs_libres){ salen.push(c); continue; }
      if(!c.palabras || !c.palabras.length){ const [d, x] = donde(c.en + 0.001), e = x ? d : d - 0.001; salen.push(Math.abs(e - c.en) < 1e-6 ? c : {...c, en: qf(e)}); continue; }
      // cada palabra a su sitio, en orden y sin solaparse (las que se pegan al corte se ponen una detrás de otra)
      const ws = []; let prevB = -1;
      c.palabras.forEach(w=>{ const L = Math.max(w[1] - w[0], 0.02), off = Math.min(0.01, L / 2), [d, cortada] = donde(c.en + w[0] + off);
        const d0 = cortada ? d : d - off, a = Math.max(d0, prevB), b = a + (cortada || a - d0 > 1e-6 ? Math.min(L, 0.12) : L); ws.push([a, b, w]); prevB = b; });
      const trozos = [[ws[0]]];
      for(const x of ws.slice(1)){ const u = trozos[trozos.length - 1], ant = u[u.length - 1]; if(x[0] - ant[1] > 0.4) trozos.push([x]); else u.push(x); }
      trozos.forEach((l, k)=>{
        const en = qf(l[0][0]);
        const pal = l.map(([a, b, w])=>{ const n = [+(a - en).toFixed(3), +(Math.max(a + 0.02, b) - en).toFixed(3), w[2]]; if(w.length > 3) n.push(...w.slice(3)); return n; });
        const mismo = k === 0 && trozos.length === 1 && Math.abs(en - c.en) < 1e-6 && pal.every((w, i)=>Math.abs(w[0] - c.palabras[i][0]) < 1e-3 && Math.abs(w[1] - c.palabras[i][1]) < 1e-3);
        if(mismo){ salen.push(c); return; }
        const ult = c.palabras[c.palabras.length - 1], cola = l[l.length - 1][2] === ult ? Math.max(0, (c.hasta - c.desde) - ult[1]) : 0;
        const dur = Math.max(f1, qf(pal[pal.length - 1][1] + cola));
        const texto = pal.map(w=>w[2]).join(" ");
        salen.push({...c, id: k === 0 ? c.id : uid(), en, palabras: pal, texto, ...(c.nombre != null ? { nombre: texto } : {}), hasta: +(c.desde + dur).toFixed(4)});
      });
    }
    return {...pi, clips: sinPisarSubs(salen, despues.fps)};
  })};
  return r;
}

/* ===== 17-12 · DICTAR (RandomEditor › Dictar) =====
   Él: «que haya una opción para dictarlo… en el vídeo digo el guión pero a lo mejor no articulo y la transcripción no lo
   entiende bien; lo repetiría articulando perfecto». El texto dictado MANDA y los tiempos se quedan: cada palabra dictada
   que coincide con una de las tarjetas elegidas (en orden, la secuencia común más larga) hereda su momento exacto. Las
   demás se reparten entre las palabras fijas de alrededor. Cada palabra va a la tarjeta en cuyo tramo cae, y una tarjeta
   que se queda sin palabras se quita. */
export function repartirDictado(p, ids, texto) {
  const pi = p.pistas.find(x=>x.tipo==="subtitulos" && x.clips.some(c=>ids.has(c.id)));
  const nuevas = String(texto || "").split(/\s+/).filter(Boolean);
  if(!pi || !nuevas.length) return [p, 0];
  const cs = pi.clips.filter(c=>ids.has(c.id)).sort((a, b)=>a.en - b.en);
  // las palabras de antes, en tiempo de la línea: { a, b, w, k (tarjeta) }
  const viejas = cs.flatMap((c, k)=>(c.palabras && c.palabras.length ? c.palabras : [[0, largo(c), c.texto || ""]]).map(w=>({ a: c.en + w[0], b: c.en + w[1], w: w[2], k, col: w[3] })));
  const A = viejas.map(x=>limpiaPalabra(x.w)), B = nuevas.map(limpiaPalabra), n = A.length, m = B.length;
  // la secuencia común más larga (tabla de n×m: unos cientos de palabras, de sobra)
  const L = Array.from({length: n + 1}, ()=>new Int32Array(m + 1));
  for(let i = n - 1; i >= 0; i--) for(let j = m - 1; j >= 0; j--) L[i][j] = A[i] && A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const par = new Array(m).fill(-1);
  for(let i = 0, j = 0; i < n && j < m;){ if(A[i] && A[i] === B[j]){ par[j] = i; i++; j++; } else if(L[i + 1][j] >= L[i][j + 1]) i++; else j++; }
  const t0 = cs[0].en, t1 = Math.max(...cs.map(fin));
  const sal = nuevas.map((w, j)=>par[j] >= 0 ? { ...viejas[par[j]], w } : null);
  // las que no coinciden: repartidas a partes iguales en el hueco entre las fijas de alrededor
  for(let j = 0; j < m;){
    if(sal[j]){ j++; continue; }
    let e = j; while(e < m && !sal[e]) e++;
    const ini = j > 0 ? sal[j - 1].b : t0, finH = e < m ? sal[e].a : t1;
    // (si no hay hueco, se le quita sitio a las de alrededor: el tramo entre la fija de antes y la de después)
    const a0 = finH - ini >= 0.08 * (e - j) ? ini : (j > 0 ? sal[j - 1].a : t0), b0 = finH - ini >= 0.08 * (e - j) ? finH : (e < m ? sal[e].b : t1);
    if(a0 !== ini && j > 0) sal[j - 1] = {...sal[j - 1], b: a0 + (b0 - a0) / (e - j + 2)};
    const paso = (b0 - (a0 !== ini && j > 0 ? sal[j - 1].b : a0)) / (e - j + (e < m && b0 !== finH ? 1 : 0));
    let t = a0 !== ini && j > 0 ? sal[j - 1].b : a0;
    for(let x = j; x < e; x++){ sal[x] = { a: t, b: t + paso, w: nuevas[x], k: -1 }; t += paso; }
    if(e < m && b0 !== finH) sal[e] = {...sal[e], a: t};
    j = e;
  }
  // a qué tarjeta va cada una: la de su tramo (o la de la palabra fija de antes)
  const tarjetaEn = t => { let k = cs.findIndex(c=>t >= c.en - 1e-6 && t < fin(c) - 1e-6); if(k < 0) k = cs.reduce((mj, c, i)=>c.en <= t ? i : mj, 0); return k; };
  sal.forEach((x, j)=>{ if(x.k < 0) x.k = tarjetaEn((x.a + x.b) / 2); if(j > 0 && x.k < sal[j - 1].k) x.k = sal[j - 1].k; });
  const quitar = new Set(), nuevasT = new Map();
  cs.forEach((c, k)=>{
    const ws = sal.filter(x=>x.k === k);
    if(!ws.length){ quitar.add(c.id); return; }
    const en = Math.min(c.en, qf(ws[0].a)), finT = Math.max(fin(c), ws[ws.length - 1].b);
    const palabras = ws.map(x=>{ const r = [+(Math.max(0, x.a - en)).toFixed(3), +(Math.max(x.a + 0.02, x.b) - en).toFixed(3), x.w]; if(x.col) r.push(x.col); return r; });
    const t = ws.map(x=>x.w).join(" ");
    nuevasT.set(c.id, {...c, en, hasta: +(c.desde + qf(finT - en)).toFixed(4), palabras, texto: t, ...(c.nombre != null ? { nombre: t } : {})});
  });
  const r = {...p, pistas: p.pistas.map(x=>x !== pi ? x : {...x, clips: x.clips.filter(c=>!quitar.has(c.id)).map(c=>nuevasT.get(c.id) || c)})};
  return [r, par.filter(x=>x >= 0).length];
}
// los subtítulos van como los quiere él: sin signos y en minúscula salvo los nombres (la mayúscula que pone Whisper por
// empezar frase se quita; la de en medio de una frase es un nombre y se queda)
export function textoParaSubs(t) {
  const out = []; let inicio = true;
  for(const tok of String(t || "").split(/\s+/).filter(Boolean)){
    const w = tok.replace(/^[¡¿"'«(\-–—]+|[.,;:!?"'»)…\-–—]+$/g, "");
    if(w){ out.push(inicio && /^\p{Lu}\p{Ll}/u.test(w) ? w[0].toLowerCase() + w.slice(1) : w); }
    inicio = /[.!?…]["'»)]*$/.test(tok) || (!w && inicio);
  }
  return out.join(" ");
}

/* 17-12 (él: «cuando se borre un clip que tiene imantados unos subtítulos, que se borren también… y todos los efectos de
   sonido imantados»). Al BORRAR clips de la principal (o su pareja enlazada) van con ellos lo que tienen conectado encima:
   las tarjetas de subtítulos que caen dentro del clip (su punto medio) y los efectos de sonido que empiezan dentro. La
   música, la voz, los textos y lo que está en pistas bloqueadas no se tocan. */
const esMusicaOVoz = pi => /m[uú]sica|music|voz|locuci/i.test(pi.nombre || "") || /^m[uú]sica/i.test(pi.id || "");
export function conectadosDe(p, ids) {
  const v1 = p.pistas.find(x=>x.id==="v1"); if(!v1) return new Set();
  const todosIds = conEnlazados(p, ids), principales = v1.clips.filter(c=>todosIds.has(c.id));
  if(!principales.length) return new Set();
  const dentro = t => principales.some(c=>t >= c.en - 1e-6 && t < fin(c) - 1e-6);
  const out = new Set();
  p.pistas.forEach(pi=>{
    if(pi.id === "v1" || pi.bloqueada) return;
    if(pi.tipo === "subtitulos") pi.clips.forEach(c=>{ if(dentro(c.en + largo(c) / 2)) out.add(c.id); });
    else if(pi.tipo === "audio" && !esMusicaOVoz(pi)) pi.clips.forEach(c=>{ if(!todosIds.has(c.id) && dentro(c.en + 0.001)) out.add(c.id); });
  });
  return out;
}

/* ===== 22-12 · UN CAMBIO, DE PRINCIPIO A FIN =====
   Todo lo que pasa después de cualquier cambio (rejilla, principal magnética, enlazados, subtítulos, conectados y voz), en
   un solo sitio. Antes cada pantalla tenía su copia y la del móvil se había quedado atrás: allí «Quitar antes/después»
   recortaba el vídeo y no su cámara, y los subtítulos no seguían a los cortes. */
export function aplicarCambio(antes, nuevo, conectadosOn = true) {
  // (22-12, fallo: con la principal magnética, duplicar o soltar un clip justo en un corte lo ponía detrás del SIGUIENTE: la
  // rejilla redondeaba su «un pelín antes» y empataban) primero el orden de la principal, luego la rejilla
  fijarFps(nuevo.fps || 30);
  const d = ordenar(rejilla(ordenar(nuevo)));
  // (si al copiar el cambio se quita o se mueve algo de la principal magnética, se vuelve a cerrar y sus parejas le siguen)
  let e = enlazar(antes, d); if(e !== d && antes.magnetica){ const o = ordenar(e); e = enlazar(e, o); }
  const n = subsSiguen(antes, e), c = conectadosOn ? conectar(antes, n) : n;
  return seguirVoz(antes, rejilla(e !== d ? recolocar(c, antes) : c));
}
/* 17-12: los montajes de RDeRandom (cámara con máscara encima del mismo vídeo) se abren con cada trozo de cámara
   ENLAZADO a su trozo de vídeo, una sola vez (si luego los desenlazas, se quedan así) */
export function enlazarRdr(q) {
  // (1.6.1: `enlacesAuto` 2 = pasada otra vez para los trozos retocados un fotograma, que la 1.6.0 dejaba sin enlazar;
  // solo se enlazan los que no tienen pareja)
  // (1.7.1: `enlacesAuto` 3 = además, las parejas que se llevaban un fotograma o dos se igualan a la de la principal)
  if(!q.rderandom || q.enlacesAuto === 3 || !q.pistas.some(pi=>pi.id==="vcam")) return q;
  const sueltos = new Set(q.pistas.filter(pi=>pi.id==="vcam" || pi.id==="v1").flatMap(pi=>pi.clips.filter(c=>!c.enlace).map(c=>c.id)));
  return {...alinearParejas(sueltos.size > 1 ? enlazarElegidos(q, sueltos)[0] : q), enlacesAuto: 3};
}
/** Un proyecto recién leído, puesto en orden (el mismo camino en el PC y en el móvil). */
export const alAbrir = pr => enlazarRdr(subsArriba(quitarVaciadas(null, ordenar(rejilla(normalizar({...nuevoProyecto(), ...pr}))), true)));
