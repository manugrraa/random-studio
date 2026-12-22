/* RandomFit (1-12): las pantallas. Hoy · Rutinas · Progreso (estadísticas + historial) · Ejercicios · Entrenador · Ajustes.
 * El Perfil está en perfil.jsx. */
import React from "react";
import * as M from "./modelo";
import { EQUIPOS, GRUPOS, MUSCULOS } from "./ejercicios";
import { AMARILLO, AZUL, Barras, BarraObjetivo, Boton, Campo, Cifra, Entrada, EntradaNum, EntradaRango, fechaCorta, fechaLarga, Ic, Linea, miles, mmss, NARANJA, NARANJA_SUAVE, Pregunta, ROJO, Selector, Seg, Tarjeta, useMovil, Vacio, Ventana, VERDE, tx } from "./ui";
import { Maniqui } from "./musculos";
import { DemoEjercicio } from "./demo";
import { activarAvisos, estadoAvisos, probarAvisos } from "./aviso_descanso";
import * as P from "./pautas";
import { OBJETIVOS } from "./generador";
import { FilaFisico } from "./fisico";
import { TarjetaObjetivo } from "./objetivo";
import { modo } from "./social";
import { VERSION_FIT } from "./version";
const { useState, useMemo, useEffect } = React;

const resumenRutina = (est, r) => { const ms = new Set((r.ejercicios || []).map(x => MUSCULOS[M.ejercicio(est, x.ej).m]).filter(Boolean)); return [...ms].slice(0, 5).join(" · "); };
const seriesRutina = (r) => (r.ejercicios || []).reduce((a, x) => a + (x.series || []).filter(s => s.t !== "a").length, 0);

// ================================================================== HOY
export function Hoy({ est, empezar, enCurso, ir, abrirEntreno, apuntarPeso }) {
  const hoy = M.hoyISO(), f = M.fase(est, hoy), r = M.rutinaDeHoy(est, hoy), ra = M.racha(est, hoy);
  const lunes = M.lunesDe(hoy), hechos = M.resumen(est, lunes, M.sumarDias(lunes, 6)).lista;
  const hechoHoy = hechos.filter(e => e.fecha === hoy);
  const peso = M.vivas(est.medidas).filter(m => m.peso).sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  const g = M.seriesPorGrupo(est, lunes, M.sumarDias(lunes, 6));
  const falta = M.diaSemana(hoy) >= 4 ? Object.entries(g).filter(([k, v]) => v < 6 && k !== "Abdomen").map(([k]) => k) : [];
  const movil = useMovil();
  const manu = M.esManu(est), enero = !manu || hoy >= "2027-01-01";   // (22-12) su plan de cardio y su creatina son suyos: a los demás les salían también
  return (
    <div className="rf-rejilla">
      <Tarjeta style={{ gridColumn: "1 / -1", background: "linear-gradient(135deg, rgba(255,122,26,.16), var(--card) 60%)" }}>
        <div style={{ fontSize: tx(13), color: "var(--text-2)", fontWeight: 600 }}>{fechaLarga(hoy)} · <span style={{ color: NARANJA }}>{f.nombre}</span></div>
        {hechoHoy.length ? <>
          <div style={{ fontSize: 22, fontWeight: 800 }}>Hoy ya has entrenado</div>
          {hechoHoy.map(e => <button key={e.id} onClick={() => abrirEntreno(e)} style={{ textAlign: "left", fontSize: tx(14), color: "var(--text-2)" }}><b style={{ color: "var(--text)" }}>{e.nombre}</b> · {M.duracionMin(e)} min · {miles(M.volumenEntreno(est, e))} kg · {M.seriesEntreno(e)} series</button>)}
        </> : r ? <>
          <div style={{ fontSize: tx(13), color: "var(--text-3)", fontWeight: 700, textTransform: "uppercase" }}>Hoy toca</div>
          <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.15 }}>{r.nombre}</div>
          <div style={{ fontSize: tx(13.5), color: "var(--text-2)" }}>{(r.ejercicios || []).length} ejercicios · {seriesRutina(r)} series · {resumenRutina(est, r)}</div>
          <div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.5 }}>{f.texto}</div>
          {!enCurso && <Boton tipo="naranja" icono="play" onClick={() => empezar(r)} style={{ alignSelf: movil ? "stretch" : "flex-start", padding: movil ? "17px 22px" : "13px 22px", fontSize: movil ? 17 : 15.5 }}>Empezar entreno</Boton>}
        </> : <>
          <div style={{ fontSize: 22, fontWeight: 800 }}>Hoy toca descanso</div>
          <div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.5 }}>El músculo crece descansando. {enero ? "Si te apetece, 20 minutos de cinta inclinada a ritmo de poder hablar." : "Si te apetece moverte, 10-15 minutos caminando en cinta inclinada."}</div>
          {!enCurso && <Boton icono="rutinas" onClick={() => ir("rutinas")} style={{ alignSelf: "flex-start" }}>Entrenar igualmente</Boton>}
        </>}
      </Tarjeta>

      <Tarjeta titulo="Esta semana" accion={<span style={{ fontSize: tx(12.5), color: "var(--text-3)", display: "flex", alignItems: "center", gap: 4 }}><Ic n="fuego" tam={14} color={ra.semanas ? NARANJA : "var(--text-3)"} />{ra.semanas} {ra.semanas === 1 ? "semana" : "semanas"} de racha</span>}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 6 }}>
          {M.DIAS_C.map((d, i) => {
            const dia = M.sumarDias(lunes, i), hecho = hechos.some(e => e.fecha === dia), letra = M.letraPlan(est, (est.ajustes.plan || {})[i]), esHoy = dia === hoy;
            return <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
              <span style={{ fontSize: tx(11.5), color: esHoy ? NARANJA : "var(--text-3)", fontWeight: 700 }}>{d}</span>
              <span style={{ width: "100%", maxWidth: 34, aspectRatio: "1 / 1", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: tx(13), boxSizing: "border-box",
                background: hecho ? NARANJA : letra ? "var(--card-2)" : "transparent", color: hecho ? "#1a0b00" : letra ? "var(--text-2)" : "var(--text-3)", border: esHoy && !hecho ? "1.5px solid " + NARANJA : "1px solid " + (letra ? "var(--border)" : "transparent") }}>
                {hecho ? <Ic n="check" tam={16} grueso={3} /> : letra || "·"}</span>
            </div>;
          })}
        </div>
        <div style={{ fontSize: tx(13.5), color: "var(--text-2)" }}><b style={{ color: "var(--text)" }}>{ra.estaSemana}</b> de {ra.objetivo} días (mínimo {ra.min}).{ra.estaSemana >= ra.objetivo ? " Semana completa." : ""}</div>
      </Tarjeta>

      <Tarjeta titulo="Tu entrenador">
        <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.5 }}>
          {!peso && <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><span style={{ flex: 1, minWidth: 180 }}>Falta tu <b style={{ color: "var(--text)" }}>peso</b>: con él calculo tu proteína diaria y sigo tu evolución.</span><Boton peque tipo="naranja" icono="peso" onClick={apuntarPeso}>Apuntar peso</Boton></div>}
          {peso && <div>Proteína: <b style={{ color: "var(--text)" }}>{Math.round(peso.peso * 1.6)}-{Math.round(peso.peso * 2)} g al día</b> (1,6-2 g por kilo; pesas {M.kgTxt(peso.peso)} kg).{manu ? " Creatina 3-5 g, todos los días." : ""}</div>}
          {falta.length > 0 && <div style={{ color: AMARILLO }}>Esta semana van cortos: {falta.join(", ")}. Si puedes, mételos en el próximo entreno.</div>}
          {!manu ? <div>Cardio: 2-3 días de 15-30 minutos a un ritmo en el que puedas hablar, después de las pesas.</div>
            : !enero ? <div>Cardio: empieza en serio en enero (15 min de cinta inclinada, 3 veces por semana, después de las pesas).</div>
            : <div>Cardio: {hoy < "2027-01-15" ? "3 × 15 min" : hoy < "2027-02-01" ? "3 × 20 min" : hoy < "2027-03-01" ? "3 × 25-30 min + 1 de intervalos en bici" : "3 × 30-35 min + 1-2 de intervalos"} en zona 2, después de las pesas.</div>}
          <Boton peque icono="entrenador" onClick={() => ir("entrenador")} style={{ alignSelf: "flex-start" }}>Ver el plan</Boton>
        </div>
      </Tarjeta>

      {hechos.length > 0 && <Tarjeta titulo="Lo último" style={{ gridColumn: "1 / -1" }}>
        {M.terminados(est).slice(0, 3).map(e => <FilaEntreno key={e.id} est={est} e={e} onClick={() => abrirEntreno(e)} />)}
      </Tarjeta>}
    </div>);
}

export function FilaEntreno({ est, e, onClick }) {
  return <button onClick={onClick} style={{ display: "flex", alignItems: "center", gap: 12, textAlign: "left", padding: "8px 0", borderTop: "1px solid var(--border)", width: "100%" }}>
    <div style={{ width: 44, flex: "none", textAlign: "center" }}><div style={{ fontSize: 18, fontWeight: 800, lineHeight: 1 }}>{Number(e.fecha.slice(8))}</div><div style={{ fontSize: tx(11), color: "var(--text-3)", textTransform: "uppercase" }}>{fechaCorta(e.fecha).split(" ")[1]}</div></div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontWeight: 700, fontSize: tx(14.5), whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{e.nombre}</div>
      <div style={{ fontSize: tx(12.5), color: "var(--text-3)" }}>{M.duracionMin(e)} min · {miles(M.volumenEntreno(est, e))} kg · {M.seriesEntreno(e)} series</div>
    </div>
    <Ic n="der" tam={16} color="var(--text-3)" />
  </button>;
}

// ================================================================== RUTINAS
export function Rutinas({ est, cambiar, empezar, enCurso, toast }) {
  const [editar, setEditar] = useState(null);
  const movil = useMovil(), deHoy = M.rutinaDeHoy(est);
  const [abiertas, setAbiertas] = useState({});        // (22-12) en el móvil las carpetas se pliegan: { id: true/false } lo que haya tocado
  const [pregunta, setPregunta] = useState(null);      // (2-12) nueva carpeta / renombrar (window.prompt no existe en la app del PC)
  const carpetas = M.vivas(est.carpetas).sort((a, b) => (a.orden || 0) - (b.orden || 0));
  const sinCarpeta = M.vivas(est.rutinas).filter(r => !carpetas.some(c => c.id === r.carpeta));
  const grupos = [...carpetas.map(c => ({ c, rs: M.vivas(est.rutinas).filter(r => r.carpeta === c.id) })), ...(sinCarpeta.length ? [{ c: { id: "", nombre: "Sin carpeta" }, rs: sinCarpeta }] : [])];
  // en el móvil sale abierta la carpeta que usa ahora (la de hoy o la de su plan); las demás, a un toque
  const plan = Object.values((est.ajustes || {}).plan || {}), enUso = (rs) => rs.some(r => (deHoy && r.id === deHoy.id) || plan.includes(r.id));
  const abierta = (c, rs) => !movil || (c.id in abiertas ? abiertas[c.id] : grupos.length < 2 || (grupos.some(g => enUso(g.rs)) ? enUso(rs) : grupos[grupos.length - 1].rs === rs));
  const nuevaCarpeta = () => setPregunta({ titulo: "Nueva carpeta", aceptar: "Crear", onAceptar: (n) => { if (n) cambiar(e => M.poner(e, "carpetas", { id: M.uid("c"), nombre: n, orden: carpetas.length }), "Carpeta creada"); setPregunta(null); } });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <TarjetaObjetivo est={est} cambiar={cambiar} toast={toast} />
      <div className="rf-tres" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Boton tipo={movil ? "normal" : "naranja"} icono="mas" onClick={() => setEditar({ id: M.uid("r"), nombre: "", carpeta: (carpetas[carpetas.length - 1] || {}).id || "", ejercicios: [], nota: "", nueva: true })}>Nueva rutina</Boton>
        <Boton icono="carpeta" onClick={nuevaCarpeta}>Nueva carpeta</Boton>
        {!enCurso && <Boton icono="play" onClick={() => empezar(null)}>Entreno libre</Boton>}
      </div>
      {grupos.map(({ c, rs }) => (
        <div key={c.id || "sin"} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {movil ? <button onClick={() => setAbiertas(a => ({ ...a, [c.id]: !abierta(c, rs) }))} aria-expanded={abierta(c, rs)} style={{ flex: 1, minWidth: 0, minHeight: 48, display: "flex", alignItems: "center", gap: 10, textAlign: "left", color: "var(--text-2)" }}>
              <Ic n={abierta(c, rs) ? "abajo" : "der"} tam={18} color="var(--text-3)" /><b style={{ fontSize: 16, color: "var(--text)", flex: 1, minWidth: 0 }}>{c.nombre}</b><span className="rf-cuantas" style={{ fontSize: tx(13), color: "var(--text-3)", whiteSpace: "nowrap" }}>{rs.length} {rs.length === 1 ? "rutina" : "rutinas"}</span></button>
              : <><Ic n="carpeta" tam={16} color="var(--text-3)" /><b style={{ fontSize: tx(14), color: "var(--text-2)", flex: 1 }}>{c.nombre}</b></>}
            {c.id && <button title="Renombrar o borrar la carpeta" className="rf-toque" style={{ color: "var(--text-3)" }} onClick={() => setPregunta({ titulo: "Carpeta", inicial: c.nombre,
              texto: "Déjalo vacío para borrar la carpeta (sus rutinas se quedan, sin carpeta).",
              onAceptar: (n) => { if (!n) cambiar(e => M.borrar(e, "carpetas", c.id), "Carpeta borrada"); else cambiar(e => M.poner(e, "carpetas", { ...c, nombre: n })); setPregunta(null); } })}><Ic n="lapiz" tam={15} /></button>}
          </div>
          {abierta(c, rs) && <div className="rf-rejilla">
            {rs.sort((a, b) => (a.orden || 0) - (b.orden || 0)).map(r => (
              <Tarjeta key={r.id} pad={14}>
                <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {movil && deHoy && deHoy.id === r.id && <div style={{ fontSize: tx(12), fontWeight: 800, color: NARANJA, textTransform: "uppercase", letterSpacing: ".04em" }}>Hoy toca</div>}
                    <div style={{ fontWeight: 800, fontSize: 16 }}>{r.nombre}</div>
                    <div style={{ fontSize: tx(12.5), color: "var(--text-3)", marginTop: 3 }}>{(r.ejercicios || []).length} ejercicios · {seriesRutina(r)} series · {resumenRutina(est, r)}</div>
                  </div>
                  <button onClick={() => setEditar(r)} title="Editar" className="rf-toque" style={{ color: "var(--text-2)", padding: 4 }}><Ic n="lapiz" tam={17} /></button>
                </div>
                <div className="rf-dos" style={{ fontSize: tx(13), color: "var(--text-2)", lineHeight: 1.55 }}>{(r.ejercicios || []).map(x => M.ejercicio(est, x.ej).nombre).join(" · ")}</div>
                {!enCurso && <Boton tipo="naranja" peque icono="play" onClick={() => empezar(r)} style={{ alignSelf: movil ? "stretch" : "flex-start" }}>Empezar</Boton>}
              </Tarjeta>))}
            {!rs.length && <div style={{ fontSize: tx(13), color: "var(--text-3)" }}>Carpeta vacía.</div>}
          </div>}
        </div>))}
      {pregunta && <Pregunta {...pregunta} onCerrar={() => setPregunta(null)} />}
      {editar && <EditarRutina est={est} rutina={editar} onCerrar={() => setEditar(null)}
        onGuardar={(r) => { const { nueva, ...x } = r; cambiar(e => M.poner(e, "rutinas", x), "Rutina guardada"); setEditar(null); }}
        onBorrar={(r) => { if (!confirm("¿Borrar la rutina «" + r.nombre + "»? Los entrenos que hiciste con ella se quedan.")) return; cambiar(e => M.borrar(e, "rutinas", r.id), "Rutina borrada"); setEditar(null); }}
        onDuplicar={(r) => { cambiar(e => M.poner(e, "rutinas", { ...r, nueva: undefined, id: M.uid("r"), nombre: r.nombre + " (copia)", ejercicios: r.ejercicios.map(x => ({ ...x, id: M.uid("re") })) }), "Rutina duplicada"); setEditar(null); }} />}
    </div>);
}

function EditarRutina({ est, rutina, onCerrar, onGuardar, onBorrar, onDuplicar }) {
  const [r, setR] = useState(() => JSON.parse(JSON.stringify(rutina)));
  const [elegir, setElegir] = useState(false);
  const movil = useMovil();
  const [verEj, setVerEj] = useState(null);   // (22-12) en el móvil, los ejercicios plegados y se abre el que se toca (id)
  const [alt, setAlt] = useState(null);   // (16-12) índice del ejercicio cuyas alternativas se miran
  const carpetas = M.vivas(est.carpetas);
  const ponEj = (i, c) => setR(x => ({ ...x, ejercicios: x.ejercicios.map((y, j) => j === i ? { ...y, ...c } : y) }));
  const mover = (i, d) => setR(x => { const l = x.ejercicios.slice(), j = i + d; if (j < 0 || j >= l.length) return x; [l[i], l[j]] = [l[j], l[i]]; return { ...x, ejercicios: l }; });
  const ent = (v) => { const x = String(v).replace(/\D/g, "").slice(0, 4); return x === "" ? null : +x; };   // solo números enteros (antes una letra daba «NaN»)
  // (22-12) al guardar: reps mínimas y máximas en orden y nunca a 0
  const listo = () => ({ ...r, nombre: r.nombre.trim(), ejercicios: r.ejercicios.map(x => { if (!x.rango) return x; const [a, b] = [x.rango[0] || x.rango[1] || 8, x.rango[1] || x.rango[0] || 12]; return { ...x, rango: [Math.min(a, b), Math.max(a, b)] }; }) });
  return (
    <Ventana titulo={rutina.nueva ? "Nueva rutina" : "Editar rutina"} onCerrar={onCerrar} ancho={620} pie={<>
      {!rutina.nueva && <Boton tipo="rojo" icono="basura" onClick={() => onBorrar(rutina)} title="Borrar" />}
      {!rutina.nueva && <Boton icono="copiar" onClick={() => onDuplicar(r)} title="Duplicar" />}
      <span style={{ flex: 1 }} />
      <Boton onClick={onCerrar}>Cancelar</Boton>
      <Boton tipo="naranja" disabled={!r.nombre.trim()} onClick={() => onGuardar(listo())}>Guardar</Boton></>}>
      <Campo etiqueta="Nombre"><Entrada value={r.nombre} onChange={e => setR({ ...r, nombre: e.target.value })} placeholder="A · Espalda y bíceps" /></Campo>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
        <Campo etiqueta="Carpeta"><Selector value={r.carpeta || ""} onChange={e => setR({ ...r, carpeta: e.target.value })}><option value="">Sin carpeta</option>{carpetas.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}</Selector></Campo>
        <Campo etiqueta="Orden"><Entrada inputMode="numeric" value={r.orden == null ? "" : r.orden} onChange={e => setR({ ...r, orden: ent(e.target.value) })} /></Campo>
      </div>
      <Campo etiqueta="Nota"><Entrada value={r.nota || ""} onChange={e => setR({ ...r, nota: e.target.value })} placeholder="Lunes. RIR 1-2…" /></Campo>
      {r.ejercicios.map((x, i) => { const e = M.ejercicio(est, x.ej); return (
        <div key={x.id} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
          {movil && <button onClick={() => setVerEj(verEj === x.id ? null : x.id)} aria-expanded={verEj === x.id} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 48, textAlign: "left", margin: "-4px 0" }}>
            <span style={{ flex: 1, minWidth: 0 }}><b style={{ color: NARANJA, fontSize: 16 }}>{i + 1}. {e.nombre}</b><span style={{ display: "block", fontSize: tx(14), color: "var(--text-2)", marginTop: 2 }}>{(x.series || []).filter(s => s.t !== "a").length} series{x.rango ? " · " + (x.rango[0] || "?") + "-" + (x.rango[1] || "?") + " reps" : ""}{x.descanso ? " · descanso " + mmss(x.descanso) : ""}</span></span>
            <Ic n={verEj === x.id ? "arriba" : "abajo"} tam={20} color="var(--text-3)" /></button>}
          {(!movil || verEj === x.id) && <>
          <div className="rf-iconos" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {!movil && <b style={{ flex: 1, minWidth: 0, color: NARANJA }}>{i + 1}. {e.nombre}</b>}
            <button onClick={() => setAlt(i)} style={{ color: "var(--text-3)", padding: 3 }} title="Alternativas (si no está la máquina)"><Ic n="copiar" tam={16} /></button>
            <button onClick={() => mover(i, -1)} style={{ color: "var(--text-3)", padding: 3 }} title="Subir"><Ic n="arriba" tam={16} /></button>
            <button onClick={() => mover(i, 1)} style={{ color: "var(--text-3)", padding: 3 }} title="Bajar"><Ic n="abajo" tam={16} /></button>
            <button onClick={() => setR(y => ({ ...y, ejercicios: y.ejercicios.filter((_, j) => j !== i) }))} style={{ color: ROJO, padding: 3 }} title="Quitar"><Ic n="x" tam={16} /></button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
            <Campo etiqueta="Reps mín."><Entrada inputMode="numeric" value={x.rango ? x.rango[0] || "" : ""} onChange={ev => ponEj(i, { rango: [ent(ev.target.value) || 0, x.rango ? x.rango[1] : 12] })} /></Campo>
            <Campo etiqueta="Reps máx."><Entrada inputMode="numeric" value={x.rango ? x.rango[1] || "" : ""} onChange={ev => ponEj(i, { rango: [x.rango ? x.rango[0] : 8, ent(ev.target.value) || 0] })} /></Campo>
            <Campo etiqueta="Descanso (s)"><Entrada inputMode="numeric" value={x.descanso == null ? "" : x.descanso} onChange={ev => ponEj(i, { descanso: ent(ev.target.value) })} /></Campo>
          </div>
          <div className="rf-series" style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            {(x.series || []).map((s, k) => (
              <div key={k} className="rf-serie" style={{ display: "flex", alignItems: "center", gap: 4, background: "var(--card-2)", borderRadius: 9, padding: "4px 4px 4px 8px" }}>
                <button onClick={() => ponEj(i, { series: x.series.map((y, j) => j === k ? { ...y, t: y.t === "a" ? "n" : "a" } : y) })} title="Aproximación (no cuenta) o normal"
                  style={{ fontSize: tx(12), fontWeight: 800, color: s.t === "a" ? AMARILLO : "var(--text-3)" }}>{s.t === "a" ? "A" : k + 1 - x.series.slice(0, k).filter(y => y.t === "a").length}</button>
                {(e.tipo === "peso" || e.tipo === "asistido") && <EntradaNum tipo="kg" style={{ width: 54 }} placeholder="kg" valor={s.kg} onCambio={kg => ponEj(i, { series: x.series.map((y, j) => j === k ? { ...y, kg } : y) })} />}
                <button onClick={() => ponEj(i, { series: x.series.filter((_, j) => j !== k) })} style={{ color: "var(--text-3)", padding: 2 }} title="Quitar serie"><Ic n="x" tam={13} /></button>
              </div>))}
            <Boton peque icono="mas" onClick={() => ponEj(i, { series: [...(x.series || []), { t: "n", kg: (x.series || []).length ? x.series[x.series.length - 1].kg : null }] })}>Serie</Boton>
          </div>
          <Entrada value={x.nota || ""} onChange={ev => ponEj(i, { nota: ev.target.value })} placeholder="Nota (superserie, agarre…)" style={{ fontSize: tx(14), padding: "8px 10px" }} />
          </>}
        </div>); })}
      <Boton icono="mas" onClick={() => setElegir(true)} style={{ background: NARANJA_SUAVE, color: NARANJA, border: "1px solid rgba(255,122,26,.35)" }}>Añadir ejercicio</Boton>
      {elegir && <EligeEjercicio est={est} onCerrar={() => setElegir(false)} onElegir={(id) => {
        // (16-12) reps, descanso y series según su objetivo (pautas.js)
        const e = M.ejercicio(est, id), pa = P.pautaDe(est, id);
        const nid = M.uid("re"); setVerEj(nid);
        setR(x => ({ ...x, ejercicios: [...x.ejercicios, { id: nid, ej: id, rango: pa.rango, descanso: pa.descanso, nota: "",
          series: e.tipo === "cardio" ? [{ t: "n", kg: null }] : Array.from({ length: pa.series }, () => ({ t: "n", kg: null })) }] }));
        setElegir(false);
      }} />}
      {alt != null && r.ejercicios[alt] && <EligeEjercicio est={est} parecidoA={r.ejercicios[alt].ej} onCerrar={() => setAlt(null)} onElegir={(id) => {
        // (22-12) otra máquina, otros pesos: se vacían (se quedaban los de la anterior); reps y descanso, los suyos si se apunta distinto
        const x = r.ejercicios[alt], pa = P.pautaDe(est, id), mismo = M.ejercicio(est, id).tipo === M.ejercicio(est, x.ej).tipo;
        ponEj(alt, { ej: id, series: (x.series || []).map(s => ({ ...s, kg: null })), ...(mismo ? {} : { rango: pa.rango, descanso: pa.descanso }) }); setAlt(null);
      }} />}
    </Ventana>);
}

// ================================================================== EJERCICIOS
export function EligeEjercicio({ est, onElegir, onCerrar, parecidoA }) {
  const [q, setQ] = useState(""), [m, setM] = useState("");
  const [crear, setCrear] = useState(false);
  const norm = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const lista = M.todosLosEjercicios(est).filter(e => (!m || e.m === m || (e.s || []).includes(m)) && (!q || norm(e.nombre).includes(norm(q)) || norm(MUSCULOS[e.m]).includes(norm(q))));
  return (
    <Ventana titulo={parecidoA ? "Alternativas a " + M.ejercicio(est, parecidoA).nombre : "Elegir ejercicio"} onCerrar={onCerrar} ancho={560}>
      {/* (16-12) él: «no puedo hacerla porque no está la máquina… otra opción lo más parecida a esa» */}
      {parecidoA && !q && !m && (() => { const al = P.alternativas(est, parecidoA, 6); return al.length ? <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <div style={{ fontSize: tx(12), fontWeight: 800, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".04em" }}>Las más parecidas</div>
        {al.map(a => <button key={a.id} onClick={() => onElegir(a.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 4px", borderBottom: "1px solid var(--border)", textAlign: "left" }}>
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: tx(14.5) }}>{a.nombre}</div><div style={{ fontSize: tx(12), color: "var(--text-3)" }}>{a.por} · {EQUIPOS[a.eq] || ""}</div></div>
          <span style={{ fontSize: tx(12.5), fontWeight: 800, color: a.parecido >= 85 ? NARANJA : "var(--text-3)" }}>{a.parecido} %</span></button>)}
        <div style={{ fontSize: tx(12), fontWeight: 800, color: "var(--text-3)", textTransform: "uppercase", letterSpacing: ".04em", marginTop: 10 }}>Todos los ejercicios</div>
      </div> : null; })()}
      <Entrada autoFocus={!("ontouchstart" in window) && !parecidoA} value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar: jalón, prensa, bíceps…" />
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2, flexShrink: 0 }}>
        {[["", "Todos"], ...Object.entries(MUSCULOS)].map(([k, v]) => <button key={k} onClick={() => setM(k)} className="rf-chip" style={{ flex: "none", borderRadius: 99, padding: "6px 11px", fontSize: tx(12.5), fontWeight: 700, border: "1px solid " + (m === k ? NARANJA : "var(--border)"), background: m === k ? NARANJA_SUAVE : "var(--card)", color: m === k ? NARANJA : "var(--text-2)" }}>{v}</button>)}
      </div>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {lista.map(e => <button key={e.id} onClick={() => onElegir(e.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 4px", borderBottom: "1px solid var(--border)", textAlign: "left" }}>
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: tx(14.5) }}>{e.nombre}</div><div style={{ fontSize: tx(12), color: "var(--text-3)" }}>{MUSCULOS[e.m]} · {EQUIPOS[e.eq] || ""}</div></div>
          <Ic n="mas" tam={18} color={NARANJA} /></button>)}
        {!lista.length && <Vacio texto="No hay ninguno así." />}
      </div>
      <Boton icono="mas" onClick={() => setCrear(true)}>Crear un ejercicio</Boton>
      {crear && <CrearEjercicio inicial={q} onCerrar={() => setCrear(false)} onCrear={(e) => { setCrear(false); onElegir(e.id, e); }} />}
    </Ventana>);
}

/** Ejercicio propio (se guarda en est.propios al usarlo: lo hace FitApp a través de cambiar). */
let _crearPropio = null;
export const registrarCrearPropio = (fn) => { _crearPropio = fn; };
function CrearEjercicio({ inicial, onCerrar, onCrear }) {
  const [e, setE] = useState({ nombre: inicial || "", m: "pecho", eq: "maquina", tipo: "peso" });
  return (
    <Ventana titulo="Ejercicio nuevo" onCerrar={onCerrar} pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton>
      <Boton tipo="naranja" style={{ flex: 1 }} disabled={!e.nombre.trim()} onClick={() => { const x = { ...e, id: M.uid("p"), nombre: e.nombre.trim(), s: [], como: "" }; _crearPropio && _crearPropio(x); onCrear(x); }}>Crear</Boton></>}>
      <Campo etiqueta="Nombre"><Entrada value={e.nombre} onChange={ev => setE({ ...e, nombre: ev.target.value })} /></Campo>
      <Campo etiqueta="Músculo principal"><Selector value={e.m} onChange={ev => setE({ ...e, m: ev.target.value })}>{Object.entries(MUSCULOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Selector></Campo>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
        <Campo etiqueta="Equipamiento"><Selector value={e.eq} onChange={ev => setE({ ...e, eq: ev.target.value })}>{Object.entries(EQUIPOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Selector></Campo>
        <Campo etiqueta="Se apunta"><Selector value={e.tipo} onChange={ev => setE({ ...e, tipo: ev.target.value })}>
          <option value="peso">kg × reps</option><option value="asistido">ayuda kg × reps</option><option value="corporal">reps (peso corporal)</option><option value="tiempo">segundos</option><option value="cardio">minutos y km</option></Selector></Campo>
      </div>
    </Ventana>);
}

/** (2-12) él: «en cada ejercicio puedas poner notas, y una de las notas que venga ya para escribir la altura del asiento».
 *  Se quedan con el ejercicio (no con un entreno) y salen cada vez que lo haces. */
export function NotasEjercicio({ est, id, cambiarEst, onCerrar }) {
  const e = M.ejercicio(est, id), nt = M.notasDe(est, id);
  const [asiento, setAsiento] = useState(nt.asiento || ""), [nota, setNota] = useState(nt.nota || "");
  const guardar = () => { cambiarEst(x => M.ponerNotas(x, id, { asiento: asiento.trim(), nota: nota.trim() }), "Notas guardadas"); onCerrar(); };
  return (
    <Ventana titulo={"Notas · " + e.nombre} onCerrar={onCerrar} ancho={460} pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="naranja" onClick={guardar} style={{ flex: 1 }}>Guardar</Boton></>}>
      <Campo etiqueta="Altura del asiento" ayuda="El número o la posición de la máquina (por ejemplo 4, o «agujero 6»)."><Entrada autoFocus value={asiento} onChange={ev => setAsiento(ev.target.value)} placeholder="4" /></Campo>
      <Campo etiqueta="Notas" ayuda="Respaldo, agarre, en qué máquina, lo que notes…">
        <textarea value={nota} onChange={ev => setNota(ev.target.value)} rows={4} placeholder="Respaldo en la 2, agarre neutro…"
          style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, fontFamily: "inherit", resize: "vertical" }} /></Campo>
    </Ventana>);
}

export function InfoEjercicio({ est, id, onCerrar, cambiarEst }) {
  const e = M.ejercicio(est, id), ss = M.sesionesDe(est, id), rec = M.records(est, id);
  const [ver, setVer] = useState("e1rm");
  const [notas, setNotas] = useState(false);
  // (22-12) cada tipo con lo suyo: en plancha y cardio la gráfica pintaba «repeticiones» (siempre 0); en asistidas, menos ayuda es mejor
  const VER = { peso: [["e1rm", "1RM est.", "kg"], ["peso", "Peso máx.", "kg"], ["vol", "Volumen", "kg"]], asistido: [["ayuda", "Ayuda", "kg"], ["reps", "Reps máx.", "reps"]], corporal: [["reps", "Reps máx.", "reps"], ["lastre", "Lastre", "kg"]],
    tiempo: [["seg", "Segundos", "s"]], cardio: [["min", "Minutos", "min"], ["km", "Distancia", "km"]] }[e.tipo] || [["reps", "Reps máx.", "reps"]];
  const que = VER.find(x => x[0] === ver) || VER[0];
  const ayudaDe = (s) => { const l = s.normales.filter(y => y.kg != null && y.kg !== "").map(y => +y.kg); return l.length ? Math.min(...l) : null; };
  const valorDe = (s) => ({ e1rm: Math.round(s.mejorE1 * 10) / 10, peso: s.pesoMax, vol: s.vol, reps: s.repsMax, lastre: s.pesoMax, ayuda: ayudaDe(s), seg: s.segMax, min: s.minTot, km: s.kmTot })[que[0]];
  const pts = ss.slice().reverse().map(s => ({ x: fechaCorta(s.fecha), y: valorDe(s), info: e.tipo === "tiempo" || e.tipo === "cardio" ? "" : s.normales.map(y => (y.kg ? M.kgTxt(y.kg) + "×" : "") + (y.reps || 0)).join(" · ") })).filter(p => p.y != null);
  const conPeso = e.tipo === "peso";
  return (
    <Ventana titulo={e.nombre} onCerrar={onCerrar} ancho={600}>
      <div style={{ fontSize: tx(13), color: "var(--text-3)" }}>{MUSCULOS[e.m]}{(e.s || []).length ? " · también " + e.s.map(x => MUSCULOS[x]).join(", ").toLowerCase() : ""} · {EQUIPOS[e.eq] || ""}</div>
      <DemoEjercicio id={e.id} sexo={(est.perfil || {}).sexo === "mujer" ? "mujer" : "hombre"} />
      <Maniqui ej={e} sexo={(est.perfil || {}).sexo === "mujer" ? "mujer" : "hombre"} />
      {e.como && <div style={{ fontSize: tx(14), color: "var(--text-2)", lineHeight: 1.55 }}><b style={{ color: "var(--text)" }}>Cómo se hace. </b>{e.como}</div>}
      {(() => { const nt = M.notasDe(est, id); return (nt.asiento || nt.nota || cambiarEst) ? (
        <div style={{ display: "flex", gap: 8, alignItems: "flex-start", background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: "10px 12px", fontSize: tx(13.5), color: "var(--text-2)" }}>
          <Ic n="nota" tam={16} /><div style={{ flex: 1, minWidth: 0, lineHeight: 1.5 }}>{nt.asiento ? <b style={{ color: "var(--text)" }}>Asiento {nt.asiento}. </b> : null}{nt.nota || (!nt.asiento ? "Sin notas (altura del asiento, agarre…)." : "")}</div>
          {cambiarEst && <Boton peque onClick={() => setNotas(true)}>{nt.asiento || nt.nota ? "Cambiar" : "Añadir"}</Boton>}
        </div>) : null; })()}
      {notas && <NotasEjercicio est={est} id={id} cambiarEst={cambiarEst} onCerrar={() => setNotas(false)} />}
      {(() => { const al = P.alternativas(est, id, 4); return al.length ? <div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.55 }}>
        <b style={{ color: "var(--text)" }}>Si no está la máquina: </b>{al.map(a => a.nombre + " (" + a.parecido + " %)").join(" · ")}</div> : null; })()}
      {ss.length > 0 ? <>
        {conPeso && <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
          <Cifra peque etiqueta="1RM estimado" valor={M.kgTxt(Math.round(rec.e1rm * 10) / 10) + " kg"} />
          <Cifra peque etiqueta="Peso máximo" valor={M.kgTxt(rec.peso) + " kg"} />
          <Cifra peque etiqueta="Mejor volumen" valor={miles(rec.vol) + " kg"} />
        </div>}
        <Seg valor={que[0]} onCambio={setVer} opciones={VER.map(x => ({ id: x[0], nombre: x[1] }))} />
        <Linea puntos={pts} unidad={que[2]} />
        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {ss.slice(0, 12).map(s => <div key={s.entrenoId} style={{ fontSize: tx(13), display: "flex", gap: 10, borderTop: "1px solid var(--border)", paddingTop: 6 }}>
            <span style={{ width: 60, color: "var(--text-3)", flex: "none" }}>{fechaCorta(s.fecha)}</span>
            <span style={{ color: "var(--text-2)" }}>{s.series.map(y => e.tipo === "cardio" ? (y.min || 0) + " min" + (y.km ? " " + M.kgTxt(y.km) + " km" : "") : e.tipo === "tiempo" ? (y.seg || 0) + " s" : (y.kg ? M.kgTxt(y.kg) + " × " : "") + (y.reps || 0) + (y.rir != null && y.rir !== "" ? " @" + y.rir : "")).join("  ·  ")}</span>
          </div>)}
        </div>
      </> : <div style={{ fontSize: tx(13.5), color: "var(--text-3)" }}>Aún no lo has hecho. Cuando lo hagas, aquí verás tu evolución y tus récords.</div>}
    </Ventana>);
}

export function Ejercicios({ est, cambiar }) {
  const [q, setQ] = useState(""), [m, setM] = useState(""), [info, setInfo] = useState(null);
  const norm = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const hechos = useMemo(() => { const c = {}; for (const e of M.terminados(est)) for (const x of e.ejercicios || []) if ((x.series || []).some(M.cuenta)) c[x.ej] = (c[x.ej] || 0) + 1; return c; }, [est]);
  const lista = M.todosLosEjercicios(est).filter(e => (!m || e.m === m) && (!q || norm(e.nombre).includes(norm(q)))).sort((a, b) => (hechos[b.id] || 0) - (hechos[a.id] || 0));
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <Entrada value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar ejercicio" />
      <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 2, flexShrink: 0 }}>
        {[["", "Todos"], ...Object.entries(MUSCULOS)].map(([k, v]) => <button key={k} onClick={() => setM(k)} className="rf-chip" style={{ flex: "none", borderRadius: 99, padding: "6px 11px", fontSize: tx(12.5), fontWeight: 700, border: "1px solid " + (m === k ? NARANJA : "var(--border)"), background: m === k ? NARANJA_SUAVE : "var(--card)", color: m === k ? NARANJA : "var(--text-2)" }}>{v}</button>)}
      </div>
      <Tarjeta pad={8}>
        {lista.map(e => <button key={e.id} onClick={() => setInfo(e.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 8px", borderBottom: "1px solid var(--border)", textAlign: "left" }}>
          <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontWeight: 700, fontSize: tx(14.5) }}>{e.nombre}</div><div style={{ fontSize: tx(12), color: "var(--text-3)" }}>{MUSCULOS[e.m]} · {EQUIPOS[e.eq] || ""}</div></div>
          {hechos[e.id] ? <span style={{ fontSize: tx(12), color: "var(--text-3)" }}>{hechos[e.id]} {hechos[e.id] === 1 ? "vez" : "veces"}</span> : null}
          <Ic n="der" tam={16} color="var(--text-3)" /></button>)}
      </Tarjeta>
      {info && <InfoEjercicio est={est} id={info} onCerrar={() => setInfo(null)} cambiarEst={cambiar} />}
    </div>);
}

// ================================================================== HISTORIAL
/** (2-12) El calendario de un mes, con los días entrenados en naranja (toca uno y se abre ese entreno). Lo usan el Historial
 *  de Progreso y el botón «Calendario» del Perfil. sinTarjeta: para meterlo dentro de una ventana. */
export function Calendario({ est, abrirEntreno, sinTarjeta }) {
  const [mes, setMes] = useState(() => M.hoyISO().slice(0, 7));
  const [varios, setVarios] = useState(null);          // (22-12) un día con dos entrenos solo abría el último: ahora se elige
  const ens = M.terminados(est);
  const [y, mm] = mes.split("-").map(Number);
  const primero = mes + "-01", dias = new Date(y, mm, 0).getDate(), hueco = M.diaSemana(primero);
  const porDia = {}; for (const e of ens) (porDia[e.fecha] = porDia[e.fecha] || []).push(e);
  const delMes = ens.filter(e => e.fecha.startsWith(mes)), nDias = new Set(delMes.map(e => e.fecha)).size;
  const cambiarMes = (d) => { const f = new Date(y, mm - 1 + d, 1); setMes(f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0")); };
  const nombreMes = new Date(y, mm - 1, 1).toLocaleDateString("es-ES", { month: "long", year: "numeric" });
  const titulo = nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1);
  const flechas = <div style={{ display: "flex", gap: 4 }}>
    <button onClick={() => cambiarMes(-1)} title="Mes anterior" className="rf-toque" style={{ padding: 4, color: "var(--text-2)" }}><Ic n="izq" /></button>
    <button onClick={() => cambiarMes(1)} title="Mes siguiente" className="rf-toque" style={{ padding: 4, color: "var(--text-2)" }}><Ic n="der" /></button></div>;
  const cuerpo = <>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 4, textAlign: "center" }}>
      {M.DIAS_C.map(d => <span key={d} style={{ fontSize: tx(11), color: "var(--text-3)", fontWeight: 700 }}>{d}</span>)}
      {Array.from({ length: hueco }, (_, i) => <span key={"h" + i} />)}
      {Array.from({ length: dias }, (_, i) => { const dia = mes + "-" + String(i + 1).padStart(2, "0"), es = porDia[dia], hoy = dia === M.hoyISO();
        return <button key={dia} onClick={() => { if (!es) return; if (es.length > 1) setVarios(varios === dia ? null : dia); else { setVarios(null); abrirEntreno(es[0]); } }} style={{ aspectRatio: "1", borderRadius: 9, fontSize: tx(13), fontWeight: es ? 800 : 500, background: es ? NARANJA : "transparent", color: es ? "#1a0b00" : hoy ? NARANJA : "var(--text-2)", border: hoy && !es ? "1px solid " + NARANJA : "1px solid transparent" }}>{i + 1}</button>; })}
    </div>
    {varios && varios.startsWith(mes) && porDia[varios] && <div>{porDia[varios].map(e => <FilaEntreno key={e.id} est={est} e={e} onClick={() => abrirEntreno(e)} />)}</div>}
    <div style={{ fontSize: tx(13), color: "var(--text-2)" }}><b style={{ color: "var(--text)" }}>{nDias}</b> {nDias === 1 ? "día entrenado" : "días entrenados"} · {miles(delMes.reduce((a, e) => a + M.volumenEntreno(est, e), 0))} kg · {delMes.reduce((a, e) => a + M.duracionMin(e), 0)} min</div>
  </>;
  if (sinTarjeta) return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}><b style={{ flex: 1, fontSize: 16 }}>{titulo}</b>{flechas}</div>{cuerpo}</div>;
  return <Tarjeta titulo={titulo} accion={flechas}>{cuerpo}</Tarjeta>;
}

/** La lista de entrenos, de 20 en 20. */
export function ListaEntrenos({ est, abrirEntreno }) {
  const [n, setN] = useState(20);
  const ens = M.terminados(est);
  if (!ens.length) return <Vacio icono="historial" texto="Aquí saldrá cada entreno que termines, con sus series y récords." />;
  return <>
    {ens.slice(0, n).map(e => <FilaEntreno key={e.id} est={est} e={e} onClick={() => abrirEntreno(e)} />)}
    {ens.length > n && <Boton peque onClick={() => setN(n + 20)} style={{ alignSelf: "center" }}>Ver más ({ens.length - n})</Boton>}
  </>;
}

export function Historial({ est, abrirEntreno }) {
  return (
    <div className="rf-rejilla">
      <Calendario est={est} abrirEntreno={abrirEntreno} />
      <Tarjeta titulo="Entrenos"><ListaEntrenos est={est} abrirEntreno={abrirEntreno} /></Tarjeta>
    </div>);
}

export function DetalleEntreno({ est, en, onCerrar, cambiar, onBorrado, onCorregido }) {
  const [corregir, setCorregir] = useState(false);
  if (corregir) return <CorregirEntreno est={est} en={en} onCerrar={() => setCorregir(false)} onGuardar={(x) => { onCorregido(x); setCorregir(false); }} />;
  const recs = M.recordsNuevos(est, en);
  return (
    <Ventana titulo={en.nombre} onCerrar={onCerrar} ancho={600} pie={<>
      <Boton tipo="rojo" icono="basura" onClick={() => { if (confirm("¿Borrar este entreno? Si estaba en la comunidad, también se quita de ahí.")) { cambiar(e => M.borrar(e, "entrenos", en.id), "Entreno borrado"); onBorrado && onBorrado(en); onCerrar(); } }}>Borrar</Boton>
      {onCorregido && <Boton icono="lapiz" onClick={() => setCorregir(true)}>Corregir</Boton>}
      <span style={{ flex: 1 }} /><Boton onClick={onCerrar}>Cerrar</Boton></>}>
      <div style={{ fontSize: tx(13), color: "var(--text-3)" }}>{fechaLarga(en.fecha)} · {new Date(en.inicio).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
        <Cifra peque etiqueta="Duración" valor={M.duracionMin(en) + " min"} /><Cifra peque etiqueta="Volumen" valor={miles(M.volumenEntreno(est, en)) + " kg"} /><Cifra peque etiqueta="Series" valor={M.seriesEntreno(en)} />
      </div>
      {recs.length > 0 && <div style={{ fontSize: tx(13), color: VERDE, display: "flex", flexDirection: "column", gap: 3 }}>{recs.map(r => <span key={r.ej} style={{ display: "flex", gap: 6 }}><Ic n="trofeo" tam={14} /> {r.nombre}: {r.que.join(", ")}</span>)}</div>}
      {(en.ejercicios || []).map(x => { const e = M.ejercicio(est, x.ej), ss = (x.series || []).filter(s => s.hecha); if (!ss.length) return null; let n = 0;
        return <div key={x.id} style={{ borderTop: "1px solid var(--border)", paddingTop: 8 }}>
          <b style={{ color: NARANJA, fontSize: tx(14.5) }}>{e.nombre}</b>
          {ss.map((s, k) => <div key={k} style={{ display: "flex", gap: 12, fontSize: tx(13.5), marginTop: 4, color: "var(--text-2)" }}>
            <span style={{ width: 22, fontWeight: 800, color: s.t === "a" ? AMARILLO : s.t === "f" ? ROJO : "var(--text-3)" }}>{s.t === "a" ? "A" : s.t === "f" ? "F" : s.t === "d" ? "D" : ++n}</span>
            <span>{e.tipo === "cardio" ? (s.min || 0) + " min" + (s.km ? " · " + M.kgTxt(s.km) + " km" : "") : e.tipo === "tiempo" ? (s.seg || 0) + " s" : (s.kg ? M.kgTxt(s.kg) + " kg × " : "") + (s.reps || 0)}{s.rir != null && s.rir !== "" ? "  ·  RIR " + s.rir : ""}</span>
          </div>)}
        </div>; })}
      {en.nota && <div style={{ fontSize: tx(13.5), color: "var(--text-2)", borderTop: "1px solid var(--border)", paddingTop: 8 }}>{en.nota}</div>}
    </Ventana>);
}

/** (22-12) Corregir un entreno ya guardado: un 800 en vez de 80 o una duración de 14 h se quedaban para siempre en los récords
 *  y en las estadísticas (solo se podía borrar el entreno entero). */
function CorregirEntreno({ est, en, onCerrar, onGuardar }) {
  const [x, setX] = useState(() => JSON.parse(JSON.stringify(en)));
  const [min, setMin] = useState(M.duracionMin(en));
  const pon = (i, k, c) => setX(p => ({ ...p, ejercicios: p.ejercicios.map((y, j) => j === i ? { ...y, series: y.series.map((s, l) => l === k ? { ...s, ...c } : s) } : y) }));
  const quitar = (i, k) => setX(p => ({ ...p, ejercicios: p.ejercicios.map((y, j) => j === i ? { ...y, series: y.series.filter((_, l) => l !== k) } : y) }));
  const queda = x.ejercicios.some(y => y.series.length);
  const guardar = () => onGuardar({ ...x, ejercicios: x.ejercicios.filter(y => y.series.length), fin: min && min !== M.duracionMin(en) ? en.inicio + min * 60000 : en.fin, corregido: Date.now() });
  return (
    <Ventana titulo="Corregir entreno" onCerrar={onCerrar} ancho={600} cierraFuera={false} pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton><Boton tipo="naranja" disabled={!queda} onClick={guardar} style={{ flex: 1 }}>Guardar</Boton></>}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: tx(14), color: "var(--text-2)" }}><span style={{ flex: 1 }}>{en.nombre} · {fechaCorta(en.fecha)}</span><EntradaNum tipo="reps" style={{ width: 64 }} valor={min} onCambio={setMin} aria-label="Duración en minutos" /> min</div>
      {x.ejercicios.map((y, i) => { const e = M.ejercicio(est, y.ej), cols = e.tipo === "cardio" ? [["min", "min"], ["km", "km"]] : e.tipo === "tiempo" ? [["seg", "s"]] : [["kg", e.tipo === "asistido" ? "kg de ayuda" : e.tipo === "corporal" ? "kg de lastre" : "kg"], ["reps", "reps"]];
        return y.series.length ? <div key={y.id} style={{ borderTop: "1px solid var(--border)", paddingTop: 10, display: "flex", flexDirection: "column", gap: 6 }}>
          <b style={{ color: NARANJA, fontSize: tx(14.5) }}>{e.nombre}</b>
          {y.series.map((s, k) => <div key={k} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: tx(13), color: "var(--text-3)" }}>
            <span style={{ width: 18, fontWeight: 800, color: s.t === "a" ? AMARILLO : "var(--text-3)" }}>{s.t === "a" ? "A" : k + 1 - y.series.slice(0, k).filter(z => z.t === "a").length}</span>
            {cols.map(([c, rot]) => <React.Fragment key={c}><EntradaNum tipo={c} style={{ width: 72 }} valor={s[c] === "" ? null : s[c]} onCambio={v => pon(i, k, { [c]: v })} aria-label={rot} /><span>{rot}</span></React.Fragment>)}
            <span style={{ flex: 1 }} /><button onClick={() => quitar(i, k)} title="Quitar serie" className="rf-toque" style={{ color: "var(--text-3)", padding: 6 }}><Ic n="x" tam={15} /></button>
          </div>)}
        </div> : null; })}
    </Ventana>);
}

// ================================================================== PROGRESO
/** (2-12) Él: «el historial lo va a meter dentro de progreso». Dos pestañas: Estadísticas e Historial (calendario + entrenos). */
export function Progreso({ est, cambiar, apuntarPeso, abrirEntreno }) {
  const [pes, setPes] = useState(() => { try { return localStorage.getItem("rf_progreso") || "stats"; } catch (e) { return "stats"; } });
  const poner = (v) => { setPes(v); try { localStorage.setItem("rf_progreso", v); } catch (e) {} };
  return <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
    <div style={{ maxWidth: 420, width: "100%" }}><Seg valor={pes} onCambio={poner} opciones={[{ id: "stats", nombre: "Estadísticas" }, { id: "historial", nombre: "Historial" }]} /></div>
    {pes === "historial" ? <Historial est={est} abrirEntreno={abrirEntreno} /> : <Estadisticas est={est} cambiar={cambiar} apuntarPeso={apuntarPeso} />}
  </div>;
}

function Estadisticas({ est, cambiar, apuntarPeso }) {
  const [per, setPer] = useState("semana"), [ej, setEj] = useState(null), movil = useMovil();
  const hoy = M.hoyISO();
  const desde = per === "dia" ? hoy : per === "semana" ? M.lunesDe(hoy) : per === "mes" ? hoy.slice(0, 7) + "-01" : per === "año" ? hoy.slice(0, 4) + "-01-01" : "2000-01-01";
  const r = M.resumen(est, desde, hoy);
  const sems = M.semanas(est, 12, hoy);
  const g = M.seriesPorGrupo(est, M.sumarDias(hoy, -6), hoy);
  const medidas = M.vivas(est.medidas).filter(m => m.peso).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const usados = useMemo(() => { const c = {}; for (const e of M.terminados(est)) for (const x of e.ejercicios || []) if ((x.series || []).some(M.cuenta)) c[x.ej] = (c[x.ej] || 0) + 1; return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k]) => k); }, [est]);
  const recs = usados.map(id => ({ id, e: M.ejercicio(est, id), r: M.records(est, id) })).filter(x => x.e.tipo === "peso" && x.r.e1rm > 0).sort((a, b) => b.r.e1rm - a.r.e1rm);
  return (
    <div className="rf-rejilla">
      <Tarjeta style={{ gridColumn: "1 / -1" }}>
        <Seg valor={per} onCambio={setPer} opciones={[{ id: "dia", nombre: "Hoy" }, { id: "semana", nombre: "Semana" }, { id: "mes", nombre: "Mes" }, { id: "año", nombre: "Año" }, { id: "todo", nombre: "Todo" }]} />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 12 }}>
          <Cifra etiqueta="Entrenos" valor={r.entrenos} nota={r.dias + (r.dias === 1 ? " día" : " días")} />
          <Cifra etiqueta="Tiempo" valor={r.min >= 60 ? Math.floor(r.min / 60) + " h " + (r.min % 60) + " min" : r.min + " min"} />
          <Cifra etiqueta="Volumen" valor={miles(r.vol) + " kg"} />
          <Cifra etiqueta="Series" valor={r.series} nota={miles(r.reps) + " repeticiones"} />
        </div>
      </Tarjeta>
      <Tarjeta titulo="Días por semana">
        <Barras datos={sems.map(s => ({ etiqueta: fechaCorta(s.lunes).split(" ")[0], valor: s.dias, nota: "Semana del " + fechaCorta(s.lunes) + ": " + s.dias + " días, " + miles(s.vol) + " kg", color: s.dias >= (est.ajustes.diasMinimo || 4) ? NARANJA : "rgba(255,122,26,.45)" }))} marca={est.ajustes.diasObjetivo || 5} />
      </Tarjeta>
      <Tarjeta titulo="Series por músculo · últimos 7 días">
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {Object.entries(g).map(([k, v]) => <BarraObjetivo key={k} etiqueta={k} valor={v} />)}
        </div>
        <div style={{ fontSize: tx(12), color: "var(--text-3)" }}>La franja verde es la zona buena para crecer: 10-20 series por semana. El músculo secundario de un ejercicio cuenta media serie.</div>
      </Tarjeta>
      <Tarjeta titulo="Peso corporal" accion={<Boton peque icono="mas" onClick={apuntarPeso}>Apuntar</Boton>}>
        <Linea puntos={medidas.map(m => ({ x: fechaCorta(m.fecha), y: Number(m.peso), info: m.cintura ? "cintura " + m.cintura + " cm" : "" }))} vacio="Apunta tu peso (mejor en ayunas, siempre igual) y aquí verás cómo cambia." />
        {medidas.length > 0 && <div style={{ fontSize: tx(13), color: "var(--text-2)" }}>Último: <b style={{ color: "var(--text)" }}>{M.kgTxt(medidas[medidas.length - 1].peso)} kg</b> ({fechaCorta(medidas[medidas.length - 1].fecha)}){est.perfil.altura >= 100 ? " · altura " + est.perfil.altura + " cm · IMC " + (medidas[medidas.length - 1].peso / Math.pow(est.perfil.altura / 100, 2)).toFixed(1).replace(".", ",") : ""}</div>}
      </Tarjeta>
      <Tarjeta titulo="Récords (1RM estimado)">
        {recs.length ? recs.slice(0, 12).map(x => <button key={x.id} onClick={() => setEj(x.id)} style={{ display: "flex", alignItems: "center", gap: 10, padding: movil ? "12px 0" : "7px 0", borderTop: "1px solid var(--border)", textAlign: "left" }}>
          <span style={{ flex: 1, minWidth: 0, fontSize: tx(14), fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{x.e.nombre}</span>
          <span style={{ fontSize: tx(13), color: "var(--text-3)" }}>máx. {M.kgTxt(x.r.peso)} kg</span><b style={{ fontVariantNumeric: "tabular-nums" }}>{M.kgTxt(Math.round(x.r.e1rm * 10) / 10)} kg</b></button>)
          : <Vacio icono="trofeo" texto="Cuando termines entrenos, aquí saldrán tus mejores marcas por ejercicio." />}
      </Tarjeta>
      <Tarjeta titulo="Por ejercicio">
        {usados.length ? <Selector value={ej || ""} onChange={e => setEj(e.target.value || null)}><option value="">Elige un ejercicio…</option>{usados.map(id => <option key={id} value={id}>{M.ejercicio(est, id).nombre}</option>)}</Selector>
          : <div style={{ fontSize: tx(13), color: "var(--text-3)" }}>Aún no hay ejercicios hechos.</div>}
      </Tarjeta>
      {ej && <InfoEjercicio est={est} id={ej} onCerrar={() => setEj(null)} cambiarEst={cambiar} />}
    </div>);
}

export function ApuntarPeso({ est, onCerrar, cambiar }) {
  const [m, setM] = useState({ fecha: M.hoyISO(), peso: "", cintura: "" });
  const n = (v) => { const x = String(v).trim() === "" ? null : +String(v).replace(",", "."); return x == null || isNaN(x) ? null : Math.round(x * 100) / 100; };
  const vale = n(m.peso) >= 20 && n(m.peso) <= 400 && !!m.fecha && m.fecha <= M.hoyISO();
  // (22-12) uno por día: apuntarlo dos veces el mismo día corrige el primero (antes el «Último» podía ser el equivocado)
  const guardar = () => { cambiar(e => { const y = M.vivas(e.medidas).find(z => z.fecha === m.fecha); return M.poner(e, "medidas", { ...(y || { id: M.uid("m") }), fecha: m.fecha, peso: n(m.peso), cintura: n(m.cintura) || (y || {}).cintura || null }); }, "Peso apuntado"); onCerrar(); };
  return (
    <Ventana titulo="Apuntar peso" onCerrar={onCerrar} pie={<><Boton onClick={onCerrar} style={{ flex: 1 }}>Cancelar</Boton>
      <Boton tipo="naranja" style={{ flex: 1 }} disabled={!vale} onClick={guardar}>Guardar</Boton></>}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
        <Campo etiqueta="Peso (kg)"><Entrada autoFocus inputMode="decimal" value={m.peso} onChange={e => setM({ ...m, peso: e.target.value })} placeholder="75,0" /></Campo>
        <Campo etiqueta="Cintura (cm, opcional)"><Entrada inputMode="decimal" value={m.cintura} onChange={e => setM({ ...m, cintura: e.target.value })} /></Campo>
      </div>
      <Campo etiqueta="Fecha"><Entrada type="date" max={M.hoyISO()} value={m.fecha} onChange={e => setM({ ...m, fecha: e.target.value })} /></Campo>
      <div style={{ fontSize: tx(12.5), color: "var(--text-3)" }}>Para comparar bien: en ayunas, después del baño y sin ropa, siempre igual.</div>
      {M.vivas(est.medidas).length > 0 && <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        {M.vivas(est.medidas).sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 6).map(x => <div key={x.id} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: tx(13), color: "var(--text-2)" }}>
          <span style={{ flex: 1 }}>{fechaCorta(x.fecha)}: <b style={{ color: "var(--text)" }}>{M.kgTxt(x.peso)} kg</b>{x.cintura ? " · cintura " + M.kgTxt(x.cintura) : ""}</span>
          <button className="rf-toque" title="Borrar este peso" style={{ color: "var(--text-3)" }} onClick={() => cambiar(e => M.borrar(e, "medidas", x.id), "Borrado")}><Ic n="x" tam={14} /></button></div>)}
      </div>}
    </Ventana>);
}

// ================================================================== ENTRENADOR
const PREGUNTAS = ["¿Cómo voy esta semana?", "¿Qué peso pongo mañana en cada ejercicio?", "¿Qué músculo se me está quedando atrás?", "Me duele un poco el hombro en el press, ¿qué cambio?", "¿Cómo meto el cardio sin perder músculo?"];
export function Entrenador({ est, cambiar }) {
  const f = M.fase(est), hoy = M.hoyISO();
  const [q, setQ] = useState(""), [resp, setResp] = useState(""), [pensando, setPensando] = useState(false), [error, setError] = useState("");
  const enPC = !!(typeof window !== "undefined" && window.studioFS && window.studioFS.claude);
  const letras = [...new Set(M.vivas(est.rutinas).filter(r => r.carpeta === M.CARPETA_5).map(r => r.nombre.trim().charAt(0).toUpperCase()))].sort();
  // (2-12) la gente nueva: su plan apunta a sus rutinas (por id); el selector de «Tu semana» les ofrece todas sus rutinas
  const conIds = !letras.length || Object.values(est.ajustes.plan || {}).some(v => M.vivas(est.rutinas).some(r => r.id === v));
  const opcionesPlan = conIds ? M.vivas(est.rutinas).map(r => ({ v: r.id, n: r.nombre }))
    : letras.map(l => ({ v: l, n: (M.vivas(est.rutinas).find(r => r.carpeta === M.CARPETA_5 && r.nombre.trim().charAt(0).toUpperCase() === l) || {}).nombre || l }));
  const preguntar = async (p) => {
    p = (p || q).trim(); if (!p || pensando) return; setQ(p); setPensando(true); setError(""); setResp("");
    try { const r = await window.studioFS.claude("PREGUNTA DE MANU: " + p + "\n\nSUS DATOS DE RANDOMFIT (hoy " + hoy + "):\n" + M.datosParaClaude(est), { sistema: M.SISTEMA_ENTRENADOR }); if (!r || !r.ok) throw new Error((r && r.error) || "Claude no respondió"); setResp(r.texto); }
    catch (e) { setError(e.message); }
    setPensando(false);
  };
  return (
    <div className="rf-rejilla">
      <Tarjeta titulo="La fase de ahora" style={{ gridColumn: "1 / -1" }}>
        <div style={{ fontSize: 19, fontWeight: 800, color: NARANJA }}>{f.nombre}</div>
        <div style={{ fontSize: tx(14), color: "var(--text-2)", lineHeight: 1.55 }}>{f.texto}</div>
        {(est.ajustes.modoFases || "manu") === "manu" && <div style={{ fontSize: tx(13), color: "var(--text-3)", lineHeight: 1.55 }}>Semana 1 reacondicionamiento (2 series, ~55-60 %) → semanas 2 y 3 vuelta a tus pesos (75-80 % y 90-100 %) → progresión con doble progresión y una semana de descarga cada 7.</div>}
      </Tarjeta>
      <Tarjeta titulo="Tu semana">
        {M.DIAS.map((d, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ width: 90, fontSize: tx(14), color: "var(--text-2)" }}>{d}</span>
          <Selector value={(est.ajustes.plan || {})[i] || ""} style={{ padding: "7px 10px", fontSize: tx(14) }} onChange={e => { const plan = { ...(est.ajustes.plan || {}) }; if (e.target.value) plan[i] = e.target.value; else delete plan[i]; cambiar(x => M.ponerObjeto(x, "ajustes", { plan }), "Plan guardado"); }}>
            <option value="">Descanso</option>{opcionesPlan.map(o => <option key={o.v} value={o.v}>{o.n}</option>)}
          </Selector></div>)}
        {!conIds && <div style={{ fontSize: tx(12.5), color: "var(--text-3)" }}>Objetivo 5 días; si una semana no da, se cae el sábado y te quedas en 4 sin perder nada importante.</div>}
      </Tarjeta>
      {!M.esManu(est) ? <Tarjeta titulo="Cardio"><div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.55 }}>2-3 días por semana, 15-30 minutos, después de las pesas y a un ritmo en el que puedas hablar en frases cortas pero no cantar. Nunca intervalos fuertes el día antes de pierna.</div></Tarjeta> : <Tarjeta titulo="Cardio (progresivo)">
        {[["Diciembre", "Opcional: 10 min caminando en cinta inclinada (5-8 %, 5 km/h) al acabar 2-3 entrenos."], ["Enero, sem. 1-2", "3 × semana · 15 min de cinta inclinada en zona 2, tras las pesas."], ["Enero, sem. 3-4", "3 × 20 min."], ["Febrero", "3 × 25-30 min + 1 de intervalos en bici (6 × 30 s fuerte / 90 s suave)."], ["Marzo en adelante", "3 × 30-35 min + 1-2 de intervalos; el jueves puede ser solo cardio."]].map(([a, b]) =>
          <div key={a} style={{ fontSize: tx(13.5), lineHeight: 1.45 }}><b>{a}</b> <span style={{ color: "var(--text-2)" }}>{b}</span></div>)}
        <div style={{ fontSize: tx(12.5), color: "var(--text-3)" }}>Zona 2: puedes hablar en frases cortas pero no cantar. Nunca intervalos fuertes el día antes de pierna.</div>
      </Tarjeta>}
      {M.esManu(est) && <Tarjeta titulo="Core y calistenia">
        <div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.55 }}>Todo colgado de la barra: aguante colgado → elevaciones de rodillas → elevaciones de piernas → toes to bar y L-sit. Dominadas: asistidas en máquina → negativas (subir con salto, bajar en 4-5 s) → completas → lastradas.</div>
      </Tarjeta>}
      <Tarjeta titulo="Pregúntale a tu entrenador" style={{ gridColumn: "1 / -1" }}>
        {enPC ? <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{PREGUNTAS.map(p => <Boton key={p} peque onClick={() => preguntar(p)} disabled={pensando}>{p}</Boton>)}</div>
          <div style={{ display: "flex", gap: 8 }}><Entrada value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => { if (e.key === "Enter") preguntar(); }} placeholder="Escribe tu pregunta" /><Boton tipo="naranja" onClick={() => preguntar()} disabled={pensando || !q.trim()}>{pensando ? "Pensando…" : "Preguntar"}</Boton></div>
          {error && <div style={{ color: ROJO, fontSize: tx(13.5) }}>{error}</div>}
          {resp && <div style={{ fontSize: tx(14), lineHeight: 1.6, whiteSpace: "pre-wrap", color: "var(--text)", background: "var(--card-2)", borderRadius: 12, padding: 14 }}>{resp}</div>}
          <div style={{ fontSize: tx(12), color: "var(--text-3)" }}>Claude ve tus rutinas, tus entrenos de las últimas 8 semanas, tus series por músculo y tu peso. No sustituye a un médico ni a un fisio.</div>
        </> : <div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.5 }}>El entrenador con Claude funciona en el PC (RandomStudio › RandomFit). En el móvil ya tienes el de siempre: en cada ejercicio, al empezar, te dice qué peso poner y por qué.</div>}
      </Tarjeta>
    </div>);
}

// ================================================================== AJUSTES
/* (4.118.2) Los avisos del móvil (fin del descanso): ver si están activos, activarlos y probarlos con el móvil bloqueado. */
const TEXTO_AVISOS = {
  activos: "Activados. Cuando acabe el descanso te llega un aviso sin sonido, aunque tengas el móvil bloqueado.",
  sin_activar: "Sin activar. Actívalos para que te avise al acabar el descanso con el móvil bloqueado.",
  denegado: "Bloqueados en el móvil. Ve a Ajustes del iPhone › Notificaciones › RandomFit y permite las notificaciones.",
  pantalla_inicio: "En iPhone solo funcionan con RandomFit en la pantalla de inicio: en Safari toca Compartir › Añadir a pantalla de inicio y abre la app desde ese icono.",
  imposible: "Este navegador no admite avisos.",
};
function AvisosAjustes({ toast }) {
  const [estado, setEstado] = useState(null), [ocupado, setOcupado] = useState(false);
  const mirar = () => estadoAvisos().then(setEstado).catch(() => setEstado("imposible"));
  useEffect(() => { mirar(); }, []);
  const hacer = (f, ok) => { setOcupado(true); f().then(() => { toast(ok); }).catch(e => toast(e.message || "No se ha podido")).finally(() => { setOcupado(false); mirar(); }); };
  return (
    <Tarjeta titulo="Avisos">
      <div style={{ fontSize: tx(13.5), color: estado === "activos" ? "var(--text-2)" : estado === "denegado" ? ROJO : "var(--text-2)", lineHeight: 1.5 }}>{estado ? TEXTO_AVISOS[estado] : "Mirando…"}</div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {(estado === "sin_activar" || estado === "denegado") && <Boton tipo="naranja" icono="campana" disabled={ocupado} onClick={() => hacer(activarAvisos, "Avisos activados")}>Activar avisos</Boton>}
        {estado === "activos" && <Boton icono="campana" disabled={ocupado} onClick={() => hacer(probarAvisos, "Aviso de prueba en 10 s: bloquea el móvil")}>Probar (llega en 10 s)</Boton>}
      </div>
    </Tarjeta>);
}

export function Ajustes({ est, cambiar, sync, toast }) {
  const p = est.perfil || {}, a = est.ajustes || {};
  const exportar = () => { const b = new Blob([JSON.stringify(est, null, 1)], { type: "application/json" }); const u = URL.createObjectURL(b); const l = document.createElement("a"); l.href = u; l.download = "randomfit-" + M.hoyISO() + ".json"; l.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); };
  const restaurar = () => {
    const ini = M.rutinasIniciales();
    cambiar(e => { let x = e; for (const c of ini.carpetas) if (!(x.carpetas || []).some(y => y.id === c.id)) x = M.poner(x, "carpetas", c); for (const r of ini.rutinas) if (!(x.rutinas || []).some(y => y.id === r.id)) x = M.poner(x, "rutinas", r); const b = { ...(x.borrados || {}) }; for (const r of [...ini.rutinas, ...ini.carpetas]) delete b[r.id]; return { ...x, borrados: b }; }, "Rutinas iniciales devueltas (las que faltaban)");
  };
  return (
    <div className="rf-rejilla">
      <Tarjeta titulo="Tu perfil">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          <Campo etiqueta="Altura (cm)"><EntradaRango min={100} max={230} valor={p.altura} onCambio={altura => cambiar(x => M.ponerObjeto(x, "perfil", { altura }))} /></Campo>
          <Campo etiqueta="Nacimiento"><Entrada type="date" value={p.nacimiento || ""} onChange={e => cambiar(x => M.ponerObjeto(x, "perfil", { nacimiento: e.target.value }))} /></Campo>
        </div>
        {/* (2-12) él: «se preguntará el sexo… las mujeres también se tienen que sentir representadas en el maniquí» */}
        <Campo etiqueta="Sexo" ayuda="El maniquí de cada ejercicio sale con tu cuerpo."><Seg valor={p.sexo === "mujer" ? "mujer" : "hombre"} onCambio={v => cambiar(x => M.ponerObjeto(x, "perfil", { sexo: v }))}
          opciones={[{ id: "hombre", nombre: "Hombre" }, { id: "mujer", nombre: "Mujer" }]} /></Campo>
        <Campo etiqueta="Objetivo" ayuda="Marca las repeticiones y los descansos de tus rutinas (Rutinas › Ajustar reps y descansos)."><Selector value={P.objetivoDe(est).id} onChange={e => cambiar(x => M.ponerObjeto(x, "perfil", { objetivoId: e.target.value, objetivo: OBJETIVOS[e.target.value].nombre }))}>
          {Object.entries(OBJETIVOS).map(([k, o]) => <option key={k} value={k}>{o.nombre}</option>)}</Selector></Campo>
        <Seg valor={p.perderGrasa ? "si" : "no"} onCambio={v => cambiar(x => M.ponerObjeto(x, "perfil", { perderGrasa: v === "si" }))} opciones={[{ id: "no", nombre: "Sin perder grasa" }, { id: "si", nombre: "Y perder grasa" }]} />
        <FilaFisico est={est} cambiar={cambiar} />
      </Tarjeta>
      <Tarjeta titulo="Entrenos">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          <Campo etiqueta="Días objetivo"><EntradaRango min={1} max={7} valor={a.diasObjetivo} onCambio={v => cambiar(x => M.ponerObjeto(x, "ajustes", { diasObjetivo: v }))} /></Campo>
          <Campo etiqueta="Mínimo (racha)"><EntradaRango min={1} max={7} valor={a.diasMinimo} onCambio={v => cambiar(x => M.ponerObjeto(x, "ajustes", { diasMinimo: v }))} /></Campo>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 }}>
          <Campo etiqueta={M.esManu(est) ? "Volviste el" : "Empezaste el"} ayuda="Marca las fases"><Entrada type="date" value={a.inicio || ""} onChange={e => e.target.value && cambiar(x => M.ponerObjeto(x, "ajustes", { inicio: e.target.value }))} /></Campo>
          <Campo etiqueta="Descanso por defecto (s)"><EntradaRango min={10} max={900} valor={a.descansoDefecto} onCambio={v => cambiar(x => M.ponerObjeto(x, "ajustes", { descansoDefecto: v }))} /></Campo>
        </div>
      </Tarjeta>
      <AvisosAjustes toast={toast} />
      <Tarjeta titulo="Datos">
        <div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.5 }}>{sync === "sin" ? "Sin conexión: se guarda en este dispositivo y se sube solo al volver." : (modo() === "social" ? "Guardado en tu cuenta: entra con el mismo Google en otro móvil y lo tienes igual." : "Guardado en tu nube privada del Studio: solo lo abren tus equipos (portátil, ordenador y móvil).") + " En la comunidad solo salen tus entrenos (si lo tienes activado), nunca tu peso, tus notas ni tu taquilla."}</div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Boton icono="copiar" onClick={exportar}>Exportar (JSON)</Boton>
          {M.esManu(est) && <Boton icono="rutinas" onClick={restaurar}>Devolver las rutinas iniciales</Boton>}
        </div>
        <div style={{ fontSize: tx(12), color: "var(--text-3)" }}>RandomFit {VERSION_FIT}</div>
      </Tarjeta>
    </div>);
}
