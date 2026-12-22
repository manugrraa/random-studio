/* (22-12, 4.177.0) EL CALENDARIO EN EL MÓVIL. En el PC son siete columnas y se arrastra; encogido salían siete cajas casi vacías de 190 px
 * (2.800 px de bajar para ver una semana). Aquí: la tira de la semana siempre a la vista (o el mes entero, con puntos), se pasa con el
 * dedo, y debajo la lista de lo que hay cada día. Mover de día o de estado, con el menú de cada vídeo. */
import React from "react";
import { STATUSES, Icons } from "../base";
import { FilaVideo, MenuVideo, claveDia, deClave, diaTxt, masDias } from "./piezas";
const { useState, useMemo, useRef, useEffect } = React;
const LETRAS = ["L", "M", "X", "J", "V", "S", "D"];
const lunesDe = (k) => masDias(k, -((deClave(k).getDay() + 6) % 7));

export function CalendarioMovil({ videos, formats, onOpen, onQuickAdd, moverADia, quitarDia, moverAEstado }) {
  const hoy = claveDia(new Date());
  const [dia, setDia] = useState(() => { try { const k = sessionStorage.getItem("rds_cal_dia"); sessionStorage.removeItem("rds_cal_dia"); if (/^\d{4}-\d\d-\d\d$/.test(k || "")) return k; } catch (e) {} return hoy; }), [mes, setMes] = useState(false), [menu, setMenu] = useState(null), [verSin, setVerSin] = useState(false);
  const porDia = useMemo(() => { const m = {}; for (const v of videos) if (v.date) (m[v.date] = m[v.date] || []).push(v); for (const k in m) m[k].sort((a, b) => (a.time || "99").localeCompare(b.time || "99")); return m; }, [videos]);
  const sinDia = useMemo(() => videos.filter((v) => !v.date).sort((a, b) => Object.keys(STATUSES).indexOf(b.status) - Object.keys(STATUSES).indexOf(a.status) || (b.updatedAt || 0) - (a.updatedAt || 0)), [videos]);
  const lunes = lunesDe(dia), semana = Array.from({ length: 7 }, (_, i) => masDias(lunes, i));
  const d0 = deClave(dia), primero = claveDia(new Date(d0.getFullYear(), d0.getMonth(), 1));
  const rejilla = useMemo(() => { const a = lunesDe(primero), l = Array.from({ length: 42 }, (_, i) => masDias(a, i)); const m = primero.slice(0, 7); return l.slice(0, l[35].slice(0, 7) === m ? 42 : l[28].slice(0, 7) === m ? 35 : 28); }, [primero]);
  const pasar = (n) => { if (mes) { const x = new Date(d0.getFullYear(), d0.getMonth() + n, 1); setDia(claveDia(x).slice(0, 7) === hoy.slice(0, 7) ? hoy : claveDia(x)); } else { const l = masDias(lunes, n * 7); setDia(lunesDe(hoy) === l ? hoy : l); } };
  // pasar de semana (o de mes) con el dedo
  const toque = useRef(null);
  const gestos = { onTouchStart: (e) => { toque.current = [e.touches[0].clientX, e.touches[0].clientY]; },
    onTouchEnd: (e) => { if (!toque.current) return; const dx = e.changedTouches[0].clientX - toque.current[0], dy = e.changedTouches[0].clientY - toque.current[1]; toque.current = null; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) pasar(dx < 0 ? 1 : -1); } };
  const refs = useRef({}), tocado = useRef(false);
  const elegir = (k) => { tocado.current = true; setDia(k); };
  useEffect(() => { if (!tocado.current || mes) return; tocado.current = false; const el = refs.current[dia]; if (el) { const cab = document.querySelector(".mv-cal-cab"); const y = el.getBoundingClientRect().top + window.scrollY - (cab ? cab.getBoundingClientRect().bottom : 0) - 6; window.scrollTo({ top: Math.max(0, y), behavior: "smooth" }); } }, [dia, mes]);
  const tituloMes = d0.toLocaleDateString("es-ES", { month: "long", ...(d0.getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}) });
  const Dia = ({ k }) => { const vs = porDia[k] || [], fuera = mes && k.slice(0, 7) !== primero.slice(0, 7);
    return (
      <button className={"mv-dia" + (k === dia ? " sel" : "") + (k === hoy ? " hoy" : "") + (fuera ? " fuera" : "")} onClick={() => elegir(k)} aria-label={diaTxt(k, true) + ", " + vs.length + (vs.length === 1 ? " vídeo" : " vídeos")} aria-pressed={k === dia}>
        <span className="n">{deClave(k).getDate()}</span>
        <span className="p">{vs.slice(0, 3).map((v) => <i key={v.id} style={{ background: (STATUSES[v.status] || STATUSES.idea).color }} />)}{vs.length > 3 && <em>+</em>}</span>
      </button>); };
  const fila = (v) => <FilaVideo key={v.id} v={v} formats={formats} onOpen={onOpen} onMenu={setMenu} />;
  const bloque = (k) => { const vs = porDia[k] || [];
    return (
      <section key={k} ref={(el) => { refs.current[k] = el; }} className={"mv-bloque" + (vs.length ? "" : " vacio")}>
        <header><h3 style={k === hoy ? { color: "var(--gold)" } : undefined}>{diaTxt(k, mes)}{!mes && ["Hoy", "Mañana", "Ayer"].includes(diaTxt(k)) && <small>{deClave(k).toLocaleDateString("es-ES", { weekday: "long", day: "numeric" })}</small>}</h3>
          {!vs.length && <span className="nada">Nada</span>}
          <button className="mv-ico" onClick={() => onQuickAdd(k)} aria-label={"Añadir un vídeo el " + diaTxt(k, true)}>{Icons.plus}</button></header>
        {vs.map(fila)}
      </section>); };
  return (
    <div className="mv-cal">
      <div className="mv-cal-cab">
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          <h2 style={{ flex: 1, minWidth: 0 }}>{tituloMes.charAt(0).toUpperCase() + tituloMes.slice(1)}</h2>
          {dia !== hoy && <button className="mv-texto" onClick={() => elegir(hoy)}>Hoy</button>}
          <button className="mv-ico" onClick={() => pasar(-1)} aria-label={mes ? "Mes anterior" : "Semana anterior"}><span style={{ display: "flex", transform: "rotate(90deg)" }}>{Icons.chevron}</span></button>
          <button className="mv-ico" onClick={() => pasar(1)} aria-label={mes ? "Mes siguiente" : "Semana siguiente"}><span style={{ display: "flex", transform: "rotate(-90deg)" }}>{Icons.chevron}</span></button>
          <div className="mv-seg" role="group" aria-label="Ver">{[["Semana", false], ["Mes", true]].map(([t, m]) => <button key={t} className={mes === m ? "on" : ""} aria-pressed={mes === m} onClick={() => setMes(m)}>{t}</button>)}</div>
        </div>
        <div className="mv-letras" aria-hidden="true">{LETRAS.map((l) => <span key={l}>{l}</span>)}</div>
        <div className="mv-dias" {...gestos}>{(mes ? rejilla : semana).map((k) => <Dia key={k} k={k} />)}</div>
      </div>
      {mes ? bloque(dia) : semana.map(bloque)}
      <section className="mv-bloque">
        <button className="mv-plegable" onClick={() => setVerSin((x) => !x)} aria-expanded={verSin}>
          <span style={{ flex: 1, textAlign: "left" }}>Sin día <b>{sinDia.length}</b></span>
          <span style={{ display: "flex", transform: verSin ? "rotate(180deg)" : "none", transition: "transform .15s", color: "var(--text-3)" }}>{Icons.chevron}</span></button>
        {verSin && <>{sinDia.length ? sinDia.map(fila) : <div className="mv-nota">Todo tiene su día.</div>}
          <button className="mv-boton suave" onClick={() => onQuickAdd(null)}>Añadir uno sin día</button></>}
      </section>
      {menu && <MenuVideo v={menu} onCerrar={() => setMenu(null)} onOpen={onOpen} moverADia={moverADia} quitarDia={quitarDia} moverAEstado={moverAEstado} />}
    </div>);
}

/* EL TABLERO EN EL MÓVIL: cinco columnas no caben; una a la vez, con sus cuentas arriba. */
export function TableroMovil({ videos, formats, onOpen, onQuickAdd, moverADia, quitarDia, moverAEstado, search }) {
  const cuenta = (k) => videos.filter((v) => v.status === k).length;
  const [col, setCol] = useState(() => { try { const c = localStorage.getItem("rds_tablero_movil"); if (STATUSES[c]) return c; } catch (e) {} return Object.keys(STATUSES).find((k) => k !== "idea" && k !== "publicado" && cuenta(k)) || "idea"; });
  const [menu, setMenu] = useState(null), [cuantos, setCuantos] = useState(40);
  useEffect(() => { try { localStorage.setItem("rds_tablero_movil", col); } catch (e) {} setCuantos(40); }, [col]);
  const q = String(search || "").trim().toLowerCase();
  const lista = videos.filter((v) => q ? String(v.title).toLowerCase().includes(q) : v.status === col)
    .sort((a, b) => col === "publicado" ? String(b.date || "").localeCompare(String(a.date || "")) : (a.date ? 0 : 1) - (b.date ? 0 : 1) || String(a.date || "").localeCompare(String(b.date || "")) || (b.updatedAt || 0) - (a.updatedAt || 0));
  return (
    <div className="mv-tablero">
      <div className="mv-pastillas no-scrollbar" role="tablist">{Object.entries(STATUSES).map(([k, s]) =>
        <button key={k} role="tab" aria-selected={!q && col === k} className={!q && col === k ? "on" : ""} onClick={() => setCol(k)}><i style={{ background: s.color }} />{s.label}<b>{cuenta(k)}</b></button>)}</div>
      {lista.slice(0, cuantos).map((v) => <FilaVideo key={v.id} v={v} formats={formats} onOpen={onOpen} onMenu={setMenu} conDia sinEstado={!q} />)}
      {!lista.length && <div className="mv-nota">{q ? "Ningún vídeo con ese título." : "Nada en «" + STATUSES[col].label + "»."}</div>}
      {lista.length > cuantos && <button className="mv-boton suave" onClick={() => setCuantos((n) => n + 60)}>Ver más ({lista.length - cuantos})</button>}
      <button className="mv-boton" onClick={() => onQuickAdd(null)}>Añadir una idea</button>
      {menu && <MenuVideo v={menu} onCerrar={() => setMenu(null)} onOpen={onOpen} moverADia={moverADia} quitarDia={quitarDia} moverAEstado={moverAEstado} />}
    </div>);
}
