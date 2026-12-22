/* RandomFit (2-12): el cuestionario de la primera vez. Él: «un mini tutorial en el que a cada uno le pongamos una rutina
 * predeterminada y un tiempo de descanso según para lo que quiera entrenar… se preguntará el sexo, aparte de la altura y el
 * peso… tenemos que estar preparados para cualquier tipo de persona». Una pregunta por pantalla, pensado para el móvil.
 * soloPerfil (Manu, que ya tiene su rutina): usuario, maniquí y datos del cuerpo; no se toca su rutina. */
import React from "react";
import { generarRutinas, OBJETIVOS } from "./generador";
import { EJ } from "./ejercicios";
import { ElegirFisico } from "./fisico";
import { consejoObjetivo } from "./pautas";
import { avatarAlAzar, EditorAvatar } from "./avatar";
import { Boton, Entrada, Ic, Logo, NARANJA, NARANJA_SUAVE, ROJO, tx } from "./ui";
const { useState, useMemo } = React;

const OPC = {
  objetivo: Object.entries(OBJETIVOS).map(([id, o]) => ({ id, nombre: o.nombre, desc: {
    fuerza_musculo: "Básicos pesados a 5-8 reps y el resto a 8-12, con descansos largos. Subir el peso poco a poco.",
    musculo: "Más masa muscular: 8-12 repeticiones y descansos de 1,5-2,5 min.", fuerza: "Mover más peso: pocas repeticiones (4-6) y descansos largos.",
    grasa: "Pesas para no perder músculo + cardio suave al final, descansos cortos.", tonificar: "Ponerte en forma y marcar: 10-15 repeticiones, descansos de 1 min.",
    resistencia: "Aguantar más: muchas repeticiones, descansos cortos y cardio.", salud: "Moverte, sentirte bien y cuidar las articulaciones." }[id] })),
  nivel: [{ id: "cero", nombre: "Empiezo de cero", desc: "Nunca he entrenado o casi nada." }, { id: "algo", nombre: "Algo de experiencia", desc: "He ido al gimnasio alguna temporada." }, { id: "anos", nombre: "Llevo años", desc: "Sé hacer los ejercicios y llevar una rutina." }],
  lugar: [{ id: "gym", nombre: "Gimnasio completo", desc: "Máquinas, poleas y mancuernas." }, { id: "pequeno", nombre: "Gimnasio pequeño", desc: "Mancuernas y alguna máquina o polea." }, { id: "casa", nombre: "En casa con mancuernas", desc: "Mancuernas y, si hay, un banco." }, { id: "nada", nombre: "Sin material", desc: "Solo con tu cuerpo." }],
  lesiones: [{ id: "rodilla", nombre: "Rodilla" }, { id: "hombro", nombre: "Hombro" }, { id: "espalda", nombre: "Espalda baja" }, { id: "muneca", nombre: "Muñeca" }],
};

function Opciones({ lista, valor, onCambio, multiple }) {
  return <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
    {lista.map(o => { const on = multiple ? (valor || []).includes(o.id) : valor === o.id; return (
      <button key={o.id} type="button" onClick={() => onCambio(multiple ? (on ? valor.filter(x => x !== o.id) : [...(valor || []), o.id]) : o.id)}
        style={{ textAlign: "left", padding: "13px 14px", borderRadius: 12, border: "1.5px solid " + (on ? NARANJA : "var(--border)"), background: on ? NARANJA_SUAVE : "var(--card)", display: "flex", gap: 10, alignItems: "center" }}>
        <div style={{ flex: 1 }}><div style={{ fontWeight: 800, fontSize: tx(15), color: on ? NARANJA : "var(--text)" }}>{o.nombre}</div>{o.desc && <div style={{ fontSize: tx(12.5), color: "var(--text-3)", marginTop: 2, lineHeight: 1.4 }}>{o.desc}</div>}</div>
        {on && <Ic n="check" tam={18} color={NARANJA} grueso={3} />}
      </button>); })}
  </div>;
}
const Etiq = ({ children }) => <div style={{ fontSize: tx(13), fontWeight: 700, color: "var(--text-2)", margin: "4px 0 6px" }}>{children}</div>;

export function Cuestionario({ inicial = {}, soloPerfil, onTerminar, guardando, error }) {
  const [c, setC] = useState(() => ({ sexo: "hombre", dias: 3, minutos: 60, lesiones: [], ...inicial, avatar: inicial.avatar || avatarAlAzar(inicial.sexo || "hombre") }));
  const pon = (k, v) => setC(x => ({ ...x, [k]: v }));
  const pasos = soloPerfil ? ["usuario", "avatar", "fisico", "cuerpo"] : ["hola", "usuario", "avatar", "fisico", "cuerpo", "objetivo", "rutina", "nivel", "dias", ...(c.rutina === "propia" ? [] : ["lugar", "lesiones"]), "resumen"];
  const [i, setI] = useState(0);
  const paso = pasos[i];
  const usuarioOk = /^[a-z0-9_.]{3,20}$/.test(String(c.usuario || "").trim().toLowerCase());
  const puede = { usuario: usuarioOk && String(c.nombre || "").trim().length >= 2, objetivo: !!c.objetivo, rutina: !!c.rutina, nivel: !!c.nivel, lugar: !!c.lugar }[paso] !== false;
  const gen = useMemo(() => paso === "resumen" ? (c.rutina === "propia" ? { propia: true, rutinas: [], resumen: [] } : generarRutinas(c)) : null, [paso]);
  const fin = () => { const { avatar, ...resto } = c; onTerminar({ ...resto, usuario: String(c.usuario || "").trim().toLowerCase(), nombre: String(c.nombre || "").trim(), maniqui: { ...avatar, sexo: c.sexo } }); };
  const ultimo = i === pasos.length - 1;
  return (
    <div className="rf-cuest" style={{ minHeight: "100dvh", display: "flex", flexDirection: "column", background: "var(--bg)", color: "var(--text)", fontFamily: "Inter, system-ui, sans-serif" }}>
      <div style={{ padding: "calc(14px + env(safe-area-inset-top,0px)) 18px 8px", display: "flex", alignItems: "center", gap: 10 }}>
        {i > 0 ? <button className="rf-toque" aria-label="Atrás" onClick={() => setI(i - 1)} style={{ color: "var(--text-2)", padding: 4, background: "none", border: "none" }}><Ic n="izq" tam={22} /></button> : <span style={{ width: 30 }} />}
        <div style={{ flex: 1, height: 5, background: "var(--card-2)", borderRadius: 99, overflow: "hidden" }}><div style={{ width: ((i + 1) / pasos.length * 100) + "%", height: "100%", background: NARANJA, transition: "width .3s" }} /></div>
        <span style={{ fontSize: tx(12), color: "var(--text-3)", fontWeight: 700 }}>{i + 1}/{pasos.length}</span>
      </div>
      <div style={{ flex: 1, padding: "12px 20px 20px", maxWidth: 520, width: "100%", margin: "0 auto", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 14, overflowY: "auto" }}>
        {paso === "hola" && <>
          <div style={{ marginTop: 30 }}><Logo tam={30} /></div>
          <h1 style={{ fontSize: 26, margin: 0, fontFamily: "Sora, Inter, sans-serif" }}>Vamos a preparar tu rutina</h1>
          <div style={{ fontSize: tx(15), color: "var(--text-2)", lineHeight: 1.55 }}>Unas preguntas rápidas sobre ti, tu objetivo y dónde entrenas. Con eso te monto la rutina, los descansos y cuánto peso subir cada semana. Luego la puedes cambiar como quieras.</div>
        </>}
        {paso === "usuario" && <>
          <h1 style={{ fontSize: 23, margin: 0 }}>¿Cómo te llamamos?</h1>
          {/* (2-12) él: «quita lo de "lo ven los demás"… no pongas nada de prueba (manu, manu.fit): esto es para todo el mundo» */}
          <Etiq>Nombre</Etiq><Entrada autoFocus value={c.nombre || ""} onChange={e => pon("nombre", e.target.value)} placeholder="Nombre" />
          <Etiq>Nombre de usuario</Etiq><Entrada value={c.usuario || ""} onChange={e => pon("usuario", e.target.value.toLowerCase().replace(/\s/g, ""))} placeholder="Nombre de usuario" autoCapitalize="none" />
          <div style={{ fontSize: tx(12.5), color: c.usuario && !usuarioOk ? ROJO : "var(--text-3)" }}>De 3 a 20 letras, números, punto o guion bajo.</div>
        </>}
        {paso === "avatar" && <>
          <h1 style={{ fontSize: 23, margin: 0 }}>Tu avatar</h1>
          <div style={{ fontSize: tx(14), color: "var(--text-2)" }}>Es tu foto en RandomFit. Más adelante también se podrán subir fotos.</div>
          <EditorAvatar valor={{ ...c.avatar, sexo: c.sexo }} onCambio={v => pon("avatar", v)} />
          <Etiq>Sexo</Etiq>
          <div style={{ fontSize: tx(12.5), color: "var(--text-3)", marginTop: -4 }}>Para el maniquí de los ejercicios (el cuerpo en el que se marcan los músculos).</div>
          <Opciones lista={[{ id: "hombre", nombre: "Hombre" }, { id: "mujer", nombre: "Mujer" }]} valor={c.sexo} onCambio={v => pon("sexo", v)} />
        </>}
        {/* (16-12) él: «después de elegir si eres hombre o mujer… dos filas de 5 físicos» */}
        {paso === "fisico" && <>
          <h1 style={{ fontSize: 23, margin: 0 }}>¿Cuál se parece más a ti?</h1>
          <div style={{ fontSize: tx(14), color: "var(--text-2)" }}>Elige el cuerpo más parecido al tuyo ahora. Sirve para ajustar tu rutina y la asesoría; solo lo ves tú y lo puedes cambiar cuando quieras.</div>
          <ElegirFisico sexo={c.sexo} valor={c.fisico} onCambio={v => pon("fisico", v)} />
        </>}
        {paso === "cuerpo" && <>
          <h1 style={{ fontSize: 23, margin: 0 }}>Un poco sobre ti</h1>
          <div style={{ fontSize: tx(14), color: "var(--text-2)" }}>Sirve para calcular tu proteína y seguir tu evolución. Solo lo ves tú.</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 10 }}>
            <div><Etiq>Edad</Etiq><Entrada inputMode="numeric" value={c.edad || ""} onChange={e => pon("edad", e.target.value.replace(/\D/g, ""))} placeholder="25" /></div>
            <div><Etiq>Altura (cm)</Etiq><Entrada inputMode="numeric" value={c.altura || ""} onChange={e => pon("altura", e.target.value.replace(/\D/g, ""))} placeholder="175" /></div>
            <div><Etiq>Peso (kg)</Etiq><Entrada inputMode="decimal" value={c.peso || ""} onChange={e => pon("peso", e.target.value.replace(",", ".").replace(/[^\d.]/g, ""))} placeholder="70" /></div>
          </div>
        </>}
        {paso === "objetivo" && <><h1 style={{ fontSize: 23, margin: 0 }}>¿Para qué entrenas?</h1><Opciones lista={OPC.objetivo} valor={c.objetivo} onCambio={v => pon("objetivo", v)} />
          {/* (16-12) él: «mi objetivo es ganar masa y fuerza, y perder grasa» */}
          {c.objetivo && c.objetivo !== "grasa" && <Opciones lista={[{ id: "si", nombre: "Y también perder grasa", desc: "Se suma cardio suave al final de cada día." }]} valor={c.perderGrasa ? ["si"] : []} multiple onCambio={v => pon("perderGrasa", v.includes("si"))} />}</>}
        {/* (16-12) él: «habrá gente que no quiera que tú le pongas una rutina… que tenga su rutina hecha y se la hace manualmente» */}
        {paso === "rutina" && <><h1 style={{ fontSize: 23, margin: 0 }}>¿Quién monta tu rutina?</h1>
          <Opciones lista={[{ id: "auto", nombre: "Házmela tú", desc: "Te preparo la rutina con tu objetivo, tus días y dónde entrenas. Luego la cambias como quieras." },
            { id: "propia", nombre: "Ya tengo mi rutina, la meto yo", desc: "Empiezas sin rutinas y las creas tú. Cada ejercicio que añadas llevará las repeticiones y el descanso de tu objetivo." }]} valor={c.rutina} onCambio={v => pon("rutina", v)} />
          <div style={{ fontSize: tx(13), color: "var(--text-3)", lineHeight: 1.5 }}>En los dos casos puedes pedir una asesoría de tu rutina cuando quieras (en Rutinas).</div></>}
        {paso === "nivel" && <>
          <h1 style={{ fontSize: 23, margin: 0 }}>¿Cuánta experiencia tienes?</h1><Opciones lista={OPC.nivel} valor={c.nivel} onCambio={v => pon("nivel", v)} />
          <Opciones lista={[{ id: "si", nombre: "Vuelvo después de un tiempo parado", desc: "La primera semana será de adaptación, con pesos suaves." }]} valor={c.vuelve ? ["si"] : []} multiple onCambio={v => pon("vuelve", v.includes("si"))} />
        </>}
        {paso === "dias" && <>
          <h1 style={{ fontSize: 23, margin: 0 }}>¿Cuántos días a la semana?</h1>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 8 }}>
            {[2, 3, 4, 5, 6].map(d => <button key={d} type="button" onClick={() => pon("dias", d)} style={{ padding: "16px 0", borderRadius: 12, fontSize: 20, fontWeight: 800, border: "1.5px solid " + (c.dias === d ? NARANJA : "var(--border)"), background: c.dias === d ? NARANJA_SUAVE : "var(--card)", color: c.dias === d ? NARANJA : "var(--text)" }}>{d}</button>)}
          </div>
          <Etiq>¿Cuánto tiempo por sesión?</Etiq>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 8 }}>
            {[30, 45, 60, 90].map(m => <button key={m} type="button" onClick={() => pon("minutos", m)} style={{ padding: "12px 0", borderRadius: 12, fontSize: tx(15), fontWeight: 800, border: "1.5px solid " + (c.minutos === m ? NARANJA : "var(--border)"), background: c.minutos === m ? NARANJA_SUAVE : "var(--card)", color: c.minutos === m ? NARANJA : "var(--text)" }}>{m} min</button>)}
          </div>
        </>}
        {paso === "lugar" && <><h1 style={{ fontSize: 23, margin: 0 }}>¿Dónde entrenas?</h1><Opciones lista={OPC.lugar} valor={c.lugar} onCambio={v => pon("lugar", v)} /></>}
        {paso === "lesiones" && <>
          <h1 style={{ fontSize: 23, margin: 0 }}>¿Alguna zona que cuidar?</h1>
          <div style={{ fontSize: tx(14), color: "var(--text-2)" }}>No te pondremos de entrada los ejercicios que más la cargan. Si tienes dolor, mejor que te vea un fisio.</div>
          <Opciones lista={OPC.lesiones} valor={c.lesiones} multiple onCambio={v => pon("lesiones", v)} />
          <Opciones lista={[{ id: "si", nombre: "Prefiero no usar barra libre", desc: "Máquinas, poleas y mancuernas." }]} valor={c.sinBarra ? ["si"] : []} multiple onCambio={v => pon("sinBarra", v.includes("si"))} />
          {/* (2-12) él: «pon abajo "todo está correcto" o algún indicador de que, si no te pasa nada, continúes: no hace falta marcar nada» */}
          {!(c.lesiones || []).length && !c.sinBarra && <div style={{ display: "flex", gap: 10, alignItems: "center", padding: "11px 13px", borderRadius: 12, background: "rgba(34,197,94,.10)", border: "1px solid rgba(34,197,94,.3)", color: "#4ADE80", fontSize: tx(14), fontWeight: 600, lineHeight: 1.4 }}>
            <Ic n="check" tam={18} grueso={2.6} /><span>Si no te pasa nada, no marques nada: dale a «Todo bien, seguir».</span></div>}
        </>}
        {paso === "resumen" && gen && gen.propia && <>
          <h1 style={{ fontSize: 23, margin: 0 }}>Todo listo</h1>
          <div style={{ fontSize: tx(14.5), color: "var(--text-2)", lineHeight: 1.55 }}>Crea tus rutinas en la pestaña Rutinas. Con tu objetivo ({(OBJETIVOS[c.objetivo] || OBJETIVOS.musculo).nombre}{c.perderGrasa ? " y perder grasa" : ""}) tus ejercicios llevarán:</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: tx(14), color: "var(--text-2)", lineHeight: 1.5 }}>{consejoObjetivo({ perfil: { objetivoId: c.objetivo, perderGrasa: c.perderGrasa } }).map((r, k) => <div key={k}>· {r}</div>)}</div>
        </>}
        {paso === "resumen" && gen && !gen.propia && <>
          <h1 style={{ fontSize: 23, margin: 0 }}>Tu rutina</h1>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: tx(14), color: "var(--text-2)", lineHeight: 1.5 }}>{gen.resumen.map((r, k) => <div key={k}>· {r}</div>)}</div>
          {gen.rutinas.map(r => <div key={r.id} style={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, padding: 12 }}>
            <div style={{ fontWeight: 800, color: NARANJA }}>{r.nombre}</div>
            <div style={{ fontSize: tx(13), color: "var(--text-2)", marginTop: 4, lineHeight: 1.5 }}>{r.ejercicios.map(x => (EJ[x.ej] || {}).nombre).join(" · ")}</div>
          </div>)}
          <div style={{ fontSize: tx(13), color: "var(--text-3)" }}>Las rutinas se pueden cambiar, borrar o crear nuevas cuando quieras.</div>
        </>}
        {error && <div style={{ color: ROJO, fontSize: tx(13.5) }}>{error}</div>}
      </div>
      <div style={{ padding: "12px 20px calc(16px + env(safe-area-inset-bottom,0px))", maxWidth: 520, width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
        <Boton tipo="naranja" style={{ width: "100%", padding: "15px", fontSize: 16 }} disabled={!puede || guardando} onClick={() => ultimo ? fin() : setI(i + 1)}>
          {guardando ? "Guardando…" : ultimo ? (soloPerfil ? "Guardar" : "Empezar") : paso === "hola" ? "Vamos" : paso === "lesiones" && !(c.lesiones || []).length && !c.sinBarra ? "Todo bien, seguir" : "Siguiente"}</Boton>
      </div>
    </div>);
}
