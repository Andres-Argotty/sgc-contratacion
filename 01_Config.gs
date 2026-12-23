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
  radicado: Object.freeze({

    // Prefijo configurable del número de proceso. El año se intercala en el
    // formato final (ver RadicadoService / Controller). Mantener simple.
    prefix: "FO",

    // Cantidad de dígitos del consecutivo (relleno con ceros a la izquierda).
    digits: 4,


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
    subject: "Notificación de proceso de contratación"

  }),


  // ==========================================================================
  //  Integración con el archivo EXTERNO de notificadores
  // ==========================================================================
  //  El número de notificador se genera por FÓRMULA dentro de un libro de
  //  Google Sheets APARTE (distinto a este). El sistema escribe en las
  //  columnas B, C y D de la primera fila disponible; la fórmula del archivo
  //  produce el consecutivo en la columna A; luego el sistema lee la columna A.
  // ==========================================================================
  notificador: Object.freeze({

    // ------------------------------------------------------------------------
    //  PENDIENTE: el usuario aún no tiene el ID del libro externo.
    //  Debe completarse con el ID del spreadsheet de notificadores antes de
    //  usar NotificadorService.generarNotificador(). Si queda vacío, el
    //  servicio lanzará un Error explicativo.
    // ------------------------------------------------------------------------
    spreadsheetId: "",

    // Nombre de la hoja dentro del libro externo donde viven las fórmulas.
    sheetName: "Notificadores"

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

  Logger.log("Radicado   : prefix=" + CONFIG.radicado.prefix +
    " | digits=" + CONFIG.radicado.digits);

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
