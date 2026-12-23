/**
 * ============================================================================
 *  08_Controller.gs
 * ----------------------------------------------------------------------------
 *  SGC — Sistema de Gestión de Solicitudes de Contratación
 *  Área de Contratación · Facultad de Odontología · UNAL
 * ----------------------------------------------------------------------------
 *  Capa de ORQUESTACIÓN (Controller).
 *
 *  Coordina el registro de una nueva solicitud a partir del envío del
 *  formulario. Es el punto de entrada que conecta: FormMapper (mapeo),
 *  RadicadoService (número de proceso), la regla de fecha de corte,
 *  DiasRadicacionService (días hábiles) y Database (persistencia).
 *
 *  FLUJO de processSolicitud_(e):
 *    1. Validar e.values y mapear a modelo con FormMapper.
 *    2. Generar el NÚMERO DE PROCESO con RadicadoService.
 *    3. Aplicar la REGLA DE FECHA DE CORTE para fijar FECHA RADICADO.
 *    4. Fijar estado inicial = RADICADA.
 *    5. Calcular DÍAS DE RADICACIÓN iniciales (normalmente 0 al registrar).
 *    6. Insertar en la hoja con Database.insert.
 *
 *  TODO (delegaciones futuras): al notificar al contratista se usará el
 *  NotificationService (correo) + NotificadorService (número externo); en ese
 *  momento el estado pasará a NOTIFICADA y, al confirmar el cierre, a
 *  FINALIZADA. Aquí NO se envía ninguna notificación.
 *
 *  API pública:
 *    · Controller.onFormSubmit(e) → { success, row, solicitud } | { success:false, error }
 * ============================================================================
 */


const Controller = Object.freeze({


  // ==========================================================================
  //  API PÚBLICA
  // ==========================================================================


  /**
   * Punto de entrada del disparador "al enviar formulario".
   *
   * @param {!Object} e Evento de Google Forms/Sheets (debe traer e.values).
   * @return {!Object} Resultado del registro:
   *     { success:true, row:<fila>, solicitud:<modelo> } o
   *     { success:false, error:<mensaje> } ante errores controlados.
   */
  onFormSubmit: function (e) {

    return processSolicitud_(e);

  }


});


// ============================================================================
//  FUNCIONES INTERNAS (sufijo _)
// ============================================================================


/**
 * Procesa el registro de una nueva solicitud.
 *
 * @param {!Object} e Evento con e.values (arreglo de respuestas).
 * @return {!Object} Resultado del registro.
 * @private
 */
function processSolicitud_(e) {

  try {

    // --- Validación del evento ---
    if (!e || !Array.isArray(e.values)) {

      throw new Error(
        "Controller: el evento no contiene e.values (arreglo de respuestas).");

    }


    // --- Paso 1: mapear el formulario a modelo "solicitud" ---
    var solicitud = FormMapper.toSolicitud(e.values);


    // --- Paso 2: generar el NÚMERO DE PROCESO (radicado) ---
    // Se reutiliza RadicadoService (06_RadicadoService.gs). El contador es
    // persistente y protegido con LockService.
    solicitud.numeroProceso = RadicadoService.generate();


    // --- Paso 3: aplicar la REGLA DE FECHA DE CORTE ---
    // La marca temporal del formulario (fechaEnvio) puede venir como string
    // ("dd/MM/yyyy HH:mm:ss") o como Date. Se normaliza a Date.
    //
    // Regla (configurable en CONFIG.radicado.fechaCorte, hoy 12/01/2027):
    //   · si fechaEnvio <  fechaCorte → fechaRadicado = fechaCorte;
    //   · si fechaEnvio >= fechaCorte → fechaRadicado = fechaEnvio.
    var fechaEnvio = parsearFecha_(solicitud.fechaEnvio);

    var fechaCorte = CONFIG.radicado.fechaCorte;

    var fechaRadicado;

    if (fechaEnvio && fechaEnvio.getTime() < fechaCorte.getTime()) {

      fechaRadicado = new Date(fechaCorte.getTime());

    } else if (fechaEnvio) {

      fechaRadicado = fechaEnvio;

    } else {

      // Si la marca temporal no se pudo interpretar, se usa "ahora" como
      // salvaguarda para no dejar la solicitud sin fecha de radicado.
      fechaRadicado = new Date();

    }

    solicitud.fechaEnvio = fechaEnvio || new Date();

    solicitud.fechaRadicado = fechaRadicado;


    // --- Paso 4: estado inicial = RADICADA ---
    // Al registrarse ya se le asignó número de proceso y fecha de radicado, de
    // modo que la solicitud nace "Radicada" (y no "Recibida", que es el default
    // del Schema). El avance a Notificada/Finalizada ocurre en pasos futuros.
    solicitud.estado = ENUM.Estado.RADICADA;


    // --- Paso 5: DÍAS DE RADICACIÓN iniciales ---
    // Se calcula contra "hoy"; al registrar suele ser 0. El refresco EN VIVO
    // del semáforo lo hará otro proceso/fórmula/onOpen en una entrega futura.
    if (getSchemaField("solicitud", "diasRadicacion")) {

      solicitud.diasRadicacion = DiasRadicacionService.contarDiasHabiles(
        fechaRadicado, new Date());

    }


    // --- Paso 6: persistir en la hoja de seguimiento ---
    var fila = Database.insert("solicitud", solicitud);


    // TODO (futuro): aquí se integrarán NotificationService (correo al
    // contratista) y NotificadorService (número del libro externo). Al
    // notificar, el estado pasará a NOTIFICADA; al cerrar, a FINALIZADA.

    return {

      success: true,

      row: fila,

      solicitud: solicitud

    };


  } catch (error) {

    // Error controlado: se registra y se devuelve de forma estructurada para
    // que el disparador no falle silenciosamente.
    Logger.log("Controller.processSolicitud_ ERROR: " + error.message);

    return {

      success: false,

      error: error.message

    };

  }

}


/**
 * Parsea una fecha que puede llegar como Date o como cadena en formato
 * "dd/MM/yyyy HH:mm:ss" (o "dd/MM/yyyy"). Devuelve un Date o null si no se
 * puede interpretar.
 *
 * Se implementa un parser explícito de dd/MM/yyyy porque new Date(string)
 * interpreta por defecto el formato MM/dd/yyyy (estadounidense), lo que
 * invertiría día y mes para las fechas colombianas del formulario.
 *
 * @param {*} valor Fecha cruda (Date o string).
 * @return {?Date} Fecha interpretada o null.
 * @private
 */
function parsearFecha_(valor) {

  // Ya es un Date válido.
  if (valor instanceof Date && !isNaN(valor.getTime())) {

    return valor;

  }

  if (valor === null || valor === undefined || valor === "") {

    return null;

  }

  var texto = String(valor).trim();

  // Separar parte de fecha y parte de hora (si existe).
  var partes = texto.split(/\s+/);

  var fecha = partes[0];

  var hora = partes.length > 1 ? partes[1] : "00:00:00";

  // dd/MM/yyyy (acepta separadores "/" o "-").
  var df = fecha.split(/[\/\-]/);

  if (df.length !== 3) {

    return null;

  }

  var dia = parseInt(df[0], 10);

  var mes = parseInt(df[1], 10);

  var anio = parseInt(df[2], 10);

  // hh:mm:ss (minutos y segundos opcionales).
  var hp = hora.split(":");

  var hh = parseInt(hp[0], 10);

  var mm = hp.length > 1 ? parseInt(hp[1], 10) : 0;

  var ss = hp.length > 2 ? parseInt(hp[2], 10) : 0;

  if (isNaN(dia) || isNaN(mes) || isNaN(anio)) {

    return null;

  }

  if (isNaN(hh)) { hh = 0; }

  if (isNaN(mm)) { mm = 0; }

  if (isNaN(ss)) { ss = 0; }

  // Mes 0-indexado en JavaScript.
  var resultado = new Date(anio, mes - 1, dia, hh, mm, ss);

  return isNaN(resultado.getTime()) ? null : resultado;

}


// ============================================================================
//  PRUEBAS MANUALES
// ============================================================================


/**
 * Construye un evento simulado de formulario para órdenes naturales, con la
 * marca temporal indicada.
 *
 * @param {string} marcaTemporal Marca temporal (string dd/MM/yyyy HH:mm:ss).
 * @return {!Object} Evento { values: [...] }.
 * @private
 */
function eventoOrdenNatural_(marcaTemporal) {

  var v = filaFormularioVacia_();

  v[FORM_INDEX.MARCA_TEMPORAL] = marcaTemporal;

  v[FORM_INDEX.CORREO] = "solicitante@example.com";

  v[FORM_INDEX.AREA] = "Posgrados";

  v[FORM_INDEX.TIPO_SOLICITUD] = "SOLICITUD ORDEN CONTRACTUAL";

  v[FORM_INDEX.ODC_TIPO_PERSONA] = "Natural";

  v[FORM_INDEX.ODC_NAT_NOMBRE] = "Juan Pérez";

  v[FORM_INDEX.ODC_NAT_RESPONSABLE] = "Analista 1";

  return { values: v };

}


/**
 * Prueba de registro completo de una orden natural.
 *
 * ADVERTENCIA: escribe en la hoja de seguimiento y consume un radicado.
 */
function testControllerOrdenNatural() {

  Logger.log("=== testControllerOrdenNatural ===");

  var e = eventoOrdenNatural_("15/06/2027 10:30:00");

  var r = Controller.onFormSubmit(e);

  Logger.log("success     : " + r.success);

  if (r.success) {

    Logger.log("fila        : " + r.row);

    Logger.log("numeroProceso: " + r.solicitud.numeroProceso);

    Logger.log("estado      : " + r.solicitud.estado + " (esperado Radicada)");

    Logger.log("fechaRadicado: " + r.solicitud.fechaRadicado);

  } else {

    Logger.log("error       : " + r.error);

  }

  Logger.log("=== fin testControllerOrdenNatural ===");

}


/**
 * Prueba de la REGLA DE FECHA DE CORTE con una fecha ANTERIOR al 12/01/2027.
 * Se espera que fechaRadicado = 12/01/2027 (la fecha de corte).
 */
function testControllerFechaCorteAntes() {

  Logger.log("=== testControllerFechaCorteAntes ===");

  var e = eventoOrdenNatural_("05/01/2027 09:00:00");   // antes del corte

  var r = Controller.onFormSubmit(e);

  if (r.success) {

    var fr = r.solicitud.fechaRadicado;

    var esCorte =
      fr.getFullYear() === CONFIG.radicado.fechaCorte.getFullYear() &&
      fr.getMonth() === CONFIG.radicado.fechaCorte.getMonth() &&
      fr.getDate() === CONFIG.radicado.fechaCorte.getDate();

    Logger.log("fechaEnvio   : 05/01/2027");

    Logger.log("fechaRadicado: " + fr);

    Logger.log("¿= fecha corte (12/01/2027)?: " +
      (esCorte ? "SÍ (OK)" : "NO (ERROR)"));

  } else {

    Logger.log("error       : " + r.error);

  }

  Logger.log("=== fin testControllerFechaCorteAntes ===");

}


/**
 * Prueba de la REGLA DE FECHA DE CORTE con una fecha POSTERIOR al 12/01/2027.
 * Se espera que fechaRadicado = fechaEnvio.
 */
function testControllerFechaCorteDespues() {

  Logger.log("=== testControllerFechaCorteDespues ===");

  var e = eventoOrdenNatural_("20/02/2027 14:45:00");   // después del corte

  var r = Controller.onFormSubmit(e);

  if (r.success) {

    var fr = r.solicitud.fechaRadicado;

    var esEnvio =
      fr.getFullYear() === 2027 &&
      fr.getMonth() === 1 &&          // febrero (0-indexado)
      fr.getDate() === 20;

    Logger.log("fechaEnvio   : 20/02/2027");

    Logger.log("fechaRadicado: " + fr);

    Logger.log("¿= fecha de envío?: " + (esEnvio ? "SÍ (OK)" : "NO (ERROR)"));

  } else {

    Logger.log("error       : " + r.error);

  }

  Logger.log("=== fin testControllerFechaCorteDespues ===");

}
