/* RandomFit (16-12): el OBJETIVO de cada uno, ajustar las rutinas a él y la ASESORÍA.
 * Él: «dependiendo de tu objetivo, tiene que ser un tiempo de descanso u otro»; «en la rutina, un botón para solicitar una
 * asesoría… te lo manda a ti directamente y tú lo asesoras según el objetivo del cliente».
 * La asesoría va a /api/fit (asesoria_pedir) y la contesta la tarea programada de Claude «asesorias-randomfit» (a las 10, 14, 18
 * y 22 h, en el PC): lee la petición y su foto de datos con el conector de Supabase y deja la respuesta en la misma fila. */
import React from "react";
import * as M from "./modelo";
import * as P from "./pautas";
import { OBJETIVOS } from "./generador";
import { api } from "./social";
import { Boton, Campo, Ic, NARANJA, NARANJA_SUAVE, ROJO, Selector, Tarjeta, Ventana, VERDE, tx, useMovil } from "./ui";
const { useState, useEffect } = React;

export const DESC_OBJ = {
  fuerza_musculo: "Básicos pesados a 5-8 reps y el resto a 8-12, con descansos largos. Subir el peso poco a poco.",
  musculo: "Más masa muscular: 8-12 repeticiones y descansos de 1,5-2,5 min.",
  fuerza: "Mover más peso: pocas repeticiones (4-6) y descansos largos.",
  grasa: "Pesas para no perder músculo + cardio suave al final, descansos cortos.",
  tonificar: "Ponerte en forma y marcar: 10-15 repeticiones, descansos de 1 min.",
  resistencia: "Aguantar más: muchas repeticiones, descansos cortos y cardio.",
  salud: "Moverte, sentirte bien y cuidar las articulaciones.",
};

export function ListaOpciones({ lista, valor, onCambio, multiple }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    {lista.map(o => { const on = multiple ? (valor || []).includes(o.id) : valor === o.id; return (
      <button key={o.id} type="button" onClick={() => onCambio(multiple ? (on ? valor.filter(x => x !== o.id) : [...(valor || []), o.id]) : o.id)}
        style={{ textAlign: "left", padding: "12px 13px", borderRadius: 12, border: "1.5px solid " + (on ? NARANJA : "var(--border)"), background: on ? NARANJA_SUAVE : "var(--card)", display: "flex", gap: 10, alignItems: "center" }}>
        <div style={{ flex: 1 }}><div style={{ fontWeight: 800, fontSize: tx(14.5), color: on ? NARANJA : "var(--text)" }}>{o.nombre}</div>{o.desc && <div style={{ fontSize: tx(12.5), color: "var(--text-3)", marginTop: 2, lineHeight: 1.4 }}>{o.desc}</div>}</div>
        {on && <Ic n="check" tam={18} color={NARANJA} grueso={3} />}
      </button>); })}
  </div>;
}
export const OPC_OBJETIVO = Object.entries(OBJETIVOS).map(([id, o]) => ({ id, nombre: o.nombre, desc: DESC_OBJ[id] }));

function EditarObjetivo({ est, cambiar, onCerrar }) {
  const ob = P.objetivoDe(est);
  const [id, setId] = useState(ob.id), [grasa, setGrasa] = useState(ob.perderGrasa);
  return (
    <Ventana titulo="Tu objetivo" onCerrar={onCerrar} ancho={520} pie={<><span style={{ flex: 1 }} /><Boton onClick={onCerrar}>Cancelar</Boton>
      <Boton tipo="naranja" onClick={() => { cambiar(x => M.ponerObjeto(x, "perfil", { objetivoId: id, objetivo: OBJETIVOS[id].nombre, perderGrasa: grasa }), "Objetivo guardado"); onCerrar(); }}>Guardar</Boton></>}>
      <ListaOpciones lista={OPC_OBJETIVO} valor={id} onCambio={setId} />
      <ListaOpciones lista={[{ id: "si", nombre: "Y también perder grasa", desc: "Se suma cardio suave al final y la asesoría lo tiene en cuenta." }]} valor={grasa ? ["si"] : []} multiple onCambio={v => setGrasa(v.includes("si"))} />
    </Ventana>);
}

const txtRango = (r) => r ? r[0] + "-" + r[1] : "sin rango";
const txtDesc = (s) => s == null ? "sin descanso" : s >= 60 ? Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + " min" : s + " s";

function AjustarRutinas({ est, cambiar, onCerrar }) {
  const rutinas = M.vivas(est.rutinas);
  const res = rutinas.map(r => ({ r, ...P.ajustarRutina(est, r) })).filter(x => x.cambios.length);
  const [quitar, setQuitar] = useState({});
  const aplicar = () => {
    cambiar(e => { let x = e; for (const { r } of res) { if (quitar[r.id]) continue; x = M.poner(x, "rutinas", P.ajustarRutina(e, r).rutina); } return x; }, "Rutinas ajustadas a tu objetivo");
    onCerrar();
  };
  return (
    <Ventana titulo="Ajustar a tu objetivo" onCerrar={onCerrar} ancho={600} pie={res.length ? <><span style={{ flex: 1 }} /><Boton onClick={onCerrar}>Cancelar</Boton>
      <Boton tipo="naranja" disabled={res.every(x => quitar[x.r.id])} onClick={aplicar}>Aplicar</Boton></> : null}>
      <div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.55 }}>Con tu objetivo ({P.objetivoDe(est).nombre}) tocan estas repeticiones y descansos. Tus ejercicios, series y pesos no se tocan.</div>
      {!res.length && <div style={{ fontSize: tx(14), color: VERDE }}>Tus rutinas ya van con las repeticiones y los descansos de tu objetivo.</div>}
      {res.map(({ r, cambios }) => (
        <div key={r.id} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 12, display: "flex", flexDirection: "column", gap: 6, opacity: quitar[r.id] ? 0.45 : 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <b style={{ flex: 1, minWidth: 0, color: NARANJA }}>{r.nombre}</b>
            <Boton peque onClick={() => setQuitar(q => ({ ...q, [r.id]: !q[r.id] }))}>{quitar[r.id] ? "Incluir" : "Dejar como está"}</Boton>
          </div>
          {cambios.map((c, k) => <div key={k} style={{ fontSize: tx(13), color: "var(--text-2)", lineHeight: 1.45 }}>
            <b style={{ color: "var(--text)" }}>{c.nombre}</b>{c.basico ? " (básico)" : ""}: {txtRango(c.antes.rango)} reps, {txtDesc(c.antes.descanso)} <span style={{ color: "var(--text-3)" }}>→</span> <b style={{ color: NARANJA }}>{txtRango(c.despues.rango)} reps, {txtDesc(c.despues.descanso)}</b></div>)}
        </div>))}
    </Ventana>);
}

// ----------------------------------------------------------------- asesoría
const VISTO = "rf_asesoria_vista";
const visto = () => { try { return localStorage.getItem(VISTO) || ""; } catch (e) { return ""; } };

function contextoDe(est) {
  const p = est.perfil || {}, ob = P.objetivoDe(est);
  const rutinas = M.vivas(est.rutinas).map(r => ({ id: r.id, nombre: r.nombre, carpeta: ((M.vivas(est.carpetas).find(c => c.id === r.carpeta) || {}).nombre) || "",
    ejercicios: (r.ejercicios || []).map(x => ({ ej: x.ej, nombre: M.ejercicio(est, x.ej).nombre, rango: x.rango || null, descanso: x.descanso, series: (x.series || []).map(s => ({ t: s.t || "n", kg: s.kg == null ? null : s.kg })), nota: x.nota || "" })) }));
  return ["SEXO: " + (p.sexo || "hombre") + ". OBJETIVO: " + ob.nombre + (ob.perderGrasa ? " y perder grasa" : "") + ". FÍSICO: " + ((P.fisicoDe(p.fisico, p.sexo) || {}).texto || "sin elegir") + ".",
    M.datosParaClaude(est), "", "RUTINAS EN JSON (para proponer cambios, mismos id):", JSON.stringify(rutinas)].join("\n");
}

/** Texto de la respuesta: párrafos, «- » viñetas y «## » títulos. */
function TextoAsesoria({ texto }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: tx(14), lineHeight: 1.55, color: "var(--text-2)" }}>
    {String(texto || "").split("\n").map((l, i) => {
      const t = l.trim(); if (!t) return <div key={i} style={{ height: 2 }} />;
      if (t.startsWith("## ")) return <b key={i} style={{ color: "var(--text)", fontSize: tx(15), marginTop: 6 }}>{t.slice(3)}</b>;
      if (/^[-·•] /.test(t)) return <div key={i} style={{ display: "flex", gap: 7 }}><span style={{ color: NARANJA }}>·</span><span>{t.slice(2)}</span></div>;
      return <div key={i}>{t}</div>;
    })}
  </div>;
}

function aplicarRutinaPropuesta(e, prop) {
  const viejas = M.vivas(e.rutinas), vieja = viejas.find(r => r.id === prop.id);
  const nueva = { ...(vieja || { id: M.uid("r"), carpeta: (M.vivas(e.carpetas)[0] || {}).id || "", orden: viejas.length }), nombre: prop.nombre || (vieja && vieja.nombre) || "Rutina",
    nota: prop.nota != null ? prop.nota : (vieja && vieja.nota) || "",
    ejercicios: (prop.ejercicios || []).filter(x => x && x.ej).map(x => {
      const ej = M.ejercicio(e, x.ej), pa = P.pautaDe(e, x.ej);
      const series = Array.isArray(x.series) && x.series.length ? x.series.map(s => ({ t: s.t === "a" ? "a" : "n", kg: s.kg == null ? null : +s.kg }))
        : Array.from({ length: x.numSeries || pa.series }, () => ({ t: "n", kg: null }));
      return { id: M.uid("re"), ej: x.ej, rango: x.rango || (ej.tipo === "cardio" ? null : pa.rango), descanso: x.descanso != null ? x.descanso : pa.descanso, nota: x.nota || "", series };
    }), cambio: Date.now() };
  let x = e;
  if (vieja) x = M.poner(x, "rutinas", { ...vieja, id: M.uid("r"), nombre: vieja.nombre + " (antes de la asesoría)", orden: (vieja.orden || 0) + 50, ejercicios: vieja.ejercicios.map(y => ({ ...y, id: M.uid("re") })) });
  return M.poner(x, "rutinas", nueva);
}

function Asesoria({ est, cambiar, onCerrar, toast, lista, recargar }) {
  const ob = P.objetivoDe(est);
  const rutinas = M.vivas(est.rutinas);
  const [foco, setFoco] = useState(""), [texto, setTexto] = useState(""), [enviando, setEnviando] = useState(false), [error, setError] = useState("");
  const [aplicadas, setAplicadas] = useState({});
  const ultima = (lista || [])[0];
  const enMarcha = ultima && ["pendiente", "trabajando"].includes(ultima.estado);
  useEffect(() => { if (ultima && ultima.estado === "hecha") try { localStorage.setItem(VISTO, ultima.id); } catch (e) {} }, [ultima && ultima.id, ultima && ultima.estado]);
  const enviar = async () => {
    setEnviando(true); setError("");
    try {
      await api("asesoria_pedir", { objetivo: { id: ob.id, nombre: ob.nombre, perderGrasa: ob.perderGrasa, fisico: ob.fisico }, texto: texto.trim(), foco: foco || null, contexto: contextoDe(est) });
      toast("Asesoría pedida"); setTexto(""); await recargar();
    } catch (e) { setError(e.message || "No se pudo enviar"); }
    setEnviando(false);
  };
  const hechas = (lista || []).filter(a => a.estado === "hecha" && a.respuesta);
  return (
    <Ventana titulo="Asesoría de tu rutina" onCerrar={onCerrar} ancho={640}>
      {enMarcha ? <div style={{ background: NARANJA_SUAVE, border: "1px solid rgba(255,122,26,.35)", borderRadius: 12, padding: 12, fontSize: tx(13.5), lineHeight: 1.5, color: "var(--text-2)" }}>
        <b style={{ color: NARANJA }}>{ultima.estado === "trabajando" ? "Tu entrenador la está mirando." : "Pedida."}</b> La contesta tu entrenador (Claude) con tus rutinas, tus entrenos y tu objetivo. Se miran a las 10, 14, 18 y 22 h: la tienes el mismo día o a la mañana siguiente. Te saldrá aquí y en Rutinas.
        {ultima.estado === "pendiente" && <div style={{ marginTop: 8 }}><Boton peque onClick={async () => { try { await api("asesoria_cancelar", { id: ultima.id }); await recargar(); } catch (e) {} }}>Cancelar la petición</Boton></div>}
      </div> : <>
        <div style={{ fontSize: tx(13.5), color: "var(--text-2)", lineHeight: 1.55 }}>Tu entrenador revisa tu rutina con tu objetivo (<b style={{ color: "var(--text)" }}>{ob.nombre}{ob.perderGrasa ? " y perder grasa" : ""}</b>), tus entrenos de las últimas semanas, tu peso y tus marcas, y te dice qué cambiar: ejercicios nuevos, series, repeticiones y descansos. Si propone otra rutina, la aplicas con un toque.</div>
        <Campo etiqueta="¿Qué rutina?"><Selector value={foco} onChange={e => setFoco(e.target.value)}><option value="">Todas</option>{rutinas.map(r => <option key={r.id} value={r.id}>{r.nombre}</option>)}</Selector></Campo>
        <Campo etiqueta="Cuéntale" ayuda="Cómo te ves, qué quieres conseguir, ejercicios que no sabes hacer o no tienes, molestias…">
          <textarea value={texto} onChange={ev => setTexto(ev.target.value)} rows={4} placeholder="Tengo buenos brazos pero algo de barriga. Quiero ganar fuerza y masa…"
            style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 10, padding: "11px 12px", color: "var(--text)", fontSize: 16, fontFamily: "inherit", resize: "vertical" }} /></Campo>
        {error && <div style={{ color: ROJO, fontSize: tx(13.5) }}>{error}</div>}
        <Boton tipo="naranja" icono="entrenador" disabled={enviando} onClick={enviar}>{enviando ? "Enviando…" : "Pedir asesoría"}</Boton>
      </>}
      {hechas.map(a => (
        <div key={a.id} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 13, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ fontSize: tx(12), color: "var(--text-3)" }}>{new Date(a.respondido || a.creado).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}{a.texto ? " · «" + a.texto.slice(0, 80) + (a.texto.length > 80 ? "…" : "") + "»" : ""}</div>
          <TextoAsesoria texto={a.respuesta.texto} />
          {(a.respuesta.rutinas || []).map((r, k) => { const clave = a.id + ":" + k; return (
            <div key={k} style={{ background: "var(--card-2)", borderRadius: 10, padding: 11, display: "flex", flexDirection: "column", gap: 6 }}>
              <b style={{ color: NARANJA }}>{r.nombre || "Rutina propuesta"}</b>
              {(r.ejercicios || []).map((x, j) => <div key={j} style={{ fontSize: tx(13), color: "var(--text-2)" }}>{j + 1}. {M.ejercicio(est, x.ej).nombre} · {Array.isArray(x.series) ? x.series.filter(s => s.t !== "a").length : x.numSeries || "?"} × {x.rango ? x.rango.join("-") : "?"} · {txtDesc(x.descanso)}{x.nota ? " · " + x.nota : ""}</div>)}
              <Boton peque tipo={aplicadas[clave] ? "normal" : "naranja"} disabled={!!aplicadas[clave]} onClick={() => { cambiar(e => aplicarRutinaPropuesta(e, r), "Rutina aplicada (la de antes queda como copia)"); setAplicadas(s => ({ ...s, [clave]: true })); }}>
                {aplicadas[clave] ? "Aplicada" : rutinas.some(x => x.id === r.id) ? "Aplicar (sustituye a la tuya)" : "Añadir esta rutina"}</Boton>
            </div>); })}
        </div>))}
    </Ventana>);
}

/** La tarjeta de arriba de Rutinas: objetivo, pauta, ajustar y asesoría. */
export function TarjetaObjetivo({ est, cambiar, toast }) {
  const ob = P.objetivoDe(est);
  const movil = useMovil(), [pauta, setPauta] = useState(false);   // en el móvil, la pauta a un toque: lo primero de Rutinas son las rutinas
  const [ver, setVer] = useState(null);   // objetivo | ajustar | asesoria
  const [lista, setLista] = useState(null);
  const recargar = async () => { try { const r = await api("asesoria_mias"); setLista(r.asesorias || []); } catch (e) { setLista(l => l || []); } };
  useEffect(() => { recargar(); }, []);
  useEffect(() => { if (ver === "asesoria") recargar(); }, [ver]);
  const ultima = (lista || [])[0];
  const nueva = ultima && ultima.estado === "hecha" && ultima.id !== visto();
  const enMarcha = ultima && ["pendiente", "trabajando"].includes(ultima.estado);
  return <>
    <Tarjeta pad={14}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: tx(11.5), color: "var(--text-3)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".04em" }}>Tu objetivo</div>
          <div style={{ fontWeight: 800, fontSize: 16, marginTop: 2 }}>{ob.nombre}{ob.perderGrasa ? " y perder grasa" : ""}</div>
        </div>
        <Boton peque icono="lapiz" onClick={() => setVer("objetivo")}>Cambiar</Boton>
      </div>
      {movil && <button className="rf-enlace" onClick={() => setPauta(!pauta)} aria-expanded={pauta} style={{ alignSelf: "flex-start", color: "var(--text-2)", fontSize: tx(14), fontWeight: 600, display: "flex", alignItems: "center", gap: 6, margin: "-10px 0 -6px" }}>{pauta ? "Ocultar la pauta" : "Ver series, reps y descansos"}<Ic n={pauta ? "arriba" : "abajo"} tam={16} /></button>}
      {(!movil || pauta) && <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: tx(13), color: "var(--text-2)", lineHeight: 1.5 }}>{P.consejoObjetivo(est).map((l, i) => <div key={i}>· {l}</div>)}</div>}
      {nueva && <button onClick={() => setVer("asesoria")} style={{ textAlign: "left", background: "rgba(34,197,94,.10)", border: "1px solid rgba(34,197,94,.3)", color: "#4ADE80", borderRadius: 10, padding: "9px 11px", fontSize: tx(13.5), fontWeight: 700 }}>Tu asesoría está lista: tócala para verla</button>}
      <div className="rf-llenar" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Boton peque icono="reloj" onClick={() => setVer("ajustar")}>Ajustar reps y descansos</Boton>
        <Boton peque tipo="naranja" icono="entrenador" onClick={() => setVer("asesoria")}>{enMarcha ? "Asesoría pedida" : "Pedir asesoría"}</Boton>
      </div>
    </Tarjeta>
    {ver === "objetivo" && <EditarObjetivo est={est} cambiar={cambiar} onCerrar={() => setVer(null)} />}
    {ver === "ajustar" && <AjustarRutinas est={est} cambiar={cambiar} onCerrar={() => setVer(null)} />}
    {ver === "asesoria" && <Asesoria est={est} cambiar={cambiar} toast={toast} lista={lista} recargar={recargar} onCerrar={() => setVer(null)} />}
  </>;
}
