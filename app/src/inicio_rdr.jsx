/* (15-12, 4.126.0) INICIO DE RDeRANDOM, al estilo de MDM Studio.
   Él eligió «Como MDM Studio»: entrar en un Inicio con el resumen del canal (lo que se sube esta semana, lo próximo, ideas
   por revisar, en qué punto está cada vídeo y sus tareas) y un menú plano con iconos, sin los títulos de grupo.
   Solo lee lo que el Studio ya tiene (vídeos y tareas del perfil) y las ideas de MDM (una petición al abrirlo).
   Ver manuales/rderandom.md › «Inicio». */
import React, { useEffect, useMemo, useState } from "react";
import { STATUSES, Icons } from "./base.jsx";
import { dailyDayKey } from "./tareas";
import * as N from "./manu/nube";
import { useMovil } from "./movil/piezas";
import { InicioMovil } from "./movil/inicio";

const p2 = (n) => String(n).padStart(2, "0");
const clave = (d) => d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate());
const LETRA = ["L", "M", "X", "J", "V", "S", "D"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const fechaCorta = (k) => { const [y, m, d] = String(k).split("-").map(Number); const f = new Date(y, m - 1, d); return DIAS[f.getDay()].slice(0, 3) + " " + d + " " + MESES[m - 1]; };

const caja = { padding: "16px 18px", border: "1px solid var(--border)", borderRadius: 14, background: "var(--bg-2)", display: "flex", flexDirection: "column", gap: 12, minWidth: 0 };
const titulo = { fontSize: 15, fontWeight: 700, margin: 0 };
const enlace = { alignSelf: "flex-start", fontSize: 13, fontWeight: 700, color: "var(--gold)", padding: 0 };

function Pastilla({ status }) {
  const s = STATUSES[status] || STATUSES.idea;
  return <span style={{ flex: "none", fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 999, color: s.color, background: s.color + "1f", whiteSpace: "nowrap" }}>{s.label}</span>;
}

export default function InicioRdr({ videos = [], taskLists = [], setView, onOpen, formats, mover }) {
  const movil = useMovil();
  const hoy = new Date(); const kHoy = clave(hoy);
  // la semana de hoy, de lunes a domingo
  const semana = useMemo(() => {
    const l = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - ((hoy.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => { const d = new Date(l.getFullYear(), l.getMonth(), l.getDate() + i); return { k: clave(d), n: d.getDate(), letra: LETRA[i] }; });
  }, [kHoy]);
  const vivos = videos.filter(v => v && !v.deleted);
  const porDia = useMemo(() => { const m = {}; for (const v of vivos) if (v.date) (m[v.date] = m[v.date] || []).push(v); return m; }, [videos]);
  const enSemana = semana.reduce((a, d) => a + (porDia[d.k] || []).length, 0);
  const proximos = vivos.filter(v => v.date && v.date >= kHoy && v.status !== "publicado").sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))).slice(0, 5);
  const cuenta = (s) => vivos.filter(v => v.status === s).length;

  // las ideas de MDM (las 10 de Claude de cada lunes y jueves llegan «propuesta»)
  const [ideas, setIdeas] = useState(null);
  useEffect(() => { let vivo = true; N.leerIdeasMdm("rderandom").then(d => vivo && setIdeas((d && d.ideas) || [])).catch(() => vivo && setIdeas(false)); return () => { vivo = false; }; }, []);
  const porRevisar = (ideas || []).filter(i => i.estado === "propuesta");

  // tareas: las de hoy o vencidas (las diarias, si no se han hecho hoy)
  const tareas = useMemo(() => {
    const out = [];
    for (const l of taskLists || []) for (const t of (l.tasks || [])) {
      if (l.fixed) { if (t.lastDone !== dailyDayKey()) out.push({ t, l }); }   // (22-12) el día de las diarias cambia a las 6:00, como en Tareas
      else if (!t.done && t.due && (typeof t.due === "number" ? clave(new Date(t.due)) : String(t.due).slice(0, 10)) <= kHoy) out.push({ t, l });
    }
    return out;
  }, [taskLists, kHoy]);

  if (movil) return <InicioMovil videos={vivos} formats={formats} tareas={tareas} porRevisar={porRevisar.length} setView={setView} onOpen={onOpen} {...mover}/>;
  const conPC = !!window.studioFS;
  return (
    <div className="fade-in" style={{ display: "flex", flexDirection: "column", gap: 16, maxWidth: 1100 }}>
      <div>
        <h2 style={{ fontFamily: "'Sora'", fontSize: 24, fontWeight: 700, margin: 0 }}>Hola, Manu</h2>
        <div style={{ fontSize: 13, color: "var(--text-3)", marginTop: 2 }}>{DIAS[hoy.getDay()][0].toUpperCase() + DIAS[hoy.getDay()].slice(1)}, {hoy.getDate()} de {["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"][hoy.getMonth()]}</div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: 16, alignItems: "start" }}>
        <section style={{ ...caja, gridColumn: "1 / -1" }}>
          <h3 style={titulo}>Esta semana se sube <span style={{ fontWeight: 600, color: "var(--text-3)", fontSize: 13 }}>· {enSemana} {enSemana === 1 ? "vídeo" : "vídeos"}</span></h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0, 1fr))", gap: 6 }}>
            {semana.map(d => {
              const vs = porDia[d.k] || [], esHoy = d.k === kHoy;
              return <button key={d.k} onClick={() => setView("calendar")} title={vs.map(v => v.title).join("\n") || "Sin vídeo"}
                style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "10px 2px", borderRadius: 10, minWidth: 0,
                  border: "1px solid " + (esHoy ? "var(--gold)" : "var(--border)"), background: esHoy ? "rgba(212,175,55,.10)" : "var(--bg)" }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: esHoy ? "var(--gold)" : "var(--text-3)" }}>{d.letra}</span>
                <span style={{ fontSize: 17, fontWeight: 800, color: esHoy ? "var(--gold)" : "var(--text)" }}>{d.n}</span>
                <span style={{ display: "flex", gap: 3, minHeight: 7, flexWrap: "wrap", justifyContent: "center" }}>
                  {vs.slice(0, 4).map(v => <span key={v.id} style={{ width: 7, height: 7, borderRadius: 4, background: (STATUSES[v.status] || STATUSES.idea).color }} />)}
                </span>
              </button>;
            })}
          </div>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", fontSize: 11.5, color: "var(--text-3)" }}>
            {Object.entries(STATUSES).map(([k, s]) => <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}><span style={{ width: 7, height: 7, borderRadius: 4, background: s.color }} />{s.label}</span>)}
          </div>
          <button onClick={() => setView("calendar")} style={enlace}>Ver el calendario</button>
        </section>

        <section style={caja}>
          <h3 style={titulo}>Lo próximo</h3>
          {proximos.length === 0
            ? <div style={{ fontSize: 13, color: "var(--text-3)" }}>No hay nada en el calendario de aquí en adelante. Pasa una idea al calendario desde Ideas.</div>
            : <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {proximos.map(v => <button key={v.id} onClick={() => onOpen && onOpen(v)} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 6px", borderRadius: 8, textAlign: "left", minWidth: 0 }}>
                  <span style={{ flex: "none", width: 78, fontSize: 12, fontWeight: 700, color: v.date === kHoy ? "var(--gold)" : "var(--text-3)" }}>{v.date === kHoy ? "Hoy" : fechaCorta(v.date)}</span>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 13.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.title}</span>
                  <Pastilla status={v.status} />
                </button>)}
              </div>}
        </section>

        <section style={caja}>
          <h3 style={titulo}>Ideas por revisar {ideas && porRevisar.length > 0 && <span style={{ fontSize: 12, fontWeight: 800, padding: "1px 8px", borderRadius: 999, background: "var(--gold)", color: "#000", marginLeft: 4 }}>{porRevisar.length}</span>}</h3>
          {ideas === null ? <div style={{ fontSize: 13, color: "var(--text-3)" }}>Mirando las ideas…</div>
            : ideas === false ? <div style={{ fontSize: 13, color: "var(--text-3)" }}>No se pudieron leer las ideas de MDM Studio desde aquí. Ábrelas en Ideas.</div>
            : porRevisar.length === 0 ? <div style={{ fontSize: 13, color: "var(--text-3)" }}>Ninguna pendiente. Las 10 nuevas de RIVALS llegan cada lunes y jueves.</div>
            : <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4, fontSize: 13.5 }}>
                {porRevisar.slice(0, 4).map(i => <li key={i.id} style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{i.titulo}</li>)}
              </ul>}
          <button onClick={() => setView("ideasrdr")} style={enlace}>{porRevisar.length ? "Revisar las ideas" : "Ir a Ideas"}</button>
        </section>

        <section style={caja}>
          <h3 style={titulo}>Cómo va cada vídeo</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6 }}>
            {Object.entries(STATUSES).map(([k, s]) => <div key={k} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "10px 2px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg)", minWidth: 0 }}>
              <span style={{ fontSize: 20, fontWeight: 800, color: s.color }}>{cuenta(k)}</span>
              <span style={{ fontSize: 11, color: "var(--text-3)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>{s.label}</span>
            </div>)}
          </div>
        </section>

        <section style={caja}>
          <h3 style={titulo}>Tus tareas</h3>
          {tareas.length === 0 ? <div style={{ fontSize: 13, color: "var(--text-3)" }}>No tienes nada pendiente para hoy.</div>
            : <ul style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4, fontSize: 13.5 }}>
                {tareas.slice(0, 5).map(({ t, l }, i) => <li key={(t.id || i) + (l.id || "")}>{t.text || t.title || t.label}{l.fixed ? <span style={{ color: "var(--text-3)" }}> · diaria</span> : null}</li>)}
              </ul>}
          <button onClick={() => setView("tasks")} style={enlace}>Ver las tareas</button>
        </section>

        {conPC && <section style={caja}>
          <h3 style={titulo}>Producción</h3>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {[["brutos", "Brutos", Icons.camera], ["editor", "RandomEditor", Icons.edit], ["directos", "Directos", Icons.live]].map(([id, l, ic]) =>
              <button key={id} onClick={() => setView(id)} style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "9px 14px", borderRadius: 10, border: "1px solid var(--border)", background: "var(--bg)", fontSize: 13, fontWeight: 600 }}>
                <span style={{ display: "flex", width: 16, height: 16 }}>{ic}</span>{l}</button>)}
          </div>
        </section>}
      </div>
    </div>);
}
