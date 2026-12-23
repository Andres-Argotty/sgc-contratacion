/**
 * ============================================================================
 *  01_Config.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · Universidad Nacional de
 *  Colombia
 * ----------------------------------------------------------------------------
 *  Capa de configuración central del sistema.
 *
 *  Define la constante global CONFIG (congelada con Object.freeze) con todos
 *  los parámetros que el resto de capas consume: metadatos de la aplicación,
 *  versión, nombres de hojas, propiedades persistentes, reglas del radicado,
 *  parámetros de notificación, integración con el archivo externo de
 *  notificadores, ajustes del sistema, límites y umbrales del semáforo.
 *
 *  Regla de oro: NINGUNA otra capa debe contener "números mágicos" ni cadenas
 *  de configuración. Todo vive aquí.
 * ============================================================================
 */


const CONFIG = Object.freeze({


  // ==========================================================================
  //  Metadatos de la aplicación
  // ==========================================================================
  app: Object.freeze({

    name: "Sistema de Gestión de Solicitudes de Contratación",

    shortName: "SGC",

    organization: "Área de Contratación · Facultad de Odontología · UNAL",

    author: "Área de Contratación",

    architecture: "Arquitectura por capas (Config → Enums → Schema → Servicios)"

  }),


  // ==========================================================================
  //  Versión semántica
  // ==========================================================================
  version: Object.freeze({

    major: 1,

    minor: 0,

    patch: 0,

    stage: "beta",

    build: 1,


    /**
     * Versión completa legible, p.ej. "1.0.0-beta (build 1)".
     */
    get full() {

      return this.major + "." + this.minor + "." + this.patch +
        "-" + this.stage + " (build " + this.build + ")";

    }

  }),


  // ==========================================================================
  //  Nombres de hojas del libro principal
  // ==========================================================================
  sheets: Object.freeze({

    // Hoja donde el formulario de Google deposita las respuestas crudas.
    respuestas: "Respuestas de formulario 5",

    // Hoja de seguimiento / consolidado operativo del área (entidad solicitud).
    seguimiento: "SEGUIMIENTO 2027",

    // Hoja opcional de trazabilidad / bitácora de eventos.
    trazabilidad: "Trazabilidad"

  }),


  // ==========================================================================
  //  Claves de PropertiesService (contadores persistentes, etc.)
  // ==========================================================================
  properties: Object.freeze({

    // ------------------------------------------------------------------------
    //  Clave del contador del número de proceso (radicado).
    //
    //  IMPORTANTE: este valor ya NO es el nombre de una propiedad única global.
    //  Ahora funciona como PREFIJO BASE: el contador se guarda POR AÑO en una
    //  propiedad cuyo nombre se construye como:
    //
    //        radicadoCounter + "_" + CONFIG.radicado.anio
    //
    //  p.ej. para 2027 la propiedad real es "SGC_RADICADO_COUNTER_2027", para
    //  2028 será "SGC_RADICADO_COUNTER_2028", etc. Así cada vigencia tiene su
    //  propio consecutivo y el reinicio anual es automático (ver
    //  RadicadoService.nombrePropiedadContador_). La propiedad global antigua
    //  "SGC_RADICADO_COUNTER" (sin sufijo de año) queda en desuso pero no se
    //  elimina aquí para no romper configuraciones previas.
    // ------------------------------------------------------------------------
    radicadoCounter: "SGC_RADICADO_COUNTER"

  }),


  // ==========================================================================
  //  Reglas del radicado (NÚMERO DE PROCESO)
  // ==========================================================================
  //  Formato acordado con el área:
  //
  //        <institucion>-<anio>-<area>-<consecutivo con ceros a la izquierda>
  //
  //  p.ej. con institucion = "UNAL-BOG", area = "FO", digits = 4 y el año
  //  2027:  "UNAL-BOG-2027-FO-0001", "UNAL-BOG-2027-FO-0002", ...
  //
  //  El formato queda PARAMETRIZADO en el template de abajo para que cambiarlo
  //  sea trivial (el año lo intercala RadicadoService leyendo CONFIG.radicado.
  //  anio). El marcador {consecutivo} ya viene con ceros a la izquierda.
  // ==========================================================================
  radicado: Object.freeze({

    // ------------------------------------------------------------------------
    //  Año / vigencia del radicado.
    //
    //  Es la ÚNICA fuente del año en el número de proceso: NO se deriva de
    //  new Date(), sino que se fija aquí explícitamente. Para pasar a la
    //  siguiente vigencia, cambie este valor (p.ej. de 2027 a 2028); el
    //  consecutivo se reiniciará AUTOMÁTICAMENTE en 0001 para el nuevo año,
    //  porque el contador se guarda en una propiedad distinta por año (ver
    //  CONFIG.properties.radicadoCounter y RadicadoService). El contador del
    //  año anterior queda preservado en su propia propiedad.
    // ------------------------------------------------------------------------
    anio: 2027,

    // Código de la institución / sede (parte fija inicial del radicado).
    institucion: "UNAL-BOG",

    // Código del área (Facultad de Odontología). Se mantiene "prefix" como
    // alias por compatibilidad con llamadas previas.
    area: "FO",

    // Alias histórico del código de área (compatibilidad). No se usa en el
    // nuevo formato salvo como respaldo.
    prefix: "FO",

    // Cantidad de dígitos del consecutivo (relleno con ceros a la izquierda).
    digits: 4,

    // ------------------------------------------------------------------------
    //  Plantilla del radicado. Marcadores reemplazados por RadicadoService:
    //    {institucion} → CONFIG.radicado.institucion
    //    {anio}        → CONFIG.radicado.anio (vigencia fija, no new Date())
    //    {area}        → CONFIG.radicado.area
    //    {consecutivo} → consecutivo con ceros a la izquierda (digits)
    //  Cambiar el orden/forma del radicado se reduce a editar esta plantilla.
    // ------------------------------------------------------------------------
    template: "{institucion}-{anio}-{area}-{consecutivo}",


    // ------------------------------------------------------------------------
    //  Fecha de corte de radicación.
    // ------------------------------------------------------------------------
    //  Si la solicitud se envió ANTES de esta fecha, la FECHA RADICADO se
    //  registra como esta misma fecha de corte. Si se envió en esta fecha o
    //  después, la FECHA RADICADO = marca temporal de envío del formulario.
    //
    //  Se deja como constante para que su actualización anual sea trivial:
    //  basta con cambiar el valor aquí.
    //
    //  Mes es 0-indexado en JavaScript: 0 = enero → 12 de enero de 2027.
    // ------------------------------------------------------------------------
    fechaCorte: new Date(2027, 0, 12)

  }),


  // ==========================================================================
  //  Listas de valores para desplegables de la hoja de seguimiento
  // ==========================================================================
  //  Centralizan los valores permitidos de columnas que se diligencian
  //  manualmente con una lista desplegable (validación de datos en Sheets).
  //  Objetivo: agregar o editar un valor es editar esta lista, no el código de
  //  los servicios que la consumen (SheetSetupService, Database).
  // ==========================================================================
  listas: Object.freeze({

    // ------------------------------------------------------------------------
    //  TIPO DOCUMENTO (campo tipoDocumento). 12 valores EXACTOS confirmados
    //  por el área. Incluye las variantes _UGI (que activan la clasificación
    //  de dependencia "UGI", ver CONFIG.clasificacionDependencia) y distingue
    //  OCA (distinto de OCO).
    // ------------------------------------------------------------------------
    tiposDocumento: Object.freeze([
      "ODC", "ODC_UGI", "OSE", "OSE_UGI", "ATI", "ATI_UGI",
      "SAR", "OSU", "ODO", "OCA", "OCO", "OPS"
    ]),

    // ------------------------------------------------------------------------
    //  TIPO DE EMPRESA (campo tipoEmpresa). Reemplaza la antigua lista
    //  Natural/Jurídica (ENUM.TipoPersona) por los códigos "2020"/"2070", que
    //  el área asigna manualmente desde la hoja. Coincide con el allowedValues
    //  del campo tipoEmpresa en 03_Schema.gs.
    // ------------------------------------------------------------------------
    tiposEmpresa: Object.freeze(["2020", "2070"])

  }),


  // ==========================================================================
  //  Reglas de clasificación de la DEPENDENCIA a partir del AREA
  // ==========================================================================
  //  El disparador onEdit (ver 19_EdicionService.gs) recalcula la columna
  //  DEPENDENCIA cuando cambian AREAS o TIPO DOCUMENTO. La lógica queda
  //  PARAMETRIZADA aquí para que agregar o editar un caso sea editar CONFIG,
  //  no el código.
  //
  //  Mecánica (ver clasificarDependencia_):
  //    1. El valor de AREAS viene con formato "<código numérico> <TEXTO>", p.ej.
  //       "301130101 PROGRAMAS CURRICULARES". Se LIMPIA el código (limpiarArea_
  //       quita los dígitos iniciales y espacios, deja el TEXTO en mayúsculas).
  //    2. El TEXTO limpio se busca en el mapa `porArea`:
  //         · si está, se usa la dependencia asociada;
  //         · si NO está, se devuelve `porDefecto` ("GENERICO").
  //    3. Caso especial: el área nombrada en `areaUgi` depende del TIPO
  //       DOCUMENTO: si éste contiene el token `tokenUgi` ("UGI",
  //       case-insensitive, p.ej. ODC_UGI) → `dependenciaUgi` ("UGI"); si no →
  //       el valor del mapa `porArea` para esa área ("EXTENSION").
  //
  //  Para agregar un caso nuevo: añadir una entrada "TEXTO DEL AREA EN
  //  MAYÚSCULAS": "DEPENDENCIA" al mapa `porArea`. El TEXTO debe coincidir con
  //  el resultado de limpiarArea_ (sin código, sin acentos sólo si el dato los
  //  trae; use el texto tal cual aparece en la hoja, en mayúsculas).
  // ==========================================================================
  clasificacionDependencia: Object.freeze({

    // Dependencia por defecto cuando el área no está en el mapa `porArea`.
    porDefecto: "GENERICO",

    // Mapa TEXTO DE ÁREA (limpio, en mayúsculas) → DEPENDENCIA.
    porArea: Object.freeze({
      "PROGRAMAS CURRICULARES": "POSGRADO",
      "JEFATURA DE CLINICAS Y LABORATORIOS": "POSGRADO",
      "CENTRO DE INVESTIGACION Y EXTENSION": "EXTENSION"
    }),

    // Nombre (limpio, en mayúsculas) del área cuya dependencia depende del
    // TIPO DOCUMENTO (caso UGI vs EXTENSION).
    areaUgi: "CENTRO DE INVESTIGACION Y EXTENSION",

    // Token que, de aparecer en TIPO DOCUMENTO, activa la dependencia UGI.
    // Comparación case-insensitive (p.ej. "ODC_UGI", "OSE_UGI", "ATI_UGI").
    tokenUgi: "UGI",

    // Dependencia asignada cuando el área es `areaUgi` y TIPO DOCUMENTO trae
    // el token `tokenUgi`.
    dependenciaUgi: "UGI"

  }),


  // ==========================================================================
  //  Horario de atención del Área de Contratación
  // ==========================================================================
  //  Parametriza la franja de atención usada para:
  //    · decidir si una solicitud entra DENTRO del horario (aviso informativo),
  //    · trasladar la FECHA RADICADO al siguiente día hábil cuando corresponde.
  //
  //  Convención de días (coherente con el patrón "u" de Utilities.formatDate,
  //  ISO-8601): 1 = lunes, 2 = martes, ..., 5 = viernes, 6 = sábado, 7 = domingo.
  //  OJO: Date.getDay() usa otra convención (0 = domingo ... 6 = sábado); por
  //  eso HorarioService resuelve finde/festivo vía DiasRadicacionService y usa
  //  esta lista sólo como documentación del rango laboral.
  //
  //  Franja horaria [horaInicio, horaFin): horaInicio INCLUSIVO, horaFin
  //  EXCLUSIVO. Con horaInicio = 8 y horaFin = 16, la atención va de 08:00 a
  //  15:59 (hasta las 4:00 p. m., sin incluirlas).
  //
  //  Para cambiar el horario de atención basta con editar estos números.
  // ==========================================================================
  horario: Object.freeze({

    // Hora de inicio de atención (INCLUSIVO). 8 = 08:00 a. m.
    horaInicio: 8,

    // Hora de fin de atención (EXCLUSIVO). 16 = hasta las 15:59 (4:00 p. m.).
    horaFin: 16,

    // Días laborales, convención ISO (1 = lunes ... 5 = viernes). Documentativo.
    diasHabiles: [1, 2, 3, 4, 5]

  }),


  // ==========================================================================
  //  Parámetros de notificación por correo
  // ==========================================================================
  notifications: Object.freeze({

    // Remitente mostrado en los correos (MailApp / GmailApp).
    senderName: "Área de Contratación · Facultad de Odontología",

    // Copia oculta institucional (opcional). Vacío = sin copia.
    bcc: "",

    // Asunto base de la notificación al contratista.
    subject: "Notificación de proceso de contratación",

    // ------------------------------------------------------------------------
    //  Destinatario del correo de notificación.
    //  DECISIÓN DEL ÁREA (confirmada): el correo del notificador se envía al
    //  SOLICITANTE. El formulario sólo captura el correo del solicitante
    //  (idx 1 → campo "correo" del Schema), y ese es el destinatario acordado.
    //  Si en el futuro se quisiera notificar al CONTRATISTA, habría que
    //  capturar su correo en el formulario y agregar un campo al Schema.
    //  Ver NotificationService.
    // ------------------------------------------------------------------------
    enviarAlSolicitante: true

  }),


  // ==========================================================================
  //  Integración con el archivo EXTERNO de notificadores
  // ==========================================================================
  //  El número de notificador se genera por FÓRMULA dentro de un libro de
  //  Google Sheets APARTE (distinto a este). Estructura del archivo externo:
  //
  //    A = NOTIFICADOR (fórmula, generado)   ← se LEE
  //    B = FECHA       (la fecha del día en que se notifica)
  //    C = CONCEPTO    (se deja vacía por ahora por decisión del área)
  //    D = CONTRATISTA (nombre del contratista / proveedor / beneficiario)
  //    E = SOLICITANTE (nombre del solicitante)
  //
  //  Mecánica: el sistema escribe B, D y E en la primera fila disponible; la
  //  fórmula del archivo produce el consecutivo en la columna A de esa misma
  //  fila (se dispara al escribir algo en la columna B); luego el sistema
  //  fuerza el recálculo y lee la columna A con reintentos.
  // ==========================================================================
  notificador: Object.freeze({

    // ID del libro externo de notificadores (provisto por el usuario).
    spreadsheetId: "1gbRpD0bT0rLyIz6eArSzbg1nots5_R89uXXlsC93Gwk",

    // ------------------------------------------------------------------------
    //  Nombre de la pestaña dentro del libro externo donde viven las fórmulas.
    //  CONFIRMADO POR EL ÁREA: la pestaña se llama "Notificación Legalización".
    //  Si el nombre de la hoja externa cambiara, este valor debe ajustarse al
    //  nombre real; de lo contrario NotificadorService.generarNotificador()
    //  lanzará un Error explicativo.
    // ------------------------------------------------------------------------
    sheetName: "Notificación Legalización"

  }),


  // ==========================================================================
  //  Ajustes del sistema
  // ==========================================================================
  system: Object.freeze({

    // Zona horaria para formateo de fechas (Bogotá).
    timezone: "America/Bogota",

    // Configuración regional.
    locale: "es-CO",

    // Tiempo máximo de espera de bloqueos (LockService) en milisegundos.
    lockTimeout: 30000

  }),


  // ==========================================================================
  //  Límites operativos
  // ==========================================================================
  limits: Object.freeze({

    // Reintentos de lectura de la columna A tras escribir en el libro externo
    // (la fórmula puede tardar un instante en recalcular).
    notificadorReintentos: 5,

    // Espera entre reintentos, en milisegundos.
    notificadorEsperaMs: 500,

    // Máximo de filas a explorar al buscar la primera fila disponible.
    notificadorMaxFilas: 5000

  }),


  // ==========================================================================
  //  Umbrales del semáforo de días hábiles de radicación (opción C).
  // ==========================================================================
  //  Clasificación por días hábiles transcurridos desde el radicado:
  //    VERDE    : días  <  verdeMax
  //    AMARILLO : verdeMax <= días <= amarilloMax
  //    ROJO     : días  >  amarilloMax
  //
  //  Valores por defecto acordados: VERDE < 8, AMARILLO 8–12, ROJO > 12.
  // ==========================================================================
  semaforo: Object.freeze({

    verdeMax: 8,

    amarilloMax: 12

  }),


  // ==========================================================================
  //  Datos del desarrollador / mantenimiento
  // ==========================================================================
  developer: Object.freeze({

    team: "Área de Contratación · Facultad de Odontología",

    contact: ""

  })


});


/**
 * Prueba manual de la configuración. Ejecutar desde el editor de Apps Script
 * y revisar el registro (Ver → Registros).
 */
function testConfig() {

  Logger.log("=== testConfig ===");

  Logger.log("App        : " + CONFIG.app.name + " (" + CONFIG.app.shortName + ")");

  Logger.log("Organización: " + CONFIG.app.organization);

  Logger.log("Versión    : " + CONFIG.version.full);

  Logger.log("Hojas      : respuestas=" + CONFIG.sheets.respuestas +
    " | seguimiento=" + CONFIG.sheets.seguimiento +
    " | trazabilidad=" + CONFIG.sheets.trazabilidad);

  Logger.log("Radicado   : anio=" + CONFIG.radicado.anio +
    " | institucion=" + CONFIG.radicado.institucion +
    " | area=" + CONFIG.radicado.area +
    " | digits=" + CONFIG.radicado.digits +
    " | template=" + CONFIG.radicado.template);

  Logger.log("Fecha corte: " + Utilities.formatDate(
    CONFIG.radicado.fechaCorte, CONFIG.system.timezone, "yyyy-MM-dd"));

  Logger.log("Notificador: spreadsheetId='" + CONFIG.notificador.spreadsheetId +
    "' | sheetName=" + CONFIG.notificador.sheetName);

  Logger.log("Semáforo   : VERDE < " + CONFIG.semaforo.verdeMax +
    " | AMARILLO " + CONFIG.semaforo.verdeMax + "–" + CONFIG.semaforo.amarilloMax +
    " | ROJO > " + CONFIG.semaforo.amarilloMax);

  Logger.log("Zona horaria: " + CONFIG.system.timezone);

  Logger.log("=== fin testConfig ===");

}
