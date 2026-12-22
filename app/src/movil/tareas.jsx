/* (22-12) LAS TAREAS EN EL MÓVIL. Antes: seis cifras, un campo para crear listas y tarjetas dentro de tarjetas antes de ver una sola
 * tarea. Aquí: lo de hoy arriba (atrasadas, diarias y lo que vence), tocar el círculo la hace, tocar el texto la edita, y añadir con un
 * campo siempre a mano. Las listas, en pastillas. */
import React from "react";
import { Icons } from "../base";
import { tid } from "../datos";
import { dailyDayKey, weekLabel } from "../tareas";
import { Hoja, claveDia, diaTxt } from "./piezas";
const { useState } = React;

const venceMs = (t) => (t.due ? new Date(t.due).getTime() : 0);
const isoLocal = (d) => { const p = (n) => String(n).padStart(2, "0"); return claveDia(d) + "T" + p(d.getHours()) + ":" + p(d.getMinutes()); };

export function TareasMovil({ taskLists, setTaskLists, dailyArchive, onTaskDeleted, onListDeleted, askConfirm, toast }) {
  const [filtro, setFiltro] = useState("hoy"), [nueva, setNueva] = useState(""), [edita, setEdita] = useState(null), [lista, setLista] = useState(null), [verHechas, setVerHechas] = useState(false);
  const hoyLog = dailyDayKey(), hoy = claveDia(new Date()), ahora = Date.now();
  const tocar = (lid, id, f) => setTaskLists((ls) => ls.map((l) => l.id !== lid ? l : { ...l, updatedAt: Date.now(), tasks: l.tasks.map((t) => t.id === id ? { ...t, ...f(t), updatedAt: Date.now() } : t) }));
  const todas = taskLists.flatMap((l) => (l.tasks || []).map((t) => {
    const diaria = !!l.fixed, hecha = diaria ? t.lastDone === hoyLog : !!t.done;
    const atrasada = !hecha && (diaria ? !!(t.lastPending && t.lastPending < hoyLog) : !!(t.due && venceMs(t) < ahora));
    const deHoy = diaria || atrasada || (t.due && claveDia(new Date(t.due)) === hoy) || (t.urgent && !t.due);
    return { t, l, diaria, hecha, atrasada, deHoy, orden: atrasada ? 0 : t.urgent ? 1 : t.due || t.limitTime ? 2 : 3 };
  }));
  const deAqui = todas.filter((x) => filtro === "hoy" ? x.deHoy : filtro === "todas" ? true : x.l.id === filtro);
  const orden = (a, b) => a.orden - b.orden || venceMs(a.t) - venceMs(b.t) || String(a.t.limitTime || "99").localeCompare(String(b.t.limitTime || "99")) || (a.t.createdAt || 0) - (b.t.createdAt || 0);
  const pend = deAqui.filter((x) => !x.hecha).sort(orden);
  const hechas = deAqui.filter((x) => x.hecha && (x.diaria || filtro !== "hoy" || claveDia(new Date(x.t.completedAt || 0)) === hoy)).sort((a, b) => (b.t.completedAt || 0) - (a.t.completedAt || 0)).slice(0, 60);
  const normales = taskLists.filter((l) => !l.fixed), fija = taskLists.find((l) => l.fixed);
  const actual = taskLists.find((l) => l.id === filtro);
  const cuenta = (f) => todas.filter((x) => !x.hecha && f(x)).length;
  const alternar = (x) => {
    if (navigator.vibrate) navigator.vibrate(8);
    tocar(x.l.id, x.t.id, (t) => x.diaria ? { lastDone: x.hecha ? null : hoyLog, lastPending: x.hecha ? hoyLog : t.lastPending } : { done: !t.done, completedAt: t.done ? null : Date.now(), notified: t.done ? false : t.notified });
  };
  const anadir = () => {
    const title = nueva.trim(); if (!title) return;
    const base = { id: tid(), title, createdAt: Date.now(), updatedAt: Date.now() };
    const meter = (lid, t) => setTaskLists((ls) => ls.map((l) => l.id === lid ? { ...l, tasks: [...l.tasks, t], updatedAt: Date.now() } : l));
    if (actual && actual.fixed) meter(actual.id, { ...base, limitTime: null, lastDone: null, lastPending: hoyLog });
    else { // en «Hoy» entra para hoy a las 21:00 (o dentro de una hora, si ya es tarde); en las demás, sin fecha
      let due = null;
      if (filtro === "hoy") { const d = new Date(); d.setHours(21, 0, 0, 0); if (d.getTime() <= ahora) d.setHours(23, 59, 0, 0); due = isoLocal(d); }
      const t = { ...base, due, done: false, completedAt: null, notified: false }, dest = actual || normales[0];
      if (dest) meter(dest.id, t); else setTaskLists((ls) => [...ls, { id: tid(), name: "Tareas", tasks: [t], updatedAt: Date.now() }]);
    }
    setNueva("");
  };
  const borrar = (x) => askConfirm({ title: "Eliminar tarea", message: `Se eliminará «${x.t.title}».`, confirmLabel: "Eliminar", danger: true, onConfirm: () => { onTaskDeleted && onTaskDeleted(x.t.id); setTaskLists((ls) => ls.map((l) => l.id === x.l.id ? { ...l, tasks: l.tasks.filter((t) => t.id !== x.t.id), updatedAt: Date.now() } : l)); } });
  const cuando = (x) => x.diaria ? (x.atrasada ? "Diaria, sin hacer ayer" : x.t.limitTime ? "Diaria, antes de las " + x.t.limitTime : "Diaria")
    : x.t.due ? diaTxt(claveDia(new Date(x.t.due))) + ", " + new Date(x.t.due).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" }) + (x.atrasada ? " (vencida)" : "") : "";
  const abrir = (x) => setEdita({ lid: x.l.id, id: x.t.id, diaria: x.diaria, title: x.t.title, due: x.t.due ? (typeof x.t.due === "number" ? isoLocal(new Date(x.t.due)) : x.t.due) : "", limitTime: x.t.limitTime || "", urgent: !!x.t.urgent, x });
  const fila = (x) => {
    const c = [cuando(x), !x.diaria && !(actual && actual.id === x.l.id) && normales.length > 1 ? x.l.name : ""].filter(Boolean).join(", ");
    return (
      <div key={x.t.id} className={"mv-tarea" + (x.hecha ? " hecha" : "")}>
        <button className={"c" + (x.hecha ? " hecha" : x.atrasada ? " mal" : "")} onClick={() => alternar(x)} aria-label={(x.hecha ? "Desmarcar " : "Hecha: ") + x.t.title} aria-pressed={x.hecha}><span>{x.hecha && Icons.check}</span></button>
        <button className="t" onClick={() => abrir(x)}><span>{x.t.title}</span>{c && !x.hecha && <small className={x.atrasada ? "mal" : ""}>{c}</small>}</button>
        {x.t.urgent && !x.hecha && <span style={{ fontSize: 13, fontWeight: 700, color: "var(--gold)", padding: "0 4px" }}>Urgente</span>}
      </div>);
  };
  const guardar = () => {
    const title = edita.title.trim(); if (!title) { toast("Ponle un nombre"); return; }
    tocar(edita.lid, edita.id, (t) => edita.diaria ? { title, limitTime: edita.limitTime || null } : { title, urgent: edita.urgent, due: edita.due || null, notified: (edita.due || null) === (t.due || null) ? t.notified : false });
    setEdita(null);
  };
  const guardarLista = () => {
    const n = lista.name.trim(); if (!n) { toast("Ponle un nombre"); return; }
    if (lista.id) setTaskLists((ls) => ls.map((l) => l.id === lista.id ? { ...l, name: n, updatedAt: Date.now() } : l));
    else { const id = tid(); setTaskLists((ls) => [...ls, { id, name: n, tasks: [], updatedAt: Date.now() }]); setFiltro(id); }
    setLista(null);
  };
  const borrarLista = () => {
    const l = taskLists.find((x) => x.id === lista.id); setLista(null);
    askConfirm({ title: "Eliminar lista", message: `Se eliminará «${l.name}» con sus ${l.tasks.length} tareas. No se puede deshacer.`, confirmLabel: "Eliminar lista", danger: true, onConfirm: () => { onListDeleted && onListDeleted(l.id); setFiltro("hoy"); setTaskLists((ls) => ls.filter((x) => x.id !== l.id)); } });
  };
  const manana10 = () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(10, 0, 0, 0); return isoLocal(d); };
  const semanas = Object.keys(dailyArchive || {}).sort().reverse();
  return (
    <div>
      <div className="mv-pastillas no-scrollbar" role="tablist">
        {[["hoy", "Hoy", cuenta((x) => x.deHoy)], ["todas", "Todas", cuenta(() => true)], ...(fija ? [[fija.id, "Diarias", cuenta((x) => x.diaria)]] : []), ...normales.map((l) => [l.id, l.name, cuenta((x) => x.l.id === l.id)])].map(([k, t, n]) =>
          <button key={k} role="tab" aria-selected={filtro === k} className={filtro === k ? "on" : ""} onClick={() => setFiltro(k)}>{t}<b>{n}</b></button>)}
        <button onClick={() => setLista({ name: "" })}>Nueva lista</button>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); anadir(); }} style={{ display: "flex", gap: 8, marginBottom: 6 }}>
        <input className="mv-campo" value={nueva} onChange={(e) => setNueva(e.target.value)} enterKeyHint="done" placeholder={filtro === "hoy" ? "Añadir para hoy" : actual ? "Añadir a " + actual.name : "Añadir una tarea"} aria-label="Tarea nueva" />
        <button className="mv-ico" disabled={!nueva.trim()} style={{ width: 48, height: 48, background: nueva.trim() ? "var(--gold)" : "var(--card)", color: nueva.trim() ? "#141414" : "var(--text-3)" }} aria-label="Añadir">{Icons.plus}</button>
      </form>
      {pend.map(fila)}
      {!pend.length && <div className="mv-nota">{filtro === "hoy" ? "Todo hecho por hoy." : "No hay nada pendiente."}</div>}
      {hechas.length > 0 && <>
        <button className="mv-plegable" onClick={() => setVerHechas((v) => !v)} aria-expanded={verHechas}><span style={{ flex: 1, textAlign: "left" }}>Hechas <b>{hechas.length}</b></span><span style={{ display: "flex", transform: verHechas ? "rotate(180deg)" : "none", color: "var(--text-3)" }}>{Icons.chevron}</span></button>
        {verHechas && hechas.map(fila)}</>}
      {actual && !actual.fixed && <button className="mv-boton suave" style={{ marginTop: 16 }} onClick={() => setLista({ id: actual.id, name: actual.name })}>Cambiar o borrar esta lista</button>}
      {actual && actual.fixed && semanas.length > 0 && <>
        <div className="mv-rotulo">Semanas anteriores</div>
        {semanas.slice(0, 12).map((s) => <div key={s} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, padding: "10px 0", borderBottom: "1px solid var(--border)" }}><span>{weekLabel(s)}</span><span style={{ color: "var(--text-3)" }}>{(dailyArchive[s] || []).length} hechas</span></div>)}</>}

      {edita && <Hoja edita titulo={edita.diaria ? "Tarea diaria" : "Tarea"} onCerrar={() => setEdita(null)} pie={<button className="mv-boton" onClick={guardar}>Guardar</button>}>
        <textarea className="mv-campo" rows={2} value={edita.title} onChange={(e) => setEdita({ ...edita, title: e.target.value })} aria-label="Qué hay que hacer" />
        {edita.diaria
          ? <><div className="mv-rotulo">Hora límite (opcional)</div><input className="mv-campo" type="time" value={edita.limitTime} onChange={(e) => setEdita({ ...edita, limitTime: e.target.value })} aria-label="Hora límite" /></>
          : <><div className="mv-rotulo">Avísame</div>
            <div className="mv-rejilla" style={{ marginBottom: 8 }}>
              <button className="mv-op" onClick={() => setEdita({ ...edita, due: isoLocal(new Date(Date.now() + 3600000)) })}>En una hora</button>
              <button className="mv-op" onClick={() => setEdita({ ...edita, due: manana10() })}>Mañana a las 10</button></div>
            <input className="mv-campo" type="datetime-local" value={edita.due} onChange={(e) => setEdita({ ...edita, due: e.target.value })} aria-label="Día y hora" />
            {edita.due && <button className="mv-texto" onClick={() => setEdita({ ...edita, due: "" })}>Quitar la fecha</button>}
            <button className={"mv-op" + (edita.urgent ? " on" : "")} style={{ width: "100%", marginTop: 12 }} aria-pressed={edita.urgent} onClick={() => setEdita({ ...edita, urgent: !edita.urgent })}>{edita.urgent ? "Marcada como urgente" : "Marcar como urgente"}</button></>}
        <button className="mv-boton peligro" style={{ marginTop: 18 }} onClick={() => { const x = edita.x; setEdita(null); borrar(x); }}>Eliminar la tarea</button>
      </Hoja>}
      {lista && <Hoja edita titulo={lista.id ? "Lista" : "Lista nueva"} onCerrar={() => setLista(null)} pie={<button className="mv-boton" onClick={guardarLista}>Guardar</button>}>
        <input className="mv-campo" value={lista.name} onChange={(e) => setLista({ ...lista, name: e.target.value })} placeholder="Nombre de la lista" aria-label="Nombre de la lista" />
        {lista.id && <button className="mv-boton peligro" style={{ marginTop: 18 }} onClick={borrarLista}>Eliminar la lista</button>}
      </Hoja>}
    </div>);
}
