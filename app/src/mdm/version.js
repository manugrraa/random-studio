/* MDM Studio (10-12-2026): su versión propia, como RandomFood (memoria «versiones-por-apartado»).
 * Reglas X.Y.Z: X = rehacer la app, Y = algo nuevo (una fase del plan), Z = retocar o arreglar.
 * La del paquete (`package.json`) sigue siendo la del Studio, que es quien lo publica. Cada vez que se publique algo de
 * MDM Studio se suma aquí (la más nueva arriba). `studio` = la versión del Studio con la que salió.
 * Plan y fases: manuales/mdmstudio.md. */
export const HISTORIAL = [
  { v: "0.7.3", studio: "4.97.0", fecha: "10-12", que: "Las fases de cada vídeo, como lista: lo hecho tachado con su check y la fase en la que va resaltada. En Vídeos, «Quitar»: salen los vídeos del plan con las ideas ya marcadas y se desmarcan los que se quedan (las ideas vuelven al carrete; lo grabado o montado pasa a «Sin día de subida»). «Rellenar huecos» pregunta antes de rellenar" },
  { v: "0.7.2", studio: "4.96.0", fecha: "10-12", que: "Móvil: en el iPhone los campos de fecha y hora (como «Día de subida» en «Vídeo para subir») se salían por la derecha; ahora miden lo mismo que los demás. Botones + y − del mapa más grandes para el dedo" },
  { v: "0.8.0", studio: "4.96.0", fecha: "10-12", que: "Ordenar los negocios: en Negocios, «Ordenar» y arrastrarlos (con el dedo o el ratón) para poner cada uno donde quieras. El orden se guarda en la nube y es el mismo en toda la app y en los perfiles del Studio" },
  { v: "0.7.1", studio: "4.93.0", fecha: "10-12", que: "Ideas de Claude desde la sesión de Claude: los lunes y jueves analiza lo viral en concesionarios, compraventas y talleres y manda 10 ideas a Ideas › Por revisar (ya no hay «Generar ahora»). Mapa de Captación al momento: todos los negocios de España guardados en nuestro servidor. En Brutos, elegir el vídeo de una carpeta ya montada lo pasa a «Montado» en el acto" },
  { v: "0.7.0", studio: "4.91.0", fecha: "10-12", que: "Fase 7: Reportes (escritos, dictados con el móvil o grabados en audio; el audio se pasa a texto solo y, si es largo, se resume con las tareas que salen) y Tareas del equipo (para alguien o para todos, con negocio y fecha; las tuyas salen en Inicio)" },
  { v: "0.6.0", studio: "4.91.0", fecha: "10-12", que: "Fase 6: Ideas de Claude: 10 ideas nuevas los lunes y jueves a las 7:00, que escribe el primer PC con Claude encendido y llegan a Ideas › Por revisar. «Generar ahora», solo para Manu" },
  { v: "0.5.0", studio: "4.91.0", fecha: "10-12", que: "Fase 5: unión con RandomStudio: en cada carpeta de Brutos se elige su vídeo de MDM; al montarse pasa solo a «Montado» y con el visto bueno (o «Revisado en MDM») a «Revisado»" },
  { v: "0.4.0", studio: "4.91.0", fecha: "10-12", que: "Fase 4: Calendario de grabaciones (agenda y mes): quién va, cuándo, dónde, qué vídeos y qué material; hoja de rodaje que pasa los vídeos a «Grabado» y enlace para verlas en el calendario del móvil con aviso la víspera y una hora antes" },
  { v: "0.3.0", studio: "4.91.0", fecha: "10-12", que: "Fase 3: Ideas y Vídeos: carrete por nicho que no se repite hasta acabarse (30 días entre negocios, nunca menos de 3), las 12 de Carental dentro, plan por días de subida con «Rellenar huecos» y las fases de cada vídeo" },
  { v: "0.2.0", studio: "4.91.0", fecha: "10-12", que: "Fase 2: Captación: mapa para buscar talleres, concesionarios y compraventas, estado de cada negociación con su próximo paso, y pasar a cliente con un toque" },
  { v: "0.1.0", studio: "4.89.0", fecha: "10-12", que: "Fase 1: la app aparte (mdm.html), entrar con Google (Manu) o con usuario y contraseña, Equipo para dar de alta usuarios con la contraseña que pone Manu y bloqueo por intentos, negocios con su nicho, sus días de subida y quién los ve, y nichos" },
];
export const VERSION_MDM = HISTORIAL[0].v;
