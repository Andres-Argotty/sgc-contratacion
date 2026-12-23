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
    respuestas: "Respuestas de formulario",

    // Hoja de seguimiento / consolidado operativo del área (entidad solicitud).
    seguimiento: "Seguimiento",

    // Hoja opcional de trazabilidad / bitácora de eventos.
    trazabilidad: "Trazabilidad"

  }),


  // ==========================================================================
  //  Claves de PropertiesService (contadores persistentes, etc.)
  // ==========================================================================
  properties: Object.freeze({

    // Clave del contador del número de proceso (radicado).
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
  //  sea trivial (el año lo intercala RadicadoService con new Date().
  //  getFullYear()). El marcador {consecutivo} ya viene con ceros a la izq.
  // ==========================================================================
  radicado: Object.freeze({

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
    //    {anio}        → año del sistema (new Date().getFullYear())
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
    //  TODO (pendiente de confirmar con el usuario): el formulario sólo captura
    //  el correo del SOLICITANTE (idx 1), no el del contratista. Hoy el correo
    //  del notificador se envía al correo disponible en la solicitud (el del
    //  solicitante). Si el notificador debe ir al CONTRATISTA, falta capturar
    //  su correo en el formulario. Ver NotificationService.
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
  //    C = CONCEPTO    (pendiente de definir; por ahora NO se escribe)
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
    //  TODO: el usuario no indicó el nombre exacto de la pestaña. Como el
    //  archivo es formulado, este valor DEBE ajustarse al nombre real de la
    //  hoja del libro externo (p.ej. "Hoja 1", "Notificadores", etc.) antes de
    //  usar NotificadorService.generarNotificador(). Si no coincide, el
    //  servicio lanzará un Error explicativo.
    // ------------------------------------------------------------------------
    sheetName: "Hoja 1"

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

  Logger.log("Radicado   : institucion=" + CONFIG.radicado.institucion +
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
