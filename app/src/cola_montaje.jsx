import React from "react";
const { useState, useEffect } = React;
import { miEquipoId, montanDe, ordenCola, mediaSegundos, mirarColaYa } from "./cola_reachit";

/* ============================ COLA DE MONTAJE DE UN NEGOCIO (4.22.3) ============================
 * Él (30-11): «el sistema que tenemos en RandomHistorias… cópialo exactamente igual… en Carental solo pondría disponible
 * el portátil. Los vídeos irían a la cola y se irían montando con su barra de progreso, diciéndome cómo va cada vídeo y
 * una estimación de cuánto tarda… cuando uno acabe, que empiece el otro».
 * Como la cola de RandomHistorias: arriba los equipos (encendido, si monta este negocio y qué hace); debajo, lo que se
 * está montando con su barra y lo que queda, y lo que espera turno, que se puede subir, bajar o quitar. Todo vive en la
 * copia «-brutos» del negocio en la nube, así que se ve y se cambia igual desde el portátil, el ordenador y el móvil. */
const boton = { fontSize: 12, fontWeight: 700, borderRadius: 9, padding: "6px 10px", border: "1px solid var(--border)", background: "var(--card-2)", color: "var(--text)" };
const titulo = { fontSize: 11.5, fontWeight: 700, color: "var(--gold)", textTransform: "uppercase", letterSpacing: ".07em" };
const min = (s) => { s = Math.max(0, Math.round(s || 0)); return s < 60 ? "menos de 1 min" : s < 3600 ? Math.round(s / 60) + " min" : Math.floor(s / 3600) + " h " + Math.round((s % 3600) / 60) + " min"; };
const hace = (iso) => { const m = Math.round((Date.now() - Date.parse(iso || 0)) / 60000); return m < 1 ? "ahora" : m < 60 ? "hace " + m + " min" : m < 1440 ? "hace " + Math.round(m / 60) + " h" : "hace " + Math.round(m / 1440) + " d"; };
const ENCENDIDO = 12 * 60000;      // da señales cada 5 min: si lleva más de 12 sin darlas, está apagado (o sin RandomStudio)

function Barra({ frac }) {
  return (
    <div style={{ height: 8, borderRadius: 8, background: "var(--bg-2)", overflow: "hidden" }}>
      <div style={{ width: Math.round(Math.max(.02, Math.min(1, frac || 0)) * 100) + "%", height: "100%", borderRadius: 8, background: "linear-gradient(90deg,var(--gold),#F5D76E)", transition: "width .8s ease" }} />
    </div>);
}

export function ColaMontaje({ est, negocio, cambiar, mandarACola, toast, enPC }) {
  const [yo, setYo] = useState(null);
  const [local, setLocal] = useState(null);         // lo que monta ESTE PC, al momento (la nube va cada 20 s)
  const [verHistorial, setVerHistorial] = useState(false);
  const [, tic] = useState(0);
  useEffect(() => { if (enPC) miEquipoId().then(setYo); }, [enPC]);
  useEffect(() => {
    const t = setInterval(async () => {
      tic(x => x + 1);
      if (enPC && window.studioFS && window.studioFS.colaOcupada) { try { const m = await window.studioFS.colaOcupada(); setLocal(m && m.montando ? m.montando : null); } catch (e) {} }
    }, 2000);
    return () => clearInterval(t);
  }, [enPC]);

  const montan = montanDe(est);
  const equipos = Object.entries(est.equipos || {}).map(([id, e]) => ({ id, ...e }));
  if (yo && !equipos.some(e => e.id === yo)) equipos.unshift({ id: yo, nombre: "Este PC", visto: new Date().toISOString() });
  if (est.montador && est.montador.id && !equipos.some(e => e.id === est.montador.id)) equipos.push({ id: est.montador.id, nombre: est.montador.nombre, visto: est.montador.visto });
  const montando = est.carpetas.filter(c => c.estado === "montando" && c.cola);
  const esperando = ordenCola(est.carpetas);
  const fallidas = est.carpetas.filter(c => c.estado === "error" && c.cola);
  const hechas = est.carpetas.filter(c => c.estado === "montado" && c.cola && c.cola.terminado).sort((a, b) => Date.parse(b.cola.terminado) - Date.parse(a.cola.terminado));
  const activos = equipos.filter(e => montan.includes(e.id));
  const encendido = (e) => e.id === yo || Date.now() - Date.parse(e.visto || 0) < ENCENDIDO;

  const ponerMonta = async (e, on) => {
    const lista = on ? [...montan, e.id] : montan.filter(x => x !== e.id);
    await cambiar({ tipo: "montan", montan: lista });
    toast(on ? e.nombre + " monta ya " + negocio : e.nombre + " ya no monta " + negocio + (lista.length ? "" : ": ningún equipo la monta"));
    if (on) mirarColaYa();
  };
  // subir / bajar: se cambia la hora de pedido (el orden de la cola)
  const mover = async (i, dir) => {
    const c = esperando[i];
    const t = (x) => Date.parse((x && x.cola || {}).pedido || 0);
    let nueva;
    if (dir === "primero") nueva = t(esperando[0]) - 1000;
    else if (dir === "arriba") nueva = i <= 1 ? t(esperando[0]) - 1000 : (t(esperando[i - 2]) + t(esperando[i - 1])) / 2;
    else nueva = i + 2 >= esperando.length ? t(esperando[esperando.length - 1]) + 1000 : (t(esperando[i + 1]) + t(esperando[i + 2])) / 2;
    await cambiar({ tipo: "carpeta", carpeta: { id: c.id, cola: { ...(c.cola || {}), pedido: new Date(Math.round(nueva)).toISOString() } } });
  };
  const quitar = async (c) => { if (!confirm("¿Quitar «" + c.nombre + "» de la cola? La carpeta se queda como estaba, sin montar.")) return; await cambiar({ tipo: "carpeta", carpeta: { id: c.id, estado: "nuevo", cola: null } }); toast("Quitada de la cola"); };
  const reintentar = async (c) => { await mandarACola(c); mirarColaYa(); };

  // lo que queda de cada montaje en marcha, y cuándo empieza cada uno de los que esperan (de uno en uno por equipo)
  const progresoDe = (c) => {
    if (local && local.id === c.id) {
      const seg = (Date.now() - local.inicio) / 1000, frac = local.frac || 0;
      return { frac, paso: local.paso, quedan: frac >= .08 ? seg / frac * (1 - frac) : Math.max(30, mediaSegundos(est, c.clips.length) - seg), seg };
    }
    const p = (c.cola && c.cola.progreso) || {};
    const desde = (Date.now() - Date.parse(p.act || c.cola.empezado || 0)) / 1000;
    return { frac: p.frac || 0, paso: p.paso || "Empezando", quedan: Math.max(0, (p.quedan || mediaSegundos(est, c.clips.length)) - desde), seg: (Date.now() - Date.parse(c.cola.empezado || 0)) / 1000 };
  };
  const nEquipos = Math.max(1, activos.filter(encendido).length);
  const libreEn = montando.map(c => progresoDe(c).quedan).concat(Array(Math.max(0, nEquipos - montando.length)).fill(0)).sort((a, b) => a - b);
  const empiezaEn = esperando.map(c => { const s = libreEn.shift() || 0; libreEn.push(s + mediaSegundos(est, c.clips.length)); libreEn.sort((a, b) => a - b); return s; });
  const nombreEquipo = (id) => (equipos.find(e => e.id === id) || {}).nombre || "otro equipo";

  const resumen = !activos.length ? "Ningún equipo monta " + negocio + ": activa uno abajo («Montar aquí»)"
    : activos.filter(encendido).length === 0 ? "Monta " + activos.map(e => e.nombre).join(" y ") + ", pero está apagado (o sin RandomStudio abierto)"
    : "Monta " + activos.map(e => e.nombre).join(" y ") + " · de una en una" + (activos.length > 1 ? " en cada equipo" : "");

  return (
    <div style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap" }}>
        <div style={{ fontFamily: "'Sora'", fontWeight: 800, fontSize: 16 }}>Cola de montaje</div>
        <span style={{ fontSize: 12, color: activos.length && activos.some(encendido) ? "var(--text-3)" : "#F59E0B" }}>{resumen}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(210px,1fr))", gap: 8 }}>
        {equipos.map(e => {
          const on = montan.includes(e.id), vivo = encendido(e);
          const suyo = montando.find(c => c.cola.montador === e.id);
          const st = !vivo ? ["Apagado", "var(--text-3)"] : !on ? ["No monta", "var(--text-3)"] : suyo ? ["Montando", "var(--gold)"] : ["Libre", "var(--green)"];
          return (
            <div key={e.id} style={{ padding: "10px 12px", borderRadius: 12, border: "1px solid " + (e.id === yo ? "var(--border-gold)" : "var(--border)"), background: "var(--card-2)", opacity: vivo ? 1 : .65, display: "flex", flexDirection: "column", gap: 6 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ width: 9, height: 9, borderRadius: 9, background: st[1] }} />
                <b style={{ fontSize: 13 }}>{e.nombre}{e.id === yo ? " (este)" : ""}</b>
                <span style={{ flex: 1 }} /><span style={{ fontSize: 11.5, fontWeight: 700, color: st[1] }}>{st[0]}</span>
              </div>
              <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{suyo ? "«" + suyo.nombre + "»" : vivo ? (e.id === yo ? "encendido" : "señales " + hace(e.visto)) : "visto " + hace(e.visto)}</div>
              <button onClick={() => ponerMonta(e, !on)} style={{ ...boton, alignSelf: "flex-start", ...(on ? { background: "rgba(74,222,128,.12)", borderColor: "rgba(74,222,128,.4)", color: "var(--green)" } : {}) }}
                title={on ? "Pulsa para que este equipo deje de montar " + negocio + " (termina lo que tenga en marcha)" : "Pulsa para que este equipo monte la cola de " + negocio + " (necesita RandomStudio abierto)"}>
                {on ? "Monta " + negocio + " · quitar" : "Montar aquí"}</button>
            </div>);
        })}
        {!equipos.length && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Ningún PC ha dado señales todavía: abre RandomStudio en el PC que va a montar.</div>}
      </div>

      <div style={titulo}>En marcha · {montando.length}</div>
      {!montando.length && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>Nada montándose.</div>}
      {montando.map(c => {
        const p = progresoDe(c);
        return (
          <div key={c.id} style={{ padding: "10px 12px", borderRadius: 11, background: "var(--card-2)", border: "1px solid var(--border-gold)", display: "flex", flexDirection: "column", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8, flexWrap: "wrap" }}>
              <b style={{ fontSize: 13.5 }}>{c.nombre}</b>
              <span style={{ fontSize: 11.5, color: "var(--text-3)" }}>en {nombreEquipo(c.cola.montador)} · {c.clips.length} clip{c.clips.length === 1 ? "" : "s"}</span>
              <span style={{ flex: 1 }} />
              <b style={{ fontSize: 13, color: "var(--gold)" }}>{Math.round((p.frac || 0) * 100)} %</b>
            </div>
            <Barra frac={p.frac} />
            <div style={{ fontSize: 11.5, color: "var(--text-2)" }}>{p.paso || "Montando"} · lleva {min(p.seg)} · quedan unos {min(p.quedan)}</div>
          </div>);
      })}

      <div style={titulo}>Esperando turno · {esperando.length}</div>
      {!esperando.length && <div style={{ fontSize: 12.5, color: "var(--text-3)" }}>La cola está vacía. Manda carpetas con «Mandar a montar».</div>}
      {esperando.map((c, i) => (
        <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 11, background: "var(--card-2)", border: "1px solid var(--border)", flexWrap: "wrap" }}>
          <span style={{ width: 24, height: 24, borderRadius: 7, background: "var(--bg-2)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 800, color: "var(--gold)" }}>{i + 1}</span>
          <div style={{ flex: "1 1 180px", minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.nombre}</div>
            <div style={{ fontSize: 11.5, color: "var(--text-3)" }}>{c.clips.length} clip{c.clips.length === 1 ? "" : "s"} · {activos.length ? (empiezaEn[i] < 30 ? "empieza ya" : "empieza en unos " + min(empiezaEn[i])) + " · tarda unos " + min(mediaSegundos(est, c.clips.length)) : "esperando a que un equipo la monte"}</div>
          </div>
          <div className="cola-mandos"><button disabled={i === 0} onClick={() => mover(i, "primero")} title="Ponerla la primera" style={{ ...boton, opacity: i === 0 ? .4 : 1 }}>⤒</button>
          <button disabled={i === 0} onClick={() => mover(i, "arriba")} title="Subir" style={{ ...boton, opacity: i === 0 ? .4 : 1 }}>↑</button>
          <button disabled={i === esperando.length - 1} onClick={() => mover(i, "abajo")} title="Bajar" style={{ ...boton, opacity: i === esperando.length - 1 ? .4 : 1 }}>↓</button>
          <button onClick={() => quitar(c)} style={{ ...boton, color: "var(--red)", borderColor: "rgba(248,113,113,.35)" }}>Quitar</button></div>
        </div>))}

      {fallidas.length > 0 && <>
        <div style={{ ...titulo, color: "var(--red)" }}>Fallaron · {fallidas.length}</div>
        {fallidas.map(c => (
          <div key={c.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 11, background: "var(--card-2)", border: "1px solid rgba(248,113,113,.35)", flexWrap: "wrap" }}>
            <div style={{ flex: "1 1 200px", minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{c.nombre}</div>
              <div style={{ fontSize: 11.5, color: "var(--red)" }}>{c.error || "El montaje no acabó"}</div>
            </div>
            <button onClick={() => reintentar(c)} style={boton}>Reintentar</button>
          </div>))}
      </>}

      {hechas.length > 0 && <>
        <button onClick={() => setVerHistorial(v => !v)} style={{ alignSelf: "flex-start", fontSize: 12, color: "var(--text-3)", fontWeight: 700 }}>{verHistorial ? "Ocultar las montadas" : "Ver las montadas (" + hechas.length + ")"}</button>
        {verHistorial && hechas.slice(0, 30).map(c => (
          <div key={c.id} style={{ fontSize: 12.5, color: "var(--text-2)", padding: "4px 2px" }}><b style={{ color: "var(--green)" }}>Montado</b> · {c.nombre} · {hace(c.cola.terminado)}{c.cola.montador ? " en " + nombreEquipo(c.cola.montador) : ""}</div>))}
      </>}
    </div>);
}
