/* RandomFit (1-12): la biblioteca de ejercicios. Cada uno con su músculo principal, los secundarios, el equipamiento, el
 * tipo de serie que se apunta y cómo se hace. Él: «no me gusta la barra libre»: casi todo es máquina, polea o mancuerna.
 * tipo: peso (kg × reps) · asistido (kg de ayuda × reps) · corporal (reps, lastre opcional) · tiempo (segundos) ·
 *       cardio (minutos y km opcionales) */

export const MUSCULOS = {
  pecho: "Pecho", dorsal: "Dorsal", espalda_media: "Espalda media", lumbar: "Lumbar", trapecio: "Trapecio",
  hombro_ant: "Hombro frontal", hombro_lat: "Hombro lateral", hombro_post: "Hombro posterior",
  biceps: "Bíceps", triceps: "Tríceps", antebrazo: "Antebrazo",
  cuadriceps: "Cuádriceps", isquios: "Isquiotibiales", gluteo: "Glúteo", abductores: "Abductores", aductores: "Aductores",
  gemelos: "Gemelos", abdomen: "Abdomen", cardio: "Cardio",
};
// grupos para las series de la semana (lo que se compara con 10-20 series por semana)
export const GRUPOS = {
  Pecho: ["pecho"], Espalda: ["dorsal", "espalda_media", "trapecio"], Hombro: ["hombro_ant", "hombro_lat", "hombro_post"],
  Bíceps: ["biceps"], Tríceps: ["triceps"], Cuádriceps: ["cuadriceps"], Isquios: ["isquios"], Glúteo: ["gluteo", "abductores"],
  Gemelos: ["gemelos"], Abdomen: ["abdomen"],
};
export const EQUIPOS = { maquina: "Máquina", polea: "Polea", mancuerna: "Mancuernas", barra: "Barra", guiada: "Multipower", corporal: "Peso corporal", cardio: "Cardio" };

const E = (id, nombre, m, s, eq, tipo, como) => ({ id, nombre, m, s, eq, tipo, como });
export const EJERCICIOS = [
  // espalda
  E("jalon_prono", "Jalón al pecho (agarre ancho)", "dorsal", ["biceps", "espalda_media"], "polea", "peso", "Agarre prono más ancho que los hombros. Pecho arriba, tira de los codos hacia los bolsillos hasta la clavícula y sube controlando hasta estirar del todo."),
  E("jalon_neutro", "Jalón al pecho (agarre neutro)", "dorsal", ["biceps", "espalda_media"], "polea", "peso", "Agarre en V o neutro. Baja hasta el esternón con los codos pegados y estira arriba del todo."),
  E("remo_sentado", "Remo sentado en polea", "espalda_media", ["dorsal", "biceps", "hombro_post"], "polea", "peso", "Espalda recta, tira hacia el ombligo juntando las escápulas al final. Deja que los hombros se adelanten al volver para estirar."),
  E("remo_iso", "Remo iso-lateral en máquina", "espalda_media", ["dorsal", "hombro_post", "biceps"], "maquina", "peso", "Pecho apoyado, codos algo abiertos. Aprieta las escápulas atrás y vuelve hasta estirar. Cada brazo empuja su lado."),
  E("remo_pecho_apoyado", "Remo en máquina con pecho apoyado", "espalda_media", ["dorsal", "hombro_post"], "maquina", "peso", "Pecho contra el respaldo, tira con los codos y junta las escápulas sin despegar el pecho."),
  E("remo_mancuerna", "Remo unilateral con mancuerna", "dorsal", ["espalda_media", "biceps"], "mancuerna", "peso", "Rodilla y mano en el banco. Lleva la mancuerna hacia la cadera, no hacia el pecho, y baja hasta estirar el dorsal."),
  E("pullover_polea", "Pullover en polea alta", "dorsal", ["hombro_post"], "polea", "peso", "Brazos casi rectos, baja la cuerda en arco hasta los muslos sintiendo el dorsal. Sin tirar con los bíceps."),
  E("face_pull", "Face pull en polea", "hombro_post", ["espalda_media", "trapecio"], "polea", "peso", "Cuerda a la altura de la cara. Tira hacia la frente separando las manos y gira los hombros hacia fuera."),
  E("dominada_asistida", "Dominadas asistidas (máquina)", "dorsal", ["biceps", "espalda_media"], "maquina", "asistido", "Los kg son la AYUDA: cuanta menos, mejor. Sube hasta pasar la barbilla y baja hasta estirar."),
  E("dominada", "Dominadas", "dorsal", ["biceps", "espalda_media"], "corporal", "corporal", "Desde colgado con los brazos estirados, sube hasta pasar la barbilla. Bajada lenta."),
  E("hiperextension", "Hiperextensiones a 45°", "lumbar", ["gluteo", "isquios"], "corporal", "corporal", "Bisagra de cadera con la espalda neutra; sube hasta alinear el cuerpo, sin arquear de más."),
  // bíceps
  E("curl_predicador_maq", "Curl predicador en máquina", "biceps", ["antebrazo"], "maquina", "peso", "Codos apoyados, sube sin despegar los brazos y baja hasta estirar casi del todo. Trabaja sobre todo la cabeza corta."),
  E("curl_bayesiano", "Curl bayesiano en polea", "biceps", ["antebrazo"], "polea", "peso", "De espaldas a la polea baja, el brazo queda por detrás del cuerpo. Sube sin adelantar el codo: estira la cabeza larga."),
  E("curl_polea_una", "Curl de bíceps en polea a una mano", "biceps", ["antebrazo"], "polea", "peso", "De frente a la polea, codo quieto pegado al cuerpo; sube y baja controlando."),
  E("curl_martillo_polea", "Curl martillo en polea con cuerda", "biceps", ["antebrazo"], "polea", "peso", "Agarre neutro con la cuerda. Trabaja el braquial y el braquiorradial: el grosor del brazo."),
  E("curl_inclinado", "Curl inclinado con mancuernas", "biceps", ["antebrazo"], "mancuerna", "peso", "Banco a 45-60°, brazos colgando por detrás del cuerpo. Sube sin mover el hombro: cabeza larga estirada."),
  E("curl_mancuerna", "Curl con mancuernas", "biceps", ["antebrazo"], "mancuerna", "peso", "De pie, gira la muñeca al subir (supinación) y baja controlando."),
  // pecho
  E("press_pecho_maq", "Press de pecho en máquina", "pecho", ["triceps", "hombro_ant"], "maquina", "peso", "Asiento con las asas a la altura del pecho medio. Escápulas atrás y abajo; empuja sin bloquear los codos de golpe."),
  E("press_isolateral", "Press de pecho isolateral en máquina", "pecho", ["triceps", "hombro_ant"], "maquina", "peso", "Cada brazo empuja su lado: el débil no se esconde. Mismo gesto que el press de banca, sin barra."),
  E("press_inclinado_maq", "Press inclinado en máquina", "pecho", ["hombro_ant", "triceps"], "maquina", "peso", "Empuje hacia arriba y adelante: trabaja el pecho alto (porción clavicular)."),
  E("press_inclinado_guiada", "Press inclinado en multipower", "pecho", ["hombro_ant", "triceps"], "guiada", "peso", "Banco a 30°, la barra guiada baja a la parte alta del pecho. Seguro sin compañero: tiene topes."),
  E("aperturas_maq", "Aperturas en máquina (contractor)", "pecho", ["hombro_ant"], "maquina", "peso", "Codos un poco flexionados y fijos. Abre hasta notar el estiramiento y cierra apretando el pecho."),
  E("cruces_polea_bajo", "Cruces en polea de abajo arriba", "pecho", ["hombro_ant"], "polea", "peso", "Poleas abajo, sube las manos en arco hasta la altura de la barbilla: pecho alto."),
  E("press_banca", "Press de banca con barra", "pecho", ["triceps", "hombro_ant"], "barra", "peso", "El clásico con barra libre (a él no le gusta: mejor el isolateral)."),
  E("fondos", "Fondos en paralelas", "triceps", ["pecho", "hombro_ant"], "corporal", "corporal", "Cuerpo algo inclinado hacia delante para más pecho, recto para más tríceps."),
  // hombro
  E("elev_lat_maq", "Elevaciones laterales en máquina", "hombro_lat", ["trapecio"], "maquina", "peso", "Sube los codos hasta la altura de los hombros, sin encogerlos. Baja despacio."),
  E("elev_lat_polea", "Elevaciones laterales en polea a una mano", "hombro_lat", [], "polea", "peso", "Polea baja por delante del cuerpo; sube el brazo de lado. Tensión constante, sobre todo abajo."),
  E("elev_lat_mancuerna", "Elevaciones laterales con mancuernas", "hombro_lat", ["trapecio"], "mancuerna", "peso", "Codos ligeramente flexionados, sube hasta los hombros sin balanceo."),
  E("press_militar_maq", "Press militar en máquina", "hombro_ant", ["triceps", "hombro_lat"], "maquina", "peso", "Sentado, empuja por encima de la cabeza sin arquear la zona lumbar."),
  E("pajaros_maq", "Pájaros en máquina (contractor invertido)", "hombro_post", ["espalda_media", "trapecio"], "maquina", "peso", "De cara al respaldo, abre los brazos hacia atrás con los codos casi rectos."),
  // tríceps
  E("triceps_sentado", "Tríceps sentado (fondos en máquina)", "triceps", ["pecho", "hombro_ant"], "maquina", "peso", "El sustituto de los fondos. Empuja hacia abajo hasta estirar los brazos y sube controlando."),
  E("ext_triceps_una", "Extensión de tríceps a una mano en polea", "triceps", [], "polea", "peso", "Codo pegado al costado, extiende hasta abajo y vuelve despacio."),
  E("ext_triceps_cabeza", "Extensión de tríceps por encima de la cabeza", "triceps", [], "polea", "peso", "De espaldas a la polea con la cuerda, brazos por encima de la cabeza: estira la cabeza larga del tríceps."),
  E("pushdown", "Extensión de tríceps en polea con barra", "triceps", [], "polea", "peso", "Codos quietos, empuja la barra hacia abajo hasta estirar. Cabeza lateral."),
  // pierna
  E("prensa", "Prensa de piernas", "cuadriceps", ["gluteo", "isquios"], "maquina", "peso", "Pies a la anchura de los hombros. Baja hasta 90° o más sin despegar la zona lumbar del respaldo. No bloquees las rodillas arriba."),
  E("ext_cuadriceps", "Extensión de cuádriceps", "cuadriceps", [], "maquina", "peso", "Rodilla alineada con el eje de la máquina. Sube hasta estirar, aprieta un segundo y baja controlando."),
  E("curl_femoral_sentado", "Curl femoral sentado", "isquios", ["gemelos"], "maquina", "peso", "El mejor curl femoral: trabaja el isquio estirado. Lleva los talones atrás del todo."),
  E("curl_femoral_tumbado", "Curl femoral tumbado", "isquios", ["gemelos"], "maquina", "peso", "Cadera pegada al banco; sube los talones hacia el glúteo."),
  E("abduccion", "Abducción de cadera (abrir)", "abductores", ["gluteo"], "maquina", "peso", "Abre las piernas contra el respaldo; glúteo medio. Vuelve despacio."),
  E("aduccion", "Aducción de cadera (cerrar)", "aductores", [], "maquina", "peso", "Cierra las piernas desde abierto; aductores. Sin rebotar."),
  E("gemelo_maq", "Gemelo en máquina de pie", "gemelos", [], "maquina", "peso", "Baja el talón del todo (estira) y sube de puntillas. Pausa abajo."),
  E("gemelo_sentado", "Gemelo sentado", "gemelos", [], "maquina", "peso", "Rodillas a 90°: trabaja el sóleo."),
  E("gemelo_prensa", "Gemelo en prensa", "gemelos", [], "maquina", "peso", "En la prensa, solo con la punta de los pies en la plataforma."),
  E("hack", "Sentadilla hack (máquina)", "cuadriceps", ["gluteo"], "maquina", "peso", "Espalda apoyada, baja profundo con las rodillas siguiendo la punta de los pies."),
  E("hip_thrust_maq", "Hip thrust en máquina", "gluteo", ["isquios"], "maquina", "peso", "Empuja con los talones y aprieta el glúteo arriba, sin arquear la lumbar."),
  // core / calistenia
  E("rodillas_colgado", "Elevaciones de rodillas colgado", "abdomen", ["antebrazo"], "corporal", "corporal", "Colgado de la barra, sube las rodillas al pecho enrollando la pelvis. Sin balanceo."),
  E("piernas_colgado", "Elevaciones de piernas colgado", "abdomen", ["antebrazo"], "corporal", "corporal", "Como las de rodillas pero con las piernas casi rectas. El siguiente paso."),
  E("colgado", "Aguante colgado en barra", "antebrazo", ["dorsal"], "corporal", "tiempo", "Cuelga con los hombros activos (no del todo sueltos). Prepara el agarre para las dominadas."),
  E("plancha", "Plancha", "abdomen", [], "corporal", "tiempo", "Antebrazos y puntas de los pies, cuerpo recto, glúteo apretado."),
  // cardio
  E("cinta_inclinada", "Cinta inclinada (caminar)", "cardio", [], "cardio", "cardio", "Inclinación 5-12 %, 4,5-5,5 km/h, a ritmo de poder hablar (zona 2). La mejor para empezar."),
  E("bici", "Bicicleta estática", "cardio", [], "cardio", "cardio", "Zona 2 o intervalos (30 s fuerte / 90 s suave)."),
  E("eliptica", "Elíptica", "cardio", [], "cardio", "cardio", "Sin impacto, buena para días de pierna cansada."),
  E("remo_erg", "Remo (ergómetro)", "cardio", ["espalda_media"], "cardio", "cardio", "Empuja con las piernas primero, luego la espalda y al final los brazos."),
];
// (2-12) qué CABEZAS trabaja cada ejercicio (p: lo que más trabaja, s: lo que ayuda), para el maniquí (musculos.jsx).
// Él: «divídelo por sus cabezas». Los nombres de cada cabeza están en musculos.jsx › CABEZAS.
const Z = {
  jalon_prono: { p: ["dorsal", "redondo"], s: ["bic_larga", "bic_corta", "braquial", "trap_inf", "romboides", "delt_post"] },
  jalon_neutro: { p: ["dorsal", "redondo"], s: ["bic_corta", "bic_larga", "braquial", "romboides", "trap_inf"] },
  remo_sentado: { p: ["romboides", "trap_med", "dorsal"], s: ["delt_post", "bic_larga", "bic_corta", "braquial", "erectores"] },
  remo_iso: { p: ["trap_med", "romboides"], s: ["dorsal", "delt_post", "infra", "bic_larga", "braquial"] },
  remo_pecho_apoyado: { p: ["trap_med", "romboides"], s: ["dorsal", "delt_post", "infra", "bic_larga", "braquial"] },
  remo_mancuerna: { p: ["dorsal", "redondo"], s: ["romboides", "trap_med", "delt_post", "bic_larga", "braquial"] },
  pullover_polea: { p: ["dorsal", "redondo"], s: ["tri_larga", "pec_med", "serrato"] },
  face_pull: { p: ["delt_post", "infra"], s: ["trap_med", "romboides", "trap_sup"] },
  dominada_asistida: { p: ["dorsal", "redondo"], s: ["bic_larga", "bic_corta", "braquial", "trap_inf", "romboides"] },
  dominada: { p: ["dorsal", "redondo"], s: ["bic_larga", "bic_corta", "braquial", "trap_inf", "romboides", "abs"] },
  hiperextension: { p: ["erectores"], s: ["glut_may", "bic_fem", "semitend"] },
  curl_predicador_maq: { p: ["bic_corta", "braquial"], s: ["bic_larga", "braquiorradial"] },
  curl_bayesiano: { p: ["bic_larga"], s: ["bic_corta", "braquial"] },
  curl_polea_una: { p: ["bic_larga", "bic_corta"], s: ["braquial", "braquiorradial"] },
  curl_martillo_polea: { p: ["braquial", "braquiorradial"], s: ["bic_larga"] },
  curl_inclinado: { p: ["bic_larga"], s: ["bic_corta", "braquial"] },
  curl_mancuerna: { p: ["bic_larga", "bic_corta"], s: ["braquial", "braquiorradial"] },
  press_pecho_maq: { p: ["pec_med", "pec_sup"], s: ["delt_ant", "tri_lat", "tri_med", "tri_larga"] },
  press_isolateral: { p: ["pec_med", "pec_sup"], s: ["delt_ant", "tri_lat", "tri_med", "tri_larga"] },
  press_inclinado_maq: { p: ["pec_sup"], s: ["delt_ant", "pec_med", "tri_lat", "tri_med"] },
  press_inclinado_guiada: { p: ["pec_sup"], s: ["delt_ant", "pec_med", "tri_lat", "tri_med"] },
  aperturas_maq: { p: ["pec_med", "pec_sup"], s: ["delt_ant"] },
  cruces_polea_bajo: { p: ["pec_sup"], s: ["delt_ant", "pec_med"] },
  press_banca: { p: ["pec_med", "pec_sup"], s: ["delt_ant", "tri_lat", "tri_med", "tri_larga"] },
  fondos: { p: ["tri_larga", "tri_lat", "tri_med", "pec_med"], s: ["delt_ant", "pec_sup"] },
  elev_lat_maq: { p: ["delt_lat"], s: ["trap_sup", "delt_ant"] },
  elev_lat_polea: { p: ["delt_lat"], s: ["trap_sup", "delt_ant"] },
  elev_lat_mancuerna: { p: ["delt_lat"], s: ["trap_sup", "delt_ant"] },
  press_militar_maq: { p: ["delt_ant"], s: ["delt_lat", "tri_lat", "tri_med", "trap_sup"] },
  pajaros_maq: { p: ["delt_post"], s: ["infra", "trap_med", "romboides"] },
  triceps_sentado: { p: ["tri_lat", "tri_med", "tri_larga"], s: ["pec_med", "delt_ant"] },
  ext_triceps_una: { p: ["tri_lat", "tri_med"], s: ["tri_larga"] },
  ext_triceps_cabeza: { p: ["tri_larga"], s: ["tri_med", "tri_lat"] },
  pushdown: { p: ["tri_lat", "tri_med"], s: ["tri_larga"] },
  prensa: { p: ["vasto_lat", "vasto_med", "recto_fem"], s: ["glut_may", "aductores", "bic_fem", "semitend"] },
  ext_cuadriceps: { p: ["recto_fem", "vasto_lat", "vasto_med"], s: [] },
  curl_femoral_sentado: { p: ["bic_fem", "semitend"], s: ["gem_med", "gem_lat"] },
  curl_femoral_tumbado: { p: ["bic_fem", "semitend"], s: ["gem_med", "gem_lat"] },
  abduccion: { p: ["glut_med", "tensor"], s: ["glut_may"] },
  aduccion: { p: ["aductores"], s: [] },
  gemelo_maq: { p: ["gem_med", "gem_lat"], s: ["soleo"] },
  gemelo_sentado: { p: ["soleo"], s: ["gem_med", "gem_lat"] },
  gemelo_prensa: { p: ["gem_med", "gem_lat"], s: ["soleo"] },
  hack: { p: ["vasto_lat", "vasto_med", "recto_fem"], s: ["glut_may", "aductores"] },
  hip_thrust_maq: { p: ["glut_may"], s: ["bic_fem", "semitend", "glut_med"] },
  rodillas_colgado: { p: ["abs"], s: ["oblicuo", "flexores"] },
  piernas_colgado: { p: ["abs"], s: ["oblicuo", "recto_fem", "flexores"] },
  colgado: { p: ["flexores", "braquiorradial"], s: ["dorsal", "redondo"] },
  plancha: { p: ["abs"], s: ["oblicuo", "delt_ant"] },
};
for (const e of EJERCICIOS) if (Z[e.id]) e.z = Z[e.id];
export const EJ = Object.fromEntries(EJERCICIOS.map(e => [e.id, e]));
