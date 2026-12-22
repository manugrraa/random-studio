/* (22-12) EL INICIO EN EL MÓVIL: qué toca hoy y qué está esperando por ti. La semana en una tira, los vídeos de hoy listos para
 * tocar y lo pendiente en filas que llevan a su sitio (en el PC son seis tarjetas; apiladas eran cuatro pantallas de bajar). */
import React from "react";
import { Icons, STATUSES } from "../base";
import { FilaVideo, MenuVideo, claveDia, deClave, diaTxt, masDias } from "./piezas";
const { useState } = React;

export function InicioMovil({ videos, formats, tareas, porRevisar, setView, onOpen, moverADia, quitarDia, moverAEstado }) {
  const [menu, setMenu] = useState(null);
  const hoy = claveDia(new Date()), lunes = masDias(hoy, -((new Date().getDay() + 6) % 7)), semana = Array.from({ length: 7 }, (_, i) => masDias(lunes, i));
  const de = (k) => videos.filter((v) => v.date === k), hora = (a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99"));
  const deHoy = de(hoy).sort(hora), prox = videos.filter((v) => v.date > hoy && v.status !== "publicado").sort(hora).slice(0, 4);
  const sinDia = videos.filter((v) => !v.date && v.status === "editado").length;
  const pasados = videos.filter((v) => v.date && v.date < hoy && v.date >= masDias(hoy, -30) && v.status !== "publicado").sort((a, b) => hora(b, a));
  const alDia = (k) => { try { sessionStorage.setItem("rds_cal_dia", k); } catch (e) {} setView("calendar"); };
  const pend = [
    porRevisar ? [porRevisar, porRevisar === 1 ? "Idea por revisar" : "Ideas por revisar", "", () => setView("ideasrdr")] : null,
    tareas.length ? [tareas.length, tareas.length === 1 ? "Tarea para hoy" : "Tareas para hoy", tareas[0].t.title || "", () => setView("tasks")] : null,
    sinDia ? [sinDia, sinDia === 1 ? "Editado sin día" : "Editados sin día", "Listos para poner en el calendario", () => setView("calendar")] : null,
    pasados.length ? [pasados.length, pasados.length === 1 ? "Se quedó sin publicar" : "Se quedaron sin publicar", "Su día ya ha pasado", () => alDia(pasados[0].date)] : null,
  ].filter(Boolean);
  const fecha = new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
  const fila = (v, conDia) => <FilaVideo key={v.id} v={v} formats={formats} onOpen={onOpen} onMenu={setMenu} conDia={conDia} />;
  return (
    <div className="mv-inicio">
      <div><h2>Hola, Manu</h2><div style={{ fontSize: 14, color: "var(--text-3)", marginTop: 2 }}>{fecha.charAt(0).toUpperCase() + fecha.slice(1)}</div></div>
      <div className="mv-tira">{semana.map((k, i) => { const vs = de(k); return (
        <button key={k} className={"mv-dia" + (k === hoy ? " sel" : "")} style={{ minHeight: 68 }} onClick={() => alDia(k)} aria-label={diaTxt(k, true) + ", " + vs.length + (vs.length === 1 ? " vídeo" : " vídeos")}>
          <span className="l">{"LMXJVSD"[i]}</span><span className="n">{deClave(k).getDate()}</span>
          <span className="p">{vs.slice(0, 3).map((v) => <i key={v.id} style={{ background: (STATUSES[v.status] || STATUSES.idea).color }} />)}</span></button>); })}</div>
      <section><header><h3>Hoy</h3></header>
        {deHoy.length ? deHoy.map((v) => fila(v)) : <div className="mv-nota" style={{ paddingTop: 0 }}>Hoy no hay ningún vídeo en el calendario.</div>}</section>
      {pend.length > 0 && <section><header><h3>Te esperan</h3></header>
        {pend.map(([n, t, s, ir]) => <button key={t} className="mv-pendiente" onClick={ir}><span className="num">{n}</span><span style={{ minWidth: 0 }}>{t}{s && <small>{s}</small>}</span><span className="flecha">{Icons.chevron}</span></button>)}</section>}
      {prox.length > 0 && <section><header><h3>Lo próximo</h3><button className="mv-texto" onClick={() => setView("calendar")}>Calendario</button></header>{prox.map((v) => fila(v, true))}</section>}
      {menu && <MenuVideo v={menu} onCerrar={() => setMenu(null)} onOpen={onOpen} moverADia={moverADia} quitarDia={quitarDia} moverAEstado={moverAEstado} />}
    </div>);
}
