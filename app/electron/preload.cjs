const { contextBridge, ipcRenderer } = require("electron");

// Puente seguro entre la app y el disco: si window.studioFS existe, la app
// está corriendo como programa de escritorio y guarda en archivo local.
contextBridge.exposeInMainWorld("studioFS", {
  load: () => ipcRenderer.sendSync("studio-load"),
  save: (txt) => ipcRenderer.send("studio-save", txt),
  clear: () => ipcRenderer.send("studio-clear"),
  oauth: (url, redirect, opts) => ipcRenderer.invoke("studio-oauth", url, redirect, opts || {}),
  // Carpeta local de vídeos + subida directa a YouTube
  pickFolder: () => ipcRenderer.invoke("studio-pick-folder"),
  pickVideo: () => ipcRenderer.invoke("studio-pick-video"),
  scanVideos: (dir) => ipcRenderer.invoke("studio-scan-videos", dir),
  bannerPiezas: () => ipcRenderer.invoke("banner-piezas"),
  bannerSubir: (args) => ipcRenderer.invoke("banner-subir", args),
  ytUpload: (args) => ipcRenderer.invoke("studio-yt-upload", args),
  // Ranking de Shorts (v3): lo calcula el clon en el PC con Claude Opus
  rankingDatos: () => ipcRenderer.invoke("ranking-datos"),
  rankingAnalizar: (opts) => ipcRenderer.invoke("ranking-analizar", opts || {}),
  rankingCancelar: () => ipcRenderer.invoke("ranking-cancelar"),
  rankingAbrir: (carpeta) => ipcRenderer.invoke("ranking-abrir", carpeta),
  rankingVerificar: () => ipcRenderer.invoke("ranking-verificar"),
  rankingCalibrar: () => ipcRenderer.invoke("ranking-calibrar"),
  temaVentana: (tema) => ipcRenderer.invoke("tema-ventana", tema),
  redGuardar: (p) => ipcRenderer.invoke("red-guardar", p),
  redAbrir: (n) => ipcRenderer.invoke("red-abrir", n),
  redLista: () => ipcRenderer.invoke("red-lista"),
  redGuardarTmp: (p) => ipcRenderer.invoke("red-guardar-tmp", p),
  redDictado: (bytes) => ipcRenderer.invoke("red-dictado", bytes),
  dictadoPreparar: () => ipcRenderer.invoke("dictado-preparar"),           // (18-12) dictado rápido, frase a frase
  dictadoTrozo: (bytes) => ipcRenderer.invoke("dictado-trozo", bytes),
  redPredefLeer: () => ipcRenderer.invoke("red-predef-leer"),
  redPredefGuardar: (tipo, lista) => ipcRenderer.invoke("red-predef-guardar", tipo, lista),
  redAudioTrozo: (ruta, k, L, tempo, soloPreparar) => ipcRenderer.invoke("red-audio-trozo", ruta, k, L, tempo, soloPreparar),
  pruebaPerfil: (accion) => ipcRenderer.invoke("prueba-perfil", accion),
  vigiaLargas: (lista) => ipcRenderer.send("vigia-largas", lista),   // (29/11) tareas largas de la ventana → vigia_tirones.json
  redElegirArchivos: () => ipcRenderer.invoke("red-elegir-archivos"),
  redElegirDestino: (nombre) => ipcRenderer.invoke("red-elegir-destino", nombre),
  // v3.14: el RandomEditor en su propia ventana
  abrirEditor: (req) => ipcRenderer.invoke("editor-abrir", req || {}),
  editorAbierto: () => ipcRenderer.invoke("editor-abierto"),
  abrirCash: () => ipcRenderer.invoke("cash-abrir"),
  abrirFit: () => ipcRenderer.invoke("fit-abrir"),
  abrirMdm: () => ipcRenderer.invoke("mdm-abrir"),     // (10-12) MDM Studio en su ventana     // (1-12) RandomFit en su ventana   // (30-11) RandomCash en su ventana
  editorProgramar: (ruta) => ipcRenderer.invoke("editor-programar", ruta),
  onIrAProgramar: (cb) => { const h = (e, r) => cb(r); ipcRenderer.on("ir-a-programar", h); return () => ipcRenderer.removeListener("ir-a-programar", h); },
  editorListo: () => ipcRenderer.invoke("editor-listo"),
  // v3.14.1: el modo de rendimiento (gráfica dedicada, etc.) y reiniciar para aplicarlo
  rendimientoLeer: () => ipcRenderer.invoke("rendimiento-leer"),
  rendimientoPoner: (modo) => ipcRenderer.invoke("rendimiento-poner", modo),
  reiniciar: () => ipcRenderer.invoke("app-reiniciar"),
  editorSucio: (si) => ipcRenderer.send("editor-sucio", !!si),
  onEditorGuardarYa: (cb) => { const f = () => cb(); ipcRenderer.on("editor-guardar-ya", f); return () => ipcRenderer.removeListener("editor-guardar-ya", f); },
  editorGuardadoYa: (ok) => ipcRenderer.send("editor-guardado-ya", !!ok),
  onEditorPeticion: (cb) => {
    const h = (e, d) => cb(d);
    ipcRenderer.on("editor-peticion", h);
    return () => ipcRenderer.removeListener("editor-peticion", h);
  },
  rankingSubido: (n, si) => ipcRenderer.invoke("ranking-subido", n, si),
  rankingEliminar: (n, recuperar) => ipcRenderer.invoke("ranking-eliminar", n, !!recuperar),
  onRankingProgreso: (cb) => {
    const h = (e, d) => cb(d);
    ipcRenderer.on("ranking-progreso", h);
    return () => ipcRenderer.removeListener("ranking-progreso", h);
  },
  // El clon dentro de Studio (v3.1): directos, clips y montaje sin CapCut
  clonConsultar: (args) => ipcRenderer.invoke("clon-consultar", args),
  clonTarea: (args) => ipcRenderer.invoke("clon-tarea", args),
  clonTareaEstado: () => ipcRenderer.invoke("clon-tarea-estado"),
  clonCancelar: () => ipcRenderer.invoke("clon-cancelar"),
  clonAbrir: (ruta) => ipcRenderer.invoke("clon-abrir", ruta),
  clonElegirCarpeta: () => ipcRenderer.invoke("clon-elegir-carpeta"),
  onClonProgreso: (cb) => {
    const h = (e, d) => cb(d);
    ipcRenderer.on("clon-progreso", h);
    return () => ipcRenderer.removeListener("clon-progreso", h);
  },
  // 4.58.0: el convertidor de redes (YouTube, Instagram y TikTok), solo del perfil Telepizza Jaén
  redesDestinos: () => ipcRenderer.invoke("redes-destinos"),
  redesDescargar: (o) => ipcRenderer.invoke("redes-descargar", o),
  redesListar: (o) => ipcRenderer.invoke("redes-listar", o),
  redesCancelar: () => ipcRenderer.invoke("redes-cancelar"),
  redesAbrir: (ruta) => ipcRenderer.invoke("redes-abrir", ruta),
  onRedesProgreso: (cb) => {
    const h = (e, d) => cb(d);
    ipcRenderer.on("redes-progreso", h);
    return () => ipcRenderer.removeListener("redes-progreso", h);
  },
  // 4.60.0: convertir desde el móvil (lo baja el PC y lo sube a Drive)
  redesRemoto: (perfil, o) => ipcRenderer.invoke("redes-remoto", perfil, o),
  redesRemotoListar: (perfil, o) => ipcRenderer.invoke("redes-remoto-listar", perfil, o),
  redesExtra: (archivos) => ipcRenderer.invoke("redes-extra", archivos),
  redesDriveSubir: (token, ruta, nombrePerfil) => ipcRenderer.invoke("redes-drive-subir", token, ruta, nombrePerfil),
  redesDriveBorrar: (token, id) => ipcRenderer.invoke("redes-drive-borrar", token, id),
  redesBorrarLocal: (perfil, o) => ipcRenderer.invoke("redes-borrar-local", perfil, o),   // (4.111.0) lo quitado en MDM Studio
  // (4.113.0) la sesión de Instagram del convertidor: él entra en su ventana; leer cuentas y bajar con ella
  igEstado: () => ipcRenderer.invoke("ig-estado"),
  igEntrar: () => ipcRenderer.invoke("ig-entrar"),
  igSalir: () => ipcRenderer.invoke("ig-salir"),
  igVer: (url) => ipcRenderer.invoke("ig-ver", url),   // (4.125.0) vista previa de una publicación
  onIgEstado: (cb) => { const h = (_e, d) => cb(d); ipcRenderer.on("ig-estado", h); return () => ipcRenderer.removeListener("ig-estado", h); },
  onRedesRemotoProgreso: (cb) => {
    const h = (e, d) => cb(d);
    ipcRenderer.on("redes-remoto-progreso", h);
    return () => ipcRenderer.removeListener("redes-remoto-progreso", h);
  },
  // Convertidor YT dentro de Studio (v3.4)
  ytDestinos: () => ipcRenderer.invoke("yt-destinos"),
  ytDescargar: (o) => ipcRenderer.invoke("yt-descargar", o),
  ytCancelar: () => ipcRenderer.invoke("yt-cancelar"),
  ytAbrir: (ruta) => ipcRenderer.invoke("yt-abrir", ruta),
  ytElegirCarpeta: () => ipcRenderer.invoke("yt-elegir-carpeta"),
  onYtProgreso: (cb) => {
    const h = (e, d) => cb(d);
    ipcRenderer.on("yt-progreso", h);
    return () => ipcRenderer.removeListener("yt-progreso", h);
  },
  // RandomChat dentro de Studio (v3.6): encender/apagar el chat de OBS y pasarle la sesión de YouTube
  chatEstado: () => ipcRenderer.invoke("chat-estado"),
  chatEncender: () => ipcRenderer.invoke("chat-encender"),
  chatApagar: () => ipcRenderer.invoke("chat-apagar"),
  chatSesion: (refreshToken, backend) => ipcRenderer.invoke("chat-sesion", refreshToken, backend),
  chatOlvidar: () => ipcRenderer.invoke("chat-olvidar"),
  chatRegistro: () => ipcRenderer.invoke("chat-registro"),
  chatAbrir: (que) => ipcRenderer.invoke("chat-abrir", que),
  // 2/11: el RandomChat en su propia ventana (como el RandomEditor) y la moderación del chat de YouTube
  chatVentana: () => ipcRenderer.invoke("chatwin-abrir"),
  chatVentanaEstado: () => ipcRenderer.invoke("chatwin-estado"),
  chatVentanaAjustes: (op) => ipcRenderer.invoke("chatwin-ajustes", op || {}),
  chatModeracion: () => ipcRenderer.invoke("chat-moderacion"),
  chatModerar: (op) => ipcRenderer.invoke("chat-moderar", op || {}),
  chatPerfil: (id) => ipcRenderer.invoke("chat-perfil", id || null),
  contadorSesion: () => ipcRenderer.invoke("contador-sesion"),
  onUploadProgress: (cb) => {
    const h = (e, d) => cb(d);
    ipcRenderer.on("studio-upload-progress", h);
    return () => ipcRenderer.removeListener("studio-upload-progress", h);
  },
  // Perfiles y carpetas (v3.26)
  perfilPoner: (id, info) => ipcRenderer.invoke("perfil-poner", id, info),
  // (4.44.0) la segunda ventana (otro perfil a la vez, solo en el PC)
  segundaAbrir: () => ipcRenderer.invoke("segunda-abrir"),
  segundaEstado: () => ipcRenderer.invoke("segunda-estado"),
  onPerfilPrincipal: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("perfil-principal", f); return () => ipcRenderer.removeListener("perfil-principal", f); },
  claude: (prompt, opts) => ipcRenderer.invoke("claude-generar", prompt, opts),
  claudeMaggiMdmListo: () => ipcRenderer.invoke("claude-maggi-mdm-listo"),            // (MDM 0.21.0) Claudie responde los reportes
  claudeMaggiMdm: (prompt, sistema, nivel) => ipcRenderer.invoke("claude-maggi-mdm", prompt, sistema, nivel),   // nivel «opus»: los exigentes
  claudeDisponible: () => ipcRenderer.invoke("claude-disponible"),
  claudeComprobar: (forzar) => ipcRenderer.invoke("claude-comprobar", forzar),
  claudeToken: (token) => ipcRenderer.invoke("claude-token", token),
  claudeUso: (forzar) => ipcRenderer.invoke("claude-uso", forzar),   // v3.40.6: el marcador de uso de Claude
  // (4.11.0) varias cuentas de Claude por equipo y la elegida (desde cualquier panel de administrador)
  claudeCuentas: () => ipcRenderer.invoke("claude-cuentas"),
  claudePorPerfil: (mapa) => ipcRenderer.invoke("claude-por-perfil", mapa),   // (29-11) la cuenta de Claude de cada perfil
  colaMontar: (perfil, nombre, carpeta, token, items, modelo, tipo) => ipcRenderer.invoke("cola-montar", perfil, nombre, carpeta, token, items, modelo, tipo),
  colaOcupada: () => ipcRenderer.invoke("cola-ocupada"),
  colaClasificar: (perfil, nombre, token, items, entrada, modelo) => ipcRenderer.invoke("cola-clasificar", perfil, nombre, token, items, entrada, modelo),
  claudeCuentaGuardar: (nombre, token) => ipcRenderer.invoke("claude-cuenta-guardar", nombre, token),
  claudeCuentaProbar: (nombre) => ipcRenderer.invoke("claude-cuenta-probar", nombre),
  claudeCuentaRenombrar: (de, a) => ipcRenderer.invoke("claude-cuenta-renombrar", de, a),
  claudeElegir: (cuenta, cuando, paso) => ipcRenderer.invoke("claude-elegir", cuenta, cuando, paso),
  // v3.30: el estudio de Historias (ideas, etapas, revisiones y notas)
  estudioIdeas: () => ipcRenderer.invoke("estudio-ideas"),
  estudioIdeasJuntar: (deNube) => ipcRenderer.invoke("estudio-ideas-juntar", deNube),
  estudioCompetencia: () => ipcRenderer.invoke("estudio-competencia"),   // (29-11) análisis semanal de la competencia
  estudioCompetenciaGuardar: (d) => ipcRenderer.invoke("estudio-competencia-guardar", d),
  estudioIdeasGenerar: (n, pista, comentarios, opciones) => ipcRenderer.invoke("estudio-ideas-generar", n, pista, comentarios, opciones),   // (30-11) opciones: { tipo, viral }
  estudioIdeasCola: () => ipcRenderer.invoke("estudio-ideas-cola"),                       // (4-12) la cola de tandas de ideas
  estudioIdeasColaQuitar: (id) => ipcRenderer.invoke("estudio-ideas-cola-quitar", id),
  estudioSerie: (ideaId, accion, nota) => ipcRenderer.invoke("estudio-serie", ideaId, accion, nota),   // (26-12) capítulos de «SIN GUION»
  agendaEntrada: () => ipcRenderer.invoke("agenda-entrada"),                         // (10-12) buzón de la agenda (perfil Manu)
  agendaHechos: (archivos) => ipcRenderer.invoke("agenda-hechos", archivos),
  maggiVideos: (l) => ipcRenderer.send("maggi-videos", l),                            // (28-12) el estado de los vídeos, para sus tareas del día
  maggiVideosAqui: () => ipcRenderer.send("maggi-videos-aqui"),
  onMaggiVideosPedir: (cb) => { const f = () => cb(); ipcRenderer.on("maggi-videos-pedir", f); return () => ipcRenderer.removeListener("maggi-videos-pedir", f); },
  maggiGoogle: (clave) => ipcRenderer.send("maggi-google", clave),                    // (29-12) la clave de Google Maps de MDM, para que Maggi busque negocios
  onMaggiGooglePedir: (cb) => { const f = () => cb(); ipcRenderer.on("maggi-google-pedir", f); return () => ipcRenderer.removeListener("maggi-google-pedir", f); },
  onMaggiProspectos: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("maggi-prospectos", f); return () => ipcRenderer.removeListener("maggi-prospectos", f); },
  maggiProspectosVa: (d) => ipcRenderer.send("maggi-prospectos-va", d),               // cómo va la tanda que mandó Maggi, y al final el resumen
  maggiEstado: (d) => ipcRenderer.send("maggi-estado", d),                            // (27-12) cómo van los ordenadores, para la app Maggi
  mdmIdeasEntrada: () => ipcRenderer.invoke("mdm-ideas-entrada"),                     // (10-12) buzón de las ideas de MDM Studio
  mdmIdeasHechas: (archivo, resultado) => ipcRenderer.invoke("mdm-ideas-hechas", archivo, resultado),
  checklistsEntrada: () => ipcRenderer.invoke("checklists-entrada"),                 // (30-11) buzón de las checklists
  checklistsHechos: (archivos) => ipcRenderer.invoke("checklists-hechos", archivos),
  checklistsEspejo: (datos) => ipcRenderer.invoke("checklists-espejo", datos),
  estudioVirales: () => ipcRenderer.invoke("estudio-virales"),                                                      // (30-11) lista «Virales»
  estudioViralPoner: (id, cambios) => ipcRenderer.invoke("estudio-viral-poner", id, cambios),
  estudioViralesJuntar: (deNube) => ipcRenderer.invoke("estudio-virales-juntar", deNube),
  estudioIdeaPoner: (id, cambios) => ipcRenderer.invoke("estudio-idea-poner", id, cambios),
  estudioBorrar: (id) => ipcRenderer.invoke("estudio-borrar", id),
  historiasPararTodo: () => ipcRenderer.invoke("historias-parar-todo"),
  estudioRenumerar: (de, a) => ipcRenderer.invoke("estudio-renumerar", de, a),
  // v3.41: el relevo entre equipos (copia de la historia por Drive) y Git Bash para que Claude no use PowerShell
  estudioRelevoSubir: (id, token) => ipcRenderer.invoke("estudio-relevo-subir", id, token),
  estudioRelevoRecibir: (id, token, archivo, md5) => ipcRenderer.invoke("estudio-relevo-recibir", id, token, archivo, md5),
  estudioRelevada: (id) => ipcRenderer.invoke("estudio-relevada", id),
  estudioRelevoPreparar: (id, conRender) => ipcRenderer.invoke("estudio-relevo-preparar", id, conRender),
  estudioCambiadoDesde: (id, fecha) => ipcRenderer.invoke("estudio-cambiado-desde", id, fecha),
  // v3.41.3: los recursos del proyecto (efectos, música, fuentes, texturas, biblioteca 3D) iguales en todos los equipos
  baseEstado: () => ipcRenderer.invoke("base-estado"),
  historiasPausarEncadenado: (v) => ipcRenderer.invoke("historias-pausar-encadenado", v),
  baseSubir: (token, cual) => ipcRenderer.invoke("base-subir", token, cual),
  kitPropioSubir: (token, anterior) => ipcRenderer.invoke("kit-propio-subir", token, anterior),
  kitPropioRecibir: (token, info) => ipcRenderer.invoke("kit-propio-recibir", token, info),
  // 3-11: el kit compartido al momento (el motor avisa cuando se guarda un archivo del kit) y el registro de todo
  kitCompartidoEstado: () => ipcRenderer.invoke("kit-compartido-estado"),
  onKitCambio: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("kit-cambio", f); return () => ipcRenderer.removeListener("kit-cambio", f); },
  registro: (ambito, texto, datos) => ipcRenderer.invoke("registro-anotar", ambito, texto, datos),
  registroLeer: (n, ambito) => ipcRenderer.invoke("registro-leer", n, ambito),
  registroAbrir: () => ipcRenderer.invoke("registro-abrir"),
  // 3-11: borrar las terminadas (libera espacio; el Short sigue en Editados/Drive) y el estilo de las cifras (paso 8)
  estudioBorrarTerminada: (id) => ipcRenderer.invoke("estudio-borrar-terminada", id),
  estudioEstilosCifras: (id) => ipcRenderer.invoke("estudio-estilos-cifras", id),
  estudioEstiloCifrasPoner: (id, op) => ipcRenderer.invoke("estudio-estilo-cifras-poner", id, op),
  baseInstalar: (token, info, cual) => ipcRenderer.invoke("base-instalar", token, info, cual),
  estudioRelevoBorrar: (id, token, archivo) => ipcRenderer.invoke("estudio-relevo-borrar", id, token, archivo),
  instalarGit: () => ipcRenderer.invoke("instalar-git"),
  instalarCuda: () => ipcRenderer.invoke("instalar-cuda"),
  estudioIdeaBorrar: (id) => ipcRenderer.invoke("estudio-idea-borrar", id),
  onEstudioIdeas: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("estudio-ideas-listas", f); return () => ipcRenderer.removeListener("estudio-ideas-listas", f); },
  onEstudioIdeasCola: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("estudio-ideas-cola", f); return () => ipcRenderer.removeListener("estudio-ideas-cola", f); },
  estudioCrear: (ideaId, opts) => ipcRenderer.invoke("estudio-crear", ideaId, opts),
  estudioEtapas: (id) => ipcRenderer.invoke("estudio-etapas", id),
  estudioAvanzar: (id) => ipcRenderer.invoke("estudio-avanzar", id),
  estudioRehacer: (id, etapa, nota) => ipcRenderer.invoke("estudio-rehacer", id, etapa, nota),
  estudioRevisar: (id, etapa, ok, nota) => ipcRenderer.invoke("estudio-revisar", id, etapa, ok, nota),
  estudioNotaFinal: (id, texto) => ipcRenderer.invoke("estudio-nota-final", id, texto),
  estudioAjustes: (nuevos) => ipcRenderer.invoke("estudio-ajustes", nuevos),
  estudioClaveEleven: (clave) => ipcRenderer.invoke("estudio-clave-eleven", clave),
  estudioClaveFish: (clave) => ipcRenderer.invoke("estudio-clave-fish", clave),
  estudioPruebaFish: () => ipcRenderer.invoke("estudio-prueba-fish"),
  estudioMaterial: (id) => ipcRenderer.invoke("estudio-material", id),
  estudioDriveSubir: (id, token, perfil, que) => ipcRenderer.invoke("estudio-drive-subir", id, token, perfil, que),
  estudioEntregaBajar: (token, drive) => ipcRenderer.invoke("estudio-entrega-bajar", token, drive),
  driveEspacio: (token) => ipcRenderer.invoke("drive-espacio", token),
  actInfo: () => ipcRenderer.invoke("act-info"),
  actSubir: (url, cual) => ipcRenderer.invoke("act-subir", url, cual),
  actInfoPendiente: () => ipcRenderer.invoke("act-info-pendiente"),
  actInstalar: (url, sha, version) => ipcRenderer.invoke("act-instalar", url, sha, version),
  actLocal: () => ipcRenderer.invoke("act-local"),
  appOcupada: () => ipcRenderer.invoke("app-ocupada"),                    // (22-12) exportaciones, descargas y subidas en marcha
  onActCancelado: (cb) => { const f = () => cb(); ipcRenderer.on("act-cancelado", f); return () => ipcRenderer.removeListener("act-cancelado", f); },
  onBrutosExportado: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("brutos-exportado", f); return () => ipcRenderer.removeListener("brutos-exportado", f); },   // (22-12)
  copiaNubeEstado: () => ipcRenderer.invoke("copia-nube-estado"),          // (22-12) la copia de seguridad diaria de la base de datos
  copiaNubeGuardar: (bytes) => ipcRenderer.invoke("copia-nube-guardar", bytes),
  almResumen: () => ipcRenderer.invoke("alm-resumen"),
  almListar: (clave, sub) => ipcRenderer.invoke("alm-listar", clave, sub),
  almPreparar: (clave, rels) => ipcRenderer.invoke("alm-preparar", clave, rels),
  almArchivarUno: (token, perfil, clave, rel) => ipcRenderer.invoke("alm-archivar-uno", token, perfil, clave, rel),
  almIndice: () => ipcRenderer.invoke("alm-indice"),
  almRecuperar: (token, ids) => ipcRenderer.invoke("alm-recuperar", token, ids),
  almBorrar: (clave, rels, definitivo) => ipcRenderer.invoke("alm-borrar", clave, rels, definitivo),
  almAbrir: (ruta) => ipcRenderer.invoke("alm-abrir", ruta),
  onAlmProgreso: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("alm-progreso", f); return () => ipcRenderer.removeListener("alm-progreso", f); },
  actLocalAplicar: () => ipcRenderer.invoke("act-local-aplicar"),
  onActCambio: (cb) => { const f = () => cb(); ipcRenderer.on("act-cambio", f); return () => ipcRenderer.removeListener("act-cambio", f); },
  carpetasLeer: (id) => ipcRenderer.invoke("carpetas-leer", id),
  carpetasGuardar: (id, clave, ruta) => ipcRenderer.invoke("carpetas-guardar", id, clave, ruta),
  carpetasElegir: (actual) => ipcRenderer.invoke("carpetas-elegir", actual),
  carpetasAbrir: (ruta) => ipcRenderer.invoke("carpetas-abrir", ruta),
  // v3.40 (Carental): perfiles LOCALES (sin Google) y los BRUTOS de un perfil (brutos.cjs)
  localesLeer: () => ipcRenderer.invoke("locales-leer"),
  localesCrear: (nombre, brutos) => ipcRenderer.invoke("locales-crear", nombre, brutos),
  localesRenombrar: (id, nombre) => ipcRenderer.invoke("locales-renombrar", id, nombre),
  localesQuitar: (id) => ipcRenderer.invoke("locales-quitar", id),
  localesMover: (id, destino) => ipcRenderer.invoke("locales-mover", id, destino),
  brutosEstado: () => ipcRenderer.invoke("brutos-estado"),
  brutosCambiar: (cambio) => ipcRenderer.invoke("brutos-cambiar", cambio),
  brutosLocalPapelera: (rels) => ipcRenderer.invoke("brutos-local-papelera", rels),   // (15-12) RDeRandom: a la Papelera de Windows
  fondosEstado: () => ipcRenderer.invoke("fondos-estado"),                              // (29-12) RDeRandom: fondos ya usados
  fondosDecidir: (rutas, que) => ipcRenderer.invoke("fondos-decidir", rutas, que),
  brutosDriveSubir: (id, token, perfil) => ipcRenderer.invoke("brutos-drive-subir", id, token, perfil),
  brutosDriveBajar: (token, items) => ipcRenderer.invoke("brutos-drive-bajar", token, items),
  colaSubirProyecto: (perfil, perfilNombre, nombre, carpetaId, token) => ipcRenderer.invoke("cola-subir-proyecto", perfil, perfilNombre, nombre, carpetaId, token),   // (4.47.7) el proyecto montado, a Drive
  redTraerProyecto: (perfil, carpeta, token) => ipcRenderer.invoke("red-traer-proyecto", perfil, carpeta, token),   // (4.47.7) y traerlo al equipo que edita
  // (6-12, 4.48.0) el RandomEditor en el móvil: el paquete de cada proyecto (copias ligeras), subirlo, aplicar lo editado
  // en el móvil, exportar lo que pide y crear proyectos nuevos desde Brutos (electron/movil.cjs)
  movilPreparar: (nombre, subsInfo) => ipcRenderer.invoke("movil-preparar", nombre, subsInfo),
  movilSubir: (token, carpeta, archivos, perfil) => ipcRenderer.invoke("movil-subir", token, carpeta, archivos, perfil),
  movilSubirUno: (token, carpeta, ruta, sub) => ipcRenderer.invoke("movil-subir-uno", token, carpeta, ruta, sub),
  movilAplicar: (nombre, proyecto, fecha, copia) => ipcRenderer.invoke("movil-aplicar", nombre, proyecto, fecha, copia),
  movilExportar: (perfil, nombre) => ipcRenderer.invoke("movil-exportar", perfil, nombre),
  movilExportando: () => ipcRenderer.invoke("movil-exportando"),
  movilNuevo: (nombre, rutas, perfil) => ipcRenderer.invoke("movil-nuevo", nombre, rutas, perfil),
  movilBajar: (perfil, token, items) => ipcRenderer.invoke("movil-bajar", perfil, token, items),
  movilInfo: (nombre) => ipcRenderer.invoke("movil-info", nombre),
  movilPonerPerfil: (nombre, perfil) => ipcRenderer.invoke("movil-poner-perfil", nombre, perfil),
  // (7-12, M4) lo que solo hace el PC, pedido desde el móvil
  movilLeer: (nombre) => ipcRenderer.invoke("movil-leer", nombre),
  movilEscribir: (nombre, proyecto) => ipcRenderer.invoke("movil-escribir", nombre, proyecto),
  movilClon: (perfil, args, nombre) => ipcRenderer.invoke("movil-clon", perfil, args, nombre),
  onMovilProgreso: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("movil-progreso", f); return () => ipcRenderer.removeListener("movil-progreso", f); },
  onMovilGuardado: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("movil-guardado", f); return () => ipcRenderer.removeListener("movil-guardado", f); },
  onEditorMovilCambio: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("editor-movil-cambio", f); return () => ipcRenderer.removeListener("editor-movil-cambio", f); },
  colaClipsPc: (perfil, rels) => ipcRenderer.invoke("cola-clips-pc", perfil, rels),              // (4.23.1) clips de una carpeta en este PC
  colaVistoBueno: (perfil, nombre, rels, motivo) => ipcRenderer.invoke("cola-visto-bueno", perfil, nombre, rels, motivo),
  colaBajarClips: (perfil, token, items) => ipcRenderer.invoke("cola-bajar-clips", perfil, token, items),   // (4.48.1) para el RandomEditor del móvil   // (29-11) ReachIt: bajar los clips de una carpeta antes de montarla
  brutosDriveCarpeta: (token, perfil) => ipcRenderer.invoke("brutos-drive-carpeta", token, perfil),
  terminadosLista: () => ipcRenderer.invoke("terminados-lista"),
  // (4-12, 4.44.0) lo mismo, con OTRO perfil (la subida de fondo de un negocio aunque la ventana esté en otro perfil)
  enPerfil: (perfil, canal, ...args) => ["terminados-lista", "terminados-subir", "terminados-detectar", "montajes-drive"].includes(canal)
    ? ipcRenderer.invoke(canal, ...args, { __perfil: perfil }) : Promise.reject(new Error("no permitido")),
  redesPreparar: (ruta) => ipcRenderer.invoke("redes-preparar", ruta),
  copiaPosible: () => ipcRenderer.invoke("copia-posible"),
  estadisticasGuardar: (datos) => ipcRenderer.invoke("estadisticas-guardar", datos),
  copiaHacer: (token) => ipcRenderer.invoke("copia-hacer", token),
  redesSubir: (ruta, url, borrar) => ipcRenderer.invoke("redes-subir", ruta, url, borrar),
  redesPortada: (o) => ipcRenderer.invoke("redes-portada", o),
  redesPortadaJunto: (video) => ipcRenderer.invoke("redes-portada-junto", video),
  terminadosSubir: (id, token, perfil, destino) => ipcRenderer.invoke("terminados-subir", id, token, perfil, destino),
  driveVerToken: (t) => ipcRenderer.invoke("drive-ver-token", t),
  terminadosDetectar: (token, perfil, destino) => ipcRenderer.invoke("terminados-detectar", token, perfil, destino),
  terminadosCarpeta: (token, perfil) => ipcRenderer.invoke("terminados-carpeta", token, perfil),
  onTerminadosProgreso: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("terminados-progreso", f); return () => ipcRenderer.removeListener("terminados-progreso", f); },
  onBrutosProgreso: (cb) => { const h = (e, d) => cb(d); ipcRenderer.on("brutos-progreso", h); return () => ipcRenderer.removeListener("brutos-progreso", h); },
  // RandomHistorias dentro de Studio (v3.21): estado, cadena con progreso y miniatura
  historiasLista: () => ipcRenderer.invoke("historias-lista"),
  historiasDetalle: (id) => ipcRenderer.invoke("historias-detalle", id),
  historiasTarea: (id, args) => ipcRenderer.invoke("historias-tarea", id, args),
  historiasTareaEstado: () => ipcRenderer.invoke("historias-tarea-estado"),
  historiasCancelar: (soloId) => ipcRenderer.invoke("historias-cancelar", soloId),
  historiasMiniatura: (id, plano, t) => ipcRenderer.invoke("historias-miniatura", id, plano, t),
  historiasEntregaVideo: (nombre) => ipcRenderer.invoke("historias-entrega-video", nombre),
  rhYtArchivos: (nombre) => ipcRenderer.invoke("rh-yt-archivos", nombre),
  rhYtFotogramas: (nombre) => ipcRenderer.invoke("rh-yt-fotogramas", nombre),
  rhYtRss: (canal) => ipcRenderer.invoke("rh-yt-rss", canal),
  rhYtCanalPublico: (canal) => ipcRenderer.invoke("rh-yt-canal-publico", canal),
  historiasEntregasOtras: () => ipcRenderer.invoke("historias-entregas-otras"),
  // (20-11) la lista compartida de terminadas (todos los equipos)
  terminadasLocales: () => ipcRenderer.invoke("terminadas-locales"),
  terminadasConocidas: (filas) => ipcRenderer.invoke("terminadas-conocidas", filas),   // (22-12) para saber cuáles están acabadas aunque su vídeo ya no esté aquí
  terminadaBajar: (token, fila, soloMini) => ipcRenderer.invoke("terminada-bajar", token, fila, !!soloMini),
  terminadaMiniSubir: (token, perfil, nombre) => ipcRenderer.invoke("terminada-mini-subir", token, perfil, nombre),
  terminadaBorrarLocal: (nombre) => ipcRenderer.invoke("terminada-borrar-local", nombre),
  vigilanteSistema: () => ipcRenderer.invoke("vigilante-sistema"),
  // (5/11) recopilaciones (recopilaciones.cjs)
  recopLista: () => ipcRenderer.invoke("recop-lista"),
  recopCrear: (titulos) => ipcRenderer.invoke("recop-crear", titulos),
  recopGrupo: (nn, titulos) => ipcRenderer.invoke("recop-grupo", nn, titulos),
  recopDeshacer: (nn) => ipcRenderer.invoke("recop-deshacer", nn),
  recopIdeas: (nn, pista) => ipcRenderer.invoke("recop-ideas", nn, pista),
  recopElegir: (nn, ideaId) => ipcRenderer.invoke("recop-elegir", nn, ideaId),
  recopIntroOutro: (nn) => ipcRenderer.invoke("recop-introoutro", nn),
  recopVideoLimpio: (nn, t) => ipcRenderer.invoke("recop-video-limpio", nn, t),
  recopMomentoMiniatura: (nn, t) => ipcRenderer.invoke("recop-momento-miniatura", nn, t),
  recopCandidatos: (nn, rehacer) => ipcRenderer.invoke("recop-candidatos", nn, rehacer),
  recopMiniatura: (nn, paneles, titulo) => ipcRenderer.invoke("recop-miniatura", nn, paneles, titulo),
  recopMontar: (nn) => ipcRenderer.invoke("recop-montar", nn),
  recopPublicada: (nn, v) => ipcRenderer.invoke("recop-publicada", nn, v),
  recopSubida: (nn) => ipcRenderer.invoke("recop-subida", nn),
  recopYt: (nn, yt) => ipcRenderer.invoke("recop-yt", nn, yt),
  recopParar: (nn) => ipcRenderer.invoke("recop-parar", nn),
  recopAbrir: (nn) => ipcRenderer.invoke("recop-abrir", nn),
  onRecopProgreso: (cb) => { const f = (e, d) => cb(d); ipcRenderer.on("recop-progreso", f); return () => ipcRenderer.removeListener("recop-progreso", f); },
  historiasMiniaturaEntrega: (nombre, t) => ipcRenderer.invoke("historias-miniatura-entrega", nombre, t),
  historiasMiniaturaFinal: (id, s) => ipcRenderer.invoke("historias-miniatura-final", id, s),
  historiasFinalVideo: (id) => ipcRenderer.invoke("historias-final-video", id),
  historiasAbrir: (id, que) => ipcRenderer.invoke("historias-abrir", id, que),
  // contador de suscriptores para OBS (v3.23, contador.cjs)
  contadorAbrir: (op) => ipcRenderer.invoke("contador-abrir", op),
  contadorMeta: (op) => ipcRenderer.invoke("contador-meta", op),
  contadorEstado: () => ipcRenderer.invoke("contador-estado"),
  contadorVentana: (ver) => ipcRenderer.invoke("contador-ventana", ver),
  onHistoriasProgreso: (cb) => {
    const h = (e, d) => cb(d);
    ipcRenderer.on("historias-progreso", h);
    return () => ipcRenderer.removeListener("historias-progreso", h);
  }
});
